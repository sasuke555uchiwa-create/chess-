import React, { memo, useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

interface PlayerCrestProps {
  side: "w" | "b";
  size?: "sm" | "md";
  avatarUrl?: string | null;
  altName?: string;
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
    <span className="inline-flex items-center justify-center px-1.5 py-[1px] rounded bg-[#B91C1C] text-white text-[10px] leading-tight font-extrabold uppercase tracking-wide shrink-0">
      {clean}
    </span>
  );
});

export const PlayerCrest = memo(function PlayerCrest({
  side,
  size = "sm",
  avatarUrl,
  altName,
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
      ? "/assets/mirqab_white_crest_1797112477156.jpg"
      : "/assets/mirqab_black_crest_1797112478168.jpg";

  const dim = size === "md" ? "w-10 h-10" : "w-7 h-7";

  if (!hasValidAvatar && crestFailed) {
    return (
      <div
        className={`${dim} rounded-md flex items-center justify-center border shrink-0 ${
          side === "w"
            ? "bg-[#F3F4F6] text-[#18181B] border-white/20"
            : "bg-[#1E1D1B] text-[var(--accent-primary)] border-white/15"
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M11 3h2v2h2v2h-2v1.6c2.6.5 4.5 2.7 4.5 5.4 0 1.8-.9 3.4-2.3 4.4L16.5 21h-9l1.3-2.6C7.4 17.4 6.5 15.8 6.5 14c0-2.7 1.9-4.9 4.5-5.4V7H9V5h2V3z" />
        </svg>
      </div>
    );
  }

  return (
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
      className={`${dim} rounded-md object-cover border border-white/15 shrink-0`}
    />
  );
});
