import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Cpu,
  Download,
  FlipVertical2,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ShieldAlert,
  SmilePlus,
  Sparkles,
  Star,
  Undo2,
} from "lucide-react";
import type {
  AnalyzedMove,
  BranchVariation,
  BranchVariationStep,
  GameReviewResult,
  MoveClassification,
} from "@shared/chess";
import type { CoachPersonaId } from "@shared/coachPersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatEvalDisplay, type EngineLine } from "@/lib/chessEngine";
import { getLocalizedOpeningName } from "@/lib/openingBook";
import { getClocksAtPly, type ParsedMoveStep } from "@/lib/pgnUtils";
import {
  BoardAnnotationPalette,
  type BoardStampId,
} from "../BoardAnnotationPalette";
import { PlayerClockBadge } from "../PlayerClockBadge";
import { ExplorerTab } from "./ExplorerTab";
import { MoveListTab, type MoveFilter } from "./MoveListTab";
import { ReportTab } from "./ReportTab";

type PanelTab = "report" | "moves" | "engine" | "openings" | "tablebase";

export interface RetryState {
  active: boolean;
  targetPly: number;
  status: "prompt" | "wrong" | "solved";
  messageAr: string;
}

interface ReviewPanelProps {
  moves: ParsedMoveStep[];
  review: GameReviewResult | null;
  currentPly: number;
  activeFen: string;
  isAnalyzing: boolean;
  analysisProgress: { done: number; total: number; phaseLabelAr?: string };
  freeLines: EngineLine[];
  isBranchMode: boolean;
  canUndoBranch: boolean;
  canStepNext?: boolean;
  isAutoPlaying?: boolean;
  showBestMoveArrow?: boolean;
  paletteOpen?: boolean;
  activeStamp?: BoardStampId | null;
  squareStampsCount?: number;
  isPlayingFollowUp: boolean;
  variations?: BranchVariation[];
  activeVariationId?: string | null;
  activeVariationStepIdx?: number;
  activeBranchStep?: BranchVariationStep | null;
  retryState: RetryState | null;
  headers: Record<string, string>;
  result?: string;
  detectedOpening?: { eco: string; nameAr: string } | null;
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
  baseSeconds?: number | null;
  onSelectPly: (ply: number) => void;
  onStepFirst?: () => void;
  onStepPrev?: () => void;
  onToggleAutoPlay?: () => void;
  onStepNext?: () => void;
  onStepLast?: () => void;
  onStartAnalysis?: () => void;
  onReanalyze?: () => void;
  onFlipBoard?: () => void;
  onToggleBestMoveArrow?: () => void;
  onTogglePalette?: () => void;
  onSelectStamp?: (stamp: BoardStampId | null) => void;
  onClearAllStamps?: () => void;
  onClosePalette?: () => void;
  onCancelAnalysis?: () => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
  onCancelRetry: () => void;
  onShareReview: () => void;
  onExportAnnotatedPgn: () => void;
  onCopyFen: () => void;
  onUndoBranch: () => void;
  onExitBranch: () => void;
  onSelectVariationStep?: (variationId: string, stepIdx: number) => void;
  onDeleteVariation?: (variationId: string) => void;
  onUpgradeToDeepAnalysis?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  bottomColor?: "w" | "b";
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onPlayFromHere?: () => void;
  onShareMoveCard?: (move: AnalyzedMove) => void;
  desktopFocusMode?: boolean;
  onToggleFocusMode?: () => void;
}

export const ReviewPanel = memo(function ReviewPanel({
  moves,
  review,
  currentPly,
  activeFen,
  isAnalyzing,
  analysisProgress,
  freeLines,
  isBranchMode,
  canUndoBranch,
  canStepNext: canStepNextProp,
  isAutoPlaying = false,
  showBestMoveArrow = true,
  paletteOpen = false,
  activeStamp = null,
  squareStampsCount = 0,
  isPlayingFollowUp,
  variations = [],
  activeVariationId = null,
  activeVariationStepIdx = -1,
  activeBranchStep = null,
  retryState,
  headers,
  result,
  detectedOpening,
  whiteAvatar,
  blackAvatar,
  whiteTitle,
  blackTitle,
  baseSeconds,
  onSelectPly,
  onStepFirst,
  onStepPrev,
  onToggleAutoPlay,
  onStepNext,
  onStepLast,
  onStartAnalysis,
  onReanalyze,
  onFlipBoard,
  onToggleBestMoveArrow,
  onTogglePalette,
  onSelectStamp,
  onClearAllStamps,
  onClosePalette,
  onCancelAnalysis,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
  onCancelRetry,
  onShareReview,
  onExportAnnotatedPgn,
  onCopyFen,
  onUndoBranch,
  onExitBranch,
  onSelectVariationStep,
  onDeleteVariation,
  onUpgradeToDeepAnalysis,
  isFavorite = false,
  onToggleFavorite,
  selectedCoachId,
  coachUseGif,
  showCoachAvatar,
  bottomColor = "w",
  onUpdateCoachPrefs,
  onPlayFromHere,
  onShareMoveCard,
  desktopFocusMode = false,
  onToggleFocusMode,
}: ReviewPanelProps) {
  const { language, isRtl, t } = useLanguage();
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("all");
  const [badgeFilter, setBadgeFilter] = useState<MoveClassification | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("moves");
  const prevBranchRef = useRef(isBranchMode);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  // Automatically present the Game Review Report when analysis completes
  const reviewId = review?.id ?? null;
  useEffect(() => {
    if (reviewId && !isAnalyzing) {
      setBadgeFilter(null);
      setMoveFilter("all");
      setActiveTab("report");
    }
  }, [reviewId, isAnalyzing]);

  // Reset scroll offset whenever opening the Report tab or switching reviews
  useEffect(() => {
    if (activeTab === "report" && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeTab, review?.id]);

  // Switch from Report to Moves view automatically when entering a branch variation
  useEffect(() => {
    if (!prevBranchRef.current && isBranchMode && activeTab === "report") {
      setActiveTab("moves");
    }
    prevBranchRef.current = isBranchMode;
  }, [isBranchMode, activeTab]);

  const isBranchEvaluating = Boolean(
    activeBranchStep && activeBranchStep.evalStatus === "evaluating"
  );

  const analyzedMove: AnalyzedMove | null = useMemo(() => {
    if (activeBranchStep) {
      return activeBranchStep.analyzedMove ?? null;
    }
    if (!review || currentPly <= 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [activeBranchStep, review, currentPly]);

  const criticalMoments = useMemo(() => {
    if (!review) return [];
    return review.criticalPlies
      .map((ply) => review.moves[ply - 1])
      .filter((m): m is AnalyzedMove => Boolean(m));
  }, [review]);

  const nextMistakeOrKeyPly = useMemo(() => {
    if (!review) return null;
    const found = review.criticalPlies.find((p) => p > currentPly);
    return found ?? review.criticalPlies[0] ?? null;
  }, [review, currentPly]);

  const whiteName = review?.white.name || headers.White || t("board.white");
  const blackName = review?.black.name || headers.Black || t("board.black");
  const openingInfo = review?.opening ?? detectedOpening ?? null;
  const localizedOpeningName = getLocalizedOpeningName(openingInfo, language);
  const gameResult = review?.result || result || headers.Result || "*";
  const totalPlies = review?.moves.length ?? moves.length;
  const canStepNext = canStepNextProp ?? currentPly < totalPlies;
  const canStepBack = currentPly > 0 || isBranchMode;
  const canStepToEnd = currentPly < totalPlies || isBranchMode;

  const handleJumpToClassification = useCallback(
    (clsKey: MoveClassification) => {
      if (!review) return;
      const firstMatch = review.moves.find((m) => m.classification === clsKey);
      if (!firstMatch) return;
      setBadgeFilter(clsKey);
      setMoveFilter("all");
      setActiveTab("moves");
      onSelectPly(firstMatch.ply);
    },
    [review, onSelectPly]
  );

  const handleStartReviewFromReport = useCallback(() => {
    if (!review) return;
    setBadgeFilter(null);
    setMoveFilter("all");
    setActiveTab("moves");
    if (review.criticalPlies[0]) {
      onSelectPly(review.criticalPlies[0]);
    } else if (review.moves.length > 0) {
      onSelectPly(1);
    }
  }, [review, onSelectPly]);

  const handleSelectPlyFromChart = useCallback(
    (ply: number) => {
      onSelectPly(ply);
      setActiveTab("moves");
    },
    [onSelectPly]
  );

  const handleClearBadgeFilter = useCallback(() => {
    setBadgeFilter(null);
  }, []);

  const tabs: Array<{
    id: PanelTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "report", label: t("review.tab.report"), Icon: Award },
    { id: "moves", label: t("review.tab.review"), Icon: ListChecks },
    { id: "engine", label: t("review.tab.engine"), Icon: Cpu },
    { id: "openings", label: t("review.tab.openings"), Icon: BookOpen },
    { id: "tablebase", label: t("review.tab.endgame"), Icon: ShieldAlert },
  ];

  const DirectionalChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <aside
      data-testid="desktop-review-panel"
      className="w-full lg:w-[360px] xl:w-[390px] shrink-0 lg:h-[calc(100dvh-24px)] lg:my-3 lg:me-3 bg-[#2b2926] border border-white/[0.06] rounded-2xl flex flex-col overflow-hidden shadow-2xl"
    >
      {/* Top Pinned Header: Title/Opening + Compact Icon Actions + 5-Tab Strip */}
      <div className="shrink-0 border-b border-white/[0.06] px-3 pt-2.5 pb-2 space-y-2 bg-[#272522]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
            {openingInfo ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-[11px] font-bold tabular-nums text-[#81B64C] shrink-0">
                  {openingInfo.eco}
                </span>
                <span
                  title={localizedOpeningName ?? undefined}
                  className="text-xs font-bold text-white truncate"
                >
                  {localizedOpeningName}
                </span>
              </div>
            ) : (
              <span className="text-xs font-bold text-white truncate">
                {t("review.title")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onCopyFen}
              title={`${t("review.copyFen")} (Shift+C)`}
              aria-label={t("review.copyFen")}
              className="w-7 h-7 rounded-lg bg-[#1E1D1A] hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-white border border-white/[0.06] flex items-center justify-center shrink-0 transition-colors"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>

            <button
              type="button"
              onClick={onExportAnnotatedPgn}
              disabled={!review || isAnalyzing}
              title={t("review.downloadPgn")}
              aria-label={t("review.downloadPgn")}
              className="w-7 h-7 rounded-lg bg-[#1E1D1A] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-secondary)] hover:text-white border border-white/[0.06] flex items-center justify-center shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              disabled={!review || !onToggleFavorite}
              aria-pressed={Boolean(isFavorite)}
              aria-label={
                isFavorite ? t("review.favoriteRemove") : t("review.favoriteAdd")
              }
              title={
                isFavorite ? t("review.favoriteRemove") : t("review.favoriteAdd")
              }
              data-testid="review-header-favorite-button"
              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                isFavorite
                  ? "bg-[#F7C631]/15 border-[#F7C631]/55 text-[#F7C631]"
                  : "bg-[#1E1D1A] hover:bg-white/[0.08] text-[var(--text-secondary)] border-white/[0.06]"
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  isFavorite
                    ? "fill-[#F7C631] text-[#F7C631]"
                    : "text-[var(--accent-primary)]"
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onShareReview}
              disabled={!review}
              title={t("review.share")}
              aria-label={t("review.share")}
              className="w-7 h-7 rounded-lg bg-[#1E1D1A] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-secondary)] hover:text-white border border-white/[0.06] flex items-center justify-center shrink-0 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>
          </div>
        </div>

        {/* Compact 5-Tab Strip */}
        <div
          role="tablist"
          aria-label={t("review.title")}
          className="grid grid-cols-5 gap-0.5 rounded-lg bg-[#1E1D1A] border border-white/[0.04] p-0.5"
        >
          {tabs.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`review-panel-tab-${id}`}
                onClick={() => setActiveTab(id)}
                className={`px-1 py-1.5 rounded-md text-[10px] leading-tight font-semibold flex flex-col items-center justify-center gap-0.5 min-w-0 transition-colors ${
                  isActive
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Inner Content Area */}
      <div
        ref={scrollBodyRef}
        data-testid="review-panel-scroll-body"
        className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5"
      >
        {/* Standard -> On-Demand Deep Analysis Upgrade Bar */}
        {review &&
          !isAnalyzing &&
          onUpgradeToDeepAnalysis &&
          review.analysisMode !== "deep" &&
          review.depth < 16 && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#21201D] border border-white/[0.06] px-2.5 py-1.5">
              <span className="text-[11px] text-[var(--text-secondary)] font-mono tabular-nums truncate">
                {t("review.standardDepthInfo", { depth: review.depth })}
              </span>
              <button
                type="button"
                onClick={onUpgradeToDeepAnalysis}
                data-testid="upgrade-deep-analysis-button"
                className="btn-chess-secondary px-2 py-1 text-[10.5px] font-semibold text-[#A7E16C] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
                <span>{t("review.upgradeDeepBtn")}</span>
              </button>
            </div>
          )}

        {/* Compact Live Player Clocks */}
        {(() => {
          const clocks = getClocksAtPly(
            review ? review.moves : moves,
            currentPly,
            baseSeconds
          );
          if (!clocks.hasAnyClock) return null;
          const turnIsWhite = currentPly % 2 === 0;
          return (
            <div
              data-testid="review-panel-clocks"
              className="flex items-center justify-between gap-2 px-0.5"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate max-w-[90px]">
                  {whiteName}
                </span>
                <PlayerClockBadge
                  side="w"
                  seconds={clocks.whiteSec}
                  active={turnIsWhite}
                  compact
                  testId="review-clock-white"
                />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <PlayerClockBadge
                  side="b"
                  seconds={clocks.blackSec}
                  active={!turnIsWhite}
                  compact
                  testId="review-clock-black"
                />
                <span className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate max-w-[90px]">
                  {blackName}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Analysis Progress */}
        {isAnalyzing && (
          <div className="rounded-lg bg-[#21201D] border border-[var(--accent-primary)]/35 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 min-w-0 truncate">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="truncate">
                  {analysisProgress.phaseLabelAr || t("analysis.starting")}
                </span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {analysisProgress.done} / {analysisProgress.total}
                </span>
                {onCancelAnalysis && (
                  <button
                    type="button"
                    onClick={onCancelAnalysis}
                    className="px-2 py-0.5 rounded bg-[var(--surface-1)] hover:bg-[#EF4444]/20 text-[11px] text-[#FECACA] border border-[var(--border-subtle)] whitespace-nowrap"
                  >
                    {t("analysis.cancel")}
                  </button>
                )}
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--surface-1)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent-primary)] transition-all duration-200"
                style={{
                  width: `${
                    analysisProgress.total > 0
                      ? Math.round(
                          (analysisProgress.done / analysisProgress.total) * 100
                        )
                      : 10
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Retry Mistake Challenge Banner */}
        {retryState?.active && (
          <div
            className={`rounded-lg p-3 border space-y-2 ${
              retryState.status === "solved"
                ? "bg-[#22C55E]/15 border-[#22C55E]/50"
                : retryState.status === "wrong"
                  ? "bg-[#F59E0B]/15 border-[#F59E0B]/50"
                  : "bg-[#21201D] border-[var(--accent-primary)]/45"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                {retryState.status === "solved" ? (
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[var(--accent-primary)]" />
                )}
                <span>{t("review.retryBannerTitle")}</span>
              </div>
              <button
                type="button"
                onClick={onCancelRetry}
                className="text-[11px] text-[var(--text-secondary)] hover:text-white underline whitespace-nowrap shrink-0"
              >
                {t("review.retryExit")}
              </button>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              {retryState.messageAr}
            </p>
          </div>
        )}

        {/* Branch Exploration Controls + Live Engine Suggestion */}
        {isBranchMode && !retryState?.active && (
          <div className="rounded-lg bg-[#21201D] border border-[var(--accent-primary)]/40 px-3 py-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-primary)] font-medium">
                {isPlayingFollowUp
                  ? t("review.branchPlaying")
                  : t("review.branchFree")}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {canUndoBranch && (
                  <button
                    type="button"
                    onClick={onUndoBranch}
                    className="px-2.5 py-1 rounded bg-[var(--surface-1)] hover:bg-[var(--surface-3)] text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Undo2 className="w-3 h-3" />
                    {t("review.undo")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExitBranch}
                  className="btn-chess-primary px-2.5 py-1 text-xs whitespace-nowrap"
                >
                  {t("coach.exitSandbox")}
                </button>
              </div>
            </div>

            {freeLines[0] && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    dir="ltr"
                    className="font-mono tabular-nums font-bold text-[var(--accent-primary)] shrink-0"
                  >
                    {formatEvalDisplay(freeLines[0].evalScore)}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-[11px] text-[var(--text-secondary)] truncate"
                  >
                    {freeLines[0].pvSan.slice(0, 4).join(" ")}
                  </span>
                </div>
                {freeLines[0].pvUci[0] && (
                  <button
                    type="button"
                    onClick={() => onApplyBestMove(freeLines[0].pvUci[0])}
                    className="px-2 py-0.5 rounded bg-[var(--surface-1)] hover:bg-[var(--surface-3)] text-[11px] text-[var(--accent-primary)] font-semibold shrink-0 whitespace-nowrap"
                  >
                    {t("review.applyMove")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Tab Content */}
        {activeTab === "report" && (
          <ReportTab
            review={review}
            whiteName={whiteName}
            blackName={blackName}
            whiteAvatar={whiteAvatar}
            blackAvatar={blackAvatar}
            whiteTitle={whiteTitle}
            blackTitle={blackTitle}
            currentPly={currentPly}
            onJumpToClassification={handleJumpToClassification}
            onSelectPlyFromChart={handleSelectPlyFromChart}
          />
        )}

        {activeTab === "moves" && (
          <MoveListTab
            moves={moves}
            review={review}
            analyzedMove={analyzedMove}
            currentPly={currentPly}
            canStepNext={canStepNext}
            isPlayingFollowUp={isPlayingFollowUp}
            nextMistakeOrKeyPly={nextMistakeOrKeyPly}
            criticalMoments={criticalMoments}
            moveFilter={moveFilter}
            badgeFilter={badgeFilter}
            gameResult={gameResult}
            variations={variations}
            activeVariationId={activeVariationId}
            activeVariationStepIdx={activeVariationStepIdx}
            isBranchMode={isBranchMode}
            isBranchEvaluating={isBranchEvaluating}
            activeBranchStep={activeBranchStep}
            retryState={retryState}
            selectedCoachId={selectedCoachId}
            coachUseGif={coachUseGif}
            showCoachAvatar={showCoachAvatar}
            bottomColor={bottomColor}
            onUpdateCoachPrefs={onUpdateCoachPrefs}
            onMoveFilterChange={setMoveFilter}
            onClearBadgeFilter={handleClearBadgeFilter}
            onSelectPly={onSelectPly}
            onStepNext={onStepNext}
            onApplyBestMove={onApplyBestMove}
            onApplyAlternative={onApplyAlternative}
            onShowFollowUp={onShowFollowUp}
            onStartRetry={onStartRetry}
            onSelectVariationStep={onSelectVariationStep}
            onDeleteVariation={onDeleteVariation}
            onExitBranch={onExitBranch}
            onPlayFromHere={onPlayFromHere}
            onShareMoveCard={onShareMoveCard}
          />
        )}

        {(activeTab === "engine" ||
          activeTab === "openings" ||
          activeTab === "tablebase") && (
          <ExplorerTab
            mode={activeTab}
            activeFen={activeFen}
            freeLines={freeLines}
            openingInfo={openingInfo}
            onApplyBestMove={onApplyBestMove}
          />
        )}
      </div>

      {/* Pinned Bottom Primary CTA + Playback Controls + Utility Strip */}
      <div className="shrink-0 p-3 border-t border-white/[0.06] bg-[#24221F] space-y-2">
        {paletteOpen && onSelectStamp && onClearAllStamps && onClosePalette && (
          <BoardAnnotationPalette
            compact
            activeStamp={activeStamp}
            stampCount={squareStampsCount}
            onSelectStamp={onSelectStamp}
            onClearAll={onClearAllStamps}
            onClose={onClosePalette}
          />
        )}

        {/* Primary Emerald CTA */}
        {isAnalyzing ? (
          <button
            type="button"
            disabled
            data-testid="review-panel-primary-cta"
            className="btn-chess-primary w-full py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 opacity-60 cursor-not-allowed"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{t("engine.analyzing")}</span>
          </button>
        ) : !review ? (
          <button
            type="button"
            onClick={onStartAnalysis}
            data-testid="review-panel-primary-cta"
            className="btn-chess-primary w-full py-2.5 text-sm font-extrabold flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t("analysis.startReview")}</span>
          </button>
        ) : activeTab === "report" ? (
          <button
            type="button"
            onClick={handleStartReviewFromReport}
            data-testid="review-panel-primary-cta"
            className="btn-chess-primary w-full py-2.5 text-sm font-extrabold flex items-center justify-center gap-2"
          >
            <span>{t("report.startReviewBtn")}</span>
            <DirectionalChevron className="w-4 h-4 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!canStepNext}
            onClick={onStepNext}
            data-testid="review-panel-primary-cta"
            className="btn-chess-primary w-full py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{t("review.nextBtn")}</span>
            <DirectionalChevron className="w-4 h-4 shrink-0" />
          </button>
        )}

        {/* Playback Controls Row */}
        <div className="grid grid-cols-5 gap-1.5 w-full" dir="ltr">
          <button
            type="button"
            onClick={onStepFirst}
            disabled={!canStepBack}
            title={`${t("board.start")} (Home / ↑)`}
            aria-label={t("board.start")}
            data-testid="desktop-playback-first"
            className="btn-chess-secondary h-8 flex items-center justify-center disabled:opacity-35"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepPrev}
            disabled={!canStepBack}
            title={`${t("board.prev")} (←)`}
            aria-label={t("board.prev")}
            data-testid="desktop-playback-prev"
            className="btn-chess-secondary h-8 flex items-center justify-center disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAutoPlay}
            title={`${isAutoPlaying ? t("board.pause") : t("board.play")} (A)`}
            aria-label={isAutoPlaying ? t("board.pause") : t("board.play")}
            data-testid="desktop-playback-play"
            className={`h-8 flex items-center justify-center ${
              isAutoPlaying
                ? "btn-chess-primary"
                : "btn-chess-secondary text-[var(--accent-primary)]"
            }`}
          >
            {isAutoPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onStepNext}
            disabled={!canStepNext}
            title={`${t("board.next")} (→)`}
            aria-label={t("board.next")}
            data-testid="desktop-playback-next"
            className="btn-chess-secondary h-8 flex items-center justify-center disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepLast}
            disabled={!canStepToEnd}
            title={`${t("board.end")} (End / ↓)`}
            aria-label={t("board.end")}
            data-testid="desktop-playback-last"
            className="btn-chess-secondary h-8 flex items-center justify-center disabled:opacity-35"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Board Utility Strip */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onFlipBoard}
              title={`${t("board.flip")} (X)`}
              aria-label={t("board.flip")}
              data-testid="desktop-utility-flip"
              className="btn-chess-secondary w-8 h-7 flex items-center justify-center"
            >
              <FlipVertical2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>

            <button
              type="button"
              onClick={onToggleBestMoveArrow}
              title={`${t("board.bestArrowTitle")} (B)`}
              aria-label={t("board.bestArrowTitle")}
              aria-pressed={showBestMoveArrow}
              data-testid="desktop-utility-arrow"
              className={`btn-chess-secondary w-8 h-7 flex items-center justify-center ${
                showBestMoveArrow
                  ? "text-[#81B64C] ring-1 ring-[#81B64C]/45"
                  : "text-[var(--text-muted)]"
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onTogglePalette}
              title={t("anno.title")}
              aria-label={t("anno.title")}
              aria-expanded={paletteOpen}
              data-testid="desktop-utility-annotations"
              className={`btn-chess-secondary w-8 h-7 flex items-center justify-center ${
                paletteOpen || activeStamp
                  ? "text-[#A7E16C] ring-1 ring-[#81B64C]/60"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <SmilePlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>

            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={
                  desktopFocusMode
                    ? t("shortcuts.focusModeExit")
                    : t("shortcuts.focusModeEnter")
                }
                aria-label={
                  desktopFocusMode
                    ? t("shortcuts.focusModeExit")
                    : t("shortcuts.focusModeEnter")
                }
                aria-pressed={desktopFocusMode}
                data-testid="desktop-utility-focus"
                className={`btn-chess-secondary w-8 h-7 flex items-center justify-center ${
                  desktopFocusMode
                    ? "text-[#A7E16C] ring-1 ring-[#81B64C]/60"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {desktopFocusMode ? (
                  <Minimize2 className="w-3.5 h-3.5 text-[#A7E16C]" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              data-testid="desktop-ply-counter"
              className="font-mono tabular-nums text-[11px] font-semibold text-[var(--text-muted)]"
            >
              {currentPly}/{totalPlies}
            </span>

            {review && onReanalyze && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onReanalyze}
                title={t("analysis.reanalyze")}
                aria-label={t("analysis.reanalyze")}
                data-testid="desktop-utility-reanalyze"
                className="btn-chess-secondary w-8 h-7 flex items-center justify-center disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
});
