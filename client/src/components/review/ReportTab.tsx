import React, { memo } from "react";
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
  onSelectPlyFromChart,
}: ReportTabProps) {
  const { language, t } = useLanguage();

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
    <div className="space-y-3 pb-1">
      {/* 1. Coach Overall Summary Verdict Bubble */}
      {localizedVerdict && (
        <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
          <div className="w-8 h-8 rounded-full bg-[#21201D] border border-[#81B64C]/45 flex items-center justify-center shrink-0">
            <MirqabLogo className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0 bg-[#21201D] border border-white/[0.06] rounded-xl px-3 py-2 text-[var(--text-primary)]">
            <p>{renderBiDiChessText(localizedVerdict)}</p>
          </div>
        </div>
      )}

      {/* 2. Evaluation Chart */}
      <EvalChart
        moves={review.moves}
        currentPly={currentPly}
        onSelectPly={onSelectPlyFromChart}
      />

      {/* 3. Players + Accuracy % + Estimated Rating (Aligned Chess.com Grid) */}
      <div className="space-y-2 pt-2 border-t border-white/[0.06]">
        <div className="grid grid-cols-[1fr_84px_84px] items-start gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] pt-3">
            {t("board.white")} / {t("board.black")}
          </span>

          {/* White Player Column */}
          <div className="flex flex-col items-center gap-1 min-w-0 text-center">
            <PlayerCrest
              side="w"
              size="sm"
              avatarUrl={resolvedWhiteAvatar}
              altName={whiteName}
              isWinner={review.result === "1-0"}
            />
            <div className="w-full min-w-0">
              <div className="flex items-center justify-center gap-1 min-w-0">
                <PlayerTitleBadge title={resolvedWhiteTitle} />
                <span
                  title={whiteName}
                  className="text-[11px] leading-tight font-semibold text-[var(--text-primary)] truncate"
                >
                  {whiteName}
                </span>
              </div>
              {review.white.rating && (
                <div dir="ltr" className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                  {review.white.rating}
                </div>
              )}
            </div>
          </div>

          {/* Black Player Column */}
          <div className="flex flex-col items-center gap-1 min-w-0 text-center">
            <PlayerCrest
              side="b"
              size="sm"
              avatarUrl={resolvedBlackAvatar}
              altName={blackName}
              isWinner={review.result === "0-1"}
            />
            <div className="w-full min-w-0">
              <div className="flex items-center justify-center gap-1 min-w-0">
                <PlayerTitleBadge title={resolvedBlackTitle} />
                <span
                  title={blackName}
                  className="text-[11px] leading-tight font-semibold text-[var(--text-primary)] truncate"
                >
                  {blackName}
                </span>
              </div>
              {review.black.rating && (
                <div dir="ltr" className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                  {review.black.rating}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Accuracy Row + Estimated Elo + ACPL */}
        <div className="grid grid-cols-[1fr_84px_84px] items-center gap-2 pt-1.5 border-t border-white/[0.06]">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {t("report.accuracy")}
            </span>
            <span className="text-[10px] text-[var(--text-muted)] truncate">
              {t("report.estimatedElo")}
            </span>
            {review.acpl && (
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]/85 mt-0.5 truncate">
                {t("report.acplPair", {
                  white: review.acpl.white,
                  black: review.acpl.black,
                })}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <div className="w-full py-1 px-1.5 rounded-md bg-[#F3F4F6] text-[#18181B] font-mono tabular-nums text-xs sm:text-sm font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.white.accuracy.toFixed(1)}%
              </span>
            </div>
            <span dir="ltr" className="inline-block text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.white ?? review.white.estimatedElo}
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <div className="w-full py-1 px-1.5 rounded-md bg-[#1E1D1B] text-[#F3F4F6] border border-white/15 font-mono tabular-nums text-xs sm:text-sm font-extrabold text-center shadow-sm">
              <span dir="ltr" className="inline-block tabular-nums">
                {review.black.accuracy.toFixed(1)}%
              </span>
            </div>
            <span dir="ltr" className="inline-block text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.black ?? review.black.estimatedElo}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Compact Single-Column Move Classifications Table */}
      <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
        {ORDERED_BADGES.map((clsKey) => {
          const meta = CLASSIFICATION_META[clsKey];
          const whiteCount = review.white.counts[clsKey] ?? 0;
          const blackCount = review.black.counts[clsKey] ?? 0;
          const hasMoves = whiteCount + blackCount > 0;
          if (clsKey === "forced" && !hasMoves) {
            return null;
          }

          return (
            <button
              key={clsKey}
              type="button"
              disabled={!hasMoves}
              onClick={() => onJumpToClassification(clsKey)}
              className={`w-full grid grid-cols-[1fr_56px_26px_56px] items-center gap-1.5 py-1 px-1 rounded text-xs text-start ${
                hasMoves
                  ? "hover:bg-white/[0.05] cursor-pointer"
                  : "opacity-65 cursor-default"
              }`}
            >
              <span className="text-[var(--text-primary)] font-medium truncate">
                {getClassificationLabel(clsKey, language)}
              </span>
              <span
                className="text-center font-mono tabular-nums text-xs sm:text-[13px] font-bold"
                style={{ color: meta.color }}
              >
                {whiteCount}
              </span>
              <div className="flex justify-center">
                <MoveBadgeIcon classification={clsKey} size="sm" />
              </div>
              <span
                className="text-center font-mono tabular-nums text-xs sm:text-[13px] font-bold"
                style={{ color: meta.color }}
              >
                {blackCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. Game Phase Accuracy */}
      {review.white.phaseAccuracy && review.black.phaseAccuracy && (
        <div className="pt-2 border-t border-white/[0.06] space-y-1 px-0.5">
          <div className="grid grid-cols-[1fr_minmax(74px,auto)_minmax(74px,auto)] gap-2 text-[11px] text-[var(--text-muted)] pb-1 border-b border-white/[0.06]">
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
                className="grid grid-cols-[1fr_minmax(74px,auto)_minmax(74px,auto)] gap-2 items-center text-xs py-0.5"
              >
                <span className="text-[var(--text-secondary)] font-medium">
                  {ph.label}
                </span>
                <span
                  className={`text-center font-mono tabular-nums text-[10.5px] whitespace-nowrap ${wPh.tone}`}
                >
                  {wPh.text}
                </span>
                <span
                  className={`text-center font-mono tabular-nums text-[10.5px] whitespace-nowrap ${bPh.tone}`}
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
