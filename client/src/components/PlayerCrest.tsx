import React, { memo, useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

import { Crown } from "lucide-react";

interface PlayerCrestProps {
  side: "w" | "b";
  size?: "sm" | "md";
  avatarUrl?: string | null;
  altName?: string;
  isWinner?: boolean;
}

function isSafeImageSrc(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("/");
}

export const PlayerTitleBadge = memo(function PlayerTitleBadge({
  title,
}: {
  title?: string | null;
}) {
  const clean = title?.trim().toUpperCase();
  if (!clean) return null;
  return (
    <span
      dir="ltr"
      className="inline-flex items-center justify-center px-1.5 py-[1.5px] rounded-[3px] bg-[#7A2629] text-white text-[10px] leading-tight font-extrabold uppercase tracking-wide shrink-0"
    >
      {clean}
    </span>
  );
});

export const PlayerCrest = memo(function PlayerCrest({
  side,
  size = "sm",
  avatarUrl,
  altName,
  isWinner = false,
}: PlayerCrestProps) {
  const { t } = useLanguage();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl, side]);

  const hasValidAvatar = isSafeImageSrc(avatarUrl) && !avatarFailed;
  const defaultCrestSrc =
    side === "w"
      ? "/assets/mirqab_white_crest_1797112477156.webp"
      : "/assets/mirqab_black_crest_1797112478168.webp";

  const dim = size === "md" ? "w-10 h-10" : "w-7 h-7";
  const frameClass = isWinner
    ? "border-2 border-[#81B64C] ring-2 ring-[#81B64C]/30 shadow-[0_0_12px_rgba(129,182,76,0.35)]"
    : "border border-white/15";

  const inner =
    !hasValidAvatar && crestFailed ? (
      <div
        className={`${dim} rounded-md flex items-center justify-center shrink-0 ${frameClass} ${
          side === "w"
            ? "bg-[#F3F4F6] text-[#18181B]"
            : "bg-[#1E1D1B] text-[var(--accent-primary)]"
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M11 3h2v2h2v2h-2v1.6c2.6.5 4.5 2.7 4.5 5.4 0 1.8-.9 3.4-2.3 4.4L16.5 21h-9l1.3-2.6C7.4 17.4 6.5 15.8 6.5 14c0-2.7 1.9-4.9 4.5-5.4V7H9V5h2V3z" />
        </svg>
      </div>
    ) : (
      <img
        src={hasValidAvatar ? avatarUrl : defaultCrestSrc}
        alt={altName || (side === "w" ? t("board.whitePlayer") : t("board.blackPlayer"))}
        referrerPolicy="no-referrer"
        onError={() => {
          if (hasValidAvatar) {
            setAvatarFailed(true);
          } else {
            setCrestFailed(true);
          }
        }}
        className={`${dim} rounded-md object-cover shrink-0 ${frameClass}`}
      />
    );

  if (!isWinner) return inner;

  return (
    <span
      data-winner-frame="true"
      className="relative inline-flex shrink-0"
    >
      {inner}
      <span
        data-winner-badge="true"
        aria-hidden="true"
        className="absolute -top-1.5 -end-1.5 w-3.5 h-3.5 rounded-full bg-[#81B64C] border border-[#1E1D1B] flex items-center justify-center shadow-sm pointer-events-none"
      >
        <Crown className="w-2 h-2 text-[#FEF08A] fill-[#FEF08A]" />
      </span>
    </span>
  );
});
