import type { UnifiedPuzzle } from "@shared/chess";

export const MAX_SEEN_PUZZLE_IDS = 1000;
export const SEEN_PUZZLES_STORAGE_KEY = "mirqab_seen_puzzle_ids_v1";
export const THEME_DECK_STORAGE_KEY = "mirqab_puzzle_decks_v1";

export type ThemeDeckMap = Record<string, string[]>;

/**
 * In-place-safe Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Deduplicate and cap seen puzzle IDs to the most recent MAX_SEEN_PUZZLE_IDS entries.
 */
export function sanitizeSeenPuzzleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 128) continue;
    if (seen.has(trimmed)) {
      const idx = ordered.indexOf(trimmed);
      if (idx !== -1) ordered.splice(idx, 1);
    } else {
      seen.add(trimmed);
    }
    ordered.push(trimmed);
  }
  return ordered.slice(-MAX_SEEN_PUZZLE_IDS);
}

/**
 * Merge two seen ID arrays keeping most recently seen items and capping at MAX_SEEN_PUZZLE_IDS.
 */
export function mergeSeenPuzzleIds(
  primary: readonly string[],
  secondary: readonly string[]
): string[] {
  return sanitizeSeenPuzzleIds([...secondary, ...primary]);
}

export function loadLocalSeenPuzzleIds(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(SEEN_PUZZLES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSeenPuzzleIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveLocalSeenPuzzleIds(ids: readonly string[]): string[] {
  const clean = sanitizeSeenPuzzleIds(ids);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SEEN_PUZZLES_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function loadLocalThemeDecks(): ThemeDeckMap {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(THEME_DECK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: ThemeDeckMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        out[k] = v.filter((x): x is string => typeof x === "string" && x.length > 0);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalThemeDecks(decks: ThemeDeckMap): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(THEME_DECK_STORAGE_KEY, JSON.stringify(decks));
  } catch {
    // ignore storage quota errors
  }
}

export interface DrawFromDeckResult {
  puzzleId: string | null;
  recycled: boolean;
  remainingInDeck: number;
  nextDecks: ThemeDeckMap;
  nextSeenIds: string[];
}

/**
 * Zero-Repeat Shuffled Unseen Deck algorithm per theme:
 * 1. Filters out every puzzle ID in `seenIds`.
 * 2. Draws sequentially from the theme's shuffled unseen deck without replacement.
 * 3. Rebuilds a shuffled deck from unseen items whenever needed.
 * 4. ONLY recycles this theme's IDs out of `seenIds` when 100% of this theme's pool is completed.
 */
export function drawNextFromThemeDeck(options: {
  themeKey: string;
  poolIds: readonly string[];
  seenIds: readonly string[];
  decks: ThemeDeckMap;
  markDrawnAsSeen?: boolean;
  rng?: () => number;
}): DrawFromDeckResult {
  const {
    themeKey,
    poolIds,
    seenIds,
    decks,
    markDrawnAsSeen = true,
    rng = Math.random,
  } = options;

  const uniquePool = Array.from(new Set(poolIds.filter(Boolean)));
  if (uniquePool.length === 0) {
    return {
      puzzleId: null,
      recycled: false,
      remainingInDeck: 0,
      nextDecks: { ...decks },
      nextSeenIds: sanitizeSeenPuzzleIds(seenIds),
    };
  }

  const poolSet = new Set(uniquePool);
  let workingSeen = sanitizeSeenPuzzleIds(seenIds);
  const seenSet = new Set(workingSeen);

  // Filter existing deck strictly to IDs that are still in pool AND not yet seen
  const existingDeck = (decks[themeKey] ?? []).filter(
    (id) => poolSet.has(id) && !seenSet.has(id)
  );

  let deck = existingDeck;
  let recycled = false;

  if (deck.length === 0) {
    const unseen = uniquePool.filter((id) => !seenSet.has(id));
    if (unseen.length > 0) {
      deck = shuffleArray(unseen, rng);
    } else {
      // 100% of this theme's pool completed -> recycle ONLY this theme's IDs
      workingSeen = workingSeen.filter((id) => !poolSet.has(id));
      deck = shuffleArray(uniquePool, rng);
      recycled = true;
    }
  }

  const [picked, ...rest] = deck;
  const nextDecks: ThemeDeckMap = {
    ...decks,
    [themeKey]: rest,
  };
  const nextSeenIds =
    picked && markDrawnAsSeen
      ? sanitizeSeenPuzzleIds([...workingSeen, picked])
      : workingSeen;

  return {
    puzzleId: picked ?? null,
    recycled,
    remainingInDeck: rest.length,
    nextDecks,
    nextSeenIds,
  };
}

let extraPuzzlesPromise: Promise<UnifiedPuzzle[]> | null = null;
let extraPuzzlesCache: UnifiedPuzzle[] | null = null;

function isValidUnifiedPuzzleShape(raw: unknown): raw is UnifiedPuzzle {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as Partial<UnifiedPuzzle>;
  return (
    typeof p.id === "string" &&
    p.id.length > 0 &&
    typeof p.fen === "string" &&
    p.fen.length > 10 &&
    Array.isArray(p.moves) &&
    p.moves.length >= 2 &&
    typeof p.rating === "number" &&
    Array.isArray(p.themes) &&
    Array.isArray(p.openingTags)
  );
}

/**
 * Lazy-load compact `/data/puzzles-extra.json` seed bank once per session.
 * Returns cached array instantaneously on subsequent calls, and `[]` gracefully offline/in Node.
 */
export async function loadExtraSeedPuzzles(): Promise<UnifiedPuzzle[]> {
  if (extraPuzzlesCache) return extraPuzzlesCache;
  if (typeof fetch !== "function" || typeof window === "undefined") {
    return [];
  }
  if (!extraPuzzlesPromise) {
    extraPuzzlesPromise = fetch("/data/puzzles-extra.json", {
      cache: "force-cache",
    })
      .then(async (res) => {
        if (!res.ok) return [];
        const data = (await res.json()) as unknown;
        if (!Array.isArray(data)) return [];
        const valid = data.filter(isValidUnifiedPuzzleShape);
        extraPuzzlesCache = valid;
        return valid;
      })
      .catch(() => {
        extraPuzzlesPromise = null;
        return [];
      });
  }
  return extraPuzzlesPromise;
}

export function getCachedExtraSeedPuzzles(): UnifiedPuzzle[] {
  return extraPuzzlesCache ?? [];
}

export type PuzzleShardName = "tactics" | "mates" | "endgames" | "openings";

export const ALL_PUZZLE_SHARDS: readonly PuzzleShardName[] = [
  "tactics",
  "mates",
  "endgames",
  "openings",
];

const shardPromises = new Map<PuzzleShardName, Promise<UnifiedPuzzle[]>>();
const shardCaches = new Map<PuzzleShardName, UnifiedPuzzle[]>();

export function getShardForTheme(themeId: string | null | undefined): PuzzleShardName {
  if (!themeId) return "tactics";
  if (
    themeId === "mateIn1" ||
    themeId === "mateIn2" ||
    themeId === "mateIn3" ||
    themeId === "backRankMate" ||
    themeId === "smotheredMate"
  ) {
    return "mates";
  }
  if (
    themeId === "passedPawn" ||
    themeId === "bishopEndgame" ||
    themeId === "rookEndgame" ||
    themeId === "zugzwang"
  ) {
    return "endgames";
  }
  if (themeId === "attackingF2F7") {
    return "openings";
  }
  return "tactics";
}

/**
 * Lazy-load a single verified JSON shard from `/data/puzzles/{shard}.json`.
 * Never inflates the initial JS bundle.
 */
export async function loadPuzzleShard(shard: PuzzleShardName): Promise<UnifiedPuzzle[]> {
  const cached = shardCaches.get(shard);
  if (cached) return cached;
  if (typeof fetch !== "function" || typeof window === "undefined") {
    return [];
  }
  let promise = shardPromises.get(shard);
  if (!promise) {
    promise = fetch(`/data/puzzles/${shard}.json`, {
      cache: "force-cache",
    })
      .then(async (res) => {
        if (!res.ok) return [];
        const data = (await res.json()) as unknown;
        if (!Array.isArray(data)) return [];
        const valid = data.filter(isValidUnifiedPuzzleShape);
        shardCaches.set(shard, valid);
        return valid;
      })
      .catch(() => {
        shardPromises.delete(shard);
        return [];
      });
    shardPromises.set(shard, promise);
  }
  return promise;
}

/**
 * Lazy-load all 4 verified JSON shards in parallel (non-blocking background warm-up).
 */
export async function loadAllPuzzleShards(): Promise<UnifiedPuzzle[]> {
  const results = await Promise.all(ALL_PUZZLE_SHARDS.map((s) => loadPuzzleShard(s)));
  return results.flat();
}

export function getCachedShardPuzzles(): UnifiedPuzzle[] {
  const out: UnifiedPuzzle[] = [];
  for (const s of ALL_PUZZLE_SHARDS) {
    const cached = shardCaches.get(s);
    if (cached) out.push(...cached);
  }
  return out;
}

/**
 * Merge base SEED_PUZZLES and extra seed puzzles without duplicate IDs.
 */
export function mergePuzzlePools(
  base: readonly UnifiedPuzzle[],
  extra: readonly UnifiedPuzzle[]
): UnifiedPuzzle[] {
  const byId = new Map<string, UnifiedPuzzle>();
  for (const p of base) byId.set(p.id, p);
  for (const p of extra) {
    if (!byId.has(p.id)) byId.set(p.id, p);
  }
  return Array.from(byId.values());
}
