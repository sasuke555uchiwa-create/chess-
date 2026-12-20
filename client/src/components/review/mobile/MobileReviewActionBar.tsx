import React, { memo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  FlipVertical2,
  Loader2,
  RotateCcw,
  Sparkles,
  Star,
} from "lucide-react";
import type { AnalyzedMove, GameReviewResult } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";

interface MobileReviewActionBarProps {
  review: GameReviewResult | null;
  analyzedMove: AnalyzedMove | null;
  isAnalyzing: boolean;
  analysisProgress: { done: number; total: number; phaseLabelAr?: string };
  canStepPrev: boolean;
  canStepNext: boolean;
  isBranchMode?: boolean;
  isPlayingFollowUp?: boolean;
  onStepPrev: () => void;
  onStepNext: () => void;
  onStartAnalysis: () => void;
  onCancelAnalysis?: () => void;
  onFlipBoard: () => void;
  onApplyBest: () => void;
  onShowLine: () => void;
  onRetry: () => void;
  onOpenReport: () => void;
  onExitBranch?: () => void;
}

export const MobileReviewActionBar = memo(function MobileReviewActionBar({
  review,
  analyzedMove,
  isAnalyzing,
  analysisProgress,
  canStepPrev,
  canStepNext,
  isBranchMode = false,
  isPlayingFollowUp = false,
  onStepPrev,
  onStepNext,
  onStartAnalysis,
  onCancelAnalysis,
  onFlipBoard,
  onApplyBest,
  onShowLine,
  onRetry,
  onOpenReport,
  onExitBranch,
}: MobileReviewActionBarProps) {
  const { isRtl, t } = useLanguage();

  if (isAnalyzing) {
    const pct =
      analysisProgress.total > 0
        ? Math.round((analysisProgress.done / analysisProgress.total) * 100)
        : 10;
    return (
      <div
        data-testid="mobile-review-action-bar"
        className="lg:hidden h-[44px] shrink-0 w-full rounded-xl bg-[#22211E] border border-[var(--accent-primary)]/40 px-2.5 flex flex-col justify-center gap-1"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 min-w-0 truncate">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span className="truncate">
              {analysisProgress.phaseLabelAr || t("analysis.starting")}
            </span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span
              dir="ltr"
              className="inline-block font-mono tabular-nums text-[11px] text-[var(--text-secondary)]"
            >
              {analysisProgress.done}/{analysisProgress.total}
            </span>
            {onCancelAnalysis && (
              <button
                type="button"
                onClick={onCancelAnalysis}
                className="px-2 py-0.5 rounded bg-[var(--surface-2)] text-[11px] text-[#FECACA] border border-[var(--border-subtle)]"
              >
                {t("analysis.cancel")}
              </button>
            )}
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#161513] overflow-hidden">
          <div
            className="h-full bg-[var(--accent-primary)] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  if (!review) {
    return (
      <div
        data-testid="mobile-review-action-bar"
        className="lg:hidden h-[44px] shrink-0 w-full flex items-center gap-1"
      >
        <button
          type="button"
          onClick={onStartAnalysis}
          className="btn-chess-primary flex-1 h-[40px] px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{t("analysis.startReview")}</span>
        </button>

        <div className="flex items-center gap-1 shrink-0" dir="ltr">
          <button
            type="button"
            disabled={!canStepPrev}
            onClick={onStepPrev}
            aria-label={t("board.prev")}
            className="btn-chess-secondary w-9 h-[40px] flex items-center justify-center disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canStepNext}
            onClick={onStepNext}
            aria-label={t("board.next")}
            className="btn-chess-secondary w-9 h-[40px] flex items-center justify-center disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onFlipBoard}
          aria-label={t("board.flip")}
          className="w-[42px] h-[40px] rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex flex-col items-center justify-center gap-0.5 text-[9.5px] leading-none shrink-0"
        >
          <FlipVertical2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{t("board.flipShort")}</span>
        </button>
      </div>
    );
  }

  const canBest = Boolean(analyzedMove?.bestMoveUci);
  const canShowLine = Boolean(
    analyzedMove?.pvUci && analyzedMove.pvUci.length > 0 && !isPlayingFollowUp
  );
  const isImperfect = Boolean(
    analyzedMove &&
      (analyzedMove.classification === "inaccuracy" ||
        analyzedMove.classification === "mistake" ||
        analyzedMove.classification === "miss" ||
        analyzedMove.classification === "blunder")
  );
  const primaryLabel = isBranchMode
    ? t("coach.exitSandbox")
    : canStepNext
      ? t("coach.nextBtn")
      : t("review.tab.report");
  const handlePrimaryClick = () => {
    if (isBranchMode && onExitBranch) {
      onExitBranch();
    } else if (canStepNext) {
      onStepNext();
    } else {
      onOpenReport();
    }
  };
  const ForwardIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      data-testid="mobile-review-action-bar"
      className="lg:hidden h-[44px] shrink-0 w-full flex items-center gap-1"
    >
      {/* Primary Emerald Next Button */}
      <button
        type="button"
        onClick={handlePrimaryClick}
        data-testid="mobile-next-btn"
        className="btn-chess-primary flex-1 min-w-[78px] h-[40px] px-2.5 text-[13px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap"
      >
        <span>{primaryLabel}</span>
        {!isBranchMode && canStepNext && <ForwardIcon className="w-4 h-4 shrink-0" />}
      </button>

      {/* Compact < > Step Buttons */}
      <div className="flex items-center gap-1 shrink-0" dir="ltr">
        <button
          type="button"
          disabled={!canStepPrev}
          onClick={onStepPrev}
          aria-label={t("board.prev")}
          className="btn-chess-secondary w-9 h-[40px] flex items-center justify-center disabled:opacity-35"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!canStepNext}
          onClick={onStepNext}
          aria-label={t("board.next")}
          className="btn-chess-secondary w-9 h-[40px] flex items-center justify-center disabled:opacity-35"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Compact Icon + Label Action Buttons */}
      <button
        type="button"
        disabled={!canBest}
        onClick={onApplyBest}
        aria-label={t("coach.showBestMove")}
        className="w-[42px] h-[40px] rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] active:bg-[var(--surface-3)] disabled:opacity-35 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold leading-none shrink-0"
      >
        <Star className="w-3.5 h-3.5 text-[#81B64C]" />
        <span>{t("mobile.bestShort")}</span>
      </button>

      <button
        type="button"
        disabled={!canShowLine}
        onClick={onShowLine}
        aria-label={t("coach.showSequence")}
        className="w-[42px] h-[40px] rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] active:bg-[var(--surface-3)] disabled:opacity-35 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold leading-none shrink-0"
      >
        <FastForward className="w-3.5 h-3.5 text-[#26C2A3]" />
        <span>{t("mobile.showLineShort")}</span>
      </button>

      <button
        type="button"
        disabled={!analyzedMove}
        onClick={onRetry}
        aria-label={t("coach.retryMove")}
        className={`w-[42px] h-[40px] rounded-xl bg-[var(--surface-2)] border active:bg-[var(--surface-3)] disabled:opacity-35 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold leading-none shrink-0 ${
          isImperfect
            ? "border-[#F59E0B]/45 text-[#FDE68A]"
            : "border-[var(--border-subtle)] text-[var(--text-primary)]"
        }`}
      >
        <RotateCcw
          className={`w-3.5 h-3.5 ${isImperfect ? "text-[#F59E0B]" : "text-[var(--text-secondary)]"}`}
        />
        <span>{t("mobile.retryShort")}</span>
      </button>
    </div>
  );
});
