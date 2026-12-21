import { detectOpening } from "@/lib/openingBook";
import { parsePgnGame } from "@/lib/pgnUtils";
import type {
  ExternalLinkedGame,
  ExternalPlatform,
  LinkedTimeControl,
} from "@shared/chess";

const LINKED_GAMES_CACHE_KEY = "mirqab_linked_games_cache_v1";
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,32}$/;

export function sanitizeExternalUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || !USERNAME_PATTERN.test(trimmed)) return null;
  return trimmed;
}

function normalizeTimeControl(rawSpeed: unknown): LinkedTimeControl {
  const s = typeof rawSpeed === "string" ? rawSpeed.toLowerCase() : "";
  if (s === "bullet" || s === "ultrabullet") return "bullet";
  if (s === "blitz") return "blitz";
  if (s === "rapid") return "rapid";
  if (s === "daily" || s === "correspondence") return "daily";
  return "classical";
}

function extractOpeningFromPgn(pgn: string): { eco: string; name: string } {
  const ecoMatch = pgn.match(/\[ECO\s+"([^"]+)"\]/i);
  const openingMatch = pgn.match(/\[Opening\s+"([^"]+)"\]/i);
  const ecoUrlMatch = pgn.match(/\[ECOUrl\s+"([^"]+)"\]/i);

  let eco = ecoMatch?.[1]?.trim() || "";
  let name = openingMatch?.[1]?.trim() || "";

  if (!name && ecoUrlMatch?.[1]) {
    const parts = ecoUrlMatch[1].split("/").filter(Boolean);
    const slug = parts[parts.length - 1] || "";
    if (slug) {
      name = decodeURIComponent(slug).replace(/-/g, " ").trim();
    }
  }

  if (!name) {
    try {
      const parsed = parsePgnGame(pgn, "en");
      const detected = detectOpening(parsed.moves.map((m) => m.san));
      if (detected) {
        eco = eco || detected.eco;
        name = detected.nameEn;
      }
    } catch {
      // fallback below
    }
  }

  return {
    eco: eco || "—",
    name: name || "Custom Opening",
  };
}

interface RawLichessPlayer {
  user?: { name?: string; id?: string; title?: string };
  rating?: number;
}

interface RawLichessGame {
  id?: string;
  rated?: boolean;
  variant?: string;
  speed?: string;
  createdAt?: number;
  lastMoveAt?: number;
  status?: string;
  winner?: "white" | "black";
  players?: {
    white?: RawLichessPlayer;
    black?: RawLichessPlayer;
  };
  opening?: { eco?: string; name?: string };
  pgn?: string;
  moves?: string;
}

export function escapePgnHeaderValue(raw: string): string {
  return String(raw)
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\]/g, "");
}

export function isAllowedChessComPubUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.hostname.toLowerCase() !== "api.chess.com") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;
    if (!parsed.pathname.startsWith("/pub/")) return false;
    if (parsed.pathname.includes("..")) return false;
    return true;
  } catch {
    return false;
  }
}

function buildFallbackPgnFromLichess(g: RawLichessGame): string {
  const whiteName = escapePgnHeaderValue(g.players?.white?.user?.name || "White");
  const blackName = escapePgnHeaderValue(g.players?.black?.user?.name || "Black");
  const speed = escapePgnHeaderValue(g.speed || "Game");
  const siteId = escapePgnHeaderValue(g.id || "");
  const result =
    g.winner === "white"
      ? "1-0"
      : g.winner === "black"
        ? "0-1"
        : g.status === "draw" || g.status === "stalemate"
          ? "1/2-1/2"
          : "*";
  const moves = (g.moves || "").trim();
  const ecoHeader = g.opening?.eco
    ? `[ECO "${escapePgnHeaderValue(g.opening.eco)}"]\n`
    : "";
  const openingHeader = g.opening?.name
    ? `[Opening "${escapePgnHeaderValue(g.opening.name)}"]\n`
    : "";
  return `[Event "Lichess ${speed}"]\n[Site "https://lichess.org/${siteId}"]\n[White "${whiteName}"]\n[Black "${blackName}"]\n[Result "${result}"]\n${ecoHeader}${openingHeader}\n${moves} ${result}`.trim();
}

export function parseLichessNdjsonGames(
  ndjsonText: string,
  username: string
): ExternalLinkedGame[] {
  const targetLower = username.trim().toLowerCase();
  const lines = ndjsonText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const results: ExternalLinkedGame[] = [];

  for (const line of lines) {
    let raw: RawLichessGame;
    try {
      raw = JSON.parse(line) as RawLichessGame;
    } catch {
      continue;
    }
    if (!raw.id) continue;
    if (raw.variant && raw.variant !== "standard") continue;

    const pgn = (raw.pgn || "").trim() || buildFallbackPgnFromLichess(raw);
    if (!pgn) continue;

    const whiteName =
      raw.players?.white?.user?.name ||
      raw.players?.white?.user?.id ||
      "White";
    const blackName =
      raw.players?.black?.user?.name ||
      raw.players?.black?.user?.id ||
      "Black";

    const isBlack =
      blackName.toLowerCase() === targetLower &&
      whiteName.toLowerCase() !== targetLower;
    const userColor: "w" | "b" = isBlack ? "b" : "w";

    let resultLabel: "1-0" | "0-1" | "1/2-1/2" | "*";
    let userOutcome: "win" | "loss" | "draw";
    if (raw.winner === "white") {
      resultLabel = "1-0";
      userOutcome = userColor === "w" ? "win" : "loss";
    } else if (raw.winner === "black") {
      resultLabel = "0-1";
      userOutcome = userColor === "b" ? "win" : "loss";
    } else {
      resultLabel = "1/2-1/2";
      userOutcome = "draw";
    }

    const fallbackOpening =
      !raw.opening?.name || !raw.opening?.eco
        ? extractOpeningFromPgn(pgn)
        : null;
    const eco = raw.opening?.eco || fallbackOpening?.eco || "—";
    const openingName =
      raw.opening?.name || fallbackOpening?.name || "Custom Opening";

    const timestampMs = raw.lastMoveAt || raw.createdAt || Date.now();

    results.push({
      id: `lichess:${raw.id}`,
      platform: "lichess",
      url: `https://lichess.org/${raw.id}`,
      pgn,
      whiteName,
      whiteRating:
        typeof raw.players?.white?.rating === "number"
          ? raw.players.white.rating
          : null,
      whiteTitle: raw.players?.white?.user?.title ?? null,
      blackName,
      blackRating:
        typeof raw.players?.black?.rating === "number"
          ? raw.players.black.rating
          : null,
      blackTitle: raw.players?.black?.user?.title ?? null,
      userColor,
      userOutcome,
      resultLabel,
      timeControl: normalizeTimeControl(raw.speed),
      openingName,
      eco,
      playedAt: new Date(timestampMs).toISOString(),
      rated: Boolean(raw.rated),
    });
  }

  return results;
}

export interface RawChessComArchiveGame {
  url?: string;
  pgn?: string;
  rules?: string;
  time_class?: string;
  end_time?: number;
  rated?: boolean;
  white?: { username?: string; rating?: number; result?: string };
  black?: { username?: string; rating?: number; result?: string };
}

function resolveChessComOutcome(
  whiteResult: string | undefined,
  blackResult: string | undefined,
  userColor: "w" | "b"
): { resultLabel: "1-0" | "0-1" | "1/2-1/2" | "*"; userOutcome: "win" | "loss" | "draw" } {
  const wr = (whiteResult || "").toLowerCase();
  const br = (blackResult || "").toLowerCase();
  if (wr === "win") {
    return {
      resultLabel: "1-0",
      userOutcome: userColor === "w" ? "win" : "loss",
    };
  }
  if (br === "win") {
    return {
      resultLabel: "0-1",
      userOutcome: userColor === "b" ? "win" : "loss",
    };
  }
  return { resultLabel: "1/2-1/2", userOutcome: "draw" };
}

export function normalizeChessComArchiveGames(
  games: RawChessComArchiveGame[],
  username: string
): ExternalLinkedGame[] {
  const targetLower = username.trim().toLowerCase();
  const out: ExternalLinkedGame[] = [];

  for (const g of games) {
    if (!g.pgn || !g.url) continue;
    if (g.rules && g.rules !== "chess") continue;

    const whiteName = g.white?.username || "White";
    const blackName = g.black?.username || "Black";
    const isBlack =
      blackName.toLowerCase() === targetLower &&
      whiteName.toLowerCase() !== targetLower;
    const userColor: "w" | "b" = isBlack ? "b" : "w";

    const { resultLabel, userOutcome } = resolveChessComOutcome(
      g.white?.result,
      g.black?.result,
      userColor
    );

    const idMatch = g.url.match(/\/(\d+)(?:\?.*)?$/);
    const idSuffix = idMatch?.[1] ?? String(g.end_time ?? out.length);
    const { eco, name } = extractOpeningFromPgn(g.pgn);

    out.push({
      id: `chesscom:${idSuffix}`,
      platform: "chesscom",
      url: g.url,
      pgn: g.pgn,
      whiteName,
      whiteRating:
        typeof g.white?.rating === "number" ? g.white.rating : null,
      whiteTitle: null,
      blackName,
      blackRating:
        typeof g.black?.rating === "number" ? g.black.rating : null,
      blackTitle: null,
      userColor,
      userOutcome,
      resultLabel,
      timeControl: normalizeTimeControl(g.time_class),
      openingName: name,
      eco,
      playedAt: new Date((g.end_time ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      rated: Boolean(g.rated),
    });
  }

  return out;
}

const EXTERNAL_FETCH_TIMEOUT_MS = 15000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = EXTERNAL_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  let timedOut = false;
  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error("REQUEST_TIMEOUT", { cause: err });
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function fetchLichessUserGames(
  rawUsername: string,
  maxGames = 50,
  options?: { signal?: AbortSignal; onProgress?: (count: number) => void }
): Promise<ExternalLinkedGame[]> {
  const username = sanitizeExternalUsername(rawUsername);
  if (!username) {
    throw new Error("INVALID_USERNAME");
  }

  const clampedMax = Math.max(1, Math.min(500, Math.round(maxGames)));
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(
    username
  )}?max=${clampedMax}&pgnInJson=true&opening=true&clocks=true`;

  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "application/x-ndjson",
    },
    signal: options?.signal,
  });

  if (res.status === 404) {
    throw new Error("USER_NOT_FOUND");
  }
  if (res.status === 429) {
    throw new Error("RATE_LIMITED");
  }
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }

  const text = await res.text();
  const parsed = parseLichessNdjsonGames(text, username);
  options?.onProgress?.(parsed.length);
  return parsed;
}

export async function fetchChessComLinkedGames(
  rawUsername: string,
  maxGames = 50,
  options?: { signal?: AbortSignal; onProgress?: (count: number) => void }
): Promise<ExternalLinkedGame[]> {
  const username = sanitizeExternalUsername(rawUsername);
  if (!username) {
    throw new Error("INVALID_USERNAME");
  }

  const clampedMax = Math.max(1, Math.min(500, Math.round(maxGames)));
  const normalized = username.toLowerCase();
  const archivesRes = await fetchWithTimeout(
    `https://api.chess.com/pub/player/${encodeURIComponent(normalized)}/games/archives`,
    {
      headers: { Accept: "application/json" },
      signal: options?.signal,
    }
  );

  if (archivesRes.status === 404) {
    throw new Error("USER_NOT_FOUND");
  }
  if (archivesRes.status === 429) {
    throw new Error("RATE_LIMITED");
  }
  if (!archivesRes.ok) {
    throw new Error(`HTTP_${archivesRes.status}`);
  }

  const archivesJson = (await archivesRes.json()) as { archives?: string[] };
  const archives = archivesJson.archives ?? [];
  if (archives.length === 0) {
    return [];
  }

  const maxMonths = clampedMax > 50 ? 18 : 3;
  const collected: ExternalLinkedGame[] = [];
  for (
    let i = archives.length - 1;
    i >= Math.max(0, archives.length - maxMonths);
    i--
  ) {
    if (options?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    if (collected.length >= clampedMax) break;
    const monthUrl = archives[i];
    if (!isAllowedChessComPubUrl(monthUrl)) continue;
    const monthRes = await fetchWithTimeout(monthUrl, {
      headers: { Accept: "application/json" },
      signal: options?.signal,
    });
    if (monthRes.status === 429) {
      throw new Error("RATE_LIMITED");
    }
    if (!monthRes.ok) {
      if (monthRes.status === 404) continue;
      throw new Error(`HTTP_${monthRes.status}`);
    }
    const monthData = (await monthRes.json()) as {
      games?: RawChessComArchiveGame[];
    };
    const monthGames = (monthData.games ?? []).slice().reverse();
    const normalizedBatch = normalizeChessComArchiveGames(monthGames, normalized);
    for (const g of normalizedBatch) {
      collected.push(g);
      if (collected.length >= clampedMax) break;
    }
    options?.onProgress?.(collected.length);
  }

  return collected;
}

interface LinkedGamesCacheStore {
  lichess?: { username: string; fetchedAt: string; games: ExternalLinkedGame[] };
  chesscom?: { username: string; fetchedAt: string; games: ExternalLinkedGame[] };
}

export function loadCachedLinkedGames(
  platform: ExternalPlatform,
  username: string | null | undefined
): ExternalLinkedGame[] {
  if (!username || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(LINKED_GAMES_CACHE_KEY);
    if (!raw) return [];
    const store = JSON.parse(raw) as LinkedGamesCacheStore;
    const entry = store[platform];
    if (!entry) return [];
    if (entry.username.toLowerCase() !== username.trim().toLowerCase()) {
      return [];
    }
    return Array.isArray(entry.games) ? entry.games : [];
  } catch {
    return [];
  }
}

export function saveCachedLinkedGames(
  platform: ExternalPlatform,
  username: string,
  games: ExternalLinkedGame[]
): void {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(LINKED_GAMES_CACHE_KEY);
    const store: LinkedGamesCacheStore = raw
      ? (JSON.parse(raw) as LinkedGamesCacheStore)
      : {};
    store[platform] = {
      username: username.trim(),
      fetchedAt: new Date().toISOString(),
      games: games.slice(0, 50),
    };
    localStorage.setItem(LINKED_GAMES_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export interface PersonalOpeningSummary {
  openingName: string;
  eco: string;
  gamesCount: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  sampleGame: ExternalLinkedGame;
}

export function summarizeOpeningProfileFromGames(
  games: ExternalLinkedGame[]
): PersonalOpeningSummary[] {
  const buckets = new Map<
    string,
    {
      openingName: string;
      eco: string;
      gamesCount: number;
      wins: number;
      draws: number;
      losses: number;
      sampleGame: ExternalLinkedGame;
    }
  >();

  for (const g of games) {
    const key = `${g.eco}:${g.openingName}`.toLowerCase();
    const prev = buckets.get(key);
    if (!prev) {
      buckets.set(key, {
        openingName: g.openingName,
        eco: g.eco,
        gamesCount: 1,
        wins: g.userOutcome === "win" ? 1 : 0,
        draws: g.userOutcome === "draw" ? 1 : 0,
        losses: g.userOutcome === "loss" ? 1 : 0,
        sampleGame: g,
      });
    } else {
      prev.gamesCount++;
      if (g.userOutcome === "win") prev.wins++;
      else if (g.userOutcome === "draw") prev.draws++;
      else prev.losses++;
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.gamesCount - a.gamesCount)
    .slice(0, 8)
    .map((item) => ({
      ...item,
      winRatePct: Math.round((item.wins / Math.max(1, item.gamesCount)) * 100),
    }));
}
