import type { AnalysisMode, GameReviewResult } from "@shared/chess";
import { parsePgnGame } from "./pgnUtils";

const DB_NAME = "mirqab_chess_cache_db";
const DB_VERSION = 1;
const STORE_NAME = "mirqab_analysis_cache";
export const MAX_CACHED_ANALYSES = 50;

export interface CachedAnalysisRecord {
  key: string;
  depth: number;
  mode?: AnalysisMode;
  cachedAt: number;
  review: GameReviewResult;
}

export function normalizePgnForCache(rawPgn: string): string {
  try {
    const parsed = parsePgnGame(rawPgn);
    const moveSeq = parsed.moves.map((m) => m.uci).join(" ");
    return `${parsed.initialFen}|${moveSeq}`;
  } catch {
    return rawPgn
      .replace(/\{[^}]*\}/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export function hashAnalysisCacheKey(
  rawPgn: string,
  depth: number,
  mode: AnalysisMode = "standard"
): string {
  const normalized = `${mode}|${depth}|v2|${normalizePgnForCache(rawPgn)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const hex2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${mode}_d${depth}_${hex1}${hex2}`;
}

export function selectEvictionKeys<T extends { key: string; cachedAt: number }>(
  records: T[],
  maxEntries = MAX_CACHED_ANALYSES
): string[] {
  if (records.length <= maxEntries) return [];
  const sorted = [...records].sort((a, b) => b.cachedAt - a.cachedAt);
  return sorted.slice(maxEntries).map((r) => r.key);
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("cachedAt", "cachedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getCachedAnalysis(
  rawPgn: string,
  depth: number,
  mode: AnalysisMode = "standard"
): Promise<GameReviewResult | null> {
  const db = await openCacheDb();
  if (!db) return null;

  const key = hashAnalysisCacheKey(rawPgn, depth, mode);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(key);

      getReq.onsuccess = () => {
        const record = getReq.result as CachedAnalysisRecord | undefined;
        if (!record?.review) {
          resolve(null);
          return;
        }
        // Refresh recency timestamp (LRU touch)
        store.put({
          ...record,
          cachedAt: Date.now(),
        });
        resolve(record.review);
      };
      getReq.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveCachedAnalysis(
  review: GameReviewResult,
  depth: number,
  mode: AnalysisMode = "standard"
): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  const key = hashAnalysisCacheKey(review.pgn, depth, mode);
  const record: CachedAnalysisRecord = {
    key,
    depth,
    mode,
    cachedAt: Date.now(),
    review,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(record);

      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result as CachedAnalysisRecord[]) || [];
        const keysToEvict = selectEvictionKeys(all, MAX_CACHED_ANALYSES);
        for (const evictKey of keysToEvict) {
          store.delete(evictKey);
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
