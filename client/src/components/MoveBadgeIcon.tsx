import React, { useState } from "react";
import {
  CLASSIFICATION_META,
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

const GENERATED_BADGE_IMAGES: Partial<
  Record<MoveClassification, { src: string; scaleClass: string }>
> = {
  brilliant: {
    src: "/assets/badge_brilliant_1797162688062.jpg",
    scaleClass: "scale-[1.12]",
  },
  great: {
    src: "/assets/badge_great_1797162687534.jpg",
    scaleClass: "scale-[1.26]",
  },
  best: {
    src: "/assets/badge_best_1797162686910.jpg",
    scaleClass: "scale-[1.16]",
  },
  excellent: {
    src: "/assets/badge_excellent_1797163968316.jpg",
    scaleClass: "scale-[1.24]",
  },
  good: {
    src: "/assets/badge_good_1797163968503.jpg",
    scaleClass: "scale-[1.18]",
  },
  book: {
    src: "/assets/badge_book_1797163968062.jpg",
    scaleClass: "scale-[1.18]",
  },
  inaccuracy: {
    src: "/assets/badge_inaccuracy_1797162689504.jpg",
    scaleClass: "scale-[1.12]",
  },
  mistake: {
    src: "/assets/badge_mistake_1797162688150.jpg",
    scaleClass: "scale-[1.24]",
  },
  miss: {
    src: "/assets/badge_miss_1797163968003.jpg",
    scaleClass: "scale-[1.24]",
  },
  blunder: {
    src: "/assets/badge_blunder_1797162687779.jpg",
    scaleClass: "scale-[1.14]",
  },
};

export function MoveBadgeIcon({
  classification,
  size = "sm",
  variant = "inline",
  className = "",
}: MoveBadgeIconProps) {
  const { language } = useLanguage();
  const meta = CLASSIFICATION_META[classification];
  const label = getClassificationLabel(classification, language);
  const imgSpec = GENERATED_BADGE_IMAGES[classification];
  const [imgFailed, setImgFailed] = useState(false);

  const ringClass =
    variant === "board"
      ? "ring-2 ring-black/25 shadow-lg"
      : "ring-1 ring-white/10";

  if (imgSpec && !imgFailed) {
    return (
      <span
        title={label}
        className={`inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden select-none ${SIZE_MAP[size]} ${ringClass} ${className}`}
      >
        <img
          src={imgSpec.src}
          alt={label}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${imgSpec.scaleClass}`}
        />
      </span>
    );
  }

  if (classification === "forced") {
    return (
      <span
        title={label}
        aria-label={label}
        className={`inline-flex items-center justify-center shrink-0 rounded-full text-white select-none bg-[#64748B] ${SIZE_MAP[size]} ${ringClass} ${className}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[62%] h-[62%]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      </span>
    );
  }

  if (classification === "tricky") {
    const textSizeClass =
      size === "xs"
        ? "text-[9px]"
        : size === "sm"
          ? "text-[10px]"
          : size === "md"
            ? "text-xs"
            : "text-sm";
    return (
      <span
        title={label}
        aria-label={label}
        data-badge-classification="tricky"
        className={`inline-flex items-center justify-center shrink-0 rounded-full font-mono ${textSizeClass} font-black tracking-tighter text-white select-none bg-gradient-to-br from-[#B46BF9] to-[#9333EA] ${SIZE_MAP[size]} ${ringClass} ${className}`}
      >
        <span dir="ltr" className="leading-none">
          !?
        </span>
      </span>
    );
  }

  return (
    <span
      title={label}
      className={`inline-flex items-center justify-center shrink-0 rounded-full font-mono text-[11px] font-extrabold text-white select-none ${SIZE_MAP[size]} ${ringClass} ${className}`}
      style={{ backgroundColor: meta.color }}
    >
      {meta.symbol}
    </span>
  );
}
