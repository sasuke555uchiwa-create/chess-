import type {
  ActivityLogState,
  CoachOpeningStat,
  CoachPlayerProfile,
  GameReviewResult,
  LearningCourseProgress,
  PuzzleActivityState,
  PuzzleRatingPoint,
  PuzzleRushStats,
  PuzzleThemeStat,
  RepertoireCourseOverrides,
} from "@shared/chess";

export const ACTIVITY_LOG_STORAGE_KEY = "mirqab_activity_log_v1";
export const MAX_ACTIVITY_DAYS = 120;
export const HEATMAP_WEEKS = 12;
export const HEATMAP_DAYS = HEATMAP_WEEKS * 7; // 84 days

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createEmptyActivityLog(): ActivityLogState {
  return {
    days: {},
    updatedAt: new Date(0).toISOString(),
  };
}

export function sanitizeActivityLog(
  raw: Partial<ActivityLogState> | null | undefined
): ActivityLogState {
  if (!raw || typeof raw !== "object") {
    return createEmptyActivityLog();
  }

  const validEntries: Array<[string, number]> = [];
  if (raw.days && typeof raw.days === "object" && !Array.isArray(raw.days)) {
    for (const [key, val] of Object.entries(raw.days)) {
      if (!DATE_KEY_RE.test(key)) continue;
      if (typeof val !== "number" || !Number.isFinite(val)) continue;
      const clamped = Math.max(0, Math.min(500, Math.round(val)));
      if (clamped > 0) {
        validEntries.push([key, clamped]);
      }
    }
  }

  validEntries.sort((a, b) => a[0].localeCompare(b[0]));
  const capped = validEntries.slice(-MAX_ACTIVITY_DAYS);
  const days: Record<string, number> = {};
  for (const [key, count] of capped) {
    days[key] = count;
  }

  const updatedAt =
    typeof raw.updatedAt === "string" && raw.updatedAt.trim().length > 0
      ? raw.updatedAt.slice(0, 64)
      : new Date().toISOString();

  return { days, updatedAt };
}

export function loadLocalActivityLog(): ActivityLogState {
  if (typeof localStorage === "undefined") return createEmptyActivityLog();
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_STORAGE_KEY);
    if (!raw) return createEmptyActivityLog();
    return sanitizeActivityLog(JSON.parse(raw) as Partial<ActivityLogState>);
  } catch {
    return createEmptyActivityLog();
  }
}

export function saveLocalActivityLog(log: ActivityLogState): ActivityLogState {
  const clean = sanitizeActivityLog(log);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(ACTIVITY_LOG_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function mergeActivityLogs(
  local: ActivityLogState,
  cloud: ActivityLogState | null | undefined
): ActivityLogState {
  const a = sanitizeActivityLog(local);
  if (!cloud) return a;
  const b = sanitizeActivityLog(cloud);

  const keys = Array.from(
    new Set([...Object.keys(a.days), ...Object.keys(b.days)])
  )
    .sort((x, y) => x.localeCompare(y))
    .slice(-MAX_ACTIVITY_DAYS);

  const days: Record<string, number> = {};
  for (const key of keys) {
    const mergedCount = Math.min(500, Math.max(a.days[key] ?? 0, b.days[key] ?? 0));
    if (mergedCount > 0) {
      days[key] = mergedCount;
    }
  }

  const aTime = Date.parse(a.updatedAt) || 0;
  const bTime = Date.parse(b.updatedAt) || 0;
  return {
    days,
    updatedAt: new Date(Math.max(aTime, bTime)).toISOString(),
  };
}

export function incrementActivityDay(
  log: ActivityLogState,
  delta = 1,
  dateKey: string = formatUtcDateKey()
): ActivityLogState {
  const clean = sanitizeActivityLog(log);
  const safeDelta = Math.max(1, Math.min(50, Math.round(delta)));
  if (!DATE_KEY_RE.test(dateKey)) return clean;

  const nextDays: Record<string, number> = {
    ...clean.days,
    [dateKey]: Math.min(500, (clean.days[dateKey] ?? 0) + safeDelta),
  };

  return sanitizeActivityLog({
    days: nextDays,
    updatedAt: new Date().toISOString(),
  });
}

export function appendPuzzleRatingAndThemeStats(
  stats: PuzzleRushStats,
  params: {
    rating: number;
    delta: number;
    solved: boolean;
    themes?: string[];
    dateIso?: string;
  }
): PuzzleRushStats {
  const safeRating = Math.max(600, Math.min(3200, Math.round(params.rating)));
  const safeDelta = Math.max(-200, Math.min(200, Math.round(params.delta)));
  const dateIso = (params.dateIso || new Date().toISOString()).slice(0, 64);
  const primaryTheme = params.themes?.find(
    (th) => typeof th === "string" && /^[a-zA-Z0-9_-]{1,48}$/.test(th)
  );

  const nextPoint: PuzzleRatingPoint = {
    date: dateIso,
    rating: safeRating,
    delta: safeDelta,
    ...(primaryTheme ? { theme: primaryTheme } : {}),
  };

  const nextHistory = [...(stats.ratingHistory ?? []), nextPoint].slice(-100);

  const nextThemeStats: Record<string, PuzzleThemeStat> = {
    ...(stats.themeStats ?? {}),
  };
  if (params.themes && params.themes.length > 0) {
    const uniqueThemes = Array.from(
      new Set(
        params.themes.filter(
          (th): th is string =>
            typeof th === "string" && /^[a-zA-Z0-9_-]{1,48}$/.test(th)
        )
      )
    );
    for (const theme of uniqueThemes) {
      const existing = nextThemeStats[theme];
      if (!existing && Object.keys(nextThemeStats).length >= 40) {
        continue;
      }
      nextThemeStats[theme] = {
        attempts: Math.min(100_000, (existing?.attempts ?? 0) + 1),
        solved: Math.min(
          100_000,
          (existing?.solved ?? 0) + (params.solved ? 1 : 0)
        ),
      };
    }
  }

  return {
    ...stats,
    ratingHistory: nextHistory,
    ...(Object.keys(nextThemeStats).length > 0
      ? { themeStats: nextThemeStats }
      : {}),
    updatedAt: dateIso,
  };
}

export interface HeatmapCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function getHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

export function buildActivityHeatmap12Weeks(
  activityLog: ActivityLogState,
  today: Date = new Date()
): { cells: HeatmapCell[]; weeks: HeatmapCell[][]; totalActions: number } {
  const clean = sanitizeActivityLog(activityLog);
  const utcToday = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );

  const cells: HeatmapCell[] = [];
  let totalActions = 0;

  for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset--) {
    const d = new Date(utcToday.getTime() - offset * 86_400_000);
    const key = formatUtcDateKey(d);
    const count = clean.days[key] ?? 0;
    totalActions += count;
    cells.push({
      date: key,
      count,
      level: getHeatmapLevel(count),
    });
  }

  const weeks: HeatmapCell[][] = [];
  for (let w = 0; w < HEATMAP_WEEKS; w++) {
    weeks.push(cells.slice(w * 7, w * 7 + 7));
  }

  return { cells, weeks, totalActions };
}

export function computeDailyStreakFromActivity(
  activityLog: ActivityLogState,
  learningProgressMap: Record<string, LearningCourseProgress>,
  today: Date = new Date()
): number {
  const clean = sanitizeActivityLog(activityLog);
  const utcToday = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );

  let streakFromLog = 0;
  const todayKey = formatUtcDateKey(utcToday);
  const startOffset = (clean.days[todayKey] ?? 0) > 0 ? 0 : 1;

  for (let offset = startOffset; offset < MAX_ACTIVITY_DAYS; offset++) {
    const d = new Date(utcToday.getTime() - offset * 86_400_000);
    const key = formatUtcDateKey(d);
    if ((clean.days[key] ?? 0) > 0) {
      streakFromLog++;
    } else {
      break;
    }
  }

  let maxLearningStreak = 0;
  for (const p of Object.values(learningProgressMap || {})) {
    if (typeof p?.streak === "number" && Number.isFinite(p.streak)) {
      maxLearningStreak = Math.max(maxLearningStreak, Math.round(p.streak));
    }
  }

  return Math.max(streakFromLog, maxLearningStreak);
}

export type RadarAxisKey =
  | "opening"
  | "middlegame"
  | "endgame"
  | "tactics"
  | "consistency"
  | "openingMastery";

export interface RadarAxisDatum {
  key: RadarAxisKey;
  score: number | null;
  hasData: boolean;
}

export interface AccuracyTrendPoint {
  date: string;
  value: number;
  opponent: string;
  opening: string;
}

export interface PuzzleTrendPoint {
  date: string;
  value: number;
  delta: number | null;
  theme: string | null;
}

export interface WeakestOpeningItem {
  eco: string;
  openingName: string;
  color: "w" | "b";
  gamesCount: number;
  winRatePct: number;
  mappedCourseId: string | null;
}

export interface WeakestThemeItem {
  themeId: string;
  attempts: number;
  solved: number;
  accuracyPct: number;
}

export interface ProgressMetrics {
  puzzleRating: number;
  puzzleRatingDelta: number | null;
  dailyStreak: number;
  totalXp: number;
  overallAccuracyPct: number | null;
  rushBestBlitz3: number;
  rushBestSurvival: number;
  radarAxes: RadarAxisDatum[];
  hasAnyRadarData: boolean;
  accuracyTrend: AccuracyTrendPoint[];
  puzzleRatingTrend: PuzzleTrendPoint[];
  weakestOpenings: WeakestOpeningItem[];
  weakestThemes: WeakestThemeItem[];
  heatmapWeeks: HeatmapCell[][];
  heatmapTotalActions: number;
  gamesScope: "mine" | "all";
  hasLinkedAccounts: boolean;
  myGamesCount: number;
  allGamesCount: number;
}

/** Maps an ECO code or opening name to a curated Learn course ID when possible. */
export function matchOpeningToCourseId(
  eco: string,
  openingName: string
): string | null {
  const ecoClean = (eco || "").trim().toUpperCase();
  const nameLower = (openingName || "").trim().toLowerCase();

  if (nameLower.includes("sicilian") || /^B[2-9]\d$/.test(ecoClean)) {
    return "sicilian_defense";
  }
  if (
    nameLower.includes("caro-kann") ||
    nameLower.includes("caro kann") ||
    /^B1[0-9]$/.test(ecoClean)
  ) {
    return "caro_kann";
  }
  if (
    nameLower.includes("italian") ||
    nameLower.includes("giuoco") ||
    nameLower.includes("two knights") ||
    /^C5[0-9]$/.test(ecoClean)
  ) {
    return "italian_game";
  }
  if (
    nameLower.includes("queen's gambit") ||
    nameLower.includes("queens gambit") ||
    /^D0[6-9]$|^D[1-6]\d$/.test(ecoClean)
  ) {
    return "queens_gambit";
  }
  if (
    nameLower.includes("king's gambit") ||
    nameLower.includes("kings gambit") ||
    /^C3[0-9]$/.test(ecoClean)
  ) {
    return "kings_gambit";
  }

  return null;
}

function avgOrNull(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.max(0, Math.min(100, Math.round(sum / values.length)));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesPlayerHandle(playerName: string, handle: string): boolean {
  const cleanName = playerName.trim().toLowerCase();
  const cleanHandle = handle.trim().toLowerCase();
  if (!cleanName || !cleanHandle) return false;
  if (cleanName === cleanHandle) return true;
  // Token-safe boundary match so "ali" never matches "Salim", while still matching "GM ali" or "ali (1650)"
  const pattern = new RegExp(`(^|[^a-z0-9_-])${escapeRegExp(cleanHandle)}($|[^a-z0-9_-])`);
  return pattern.test(cleanName);
}

/** Returns "w" or "b" if the game unambiguously matches one of the user's linked usernames. */
export function matchGameUserSide(
  game: GameReviewResult,
  knownHandles: string[]
): "w" | "b" | null {
  const wName = game.white?.name || "";
  const bName = game.black?.name || "";
  const matchesWhite = knownHandles.some((h) => matchesPlayerHandle(wName, h));
  const matchesBlack = knownHandles.some((h) => matchesPlayerHandle(bName, h));
  if (matchesWhite && !matchesBlack) return "w";
  if (matchesBlack && !matchesWhite) return "b";
  return null;
}

function getGamePlayerSide(
  game: GameReviewResult,
  knownHandles: string[]
): { accuracy: number; opponent: string; opening: string; phase?: GameReviewResult["white"]["phaseAccuracy"] } {
  const side = matchGameUserSide(game, knownHandles);

  if (side === "b") {
    return {
      accuracy: game.black.accuracy,
      opponent: game.white.name || "White",
      opening: game.opening?.nameAr || "—",
      phase: game.black.phaseAccuracy,
    };
  }
  if (side === "w") {
    return {
      accuracy: game.white.accuracy,
      opponent: game.black.name || "Black",
      opening: game.opening?.nameAr || "—",
      phase: game.white.phaseAccuracy,
    };
  }

  const avg = (game.white.accuracy + game.black.accuracy) / 2;
  return {
    accuracy: avg,
    opponent: `${game.white.name || "White"} vs ${game.black.name || "Black"}`,
    opening: game.opening?.nameAr || "—",
    phase: {
      opening:
        game.white.phaseAccuracy?.opening != null &&
        game.black.phaseAccuracy?.opening != null
          ? (game.white.phaseAccuracy.opening + game.black.phaseAccuracy.opening) / 2
          : game.white.phaseAccuracy?.opening ?? game.black.phaseAccuracy?.opening ?? null,
      middlegame:
        game.white.phaseAccuracy?.middlegame != null &&
        game.black.phaseAccuracy?.middlegame != null
          ? (game.white.phaseAccuracy.middlegame + game.black.phaseAccuracy.middlegame) / 2
          : game.white.phaseAccuracy?.middlegame ?? game.black.phaseAccuracy?.middlegame ?? null,
      endgame:
        game.white.phaseAccuracy?.endgame != null &&
        game.black.phaseAccuracy?.endgame != null
          ? (game.white.phaseAccuracy.endgame + game.black.phaseAccuracy.endgame) / 2
          : game.white.phaseAccuracy?.endgame ?? game.black.phaseAccuracy?.endgame ?? null,
    },
  };
}

export interface ComputeProgressMetricsInput {
  coachProfile: CoachPlayerProfile | null;
  savedGames: GameReviewResult[];
  puzzleActivity: PuzzleActivityState;
  rushStats: PuzzleRushStats;
  learningProgressMap: Record<string, LearningCourseProgress>;
  repertoireOverrides: Record<string, RepertoireCourseOverrides>;
  activityLog: ActivityLogState;
  linkedHandles?: Array<string | null | undefined>;
  gamesScope?: "mine" | "all";
  today?: Date;
}

export function computeProgressMetrics(
  input: ComputeProgressMetricsInput
): ProgressMetrics {
  const {
    coachProfile,
    savedGames,
    puzzleActivity,
    rushStats,
    learningProgressMap,
    repertoireOverrides,
    activityLog,
    linkedHandles = [],
    gamesScope,
    today = new Date(),
  } = input;

  const knownHandles = Array.from(
    new Set(
      [
        coachProfile?.lichessUsername,
        coachProfile?.chessComUsername,
        ...linkedHandles,
      ]
        .filter((h): h is string => typeof h === "string" && h.trim().length > 0)
        .map((h) => h.trim().toLowerCase())
    )
  );
  const hasLinkedAccounts = knownHandles.length > 0;

  const allValidGames = (savedGames || [])
    .filter(
      (g) =>
        g &&
        typeof g.white?.accuracy === "number" &&
        Number.isFinite(g.white.accuracy) &&
        typeof g.black?.accuracy === "number" &&
        Number.isFinite(g.black.accuracy) &&
        Array.isArray(g.moves) &&
        g.moves.length > 0
    )
    .sort((a, b) => (a.analyzedAt || "").localeCompare(b.analyzedAt || ""));

  const myGames = hasLinkedAccounts
    ? allValidGames.filter((g) => matchGameUserSide(g, knownHandles) !== null)
    : [];

  const effectiveScope: "mine" | "all" =
    gamesScope === "all"
      ? "all"
      : gamesScope === "mine"
        ? hasLinkedAccounts
          ? "mine"
          : "all"
        : hasLinkedAccounts
          ? "mine"
          : "all";

  const scopedGames = effectiveScope === "mine" ? myGames : allValidGames;

  const accuracyTrend: AccuracyTrendPoint[] = scopedGames.slice(-30).map((game) => {
    const side = getGamePlayerSide(game, knownHandles);
    return {
      date: (game.analyzedAt || "").slice(0, 10) || formatUtcDateKey(today),
      value: Math.max(0, Math.min(100, Math.round(side.accuracy * 10) / 10)),
      opponent: side.opponent,
      opening: side.opening,
    };
  });

  const overallAccuracyPct = avgOrNull(accuracyTrend.map((p) => p.value));

  // Phase accuracy strictly from coachProfile (for "mine") or scoped saved games
  const openingSamples: number[] = [];
  const middlegameSamples: number[] = [];
  const endgameSamples: number[] = [];

  for (const game of scopedGames) {
    const side = getGamePlayerSide(game, knownHandles);
    if (typeof side.phase?.opening === "number" && Number.isFinite(side.phase.opening)) {
      openingSamples.push(side.phase.opening);
    }
    if (typeof side.phase?.middlegame === "number" && Number.isFinite(side.phase.middlegame)) {
      middlegameSamples.push(side.phase.middlegame);
    }
    if (typeof side.phase?.endgame === "number" && Number.isFinite(side.phase.endgame)) {
      endgameSamples.push(side.phase.endgame);
    }
  }

  const useCoachPhase = effectiveScope === "mine";

  const openingScore =
    useCoachPhase &&
    typeof coachProfile?.phaseAccuracy?.opening === "number" &&
    Number.isFinite(coachProfile.phaseAccuracy.opening)
      ? Math.max(0, Math.min(100, Math.round(coachProfile.phaseAccuracy.opening)))
      : avgOrNull(openingSamples);

  const middlegameScore =
    useCoachPhase &&
    typeof coachProfile?.phaseAccuracy?.middlegame === "number" &&
    Number.isFinite(coachProfile.phaseAccuracy.middlegame)
      ? Math.max(0, Math.min(100, Math.round(coachProfile.phaseAccuracy.middlegame)))
      : avgOrNull(middlegameSamples);

  const endgameScore =
    useCoachPhase &&
    typeof coachProfile?.phaseAccuracy?.endgame === "number" &&
    Number.isFinite(coachProfile.phaseAccuracy.endgame)
      ? Math.max(0, Math.min(100, Math.round(coachProfile.phaseAccuracy.endgame)))
      : avgOrNull(endgameSamples);

  // Tactics score strictly from real puzzle attempts/solves
  const attemptedCount = puzzleActivity?.attemptedIds?.length ?? 0;
  const solvedCount = puzzleActivity?.solvedIds?.length ?? 0;
  const tacticsScore =
    attemptedCount > 0
      ? Math.max(0, Math.min(100, Math.round((solvedCount / attemptedCount) * 100)))
      : null;

  // Puzzle rating trend from real ratingHistory[]
  const rawHistory = rushStats?.ratingHistory ?? [];
  const puzzleRatingTrend: PuzzleTrendPoint[] = rawHistory
    .slice(-40)
    .map((pt) => ({
      date: pt.date.slice(0, 10),
      value: pt.rating,
      delta: typeof pt.delta === "number" ? pt.delta : null,
      theme: pt.theme ?? null,
    }));

  const puzzleRatingDelta =
    puzzleRatingTrend.length >= 2
      ? puzzleRatingTrend[puzzleRatingTrend.length - 1].value -
        puzzleRatingTrend[0].value
      : puzzleRatingTrend.length === 1
        ? puzzleRatingTrend[0].delta
        : null;

  // XP & Repertoire mastery strictly from real learningProgress + repertoireOverrides
  let totalXp = 0;
  const masterySamples: number[] = [];
  for (const progress of Object.values(learningProgressMap || {})) {
    if (!progress) continue;
    totalXp += Math.max(0, Math.round(progress.xp || 0));
    for (const nodeStat of Object.values(progress.nodeStats || {})) {
      if (nodeStat && typeof nodeStat.mastery === "number" && Number.isFinite(nodeStat.mastery)) {
        masterySamples.push(nodeStat.mastery);
      }
    }
  }
  const overridesCount = Object.values(repertoireOverrides || {}).reduce(
    (sum, course) => sum + Object.keys(course?.overrides || {}).length,
    0
  );
  const openingMasteryScore =
    masterySamples.length > 0
      ? avgOrNull(masterySamples)
      : overridesCount > 0
        ? Math.min(100, overridesCount * 10)
        : null;

  // Heatmap & Consistency strictly from real activity log + streak
  const { weeks: heatmapWeeks, totalActions: heatmapTotalActions } =
    buildActivityHeatmap12Weeks(activityLog, today);
  const dailyStreak = computeDailyStreakFromActivity(
    activityLog,
    learningProgressMap,
    today
  );

  // Last 14 days active count for consistency radar axis
  const last14Cells = heatmapWeeks.flat().slice(-14);
  const activeDaysLast14 = last14Cells.filter((c) => c.count > 0).length;
  const consistencyScore =
    heatmapTotalActions > 0 || dailyStreak > 0
      ? Math.max(
          0,
          Math.min(100, Math.round(Math.max(activeDaysLast14 / 14, Math.min(dailyStreak, 14) / 14) * 100))
        )
      : null;

  const radarAxes: RadarAxisDatum[] = [
    { key: "opening", score: openingScore, hasData: openingScore !== null },
    { key: "middlegame", score: middlegameScore, hasData: middlegameScore !== null },
    { key: "endgame", score: endgameScore, hasData: endgameScore !== null },
    { key: "tactics", score: tacticsScore, hasData: tacticsScore !== null },
    { key: "consistency", score: consistencyScore, hasData: consistencyScore !== null },
    {
      key: "openingMastery",
      score: openingMasteryScore,
      hasData: openingMasteryScore !== null,
    },
  ];
  const hasAnyRadarData = radarAxes.some((a) => a.hasData);

  // Weakest 3 openings strictly from coachProfile or saved games
  const rawOpenings: CoachOpeningStat[] =
    coachProfile?.weakestOpenings && coachProfile.weakestOpenings.length > 0
      ? [...coachProfile.weakestOpenings]
      : [];

  const weakestOpenings: WeakestOpeningItem[] = rawOpenings
    .filter((o) => o && o.gamesCount > 0)
    .sort((a, b) => a.winRatePct - b.winRatePct || b.gamesCount - a.gamesCount)
    .slice(0, 3)
    .map((o) => ({
      eco: o.eco,
      openingName: o.openingName,
      color: o.color,
      gamesCount: o.gamesCount,
      winRatePct: Math.max(0, Math.min(100, Math.round(o.winRatePct))),
      mappedCourseId: matchOpeningToCourseId(o.eco, o.openingName),
    }));

  // Weakest 3 tactical themes strictly requiring >= 3 attempts
  const weakestThemes: WeakestThemeItem[] = Object.entries(
    rushStats?.themeStats ?? {}
  )
    .filter(([, stat]) => stat && stat.attempts >= 3)
    .map(([themeId, stat]) => ({
      themeId,
      attempts: stat.attempts,
      solved: stat.solved,
      accuracyPct: Math.max(
        0,
        Math.min(100, Math.round((stat.solved / stat.attempts) * 100))
      ),
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.attempts - a.attempts)
    .slice(0, 3);

  return {
    puzzleRating: puzzleActivity?.rating ?? 1240,
    puzzleRatingDelta,
    dailyStreak,
    totalXp,
    overallAccuracyPct,
    rushBestBlitz3: rushStats?.bestBlitz3 ?? 0,
    rushBestSurvival: rushStats?.bestSurvival ?? 0,
    radarAxes,
    hasAnyRadarData,
    accuracyTrend,
    puzzleRatingTrend,
    weakestOpenings,
    weakestThemes,
    heatmapWeeks,
    heatmapTotalActions,
    gamesScope: effectiveScope,
    hasLinkedAccounts,
    myGamesCount: myGames.length,
    allGamesCount: allValidGames.length,
  };
}
