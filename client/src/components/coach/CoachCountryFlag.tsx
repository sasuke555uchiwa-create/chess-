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

  if (countryCode === "US") {
    return (
      <svg
        viewBox="0 0 22 16"
        className={baseClass}
        role="img"
        aria-label={label || "United States"}
        data-testid="coach-flag-US"
      >
        <title>{label || "United States"}</title>
        <rect width="22" height="16" fill="#FFFFFF" />
        <rect y="0" width="22" height="1.23" fill="#B22234" />
        <rect y="2.46" width="22" height="1.23" fill="#B22234" />
        <rect y="4.92" width="22" height="1.23" fill="#B22234" />
        <rect y="7.38" width="22" height="1.23" fill="#B22234" />
        <rect y="9.84" width="22" height="1.23" fill="#B22234" />
        <rect y="12.3" width="22" height="1.23" fill="#B22234" />
        <rect y="14.77" width="22" height="1.23" fill="#B22234" />
        <rect width="9.5" height="8.61" fill="#3C3B6E" />
        <g fill="#FFFFFF">
          <circle cx="1.6" cy="1.5" r="0.45" />
          <circle cx="3.7" cy="1.5" r="0.45" />
          <circle cx="5.8" cy="1.5" r="0.45" />
          <circle cx="7.9" cy="1.5" r="0.45" />
          <circle cx="2.65" cy="3.1" r="0.45" />
          <circle cx="4.75" cy="3.1" r="0.45" />
          <circle cx="6.85" cy="3.1" r="0.45" />
          <circle cx="1.6" cy="4.7" r="0.45" />
          <circle cx="3.7" cy="4.7" r="0.45" />
          <circle cx="5.8" cy="4.7" r="0.45" />
          <circle cx="7.9" cy="4.7" r="0.45" />
          <circle cx="2.65" cy="6.3" r="0.45" />
          <circle cx="4.75" cy="6.3" r="0.45" />
          <circle cx="6.85" cy="6.3" r="0.45" />
          <circle cx="1.6" cy="7.6" r="0.45" />
          <circle cx="3.7" cy="7.6" r="0.45" />
          <circle cx="5.8" cy="7.6" r="0.45" />
          <circle cx="7.9" cy="7.6" r="0.45" />
        </g>
      </svg>
    );
  }

  return null;
});
