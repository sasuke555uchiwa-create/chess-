import React from "react";
import type { EvalScore } from "@shared/chess";
import { evalToWinProbability, formatEvalDisplay } from "@/lib/chessEngine";

interface EvalBarProps {
  evalScore: EvalScore;
  orientation: "w" | "b";
  isCheckmate?: boolean;
  isDraw?: boolean;
}

export function EvalBar({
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
      className="flex flex-col items-center gap-1 select-none shrink-0"
      aria-label={`شريط التقييم: ${display}`}
    >
      <div className="relative w-7 sm:w-8 h-[320px] sm:h-[460px] lg:h-[540px] rounded-md overflow-hidden border border-white/15 bg-[#262D35] shadow-md flex flex-col justify-end">
        {/* Top half */}
        <div
          className="w-full transition-all duration-300 ease-out"
          style={{
            height: `${100 - bottomPct}%`,
            backgroundColor: bottomIsWhite ? "#262D35" : "#EFF4F8",
          }}
        />
        {/* Bottom half */}
        <div
          className="w-full transition-all duration-300 ease-out"
          style={{
            height: `${bottomPct}%`,
            backgroundColor: bottomIsWhite ? "#EFF4F8" : "#262D35",
          }}
        />

        {/* Center 0.0 equilibrium line */}
        <div className="absolute inset-x-0 top-1/2 h-[1px] bg-[#20C5C7]/65 pointer-events-none" />

        {/* Chess.com-style numeric advantage label inside leading side */}
        <div
          dir="ltr"
          className="absolute inset-x-0 px-0.5 text-center font-mono tabular-nums text-[10px] font-bold tracking-tight leading-none pointer-events-none"
          style={{
            color: badgeTextColor,
            top: badgeAtBottom ? "auto" : "6px",
            bottom: badgeAtBottom ? "6px" : "auto",
          }}
        >
          {display}
        </div>
      </div>
    </div>
  );
}
