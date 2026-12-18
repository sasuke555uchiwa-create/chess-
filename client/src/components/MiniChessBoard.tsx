import React, { memo, useMemo } from "react";
import { Chess } from "chess.js";
import {
  BOARD_THEMES,
  type BoardThemeKey,
  type PieceStyleKey,
} from "@/lib/preferences";
import { isLightSquare } from "@/lib/pgnUtils";
import { ChessPieceSvg } from "./ChessPieces";

export interface MiniBoardArrow {
  from: string;
  to: string;
  color: "green" | "red" | "amber";
}

export interface MiniBoardCropWindow {
  /** 0 = a-file, 7 = h-file */
  minFile: number;
  maxFile: number;
  /** 0 = rank 1, 7 = rank 8 */
  minRank: number;
  maxRank: number;
}

interface MiniChessBoardProps {
  fen: string;
  orientation?: "w" | "b";
  themeKey?: BoardThemeKey;
  pieceStyle?: PieceStyleKey;
  lastMove?: { from: string; to: string } | null;
  arrows?: MiniBoardArrow[];
  cropWindow?: MiniBoardCropWindow | null;
  className?: string;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

function squareToFileRank(sq: string): { file: number; rank: number } | null {
  if (!sq || sq.length < 2) return null;
  const file = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rank = Number(sq[1]) - 1;
  if (file < 0 || file > 7 || !Number.isInteger(rank) || rank < 0 || rank > 7) {
    return null;
  }
  return { file, rank };
}

/**
 * Computes a compact square crop window (default 4x4) centered around
 * a tactical move (`from` -> `to`) and nearby enemy king or pieces.
 */
export function computeCropWindowForMove(
  fen: string,
  from: string,
  to: string,
  size = 4
): MiniBoardCropWindow {
  const clampedSize = Math.max(3, Math.min(8, size));
  const f1 = squareToFileRank(from);
  const f2 = squareToFileRank(to);
  if (!f1 || !f2) {
    return { minFile: 2, maxFile: 5, minRank: 2, maxRank: 5 };
  }

  let minF = Math.min(f1.file, f2.file);
  let maxF = Math.max(f1.file, f2.file);
  let minR = Math.min(f1.rank, f2.rank);
  let maxR = Math.max(f1.rank, f2.rank);

  try {
    const chess = new Chess(fen);
    const opponent = chess.turn() === "w" ? "b" : "w";
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = grid[r][c];
        if (piece && piece.type === "k" && piece.color === opponent) {
          const kRank = 7 - r;
          const kFile = c;
          const nearEnough =
            Math.abs(kFile - f2.file) <= 2 && Math.abs(kRank - f2.rank) <= 2;
          if (nearEnough) {
            minF = Math.min(minF, kFile);
            maxF = Math.max(maxF, kFile);
            minR = Math.min(minR, kRank);
            maxR = Math.max(maxR, kRank);
          }
        }
      }
    }
  } catch {
    // ignore malformed FEN
  }

  const centerF = (minF + maxF) / 2;
  const centerR = (minR + maxR) / 2;
  let winMinF = Math.round(centerF - (clampedSize - 1) / 2);
  let winMinR = Math.round(centerR - (clampedSize - 1) / 2);

  if (winMinF < 0) winMinF = 0;
  if (winMinF + clampedSize > 8) winMinF = 8 - clampedSize;
  if (winMinR < 0) winMinR = 0;
  if (winMinR + clampedSize > 8) winMinR = 8 - clampedSize;

  return {
    minFile: winMinF,
    maxFile: winMinF + clampedSize - 1,
    minRank: winMinR,
    maxRank: winMinR + clampedSize - 1,
  };
}

const ARROW_COLORS: Record<MiniBoardArrow["color"], string> = {
  green: "#6BB644",
  red: "#EF4444",
  amber: "#F7C631",
};

export const MiniChessBoard = memo(function MiniChessBoard({
  fen,
  orientation = "w",
  themeKey = "wood",
  pieceStyle = "classic",
  lastMove = null,
  arrows = [],
  cropWindow = null,
  className = "",
}: MiniChessBoardProps) {
  const theme = BOARD_THEMES[themeKey] ?? BOARD_THEMES.wood;
  const arrowPrefix = useMemo(
    () => `mb_${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  const bounds = useMemo(() => {
    if (!cropWindow) {
      return { minFile: 0, maxFile: 7, minRank: 0, maxRank: 7 };
    }
    const minFile = Math.max(0, Math.min(7, cropWindow.minFile));
    const maxFile = Math.max(minFile, Math.min(7, cropWindow.maxFile));
    const minRank = Math.max(0, Math.min(7, cropWindow.minRank));
    const maxRank = Math.max(minRank, Math.min(7, cropWindow.maxRank));
    return { minFile, maxFile, minRank, maxRank };
  }, [cropWindow]);

  const fileOrder = useMemo(() => {
    const arr: number[] = [];
    if (orientation === "w") {
      for (let f = bounds.minFile; f <= bounds.maxFile; f++) arr.push(f);
    } else {
      for (let f = bounds.maxFile; f >= bounds.minFile; f--) arr.push(f);
    }
    return arr;
  }, [bounds.minFile, bounds.maxFile, orientation]);

  const rankOrder = useMemo(() => {
    const arr: number[] = [];
    if (orientation === "w") {
      for (let r = bounds.maxRank; r >= bounds.minRank; r--) arr.push(r);
    } else {
      for (let r = bounds.minRank; r <= bounds.maxRank; r++) arr.push(r);
    }
    return arr;
  }, [bounds.minRank, bounds.maxRank, orientation]);

  const cols = fileOrder.length;
  const rows = rankOrder.length;

  const pieceMap = useMemo(() => {
    const map = new Map<string, { type: "p" | "n" | "b" | "r" | "q" | "k"; color: "w" | "b" }>();
    try {
      const chess = new Chess(fen);
      const grid = chess.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = grid[r][c];
          if (p) {
            map.set(p.square, { type: p.type, color: p.color });
          }
        }
      }
    } catch {
      // ignore invalid fen
    }
    return map;
  }, [fen]);

  const toOverlayCoords = (sq: string): { x: number; y: number } | null => {
    const parsed = squareToFileRank(sq);
    if (!parsed) return null;
    const colIdx = fileOrder.indexOf(parsed.file);
    const rowIdx = rankOrder.indexOf(parsed.rank);
    if (colIdx < 0 || rowIdx < 0) {
      // Allow arrows entering/leaving the crop frame by projecting relative to bounds
      const relCol =
        orientation === "w"
          ? parsed.file - bounds.minFile
          : bounds.maxFile - parsed.file;
      const relRow =
        orientation === "w"
          ? bounds.maxRank - parsed.rank
          : parsed.rank - bounds.minRank;
      return { x: relCol * 100 + 50, y: relRow * 100 + 50 };
    }
    return { x: colIdx * 100 + 50, y: rowIdx * 100 + 50 };
  };

  return (
    <div
      dir="ltr"
      className={`relative aspect-square w-full overflow-hidden rounded-lg select-none pointer-events-none ${className}`}
      style={{
        backgroundColor: theme.frame,
        direction: "ltr",
      }}
      aria-hidden="true"
    >
      <div
        dir="ltr"
        className="grid w-full h-full"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          direction: "ltr",
        }}
      >
        {rankOrder.map((rankIdx) =>
          fileOrder.map((fileIdx) => {
            const sq = `${FILES[fileIdx]}${rankIdx + 1}`;
            const light = isLightSquare(sq);
            const isHighlighted =
              lastMove && (lastMove.from === sq || lastMove.to === sq);
            const bg = isHighlighted
              ? light
                ? theme.highlightLight
                : theme.highlightDark
              : light
                ? theme.light
                : theme.dark;
            const piece = pieceMap.get(sq);

            return (
              <div
                key={sq}
                className="relative flex items-center justify-center"
                style={{ backgroundColor: bg }}
              >
                {piece && (
                  <div className="w-[88%] h-[88%]">
                    <ChessPieceSvg
                      type={piece.type}
                      color={piece.color}
                      styleKey={pieceStyle}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {arrows.length > 0 && (
        <svg
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            {(["green", "red", "amber"] as const).map((colorKey) => (
              <marker
                key={colorKey}
                id={`${arrowPrefix}_${colorKey}`}
                markerWidth="4.2"
                markerHeight="4.2"
                refX="2.4"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill={ARROW_COLORS[colorKey]} />
              </marker>
            ))}
          </defs>
          {arrows.map((arrow, idx) => {
            const p1 = toOverlayCoords(arrow.from);
            const p2 = toOverlayCoords(arrow.to);
            if (!p1 || !p2) return null;
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const shorten = Math.min(len * 0.28, 26);
            const endX = p2.x - (dx / len) * shorten;
            const endY = p2.y - (dy / len) * shorten;
            const strokeColor = ARROW_COLORS[arrow.color];

            return (
              <g key={`${arrow.from}-${arrow.to}-${arrow.color}-${idx}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#0C1410"
                  strokeWidth="21"
                  strokeLinecap="round"
                  strokeOpacity="0.3"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={strokeColor}
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeOpacity="0.94"
                  markerEnd={`url(#${arrowPrefix}_${arrow.color})`}
                />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
});
