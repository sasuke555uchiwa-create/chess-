import React, { memo, useEffect, useRef } from "react";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type GameReviewResult,
} from "@shared/chess";
import type { ParsedMoveStep } from "@/lib/pgnUtils";
import { MoveBadgeIcon } from "../../MoveBadgeIcon";

interface MobileMoveStripProps {
  moves: ParsedMoveStep[];
  review: GameReviewResult | null;
  currentPly: number;
  isBranchMode?: boolean;
  onSelectPly: (ply: number) => void;
}

export const MobileMoveStrip = memo(function MobileMoveStrip({
  moves,
  review,
  currentPly,
  isBranchMode = false,
  onSelectPly,
}: MobileMoveStripProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const items = review ? review.moves : moves;

  useEffect(() => {
    const btn = activeBtnRef.current;
    const container = stripRef.current;
    if (!btn || !container) return;

    const btnCenter = btn.offsetLeft + btn.offsetWidth / 2;
    const targetLeft = Math.max(0, btnCenter - container.clientWidth / 2);
    container.scrollTo({
      left: targetLeft,
      behavior: "smooth",
    });
  }, [currentPly, items.length]);

  if (items.length === 0) {
    return (
      <div
        data-testid="mobile-move-strip"
        className="lg:hidden h-[32px] shrink-0 w-full rounded-lg bg-[#22211E] border border-[var(--border-subtle)] px-2.5 flex items-center justify-center text-[11px] text-[var(--text-muted)]"
      >
        —
      </div>
    );
  }

  return (
    <div
      ref={stripRef}
      dir="ltr"
      data-testid="mobile-move-strip"
      className="lg:hidden h-[32px] shrink-0 w-full rounded-lg bg-[#22211E] border border-[var(--border-subtle)] px-1 flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar"
    >
      {items.map((m, idx) => {
        const isActive = !isBranchMode && m.ply === currentPly;
        const cls =
          "classification" in m ? (m as AnalyzedMove).classification : null;
        const isNotable =
          cls === "brilliant" ||
          cls === "great" ||
          cls === "tricky" ||
          cls === "inaccuracy" ||
          cls === "mistake" ||
          cls === "miss" ||
          cls === "blunder";
        const tintColor =
          isNotable && cls ? CLASSIFICATION_META[cls].color : undefined;
        const showNum = m.color === "w" || idx === 0;
        const numPrefix = showNum
          ? `${m.moveNumber}${m.color === "w" ? "." : "..."}`
          : "";

        return (
          <button
            key={m.ply}
            ref={isActive ? activeBtnRef : null}
            type="button"
            onClick={() => onSelectPly(m.ply)}
            data-testid={`mobile-strip-ply-${m.ply}`}
            data-active={isActive ? "true" : "false"}
            className={`shrink-0 h-[24px] px-1.5 rounded-md font-mono text-[11.5px] flex items-center gap-1 whitespace-nowrap transition-colors ${
              isActive
                ? "bg-[#81B64C]/28 text-white ring-1 ring-[#81B64C]/80 font-extrabold"
                : "text-[var(--text-secondary)] hover:bg-white/[0.06] active:bg-white/[0.1]"
            }`}
          >
            {numPrefix && (
              <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                {numPrefix}
              </span>
            )}
            <span
              dir="ltr"
              className="inline-block tabular-nums font-bold"
              style={
                !isActive && tintColor ? { color: tintColor } : undefined
              }
            >
              {m.san}
            </span>
            {cls && <MoveBadgeIcon classification={cls} size="xs" />}
          </button>
        );
      })}
    </div>
  );
});
