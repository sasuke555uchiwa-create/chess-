import React from "react";
import { motion } from "framer-motion";
import { Drawer } from "vaul";
import {
  Bot,
  CheckCircle2,
  Crown,
  Flame,
  Heart,
  Lightbulb,
  Loader2,
  LogOut,
  Puzzle,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  formatEvalPawns,
  getLocalizedCopy,
  type MicroChallengeType,
  type OpeningCourseDefinition,
  type OpeningCourseNode,
} from "@/lib/openingCourses";
import type { BoardThemeKey, PieceStyleKey } from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";
import { renderBiDiChessText } from "@/lib/bidiText";
import { getStrategicMoveClue } from "@/lib/learnStrategicHints";
import { buildSpotTheIdeaPrompt, computeBlindRecallScore } from "@/lib/srsEngine";
import type {
  ActiveDrillSession,
  AltMoveComparison,
  CompareViewMode,
  DrillLearnMode,
  LessonSummaryStats,
  WrongMoveComparison,
} from "./learnTypes";

interface LearnDrillViewProps {
  activeCourse: OpeningCourseDefinition;
  activeDrill: ActiveDrillSession;
  boardFen: string;
  stepIdx: number;
  lastMove: { from: string; to: string } | null;
  hintSquare: string | null;
  bestMoveArrow: { from: string; to: string; color?: string } | null;
  wrongComparison: WrongMoveComparison | null;
  altComparison: AltMoveComparison | null;
  switchLineSheetOpen: boolean;
  onChangeSwitchLineSheetOpen: (open: boolean) => void;
  loadingContinuation: boolean;
  compareView: CompareViewMode;
  drillStatus: "playing" | "waiting_reply" | "completed" | "alternative" | "wrong";
  feedback: string | null;
  usedHelpInDrill: boolean;
  drillMode: DrillLearnMode;
  onChangeDrillMode: (mode: DrillLearnMode) => void;
  spotIdeaState: { stepKey: string; selectedId: string | null; unlocked: boolean };
  onChangeSpotIdeaState: (next: {
    stepKey: string;
    selectedId: string | null;
    unlocked: boolean;
  }) => void;
  hearts: number;
  onRefillHearts: () => void;
  spotSquareFeedback: {
    stepKey: string;
    square: string;
    status: "correct" | "wrong";
  } | null;
  planQuizState: {
    stepKey: string;
    selectedId: string | null;
    answeredCorrect: boolean;
  };
  drillCombo: number;
  drillMaxCombo: number;
  stepMissedCount: number;
  completedSteps: number;
  stepSnapshotsCount: number;
  whyBanner: { moveSan: string; text: string } | null;
  lessonSummary: LessonSummaryStats | null;
  liveEvalPawns: number;
  totalStreak: number;
  totalXp: number;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  BackIcon: React.ComponentType<{ className?: string }>;
  ForwardIcon: React.ComponentType<{ className?: string }>;
  resolveExpectedSanWithOverride: (fen: string, fallbackSan: string) => string;
  onClearHintArrows: () => void;
  onExitDrill: () => void;
  onReplayDrill: () => void;
  onStartNextNode: (node: OpeningCourseNode) => void;
  onStepBack: () => void;
  onDrillHint: () => void;
  onDrillMove: (from: string, to: string, promotion?: string) => boolean;
  onSpotSquareClick: (square: string) => void;
  onPlanQuizChoice: (opt: { id: string; label: string; isCorrect: boolean }) => void;
  onSelectAltPill: (pill: "best" | "alt") => void;
  onSelectComparePill: (pill: "best" | "played") => void;
  onExitWrongComparison: () => void;
  onStayOnTrack: () => void;
  onAdoptNewLine: () => Promise<void>;
  onStartEnginePlay: (finalFen: string) => void;
  onStartSimilarPuzzles: () => void;
}

export function LearnDrillView({
  activeCourse,
  activeDrill,
  boardFen,
  stepIdx,
  lastMove,
  hintSquare,
  bestMoveArrow,
  wrongComparison,
  altComparison,
  switchLineSheetOpen,
  onChangeSwitchLineSheetOpen,
  loadingContinuation,
  compareView,
  drillStatus,
  feedback,
  usedHelpInDrill,
  drillMode,
  onChangeDrillMode,
  spotIdeaState,
  onChangeSpotIdeaState,
  hearts,
  onRefillHearts,
  spotSquareFeedback,
  planQuizState,
  drillCombo,
  drillMaxCombo,
  stepMissedCount,
  completedSteps,
  stepSnapshotsCount,
  whyBanner,
  lessonSummary,
  liveEvalPawns,
  totalStreak,
  totalXp,
  themeKey,
  pieceStyle,
  animationsEnabled,
  showCoordinates,
  BackIcon,
  ForwardIcon,
  resolveExpectedSanWithOverride,
  onClearHintArrows,
  onExitDrill,
  onReplayDrill,
  onStartNextNode,
  onStepBack,
  onDrillHint,
  onDrillMove,
  onSpotSquareClick,
  onPlanQuizChoice,
  onSelectAltPill,
  onSelectComparePill,
  onExitWrongComparison,
  onStayOnTrack,
  onAdoptNewLine,
  onStartEnginePlay,
  onStartSimilarPuzzles,
}: LearnDrillViewProps) {
  const { language, isRtl, t } = useLanguage();

  const totalPlayerMoves = Math.max(
    1,
    activeDrill.totalPlayerMoves || activeDrill.steps.length
  );
  const isBlindMode = drillMode === "blind";
  const isSpotIdeaMode = drillMode === "spot_idea";
  const isLessonComplete =
    drillStatus === "completed" || completedSteps >= totalPlayerMoves;
  const isBoardLockedBase = isLessonComplete || drillStatus === "waiting_reply";
  const resolvedSummary: LessonSummaryStats = lessonSummary ?? {
    accuracyPct: Math.round(
      (Math.max(0, totalPlayerMoves - stepMissedCount) / totalPlayerMoves) * 100
    ),
    xpEarned:
      (!usedHelpInDrill ? 25 : 15) +
      Math.min(30, Math.max(0, drillMaxCombo - 1) * 5),
    maxCombo: drillMaxCombo,
    finalFen: boardFen,
    firstTryCorrect: Math.max(0, totalPlayerMoves - stepMissedCount),
    totalSteps: totalPlayerMoves,
  };
  const progressPct = Math.round(
    (Math.min(
      isLessonComplete ? totalPlayerMoves : Math.max(completedSteps, stepIdx),
      totalPlayerMoves
    ) /
      totalPlayerMoves) *
      100
  );

  const currentStepObj = activeDrill.steps[stepIdx];
  const strategicClue =
    currentStepObj && boardFen
      ? currentStepObj.hint ||
        getStrategicMoveClue(
          boardFen,
          resolveExpectedSanWithOverride(boardFen, currentStepObj.expectedSan),
          language
        )
      : t("learn.yourTurn");

  const activeExpectedSan = currentStepObj
    ? resolveExpectedSanWithOverride(boardFen, currentStepObj.expectedSan)
    : "";
  const currentStepKey = `${activeDrill.id}:${stepIdx}:${boardFen}`;
  const spotPrompt =
    isSpotIdeaMode && currentStepObj && boardFen && !isLessonComplete
      ? buildSpotTheIdeaPrompt(boardFen, activeExpectedSan, language)
      : null;
  const isSpotUnlocked =
    !isSpotIdeaMode ||
    (spotIdeaState.stepKey === currentStepKey && spotIdeaState.unlocked);
  const isSkillStep =
    activeCourse.category === "skills" || Boolean(activeCourse.isFunBonus);
  const activeChallengeType: MicroChallengeType =
    currentStepObj?.challengeType ?? "play_move";
  const isSpotSquareStep =
    !isLessonComplete &&
    drillStatus === "playing" &&
    activeChallengeType === "spot_square" &&
    Boolean(currentStepObj?.targetSquare);
  const isPlanQuizStep =
    !isLessonComplete &&
    drillStatus === "playing" &&
    activeChallengeType === "plan_quiz" &&
    Boolean(currentStepObj?.planQuiz);
  const isOutOfHearts = isSkillStep && hearts <= 0 && !isLessonComplete;

  const isSpotWaitingChoice =
    isSpotIdeaMode &&
    activeChallengeType === "play_move" &&
    drillStatus === "playing" &&
    !isLessonComplete &&
    !isSpotUnlocked &&
    Boolean(spotPrompt);
  const isBoardLocked =
    isBoardLockedBase ||
    isSpotWaitingChoice ||
    isSpotSquareStep ||
    isPlanQuizStep ||
    isOutOfHearts;
  const blindRecall = computeBlindRecallScore(
    resolvedSummary.firstTryCorrect,
    resolvedSummary.totalSteps
  );

  const microHighlightSquares =
    spotSquareFeedback && spotSquareFeedback.stepKey === currentStepKey
      ? [
          {
            square: spotSquareFeedback.square,
            color:
              spotSquareFeedback.status === "correct" ? "#22C55E" : "#EF4444",
          },
        ]
      : [];

  const activeBestArrow = isBlindMode
    ? null
    : wrongComparison && compareView === "played"
      ? null
      : wrongComparison
        ? wrongComparison.bestArrow
        : altComparison && compareView === "played"
          ? null
          : altComparison
            ? altComparison.bestArrow
            : bestMoveArrow ??
              (drillStatus === "playing" &&
              currentStepObj?.conceptArrow &&
              !(
                isSpotSquareStep &&
                currentStepObj.conceptArrow.to.toLowerCase() ===
                  currentStepObj.targetSquare?.toLowerCase()
              )
                ? currentStepObj.conceptArrow
                : null);

  const activeAltGreenArrow =
    altComparison && (compareView === "both" || compareView === "played")
      ? {
          from: altComparison.altArrow.from,
          to: altComparison.altArrow.to,
          color: "#9ED870",
          opacity: compareView === "both" ? 0.58 : 0.88,
        }
      : null;

  const activePlayedRedArrow =
    wrongComparison && (compareView === "both" || compareView === "played")
      ? wrongComparison.playedArrow
      : null;

  const activeClassification =
    drillStatus === "completed"
      ? "best"
      : wrongComparison && compareView === "played"
        ? "mistake"
        : wrongComparison && compareView === "best"
          ? "best"
          : altComparison && compareView === "played"
            ? "good"
            : altComparison && compareView === "best"
              ? "best"
              : null;

  const renderEvalReadout = (
    key: "learn.eval.engineMove" | "learn.eval.userMove",
    val: number,
    colorClass: string
  ) => {
    const sentinel = "__EVAL__";
    const [before = "", after = ""] = t(key, { eval: sentinel }).split(sentinel);
    const formatted = formatEvalPawns(val);
    return (
      <span
        dir={isRtl ? "rtl" : "ltr"}
        style={{ unicodeBidi: "isolate" }}
        className={`inline-flex items-baseline gap-1 font-bold ${colorClass}`}
      >
        <span className="font-sans">{before.trim()}</span>
        <span
          dir="ltr"
          style={{ direction: "ltr", unicodeBidi: "isolate" }}
          className="font-mono tabular-nums"
        >
          {formatted}
        </span>
        {after.trim() ? <span className="font-sans">{after.trim()}</span> : null}
      </span>
    );
  };

  return (
    <section
      data-testid="learn-drill-focus"
      className="w-full max-w-[540px] md:max-w-[920px] mx-auto space-y-2.5 sm:space-y-3 pb-4"
    >
      {/* Slim Focus Top Header + Progress Bar */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExitDrill}
            data-testid="learn-back-to-path"
            aria-label={t("learn.backToPath")}
            className="relative z-30 shrink-0 cursor-pointer w-9 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white flex items-center justify-center"
          >
            <BackIcon className="w-4 h-4" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="text-xs sm:text-sm font-bold text-white truncate flex items-center justify-center gap-1.5">
              <span className="truncate">
                {getLocalizedCopy(activeCourse.title, language)}
              </span>
              {activeDrill.isCustomLine && (
                <span
                  data-testid="learn-drill-custom-pill"
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40 shrink-0"
                >
                  {t("learn.lines.yourLineBadge")}
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {activeDrill.title} ·{" "}
              <span dir="ltr" className="font-mono">
                {activeDrill.eco}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSkillStep && (
              <div
                data-testid="learn-hearts-bar"
                aria-label={t("learn.skill.heartsLabel")}
                className="h-9 px-2 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 flex items-center gap-0.5"
              >
                {[0, 1, 2].map((idx) => (
                  <Heart
                    key={idx}
                    className={`w-3.5 h-3.5 transition-colors ${
                      idx < hearts
                        ? "text-[#F87171] fill-[#F87171]"
                        : "text-white/20"
                    }`}
                  />
                ))}
              </div>
            )}

            {drillCombo >= 2 && (
              <motion.div
                key={`combo-${drillCombo}`}
                initial={{ scale: 0.65, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 460, damping: 16 }}
                data-testid="learn-combo-badge"
                className="h-9 px-2 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#FCD34D] flex items-center gap-1 text-[11px] font-extrabold font-mono tabular-nums"
              >
                <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                <span>{drillCombo}x</span>
              </motion.div>
            )}

            <div className="w-9 h-9 rounded-lg bg-[#81B64C]/15 border border-[#81B64C]/35 text-[#A7E16C] flex items-center justify-center shrink-0 font-mono tabular-nums text-[11px] font-bold">
              {Math.min(
                isLessonComplete ? totalPlayerMoves : stepIdx + 1,
                totalPlayerMoves
              )}
              /{totalPlayerMoves}
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
          <div
            className="h-full bg-[#81B64C] transition-all duration-300"
            style={{ width: `${Math.max(8, progressPct)}%` }}
          />
        </div>
      </div>

      {/* Live Eval Readout Bar */}
      <div
        dir="ltr"
        data-testid="learn-focus-eval-bar"
        style={{ direction: "ltr" }}
        className="flex items-center justify-between px-1 text-[11px] sm:text-xs font-mono tabular-nums"
      >
        {wrongComparison ? (
          <>
            {renderEvalReadout(
              "learn.eval.engineMove",
              wrongComparison.bestEval,
              "text-[#A7E16C]"
            )}
            {renderEvalReadout(
              "learn.eval.userMove",
              wrongComparison.playedEval,
              "text-[#FCA5A5]"
            )}
          </>
        ) : altComparison ? (
          <>
            {renderEvalReadout(
              "learn.eval.userMove",
              altComparison.userEval,
              "text-[#D9F99D]"
            )}
            {renderEvalReadout(
              "learn.eval.engineMove",
              altComparison.engineEval,
              "text-[#A7E16C]"
            )}
          </>
        ) : (
          <>
            <span className="text-[var(--text-muted)] font-sans">
              {activeDrill.playerColor === "w"
                ? t("learn.playAsWhite")
                : t("learn.playAsBlack")}
            </span>
            {(() => {
              const sentinel = "__VAL__";
              const [before = "", after = ""] = t("learn.focus.evalLabel", {
                val: sentinel,
              }).split(sentinel);
              return (
                <span
                  dir={isRtl ? "rtl" : "ltr"}
                  style={{ unicodeBidi: "isolate" }}
                  className="inline-flex items-baseline gap-1 text-white font-bold"
                >
                  <span className="font-sans">{before.trim()}</span>
                  <span
                    dir="ltr"
                    style={{ direction: "ltr", unicodeBidi: "isolate" }}
                    className="font-mono tabular-nums"
                  >
                    {formatEvalPawns(liveEvalPawns)}
                  </span>
                  {after.trim() ? (
                    <span className="font-sans">{after.trim()}</span>
                  ) : null}
                </span>
              );
            })()}
          </>
        )}
      </div>

      {/* Responsive Board + Controls Layout */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-3 md:gap-5 items-start">
        <div className="w-full max-w-[440px] mx-auto space-y-2.5">
          <ChessBoard
            fen={boardFen}
            orientation={activeDrill.playerColor}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            lastMove={lastMove}
            moveClassification={activeClassification}
            hintSquare={isBlindMode ? null : hintSquare}
            highlightSquares={microHighlightSquares}
            bestMoveArrow={activeBestArrow}
            altMoveArrow={isBlindMode ? null : activeAltGreenArrow}
            threatArrow={isBlindMode ? null : activePlayedRedArrow}
            animationsEnabled={animationsEnabled}
            showCoordinates={showCoordinates}
            animationKey={`${activeDrill.id}-${stepIdx}-${compareView}`}
            onSquareClick={
              isSpotSquareStep && !isOutOfHearts ? onSpotSquareClick : undefined
            }
            onMoveAttempt={isBoardLocked ? undefined : onDrillMove}
          />

          {!isLessonComplete && !isSpotSquareStep && currentStepObj?.conceptLine && (
            <div
              data-testid="learn-concept-card"
              className="rounded-xl bg-[#1E2A21] border border-[#81B64C]/40 px-3 py-2 text-xs flex items-start gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#A7E16C] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#A7E16C] uppercase tracking-wide">
                  {t("learn.skill.conceptLabel")}:{" "}
                </span>
                <span className="text-white/95 font-semibold leading-snug">
                  {renderBiDiChessText(currentStepObj.conceptLine)}
                </span>
              </div>
            </div>
          )}

          {isOutOfHearts && (
            <div
              data-testid="learn-out-of-hearts"
              className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/45 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#FECACA]">
                <Heart className="w-4 h-4 text-[#F87171] shrink-0" />
                <span>{t("learn.skill.outOfHearts")}</span>
              </div>
              <button
                type="button"
                data-testid="learn-refill-hearts-btn"
                onClick={onRefillHearts}
                className="px-3 py-1.5 rounded-lg bg-[#81B64C] text-[#11150F] text-xs font-extrabold whitespace-nowrap hover:brightness-105"
              >
                {t("learn.skill.refillHearts")}
              </button>
            </div>
          )}

          {!isLessonComplete && !isSpotSquareStep && !isPlanQuizStep && (
            <div
              data-testid="learn-drill-mode-switcher"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              {(
                [
                  { id: "guided" as const, label: t("learn.mode.guided") },
                  { id: "spot_idea" as const, label: t("learn.mode.spotIdea") },
                  { id: "blind" as const, label: t("learn.mode.blindTest") },
                ] as const
              ).map((m) => {
                const active = drillMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`learn-mode-${m.id}`}
                    onClick={() => {
                      onChangeDrillMode(m.id);
                      onChangeSpotIdeaState({
                        stepKey: "",
                        selectedId: null,
                        unlocked: false,
                      });
                      if (m.id === "blind") {
                        onClearHintArrows();
                      }
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[10px] sm:text-[11px] font-bold truncate transition-colors ${
                      active
                        ? "bg-[#81B64C]/22 text-[#A7E16C] border border-[#81B64C]/50"
                        : "text-[var(--text-muted)] hover:text-white border border-transparent"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}

          {altComparison ? (
            <div data-testid="learn-alt-comparison" className="space-y-2.5">
              <div className="rounded-xl bg-[#81B64C]/14 border border-[#81B64C]/45 px-3.5 py-2.5 text-center space-y-1">
                <p className="text-xs sm:text-sm font-bold text-[#ECFCCB]">
                  {renderBiDiChessText(
                    altComparison.source === "linked_games"
                      ? t("learn.alt.fromGamesPrompt", {
                          best: altComparison.bestSan,
                          alt: altComparison.altSan,
                        })
                      : t("learn.alt.prompt", {
                          best: altComparison.bestSan,
                          played: altComparison.altSan,
                        })
                  )}
                </p>
                <p className="text-[11px] text-[#D9F99D]/85">
                  {renderBiDiChessText(
                    altComparison.source === "linked_games"
                      ? t("learn.alt.fromGamesCount", {
                          count: altComparison.linkedGameCount,
                        })
                      : t("learn.alt.tapToSwitch", {
                          alt: altComparison.altSan,
                        })
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="learn-alt-best-pill"
                  onClick={() => onSelectAltPill("best")}
                  aria-pressed={compareView === "best" || compareView === "both"}
                  className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                    compareView === "best" || compareView === "both"
                      ? "bg-[#81B64C] text-[#11150F] shadow-[0_3px_0_#45753C]"
                      : "bg-[var(--surface-2)] text-[#A7E16C] border border-[#81B64C]/45"
                  }`}
                >
                  <span dir="ltr" style={{ direction: "ltr" }}>
                    {altComparison.bestSan}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="learn-alt-switch-pill"
                  onClick={() => onSelectAltPill("alt")}
                  aria-pressed={compareView === "played"}
                  className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                    compareView === "played"
                      ? "bg-[#9ED870] text-[#11150F] shadow-[0_3px_0_#4D7C0F]"
                      : "bg-[var(--surface-2)] text-[#D9F99D] border border-[#9ED870]/50 hover:bg-[#363932]"
                  }`}
                >
                  <span dir="ltr" style={{ direction: "ltr" }}>
                    {altComparison.altSan}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onDrillHint}
                  data-testid="learn-hint-button"
                  aria-label={t("learn.focus.hintAria")}
                  className="w-11 h-11 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-[#F7C631] flex items-center justify-center shrink-0"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : wrongComparison ? (
            <div data-testid="learn-wrong-comparison" className="space-y-2.5">
              <div className="rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/40 px-3.5 py-2.5 text-center space-y-1">
                <p className="text-xs sm:text-sm font-bold text-[#FECACA]">
                  {renderBiDiChessText(
                    t("learn.focus.mistakeBetter", {
                      played: wrongComparison.playedSan,
                      best: wrongComparison.bestSan,
                    })
                  )}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {renderBiDiChessText(wrongComparison.explanation)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="learn-compare-best-pill"
                  onClick={() => onSelectComparePill("best")}
                  aria-pressed={compareView === "best"}
                  className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                    compareView === "best" || compareView === "both"
                      ? "bg-[#81B64C] text-[#11150F] shadow-[0_3px_0_#45753C]"
                      : "bg-[var(--surface-2)] text-[#A7E16C] border border-[#81B64C]/45"
                  }`}
                >
                  <span dir="ltr">{wrongComparison.bestSan}</span>
                </button>

                <button
                  type="button"
                  data-testid="learn-compare-played-pill"
                  onClick={() => onSelectComparePill("played")}
                  aria-pressed={compareView === "played"}
                  className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                    compareView === "played"
                      ? "bg-[#EF4444] text-white shadow-[0_3px_0_#991B1B]"
                      : "bg-[var(--surface-2)] text-[#FCA5A5] border border-[#EF4444]/45"
                  }`}
                >
                  <span dir="ltr">{wrongComparison.playedSan}</span>
                </button>

                <button
                  type="button"
                  onClick={onDrillHint}
                  data-testid="learn-hint-button"
                  aria-label={t("learn.focus.hintAria")}
                  className="w-11 h-11 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-[#F7C631] flex items-center justify-center shrink-0"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="learn-try-again-btn"
                  onClick={onExitWrongComparison}
                  className="btn-chess-secondary flex-1 h-10 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t("learn.focus.tryAgainBtn")}</span>
                </button>
                {activeDrill.nextNodeId && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextNode = activeCourse.nodes.find(
                        (n) => n.id === activeDrill.nextNodeId
                      );
                      if (nextNode) onStartNextNode(nextNode);
                    }}
                    className="btn-chess-primary flex-1 h-10 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <span>{t("learn.focus.continueBtn")}</span>
                    <ForwardIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {isLessonComplete ? (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 360, damping: 24 }}
                  data-testid="learn-lesson-summary-card"
                  className="rounded-2xl bg-[#1E2B20] border border-[#81B64C]/55 p-4 space-y-3.5 shadow-[var(--shadow-elevated)]"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        activeCourse.isFunBonus
                          ? "bg-[#F59E0B]/25 border-[#FBBF24]/60"
                          : "bg-[#81B64C]/20 border-[#81B64C]/45"
                      }`}
                    >
                      {activeCourse.isFunBonus ? (
                        <Crown className="w-5 h-5 text-[#FCD34D]" />
                      ) : (
                        <Trophy className="w-5 h-5 text-[#FCD34D]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-white">
                        {activeCourse.category === "skills"
                          ? t("learn.skill.lessonCompleteTitle")
                          : t("learn.summary.title")}
                      </h3>
                      <p className="text-[11px] text-[#D9F99D]/85">
                        {t("learn.summary.subtitle")}
                      </p>
                    </div>
                  </div>

                  {activeCourse.isFunBonus && (() => {
                    const horusMetrics = activeCourse.nodes.find(
                      (n) => n.id === activeDrill.id
                    )?.horusMetrics;
                    return (
                      <div className="space-y-2">
                        <div
                          data-testid="learn-horus-badge"
                          className="rounded-xl bg-gradient-to-r from-[#F59E0B]/25 via-[#FBBF24]/20 to-[#F59E0B]/25 border border-[#FBBF24]/60 px-3 py-2 flex items-center justify-center gap-2 text-xs font-extrabold text-[#FEF08A]"
                        >
                          <Crown className="w-4 h-4 text-[#FBBF24]" />
                          <span>{t("learn.skill.horusBadge")}</span>
                        </div>
                        {horusMetrics && (
                          <div
                            data-testid="learn-horus-calculator"
                            className="rounded-xl bg-[#1A1408]/90 border border-[#F59E0B]/40 px-3 py-2 space-y-1 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#FDE68A]">
                                {t("learn.skill.horusCalcTitle")}
                              </span>
                              <span
                                dir="ltr"
                                className="font-mono tabular-nums font-extrabold text-[#FBBF24]"
                              >
                                ~{horusMetrics.missRiskPct}%
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#FEF3C7]/85">
                              <span>
                                {t("learn.skill.horusCalcDistance", {
                                  n: horusMetrics.distanceSquares,
                                  sq:
                                    horusMetrics.distanceSquares *
                                    horusMetrics.distanceSquares,
                                })}
                              </span>
                              <span aria-hidden="true">•</span>
                              <span
                                className={
                                  horusMetrics.activeCheck
                                    ? "font-bold text-[#FCA5A5]"
                                    : "text-[#FEF3C7]/70"
                                }
                              >
                                {horusMetrics.activeCheck
                                  ? t("learn.skill.horusCalcCheckOn")
                                  : t("learn.skill.horusCalcCheckOff")}
                              </span>
                              <span aria-hidden="true">•</span>
                              <span className="text-[#67E8F9] font-semibold">
                                {getLocalizedCopy(
                                  horusMetrics.channelLabel,
                                  language
                                )
                                  .split(/([a-h][1-8]\s*[↔→]\s*[a-h][1-8])/g)
                                  .map((part, i) =>
                                    /^[a-h][1-8]\s*[↔→]\s*[a-h][1-8]$/.test(
                                      part
                                    ) ? (
                                      <bdi
                                        key={i}
                                        dir="ltr"
                                        className="font-mono"
                                      >
                                        {part}
                                      </bdi>
                                    ) : (
                                      <React.Fragment key={i}>
                                        {part}
                                      </React.Fragment>
                                    )
                                  )}
                              </span>
                            </div>
                            <code
                              dir="ltr"
                              className="block pt-0.5 font-mono text-[10px] text-[#FDE68A]/70"
                            >
                              P(miss) ∝ d² × Check / (Focus × Elo × Time)
                            </code>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div
                    className={`grid gap-2 text-center ${
                      isBlindMode ? "grid-cols-4" : "grid-cols-3"
                    }`}
                  >
                    <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t("learn.summary.accuracy")}
                      </div>
                      <div
                        dir="ltr"
                        className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#A7E16C]"
                      >
                        {resolvedSummary.accuracyPct}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t("learn.summary.xpEarned")}
                      </div>
                      <div
                        dir="ltr"
                        className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#FCD34D]"
                      >
                        +{resolvedSummary.xpEarned}
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t("learn.summary.maxCombo")}
                      </div>
                      <div
                        dir="ltr"
                        className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#FB923C]"
                      >
                        {resolvedSummary.maxCombo}x
                      </div>
                    </div>
                    {isBlindMode && (
                      <div
                        data-testid="learn-blind-recall-badge"
                        className="rounded-xl bg-[#81B64C]/18 border border-[#81B64C]/45 py-2 px-1"
                      >
                        <div className="text-[10px] text-[#D9F99D]">
                          {t("learn.blind.recallGrade")}
                        </div>
                        <div
                          dir="ltr"
                          className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-white"
                        >
                          {blindRecall.grade} · {blindRecall.pct}%
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Direct Transfer Loop: 3 Similar Puzzles + Practice vs Bot */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="learn-summary-puzzles-btn"
                      onClick={onStartSimilarPuzzles}
                      className="h-11 px-3 rounded-xl bg-[#F59E0B]/18 hover:bg-[#F59E0B]/28 border border-[#F59E0B]/55 text-[#FEF08A] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Puzzle className="w-4 h-4 text-[#FBBF24] shrink-0" />
                      <span className="truncate">
                        {t("learn.summary.drillPuzzles")}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="learn-summary-engine-btn"
                      onClick={() => onStartEnginePlay(resolvedSummary.finalFen)}
                      className="h-11 px-3 rounded-xl bg-[#81B64C]/22 hover:bg-[#81B64C]/32 border border-[#81B64C]/55 text-[#ECFCCB] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Bot className="w-4 h-4 text-[#A7E16C] shrink-0" />
                      <span className="truncate">
                        {t("learn.summary.playEngine")}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {activeDrill.nextNodeId && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextNode = activeCourse.nodes.find(
                            (n) => n.id === activeDrill.nextNodeId
                          );
                          if (nextNode) onStartNextNode(nextNode);
                        }}
                        data-testid="learn-summary-next-btn"
                        className="btn-chess-primary col-span-2 h-10 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                      >
                        <span>{t("learn.summary.nextLevel")}</span>
                        <ForwardIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="learn-summary-replay-btn"
                      onClick={onReplayDrill}
                      className="btn-chess-secondary h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#A7E16C]" />
                      <span>{t("learn.summary.replay")}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="learn-summary-back-btn"
                      onClick={onExitDrill}
                      className="btn-chess-secondary h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <BackIcon className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>{t("learn.summary.backToPath")}</span>
                    </button>
                  </div>
                </motion.div>
              ) : feedback ? (
                <div
                  role="status"
                  data-testid="learn-drill-feedback"
                  className="rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/45 text-[#DCFCE7] px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2"
                >
                  {loadingContinuation ? (
                    <Loader2 className="w-4 h-4 shrink-0 mt-0.5 text-[#81B64C] animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#81B64C]" />
                  )}
                  <div className="space-y-0.5 min-w-0">
                    {whyBanner && (
                      <div className="text-[10px] font-bold text-[#A7E16C]">
                        {t("learn.why.label")}
                      </div>
                    )}
                    <span>{renderBiDiChessText(feedback)}</span>
                  </div>
                </div>
              ) : isSpotSquareStep ? (
                <div
                  data-testid="learn-spot-square-card"
                  className="rounded-xl bg-[#1F2C24] border border-[#81B64C]/55 px-3.5 py-3 text-xs flex items-start gap-2.5"
                >
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#A7E16C]" />
                  <div className="space-y-0.5 min-w-0 text-start">
                    <span className="font-bold text-[#A7E16C] text-[10px] uppercase tracking-wide">
                      {t("learn.skill.conceptLabel")}
                    </span>
                    <p className="font-bold text-white leading-snug">
                      {renderBiDiChessText(
                        currentStepObj?.spotPrompt || strategicClue
                      )}
                    </p>
                  </div>
                </div>
              ) : isPlanQuizStep && currentStepObj?.planQuiz ? (
                <div
                  data-testid="learn-plan-quiz-card"
                  className="rounded-xl bg-[var(--surface-1)] border border-[#81B64C]/45 p-3 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A7E16C]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {renderBiDiChessText(currentStepObj.planQuiz.prompt)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {currentStepObj.planQuiz.options.map((opt) => {
                      const isThisStep = planQuizState.stepKey === currentStepKey;
                      const isPicked =
                        isThisStep && planQuizState.selectedId === opt.id;
                      const showCorrect =
                        isThisStep &&
                        planQuizState.answeredCorrect &&
                        opt.isCorrect;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isOutOfHearts}
                          data-testid={`learn-plan-opt-${opt.id}`}
                          onClick={() => onPlanQuizChoice(opt)}
                          className={`px-3 py-2 rounded-lg text-start text-xs font-semibold border transition-colors disabled:opacity-50 ${
                            showCorrect
                              ? "bg-[#22C55E]/20 border-[#22C55E]/65 text-[#DCFCE7]"
                              : isPicked && !opt.isCorrect
                                ? "bg-[#EF4444]/20 border-[#EF4444]/65 text-[#FCA5A5]"
                                : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-white"
                          }`}
                        >
                          {renderBiDiChessText(opt.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : isBlindMode ? (
                <div
                  data-testid="learn-blind-badge"
                  className="rounded-xl bg-[#2B2523] border border-[#F59E0B]/35 px-3.5 py-2.5 text-xs flex items-center justify-center gap-2 text-[#FDE68A] font-bold"
                >
                  <Shield className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                  <span>{t("learn.blind.badge")}</span>
                </div>
              ) : isSpotIdeaMode && spotPrompt && !isSpotUnlocked ? (
                <div
                  data-testid="learn-spot-idea-card"
                  className="rounded-xl bg-[var(--surface-1)] border border-[#81B64C]/40 p-3 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A7E16C]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t("learn.spotIdea.prompt")}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {spotPrompt.options.map((opt) => {
                      const selectedId =
                        spotIdeaState.stepKey === currentStepKey
                          ? spotIdeaState.selectedId
                          : null;
                      const isPicked = selectedId === opt.id;
                      const revealCorrect = Boolean(selectedId && opt.isCorrect);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`learn-spot-opt-${opt.id}`}
                          onClick={() => {
                            onChangeSpotIdeaState({
                              stepKey: currentStepKey,
                              selectedId: opt.id,
                              unlocked: true,
                            });
                            if (opt.isCorrect) {
                              toast.success(t("learn.spotIdea.correct"));
                            } else {
                              toast.info(t("learn.spotIdea.wrong"));
                            }
                          }}
                          className={`px-2.5 py-2 rounded-lg text-start text-[11px] font-semibold border transition-colors ${
                            revealCorrect
                              ? "bg-[#22C55E]/20 border-[#22C55E]/60 text-[#DCFCE7]"
                              : isPicked
                                ? "bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FCA5A5]"
                                : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="learn-strategic-clue"
                  className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs flex items-start gap-2 text-[var(--text-secondary)]"
                >
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[#F7C631]" />
                  <div className="space-y-0.5 min-w-0 text-start">
                    <span className="font-bold text-[#FDE68A] text-[10px] uppercase tracking-wide">
                      {t("learn.clue.label")}
                    </span>
                    <p className="font-semibold text-white/95 leading-snug">
                      {renderBiDiChessText(strategicClue)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Always-Visible Compact Bottom Action Bar */}
          <div
            data-testid="learn-drill-bottom-bar"
            className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-1.5 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={onReplayDrill}
              data-testid="learn-reset-button"
              className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <span className="truncate">{t("learn.action.reset")}</span>
            </button>

            {isLessonComplete ? (
              activeDrill.nextNodeId ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextNode = activeCourse.nodes.find(
                      (n) => n.id === activeDrill.nextNodeId
                    );
                    if (nextNode) onStartNextNode(nextNode);
                  }}
                  data-testid="learn-bottom-next-btn"
                  className="btn-chess-primary flex-[1.4] min-w-0 h-10 px-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <span className="truncate">{t("learn.summary.nextLevel")}</span>
                  <ForwardIcon className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : null
            ) : (
              <>
                <button
                  type="button"
                  disabled={stepSnapshotsCount === 0}
                  onClick={onStepBack}
                  data-testid="learn-step-back-button"
                  className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span className="truncate">{t("learn.action.stepBack")}</span>
                </button>

                <button
                  type="button"
                  disabled={drillStatus !== "playing" || isBlindMode}
                  onClick={onDrillHint}
                  data-testid="learn-bottom-hint-button"
                  aria-label={t("learn.focus.hintAria")}
                  className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#F7C631] shrink-0" />
                  <span className="truncate">{t("learn.hintBtn")}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onExitDrill}
              data-testid="learn-exit-button"
              className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap text-[#FCA5A5] border-[#EF4444]/30 hover:border-[#EF4444]/60"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t("learn.action.exit")}</span>
            </button>
          </div>
        </div>

        {/* Desktop Side Context Card */}
        <aside className="hidden md:block rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span dir="ltr" className="text-xs font-mono font-bold text-[#A7E16C]">
              {activeCourse.eco}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {getLocalizedCopy(activeCourse.title, language)}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-white">{activeDrill.title}</h3>
            {activeDrill.isCustomLine && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40">
                {t("learn.lines.yourLineBadge")}
              </span>
            )}
          </div>
          {activeDrill.isCustomLine && activeDrill.adoptedMoves?.[0] && (
            <p className="text-[11px] text-[#A7E16C]">
              {renderBiDiChessText(
                t("learn.lines.customAppliedNote", {
                  move: activeDrill.adoptedMoves[0].overrideSan,
                })
              )}
            </p>
          )}
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {renderBiDiChessText(
              altComparison
                ? altComparison.source === "linked_games"
                  ? t("learn.alt.fromGamesPrompt", {
                      best: altComparison.bestSan,
                      alt: altComparison.altSan,
                    })
                  : t("learn.alt.prompt", {
                      best: altComparison.bestSan,
                      played: altComparison.altSan,
                    })
                : wrongComparison
                  ? t("learn.focus.playBestPrompt", {
                      best: wrongComparison.bestSan,
                    })
                  : drillStatus === "completed"
                    ? t("learn.summary.title")
                    : strategicClue
            )}
          </p>
          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-muted)]">
            <span>{t("learn.streak", { count: totalStreak })}</span>
            <span>{t("learn.xp", { xp: totalXp })}</span>
          </div>
        </aside>
      </div>

      {/* Switch Line Confirmation Bottom Sheet */}
      <Drawer.Root
        open={switchLineSheetOpen && Boolean(altComparison)}
        onOpenChange={onChangeSwitchLineSheetOpen}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md" />
          <Drawer.Content
            data-testid="learn-switch-line-sheet"
            aria-describedby="switch-line-desc"
            className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md rounded-t-3xl bg-[#262522] border border-white/15 shadow-[var(--shadow-elevated)] outline-none"
          >
            {altComparison && (
              <div className="p-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4">
                <div className="w-10 h-1.5 rounded-full bg-white/25 mx-auto" />

                <div className="text-center space-y-1.5">
                  <Drawer.Title
                    id="switch-line-title"
                    className="text-base sm:text-lg font-extrabold text-white"
                  >
                    {t("learn.switch.title")}
                  </Drawer.Title>
                  <Drawer.Description
                    id="switch-line-desc"
                    className="text-xs text-[var(--text-secondary)]"
                  >
                    {renderBiDiChessText(
                      t("learn.switch.subtitle", { move: altComparison.altSan })
                    )}
                  </Drawer.Description>
                </div>

                <div
                  dir="ltr"
                  style={{ direction: "ltr" }}
                  className="grid grid-cols-2 rounded-xl bg-[#302E2B] border border-white/10 p-3"
                >
                  <div className="flex flex-col items-center gap-0.5 px-2 min-w-0">
                    <span
                      dir="ltr"
                      className="text-xs font-mono font-bold text-white/90"
                    >
                      {altComparison.altSan}
                    </span>
                    <span className="text-[11px] font-sans text-[var(--text-muted)]">
                      {t("learn.eval.userMove", { eval: "" })
                        .trim()
                        .replace(/[:：]\s*$/, "")}
                    </span>
                    <span
                      dir="ltr"
                      style={{ direction: "ltr", unicodeBidi: "isolate" }}
                      className="text-base font-mono tabular-nums font-extrabold text-[#D9F99D]"
                    >
                      {formatEvalPawns(altComparison.userEval)}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-2 min-w-0 border-l border-white/10">
                    <span
                      dir="ltr"
                      className="text-xs font-mono font-bold text-white/90"
                    >
                      {altComparison.bestSan}
                    </span>
                    <span className="text-[11px] font-sans text-[var(--text-muted)]">
                      {t("learn.eval.engineMove", { eval: "" })
                        .trim()
                        .replace(/[:：]\s*$/, "")}
                    </span>
                    <span
                      dir="ltr"
                      style={{ direction: "ltr", unicodeBidi: "isolate" }}
                      className="text-base font-mono tabular-nums font-extrabold text-[#A7E16C]"
                    >
                      {formatEvalPawns(altComparison.engineEval)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="learn-switch-stay-btn"
                    onClick={onStayOnTrack}
                    className="h-12 rounded-xl bg-[#3C3A37] hover:bg-[#4A4743] text-white font-bold text-xs sm:text-sm interactive-surface"
                  >
                    {t("learn.switch.stay")}
                  </button>
                  <button
                    type="button"
                    data-testid="learn-switch-adopt-btn"
                    onClick={() => {
                      void onAdoptNewLine();
                    }}
                    className="h-12 rounded-xl bg-[#81B64C] hover:bg-[#91C85A] text-[#11150F] font-extrabold text-xs sm:text-sm shadow-[0_3px_0_#45753C] active:translate-y-[1px] interactive-surface"
                  >
                    {t("learn.switch.adopt")}
                  </button>
                </div>
              </div>
            )}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </section>
  );
}
