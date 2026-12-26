import { Chess } from "chess.js";
import type {
  ExplorerMove,
  ExplorerResponse,
  UnifiedPuzzle,
  UnifiedPuzzleSource,
} from "../shared/chess";

/**
 * Serialized outbound request queue for Lichess APIs with HTTP 429 cooldown
 * handling so we never trigger bursts or stall the server on rate limits.
 */
export class SerializedApiQueue {
  private chain: Promise<unknown> = Promise.resolve();
  private rateLimitedUntil = 0;

  constructor(private readonly minGapMs = 150) {}

  isRateLimited(now = Date.now()): boolean {
    return now < this.rateLimitedUntil;
  }

  markRateLimited(retryAfterMs = 60_000, now = Date.now()): void {
    const safeMs = Math.max(5_000, Math.min(300_000, retryAfterMs));
    this.rateLimitedUntil = Math.max(this.rateLimitedUntil, now + safeMs);
  }

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      const result = await task();
      if (this.minGapMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.minGapMs));
      }
      return result;
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
}

export function parseExplorerResponseJson(
  data: {
    white?: number;
    draws?: number;
    black?: number;
    opening?: { eco: string; name: string } | null;
    moves?: Array<{
      san: string;
      uci: string;
      white: number;
      draws: number;
      black: number;
      averageRating?: number;
      opening?: { eco: string; name: string } | null;
    }>;
  },
  source: "masters" | "lichess"
): ExplorerResponse {
  const moves: ExplorerMove[] = (data.moves || []).slice(0, 6).map((m) => {
    const total = (m.white || 0) + (m.draws || 0) + (m.black || 0);
    const denom = total || 1;
    const whitePct = Math.round(((m.white || 0) / denom) * 100);
    const drawsPct = Math.round(((m.draws || 0) / denom) * 100);
    const blackPct = Math.max(0, 100 - whitePct - drawsPct);
    return {
      san: m.san,
      uci: m.uci,
      whitePct,
      drawsPct,
      blackPct,
      totalGames: total,
      ...(typeof m.averageRating === "number"
        ? { averageRating: m.averageRating }
        : {}),
      ...(m.opening ? { opening: m.opening } : {}),
    };
  });

  const totalGames = (data.white || 0) + (data.draws || 0) + (data.black || 0);
  return {
    source,
    opening: data.opening ?? null,
    totalGames,
    moves,
  };
}

/**
 * Converts a Lichess `/api/puzzle/daily` or `/api/puzzle/next` payload into
 * our unified Lichess-schema format where:
 *   - `fen` is the position BEFORE `moves[0]` (the opponent's setup move)
 *   - `moves[0]` is the opponent's last move (auto-applied on load)
 *   - `moves[1..]` is the puzzle solution starting with the player's move
 */
export function normalizeLichessPuzzlePayload(
  raw: unknown,
  source: Extract<UnifiedPuzzleSource, "lichess-daily" | "lichess-live">
): UnifiedPuzzle | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as {
    game?: { id?: string; pgn?: string };
    puzzle?: {
      id?: string;
      rating?: number;
      solution?: unknown;
      themes?: unknown;
      fen?: string;
      lastMove?: string;
      initialPly?: number;
    };
  };

  const p = obj.puzzle;
  const g = obj.game;
  if (!p || typeof p.id !== "string" || !Array.isArray(p.solution)) {
    return null;
  }
  const solution = p.solution.filter(
    (m): m is string => typeof m === "string" && /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(m)
  );
  if (solution.length === 0) return null;

  const themes = Array.isArray(p.themes)
    ? p.themes.filter((t): t is string => typeof t === "string").slice(0, 12)
    : [];

  let fenBeforeSetup: string | null = null;
  let setupMoveUci: string | null = null;

  if (g?.pgn && typeof g.pgn === "string") {
    try {
      const tokens = g.pgn
        .replace(/\{[^}]*\}/g, " ")
        .replace(/\d+\.(\.\.)?/g, " ")
        .trim()
        .split(/\s+/)
        .filter((tok) => tok && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok));

      const chess = new Chess();
      let prevFen: string | null = null;
      let lastUci: string | null = null;

      for (let i = 0; i < tokens.length; i++) {
        prevFen = chess.fen();
        const mv = chess.move(tokens[i]);
        if (!mv) break;
        lastUci = mv.lan.toLowerCase();
      }

      if (prevFen && lastUci) {
        // Verify solution[0] is legal from the position AFTER setup move
        const checkChess = new Chess(prevFen);
        const sMv = checkChess.move({
          from: lastUci.slice(0, 2),
          to: lastUci.slice(2, 4),
          promotion: lastUci[4] || undefined,
        });
        if (sMv) {
          const sol0 = solution[0].toLowerCase();
          const solMv = checkChess.move({
            from: sol0.slice(0, 2),
            to: sol0.slice(2, 4),
            promotion: sol0[4] || undefined,
          });
          if (solMv) {
            fenBeforeSetup = prevFen;
            setupMoveUci = lastUci;
          }
        }
      }
    } catch {
      // Fallback below if PGN replay failed
    }
  }

  // Fallback: if we have `p.fen` directly (after setup move) and can't recover pre-setup FEN,
  // skip if we need strict moves[0] setup semantics without corrupting the puzzle.
  if (!fenBeforeSetup || !setupMoveUci) {
    return null;
  }

  const openingTags = extractOpeningTagsFromPgn(g?.pgn ?? "");
  const gameUrl =
    g?.id && /^[a-zA-Z0-9_-]{4,24}$/.test(g.id)
      ? `https://lichess.org/${g.id}${
          typeof p.initialPly === "number" ? `#${p.initialPly + 1}` : ""
        }`
      : undefined;

  return {
    id: `li_${p.id}`,
    fen: fenBeforeSetup,
    moves: [setupMoveUci, ...solution.map((m) => m.toLowerCase())],
    rating:
      typeof p.rating === "number" && Number.isFinite(p.rating)
        ? Math.max(600, Math.min(3200, Math.round(p.rating)))
        : 1500,
    themes,
    openingTags,
    gameUrl,
    source,
  };
}

/**
 * Normalizes a Chess.com Public API daily/random puzzle payload.
 * Chess.com provides `fen` and `pgn` (starting directly on the player's move).
 * If a real PGN solution exists we extract it; note we return `moves: ["", ...]`
 * ONLY if no setup move exists, or better yet prepend `null`? To keep `moves[0]`
 * strictly a legal setup move, we store `setupUci` when available, otherwise
 * return `null` unless callers accept starting directly on `fen`.
 */
function computeStablePuzzleHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0").slice(0, 4);
  return `${part1}${part2}`;
}

export function normalizeChessComPuzzlePayload(
  raw: unknown,
  source: Extract<UnifiedPuzzleSource, "chesscom-daily" | "chesscom-random">
): UnifiedPuzzle | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as {
    title?: string;
    url?: string;
    fen?: string;
    pgn?: string;
    publish_time?: number;
  };
  if (typeof obj.fen !== "string" || typeof obj.pgn !== "string") return null;

  try {
    const startChess = new Chess(obj.fen);
    // Strip headers and comments from PGN body
    const body = obj.pgn
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\{[^}]*\}/g, " ")
      .replace(/\([^)]*\)/g, " ")
      .replace(/\d+\.(\.\.)?/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const tokens = body
      .split(" ")
      .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    if (tokens.length === 0) return null;

    const solutionUcis: string[] = [];
    for (const san of tokens) {
      const mv = startChess.move(san);
      if (!mv) break;
      solutionUcis.push(mv.lan.toLowerCase());
    }
    if (solutionUcis.length === 0) return null;

    const puzzleHash = computeStablePuzzleHash(
      `${obj.fen.trim()}:${solutionUcis.join(",")}`
    );
    const dateTag =
      source === "chesscom-daily" && typeof obj.publish_time === "number"
        ? new Date(obj.publish_time * 1000).toISOString().slice(0, 10)
        : "random";

    return {
      id: `cc_${dateTag}_${puzzleHash}`,
      fen: obj.fen,
      // Sentinel empty setup move tells the solver this position starts directly on the player's move
      moves: ["", ...solutionUcis],
      rating: 1550,
      themes: ["sacrifice", "middlegame"],
      openingTags: [],
      gameUrl:
        typeof obj.url === "string" && obj.url.startsWith("https://www.chess.com/")
          ? obj.url
          : undefined,
      title: typeof obj.title === "string" ? obj.title.slice(0, 120) : undefined,
      source,
    };
  } catch {
    return null;
  }
}

export function extractOpeningTagsFromPgn(pgn: string): string[] {
  const clean = pgn.trim();
  const tags: string[] = [];
  if (/^e4 c5/i.test(clean)) tags.push("Sicilian_Defense");
  if (/^e4 e6/i.test(clean)) tags.push("French_Defense");
  if (/^e4 c6/i.test(clean)) tags.push("Caro_Kann_Defense");
  if (/^e4 e5 Nf3 Nc6 Bc4/i.test(clean)) tags.push("Italian_Game");
  if (/^e4 e5 Nf3 Nc6 Bb5/i.test(clean)) tags.push("Ruy_Lopez");
  if (/^e4 e5 f4/i.test(clean)) tags.push("Kings_Gambit");
  if (/^e4 e5 Nf3 Nc6 Nc3/i.test(clean)) tags.push("Three_Knights");
  if (/^e4 e5 Nf3 d6/i.test(clean)) tags.push("Philidor_Defense");
  if (/^d4 d5 c4/i.test(clean)) tags.push("Queens_Gambit");
  if (/^d4 (d5|Nf6) Bf4/i.test(clean)) tags.push("London_System");
  if (/^d4 Nf6 c4 g6/i.test(clean)) tags.push("Kings_Indian_Defense");
  if (/^e4 e5 Nf3 Nc6 d4/i.test(clean)) tags.push("Scotch_Game");
  return tags;
}

const VALID_LICHESS_ANGLES = new Set([
  "mix",
  "fork",
  "pin",
  "skewer",
  "discoveredAttack",
  "doubleCheck",
  "deflection",
  "attraction",
  "clearance",
  "sacrifice",
  "capturingDefender",
  "removingDefender",
  "passedPawn",
  "bishopEndgame",
  "rookEndgame",
  "mateIn1",
  "mateIn2",
  "mateIn3",
  "endgame",
  "middlegame",
  "opening",
  "backRankMate",
  "kingsideAttack",
  "intermezzo",
  "zugzwang",
  "quietMove",
  "defensiveMove",
  "trappedPiece",
  "exposedKing",
  "attackingF2F7",
  "smotheredMate",
  "advantage",
]);

export function sanitizeLichessPuzzleAngle(raw: unknown): string {
  if (typeof raw !== "string") return "mix";
  const cleaned = raw.trim();
  if (cleaned === "removingDefender") return "capturingDefender";
  if (cleaned === "doubleCheck") return "discoveredAttack";
  if (cleaned === "passedPawn") return "endgame";
  if (VALID_LICHESS_ANGLES.has(cleaned)) return cleaned;
  return "mix";
}

export function sanitizePuzzleDifficulty(
  raw: unknown
): "easier" | "normal" | "harder" {
  if (raw === "easier" || raw === "harder" || raw === "normal") return raw;
  return "normal";
}
