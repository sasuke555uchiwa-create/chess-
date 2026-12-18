import type { ExplorerResponse } from "@shared/chess";
import { getLocalBookNextMoves } from "./openingBook";

export type ExplorerSourceMode = "masters" | "lichess";

const MAX_CACHE_ENTRIES = 180;
const explorerCache = new Map<string, ExplorerResponse>();

function setCache(key: string, value: ExplorerResponse): void {
  if (explorerCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = explorerCache.keys().next().value;
    if (firstKey !== undefined) explorerCache.delete(firstKey);
  }
  explorerCache.set(key, value);
}

function makeCacheKey(fen: string, source: ExplorerSourceMode): string {
  const parts = fen.trim().split(/\s+/);
  const keyFen = parts.slice(0, 4).join(" ");
  return `${source}:${keyFen}`;
}

export function getCachedExplorerMoves(
  fen: string,
  source: ExplorerSourceMode
): ExplorerResponse | null {
  if (!fen) return null;
  return explorerCache.get(makeCacheKey(fen, source)) ?? null;
}

export async function fetchExplorerMoves(
  fen: string,
  source: ExplorerSourceMode = "masters",
  signal?: AbortSignal
): Promise<ExplorerResponse> {
  if (!fen) {
    return { source: "none", opening: null, totalGames: 0, moves: [] };
  }

  const cacheKey = makeCacheKey(fen, source);
  const cached = explorerCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const endpoint =
    source === "masters" ? "/api/explorer/masters" : "/api/explorer/lichess";

  try {
    const res = await fetch(`${endpoint}?fen=${encodeURIComponent(fen)}`, {
      signal,
    });
    if (res.ok) {
      const json = (await res.json()) as ExplorerResponse;
      if (json.moves && json.moves.length > 0) {
        setCache(cacheKey, json);
        return json;
      }
      // Empty live result (rare/transposed or rate-limited) — enrich with local CC0 ECO book
      const local = getLocalBookNextMoves(fen);
      if (local.moves.length > 0) {
        const enriched: ExplorerResponse = {
          ...local,
          opening: json.opening ?? local.opening,
          rateLimited: json.rateLimited,
        };
        if (!json.rateLimited) setCache(cacheKey, enriched);
        return enriched;
      }
      return json;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
  }

  const localFallback = getLocalBookNextMoves(fen);
  return localFallback;
}

export function formatExplorerGameCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}k`;
  return String(count);
}
