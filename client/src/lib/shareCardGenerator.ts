import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Color, PieceSymbol } from "chess.js";
import {
  CLASSIFICATION_META,
  type AppLanguage,
  type MoveClassification,
  type PuzzleRushMode,
} from "@shared/chess";
import { ChessPieceSvg } from "@/components/ChessPieces";
import {
  BOARD_THEMES,
  type BoardThemeKey,
  type PieceStyleKey,
} from "@/lib/preferences";
import { translate } from "@/lib/i18n";

export type ShareCardAspectRatio = "16:9" | "1:1";
export type ShareSourcePlatform = "chesscom" | "lichess" | null;

export interface MoveSpotlightSharePayload {
  template: "move";
  fenAfter: string;
  from: string;
  to: string;
  san: string;
  moveNumber?: number;
  color?: "w" | "b";
  classification: MoveClassification;
  isCheckmate?: boolean;
  isPuzzleSolved?: boolean;
  evalLabel?: string | null;
  playerName: string;
  avatarUrl?: string | null;
  subtitle?: string | null;
  tacticalTag?: string | null;
  dateLabel?: string | null;
  timeControlLabel?: string | null;
  sourcePlatform?: ShareSourcePlatform;
  pgnSite?: string | null;
  pgnLink?: string | null;
  orientation?: "w" | "b";
  boardTheme?: BoardThemeKey;
  pieceStyle?: PieceStyleKey;
  showCoordinates?: boolean;
}

export interface PuzzleRushSharePayload {
  template: "puzzle_rush";
  mode: PuzzleRushMode;
  score: number;
  bestStreak: number;
  personalBest: number;
  isNewRecord: boolean;
  endReason?: "time_up" | "strikes";
  playerName: string;
  avatarUrl?: string | null;
}

export interface WeeklyProgressSharePayload {
  template: "weekly_progress";
  puzzleRating: number;
  puzzleRatingDelta: number | null;
  overallAccuracyPct: number | null;
  dailyStreak: number;
  totalXp: number;
  openingScore: number | null;
  middlegameScore: number | null;
  endgameScore: number | null;
  rushBestBlitz3?: number;
  playerName: string;
  avatarUrl?: string | null;
}

export type ShareCardPayload =
  | MoveSpotlightSharePayload
  | PuzzleRushSharePayload
  | WeeklyProgressSharePayload;

export interface ShareCardDimensions {
  width: number;
  height: number;
}

export interface FenBoardPiece {
  color: Color;
  type: PieceSymbol;
}

export interface SpotlightPalette {
  badgeSymbol: string;
  accentHex: string;
  radialStart: string;
  radialEnd: string;
  cardBorder: string;
  squareHighlight: string;
  pillText: string;
}

const pieceImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const glyphImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const avatarImageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function getShareCardDimensions(
  aspectRatio: ShareCardAspectRatio
): ShareCardDimensions {
  return aspectRatio === "1:1"
    ? { width: 1080, height: 1080 }
    : { width: 1200, height: 630 };
}

export function parseFenPlacement(fen: string): (FenBoardPiece | null)[][] {
  const board: (FenBoardPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  const placement = (fen || "").trim().split(/\s+/)[0] || "";
  const ranks = placement.split("/");
  if (ranks.length !== 8) return board;

  for (let r = 0; r < 8; r++) {
    const rankStr = ranks[r];
    let file = 0;
    for (let i = 0; i < rankStr.length && file < 8; i++) {
      const ch = rankStr[i];
      if (ch >= "1" && ch <= "8") {
        file += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        if (
          lower === "p" ||
          lower === "r" ||
          lower === "n" ||
          lower === "b" ||
          lower === "q" ||
          lower === "k"
        ) {
          board[r][file] = {
            color: ch === ch.toUpperCase() ? "w" : "b",
            type: lower as PieceSymbol,
          };
          file++;
        }
      }
    }
  }
  return board;
}

export function squareToBoardCoords(
  square: string | null | undefined,
  orientation: "w" | "b" = "w"
): { col: number; row: number } | null {
  if (!square || square.length < 2) return null;
  const f = square[0].toLowerCase();
  const r = square[1];
  const fileIdx = "abcdefgh".indexOf(f);
  const rankNum = Number(r);
  if (fileIdx < 0 || !Number.isInteger(rankNum) || rankNum < 1 || rankNum > 8) {
    return null;
  }
  const rankIdxFromTop = 8 - rankNum; // 0 = rank 8, 7 = rank 1
  if (orientation === "w") {
    return { col: fileIdx, row: rankIdxFromTop };
  }
  return { col: 7 - fileIdx, row: 7 - rankIdxFromTop };
}

export function formatPlayerInitials(name: string): string {
  const cleaned = (name || "").trim();
  if (!cleaned) return "MC";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  }
  const first = Array.from(parts[0])[0] ?? "";
  const second = Array.from(parts[1])[0] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function resolveSpotlightPalette(
  classification: MoveClassification,
  isCheckmate = false
): SpotlightPalette {
  if (isCheckmate) {
    return {
      badgeSymbol: "#",
      accentHex: "#F7C631",
      radialStart: "#9E7818",
      radialEnd: "#1F1707",
      cardBorder: "rgba(247, 198, 49, 0.55)",
      squareHighlight: "rgba(247, 198, 49, 0.48)",
      pillText: "#161207",
    };
  }

  switch (classification) {
    case "brilliant":
      return {
        badgeSymbol: "!!",
        accentHex: "#26C2A3",
        radialStart: "#1F9B86",
        radialEnd: "#0D3B38",
        cardBorder: "rgba(38, 194, 163, 0.58)",
        squareHighlight: "rgba(38, 194, 163, 0.46)",
        pillText: "#081C18",
      };
    case "great":
      return {
        badgeSymbol: "!",
        accentHex: "#5C8BB0",
        radialStart: "#3C6E96",
        radialEnd: "#0D2033",
        cardBorder: "rgba(92, 139, 176, 0.58)",
        squareHighlight: "rgba(92, 139, 176, 0.45)",
        pillText: "#FFFFFF",
      };
    case "best":
    case "excellent":
    case "good":
      return {
        badgeSymbol: CLASSIFICATION_META[classification].symbol,
        accentHex: "#81B64C",
        radialStart: "#4F832C",
        radialEnd: "#0F2411",
        cardBorder: "rgba(129, 182, 76, 0.55)",
        squareHighlight: "rgba(129, 182, 76, 0.42)",
        pillText: "#101A09",
      };
    case "tricky":
      return {
        badgeSymbol: "!?",
        accentHex: "#A855F7",
        radialStart: "#7634C7",
        radialEnd: "#1C0D36",
        cardBorder: "rgba(168, 85, 247, 0.55)",
        squareHighlight: "rgba(168, 85, 247, 0.44)",
        pillText: "#FFFFFF",
      };
    case "inaccuracy":
      return {
        badgeSymbol: "?!",
        accentHex: "#F7C631",
        radialStart: "#967617",
        radialEnd: "#221A08",
        cardBorder: "rgba(247, 198, 49, 0.52)",
        squareHighlight: "rgba(247, 198, 49, 0.44)",
        pillText: "#181408",
      };
    case "mistake":
      return {
        badgeSymbol: "?",
        accentHex: "#FFA459",
        radialStart: "#9C541F",
        radialEnd: "#241309",
        cardBorder: "rgba(255, 164, 89, 0.52)",
        squareHighlight: "rgba(255, 164, 89, 0.45)",
        pillText: "#1C0E05",
      };
    case "miss":
    case "blunder":
      return {
        badgeSymbol: CLASSIFICATION_META[classification].symbol,
        accentHex: "#FA412D",
        radialStart: "#99241B",
        radialEnd: "#260B0A",
        cardBorder: "rgba(250, 65, 45, 0.55)",
        squareHighlight: "rgba(250, 65, 45, 0.45)",
        pillText: "#FFFFFF",
      };
    case "book":
    case "forced":
    default:
      return {
        badgeSymbol: CLASSIFICATION_META[classification]?.symbol || "•",
        accentHex: "#26C2A3",
        radialStart: "#1F6E5F",
        radialEnd: "#0E2320",
        cardBorder: "rgba(38, 194, 163, 0.45)",
        squareHighlight: "rgba(213, 164, 125, 0.40)",
        pillText: "#0A1B18",
      };
  }
}

export function getMoveSpotlightHeadline(
  payload: MoveSpotlightSharePayload,
  language: AppLanguage
): string {
  if (payload.isCheckmate) return translate(language, "shareCard.moveTitleCheckmate");
  if (payload.isPuzzleSolved) return translate(language, "shareCard.moveTitlePuzzleSolved");
  switch (payload.classification) {
    case "brilliant":
      return translate(language, "shareCard.moveTitleBrilliant");
    case "great":
      return translate(language, "shareCard.moveTitleGreat");
    case "best":
      return translate(language, "shareCard.moveTitleBest");
    case "tricky":
      return translate(language, "shareCard.moveTitleTricky");
    default:
      return translate(language, "shareCard.moveTitleDefault");
  }
}

export function formatSpotlightMoveNotation(
  payload: MoveSpotlightSharePayload
): string {
  const symbol = payload.isCheckmate
    ? "#"
    : CLASSIFICATION_META[payload.classification]?.symbol ?? "";
  const prefix =
    typeof payload.moveNumber === "number" && payload.moveNumber > 0
      ? `${payload.moveNumber}${payload.color === "b" ? "..." : "."} `
      : "";
  const cleanSan = payload.san.trim();
  const leadSymbol = symbol === "!!" || symbol === "!" || symbol === "!?" ? `${symbol} ` : "";
  return `${leadSymbol}${prefix}${cleanSan}`.trim();
}

export function detectShareSourcePlatform(input?: {
  source?: string | null;
  site?: string | null;
  link?: string | null;
}): ShareSourcePlatform {
  if (!input) return null;
  const combined = `${input.source ?? ""} ${input.site ?? ""} ${input.link ?? ""}`
    .trim()
    .toLowerCase();
  if (!combined) return null;
  if (combined.includes("chess.com") || combined.includes("chesscom")) {
    return "chesscom";
  }
  if (combined.includes("lichess.org") || combined.includes("lichess")) {
    return "lichess";
  }
  return null;
}

export function extractSanPieceType(san: string): PieceSymbol | null {
  const cleaned = (san || "")
    .trim()
    .replace(/^[!?★•✓]+/, "")
    .trim();
  if (!cleaned) return null;
  if (/^O-O(-O)?/i.test(cleaned)) return "k";
  const first = cleaned[0];
  if (first === "K") return "k";
  if (first === "Q") return "q";
  if (first === "R") return "r";
  if (first === "B") return "b";
  if (first === "N") return "n";
  const promoMatch = /=([QRBN])/i.exec(cleaned);
  if (promoMatch) {
    return promoMatch[1].toLowerCase() as PieceSymbol;
  }
  if (/^[a-h]/.test(cleaned)) return "p";
  return null;
}

export function stripLeadingSanPieceLetter(san: string): string {
  const cleaned = (san || "")
    .trim()
    .replace(/^[!?★•✓]+/, "")
    .trim();
  if (!cleaned) return "";
  if (/^O-O(-O)?/i.test(cleaned)) return cleaned;
  return cleaned.replace(/^[KQRBN]/, "");
}

export interface SpotlightMoveParts {
  movePrefix: string;
  sanDisplay: string;
  pieceType: PieceSymbol | null;
  badgeSymbol: string;
}

export function formatSpotlightMoveParts(
  payload: MoveSpotlightSharePayload,
  hasPieceIcon: boolean
): SpotlightMoveParts {
  const palette = resolveSpotlightPalette(
    payload.classification,
    Boolean(payload.isCheckmate)
  );
  const movePrefix =
    typeof payload.moveNumber === "number" && payload.moveNumber > 0
      ? `${payload.moveNumber}${payload.color === "b" ? "..." : "."}`
      : "";
  const cleanedSan = (payload.san || "")
    .trim()
    .replace(/^[!?★•✓]+/, "")
    .trim();
  const isCastling = /^O-O(-O)?/i.test(cleanedSan);
  const pieceType = isCastling ? null : extractSanPieceType(cleanedSan);
  const sanDisplay =
    hasPieceIcon && pieceType ? stripLeadingSanPieceLetter(cleanedSan) : cleanedSan;

  return {
    movePrefix,
    sanDisplay,
    pieceType,
    badgeSymbol: palette.badgeSymbol,
  };
}

export function clampBoardBadgeCenter(
  boardX: number,
  boardY: number,
  boardSize: number,
  col: number,
  row: number,
  badgeRadius: number
): { bx: number; by: number } {
  const sq = boardSize / 8;
  const edgePad = badgeRadius + 6;
  const rawX = boardX + (col + 1) * sq - badgeRadius * 0.28;
  const rawY = boardY + row * sq + badgeRadius * 0.28;
  return {
    bx: Math.min(boardX + boardSize - edgePad, Math.max(boardX + edgePad, rawX)),
    by: Math.min(boardY + boardSize - edgePad, Math.max(boardY + edgePad, rawY)),
  };
}

export function formatPgnDateLabel(rawDate?: string | null): string | null {
  const trimmed = (rawDate || "").trim();
  if (!trimmed || /^\?+(\.\?+)*$/.test(trimmed)) return null;
  const yearOnlyMatch = /^(\d{4})\.\?\?(?:\.\?\?)?$/.exec(trimmed);
  if (yearOnlyMatch) return yearOnlyMatch[1];
  const fullMatch = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(trimmed);
  if (fullMatch) return `${fullMatch[1]}-${fullMatch[2]}-${fullMatch[3]}`;
  if (/^\d{4}$/.test(trimmed)) return trimmed;
  return trimmed.slice(0, 16);
}

export function formatPgnTimeControlLabel(rawTc?: string | null): string | null {
  const trimmed = (rawTc || "").trim();
  if (!trimmed || trimmed === "-" || trimmed === "?") return null;
  const dailyMatch = /^1\/(\d+)$/.exec(trimmed);
  if (dailyMatch) {
    const days = Math.max(1, Math.round(Number(dailyMatch[1]) / 86400));
    return `${days}d`;
  }
  const stdMatch = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(trimmed);
  if (!stdMatch) return trimmed.slice(0, 14);
  const baseSec = Number(stdMatch[1]);
  const incSec = stdMatch[2] ? Number(stdMatch[2]) : 0;
  if (!Number.isFinite(baseSec) || baseSec <= 0) return null;
  if (baseSec < 60) {
    return incSec > 0 ? `${baseSec}s+${incSec}` : `${baseSec}s`;
  }
  const mins = Math.round((baseSec / 60) * 10) / 10;
  return `${mins}+${incSec}`;
}

export function isWebShareFilesSupported(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return true;
  }
  try {
    const dummy = new File([new Uint8Array([1])], "card.png", {
      type: "image/png",
    });
    return navigator.canShare({ files: [dummy] });
  } catch {
    return false;
  }
}

function loadImageSafe(
  src: string,
  options: { crossOrigin?: string; timeoutMs?: number } = {}
): Promise<HTMLImageElement | null> {
  if (typeof Image === "undefined" || !src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, options.timeoutMs ?? 2500);

    if (options.crossOrigin) {
      img.crossOrigin = options.crossOrigin;
    }

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeout);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeout);
        resolve(null);
      }
    };
    img.src = src;
  });
}

async function getPieceImage(
  piece: FenBoardPiece,
  pieceStyle: PieceStyleKey
): Promise<HTMLImageElement | null> {
  const key = `${pieceStyle}:${piece.color}:${piece.type}`;
  const existing = pieceImageCache.get(key);
  if (existing) return existing;

  const promise = (async () => {
    if (pieceStyle === "classic_outline" || pieceStyle === "royal_gold") {
      const url = `/pieces/${pieceStyle}/${piece.color}${piece.type.toUpperCase()}.svg`;
      return loadImageSafe(url, { timeoutMs: 2500 });
    }
    const rawMarkup = renderToStaticMarkup(
      React.createElement(ChessPieceSvg, {
        type: piece.type,
        color: piece.color,
        styleKey: pieceStyle,
      })
    );
    const svgWithNs = rawMarkup.includes("xmlns=")
      ? rawMarkup
      : rawMarkup.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgWithNs)}`;
    return loadImageSafe(dataUrl, { timeoutMs: 2000 });
  })();

  pieceImageCache.set(key, promise);
  return promise;
}

async function getPieceSilhouetteImage(
  pieceType: PieceSymbol,
  fillHex: string
): Promise<HTMLImageElement | null> {
  const key = `silhouette:${pieceType}:${fillHex}`;
  const existing = glyphImageCache.get(key);
  if (existing) return existing;

  const pathsByType: Record<PieceSymbol, string> = {
    k: '<path d="M22.5 5.5v4M20.5 7.5h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M22.5 11.5c-2.8 0-5 2.1-5 4.9 0 1.4.6 2.7 1.5 3.6-4.2-.8-8.8 1.9-8.8 6.8 0 2.9 1.7 5.5 4.2 6.8H11v4.4h23v-4.4h-3.4c2.5-1.3 4.2-3.9 4.2-6.8 0-4.9-4.6-7.6-8.8-6.8.9-.9 1.5-2.2 1.5-3.6 0-2.8-2.2-4.9-5-4.9z"/>',
    q: '<circle cx="8.5" cy="13" r="2.2"/><circle cx="15" cy="9.5" r="2.2"/><circle cx="22.5" cy="8" r="2.3"/><circle cx="30" cy="9.5" r="2.2"/><circle cx="36.5" cy="13" r="2.2"/><path d="M9.5 15.5L13 31h19l3.5-15.5-6.2 7.5L22.5 12l-6.8 11-6.2-7.5zM11.5 33.5h22v4.5h-22z"/>',
    r: '<path d="M11 8.5h4.5v3.5h4V8.5h6V12h4V8.5H34v7.2l-3.2 2.8v11.2l2.7 2.8V38H11.5v-5.5l2.7-2.8V18.5L11 15.7V8.5z"/>',
    b: '<circle cx="22.5" cy="7.8" r="2.6"/><path d="M22.5 11.4c-5.8 3-8.6 9.8-5.2 16.4l-2.3 3.2h15l-2.3-3.2c3.4-6.6.6-13.4-5.2-16.4zM11.5 33.5c3.5-1.2 7.4-.2 11 .2 3.6-.4 7.5-1.4 11-.2l1.2 3.8c-4.2-.8-8.1.3-12.2-.3-4.1.6-8-.5-12.2.3l1.2-3.8z"/>',
    n: '<path d="M21 8.5c-2.6 0-5.4 1.8-7.4 4.3L9.5 18c-.9 1.2-.5 3.1.9 3.8 1.5.7 3.2.2 4.3-.9l2.4-2.2c.6 1.5-.3 3.4-1.8 4.8-2.4 2.2-4.8 5.2-4.8 10h24.5c0-13.8-4.7-22.3-11.2-24.2L22.5 6.8c-.5-.2-1 .2-1.5 1.7zM11.5 35.5h22V39h-22z"/>',
    p: '<circle cx="22.5" cy="12.5" r="5"/><path d="M16 19.2c0 1.9 1.1 3.6 2.7 4.4-3.2 1.7-5.9 5.6-6.2 10.9h20c-.3-5.3-3-9.2-6.2-10.9 1.6-.8 2.7-2.5 2.7-4.4H16zM11.5 36h22v3h-22z"/>',
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" fill="${fillHex}" color="${fillHex}">${pathsByType[pieceType]}</svg>`;
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const promise = loadImageSafe(dataUrl, { timeoutMs: 2000 });
  glyphImageCache.set(key, promise);
  return promise;
}

async function getAvatarImageSafe(
  avatarUrl: string | null | undefined
): Promise<HTMLImageElement | null> {
  const trimmed = avatarUrl?.trim();
  if (!trimmed) return null;
  const existing = avatarImageCache.get(trimmed);
  if (existing) return existing;

  const promise = (async () => {
    if (trimmed.startsWith("/") || trimmed.startsWith("data:")) {
      return loadImageSafe(trimmed, { timeoutMs: 2000 });
    }
    return loadImageSafe(trimmed, {
      crossOrigin: "anonymous",
      timeoutMs: 2500,
    });
  })();

  avatarImageCache.set(trimmed, promise);
  return promise;
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function strokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
}

function drawMirqabWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  align: CanvasTextAlign = "center",
  fontFamily: string
) {
  ctx.save();
  const isArabic = /[\u0600-\u06FF]/.test(text);
  const cleanText = isArabic ? "Mirqab Chess · Stockfish 18" : text;
  ctx.direction = "ltr";
  ctx.font = `700 18px ${fontFamily}`;
  const metrics = ctx.measureText(cleanText);
  const rookSize = 20;
  const gap = 10;
  const totalW = rookSize + gap + metrics.width;
  const startX =
    align === "center"
      ? x - totalW / 2
      : align === "right"
        ? x - totalW
        : x;

  // Crisp Mirqab Rook Mark
  ctx.fillStyle = "#81B64C";
  const rx = startX;
  const ry = y - 16;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rookSize, rookSize, 4);
  ctx.fill();

  ctx.fillStyle = "#161B12";
  // Battlements & tower silhouette
  ctx.fillRect(rx + 4, ry + 4, 2.5, 3);
  ctx.fillRect(rx + 8.75, ry + 4, 2.5, 3);
  ctx.fillRect(rx + 13.5, ry + 4, 2.5, 3);
  ctx.fillRect(rx + 4, ry + 6.5, 12, 2.5);
  ctx.fillRect(rx + 6, ry + 9, 8, 5.5);
  ctx.fillRect(rx + 4, ry + 14.5, 12, 2.5);

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(cleanText, startX + rookSize + gap, y - 5);
  ctx.restore();
}

function drawSourcePlatformPill(
  ctx: CanvasRenderingContext2D,
  rightOrLeftX: number,
  centerY: number,
  platform: Exclude<ShareSourcePlatform, null>,
  language: AppLanguage,
  sansFont: string,
  anchor: "left" | "right" = "right"
) {
  ctx.save();
  const prefix = translate(language, "shareCard.sourcePrefix");
  const isAr = language === "ar";
  const brandLabel = platform === "chesscom" ? "Chess.com" : "Lichess";

  ctx.font = `600 13.5px ${sansFont}`;
  ctx.direction = isAr ? "rtl" : "ltr";
  const prefixW = ctx.measureText(prefix).width;

  ctx.font = `700 14px ${sansFont}`;
  ctx.direction = "ltr";
  const brandW = ctx.measureText(brandLabel).width;

  const iconW = 16;
  const pillH = 30;
  const padX = 12;
  const gap1 = 6;
  const gap2 = 5;
  const pillW = Math.round(padX * 2 + prefixW + gap1 + iconW + gap2 + brandW);
  const px = anchor === "right" ? rightOrLeftX - pillW : rightOrLeftX;
  const py = centerY - pillH / 2;

  ctx.fillStyle = "rgba(255, 255, 255, 0.095)";
  fillRoundedRect(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.1;
  strokeRoundedRect(ctx, px, py, pillW, pillH, pillH / 2);

  const drawPlatformMark = (ix: number, iy: number) => {
    if (platform === "chesscom") {
      // Minimal crisp Chess.com green pawn silhouette
      ctx.fillStyle = "#81B64C";
      ctx.beginPath();
      ctx.arc(ix + 8, iy + 4.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(ix + 5.2, iy + 7.4, 5.6, 1.8, 0.9);
      ctx.fill();
      ctx.fillStyle = "#6CA239";
      ctx.beginPath();
      ctx.moveTo(ix + 5.8, iy + 9.2);
      ctx.lineTo(ix + 10.2, iy + 9.2);
      ctx.lineTo(ix + 12.2, iy + 14);
      ctx.lineTo(ix + 3.8, iy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#95CE54";
      ctx.beginPath();
      ctx.roundRect(ix + 2.8, iy + 13.8, 10.4, 2.2, 1);
      ctx.fill();
    } else {
      // Minimal crisp white Lichess knight silhouette
      ctx.fillStyle = "#F8FAFC";
      ctx.beginPath();
      ctx.moveTo(ix + 4, iy + 15);
      ctx.lineTo(ix + 12.5, iy + 15);
      ctx.lineTo(ix + 12.5, iy + 13.2);
      ctx.lineTo(ix + 10.8, iy + 13.2);
      ctx.lineTo(ix + 12.8, iy + 6.4);
      ctx.lineTo(ix + 10.6, iy + 2.2);
      ctx.lineTo(ix + 8.8, iy + 3.4);
      ctx.lineTo(ix + 7.2, iy + 1.8);
      ctx.lineTo(ix + 6.4, iy + 4.2);
      ctx.lineTo(ix + 2.8, iy + 7.4);
      ctx.lineTo(ix + 4.4, iy + 9.6);
      ctx.lineTo(ix + 7.4, iy + 8.4);
      ctx.lineTo(ix + 5.2, iy + 13.2);
      ctx.lineTo(ix + 4, iy + 13.2);
      ctx.closePath();
      ctx.fill();
    }
  };

  ctx.textBaseline = "middle";
  if (isAr) {
    // Visual order right-to-left: [المصدر:] [Icon] [Chess.com]
    const prefixRight = px + pillW - padX;
    ctx.direction = "rtl";
    ctx.font = `600 13.5px ${sansFont}`;
    ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
    ctx.textAlign = "right";
    ctx.fillText(prefix, prefixRight, centerY + 0.5);

    const iconX = px + padX;
    drawPlatformMark(iconX, centerY - 8);

    ctx.direction = "ltr";
    ctx.font = `700 14px ${sansFont}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.fillText(brandLabel, iconX + iconW + gap2, centerY + 0.5);
  } else {
    let cursorX = px + padX;
    ctx.direction = "ltr";
    ctx.font = `600 13.5px ${sansFont}`;
    ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
    ctx.textAlign = "left";
    ctx.fillText(prefix, cursorX, centerY + 0.5);
    cursorX += prefixW + gap1;

    drawPlatformMark(cursorX, centerY - 8);
    cursorX += iconW + gap2;

    ctx.font = `700 14px ${sansFont}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(brandLabel, cursorX, centerY + 0.5);
  }

  ctx.restore();
}

function drawPlayerAvatarBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  avatarImg: HTMLImageElement | null,
  playerName: string,
  accentHex: string,
  fontFamily: string
) {
  ctx.save();
  const radius = size / 2;
  const cx = x + radius;
  const cy = y + radius;

  // Outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 2.5, 0, Math.PI * 2);
  ctx.fillStyle = accentHex;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  if (avatarImg && avatarImg.naturalWidth > 0) {
    ctx.drawImage(avatarImg, x, y, size, size);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, "#2B302C");
    grad.addColorStop(1, "#171A18");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(size * 0.4)}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "ltr";
    ctx.fillText(formatPlayerInitials(playerName), cx, cy + 1);
  }
  ctx.restore();
}

async function drawChessBoardSnapshot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  boardSize: number,
  payload: MoveSpotlightSharePayload,
  palette: SpotlightPalette,
  monoFont: string
) {
  const theme =
    BOARD_THEMES[payload.boardTheme ?? "tournament_green"] ??
    BOARD_THEMES.tournament_green;
  const orientation = payload.orientation ?? "w";
  const pieceStyle = payload.pieceStyle ?? "classic";
  const sq = boardSize / 8;
  const placement = parseFenPlacement(payload.fenAfter);
  const fromCoords = squareToBoardCoords(payload.from, orientation);
  const toCoords = squareToBoardCoords(payload.to, orientation);

  // Outer frame shadow & clip
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#161513";
  fillRoundedRect(ctx, x, y, boardSize, boardSize, 16);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, boardSize, boardSize, 16);
  ctx.clip();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const fenRow = orientation === "w" ? row : 7 - row;
      const fenCol = orientation === "w" ? col : 7 - col;
      const isLight = (fenRow + fenCol) % 2 === 0;
      const sx = x + col * sq;
      const sy = y + row * sq;

      ctx.fillStyle = isLight ? theme.light : theme.dark;
      ctx.fillRect(sx, sy, sq + 0.6, sq + 0.6);

      if (
        (fromCoords && fromCoords.col === col && fromCoords.row === row) ||
        (toCoords && toCoords.col === col && toCoords.row === row)
      ) {
        ctx.fillStyle = palette.squareHighlight;
        ctx.fillRect(sx, sy, sq + 0.6, sq + 0.6);
      }
    }
  }

  // Polished edge coordinates (+2px extra inset + subtle contrast halo for corner readability)
  if (payload.showCoordinates !== false) {
    ctx.save();
    ctx.font = `700 ${Math.max(10.5, Math.round(sq * 0.185))}px ${monoFont}`;
    ctx.direction = "ltr";
    ctx.globalAlpha = 0.94;
    for (let i = 0; i < 8; i++) {
      const fileLabel = orientation === "w" ? "abcdefgh"[i] : "hgfedcba"[i];
      const rankLabel = orientation === "w" ? String(8 - i) : String(i + 1);
      const bottomIsLight =
        ((orientation === "w" ? 7 : 0) + (orientation === "w" ? i : 7 - i)) % 2 === 0;
      ctx.fillStyle = bottomIsLight ? theme.dark : theme.light;
      ctx.shadowColor = bottomIsLight
        ? "rgba(255, 255, 255, 0.22)"
        : "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 2;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(fileLabel, x + (i + 1) * sq - 6, y + boardSize - 5);

      const leftIsLight =
        ((orientation === "w" ? i : 7 - i) + (orientation === "w" ? 0 : 7)) % 2 === 0;
      ctx.fillStyle = leftIsLight ? theme.dark : theme.light;
      ctx.shadowColor = leftIsLight
        ? "rgba(255, 255, 255, 0.22)"
        : "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(rankLabel, x + 6, y + i * sq + 5);
    }
    ctx.restore();
  }

  // Subtle glowing move arrow (from -> to) beneath pieces so piece sprites stay sharp
  if (
    fromCoords &&
    toCoords &&
    (fromCoords.col !== toCoords.col || fromCoords.row !== toCoords.row)
  ) {
    const cx1 = x + (fromCoords.col + 0.5) * sq;
    const cy1 = y + (fromCoords.row + 0.5) * sq;
    const cx2 = x + (toCoords.col + 0.5) * sq;
    const cy2 = y + (toCoords.row + 0.5) * sq;
    const dx = cx2 - cx1;
    const dy = cy2 - cy1;
    const len = Math.hypot(dx, dy);

    if (len > 4) {
      const ux = dx / len;
      const uy = dy / len;
      const startInset = Math.min(sq * 0.2, len * 0.22);
      const tipInset = Math.min(sq * 0.16, len * 0.18);
      const headLen = Math.min(sq * 0.38, Math.max(sq * 0.26, len * 0.36));
      const headHalfW = sq * 0.21;
      const sx = cx1 + ux * startInset;
      const sy = cy1 + uy * startInset;
      const tx = cx2 - ux * tipInset;
      const ty = cy2 - uy * tipInset;
      const shaftEndX = tx - ux * headLen * 0.72;
      const shaftEndY = ty - uy * headLen * 0.72;
      const perpX = -uy;
      const perpY = ux;

      ctx.save();
      ctx.globalAlpha = 0.64;
      ctx.shadowColor = palette.accentHex;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = palette.accentHex;
      ctx.fillStyle = palette.accentHex;
      ctx.lineWidth = Math.max(6, sq * 0.155);
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - ux * headLen + perpX * headHalfW, ty - uy * headLen + perpY * headHalfW);
      ctx.lineTo(tx - ux * headLen - perpX * headHalfW, ty - uy * headLen - perpY * headHalfW);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Preload & draw pieces concurrently (extra corner inset keeps rank/file glyphs clear)
  const drawTasks: Promise<void>[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const fenRow = orientation === "w" ? row : 7 - row;
      const fenCol = orientation === "w" ? col : 7 - col;
      const piece = placement[fenRow]?.[fenCol];
      if (!piece) continue;
      const sx = x + col * sq;
      const sy = y + row * sq;
      drawTasks.push(
        getPieceImage(piece, pieceStyle).then((img) => {
          if (!img || img.naturalWidth === 0) return;
          const pad = sq * 0.085;
          ctx.drawImage(img, sx + pad, sy + pad, sq - pad * 2, sq - pad * 2);
        })
      );
    }
  }
  await Promise.all(drawTasks);

  ctx.restore();

  // Outer crisp border around board
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2;
  strokeRoundedRect(ctx, x, y, boardSize, boardSize, 16);
  ctx.restore();

  // Floating crisp badge clamped 100% inside board bounds on all 4 edges
  if (toCoords) {
    const badgeR = Math.max(14, Math.round(sq * 0.24));
    const { bx, by } = clampBoardBadgeCenter(
      x,
      y,
      boardSize,
      toCoords.col,
      toCoords.row,
      badgeR
    );

    drawCrispCircularBadge(ctx, bx, by, badgeR, palette, monoFont, {
      withWhiteRing: true,
      ringWidth: 2.3,
    });
  }
}

function drawVectorExclamationMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  height: number,
  topWidth: number,
  bottomWidth: number,
  dotRadius: number
) {
  const stemH = height * 0.64;
  const stemBottomY = topY + stemH;
  const dotY = topY + height - dotRadius;
  const halfTop = topWidth / 2;
  const halfBot = bottomWidth / 2;

  ctx.beginPath();
  ctx.moveTo(cx - halfTop, topY + halfTop * 0.45);
  ctx.quadraticCurveTo(cx, topY - halfTop * 0.25, cx + halfTop, topY + halfTop * 0.45);
  ctx.lineTo(cx + halfBot, stemBottomY - halfBot * 0.35);
  ctx.quadraticCurveTo(cx, stemBottomY + halfBot * 0.45, cx - halfBot, stemBottomY - halfBot * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, dotY, dotRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrispCircularBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: SpotlightPalette,
  monoFont: string,
  options: { withWhiteRing?: boolean; ringWidth?: number } = {}
) {
  const { withWhiteRing = false, ringWidth = 2.2 } = options;

  // Crisp subtle drop shadow (no fuzzy neon halo)
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = palette.accentHex;
  ctx.fill();
  ctx.restore();

  // Subtle top sheen highlight for crisp Chess.com depth
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const sheen = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  sheen.addColorStop(0.5, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(1, "rgba(0, 0, 0, 0.12)");
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();

  if (withWhiteRing) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - ringWidth * 0.2, 0, Math.PI * 2);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = ringWidth;
    ctx.stroke();
    ctx.restore();
  }

  // Razor-sharp white vector glyphs for !! and !
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  if (palette.badgeSymbol === "!!") {
    const h = radius * 1.08;
    const topY = cy - h / 2;
    const spread = radius * 0.285;
    const topW = radius * 0.29;
    const botW = radius * 0.18;
    const dotR = radius * 0.135;
    drawVectorExclamationMark(ctx, cx - spread, topY, h, topW, botW, dotR);
    drawVectorExclamationMark(ctx, cx + spread, topY, h, topW, botW, dotR);
  } else if (palette.badgeSymbol === "!") {
    const h = radius * 1.1;
    const topY = cy - h / 2;
    const topW = radius * 0.34;
    const botW = radius * 0.2;
    const dotR = radius * 0.15;
    drawVectorExclamationMark(ctx, cx, topY, h, topW, botW, dotR);
  } else {
    ctx.direction = "ltr";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${Math.round(radius * 1.05)}px ${monoFont}`;
    ctx.fillText(palette.badgeSymbol, cx, cy + 1);
  }
  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  radialStart: string,
  radialEnd: string
) {
  ctx.fillStyle = radialEnd;
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.72, h * 0.35, 30, w * 0.55, h * 0.5, w * 0.85);
  grad.addColorStop(0, radialStart);
  grad.addColorStop(0.65, radialEnd);
  grad.addColorStop(1, "#0B1110");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative diagonal grid sheen
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
  ctx.lineWidth = 1;
  for (let gx = -h; gx < w + h; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + h * 0.45, h);
    ctx.stroke();
  }
  ctx.restore();
}

async function drawMovePillWithPieceIcon(
  ctx: CanvasRenderingContext2D,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  moveParts: SpotlightMoveParts,
  evalLabel: string | null | undefined,
  pieceIconImg: HTMLImageElement | null,
  palette: SpotlightPalette,
  monoFont: string
) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.068)";
  fillRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1.5;
  strokeRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);

  const centerY = boxY + boxH / 2;
  const badgeR = Math.round(boxH * 0.285);
  const badgeGap = 14;
  const hasIcon = Boolean(pieceIconImg && pieceIconImg.naturalWidth > 0 && moveParts.pieceType);
  const iconSize = Math.round(boxH * 0.44);
  const iconGap = 6;
  const prefixGap = 10;

  ctx.direction = "ltr";
  ctx.textBaseline = "middle";

  const sanText = moveParts.sanDisplay;
  const prefixText = moveParts.movePrefix;
  const hasEval = Boolean(evalLabel);
  const evalW = hasEval && evalLabel
    ? Math.min(98, Math.max(82, Math.round(evalLabel.length * 14 + 34)))
    : 0;
  const evalH = Math.round(boxH * 0.5);
  const evalX = boxX + boxW - 20 - evalW;
  const evalY = centerY - evalH / 2;

  const contentLeft = boxX + 22;
  const availW = hasEval ? evalX - contentLeft - 14 : boxW - 44;

  // Measure left-to-right cluster: [badge] [pieceIcon] [sanDisplay] [muted moveNumber]
  let sanFontSize = sanText.length > 6 ? 34 : 38;
  ctx.font = `900 ${sanFontSize}px ${monoFont}`;
  let sanW = ctx.measureText(sanText).width;

  const prefixFontSize = 18;
  ctx.font = `600 ${prefixFontSize}px ${monoFont}`;
  const prefixW = prefixText ? ctx.measureText(prefixText).width : 0;

  const badgeBlockW = badgeR * 2 + badgeGap;
  const iconBlockW = hasIcon ? iconSize + iconGap : 0;
  const prefixBlockW = prefixText ? prefixGap + prefixW : 0;
  const totalClusterW = badgeBlockW + iconBlockW + sanW + prefixBlockW;

  if (totalClusterW > availW) {
    sanFontSize = Math.max(24, sanFontSize - Math.ceil((totalClusterW - availW) / 4));
    ctx.font = `900 ${sanFontSize}px ${monoFont}`;
    sanW = ctx.measureText(sanText).width;
  }

  const finalClusterW = Math.min(
    availW,
    badgeBlockW + iconBlockW + sanW + prefixBlockW
  );
  let cursorX = hasEval
    ? contentLeft
    : boxX + Math.round((boxW - finalClusterW) / 2);

  // 1. Crisp solid circular badge (e.g. solid teal #26C2A3 with vector !!)
  drawCrispCircularBadge(ctx, cursorX + badgeR, centerY, badgeR, palette, monoFont);
  cursorX += badgeR * 2 + badgeGap;

  // 2. Piece silhouette (stripped leading letter prevents Q+Queen duplication)
  if (hasIcon && pieceIconImg) {
    ctx.drawImage(
      pieceIconImg,
      cursorX,
      centerY - iconSize / 2,
      iconSize,
      iconSize
    );
    cursorX += iconSize + iconGap;
  }

  // 3. Vibrant accent bold stripped SAN (e.g. "g1+", "xg7+", "b8+")
  ctx.fillStyle = palette.accentHex;
  ctx.font = `900 ${sanFontSize}px ${monoFont}`;
  ctx.textAlign = "left";
  ctx.fillText(sanText, cursorX, centerY + 1, Math.max(60, availW - (cursorX - contentLeft)));
  cursorX += sanW;

  // 4. Subtle muted move number next to the move (e.g. "17..." or "16.")
  if (prefixText && cursorX + prefixGap + prefixW <= contentLeft + availW + 6) {
    cursorX += prefixGap;
    ctx.fillStyle = "rgba(226, 232, 240, 0.56)";
    ctx.font = `600 ${prefixFontSize}px ${monoFont}`;
    ctx.textAlign = "left";
    ctx.fillText(prefixText, cursorX, centerY + 3);
  }

  // 5. High-contrast eval pill on right
  if (hasEval && evalLabel) {
    ctx.fillStyle = palette.accentHex;
    fillRoundedRect(ctx, evalX, evalY, evalW, evalH, 11);
    ctx.fillStyle = palette.pillText;
    ctx.font = `800 21px ${monoFont}`;
    ctx.textAlign = "center";
    ctx.fillText(evalLabel, evalX + evalW / 2, evalY + evalH / 2 + 1);
  }

  ctx.restore();
}

async function renderMoveSpotlightCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isSquare: boolean,
  payload: MoveSpotlightSharePayload,
  language: AppLanguage,
  sansFont: string,
  monoFont: string
) {
  const palette = resolveSpotlightPalette(
    payload.classification,
    Boolean(payload.isCheckmate)
  );
  drawBackdrop(ctx, w, h, palette.radialStart, palette.radialEnd);

  const cleanedSan = (payload.san || "").trim().replace(/^[!?★•✓]+/, "").trim();
  const isCastling = /^O-O(-O)?/i.test(cleanedSan);
  const pieceType = isCastling ? null : extractSanPieceType(cleanedSan);
  const [avatarImg, pieceIconImg] = await Promise.all([
    getAvatarImageSafe(payload.avatarUrl),
    pieceType ? getPieceSilhouetteImage(pieceType, palette.accentHex) : Promise.resolve(null),
  ]);

  const headline = getMoveSpotlightHeadline(payload, language);
  const moveParts = formatSpotlightMoveParts(
    payload,
    Boolean(pieceIconImg && pieceIconImg.naturalWidth > 0)
  );
  const watermark = translate(language, "shareCard.watermark");
  const resolvedSource =
    payload.sourcePlatform ??
    detectShareSourcePlatform({ site: payload.pgnSite, link: payload.pgnLink });
  const tacticalTag = payload.tacticalTag?.trim() || null;
  const metaParts = [payload.dateLabel?.trim(), payload.timeControlLabel?.trim()].filter(
    (part): part is string => Boolean(part)
  );
  const metaLine = metaParts.length > 0 ? metaParts.join(" · ") : null;
  const hasLowerDetails = Boolean(tacticalTag || metaLine || resolvedSource);

  if (!isSquare) {
    // Landscape 1200x630 — tight balanced height without redundant top-right badge
    const boardSize = 530;
    const boardX = 50;
    const boardY = Math.round((h - boardSize) / 2);
    await drawChessBoardSnapshot(ctx, boardX, boardY, boardSize, payload, palette, monoFont);

    const cardX = 622;
    const cardW = w - cardX - 48;
    const cardH = hasLowerDetails ? (tacticalTag ? 452 : 398) : 338;
    const cardY = Math.round((h - 42 - cardH) / 2);

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 30;
    ctx.fillStyle = "rgba(10, 20, 22, 0.91)";
    fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 2;
    strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.restore();

    // Clean top player row (no duplicate top-right badge)
    drawPlayerAvatarBadge(
      ctx,
      cardX + 30,
      cardY + 28,
      58,
      avatarImg,
      payload.playerName,
      palette.accentHex,
      sansFont
    );

    ctx.save();
    ctx.direction = "ltr";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 24px ${sansFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = payload.subtitle ? "top" : "middle";
    ctx.fillText(
      payload.playerName,
      cardX + 106,
      payload.subtitle ? cardY + 33 : cardY + 57,
      cardW - 138
    );

    if (payload.subtitle) {
      ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
      ctx.font = `500 15px ${sansFont}`;
      ctx.fillText(payload.subtitle, cardX + 106, cardY + 65, cardW - 138);
    }
    ctx.restore();

    // Localized Headline
    ctx.save();
    ctx.direction = language === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 39px ${sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(headline, cardX + cardW / 2, cardY + 138, cardW - 56);
    ctx.restore();

    // Crisp Move Box: [!!] [piece silhouette] [stripped SAN] [muted moveNum]   [-M1]
    const pillBoxY = cardY + 182;
    const pillBoxH = 88;
    await drawMovePillWithPieceIcon(
      ctx,
      cardX + 28,
      pillBoxY,
      cardW - 56,
      pillBoxH,
      moveParts,
      payload.evalLabel,
      pieceIconImg,
      palette,
      monoFont
    );

    // Lower context section: high-contrast 1-line tactical/opening tag + divider + metadata/source row
    if (tacticalTag) {
      ctx.save();
      const tagCenterY = cardY + 312;
      ctx.direction = language === "ar" ? "rtl" : "ltr";
      ctx.font = `600 16px ${sansFont}`;
      const maxTagW = cardW - 92;
      const textW = Math.min(maxTagW, ctx.measureText(tacticalTag).width);
      const tagPillW = textW + 34;
      const tagPillH = 36;
      const tagPillX = cardX + (cardW - tagPillW) / 2;
      const tagPillY = tagCenterY - tagPillH / 2;

      ctx.fillStyle = "rgba(255, 255, 255, 0.065)";
      fillRoundedRect(ctx, tagPillX, tagPillY, tagPillW, tagPillH, tagPillH / 2);
      ctx.strokeStyle = palette.cardBorder;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.1;
      strokeRoundedRect(ctx, tagPillX, tagPillY, tagPillW, tagPillH, tagPillH / 2);
      ctx.globalAlpha = 1;

      ctx.fillStyle = "rgba(248, 250, 252, 0.95)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tacticalTag, cardX + cardW / 2, tagCenterY + 1, maxTagW);
      ctx.restore();
    }

    if (metaLine || resolvedSource) {
      const dividerY = tacticalTag ? cardY + 362 : cardY + 308;
      const footerCenterY = dividerY + (cardY + cardH - dividerY) / 2;

      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 32, dividerY);
      ctx.lineTo(cardX + cardW - 32, dividerY);
      ctx.stroke();

      const isAr = language === "ar";
      if (metaLine && resolvedSource) {
        ctx.direction = "ltr";
        ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
        ctx.font = `600 14px ${monoFont}`;
        ctx.textAlign = isAr ? "right" : "left";
        ctx.textBaseline = "middle";
        ctx.fillText(
          metaLine,
          isAr ? cardX + cardW - 32 : cardX + 32,
          footerCenterY,
          cardW * 0.45
        );

        drawSourcePlatformPill(
          ctx,
          isAr ? cardX + 32 : cardX + cardW - 32,
          footerCenterY,
          resolvedSource,
          language,
          sansFont,
          isAr ? "left" : "right"
        );
      } else if (metaLine) {
        ctx.direction = "ltr";
        ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
        ctx.font = `600 14.5px ${monoFont}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(metaLine, cardX + cardW / 2, footerCenterY, cardW - 64);
      } else if (resolvedSource) {
        drawSourcePlatformPill(
          ctx,
          cardX + cardW - 32,
          footerCenterY,
          resolvedSource,
          language,
          sansFont,
          "right"
        );
      }
      ctx.restore();
    }

    // Watermark bottom center of right column
    drawMirqabWatermark(ctx, cardX + cardW / 2, h - 28, watermark, "center", sansFont);
  } else {
    // Square 1080x1080
    const boardSize = hasLowerDetails ? 536 : 566;
    const boardX = Math.round((w - boardSize) / 2);
    const boardY = hasLowerDetails ? 38 : 44;
    await drawChessBoardSnapshot(ctx, boardX, boardY, boardSize, payload, palette, monoFont);

    const cardX = 68;
    const cardW = w - 136;
    const cardH = hasLowerDetails ? (tacticalTag ? 406 : 356) : 326;
    const cardY = hasLowerDetails ? 600 : 648;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(10, 20, 22, 0.91)";
    fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 2;
    strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.restore();

    // Clean top player row (no duplicate top-right badge)
    drawPlayerAvatarBadge(
      ctx,
      cardX + 34,
      cardY + 26,
      58,
      avatarImg,
      payload.playerName,
      palette.accentHex,
      sansFont
    );

    ctx.save();
    ctx.direction = "ltr";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 25px ${sansFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = payload.subtitle ? "top" : "middle";
    ctx.fillText(
      payload.playerName,
      cardX + 110,
      payload.subtitle ? cardY + 30 : cardY + 55,
      cardW - 144
    );
    if (payload.subtitle) {
      ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
      ctx.font = `500 15px ${sansFont}`;
      ctx.fillText(payload.subtitle, cardX + 110, cardY + 62, cardW - 144);
    }

    // Headline
    ctx.direction = language === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 40px ${sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(headline, cardX + cardW / 2, cardY + 128, cardW - 60);
    ctx.restore();

    // Move + Crisp Badge + Piece Icon + Eval pill row
    const boxY = cardY + 174;
    const boxH = 86;
    await drawMovePillWithPieceIcon(
      ctx,
      cardX + 36,
      boxY,
      cardW - 72,
      boxH,
      moveParts,
      payload.evalLabel,
      pieceIconImg,
      palette,
      monoFont
    );

    if (tacticalTag) {
      ctx.save();
      const tagCenterY = cardY + 294;
      ctx.direction = language === "ar" ? "rtl" : "ltr";
      ctx.font = `600 17px ${sansFont}`;
      const maxTagW = cardW - 108;
      const textW = Math.min(maxTagW, ctx.measureText(tacticalTag).width);
      const tagPillW = textW + 38;
      const tagPillH = 36;
      const tagPillX = cardX + (cardW - tagPillW) / 2;
      const tagPillY = tagCenterY - tagPillH / 2;

      ctx.fillStyle = "rgba(255, 255, 255, 0.065)";
      fillRoundedRect(ctx, tagPillX, tagPillY, tagPillW, tagPillH, tagPillH / 2);
      ctx.strokeStyle = palette.cardBorder;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.1;
      strokeRoundedRect(ctx, tagPillX, tagPillY, tagPillW, tagPillH, tagPillH / 2);
      ctx.globalAlpha = 1;

      ctx.fillStyle = "rgba(248, 250, 252, 0.95)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tacticalTag, cardX + cardW / 2, tagCenterY + 1, maxTagW);
      ctx.restore();
    }

    if (metaLine || resolvedSource) {
      const dividerY = tacticalTag ? cardY + 336 : cardY + 286;
      const footerCenterY = dividerY + (cardY + cardH - dividerY) / 2;

      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 36, dividerY);
      ctx.lineTo(cardX + cardW - 36, dividerY);
      ctx.stroke();

      const isAr = language === "ar";
      if (metaLine && resolvedSource) {
        ctx.direction = "ltr";
        ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
        ctx.font = `600 15px ${monoFont}`;
        ctx.textAlign = isAr ? "right" : "left";
        ctx.textBaseline = "middle";
        ctx.fillText(
          metaLine,
          isAr ? cardX + cardW - 36 : cardX + 36,
          footerCenterY,
          cardW * 0.48
        );

        drawSourcePlatformPill(
          ctx,
          isAr ? cardX + 36 : cardX + cardW - 36,
          footerCenterY,
          resolvedSource,
          language,
          sansFont,
          isAr ? "left" : "right"
        );
      } else if (metaLine) {
        ctx.direction = "ltr";
        ctx.fillStyle = "rgba(241, 245, 249, 0.84)";
        ctx.font = `600 15px ${monoFont}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(metaLine, cardX + cardW / 2, footerCenterY, cardW - 72);
      } else if (resolvedSource) {
        drawSourcePlatformPill(
          ctx,
          cardX + cardW - 36,
          footerCenterY,
          resolvedSource,
          language,
          sansFont,
          "right"
        );
      }
      ctx.restore();
    }

    drawMirqabWatermark(ctx, w / 2, h - 30, watermark, "center", sansFont);
  }
}

async function renderPuzzleRushCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isSquare: boolean,
  payload: PuzzleRushSharePayload,
  language: AppLanguage,
  sansFont: string,
  monoFont: string
) {
  const accentHex = payload.isNewRecord ? "#F7C631" : "#26C2A3";
  drawBackdrop(
    ctx,
    w,
    h,
    payload.isNewRecord ? "#7D6214" : "#1C826F",
    "#0D1D1A"
  );

  const avatarImg = await getAvatarImageSafe(payload.avatarUrl);
  const modeLabel =
    payload.mode === "blitz3"
      ? translate(language, "puzzles.rush.blitz3Btn")
      : translate(language, "puzzles.rush.survivalBtn");
  const titleText = translate(language, "shareCard.rushTitle");
  const watermark = translate(language, "shareCard.watermark");

  const pad = isSquare ? 68 : 56;
  const cardX = pad;
  const cardY = isSquare ? 72 : 48;
  const cardW = w - pad * 2;
  const cardH = h - (isSquare ? 168 : 124);

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 32;
  ctx.fillStyle = "rgba(12, 20, 19, 0.90)";
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.strokeStyle = payload.isNewRecord
    ? "rgba(247, 198, 49, 0.58)"
    : "rgba(38, 194, 163, 0.45)";
  ctx.lineWidth = 2.5;
  strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.restore();

  // Top bar: avatar + username left, Mode / New Record right
  drawPlayerAvatarBadge(
    ctx,
    cardX + 42,
    cardY + 36,
    66,
    avatarImg,
    payload.playerName,
    accentHex,
    sansFont
  );

  ctx.save();
  ctx.direction = "ltr";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 28px ${sansFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(payload.playerName, cardX + 126, cardY + 42, cardW - 440);

  ctx.direction = language === "ar" ? "rtl" : "ltr";
  ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
  ctx.font = `600 18px ${sansFont}`;
  ctx.textAlign = "left";
  ctx.fillText(`${titleText} · ${modeLabel}`, cardX + 126, cardY + 76, cardW - 440);

  if (payload.isNewRecord) {
    const badgeW = 228;
    const badgeH = 44;
    const bx = cardX + cardW - 42 - badgeW;
    const by = cardY + 46;
    ctx.fillStyle = "rgba(247, 198, 49, 0.18)";
    fillRoundedRect(ctx, bx, by, badgeW, badgeH, 12);
    ctx.strokeStyle = "rgba(247, 198, 49, 0.75)";
    ctx.lineWidth = 1.8;
    strokeRoundedRect(ctx, bx, by, badgeW, badgeH, 12);

    ctx.direction = language === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = "#FDE68A";
    ctx.font = `800 19px ${sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `★ ${translate(language, "shareCard.rushNewRecord")}`,
      bx + badgeW / 2,
      by + badgeH / 2 + 1
    );
  }
  ctx.restore();

  // Giant Hero Score Center
  const centerY = isSquare ? cardY + 340 : cardY + 235;
  ctx.save();
  ctx.direction = language === "ar" ? "rtl" : "ltr";
  ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
  ctx.font = `700 24px ${sansFont}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(translate(language, "shareCard.rushScore"), w / 2, centerY - 96);

  ctx.direction = "ltr";
  ctx.fillStyle = "#A7E16C";
  ctx.shadowColor = "rgba(129, 182, 76, 0.35)";
  ctx.shadowBlur = 24;
  ctx.font = `900 ${isSquare ? 154 : 132}px ${monoFont}`;
  ctx.fillText(String(payload.score), w / 2, centerY);
  ctx.restore();

  // Bottom 2 stat tiles (Best Streak + Personal Best)
  const statsY = isSquare ? cardY + cardH - 224 : cardY + cardH - 134;
  const statsH = isSquare ? 158 : 100;
  const tileGap = 24;
  const tileW = (cardW - 84 - tileGap) / 2;

  const tiles = [
    {
      label: translate(language, "shareCard.rushBestStreak"),
      value: String(payload.bestStreak),
      color: "#5EEAD4",
    },
    {
      label: translate(language, "shareCard.rushPersonalBest"),
      value: String(payload.personalBest),
      color: "#F7C631",
    },
  ];

  tiles.forEach((tile, idx) => {
    const tx = cardX + 42 + idx * (tileW + tileGap);
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
    fillRoundedRect(ctx, tx, statsY, tileW, statsH, 18);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
    ctx.lineWidth = 1.5;
    strokeRoundedRect(ctx, tx, statsY, tileW, statsH, 18);

    ctx.direction = language === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
    ctx.font = `700 ${isSquare ? 21 : 17}px ${sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tile.label, tx + tileW / 2, statsY + statsH * 0.30);

    ctx.direction = "ltr";
    ctx.fillStyle = tile.color;
    ctx.font = `900 ${isSquare ? 48 : 36}px ${monoFont}`;
    ctx.fillText(tile.value, tx + tileW / 2, statsY + statsH * 0.68);
    ctx.restore();
  });

  drawMirqabWatermark(ctx, w / 2, h - 28, watermark, "center", sansFont);
}

async function renderWeeklyProgressCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isSquare: boolean,
  payload: WeeklyProgressSharePayload,
  language: AppLanguage,
  sansFont: string,
  monoFont: string
) {
  drawBackdrop(ctx, w, h, "#23534A", "#0D1514");
  const avatarImg = await getAvatarImageSafe(payload.avatarUrl);
  const watermark = translate(language, "shareCard.watermark");

  const pad = isSquare ? 60 : 48;
  const cardX = pad;
  const cardY = isSquare ? 60 : 42;
  const cardW = w - pad * 2;
  const cardH = h - (isSquare ? 148 : 112);

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 32;
  ctx.fillStyle = "rgba(15, 20, 19, 0.92)";
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.strokeStyle = "rgba(38, 194, 163, 0.42)";
  ctx.lineWidth = 2;
  strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.restore();

  // Header: Avatar + Player Name + Title
  drawPlayerAvatarBadge(
    ctx,
    cardX + 36,
    cardY + 30,
    62,
    avatarImg,
    payload.playerName,
    "#81B64C",
    sansFont
  );

  ctx.save();
  ctx.direction = "ltr";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 26px ${sansFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(payload.playerName, cardX + 116, cardY + 34, cardW - 360);

  ctx.direction = language === "ar" ? "rtl" : "ltr";
  ctx.fillStyle = "#5EEAD4";
  ctx.font = `700 18px ${sansFont}`;
  ctx.fillText(
    `${translate(language, "shareCard.radarTitle")} · ${translate(language, "shareCard.radarSubtitle")}`,
    cardX + 116,
    cardY + 66,
    cardW - 160
  );
  ctx.restore();

  // 4 Top KPI Tiles
  const deltaStr =
    payload.puzzleRatingDelta === null
      ? null
      : payload.puzzleRatingDelta > 0
        ? `+${payload.puzzleRatingDelta}`
        : `${payload.puzzleRatingDelta}`;

  const kpis = [
    {
      label: translate(language, "progress.kpi.puzzleRating"),
      value: String(payload.puzzleRating),
      sub: deltaStr,
      color: "#26C2A3",
    },
    {
      label: translate(language, "progress.kpi.accuracy"),
      value:
        payload.overallAccuracyPct !== null ? `${payload.overallAccuracyPct}%` : "—",
      sub: null,
      color: "#81B64C",
    },
    {
      label: translate(language, "progress.kpi.streak"),
      value: `${payload.dailyStreak}d`,
      sub: null,
      color: "#F59E0B",
    },
    {
      label: "XP",
      value: String(payload.totalXp),
      sub: null,
      color: "#FCD34D",
    },
  ];

  const kpiY = cardY + 122;
  const cols = isSquare ? 2 : 4;
  const kpiGap = 16;
  const kpiTileW = (cardW - 72 - kpiGap * (cols - 1)) / cols;
  const kpiTileH = isSquare ? 148 : 132;

  kpis.forEach((kpi, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = cardX + 36 + col * (kpiTileW + kpiGap);
    const ty = kpiY + row * (kpiTileH + kpiGap);

    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
    fillRoundedRect(ctx, tx, ty, kpiTileW, kpiTileH, 16);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.5;
    strokeRoundedRect(ctx, tx, ty, kpiTileW, kpiTileH, 16);

    ctx.direction = language === "ar" ? "rtl" : "ltr";
    ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
    ctx.font = `600 16px ${sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kpi.label, tx + kpiTileW / 2, ty + 34, kpiTileW - 20);

    ctx.direction = "ltr";
    ctx.fillStyle = kpi.color;
    ctx.font = `900 ${isSquare ? 42 : 36}px ${monoFont}`;
    ctx.fillText(kpi.value, tx + kpiTileW / 2, ty + kpiTileH * 0.62);

    if (kpi.sub) {
      ctx.fillStyle =
        (payload.puzzleRatingDelta ?? 0) >= 0 ? "#A7E16C" : "#FF7769";
      ctx.font = `700 16px ${monoFont}`;
      ctx.fillText(kpi.sub, tx + kpiTileW / 2, ty + kpiTileH - 20);
    }
    ctx.restore();
  });

  // Phase Breakdown Section (Opening / Middlegame / Endgame)
  const phasesY = isSquare ? kpiY + kpiTileH * 2 + 46 : kpiY + kpiTileH + 30;
  const phasesH = cardY + cardH - phasesY - 28;
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
  fillRoundedRect(ctx, cardX + 36, phasesY, cardW - 72, phasesH, 18);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1.5;
  strokeRoundedRect(ctx, cardX + 36, phasesY, cardW - 72, phasesH, 18);

  const phases = [
    {
      label: translate(language, "progress.axis.opening"),
      score: payload.openingScore,
      color: "#81B64C",
    },
    {
      label: translate(language, "progress.axis.middlegame"),
      score: payload.middlegameScore,
      color: "#26C2A3",
    },
    {
      label: translate(language, "progress.axis.endgame"),
      score: payload.endgameScore,
      color: "#8B95F6",
    },
  ];

  const barRowH = phasesH / 3;
  phases.forEach((p, idx) => {
    const ry = phasesY + idx * barRowH + barRowH / 2;
    const innerX = cardX + 64;
    const innerW = cardW - 128;
    const pct = p.score !== null ? Math.max(0, Math.min(100, p.score)) : 0;

    const isAr = language === "ar";
    ctx.direction = isAr ? "rtl" : "ltr";
    ctx.fillStyle = "#E2E8F0";
    ctx.font = `700 ${isSquare ? 21 : 17}px ${sansFont}`;
    ctx.textAlign = isAr ? "right" : "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      p.label,
      isAr ? innerX + innerW : innerX,
      ry - (isSquare ? 14 : 11)
    );

    ctx.direction = "ltr";
    ctx.fillStyle = p.color;
    ctx.font = `800 ${isSquare ? 21 : 18}px ${monoFont}`;
    ctx.textAlign = isAr ? "left" : "right";
    ctx.fillText(
      p.score !== null ? `${pct}%` : "—",
      isAr ? innerX : innerX + innerW,
      ry - (isSquare ? 14 : 11)
    );

    // Track
    const barY = ry + (isSquare ? 12 : 9);
    const barH = isSquare ? 12 : 10;
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    fillRoundedRect(ctx, innerX, barY, innerW, barH, barH / 2);

    if (p.score !== null && pct > 0) {
      ctx.fillStyle = p.color;
      fillRoundedRect(
        ctx,
        innerX,
        barY,
        Math.max(barH, (innerW * pct) / 100),
        barH,
        barH / 2
      );
    }
  });
  ctx.restore();

  drawMirqabWatermark(ctx, w / 2, h - 26, watermark, "center", sansFont);
}

export async function renderShareCardToCanvas(
  payload: ShareCardPayload,
  options: {
    aspectRatio: ShareCardAspectRatio;
    language: AppLanguage;
  }
): Promise<HTMLCanvasElement> {
  if (typeof document === "undefined") {
    throw new Error("Canvas rendering requires a browser document.");
  }
  if (document.fonts && "ready" in document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with fallback system fonts if font readiness rejects
    }
  }

  const { width, height } = getShareCardDimensions(options.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }

  const sansFont =
    options.language === "ar"
      ? '"IBM Plex Sans Arabic", "Inter", system-ui, sans-serif'
      : '"Inter", "IBM Plex Sans Arabic", system-ui, sans-serif';
  const monoFont = '"DM Mono", ui-monospace, SFMono-Regular, monospace';
  const isSquare = options.aspectRatio === "1:1";

  if (payload.template === "move") {
    await renderMoveSpotlightCard(
      ctx,
      width,
      height,
      isSquare,
      payload,
      options.language,
      sansFont,
      monoFont
    );
  } else if (payload.template === "puzzle_rush") {
    await renderPuzzleRushCard(
      ctx,
      width,
      height,
      isSquare,
      payload,
      options.language,
      sansFont,
      monoFont
    );
  } else {
    await renderWeeklyProgressCard(
      ctx,
      width,
      height,
      isSquare,
      payload,
      options.language,
      sansFont,
      monoFont
    );
  }

  return canvas;
}

export async function generateShareCardPng(
  payload: ShareCardPayload,
  options: {
    aspectRatio: ShareCardAspectRatio;
    language: AppLanguage;
  }
): Promise<{ blob: Blob; file: File; dataUrl: string }> {
  const canvas = await renderShareCardToCanvas(payload, options);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Canvas toBlob returned null."));
      },
      "image/png",
      1
    );
  });

  const dataUrl = canvas.toDataURL("image/png");
  const suffix =
    payload.template === "move"
      ? "move"
      : payload.template === "puzzle_rush"
        ? "rush"
        : "radar";
  const file = new File([blob], `mirqab-${suffix}-${options.aspectRatio.replace(":", "x")}.png`, {
    type: "image/png",
  });
  return { blob, file, dataUrl };
}
