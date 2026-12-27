import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Infinity as InfinityIcon,
  RotateCcw,
  Share2,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import type {
  MoveClassification,
  PuzzleRushMode,
  PuzzleRushStats,
  UnifiedPuzzle,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChessBoard } from "@/components/ChessBoard";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import {
  applyPuzzleSetupMove,
  validateUserSolutionMove,
  type PuzzleSetupResult,
} from "@/lib/puzzleSources";
import {
  RUSH_BLITZ_SECONDS,
  RUSH_MAX_STRIKES,
  applyRushRunResult,
  formatRushTimer,
  selectNextRushPuzzle,
  type RushRunHistoryItem,
} from "@/lib/puzzleRush";
import { ShareCardModal } from "@/components/common/ShareCardModal";

interface PuzzleRushViewProps {
  mode: PuzzleRushMode;
  stats: PuzzleRushStats;
  extraPuzzles?: readonly UnifiedPuzzle[];
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  playerName?: string;
  playerAvatarUrl?: string | null;
  onSaveStats: (nextStats: PuzzleRushStats) => void;
  onExit: () => void;
}

type RushPhase = "playing" | "summary";
type RushEndReason = "time_up" | "strikes";

function buildSolutionSanTokens(
  startFen: string,
  solutionMoves: string[]
): string[] {
  const tokens: string[] = [];
  try {
    const chess = new Chess(startFen);
    for (const uci of solutionMoves) {
      if (!uci || uci.length < 4) break;
      const mv = chess.move({
        from: uci.slice(0, 2).toLowerCase(),
        to: uci.slice(2, 4).toLowerCase(),
        promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
      });
      if (!mv) break;
      tokens.push(mv.san);
    }
  } catch {
    return solutionMoves;
  }
  return tokens;
}

function parseUciPair(uci: string | undefined): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  return {
    from: uci.slice(0, 2).toLowerCase(),
    to: uci.slice(2, 4).toLowerCase(),
  };
}

export function PuzzleRushView({
  mode,
  stats,
  extraPuzzles = [],
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  playerName,
  playerAvatarUrl,
  onSaveStats,
  onExit,
}: PuzzleRushViewProps) {
  const { isRtl, t } = useLanguage();
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [phase, setPhase] = useState<RushPhase>("playing");
  const [endReason, setEndReason] = useState<RushEndReason>("strikes");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(
    mode === "blitz3" ? RUSH_BLITZ_SECONDS : 0
  );
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [runHistory, setRunHistory] = useState<RushRunHistoryItem[]>([]);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [reviewStep, setReviewStep] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  // Active puzzle state
  const [currentPuzzle, setCurrentPuzzle] = useState<UnifiedPuzzle | null>(null);
  const [currentSetup, setCurrentSetup] = useState<PuzzleSetupResult | null>(
    null
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [stepFen, setStepFen] = useState("");
  const [boardFen, setBoardFen] = useState("");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [wrongArrow, setWrongArrow] = useState<{
    from: string;
    to: string;
    color: "red";
  } | null>(null);
  const [moveClassification, setMoveClassification] =
    useState<MoveClassification | null>(null);
  const [flashState, setFlashState] = useState<"correct" | "wrong" | null>(null);
  const [awaitingStep, setAwaitingStep] = useState(false);

  // Mutable refs for 0ms deterministic state transitions and timer cleanup
  const usedIdsRef = useRef<Set<string>>(new Set());
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const strikesRef = useRef(0);
  const runEndedRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const blitzEndTimestampRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const loadPuzzleInstant = useCallback(
    (nextStreak: number, prevId: string | null) => {
      const next = selectNextRushPuzzle({
        streak: nextStreak,
        usedIds: usedIdsRef.current,
        extraPuzzles,
        lastPuzzleId: prevId,
      });
      usedIdsRef.current.add(next.id);

      let setup: PuzzleSetupResult;
      try {
        setup = applyPuzzleSetupMove(next);
      } catch {
        const fallbackChess = new Chess();
        setup = {
          startFen: fallbackChess.fen(),
          setupMove: null,
          playerColor: "w",
          solutionMoves: next.moves.filter(Boolean),
        };
      }

      setCurrentPuzzle(next);
      setCurrentSetup(setup);
      setStepIndex(0);
      setStepFen(setup.startFen);
      setBoardFen(setup.startFen);
      setLastMove(
        setup.setupMove
          ? { from: setup.setupMove.from, to: setup.setupMove.to }
          : null
      );
      setWrongArrow(null);
      setMoveClassification(null);
      setAwaitingStep(false);
    },
    [extraPuzzles]
  );

  const finishRun = useCallback(
    (reason: RushEndReason) => {
      if (runEndedRef.current) return;
      runEndedRef.current = true;
      clearPendingTimers();
      setAwaitingStep(false);
      setEndReason(reason);

      const { nextStats, isNewRecord: brokeBest } = applyRushRunResult(
        stats,
        mode,
        scoreRef.current
      );
      setIsNewRecord(brokeBest);
      onSaveStats(nextStats);
      setReviewIndex(null);
      setReviewStep(0);
      setPhase("summary");

      if (soundEnabled) {
        playChessSound("end", soundPack);
      }
    },
    [clearPendingTimers, mode, onSaveStats, soundEnabled, soundPack, stats]
  );

  const startFreshRun = useCallback(() => {
    clearPendingTimers();
    usedIdsRef.current = new Set();
    scoreRef.current = 0;
    streakRef.current = 0;
    strikesRef.current = 0;
    runEndedRef.current = false;

    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setStrikes(0);
    setIsNewRecord(false);
    setRunHistory([]);
    setReviewIndex(null);
    setReviewStep(0);
    setShareOpen(false);
    setFlashState(null);
    setPhase("playing");

    loadPuzzleInstant(0, null);

    if (mode === "blitz3") {
      setSecondsLeft(RUSH_BLITZ_SECONDS);
      blitzEndTimestampRef.current = Date.now() + RUSH_BLITZ_SECONDS * 1000;
      countdownTimerRef.current = window.setInterval(() => {
        if (runEndedRef.current || blitzEndTimestampRef.current === null) return;
        const remainingMs = blitzEndTimestampRef.current - Date.now();
        const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
        setSecondsLeft(remainingSec);
        if (remainingMs <= 0) {
          setSecondsLeft(0);
          finishRun("time_up");
        }
      }, 250);
    } else {
      blitzEndTimestampRef.current = null;
      setSecondsLeft(0);
    }
  }, [clearPendingTimers, finishRun, loadPuzzleInstant, mode]);

  useEffect(() => {
    startFreshRun();
    return () => {
      clearPendingTimers();
    };
    // Initialize a run whenever mode changes or component mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const triggerFlash = useCallback((kind: "correct" | "wrong") => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    setFlashState(kind);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashState(null);
      flashTimerRef.current = null;
    }, 280);
  }, []);

  const handleMoveAttempt = useCallback(
    (from: string, to: string, promotion = "q"): boolean => {
      if (
        phase !== "playing" ||
        runEndedRef.current ||
        awaitingStep ||
        !currentPuzzle ||
        !currentSetup
      ) {
        return false;
      }

      const expectedUci = currentSetup.solutionMoves[stepIndex];
      if (!expectedUci) return false;

      const check = validateUserSolutionMove(
        stepFen,
        from,
        to,
        expectedUci,
        promotion
      );
      if (!check.legal || !check.fenAfter) return false;

      setLastMove({ from, to });

      if (check.isCorrect) {
        setBoardFen(check.fenAfter);
        setWrongArrow(null);

        const nextReplyUci = currentSetup.solutionMoves[stepIndex + 1];
        const hasMorePlayerMoves =
          !check.isImmediateMate &&
          typeof nextReplyUci === "string" &&
          nextReplyUci.length >= 4 &&
          stepIndex + 2 < currentSetup.solutionMoves.length;

        if (hasMorePlayerMoves) {
          setMoveClassification("best");
          setAwaitingStep(true);
          if (soundEnabled) {
            try {
              const chessAfter = new Chess(check.fenAfter);
              playChessSound(
                chessAfter.inCheck() ? "check" : "move",
                soundPack
              );
            } catch {
              playChessSound("move", soundPack);
            }
          }

          replyTimerRef.current = window.setTimeout(() => {
            if (runEndedRef.current) return;
            try {
              const chessReply = new Chess(check.fenAfter!);
              const replyMove = chessReply.move({
                from: nextReplyUci.slice(0, 2).toLowerCase(),
                to: nextReplyUci.slice(2, 4).toLowerCase(),
                promotion:
                  nextReplyUci.length > 4
                    ? nextReplyUci[4].toLowerCase()
                    : undefined,
              });
              if (replyMove) {
                const replyFen = chessReply.fen();
                setStepFen(replyFen);
                setBoardFen(replyFen);
                setLastMove({ from: replyMove.from, to: replyMove.to });
                setStepIndex((prev) => prev + 2);
                setMoveClassification(null);
                if (soundEnabled) {
                  playChessSound(
                    chessReply.inCheck() ? "check" : "move",
                    soundPack
                  );
                }
              }
            } finally {
              setAwaitingStep(false);
            }
          }, 220);

          return true;
        }

        // Puzzle solved! Crisp chime + green flash + instant 0ms advance (score + 1)
        if (soundEnabled) {
          try {
            const chessAfter = new Chess(check.fenAfter);
            playChessSound(
              chessAfter.isCheckmate() || chessAfter.inCheck()
                ? "check"
                : "brilliant",
              soundPack
            );
          } catch {
            playChessSound("brilliant", soundPack);
          }
        }

        const nextScore = scoreRef.current + 1;
        const nextStreak = streakRef.current + 1;
        scoreRef.current = nextScore;
        streakRef.current = nextStreak;
        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));

        const solutionSanTokens = buildSolutionSanTokens(
          currentSetup.startFen,
          currentSetup.solutionMoves
        );
        setRunHistory((prev) => [
          ...prev,
          {
            puzzle: currentPuzzle,
            solved: true,
            solutionSanTokens,
            streakAtAttempt: nextStreak,
          },
        ]);

        triggerFlash("correct");
        loadPuzzleInstant(nextStreak, currentPuzzle.id);
        return true;
      }

      // Wrong move: error thud + red X strike + brief 300ms flash + immediate advance / game over
      setBoardFen(check.fenAfter);
      setWrongArrow({ from, to, color: "red" });
      setMoveClassification("blunder");
      setAwaitingStep(true);

      if (soundEnabled) {
        playChessSound("blunder", soundPack);
      }

      const nextStrikes = strikesRef.current + 1;
      const attemptStreak = streakRef.current;
      strikesRef.current = nextStrikes;
      streakRef.current = 0;
      setStrikes(nextStrikes);
      setStreak(0);

      const solutionSanTokens = buildSolutionSanTokens(
        currentSetup.startFen,
        currentSetup.solutionMoves
      );
      setRunHistory((prev) => [
        ...prev,
        {
          puzzle: currentPuzzle,
          solved: false,
          playedSan: check.san ?? `${from}${to}`,
          solutionSanTokens,
          streakAtAttempt: attemptStreak,
        },
      ]);

      triggerFlash("wrong");

      const solvedId = currentPuzzle.id;
      advanceTimerRef.current = window.setTimeout(() => {
        if (runEndedRef.current) return;
        if (nextStrikes >= RUSH_MAX_STRIKES) {
          finishRun("strikes");
        } else {
          loadPuzzleInstant(0, solvedId);
        }
      }, 300);

      return true;
    },
    [
      awaitingStep,
      currentPuzzle,
      currentSetup,
      finishRun,
      loadPuzzleInstant,
      phase,
      soundEnabled,
      soundPack,
      stepFen,
      stepIndex,
      triggerFlash,
    ]
  );

  // Compute board state when reviewing a puzzle from the summary list
  const reviewData = useMemo(() => {
    if (reviewIndex === null) return null;
    const item = runHistory[reviewIndex];
    if (!item) return null;

    let setup: PuzzleSetupResult;
    try {
      setup = applyPuzzleSetupMove(item.puzzle);
    } catch {
      return null;
    }

    const totalPlies = setup.solutionMoves.length;
    const clampedStep = Math.max(0, Math.min(totalPlies, reviewStep));
    const chess = new Chess(setup.startFen);
    let lastMv: { from: string; to: string } | null = setup.setupMove
      ? { from: setup.setupMove.from, to: setup.setupMove.to }
      : null;

    for (let i = 0; i < clampedStep; i++) {
      const uci = setup.solutionMoves[i];
      if (!uci || uci.length < 4) break;
      const mv = chess.move({
        from: uci.slice(0, 2).toLowerCase(),
        to: uci.slice(2, 4).toLowerCase(),
        promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
      });
      if (!mv) break;
      lastMv = { from: mv.from, to: mv.to };
    }

    const nextExpectedUci =
      clampedStep < totalPlies ? setup.solutionMoves[clampedStep] : undefined;
    const bestArrow = parseUciPair(nextExpectedUci);

    return {
      item,
      setup,
      fen: chess.fen(),
      lastMove: lastMv,
      bestArrow,
      totalPlies,
      clampedStep,
    };
  }, [reviewIndex, reviewStep, runHistory]);

  const personalBestForMode =
    mode === "blitz3" ? stats.bestBlitz3 : stats.bestSurvival;

  // =================== SUMMARY & REVIEW VIEW ===================
  if (phase === "summary") {
    if (reviewData) {
      const { item, setup, fen, lastMove: revLastMove, bestArrow, totalPlies, clampedStep } =
        reviewData;
      return (
        <div
          data-testid="puzzle-rush-review-view"
          className="w-full max-w-[920px] mx-auto flex flex-col gap-3 pb-8"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]">
            <button
              type="button"
              data-testid="puzzle-rush-back-to-summary"
              onClick={() => {
                setReviewIndex(null);
                setReviewStep(0);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <BackIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{t("puzzles.rush.backToSummary")}</span>
            </button>

            <div className="flex items-center gap-2 text-xs font-bold text-white" dir="ltr">
              <span
                className={`px-2 py-0.5 rounded font-mono ${
                  item.solved
                    ? "bg-[#26C2A3]/18 text-[#5EEAD4]"
                    : "bg-[#EF4444]/18 text-[#F87171]"
                }`}
              >
                {item.solved
                  ? t("puzzles.rush.solvedTag")
                  : t("puzzles.rush.missedTag")}
              </span>
              <span className="font-mono tabular-nums text-[#F7C631]">
                {item.puzzle.rating}
              </span>
            </div>

            <button
              type="button"
              onClick={onExit}
              aria-label={t("puzzles.rush.exitLabel")}
              className="w-9 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)] gap-4 items-start justify-center">
            <div className="w-full max-w-[520px] mx-auto">
              <ChessBoard
                fen={fen}
                orientation={setup.playerColor}
                themeKey={themeKey}
                pieceStyle={pieceStyle}
                lastMove={revLastMove}
                bestMoveArrow={bestArrow}
                showCoordinates={showCoordinates}
                animationsEnabled={animationsEnabled}
                animationKey={`rush-rev-${item.puzzle.id}-${clampedStep}`}
              />
            </div>

            <div className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  {setup.playerColor === "w"
                    ? t("puzzles.turnWhite")
                    : t("puzzles.turnBlack")}
                </span>
                <span
                  dir="ltr"
                  className="text-xs font-mono tabular-nums text-[var(--text-secondary)]"
                >
                  {clampedStep} / {totalPlies}
                </span>
              </div>

              {item.playedSan && (
                <div className="px-3 py-2 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/30 text-xs flex items-center justify-between gap-2">
                  <span className="text-[#FCA5A5] font-semibold">
                    {t("puzzles.rush.yourMove")}
                  </span>
                  <span dir="ltr" className="font-mono font-bold text-white">
                    {item.playedSan}
                  </span>
                </div>
              )}

              <div className="px-3 py-2.5 rounded-lg bg-[#26C2A3]/10 border border-[#26C2A3]/30 flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#5EEAD4]">
                  {t("puzzles.rush.solutionLabel")}
                </div>
                <div
                  dir="ltr"
                  className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-white"
                >
                  {item.solutionSanTokens.map((san, idx) => (
                    <button
                      key={`${san}-${idx}`}
                      type="button"
                      onClick={() => setReviewStep(idx + 1)}
                      className={`px-2 py-1 rounded transition-colors ${
                        clampedStep === idx + 1
                          ? "bg-[#26C2A3] text-[#141311] font-bold"
                          : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white"
                      }`}
                    >
                      {san}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1" dir="ltr">
                <button
                  type="button"
                  onClick={() => setReviewStep(0)}
                  disabled={clampedStep === 0}
                  className="min-h-[40px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReviewStep((s) => Math.max(0, s - 1))}
                  disabled={clampedStep === 0}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setReviewStep((s) => Math.min(totalPlies, s + 1))
                  }
                  disabled={clampedStep >= totalPlies}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-lg btn-chess-primary disabled:opacity-40 text-xs font-bold flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        data-testid="puzzle-rush-summary-card"
        className="w-full max-w-[680px] mx-auto flex flex-col gap-4 pb-8 pt-1"
      >
        <div className="rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-5 sm:p-6 flex flex-col gap-5 shadow-[var(--shadow-card)]">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#F7C631]/15 border border-[#F7C631]/35 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-[#F7C631]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                  {mode === "blitz3"
                    ? t("puzzles.rush.summaryTitleBlitz3")
                    : t("puzzles.rush.summaryTitleSurvival")}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {endReason === "time_up"
                    ? t("puzzles.rush.timeUp")
                    : t("puzzles.rush.threeStrikes")}
                </p>
              </div>
            </div>

            {isNewRecord && (
              <span
                data-testid="puzzle-rush-new-record"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7C631]/20 border border-[#F7C631]/50 text-[#F7C631] text-xs font-extrabold shrink-0"
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>{t("puzzles.rush.newRecord")}</span>
              </span>
            )}
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 text-center">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                {t("puzzles.rush.scoreLabel")}
              </div>
              <div
                data-testid="puzzle-rush-final-score"
                dir="ltr"
                className="text-2xl font-black text-[#A7E16C] font-mono tabular-nums mt-0.5"
              >
                {score}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 text-center">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                {t("puzzles.rush.bestStreakLabel")}
              </div>
              <div
                dir="ltr"
                className="text-2xl font-black text-white font-mono tabular-nums mt-0.5"
              >
                {bestStreak}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 text-center">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                {mode === "blitz3"
                  ? t("puzzles.rush.bestBlitz3")
                  : t("puzzles.rush.bestSurvival")}
              </div>
              <div
                dir="ltr"
                className="text-2xl font-black text-[#F7C631] font-mono tabular-nums mt-0.5"
              >
                {personalBestForMode}
              </div>
            </div>
          </div>

          {/* Attempted Puzzles List */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
              <span>{t("puzzles.rush.reviewHeading")}</span>
              <span dir="ltr" className="font-mono tabular-nums text-[var(--text-muted)]">
                {runHistory.length}
              </span>
            </div>

            {runHistory.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-3 text-center rounded-xl bg-[var(--surface-2)]/40">
                {t("puzzles.rush.noAttempts")}
              </p>
            ) : (
              <div
                data-testid="puzzle-rush-history-list"
                className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pe-0.5"
              >
                {runHistory.map((entry, idx) => (
                  <button
                    key={`${entry.puzzle.id}-${idx}`}
                    type="button"
                    data-testid={`puzzle-rush-history-item-${idx}`}
                    onClick={() => {
                      setReviewIndex(idx);
                      setReviewStep(0);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--surface-2)]/65 hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-start transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                          entry.solved
                            ? "bg-[#26C2A3]/20 text-[#5EEAD4]"
                            : "bg-[#EF4444]/20 text-[#F87171]"
                        }`}
                      >
                        {entry.solved ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <X className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span
                        dir="ltr"
                        className="text-xs font-mono font-bold text-white truncate"
                      >
                        #{idx + 1} · {entry.solutionSanTokens[0] ?? "—"}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0"
                    >
                      {entry.puzzle.rating}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="puzzle-rush-play-again"
              onClick={startFreshRun}
              className="flex-1 min-w-[140px] min-h-[44px] px-4 py-2.5 rounded-xl btn-chess-primary text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current shrink-0" />
              <span>{t("puzzles.rush.playAgain")}</span>
            </button>

            <button
              type="button"
              data-testid="puzzle-rush-share-btn"
              onClick={() => setShareOpen(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#26C2A3]/18 hover:bg-[#26C2A3]/28 border border-[#26C2A3]/45 text-[#5EEAD4] text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>{t("shareCard.resultAction")}</span>
            </button>

            <button
              type="button"
              data-testid="puzzle-rush-back-hub"
              onClick={onExit}
              className="flex-1 min-w-[140px] min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <BackIcon className="w-4 h-4 shrink-0" />
              <span>{t("puzzles.rush.backToPuzzles")}</span>
            </button>
          </div>
        </div>

        <ShareCardModal
          open={shareOpen}
          onOpenChange={setShareOpen}
          payload={{
            template: "puzzle_rush",
            mode,
            score,
            bestStreak,
            personalBest: personalBestForMode,
            isNewRecord,
            endReason,
            playerName: playerName?.trim() || t("app.name"),
            avatarUrl: playerAvatarUrl ?? null,
          }}
        />
      </div>
    );
  }

  // =================== ACTIVE RUSH BOARD VIEW (FOCUS MODE) ===================
  const urgentClock = mode === "blitz3" && secondsLeft <= 20;

  return (
    <div
      data-testid="puzzle-rush-active"
      className="w-full max-w-[680px] mx-auto flex flex-col gap-2.5 pb-4"
    >
      {/* Slim Distraction-Free Top Bar */}
      <div
        data-testid="puzzle-rush-top-bar"
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]"
      >
        {/* Score & Streak */}
        <div className="flex items-center gap-2.5 min-w-0" dir="ltr">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#81B64C]/18 border border-[#81B64C]/40">
            <Check className="w-4 h-4 text-[#A7E16C] shrink-0" />
            <span
              data-testid="puzzle-rush-score"
              className="text-base font-black text-white font-mono tabular-nums leading-none"
            >
              {score}
            </span>
          </div>

          {streak >= 2 && (
            <div className="hidden sm:flex items-center gap-1 text-xs font-extrabold text-[#F7C631] font-mono tabular-nums">
              <Flame className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>{streak}</span>
            </div>
          )}
        </div>

        {/* Center Timer (3-Min) or Survival Badge */}
        <div className="flex items-center justify-center" dir="ltr">
          {mode === "blitz3" ? (
            <div
              data-testid="puzzle-rush-timer"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-mono text-base font-black tabular-nums transition-colors ${
                urgentClock
                  ? "bg-[#EF4444]/18 border-[#EF4444]/50 text-[#FCA5A5]"
                  : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-white"
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatRushTimer(secondsLeft)}</span>
            </div>
          ) : (
            <div
              data-testid="puzzle-rush-survival-badge"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] text-xs font-bold text-[#5EEAD4]"
            >
              <InfinityIcon className="w-4 h-4 shrink-0" />
              <span>{t("puzzles.rush.survivalBtn")}</span>
            </div>
          )}
        </div>

        {/* 3 Strikes + Exit Button */}
        <div className="flex items-center gap-2 shrink-0" dir="ltr">
          <div
            data-testid="puzzle-rush-strikes"
            className="flex items-center gap-1"
            aria-label={`${strikes}/${RUSH_MAX_STRIKES}`}
          >
            {Array.from({ length: RUSH_MAX_STRIKES }).map((_, idx) => {
              const hit = idx < strikes;
              return (
                <span
                  key={idx}
                  data-testid={`puzzle-rush-strike-${idx}`}
                  data-hit={hit ? "true" : "false"}
                  className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                    hit
                      ? "bg-[#EF4444]/25 border-[#EF4444]/60 text-[#F87171]"
                      : "bg-[var(--surface-2)]/70 border-[var(--border-subtle)] text-[var(--text-muted)]/45"
                  }`}
                >
                  <X className="w-3.5 h-3.5 stroke-[2.75]" />
                </span>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="puzzle-rush-exit"
            aria-label={t("puzzles.rush.exitLabel")}
            onClick={() => {
              clearPendingTimers();
              runEndedRef.current = true;
              onExit();
            }}
            className="w-8 h-8 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact Turn & Rating Strip */}
      {currentPuzzle && currentSetup && (
        <div className="flex items-center justify-between gap-2 px-1 text-xs">
          <span className="font-bold text-white flex items-center gap-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                currentSetup.playerColor === "w"
                  ? "bg-white border-white/80"
                  : "bg-[#181715] border-white/50"
              }`}
            />
            <span>
              {currentSetup.playerColor === "w"
                ? t("puzzles.turnWhite")
                : t("puzzles.turnBlack")}
            </span>
          </span>

          <span
            dir="ltr"
            className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]"
          >
            {t("puzzles.rush.ratingBadge").replace(
              "{rating}",
              String(currentPuzzle.rating)
            )}
          </span>
        </div>
      )}

      {/* Board with instant non-blocking green/red flash ring */}
      {currentPuzzle && currentSetup && (
        <div
          className={`relative w-full max-w-[540px] mx-auto rounded-lg transition-shadow duration-150 ${
            flashState === "correct"
              ? "ring-4 ring-[#81B64C]/85"
              : flashState === "wrong"
                ? "ring-4 ring-[#EF4444]/85"
                : ""
          }`}
        >
          <ChessBoard
            fen={boardFen || currentSetup.startFen}
            orientation={currentSetup.playerColor}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            lastMove={lastMove}
            moveClassification={moveClassification}
            threatArrow={wrongArrow}
            showCoordinates={showCoordinates}
            animationsEnabled={animationsEnabled}
            animationKey={`rush-${currentPuzzle.id}-${stepIndex}`}
            onMoveAttempt={handleMoveAttempt}
          />

          {flashState && (
            <div
              data-testid={`puzzle-rush-flash-${flashState}`}
              className={`pointer-events-none absolute inset-0 rounded-lg border-2 ${
                flashState === "correct"
                  ? "bg-[#81B64C]/12 border-[#81B64C]/60"
                  : "bg-[#EF4444]/16 border-[#EF4444]/70"
              }`}
            />
          )}
        </div>
      )}
    </div>
  );
}
