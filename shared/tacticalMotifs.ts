import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import type { TacticalMotifSummary } from "./chess";

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_AR_SINGULAR: Record<PieceSymbol, string> = {
  p: "بيدق",
  n: "حصان",
  b: "فيل",
  r: "قلعة",
  q: "وزير",
  k: "ملك",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function findHangingPieces(board: Chess, targetColor: Color): string[] {
  const attackerColor: Color = targetColor === "w" ? "b" : "w";
  const hanging: string[] = [];

  for (const row of board.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== targetColor || sq.type === "k" || sq.type === "p") {
        continue;
      }
      const attackers = board.attackers(sq.square, attackerColor);
      if (attackers.length === 0) continue;
      const defenders = board.attackers(sq.square, targetColor);
      if (defenders.length === 0) {
        hanging.push(`${PIECE_AR_SINGULAR[sq.type]} (${sq.square})`);
      }
    }
  }
  return hanging;
}

function getKingZonePressure(board: Chess, kingColor: Color): number {
  const attackerColor: Color = kingColor === "w" ? "b" : "w";
  const kingSquares = board.findPiece({ type: "k", color: kingColor });
  if (kingSquares.length === 0) return 0;

  const kingSq = kingSquares[0];
  const kf = FILES.indexOf(kingSq[0]);
  const kr = Number(kingSq[1]);
  let pressure = 0;

  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      const nf = kf + df;
      const nr = kr + dr;
      if (nf < 0 || nf > 7 || nr < 1 || nr > 8) continue;
      const sq = `${FILES[nf]}${nr}` as Square;
      pressure += board.attackers(sq, attackerColor).length;
    }
  }
  return pressure;
}

function findPassedPawns(board: Chess): { white: string[]; black: string[] } {
  const whitePawns: Array<{ fileIdx: number; rank: number; sq: string }> = [];
  const blackPawns: Array<{ fileIdx: number; rank: number; sq: string }> = [];

  for (const row of board.board()) {
    for (const sq of row) {
      if (!sq || sq.type !== "p") continue;
      const fileIdx = FILES.indexOf(sq.square[0]);
      const rank = Number(sq.square[1]);
      if (sq.color === "w") {
        whitePawns.push({ fileIdx, rank, sq: sq.square });
      } else {
        blackPawns.push({ fileIdx, rank, sq: sq.square });
      }
    }
  }

  const white = whitePawns
    .filter(
      (wp) =>
        !blackPawns.some(
          (bp) =>
            Math.abs(bp.fileIdx - wp.fileIdx) <= 1 && bp.rank > wp.rank
        )
    )
    .map((p) => p.sq);

  const black = blackPawns
    .filter(
      (bp) =>
        !whitePawns.some(
          (wp) =>
            Math.abs(wp.fileIdx - bp.fileIdx) <= 1 && wp.rank < bp.rank
        )
    )
    .map((p) => p.sq);

  return { white, black };
}

function detectPinOrSkewerFromSquare(
  board: Chess,
  fromSq: Square,
  attackerColor: Color
): boolean {
  const piece = board.get(fromSq);
  if (!piece || (piece.type !== "b" && piece.type !== "r" && piece.type !== "q")) {
    return false;
  }

  const enemyColor: Color = attackerColor === "w" ? "b" : "w";
  const dirs: Array<[number, number]> = [];
  if (piece.type === "r" || piece.type === "q") {
    dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  }
  if (piece.type === "b" || piece.type === "q") {
    dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  }

  const startFile = FILES.indexOf(fromSq[0]);
  const startRank = Number(fromSq[1]);

  for (const [df, dr] of dirs) {
    let firstEnemy: { type: PieceSymbol } | null = null;
    for (let step = 1; step < 8; step++) {
      const f = startFile + df * step;
      const r = startRank + dr * step;
      if (f < 0 || f > 7 || r < 1 || r > 8) break;
      const sq = `${FILES[f]}${r}` as Square;
      const p = board.get(sq);
      if (!p) continue;

      if (p.color === attackerColor) break;

      if (!firstEnemy) {
        firstEnemy = { type: p.type };
      } else {
        // Two enemy pieces aligned on ray!
        if (
          p.type === "k" ||
          PIECE_VALUES[p.type] > PIECE_VALUES[firstEnemy.type] ||
          (firstEnemy.type === "k" && PIECE_VALUES[p.type] >= 3)
        ) {
          return true;
        }
        break;
      }
    }
  }

  return false;
}

function detectForkFromSquare(
  board: Chess,
  fromSq: Square,
  attackerColor: Color
): boolean {
  const enemyColor: Color = attackerColor === "w" ? "b" : "w";
  let targets = 0;

  for (const row of board.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== enemyColor) continue;
      if (sq.type !== "k" && PIECE_VALUES[sq.type] < 3) continue;
      if (board.attackers(sq.square, attackerColor).includes(fromSq)) {
        targets++;
      }
    }
  }
  return targets >= 2;
}

export function extractTacticalMotifs(params: {
  fenBefore: string;
  moveSan: string;
  bestMoveUci?: string | null;
  bestMoveSan?: string | null;
}): TacticalMotifSummary {
  const { fenBefore, moveSan, bestMoveUci, bestMoveSan } = params;

  const boardBefore = new Chess(fenBefore);
  const playerColor = boardBefore.turn();
  const enemyColor: Color = playerColor === "w" ? "b" : "w";

  const boardAfter = new Chess(fenBefore);
  let playedMove: ReturnType<Chess["move"]> | null = null;
  try {
    playedMove = boardAfter.move(moveSan);
  } catch {
    playedMove = null;
  }

  const isCheck = boardAfter.inCheck();
  const isCheckmate = boardAfter.isCheckmate();
  const capturedPiece = playedMove?.captured
    ? PIECE_AR_SINGULAR[playedMove.captured]
    : undefined;
  const castled = moveSan.startsWith("O-O");

  const castlingBefore = fenBefore.split(" ")[2] || "-";
  const castlingAfter = boardAfter.fen().split(" ")[2] || "-";
  const playerCastleChars = playerColor === "w" ? /[KQ]/ : /[kq]/;
  const hadCastling = playerCastleChars.test(castlingBefore);
  const hasCastlingAfter = playerCastleChars.test(castlingAfter);
  const lostCastlingRights = Boolean(!castled && hadCastling && !hasCastlingAfter);

  const hangingBeforeFriendly = findHangingPieces(boardBefore, playerColor);
  const hangingFriendlySquares = findHangingPieces(boardAfter, playerColor);
  const hangingEnemySquares = findHangingPieces(boardAfter, enemyColor);
  const newlyLeftHanging = hangingFriendlySquares.filter(
    (item) => !hangingBeforeFriendly.includes(item)
  );

  const pressureBefore = getKingZonePressure(boardBefore, playerColor);
  const pressureAfter = getKingZonePressure(boardAfter, playerColor);
  const kingZonePressureDelta = pressureAfter - pressureBefore;

  const passedPawns = findPassedPawns(boardAfter);

  // Inspect Stockfish's best move motifs on fenBefore
  const bestMoveMotifs: string[] = [];
  if (bestMoveUci && bestMoveUci.length >= 4) {
    try {
      const sim = new Chess(fenBefore);
      const from = bestMoveUci.slice(0, 2) as Square;
      const to = bestMoveUci.slice(2, 4) as Square;
      const promotion =
        bestMoveUci.length > 4 ? bestMoveUci[4] : undefined;
      const bestMoveObj = sim.move({ from, to, promotion });

      if (bestMoveObj) {
        if (sim.isCheckmate()) {
          bestMoveMotifs.push("كش مات مباشرة");
        } else if (sim.inCheck()) {
          bestMoveMotifs.push("كش للملك");
        }
        if (bestMoveObj.captured) {
          bestMoveMotifs.push(
            `أسر ${PIECE_AR_SINGULAR[bestMoveObj.captured]}`
          );
        }
        if (bestMoveObj.isPromotion()) {
          bestMoveMotifs.push("ترقية بيدق");
        }
        if (detectForkFromSquare(sim, to, playerColor)) {
          bestMoveMotifs.push("شوكة / هجوم مزدوج");
        }
        if (detectPinOrSkewerFromSquare(sim, to, playerColor)) {
          bestMoveMotifs.push("ربط أو اختراق تكتيكي");
        }
      }
    } catch {
      // ignore invalid UCI on mismatched FEN
    }
  }

  const factsAr: string[] = [];
  if (isCheckmate) {
    factsAr.push("النقلة تنفذ كش مات مباشرة.");
  } else if (isCheck) {
    factsAr.push("النقلة تعطي كشًا للملك المنافس.");
  }
  if (castled) {
    factsAr.push("تؤمّن النقلة الملك عبر التبييت وتفعّل القلعة.");
  } else if (lostCastlingRights) {
    factsAr.push("يفقد اللاعب حق التبييت بعد هذه النقلة.");
  }
  if (capturedPiece) {
    factsAr.push(`تم أسر ${capturedPiece} بهذه النقلة.`);
  }
  if (newlyLeftHanging.length > 0) {
    factsAr.push(
      `تركت النقلة قطعة غير محمية: ${newlyLeftHanging.join("، ")}.`
    );
  }
  if (hangingEnemySquares.length > 0) {
    factsAr.push(
      `توجد قطع مكشوفة لدى المنافس: ${hangingEnemySquares.join("، ")}.`
    );
  }
  if (kingZonePressureDelta >= 2) {
    factsAr.push("ازداد الضغط الهجومي حول مربع الملك بعد النقلة.");
  }
  if (passedPawns.white.length > 0) {
    factsAr.push(`بيادق سالكة للأبيض: ${passedPawns.white.join("، ")}.`);
  }
  if (passedPawns.black.length > 0) {
    factsAr.push(`بيادق سالكة للأسود: ${passedPawns.black.join("، ")}.`);
  }
  if (
    bestMoveMotifs.length > 0 &&
    bestMoveSan &&
    bestMoveSan !== moveSan
  ) {
    factsAr.push(
      `النقلة الأفضل (${bestMoveSan}) تتيح: ${bestMoveMotifs.join("، ")}.`
    );
  }

  return {
    isCheck,
    isCheckmate,
    capturedPiece,
    castled,
    lostCastlingRights,
    hangingFriendlySquares,
    hangingEnemySquares,
    newlyLeftHanging,
    kingZonePressureDelta,
    passedPawns,
    bestMoveMotifs,
    factsAr,
  };
}
