import { Chess, type PieceSymbol, type Square } from "chess.js";
import { nanoid } from "nanoid";
import {
  CLASSIFICATION_META,
  type AnalysisMode,
  type AnalyzedMove,
  type AppLanguage,
  type EvalScore,
  type GameReviewResult,
  type MoveClassification,
  type PhaseAccuracy,
  type PlayerSummary,
} from "@shared/chess";
import { detectOpening, getLocalizedOpeningName } from "./openingBook";
import { extractMoveClocksFromPgn, isTimeTroubleClock, parsePgnGame } from "./pgnUtils";

export interface EngineLine {
  multipv: number;
  evalScore: EvalScore;
  pvUci: string[];
  pvSan: string[];
  depth: number;
}

export interface PositionEvalResult {
  evalScore: EvalScore;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  lines: EngineLine[];
}

export interface MaterialSummary {
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  advantage: number;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_LOCALIZED_NAMES: Record<
  AppLanguage,
  Record<PieceSymbol, string>
> = {
  en: {
    p: "a pawn",
    n: "a knight",
    b: "a bishop",
    r: "a rook",
    q: "a queen",
    k: "the king",
  },
  fr: {
    p: "un pion",
    n: "un cavalier",
    b: "un fou",
    r: "une tour",
    q: "une dame",
    k: "le roi",
  },
  ar: {
    p: "بيدقًا",
    n: "حصانًا",
    b: "فيلًا",
    r: "قلعة",
    q: "وزيرًا",
    k: "الملك",
  },
};

function getPieceName(piece: PieceSymbol, lang: AppLanguage): string {
  return PIECE_LOCALIZED_NAMES[lang]?.[piece] ?? PIECE_LOCALIZED_NAMES.en[piece];
}

const START_COUNTS: Record<Exclude<PieceSymbol, "k">, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

export function computeMaterialSummary(fen: string): MaterialSummary {
  try {
    const chess = new Chess(fen);
    const onBoard = {
      w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
      b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    };

    for (const row of chess.board()) {
      for (const sq of row) {
        if (!sq || sq.type === "k") continue;
        onBoard[sq.color][sq.type]++;
      }
    }

    const order: Array<Exclude<PieceSymbol, "k">> = ["q", "r", "b", "n", "p"];
    const capturedByWhite: PieceSymbol[] = [];
    const capturedByBlack: PieceSymbol[] = [];
    let whiteScore = 0;
    let blackScore = 0;

    for (const p of order) {
      whiteScore += onBoard.w[p] * PIECE_VALUES[p];
      blackScore += onBoard.b[p] * PIECE_VALUES[p];

      const missingBlack = Math.max(0, START_COUNTS[p] - onBoard.b[p]);
      for (let i = 0; i < missingBlack; i++) capturedByWhite.push(p);

      const missingWhite = Math.max(0, START_COUNTS[p] - onBoard.w[p]);
      for (let i = 0; i < missingWhite; i++) capturedByBlack.push(p);
    }

    return {
      capturedByWhite,
      capturedByBlack,
      advantage: whiteScore - blackScore,
    };
  } catch {
    return { capturedByWhite: [], capturedByBlack: [], advantage: 0 };
  }
}

function getRemainingNonKingMaterial(fen: string): number {
  try {
    const chess = new Chess(fen);
    let total = 0;
    for (const row of chess.board()) {
      for (const sq of row) {
        if (!sq || sq.type === "k") continue;
        total += PIECE_VALUES[sq.type];
      }
    }
    return total;
  } catch {
    return 40;
  }
}

export function evalToWinProbability(score: EvalScore): number {
  if (score.mate !== null) {
    if (score.mate === 0) {
      return score.cp >= 0 ? 100 : 0;
    }
    return score.mate > 0 ? 100 : 0;
  }
  const clamped = Math.max(-1500, Math.min(1500, score.cp));
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, prob));
}

export function formatEvalDisplay(score: EvalScore): string {
  if (score.mate !== null) {
    if (score.mate === 0) {
      return score.cp >= 0 ? "+M0" : "-M0";
    }
    return score.mate > 0 ? `+M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

export function parseUciEvalScore(
  line: string,
  turn: "w" | "b"
): EvalScore | null {
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);
  if (!cpMatch && !mateMatch) return null;

  const sign = turn === "w" ? 1 : -1;
  if (mateMatch) {
    const rawMate = Number(mateMatch[1]);
    if (rawMate === 0) {
      // Side to move is checkmated, so the opponent has won
      const winnerSign = turn === "w" ? -1 : 1;
      return { cp: winnerSign * 10000, mate: 0 };
    }
    return {
      cp: (rawMate < 0 ? -10000 : 10000) * sign,
      mate: rawMate * sign,
    };
  }

  return { cp: Number(cpMatch![1]) * sign, mate: null };
}

function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  try {
    const board = new Chess(fen);
    const sans: string[] = [];
    for (const uci of uciMoves.slice(0, 6)) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const move = board.move({ from, to, promotion });
      if (!move) break;
      sans.push(move.san);
    }
    return sans;
  } catch {
    return [];
  }
}

export interface ClassifyMoveParams {
  ply: number;
  inOpeningBook: boolean;
  playedUci: string;
  bestMoveUci: string | null;
  winBefore: number;
  winAfter: number;
  cpLoss: number;
  evalAfter: EvalScore;
  evalBefore?: EvalScore;
  /** True when the engine's top move delivers immediate checkmate (M1) */
  bestMoveIsCheckmate?: boolean;
  color: "w" | "b";
  missedForcedMate: boolean;
  opponentJustBlundered: boolean;
  isCheckmate: boolean;
  isForced?: boolean;
  secondLine?: { evalScore: EvalScore; depth?: number } | null;
  isSacrifice: boolean;
  /** Gap in win% between opponent's best and 2nd-best reply (high gap = sharp trap / tricky move) */
  opponentReplyGap?: number | null;
  /** True when the move creates sharp tactical complications (e.g., fork or forcing check) */
  isSharpTactical?: boolean;
}

export function detectPieceSacrifice(params: {
  fenBefore: string;
  fenAfter: string;
  from: string;
  to: string;
  color: "w" | "b";
  prevMove?: { to: string; wasCapture: boolean } | null;
}): boolean {
  const { fenBefore, fenAfter, from, to, color, prevMove } = params;
  const boardBefore = new Chess(fenBefore);
  const boardAfter = new Chess(fenAfter);
  const movedPiece = boardBefore.get(from as Square);
  if (!movedPiece || PIECE_VALUES[movedPiece.type] < 3) return false;

  // Exclude forced single-legal-move positions
  const legalMovesCount = boardBefore.moves().length;
  if (legalMovesCount <= 1) return false;

  const targetPiece = boardBefore.get(to as Square);
  const movedVal = PIECE_VALUES[movedPiece.type];
  const targetVal = targetPiece ? PIECE_VALUES[targetPiece.type] : 0;

  // Must leave higher-value material exposed than captured
  if (targetPiece && movedVal <= targetVal) return false;

  // Exclude trivial/forced recaptures on the square just captured on
  if (
    prevMove &&
    prevMove.wasCapture &&
    prevMove.to === to &&
    targetPiece &&
    movedVal - targetVal <= 2 &&
    legalMovesCount <= 3
  ) {
    return false;
  }

  // Check strictly LEGAL enemy captures of `to` so pinned pieces or
  // captures that fail to resolve a check are never treated as sacrifices.
  const legalEnemyCapturesTo = boardAfter
    .moves({ verbose: true })
    .filter((m) => m.to === to && m.captured !== undefined);
  if (legalEnemyCapturesTo.length === 0) return false;

  // Deduplicate by origin square so promotion-captures (q/r/b/n) count once
  const enemyAttackerBySquare = new Map<string, PieceSymbol>();
  for (const m of legalEnemyCapturesTo) {
    if (!enemyAttackerBySquare.has(m.from)) {
      enemyAttackerBySquare.set(m.from, m.piece);
    }
  }

  const friendlyDefendersAfter = boardAfter.attackers(
    to as Square,
    color
  ).length;

  // Completely undefended piece can be taken by any legal enemy capturer (including King)
  if (friendlyDefendersAfter === 0) {
    return true;
  }

  // Defended piece cannot be captured by the enemy King; inspect non-king legal capturers
  const nonKingAttackerVals: number[] = [];
  for (const pieceType of Array.from(enemyAttackerBySquare.values())) {
    if (pieceType !== "k") {
      nonKingAttackerVals.push(PIECE_VALUES[pieceType]);
    }
  }
  if (nonKingAttackerVals.length === 0) return false;

  const minEnemyAttackerVal = Math.min(...nonKingAttackerVals);
  return (
    minEnemyAttackerVal < movedVal ||
    nonKingAttackerVals.length > friendlyDefendersAfter
  );
}

export function classifyMove(params: ClassifyMoveParams): MoveClassification {
  const {
    ply,
    inOpeningBook,
    playedUci,
    bestMoveUci,
    winBefore,
    winAfter,
    cpLoss,
    evalAfter,
    evalBefore,
    bestMoveIsCheckmate = false,
    color,
    missedForcedMate,
    opponentJustBlundered,
    isCheckmate,
    isForced,
    secondLine,
    isSacrifice,
    opponentReplyGap = null,
    isSharpTactical = false,
  } = params;

  if (isForced) return "forced";
  if (isCheckmate) return "best";
  if (inOpeningBook && cpLoss <= 38) return "book";
  if (ply <= 4 && cpLoss <= 20) return "book";

  const winDrop = Math.max(0, winBefore - winAfter);
  const isEngineTop =
    bestMoveUci !== null &&
    playedUci.toLowerCase() === bestMoveUci.toLowerCase();

  // Allowed forced mate against self when position wasn't already hopeless
  // (never flag the engine's own top recommended move as a mate blunder)
  const allowedMateAgainstSelf =
    !isEngineTop &&
    evalAfter.mate !== null &&
    ((color === "w" && evalAfter.mate < 0) ||
      (color === "b" && evalAfter.mate > 0)) &&
    winBefore >= 20;

  if (allowedMateAgainstSelf) {
    return "blunder";
  }

  // Already facing forced mate (bestMateBefore < 0): penalize moves that accelerate mate
  const bestMateBefore =
    evalBefore && evalBefore.mate !== null && evalBefore.mate !== 0
      ? color === "w"
        ? evalBefore.mate
        : -evalBefore.mate
      : null;
  const bestMateAfter =
    evalAfter.mate !== null && evalAfter.mate !== 0
      ? color === "w"
        ? evalAfter.mate
        : -evalAfter.mate
      : null;

  if (
    bestMateBefore !== null &&
    bestMateBefore < 0 &&
    bestMateAfter !== null &&
    bestMateAfter < 0
  ) {
    const mateBeforeDist = Math.abs(bestMateBefore);
    const mateAfterDist = Math.abs(bestMateAfter);
    const mateFasterBy = mateBeforeDist - mateAfterDist;
    if (mateFasterBy >= 4) {
      return "blunder";
    }
    if (mateFasterBy >= 2) {
      return "mistake";
    }
    if (mateFasterBy === 1) {
      return mateAfterDist === 1 ? "mistake" : "inaccuracy";
    }
    return "best";
  }

  // Walked into an avoidable immediate forced mate from a non-mate losing position (winBefore < 20):
  // never reward allowing M1-M4 as "good" when the engine's top move avoided forced mate.
  if (
    !isEngineTop &&
    (bestMateBefore === null || bestMateBefore >= 0) &&
    bestMateAfter !== null &&
    bestMateAfter < 0 &&
    winBefore >= 2
  ) {
    const mateAfterDist = Math.abs(bestMateAfter);
    if (mateAfterDist <= 2 && winBefore >= 4) {
      return "mistake";
    }
    if (mateAfterDist <= 4) {
      return "inaccuracy";
    }
  }

  // Normalize second-best MultiPV line to the moving player's perspective
  const secondWhiteWin = secondLine
    ? evalToWinProbability(secondLine.evalScore)
    : null;
  const secondWinBefore =
    secondWhiteWin === null
      ? null
      : color === "w"
        ? secondWhiteWin
        : 100 - secondWhiteWin;
  const secondCpBefore = secondLine
    ? color === "w"
      ? secondLine.evalScore.cp
      : -secondLine.evalScore.cp
    : null;
  const secondIsForcedMate = Boolean(
    secondLine &&
      secondLine.evalScore.mate !== null &&
      ((color === "w" && secondLine.evalScore.mate > 0) ||
        (color === "b" && secondLine.evalScore.mate < 0))
  );
  const playerMateAfter =
    evalAfter.mate !== null &&
    ((color === "w" && evalAfter.mate > 0) ||
      (color === "b" && evalAfter.mate < 0));
  const playerMateBeforeRaw =
    evalBefore &&
    evalBefore.mate !== null &&
    ((color === "w" && evalBefore.mate > 0) ||
      (color === "b" && evalBefore.mate < 0))
      ? Math.abs(evalBefore.mate)
      : null;
  const playerMateBefore = bestMoveIsCheckmate ? 1 : playerMateBeforeRaw;
  const playerMateAfterMoves =
    !isCheckmate && playerMateAfter ? Math.abs(evalAfter.mate!) : null;
  // Played a forced mate strictly slower than the best forced mate available
  // (e.g., M2 leaving +M1 when M1 checkmate was on the board: 1 + 1 > 1).
  const delayedForcedMate =
    !isEngineTop &&
    !isCheckmate &&
    playerMateBefore !== null &&
    playerMateAfterMoves !== null &&
    playerMateAfterMoves + 1 > playerMateBefore;
  const mateDelay = delayedForcedMate
    ? playerMateAfterMoves + 1 - playerMateBefore
    : 0;

  // Brilliant (!!): best or excellent sacrifice verified with MultiPV line 2,
  // sound after (winAfter >= 45), and not already completely winning via the 2nd-best alternative
  const MIN_BRILLIANT_DEPTH = 8;
  const hasVerifiedSecondLine =
    secondLine !== undefined &&
    secondLine !== null &&
    (secondLine.depth === undefined || secondLine.depth >= MIN_BRILLIANT_DEPTH);
  const noWinningAlternative =
    hasVerifiedSecondLine &&
    secondWinBefore !== null &&
    secondWinBefore < 85 &&
    (secondCpBefore === null || secondCpBefore < 450);
  const mateWithoutMateAlternative =
    hasVerifiedSecondLine && playerMateAfter && !secondIsForcedMate;

  const qualifiesBrilliant =
    !delayedForcedMate &&
    hasVerifiedSecondLine &&
    (isEngineTop || winDrop <= 2.0) &&
    isSacrifice &&
    winAfter >= 45 &&
    (noWinningAlternative || mateWithoutMateAlternative);

  if (qualifiesBrilliant) {
    return "brilliant";
  }

  // Great (!): only good move (gap >= 12%) or critical punishment after opponent mistake
  const isOnlyGoodMove =
    secondWinBefore !== null && winBefore - secondWinBefore >= 12;
  const isCriticalPunishment =
    opponentJustBlundered &&
    winDrop <= 1.5 &&
    winAfter >= 45 &&
    (secondWinBefore === null || winBefore - secondWinBefore >= 8);

  if (
    !delayedForcedMate &&
    winDrop <= 1.5 &&
    ((isOnlyGoodMove && winAfter >= 25) || isCriticalPunishment)
  ) {
    return "great";
  }

  // Chess.com Expected Points V2 thresholds
  if (isEngineTop || (!delayedForcedMate && cpLoss <= 5 && winDrop <= 0.5)) {
    return "best";
  }
  if (delayedForcedMate) {
    return mateDelay >= 4 ? "good" : "excellent";
  }
  if (winDrop <= 2.0) return "excellent";

  // Tricky / Interesting (!?): playable practical move (good / mild inaccuracy)
  // that poses a sharp trap without overwriting best or excellent moves
  const posesSharpTrap =
    (opponentReplyGap !== null && opponentReplyGap >= 11) ||
    (isSacrifice && winAfter >= 35) ||
    (isSharpTactical && opponentReplyGap !== null && opponentReplyGap >= 6);
  if (
    posesSharpTrap &&
    winDrop <= 8.0 &&
    winAfter >= 32 &&
    !missedForcedMate
  ) {
    return "tricky";
  }

  if (winDrop <= 5.0) return "good";

  // Missed Win ("أضاعت فرصة"): failed to convert forced mate, decisive winning advantage,
  // or failed to punish opponent's immediate blunder/mistake while remaining at least equal
  if (
    (missedForcedMate && winAfter >= 44) ||
    (winBefore >= 68 && winDrop >= 12 && winAfter >= 44) ||
    (opponentJustBlundered && winBefore >= 60 && winDrop >= 11 && winAfter >= 44)
  ) {
    return "miss";
  }

  if (winDrop <= 10.0) return "inaccuracy";
  if (winDrop <= 20.0) return "mistake";
  return "blunder";
}

function detectTacticalContext(params: {
  fenBefore: string;
  fenAfter: string;
  from: string;
  to: string;
  san: string;
  color: "w" | "b";
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  winBefore: number;
  winAfter: number;
  language?: AppLanguage;
}): {
  tacticalTagAr?: string;
  capturedPiece?: PieceSymbol;
  missedCapturePiece?: PieceSymbol;
  isCastle: boolean;
  isPromotion: boolean;
  isFork: boolean;
  isFreeCapture: boolean;
  isTurningPoint: boolean;
} {
  const {
    fenBefore,
    fenAfter,
    to,
    san,
    color,
    bestMoveUci,
    winBefore,
    winAfter,
    language = "en",
  } = params;
  const before = new Chess(fenBefore);
  const after = new Chess(fenAfter);
  const enemy: "w" | "b" = color === "w" ? "b" : "w";

  const targetOnBoard = before.get(to as Square);
  const capturedPiece =
    san.includes("x") && targetOnBoard ? targetOnBoard.type : undefined;

  const isFreeCapture = Boolean(
    capturedPiece &&
      PIECE_VALUES[capturedPiece] >= 3 &&
      after.attackers(to as Square, enemy).length === 0
  );

  let missedCapturePiece: PieceSymbol | undefined;
  if (bestMoveUci && bestMoveUci.length >= 4) {
    const bestTarget = before.get(bestMoveUci.slice(2, 4) as Square);
    if (bestTarget && bestTarget.color === enemy) {
      missedCapturePiece = bestTarget.type;
    }
  }

  let attackedValuableCount = 0;
  let attacksKing = false;
  for (const row of after.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== enemy) continue;
      if (after.attackers(sq.square, color).includes(to as Square)) {
        if (sq.type === "k") {
          attacksKing = true;
          attackedValuableCount++;
        } else if (PIECE_VALUES[sq.type] >= 3) {
          attackedValuableCount++;
        }
      }
    }
  }
  const isFork =
    attackedValuableCount >= 2 &&
    (attacksKing || attackedValuableCount >= 2);

  const isCastle = san.startsWith("O-O");
  const isPromotion = san.includes("=");
  const isTurningPoint =
    (winBefore < 44 && winAfter >= 60) || (winBefore >= 64 && winAfter <= 42);

  let tacticalTagAr: string | undefined;
  if (after.isCheckmate()) {
    tacticalTagAr =
      language === "ar" ? "كش مات" : language === "fr" ? "Échec et mat" : "Checkmate";
  } else if (isPromotion) {
    tacticalTagAr =
      language === "ar" ? "ترقية بيدق" : language === "fr" ? "Promotion" : "Pawn Promotion";
  } else if (isFork) {
    tacticalTagAr =
      language === "ar" ? "هجوم مزدوج" : language === "fr" ? "Fourchette" : "Double Attack";
  } else if (isTurningPoint) {
    tacticalTagAr =
      language === "ar" ? "نقطة تحوّل" : language === "fr" ? "Tournant" : "Turning Point";
  } else if (isFreeCapture && capturedPiece) {
    tacticalTagAr =
      language === "ar"
        ? `أسر ${getPieceName(capturedPiece, "ar")} مجانًا`
        : language === "fr"
          ? `Capture gratuite (${getPieceName(capturedPiece, "fr")})`
          : `Free capture (${getPieceName(capturedPiece, "en")})`;
  } else if (isCastle) {
    tacticalTagAr =
      language === "ar" ? "تبييت آمن" : language === "fr" ? "Roque" : "Castling";
  } else if (after.isCheck()) {
    tacticalTagAr =
      language === "ar" ? "كش للملك" : language === "fr" ? "Échec" : "Check";
  } else if (capturedPiece && PIECE_VALUES[capturedPiece] >= 3) {
    tacticalTagAr =
      language === "ar"
        ? `أسر ${getPieceName(capturedPiece, "ar")}`
        : language === "fr"
          ? `Prend ${getPieceName(capturedPiece, "fr")}`
          : `Captures ${getPieceName(capturedPiece, "en")}`;
  }

  return {
    tacticalTagAr,
    capturedPiece,
    missedCapturePiece,
    isCastle,
    isPromotion,
    isFork,
    isFreeCapture,
    isTurningPoint,
  };
}

export function buildMoveExplanation(params: {
  classification: MoveClassification;
  san: string;
  bestMoveSan: string | null;
  cpLoss: number;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  color: "w" | "b";
  isCheckmate: boolean;
  isCheck: boolean;
  opponentJustBlundered: boolean;
  openingName?: string;
  tactical: ReturnType<typeof detectTacticalContext>;
  language?: AppLanguage;
}): string {
  const {
    classification,
    san,
    bestMoveSan: rawBestMoveSan,
    cpLoss,
    evalBefore,
    evalAfter,
    color,
    isCheckmate,
    isCheck,
    opponentJustBlundered,
    openingName,
    tactical,
    language = "en",
  } = params;

  const bestMoveSan =
    rawBestMoveSan && rawBestMoveSan !== san ? rawBestMoveSan : null;

  if (language === "fr") {
    const playerLabel = color === "w" ? "les Blancs" : "les Noirs";
    if (isCheckmate) {
      return `Échec et mat décisif avec ${san}, assurant la victoire immédiate pour ${playerLabel}.`;
    }
    if (evalAfter.mate !== null) {
      const mateForPlayer =
        (color === "w" && evalAfter.mate > 0) ||
        (color === "b" && evalAfter.mate < 0);
      if (mateForPlayer) {
        const mateAfterDist = Math.abs(evalAfter.mate);
        const mateBeforeDist =
          evalBefore.mate !== null &&
          ((color === "w" && evalBefore.mate > 0) ||
            (color === "b" && evalBefore.mate < 0))
            ? Math.abs(evalBefore.mate)
            : null;
        if (
          mateBeforeDist !== null &&
          mateAfterDist + 1 > mateBeforeDist &&
          bestMoveSan &&
          bestMoveSan !== san
        ) {
          return `${san} force le mat en ${mateAfterDist + 1} coups, mais ${bestMoveSan} était plus rapide (mat en ${mateBeforeDist}).`;
        }
        return `${san} ouvre une ligne forcée vers le mat en ${mateAfterDist} coups.`;
      }
      if (evalBefore.mate !== null && evalBefore.mate !== 0 && evalAfter.mate !== 0) {
        const beforePlayerMate = color === "w" ? evalBefore.mate : -evalBefore.mate;
        const afterPlayerMate = color === "w" ? evalAfter.mate : -evalAfter.mate;
        if (beforePlayerMate < 0 && afterPlayerMate < 0) {
          const beforeDist = Math.abs(beforePlayerMate);
          const afterDist = Math.abs(afterPlayerMate);
          if (beforeDist - afterDist > 0) {
            return bestMoveSan && bestMoveSan !== san
              ? `${san} accélère le mat forcé contre vous (mat en ${afterDist}) ; ${bestMoveSan} résistait jusqu'au mat en ${beforeDist}.`
              : `${san} accélère le mat forcé contre vous (mat en ${afterDist} au lieu de ${beforeDist}).`;
          }
          if (classification === "best") {
            return `${san} est la défense la plus résistante face au mat forcé en ${afterDist} coups.`;
          }
        }
      }
    }
    const missedMate =
      evalBefore.mate !== null &&
      ((color === "w" && evalBefore.mate > 0) ||
        (color === "b" && evalBefore.mate < 0)) &&
      evalAfter.mate === null;
    if (missedMate && bestMoveSan) {
      return `Mat forcé manqué ! ${bestMoveSan} concluait immédiatement la partie.`;
    }
    switch (classification) {
      case "brilliant":
        return tactical.isFork
          ? `Coup brillant !! ${san} est un sacrifice tactique créant une attaque double décisive.`
          : `Coup brillant !! ${san} est un sacrifice calculé qui saisit l'initiative et brise la défense adverse.`;
      case "great":
        return `Très bon coup (${san}) ! C'était pratiquement la seule option pour préserver l'avantage ou retourner la position.`;
      case "book":
        return openingName
          ? `Coup théorique dans ${openingName} (${san}), développant les pièces selon les principes de l'ouverture.`
          : `Coup d'ouverture théorique (${san}) aidant au développement et au contrôle du centre.`;
      case "forced":
        return `Coup forcé (${san}) ; c'est le seul coup légal dans cette position.`;
      case "best":
        if (tactical.isFork) {
          return `Meilleur coup (${san}) ; crée une fourchette mettant plusieurs pièces sous pression.`;
        }
        if (tactical.isFreeCapture && tactical.capturedPiece) {
          return `Meilleur coup (${san}) ; capture ${getPieceName(tactical.capturedPiece, "fr")} gratuitement.`;
        }
        if (tactical.isCastle) {
          return `Meilleur coup : un roque opportun (${san}) qui met le roi à l'abri et active la tour.`;
        }
        return isCheck
          ? `Meilleur coup (${san}) avec échec direct limitant la mobilité du roi adverse.`
          : `Meilleur coup de la position (${san}), maintenant le plan optimal pour ${playerLabel}.`;
      case "tricky":
        return tactical.isFork
          ? `Coup piégeux !? (${san}) créant une double menace délicate pour l'adversaire.`
          : `Coup piégeux !? (${san}) qui complique fortement la position et impose une défense précise.`;
      case "excellent":
        return bestMoveSan && bestMoveSan !== san
          ? `Coup excellent (${san}) gardant la pression, presque aussi précis que ${bestMoveSan}.`
          : `Coup excellent (${san}) préservant l'activité des pièces.`;
      case "good":
        return bestMoveSan && bestMoveSan !== san
          ? `Bon coup (${san}) gardant la position solide, bien que ${bestMoveSan} fût légèrement plus précis.`
          : `Bon coup (${san}) maintenant l'équilibre de la position.`;
      case "inaccuracy":
        if (evalAfter.mate !== null && evalBefore.mate === null) {
          return bestMoveSan
            ? `Imprécision (${san}) permettant un mat forcé ; ${bestMoveSan} évitait le mat immédiat.`
            : `Imprécision (${san}) exposant le roi à un mat forcé.`;
        }
        return bestMoveSan
          ? `Imprécision (${san}) perdant environ ${(cpLoss / 100).toFixed(1)} pion ; ${bestMoveSan} était plus précis.`
          : `Imprécision (${san}) réduisant légèrement l'initiative.`;
      case "mistake":
        if (evalAfter.mate !== null && evalBefore.mate === null) {
          return bestMoveSan
            ? `Erreur (${san}) permettant un mat forcé ; ${bestMoveSan} évitait le mat immédiat.`
            : `Erreur (${san}) exposant le roi à un mat forcé.`;
        }
        return bestMoveSan
          ? `Erreur tactique (${san}) qui affaiblit la position ; ${bestMoveSan} était nécessaire pour garder le contrôle.`
          : `Erreur avec ${san} offrant un net avantage à l'adversaire.`;
      case "miss":
        if (opponentJustBlundered && bestMoveSan) {
          return `Occasion manquée de punir l'erreur adverse ! ${bestMoveSan} donnait un avantage décisif.`;
        }
        return bestMoveSan
          ? `Occasion manquée ! ${bestMoveSan} convertissait directement l'avantage.`
          : `Occasion manquée d'aggraver la pression dans la position.`;
      case "blunder":
        if (evalAfter.mate !== null) {
          return bestMoveSan
            ? `Gaffe (${san}) permettant un mat forcé ! Il fallait jouer ${bestMoveSan}.`
            : `Gaffe (${san}) exposant le roi à un mat forcé.`;
        }
        return bestMoveSan
          ? `Gaffe (${san}) renversant l'évaluation ! Il fallait jouer ${bestMoveSan} pour éviter la perte matérielle ou tactique.`
          : `Gaffe grave avec ${san} permettant à l'adversaire de prendre le dessus.`;
    }
  }

  if (language === "en") {
    const playerLabel = color === "w" ? "White" : "Black";
    if (isCheckmate) {
      return `Decisive checkmate with ${san}, winning the game immediately for ${playerLabel}.`;
    }
    if (evalAfter.mate !== null) {
      const mateForPlayer =
        (color === "w" && evalAfter.mate > 0) ||
        (color === "b" && evalAfter.mate < 0);
      if (mateForPlayer) {
        const mateAfterDist = Math.abs(evalAfter.mate);
        const mateBeforeDist =
          evalBefore.mate !== null &&
          ((color === "w" && evalBefore.mate > 0) ||
            (color === "b" && evalBefore.mate < 0))
            ? Math.abs(evalBefore.mate)
            : null;
        if (
          mateBeforeDist !== null &&
          mateAfterDist + 1 > mateBeforeDist &&
          bestMoveSan &&
          bestMoveSan !== san
        ) {
          return `${san} forces mate in ${mateAfterDist + 1} moves, though ${bestMoveSan} was faster (mate in ${mateBeforeDist}).`;
        }
        return `${san} opens a forced checkmate sequence in ${mateAfterDist} moves.`;
      }
      if (evalBefore.mate !== null && evalBefore.mate !== 0 && evalAfter.mate !== 0) {
        const beforePlayerMate = color === "w" ? evalBefore.mate : -evalBefore.mate;
        const afterPlayerMate = color === "w" ? evalAfter.mate : -evalAfter.mate;
        if (beforePlayerMate < 0 && afterPlayerMate < 0) {
          const beforeDist = Math.abs(beforePlayerMate);
          const afterDist = Math.abs(afterPlayerMate);
          if (beforeDist - afterDist > 0) {
            return bestMoveSan && bestMoveSan !== san
              ? `${san} speeds up forced mate against you (mate in ${afterDist}); ${bestMoveSan} held on until mate in ${beforeDist}.`
              : `${san} speeds up forced mate against you (mate in ${afterDist} instead of ${beforeDist}).`;
          }
          if (classification === "best") {
            return `${san} is the most resilient defense against forced mate in ${afterDist}.`;
          }
        }
      }
    }
    const missedMate =
      evalBefore.mate !== null &&
      ((color === "w" && evalBefore.mate > 0) ||
        (color === "b" && evalBefore.mate < 0)) &&
      evalAfter.mate === null;
    if (missedMate && bestMoveSan) {
      return `Missed forced checkmate! ${bestMoveSan} won the game on the spot.`;
    }
    switch (classification) {
      case "brilliant":
        return tactical.isFork
          ? `Brilliant!! ${san} is a calculated sacrifice creating a decisive double attack.`
          : `Brilliant!! ${san} is a sound tactical sacrifice that seizes the initiative and breaks open the defense.`;
      case "great":
        return tactical.isFork
          ? `Great move (${san})! Creates a double attack as the only move to maintain the edge.`
          : `Great move (${san})! Virtually the only move to hold the advantage or turn the tables.`;
      case "book":
        return openingName
          ? `Book move in ${openingName} (${san}), following standard opening theory.`
          : `Theoretical opening move (${san}) developing pieces and contesting the center.`;
      case "forced":
        return `Forced move (${san}) — the only legal move available in this position.`;
      case "best":
        if (tactical.isFork) {
          return `Best move (${san}); launches a double attack putting enemy pieces under immediate pressure.`;
        }
        if (tactical.isFreeCapture && tactical.capturedPiece) {
          return `Best move (${san}); wins ${getPieceName(tactical.capturedPiece, "en")} for free and extends ${playerLabel}'s lead.`;
        }
        if (tactical.isCastle) {
          return `Best move: timely castling (${san}) safeguards the king and activates the rook.`;
        }
        if (tactical.capturedPiece && PIECE_VALUES[tactical.capturedPiece] >= 3) {
          return `Best move (${san}); captures ${getPieceName(tactical.capturedPiece, "en")} and secures a clear material advantage.`;
        }
        return isCheck
          ? `Best move (${san}) with a forcing check that restricts the opposing king.`
          : `Best move in the position (${san}), keeping ${playerLabel}'s plan at peak accuracy.`;
      case "tricky":
        return tactical.isFork
          ? `Tricky move !? (${san}) — sets a dangerous double-attack trap while staying playable.`
          : `Tricky move !? (${san}) — sharply complicates the position and demands a precise reply.`;
      case "excellent":
        return bestMoveSan && bestMoveSan !== san
          ? `Excellent move (${san}) keeping strong pressure, nearly matching ${bestMoveSan}.`
          : `Excellent move (${san}) preserving piece coordination and activity.`;
      case "good":
        return bestMoveSan && bestMoveSan !== san
          ? `Good move (${san}) keeping the position solid, though ${bestMoveSan} was slightly sharper.`
          : `Good move (${san}) keeping the balance under control.`;
      case "inaccuracy":
        if (evalAfter.mate !== null && evalBefore.mate === null) {
          return bestMoveSan
            ? `Inaccuracy (${san}) allows forced checkmate; ${bestMoveSan} avoided immediate mate.`
            : `Inaccuracy (${san}) walks into a forced checkmate.`;
        }
        if (tactical.missedCapturePiece && bestMoveSan) {
          return `Inaccuracy (${san}) misses capturing ${getPieceName(tactical.missedCapturePiece, "en")} with ${bestMoveSan}.`;
        }
        return bestMoveSan
          ? `Inaccuracy (${san}) drops ~${(cpLoss / 100).toFixed(1)} pawns; ${bestMoveSan} was stronger.`
          : `Inaccuracy (${san}) slightly eases the pressure.`;
      case "mistake":
        if (evalAfter.mate !== null && evalBefore.mate === null) {
          return bestMoveSan
            ? `Mistake (${san}) allows forced checkmate; ${bestMoveSan} avoided immediate mate.`
            : `Mistake (${san}) walks into a forced checkmate.`;
        }
        if (tactical.missedCapturePiece && bestMoveSan) {
          return `Mistake (${san}) overlooks winning ${getPieceName(tactical.missedCapturePiece, "en")}; ${bestMoveSan} was the key move.`;
        }
        return bestMoveSan
          ? `Mistake that weakens ${playerLabel}'s position; ${bestMoveSan} was much stronger.`
          : `Mistake with ${san} handing a clear advantage to the opponent.`;
      case "miss":
        if (opponentJustBlundered && bestMoveSan) {
          return `Missed win! Playing ${bestMoveSan} would have punished the opponent's error immediately.`;
        }
        return bestMoveSan
          ? `Missed golden opportunity! ${bestMoveSan} secured a winning advantage for ${playerLabel}.`
          : `Missed a critical chance to extend the advantage.`;
      case "blunder":
        if (evalAfter.mate !== null) {
          return bestMoveSan
            ? `Blunder (${san}) allows a forced checkmate! ${bestMoveSan} was required.`
            : `Blunder (${san}) walks into a forced checkmate.`;
        }
        return bestMoveSan
          ? `Blunder (${san}) swings the evaluation! ${bestMoveSan} was needed to avoid heavy material or tactical loss.`
          : `Blunder with ${san} lets the opponent take over the game.`;
    }
  }

  // Arabic ("ar")
  const playerLabel = color === "w" ? "الأبيض" : "الأسود";

  if (isCheckmate) {
    return `كش مات حاسمة بالنقلة ${san} تنهي المباراة بفوز ${playerLabel} فورًا.`;
  }

  if (evalAfter.mate !== null) {
    const mateForPlayer =
      (color === "w" && evalAfter.mate > 0) ||
      (color === "b" && evalAfter.mate < 0);
    if (mateForPlayer) {
      const mateAfterDist = Math.abs(evalAfter.mate);
      const mateBeforeDist =
        evalBefore.mate !== null &&
        ((color === "w" && evalBefore.mate > 0) ||
          (color === "b" && evalBefore.mate < 0))
          ? Math.abs(evalBefore.mate)
          : null;
      if (
        mateBeforeDist !== null &&
        mateAfterDist + 1 > mateBeforeDist &&
        bestMoveSan &&
        bestMoveSan !== san
      ) {
        const total = mateAfterDist + 1;
        const totalText = total === 2 ? "نقلتين" : `${total} نقلات`;
        const fasterText =
          mateBeforeDist === 1
            ? "مات في نقلة واحدة"
            : mateBeforeDist === 2
              ? "مات في نقلتين"
              : `مات في ${mateBeforeDist} نقلات`;
        return `النقلة ${san} تفرض كش مات في ${totalText}، لكن ${bestMoveSan} كانت أسرع (${fasterText}).`;
      }
      return `النقلة ${san} تفتح مسارًا إلى كش مات إجبارية خلال ${mateAfterDist} نقلات.`;
    }
    if (evalBefore.mate !== null && evalBefore.mate !== 0 && evalAfter.mate !== 0) {
      const beforePlayerMate = color === "w" ? evalBefore.mate : -evalBefore.mate;
      const afterPlayerMate = color === "w" ? evalAfter.mate : -evalAfter.mate;
      if (beforePlayerMate < 0 && afterPlayerMate < 0) {
        const beforeDist = Math.abs(beforePlayerMate);
        const afterDist = Math.abs(afterPlayerMate);
        if (beforeDist - afterDist > 0) {
          return bestMoveSan && bestMoveSan !== san
            ? `النقلة ${san} تُسرّع الكش مات ضدك (مات في ${afterDist})؛ كانت ${bestMoveSan} تُطيل المقاومة إلى مات في ${beforeDist}.`
            : `النقلة ${san} تُسرّع الكش مات ضدك (مات في ${afterDist} بدلًا من ${beforeDist}).`;
        }
        if (classification === "best") {
          return `النقلة ${san} هي أطول وأفضل دفاع متاح ضد الكش مات الإجباري في ${afterDist} نقلات.`;
        }
      }
    }
  }

  const missedMate =
    evalBefore.mate !== null &&
    ((color === "w" && evalBefore.mate > 0) ||
      (color === "b" && evalBefore.mate < 0)) &&
    evalAfter.mate === null;

  if (missedMate && bestMoveSan) {
    return `أضعت فرصة كش مات إجبارية! كانت النقلة ${bestMoveSan} تحسم المباراة مباشرة.`;
  }

  switch (classification) {
    case "brilliant":
      return tactical.isFork
        ? `نقلة مدهشة!! تضحية محسوبة بالنقلة ${san} تفرض هجومًا مزدوجًا وتفكك دفاع المنافس.`
        : `نقلة مدهشة!! تضحية محسوبة بالنقلة ${san} تنتزع المبادرة وتفكك دفاع الخصم.`;
    case "great":
      return tactical.isFork
        ? `نقلة رائعة (${san})! تشن هجومًا مزدوجًا وهي الخيار الوحيد للحفاظ على التفوق.`
        : `نقلة رائعة (${san})! كانت الخيار الوحيد تقريبًا للحفاظ على التفوق أو قلب الموقف.`;
    case "book":
      return openingName
        ? `نقلة كتاب ضمن ${openingName} (${san}) تطوّر القطع وفق المبادئ الافتتاحية.`
        : `نقلة افتتاحية نظرية (${san}) تساعد على انتشار القطع والسيطرة على الوسط.`;
    case "forced":
      return `نقلة إجبارية (${san})؛ وهي النقلة القانونية الوحيدة المتاحة في هذا الموقف.`;
    case "best":
      if (tactical.isFork) {
        return `أفضل نقلة (${san})؛ تصنع هجومًا مزدوجًا يضع قطع المنافس تحت ضغط مباشر.`;
      }
      if (tactical.isFreeCapture && tactical.capturedPiece) {
        return `أفضل نقلة (${san})؛ تلتقط ${getPieceName(tactical.capturedPiece, "ar")} دون مقابل وتضاعف تفوق ${playerLabel}.`;
      }
      if (tactical.isCastle) {
        return `أفضل نقلة: تبييت في التوقيت المثالي (${san}) يحمي الملك ويدخل القلعة في اللعب.`;
      }
      if (tactical.capturedPiece && PIECE_VALUES[tactical.capturedPiece] >= 3) {
        return `أفضل نقلة (${san})؛ تلتهم ${getPieceName(tactical.capturedPiece, "ar")} وتمنح ${playerLabel} تفوقًا ماديًا واضحًا.`;
      }
      return isCheck
        ? `أفضل نقلة (${san}) مع كش مباشر يُقيّد حركة ملك المنافس.`
        : `أفضل نقلة في الموقف (${san}) وتُبقي خطة ${playerLabel} بأعلى كفاءة.`;
    case "tricky":
      return tactical.isFork
        ? `نقلة مخادعة !? (${san}) — تنصب فخًا مزدوجًا خطيرًا وتفرض دفاعًا دقيقًا.`
        : `نقلة مخادعة !? (${san}) — تعقّد الموقف بحدة وتضع ضغطًا عمليًا كبيرًا على المنافس.`;
    case "excellent":
      return bestMoveSan && bestMoveSan !== san
        ? `نقلة ممتازة (${san}) تحافظ على الضغط القوي، وتنافس الخيار ${bestMoveSan} في الدقة.`
        : `نقلة ممتازة (${san}) تحافظ على قوة انتشار القطع.`;
    case "good":
      return bestMoveSan && bestMoveSan !== san
        ? `نقلة جيدة (${san}) تحافظ على تماسك الموقف، بينما تمنح ${bestMoveSan} أفضلية أدق قليلًا.`
        : `نقلة جيدة (${san}) تُبقي توازن الموقف تحت السيطرة.`;
    case "inaccuracy":
      if (evalAfter.mate !== null && evalBefore.mate === null) {
        return bestMoveSan
          ? `نقلة غير دقيقة (${san}) تسمح بكش مات إجبارية؛ كانت ${bestMoveSan} تتفادى المات الفورية.`
          : `نقلة غير دقيقة (${san}) تسمح بكش مات إجبارية.`;
      }
      if (tactical.missedCapturePiece && bestMoveSan) {
        return `نقلة غير دقيقة (${san}) تفوّت فرصة أسر ${getPieceName(tactical.missedCapturePiece, "ar")} بالنقلة ${bestMoveSan}.`;
      }
      return bestMoveSan
        ? `نقلة غير دقيقة (${san}) تفقد نحو ${(cpLoss / 100).toFixed(1)} بيدق؛ كان الأفضل ${bestMoveSan}.`
        : `نقلة غير دقيقة (${san}) تقلص من مبادرة ${playerLabel}.`;
    case "mistake":
      if (evalAfter.mate !== null && evalBefore.mate === null) {
        return bestMoveSan
          ? `خطأ (${san}) يسمح بكش مات إجبارية؛ كانت ${bestMoveSan} تتفادى المات الفورية.`
          : `خطأ (${san}) يسمح للمنافس بتنفيذ كش مات إجبارية.`;
      }
      if (tactical.missedCapturePiece && bestMoveSan) {
        return `خطأ تكتيكي (${san}) أهدر أسر ${getPieceName(tactical.missedCapturePiece, "ar")}؛ النقلة الحاسمة كانت ${bestMoveSan}.`;
      }
      return bestMoveSan
        ? `خطأ يضعف موقف ${playerLabel}؛ النقلة الأدق كانت ${bestMoveSan} للحفاظ على الخطة.`
        : `خطأ بالنقلة ${san} يمنح المنافس أفضلية واضحة.`;
    case "miss":
      if (opponentJustBlundered && bestMoveSan) {
        return `أضاعت فرصة استغلال خطأ المنافس! كانت النقلة ${bestMoveSan} تعاقبه فورًا وتمنح ${playerLabel} أفضلية حاسمة.`;
      }
      return bestMoveSan
        ? `أضاعت فرصة ذهبية! النقلة ${bestMoveSan} كانت تحسم الأفضلية لصالح ${playerLabel} مباشرة.`
        : `أضاعت فرصة حاسمة لتوسيع الفارق في الموقف.`;
    case "blunder":
      if (evalAfter.mate !== null) {
        return bestMoveSan
          ? `خطأ فادح (${san}) يفتح المجال لكش مات إجبارية! كان يجب لعب ${bestMoveSan}.`
          : `خطأ فادح (${san}) يسمح للمنافس بتنفيذ كش مات إجبارية.`;
      }
      return bestMoveSan
        ? `خطأ فادح (${san}) يقلب تقييم المباراة! كان يجب لعب ${bestMoveSan} لتفادي الخسارة التكتيكية.`
        : `خطأ فادح بالنقلة ${san} يسمح للمنافس بحسم الموقف.`;
  }
}

export function getLocalizedMoveExplanation(
  move: AnalyzedMove,
  lang: AppLanguage,
  openingName?: string
): string {
  const afterBoard = new Chess(move.fenAfter);
  const whiteWinBefore = evalToWinProbability(move.evalBefore);
  const whiteWinAfter = evalToWinProbability(move.evalAfter);
  const winBefore = move.color === "w" ? whiteWinBefore : 100 - whiteWinBefore;
  const winAfter = move.color === "w" ? whiteWinAfter : 100 - whiteWinAfter;
  const tactical = detectTacticalContext({
    fenBefore: move.fenBefore,
    fenAfter: move.fenAfter,
    from: move.from,
    to: move.to,
    san: move.san,
    color: move.color,
    bestMoveUci: move.bestMoveUci,
    bestMoveSan: move.bestMoveSan,
    winBefore,
    winAfter,
    language: lang,
  });

  return buildMoveExplanation({
    classification: move.classification,
    san: move.san,
    bestMoveSan: move.bestMoveSan,
    cpLoss: move.cpLoss,
    evalBefore: move.evalBefore,
    evalAfter: move.evalAfter,
    color: move.color,
    isCheckmate: afterBoard.isCheckmate(),
    isCheck: afterBoard.isCheck(),
    opponentJustBlundered: false,
    openingName,
    tactical,
    language: lang,
  });
}

export function getLocalizedTacticalTag(
  move: AnalyzedMove,
  lang: AppLanguage
): string | undefined {
  const whiteWinBefore = evalToWinProbability(move.evalBefore);
  const whiteWinAfter = evalToWinProbability(move.evalAfter);
  const winBefore = move.color === "w" ? whiteWinBefore : 100 - whiteWinBefore;
  const winAfter = move.color === "w" ? whiteWinAfter : 100 - whiteWinAfter;
  return detectTacticalContext({
    fenBefore: move.fenBefore,
    fenAfter: move.fenAfter,
    from: move.from,
    to: move.to,
    san: move.san,
    color: move.color,
    bestMoveUci: move.bestMoveUci,
    bestMoveSan: move.bestMoveSan,
    winBefore,
    winAfter,
    language: lang,
  }).tacticalTagAr;
}

export function getLocalizedCoachVerdict(
  review: GameReviewResult,
  lang: AppLanguage
): string {
  const whiteAcc = review.white.accuracy;
  const blackAcc = review.black.accuracy;
  const firstTurningPly = review.criticalPlies[0];
  const firstTurningMove = firstTurningPly
    ? review.moves.find((m) => m.ply === firstTurningPly) ?? null
    : null;

  if (lang === "fr") {
    if (whiteAcc >= 88 && blackAcc >= 88) {
      return `Partie de haut niveau des deux côtés avec ${whiteAcc}% de précision pour les Blancs et ${blackAcc}% pour les Noirs.`;
    }
    if (review.result === "1-0") {
      return firstTurningMove
        ? `Les Blancs l'emportent avec ${whiteAcc}% de précision ; le coup ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} fut le tournant majeur.`
        : `Les Blancs ont contrôlé la partie et gagné avec ${whiteAcc}% de précision.`;
    }
    if (review.result === "0-1") {
      return firstTurningMove
        ? `Les Noirs s'imposent avec ${blackAcc}% de précision ; ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} a fait basculer la partie.`
        : `Les Noirs ont concrétisé leurs chances et gagné avec ${blackAcc}% de précision.`;
    }
    return `Partie équilibrée conclue par la nulle (${whiteAcc}% pour les Blancs contre ${blackAcc}% pour les Noirs).`;
  }

  if (lang === "en") {
    if (whiteAcc >= 88 && blackAcc >= 88) {
      return `High-accuracy battle from both sides: White scored ${whiteAcc}% and Black scored ${blackAcc}%.`;
    }
    if (review.result === "1-0") {
      return firstTurningMove
        ? `White claimed victory at ${whiteAcc}% accuracy, with ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} marking the decisive turning point.`
        : `White controlled the game and converted the win at ${whiteAcc}% accuracy.`;
    }
    if (review.result === "0-1") {
      return firstTurningMove
        ? `Black prevailed at ${blackAcc}% accuracy, with ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} turning the tide.`
        : `Black capitalized on the chances and won at ${blackAcc}% accuracy.`;
    }
    return `Balanced contest ending in a draw (${whiteAcc}% accuracy for White vs ${blackAcc}% for Black).`;
  }

  if (whiteAcc >= 88 && blackAcc >= 88) {
    return `مباراة رفيعة المستوى من الطرفين بدقة ${whiteAcc}% للأبيض و${blackAcc}% للأسود.`;
  }
  if (review.result === "1-0") {
    return firstTurningMove
      ? `حسم الأبيض المواجهة بدقة ${whiteAcc}%، وكانت النقلة ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} أبرز محطة تحوّل.`
      : `سيطر الأبيض على مجريات اللعب وحقّق الفوز بدقة ${whiteAcc}%.`;
  }
  if (review.result === "0-1") {
    return firstTurningMove
      ? `تفوّق الأسود بدقة ${blackAcc}%، وشكلت النقلة ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} منعطف المباراة.`
      : `نجح الأسود في استثمار الفرص وحقق الفوز بدقة ${blackAcc}%.`;
  }
  return `مواجهة متوازنة انتهت بالتعادل بدقة ${whiteAcc}% للأبيض مقابل ${blackAcc}% للأسود.`;
}

export function supportsMultiThreadedStockfish(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof SharedArrayBuffer !== "undefined" &&
    Boolean(window.crossOriginIsolated)
  );
}

export interface BotEngineOptions {
  skillLevel?: number;
  limitStrength?: boolean;
  uciElo?: number;
  maxMovetimeMs?: number;
}

export class StockfishWorkerEngine {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private multiThreaded = false;
  private isSearching = false;
  private lastMultiPv: number | null = null;
  private lastSkillLevel: number | null = null;
  private lastLimitStrength: boolean | null = null;
  private lastUciElo: number | null = null;
  private runtimeErrorHandler: ((err: Error) => void) | null = null;
  private bestMoveWaiters: Array<() => void> = [];
  private bootTimeoutMs: number;
  private ready = false;
  private readyListeners = new Set<(ready: boolean) => void>();

  constructor(options: { bootTimeoutMs?: number } = {}) {
    this.bootTimeoutMs = options.bootTimeoutMs ?? 45000;
  }

  get isMultiThreaded(): boolean {
    return this.multiThreaded;
  }

  get isReady(): boolean {
    return this.ready;
  }

  subscribeReady(listener: (ready: boolean) => void): () => void {
    this.readyListeners.add(listener);
    listener(this.ready);
    return () => {
      this.readyListeners.delete(listener);
    };
  }

  private setReadyState(next: boolean): void {
    if (this.ready === next) return;
    this.ready = next;
    for (const cb of Array.from(this.readyListeners)) {
      cb(next);
    }
  }

  private notifyBestMoveWaiters(): void {
    const waiters = this.bestMoveWaiters.splice(0, this.bestMoveWaiters.length);
    for (const resolve of waiters) resolve();
  }

  private resetWorker(): void {
    const w = this.worker;
    this.worker = null;
    this.readyPromise = null;
    this.isSearching = false;
    this.lastMultiPv = null;
    this.lastSkillLevel = null;
    this.lastLimitStrength = null;
    this.lastUciElo = null;
    this.runtimeErrorHandler = null;
    this.setReadyState(false);
    this.notifyBestMoveWaiters();
    if (w) {
      try {
        w.terminate();
      } catch {
        // ignore terminate error
      }
    }
  }

  private async stopAndWait(worker: Worker, waitMs = 2500): Promise<boolean> {
    if (!this.isSearching) return true;

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const idx = this.bestMoveWaiters.indexOf(onBestMove);
        if (idx >= 0) this.bestMoveWaiters.splice(idx, 1);
        resolve(ok);
      };

      const onBestMove = () => done(true);
      this.bestMoveWaiters.push(onBestMove);

      const timer = setTimeout(() => done(false), waitMs);

      try {
        worker.postMessage("stop");
      } catch {
        done(false);
      }
    });
  }

  private bootWorker(
    scriptPath: string,
    enableThreads: boolean,
    bootTimeoutMs = this.bootTimeoutMs
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      try {
        const worker = new Worker(scriptPath);
        this.worker = worker;
        this.multiThreaded = enableThreads;
        this.isSearching = false;
        this.lastMultiPv = null;
        this.lastSkillLevel = null;
        this.lastLimitStrength = null;
        this.lastUciElo = null;

        let gotUciOk = false;

        const cleanupInit = () => {
          clearTimeout(timeout);
          worker.removeEventListener("message", onInitMessage);
          worker.removeEventListener("error", onInitError);
          worker.removeEventListener("messageerror", onInitMessageError);
        };

        const failInit = (err: Error) => {
          if (settled) return;
          settled = true;
          cleanupInit();
          if (this.worker === worker) {
            this.resetWorker();
          } else {
            try {
              worker.terminate();
            } catch {
              // ignore
            }
          }
          reject(err);
        };

        const timeout = setTimeout(() => {
          const timeoutErr = new Error(
            "تجاوز محرك Stockfish مهلة التهيئة. تحقق من اتصال الشبكة ثم أعد المحاولة."
          );
          console.warn("[StockfishWorkerEngine] Init timeout:", {
            scriptPath,
            gotUciOk,
            bootTimeoutMs,
          });
          failInit(timeoutErr);
        }, bootTimeoutMs);

        const attachPersistentListeners = () => {
          worker.addEventListener("message", (event: MessageEvent<string>) => {
            const line = String(event.data || "").trim();
            if (line.startsWith("bestmove ")) {
              this.isSearching = false;
              this.notifyBestMoveWaiters();
            }
          });
          worker.addEventListener("error", (event: ErrorEvent) => {
            const detail =
              event?.message ||
              (event?.error instanceof Error ? event.error.message : "") ||
              "Unknown worker error";
            console.error("[StockfishWorkerEngine] Runtime worker error:", {
              scriptPath,
              detail,
            });
            const cb = this.runtimeErrorHandler;
            if (this.worker === worker) {
              this.resetWorker();
            }
            cb?.(
              new Error(
                `حدث خطأ داخلي في عامل محرك Stockfish 18 (${detail}).`
              )
            );
          });
          worker.addEventListener("messageerror", () => {
            const cb = this.runtimeErrorHandler;
            if (this.worker === worker) {
              this.resetWorker();
            }
            cb?.(
              new Error("حدث خطأ في قناة اتصال محرك Stockfish 18 داخل المتصفح.")
            );
          });
        };

        const onInitMessage = (event: MessageEvent<string>) => {
          const line = String(event.data || "").trim();
          if (line === "uciok") {
            gotUciOk = true;
            try {
              worker.postMessage("setoption name Hash value 32");
              if (enableThreads) {
                const threads = Math.min(
                  4,
                  Math.max(2, navigator?.hardwareConcurrency || 2)
                );
                worker.postMessage(`setoption name Threads value ${threads}`);
              }
            } catch (optErr) {
              console.error("[StockfishWorkerEngine] Option setup warning:", optErr);
            }
            worker.postMessage("isready");
          } else if (line === "readyok" && gotUciOk) {
            if (settled) return;
            settled = true;
            cleanupInit();
            attachPersistentListeners();
            this.setReadyState(true);
            resolve();
          }
        };

        const onInitError = (event: ErrorEvent) => {
          const detail =
            event?.message ||
            (event?.error instanceof Error ? event.error.message : "") ||
            "Unknown worker error";
          console.warn("[StockfishWorkerEngine] Worker error:", {
            scriptPath,
            message: event?.message,
            filename: event?.filename,
            lineno: event?.lineno,
            colno: event?.colno,
            error: event?.error,
          });
          failInit(
            new Error(
              `تعذّر تشغيل عامل محرك Stockfish 18 داخل المتصفح (${detail}).`
            )
          );
        };

        const onInitMessageError = (event: MessageEvent) => {
          console.warn("[StockfishWorkerEngine] Worker messageerror:", {
            scriptPath,
            event,
          });
          failInit(
            new Error("حدث خطأ في قناة اتصال محرك Stockfish 18 داخل المتصفح.")
          );
        };

        worker.addEventListener("message", onInitMessage);
        worker.addEventListener("error", onInitError);
        worker.addEventListener("messageerror", onInitMessageError);

        worker.postMessage("uci");
      } catch (err) {
        console.warn("[StockfishWorkerEngine] Sync Worker creation failed:", {
          scriptPath,
          err,
        });
        const detail = err instanceof Error ? err.message : String(err);
        reject(
          new Error(
            `تعذّر إنشاء عامل محرك Stockfish 18 في هذا المتصفح (${detail}).`
          )
        );
      }
    });
  }

  async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = (async () => {
      if (supportsMultiThreadedStockfish()) {
        try {
          await this.bootWorker(
            "/stockfish/stockfish-18-lite.js",
            true,
            Math.min(this.bootTimeoutMs, 20000)
          );
          return;
        } catch (mtErr) {
          console.warn(
            "[StockfishWorkerEngine] Multi-threaded boot failed, falling back to single-threaded WASM:",
            mtErr
          );
        }
      }

      try {
        await this.bootWorker(
          "/stockfish/stockfish-18-lite-single.js",
          false,
          this.bootTimeoutMs
        );
        return;
      } catch (wasmErr) {
        console.warn(
          "[StockfishWorkerEngine] Single-threaded WASM boot failed, falling back to asm.js:",
          wasmErr
        );
      }

      try {
        await this.bootWorker(
          "/stockfish/stockfish-18-asm.js",
          false,
          this.bootTimeoutMs
        );
      } catch (asmErr) {
        console.error(
          "[StockfishWorkerEngine] All engine backends failed:",
          asmErr
        );
        this.readyPromise = null;
        throw asmErr;
      }
    })();

    return this.readyPromise;
  }

  evaluatePosition(
    fen: string,
    depth = 12,
    multiPv = 2,
    timeoutMs = 15000,
    signal?: AbortSignal,
    botOptions?: BotEngineOptions,
    onProgress?: (partial: PositionEvalResult) => void
  ): Promise<PositionEvalResult> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }

    return new Promise<PositionEvalResult>((resolve, reject) => {
      let started = false;
      let settled = false;

      const onQueuedAbort = () => {
        if (started || settled) return;
        settled = true;
        reject(new DOMException("Aborted", "AbortError"));
      };

      signal?.addEventListener("abort", onQueuedAbort, { once: true });

      const task = this.queue.then(async () => {
        signal?.removeEventListener("abort", onQueuedAbort);
        if (settled || signal?.aborted) {
          if (!settled) {
            settled = true;
            reject(new DOMException("Aborted", "AbortError"));
          }
          return;
        }
        started = true;
        try {
          const result = await this.runEvaluation(
            fen,
            depth,
            multiPv,
            timeoutMs,
            signal,
            botOptions,
            onProgress
          );
          if (!settled) {
            settled = true;
            resolve(result);
          }
        } catch (err) {
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      });

      this.queue = task.catch(() => undefined);
    });
  }

  private async runEvaluation(
    fen: string,
    depth: number,
    multiPv: number,
    timeoutMs: number,
    signal?: AbortSignal,
    botOptions?: BotEngineOptions,
    onProgress?: (partial: PositionEvalResult) => void
  ): Promise<PositionEvalResult> {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      const boardCheck = new Chess(fen);
      if (boardCheck.isCheckmate()) {
        const winnerSign = boardCheck.turn() === "w" ? -1 : 1;
        return {
          evalScore: { cp: winnerSign * 10000, mate: winnerSign * 1 },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        };
      }
      if (boardCheck.isDraw()) {
        return {
          evalScore: { cp: 0, mate: null },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        };
      }
    } catch {
      // let Stockfish handle or fail gracefully if invalid FEN
    }

    await this.init();
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    let worker = this.worker;
    if (!worker) {
      throw new Error("عامل محرك Stockfish غير متاح حاليًا.");
    }

    // Ensure no search is unwinding before ever sending setoption / position fen
    if (this.isSearching) {
      const stoppedCleanly = await this.stopAndWait(worker, 2500);
      if (!stoppedCleanly) {
        this.resetWorker();
        await this.init();
        worker = this.worker;
        if (!worker) {
          throw new Error("عامل محرك Stockfish غير متاح حاليًا.");
        }
      }
    }

    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const activeWorker = worker;
    const turn = fen.split(" ")[1] === "b" ? "b" : "w";
    const searchBudgetMs =
      botOptions?.maxMovetimeMs !== undefined
        ? Math.max(250, Math.min(timeoutMs - 500, botOptions.maxMovetimeMs))
        : Math.max(2500, timeoutMs - 2000);

    return new Promise<PositionEvalResult>((resolve, reject) => {
      interface PendingEngineLine {
        multipv: number;
        evalScore: EvalScore;
        pvUci: string[];
        pvKey: string;
        pvSan: string[] | null;
        depth: number;
      }

      const linesMap = new Map<number, PendingEngineLine>();
      let bestMoveUci: string | null = null;
      let finished = false;
      let stopping = false;

      const buildResult = (): PositionEvalResult => {
        const sortedPending = Array.from(linesMap.values()).sort(
          (a, b) => a.multipv - b.multipv
        );
        const sortedLines: EngineLine[] = sortedPending.map((entry) => {
          if (entry.pvSan === null) {
            entry.pvSan = entry.pvUci.length > 0 ? uciLineToSan(fen, entry.pvUci) : [];
          }
          return {
            multipv: entry.multipv,
            evalScore: entry.evalScore,
            pvUci: entry.pvUci,
            pvSan: entry.pvSan,
            depth: entry.depth,
          };
        });
        const top = sortedLines[0];
        const fallbackBest = bestMoveUci ?? top?.pvUci[0] ?? null;
        return {
          evalScore: top?.evalScore ?? { cp: 0, mate: null },
          bestMoveUci: fallbackBest,
          bestMoveSan: fallbackBest
            ? top && top.pvUci[0] === fallbackBest && top.pvSan[0]
              ? top.pvSan[0]
              : uciLineToSan(fen, [fallbackBest])[0] ?? null
            : null,
          lines: sortedLines,
        };
      };

      const cleanup = () => {
        clearTimeout(timeout);
        activeWorker.removeEventListener("message", onMessage);
        signal?.removeEventListener("abort", onAbort);
        if (this.runtimeErrorHandler === onRuntimeErr) {
          this.runtimeErrorHandler = null;
        }
      };

      const onRuntimeErr = (err: Error) => {
        if (finished) return;
        finished = true;
        cleanup();
        reject(err);
      };

      const requestStopAndFinalize = (aborted: boolean) => {
        if (finished || stopping) return;
        stopping = true;
        clearTimeout(timeout);

        const finalize = () => {
          if (finished) return;
          finished = true;
          cleanup();
          if (aborted) {
            reject(new DOMException("Aborted", "AbortError"));
          } else {
            resolve(buildResult());
          }
        };

        this.stopAndWait(activeWorker, 2500).then((stoppedCleanly) => {
          if (!stoppedCleanly && this.worker === activeWorker) {
            this.resetWorker();
          }
          finalize();
        });
      };

      const onAbort = () => {
        requestStopAndFinalize(true);
      };

      const timeout = setTimeout(() => {
        requestStopAndFinalize(false);
      }, timeoutMs);

      const onMessage = (event: MessageEvent<string>) => {
        const line = String(event.data || "").trim();
        if (!line) return;

        if (line.startsWith("info ") && line.includes(" score ")) {
          const depthMatch = line.match(/\bdepth (\d+)/);
          const pvIdxMatch = line.match(/\bmultipv (\d+)/);
          const pvMatch = line.match(/\bpv (.+)$/);

          const pvIdx = pvIdxMatch ? Number(pvIdxMatch[1]) : 1;
          const infoDepth = depthMatch ? Number(depthMatch[1]) : depth;

          const evalScore: EvalScore = parseUciEvalScore(line, turn) ?? {
            cp: 0,
            mate: null,
          };

          const pvUci = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
          const pvKey = pvUci.join(" ");
          const prev = linesMap.get(pvIdx);
          const depthIncreased = !prev || infoDepth > prev.depth;

          let pvSan: string[] | null;
          if (prev && prev.pvKey === pvKey && prev.pvSan !== null) {
            pvSan = prev.pvSan;
          } else if (depthIncreased) {
            pvSan = pvUci.length > 0 ? uciLineToSan(fen, pvUci) : [];
          } else {
            // Defer SAN conversion until depth increases, onProgress emits, or search finalizes
            pvSan = null;
          }

          linesMap.set(pvIdx, {
            multipv: pvIdx,
            evalScore,
            pvUci,
            pvKey,
            pvSan,
            depth: infoDepth,
          });
          if (
            onProgress &&
            infoDepth >= 4 &&
            depthIncreased &&
            !stopping &&
            !finished
          ) {
            onProgress(buildResult());
          }
        } else if (line.startsWith("bestmove ")) {
          this.isSearching = false;
          const parts = line.split(/\s+/);
          bestMoveUci = parts[1] && parts[1] !== "(none)" ? parts[1] : null;
          if (!stopping && !finished) {
            finished = true;
            cleanup();
            resolve(buildResult());
          }
        }
      };

      this.runtimeErrorHandler = onRuntimeErr;
      signal?.addEventListener("abort", onAbort, { once: true });

      try {
        activeWorker.addEventListener("message", onMessage);
        const desiredLimit = Boolean(botOptions?.limitStrength);
        const desiredSkill =
          typeof botOptions?.skillLevel === "number"
            ? Math.max(0, Math.min(20, Math.round(botOptions.skillLevel)))
            : 20;
        if (this.lastLimitStrength !== desiredLimit) {
          activeWorker.postMessage(
            `setoption name UCI_LimitStrength value ${desiredLimit ? "true" : "false"}`
          );
          this.lastLimitStrength = desiredLimit;
        }
        if (desiredLimit && typeof botOptions?.uciElo === "number") {
          const clampedElo = Math.max(
            1320,
            Math.min(3190, Math.round(botOptions.uciElo))
          );
          if (this.lastUciElo !== clampedElo) {
            activeWorker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
            this.lastUciElo = clampedElo;
          }
        }
        if (this.lastSkillLevel !== desiredSkill) {
          activeWorker.postMessage(
            `setoption name Skill Level value ${desiredSkill}`
          );
          this.lastSkillLevel = desiredSkill;
        }
        if (this.lastMultiPv !== multiPv) {
          activeWorker.postMessage(`setoption name MultiPV value ${multiPv}`);
          this.lastMultiPv = multiPv;
        }
        activeWorker.postMessage(`position fen ${fen}`);
        this.isSearching = true;
        activeWorker.postMessage(
          `go depth ${depth} movetime ${searchBudgetMs}`
        );
      } catch (err) {
        this.isSearching = false;
        finished = true;
        cleanup();
        reject(err);
      }
    });
  }

  terminate(): void {
    this.resetWorker();
  }
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    tricky: 0,
    excellent: 0,
    good: 0,
    book: 0,
    forced: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

export function computeCaps2Accuracy(
  entries: Array<{
    acc: number;
    winBefore: number;
    classification?: MoveClassification;
  }>,
  harmonicShare = 0.5
): number {
  if (entries.length === 0) return 0;
  let weightedSum = 0;
  let harmonicDenom = 0;
  let totalWeight = 0;

  for (const { acc, winBefore, classification } of entries) {
    if (classification === "book" || classification === "forced") continue;
    let w = 1.0;
    if (winBefore >= 25 && winBefore <= 75) {
      w = 1.5;
    } else if (winBefore > 90 || winBefore < 10) {
      w = 0.5;
    }
    const clampedAcc = Math.max(0, Math.min(100, acc));
    const safeHarmonicAcc = Math.max(4, clampedAcc);
    weightedSum += clampedAcc * w;
    harmonicDenom += w / safeHarmonicAcc;
    totalWeight += w;
  }

  if (totalWeight === 0 || harmonicDenom === 0) return 0;
  const weightedMean = weightedSum / totalWeight;
  const harmonicMean = totalWeight / harmonicDenom;
  const share = Math.max(0, Math.min(1, harmonicShare));
  const finalAcc = (1 - share) * weightedMean + share * harmonicMean;
  return Math.round(finalAcc * 10) / 10;
}

const EXPECTED_ACCURACY_BANDS: ReadonlyArray<readonly [number, number]> = [
  [800, 62],
  [1200, 72],
  [1600, 78],
  [2000, 84],
  [2400, 90],
];

export function expectedAccuracyForElo(opponentElo: number): number {
  if (opponentElo <= EXPECTED_ACCURACY_BANDS[0][0]) {
    return EXPECTED_ACCURACY_BANDS[0][1];
  }
  const last = EXPECTED_ACCURACY_BANDS[EXPECTED_ACCURACY_BANDS.length - 1];
  if (opponentElo >= last[0]) {
    return last[1];
  }
  for (let i = 0; i < EXPECTED_ACCURACY_BANDS.length - 1; i++) {
    const [e1, a1] = EXPECTED_ACCURACY_BANDS[i];
    const [e2, a2] = EXPECTED_ACCURACY_BANDS[i + 1];
    if (opponentElo >= e1 && opponentElo <= e2) {
      const t = (opponentElo - e1) / (e2 - e1);
      return a1 + t * (a2 - a1);
    }
  }
  return 78;
}

export function estimateGamePerformanceElo(
  weightedAccuracy: number,
  acpl: number,
  opponentElo?: number | null
): number {
  const clampedAcc = Math.max(0, Math.min(100, weightedAccuracy));
  const clampedAcpl = Math.max(0, Math.min(500, acpl));
  const eloFromAcc = 100 + Math.pow(clampedAcc / 100, 2.35) * 2900;
  const eloFromAcpl = Math.max(100, 2850 - clampedAcpl * 13);
  let blended = 0.65 * eloFromAcc + 0.35 * eloFromAcpl;

  if (
    typeof opponentElo === "number" &&
    Number.isFinite(opponentElo) &&
    opponentElo >= 400
  ) {
    const expectedAcc = expectedAccuracyForElo(opponentElo);
    const oppAnchored = opponentElo + (clampedAcc - expectedAcc) * 18;
    blended = 0.65 * blended + 0.35 * oppAnchored;
  }

  return Math.max(200, Math.min(3300, Math.round(blended / 10) * 10));
}

const avgOrNull = (arr: number[]): number | null =>
  arr.length === 0
    ? null
    : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

let sharedStockfishEngine: StockfishWorkerEngine | null = null;

export function getSharedStockfishEngine(): StockfishWorkerEngine {
  if (!sharedStockfishEngine) {
    sharedStockfishEngine = new StockfishWorkerEngine();
  }
  return sharedStockfishEngine;
}

export interface SingleMoveClassifyInput {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  beforeRes: PositionEvalResult;
  afterRes: PositionEvalResult;
  isForced?: boolean;
  inOpeningBook?: boolean;
  openingName?: string;
  opponentJustBlundered?: boolean;
  prevMove?: { to: string; wasCapture: boolean } | null;
  deepened?: boolean;
  language?: AppLanguage;
}

export interface ClassifiedMoveOutcome {
  analyzedMove: AnalyzedMove;
  playerWinBefore: number;
  playerWinAfter: number;
  winDrop: number;
  moveAcc: number;
  acplLoss: number;
  phaseKey: keyof PhaseAccuracy;
}

export function classifySingleMoveFromEvals(
  input: SingleMoveClassifyInput
): ClassifiedMoveOutcome {
  const {
    ply,
    moveNumber,
    color,
    san,
    uci,
    from,
    to,
    fenBefore,
    fenAfter,
    beforeRes,
    afterRes,
    inOpeningBook = false,
    openingName,
    opponentJustBlundered = false,
    prevMove = null,
    deepened = false,
    language = "en",
  } = input;

  const isForced =
    typeof input.isForced === "boolean"
      ? input.isForced
      : new Chess(fenBefore).moves().length === 1;

  const evalBefore = beforeRes.evalScore;
  const evalAfter = afterRes.evalScore;

  const whiteWinBefore = evalToWinProbability(evalBefore);
  const whiteWinAfter = evalToWinProbability(evalAfter);

  const playerWinBefore = color === "w" ? whiteWinBefore : 100 - whiteWinBefore;
  const playerWinAfter = color === "w" ? whiteWinAfter : 100 - whiteWinAfter;

  const cpFromPlayerBefore = color === "w" ? evalBefore.cp : -evalBefore.cp;
  const cpFromPlayerAfter = color === "w" ? evalAfter.cp : -evalAfter.cp;
  const cpLoss = isForced
    ? 0
    : Math.max(0, cpFromPlayerBefore - cpFromPlayerAfter);

  const boardAfter = new Chess(fenAfter);
  const isCheckmate = boardAfter.isCheckmate();
  const isCheck = boardAfter.isCheck();

  const secondLine = beforeRes.lines[1] ?? null;
  const isSacrifice = isForced
    ? false
    : detectPieceSacrifice({
        fenBefore,
        fenAfter,
        from,
        to,
        color,
        prevMove,
      });

  const missedForcedMate =
    !isForced &&
    evalBefore.mate !== null &&
    ((color === "w" && evalBefore.mate > 0) ||
      (color === "b" && evalBefore.mate < 0)) &&
    evalAfter.mate === null;

  const opponentReplyGap = (() => {
    if (afterRes.lines.length < 2) return null;
    const oppColor: "w" | "b" = color === "w" ? "b" : "w";
    const w1 = evalToWinProbability(afterRes.lines[0].evalScore);
    const w2 = evalToWinProbability(afterRes.lines[1].evalScore);
    const oppW1 = oppColor === "w" ? w1 : 100 - w1;
    const oppW2 = oppColor === "w" ? w2 : 100 - w2;
    return Math.max(0, oppW1 - oppW2);
  })();

  const tactical = detectTacticalContext({
    fenBefore,
    fenAfter,
    from,
    to,
    san,
    color,
    bestMoveUci: beforeRes.bestMoveUci,
    bestMoveSan: beforeRes.bestMoveSan,
    winBefore: playerWinBefore,
    winAfter: playerWinAfter,
    language,
  });

  const bestMoveIsCheckmate = (() => {
    if (!beforeRes.bestMoveUci || beforeRes.bestMoveUci.length < 4) return false;
    try {
      const probe = new Chess(fenBefore);
      const moved = probe.move({
        from: beforeRes.bestMoveUci.slice(0, 2) as Square,
        to: beforeRes.bestMoveUci.slice(2, 4) as Square,
        promotion: beforeRes.bestMoveUci[4] as PieceSymbol | undefined,
      });
      return Boolean(moved && probe.isCheckmate());
    } catch {
      return false;
    }
  })();

  const classification = classifyMove({
    ply,
    inOpeningBook,
    playedUci: uci,
    bestMoveUci: beforeRes.bestMoveUci,
    winBefore: playerWinBefore,
    winAfter: playerWinAfter,
    cpLoss,
    evalAfter,
    evalBefore,
    bestMoveIsCheckmate,
    color,
    missedForcedMate,
    opponentJustBlundered,
    isCheckmate,
    isForced,
    secondLine,
    isSacrifice,
    opponentReplyGap,
    isSharpTactical: tactical.isFork || isCheck,
  });

  const isEngineTop =
    Boolean(beforeRes.bestMoveUci) && uci === beforeRes.bestMoveUci;
  const winDrop = isForced ? 0 : Math.max(0, playerWinBefore - playerWinAfter);
  const moveAcc =
    isForced || classification === "book" || isEngineTop || winDrop <= 0.3
      ? 100
      : Math.max(
          0,
          Math.min(100, 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669)
        );

  const remainingMat = getRemainingNonKingMaterial(fenBefore);
  const phaseKey: keyof PhaseAccuracy =
    remainingMat <= 24
      ? "endgame"
      : ply <= 16
        ? "opening"
        : "middlegame";

  const playerHadForcedMate =
    evalBefore.mate !== null &&
    ((color === "w" && evalBefore.mate > 0) ||
      (color === "b" && evalBefore.mate < 0));
  const playerHasForcedMate =
    evalAfter.mate !== null &&
    ((color === "w" && evalAfter.mate > 0) ||
      (color === "b" && evalAfter.mate < 0));
  const alreadyCompletelyWinning =
    isForced ||
    (playerWinBefore >= 96 && playerWinAfter >= 96) ||
    (playerHadForcedMate && playerHasForcedMate);
  const acplLoss = alreadyCompletelyWinning ? 0 : Math.min(500, cpLoss);

  const explanationAr = buildMoveExplanation({
    classification,
    san,
    bestMoveSan: beforeRes.bestMoveSan,
    cpLoss,
    evalBefore,
    evalAfter,
    color,
    isCheckmate,
    isCheck,
    opponentJustBlundered,
    openingName,
    tactical,
    language,
  });

  const analyzedMove: AnalyzedMove = {
    ply,
    moveNumber,
    color,
    san,
    uci,
    from,
    to,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    bestMoveUci: beforeRes.bestMoveUci,
    bestMoveSan: beforeRes.bestMoveSan,
    bestReplyUci: afterRes.bestMoveUci,
    bestReplySan: afterRes.bestMoveSan,
    pvSan: beforeRes.lines[0]?.pvSan ?? [],
    pvUci: beforeRes.lines[0]?.pvUci ?? [],
    replyPvSan: afterRes.lines[0]?.pvSan ?? [],
    replyPvUci: afterRes.lines[0]?.pvUci ?? [],
    cpLoss,
    classification,
    deepened,
    tacticalTagAr: tactical.tacticalTagAr,
    explanationAr,
  };

  return {
    analyzedMove,
    playerWinBefore,
    playerWinAfter,
    winDrop,
    moveAcc,
    acplLoss,
    phaseKey,
  };
}

async function evaluateOrShortCircuitPosition(
  engine: StockfishWorkerEngine,
  fen: string,
  depth: number,
  multiPv: number,
  signal?: AbortSignal
): Promise<PositionEvalResult> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  const board = new Chess(fen);
  if (board.isCheckmate()) {
    const winnerSign = board.turn() === "w" ? -1 : 1;
    return {
      evalScore: { cp: winnerSign * 10000, mate: winnerSign * 1 },
      bestMoveUci: null,
      bestMoveSan: null,
      lines: [],
    };
  }
  if (board.isDraw()) {
    return {
      evalScore: { cp: 0, mate: null },
      bestMoveUci: null,
      bestMoveSan: null,
      lines: [],
    };
  }
  return engine.evaluatePosition(fen, depth, multiPv, 15000, signal);
}

export interface EvaluateBranchMoveParams {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  cachedBeforeRes?: PositionEvalResult | null;
  cachedAfterRes?: PositionEvalResult | null;
  prevMove?: { to: string; wasCapture: boolean } | null;
  opponentJustBlundered?: boolean;
  depth?: number;
  language?: AppLanguage;
  signal?: AbortSignal;
}

export async function evaluateBranchMoveWithEngine(
  engine: StockfishWorkerEngine,
  params: EvaluateBranchMoveParams
): Promise<{
  analyzedMove: AnalyzedMove;
  beforeRes: PositionEvalResult;
  afterRes: PositionEvalResult;
}> {
  const depth = params.depth ?? 10;
  const boardBefore = new Chess(params.fenBefore);
  const legalBefore = boardBefore.moves({ verbose: true });
  const isForced = legalBefore.length === 1;

  const afterRes =
    params.cachedAfterRes ??
    (await evaluateOrShortCircuitPosition(
      engine,
      params.fenAfter,
      depth,
      3,
      params.signal
    ));

  let beforeRes: PositionEvalResult;
  if (isForced) {
    const onlyMove = legalBefore[0];
    beforeRes = {
      evalScore: afterRes.evalScore,
      bestMoveUci: onlyMove.lan,
      bestMoveSan: onlyMove.san,
      lines: [
        {
          multipv: 1,
          evalScore: afterRes.evalScore,
          pvUci: [onlyMove.lan],
          pvSan: [onlyMove.san],
          depth: 1,
        },
      ],
    };
  } else {
    beforeRes =
      params.cachedBeforeRes ??
      (await evaluateOrShortCircuitPosition(
        engine,
        params.fenBefore,
        depth,
        3,
        params.signal
      ));
  }

  const { analyzedMove } = classifySingleMoveFromEvals({
    ply: params.ply,
    moveNumber: params.moveNumber,
    color: params.color,
    san: params.san,
    uci: params.uci,
    from: params.from,
    to: params.to,
    fenBefore: params.fenBefore,
    fenAfter: params.fenAfter,
    beforeRes,
    afterRes,
    isForced,
    inOpeningBook: false,
    opponentJustBlundered: params.opponentJustBlundered ?? false,
    prevMove: params.prevMove ?? null,
    deepened: false,
    language: params.language ?? "en",
  });

  return { analyzedMove, beforeRes, afterRes };
}

export async function analyzeGameWithStockfish(
  rawPgn: string,
  options: {
    depth?: number;
    mode?: AnalysisMode;
    language?: AppLanguage;
    id?: string;
    engine?: StockfishWorkerEngine;
  } = {},
  onProgress?: (completed: number, total: number, phaseLabelAr?: string) => void,
  signal?: AbortSignal
): Promise<GameReviewResult> {
  const mode: AnalysisMode = options.mode ?? "standard";
  const lang: AppLanguage = options.language ?? "en";
  const pass1Depth = options.depth ?? (mode === "deep" ? 12 : 11);
  const pass2Depth = 18;
  const parsed = parsePgnGame(rawPgn, lang);
  const opening = !parsed.headers.FEN
    ? detectOpening(parsed.moves.map((m) => m.san))
    : null;
  const ownsEngine = !options.engine;
  const engine = options.engine ?? new StockfishWorkerEngine();

  const abortedMsg =
    lang === "ar"
      ? "تم إيقاف التحليل."
      : lang === "fr"
        ? "Analyse interrompue."
        : "Analysis stopped.";
  const scanLabel =
    lang === "ar"
      ? `المسح الأولي (عمق ${pass1Depth})`
      : lang === "fr"
        ? `Balayage initial (Prof. ${pass1Depth})`
        : `Initial scan (Depth ${pass1Depth})`;
  const deepLabel =
    lang === "ar"
      ? `تعميق اللحظات الحرجة (عمق ${pass2Depth})`
      : lang === "fr"
        ? `Approfondissement critique (Prof. ${pass2Depth})`
        : `Deepening critical moments (Depth ${pass2Depth})`;

  try {
    await engine.init();

    const totalPositions = parsed.moves.length + 1;
    const positionEvals: PositionEvalResult[] = [];
    const terminalFlags: boolean[] = [];
    const singleLegalFlags: boolean[] = [];

    // PASS 1: Scan all positions at configured depth, MultiPV = 2
    for (let i = 0; i < totalPositions; i++) {
      if (signal?.aborted) {
        throw new Error(abortedMsg);
      }

      const fen =
        i === 0 ? parsed.initialFen : parsed.moves[i - 1].fenAfter;
      const boardCheck = new Chess(fen);
      const legalVerbose = boardCheck.moves({ verbose: true });

      if (boardCheck.isCheckmate()) {
        const winnerSign = boardCheck.turn() === "w" ? -1 : 1;
        terminalFlags.push(true);
        singleLegalFlags.push(false);
        positionEvals.push({
          evalScore: { cp: winnerSign * 10000, mate: winnerSign * 1 },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else if (boardCheck.isDraw()) {
        terminalFlags.push(true);
        singleLegalFlags.push(false);
        positionEvals.push({
          evalScore: { cp: 0, mate: null },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else if (i < parsed.moves.length && legalVerbose.length === 1) {
        // Only 1 legal move in this position: skip Stockfish evaluation and mark as forced
        const onlyMove = legalVerbose[0];
        terminalFlags.push(false);
        singleLegalFlags.push(true);
        positionEvals.push({
          evalScore: { cp: 0, mate: null },
          bestMoveUci: onlyMove.lan,
          bestMoveSan: onlyMove.san,
          lines: [],
        });
      } else {
        terminalFlags.push(false);
        singleLegalFlags.push(false);
        const isBookOpeningPos = Boolean(
          i < 10 && opening && i + 1 <= opening.matchedPlies
        );
        const posDepth = isBookOpeningPos ? Math.min(pass1Depth, 8) : pass1Depth;
        const res = await engine.evaluatePosition(
          fen,
          posDepth,
          2,
          14000,
          signal
        );
        positionEvals.push(res);
      }

      onProgress?.(i + 1, totalPositions, scanLabel);
      await new Promise((r) => setTimeout(r, 0));
    }

    // Backfill evalScore and synthetic single-move EngineLine for forced single-legal-move positions
    for (let i = totalPositions - 2; i >= 0; i--) {
      if (singleLegalFlags[i] && positionEvals[i + 1]) {
        const successorEval = positionEvals[i + 1].evalScore;
        const forcedUci = positionEvals[i].bestMoveUci;
        const forcedSan = positionEvals[i].bestMoveSan;
        positionEvals[i] = {
          ...positionEvals[i],
          evalScore: successorEval,
          lines:
            forcedUci && forcedSan
              ? [
                  {
                    multipv: 1,
                    evalScore: successorEval,
                    pvUci: [forcedUci],
                    pvSan: [forcedSan],
                    depth: 1,
                  },
                ]
              : [],
        };
      }
    }

    // PASS 2: Critical Moment Deepening (deep mode) + Horizon Consistency Verification (standard mode)
    const deepenedSet = new Set<number>();
    let pass2QueueLength = 0;

    const pass2Candidates: Array<{ posIdx: number; priority: number }> = [];
    const seenPos = new Set<number>();
    const enqueuePass2 = (posIdx: number, priority: number) => {
      if (
        posIdx < 0 ||
        posIdx >= totalPositions ||
        terminalFlags[posIdx] ||
        singleLegalFlags[posIdx] ||
        seenPos.has(posIdx)
      ) {
        return;
      }
      seenPos.add(posIdx);
      pass2Candidates.push({ posIdx, priority });
    };

    for (let idx = 0; idx < parsed.moves.length; idx++) {
      if (singleLegalFlags[idx]) continue;
      const step = parsed.moves[idx];
      const beforeRes = positionEvals[idx];
      const afterRes = positionEvals[idx + 1];
      const wBefore = evalToWinProbability(beforeRes.evalScore);
      const wAfter = evalToWinProbability(afterRes.evalScore);
      const winBefore = step.color === "w" ? wBefore : 100 - wBefore;
      const winAfter = step.color === "w" ? wAfter : 100 - wAfter;
      const winDrop = Math.max(0, winBefore - winAfter);
      const cpPlayerBefore =
        step.color === "w" ? beforeRes.evalScore.cp : -beforeRes.evalScore.cp;
      const cpPlayerAfter =
        step.color === "w" ? afterRes.evalScore.cp : -afterRes.evalScore.cp;
      const cpDrop = Math.max(0, cpPlayerBefore - cpPlayerAfter);

      const isEngineTop =
        Boolean(beforeRes.bestMoveUci) &&
        step.uci.toLowerCase() === beforeRes.bestMoveUci!.toLowerCase();
      const beforeMateAgainst =
        beforeRes.evalScore.mate !== null &&
        ((step.color === "w" && beforeRes.evalScore.mate < 0) ||
          (step.color === "b" && beforeRes.evalScore.mate > 0))
          ? Math.abs(beforeRes.evalScore.mate)
          : null;
      const afterMateAgainst =
        afterRes.evalScore.mate !== null &&
        ((step.color === "w" && afterRes.evalScore.mate < 0) ||
          (step.color === "b" && afterRes.evalScore.mate > 0))
          ? Math.abs(afterRes.evalScore.mate)
          : null;
      const suddenMateAgainstSelf =
        beforeMateAgainst === null && afterMateAgainst !== null;

      // Engine-top move contradicting Pass 1 eval (horizon / pruning blindspot)
      const isHorizonContradiction =
        (isEngineTop &&
          (winDrop >= 4 || cpDrop >= 100 || suddenMateAgainstSelf)) ||
        (winBefore >= 85 && winDrop >= 12) ||
        (isEngineTop === false && suddenMateAgainstSelf && winBefore >= 20);

      if (mode === "deep") {
        const isSharpClose = Math.abs(winBefore - 50) <= 22;
        if (isHorizonContradiction || winDrop >= 8 || isSharpClose) {
          const basePriority =
            winDrop * 2 +
            (isSharpClose ? 12 : 0) +
            (isHorizonContradiction ? 50 : 0);
          enqueuePass2(idx, basePriority);
          if (winDrop >= 8 || isHorizonContradiction) {
            enqueuePass2(idx + 1, basePriority * 0.9);
          }
        }
      } else if (isHorizonContradiction) {
        const anomalyPriority =
          winDrop * 2 +
          (isEngineTop ? 80 : 0) +
          (suddenMateAgainstSelf ? 40 : 0);
        enqueuePass2(idx, anomalyPriority);
        enqueuePass2(idx + 1, anomalyPriority * 0.95);
      }
    }

    const maxPass2Count = mode === "deep" ? 18 : 6;
    const pass2Queue = pass2Candidates
      .sort((a, b) => b.priority - a.priority)
      .slice(0, maxPass2Count)
      .sort((a, b) => a.posIdx - b.posIdx);
    pass2QueueLength = pass2Queue.length;

    if (pass2Queue.length > 0) {
      const grandTotal = totalPositions + pass2Queue.length;
      for (let k = 0; k < pass2Queue.length; k++) {
        if (signal?.aborted) {
          throw new Error(abortedMsg);
        }
        const { posIdx } = pass2Queue[k];
        const fen =
          posIdx === 0 ? parsed.initialFen : parsed.moves[posIdx - 1].fenAfter;

        const deepRes = await engine.evaluatePosition(
          fen,
          pass2Depth,
          3,
          14000,
          signal
        );
        if (deepRes.bestMoveUci || deepRes.lines.length > 0) {
          positionEvals[posIdx] = deepRes;
          deepenedSet.add(posIdx);
        }

        onProgress?.(totalPositions + k + 1, grandTotal, deepLabel);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const whiteCounts = emptyCounts();
    const blackCounts = emptyCounts();
    type Caps2Entry = { acc: number; winBefore: number };
    const whiteMoveEntries: Caps2Entry[] = [];
    const blackMoveEntries: Caps2Entry[] = [];
    const whiteCpLosses: number[] = [];
    const blackCpLosses: number[] = [];

    const whitePhase: Record<keyof PhaseAccuracy, Caps2Entry[]> = {
      opening: [],
      middlegame: [],
      endgame: [],
    };
    const blackPhase: Record<keyof PhaseAccuracy, Caps2Entry[]> = {
      opening: [],
      middlegame: [],
      endgame: [],
    };

    const clockInfo = extractMoveClocksFromPgn(parsed.pgn);
    let prevClassification: MoveClassification | null = null;
    const analyzedMoves: AnalyzedMove[] = parsed.moves.map((step, idx) => {
      const beforeRes = positionEvals[idx];
      const afterRes = positionEvals[idx + 1];
      const isForced = Boolean(singleLegalFlags[idx]);
      const prevStep = idx > 0 ? parsed.moves[idx - 1] : null;
      const inOpeningBook = Boolean(opening && step.ply <= opening.matchedPlies);
      const opponentJustBlundered =
        prevClassification === "blunder" || prevClassification === "mistake";

      const outcome = classifySingleMoveFromEvals({
        ply: step.ply,
        moveNumber: step.moveNumber,
        color: step.color,
        san: step.san,
        uci: step.uci,
        from: step.from,
        to: step.to,
        fenBefore: step.fenBefore,
        fenAfter: step.fenAfter,
        beforeRes,
        afterRes,
        isForced,
        inOpeningBook,
        openingName: getLocalizedOpeningName(opening, lang) ?? undefined,
        opponentJustBlundered,
        prevMove: prevStep
          ? {
              to: prevStep.to,
              wasCapture: prevStep.san.includes("x"),
            }
          : null,
        deepened: deepenedSet.has(idx) || deepenedSet.has(idx + 1),
        language: lang,
      });

      const {
        analyzedMove: baseAnalyzedMove,
        playerWinBefore,
        moveAcc,
        acplLoss,
        phaseKey,
      } = outcome;

      const clockSec = step.clockSec ?? clockInfo.clocksSec[idx] ?? null;
      const timeSpentSec = step.timeSpentSec ?? clockInfo.timeSpentSec[idx] ?? null;
      const isErrorMove =
        baseAnalyzedMove.classification === "blunder" ||
        baseAnalyzedMove.classification === "mistake" ||
        baseAnalyzedMove.classification === "miss";
      const analyzedMove: AnalyzedMove = {
        ...baseAnalyzedMove,
        clockSec,
        timeSpentSec,
        isTimeTrouble:
          isErrorMove && isTimeTroubleClock(clockSec, clockInfo.baseSeconds),
      };

      const excludeFromAccuracy =
        analyzedMove.classification === "book" ||
        analyzedMove.classification === "forced";
      if (step.color === "w") {
        whiteCounts[analyzedMove.classification]++;
        if (!excludeFromAccuracy) {
          const entry = { acc: moveAcc, winBefore: playerWinBefore };
          whiteMoveEntries.push(entry);
          whiteCpLosses.push(acplLoss);
          whitePhase[phaseKey].push(entry);
        }
      } else {
        blackCounts[analyzedMove.classification]++;
        if (!excludeFromAccuracy) {
          const entry = { acc: moveAcc, winBefore: playerWinBefore };
          blackMoveEntries.push(entry);
          blackCpLosses.push(acplLoss);
          blackPhase[phaseKey].push(entry);
        }
      }

      prevClassification = analyzedMove.classification;
      return analyzedMove;
    });

    const whiteAcc = computeCaps2Accuracy(whiteMoveEntries, 0.45);
    const blackAcc = computeCaps2Accuracy(blackMoveEntries, 0.45);
    const phaseAccOrNull = (arr: Caps2Entry[]): number | null =>
      arr.length === 0 ? null : computeCaps2Accuracy(arr, 0.55);
    const whiteAcpl = avgOrNull(whiteCpLosses) ?? 0;
    const blackAcpl = avgOrNull(blackCpLosses) ?? 0;
    const whiteHeaderElo = parsed.headers.WhiteElo
      ? Number(parsed.headers.WhiteElo)
      : NaN;
    const blackHeaderElo = parsed.headers.BlackElo
      ? Number(parsed.headers.BlackElo)
      : NaN;
    const whitePerfElo = estimateGamePerformanceElo(
      whiteAcc,
      whiteAcpl,
      Number.isFinite(blackHeaderElo) ? blackHeaderElo : undefined
    );
    const blackPerfElo = estimateGamePerformanceElo(
      blackAcc,
      blackAcpl,
      Number.isFinite(whiteHeaderElo) ? whiteHeaderElo : undefined
    );

    const defaultWhiteName =
      lang === "ar" ? "اللاعب الأبيض" : lang === "fr" ? "Blancs" : "White";
    const defaultBlackName =
      lang === "ar" ? "اللاعب الأسود" : lang === "fr" ? "Noirs" : "Black";

    const white: PlayerSummary = {
      name: parsed.headers.White || defaultWhiteName,
      rating: parsed.headers.WhiteElo,
      accuracy: whiteAcc,
      estimatedElo: whitePerfElo,
      counts: whiteCounts,
      phaseAccuracy: {
        opening: phaseAccOrNull(whitePhase.opening),
        middlegame: phaseAccOrNull(whitePhase.middlegame),
        endgame: phaseAccOrNull(whitePhase.endgame),
      },
    };

    const black: PlayerSummary = {
      name: parsed.headers.Black || defaultBlackName,
      rating: parsed.headers.BlackElo,
      accuracy: blackAcc,
      estimatedElo: blackPerfElo,
      counts: blackCounts,
      phaseAccuracy: {
        opening: phaseAccOrNull(blackPhase.opening),
        middlegame: phaseAccOrNull(blackPhase.middlegame),
        endgame: phaseAccOrNull(blackPhase.endgame),
      },
    };

    const scoredMoments = analyzedMoves
      .map((m) => {
        const swing = Math.abs(
          evalToWinProbability(m.evalAfter) -
            evalToWinProbability(m.evalBefore)
        );
        const bonus =
          m.classification === "brilliant" ||
          m.classification === "blunder" ||
          m.classification === "miss"
            ? 20
            : m.classification === "tricky"
              ? 12
              : m.classification === "great" || m.classification === "mistake"
                ? 10
                : 0;
        return { ply: m.ply, score: swing + bonus, cls: m.classification };
      })
      .filter(
        (x) =>
          x.cls === "blunder" ||
          x.cls === "miss" ||
          x.cls === "mistake" ||
          x.cls === "tricky" ||
          x.cls === "brilliant" ||
          x.cls === "great" ||
          x.score >= 16
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .sort((a, b) => a.ply - b.ply);

    const provisionalReview: GameReviewResult = {
      id: options.id || nanoid(10),
      pgn: parsed.pgn,
      initialFen: parsed.initialFen,
      headers: parsed.headers,
      opening: opening ? { eco: opening.eco, nameAr: opening.nameAr } : null,
      white,
      black,
      estimatedElo: {
        white: whitePerfElo,
        black: blackPerfElo,
      },
      acpl: {
        white: whiteAcpl,
        black: blackAcpl,
      },
      result: parsed.result,
      moves: analyzedMoves,
      criticalPlies: scoredMoments.map((x) => x.ply),
      coachVerdictAr: "",
      depth: mode === "deep" && pass2QueueLength > 0 ? pass2Depth : pass1Depth,
      analysisMode: mode,
      analyzedAt: new Date().toISOString(),
    };
    provisionalReview.coachVerdictAr = getLocalizedCoachVerdict(
      provisionalReview,
      lang
    );

    return provisionalReview;
  } finally {
    if (ownsEngine) {
      engine.terminate();
    }
  }
}

export { CLASSIFICATION_META };
