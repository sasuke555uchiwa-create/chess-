import React, { useId } from "react";
import type { Color, PieceSymbol } from "chess.js";
import type { PieceStyleKey } from "@/lib/preferences";

interface PieceProps {
  type: PieceSymbol;
  color: Color;
  styleKey: PieceStyleKey;
  className?: string;
}

function ClassicPiece({
  type,
  color,
  styleKey,
}: {
  type: PieceSymbol;
  color: Color;
  styleKey: "classic" | "staunton" | "modern";
}) {
  const isWhite = color === "w";
  const fill = isWhite
    ? styleKey === "modern"
      ? "#F8FAFC"
      : "#FFFDF7"
    : styleKey === "modern"
      ? "#1E293B"
      : "#1F242D";
  const stroke = isWhite
    ? styleKey === "staunton"
      ? "#2C241B"
      : "#1E293B"
    : styleKey === "modern"
      ? "#94A3B8"
      : "#E5D8C1";
  const detailStroke = isWhite ? "#334155" : "#CBD5E1";
  const strokeWidth =
    styleKey === "staunton" ? 1.8 : styleKey === "modern" ? 1.4 : 1.6;

  return (
    <g
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === "p" && (
        <>
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
          {styleKey === "staunton" && (
            <path d="M14 36.5h17" stroke={detailStroke} strokeWidth="1.2" />
          )}
        </>
      )}

      {type === "r" && (
        <>
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path
            d="M11 14h23"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </>
      )}

      {type === "n" && (
        <>
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="0.9" fill={detailStroke} stroke="none" />
          <path
            d="M10.5 25.5c.6-.6 1.5-.6 1.5-.6"
            stroke={detailStroke}
            fill="none"
          />
        </>
      )}

      {type === "b" && (
        <>
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </>
      )}

      {type === "q" && (
        <>
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="14" cy="9" r="2.2" />
          <circle cx="22.5" cy="8" r="2.2" />
          <circle cx="31" cy="9" r="2.2" />
          <circle cx="39" cy="12" r="2.2" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path
            d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </>
      )}

      {type === "k" && (
        <>
          <path d="M22.5 11.63V6M20 8h5" stroke={stroke} strokeWidth="2" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </>
      )}
    </g>
  );
}

/**
 * Neo (نيو حديث): Smooth, rounded modern tournament silhouettes inspired by Chess.com Neo
 */
function NeoPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const isWhite = color === "w";
  const fill = isWhite ? "#F7F6F1" : "#2D2F36";
  const stroke = isWhite ? "#25262B" : "#18191D";
  const detail = isWhite ? "#52525B" : "#A1A1AA";

  return (
    <g
      fill={fill}
      stroke={stroke}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === "p" && (
        <>
          <circle cx="22.5" cy="14" r="4.6" />
          <path d="M18.2 19.2c0-1.2 1.9-2 4.3-2s4.3.8 4.3 2c0 1.1-1.3 1.7-1.8 2.4 1.8 2.3 3.4 6.2 3.8 11.4H16.2c.4-5.2 2-9.1 3.8-11.4-.5-.7-1.8-1.3-1.8-2.4z" />
          <rect x="13" y="33" width="19" height="5.2" rx="2.6" />
        </>
      )}

      {type === "r" && (
        <>
          <path d="M12.5 10.5h4.2v2.7h3.7v-2.7h4.2v2.7h3.7v-2.7h4.2v6.2c0 1.4-1.2 2.3-2.5 2.7v11.6H15V19.4c-1.3-.4-2.5-1.3-2.5-2.7v-6.2z" />
          <rect x="11" y="31" width="23" height="3.2" rx="1.5" />
          <rect x="9.5" y="34.2" width="26" height="4.3" rx="2.1" />
          <path d="M15 19.5h15" fill="none" stroke={detail} strokeWidth="1.2" />
        </>
      )}

      {type === "n" && (
        <>
          <path d="M13.5 33.5c.3-6.8 5.6-9 7.5-14-1.9.9-4 3-6.8 3.6-2.6.6-4.8-.5-5.6-2.2-.8-1.5.1-3.3 1.7-4.7l5.2-4.6c1-2 1.6-3.7 2.6-4.5 1-.7 2 1.7 2 1.7 1.3-.3 2.7-.2 3.8.3 1.1-.8 2.2-.9 2.7-.2.5.8.2 2.4 0 3.3 5.8 2.7 9 9.5 8.8 22H13.5z" />
          <circle cx="15.8" cy="14.2" r="1.1" fill={detail} stroke="none" />
          <path
            d="M27.5 13.8c4.1 3 6 8.6 5.9 17"
            fill="none"
            stroke={detail}
            strokeWidth="1.2"
          />
          <rect x="10.5" y="33.5" width="26" height="5" rx="2.5" />
        </>
      )}

      {type === "b" && (
        <>
          <circle cx="22.5" cy="7.8" r="2.3" />
          <path d="M22.5 10.6c-6.8 3.6-8.4 10.8-4.8 16.4l-1.7 3.8h13l-1.7-3.8c3.6-5.6 2-12.8-4.8-16.4z" />
          <path
            d="M19.3 22.8l6.4-5.4M16.5 27.6h12"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
          />
          <path d="M10.5 35.8c3.8-1.4 8.2-1 12-2.6 3.8 1.6 8.2 1.2 12 2.6.9.4 1.2 1.7.4 2.4-1 .8-2.4.5-3.6.2-3-.8-6.1-.4-8.8-1.2-2.7.8-5.8.4-8.8 1.2-1.2.3-2.6.6-3.6-.2-.8-.7-.5-2 .4-2.4z" />
          <rect x="14.5" y="30.6" width="16" height="3.2" rx="1.6" />
        </>
      )}

      {type === "q" && (
        <>
          <circle cx="8" cy="14.5" r="2.1" />
          <circle cx="14.8" cy="10.2" r="2.2" />
          <circle cx="22.5" cy="8.2" r="2.3" />
          <circle cx="30.2" cy="10.2" r="2.2" />
          <circle cx="37" cy="14.5" r="2.1" />
          <path d="M12.2 29.5L8.6 16.8l6.4 8.8.4-13 5 12.2 2.1-14.2 2.1 14.2 5-12.2.4 13 6.4-8.8-3.6 12.7c-6.5-1.5-14.1-1.5-20.6 0z" />
          <rect x="11.5" y="29.5" width="22" height="4.2" rx="2.1" />
          <rect x="10.5" y="33.8" width="24" height="4.7" rx="2.3" />
        </>
      )}

      {type === "k" && (
        <>
          <path d="M22.5 5.8v6.2M19.5 8.5h6" stroke={stroke} strokeWidth="2.2" />
          <path d="M22.5 13.5c-2.6 0-4.2 1.8-4.2 4 0 2.6 2.1 5.5 4.2 7.2 2.1-1.7 4.2-4.6 4.2-7.2 0-2.2-1.6-4-4.2-4z" />
          <path d="M12.5 32.5V27c-3.5-2.6-4.8-7.4-2.1-10.3 2.9-3 8.8-1.4 12.1 4.1 3.3-5.5 9.2-7.1 12.1-4.1 2.7 2.9 1.4 7.7-2.1 10.3v5.5c-5.8 2.2-14.2 2.2-20 0z" />
          <rect x="11" y="33" width="23" height="5.2" rx="2.6" />
          <path
            d="M13.5 30.2c5.4-1.8 12.6-1.8 18 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.2"
          />
        </>
      )}
    </g>
  );
}

/**
 * Alpha (ألفا هندسي): Sharp, angular silhouettes inspired by Lichess Alpha
 */
function AlphaPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const isWhite = color === "w";
  const fill = isWhite ? "#FAF8F2" : "#1A1B1F";
  const stroke = isWhite ? "#171717" : "#111113";
  const detail = isWhite ? "#262626" : "#D4D4D8";

  return (
    <g
      fill={fill}
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinecap="butt"
      strokeLinejoin="miter"
    >
      {type === "p" && (
        <>
          <circle cx="22.5" cy="13.5" r="4.8" />
          <polygon points="18,19 27,19 25.5,24.5 29.5,33.5 15.5,33.5 19.5,24.5" />
          <polygon points="11.5,33.5 33.5,33.5 35,38.5 10,38.5" />
          <path d="M17.5 19h10" stroke={detail} strokeWidth="1.2" />
        </>
      )}

      {type === "r" && (
        <>
          <polygon points="10.5,9.5 15.5,9.5 15.5,12.8 19.8,12.8 19.8,9.5 25.2,9.5 25.2,12.8 29.5,12.8 29.5,9.5 34.5,9.5 34.5,15.8 31,18.5 31,30 34,33 34,38.5 11,38.5 11,33 14,30 14,18.5 10.5,15.8" />
          <path
            d="M14 18.5h17M14 30h17M11 34h23"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
          />
        </>
      )}

      {type === "n" && (
        <>
          <polygon points="13.5,38.5 14.5,33.5 18.5,27 21.5,21.5 17.5,22 14,25.5 9,23 11,17.5 16.5,12 18.5,7.5 21.5,10 24.5,7.5 26,10.5 32.5,14.5 36.5,23.5 35.5,33.5 37,38.5" />
          <polygon points="14.5,16.5 17,15.2 16,17.5" fill={detail} stroke="none" />
          <path
            d="M14.5 33.5h21M26.5 13.5l5.5 7-1 8"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
          />
        </>
      )}

      {type === "b" && (
        <>
          <polygon points="22.5,6.5 25.5,9.5 22.5,12 19.5,9.5" />
          <path d="M22.5 11.5L31 20.5 27.5 29.5h-10L14 20.5z" />
          <polygon points="14.5,29.5 30.5,29.5 32,33.5 13,33.5" />
          <polygon points="9,35.5 17,33.8 22.5,36 28,33.8 36,35.5 34.5,39 22.5,37.2 10.5,39" />
          <path
            d="M22.5 16.5v7M19 20h7M15.5 29.5h14"
            fill="none"
            stroke={detail}
            strokeWidth="1.4"
          />
        </>
      )}

      {type === "q" && (
        <>
          <polygon points="7.5,13 13.5,24.5 14.5,10.5 19.5,23.5 22.5,8 25.5,23.5 30.5,10.5 31.5,24.5 37.5,13 33.5,30 11.5,30" />
          <polygon points="11.5,30 33.5,30 35,34 10,34" />
          <polygon points="10,34 35,34 36,38.5 9,38.5" />
          <circle cx="7.5" cy="12" r="1.7" />
          <circle cx="14.5" cy="9.5" r="1.7" />
          <circle cx="22.5" cy="7.5" r="1.8" />
          <circle cx="30.5" cy="9.5" r="1.7" />
          <circle cx="37.5" cy="12" r="1.7" />
          <path
            d="M11.5 30h22M10.5 34h24"
            fill="none"
            stroke={detail}
            strokeWidth="1.2"
          />
        </>
      )}

      {type === "k" && (
        <>
          <path d="M22.5 5.5v7M19.2 8.5h6.6" stroke={stroke} strokeWidth="2.3" />
          <polygon points="22.5,12 27.5,16.5 24.5,24.5 20.5,24.5 17.5,16.5" />
          <polygon points="11.5,33 8.5,21 15.5,16 22.5,22 29.5,16 36.5,21 33.5,33" />
          <polygon points="11.5,33 33.5,33 35,38.5 10,38.5" />
          <path
            d="M11.5 30h22M11 33.5h23"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
          />
        </>
      )}
    </g>
  );
}

/**
 * Royal (ملكي ثلاثي الأبعاد): Layered gradient silhouettes with golden rim highlights
 */
function RoyalPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const uid = useId().replace(/:/g, "");
  const isWhite = color === "w";
  const gradId = `royal-body-${uid}`;
  const crownGradId = `royal-crown-${uid}`;

  const stroke = isWhite ? "#472D14" : "#0D0F14";
  const rimHighlight = isWhite ? "#FFFFFF" : "#D4AF37";
  const detailStroke = isWhite ? "#7C5832" : "#E3C578";

  return (
    <g
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="55%" stopColor="#F4E6C8" />
              <stop offset="100%" stopColor="#D7BA8B" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#434C5E" />
              <stop offset="55%" stopColor="#232834" />
              <stop offset="100%" stopColor="#11141B" />
            </>
          )}
        </linearGradient>
        <linearGradient id={crownGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#B8860B" />
        </linearGradient>
      </defs>

      {type === "p" && (
        <g fill={`url(#${gradId})`}>
          <circle cx="22.5" cy="12.5" r="4.4" />
          <path d="M17.5 18.2c1.2-.9 8.8-.9 10 0-.8 1.5-1.4 2.8-1.4 3.8 2.2 2.2 3.8 5.8 4.4 10.5H14.5c.6-4.7 2.2-8.3 4.4-10.5 0-1-.6-2.3-1.4-3.8z" />
          <rect x="12" y="32.5" width="21" height="2.8" rx="1.2" />
          <rect x="10" y="35.3" width="25" height="3.7" rx="1.6" />
          <path
            d="M17.5 18.5h10M15.5 32.5h14"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
          <circle
            cx="21"
            cy="11"
            r="1.1"
            fill={rimHighlight}
            stroke="none"
            opacity="0.7"
          />
        </g>
      )}

      {type === "r" && (
        <g fill={`url(#${gradId})`}>
          <path d="M10.5 9h4.3v2.6h3.6V9h8.2v2.6h3.6V9h4.3v5.5l-3 2.8v12.2l2.5 2.7H11l2.5-2.7V17.3l-3-2.8z" />
          <rect x="10" y="32.2" width="25" height="2.8" rx="1" />
          <rect x="8.5" y="35" width="28" height="4" rx="1.5" />
          <path
            d="M11 14.5h23M13.5 17.5h18M13.5 29.5h18"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
          <rect
            x="16.5"
            y="20"
            width="12"
            height="1.6"
            rx="0.8"
            fill={`url(#${crownGradId})`}
            stroke="none"
          />
        </g>
      )}

      {type === "n" && (
        <g fill={`url(#${gradId})`}>
          <path d="M22.5 9.5c10 1.2 15.2 8.2 14.8 23.5H14.5c0-7.2 8.5-6.2 7-17.2" />
          <path d="M23.5 16.8c.3 2.8-5.2 6.8-7.5 8.4-2.6 1.8-2.6 4.1-4.8 3.8-1-.8 1.2-2.7-.2-2.7-1 0 0 1.2-1 1.9-1 0-3.6.7-3.6-3.7 0-2 5.6-11.2 5.6-11.2s1.8-1.9 2-3.4c-.6-.9-.4-2-.4-2.9 1-.9 2.9 2.3 2.9 2.3h2s.9-2 2.6-2.9c1 0 1 2.9 1 2.9" />
          <rect x="11.5" y="33" width="26" height="2.6" rx="1.2" />
          <rect x="9.5" y="35.6" width="30" height="3.4" rx="1.5" />
          <circle cx="14.5" cy="14.8" r="1.1" fill={detailStroke} stroke="none" />
          <path
            d="M27.5 13c3.5 2.4 6 7.5 6 16.5"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </g>
      )}

      {type === "b" && (
        <g fill={`url(#${gradId})`}>
          <circle cx="22.5" cy="7.8" r="2.5" fill={`url(#${crownGradId})`} />
          <path d="M15.2 31c2.4 2.2 12.2 2.2 14.6 0 .5-1.4 0-2 0-2 0-2.3-2.3-3.6-2.3-3.6 5.2-1.6 5.8-11-5-14.8-10.8 3.8-10.2 13.2-5 14.8 0 0-2.3 1.3-2.3 3.6 0 0-.5.6 0 2z" />
          <path d="M9.5 35.5c3.5-1 10 .4 13-1.8 3 2.2 9.5.8 13 1.8 1.2.4 2 .7 2.8 1.8-.7.9-1.7.9-3 .4-3.2-.9-9.5.5-12.8-.9-3.3 1.4-9.6 0-12.8.9-1.3.5-2.3.5-3-.4.8-1.1 1.6-1.4 2.8-1.8z" />
          <path
            d="M17.5 25.5h10M15.5 29.5h14M22.5 14.8v5.5M19.8 17.5h5.4"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </g>
      )}

      {type === "q" && (
        <g fill={`url(#${gradId})`}>
          <path d="M9.5 26.5c8.5-1.4 17.5-1.4 26 0l2.8-12.5-7.2 11.2-.3-13.8-5.3 13.3-3-14.2-3 14.2-5.3-13.3-.3 13.8-7.2-11.2z" />
          <path d="M9.5 26.5c0 2 1.6 2.1 2.4 4 .8 1.4.8 1.4.3 3.5-1.4 1-1.3 2.5-1.3 2.5 6.2 1.4 17 1.4 23.2 0 0 0 .1-1.5-1.3-2.5-.5-2.1-.5-2.1.3-3.5.8-1.9 2.4-2 2.4-4-8.4-1.4-17.6-1.4-26 0z" />
          <circle cx="6.7" cy="12" r="2.1" fill={`url(#${crownGradId})`} />
          <circle cx="14" cy="9.2" r="2.1" fill={`url(#${crownGradId})`} />
          <circle cx="22.5" cy="8" r="2.3" fill={`url(#${crownGradId})`} />
          <circle cx="31" cy="9.2" r="2.1" fill={`url(#${crownGradId})`} />
          <circle cx="38.3" cy="12" r="2.1" fill={`url(#${crownGradId})`} />
          <path
            d="M12 30.2c4-1 17-1 21 0M12 33.8c5.5-1 15.5-1 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </g>
      )}

      {type === "k" && (
        <g fill={`url(#${gradId})`}>
          <path
            d="M22.5 11.5V5.5M19.6 8.2h5.8"
            stroke={`url(#${crownGradId})`}
            strokeWidth="2.4"
          />
          <path d="M22.5 24.5s4.3-7.1 2.8-10c0 0-1-2.4-2.8-2.4s-2.8 2.4-2.8 2.4c-1.5 2.9 2.8 10 2.8 10z" />
          <path d="M11.5 34.5c5.5 3.2 16.5 3.2 22 0v-6.2s8.5-4.4 5.6-10.1c-3.8-6.2-12.9-3.2-16.6 4.2v2.4-2.4c-3.7-7.4-12.8-10.4-16.6-4.2-2.9 5.7 5.6 10.1 5.6 10.1v6.2z" />
          <rect x="10" y="34.5" width="25" height="4.2" rx="1.6" />
          <path
            d="M12 29.8c5.5-2.6 15.5-2.6 21 0M11.5 33.2c5.5-2.4 16.5-2.4 22 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.3"
          />
        </g>
      )}
    </g>
  );
}

/**
 * Minimal (مينيمال بسيط): Flat geometric icons with crisp high contrast
 */
function MinimalPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const isWhite = color === "w";
  const fill = isWhite ? "#FFFFFF" : "#0F172A";
  const stroke = isWhite ? "#0F172A" : "#E2E8F0";
  const accent = isWhite ? "#0F172A" : "#F8FAFC";

  return (
    <g
      fill={fill}
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === "p" && (
        <>
          <circle cx="22.5" cy="13.5" r="5.3" />
          <path d="M16.5 20h12l3.5 12.5H13z" />
          <rect x="11" y="33.5" width="23" height="5" rx="2.4" />
        </>
      )}

      {type === "r" && (
        <>
          <path d="M11.5 9h4.8v3.2h4V9h4.4v3.2h4V9h4.8v7.5h-22z" />
          <rect x="14.5" y="16.5" width="16" height="16" />
          <rect x="10.5" y="33.5" width="24" height="5" rx="2.2" />
        </>
      )}

      {type === "n" && (
        <>
          <path d="M13 33c0-7.2 5.6-9.5 7.8-15-2.2 1.1-4.8 3.2-7.6 3.2-2.8 0-4.5-2-3.9-4.7l6.2-7.4L20 5.5l2.8 2.7c6.7 1.2 12.2 7.5 12.2 24.8z" />
          <circle cx="16.2" cy="13.8" r="1.3" fill={accent} stroke="none" />
          <rect x="10.5" y="33.8" width="26" height="4.8" rx="2.4" />
        </>
      )}

      {type === "b" && (
        <>
          <circle cx="22.5" cy="7.8" r="2.6" />
          <path d="M22.5 11c-6.2 3.8-8.2 11.4-4.4 17.6l-2.1 4.4h13l-2.1-4.4C30.7 22.4 28.7 14.8 22.5 11z" />
          <path
            d="M20.2 20.5l4.6-4.6"
            fill="none"
            stroke={accent}
            strokeWidth="2"
          />
          <rect x="11" y="33.5" width="23" height="5" rx="2.4" />
        </>
      )}

      {type === "q" && (
        <>
          <polygon points="8.5,13.5 15,24.5 22.5,10 30,24.5 36.5,13.5 33,32.5 12,32.5" />
          <circle cx="8.5" cy="12" r="2" />
          <circle cx="22.5" cy="8.5" r="2.3" />
          <circle cx="36.5" cy="12" r="2" />
          <rect x="10.5" y="33.5" width="24" height="5" rx="2.4" />
        </>
      )}

      {type === "k" && (
        <>
          <path d="M22.5 5.5v7M18.8 8.8h7.4" stroke={stroke} strokeWidth="2.6" />
          <path d="M11.5 32.5L8.5 20c0-4 3.8-6.8 8.2-5l5.8 3.5 5.8-3.5c4.4-1.8 8.2 1 8.2 5l-3 12.5z" />
          <rect x="10.5" y="33.5" width="24" height="5" rx="2.4" />
        </>
      )}
    </g>
  );
}

export function ChessPieceSvg({
  type,
  color,
  styleKey,
  className = "w-full h-full",
}: PieceProps) {
  if (styleKey === "classic_outline" || styleKey === "royal_gold") {
    const fileName = `${color}${type.toUpperCase()}.svg`;
    return (
      <img
        src={`/pieces/${styleKey}/${fileName}`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className={`${className} object-contain select-none pointer-events-none`}
        style={{
          filter: "drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35))",
        }}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      style={{
        filter: "drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35))",
      }}
      aria-hidden="true"
    >
      {(styleKey === "classic" ||
        styleKey === "staunton" ||
        styleKey === "modern") && (
        <ClassicPiece type={type} color={color} styleKey={styleKey} />
      )}
      {styleKey === "neo" && <NeoPiece type={type} color={color} />}
      {styleKey === "alpha" && <AlphaPiece type={type} color={color} />}
      {styleKey === "royal" && <RoyalPiece type={type} color={color} />}
      {styleKey === "minimal" && <MinimalPiece type={type} color={color} />}
    </svg>
  );
}
