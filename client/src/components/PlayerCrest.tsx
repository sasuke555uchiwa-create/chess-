import React, { memo, useState } from "react";

interface PlayerCrestProps {
  side: "w" | "b";
  size?: "sm" | "md";
}

export const PlayerCrest = memo(function PlayerCrest({
  side,
  size = "sm",
}: PlayerCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const src =
    side === "w"
      ? "/assets/mirqab_white_crest_1797112477156.jpg"
      : "/assets/mirqab_black_crest_1797112478168.jpg";

  const dim = size === "md" ? "w-10 h-10" : "w-7 h-7";

  if (imgFailed) {
    return (
      <div
        className={`${dim} rounded-md flex items-center justify-center border border-[var(--border-strong)] shrink-0 ${
          side === "w"
            ? "bg-[#EFF4F8] text-[#111827]"
            : "bg-[var(--surface-2)] text-[var(--accent-primary)]"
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
      src={src}
      alt={side === "w" ? "شعار اللاعب الأبيض" : "شعار اللاعب الأسود"}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${dim} rounded-md object-cover border border-[var(--border-strong)] shrink-0`}
    />
  );
});
