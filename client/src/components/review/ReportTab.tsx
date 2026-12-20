import React, { memo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type GameReviewResult,
  type MoveClassification,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedCoachVerdict } from "@/lib/chessEngine";
import type { TranslationKey } from "@/lib/i18n";
import { renderBiDiChessText } from "@/lib/bidiText";
import { EvalChart } from "./EvalChart";
import { MirqabLogo } from "../MirqabLogo";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { PlayerCrest, PlayerTitleBadge } from "../PlayerCrest";
import { ORDERED_BADGES } from "./constants";

interface ReportTabProps {
  review: GameReviewResult | null;
  whiteName: string;
  blackName: string;
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
  currentPly: number;
  onJumpToClassification: (clsKey: MoveClassification) => void;
  onStartReview: () => void;
  onSelectPlyFromChart: (ply: number) => void;
}

function formatPhaseBadge(
  val: number | null | undefined,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
): {
  text: string;
  tone: string;
} {
  if (val === null || val === undefined) {
    return { text: "—", tone: "text-[var(--text-muted)]" };
  }
  if (val >= 85) {
    return { text: t("report.phaseExcellent", { val }), tone: "text-[#22C55E]" };
  }
  if (val >= 72) {
    return {
      text: t("report.phaseGood", { val }),
      tone: "text-[var(--accent-primary)]",
    };
  }
  return { text: t("report.phaseShaky", { val }), tone: "text-[#F59E0B]" };
}

export const ReportTab = memo(function ReportTab({
  review,
  whiteName,
  blackName,
  whiteAvatar,
  blackAvatar,
  whiteTitle,
  blackTitle,
  currentPly,
  onJumpToClassification,
  onStartReview,
  onSelectPlyFromChart,
}: ReportTabProps) {
  const { language, isRtl, t } = useLanguage();

  if (!review) {
    return (
      <div className="rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] p-6 text-center space-y-2">
        <p className="text-sm font-semibold text-white">
          {t("report.notReadyTitle")}
        </p>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {t("report.notReadyBody")}
        </p>
      </div>
    );
  }

  const resolvedWhiteAvatar = whiteAvatar ?? review.white.avatarUrl;
  const resolvedBlackAvatar = blackAvatar ?? review.black.avatarUrl;
  const resolvedWhiteTitle = whiteTitle ?? review.white.title;
  const resolvedBlackTitle = blackTitle ?? review.black.title;
  const localizedVerdict = getLocalizedCoachVerdict(review, language);

  return (
    <div className="space-y-3">
      {/* Players + Accuracy Cards */}
      <div className="rounded-xl bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] p-3.5 space-y-3">
        {/* Player Header Cards */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 min-w-0">
            <PlayerCrest
              side="w"
              size="sm"
              avatarUrl={resolvedWhiteAvatar}
              altName={whiteName}
              isWinner={review.result === "1-0"}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <PlayerTitleBadge title={resolvedWhiteTitle} />
                <div
                  title={whiteName}
                  className="text-xs font-semibold text-[var(--text-primary)] truncate"
                >
                  {whiteName}
                </div>
              </div>
              {review.white.rating && (
                <div dir="ltr" className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] text-start">
                  <span dir="ltr" className="inline-block tabular-nums">
                    {review.white.rating}
                  </span>
                </div>
              )}
            </div>
          </div>

          <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0">
            {t("board.vs")}
          </span>

          <div className="flex items-center justify-end gap-2 min-w-0">
            <div className="min-w-0 flex-1 text-end">
              <div className="flex items-center justify-end gap-1 min-w-0">
                <div
                  title={blackName}
                  className="text-xs font-semibold text-[var(--text-primary)] truncate"
                >
                  {blackName}
                </div>
                <PlayerTitleBadge title={resolvedBlackTitle} />
              </div>
              {review.black.rating && (
                <div dir="ltr" className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] text-end">
                  <span dir="ltr" className="inline-block tabular-nums">
                    {review.black.rating}
                  </span>
                </div>
              )}
            </div>
            <PlayerCrest
              side="b"
              size="sm"
              avatarUrl={resolvedBlackAvatar}
              altName={blackName}
              isWinner={review.result === "0-1"}
            />
          </div>
        </div>

        {/* Accuracy Row + Estimated Elo + ACPL */}
        <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2">
          <div className="flex flex-col">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {t("report.accuracy")}
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              {t("report.estimatedElo")}
            </span>
            {review.acpl && (
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]/85 mt-0.5">
                {t("report.acplPair", {
                  white: review.acpl.white,
                  black: review.acpl.black,
                })}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-1">
            <div className="w-full py-1.5 px-2 rounded-md bg-[#F3F4F6] text-[#18181B] font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.white.accuracy.toFixed(1)}%
              </span>
            </div>
            <span dir="ltr" className="inline-block text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.white ?? review.white.estimatedElo}
            </span>
          </div>

          <div aria-hidden="true" />

          <div className="flex flex-col items-center gap-1">
            <div className="w-full py-1.5 px-2 rounded-md bg-[#1E1D1B] text-[#F3F4F6] border border-white/15 font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.black.accuracy.toFixed(1)}%
              </span>
            </div>
            <span dir="ltr" className="inline-block text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.black ?? review.black.estimatedElo}
            </span>
          </div>
        </div>


        {/* Classification Breakdown */}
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
                onClick={() => onJumpToClassification(clsKey)}
                className={`w-full grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 py-1.5 px-1 rounded text-xs text-start ${
                  hasMoves
                    ? "hover:bg-white/[0.05] cursor-pointer"
                    : "opacity-70 cursor-default"
                }`}
              >
                <span className="text-[var(--text-primary)] font-medium">
                  {getClassificationLabel(clsKey, language)}
                </span>
                <span
                  className="text-center font-mono tabular-nums text-sm font-bold"
                  style={{ color: meta.color }}
                >
                  {whiteCount}
                </span>
                <div className="flex justify-center">
                  <MoveBadgeIcon classification={clsKey} size="sm" />
                </div>
                <span
                  className="text-center font-mono tabular-nums text-sm font-bold"
                  style={{ color: meta.color }}
                >
                  {blackCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Coach Overall Summary Verdict */}
        {localizedVerdict && (
          <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
            <div className="w-8 h-8 rounded-full bg-[#262522] border border-[#81B64C]/50 flex items-center justify-center shrink-0">
              <MirqabLogo className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0 bg-[#262522] border border-white/10 rounded-xl relative px-3 py-2">
              <span
                aria-hidden="true"
                className={`w-2.5 h-2.5 rotate-45 bg-[#262522] border-white/10 absolute top-3 ${
                  isRtl
                    ? "-right-[6px] border-t border-r"
                    : "-left-[6px] border-b border-l"
                }`}
              />
              <p>{renderBiDiChessText(localizedVerdict)}</p>
            </div>
          </div>
        )}

        {/* Primary CTA Button */}
        <button
          type="button"
          onClick={onStartReview}
          className="btn-chess-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span>{t("report.startReviewBtn")}</span>
          {isRtl ? (
            <ChevronLeft className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Evaluation Chart */}
      <EvalChart
        moves={review.moves}
        currentPly={currentPly}
        onSelectPly={onSelectPlyFromChart}
      />

      {/* Game Phase Performance */}
      {review.white.phaseAccuracy && review.black.phaseAccuracy && (
        <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2">
          <div className="grid grid-cols-[1fr_88px_88px] text-[11px] text-[var(--text-muted)] pb-1.5 border-b border-[var(--border-subtle)]">
            <span>{t("report.phaseAccuracy")}</span>
            <span className="text-center">{t("board.white")}</span>
            <span className="text-center">{t("board.black")}</span>
          </div>
          {(
            [
              { key: "opening", label: t("report.phase.opening") },
              { key: "middlegame", label: t("report.phase.middlegame") },
              { key: "endgame", label: t("report.phase.endgame") },
            ] as const
          ).map((ph) => {
            const wPh = formatPhaseBadge(review.white.phaseAccuracy?.[ph.key], t);
            const bPh = formatPhaseBadge(review.black.phaseAccuracy?.[ph.key], t);
            if (wPh.text === "—" && bPh.text === "—") return null;
            return (
              <div
                key={ph.key}
                className="grid grid-cols-[1fr_88px_88px] items-center text-xs"
              >
                <span className="text-[var(--text-secondary)] font-medium">
                  {ph.label}
                </span>
                <span
                  className={`text-center font-mono tabular-nums text-[11px] ${wPh.tone}`}
                >
                  {wPh.text}
                </span>
                <span
                  className={`text-center font-mono tabular-nums text-[11px] ${bPh.tone}`}
                >
                  {bPh.text}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
