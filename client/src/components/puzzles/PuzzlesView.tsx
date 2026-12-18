import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Eye,
  Lightbulb,
  Play,
  Puzzle,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import type {
  CoachPlayerProfile,
  MoveClassification,
  TacticalPuzzle,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CURATED_THEMED_PUZZLES,
  PUZZLE_THEMES,
  RATING_MILESTONES,
  computePuzzleRatingUpdate,
  getNextRatingMilestone,
  getRecommendedThemesFromProfile,
  loadPuzzleRating,
  loadSolvedCuratedPuzzleIds,
  markCuratedPuzzleSolved,
  savePuzzleRating,
  type CuratedThemedPuzzle,
  type PuzzleThemeId,
} from "@/lib/curatedPuzzles";
import { getLocalizedCopy } from "@/lib/openingCourses";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import { isPuzzleDue, isValidPuzzleMove } from "@/lib/puzzleExtractor";
import { ChessBoard } from "@/components/ChessBoard";
import { MiniChessBoard } from "@/components/MiniChessBoard";
import { PuzzleTrainerModal } from "@/components/PuzzleTrainerModal";

type PuzzlesHubMode = "themes" | "blunders";
type SolverStatus = "playing" | "wrong" | "solved" | "revealed";

interface PuzzlesViewProps {
  puzzles: TacticalPuzzle[];
  coachProfile: CoachPlayerProfile | null;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  isSignedIn: boolean;
  onUpdatePuzzle: (updated: TacticalPuzzle) => void;
  onDeletePuzzle: (puzzleId: string) => void;
}

function parseUciPair(uci: string): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  return {
    from: uci.slice(0, 2).toLowerCase(),
    to: uci.slice(2, 4).toLowerCase(),
  };
}

export function PuzzlesView({
  puzzles,
  coachProfile,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  isSignedIn,
  onUpdatePuzzle,
  onDeletePuzzle,
}: PuzzlesViewProps) {
  const { language, isRtl, t } = useLanguage();
  const [mode, setMode] = useState<PuzzlesHubMode>("themes");
  const [rating, setRating] = useState<number>(() => loadPuzzleRating());
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const [solvedIds, setSolvedIds] = useState<string[]>(() =>
    loadSolvedCuratedPuzzleIds()
  );

  // Active solver state (null => Hub view)
  const [activeQueue, setActiveQueue] = useState<CuratedThemedPuzzle[] | null>(
    null
  );
  const [activeThemeLabel, setActiveThemeLabel] = useState<string | null>(null);
  const [queueIndex, setQueueIndex] = useState(0);

  const [boardFen, setBoardFen] = useState("");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [wrongArrow, setWrongArrow] = useState<{
    from: string;
    to: string;
    color: "red";
  } | null>(null);
  const [wrongSan, setWrongSan] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [status, setStatus] = useState<SolverStatus>("playing");
  const [moveClassification, setMoveClassification] =
    useState<MoveClassification | null>(null);
  const [ratedThisPuzzle, setRatedThisPuzzle] = useState(false);

  const wrongSnapTimerRef = useRef<number | null>(null);

  const activePuzzle = useMemo(() => {
    if (!activeQueue || activeQueue.length === 0) return null;
    return activeQueue[queueIndex] ?? activeQueue[0];
  }, [activeQueue, queueIndex]);

  const recommendedThemes = useMemo(
    () => getRecommendedThemesFromProfile(coachProfile),
    [coachProfile]
  );

  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds]);

  const dueBlunderCount = useMemo(
    () => puzzles.filter((p) => isPuzzleDue(p)).length,
    [puzzles]
  );

  const milestone = useMemo(() => getNextRatingMilestone(rating), [rating]);

  const puzzlesByTheme = useMemo(() => {
    const map = new Map<PuzzleThemeId, CuratedThemedPuzzle[]>();
    for (const theme of PUZZLE_THEMES) {
      map.set(theme.id, []);
    }
    for (const puzzle of CURATED_THEMED_PUZZLES) {
      const list = map.get(puzzle.theme);
      if (list) list.push(puzzle);
    }
    return map;
  }, []);

  const clearSnapTimer = useCallback(() => {
    if (wrongSnapTimerRef.current !== null) {
      window.clearTimeout(wrongSnapTimerRef.current);
      wrongSnapTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearSnapTimer();
  }, [clearSnapTimer]);

  const loadPuzzleIntoBoard = useCallback(
    (puzzle: CuratedThemedPuzzle) => {
      clearSnapTimer();
      setBoardFen(puzzle.fenBefore);
      setLastMove(null);
      setWrongArrow(null);
      setWrongSan(null);
      setHintLevel(0);
      setStatus("playing");
      setMoveClassification(null);
      setRatedThisPuzzle(false);
    },
    [clearSnapTimer]
  );

  const openThemeQueue = useCallback(
    (themeId: PuzzleThemeId) => {
      const list = puzzlesByTheme.get(themeId) ?? [];
      if (list.length === 0) return;
      const meta = PUZZLE_THEMES.find((m) => m.id === themeId);
      const firstUnsolved = list.findIndex((p) => !solvedSet.has(p.id));
      const startIdx = firstUnsolved >= 0 ? firstUnsolved : 0;
      setActiveThemeLabel(meta ? getLocalizedCopy(meta.title, language) : null);
      setActiveQueue(list);
      setQueueIndex(startIdx);
      setRatingDelta(null);
      loadPuzzleIntoBoard(list[startIdx]);
    },
    [puzzlesByTheme, solvedSet, language, loadPuzzleIntoBoard]
  );

  const openSmartQueue = useCallback(() => {
    const prioritized = [...CURATED_THEMED_PUZZLES].sort((a, b) => {
      const aUnsolved = solvedSet.has(a.id) ? 1 : 0;
      const bUnsolved = solvedSet.has(b.id) ? 1 : 0;
      if (aUnsolved !== bUnsolved) return aUnsolved - bUnsolved;
      const aRec = recommendedThemes.has(a.theme) ? 0 : 1;
      const bRec = recommendedThemes.has(b.theme) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return a.rating - b.rating;
    });
    if (prioritized.length === 0) return;
    setActiveThemeLabel(t("puzzles.hub.themesHeading"));
    setActiveQueue(prioritized);
    setQueueIndex(0);
    setRatingDelta(null);
    loadPuzzleIntoBoard(prioritized[0]);
  }, [solvedSet, recommendedThemes, t, loadPuzzleIntoBoard]);

  const handleCloseSolver = useCallback(() => {
    clearSnapTimer();
    setActiveQueue(null);
    setActiveThemeLabel(null);
    setRatingDelta(null);
  }, [clearSnapTimer]);

  const applyRatingResult = useCallback(
    (puzzleRating: number, solved: boolean, usedHelp: boolean) => {
      setRating((prev) => {
        const next = computePuzzleRatingUpdate(
          prev,
          puzzleRating,
          solved,
          usedHelp
        );
        savePuzzleRating(next);
        setRatingDelta(next - prev);
        return next;
      });
    },
    []
  );

  // Also update rating smoothly when user solves a personal blunder in embedded trainer
  const handleWrappedUpdatePuzzle = useCallback(
    (updated: TacticalPuzzle) => {
      const prev = puzzles.find((p) => p.id === updated.id);
      if (prev) {
        const prevSolved = prev.solvedCount ?? 0;
        const nextSolved = updated.solvedCount ?? 0;
        if (nextSolved > prevSolved) {
          applyRatingResult(1350, true, false);
        }
      }
      onUpdatePuzzle(updated);
    },
    [puzzles, onUpdatePuzzle, applyRatingResult]
  );

  const handleMoveAttempt = useCallback(
    (from: string, to: string, promotion = "q"): boolean => {
      if (!activePuzzle || status === "solved" || status === "revealed") {
        return false;
      }

      const check = isValidPuzzleMove(
        activePuzzle.fenBefore,
        from,
        to,
        activePuzzle.bestMoveUci,
        promotion
      );
      if (!check.legal || !check.fenAfter) {
        return false;
      }

      clearSnapTimer();
      setLastMove({ from, to });

      if (check.isCorrect) {
        setBoardFen(check.fenAfter);
        setWrongArrow(null);
        setWrongSan(null);
        setStatus("solved");
        setMoveClassification("best");
        const nextSolved = markCuratedPuzzleSolved(activePuzzle.id);
        setSolvedIds(nextSolved);

        if (!ratedThisPuzzle) {
          setRatedThisPuzzle(true);
          applyRatingResult(activePuzzle.rating, true, hintLevel > 0);
        }

        if (soundEnabled) {
          try {
            const chessAfter = new Chess(check.fenAfter);
            if (chessAfter.isCheckmate() || chessAfter.inCheck()) {
              playChessSound("check", soundPack);
            } else {
              playChessSound("move", soundPack);
            }
          } catch {
            playChessSound("move", soundPack);
          }
        }
        return true;
      }

      // Wrong move: show red arrow briefly, deduct rating once, then snap back
      setBoardFen(check.fenAfter);
      setWrongArrow({ from, to, color: "red" });
      setWrongSan(check.san ?? `${from}${to}`);
      setStatus("wrong");
      setMoveClassification("blunder");

      if (!ratedThisPuzzle) {
        setRatedThisPuzzle(true);
        applyRatingResult(activePuzzle.rating, false, false);
      }

      if (soundEnabled) {
        playChessSound("blunder", soundPack);
      }

      wrongSnapTimerRef.current = window.setTimeout(() => {
        setBoardFen(activePuzzle.fenBefore);
        setLastMove(null);
        setMoveClassification(null);
      }, 900);

      return true;
    },
    [
      activePuzzle,
      status,
      clearSnapTimer,
      ratedThisPuzzle,
      hintLevel,
      soundEnabled,
      soundPack,
      applyRatingResult,
    ]
  );

  const handleHint = useCallback(() => {
    if (!activePuzzle || status === "solved" || status === "revealed") return;
    setHintLevel((prev) => (prev === 0 ? 1 : 2));
  }, [activePuzzle, status]);

  const handleReveal = useCallback(() => {
    if (!activePuzzle) return;
    clearSnapTimer();
    const pair = parseUciPair(activePuzzle.bestMoveUci);
    if (pair) {
      try {
        const chess = new Chess(activePuzzle.fenBefore);
        const move = chess.move({
          from: pair.from,
          to: pair.to,
          promotion: "q",
        });
        if (move) {
          setBoardFen(chess.fen());
          setLastMove({ from: move.from, to: move.to });
        }
      } catch {
        setBoardFen(activePuzzle.fenBefore);
      }
    }
    setWrongArrow(null);
    setWrongSan(null);
    setStatus("revealed");
    setMoveClassification("best");
    if (!ratedThisPuzzle) {
      setRatedThisPuzzle(true);
      applyRatingResult(activePuzzle.rating, false, true);
    }
  }, [activePuzzle, clearSnapTimer, ratedThisPuzzle, applyRatingResult]);

  const handleNextPuzzle = useCallback(() => {
    if (!activeQueue || activeQueue.length === 0) return;
    const nextIdx = (queueIndex + 1) % activeQueue.length;
    setQueueIndex(nextIdx);
    setRatingDelta(null);
    loadPuzzleIntoBoard(activeQueue[nextIdx]);
  }, [activeQueue, queueIndex, loadPuzzleIntoBoard]);

  const handleRetryCurrent = useCallback(() => {
    if (!activePuzzle) return;
    loadPuzzleIntoBoard(activePuzzle);
  }, [activePuzzle, loadPuzzleIntoBoard]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const bestPair = activePuzzle ? parseUciPair(activePuzzle.bestMoveUci) : null;
  const activeHintSquare =
    hintLevel >= 1 && status !== "solved" && status !== "revealed"
      ? bestPair?.from ?? null
      : null;
  const activeBestArrow =
    (status === "solved" || status === "revealed" || hintLevel === 2) &&
    bestPair
      ? bestPair
      : null;

  const formatSolvedRatio = (done: number, total: number) =>
    t("puzzles.hub.solvedCountTag")
      .replace("{done}", String(done))
      .replace("{total}", String(total));

  const formatReachRating = (target: number) =>
    t("puzzles.hub.reachRating").replace("{target}", String(target));

  // =================== SOLVER VIEW ===================
  if (activePuzzle) {
    const themeMeta = PUZZLE_THEMES.find((m) => m.id === activePuzzle.theme);
    const totalInQueue = activeQueue?.length ?? 1;
    const isSolved = status === "solved";
    const isRevealed = status === "revealed";
    const isFinished = isSolved || isRevealed;

    return (
      <div
        data-testid="curated-puzzle-solver"
        className="w-full max-w-[920px] mx-auto flex flex-col gap-3 pb-4"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={handleCloseSolver}
            data-testid="puzzle-back-to-hub"
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <BackIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.backToHub")}</span>
          </button>

          <div className="min-w-0 flex-1 text-center px-1">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {themeMeta
                ? getLocalizedCopy(themeMeta.title, language)
                : activeThemeLabel}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              {queueIndex + 1} / {totalInQueue}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] text-xs font-bold font-mono tabular-nums text-white">
              {rating}
            </span>
            {ratingDelta !== null && ratingDelta !== 0 && (
              <span
                className={`text-xs font-extrabold font-mono tabular-nums ${
                  ratingDelta > 0 ? "text-[#A7E16C]" : "text-[#F87171]"
                }`}
              >
                {ratingDelta > 0
                  ? t("puzzles.hub.ratingDeltaPos").replace(
                      "{delta}",
                      String(ratingDelta)
                    )
                  : t("puzzles.hub.ratingDeltaNeg").replace(
                      "{delta}",
                      String(ratingDelta)
                    )}
              </span>
            )}
          </div>
        </div>

        {/* Main Solver Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] gap-4 items-start justify-center">
          <div className="w-full max-w-[540px] mx-auto">
            <ChessBoard
              fen={boardFen || activePuzzle.fenBefore}
              orientation={activePuzzle.color}
              themeKey={themeKey}
              pieceStyle={pieceStyle}
              lastMove={lastMove}
              moveClassification={moveClassification}
              bestMoveArrow={activeBestArrow}
              threatArrow={wrongArrow}
              hintSquare={activeHintSquare}
              showCoordinates={showCoordinates}
              animationsEnabled={animationsEnabled}
              animationKey={`${activePuzzle.id}-${status}`}
              onMoveAttempt={handleMoveAttempt}
            />
          </div>

          {/* Right/Bottom Side Card */}
          <div className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white leading-snug">
                  {getLocalizedCopy(activePuzzle.title, language)}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {themeMeta
                    ? getLocalizedCopy(themeMeta.subtitle, language)
                    : ""}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                {activePuzzle.rating}
              </span>
            </div>

            {/* Turn banner */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-2)] text-xs font-semibold text-white">
              <span
                className={`w-3 h-3 rounded-full border shrink-0 ${
                  activePuzzle.color === "w"
                    ? "bg-[#F3F4F6] border-white/40"
                    : "bg-[#1E1D1B] border-white/40"
                }`}
              />
              <span>
                {activePuzzle.color === "w"
                  ? language === "ar"
                    ? "دور الأبيض — جد أفضل نقلة"
                    : language === "fr"
                      ? "Trait aux Blancs — trouvez le meilleur coup"
                      : "White to move — find the best tactic"
                  : language === "ar"
                    ? "دور الأسود — جد أفضل نقلة"
                    : language === "fr"
                      ? "Trait aux Noirs — trouvez le meilleur coup"
                      : "Black to move — find the best tactic"}
              </span>
            </div>

            {/* Status Feedback */}
            {status === "wrong" && (
              <div className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 px-3 py-2.5 flex items-start gap-2 text-xs text-[#FECACA]">
                <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                <span>
                  {t("puzzles.hub.themeWrong").replace(
                    "{san}",
                    wrongSan ?? ""
                  )}
                </span>
              </div>
            )}

            {isSolved && (
              <div className="rounded-lg bg-[#81B64C]/15 border border-[#81B64C]/40 px-3 py-2.5 flex flex-col gap-1.5 text-xs text-[#E4F7CE]">
                <div className="flex items-center gap-2 font-bold text-[#A7E16C]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {t("puzzles.hub.themeCorrect").replace(
                      "{san}",
                      activePuzzle.bestMoveSan
                    )}
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-white/90">
                  {getLocalizedCopy(activePuzzle.explanation, language)}
                </p>
              </div>
            )}

            {isRevealed && (
              <div className="rounded-lg bg-[#F7C631]/12 border border-[#F7C631]/35 px-3 py-2.5 flex flex-col gap-1.5 text-xs text-[#FDE68A]">
                <div className="font-bold font-mono" dir="ltr">
                  {activePuzzle.bestMoveSan}
                </div>
                <p className="text-[12px] leading-relaxed text-white/90">
                  {getLocalizedCopy(activePuzzle.explanation, language)}
                </p>
              </div>
            )}

            {isFinished && activePuzzle.pvLine.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums"
                dir="ltr"
              >
                {activePuzzle.pvLine.map((san, idx) => (
                  <span
                    key={`${san}-${idx}`}
                    className={`px-2 py-0.5 rounded-md ${
                      idx === 0
                        ? "bg-[#81B64C]/25 text-[#A7E16C] font-bold"
                        : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                    }`}
                  >
                    {san}
                  </span>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!isFinished ? (
                <>
                  <button
                    type="button"
                    onClick={handleHint}
                    data-testid="puzzle-hint-btn"
                    className="flex-1 min-w-[100px] min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Lightbulb className="w-4 h-4 text-[#F7C631] shrink-0" />
                    <span>{t("puzzles.hint")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReveal}
                    data-testid="puzzle-reveal-btn"
                    className="flex-1 min-w-[110px] min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    <span>{t("puzzles.solution")}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleRetryCurrent}
                    className="min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPuzzle}
                    data-testid="puzzle-next-btn"
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-lg btn-chess-primary text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <span>{t("puzzles.hub.themeNextBtn")}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =================== HUB VIEW ===================
  return (
    <div
      data-testid="puzzles-hub-view"
      className="w-full max-w-[1120px] mx-auto flex flex-col gap-3.5 pb-24 md:pb-8"
    >
      {/* Rating Goal Bar */}
      <section
        data-testid="puzzle-rating-goal-bar"
        className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F7C631]/15 border border-[#F7C631]/30 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#F7C631]" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {t("puzzles.hub.ratingTitle")}
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="puzzle-current-rating"
                  className="text-xl sm:text-2xl font-extrabold text-white font-mono tabular-nums leading-none"
                >
                  {rating}
                </span>
                <span className="text-xs text-[#A7E16C] font-semibold truncate">
                  {formatReachRating(milestone.nextMilestone)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
            <Target className="w-4 h-4 text-[var(--text-muted)] hidden sm:block" />
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {rating} / {milestone.nextMilestone}
            </span>
          </div>
        </div>

        {/* Progress track */}
        <div
          dir="ltr"
          className="w-full h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#699A3B] via-[#81B64C] to-[#A7E16C] transition-all duration-300"
            style={{ width: `${milestone.progressPct}%` }}
          />
        </div>

        {/* Milestone shield strip (1200 -> 1400 -> 1600 -> 1800 -> 2000) */}
        <div
          className="flex items-center justify-between gap-1 px-0.5"
          dir="ltr"
        >
          {RATING_MILESTONES.map((step) => {
            const reached = rating >= step;
            const isNext = step === milestone.nextMilestone && !reached;
            return (
              <div key={step} className="flex items-center gap-1 min-w-0">
                <Shield
                  className={`w-3.5 h-3.5 shrink-0 ${
                    reached
                      ? "text-[#F7C631] fill-[#F7C631]/25"
                      : isNext
                        ? "text-[#A7E16C]"
                        : "text-[var(--text-muted)]/45"
                  }`}
                />
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold ${
                    reached
                      ? "text-[#F7C631]"
                      : isNext
                        ? "text-white"
                        : "text-[var(--text-muted)]/60"
                  }`}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mode Switcher: Themes | My Blunders */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={t("section.puzzles")}
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "themes"}
            data-testid="puzzles-mode-themes"
            onClick={() => setMode("themes")}
            className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === "themes"
                ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <Puzzle className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.tabThemes")}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "blunders"}
            data-testid="puzzles-mode-blunders"
            onClick={() => setMode("blunders")}
            className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === "blunders"
                ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.tabMyBlunders")}</span>
            {(dueBlunderCount > 0 || puzzles.length > 0) && (
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  mode === "blunders" ? "text-white/90" : "text-[#A7E16C]"
                }`}
              >
                {dueBlunderCount > 0 ? dueBlunderCount : puzzles.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mode Content */}
      {mode === "blunders" ? (
        <PuzzleTrainerModal
          open={true}
          embedded={true}
          puzzles={puzzles}
          themeKey={themeKey}
          pieceStyle={pieceStyle}
          soundPack={soundPack}
          soundEnabled={soundEnabled}
          animationsEnabled={animationsEnabled}
          showCoordinates={showCoordinates}
          isSignedIn={isSignedIn}
          onClose={() => setMode("themes")}
          onUpdatePuzzle={handleWrappedUpdatePuzzle}
          onDeletePuzzle={onDeletePuzzle}
        />
      ) : (
        <>
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm sm:text-base font-bold text-white">
              {t("puzzles.hub.themesHeading")}
            </h2>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {formatSolvedRatio(
                solvedIds.filter((id) =>
                  CURATED_THEMED_PUZZLES.some((p) => p.id === id)
                ).length,
                CURATED_THEMED_PUZZLES.length
              )}
            </span>
          </div>

          <div
            data-testid="puzzle-themes-grid"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3"
          >
            {PUZZLE_THEMES.map((theme) => {
              const list = puzzlesByTheme.get(theme.id) ?? [];
              const preview =
                CURATED_THEMED_PUZZLES.find(
                  (p) => p.id === theme.previewPuzzleId
                ) ?? list[0];
              if (!preview) return null;

              const doneCount = list.filter((p) => solvedSet.has(p.id)).length;
              const isRecommended = recommendedThemes.has(theme.id);
              const pair = parseUciPair(preview.bestMoveUci);
              const arrows = [
                ...(pair
                  ? [
                      {
                        from: pair.from,
                        to: pair.to,
                        color: preview.previewArrowColor ?? ("green" as const),
                      },
                    ]
                  : []),
                ...(preview.secondaryArrow ? [preview.secondaryArrow] : []),
              ];

              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`puzzle-theme-card-${theme.id}`}
                  onClick={() => openThemeQueue(theme.id)}
                  className="group rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[#81B64C]/60 p-2.5 flex flex-col gap-2 text-start transition-colors shadow-xs"
                >
                  <div className="flex items-start justify-between gap-1.5 min-h-[20px]">
                    <span className="text-xs sm:text-sm font-bold text-white leading-tight line-clamp-2">
                      {getLocalizedCopy(theme.title, language)}
                    </span>
                    {doneCount === list.length && list.length > 0 && (
                      <CheckCircle2 className="w-4 h-4 text-[#A7E16C] shrink-0" />
                    )}
                  </div>

                  <div className="w-full aspect-square rounded-lg overflow-hidden border border-black/30">
                    <MiniChessBoard
                      fen={preview.fenBefore}
                      orientation={preview.color}
                      themeKey={themeKey}
                      pieceStyle={pieceStyle}
                      cropWindow={preview.cropWindow ?? null}
                      arrows={arrows}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-1 min-h-[18px]">
                    <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                      {formatSolvedRatio(doneCount, list.length)}
                    </span>
                    {isRecommended && (
                      <span
                        data-testid={`puzzle-recommended-${theme.id}`}
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#A7E16C] whitespace-nowrap truncate max-w-[110px]"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {t("puzzles.hub.recommendedBadge")}
                        </span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Floating primary Start Solving button above mobile bottom nav */}
          <div className="fixed bottom-[calc(var(--bottom-nav-height,56px)+12px+env(safe-area-inset-bottom))] inset-x-4 md:sticky md:bottom-4 md:inset-x-auto md:mx-auto md:w-full md:max-w-xs z-30 pointer-events-none flex justify-center">
            <button
              type="button"
              data-testid="puzzle-start-solving-cta"
              onClick={openSmartQueue}
              className="pointer-events-auto w-full max-w-sm min-h-[48px] px-6 py-3 rounded-xl btn-chess-primary text-sm sm:text-base font-extrabold shadow-[0_8px_28px_rgba(0,0,0,0.48)] flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{t("puzzles.hub.startSolvingCta")}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
