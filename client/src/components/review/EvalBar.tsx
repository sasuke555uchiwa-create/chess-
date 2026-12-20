import React, { memo } from "react";
import type { EvalScore } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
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
  const { language, t } = useLanguage();
  const whitePct = isDraw ? 50 : evalToWinProbability(evalScore);
  const mateWord =
    language === "ar" ? "مات" : language === "fr" ? "Mat" : "Mate";
  const display = isCheckmate
    ? mateWord
    : isDraw
      ? t("eval.draw")
      : formatEvalDisplay(evalScore);

  const whiteBetter = whitePct >= 50;
  const bottomIsWhite = orientation === "w";
  const badgeAtBottom =
    (whiteBetter && bottomIsWhite) || (!whiteBetter && !bottomIsWhite);
  const badgeTextColor = whiteBetter ? "#111827" : "#F1F5F9";

  const mobileDisplay =
    isCheckmate || isDraw
      ? display
      : (() => {
          const stripped = display.replace(/^[+-]/, "");
          const numeric = Number(stripped);
          if (Number.isFinite(numeric) && numeric >= 10) {
            return String(Math.round(numeric));
          }
          return stripped;
        })();

  return (
    <div
      className="relative w-[14px] lg:w-[28px] self-stretch rounded-md overflow-hidden ring-1 ring-inset ring-white/15 lg:ring-0 lg:border lg:border-[var(--border-subtle)] bg-[#23272E] select-none shrink-0"
      aria-label={`${t("eval.chartTitle")}: ${display}`}
    >
      {/* White evaluation fill bar (dark base shows underneath) */}
      <div
        className={`absolute inset-x-0 ${
          bottomIsWhite ? "bottom-0" : "top-0"
        } bg-[#EFF4F8] transition-all duration-300 ease-out`}
        style={{ height: `${whitePct}%` }}
      />

      {/* Center 0.0 equilibrium marker */}
      <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/25 pointer-events-none z-10" />

      {/* Crisp evaluation score inside leading half */}
      <div
        dir="ltr"
        className="absolute inset-x-0 z-10 px-0 lg:px-0.5 text-center font-mono tabular-nums text-[6px] lg:text-[9px] font-bold tracking-[-0.03em] lg:tracking-tighter leading-none pointer-events-none"
        style={{
          color: badgeTextColor,
          top: badgeAtBottom ? "auto" : "4px",
          bottom: badgeAtBottom ? "4px" : "auto",
        }}
      >
        <span className="lg:hidden">{mobileDisplay}</span>
        <span className="hidden lg:inline">{display}</span>
      </div>
    </div>
  );
});
