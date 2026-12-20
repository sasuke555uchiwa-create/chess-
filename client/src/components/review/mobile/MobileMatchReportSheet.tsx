import React, { memo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type GameReviewResult,
  type MoveClassification,
} from "@shared/chess";
import {
  DEFAULT_COACH_ID,
  getCoachPersona,
  type CoachPersonaId,
} from "@shared/coachPersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedCoachVerdict } from "@/lib/chessEngine";
import { getLocalizedOpeningName } from "@/lib/openingBook";
import { renderBiDiChessText } from "@/lib/bidiText";
import { CoachAvatar } from "../../coach/CoachAvatar";
import { MoveBadgeIcon } from "../../MoveBadgeIcon";
import { PlayerCrest, PlayerTitleBadge } from "../../PlayerCrest";
import { ORDERED_BADGES } from "../constants";
import { EvalChart } from "../EvalChart";

interface MobileMatchReportSheetProps {
  open: boolean;
  review: GameReviewResult | null;
  whiteName: string;
  blackName: string;
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
  currentPly: number;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  onClose: () => void;
  onStartReview: () => void;
  onJumpToClassification: (clsKey: MoveClassification) => void;
  onSelectPlyFromChart: (ply: number) => void;
  onShareReview?: () => void;
  onUpgradeToDeepAnalysis?: () => void;
}

export const MobileMatchReportSheet = memo(function MobileMatchReportSheet({
  open,
  review,
  whiteName,
  blackName,
  whiteAvatar,
  blackAvatar,
  whiteTitle,
  blackTitle,
  currentPly,
  selectedCoachId = DEFAULT_COACH_ID,
  coachUseGif = true,
  showCoachAvatar = true,
  onClose,
  onStartReview,
  onJumpToClassification,
  onSelectPlyFromChart,
  onShareReview,
  onUpgradeToDeepAnalysis,
}: MobileMatchReportSheetProps) {
  const { language, isRtl, t } = useLanguage();

  if (!open || !review) return null;

  const persona = getCoachPersona(selectedCoachId);
  const localizedVerdict = getLocalizedCoachVerdict(review, language);
  const localizedOpening = review.opening
    ? getLocalizedOpeningName(review.opening, language)
    : null;
  const resolvedWhiteAvatar = whiteAvatar ?? review.white.avatarUrl;
  const resolvedBlackAvatar = blackAvatar ?? review.black.avatarUrl;
  const resolvedWhiteTitle = whiteTitle ?? review.white.title;
  const resolvedBlackTitle = blackTitle ?? review.black.title;
  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      data-testid="mobile-match-report"
      role="dialog"
      aria-label={t("mobile.reviewTitle")}
      className="lg:hidden fixed inset-x-0 top-[var(--top-bar-height)] bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] z-30 bg-[#262522] flex flex-col overflow-hidden"
    >
      {/* Top Report Header */}
      <div className="h-[42px] px-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[#22211E] shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("board.close")}
          className="p-1.5 rounded-lg bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-white shrink-0"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-sm font-extrabold text-white truncate">
          {t("mobile.reviewTitle")}
        </h2>

        {onShareReview ? (
          <button
            type="button"
            onClick={onShareReview}
            aria-label={t("review.share")}
            className="p-1.5 rounded-lg bg-[var(--surface-2)] text-[var(--accent-primary)] hover:text-white shrink-0"
          >
            <Share2 className="w-4 h-4" />
          </button>
        ) : (
          <div className="w-7" aria-hidden="true" />
        )}
      </div>

      {/* Scrollable Summary Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-2.5">
        {/* Coach Summary Bubble */}
        {localizedVerdict && (
          <div className="flex items-center gap-2">
            {showCoachAvatar && (
              <div className="w-[56px] h-[50px] rounded-xl bg-[#1D1C19] border border-white/10 overflow-hidden shrink-0 flex items-end justify-center">
                <CoachAvatar
                  coachId={persona.id}
                  event="game_won"
                  useGif={coachUseGif}
                  variant="bust"
                  sizeClass="w-[56px] h-[48px]"
                  triggerKey={`report-${review.id}`}
                  alt={persona.name[language]}
                />
              </div>
            )}
            <div className="flex-1 min-w-0 rounded-xl bg-[#302E2B] border border-white/12 px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] relative">
              {showCoachAvatar && (
                <span
                  aria-hidden="true"
                  className={`w-2.5 h-2.5 rotate-45 bg-[#302E2B] border-white/12 absolute top-1/2 -translate-y-1/2 ${
                    isRtl
                      ? "-right-[5px] border-t border-r"
                      : "-left-[5px] border-b border-l"
                  }`}
                />
              )}
              <p className="line-clamp-3">
                {renderBiDiChessText(localizedVerdict)}
              </p>
            </div>
          </div>
        )}

        {/* Evaluation Curve */}
        <EvalChart
          moves={review.moves}
          currentPly={currentPly}
          onSelectPly={(ply) => {
            onSelectPlyFromChart(ply);
            onClose();
          }}
        />

        {/* Players + Accuracy Pills */}
        <div className="rounded-xl bg-[#302E2B] border border-[var(--border-subtle)] p-3 space-y-2.5">
          <div className="grid grid-cols-[1fr_82px_28px_82px] items-center gap-1.5">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              {language === "ar"
                ? "اللاعبون"
                : language === "fr"
                  ? "Joueurs"
                  : "Players"}
            </span>
            <div className="flex flex-col items-center gap-1 min-w-0">
              <PlayerCrest
                side="w"
                size="sm"
                avatarUrl={resolvedWhiteAvatar}
                altName={whiteName}
                isWinner={review.result === "1-0"}
              />
              <div className="flex items-center justify-center gap-0.5 max-w-full min-w-0">
                <PlayerTitleBadge title={resolvedWhiteTitle} />
                <span
                  dir="ltr"
                  className="text-[10.5px] font-bold text-white truncate max-w-[78px]"
                >
                  {whiteName}
                </span>
              </div>
            </div>
            <div aria-hidden="true" />
            <div className="flex flex-col items-center gap-1 min-w-0">
              <PlayerCrest
                side="b"
                size="sm"
                avatarUrl={resolvedBlackAvatar}
                altName={blackName}
                isWinner={review.result === "0-1"}
              />
              <div className="flex items-center justify-center gap-0.5 max-w-full min-w-0">
                <PlayerTitleBadge title={resolvedBlackTitle} />
                <span
                  dir="ltr"
                  className="text-[10.5px] font-bold text-white truncate max-w-[78px]"
                >
                  {blackName}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_82px_28px_82px] items-center gap-1.5">
            <span className="text-xs font-bold text-white">
              {t("report.accuracy")}
            </span>
            <div className="py-1.5 rounded-lg bg-[#F3F4F6] text-[#18181B] font-mono text-sm font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.white.accuracy.toFixed(1)}%
              </span>
            </div>
            <div aria-hidden="true" />
            <div className="py-1.5 rounded-lg bg-[#1A1916] text-[#F3F4F6] border border-white/15 font-mono text-sm font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.black.accuracy.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Classification Breakdown Table */}
          <div className="divide-y divide-white/[0.06] border-t border-[var(--border-subtle)] pt-1">
            {ORDERED_BADGES.map((clsKey) => {
              const meta = CLASSIFICATION_META[clsKey];
              const whiteCount = review.white.counts[clsKey] ?? 0;
              const blackCount = review.black.counts[clsKey] ?? 0;
              const hasMoves = whiteCount + blackCount > 0;
              if ((clsKey === "forced" || clsKey === "tricky") && !hasMoves) {
                return null;
              }
              return (
                <button
                  key={clsKey}
                  type="button"
                  disabled={!hasMoves}
                  onClick={() => {
                    onJumpToClassification(clsKey);
                    onClose();
                  }}
                  className={`w-full grid grid-cols-[1fr_82px_28px_82px] items-center gap-1.5 py-1.5 px-1 rounded text-xs text-start ${
                    hasMoves ? "active:bg-white/[0.06]" : "opacity-60"
                  }`}
                >
                  <span className="text-[var(--text-primary)] font-semibold truncate">
                    {getClassificationLabel(clsKey, language)}
                  </span>
                  <span
                    dir="ltr"
                    className="inline-block text-center font-mono tabular-nums text-sm font-extrabold"
                    style={{ color: meta.color }}
                  >
                    {whiteCount}
                  </span>
                  <div className="flex justify-center">
                    <MoveBadgeIcon classification={clsKey} size="sm" />
                  </div>
                  <span
                    dir="ltr"
                    className="inline-block text-center font-mono tabular-nums text-sm font-extrabold"
                    style={{ color: meta.color }}
                  >
                    {blackCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Estimated Game Rating Row */}
          <div className="grid grid-cols-[1fr_82px_28px_82px] items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              {t("mobile.matchRating")}
            </span>
            <div className="py-1 rounded-md bg-[#F3F4F6] text-[#18181B] font-mono text-xs font-extrabold text-center">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.estimatedElo?.white ?? review.white.estimatedElo}
              </span>
            </div>
            <div aria-hidden="true" />
            <div className="py-1 rounded-md bg-[#1A1916] text-[#F3F4F6] border border-white/15 font-mono text-xs font-extrabold text-center">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.estimatedElo?.black ?? review.black.estimatedElo}
              </span>
            </div>
          </div>
        </div>

        {/* Opening Info & Optional Deep Upgrade */}
        {(localizedOpening || (onUpgradeToDeepAnalysis && review.depth < 16)) && (
          <div className="rounded-xl bg-[#302E2B] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2">
            {localizedOpening ? (
              <div className="flex items-center gap-1.5 min-w-0 text-xs text-[var(--text-secondary)]">
                <Compass className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                <span className="truncate">{localizedOpening}</span>
                {review.opening?.eco && (
                  <span
                    dir="ltr"
                    className="inline-block font-mono tabular-nums text-[11px] text-[var(--accent-primary)] shrink-0"
                  >
                    {review.opening.eco}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {t("review.standardDepthInfo", { depth: review.depth })}
              </span>
            )}

            {onUpgradeToDeepAnalysis &&
              review.analysisMode !== "deep" &&
              review.depth < 16 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUpgradeToDeepAnalysis();
                  }}
                  className="btn-chess-secondary px-2.5 py-1 text-[11px] font-semibold text-[#A7E16C] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
                  <span>{t("review.upgradeDeepBtn")}</span>
                </button>
              )}
          </div>
        )}
      </div>

      {/* Pinned Bottom Primary CTA */}
      <div className="shrink-0 p-2.5 border-t border-[var(--border-subtle)] bg-[#22211E]">
        <button
          type="button"
          onClick={onStartReview}
          data-testid="mobile-continue-review-btn"
          className="btn-chess-primary w-full h-11 text-sm font-extrabold flex items-center justify-center gap-2"
        >
          <span>{t("mobile.continueReview")}</span>
          <ForwardChevron className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
