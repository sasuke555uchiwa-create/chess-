import type { AnalyzedMove, GameReviewResult, TacticalPuzzle } from "@shared/chess";
import { evalToWinProbability } from "./chessEngine";

const PUZZLES_STORAGE_KEY = "mirqab_chess_puzzles_v1";
export const MAX_LOCAL_PUZZLES = 200;

function fnvHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

export function computePuzzleId(
  fenBefore: string,
  bestMoveUci: string,
  playedSan: string
): string {
  return `pz_${fnvHashHex(`${fenBefore}|${bestMoveUci}|${playedSan}`)}`;
}

function computePlayerWinDropAndCpSwing(move: AnalyzedMove): {
  winDrop: number;
  cpSwing: number;
} {
  const whiteWinBefore = evalToWinProbability(move.evalBefore);
  const whiteWinAfter = evalToWinProbability(move.evalAfter);
  const playerWinBefore =
    move.color === "w" ? whiteWinBefore : 100 - whiteWinBefore;
  const playerWinAfter =
    move.color === "w" ? whiteWinAfter : 100 - whiteWinAfter;
  const winDrop = Math.max(0, playerWinBefore - playerWinAfter);

  const cpBefore = move.color === "w" ? move.evalBefore.cp : -move.evalBefore.cp;
  const cpAfter = move.color === "w" ? move.evalAfter.cp : -move.evalAfter.cp;
  const cpSwing = Math.max(0, cpBefore - cpAfter);

  return { winDrop, cpSwing };
}

export function extractTacticalPuzzles(
  review: GameReviewResult,
  maxPuzzles = 5
): TacticalPuzzle[] {
  if (!review || !Array.isArray(review.moves) || maxPuzzles <= 0) return [];

  const gameTitle = `${review.white.name || "الأبيض"} × ${review.black.name || "الأسود"}`.slice(
    0,
    240
  );
  const createdAt = review.analyzedAt || new Date().toISOString();

  interface Candidate {
    puzzle: TacticalPuzzle;
    winDrop: number;
  }

  const candidates: Candidate[] = [];
  const seenIds = new Set<string>();

  for (const move of review.moves) {
    if (move.classification !== "blunder" && move.classification !== "miss") {
      continue;
    }
    if (!move.bestMoveUci || !move.bestMoveSan) continue;
    if (move.bestMoveUci.length < 4 || move.bestMoveUci === move.uci) continue;
    if (!move.fenBefore || move.fenBefore.length < 10) continue;

    const { winDrop, cpSwing } = computePlayerWinDropAndCpSwing(move);
    const hasClearSwing = winDrop >= 12 || cpSwing >= 150;
    if (!hasClearSwing) continue;

    const evalSwing = Math.min(
      10000,
      Math.max(0, Math.round(cpSwing > 0 ? cpSwing : winDrop * 10))
    );
    const id = computePuzzleId(move.fenBefore, move.bestMoveUci, move.san);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    candidates.push({
      winDrop,
      puzzle: {
        id,
        fenBefore: move.fenBefore.slice(0, 120),
        bestMoveUci: move.bestMoveUci.slice(0, 10),
        bestMoveSan: move.bestMoveSan.slice(0, 24),
        playedSan: move.san.slice(0, 24),
        classification: move.classification,
        evalSwing,
        gameTitle,
        createdAt: createdAt.slice(0, 64),
        attempts: 0,
        solved: false,
        nextReviewAt: createdAt.slice(0, 64),
        ply: move.ply,
        color: move.color,
      },
    });
  }

  candidates.sort((a, b) => {
    if (Math.abs(b.winDrop - a.winDrop) > 1) return b.winDrop - a.winDrop;
    return b.puzzle.evalSwing - a.puzzle.evalSwing;
  });

  return candidates.slice(0, maxPuzzles).map((c) => c.puzzle);
}

export function mergeExtractedPuzzles(
  existing: TacticalPuzzle[],
  incoming: TacticalPuzzle[],
  maxTotal = MAX_LOCAL_PUZZLES
): TacticalPuzzle[] {
  const byId = new Map<string, TacticalPuzzle>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const next of incoming) {
    if (!byId.has(next.id)) {
      byId.set(next.id, next);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxTotal);
}

export function loadLocalPuzzles(): TacticalPuzzle[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(PUZZLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TacticalPuzzle[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPuzzles(
  incoming: TacticalPuzzle[]
): { puzzles: TacticalPuzzle[]; addedCount: number } {
  const existing = loadLocalPuzzles();
  const existingIds = new Set(existing.map((p) => p.id));
  const addedCount = incoming.filter((p) => !existingIds.has(p.id)).length;
  const merged = mergeExtractedPuzzles(existing, incoming);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(PUZZLES_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota errors
    }
  }
  return { puzzles: merged, addedCount };
}
