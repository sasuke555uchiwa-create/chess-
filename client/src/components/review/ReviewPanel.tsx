import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Copy,
  Cpu,
  Download,
  ListChecks,
  Loader2,
  Share2,
  ShieldAlert,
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
import { PlayerClockBadge } from "../PlayerClockBadge";
import { ExplorerTab } from "./ExplorerTab";
import { MoveListTab, type MoveFilter } from "./MoveListTab";
import { ReportTab } from "./ReportTab";

type PanelTab = "moves" | "report" | "engine" | "openings" | "tablebase";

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
  onStepNext?: () => void;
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
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onPlayFromHere?: () => void;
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
  onStepNext,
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
  onUpdateCoachPrefs,
  onPlayFromHere,
}: ReviewPanelProps) {
  const { language, t } = useLanguage();
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("all");
  const [badgeFilter, setBadgeFilter] = useState<MoveClassification | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("moves");
  const prevBranchRef = useRef(isBranchMode);

  // Automatically present the Game Review Report when analysis completes
  useEffect(() => {
    if (review && !isAnalyzing) {
      setBadgeFilter(null);
      setMoveFilter("all");
      setActiveTab("report");
    }
  }, [review?.id, isAnalyzing]);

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
  const canStepNext =
    canStepNextProp ?? currentPly < (review?.moves.length ?? moves.length);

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
    { id: "moves", label: t("review.tab.review"), Icon: ListChecks },
    { id: "report", label: t("review.tab.report"), Icon: Award },
    { id: "engine", label: t("review.tab.engine"), Icon: Cpu },
    { id: "openings", label: t("review.tab.openings"), Icon: BookOpen },
    { id: "tablebase", label: t("review.tab.endgame"), Icon: ShieldAlert },
  ];

  return (
    <aside className="w-full flex flex-col gap-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 shadow-xl lg:h-[calc(100vh-5.25rem)] lg:min-h-[460px] lg:max-h-[860px]">
      {/* Top 5 Tabs + Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3 shrink-0">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 rounded-lg bg-[var(--background)] p-1 w-full sm:w-auto">
          {tabs.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 flex items-center justify-center gap-1 flex-1 sm:flex-initial ${
                  isActive
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCopyFen}
            title={t("review.copyFen")}
            className="px-2 py-1.5 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>FEN</span>
          </button>

          <button
            type="button"
            onClick={onExportAnnotatedPgn}
            disabled={!review || isAnalyzing}
            title={t("review.downloadPgn")}
            className="px-2 py-1.5 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>PGN</span>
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
            className={`px-2 py-1.5 rounded-md text-xs border flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
              isFavorite
                ? "bg-[#F7C631]/15 border-[#F7C631]/55 text-[#F7C631] font-semibold"
                : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isFavorite
                  ? "fill-[#F7C631] text-[#F7C631]"
                  : "text-[var(--accent-primary)]"
              }`}
            />
            <span className="hidden sm:inline">{t("review.favShort")}</span>
          </button>

          <button
            type="button"
            onClick={onShareReview}
            disabled={!review}
            title={t("review.share")}
            className="px-2 py-1.5 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{t("review.share")}</span>
          </button>
        </div>
      </div>

      {/* Opening Classification Line */}
      {openingInfo && (
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] px-0.5 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span className="truncate text-[var(--text-secondary)] font-medium">
              {localizedOpeningName}
            </span>
          </div>
          <span className="font-mono text-[11px] tabular-nums shrink-0 text-[var(--accent-primary)]">
            {openingInfo.eco}
          </span>
        </div>
      )}

      {/* Compact Live Player Clocks (hidden gracefully when PGN has no [%clk]) */}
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
            className="flex items-center justify-between gap-2 px-0.5 shrink-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate max-w-[100px]">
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
              <span className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate max-w-[100px]">
                {blackName}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Standard -> On-Demand Deep Analysis Upgrade Bar */}
      {review &&
        !isAnalyzing &&
        onUpgradeToDeepAnalysis &&
        review.analysisMode !== "deep" &&
        review.depth < 16 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-2)]/55 border border-[var(--border-subtle)] px-2.5 py-2 shrink-0">
            <span className="text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
              {t("review.standardDepthInfo", { depth: review.depth })}
            </span>
            <button
              type="button"
              onClick={onUpgradeToDeepAnalysis}
              data-testid="upgrade-deep-analysis-button"
              className="btn-chess-secondary px-2.5 py-1.5 text-[11px] font-semibold text-[#A7E16C] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
              <span>{t("review.upgradeDeepBtn")}</span>
            </button>
          </div>
        )}

      {/* Analysis Progress */}
      {isAnalyzing && (
        <div className="rounded-lg bg-[var(--surface-2)] border border-[var(--accent-primary)]/35 p-3 space-y-2 shrink-0">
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
          className={`rounded-lg p-3 border space-y-2 shrink-0 ${
            retryState.status === "solved"
              ? "bg-[#22C55E]/15 border-[#22C55E]/50"
              : retryState.status === "wrong"
                ? "bg-[#F59E0B]/15 border-[#F59E0B]/50"
                : "bg-[var(--surface-2)] border-[var(--accent-primary)]/45"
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
        <div className="rounded-lg bg-[var(--surface-2)] border border-[var(--accent-primary)]/40 px-3 py-2.5 space-y-2 text-xs shrink-0">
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
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]">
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

      {/* Scrollable Inner Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto pe-0.5">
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
            onStartReview={handleStartReviewFromReport}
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
    </aside>
  );
});
