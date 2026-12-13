import React, { memo } from "react";
import { ChevronLeft } from "lucide-react";
import {
  CLASSIFICATION_META,
  type GameReviewResult,
  type MoveClassification,
} from "@shared/chess";
import { EvalChart } from "../EvalChart";
import { MirqabLogo } from "../MirqabLogo";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { PlayerCrest } from "../PlayerCrest";
import { ORDERED_BADGES } from "./constants";

interface ReportTabProps {
  review: GameReviewResult | null;
  whiteName: string;
  blackName: string;
  currentPly: number;
  onJumpToClassification: (clsKey: MoveClassification) => void;
  onStartReview: () => void;
  onSelectPlyFromChart: (ply: number) => void;
}

function formatPhaseBadge(val: number | null | undefined): {
  text: string;
  tone: string;
} {
  if (val === null || val === undefined) {
    return { text: "—", tone: "text-[var(--text-muted)]" };
  }
  if (val >= 85) return { text: `${val}% · ممتاز`, tone: "text-[#22C55E]" };
  if (val >= 72) return { text: `${val}% · جيد`, tone: "text-[var(--accent-primary)]" };
  return { text: `${val}% · متذبذب`, tone: "text-[#F59E0B]" };
}

export const ReportTab = memo(function ReportTab({
  review,
  whiteName,
  blackName,
  currentPly,
  onJumpToClassification,
  onStartReview,
  onSelectPlyFromChart,
}: ReportTabProps) {
  if (!review) {
    return (
      <div className="rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] p-6 text-center space-y-2">
        <p className="text-sm font-semibold text-white">
          التقرير الشامل غير جاهز بعد
        </p>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          اضغط على «حلّل المباراة» أسفل الرقعة لتوليد نسب الدقة، الأداء التقديري،
          وإحصاءات تصنيف النقلات.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Players + Accuracy Cards */}
      <div className="rounded-xl bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] p-3.5 space-y-3">
        {/* Compact Player Crests Header */}
        <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <span className="text-xs font-semibold text-[var(--text-muted)]">
            مراجعة المباراة
          </span>
          <div className="flex flex-col items-center gap-1 min-w-0">
            <PlayerCrest side="w" size="sm" />
            <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-full">
              {whiteName}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[var(--text-muted)] text-center">
            ضد
          </span>
          <div className="flex flex-col items-center gap-1 min-w-0">
            <PlayerCrest side="b" size="sm" />
            <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-full">
              {blackName}
            </span>
          </div>
        </div>

        {/* Accuracy Row + Estimated Elo + ACPL */}
        <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2">
          <div className="flex flex-col">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              الدقة
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              تقييم الأداء التقديري
            </span>
            {review.acpl && (
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]/85 mt-0.5">
                خسارة {review.acpl.white} · {review.acpl.black} cp
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-1">
            <div className="w-full py-1.5 px-2 rounded-md bg-[#EFF4F8] text-[#111827] font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
              {review.white.accuracy.toFixed(1)}%
            </div>
            <span className="text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.white ?? review.white.estimatedElo}
            </span>
          </div>

          <div aria-hidden="true" />

          <div className="flex flex-col items-center gap-1">
            <div className="w-full py-1.5 px-2 rounded-md bg-[#262D35] text-white border border-[var(--border-strong)] font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
              {review.black.accuracy.toFixed(1)}%
            </div>
            <span className="text-[10px] font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
              {review.estimatedElo?.black ?? review.black.estimatedElo}
            </span>
          </div>
        </div>

        {/* Key Skills Row */}
        <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            المهارات
          </span>
          <span className="text-center font-mono tabular-nums text-sm font-bold text-[var(--accent-primary)]">
            {(review.white.counts.brilliant ?? 0) +
              (review.white.counts.great ?? 0)}
          </span>
          <div className="flex justify-center">
            <MoveBadgeIcon classification="great" size="sm" />
          </div>
          <span className="text-center font-mono tabular-nums text-sm font-bold text-[var(--accent-primary)]">
            {(review.black.counts.brilliant ?? 0) +
              (review.black.counts.great ?? 0)}
          </span>
        </div>

        {/* 10-Row Interactive Classification Breakdown */}
        <div className="divide-y divide-white/[0.06] border-t border-[var(--border-subtle)] pt-1">
          {ORDERED_BADGES.map((clsKey) => {
            const meta = CLASSIFICATION_META[clsKey];
            const whiteCount = review.white.counts[clsKey] ?? 0;
            const blackCount = review.black.counts[clsKey] ?? 0;
            const hasMoves = whiteCount + blackCount > 0;

            return (
              <button
                key={clsKey}
                type="button"
                disabled={!hasMoves}
                onClick={() => onJumpToClassification(clsKey)}
                className={`w-full grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 py-1.5 px-1 rounded text-xs text-right ${
                  hasMoves
                    ? "hover:bg-white/[0.05] cursor-pointer"
                    : "opacity-70 cursor-default"
                }`}
              >
                <span className="text-[var(--text-primary)] font-medium">
                  {meta.labelAr}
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
        {review.coachVerdictAr && (
          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
            <MirqabLogo className="w-7 h-7 shrink-0 mt-0.5" />
            <p>{review.coachVerdictAr}</p>
          </div>
        )}

        {/* Primary CTA Button */}
        <button
          type="button"
          onClick={onStartReview}
          className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[#071312] text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-black/25 whitespace-nowrap"
        >
          <span>بدء المراجعة</span>
          <ChevronLeft className="w-4 h-4" />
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
            <span>أداء المراحل</span>
            <span className="text-center">أبيض</span>
            <span className="text-center">أسود</span>
          </div>
          {(
            [
              { key: "opening", label: "الافتتاح" },
              { key: "middlegame", label: "وسط اللعب" },
              { key: "endgame", label: "النهاية" },
            ] as const
          ).map((ph) => {
            const wPh = formatPhaseBadge(review.white.phaseAccuracy?.[ph.key]);
            const bPh = formatPhaseBadge(review.black.phaseAccuracy?.[ph.key]);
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
