import { normalizePuzzleSourceTag, type UnifiedPuzzle } from "@shared/chess";

export const PUZZLE_VAULT_DB_NAME = "mirqab-puzzle-vault";
export const PUZZLE_VAULT_DB_VERSION = 1;

const STORE_PUZZLES = "puzzles";
const STORE_SEEN = "seenIds";
const STORE_SCANNED_GAMES = "scannedGames";

const MAX_VAULT_PUZZLES = 5000;
const MAX_VAULT_SEEN = 10_000;
const MAX_SCANNED_GAMES = 2000;

interface SeenRecord {
  id: string;
  seenAt: number;
}

interface ScannedGameRecord {
  id: string;
  source: string;
  scannedAt: number;
}

// Graceful in-memory fallback for SSR / Node / Vitest / private browsing without IndexedDB
const memPuzzles = new Map<string, UnifiedPuzzle>();
const memSeen = new Map<string, number>();
const memScannedGames = new Map<string, ScannedGameRecord>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(PUZZLE_VAULT_DB_NAME, PUZZLE_VAULT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PUZZLES)) {
          db.createObjectStore(STORE_PUZZLES, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_SEEN)) {
          db.createObjectStore(STORE_SEEN, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_SCANNED_GAMES)) {
          db.createObjectStore(STORE_SCANNED_GAMES, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeVaultPuzzle(p: UnifiedPuzzle): UnifiedPuzzle {
  return {
    ...p,
    sourceTag: p.sourceTag ?? normalizePuzzleSourceTag(p.source),
  };
}

/**
 * Retrieve all puzzles persisted in the IndexedDB vault (or in-memory fallback).
 */
export async function vaultGetAllPuzzles(): Promise<UnifiedPuzzle[]> {
  const db = await openVaultDb();
  if (!db) {
    return Array.from(memPuzzles.values());
  }
  try {
    const tx = db.transaction(STORE_PUZZLES, "readonly");
    const store = tx.objectStore(STORE_PUZZLES);
    const items = (await requestToPromise(store.getAll())) as unknown[];
    const out: UnifiedPuzzle[] = [];
    for (const raw of items) {
      if (raw && typeof raw === "object" && typeof (raw as UnifiedPuzzle).id === "string") {
        const p = raw as UnifiedPuzzle;
        if (typeof p.fen === "string" && Array.isArray(p.moves) && p.moves.length >= 2) {
          out.push(normalizeVaultPuzzle(p));
        }
      }
    }
    return out;
  } catch {
    return Array.from(memPuzzles.values());
  }
}

/**
 * Store a batch of puzzles permanently in the device vault (deduplicated by `id`).
 */
export async function vaultPutPuzzles(puzzles: readonly UnifiedPuzzle[]): Promise<number> {
  if (!puzzles.length) return 0;
  let stored = 0;

  const cleanList = puzzles
    .filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        p.id.length > 0 &&
        typeof p.fen === "string" &&
        Array.isArray(p.moves) &&
        p.moves.length >= 2
    )
    .map(normalizeVaultPuzzle);

  for (const p of cleanList) {
    if (!memPuzzles.has(p.id)) stored++;
    memPuzzles.set(p.id, p);
    if (memPuzzles.size > MAX_VAULT_PUZZLES) {
      const oldest = memPuzzles.keys().next().value;
      if (oldest !== undefined) memPuzzles.delete(oldest);
    }
  }

  const db = await openVaultDb();
  if (!db) return stored;

  try {
    const tx = db.transaction(STORE_PUZZLES, "readwrite");
    const store = tx.objectStore(STORE_PUZZLES);
    for (const p of cleanList) {
      store.put(p);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Keep memory copy even if IndexedDB write fails
  }
  return stored;
}

/**
 * Load all seen puzzle IDs from IndexedDB vault (ordered oldest -> newest).
 */
export async function vaultGetSeenIds(): Promise<string[]> {
  const db = await openVaultDb();
  if (!db) {
    return Array.from(memSeen.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([id]) => id)
      .slice(-MAX_VAULT_SEEN);
  }
  try {
    const tx = db.transaction(STORE_SEEN, "readonly");
    const store = tx.objectStore(STORE_SEEN);
    const rows = (await requestToPromise(store.getAll())) as SeenRecord[];
    return rows
      .filter((r) => r && typeof r.id === "string")
      .sort((a, b) => (a.seenAt || 0) - (b.seenAt || 0))
      .map((r) => r.id)
      .slice(-MAX_VAULT_SEEN);
  } catch {
    return Array.from(memSeen.keys()).slice(-MAX_VAULT_SEEN);
  }
}

/**
 * Persist seen puzzle IDs in IndexedDB vault.
 */
export async function vaultMarkSeenIds(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  const now = Date.now();
  const clean = ids
    .map((id) => (typeof id === "string" ? id.trim() : ""))
    .filter((id) => id.length > 0 && id.length <= 128);

  if (!clean.length) return;

  for (let i = 0; i < clean.length; i++) {
    memSeen.set(clean[i], now + i);
  }
  if (memSeen.size > MAX_VAULT_SEEN) {
    const drop = memSeen.size - MAX_VAULT_SEEN;
    const keys = Array.from(memSeen.keys()).slice(0, drop);
    for (const k of keys) memSeen.delete(k);
  }

  const db = await openVaultDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_SEEN, "readwrite");
    const store = tx.objectStore(STORE_SEEN);
    for (let i = 0; i < clean.length; i++) {
      store.put({ id: clean[i], seenAt: now + i } satisfies SeenRecord);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // ignore IDB write failures
  }
}

/**
 * Remove recycled IDs from the vault's seenIds store when a theme completes 100%.
 */
export async function vaultRemoveSeenIds(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  for (const id of ids) memSeen.delete(id);

  const db = await openVaultDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_SEEN, "readwrite");
    const store = tx.objectStore(STORE_SEEN);
    for (const id of ids) {
      store.delete(id);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // ignore IDB delete failures
  }
}

/**
 * Retrieve set of already-scanned external game IDs so game harvesting never re-scans them.
 */
export async function vaultGetScannedGameIds(): Promise<Set<string>> {
  const db = await openVaultDb();
  if (!db) {
    return new Set(memScannedGames.keys());
  }
  try {
    const tx = db.transaction(STORE_SCANNED_GAMES, "readonly");
    const store = tx.objectStore(STORE_SCANNED_GAMES);
    const rows = (await requestToPromise(store.getAll())) as ScannedGameRecord[];
    return new Set(rows.filter((r) => r && typeof r.id === "string").map((r) => r.id));
  } catch {
    return new Set(memScannedGames.keys());
  }
}

/**
 * Record scanned game IDs permanently in the vault.
 */
export async function vaultMarkGamesScanned(
  ids: readonly string[],
  source: "lichess" | "chesscom" | "local" = "local"
): Promise<void> {
  if (!ids.length) return;
  const now = Date.now();
  const clean = ids
    .map((id) => (typeof id === "string" ? id.trim() : ""))
    .filter((id) => id.length > 0 && id.length <= 200);
  if (!clean.length) return;

  for (const id of clean) {
    memScannedGames.set(id, { id, source, scannedAt: now });
  }
  if (memScannedGames.size > MAX_SCANNED_GAMES) {
    const drop = memScannedGames.size - MAX_SCANNED_GAMES;
    const keys = Array.from(memScannedGames.keys()).slice(0, drop);
    for (const k of keys) memScannedGames.delete(k);
  }

  const db = await openVaultDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_SCANNED_GAMES, "readwrite");
    const store = tx.objectStore(STORE_SCANNED_GAMES);
    for (const id of clean) {
      store.put({ id, source, scannedAt: now } satisfies ScannedGameRecord);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // ignore IDB failures
  }
}

/**
 * Clear in-memory fallback caches (for deterministic unit testing).
 */
export function resetVaultMemoryForTests(): void {
  memPuzzles.clear();
  memSeen.clear();
  memScannedGames.clear();
  dbPromise = null;
}
