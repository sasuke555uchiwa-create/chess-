import { Chess } from "chess.js";
import type {
  AppLanguage,
  LearningCourseProgress,
  LearningNodeStat,
} from "@shared/chess";

export interface LocalizedCopy {
  en: string;
  fr: string;
  ar: string;
}

export function getLocalizedCopy(
  copy: LocalizedCopy,
  lang: AppLanguage
): string {
  return copy[lang] || copy.en;
}

const LEARNING_STORAGE_KEY = "mirqab_learning_progress_v1";

export function getTodayDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createEmptyCourseProgress(
  courseId: string
): LearningCourseProgress {
  return {
    courseId,
    streak: 0,
    lastPracticedDate: "",
    xp: 0,
    completedNodes: [],
    nodeStats: {},
    updatedAt: new Date().toISOString(),
  };
}

export function computeLearningMasteryUpdate(
  current: LearningCourseProgress,
  nodeId: string,
  cleanSolve: boolean,
  now = new Date()
): LearningCourseProgress {
  const today = getTodayDateKey(now);
  const yesterday = getTodayDateKey(
    new Date(now.getTime() - 24 * 60 * 60 * 1000)
  );

  let nextStreak = current.streak || 0;
  if (current.lastPracticedDate === today) {
    nextStreak = Math.max(1, nextStreak);
  } else if (current.lastPracticedDate === yesterday) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  const prevStat: LearningNodeStat = current.nodeStats[nodeId] ?? {
    attempts: 0,
    successes: 0,
    mastery: 0,
    nextReviewAt: now.toISOString(),
  };

  const attempts = prevStat.attempts + 1;
  const successes = cleanSolve ? prevStat.successes + 1 : prevStat.successes;
  const nextMastery = cleanSolve
    ? Math.min(100, Math.max(35, prevStat.mastery + 35))
    : Math.max(10, prevStat.mastery - 10);

  const daysAhead = cleanSolve ? (nextMastery >= 90 ? 7 : 3) : 1;
  const nextReviewAt = new Date(
    now.getTime() + daysAhead * 24 * 60 * 60 * 1000
  ).toISOString();

  const nextCompleted =
    cleanSolve && !current.completedNodes.includes(nodeId)
      ? [...current.completedNodes, nodeId].slice(0, 200)
      : current.completedNodes;

  const nextNodeStats: Record<string, LearningNodeStat> = {
    ...current.nodeStats,
    [nodeId]: {
      attempts,
      successes,
      mastery: nextMastery,
      nextReviewAt,
    },
  };

  return {
    courseId: current.courseId,
    streak: nextStreak,
    lastPracticedDate: today,
    xp: (current.xp || 0) + (cleanSolve ? 20 : 5),
    completedNodes: nextCompleted,
    nodeStats: nextNodeStats,
    updatedAt: now.toISOString(),
  };
}

export function loadAllLearningProgress(): Record<
  string,
  LearningCourseProgress
> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(LEARNING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LearningCourseProgress>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAllLearningProgress(
  map: Record<string, LearningCourseProgress>
): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

const EVAL_PIECE_VALS: Record<string, number> = {
  p: 1,
  n: 3.1,
  b: 3.25,
  r: 5,
  q: 9,
  k: 0,
};

const CENTER_SQ = new Set(["d4", "e4", "d5", "e5"]);
const EXTENDED_CENTER_SQ = new Set([
  "c3",
  "d3",
  "e3",
  "f3",
  "c4",
  "f4",
  "c5",
  "f5",
  "c6",
  "d6",
  "e6",
  "f6",
]);

/**
 * Fast deterministic position evaluation in pawns from White's perspective
 * for instant feedback during opening & endgame drills.
 */
export function estimatePositionEvalPawns(fen: string): number {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      return chess.turn() === "w" ? -10 : 10;
    }
    if (chess.isDraw()) return 0;

    let score = 0;
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = grid[r][c];
        if (!p) continue;
        const sign = p.color === "w" ? 1 : -1;
        let val = EVAL_PIECE_VALS[p.type] ?? 0;

        // Subtle positional bonuses for pawns & minor pieces
        const rankFromOwn = p.color === "w" ? 7 - r : r;
        if (p.type === "p") {
          if (CENTER_SQ.has(p.square)) val += 0.28;
          else if (EXTENDED_CENTER_SQ.has(p.square)) val += 0.08;
          val += Math.max(0, rankFromOwn - 2) * 0.06;
        } else if (p.type === "n" || p.type === "b") {
          if (CENTER_SQ.has(p.square)) val += 0.3;
          else if (EXTENDED_CENTER_SQ.has(p.square)) val += 0.14;
          if (rankFromOwn === 0) val -= 0.12;
        } else if (p.type === "k") {
          if (
            p.square === "g1" ||
            p.square === "c1" ||
            p.square === "g8" ||
            p.square === "c8"
          ) {
            val += 0.32;
          }
        }
        score += sign * val;
      }
    }

    // Mobility signal (small)
    const mobility = chess.moves().length;
    score += (chess.turn() === "w" ? 1 : -1) * Math.min(0.6, mobility * 0.012);

    return Math.round(score * 100) / 100;
  } catch {
    return 0;
  }
}

export function formatEvalPawns(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Math.abs(rounded) < 0.01) return "0.00";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}`;
}
