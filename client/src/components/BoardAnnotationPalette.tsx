import React, { memo } from "react";
import { Eraser, X } from "lucide-react";
import type { AppLanguage } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";

export type BoardStampId =
  | "brilliant"
  | "great"
  | "best"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "target"
  | "warning"
  | "crown"
  | "bomb"
  | "check"
  | "cross";

export interface BoardStampMeta {
  id: BoardStampId;
  symbol: string;
  labelEn: string;
  labelFr: string;
  labelAr: string;
  bg: string;
  text: string;
  isEmoji?: boolean;
}

export const BOARD_STAMPS: BoardStampMeta[] = [
  {
    id: "brilliant",
    symbol: "!!",
    labelEn: "Brilliant Move",
    labelFr: "Coup brillant",
    labelAr: "نقلة مدهشة",
    bg: "#26C2A3",
    text: "#FFFFFF",
  },
  {
    id: "great",
    symbol: "!",
    labelEn: "Great Move",
    labelFr: "Très bon coup",
    labelAr: "نقلة رائعة",
    bg: "#5C8BB0",
    text: "#FFFFFF",
  },
  {
    id: "best",
    symbol: "★",
    labelEn: "Best Move",
    labelFr: "Meilleur coup",
    labelAr: "أفضل نقلة",
    bg: "#81B64C",
    text: "#FFFFFF",
  },
  {
    id: "inaccuracy",
    symbol: "?!",
    labelEn: "Inaccuracy",
    labelFr: "Imprécision",
    labelAr: "غير دقيقة",
    bg: "#F7C631",
    text: "#18181B",
  },
  {
    id: "mistake",
    symbol: "?",
    labelEn: "Mistake",
    labelFr: "Erreur",
    labelAr: "خطأ",
    bg: "#FFA459",
    text: "#18181B",
  },
  {
    id: "blunder",
    symbol: "??",
    labelEn: "Blunder",
    labelFr: "Gaffe",
    labelAr: "خطأ فادح",
    bg: "#FA412D",
    text: "#FFFFFF",
  },
  {
    id: "target",
    symbol: "🎯",
    labelEn: "Tactical Target",
    labelFr: "Cible tactique",
    labelAr: "هدف تكتيكي",
    bg: "#E11D48",
    text: "#FFFFFF",
    isEmoji: true,
  },
  {
    id: "warning",
    symbol: "⚠️",
    labelEn: "Warning",
    labelFr: "Attention",
    labelAr: "تنبيه",
    bg: "#D97706",
    text: "#FFFFFF",
    isEmoji: true,
  },
  {
    id: "crown",
    symbol: "👑",
    labelEn: "Crown / Winning",
    labelFr: "Couronne / Gain",
    labelAr: "تتويج / فوز",
    bg: "#CA8A04",
    text: "#FFFFFF",
    isEmoji: true,
  },
  {
    id: "bomb",
    symbol: "💣",
    labelEn: "Trap / Bomb",
    labelFr: "Piège / Bombe",
    labelAr: "قنبلة / فخ",
    bg: "#4B5563",
    text: "#FFFFFF",
    isEmoji: true,
  },
  {
    id: "check",
    symbol: "✓",
    labelEn: "Correct Move",
    labelFr: "Coup correct",
    labelAr: "نقلة صحيحة",
    bg: "#22C55E",
    text: "#FFFFFF",
  },
  {
    id: "cross",
    symbol: "✕",
    labelEn: "Rejected Move",
    labelFr: "Coup rejeté",
    labelAr: "نقلة مرفوضة",
    bg: "#EF4444",
    text: "#FFFFFF",
  },
];

export function getStampLabel(
  stamp: BoardStampMeta,
  lang: AppLanguage
): string {
  if (lang === "fr") return stamp.labelFr;
  if (lang === "ar") return stamp.labelAr;
  return stamp.labelEn;
}

export const BOARD_STAMPS_MAP: Record<BoardStampId, BoardStampMeta> =
  BOARD_STAMPS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<BoardStampId, BoardStampMeta>
  );

interface BoardAnnotationPaletteProps {
  activeStamp: BoardStampId | null;
  stampCount: number;
  compact?: boolean;
  onSelectStamp: (id: BoardStampId | null) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const BoardAnnotationPalette = memo(function BoardAnnotationPalette({
  activeStamp,
  stampCount,
  compact = false,
  onSelectStamp,
  onClearAll,
  onClose,
}: BoardAnnotationPaletteProps) {
  const { language, dir, t } = useLanguage();

  const instructionText = activeStamp
    ? language === "ar"
      ? "انقر على أي مربع لوضع العلامة أو إزالتها، أو انقر بالزر الأيمن للمسح."
      : language === "fr"
        ? "Cliquez sur une case pour placer ou retirer le badge, ou clic droit pour effacer."
        : "Click any square to place or toggle the badge, or right-click to remove."
    : language === "ar"
      ? "اختر علامة أعلاه ثم انقر على أي مربع على الرقعة."
      : language === "fr"
        ? "Choisissez un badge ci-dessus puis cliquez sur n'importe quelle case."
        : "Pick a badge above, then click any square on the board.";

  return (
    <div
      dir={dir}
      role="region"
      aria-label={t("anno.title")}
      className="w-full rounded-lg bg-[#1E1D1B] border border-white/10 p-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
        <span className="text-xs font-bold text-white">{t("anno.title")}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("settings.done")}
          className="p-1 rounded-md hover:bg-white/10 text-[var(--text-muted)] hover:text-white transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div
        className={`grid gap-1.5 justify-items-center ${
          compact ? "grid-cols-6" : "grid-cols-6 sm:grid-cols-12"
        }`}
      >
        {BOARD_STAMPS.map((stamp) => {
          const isSelected = activeStamp === stamp.id;
          const label = getStampLabel(stamp, language);
          return (
            <button
              key={stamp.id}
              type="button"
              onClick={() => onSelectStamp(isSelected ? null : stamp.id)}
              title={label}
              aria-label={label}
              aria-pressed={isSelected}
              className={`w-8 h-8 rounded-full flex items-center justify-center font-mono font-black shadow-md transition-transform hover:scale-110 ${
                stamp.isEmoji ? "text-sm leading-none" : "text-xs leading-none"
              } ${
                isSelected
                  ? "ring-2 ring-white ring-offset-2 ring-offset-[#1E1D1B] scale-110"
                  : "ring-1 ring-black/30"
              }`}
              style={{
                backgroundColor: stamp.bg,
                color: stamp.text,
              }}
            >
              {stamp.symbol}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          {instructionText}
        </p>

        <button
          type="button"
          onClick={onClearAll}
          disabled={stampCount === 0 && !activeStamp}
          className="btn-chess-secondary px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-40 shrink-0"
        >
          <Eraser className="w-3 h-3 text-[var(--accent-primary)]" />
          <span>{t("anno.clear")}</span>
        </button>
      </div>
    </div>
  );
});

