import fs from "node:fs";
import path from "node:path";
import {
  normalizePuzzleSourceTag,
  type PuzzleBatchRequest,
  type PuzzleBatchResponse,
  type PuzzleSourceTag,
  type UnifiedPuzzle,
} from "../shared/chess";
import {
  normalizeChessComPuzzlePayload,
  normalizeLichessPuzzlePayload,
  sanitizeLichessPuzzleAngle,
  SerializedApiQueue,
} from "./lichessProxyHelper";

const MAX_POOL_SIZE = 2500;
const MAX_BATCH_COUNT = 25;
const UPSTREAM_TIMEOUT_MS = 3200;
const THEME_REFRESH_COOLDOWN_MS = 20_000;

const ALLOWED_UPSTREAM_HOSTS = new Set(["lichess.org", "api.chess.com"]);

const THEME_MATCH_ALIASES: Record<string, string[]> = {
  removingDefender: ["removingDefender", "capturingDefender", "hangingPiece"],
  capturingDefender: ["capturingDefender", "removingDefender", "hangingPiece"],
  hangingPiece: ["hangingPiece", "removingDefender", "capturingDefender"],
  doubleCheck: ["doubleCheck", "discoveredAttack"],
  passedPawn: ["passedPawn", "advancedPawn"],
  advancedPawn: ["advancedPawn", "passedPawn"],
};

function isValidPuzzleEntry(raw: unknown): raw is UnifiedPuzzle {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as Partial<UnifiedPuzzle>;
  return (
    typeof p.id === "string" &&
    p.id.length > 0 &&
    p.id.length <= 128 &&
    typeof p.fen === "string" &&
    p.fen.length > 10 &&
    Array.isArray(p.moves) &&
    p.moves.length >= 2 &&
    typeof p.rating === "number" &&
    Number.isFinite(p.rating) &&
    Array.isArray(p.themes) &&
    Array.isArray(p.openingTags)
  );
}

function getDifficultyParam(minRating: number, maxRating: number): "easier" | "normal" | "harder" {
  const mid = (minRating + maxRating) / 2;
  if (mid < 1250) return "easier";
  if (mid > 1750) return "harder";
  return "normal";
}

function matchesTheme(puzzle: UnifiedPuzzle, theme: string): boolean {
  if (!theme || theme === "mix") return true;
  const aliases = THEME_MATCH_ALIASES[theme] ?? [theme];
  return puzzle.themes.some((t) => aliases.includes(t));
}

function isAllowedUpstreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export interface ServerPuzzlePoolOptions {
  projectRoot: string;
  queue: SerializedApiQueue;
  userAgent: string;
  seedDirs?: string[];
  fetchFn?: typeof fetch;
}

export class ServerPuzzlePool {
  private readonly poolById = new Map<string, UnifiedPuzzle>();
  private readonly inFlightByTheme = new Map<string, Promise<void>>();
  private readonly lastRefetchByTheme = new Map<string, number>();
  private readonly queue: SerializedApiQueue;
  private readonly userAgent: string;
  private readonly fetchFn: typeof fetch;
  private seeded = false;
  private readonly seedDirs: string[];

  constructor(options: ServerPuzzlePoolOptions) {
    this.queue = options.queue;
    this.userAgent = options.userAgent;
    this.fetchFn = options.fetchFn ?? fetch;
    this.seedDirs = options.seedDirs ?? [
      path.resolve(options.projectRoot, "client", "public", "data"),
      path.resolve(options.projectRoot, "data"),
    ];
  }

  private ensureSeeded(): void {
    if (this.seeded) return;
    this.seeded = true;

    for (const baseDir of this.seedDirs) {
      const resolvedBase = path.resolve(baseDir);
      // 1) Optional flat pack: puzzles-extra.json
      this.loadJsonFileIfSafe(resolvedBase, path.join(resolvedBase, "puzzles-extra.json"));

      // 2) Sharded packs: puzzles/*.json
      const shardDir = path.resolve(resolvedBase, "puzzles");
      if (
        shardDir.startsWith(resolvedBase + path.sep) &&
        fs.existsSync(shardDir) &&
        fs.statSync(shardDir).isDirectory()
      ) {
        try {
          const files = fs.readdirSync(shardDir);
          for (const file of files) {
            if (!file.endsWith(".json")) continue;
            this.loadJsonFileIfSafe(shardDir, path.join(shardDir, file));
          }
        } catch {
          // ignore unreadable shard dir
        }
      }
    }
  }

  private loadJsonFileIfSafe(allowedRoot: string, candidatePath: string): void {
    const resolved = path.resolve(candidatePath);
    if (!resolved.startsWith(allowedRoot + path.sep)) return;
    if (!fs.existsSync(resolved)) return;
    try {
      const raw = fs.readFileSync(resolved, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        if (isValidPuzzleEntry(item) && item.moves.length % 2 === 0) {
          this.addPuzzle({
            ...item,
            source: item.source || "seed",
            sourceTag: normalizePuzzleSourceTag(item.source || "seed"),
          });
        }
      }
    } catch {
      // ignore corrupted seed json
    }
  }

  addPuzzle(puzzle: UnifiedPuzzle): void {
    const tagged: UnifiedPuzzle = {
      ...puzzle,
      sourceTag: puzzle.sourceTag ?? normalizePuzzleSourceTag(puzzle.source),
    };
    if (this.poolById.has(tagged.id)) {
      this.poolById.delete(tagged.id);
    }
    this.poolById.set(tagged.id, tagged);
    if (this.poolById.size > MAX_POOL_SIZE) {
      const oldest = this.poolById.keys().next().value;
      if (oldest !== undefined) this.poolById.delete(oldest);
    }
  }

  getSize(): number {
    this.ensureSeeded();
    return this.poolById.size;
  }

  private async fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
    if (!isAllowedUpstreamUrl(url)) {
      throw new Error("Blocked upstream host");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(250, timeoutMs));
    try {
      return await this.fetchFn(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": this.userAgent,
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private triggerBackgroundRefill(themeKey: string, minRating: number, maxRating: number): void {
    if (this.inFlightByTheme.has(themeKey)) return;
    const now = Date.now();
    const lastAt = this.lastRefetchByTheme.get(themeKey) ?? 0;
    if (now - lastAt < THEME_REFRESH_COOLDOWN_MS) return;

    this.lastRefetchByTheme.set(themeKey, now);
    const angle = sanitizeLichessPuzzleAngle(themeKey);
    const difficulty = getDifficultyParam(minRating, maxRating);

    const job = (async () => {
      try {
        // 1) Try Lichess Live Puzzle API via shared serialized queue
        if (!this.queue.isRateLimited()) {
          const liUrl = `https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(
            angle
          )}&difficulty=${encodeURIComponent(difficulty)}`;
          const liRes = await this.queue.enqueue(() =>
            this.fetchWithTimeout(liUrl, UPSTREAM_TIMEOUT_MS)
          );
          if (liRes.status === 429) {
            this.queue.markRateLimited(60_000);
          } else if (liRes.status === 401 || liRes.status === 403) {
            this.queue.markRateLimited(120_000);
          } else if (liRes.ok) {
            const json = await liRes.json();
            const normalized = normalizeLichessPuzzlePayload(json, "lichess-live");
            if (normalized) {
              this.addPuzzle({
                ...normalized,
                sourceTag: "lichess",
              });
            }
          }
        }
      } catch {
        // continue to Chess.com fallback
      }

      try {
        // 2) Try Chess.com random puzzle endpoint
        const ccRandomRes = await this.fetchWithTimeout(
          "https://api.chess.com/pub/puzzle/random",
          2500
        );
        if (ccRandomRes.ok) {
          const json = await ccRandomRes.json();
          const normalized = normalizeChessComPuzzlePayload(json, "chesscom-random");
          if (normalized) {
            this.addPuzzle({
              ...normalized,
              sourceTag: "chesscom",
            });
          }
        }
      } catch {
        // ignore transient upstream errors
      }
    })().finally(() => {
      this.inFlightByTheme.delete(themeKey);
    });

    this.inFlightByTheme.set(themeKey, job);
  }

  async getBatch(
    request: PuzzleBatchRequest,
    options?: { waitForRefill?: boolean; timeoutMs?: number }
  ): Promise<PuzzleBatchResponse> {
    this.ensureSeeded();

    const rawTheme = typeof request.theme === "string" ? request.theme.trim() : "mix";
    const theme = rawTheme || "mix";
    const minRating =
      typeof request.minRating === "number" && Number.isFinite(request.minRating)
        ? Math.max(600, Math.min(3200, Math.round(request.minRating)))
        : 600;
    const maxRating =
      typeof request.maxRating === "number" && Number.isFinite(request.maxRating)
        ? Math.max(minRating, Math.min(3200, Math.round(request.maxRating)))
        : 3200;
    const count =
      typeof request.count === "number" && Number.isFinite(request.count)
        ? Math.max(1, Math.min(MAX_BATCH_COUNT, Math.round(request.count)))
        : 20;

    const excludeSet = new Set<string>();
    if (Array.isArray(request.excludeIds)) {
      for (const id of request.excludeIds) {
        if (typeof id === "string" && id.length > 0 && id.length <= 128) {
          excludeSet.add(id);
        }
      }
    }

    const selectFromPool = (): { items: UnifiedPuzzle[]; mixFallback: boolean } => {
      const all = Array.from(this.poolById.values());
      const pickedIds = new Set<string>();
      const out: UnifiedPuzzle[] = [];
      let mixFallback = false;

      const isEligible = (p: UnifiedPuzzle) =>
        !excludeSet.has(p.id) && !pickedIds.has(p.id);

      const pushSorted = (candidates: UnifiedPuzzle[]) => {
        const targetMid = (minRating + maxRating) / 2;
        // Prefer live upstream items slightly ahead of seed items when equally relevant,
        // while keeping rating relevance tight and deterministic
        candidates.sort((a, b) => {
          const aLive = a.sourceTag === "lichess" || a.sourceTag === "chesscom" ? 0 : 1;
          const bLive = b.sourceTag === "lichess" || b.sourceTag === "chesscom" ? 0 : 1;
          if (aLive !== bLive) return aLive - bLive;
          const da = Math.abs(a.rating - targetMid);
          const db = Math.abs(b.rating - targetMid);
          if (da !== db) return da - db;
          return a.id.localeCompare(b.id);
        });
        for (const p of candidates) {
          if (out.length >= count) break;
          if (!isEligible(p)) continue;
          pickedIds.add(p.id);
          out.push(p);
        }
      };

      // Tier 1: matching theme AND within requested rating range
      if (theme !== "mix") {
        pushSorted(
          all.filter(
            (p) =>
              isEligible(p) &&
              matchesTheme(p, theme) &&
              p.rating >= minRating &&
              p.rating <= maxRating
          )
        );
      }

      // Tier 2: matching theme across any rating
      if (out.length < count && theme !== "mix") {
        pushSorted(all.filter((p) => isEligible(p) && matchesTheme(p, theme)));
      }

      // Tier 3: mix mode fallback (within rating range first, then any rating)
      if (out.length < count) {
        if (theme !== "mix") mixFallback = true;
        pushSorted(
          all.filter(
            (p) => isEligible(p) && p.rating >= minRating && p.rating <= maxRating
          )
        );
      }
      if (out.length < count) {
        if (theme !== "mix") mixFallback = true;
        pushSorted(all.filter((p) => isEligible(p)));
      }

      return { items: out, mixFallback };
    };

    // Always kick off a single in-flight background refill if pool is low or theme needs fresh live items
    let firstPass = selectFromPool();
    const needsRefill = firstPass.items.length < count || firstPass.mixFallback;
    if (needsRefill) {
      this.triggerBackgroundRefill(theme, minRating, maxRating);
      const pending = this.inFlightByTheme.get(theme);
      if (pending && options?.waitForRefill !== false) {
        const waitMs = Math.max(200, Math.min(2500, options?.timeoutMs ?? 1200));
        await Promise.race([
          pending,
          new Promise<void>((resolve) => setTimeout(resolve, waitMs)),
        ]);
        firstPass = selectFromPool();
      }
    } else {
      // Opportunistically warm pool in the background without blocking this response
      this.triggerBackgroundRefill(theme, minRating, maxRating);
    }

    const sources: Partial<Record<PuzzleSourceTag, number>> = {};
    for (const p of firstPass.items) {
      const tag = p.sourceTag ?? normalizePuzzleSourceTag(p.source);
      sources[tag] = (sources[tag] ?? 0) + 1;
    }

    return {
      puzzles: firstPass.items,
      theme,
      mixFallback: firstPass.mixFallback,
      poolSize: this.poolById.size,
      rateLimited: this.queue.isRateLimited(),
      sources,
    };
  }
}
