import type {
  PuzzleRatingPoint,
  PuzzleRushMode,
  PuzzleRushStats,
  PuzzleThemeStat,
  UnifiedPuzzle,
} from "@shared/chess";
import { SEED_PUZZLES } from "../data/seedPuzzles";

export const RUSH_BLITZ_SECONDS = 180;
export const RUSH_MAX_STRIKES = 3;
export const PUZZLE_RUSH_STORAGE_KEY = "mirqab_puzzle_rush_stats_v1";
export const PUZZLE_RUSH_CACHE_STORAGE_KEY = "mirqab_puzzle_live_cache_v1";
const MAX_CACHED_LIVE_PUZZLES = 120;

export interface RushRatingBand {
  min: number;
  max: number;
}

export interface RushRunHistoryItem {
  puzzle: UnifiedPuzzle;
  solved: boolean;
  playedSan?: string | null;
  solutionSanTokens: string[];
  streakAtAttempt: number;
}

/**
 * Progressive rating escalation based on current Puzzle Rush streak:
 * - Streak 0–3:  800–1150
 * - Streak 4–7:  1150–1450
 * - Streak 8–12: 1450–1750
 * - Streak 13+:  1750+
 */
export function getRushRatingBand(streak: number): RushRatingBand {
  if (streak <= 3) return { min: 800, max: 1150 };
  if (streak <= 7) return { min: 1150, max: 1450 };
  if (streak <= 12) return { min: 1450, max: 1750 };
  return { min: 1750, max: 3200 };
}

export function formatRushTimer(secondsRemaining: number): string {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function createDefaultPuzzleRushStats(): PuzzleRushStats {
  return {
    bestBlitz3: 0,
    bestSurvival: 0,
    totalRuns: 0,
    updatedAt: new Date(0).toISOString(),
  };
}

export function sanitizePuzzleRushStats(
  raw: Partial<PuzzleRushStats> | null | undefined
): PuzzleRushStats {
  if (!raw || typeof raw !== "object") {
    return createDefaultPuzzleRushStats();
  }

  const clampScore = (val: unknown): number => {
    if (typeof val !== "number" || !Number.isFinite(val)) return 0;
    return Math.max(0, Math.min(500, Math.round(val)));
  };

  const clampRuns = (val: unknown): number => {
    if (typeof val !== "number" || !Number.isFinite(val)) return 0;
    return Math.max(0, Math.min(1_000_000, Math.round(val)));
  };

  const updatedAt =
    typeof raw.updatedAt === "string" && raw.updatedAt.trim().length > 0
      ? raw.updatedAt.slice(0, 64)
      : new Date().toISOString();

  const sanitizeRatingHistory = (
    val: unknown
  ): PuzzleRatingPoint[] | undefined => {
    if (!Array.isArray(val) || val.length === 0) return undefined;
    const out: PuzzleRatingPoint[] = [];
    for (const item of val) {
      if (!item || typeof item !== "object") continue;
      const p = item as Partial<PuzzleRatingPoint>;
      if (typeof p.date !== "string" || !p.date.trim()) continue;
      if (typeof p.rating !== "number" || !Number.isFinite(p.rating)) continue;
      const point: PuzzleRatingPoint = {
        date: p.date.trim().slice(0, 64),
        rating: Math.max(600, Math.min(3200, Math.round(p.rating))),
      };
      if (typeof p.delta === "number" && Number.isFinite(p.delta)) {
        point.delta = Math.max(-200, Math.min(200, Math.round(p.delta)));
      }
      if (typeof p.theme === "string" && p.theme.trim()) {
        point.theme = p.theme.trim().slice(0, 48);
      }
      out.push(point);
    }
    return out.length > 0 ? out.slice(-100) : undefined;
  };

  const sanitizeThemeStats = (
    val: unknown
  ): Record<string, PuzzleThemeStat> | undefined => {
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined;
    const out: Record<string, PuzzleThemeStat> = {};
    const entries = Object.entries(val as Record<string, unknown>).slice(0, 40);
    for (const [key, rawStat] of entries) {
      if (!/^[a-zA-Z0-9_-]{1,48}$/.test(key)) continue;
      if (!rawStat || typeof rawStat !== "object") continue;
      const s = rawStat as Partial<PuzzleThemeStat>;
      const attempts =
        typeof s.attempts === "number" && Number.isFinite(s.attempts)
          ? Math.max(0, Math.min(100_000, Math.round(s.attempts)))
          : 0;
      const solved =
        typeof s.solved === "number" && Number.isFinite(s.solved)
          ? Math.max(0, Math.min(attempts, Math.round(s.solved)))
          : 0;
      if (attempts > 0) {
        out[key] = { attempts, solved };
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };

  const ratingHistory = sanitizeRatingHistory(raw.ratingHistory);
  const themeStats = sanitizeThemeStats(raw.themeStats);

  return {
    bestBlitz3: clampScore(raw.bestBlitz3),
    bestSurvival: clampScore(raw.bestSurvival),
    totalRuns: clampRuns(raw.totalRuns),
    ...(ratingHistory ? { ratingHistory } : {}),
    ...(themeStats ? { themeStats } : {}),
    updatedAt,
  };
}

export function loadLocalPuzzleRushStats(): PuzzleRushStats {
  if (typeof localStorage === "undefined") {
    return createDefaultPuzzleRushStats();
  }
  try {
    const raw = localStorage.getItem(PUZZLE_RUSH_STORAGE_KEY);
    if (!raw) return createDefaultPuzzleRushStats();
    return sanitizePuzzleRushStats(JSON.parse(raw) as Partial<PuzzleRushStats>);
  } catch {
    return createDefaultPuzzleRushStats();
  }
}

export function saveLocalPuzzleRushStats(
  stats: PuzzleRushStats
): PuzzleRushStats {
  const clean = sanitizePuzzleRushStats(stats);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(PUZZLE_RUSH_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function mergePuzzleRushStats(
  local: PuzzleRushStats,
  cloud: PuzzleRushStats | null
): PuzzleRushStats {
  const a = sanitizePuzzleRushStats(local);
  if (!cloud) return a;
  const b = sanitizePuzzleRushStats(cloud);

  const aTime = Date.parse(a.updatedAt) || 0;
  const bTime = Date.parse(b.updatedAt) || 0;

  const combinedHistoryMap = new Map<string, PuzzleRatingPoint>();
  for (const pt of [...(b.ratingHistory ?? []), ...(a.ratingHistory ?? [])]) {
    combinedHistoryMap.set(`${pt.date}|${pt.rating}|${pt.theme ?? ""}`, pt);
  }
  const mergedHistory = Array.from(combinedHistoryMap.values())
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(-100);

  const mergedThemes: Record<string, PuzzleThemeStat> = {};
  const themeKeys = new Set([
    ...Object.keys(b.themeStats ?? {}),
    ...Object.keys(a.themeStats ?? {}),
  ]);
  for (const key of Array.from(themeKeys).slice(0, 40)) {
    const sa = a.themeStats?.[key];
    const sb = b.themeStats?.[key];
    const attempts = Math.max(sa?.attempts ?? 0, sb?.attempts ?? 0);
    const solved = Math.min(attempts, Math.max(sa?.solved ?? 0, sb?.solved ?? 0));
    if (attempts > 0) {
      mergedThemes[key] = { attempts, solved };
    }
  }

  return {
    bestBlitz3: Math.max(a.bestBlitz3, b.bestBlitz3),
    bestSurvival: Math.max(a.bestSurvival, b.bestSurvival),
    totalRuns: Math.max(a.totalRuns, b.totalRuns),
    ...(mergedHistory.length > 0 ? { ratingHistory: mergedHistory } : {}),
    ...(Object.keys(mergedThemes).length > 0 ? { themeStats: mergedThemes } : {}),
    updatedAt: new Date(Math.max(aTime, bTime, Date.now())).toISOString(),
  };
}

export function applyRushRunResult(
  current: PuzzleRushStats,
  mode: PuzzleRushMode,
  score: number
): { nextStats: PuzzleRushStats; isNewRecord: boolean } {
  const cleanCurrent = sanitizePuzzleRushStats(current);
  const safeScore = Math.max(0, Math.min(500, Math.round(score)));
  const prevBest =
    mode === "blitz3" ? cleanCurrent.bestBlitz3 : cleanCurrent.bestSurvival;
  const isNewRecord = safeScore > 0 && safeScore > prevBest;

  const nextStats: PuzzleRushStats = {
    bestBlitz3:
      mode === "blitz3"
        ? Math.max(cleanCurrent.bestBlitz3, safeScore)
        : cleanCurrent.bestBlitz3,
    bestSurvival:
      mode === "survival"
        ? Math.max(cleanCurrent.bestSurvival, safeScore)
        : cleanCurrent.bestSurvival,
    totalRuns: Math.min(1_000_000, cleanCurrent.totalRuns + 1),
    ...(cleanCurrent.ratingHistory ? { ratingHistory: cleanCurrent.ratingHistory } : {}),
    ...(cleanCurrent.themeStats ? { themeStats: cleanCurrent.themeStats } : {}),
    updatedAt: new Date().toISOString(),
  };

  return { nextStats, isNewRecord };
}

function isValidUnifiedPuzzle(p: unknown): p is UnifiedPuzzle {
  if (!p || typeof p !== "object") return false;
  const candidate = p as Partial<UnifiedPuzzle>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.fen === "string" &&
    candidate.fen.length >= 10 &&
    Array.isArray(candidate.moves) &&
    candidate.moves.length >= 2 &&
    typeof candidate.rating === "number" &&
    Number.isFinite(candidate.rating)
  );
}

export function loadCachedLivePuzzles(): UnifiedPuzzle[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(PUZZLE_RUSH_CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidUnifiedPuzzle).slice(-MAX_CACHED_LIVE_PUZZLES);
  } catch {
    return [];
  }
}

export function cacheLivePuzzle(puzzle: UnifiedPuzzle | null | undefined): void {
  if (!puzzle || !isValidUnifiedPuzzle(puzzle) || puzzle.source === "seed") {
    return;
  }
  if (typeof localStorage === "undefined") return;
  try {
    const existing = loadCachedLivePuzzles();
    if (existing.some((item) => item.id === puzzle.id)) return;
    const next = [...existing, puzzle].slice(-MAX_CACHED_LIVE_PUZZLES);
    localStorage.setItem(PUZZLE_RUSH_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function buildZeroLatencyRushPool(
  extraPuzzles: readonly UnifiedPuzzle[] = []
): UnifiedPuzzle[] {
  const byId = new Map<string, UnifiedPuzzle>();
  const cachedLive = loadCachedLivePuzzles();

  for (const puzzle of cachedLive) {
    if (isValidUnifiedPuzzle(puzzle)) {
      byId.set(puzzle.id, puzzle);
    }
  }
  for (const puzzle of extraPuzzles) {
    if (isValidUnifiedPuzzle(puzzle)) {
      byId.set(puzzle.id, puzzle);
    }
  }
  for (const puzzle of SEED_PUZZLES) {
    if (!byId.has(puzzle.id) && isValidUnifiedPuzzle(puzzle)) {
      byId.set(puzzle.id, puzzle);
    }
  }

  return Array.from(byId.values());
}

export interface SelectNextRushPuzzleOptions {
  streak: number;
  usedIds: Set<string>;
  extraPuzzles?: readonly UnifiedPuzzle[];
  pool?: readonly UnifiedPuzzle[];
  lastPuzzleId?: string | null;
  rng?: () => number;
}

/**
 * Selects the next Puzzle Rush puzzle strictly synchronously (0ms, zero network waits)
 * matching the current streak's escalating rating band with smooth nearest-band fallback.
 */
export function selectNextRushPuzzle(
  options: SelectNextRushPuzzleOptions
): UnifiedPuzzle {
  const {
    streak,
    usedIds,
    extraPuzzles = [],
    pool: customPool,
    lastPuzzleId = null,
    rng = Math.random,
  } = options;

  const fullPool =
    customPool && customPool.length > 0
      ? customPool.filter(isValidUnifiedPuzzle)
      : buildZeroLatencyRushPool(extraPuzzles);

  const unseen = fullPool.filter((p) => !usedIds.has(p.id));
  const candidates =
    unseen.length > 0
      ? unseen
      : fullPool.length > 1 && lastPuzzleId
        ? fullPool.filter((p) => p.id !== lastPuzzleId)
        : fullPool;

  const band = getRushRatingBand(streak);
  const inBand = candidates.filter(
    (p) => p.rating >= band.min && p.rating <= band.max
  );

  if (inBand.length > 0) {
    // Prefer mixing live cached puzzles when available while keeping selection snappy & varied
    const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * inBand.length);
    return inBand[idx];
  }

  // Fallback: if streak >= 13 and all 1750+ puzzles are exhausted/absent, pick from highest available ratings;
  // otherwise pick from closest rating to band midpoint.
  const targetRating =
    streak >= 13 ? 1900 : Math.round((band.min + band.max) / 2);

  const sortedByProximity = [...candidates].sort((a, b) => {
    if (streak >= 13) {
      return b.rating - a.rating;
    }
    return Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating);
  });

  const topBucketSize = Math.min(8, sortedByProximity.length);
  const idx = Math.floor(
    Math.max(0, Math.min(0.999999, rng())) * topBucketSize
  );
  return sortedByProximity[idx] ?? SEED_PUZZLES[0];
}
