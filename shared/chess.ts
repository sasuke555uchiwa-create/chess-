export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "miss"
  | "blunder";

export interface ClassificationMeta {
  key: MoveClassification;
  labelAr: string;
  shortAr: string;
  symbol: string;
  color: string;
  bg: string;
  border: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    key: "brilliant",
    labelAr: "مدهشة",
    shortAr: "مدهشة",
    symbol: "!!",
    color: "#1CA6A8",
    bg: "rgba(28, 166, 168, 0.16)",
    border: "rgba(28, 166, 168, 0.55)",
  },
  great: {
    key: "great",
    labelAr: "رائعة",
    shortAr: "رائعة",
    symbol: "!",
    color: "#60A5FA",
    bg: "rgba(96, 165, 250, 0.16)",
    border: "rgba(96, 165, 250, 0.55)",
  },
  best: {
    key: "best",
    labelAr: "أفضل",
    shortAr: "أفضل",
    symbol: "★",
    color: "#84CC16",
    bg: "rgba(132, 204, 22, 0.16)",
    border: "rgba(132, 204, 22, 0.55)",
  },
  excellent: {
    key: "excellent",
    labelAr: "ممتاز",
    shortAr: "ممتاز",
    symbol: "👍",
    color: "#65A30D",
    bg: "rgba(101, 163, 13, 0.15)",
    border: "rgba(101, 163, 13, 0.5)",
  },
  good: {
    key: "good",
    labelAr: "جيد",
    shortAr: "جيد",
    symbol: "✓",
    color: "#7BAE6A",
    bg: "rgba(123, 174, 106, 0.14)",
    border: "rgba(123, 174, 106, 0.45)",
  },
  book: {
    key: "book",
    labelAr: "كتاب",
    shortAr: "كتاب",
    symbol: "📖",
    color: "#B48358",
    bg: "rgba(180, 131, 88, 0.16)",
    border: "rgba(180, 131, 88, 0.5)",
  },
  inaccuracy: {
    key: "inaccuracy",
    labelAr: "غير دقيقة",
    shortAr: "غير دقيقة",
    symbol: "?!",
    color: "#FACC15",
    bg: "rgba(250, 204, 21, 0.16)",
    border: "rgba(250, 204, 21, 0.55)",
  },
  mistake: {
    key: "mistake",
    labelAr: "خطأ",
    shortAr: "خطأ",
    symbol: "?",
    color: "#FB923C",
    bg: "rgba(251, 146, 60, 0.16)",
    border: "rgba(251, 146, 60, 0.55)",
  },
  miss: {
    key: "miss",
    labelAr: "أضاعت فرصة",
    shortAr: "فرصة",
    symbol: "✕",
    color: "#F87171",
    bg: "rgba(248, 113, 113, 0.16)",
    border: "rgba(248, 113, 113, 0.55)",
  },
  blunder: {
    key: "blunder",
    labelAr: "خطأ فادح",
    shortAr: "فادح",
    symbol: "??",
    color: "#EF4444",
    bg: "rgba(239, 68, 68, 0.18)",
    border: "rgba(239, 68, 68, 0.6)",
  },
};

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
  tacticalTagAr?: string;
  explanationAr: string;
}

export interface PhaseAccuracy {
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
}

export interface PlayerSummary {
  name: string;
  rating?: string;
  accuracy: number;
  estimatedElo: number;
  counts: Record<MoveClassification, number>;
  phaseAccuracy?: PhaseAccuracy;
}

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
  analyzedAt: string;
}

export interface ImportedGameResponse {
  pgn: string;
  source: "lichess" | "chesscom";
  sourceUrl: string;
}

export interface ChessComUserGame {
  id: string;
  url: string;
  pgn: string;
  timeClass: string;
  endTime: number;
  rated: boolean;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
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
}

export interface CoachExplainResponse {
  configured: boolean;
  source: "gemini" | "tactical-engine";
  cached?: boolean;
  explanationAr: string;
  motifs: TacticalMotifSummary;
  error?: string;
}

export interface ExplorerMove {
  san: string;
  uci: string;
  whitePct: number;
  drawsPct: number;
  blackPct: number;
  totalGames: number;
}

export interface ExplorerResponse {
  source: "masters" | "lichess" | "none";
  opening?: { eco: string; name: string } | null;
  totalGames: number;
  moves: ExplorerMove[];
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
