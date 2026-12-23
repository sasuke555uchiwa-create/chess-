import React, { memo } from "react";
import type { CoachCountryCode } from "@shared/coachPersonas";

interface CoachCountryFlagProps {
  countryCode?: CoachCountryCode;
  label?: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}

export const CoachCountryFlag = memo(function CoachCountryFlag({
  countryCode,
  label,
  size = "sm",
  className = "",
}: CoachCountryFlagProps) {
  if (!countryCode) return null;

  const sizeClass =
    size === "xs"
      ? "w-[15px] h-[11px]"
      : size === "md"
        ? "w-[22px] h-[15px]"
        : "w-[18px] h-[13px]";

  const baseClass = `inline-block rounded-[2px] shrink-0 overflow-hidden shadow-[0_0_0_1px_rgba(255,255,255,0.16)] ${sizeClass} ${className}`;

  if (countryCode === "NO") {
    return (
      <svg
        viewBox="0 0 22 16"
        className={baseClass}
        role="img"
        aria-label={label || "Norway"}
        data-testid="coach-flag-NO"
      >
        <title>{label || "Norway"}</title>
        <rect width="22" height="16" fill="#BA0C2F" />
        <rect x="6" y="0" width="4" height="16" fill="#FFFFFF" />
        <rect x="0" y="6" width="22" height="4" fill="#FFFFFF" />
        <rect x="7" y="0" width="2" height="16" fill="#00205B" />
        <rect x="0" y="7" width="22" height="2" fill="#00205B" />
      </svg>
    );
  }

  if (countryCode === "JO") {
    return (
      <svg
        viewBox="0 0 22 16"
        className={baseClass}
        role="img"
        aria-label={label || "Jordan"}
        data-testid="coach-flag-JO"
      >
        <title>{label || "Jordan"}</title>
        <rect x="0" y="0" width="22" height="5.34" fill="#000000" />
        <rect x="0" y="5.33" width="22" height="5.34" fill="#FFFFFF" />
        <rect x="0" y="10.66" width="22" height="5.34" fill="#007A3D" />
        <polygon points="0,0 10.5,8 0,16" fill="#CE1126" />
        <polygon
          points="3.6,6.1 4.15,7.2 5.35,7.25 4.42,8.05 4.72,9.22 3.6,8.55 2.48,9.22 2.78,8.05 1.85,7.25 3.05,7.2"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return null;
});
