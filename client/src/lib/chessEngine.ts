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

function classifyMove(params: {
  ply: number;
  inOpeningBook: boolean;
  playedUci: string;
  bestMoveUci: string | null;
  winBefore: number;
  winAfter: number;
  cpFromPlayerBefore: number;
  cpLoss: number;
  evalAfter: EvalScore;
  color: "w" | "b";
  missedForcedMate: boolean;
  opponentJustBlundered: boolean;
  isCheckmate: boolean;
  isOnlyGoodMove: boolean;
  isSacrifice: boolean;
}): MoveClassification {
  const {
    ply,
    inOpeningBook,
    playedUci,
    bestMoveUci,
    winBefore,
    winAfter,
    cpFromPlayerBefore,
    cpLoss,
    evalAfter,
    color,
    missedForcedMate,
    opponentJustBlundered,
    isCheckmate,
    isOnlyGoodMove,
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

  if (isEngineTop) {
    if (isSacrifice && cpFromPlayerBefore < 700 && winAfter >= 44) {
      return "brilliant";
    }
    if (isOnlyGoodMove && winBefore >= 24 && winAfter >= 44) {
      return "great";
    }
    return "best";
  }

  // Near-best brilliant sacrifice
  if (
    isSacrifice &&
    cpFromPlayerBefore < 700 &&
    cpLoss <= 18 &&
    winDrop <= 2.2 &&
    winAfter >= 44
  ) {
    return "brilliant";
  }

  // Near-best only good move
  if (
    isOnlyGoodMove &&
    cpLoss <= 12 &&
    winDrop <= 1.5 &&
    winBefore >= 24 &&
    winAfter >= 44
  ) {
    return "great";
  }

  if (cpLoss <= 8 && winDrop <= 1.2) return "best";
  if (cpLoss <= 25 && winDrop <= 3.2) return "excellent";
  if (cpLoss <= 60 && winDrop <= 7.0) return "good";

  // Missed Win ("أضاعت فرصة"): failed to convert forced mate, decisive winning advantage,
  // or failed to punish opponent's immediate blunder/mistake while remaining at least equal
  if (
    (missedForcedMate && winAfter >= 46) ||
    (winBefore >= 72 && winDrop >= 12 && winAfter >= 46) ||
    (opponentJustBlundered && winBefore >= 60 && winDrop >= 11 && winAfter >= 45)
  ) {
    return "miss";
  }

  if (cpLoss <= 120 && winDrop <= 13.0) return "inaccuracy";
  if (cpLoss <= 240 && winDrop <= 23.0) return "mistake";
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

export class StockfishWorkerEngine {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = new Worker("/stockfish/stockfish-18-lite-single.js");
        this.worker = worker;

        let gotUciOk = false;
        const timeout = setTimeout(() => {
          reject(
            new Error(
              "تجاوز محرك Stockfish مهلة التهيئة. تحقق من اتصال الشبكة ثم أعد المحاولة."
            )
          );
        }, 25000);

        const onMessage = (event: MessageEvent<string>) => {
          const line = String(event.data || "").trim();
          if (line === "uciok") {
            gotUciOk = true;
            worker.postMessage("isready");
          } else if (line === "readyok" && gotUciOk) {
            clearTimeout(timeout);
            worker.removeEventListener("message", onMessage);
            resolve();
          }
        };

        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", () => {
          clearTimeout(timeout);
          this.readyPromise = null;
          reject(
            new Error(
              "تعذّر تشغيل عامل محرك Stockfish 18 داخل المتصفح. قد يمنع المتصفح WebAssembly أو العامل الخلفي."
            )
          );
        });

        worker.postMessage("uci");
      } catch {
        this.readyPromise = null;
        reject(
          new Error(
            "تعذّر إنشاء عامل محرك Stockfish 18 في هذا المتصفح."
          )
        );
      }
    });

    return this.readyPromise;
  }

  evaluatePosition(
    fen: string,
    depth = 11,
    multiPv = 1
  ): Promise<PositionEvalResult> {
    const task = this.queue.then(() =>
      this.runEvaluation(fen, depth, multiPv)
    );
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async runEvaluation(
    fen: string,
    depth: number,
    multiPv: number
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
        const top = linesMap.get(1);
        resolve({
          evalScore: top?.evalScore ?? { cp: 0, mate: null },
          bestMoveUci,
          bestMoveSan: bestMoveUci
            ? uciLineToSan(fen, [bestMoveUci])[0] ?? null
            : null,
          lines: Array.from(linesMap.values()).sort(
            (a, b) => a.multipv - b.multipv
          ),
        });
      }, 15000);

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

function estimateElo(accuracy: number, baseRating?: string): number {
  const parsed = Number(baseRating);
  const anchor = Number.isFinite(parsed) && parsed > 400 ? parsed : 1450;
  const accuracyFactor = (accuracy - 72) * 14;
  return Math.max(
    400,
    Math.min(2950, Math.round((anchor + accuracyFactor) / 10) * 10)
  );
}

const avgOrNull = (arr: number[]): number | null =>
  arr.length === 0
    ? null
    : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

export async function analyzeGameWithStockfish(
  rawPgn: string,
  options: { depth?: number; id?: string } = {},
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal
): Promise<GameReviewResult> {
  const depth = options.depth ?? 11;
  const parsed = parsePgnGame(rawPgn);
  const opening = !parsed.headers.FEN
    ? detectOpening(parsed.moves.map((m) => m.san))
    : null;
  const engine = new StockfishWorkerEngine();

  try {
    await engine.init();

    const totalPositions = parsed.moves.length + 1;
    const positionEvals: PositionEvalResult[] = [];

    for (let i = 0; i < totalPositions; i++) {
      if (signal?.aborted) {
        throw new Error("تم إيقاف التحليل.");
      }

      const fen =
        i === 0 ? parsed.initialFen : parsed.moves[i - 1].fenAfter;
      const boardCheck = new Chess(fen);

      if (boardCheck.isCheckmate()) {
        const winnerSign = boardCheck.turn() === "w" ? -1 : 1;
        positionEvals.push({
          evalScore: { cp: winnerSign * 10000, mate: winnerSign * 1 },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else if (boardCheck.isDraw()) {
        positionEvals.push({
          evalScore: { cp: 0, mate: null },
          bestMoveUci: null,
          bestMoveSan: null,
          lines: [],
        });
      } else {
        const res = await engine.evaluatePosition(fen, depth, 2);
        positionEvals.push(res);
      }

      onProgress?.(i + 1, totalPositions);
    }

    const whiteCounts = emptyCounts();
    const blackCounts = emptyCounts();
    const whiteMoveAccs: number[] = [];
    const blackMoveAccs: number[] = [];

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

      const secondLine = beforeRes.lines[1];
      const isOnlyGoodMove = Boolean(
        secondLine &&
          Math.abs(
            evalToWinProbability(beforeRes.evalScore) -
              evalToWinProbability(secondLine.evalScore)
          ) >= 12
      );

      const boardBefore = new Chess(step.fenBefore);
      const targetPiece = boardBefore.get(step.to as Square);
      const movedPiece = boardBefore.get(step.from as Square);
      const enemyColor: "w" | "b" = step.color === "w" ? "b" : "w";
      const enemyAttackersAfter = boardAfter.attackers(
        step.to as Square,
        enemyColor
      ).length;
      const friendlyDefendersAfter = boardAfter.attackers(
        step.to as Square,
        step.color
      ).length;
      const isSacrifice = Boolean(
        movedPiece &&
          PIECE_VALUES[movedPiece.type] >= 3 &&
          enemyAttackersAfter > 0 &&
          (!targetPiece ||
            PIECE_VALUES[movedPiece.type] > PIECE_VALUES[targetPiece.type]) &&
          (friendlyDefendersAfter < enemyAttackersAfter ||
            PIECE_VALUES[movedPiece.type] >= 5)
      );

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
        cpFromPlayerBefore,
        cpLoss,
        evalAfter,
        color: step.color,
        missedForcedMate,
        opponentJustBlundered,
        isCheckmate,
        isOnlyGoodMove,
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

      if (step.color === "w") {
        whiteCounts[classification]++;
        whiteMoveAccs.push(moveAcc);
        whitePhase[phaseKey].push(moveAcc);
      } else {
        blackCounts[classification]++;
        blackMoveAccs.push(moveAcc);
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
        pvSan: beforeRes.lines[0]?.pvSan ?? [],
        pvUci: beforeRes.lines[0]?.pvUci ?? [],
        cpLoss,
        classification,
        tacticalTagAr: tactical.tacticalTagAr,
        explanationAr,
      };
    });

    const whiteAcc = avgOrNull(whiteMoveAccs) ?? 0;
    const blackAcc = avgOrNull(blackMoveAccs) ?? 0;

    const white: PlayerSummary = {
      name: parsed.headers.White || "اللاعب الأبيض",
      rating: parsed.headers.WhiteElo,
      accuracy: whiteAcc,
      estimatedElo: estimateElo(whiteAcc, parsed.headers.WhiteElo),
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
      estimatedElo: estimateElo(blackAcc, parsed.headers.BlackElo),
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
      result: parsed.result,
      moves: analyzedMoves,
      criticalPlies: scoredMoments.map((x) => x.ply),
      coachVerdictAr,
      depth,
      analyzedAt: new Date().toISOString(),
    };
  } finally {
    engine.terminate();
  }
}

export { CLASSIFICATION_META };
