import React, { memo } from "react";
import { Clock } from "lucide-react";
import { formatClockDisplay } from "@/lib/pgnUtils";

interface PlayerClockBadgeProps {
  side: "w" | "b";
  seconds: number | null;
  active?: boolean;
  compact?: boolean;
  testId?: string;
}

export const PlayerClockBadge = memo(function PlayerClockBadge({
  side,
  seconds,
  active = false,
  compact = false,
  testId,
}: PlayerClockBadgeProps) {
  if (seconds === null || !Number.isFinite(seconds)) return null;

  const isCritical = seconds < 10;
  const isLow = seconds < 30;
  const display = formatClockDisplay(seconds);

  const toneClass = isCritical
    ? "bg-[#EF4444]/25 text-[#FECACA] border-[#EF4444]/60"
    : isLow
      ? "bg-[#F59E0B]/20 text-[#FDE68A] border-[#F59E0B]/55"
      : side === "w"
        ? active
          ? "bg-[#F3F4F6] text-[#18181B] border-white/80"
          : "bg-[#E5E7EB]/85 text-[#18181B] border-white/30"
        : active
          ? "bg-[#191816] text-white border-white/35"
          : "bg-[#1E1D1B] text-[#CBD5E1] border-white/12";

  return (
    <span
      dir="ltr"
      data-testid={testId}
      data-low-time={isLow ? "true" : "false"}
      data-critical-time={isCritical ? "true" : "false"}
      className={`inline-flex items-center gap-1 rounded-md border font-mono tabular-nums font-bold shrink-0 whitespace-nowrap select-none ${
        compact ? "px-1.5 py-0.5 text-[10.5px] leading-none" : "px-2 py-1 text-xs leading-none"
      } ${toneClass}`}
    >
      <Clock
        className={`${compact ? "w-2.5 h-2.5" : "w-3 h-3"} shrink-0 ${
          isCritical
            ? "text-[#FCA5A5]"
            : isLow
              ? "text-[#FBBF24]"
              : "opacity-70"
        }`}
      />
      <span>{display}</span>
    </span>
  );
});
