import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Chess } from "chess.js";
import {
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Lightbulb,
  Loader2,
  Puzzle,
  Trash2,
  X,
} from "lucide-react";
import {
  getClassificationLabel,
  type AppLanguage,
  type CoachExplainResponse,
  type MoveClassification,
  type TacticalPuzzle,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildCoachRequestHeaders } from "@/lib/cloudSync";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import {
  computeNextPuzzleState,
  isPuzzleDue,
  isValidPuzzleMove,
} from "@/lib/puzzleExtractor";
import { ChessBoard } from "../ChessBoard";

type PuzzleFilter = "due" | "all" | "solved";
type TrainerStatus = "playing" | "wrong" | "solved" | "revealed";

interface PuzzleTrainerModalProps {
  open: boolean;
  embedded?: boolean;
  puzzles: TacticalPuzzle[];
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates?: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onUpdatePuzzle: (updated: TacticalPuzzle) => void;
  onDeletePuzzle: (puzzleId: string) => void;
  titleOverride?: string;
  subtitleOverride?: string;
  hideDelete?: boolean;
  promptMode?: "mistake" | "tactical";
}

function formatLocalizedDays(days: number, lang: AppLanguage): string {
  if (lang === "ar") {
    if (days <= 1) return "يوم واحد";
    if (days === 2) return "يومين";
    if (days <= 10) return `${days} أيام`;
    return `${days} يومًا`;
  }
  if (lang === "fr") {
    return days <= 1 ? "1 jour" : `${days} jours`;
  }
  return days <= 1 ? "1 day" : `${days} days`;
}

export function PuzzleTrainerModal({
  open,
  embedded = false,
  puzzles,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates = true,
  isSignedIn,
  onClose,
  onUpdatePuzzle,
  onDeletePuzzle,
  titleOverride,
  subtitleOverride,
  hideDelete = false,
  promptMode = "mistake",
}: PuzzleTrainerModalProps) {
  const { language, isRtl, t } = useLanguage();
  const [filter, setFilter] = useState<PuzzleFilter>("due");
  const [activePuzzleId, setActivePuzzleId] = useState<string | null>(null);
  const [boardFen, setBoardFen] = useState<string>("");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [moveClassification, setMoveClassification] =
    useState<MoveClassification | null>(null);
  const [status, setStatus] = useState<TrainerStatus>("playing");
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [bestMoveArrow, setBestMoveArrow] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [usedHelp, setUsedHelp] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [coachExplain, setCoachExplain] = useState<CoachExplainResponse | null>(
    null
  );
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  const resetTimerRef = useRef<number | null>(null);
  const coachAbortRef = useRef<AbortController | null>(null);
  const coachCacheRef = useRef<Map<string, CoachExplainResponse>>(new Map());
  const puzzlesRef = useRef(puzzles);
  puzzlesRef.current = puzzles;

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearResetTimer();
      coachAbortRef.current?.abort();
    };
  }, [clearResetTimer]);

  const stats = useMemo(() => {
    const dueCount = puzzles.filter((p) => isPuzzleDue(p)).length;
    const solvedCount = puzzles.filter((p) => p.solved).length;
    const totalAttempts = puzzles.reduce((sum, p) => sum + (p.attempts || 0), 0);
    const totalCleanSolves = puzzles.reduce(
      (sum, p) => sum + (p.solvedCount ?? (p.solved ? 1 : 0)),
      0
    );
    const accuracyRate =
      totalAttempts > 0
        ? Math.min(100, Math.round((totalCleanSolves / totalAttempts) * 100))
        : solvedCount > 0
          ? 100
          : 0;

    return {
      total: puzzles.length,
      dueCount,
      solvedCount,
      accuracyRate,
    };
  }, [puzzles]);

  // Auto-select initial filter when modal opens
  useEffect(() => {
    if (!open) {
      clearResetTimer();
      return;
    }
    const currentPuzzles = puzzlesRef.current;
    const dueExist = currentPuzzles.some((p) => isPuzzleDue(p));
    const initialFilter: PuzzleFilter = dueExist ? "due" : "all";
    setFilter(initialFilter);

    const list =
      initialFilter === "due"
        ? currentPuzzles.filter((p) => isPuzzleDue(p))
        : currentPuzzles;
    setActivePuzzleId(list[0]?.id ?? null);
  }, [open, clearResetTimer]);

  const filteredPuzzles = useMemo(() => {
    if (filter === "due") return puzzles.filter((p) => isPuzzleDue(p));
    if (filter === "solved") return puzzles.filter((p) => p.solved);
    return puzzles;
  }, [puzzles, filter]);

  // Keep current puzzle pinned even immediately after solving so feedback remains visible
  const activePuzzle = useMemo(() => {
    if (activePuzzleId) {
      const pinned = puzzles.find((p) => p.id === activePuzzleId);
      if (pinned) return pinned;
    }
    return filteredPuzzles[0] ?? null;
  }, [activePuzzleId, puzzles, filteredPuzzles]);

  const activeQueueIndex = useMemo(() => {
    if (!activePuzzle) return -1;
    return filteredPuzzles.findIndex((p) => p.id === activePuzzle.id);
  }, [filteredPuzzles, activePuzzle]);

  // Sync board position whenever active puzzle ID or language changes
  const activePuzzleKey = activePuzzle?.id ?? null;
  const activePuzzleFenBefore = activePuzzle?.fenBefore ?? "";
  useEffect(() => {
    clearResetTimer();
    coachAbortRef.current?.abort();
    setCoachLoading(false);
    setCoachError(null);
    if (!activePuzzleKey) {
      setBoardFen("");
      setLastMove(null);
      setMoveClassification(null);
      setHintSquare(null);
      setBestMoveArrow(null);
      setStatus("playing");
      setUsedHelp(false);
      setFeedbackMsg(null);
      setCoachExplain(null);
      return;
    }

    setBoardFen(activePuzzleFenBefore);
    setLastMove(null);
    setMoveClassification(null);
    setHintSquare(null);
    setBestMoveArrow(null);
    setStatus("playing");
    setUsedHelp(false);
    setFeedbackMsg(null);
    setCoachExplain(
      coachCacheRef.current.get(`${activePuzzleKey}_${language}`) ?? null
    );
  }, [activePuzzleKey, activePuzzleFenBefore, language, clearResetTimer]);

  const handleFilterChange = useCallback(
    (nextFilter: PuzzleFilter) => {
      clearResetTimer();
      setFilter(nextFilter);
      const nextList =
        nextFilter === "due"
          ? puzzles.filter((p) => isPuzzleDue(p))
          : nextFilter === "solved"
            ? puzzles.filter((p) => p.solved)
            : puzzles;
      setActivePuzzleId(nextList[0]?.id ?? null);
    },
    [puzzles, clearResetTimer]
  );

  const handleNextPuzzle = useCallback(() => {
    clearResetTimer();
    if (filteredPuzzles.length === 0) {
      setActivePuzzleId(null);
      return;
    }
    if (!activePuzzle) {
      setActivePuzzleId(filteredPuzzles[0].id);
      return;
    }
    const idx = filteredPuzzles.findIndex((p) => p.id === activePuzzle.id);
    if (idx === -1) {
      setActivePuzzleId(filteredPuzzles[0].id);
      return;
    }
    const nextIdx = (idx + 1) % filteredPuzzles.length;
    setActivePuzzleId(filteredPuzzles[nextIdx].id);
  }, [filteredPuzzles, activePuzzle, clearResetTimer]);

  const handlePrevPuzzle = useCallback(() => {
    clearResetTimer();
    if (filteredPuzzles.length === 0) {
      setActivePuzzleId(null);
      return;
    }
    if (!activePuzzle) {
      setActivePuzzleId(filteredPuzzles[0].id);
      return;
    }
    const idx = filteredPuzzles.findIndex((p) => p.id === activePuzzle.id);
    if (idx === -1) {
      setActivePuzzleId(filteredPuzzles[0].id);
      return;
    }
    const prevIdx =
      (idx - 1 + filteredPuzzles.length) % filteredPuzzles.length;
    setActivePuzzleId(filteredPuzzles[prevIdx].id);
  }, [filteredPuzzles, activePuzzle, clearResetTimer]);

  const handleMoveAttempt = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!activePuzzle) return false;
      if (status !== "playing") return false;

      const check = isValidPuzzleMove(
        activePuzzle.fenBefore,
        from,
        to,
        activePuzzle.bestMoveUci,
        promotion || "q"
      );
      if (
        !check.legal ||
        !check.san ||
        !check.from ||
        !check.to ||
        !check.fenAfter
      ) {
        return false;
      }

      if (check.isCorrect) {
        clearResetTimer();
        setBoardFen(check.fenAfter);
        setLastMove({ from: check.from, to: check.to });
        setMoveClassification("best");
        setHintSquare(null);
        setBestMoveArrow(null);
        setStatus("solved");

        playChessSound(
          check.isCheckmate ? "end" : "move",
          soundEnabled,
          soundPack
        );
        playChessSound("brilliant", soundEnabled, soundPack);

        const { updated, intervalDays } = computeNextPuzzleState(
          activePuzzle,
          "solved",
          { usedHelp }
        );

        if (!usedHelp) {
          setStreak((prev) => prev + 1);
          const lead = check.isCheckmate
            ? t("puzzles.checkmate", { san: check.san })
            : t("puzzles.correct", { san: check.san });
          const nextDue = t("puzzles.nextReviewIn", {
            days: formatLocalizedDays(intervalDays, language),
          });
          setFeedbackMsg(`${lead} · ${nextDue}`);
        } else {
          setFeedbackMsg(t("puzzles.solvedWithHelp", { san: check.san }));
        }

        onUpdatePuzzle(updated);
        return true;
      }

      // Wrong move: red X shake + error thud + snap back after 500ms
      clearResetTimer();
      setBoardFen(check.fenAfter);
      setLastMove({ from: check.from, to: check.to });
      setMoveClassification("miss");
      setStatus("wrong");
      setStreak(0);
      setFeedbackMsg(t("puzzles.wrong", { san: check.san }));
      playChessSound("blunder", soundEnabled, soundPack);

      const { updated } = computeNextPuzzleState(activePuzzle, "failed");
      onUpdatePuzzle(updated);

      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setBoardFen(activePuzzle.fenBefore);
        setLastMove(null);
        setMoveClassification(null);
        setStatus("playing");
      }, 500);

      return true;
    },
    [
      activePuzzle,
      status,
      usedHelp,
      soundEnabled,
      soundPack,
      language,
      t,
      clearResetTimer,
      onUpdatePuzzle,
    ]
  );

  const handleHint = useCallback(() => {
    if (!activePuzzle || status === "solved" || status === "revealed") return;
    if (activePuzzle.bestMoveUci.length < 2) return;
    const originSq = activePuzzle.bestMoveUci.slice(0, 2);
    setHintSquare(originSq);
    setUsedHelp(true);
    setFeedbackMsg(t("puzzles.hintBoard"));
  }, [activePuzzle, status, t]);

  const handleRevealSolution = useCallback(() => {
    if (!activePuzzle || status === "solved" || status === "revealed") return;
    clearResetTimer();
    setUsedHelp(true);
    setHintSquare(null);
    setStreak(0);

    const uci = activePuzzle.bestMoveUci;
    if (uci.length >= 4) {
      setBestMoveArrow({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
      try {
        const chess = new Chess(activePuzzle.fenBefore);
        const played = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : "q",
        });
        if (played) {
          setBoardFen(chess.fen());
          setLastMove({ from: played.from, to: played.to });
          setMoveClassification("best");
          playChessSound("move", soundEnabled, soundPack);
        }
      } catch {
        // fallback to arrow only
      }
    }

    setStatus("revealed");
    setFeedbackMsg(
      t("puzzles.solutionShown", { san: activePuzzle.bestMoveSan })
    );
    const { updated } = computeNextPuzzleState(activePuzzle, "solved", {
      usedHelp: true,
    });
    onUpdatePuzzle(updated);
  }, [
    activePuzzle,
    status,
    soundEnabled,
    soundPack,
    t,
    clearResetTimer,
    onUpdatePuzzle,
  ]);

  const handleDeleteCurrent = useCallback(() => {
    if (!activePuzzle) return;
    clearResetTimer();
    const deletedId = activePuzzle.id;
    const remaining = filteredPuzzles.filter((p) => p.id !== deletedId);
    setActivePuzzleId(remaining[0]?.id ?? null);
    onDeletePuzzle(deletedId);
  }, [activePuzzle, filteredPuzzles, clearResetTimer, onDeletePuzzle]);

  const handleExplainMove = useCallback(async () => {
    if (!activePuzzle) return;
    const cacheKey = `${activePuzzle.id}_${language}`;
    const cached = coachCacheRef.current.get(cacheKey);
    if (cached) {
      setCoachExplain(cached);
      return;
    }
    if (coachLoading) return;

    coachAbortRef.current?.abort();
    const controller = new AbortController();
    coachAbortRef.current = controller;

    setCoachError(null);
    setCoachLoading(true);
    try {
      const res = await fetch("/api/coach/explain", {
        method: "POST",
        headers: buildCoachRequestHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          fenBefore: activePuzzle.fenBefore,
          moveSan: activePuzzle.bestMoveSan,
          bestMoveUci: activePuzzle.bestMoveUci,
          bestMoveSan: activePuzzle.bestMoveSan,
          pvSan:
            activePuzzle.pvLine && activePuzzle.pvLine.length > 0
              ? activePuzzle.pvLine
              : [activePuzzle.bestMoveSan],
          classification: "best",
          cpLoss: 0,
          language,
        }),
      });
      const data = (await res.json()) as CoachExplainResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("coach.errFetch"));
      }
      coachCacheRef.current.set(cacheKey, data);
      if (!controller.signal.aborted) {
        setCoachExplain(data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setCoachError(err instanceof Error ? err.message : t("coach.errConnect"));
    } finally {
      setCoachLoading(false);
    }
  }, [activePuzzle, coachLoading, language, t]);

  if (!open && !embedded) return null;

  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  const trainerCard = (
    <div
      onClick={(e) => e.stopPropagation()}
      data-testid={embedded ? "puzzles-embedded-view" : undefined}
      className={
        embedded
          ? "w-full max-w-[1160px] mx-auto rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          : "w-full max-w-4xl rounded-xl bg-[var(--surface-1)] border border-[var(--border-strong)] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
      }
    >
      {/* Top Header */}
      <div
        data-testid="puzzle-trainer-header"
        className={`${
          embedded ? "" : "sticky top-0 z-20 bg-[var(--surface-1)]/95 backdrop-blur-xs"
        } flex items-center justify-between gap-2 pt-3 pb-2 px-4 sm:px-5 border-b border-[var(--border-subtle)] shrink-0`}
      >
        <div className="min-w-0">
          <h2
            id="puzzle-trainer-title"
            className="text-sm sm:text-base font-bold text-white flex items-center gap-2"
          >
            <Puzzle className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span>{titleOverride ?? t("puzzles.title")}</span>
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
            {subtitleOverride ??
              (isSignedIn
                ? t("puzzles.subtitleCloud")
                : t("puzzles.subtitleLocal"))}
          </p>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("puzzles.closeLabel")}
            data-testid="puzzle-close-button"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div
        className={`p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 ${
          embedded ? "" : "overflow-y-auto flex-1 min-h-0"
        }`}
      >
          {/* Queue Filter Tabs & Clean Inline Stats */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label={t("puzzles.filterLabel")}
              className="flex items-center gap-1 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]"
            >
              {(
                [
                  {
                    key: "due",
                    label: `${t("puzzles.filter.due")} (${stats.dueCount})`,
                  },
                  {
                    key: "all",
                    label: `${t("puzzles.filter.all")} (${stats.total})`,
                  },
                  {
                    key: "solved",
                    label: `${t("puzzles.filter.solved")} (${stats.solvedCount})`,
                  },
                ] as const
              ).map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleFilterChange(tab.key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                        : "text-[var(--text-muted)] hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Unboxed Stats Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-[#A7E16C]">
                <Flame className="w-3.5 h-3.5" />
                <span>{t("puzzles.streak", { count: streak })}</span>
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <span>
                {t("puzzles.accuracyStat", { rate: stats.accuracyRate })}
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <span>
                {t("puzzles.solvedRatio", {
                  solved: stats.solvedCount,
                  total: stats.total,
                })}
              </span>
            </div>
          </div>

          {/* Empty / Completed Queue States */}
          {stats.total === 0 ? (
            <div className="rounded-xl bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-8 text-center space-y-2">
              <p className="text-sm font-bold text-white">
                {t("puzzles.emptyTitle")}
              </p>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
                {t("puzzles.emptyBody")}
              </p>
            </div>
          ) : !activePuzzle ? (
            <div className="rounded-xl bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-8 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-[#81B64C] mx-auto" />
              <p className="text-sm font-bold text-white">
                {filter === "due"
                  ? t("puzzles.allCaughtUp")
                  : t("puzzles.emptyTitle")}
              </p>
              <button
                type="button"
                onClick={() => handleFilterChange("all")}
                className="btn-chess-primary px-4 py-2 text-xs whitespace-nowrap"
              >
                {t("puzzles.viewAll", { count: stats.total })}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-4 items-start">
              {/* Interactive Board Column */}
              <div className="w-full max-w-[380px] mx-auto">
                <ChessBoard
                  fen={boardFen || activePuzzle.fenBefore}
                  orientation={activePuzzle.color}
                  themeKey={themeKey}
                  pieceStyle={pieceStyle}
                  lastMove={lastMove}
                  moveClassification={moveClassification}
                  hintSquare={hintSquare}
                  bestMoveArrow={bestMoveArrow}
                  animationsEnabled={animationsEnabled}
                  showCoordinates={showCoordinates}
                  animationKey={activePuzzle.id}
                  onMoveAttempt={handleMoveAttempt}
                />
              </div>

              {/* Coach Prompt, Feedback & Controls Column */}
              <div className="flex flex-col gap-3 min-w-0">
                {/* Match Context & Prompt */}
                <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {activePuzzle.gameTitle}
                    </span>
                    {filteredPuzzles.length > 0 && activeQueueIndex >= 0 && (
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0">
                        {activeQueueIndex + 1}/{filteredPuzzles.length}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>
                      {t("puzzles.moveNum", {
                        n: Math.ceil(activePuzzle.ply / 2),
                      })}{" "}
                      ·{" "}
                      {activePuzzle.color === "w"
                        ? t("puzzles.turnWhite")
                        : t("puzzles.turnBlack")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono text-[#81B64C]">
                      {t("puzzles.evalSwing", {
                        val: (activePuzzle.evalSwing / 100).toFixed(1),
                      })}
                    </span>
                    {activePuzzle.verifiedDepth && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[var(--accent-primary)]">
                          {t("puzzles.verifiedDepth", {
                            depth: activePuzzle.verifiedDepth,
                          })}
                        </span>
                      </>
                    )}
                    {activePuzzle.attempts > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {t("puzzles.attempts", {
                            count: activePuzzle.attempts,
                          })}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] pt-1 border-t border-[var(--border-subtle)] leading-relaxed">
                    {promptMode === "tactical" ? (
                      activePuzzle.playedSan ? (
                        <>
                          {t("puzzles.opponentPlayedPrefix")}{" "}
                          <span dir="ltr" className="font-mono text-[#F7C631]">
                            {activePuzzle.playedSan}
                          </span>{" "}
                          — {t("puzzles.findBestSuffix")}
                        </>
                      ) : (
                        t("puzzles.findBestSuffix")
                      )
                    ) : (
                      <>
                        {t("puzzles.youPlayedPrefix")}{" "}
                        <span dir="ltr" className="font-mono text-[#FCA5A5]">
                          {activePuzzle.playedSan}
                        </span>{" "}
                        (
                        {getClassificationLabel(
                          activePuzzle.classification,
                          language
                        )}
                        ) — {t("puzzles.findBestSuffix")}
                      </>
                    )}
                  </p>
                </div>

                {/* Dynamic Status Feedback Banner */}
                {feedbackMsg && (
                  <div
                    role="status"
                    data-testid="puzzle-feedback"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-relaxed space-y-1.5 ${
                      status === "solved"
                        ? "bg-[#22C55E]/15 border-[#22C55E]/50 text-[#DCFCE7]"
                        : status === "wrong"
                          ? "bg-[#EF4444]/15 border-[#EF4444]/50 text-[#FECACA]"
                          : "bg-[var(--surface-2)] border-[var(--accent-primary)]/45 text-[var(--text-primary)]"
                    }`}
                  >
                    <div>{feedbackMsg}</div>
                    {(status === "solved" || status === "revealed") &&
                      activePuzzle.pvLine &&
                      activePuzzle.pvLine.length > 0 && (
                        <div className="pt-1 border-t border-white/10 text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5">
                          <span>{t("puzzles.continuation")}:</span>
                          <span
                            dir="ltr"
                            className="font-mono font-bold text-[#A7E16C]"
                          >
                            {activePuzzle.pvLine.join(" ")}
                          </span>
                        </div>
                      )}
                  </div>
                )}

                {/* AI Coach Explain Section (available after solving or revealing) */}
                {(status === "solved" || status === "revealed") && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleExplainMove()}
                      disabled={coachLoading}
                      data-testid="puzzle-explain-button"
                      className="w-full py-2 px-3 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-50 border border-[var(--accent-primary)]/40 text-xs font-semibold text-[var(--accent-primary)] flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      {coachLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Bot className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {coachLoading
                          ? t("puzzles.askingCoach")
                          : t("puzzles.whyMove")}
                      </span>
                    </button>

                    {coachExplain && (
                      <div
                        data-testid="puzzle-coach-explanation"
                        className="rounded-xl bg-[var(--surface-2)]/80 border border-[var(--accent-primary)]/35 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--accent-primary)] font-semibold">
                          <span className="flex items-center gap-1">
                            <Bot className="w-3.5 h-3.5" />
                            <span>{t("puzzles.coachTitle")}</span>
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] font-normal">
                            {coachExplain.source === "gemini"
                              ? t("coach.aiHybridSource")
                              : t("coach.aiSourceEngine")}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                          {coachExplain.explanation ??
                            coachExplain.explanationAr}
                        </p>
                        {coachExplain.motifs.bestMoveMotifs.length > 0 && (
                          <div className="text-[11px] text-[#A7E16C] pt-1 border-t border-[var(--border-subtle)]">
                            {t("coach.motifsTitle")}:{" "}
                            {coachExplain.motifs.bestMoveMotifs.join(" · ")}
                          </div>
                        )}
                      </div>
                    )}

                    {coachError && (
                      <p className="text-[11px] text-[#FECACA]">{coachError}</p>
                    )}
                  </div>
                )}

                {/* Coach Helpers */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={status === "solved" || status === "revealed"}
                    data-testid="puzzle-hint-button"
                    className="btn-chess-secondary py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" />
                    <span>{t("puzzles.hint")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRevealSolution}
                    disabled={status === "solved" || status === "revealed"}
                    data-testid="puzzle-reveal-button"
                    className="btn-chess-secondary py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{t("puzzles.solution")}</span>
                  </button>
                </div>

                {/* Navigation & Delete */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {filteredPuzzles.length > 1 && (
                    <button
                      type="button"
                      onClick={handlePrevPuzzle}
                      aria-label={t("puzzles.prev")}
                      className="btn-chess-secondary py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <PrevChevron className="w-4 h-4" />
                      <span>{t("puzzles.prev")}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleNextPuzzle}
                    data-testid="puzzle-next-button"
                    className="btn-chess-primary flex-1 py-2.5 px-4 text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <span>{t("puzzles.next")}</span>
                    <NextChevron className="w-4 h-4" />
                  </button>

                  {!hideDelete && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      data-testid="puzzle-delete-button"
                      aria-label={t("puzzles.delete")}
                      className="py-2.5 px-3 rounded-lg bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/40 text-xs font-semibold text-[#FECACA] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t("puzzles.delete")}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );

  if (embedded) {
    return trainerCard;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="puzzle-trainer-title"
      data-testid="puzzle-trainer-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
    >
      {trainerCard}
    </div>
  );
}
