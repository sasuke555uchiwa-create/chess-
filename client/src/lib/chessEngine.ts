import { Chess, type PieceSymbol, type Square } from "chess.js";
import { nanoid } from "nanoid";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type EvalScore,
  type GameReviewResult,
  type MoveClassification,
  type PhaseAccuracy,
  type PlayerSummary,
} from "@shared/chess";
import { detectOpening } from "./openingBook";
import { parsePgnGame } from "./pgnUtils";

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

const PIECE_AR_NAMES: Record<PieceSymbol, string> = {
  p: "بيدقًا",
  n: "حصانًا",
  b: "فيلًا",
  r: "قلعة",
  q: "وزيرًا",
  k: "الملك",
};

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
    return score.mate > 0 ? 100 : 0;
  }
  const clamped = Math.max(-1500, Math.min(1500, score.cp));
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, prob));
}

export function formatEvalDisplay(score: EvalScore): string {
  if (score.mate !== null) {
    return score.mate > 0 ? `+M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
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
  color: "w" | "b";
  missedForcedMate: boolean;
  opponentJustBlundered: boolean;
  isCheckmate: boolean;
  secondLine?: { evalScore: EvalScore } | null;
  isSacrifice: boolean;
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

  const enemyColor: "w" | "b" = color === "w" ? "b" : "w";
  const enemyAttackerSquares = boardAfter.attackers(to as Square, enemyColor);
  if (enemyAttackerSquares.length === 0) return false;

  const friendlyDefendersAfter = boardAfter.attackers(
    to as Square,
    color
  ).length;

  // Completely undefended piece can be taken by any enemy attacker (including King)
  if (friendlyDefendersAfter === 0) {
    return true;
  }

  // Defended piece cannot be captured by the enemy King; inspect non-king attackers
  const nonKingAttackerVals: number[] = [];
  for (const sq of enemyAttackerSquares) {
    const p = boardAfter.get(sq);
    if (p && p.type !== "k") {
      nonKingAttackerVals.push(PIECE_VALUES[p.type]);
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
    color,
    missedForcedMate,
    opponentJustBlundered,
    isCheckmate,
    secondLine,
    isSacrifice,
  } = params;

  if (isCheckmate) return "best";
  if (inOpeningBook && cpLoss <= 38) return "book";
  if (ply <= 4 && cpLoss <= 20) return "book";

  const winDrop = Math.max(0, winBefore - winAfter);
  const isEngineTop =
    bestMoveUci !== null &&
    playedUci.toLowerCase() === bestMoveUci.toLowerCase();

  // Allowed forced mate against self when position wasn't already hopeless
  const allowedMateAgainstSelf =
    evalAfter.mate !== null &&
    ((color === "w" && evalAfter.mate < 0) ||
      (color === "b" && evalAfter.mate > 0)) &&
    winBefore >= 20;

  if (allowedMateAgainstSelf) {
    return "blunder";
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

  // Brilliant (!!): best or excellent sacrifice, sound after (winAfter >= 45),
  // and not already completely winning via the 2nd-best alternative
  const noWinningAlternative =
    !secondLine ||
    (secondWinBefore !== null && secondWinBefore < 88) ||
    (secondCpBefore !== null && secondCpBefore < 450);
  const mateWithoutMateAlternative = playerMateAfter && !secondIsForcedMate;

  const qualifiesBrilliant =
    (isEngineTop || winDrop <= 2.0) &&
    isSacrifice &&
    winAfter >= 45 &&
    (noWinningAlternative || mateWithoutMateAlternative);

  if (qualifiesBrilliant) {
    return "brilliant";
  }

  // Great (!): only good move (gap >= 12%) or flipped losing/equal evaluation
  const isOnlyGoodMove =
    secondWinBefore !== null && winBefore - secondWinBefore >= 12;
  const flippedLosingToEqual = winBefore < 40 && winAfter >= 46;
  const flippedEqualToWinning = winBefore <= 58 && winAfter >= 72;

  if (
    winDrop <= 1.5 &&
    ((isOnlyGoodMove && winAfter >= 25) ||
      flippedLosingToEqual ||
      flippedEqualToWinning)
  ) {
    return "great";
  }

  // Chess.com Expected Points V2 thresholds
  if (isEngineTop || (cpLoss <= 5 && winDrop <= 0.5)) return "best";
  if (winDrop <= 2.0) return "excellent";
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

  // Detect Fork / Double Attack created by moved piece on `to`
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
    tacticalTagAr = "كش مات";
  } else if (isPromotion) {
    tacticalTagAr = "ترقية بيدق";
  } else if (isFork) {
    tacticalTagAr = "هجوم مزدوج";
  } else if (isTurningPoint) {
    tacticalTagAr = "نقطة تحوّل";
  } else if (isFreeCapture && capturedPiece) {
    tacticalTagAr = `أسر ${PIECE_AR_NAMES[capturedPiece]} مجانًا`;
  } else if (isCastle) {
    tacticalTagAr = "تبييت آمن";
  } else if (after.isCheck()) {
    tacticalTagAr = "كش للملك";
  } else if (capturedPiece && PIECE_VALUES[capturedPiece] >= 3) {
    tacticalTagAr = `أسر ${PIECE_AR_NAMES[capturedPiece]}`;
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

function buildMoveExplanationAr(params: {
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
}): string {
  const {
    classification,
    san,
    bestMoveSan,
    cpLoss,
    evalBefore,
    evalAfter,
    color,
    isCheckmate,
    isCheck,
    opponentJustBlundered,
    openingName,
    tactical,
  } = params;
  const playerLabel = color === "w" ? "الأبيض" : "الأسود";

  if (isCheckmate) {
    return `كش مات حاسمة بالنقلة ${san} تنهي المباراة بفوز ${playerLabel} فورًا.`;
  }

  if (evalAfter.mate !== null) {
    const mateForPlayer =
      (color === "w" && evalAfter.mate > 0) ||
      (color === "b" && evalAfter.mate < 0);
    if (mateForPlayer) {
      return `النقلة ${san} تفتح مسارًا إلى كش مات إجبارية خلال ${Math.abs(evalAfter.mate)} نقلات.`;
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
    case "best":
      if (tactical.isFork) {
        return `أفضل نقلة (${san})؛ تصنع هجومًا مزدوجًا يضع قطع المنافس تحت ضغط مباشر.`;
      }
      if (tactical.isFreeCapture && tactical.capturedPiece) {
        return `أفضل نقلة (${san})؛ تلتقط ${PIECE_AR_NAMES[tactical.capturedPiece]} دون مقابل وتضاعف تفوق ${playerLabel}.`;
      }
      if (tactical.isCastle) {
        return `أفضل نقلة: تبييت في التوقيت المثالي (${san}) يحمي الملك ويدخل القلعة في اللعب.`;
      }
      if (tactical.capturedPiece && PIECE_VALUES[tactical.capturedPiece] >= 3) {
        return `أفضل نقلة (${san})؛ تلتهم ${PIECE_AR_NAMES[tactical.capturedPiece]} وتمنح ${playerLabel} تفوقًا ماديًا واضحًا.`;
      }
      return isCheck
        ? `أفضل نقلة (${san}) مع كش مباشر يُقيّد حركة ملك المنافس.`
        : `أفضل نقلة في الموقف (${san}) وتُبقي خطة ${playerLabel} بأعلى كفاءة.`;
    case "excellent":
      return bestMoveSan && bestMoveSan !== san
        ? `نقلة ممتازة (${san}) تحافظ على الضغط القوي، وتنافس الخيار ${bestMoveSan} في الدقة.`
        : `نقلة ممتازة (${san}) تحافظ على قوة انتشار القطع.`;
    case "good":
      return bestMoveSan && bestMoveSan !== san
        ? `نقلة جيدة (${san}) تحافظ على تماسك الموقف، بينما تمنح ${bestMoveSan} أفضلية أدق قليلًا.`
        : `نقلة جيدة (${san}) تُبقي توازن الموقف تحت السيطرة.`;
    case "inaccuracy":
      if (tactical.missedCapturePiece && bestMoveSan) {
        return `نقلة غير دقيقة (${san}) تفوّت فرصة أسر ${PIECE_AR_NAMES[tactical.missedCapturePiece]} بالنقلة ${bestMoveSan}.`;
      }
      return bestMoveSan
        ? `نقلة غير دقيقة (${san}) تفقد نحو ${(cpLoss / 100).toFixed(1)} بيدق؛ كان الأفضل ${bestMoveSan}.`
        : `نقلة غير دقيقة (${san}) تقلص من مبادرة ${playerLabel}.`;
    case "mistake":
      if (tactical.missedCapturePiece && bestMoveSan) {
        return `خطأ تكتيكي (${san}) أهدر أسر ${PIECE_AR_NAMES[tactical.missedCapturePiece]}؛ النقلة الحاسمة كانت ${bestMoveSan}.`;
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

export function supportsMultiThreadedStockfish(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof SharedArrayBuffer !== "undefined" &&
    Boolean(window.crossOriginIsolated)
  );
}

export class StockfishWorkerEngine {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private multiThreaded = false;

  get isMultiThreaded(): boolean {
    return this.multiThreaded;
  }

  private bootWorker(scriptPath: string, enableThreads: boolean): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      try {
        const worker = new Worker(scriptPath);
        this.worker = worker;
        this.multiThreaded = enableThreads;

        let gotUciOk = false;

        const cleanup = () => {
          clearTimeout(timeout);
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
          worker.removeEventListener("messageerror", onMessageError);
        };

        const fail = (err: Error) => {
          if (settled) return;
          settled = true;
          cleanup();
          worker.terminate();
          if (this.worker === worker) this.worker = null;
          reject(err);
        };

        const timeout = setTimeout(() => {
          const timeoutErr = new Error(
            "تجاوز محرك Stockfish مهلة التهيئة. تحقق من اتصال الشبكة ثم أعد المحاولة."
          );
          console.error("[StockfishWorkerEngine] Init timeout:", {
            scriptPath,
            gotUciOk,
          });
          fail(timeoutErr);
        }, 18000);

        const onMessage = (event: MessageEvent<string>) => {
          const line = String(event.data || "").trim();
          if (line === "uciok") {
            gotUciOk = true;
            try {
              worker.postMessage("setoption name Hash value 64");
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
            cleanup();
            resolve();
          }
        };

        const onError = (event: ErrorEvent) => {
          const detail =
            event?.message ||
            (event?.error instanceof Error ? event.error.message : "") ||
            "Unknown worker error";
          console.error("[StockfishWorkerEngine] Worker error:", {
            scriptPath,
            message: event?.message,
            filename: event?.filename,
            lineno: event?.lineno,
            colno: event?.colno,
            error: event?.error,
          });
          fail(
            new Error(
              `تعذّر تشغيل عامل محرك Stockfish 18 داخل المتصفح (${detail}).`
            )
          );
        };

        const onMessageError = (event: MessageEvent) => {
          console.error("[StockfishWorkerEngine] Worker messageerror:", {
            scriptPath,
            event,
          });
          fail(
            new Error("حدث خطأ في قناة اتصال محرك Stockfish 18 داخل المتصفح.")
          );
        };

        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", onError);
        worker.addEventListener("messageerror", onMessageError);

        worker.postMessage("uci");
      } catch (err) {
        console.error("[StockfishWorkerEngine] Sync Worker creation failed:", {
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
          await this.bootWorker("/stockfish/stockfish-18-lite.js", true);
          return;
        } catch (mtErr) {
          console.error(
            "[StockfishWorkerEngine] Multi-threaded boot failed, falling back to single-threaded:",
            mtErr
          );
        }
      }

      try {
        await this.bootWorker("/stockfish/stockfish-18-lite-single.js", false);
      } catch (err) {
        console.error("[StockfishWorkerEngine] Single-threaded boot failed:", err);
        this.readyPromise = null;
        throw err;
      }
    })();

    return this.readyPromise;
  }

  evaluatePosition(
    fen: string,
    depth = 12,
    multiPv = 2,
    timeoutMs = 15000
  ): Promise<PositionEvalResult> {
    const task = this.queue.then(() =>
      this.runEvaluation(fen, depth, multiPv, timeoutMs)
    );
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async runEvaluation(
    fen: string,
    depth: number,
    multiPv: number,
    timeoutMs: number
  ): Promise<PositionEvalResult> {
    await this.init();
    const worker = this.worker;
    if (!worker) {
      throw new Error("عامل محرك Stockfish غير متاح حاليًا.");
    }

    const turn = fen.split(" ")[1] === "b" ? "b" : "w";

    return new Promise<PositionEvalResult>((resolve, reject) => {
      const linesMap = new Map<number, EngineLine>();
      let bestMoveUci: string | null = null;

      const timeout = setTimeout(() => {
        worker.removeEventListener("message", onMessage);
        worker.postMessage("stop");
        const sortedLines = Array.from(linesMap.values()).sort(
          (a, b) => a.multipv - b.multipv
        );
        const top = sortedLines[0];
        const fallbackBest = top?.pvUci[0] ?? bestMoveUci;
        resolve({
          evalScore: top?.evalScore ?? { cp: 0, mate: null },
          bestMoveUci: fallbackBest,
          bestMoveSan: fallbackBest
            ? uciLineToSan(fen, [fallbackBest])[0] ?? null
            : null,
          lines: sortedLines,
        });
      }, timeoutMs);

      const onMessage = (event: MessageEvent<string>) => {
        const line = String(event.data || "").trim();
        if (!line) return;

        if (line.startsWith("info ") && line.includes(" score ")) {
          const depthMatch = line.match(/\bdepth (\d+)/);
          const pvIdxMatch = line.match(/\bmultipv (\d+)/);
          const cpMatch = line.match(/\bscore cp (-?\d+)/);
          const mateMatch = line.match(/\bscore mate (-?\d+)/);
          const pvMatch = line.match(/\bpv (.+)$/);

          const pvIdx = pvIdxMatch ? Number(pvIdxMatch[1]) : 1;
          const infoDepth = depthMatch ? Number(depthMatch[1]) : depth;

          const sign = turn === "w" ? 1 : -1;
          const evalScore: EvalScore = mateMatch
            ? {
                cp: mateMatch[1].startsWith("-")
                  ? -10000 * sign
                  : 10000 * sign,
                mate: Number(mateMatch[1]) * sign,
              }
            : { cp: (cpMatch ? Number(cpMatch[1]) : 0) * sign, mate: null };

          const pvUci = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
          linesMap.set(pvIdx, {
            multipv: pvIdx,
            evalScore,
            pvUci,
            pvSan: uciLineToSan(fen, pvUci),
            depth: infoDepth,
          });
        } else if (line.startsWith("bestmove ")) {
          clearTimeout(timeout);
          worker.removeEventListener("message", onMessage);
          const parts = line.split(/\s+/);
          bestMoveUci = parts[1] && parts[1] !== "(none)" ? parts[1] : null;
          const sortedLines = Array.from(linesMap.values()).sort(
            (a, b) => a.multipv - b.multipv
          );
          const top = sortedLines[0];
          resolve({
            evalScore: top?.evalScore ?? { cp: 0, mate: null },
            bestMoveUci,
            bestMoveSan: bestMoveUci
              ? uciLineToSan(fen, [bestMoveUci])[0] ?? null
              : null,
            lines: sortedLines,
          });
        }
      };

      try {
        worker.addEventListener("message", onMessage);
        worker.postMessage("stop");
        worker.postMessage(`setoption name MultiPV value ${multiPv}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(`go depth ${depth}`);
      } catch (err) {
        clearTimeout(timeout);
        worker.removeEventListener("message", onMessage);
        reject(err);
      }
    });
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
    }
  }
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

export function computeWeightedAccuracy(
  entries: Array<{ acc: number; winBefore: number }>
): number {
  if (entries.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const { acc, winBefore } of entries) {
    let w = 1.0;
    if (winBefore >= 25 && winBefore <= 75) {
      w = 1.5;
    } else if (winBefore > 90 || winBefore < 10) {
      w = 0.5;
    }
    weightedSum += acc * w;
    totalWeight += w;
  }

  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 10) / 10;
}

export function estimateGamePerformanceElo(
  weightedAccuracy: number,
  acpl: number,
  opponentElo?: number | null
): number {
  const clampedAcc = Math.max(0, Math.min(100, weightedAccuracy));
  const clampedAcpl = Math.max(0, Math.min(250, acpl));
  const eloFromAcc = 800 + Math.pow(clampedAcc / 100, 1.35) * 2200;
  const eloFromAcpl = 2950 - clampedAcpl * 10;
  let blended = 0.65 * eloFromAcc + 0.35 * eloFromAcpl;

  if (
    typeof opponentElo === "number" &&
    Number.isFinite(opponentElo) &&
    opponentElo >= 400
  ) {
    const oppAnchored = opponentElo + (clampedAcc - 80) * 18;
    blended = 0.65 * blended + 0.35 * oppAnchored;
  }

  return Math.max(400, Math.min(3300, Math.round(blended / 10) * 10));
}

const avgOrNull = (arr: number[]): number | null =>
  arr.length === 0
    ? null
    : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

export async function analyzeGameWithStockfish(
  rawPgn: string,
  options: { depth?: number; id?: string } = {},
  onProgress?: (completed: number, total: number, phaseLabelAr?: string) => void,
  signal?: AbortSignal
): Promise<GameReviewResult> {
  const pass1Depth = options.depth ?? 12;
  const pass2Depth = 18;
  const parsed = parsePgnGame(rawPgn);
  const opening = !parsed.headers.FEN
    ? detectOpening(parsed.moves.map((m) => m.san))
    : null;
  const engine = new StockfishWorkerEngine();

  try {
    await engine.init();

    const totalPositions = parsed.moves.length + 1;
    const positionEvals: PositionEvalResult[] = [];
    const terminalFlags: boolean[] = [];

    // PASS 1: Scan all positions at depth 12, MultiPV = 2
    for (let i = 0; i < totalPositions; i++) {
      if (signal?.aborted) {
        throw new Error("تم إيقاف التحليل.");
      }

      const fen =
        i === 0 ? parsed.initialFen : parsed.moves[i - 1].fenAfter;
      const boardCheck = new Chess(fen);

      if (boardCheck.isCheckmate()) {
        const winnerSign = boardCheck.turn() === "w" ? -1 : 1;
        terminalFlags.push(true);
        positionEvals.push({
          evalScore: { cp: winnerSign * 10000, mate: winnerSign * 1 },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else if (boardCheck.isDraw()) {
        terminalFlags.push(true);
        positionEvals.push({
          evalScore: { cp: 0, mate: null },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else {
        terminalFlags.push(false);
        const res = await engine.evaluatePosition(fen, pass1Depth, 2, 14000);
        positionEvals.push(res);
      }

      onProgress?.(
        i + 1,
        totalPositions,
        `المسح الأولي (عمق ${pass1Depth})`
      );
      await new Promise((r) => setTimeout(r, 0));
    }

    // PASS 2 (Critical Moment Deepening): Identify critical positions where
    // winDrop >= 8 OR |winBefore - 50| <= 22, and re-evaluate at depth = 18, MultiPV = 3
    const deepenedSet = new Set<number>();
    const pass2Candidates: Array<{ posIdx: number; priority: number }> = [];
    const seenPos = new Set<number>();

    for (let idx = 0; idx < parsed.moves.length; idx++) {
      const step = parsed.moves[idx];
      const beforeRes = positionEvals[idx];
      const afterRes = positionEvals[idx + 1];
      const wBefore = evalToWinProbability(beforeRes.evalScore);
      const wAfter = evalToWinProbability(afterRes.evalScore);
      const winBefore = step.color === "w" ? wBefore : 100 - wBefore;
      const winAfter = step.color === "w" ? wAfter : 100 - wAfter;
      const winDrop = Math.max(0, winBefore - winAfter);
      const isSharpClose = Math.abs(winBefore - 50) <= 22;

      if (winDrop >= 8 || isSharpClose) {
        if (!terminalFlags[idx] && !seenPos.has(idx)) {
          seenPos.add(idx);
          pass2Candidates.push({
            posIdx: idx,
            priority: winDrop * 2 + (isSharpClose ? 12 : 0),
          });
        }
        if (winDrop >= 8 && !terminalFlags[idx + 1] && !seenPos.has(idx + 1)) {
          seenPos.add(idx + 1);
          pass2Candidates.push({
            posIdx: idx + 1,
            priority: winDrop * 1.5,
          });
        }
      }
    }

    // Prioritize highest-impact critical positions; cap at 18 positions to stay snappy on WASM
    const pass2Queue = pass2Candidates
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 18)
      .sort((a, b) => a.posIdx - b.posIdx);

    const grandTotal = totalPositions + pass2Queue.length;
    for (let k = 0; k < pass2Queue.length; k++) {
      if (signal?.aborted) {
        throw new Error("تم إيقاف التحليل.");
      }
      const { posIdx } = pass2Queue[k];
      const fen =
        posIdx === 0 ? parsed.initialFen : parsed.moves[posIdx - 1].fenAfter;

      const deepRes = await engine.evaluatePosition(fen, pass2Depth, 3, 12000);
      if (deepRes.bestMoveUci || deepRes.lines.length > 0) {
        positionEvals[posIdx] = deepRes;
        deepenedSet.add(posIdx);
      }

      onProgress?.(
        totalPositions + k + 1,
        grandTotal,
        `تعميق اللحظات الحرجة (عمق ${pass2Depth})`
      );
      await new Promise((r) => setTimeout(r, 0));
    }

    const whiteCounts = emptyCounts();
    const blackCounts = emptyCounts();
    const whiteMoveEntries: Array<{ acc: number; winBefore: number }> = [];
    const blackMoveEntries: Array<{ acc: number; winBefore: number }> = [];
    const whiteCpLosses: number[] = [];
    const blackCpLosses: number[] = [];

    const whitePhase = {
      opening: [] as number[],
      middlegame: [] as number[],
      endgame: [] as number[],
    };
    const blackPhase = {
      opening: [] as number[],
      middlegame: [] as number[],
      endgame: [] as number[],
    };

    let prevClassification: MoveClassification | null = null;
    const analyzedMoves: AnalyzedMove[] = parsed.moves.map((step, idx) => {
      const beforeRes = positionEvals[idx];
      const afterRes = positionEvals[idx + 1];

      const evalBefore = beforeRes.evalScore;
      const evalAfter = afterRes.evalScore;

      const whiteWinBefore = evalToWinProbability(evalBefore);
      const whiteWinAfter = evalToWinProbability(evalAfter);

      const playerWinBefore =
        step.color === "w" ? whiteWinBefore : 100 - whiteWinBefore;
      const playerWinAfter =
        step.color === "w" ? whiteWinAfter : 100 - whiteWinAfter;

      const cpFromPlayerBefore =
        step.color === "w" ? evalBefore.cp : -evalBefore.cp;
      const cpFromPlayerAfter =
        step.color === "w" ? evalAfter.cp : -evalAfter.cp;
      const cpLoss = Math.max(0, cpFromPlayerBefore - cpFromPlayerAfter);

      const boardAfter = new Chess(step.fenAfter);
      const isCheckmate = boardAfter.isCheckmate();
      const isCheck = boardAfter.isCheck();

      const secondLine = beforeRes.lines[1] ?? null;
      const prevStep = idx > 0 ? parsed.moves[idx - 1] : null;
      const isSacrifice = detectPieceSacrifice({
        fenBefore: step.fenBefore,
        fenAfter: step.fenAfter,
        from: step.from,
        to: step.to,
        color: step.color,
        prevMove: prevStep
          ? {
              to: prevStep.to,
              wasCapture: prevStep.san.includes("x"),
            }
          : null,
      });

      const inOpeningBook = Boolean(opening && step.ply <= opening.matchedPlies);
      const missedForcedMate =
        evalBefore.mate !== null &&
        ((step.color === "w" && evalBefore.mate > 0) ||
          (step.color === "b" && evalBefore.mate < 0)) &&
        evalAfter.mate === null;

      const opponentJustBlundered =
        prevClassification === "blunder" || prevClassification === "mistake";

      const classification = classifyMove({
        ply: step.ply,
        inOpeningBook,
        playedUci: step.uci,
        bestMoveUci: beforeRes.bestMoveUci,
        winBefore: playerWinBefore,
        winAfter: playerWinAfter,
        cpLoss,
        evalAfter,
        color: step.color,
        missedForcedMate,
        opponentJustBlundered,
        isCheckmate,
        secondLine,
        isSacrifice,
      });

      const winDrop = Math.max(0, playerWinBefore - playerWinAfter);
      const moveAcc = Math.max(
        0,
        Math.min(100, 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669)
      );

      const remainingMat = getRemainingNonKingMaterial(step.fenBefore);
      const phaseKey: keyof PhaseAccuracy =
        remainingMat <= 24
          ? "endgame"
          : step.ply <= 16
            ? "opening"
            : "middlegame";

      const playerHadForcedMate =
        evalBefore.mate !== null &&
        ((step.color === "w" && evalBefore.mate > 0) ||
          (step.color === "b" && evalBefore.mate < 0));
      const playerHasForcedMate =
        evalAfter.mate !== null &&
        ((step.color === "w" && evalAfter.mate > 0) ||
          (step.color === "b" && evalAfter.mate < 0));
      const alreadyCompletelyWinning =
        (playerWinBefore >= 96 && playerWinAfter >= 96) ||
        (playerHadForcedMate && playerHasForcedMate);
      const acplLoss = alreadyCompletelyWinning ? 0 : Math.min(200, cpLoss);

      if (step.color === "w") {
        whiteCounts[classification]++;
        whiteMoveEntries.push({ acc: moveAcc, winBefore: playerWinBefore });
        whiteCpLosses.push(acplLoss);
        whitePhase[phaseKey].push(moveAcc);
      } else {
        blackCounts[classification]++;
        blackMoveEntries.push({ acc: moveAcc, winBefore: playerWinBefore });
        blackCpLosses.push(acplLoss);
        blackPhase[phaseKey].push(moveAcc);
      }

      const tactical = detectTacticalContext({
        fenBefore: step.fenBefore,
        fenAfter: step.fenAfter,
        from: step.from,
        to: step.to,
        san: step.san,
        color: step.color,
        bestMoveUci: beforeRes.bestMoveUci,
        bestMoveSan: beforeRes.bestMoveSan,
        winBefore: playerWinBefore,
        winAfter: playerWinAfter,
      });

      const explanationAr = buildMoveExplanationAr({
        classification,
        san: step.san,
        bestMoveSan: beforeRes.bestMoveSan,
        cpLoss,
        evalBefore,
        evalAfter,
        color: step.color,
        isCheckmate,
        isCheck,
        opponentJustBlundered,
        openingName: opening?.nameAr,
        tactical,
      });

      prevClassification = classification;

      return {
        ...step,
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
        deepened: deepenedSet.has(idx) || deepenedSet.has(idx + 1),
        tacticalTagAr: tactical.tacticalTagAr,
        explanationAr,
      };
    });

    const whiteAcc = computeWeightedAccuracy(whiteMoveEntries);
    const blackAcc = computeWeightedAccuracy(blackMoveEntries);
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

    const white: PlayerSummary = {
      name: parsed.headers.White || "اللاعب الأبيض",
      rating: parsed.headers.WhiteElo,
      accuracy: whiteAcc,
      estimatedElo: whitePerfElo,
      counts: whiteCounts,
      phaseAccuracy: {
        opening: avgOrNull(whitePhase.opening),
        middlegame: avgOrNull(whitePhase.middlegame),
        endgame: avgOrNull(whitePhase.endgame),
      },
    };

    const black: PlayerSummary = {
      name: parsed.headers.Black || "اللاعب الأسود",
      rating: parsed.headers.BlackElo,
      accuracy: blackAcc,
      estimatedElo: blackPerfElo,
      counts: blackCounts,
      phaseAccuracy: {
        opening: avgOrNull(blackPhase.opening),
        middlegame: avgOrNull(blackPhase.middlegame),
        endgame: avgOrNull(blackPhase.endgame),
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
          x.cls === "brilliant" ||
          x.cls === "great" ||
          x.score >= 16
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .sort((a, b) => a.ply - b.ply);

    const firstTurningMove = scoredMoments[0]
      ? analyzedMoves[scoredMoments[0].ply - 1]
      : null;

    let coachVerdictAr: string;
    if (whiteAcc >= 88 && blackAcc >= 88) {
      coachVerdictAr = `مباراة رفيعة المستوى من الطرفين بدقة ${whiteAcc}% للأبيض و${blackAcc}% للأسود.`;
    } else if (parsed.result === "1-0") {
      coachVerdictAr = firstTurningMove
        ? `حسم الأبيض المواجهة بدقة ${whiteAcc}%، وكانت النقلة ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} أبرز محطة تحوّل.`
        : `سيطر الأبيض على مجريات اللعب وحقّق الفوز بدقة ${whiteAcc}%.`;
    } else if (parsed.result === "0-1") {
      coachVerdictAr = firstTurningMove
        ? `تفوّق الأسود بدقة ${blackAcc}%، وشكلت النقلة ${firstTurningMove.moveNumber}${firstTurningMove.color === "w" ? "." : "..."} ${firstTurningMove.san} منعطف المباراة.`
        : `نجح الأسود في استثمار الفرص وحقق الفوز بدقة ${blackAcc}%.`;
    } else {
      coachVerdictAr = `مواجهة متوازنة انتهت بالتعادل بدقة ${whiteAcc}% للأبيض مقابل ${blackAcc}% للأسود.`;
    }

    return {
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
      coachVerdictAr,
      depth: pass2Queue.length > 0 ? pass2Depth : pass1Depth,
      analyzedAt: new Date().toISOString(),
    };
  } finally {
    engine.terminate();
  }
}

export { CLASSIFICATION_META };
