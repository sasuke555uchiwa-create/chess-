import express from "express";
import fs from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { GoogleGenAI } from "@google/genai";
import helmet from "helmet";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  getClassificationLabel,
  type AppLanguage,
  type CoachChatMessage,
  type CoachCourseFilter,
  type CoachExplainResponse,
  type CoachPlayerProfile,
  type EvalScore,
  type ExplorerResponse,
  type GameReviewResult,
  type MoveClassification,
  type PlayerProfileInfo,
  type PuzzleApiResponse,
  type PuzzleBatchResponse,
  type TablebaseMove,
  type TablebaseResponse,
  type TacticalMotifSummary,
  type UnifiedPuzzle,
} from "../../shared/chess";
import { extractTacticalMotifs } from "../../shared/tacticalMotifs";
import {
  buildCoachChatSystemInstruction,
  buildCoachGenerateContents,
  buildContextualFollowUps,
  buildLocalizedCoachErrorMessage,
  classifyGeminiError,
  DEFAULT_GEMINI_MODEL,
  generateCoachContentWithFallback,
  normalizeCoachPersonaAlias,
  parseCoachFollowUpsFromText,
  sanitizeGeminiModelName,
  streamCoachContentWithFallback,
  testGeminiKeyWithFallback,
} from "../coachChatHelper";
import {
  getCoachSystemStylePrompt,
  sanitizeCoachId,
} from "../../shared/coachPersonas";
import {
  fetchChessComPlayerProfile,
  fetchChessComUserGames,
  importGameFromUrl,
  ImportError,
  normalizePlayerLookupName,
  sanitizeExternalHttpsUrl,
  USER_AGENT,
} from "../importService";
import {
  normalizeChessComPuzzlePayload,
  normalizeLichessPuzzlePayload,
  parseExplorerResponseJson,
  sanitizeLichessPuzzleAngle,
  sanitizePuzzleDifficulty,
  SerializedApiQueue,
} from "../lichessProxyHelper";
import { ServerPuzzlePool } from "../puzzlePool";
import { createRateLimiter } from "../rateLimiter";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..", "..");

const SHARE_ID_PATTERN = /^[a-zA-Z0-9_-]{8,32}$/;

// In-memory LRU-bounded caches
const sharedReviews = new Map<string, GameReviewResult>();
const coachCache = new Map<string, CoachExplainResponse>();
const explorerCache = new Map<string, ExplorerResponse>();
const explorerMastersCache = new Map<string, ExplorerResponse>();
const explorerLichessCache = new Map<string, ExplorerResponse>();
const dailyPuzzleCache = new Map<string, UnifiedPuzzle>();
const tablebaseCache = new Map<string, TablebaseResponse>();
const playerProfileCache = new Map<string, PlayerProfileInfo>();

// Shared serialized outbound queues to respect Lichess API rate limits
const lichessExplorerQueue = new SerializedApiQueue(180);
const lichessPuzzleQueue = new SerializedApiQueue(220);
const lichessTablebaseQueue = new SerializedApiQueue(220);
const serverPuzzlePool = new ServerPuzzlePool({
  projectRoot,
  queue: lichessPuzzleQueue,
  userAgent: USER_AGENT,
});

const MAX_LICHESS_PROFILE_BYTES = 128 * 1024;
const MAX_WIKI_SUMMARY_BYTES = 256 * 1024;
const MAX_EXPLORER_BYTES = 512 * 1024;
const MAX_TABLEBASE_BYTES = 256 * 1024;
const MAX_FIRESTORE_REST_BYTES = 1024 * 1024;

async function readJsonWithByteLimit<T>(
  res: Response,
  maxBytes: number
): Promise<T> {
  const contentLengthHeader = res.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(`Upstream response exceeded max size (${maxBytes} bytes)`);
    }
  }
  if (!res.body) {
    const text = await res.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new Error(`Upstream response exceeded max size (${maxBytes} bytes)`);
    }
    return JSON.parse(text) as T;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Upstream response exceeded max size (${maxBytes} bytes)`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return JSON.parse(merged.toString("utf8")) as T;
}

class SlidingQuotaTracker {
  private readonly hits = new Map<string, number[]>();
  private readonly maxKeys = 5_000;

  consume(key: string, windowMs: number, limit: number): boolean {
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = this.hits.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);
    if (active.length >= limit) {
      return false;
    }
    active.push(now);
    if (this.hits.has(key)) this.hits.delete(key);
    this.hits.set(key, active);
    if (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest !== undefined) this.hits.delete(oldest);
    }
    return true;
  }
}

function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V, limit: number) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

function normalizeCoachLanguage(raw: unknown): AppLanguage {
  return raw === "fr" || raw === "ar" || raw === "en" ? raw : "en";
}

function resolveRequestLanguage(req: express.Request): AppLanguage {
  const bodyLang = (req.body as { language?: unknown } | undefined)?.language;
  if (bodyLang === "fr" || bodyLang === "ar" || bodyLang === "en") {
    return bodyLang;
  }
  const queryLang = req.query?.language;
  if (queryLang === "fr" || queryLang === "ar" || queryLang === "en") {
    return queryLang;
  }
  const accept = (req.header("accept-language") || "").toLowerCase();
  if (accept.startsWith("ar")) return "ar";
  if (accept.startsWith("fr")) return "fr";
  return "en";
}

export function getGeminiModel(): string {
  const envModel = sanitizeGeminiModelName(process.env.GEMINI_MODEL);
  return envModel ?? DEFAULT_GEMINI_MODEL;
}

export function extractGeminiModelFromRequest(req: express.Request): string {
  const headerModel = sanitizeGeminiModelName(req.header("x-gemini-model"));
  return headerModel ?? getGeminiModel();
}

export function extractGeminiApiKeyFromRequest(req: express.Request): {
  apiKey: string | null;
  fromUserHeader: boolean;
  invalidHeader: boolean;
} {
  const rawHeader = req.header("x-gemini-api-key");
  if (typeof rawHeader === "string" && rawHeader.trim().length > 0) {
    const trimmed = rawHeader.trim();
    if (trimmed.length < 10 || trimmed.length > 256 || /\s/.test(trimmed)) {
      return { apiKey: null, fromUserHeader: true, invalidHeader: true };
    }
    return { apiKey: trimmed, fromUserHeader: true, invalidHeader: false };
  }
  const envKey = process.env.GEMINI_API_KEY?.trim() || null;
  return { apiKey: envKey, fromUserHeader: false, invalidHeader: false };
}

function localizedInvalidKeyMessage(lang: AppLanguage): string {
  return buildLocalizedCoachErrorMessage("INVALID_API_KEY", lang);
}

interface FirebasePublicConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readFirebasePublicConfig(): FirebasePublicConfig | null {
  try {
    const cfgPath = path.resolve(projectRoot, "firebase-applet-config.json");
    if (!fs.existsSync(cfgPath)) return null;
    const raw = fs.readFileSync(cfgPath, "utf8");
    return JSON.parse(raw) as FirebasePublicConfig;
  } catch {
    return null;
  }
}

function decodeFirestoreRestValue(val: unknown): unknown {
  if (!val || typeof val !== "object") return undefined;
  const v = val as Record<string, unknown>;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return String(v.stringValue);
  if ("timestampValue" in v) return String(v.timestampValue);
  if ("arrayValue" in v) {
    const arr = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreRestValue) : [];
  }
  if ("mapValue" in v) {
    const fields = (
      v.mapValue as { fields?: Record<string, unknown> } | undefined
    )?.fields;
    if (!fields || typeof fields !== "object") return {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(fv);
    }
    return out;
  }
  return undefined;
}

async function fetchSharedReviewFromFirestoreRest(
  shareId: string
): Promise<GameReviewResult | null> {
  if (!SHARE_ID_PATTERN.test(shareId)) return null;
  const cfg = readFirebasePublicConfig();
  if (!cfg?.projectId) return null;
  const databaseId = cfg.firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    databaseId
  )}/documents/sharedReviews/${encodeURIComponent(shareId)}`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const json = await readJsonWithByteLimit<{
      fields?: Record<string, unknown>;
    }>(res, MAX_FIRESTORE_REST_BYTES);
    const decoded = decodeFirestoreRestValue(json?.fields?.review);
    if (
      decoded &&
      typeof decoded === "object" &&
      typeof (decoded as GameReviewResult).pgn === "string" &&
      Array.isArray((decoded as GameReviewResult).moves)
    ) {
      return decoded as GameReviewResult;
    }
    return null;
  } catch {
    return null;
  }
}

const MoveClassificationSchema = z.enum([
  "brilliant",
  "great",
  "best",
  "tricky",
  "excellent",
  "good",
  "book",
  "forced",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
]);

const EvalScoreSchema = z
  .object({
    cp: z.number().finite().min(-100_000).max(100_000),
    mate: z.number().int().finite().min(-500).max(500).nullable(),
  })
  .strict();

const httpsUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password;
      } catch {
        return false;
      }
    },
    { message: "URL must use https://" }
  );

const validFenSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine(
    (fen) => {
      try {
        new Chess(fen);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Invalid FEN string" }
  );

const PlayerCountsSchema = z
  .object({
    brilliant: z.number().int().finite().min(0).max(2000),
    great: z.number().int().finite().min(0).max(2000),
    best: z.number().int().finite().min(0).max(2000),
    tricky: z.number().int().finite().min(0).max(2000),
    excellent: z.number().int().finite().min(0).max(2000),
    good: z.number().int().finite().min(0).max(2000),
    book: z.number().int().finite().min(0).max(2000),
    forced: z.number().int().finite().min(0).max(2000),
    inaccuracy: z.number().int().finite().min(0).max(2000),
    mistake: z.number().int().finite().min(0).max(2000),
    miss: z.number().int().finite().min(0).max(2000),
    blunder: z.number().int().finite().min(0).max(2000),
  })
  .strict();

const PhaseAccuracySchema = z
  .object({
    opening: z.number().finite().min(0).max(100).nullable(),
    middlegame: z.number().finite().min(0).max(100).nullable(),
    endgame: z.number().finite().min(0).max(100).nullable(),
  })
  .strict();

const AnalyzedMoveSchema = z
  .object({
    ply: z.number().int().finite().min(1).max(1000),
    moveNumber: z.number().int().finite().min(1).max(500),
    color: z.enum(["w", "b"]),
    san: z.string().max(24),
    uci: z.string().max(10),
    from: z.string().max(4),
    to: z.string().max(4),
    fenBefore: z.string().max(120),
    fenAfter: z.string().max(120),
    evalBefore: EvalScoreSchema,
    evalAfter: EvalScoreSchema,
    bestMoveUci: z.string().max(10).nullable(),
    bestMoveSan: z.string().max(24).nullable(),
    bestReplyUci: z.string().max(10).nullable().optional(),
    bestReplySan: z.string().max(24).nullable().optional(),
    pvSan: z.array(z.string().max(24)).max(20),
    pvUci: z.array(z.string().max(10)).max(20).optional(),
    replyPvSan: z.array(z.string().max(24)).max(20).optional(),
    replyPvUci: z.array(z.string().max(10)).max(20).optional(),
    cpLoss: z.number().finite().min(-100_000).max(100_000),
    classification: MoveClassificationSchema,
    deepened: z.boolean().optional(),
    clockSec: z.number().finite().min(0).max(1_000_000).nullable().optional(),
    timeSpentSec: z.number().finite().min(0).max(1_000_000).nullable().optional(),
    isTimeTrouble: z.boolean().optional(),
    tacticalTagAr: z.string().max(160).optional(),
    explanationAr: z.string().max(2000),
  })
  .strict();

const SharePlayerSchema = z
  .object({
    name: z.string().max(160),
    rating: z.string().max(24).optional(),
    avatarUrl: httpsUrlSchema.nullable().optional(),
    title: z.string().max(24).nullable().optional(),
    accuracy: z.number().finite().min(0).max(100),
    estimatedElo: z.number().finite().min(0).max(4000).optional(),
    counts: PlayerCountsSchema,
    phaseAccuracy: PhaseAccuracySchema.optional(),
  })
  .strict();

const ShareReviewSchema = z
  .object({
    review: z
      .object({
        id: z.string().max(128).optional(),
        pgn: z.string().trim().min(1).max(65536),
        initialFen: z.string().min(1).max(120).optional(),
        headers: z
          .record(z.string().max(64), z.string().max(1000))
          .refine((obj) => Object.keys(obj).length <= 64, {
            message: "Too many PGN headers",
          })
          .optional(),
        opening: z
          .object({
            eco: z.string().max(24),
            nameAr: z.string().max(200),
          })
          .strict()
          .nullable()
          .optional(),
        white: SharePlayerSchema,
        black: SharePlayerSchema,
        estimatedElo: z
          .object({
            white: z.number().finite().min(0).max(4000),
            black: z.number().finite().min(0).max(4000),
          })
          .strict()
          .optional(),
        acpl: z
          .object({
            white: z.number().finite().min(0).max(100_000),
            black: z.number().finite().min(0).max(100_000),
          })
          .strict()
          .optional(),
        result: z.string().max(24),
        moves: z.array(AnalyzedMoveSchema).max(500),
        criticalPlies: z.array(z.number().int().min(0).max(1000)).max(500).optional(),
        coachVerdictAr: z.string().max(4000).optional(),
        depth: z.number().int().finite().min(1).max(30),
        analysisMode: z.enum(["standard", "deep"]).optional(),
        isFavorite: z.boolean().optional(),
        analyzedAt: z.string().max(64),
      })
      .strict(),
    language: z.enum(["en", "fr", "ar"]).optional(),
  })
  .strict();

const CoachExplainSchema = z
  .object({
    fenBefore: validFenSchema,
    moveSan: z.string().trim().min(1).max(24),
    bestMoveUci: z.string().trim().max(10).nullable().optional(),
    bestMoveSan: z.string().trim().max(24).nullable().optional(),
    pvSan: z.array(z.string().trim().max(24)).max(10).optional(),
    classification: MoveClassificationSchema.optional(),
    evalBefore: EvalScoreSchema.optional(),
    evalAfter: EvalScoreSchema.optional(),
    cpLoss: z.number().finite().min(-100_000).max(100_000).optional(),
    language: z.enum(["en", "fr", "ar"]).optional(),
    coachId: z.string().trim().max(40).optional(),
  })
  .strict();

const CoachMistakePatternKeySchema = z.enum([
  "hanging_pieces",
  "king_safety",
  "endgame_conversion",
  "tactical_oversight",
  "opening_collapse",
  "time_trouble",
]);

const CoachOpeningStatSchema = z
  .object({
    eco: z.string().max(16),
    openingName: z.string().max(160),
    color: z.enum(["w", "b"]),
    gamesCount: z.number().int().finite().min(0).max(10_000),
    wins: z.number().int().finite().min(0).max(10_000),
    draws: z.number().int().finite().min(0).max(10_000),
    losses: z.number().int().finite().min(0).max(10_000),
    winRatePct: z.number().finite().min(0).max(100),
    avgEvalAfter12Cp: z.number().finite().min(-100_000).max(100_000).nullable(),
    earlyLossesCount: z.number().int().finite().min(0).max(10_000),
  })
  .strict();

const CoachMistakePatternSchema = z
  .object({
    patternKey: CoachMistakePatternKeySchema,
    count: z.number().int().finite().min(0).max(100_000),
    avgCpLoss: z.number().finite().min(0).max(100_000),
    sampleMoves: z.array(z.string().max(24)).max(12),
  })
  .strict();

const CoachSampleGameSchema = z
  .object({
    id: z.string().max(128),
    platform: z.enum(["lichess", "chesscom"]),
    url: z.string().max(400),
    pgn: z.string().max(65536).optional().default(""),
    openingName: z.string().max(160),
    eco: z.string().max(16),
    userColor: z.enum(["w", "b"]),
    userOutcome: z.enum(["win", "loss", "draw"]),
    playedAt: z.string().max(64),
    worstBlunderMove: z.string().max(48),
    worstBlunderPly: z.number().int().finite().min(0).max(1000).optional(),
    worstCpLoss: z.number().finite().min(0).max(100_000),
    reasonTag: CoachMistakePatternKeySchema,
  })
  .strict();

const CoachProfileSchema = z
  .object({
    id: z.literal("latest"),
    sourcePlatform: z.enum(["lichess", "chesscom", "both"]),
    lichessUsername: z.string().max(32).nullable(),
    chessComUsername: z.string().max(32).nullable(),
    targetGamesCount: z.number().int().finite().min(1).max(500),
    totalGamesAnalyzed: z.number().int().finite().min(0).max(1000),
    overallRecord: z
      .object({
        wins: z.number().int().finite().min(0).max(10_000),
        draws: z.number().int().finite().min(0).max(10_000),
        losses: z.number().int().finite().min(0).max(10_000),
        winRatePct: z.number().finite().min(0).max(100),
      })
      .strict(),
    avgGameLengthMoves: z.number().finite().min(0).max(500),
    earlyLossesBeforeMove15: z.number().int().finite().min(0).max(10_000),
    timeTroubleBlunders: z.number().int().finite().min(0).max(10_000),
    phaseAccuracy: PhaseAccuracySchema,
    weakestOpenings: z.array(CoachOpeningStatSchema).max(10),
    topMistakePatterns: z.array(CoachMistakePatternSchema).max(10),
    worstSampleGames: z.array(CoachSampleGameSchema).max(10),
    analyzedAt: z.string().max(64),
  })
  .strict();

const CoachCourseFiltersSchema = z
  .object({
    language: z.enum(["any", "en", "fr", "ar"]),
    platform: z.enum([
      "any",
      "Chessable",
      "Lichess Studies",
      "YouTube",
      "Udemy",
      "Chess.com",
    ]),
    budget: z.enum(["any", "free", "paid", "under_20", "under_50"]),
  })
  .strict();

const CoachChatHistoryItemSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    text: z.string().max(6000),
  })
  .strict();

const CoachChatSchema = z
  .object({
    message: z.string().trim().min(1).max(6000),
    profile: CoachProfileSchema.nullable().optional(),
    history: z.array(CoachChatHistoryItemSchema).max(20).optional(),
    language: z.enum(["en", "fr", "ar"]).optional(),
    courseFilters: CoachCourseFiltersSchema.optional(),
    coachId: z.string().trim().max(40).optional(),
    persona: z.string().trim().max(40).optional(),
    stream: z.boolean().optional(),
  })
  .strict();

function formatScoreForPrompt(
  score: EvalScore | undefined,
  lang: AppLanguage
): string {
  if (!score) {
    return lang === "ar" ? "غير متاح" : "N/A";
  }
  if (score.mate !== null) {
    return score.mate > 0 ? `+M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function buildDeterministicCoachSummary(params: {
  moveSan: string;
  bestMoveSan?: string | null;
  classification?: MoveClassification;
  motifs: TacticalMotifSummary;
  lang: AppLanguage;
}): string {
  const { moveSan, bestMoveSan, classification, motifs, lang } = params;
  const clsLabel = classification
    ? getClassificationLabel(classification, lang)
    : lang === "ar"
      ? "نقلة"
      : lang === "fr"
        ? "Coup"
        : "Move";
  const facts = motifs.facts ?? motifs.factsAr;

  if (lang === "fr") {
    if (facts.length > 0) {
      return `Le coup ${moveSan} est classé « ${clsLabel} ». ${facts.slice(0, 2).join(" ")}`;
    }
    if (bestMoveSan && bestMoveSan !== moveSan) {
      return `Le coup ${moveSan} est classé « ${clsLabel} » ; le meilleur coup selon Stockfish était ${bestMoveSan} pour conserver l'initiative.`;
    }
    return `Le coup ${moveSan} (${clsLabel}) répond bien aux exigences de la position.`;
  }

  if (lang === "en") {
    if (facts.length > 0) {
      return `${moveSan} is classified as ${clsLabel}. ${facts.slice(0, 2).join(" ")}`;
    }
    if (bestMoveSan && bestMoveSan !== moveSan) {
      return `${moveSan} is classified as ${clsLabel}; Stockfish preferred ${bestMoveSan} to keep the initiative and piece coordination.`;
    }
    return `${moveSan} (${clsLabel}) fits the demands of the current position.`;
  }

  if (facts.length > 0) {
    return `تُصنَّف النقلة ${moveSan} (${clsLabel}). ${facts.slice(0, 2).join(" ")}`;
  }
  if (bestMoveSan && bestMoveSan !== moveSan) {
    return `تُصنَّف النقلة ${moveSan} (${clsLabel})؛ كانت النقلة الأفضل وفق المحرك هي ${bestMoveSan} للحفاظ على المبادرة وتماسك القطع.`;
  }
  return `النقلة ${moveSan} (${clsLabel}) تنسجم مع متطلبات الموقف الحالي.`;
}

function countBoardPieces(board: Chess): number {
  let count = 0;
  for (const row of board.board()) {
    for (const sq of row) {
      if (sq) count++;
    }
  }
  return count;
}

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    })
  );

  // Scope larger JSON limits exclusively to routes expecting large review/chat payloads
  app.use("/api/reviews/share", express.json({ limit: "512kb" }));
  app.use("/api/coach/chat", express.json({ limit: "1mb" }));
  app.use("/api/coach", express.json({ limit: "2mb" }));
  app.use(express.json({ limit: "128kb" }));

  const coachLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    keyPrefix: "coach",
  });
  const importUrlLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
    keyPrefix: "import",
  });
  const shareLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
    keyPrefix: "share",
  });
  const profileLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: "profile",
  });
  const tablebaseLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: "tablebase",
  });

  const serverKeyQuota = new SlidingQuotaTracker();
  const SERVER_KEY_PER_IP_HOURLY_LIMIT = Math.max(
    1,
    Number(process.env.SERVER_KEY_PER_IP_HOURLY_LIMIT) || 60
  );
  const SERVER_KEY_GLOBAL_HOURLY_LIMIT = Math.max(
    1,
    Number(process.env.SERVER_KEY_GLOBAL_HOURLY_LIMIT) || 300
  );
  const SERVER_KEY_GLOBAL_DAILY_LIMIT = Math.max(
    1,
    Number(process.env.SERVER_KEY_GLOBAL_DAILY_LIMIT) || 1500
  );
  const HOUR_MS = 60 * 60 * 1000;
  const DAY_MS = 24 * HOUR_MS;

  function consumeServerKeyBudget(req: express.Request): boolean {
    const ip =
      req.ip ||
      (typeof req.socket?.remoteAddress === "string"
        ? req.socket.remoteAddress
        : "unknown");
    if (!serverKeyQuota.consume(`ip:${ip}`, HOUR_MS, SERVER_KEY_PER_IP_HOURLY_LIMIT)) {
      return false;
    }
    if (!serverKeyQuota.consume("global:hr", HOUR_MS, SERVER_KEY_GLOBAL_HOURLY_LIMIT)) {
      return false;
    }
    if (!serverKeyQuota.consume("global:day", DAY_MS, SERVER_KEY_GLOBAL_DAILY_LIMIT)) {
      return false;
    }
    return true;
  }

  app.use("/api/coach", coachLimiter);

  // Serve Stockfish 18 WASM & JS directly from node_modules on same-origin
  const stockfishBinDir = path.resolve(
    projectRoot,
    "node_modules",
    "stockfish",
    "bin"
  );
  if (fs.existsSync(stockfishBinDir)) {
    app.use(
      "/stockfish",
      express.static(stockfishBinDir, {
        maxAge: "7d",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".wasm")) {
            res.setHeader("Content-Type", "application/wasm");
          } else if (filePath.endsWith(".js")) {
            res.setHeader(
              "Content-Type",
              "application/javascript; charset=utf-8"
            );
          }
        },
      })
    );
  }

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      engine: "stockfish-18",
      model: getGeminiModel(),
      aiCoachConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post("/api/import/url", importUrlLimiter, async (req, res) => {
    const lang = resolveRequestLanguage(req);
    try {
      const url = typeof req.body?.url === "string" ? req.body.url : "";
      const result = await importGameFromUrl(url, lang);
      res.json(result);
    } catch (error) {
      if (error instanceof ImportError) {
        return res.status(error.status).json({ error: error.message });
      }
      return res.status(500).json({
        error:
          lang === "ar"
            ? "حدث خطأ غير متوقع أثناء استيراد المباراة."
            : lang === "fr"
              ? "Erreur inattendue lors de l'importation de la partie."
              : "Unexpected error while importing the game.",
      });
    }
  });

  app.get(
    "/api/import/chesscom-user/:username",
    importUrlLimiter,
    async (req, res) => {
      const lang = resolveRequestLanguage(req);
      try {
        const data = await fetchChessComUserGames(
          req.params.username || "",
          lang
        );
        res.json(data);
      } catch (error) {
        if (error instanceof ImportError) {
          return res.status(error.status).json({ error: error.message });
        }
        return res.status(500).json({
          error:
            lang === "ar"
              ? "تعذّر جلب مباريات الحساب من Chess.com."
              : lang === "fr"
                ? "Impossible de récupérer les parties depuis Chess.com."
                : "Could not fetch games from Chess.com.",
        });
      }
    }
  );

  // Cached Player Avatar & Title Lookup (Chess.com, Lichess, Wikipedia historical portraits)
  app.get("/api/player-profile", profileLimiter, async (req, res) => {
    const rawName =
      typeof req.query.name === "string"
        ? req.query.name.replace(/[\r\n\t]+/g, " ").trim().slice(0, 120)
        : "";
    const rawSource =
      typeof req.query.source === "string"
        ? req.query.source.trim().toLowerCase()
        : "auto";

    if (!rawName) {
      return res.json({
        name: "",
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }

    const source =
      rawSource === "chesscom" ||
      rawSource === "lichess" ||
      rawSource === "wikipedia" ||
      rawSource === "pgn"
        ? rawSource
        : "auto";

    const normalizedName = normalizePlayerLookupName(rawName);
    const cacheKey = `${source}:${(normalizedName || rawName).toLowerCase()}`;
    const cached = playerProfileCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const genericNames = new Set([
      "white",
      "black",
      "الأبيض",
      "الأسود",
      "player",
      "unknown",
      "anonymous",
      "anon",
    ]);

    if (
      !normalizedName ||
      genericNames.has(normalizedName.toLowerCase()) ||
      genericNames.has(rawName.toLowerCase())
    ) {
      return res.json({
        name: rawName,
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }

    try {
      if (source === "chesscom") {
        const cc = await fetchChessComPlayerProfile(rawName);
        const payload: PlayerProfileInfo = {
          name: rawName,
          avatarUrl: cc.avatar,
          title: cc.title,
          source: "chesscom",
        };
        setBoundedCache(playerProfileCache, cacheKey, payload, 300);
        return res.json(payload);
      }

      if (source === "lichess") {
        let title: string | null = null;
        if (/^[a-z0-9_-]{2,32}$/i.test(rawName)) {
          const lichessRes = await fetch(
            `https://lichess.org/api/user/${encodeURIComponent(rawName)}`,
            {
              headers: {
                Accept: "application/json",
                "User-Agent": USER_AGENT,
              },
              signal: AbortSignal.timeout(4000),
            }
          );
          if (lichessRes.ok) {
            const userJson = await readJsonWithByteLimit<{ title?: unknown }>(
              lichessRes,
              MAX_LICHESS_PROFILE_BYTES
            );
            if (typeof userJson.title === "string" && userJson.title.trim()) {
              title = userJson.title.trim().toUpperCase();
            }
          }
        }
        const payload: PlayerProfileInfo = {
          name: rawName,
          avatarUrl: null,
          title,
          source: "lichess",
        };
        setBoundedCache(playerProfileCache, cacheKey, payload, 300);
        return res.json(payload);
      }

      let avatarUrl: string | null = null;
      const slug = normalizedName.replace(/\s+/g, "_");
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": USER_AGENT,
          },
          signal: AbortSignal.timeout(4500),
        }
      );

      if (wikiRes.ok) {
        const wikiJson = await readJsonWithByteLimit<{
          type?: string;
          thumbnail?: { source?: string };
        }>(wikiRes, MAX_WIKI_SUMMARY_BYTES);
        if (wikiJson.type === "standard") {
          const thumb = sanitizeExternalHttpsUrl(wikiJson.thumbnail?.source);
          if (thumb && !/\.svg(?:\?|$)/i.test(thumb)) {
            avatarUrl = thumb;
          }
        }
      }

      const payload: PlayerProfileInfo = {
        name: rawName,
        avatarUrl,
        title: null,
        source: "wikipedia",
      };
      setBoundedCache(playerProfileCache, cacheKey, payload, 300);
      return res.json(payload);
    } catch {
      return res.json({
        name: rawName,
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }
  });

  app.post("/api/reviews/share", shareLimiter, (req, res) => {
    const lang = resolveRequestLanguage(req);
    const parsed = ShareReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "بيانات المراجعة غير مكتملة أو غير صالحة."
            : lang === "fr"
              ? "Données d'analyse incomplètes ou invalides."
              : "Incomplete or invalid game review payload.",
      });
    }

    // Always mint a fresh unpredictable shareId; ignore caller-supplied review.id
    const shareId = nanoid(12);
    const saved: GameReviewResult = {
      ...(parsed.data.review as unknown as GameReviewResult),
      id: shareId,
    };
    setBoundedCache(sharedReviews, shareId, saved, 50);
    return res.json({ shareId });
  });

  app.get("/api/reviews/share/:id", shareLimiter, async (req, res) => {
    const lang = resolveRequestLanguage(req);
    const shareId = req.params.id || "";
    if (!SHARE_ID_PATTERN.test(shareId)) {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "معرّف المشاركة غير صالح."
            : lang === "fr"
              ? "Identifiant de partage invalide."
              : "Invalid share ID.",
      });
    }

    let item: GameReviewResult | null | undefined = sharedReviews.get(shareId);
    if (!item) {
      item = await fetchSharedReviewFromFirestoreRest(shareId);
      if (item) {
        setBoundedCache(sharedReviews, shareId, item, 50);
      }
    }

    if (!item) {
      return res.status(404).json({
        error:
          lang === "ar"
            ? "رابط المراجعة غير موجود أو انتهت صلاحيته."
            : lang === "fr"
              ? "Lien de partage introuvable ou expiré."
              : "Shared review link not found or expired.",
      });
    }
    return res.json({ review: item });
  });

  // Validate a user-provided Gemini API key without logging or echoing it back
  app.post("/api/coach/test-key", async (req, res) => {
    const lang = normalizeCoachLanguage(req.body?.language);
    const keyInfo = extractGeminiApiKeyFromRequest(req);

    if (keyInfo.invalidHeader || !keyInfo.fromUserHeader || !keyInfo.apiKey) {
      return res.status(keyInfo.invalidHeader ? 401 : 400).json({
        valid: false,
        errorCode: keyInfo.invalidHeader ? "INVALID_API_KEY" : "MISSING_API_KEY",
        error: keyInfo.invalidHeader
          ? localizedInvalidKeyMessage(lang)
          : lang === "ar"
            ? "أدخل مفتاح Gemini API أولًا للاختبار."
            : lang === "fr"
              ? "Veuillez d'abord saisir une clé API Gemini."
              : "Please enter a Gemini API key to test.",
      });
    }

    const requestedModel = extractGeminiModelFromRequest(req);
    try {
      const ai = new GoogleGenAI({
        apiKey: keyInfo.apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
      const { modelUsed } = await testGeminiKeyWithFallback({
        ai,
        model: requestedModel,
        apiKey: keyInfo.apiKey,
      });
      return res.json({ valid: true, model: modelUsed });
    } catch (error) {
      const classified = classifyGeminiError(error, keyInfo.apiKey);
      console.error("[Coach AI Error]", {
        route: "/api/coach/test-key",
        model: requestedModel,
        fromUserHeader: true,
        errorCode: classified.errorCode,
        status: classified.status,
        code: classified.code,
        message: classified.detail,
      });
      return res.status(classified.httpStatus).json({
        valid: false,
        errorCode: classified.errorCode,
        error: buildLocalizedCoachErrorMessage(
          classified.errorCode,
          lang,
          classified.errorCode === "UPSTREAM_ERROR" ? classified.detail : undefined
        ),
      });
    }
  });

  // Hybrid Multi-Language AI Coach Endpoint (Deterministic Chess.js Motifs + Gemini)
  app.post("/api/coach/explain", async (req, res) => {
    const langFallback = resolveRequestLanguage(req);
    const parsed = CoachExplainSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error:
          langFallback === "ar"
            ? "بيانات الموضع أو النقلة غير صالحة."
            : langFallback === "fr"
              ? "Données de position ou de coup invalides."
              : "Invalid position or move payload.",
      });
    }

    const {
      fenBefore,
      moveSan,
      bestMoveUci,
      bestMoveSan,
      pvSan,
      classification,
      evalBefore,
      evalAfter,
      cpLoss,
      language: rawLanguage,
      coachId: rawCoachId,
    } = parsed.data;

    const lang = normalizeCoachLanguage(rawLanguage ?? langFallback);
    const coachId = sanitizeCoachId(rawCoachId);

    const keyInfo = extractGeminiApiKeyFromRequest(req);
    if (keyInfo.invalidHeader) {
      return res.status(401).json({
        configured: true,
        errorCode: "INVALID_API_KEY",
        error: localizedInvalidKeyMessage(lang),
      });
    }

    const motifs = extractTacticalMotifs({
      fenBefore,
      moveSan,
      bestMoveUci,
      bestMoveSan,
      language: lang,
    });

    const apiKey = keyInfo.apiKey;
    if (!apiKey) {
      const summary = buildDeterministicCoachSummary({
        moveSan,
        bestMoveSan,
        classification,
        motifs,
        lang,
      });
      const payload: CoachExplainResponse = {
        configured: false,
        source: "tactical-engine",
        language: lang,
        explanation: summary,
        explanationAr: summary,
        motifs,
        errorCode: "MISSING_API_KEY",
      };
      return res.json(payload);
    }

    const model = extractGeminiModelFromRequest(req);
    const cacheKey = `${fenBefore}_${moveSan}_${lang}_${model}_${coachId}`;
    if (!keyInfo.fromUserHeader) {
      const cachedHit = coachCache.get(cacheKey);
      if (cachedHit) {
        return res.json({ ...cachedHit, cached: true });
      }
      if (!consumeServerKeyBudget(req)) {
        const fallbackText = buildDeterministicCoachSummary({
          moveSan,
          bestMoveSan,
          classification,
          motifs,
          lang,
        });
        const quotaPayload: CoachExplainResponse = {
          configured: true,
          source: "tactical-engine",
          language: lang,
          explanation: fallbackText,
          explanationAr: fallbackText,
          motifs,
          errorCode: "RATE_LIMIT",
          error: buildLocalizedCoachErrorMessage("RATE_LIMIT", lang),
        };
        return res.json(quotaPayload);
      }
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const clsLabel = classification
        ? getClassificationLabel(classification, lang)
        : lang === "ar"
          ? "نقلة"
          : lang === "fr"
            ? "Coup"
            : "Move";
      const facts = motifs.facts ?? motifs.factsAr;

      const prompt =
        lang === "fr"
          ? [
              `Position (FEN avant le coup) : ${fenBefore}`,
              `Coup joué : ${moveSan} (Classification : ${clsLabel})`,
              `Évaluation avant : ${formatScoreForPrompt(evalBefore, lang)} | après : ${formatScoreForPrompt(evalAfter, lang)} | Perte en centipions : ${Math.round(cpLoss ?? 0)}`,
              bestMoveSan ? `Meilleur coup selon Stockfish : ${bestMoveSan}` : "",
              Array.isArray(pvSan) && pvSan.length > 0
                ? `Meilleure suite (PV) : ${pvSan.slice(0, 5).join(" ")}`
                : "",
              facts.length > 0
                ? `Faits tactiques extraits de l'échiquier :\n- ${facts.join("\n- ")}`
                : "Faits tactiques : aucune menace tactique immédiate.",
              "Expliquez clairement en français en 2 à 3 phrases maximum pourquoi le coup joué a réussi ou échoué, et ce que la meilleure suite accomplit.",
            ]
              .filter(Boolean)
              .join("\n")
          : lang === "en"
            ? [
                `Position (FEN before move): ${fenBefore}`,
                `Played move: ${moveSan} (Classification: ${clsLabel})`,
                `Evaluation before: ${formatScoreForPrompt(evalBefore, lang)} | after: ${formatScoreForPrompt(evalAfter, lang)} | Centipawn loss: ${Math.round(cpLoss ?? 0)}`,
                bestMoveSan ? `Stockfish best move: ${bestMoveSan}` : "",
                Array.isArray(pvSan) && pvSan.length > 0
                  ? `Expected principal variation (PV): ${pvSan.slice(0, 5).join(" ")}`
                  : "",
                facts.length > 0
                  ? `Extracted tactical facts from the board:\n- ${facts.join("\n- ")}`
                  : "Tactical facts: no immediate tactical threats detected.",
                "Explain clearly in English in 2 to 3 concise sentences why the played move succeeded or failed, and what the strongest continuation achieves.",
              ]
                .filter(Boolean)
                .join("\n")
            : [
                `الموضع (FEN قبل النقلة): ${fenBefore}`,
                `النقلة الملعوبة: ${moveSan} (التصنيف: ${clsLabel})`,
                `التقييم قبل النقلة: ${formatScoreForPrompt(evalBefore, lang)} | بعد النقلة: ${formatScoreForPrompt(evalAfter, lang)} | الخسارة بالسنتي-بيدق: ${Math.round(cpLoss ?? 0)}`,
                bestMoveSan ? `أفضل نقلة حسب Stockfish: ${bestMoveSan}` : "",
                Array.isArray(pvSan) && pvSan.length > 0
                  ? `أفضل تسلسل متوقع (PV): ${pvSan.slice(0, 5).join(" ")}`
                  : "",
                facts.length > 0
                  ? `حقائق تكتيكية مستخلصة من الرقعة:\n- ${facts.join("\n- ")}`
                  : "حقائق تكتيكية: لا توجد تهديدات فورية ظاهرة على القطع.",
                "اشرح باللغة العربية الفصحى الواضحة في جملتين إلى 3 جمل كحد أقصى لماذا نجحت النقلة الملعوبة أو فشلت، وما الذي يحققه التفريع الأفضل.",
              ]
                .filter(Boolean)
                .join("\n");

      const baseInstruction =
        lang === "fr"
          ? "Vous êtes un entraîneur d'échecs expert qui explique en français clair et direct. Basez-vous uniquement sur les faits extraits de l'échiquier et les lignes de Stockfish sans inventer de coups. Répondez en 2 à 3 phrases concises et utiles sans formule d'introduction."
          : lang === "en"
            ? "You are an expert chess coach explaining in clear, direct English. Stick strictly to the extracted board facts and Stockfish lines without inventing moves. Answer in 2 to 3 focused, helpful sentences with no filler preamble."
            : "أنت مدرب شطرنج خبير يشرح باللغة العربية الفصحى السلسة والمباشرة. التزم بالحقائق المستخلصة من الرقعة وخطوط Stockfish فقط دون اختراع نقلات. أجب في جملتين إلى ثلاث جمل مركّزة ومفيدة للاعب دون مقدمات إنشائية.";
      const systemInstruction = `${getCoachSystemStylePrompt(coachId, lang)}\n${baseInstruction}`;

      const { text, modelUsed } = await generateCoachContentWithFallback({
        ai,
        model,
        contents: prompt,
        systemInstruction,
        apiKey,
        routeLabel: "/api/coach/explain",
      });

      const payload: CoachExplainResponse = {
        configured: true,
        source: "gemini",
        model: modelUsed,
        cached: false,
        language: lang,
        explanation: text,
        explanationAr: text,
        motifs,
      };
      if (!keyInfo.fromUserHeader) {
        setBoundedCache(coachCache, cacheKey, payload, 250);
      }
      return res.json(payload);
    } catch (error) {
      const classified = classifyGeminiError(error, apiKey);
      console.error("[Coach AI Error]", {
        route: "/api/coach/explain",
        model,
        fromUserHeader: keyInfo.fromUserHeader,
        errorCode: classified.errorCode,
        status: classified.status,
        code: classified.code,
        message: classified.detail,
      });

      if (
        classified.errorCode === "INVALID_API_KEY" ||
        classified.errorCode === "RATE_LIMIT"
      ) {
        return res.status(classified.httpStatus).json({
          configured: true,
          errorCode: classified.errorCode,
          error: buildLocalizedCoachErrorMessage(classified.errorCode, lang),
        });
      }

      const fallbackText = buildDeterministicCoachSummary({
        moveSan,
        bestMoveSan,
        classification,
        motifs,
        lang,
      });
      const fallbackPayload: CoachExplainResponse = {
        configured: true,
        source: "tactical-engine",
        language: lang,
        explanation: fallbackText,
        explanationAr: fallbackText,
        motifs,
        errorCode: classified.errorCode,
        error: buildLocalizedCoachErrorMessage(
          classified.errorCode,
          lang,
          classified.errorCode === "UPSTREAM_ERROR" ? classified.detail : undefined
        ),
      };
      return res.json(fallbackPayload);
    }
  });

  // Interactive Gemini AI Chess Coach Chat with Profile Context & Google Search Grounding (supports JSON or SSE streaming)
  app.post("/api/coach/chat", async (req, res) => {
    const langFallback = resolveRequestLanguage(req);
    const parsed = CoachChatSchema.safeParse(req.body);
    if (!parsed.success) {
      console.warn(
        "[Coach Chat Validation Error]",
        parsed.error.issues.slice(0, 8).map((issue) => ({
          path: issue.path.join(".") || "(root)",
          code: issue.code,
          message: issue.message,
        }))
      );
      return res.status(400).json({
        error:
          langFallback === "ar"
            ? "بيانات المحادثة غير صالحة أو تتجاوز الحد المسموح."
            : langFallback === "fr"
              ? "Données de discussion invalides ou trop volumineuses."
              : "Invalid or oversized chat request payload.",
      });
    }

    const {
      message,
      profile: rawProfile,
      history: rawHistory,
      language: rawLanguage,
      courseFilters: rawCourseFilters,
      coachId: rawCoachId,
      persona: rawPersona,
      stream: rawStream,
    } = parsed.data;

    const lang = normalizeCoachLanguage(rawLanguage ?? langFallback);
    const coachId = sanitizeCoachId(
      normalizeCoachPersonaAlias(rawCoachId || rawPersona)
    );

    const keyInfo = extractGeminiApiKeyFromRequest(req);
    if (keyInfo.invalidHeader) {
      return res.status(401).json({
        configured: true,
        errorCode: "INVALID_API_KEY",
        error: localizedInvalidKeyMessage(lang),
      });
    }

    const apiKey = keyInfo.apiKey;
    if (!apiKey) {
      return res.status(503).json({
        configured: false,
        errorCode: "MISSING_API_KEY",
        error: buildLocalizedCoachErrorMessage("MISSING_API_KEY", lang),
      });
    }

    if (!keyInfo.fromUserHeader && !consumeServerKeyBudget(req)) {
      return res.status(429).json({
        configured: true,
        errorCode: "RATE_LIMIT",
        error: buildLocalizedCoachErrorMessage("RATE_LIMIT", lang),
      });
    }

    const profile: CoachPlayerProfile | null = rawProfile ?? null;
    const history: CoachChatMessage[] = (rawHistory ?? []).map((item, idx) => ({
      id: `h-${idx}`,
      role: item.role,
      text: item.text,
      createdAt: "",
    }));
    const courseFilters: CoachCourseFilter | undefined = rawCourseFilters;

    const wantsStream =
      rawStream === true ||
      String(req.header("accept") || "")
        .toLowerCase()
        .includes("text/event-stream");

    const model = extractGeminiModelFromRequest(req);
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const systemInstruction = buildCoachChatSystemInstruction({
      profile,
      language: lang,
      courseFilters,
      coachId,
    });

    const contents = buildCoachGenerateContents(history, message);

    if (wantsStream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const streamAbort = new AbortController();
      let closed = false;
      res.on("close", () => {
        if (!res.writableEnded) {
          closed = true;
          streamAbort.abort();
        }
      });

      const writeEvent = (payload: Record<string, unknown>) => {
        if (closed || res.writableEnded) return;
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      try {
        writeEvent({ type: "stage", stage: "reading_profile" });
        await new Promise((r) => setTimeout(r, 10));
        writeEvent({ type: "stage", stage: "designing_reply" });

        const result = await streamCoachContentWithFallback({
          ai,
          model,
          contents,
          systemInstruction,
          apiKey,
          routeLabel: "/api/coach/chat",
          abortSignal: streamAbort.signal,
          onDelta: (chunkText) => {
            writeEvent({ type: "delta", text: chunkText });
          },
        });

        const parsedFollowUps = parseCoachFollowUpsFromText(result.text);
        const followUps =
          parsedFollowUps.followUps.length >= 2
            ? parsedFollowUps.followUps
            : buildContextualFollowUps({
                reply: parsedFollowUps.cleanText,
                userMessage: message,
                profile,
                language: lang,
              });

        writeEvent({
          type: "done",
          configured: true,
          source: "gemini",
          model: result.modelUsed,
          language: lang,
          reply: parsedFollowUps.cleanText || result.text,
          citations: result.citations,
          followUps,
        });
        if (!res.writableEnded) {
          res.end();
        }
      } catch (error) {
        if (closed) return;
        const classified = classifyGeminiError(error, apiKey);
        console.error("[Coach AI Error]", {
          route: "/api/coach/chat",
          stream: true,
          model,
          fromUserHeader: keyInfo.fromUserHeader,
          errorCode: classified.errorCode,
          status: classified.status,
          code: classified.code,
          message: classified.detail,
        });

        writeEvent({
          type: "error",
          configured: true,
          errorCode: classified.errorCode,
          error: buildLocalizedCoachErrorMessage(
            classified.errorCode,
            lang,
            classified.errorCode === "UPSTREAM_ERROR" ? classified.detail : undefined
          ),
        });
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    try {
      const { text: rawReply, citations, modelUsed } =
        await generateCoachContentWithFallback({
          ai,
          model,
          contents,
          systemInstruction,
          apiKey,
          routeLabel: "/api/coach/chat",
        });

      const parsedFollowUps = parseCoachFollowUpsFromText(rawReply);
      const reply = parsedFollowUps.cleanText || rawReply;
      const followUps =
        parsedFollowUps.followUps.length >= 2
          ? parsedFollowUps.followUps
          : buildContextualFollowUps({
              reply,
              userMessage: message,
              profile,
              language: lang,
            });

      return res.json({
        configured: true,
        source: "gemini",
        model: modelUsed,
        language: lang,
        reply,
        citations,
        followUps,
      });
    } catch (error) {
      const classified = classifyGeminiError(error, apiKey);
      console.error("[Coach AI Error]", {
        route: "/api/coach/chat",
        model,
        fromUserHeader: keyInfo.fromUserHeader,
        errorCode: classified.errorCode,
        status: classified.status,
        code: classified.code,
        message: classified.detail,
      });

      return res.status(classified.httpStatus).json({
        configured: true,
        errorCode: classified.errorCode,
        error: buildLocalizedCoachErrorMessage(
          classified.errorCode,
          lang,
          classified.errorCode === "UPSTREAM_ERROR" ? classified.detail : undefined
        ),
      });
    }
  });

  const puzzleProxyLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 40,
    keyPrefix: "puzzles",
  });
  const explorerProxyLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: "explorer",
  });

  const PUZZLE_UPSTREAM_TIMEOUT_MS = 4000;

  async function fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number
  ): Promise<Response> {
    const controller = new AbortController();
    const clampedMs = Math.max(100, Math.min(PUZZLE_UPSTREAM_TIMEOUT_MS, timeoutMs));
    const timer = setTimeout(() => controller.abort(), clampedMs);
    try {
      return await fetch(url, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async function raceWithTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    message: string
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(message)), timeoutMs);
        }),
      ]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  function isHardPuzzleFallbackStatus(status: number): boolean {
    return status === 401 || status === 403 || status === 404 || status === 429;
  }

  // Live Daily Puzzle (Lichess Daily -> Chess.com Daily fallback)
  app.get("/api/puzzles/daily", puzzleProxyLimiter, async (_req, res) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const cached = dailyPuzzleCache.get(todayKey);
    if (cached) {
      return res.json({
        puzzle: cached,
        cached: true,
      } satisfies PuzzleApiResponse);
    }

    const uaHeaders = {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    };

    const deadline = Date.now() + PUZZLE_UPSTREAM_TIMEOUT_MS;
    let rateLimited = false;

    if (!lichessPuzzleQueue.isRateLimited()) {
      const liTimeout = Math.min(2500, Math.max(400, deadline - Date.now()));
      try {
        const liRes = await raceWithTimeout(
          lichessPuzzleQueue.enqueue(() =>
            fetchWithTimeout(
              "https://lichess.org/api/puzzle/daily",
              { headers: uaHeaders },
              liTimeout
            )
          ),
          liTimeout,
          "Lichess puzzle timeout"
        );
        if (liRes.status === 429) {
          rateLimited = true;
          lichessPuzzleQueue.markRateLimited(60_000);
        } else if (liRes.status === 401 || liRes.status === 403) {
          lichessPuzzleQueue.markRateLimited(120_000);
        } else if (!isHardPuzzleFallbackStatus(liRes.status) && liRes.ok) {
          const json = await liRes.json();
          const normalized = normalizeLichessPuzzlePayload(json, "lichess-daily");
          if (normalized) {
            setBoundedCache(dailyPuzzleCache, todayKey, normalized, 14);
            return res.json({ puzzle: normalized } satisfies PuzzleApiResponse);
          }
        }
      } catch {
        // Fall through to Chess.com daily puzzle
      }
    } else {
      rateLimited = true;
    }

    // Fallback: Chess.com Daily Puzzle (bounded by remaining 4s route budget)
    const remainingMs = deadline - Date.now();
    if (remainingMs >= 250) {
      try {
        const ccRes = await fetchWithTimeout(
          "https://api.chess.com/pub/puzzle",
          { headers: uaHeaders },
          remainingMs
        );
        if (ccRes.status === 429) {
          rateLimited = true;
        } else if (!isHardPuzzleFallbackStatus(ccRes.status) && ccRes.ok) {
          const json = await ccRes.json();
          const normalized = normalizeChessComPuzzlePayload(json, "chesscom-daily");
          if (normalized) {
            setBoundedCache(dailyPuzzleCache, todayKey, normalized, 14);
            return res.json({
              puzzle: normalized,
              fallback: true,
              rateLimited,
            } satisfies PuzzleApiResponse);
          }
        }
      } catch {
        // Fall through to local seed bank signal
      }
    }

    return res.json({
      puzzle: null,
      fallback: true,
      rateLimited,
    } satisfies PuzzleApiResponse);
  });

  // Live Next Rated Puzzle (Lichess /api/puzzle/next -> Chess.com /pub/puzzle/random fallback)
  app.get("/api/puzzles/next", puzzleProxyLimiter, async (req, res) => {
    const angle = sanitizeLichessPuzzleAngle(req.query.theme);
    const difficulty = sanitizePuzzleDifficulty(req.query.difficulty);
    const uaHeaders = {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    };

    const deadline = Date.now() + PUZZLE_UPSTREAM_TIMEOUT_MS;
    let rateLimited = false;

    if (!lichessPuzzleQueue.isRateLimited()) {
      const liTimeout = Math.min(2500, Math.max(400, deadline - Date.now()));
      try {
        const url = `https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(
          angle
        )}&difficulty=${encodeURIComponent(difficulty)}`;
        const liRes = await raceWithTimeout(
          lichessPuzzleQueue.enqueue(() =>
            fetchWithTimeout(url, { headers: uaHeaders }, liTimeout)
          ),
          liTimeout,
          "Lichess puzzle timeout"
        );
        if (liRes.status === 429) {
          rateLimited = true;
          lichessPuzzleQueue.markRateLimited(60_000);
        } else if (liRes.status === 401 || liRes.status === 403) {
          lichessPuzzleQueue.markRateLimited(120_000);
        } else if (!isHardPuzzleFallbackStatus(liRes.status) && liRes.ok) {
          const json = await liRes.json();
          const normalized = normalizeLichessPuzzlePayload(json, "lichess-live");
          if (normalized) {
            return res.json({ puzzle: normalized } satisfies PuzzleApiResponse);
          }
        }
      } catch {
        // Fall through to Chess.com random
      }
    } else {
      rateLimited = true;
    }

    // Fallback: Chess.com Random Puzzle (bounded by remaining 4s route budget)
    const remainingMs = deadline - Date.now();
    if (remainingMs >= 250) {
      try {
        const ccRes = await fetchWithTimeout(
          "https://api.chess.com/pub/puzzle/random",
          { headers: uaHeaders },
          remainingMs
        );
        if (ccRes.status === 429) {
          rateLimited = true;
        } else if (!isHardPuzzleFallbackStatus(ccRes.status) && ccRes.ok) {
          const json = await ccRes.json();
          const normalized = normalizeChessComPuzzlePayload(json, "chesscom-random");
          if (normalized) {
            return res.json({
              puzzle: normalized,
              fallback: true,
              rateLimited,
            } satisfies PuzzleApiResponse);
          }
        }
      } catch {
        // Signal client to use zero-latency local seed bank
      }
    }

    return res.json({
      puzzle: null,
      fallback: true,
      rateLimited,
    } satisfies PuzzleApiResponse);
  });

  const puzzleBatchBodySchema = z.object({
    theme: z.string().trim().max(64).optional(),
    minRating: z.number().finite().min(600).max(3200).optional(),
    maxRating: z.number().finite().min(600).max(3200).optional(),
    count: z.number().int().min(1).max(25).optional(),
    excludeIds: z.array(z.string().trim().min(1).max(128)).max(2000).optional(),
  });

  // Batch Puzzle Pool (shared rotating cache: disk shards + Lichess Live + Chess.com Public)
  app.post("/api/puzzles/batch", puzzleProxyLimiter, async (req, res) => {
    const parsed = puzzleBatchBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid puzzle batch request",
        puzzles: [],
        theme: "mix",
        mixFallback: false,
        poolSize: serverPuzzlePool.getSize(),
        sources: {},
      });
    }

    try {
      const { theme, minRating, maxRating, count, excludeIds } = parsed.data;
      const safeTheme = theme ? sanitizeLichessPuzzleAngle(theme) : "mix";
      const batch = await serverPuzzlePool.getBatch(
        {
          theme: theme === "removingDefender" || theme === "doubleCheck" || theme === "passedPawn"
            ? theme
            : safeTheme,
          minRating,
          maxRating,
          count: count ?? 20,
          excludeIds: excludeIds ?? [],
        },
        { waitForRefill: true, timeoutMs: 1200 }
      );
      return res.json(batch satisfies PuzzleBatchResponse);
    } catch {
      return res.json({
        puzzles: [],
        theme: "mix",
        mixFallback: false,
        poolSize: serverPuzzlePool.getSize(),
        rateLimited: lichessPuzzleQueue.isRateLimited(),
        sources: {},
      } satisfies PuzzleBatchResponse);
    }
  });

  async function fetchLichessExplorerSource(
    fen: string,
    source: "masters" | "lichess"
  ): Promise<ExplorerResponse> {
    const cache = source === "masters" ? explorerMastersCache : explorerLichessCache;
    const hit = cache.get(fen);
    if (hit) {
      return { ...hit, cached: true };
    }

    if (lichessExplorerQueue.isRateLimited()) {
      return {
        source: "none",
        opening: null,
        totalGames: 0,
        moves: [],
        rateLimited: true,
      };
    }

    const endpoint =
      source === "masters"
        ? `https://explorer.lichess.org/masters?fen=${encodeURIComponent(
            fen
          )}&topGames=0&moves=6`
        : `https://explorer.lichess.org/lichess?fen=${encodeURIComponent(
            fen
          )}&speeds=blitz,rapid,classical&ratings=2000,2200,2500&topGames=0&moves=6`;

    try {
      const apiRes = await lichessExplorerQueue.enqueue(() =>
        fetch(endpoint, {
          headers: {
            Accept: "application/json",
            "User-Agent": USER_AGENT,
          },
          signal: AbortSignal.timeout(5500),
        })
      );

      if (apiRes.status === 429) {
        lichessExplorerQueue.markRateLimited(60_000);
        return {
          source: "none",
          opening: null,
          totalGames: 0,
          moves: [],
          rateLimited: true,
        };
      }

      if (!apiRes.ok) {
        return {
          source: "none",
          opening: null,
          totalGames: 0,
          moves: [],
        };
      }

      const json = await readJsonWithByteLimit<
        Parameters<typeof parseExplorerResponseJson>[0]
      >(apiRes, MAX_EXPLORER_BYTES);
      const parsed = parseExplorerResponseJson(json, source);
      setBoundedCache(cache, fen, parsed, 400);
      return parsed;
    } catch {
      return {
        source: "none",
        opening: null,
        totalGames: 0,
        moves: [],
      };
    }
  }

  function validateExplorerFenParam(
    req: express.Request,
    res: express.Response
  ): string | null {
    const lang = resolveRequestLanguage(req);
    const fen = typeof req.query.fen === "string" ? req.query.fen.trim() : "";
    if (!fen) {
      res.status(400).json({
        error:
          lang === "ar"
            ? "معامل fen مطلوب."
            : lang === "fr"
              ? "Le paramètre fen est requis."
              : "The fen parameter is required.",
      });
      return null;
    }
    try {
      new Chess(fen);
    } catch {
      res.status(400).json({
        error:
          lang === "ar"
            ? "صيغة FEN غير صالحة."
            : lang === "fr"
              ? "Format FEN invalide."
              : "Invalid FEN string.",
      });
      return null;
    }
    return fen;
  }

  // Dedicated Lichess Masters Explorer Proxy
  app.get("/api/explorer/masters", explorerProxyLimiter, async (req, res) => {
    const fen = validateExplorerFenParam(req, res);
    if (!fen) return;
    const result = await fetchLichessExplorerSource(fen, "masters");
    return res.json(result);
  });

  // Dedicated Lichess Amateur/Club Explorer Proxy
  app.get("/api/explorer/lichess", explorerProxyLimiter, async (req, res) => {
    const fen = validateExplorerFenParam(req, res);
    if (!fen) return;
    const result = await fetchLichessExplorerSource(fen, "lichess");
    return res.json(result);
  });

  // Combined Lichess Masters -> Lichess Opening Explorer Proxy
  app.get("/api/explorer", explorerProxyLimiter, async (req, res) => {
    const fen = validateExplorerFenParam(req, res);
    if (!fen) return;

    const cached = explorerCache.get(fen);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const mastersResult = await fetchLichessExplorerSource(fen, "masters");
    if (mastersResult.moves.length > 0) {
      setBoundedCache(explorerCache, fen, mastersResult, 300);
      return res.json(mastersResult);
    }

    if (mastersResult.rateLimited) {
      return res.json(mastersResult);
    }

    const lichessResult = await fetchLichessExplorerSource(fen, "lichess");
    setBoundedCache(explorerCache, fen, lichessResult, 300);
    return res.json(lichessResult);
  });

  // Lichess Syzygy 7-Piece Endgame Tablebase Proxy
  app.get("/api/tablebase", tablebaseLimiter, async (req, res) => {
    const lang = resolveRequestLanguage(req);
    const fen = typeof req.query.fen === "string" ? req.query.fen.trim() : "";
    if (!fen) {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "معامل fen مطلوب."
            : lang === "fr"
              ? "Le paramètre fen est requis."
              : "The fen parameter is required.",
      });
    }

    let pieceCount: number;
    try {
      const board = new Chess(fen);
      pieceCount = countBoardPieces(board);
    } catch {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "صيغة FEN غير صالحة."
            : lang === "fr"
              ? "Format FEN invalide."
              : "Invalid FEN string.",
      });
    }

    if (pieceCount > 7) {
      return res.json({
        eligible: false,
        pieceCount,
        moves: [],
      } satisfies TablebaseResponse);
    }

    const cached = tablebaseCache.get(fen);
    if (cached) {
      return res.json(cached);
    }

    if (lichessTablebaseQueue.isRateLimited()) {
      return res.json({
        eligible: true,
        pieceCount,
        moves: [],
      } satisfies TablebaseResponse);
    }

    try {
      const tbRes = await lichessTablebaseQueue.enqueue(() =>
        fetch(
          `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`,
          {
            headers: {
              Accept: "application/json",
              "User-Agent": USER_AGENT,
            },
            signal: AbortSignal.timeout(5000),
          }
        )
      );

      if (tbRes.status === 429) {
        lichessTablebaseQueue.markRateLimited(60_000);
        return res.json({
          eligible: true,
          pieceCount,
          moves: [],
        } satisfies TablebaseResponse);
      }

      if (tbRes.status === 401 || tbRes.status === 403) {
        lichessTablebaseQueue.markRateLimited(120_000);
        return res.json({
          eligible: true,
          pieceCount,
          moves: [],
        } satisfies TablebaseResponse);
      }

      if (!tbRes.ok) {
        return res.json({
          eligible: true,
          pieceCount,
          moves: [],
        } satisfies TablebaseResponse);
      }

      const data = await readJsonWithByteLimit<{
        category?: string;
        dtz?: number | null;
        dtm?: number | null;
        moves?: Array<{
          san: string;
          uci: string;
          category: string;
          dtz: number | null;
          dtm: number | null;
        }>;
      }>(tbRes, MAX_TABLEBASE_BYTES);

      const moves: TablebaseMove[] = (data.moves || [])
        .slice(0, 3)
        .map((m) => ({
          san: m.san,
          uci: m.uci,
          category: m.category,
          dtz: m.dtz ?? null,
          dtm: m.dtm ?? null,
        }));

      const payload: TablebaseResponse = {
        eligible: true,
        pieceCount,
        category: data.category,
        dtz: data.dtz ?? null,
        dtm: data.dtm ?? null,
        moves,
      };
      setBoundedCache(tablebaseCache, fen, payload, 200);
      return res.json(payload);
    } catch {
      return res.json({
        eligible: true,
        pieceCount,
        moves: [],
      } satisfies TablebaseResponse);
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const server = createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      configFile: path.resolve(projectRoot, "vite.config.ts"),
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPublic = path.resolve(projectRoot, "dist", "public");
    app.use(
      express.static(distPublic, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (normalized.endsWith(".webmanifest")) {
            res.setHeader(
              "Content-Type",
              "application/manifest+json; charset=utf-8"
            );
            res.setHeader("Cache-Control", "no-cache");
          } else if (
            normalized.endsWith("/index.html") ||
            normalized.endsWith("/sw.js")
          ) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (normalized.includes("/assets/")) {
            res.setHeader(
              "Cache-Control",
              "public, max-age=31536000, immutable"
            );
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(distPublic, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}/`);
  });
}

const isTestEnv =
  Boolean(process.env.VITEST) || process.env.NODE_ENV === "test";

if (!isTestEnv) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
