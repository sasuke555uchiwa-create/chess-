import React, { memo } from "react";
import type { EvalScore } from "@shared/chess";
import { evalToWinProbability, formatEvalDisplay } from "@/lib/chessEngine";

interface EvalBarProps {
  evalScore: EvalScore;
  orientation: "w" | "b";
  isCheckmate?: boolean;
  isDraw?: boolean;
}

export const EvalBar = memo(function EvalBar({
  evalScore,
  orientation,
  isCheckmate,
  isDraw,
}: EvalBarProps) {
  const whitePct = isDraw ? 50 : evalToWinProbability(evalScore);
  const display = isCheckmate
    ? "مات"
    : isDraw
      ? "تعادل"
      : formatEvalDisplay(evalScore);

  const whiteBetter = whitePct >= 50;
  const bottomIsWhite = orientation === "w";
  const bottomPct = bottomIsWhite ? whitePct : 100 - whitePct;

  const badgeAtBottom =
    (whiteBetter && bottomIsWhite) || (!whiteBetter && !bottomIsWhite);
  const badgeTextColor = whiteBetter ? "#111827" : "#F1F5F9";

  return (
    <div
      className="flex flex-col self-stretch select-none shrink-0"
      aria-label={`شريط التقييم: ${display}`}
    >
      <div className="relative w-[22px] sm:w-[24px] h-full flex-1 rounded-md overflow-hidden border border-[var(--border-subtle)] bg-[#23272E] flex flex-col justify-end">
        {/* Top half */}
        <div
          className="w-full transition-all duration-300 ease-out"
          style={{
            height: `${100 - bottomPct}%`,
            backgroundColor: bottomIsWhite ? "#23272E" : "#EFF4F8",
          }}
        />
        {/* Bottom half */}
        <div
          className="w-full transition-all duration-300 ease-out"
          style={{
            height: `${bottomPct}%`,
            backgroundColor: bottomIsWhite ? "#EFF4F8" : "#23272E",
          }}
        />

        {/* Center 0.0 equilibrium marker */}
        <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/25 pointer-events-none" />

        {/* Crisp evaluation score inside leading half */}
        <div
          dir="ltr"
          className="absolute inset-x-0 px-0.5 text-center font-mono tabular-nums text-[9px] font-bold tracking-tighter leading-none pointer-events-none"
          style={{
            color: badgeTextColor,
            top: badgeAtBottom ? "auto" : "5px",
            bottom: badgeAtBottom ? "5px" : "auto",
          }}
        >
          {display}
        </div>
      </div>
    </div>
  );
});
