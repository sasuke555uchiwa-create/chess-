import { Chess, type PieceSymbol, type Square } from "chess.js";

export type PremovePromotionPiece = "q" | "r" | "b" | "n";

export interface QueuedPremove {
  from: Square;
  to: Square;
  promotion?: PremovePromotionPiece;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

function squareToIndices(sq: string): { file: number; rank: number } | null {
  if (sq.length !== 2) return null;
  const file = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rank = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  if (file < 0 || rank < 0) return null;
  return { file, rank };
}

function indicesToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${RANKS[rank]}` as Square;
}

function pushRayTargets(
  targets: Square[],
  startFile: number,
  startRank: number,
  dirs: readonly [number, number][]
): void {
  for (const [df, dr] of dirs) {
    let f = startFile + df;
    let r = startRank + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = indicesToSquare(f, r);
      if (sq) targets.push(sq);
      f += df;
      r += dr;
    }
  }
}

/**
 * Computes Chess.com-style pseudo-legal premove target squares for a player's
 * piece on `fromSquare` while it is the opponent's turn.
 *
 * Includes occupied squares (and sliding rays beyond blockers) so players can
 * queue recaptures, unblocking maneuvers, diagonal pawn captures onto currently
 * empty squares, and castling targets cleanly. Exact legality is strictly
 * checked once the opponent completes their move.
 */
export function getPseudoLegalPremoveTargets(
  fen: string,
  fromSquare: Square,
  playerColor: "w" | "b"
): Square[] {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }

  const piece = chess.get(fromSquare);
  if (!piece || piece.color !== playerColor) {
    return [];
  }

  const origin = squareToIndices(fromSquare);
  if (!origin) return [];

  const targets: Square[] = [];
  const { file, rank } = origin;
  const type: PieceSymbol = piece.type;

  if (type === "n") {
    const jumps: readonly [number, number][] = [
      [1, 2],
      [2, 1],
      [2, -1],
      [1, -2],
      [-1, -2],
      [-2, -1],
      [-2, 1],
      [-1, 2],
    ];
    for (const [df, dr] of jumps) {
      const sq = indicesToSquare(file + df, rank + dr);
      if (sq) targets.push(sq);
    }
    return targets;
  }

  if (type === "b") {
    pushRayTargets(targets, file, rank, [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]);
    return targets;
  }

  if (type === "r") {
    pushRayTargets(targets, file, rank, [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]);
    return targets;
  }

  if (type === "q") {
    pushRayTargets(targets, file, rank, [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]);
    return targets;
  }

  if (type === "k") {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const sq = indicesToSquare(file + df, rank + dr);
        if (sq) targets.push(sq);
      }
    }
    // Castling premove squares from home square
    if (playerColor === "w" && fromSquare === "e1") {
      targets.push("g1", "c1");
    } else if (playerColor === "b" && fromSquare === "e8") {
      targets.push("g8", "c8");
    }
    return targets;
  }

  if (type === "p") {
    const dir = playerColor === "w" ? 1 : -1;
    const startRank = playerColor === "w" ? 1 : 6;

    // 1-step forward + diagonal capture candidates
    for (const df of [-1, 0, 1]) {
      const sq = indicesToSquare(file + df, rank + dir);
      if (sq) targets.push(sq);
    }

    // 2-step advance from starting rank
    if (rank === startRank) {
      const doubleSq = indicesToSquare(file, rank + dir * 2);
      if (doubleSq) targets.push(doubleSq);
    }

    return targets;
  }

  return targets;
}

export function isPremovePromotionMove(
  fen: string,
  fromSquare: Square,
  toSquare: Square,
  playerColor: "w" | "b"
): boolean {
  try {
    const chess = new Chess(fen);
    const piece = chess.get(fromSquare);
    if (!piece || piece.color !== playerColor || piece.type !== "p") {
      return false;
    }
    const promoRank = playerColor === "w" ? "8" : "1";
    return toSquare[1] === promoRank;
  } catch {
    return false;
  }
}

export function tryValidateQueuedPremove(
  fenAfterBotMove: string,
  premove: QueuedPremove | null | undefined,
  playerColor: "w" | "b"
):
  | { legal: true; from: Square; to: Square; promotion?: PremovePromotionPiece }
  | { legal: false } {
  if (!premove) return { legal: false };
  try {
    const chess = new Chess(fenAfterBotMove);
    if (chess.isGameOver() || chess.turn() !== playerColor) {
      return { legal: false };
    }
    const legalMoves = chess.moves({
      square: premove.from,
      verbose: true,
    });
    const match = legalMoves.find((m) => m.to === premove.to);
    if (!match) {
      return { legal: false };
    }
    if (match.isPromotion()) {
      return {
        legal: true,
        from: premove.from,
        to: premove.to,
        promotion: premove.promotion ?? "q",
      };
    }
    return {
      legal: true,
      from: premove.from,
      to: premove.to,
    };
  } catch {
    return { legal: false };
  }
}
