import type { CoachPersonaId } from "./coachPersonas";

export type AppLanguage = "en" | "fr" | "ar";

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "tricky"
  | "excellent"
  | "good"
  | "book"
  | "forced"
  | "inaccuracy"
  | "mistake"
  | "miss"
  | "blunder";

export interface ClassificationMeta {
  key: MoveClassification;
  labelEn: string;
  shortEn: string;
  labelFr: string;
  shortFr: string;
  labelAr: string;
  shortAr: string;
  symbol: string;
  color: string;
  bg: string;
  border: string;
  squareTint: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    key: "brilliant",
    labelEn: "Brilliant",
    shortEn: "Brilliant",
    labelFr: "Brillant",
    shortFr: "Brillant",
    labelAr: "مدهشة",
    shortAr: "مدهشة",
    symbol: "!!",
    color: "#26C2A3",
    bg: "rgba(38, 194, 163, 0.16)",
    border: "rgba(38, 194, 163, 0.55)",
    squareTint: "rgba(38, 194, 163, 0.48)",
  },
  great: {
    key: "great",
    labelEn: "Great",
    shortEn: "Great",
    labelFr: "Très bon",
    shortFr: "Très bon",
    labelAr: "رائعة",
    shortAr: "رائعة",
    symbol: "!",
    color: "#749BBF",
    bg: "rgba(116, 155, 191, 0.16)",
    border: "rgba(116, 155, 191, 0.55)",
    squareTint: "rgba(116, 155, 191, 0.48)",
  },
  best: {
    key: "best",
    labelEn: "Best",
    shortEn: "Best",
    labelFr: "Meilleur",
    shortFr: "Meilleur",
    labelAr: "أفضل",
    shortAr: "أفضل",
    symbol: "★",
    color: "#81B64C",
    bg: "rgba(129, 182, 76, 0.16)",
    border: "rgba(129, 182, 76, 0.55)",
    squareTint: "rgba(129, 182, 76, 0.45)",
  },
  tricky: {
    key: "tricky",
    labelEn: "Tricky",
    shortEn: "Tricky",
    labelFr: "Piégeux",
    shortFr: "Piégeux",
    labelAr: "مخادعة",
    shortAr: "مخادعة",
    symbol: "!?",
    color: "#A855F7",
    bg: "rgba(168, 85, 247, 0.16)",
    border: "rgba(168, 85, 247, 0.58)",
    squareTint: "rgba(168, 85, 247, 0.45)",
  },
  excellent: {
    key: "excellent",
    labelEn: "Excellent",
    shortEn: "Excellent",
    labelFr: "Excellent",
    shortFr: "Excellent",
    labelAr: "ممتاز",
    shortAr: "ممتاز",
    symbol: "👍",
    color: "#96BC4B",
    bg: "rgba(150, 188, 75, 0.15)",
    border: "rgba(150, 188, 75, 0.5)",
    squareTint: "rgba(150, 188, 75, 0.38)",
  },
  good: {
    key: "good",
    labelEn: "Good",
    shortEn: "Good",
    labelFr: "Bon",
    shortFr: "Bon",
    labelAr: "جيد",
    shortAr: "جيد",
    symbol: "✓",
    color: "#96BC4B",
    bg: "rgba(150, 188, 75, 0.14)",
    border: "rgba(150, 188, 75, 0.45)",
    squareTint: "rgba(150, 188, 75, 0.30)",
  },
  book: {
    key: "book",
    labelEn: "Book",
    shortEn: "Book",
    labelFr: "Théorie",
    shortFr: "Théorie",
    labelAr: "كتاب",
    shortAr: "كتاب",
    symbol: "📖",
    color: "#D5A47D",
    bg: "rgba(213, 164, 125, 0.16)",
    border: "rgba(213, 164, 125, 0.5)",
    squareTint: "rgba(213, 164, 125, 0.42)",
  },
  forced: {
    key: "forced",
    labelEn: "Forced",
    shortEn: "Forced",
    labelFr: "Forcé",
    shortFr: "Forcé",
    labelAr: "إجبارية",
    shortAr: "إجبارية",
    symbol: "→",
    color: "#94A3B8",
    bg: "rgba(148, 163, 184, 0.16)",
    border: "rgba(148, 163, 184, 0.5)",
    squareTint: "rgba(148, 163, 184, 0.35)",
  },
  inaccuracy: {
    key: "inaccuracy",
    labelEn: "Inaccuracy",
    shortEn: "Inacc.",
    labelFr: "Imprécision",
    shortFr: "Impréc.",
    labelAr: "غير دقيقة",
    shortAr: "غير دقيقة",
    symbol: "?!",
    color: "#F7C631",
    bg: "rgba(247, 198, 49, 0.16)",
    border: "rgba(247, 198, 49, 0.55)",
    squareTint: "rgba(247, 198, 49, 0.48)",
  },
  mistake: {
    key: "mistake",
    labelEn: "Mistake",
    shortEn: "Mistake",
    labelFr: "Erreur",
    shortFr: "Erreur",
    labelAr: "خطأ",
    shortAr: "خطأ",
    symbol: "?",
    color: "#FFA459",
    bg: "rgba(255, 164, 89, 0.16)",
    border: "rgba(255, 164, 89, 0.55)",
    squareTint: "rgba(255, 164, 89, 0.50)",
  },
  miss: {
    key: "miss",
    labelEn: "Miss",
    shortEn: "Miss",
    labelFr: "Occasion manquée",
    shortFr: "Manqué",
    labelAr: "أضاعت فرصة",
    shortAr: "فرصة",
    symbol: "✕",
    color: "#FF7769",
    bg: "rgba(255, 119, 105, 0.16)",
    border: "rgba(255, 119, 105, 0.55)",
    squareTint: "rgba(255, 119, 105, 0.48)",
  },
  blunder: {
    key: "blunder",
    labelEn: "Blunder",
    shortEn: "Blunder",
    labelFr: "Gaffe",
    shortFr: "Gaffe",
    labelAr: "خطأ فادح",
    shortAr: "فادح",
    symbol: "??",
    color: "#FA412D",
    bg: "rgba(250, 65, 45, 0.18)",
    border: "rgba(250, 65, 45, 0.6)",
    squareTint: "rgba(250, 65, 45, 0.52)",
  },
};

export function getClassificationLabel(
  classification: MoveClassification,
  lang: AppLanguage
): string {
  const meta = CLASSIFICATION_META[classification];
  if (lang === "fr") return meta.labelFr;
  if (lang === "ar") return meta.labelAr;
  return meta.labelEn;
}

export function getClassificationShortLabel(
  classification: MoveClassification,
  lang: AppLanguage
): string {
  const meta = CLASSIFICATION_META[classification];
  if (lang === "fr") return meta.shortFr;
  if (lang === "ar") return meta.shortAr;
  return meta.shortEn;
}

export interface EvalScore {
  /** Centipawns from White's perspective (positive = White better) */
  cp: number;
  /** Mate in N moves from White's perspective (+N = White mates, -N = Black mates), null if not forced mate */
  mate: number | null;
}

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  bestReplyUci?: string | null;
  bestReplySan?: string | null;
  pvSan: string[];
  pvUci?: string[];
  replyPvSan?: string[];
  replyPvUci?: string[];
  cpLoss: number;
  classification: MoveClassification;
  deepened?: boolean;
  clockSec?: number | null;
  timeSpentSec?: number | null;
  isTimeTrouble?: boolean;
  tacticalTagAr?: string;
  explanationAr: string;
}

export interface BranchVariationStep {
  id: string;
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalStatus: "evaluating" | "ready";
  analyzedMove?: AnalyzedMove | null;
}

export interface BranchVariation {
  id: string;
  anchorPly: number;
  steps: BranchVariationStep[];
}

export interface PhaseAccuracy {
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
}

export interface PlayerProfileInfo {
  name: string;
  avatarUrl?: string | null;
  title?: string | null;
  source?: "chesscom" | "lichess" | "wikipedia" | "pgn";
}

export interface PlayerSummary {
  name: string;
  rating?: string;
  avatarUrl?: string | null;
  title?: string | null;
  accuracy: number;
  estimatedElo: number;
  counts: Record<MoveClassification, number>;
  phaseAccuracy?: PhaseAccuracy;
}

export type AnalysisMode = "standard" | "deep";

export interface GameReviewResult {
  id: string;
  pgn: string;
  initialFen: string;
  headers: Record<string, string>;
  opening?: { eco: string; nameAr: string } | null;
  white: PlayerSummary;
  black: PlayerSummary;
  estimatedElo?: { white: number; black: number };
  acpl?: { white: number; black: number };
  result: string;
  moves: AnalyzedMove[];
  criticalPlies: number[];
  coachVerdictAr?: string;
  depth: number;
  analysisMode?: AnalysisMode;
  isFavorite?: boolean;
  analyzedAt: string;
}

export interface ImportedGameResponse {
  pgn: string;
  source: "lichess" | "chesscom";
  sourceUrl: string;
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
}

export interface ChessComUserGame {
  id: string;
  url: string;
  pgn: string;
  timeClass: string;
  endTime: number;
  rated: boolean;
  white: {
    username: string;
    rating: number;
    result: string;
    avatar?: string | null;
    title?: string | null;
  };
  black: {
    username: string;
    rating: number;
    result: string;
    avatar?: string | null;
    title?: string | null;
  };
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
}

export interface ChessComUserGamesResponse {
  username: string;
  games: ChessComUserGame[];
}

export interface TacticalMotifSummary {
  isCheck: boolean;
  isCheckmate: boolean;
  capturedPiece?: string;
  castled: boolean;
  lostCastlingRights: boolean;
  hangingFriendlySquares: string[];
  hangingEnemySquares: string[];
  newlyLeftHanging: string[];
  kingZonePressureDelta: number;
  passedPawns: { white: string[]; black: string[] };
  bestMoveMotifs: string[];
  factsAr: string[];
  facts?: string[];
  language?: AppLanguage;
}

export type CoachErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "UPSTREAM_ERROR";

export interface CoachExplainResponse {
  configured: boolean;
  source: "gemini" | "tactical-engine";
  model?: string;
  cached?: boolean;
  language?: AppLanguage;
  explanation?: string;
  explanationAr: string;
  motifs: TacticalMotifSummary;
  error?: string;
  errorCode?: CoachErrorCode;
}

export interface ExplorerMove {
  san: string;
  uci: string;
  whitePct: number;
  drawsPct: number;
  blackPct: number;
  totalGames: number;
  averageRating?: number;
  opening?: { eco: string; name: string } | null;
}

export interface ExplorerResponse {
  source: "masters" | "lichess" | "local" | "none";
  opening?: { eco: string; name: string } | null;
  totalGames: number;
  moves: ExplorerMove[];
  rateLimited?: boolean;
  cached?: boolean;
}

export interface TablebaseMove {
  san: string;
  uci: string;
  category: string;
  dtz: number | null;
  dtm: number | null;
}

export interface TablebaseResponse {
  eligible: boolean;
  pieceCount: number;
  category?: string;
  dtz?: number | null;
  dtm?: number | null;
  moves: TablebaseMove[];
}

export interface TacticalPuzzle {
  id: string;
  fenBefore: string;
  bestMoveUci: string;
  bestMoveSan: string;
  playedSan: string;
  classification: "blunder" | "miss";
  evalSwing: number;
  gameTitle: string;
  createdAt: string;
  attempts: number;
  solved: boolean;
  solvedCount?: number;
  nextReviewAt: string;
  ply: number;
  color: "w" | "b";
  pvLine?: string[];
  verifiedDepth?: number;
}

export interface SyncedPreferencesPayload {
  language: AppLanguage;
  boardTheme: string;
  pieceStyle: string;
  soundPack: string;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  showBestMoveArrow: boolean;
  analysisMode: AnalysisMode;
  analysisDepth: number;
  boardSizePx: number | null;
  geminiModel?: string;
  linkedLichessUsername?: string | null;
  linkedChessComUsername?: string | null;
}

export type AppSection = "analyze" | "learn" | "puzzles" | "coach" | "progress";

export type ExternalPlatform = "lichess" | "chesscom";

export type LinkedTimeControl =
  | "bullet"
  | "blitz"
  | "rapid"
  | "classical"
  | "daily";

export interface ExternalLinkedGame {
  id: string;
  platform: ExternalPlatform;
  url: string;
  pgn: string;
  whiteName: string;
  whiteRating: number | null;
  whiteTitle?: string | null;
  blackName: string;
  blackRating: number | null;
  blackTitle?: string | null;
  userColor: "w" | "b";
  userOutcome: "win" | "loss" | "draw";
  resultLabel: "1-0" | "0-1" | "1/2-1/2" | "*";
  timeControl: LinkedTimeControl;
  openingName: string;
  eco: string;
  playedAt: string;
  rated: boolean;
}

export interface LearningNodeStat {
  attempts: number;
  successes: number;
  mastery: number; // 0..100
  nextReviewAt: string;
}

export interface LearningCourseProgress {
  courseId: string;
  streak: number;
  lastPracticedDate: string; // YYYY-MM-DD
  xp: number;
  completedNodes: string[];
  nodeStats: Record<string, LearningNodeStat>;
  updatedAt: string;
}

export interface RepertoireOverrideEntry {
  fenKey: string;
  moveSan: string;
  moveUci: string;
  userEvalPawns: number;
  engineEvalPawns: number;
  updatedAt: string;
}

export interface RepertoireCourseOverrides {
  courseId: string;
  overrides: Record<string, RepertoireOverrideEntry>;
  updatedAt: string;
}

export type CoachMistakePatternKey =
  | "hanging_pieces"
  | "king_safety"
  | "endgame_conversion"
  | "tactical_oversight"
  | "opening_collapse"
  | "time_trouble";

export interface CoachOpeningStat {
  eco: string;
  openingName: string;
  color: "w" | "b";
  gamesCount: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  avgEvalAfter12Cp: number | null;
  earlyLossesCount: number;
}

export interface CoachMistakePattern {
  patternKey: CoachMistakePatternKey;
  count: number;
  avgCpLoss: number;
  sampleMoves: string[];
}

export interface CoachSampleGame {
  id: string;
  platform: ExternalPlatform;
  url: string;
  pgn: string;
  openingName: string;
  eco: string;
  userColor: "w" | "b";
  userOutcome: "win" | "loss" | "draw";
  playedAt: string;
  worstBlunderMove: string;
  worstBlunderPly?: number;
  worstCpLoss: number;
  reasonTag: CoachMistakePatternKey;
}

export interface CoachPlayerProfile {
  id: "latest";
  sourcePlatform: ExternalPlatform | "both";
  lichessUsername: string | null;
  chessComUsername: string | null;
  targetGamesCount: number;
  totalGamesAnalyzed: number;
  overallRecord: {
    wins: number;
    draws: number;
    losses: number;
    winRatePct: number;
  };
  avgGameLengthMoves: number;
  earlyLossesBeforeMove15: number;
  timeTroubleBlunders: number;
  phaseAccuracy: {
    opening: number | null;
    middlegame: number | null;
    endgame: number | null;
  };
  weakestOpenings: CoachOpeningStat[];
  topMistakePatterns: CoachMistakePattern[];
  worstSampleGames: CoachSampleGame[];
  analyzedAt: string;
}

export interface CoachCourseFilter {
  language: "any" | AppLanguage;
  platform:
    | "any"
    | "Chessable"
    | "Lichess Studies"
    | "YouTube"
    | "Udemy"
    | "Chess.com";
  budget: "any" | "free" | "paid" | "under_20" | "under_50";
}

export interface CoachChatCitation {
  title?: string;
  url: string;
}

export interface CoachChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  citations?: CoachChatCitation[];
  followUps?: string[];
}

export interface CoachChatSession {
  id: string;
  title?: string;
  personaId?: CoachPersonaId;
  createdAt?: string;
  messages: CoachChatMessage[];
  checklistStates?: Record<string, boolean>;
  updatedAt: string;
}

export type PuzzleDifficulty = "easier" | "normal" | "harder";

export type UnifiedPuzzleSource =
  | "lichess-daily"
  | "lichess-live"
  | "chesscom-daily"
  | "chesscom-random"
  | "seed"
  | "my_games";

export type PuzzleSourceTag = "lichess" | "chesscom" | "seed" | "my_games";

export function normalizePuzzleSourceTag(
  source: UnifiedPuzzleSource | string | undefined
): PuzzleSourceTag {
  if (source === "lichess-daily" || source === "lichess-live" || source === "lichess") {
    return "lichess";
  }
  if (
    source === "chesscom-daily" ||
    source === "chesscom-random" ||
    source === "chesscom"
  ) {
    return "chesscom";
  }
  if (source === "my_games") {
    return "my_games";
  }
  return "seed";
}

/**
 * Lichess-schema puzzle format:
 * - `fen`: position BEFORE opponent's setup move (`moves[0]`)
 * - `moves[0]`: opponent's setup move (auto-applied on board load)
 * - `moves[1], moves[3], ...`: player's solution moves (UCI)
 * - `moves[2], moves[4], ...`: opponent's forced replies (UCI)
 */
export interface UnifiedPuzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
  openingTags: string[];
  gameUrl?: string;
  title?: string;
  source: UnifiedPuzzleSource;
  sourceTag?: PuzzleSourceTag;
}

export interface PuzzleApiResponse {
  puzzle: UnifiedPuzzle | null;
  fallback?: boolean;
  rateLimited?: boolean;
  cached?: boolean;
  error?: string;
}

export interface PuzzleBatchRequest {
  theme?: string;
  minRating?: number;
  maxRating?: number;
  count?: number;
  excludeIds?: string[];
}

export interface PuzzleBatchResponse {
  puzzles: UnifiedPuzzle[];
  theme: string;
  mixFallback: boolean;
  poolSize: number;
  rateLimited?: boolean;
  sources: Partial<Record<PuzzleSourceTag, number>>;
}

export interface DailyPuzzleStatus {
  date: string;
  puzzleId: string;
  solved: boolean;
  attempts: number;
  updatedAt: string;
}

export interface PuzzleActivityState {
  id: "progress";
  rating: number;
  solvedIds: string[];
  attemptedIds: string[];
  seenPuzzleIds?: string[];
  dailyStatus: DailyPuzzleStatus | null;
  updatedAt: string;
}

export type PuzzleRushMode = "blitz3" | "survival";

export interface PuzzleRatingPoint {
  date: string;
  rating: number;
  delta?: number;
  theme?: string;
}

export interface PuzzleThemeStat {
  attempts: number;
  solved: number;
}

export interface ActivityLogState {
  days: Record<string, number>;
  updatedAt: string;
}

export interface PuzzleRushStats {
  bestBlitz3: number;
  bestSurvival: number;
  totalRuns: number;
  ratingHistory?: PuzzleRatingPoint[];
  themeStats?: Record<string, PuzzleThemeStat>;
  updatedAt: string;
}



