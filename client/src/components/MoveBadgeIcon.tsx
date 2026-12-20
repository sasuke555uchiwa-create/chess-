import React from "react";
import {
  getClassificationLabel,
  type MoveClassification,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";

interface MoveBadgeIconProps {
  classification: MoveClassification;
  size?: "xs" | "sm" | "md" | "lg" | "fill";
  variant?: "board" | "inline";
  className?: string;
}

const SIZE_MAP: Record<NonNullable<MoveBadgeIconProps["size"]>, string> = {
  xs: "w-4 h-4",
  sm: "w-5 h-5",
  md: "w-7 h-7",
  lg: "w-9 h-9",
  fill: "w-full h-full",
};

const BADGE_BG: Record<MoveClassification, string> = {
  brilliant: "#26C2A3",
  great: "#5C8BB0",
  best: "#81B64C",
  tricky: "#9B51E0",
  excellent: "#96BC4B",
  good: "#95B06B",
  book: "#C89B6E",
  forced: "#8A9AA8",
  inaccuracy: "#F0C132",
  mistake: "#F28B30",
  miss: "#EE6B5E",
  blunder: "#E53935",
};

function BadgeGlyph({ classification }: { classification: MoveClassification }) {
  switch (classification) {
    case "brilliant":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M7.6 5.2h3.1l-.55 9.1H8.15L7.6 5.2Zm5.7 0h3.1l-.55 9.1h-2L13.3 5.2Z"
            fill="#FFFFFF"
          />
          <circle cx="9.15" cy="17.6" r="1.7" fill="#FFFFFF" />
          <circle cx="14.85" cy="17.6" r="1.7" fill="#FFFFFF" />
        </svg>
      );
    case "great":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path d="M10.2 5h3.6l-.65 9.4h-2.3L10.2 5Z" fill="#FFFFFF" />
          <circle cx="12" cy="17.8" r="1.85" fill="#FFFFFF" />
        </svg>
      );
    case "best":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M12 4.8l2.22 4.5 4.97.72-3.6 3.5.85 4.95L12 16.13l-4.44 2.34.85-4.95-3.6-3.5 4.97-.72L12 4.8z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "tricky":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path d="M6.4 5.4h3l-.52 8.7H6.92L6.4 5.4Z" fill="#FFFFFF" />
          <circle cx="7.9" cy="17.4" r="1.55" fill="#FFFFFF" />
          <path
            d="M11.6 8.6c.25-2.1 1.75-3.3 3.7-3.3 2.1 0 3.55 1.25 3.55 3.15 0 1.45-.75 2.4-2.05 3.1-.9.5-1.15.85-1.15 1.6v.65h-2.5v-.85c0-1.45.55-2.35 1.75-3.05.9-.5 1.3-.95 1.3-1.6 0-.7-.45-1.15-1.15-1.15-.75 0-1.2.45-1.3 1.25l-2.15-.2Z"
            fill="#FFFFFF"
          />
          <circle cx="14.4" cy="17.4" r="1.55" fill="#FFFFFF" />
        </svg>
      );
    case "excellent":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M9.6 10.6V18H7a1 1 0 0 1-1-1v-5.4a1 1 0 0 1 1-1h2.6Zm1.6 7.4V10.1l2.7-4.5c.35-.6 1.2-.55 1.45.1.15.38.12.8 0 1.18l-.65 2.62h3.15c1.05 0 1.8.98 1.55 2l-1.15 4.85c-.2.88-.98 1.5-1.88 1.5h-5.17Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M6.4 12.6l3.7 3.7 7.5-7.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "book":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M11.3 7.8c-1.55-.85-3.4-1.05-5.3-.55v9.8c1.9-.5 3.75-.3 5.3.55V7.8Zm1.4 0v9.8c1.55-.85 3.4-1.05 5.3-.55v-9.8c-1.9-.5-3.75-.3-5.3.55Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "forced":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M5.5 12h11.5M12.5 7l5 5-5 5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "inaccuracy":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M5.2 8.6c.25-2.1 1.75-3.3 3.7-3.3 2.1 0 3.55 1.25 3.55 3.15 0 1.45-.75 2.4-2.05 3.1-.9.5-1.15.85-1.15 1.6v.65h-2.5v-.85c0-1.45.55-2.35 1.75-3.05.9-.5 1.3-.95 1.3-1.6 0-.7-.45-1.15-1.15-1.15-.75 0-1.2.45-1.3 1.25l-2.15-.2Z"
            fill="#FFFFFF"
          />
          <circle cx="8" cy="17.4" r="1.55" fill="#FFFFFF" />
          <path d="M14.5 5.4h3l-.52 8.7h-1.96l-.52-8.7Z" fill="#FFFFFF" />
          <circle cx="16" cy="17.4" r="1.55" fill="#FFFFFF" />
        </svg>
      );
    case "mistake":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M7.9 8.7c.3-2.3 1.95-3.65 4.2-3.65 2.45 0 4.1 1.4 4.1 3.5 0 1.6-.85 2.7-2.3 3.45-1.05.55-1.35.95-1.35 1.85v.65H9.8v-.95c0-1.65.65-2.65 2-3.4 1.05-.55 1.5-1.05 1.5-1.8 0-.8-.55-1.3-1.35-1.3-.9 0-1.45.5-1.6 1.4l-2.45-.25Z"
            fill="#FFFFFF"
          />
          <circle cx="11.2" cy="17.75" r="1.75" fill="#FFFFFF" />
        </svg>
      );
    case "miss":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M7.4 7.4l9.2 9.2M16.6 7.4l-9.2 9.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "blunder":
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
          <path
            d="M4.6 8.8c.22-1.95 1.55-3.1 3.35-3.1 1.9 0 3.2 1.15 3.2 2.9 0 1.35-.65 2.2-1.8 2.85-.8.45-1.05.8-1.05 1.5v.55H6.05v-.8c0-1.35.5-2.15 1.6-2.8.8-.45 1.15-.85 1.15-1.45 0-.65-.4-1.05-1.05-1.05-.7 0-1.1.4-1.2 1.15l-1.95-.2Z"
            fill="#FFFFFF"
          />
          <circle cx="7.2" cy="17.2" r="1.45" fill="#FFFFFF" />
          <path
            d="M12.9 8.8c.22-1.95 1.55-3.1 3.35-3.1 1.9 0 3.2 1.15 3.2 2.9 0 1.35-.65 2.2-1.8 2.85-.8.45-1.05.8-1.05 1.5v.55h-2.25v-.8c0-1.35.5-2.15 1.6-2.8.8-.45 1.15-.85 1.15-1.45 0-.65-.4-1.05-1.05-1.05-.7 0-1.1.4-1.2 1.15l-1.95-.2Z"
            fill="#FFFFFF"
          />
          <circle cx="15.5" cy="17.2" r="1.45" fill="#FFFFFF" />
        </svg>
      );
  }
}

export function MoveBadgeIcon({
  classification,
  size = "sm",
  variant = "inline",
  className = "",
}: MoveBadgeIconProps) {
  const { language } = useLanguage();
  const label = getClassificationLabel(classification, language);
  const bgColor = BADGE_BG[classification];

  const shadowClass =
    variant === "board" ? "shadow-[0_1px_5px_rgba(0,0,0,0.35)]" : "";

  return (
    <span
      title={label}
      aria-label={label}
      data-badge-classification={classification}
      className={`inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden select-none ${SIZE_MAP[size]} ${shadowClass} ${className}`}
      style={{ backgroundColor: bgColor }}
    >
      <BadgeGlyph classification={classification} />
    </span>
  );
}
