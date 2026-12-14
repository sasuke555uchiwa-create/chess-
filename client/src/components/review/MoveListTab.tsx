import React, { memo, useMemo } from "react";
import { Filter, X } from "lucide-react";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type GameReviewResult,
  type MoveClassification,
} from "@shared/chess";
import type { ParsedMoveStep } from "@/lib/pgnUtils";
import { EvalChart } from "../EvalChart";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { CoachCard } from "./CoachCard";

export type MoveFilter = "all" | "critical" | "accurate";

interface MoveListTabProps {
  moves: ParsedMoveStep[];
  review: GameReviewResult | null;
  analyzedMove: AnalyzedMove | null;
  currentPly: number;
  canStepNext: boolean;
  isPlayingFollowUp: boolean;
  nextMistakeOrKeyPly: number | null;
  criticalMoments: AnalyzedMove[];
  moveFilter: MoveFilter;
  badgeFilter: MoveClassification | null;
  gameResult: string;
  onMoveFilterChange: (filter: MoveFilter) => void;
  onClearBadgeFilter: () => void;
  onSelectPly: (ply: number) => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
}

function formatResultLabel(result: string): string {
  if (result === "1-0") return "1-0 · فوز الأبيض";
  if (result === "0-1") return "0-1 · فوز الأسود";
  if (result === "1/2-1/2" || result === "½-½") return "½-½ · تعادل";
  return result || "*";
}

export const MoveListTab = memo(function MoveListTab({
  moves,
  review,
  analyzedMove,
  currentPly,
  canStepNext,
  isPlayingFollowUp,
  nextMistakeOrKeyPly,
  criticalMoments,
  moveFilter,
  badgeFilter,
  gameResult,
  onMoveFilterChange,
  onClearBadgeFilter,
  onSelectPly,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
}: MoveListTabProps) {
  const moveRows = useMemo(() => {
    const sourceMoves = review ? review.moves : moves;
    const rows: Array<{
      moveNumber: number;
      white?: ParsedMoveStep | AnalyzedMove;
      black?: ParsedMoveStep | AnalyzedMove;
    }> = [];

    for (const m of sourceMoves) {
      if (badgeFilter && "classification" in m) {
        if ((m as AnalyzedMove).classification !== badgeFilter) {
          continue;
        }
      } else if (moveFilter === "critical" && "classification" in m) {
        const cls = (m as AnalyzedMove).classification;
        if (
          cls !== "brilliant" &&
          cls !== "great" &&
          cls !== "inaccuracy" &&
          cls !== "mistake" &&
          cls !== "miss" &&
          cls !== "blunder"
        ) {
          continue;
        }
      } else if (moveFilter === "accurate" && "classification" in m) {
        const cls = (m as AnalyzedMove).classification;
        if (
          cls !== "brilliant" &&
          cls !== "great" &&
          cls !== "best" &&
          cls !== "excellent"
        ) {
          continue;
        }
      }

      const lastRow = rows[rows.length - 1];
      if (m.color === "w" || !lastRow || lastRow.black) {
        rows.push({
          moveNumber: m.moveNumber,
          white: m.color === "w" ? m : undefined,
          black: m.color === "b" ? m : undefined,
        });
      } else {
        lastRow.black = m;
      }
    }

    return rows;
  }, [review, moves, moveFilter, badgeFilter]);

  return (
    <div className="flex flex-col gap-3 min-h-full">
      {/* Coach Speech Bubble */}
      <CoachCard
        analyzedMove={analyzedMove}
        review={review}
        currentPly={currentPly}
        canStepNext={canStepNext}
        isPlayingFollowUp={isPlayingFollowUp}
        nextMistakeOrKeyPly={nextMistakeOrKeyPly}
        onSelectPly={onSelectPly}
        onApplyBestMove={onApplyBestMove}
        onApplyAlternative={onApplyAlternative}
        onShowFollowUp={onShowFollowUp}
        onStartRetry={onStartRetry}
      />

      {/* Evaluation Curve */}
      {review && review.moves.length > 0 && (
        <EvalChart
          moves={review.moves}
          currentPly={currentPly}
          onSelectPly={onSelectPly}
        />
      )}

      {/* Critical Moments Strip */}
      {criticalMoments.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            اللحظات الحاسمة
          </span>
          <div className="flex flex-wrap gap-1.5">
            {criticalMoments.map((m) => (
              <button
                key={m.ply}
                type="button"
                onClick={() => onSelectPly(m.ply)}
                className={`px-2 py-1 rounded-md border text-xs font-mono tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  currentPly === m.ply
                    ? "bg-[#81B64C]/20 border-[#81B64C]/55 text-[#C5EA9E] font-semibold"
                    : "bg-[var(--surface-2)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                }`}
              >
                <MoveBadgeIcon classification={m.classification} size="xs" />
                <span dir="ltr">
                  {m.moveNumber}
                  {m.color === "w" ? "." : "..."} {m.san}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Clean Alternating-Row Move Table */}
      <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-2.5 flex flex-col flex-1 min-h-[210px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-1.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              دفتر النقلات
            </span>
            {badgeFilter && (
              <button
                type="button"
                onClick={onClearBadgeFilter}
                className="px-1.5 py-0.5 rounded bg-[#81B64C]/20 text-[#A7E16C] text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <span>{CLASSIFICATION_META[badgeFilter].labelAr}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { key: "all", label: "الكل" },
                { key: "critical", label: "الحرجة" },
                { key: "accurate", label: "الدقيقة" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                disabled={!review && tab.key !== "all"}
                onClick={() => {
                  onClearBadgeFilter();
                  onMoveFilterChange(tab.key);
                }}
                className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 ${
                  !badgeFilter && moveFilter === tab.key
                    ? "bg-[var(--accent-primary)] text-white font-semibold"
                    : "bg-[var(--surface-1)] text-[var(--text-muted)] hover:text-white disabled:opacity-40"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 pr-0.5">
          {moveRows.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              لا توجد نقلات مطابقة لهذا المرشّح.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.03]">
              {moveRows.map((row, rowIdx) => (
                <div
                  key={`${row.moveNumber}-${row.white?.ply ?? row.black?.ply}`}
                  className={`grid grid-cols-[36px_1fr_1fr] items-center text-xs ${
                    rowIdx % 2 === 0 ? "bg-white/[0.02]" : ""
                  }`}
                >
                  <span
                    dir="ltr"
                    className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] text-center py-1.5 select-none"
                  >
                    {row.moveNumber}.
                  </span>

                  {[row.white, row.black].map((m, idx) => {
                    if (!m) {
                      return (
                        <span
                          key={`empty-${idx}`}
                          className="text-center text-[var(--text-muted)]/35 font-mono py-1.5"
                        >
                          —
                        </span>
                      );
                    }
                    const isActive = m.ply === currentPly;
                    const cls =
                      "classification" in m
                        ? (m as AnalyzedMove).classification
                        : null;
                    const isNotable =
                      cls === "brilliant" ||
                      cls === "great" ||
                      cls === "inaccuracy" ||
                      cls === "mistake" ||
                      cls === "miss" ||
                      cls === "blunder";
                    const textTintColor =
                      isNotable && cls ? CLASSIFICATION_META[cls].color : undefined;

                    return (
                      <button
                        key={m.ply}
                        type="button"
                        onClick={() => onSelectPly(m.ply)}
                        className={`px-2.5 py-1.5 rounded flex items-center justify-between gap-1.5 font-mono transition-colors ${
                          isActive
                            ? "bg-[#81B64C]/20 text-[#C5EA9E] font-semibold"
                            : "text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-white"
                        }`}
                        dir="ltr"
                      >
                        <span
                          className="truncate"
                          style={
                            textTintColor ? { color: textTintColor } : undefined
                          }
                        >
                          {m.san}
                        </span>
                        {cls && (
                          <MoveBadgeIcon classification={cls} size="xs" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}

              {/* Game Result Footer inside Move Notebook */}
              <div className="pt-2.5 mt-1 text-center font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                {formatResultLabel(gameResult)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
