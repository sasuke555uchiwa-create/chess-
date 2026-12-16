import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import type { AppLanguage, TacticalMotifSummary } from "./chess";

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_LOCALIZED_SINGULAR: Record<
  AppLanguage,
  Record<PieceSymbol, string>
> = {
  en: {
    p: "pawn",
    n: "knight",
    b: "bishop",
    r: "rook",
    q: "queen",
    k: "king",
  },
  fr: {
    p: "pion",
    n: "cavalier",
    b: "fou",
    r: "tour",
    q: "dame",
    k: "roi",
  },
  ar: {
    p: "بيدق",
    n: "حصان",
    b: "فيل",
    r: "قلعة",
    q: "وزير",
    k: "ملك",
  },
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function findHangingPieces(
  board: Chess,
  targetColor: Color,
  language: AppLanguage
): string[] {
  const attackerColor: Color = targetColor === "w" ? "b" : "w";
  const hanging: string[] = [];
  const names = PIECE_LOCALIZED_SINGULAR[language] ?? PIECE_LOCALIZED_SINGULAR.en;

  for (const row of board.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== targetColor || sq.type === "k" || sq.type === "p") {
        continue;
      }
      const attackers = board.attackers(sq.square, attackerColor);
      if (attackers.length === 0) continue;
      const defenders = board.attackers(sq.square, targetColor);
      if (defenders.length === 0) {
        hanging.push(`${names[sq.type]} (${sq.square})`);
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
  language?: AppLanguage;
}): TacticalMotifSummary {
  const { fenBefore, moveSan, bestMoveUci, bestMoveSan, language = "en" } = params;
  const pieceNames =
    PIECE_LOCALIZED_SINGULAR[language] ?? PIECE_LOCALIZED_SINGULAR.en;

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
    ? pieceNames[playedMove.captured]
    : undefined;
  const castled = moveSan.startsWith("O-O");

  const castlingBefore = fenBefore.split(" ")[2] || "-";
  const castlingAfter = boardAfter.fen().split(" ")[2] || "-";
  const playerCastleChars = playerColor === "w" ? /[KQ]/ : /[kq]/;
  const hadCastling = playerCastleChars.test(castlingBefore);
  const hasCastlingAfter = playerCastleChars.test(castlingAfter);
  const lostCastlingRights = Boolean(!castled && hadCastling && !hasCastlingAfter);

  const hangingBeforeFriendly = findHangingPieces(boardBefore, playerColor, language);
  const hangingFriendlySquares = findHangingPieces(boardAfter, playerColor, language);
  const hangingEnemySquares = findHangingPieces(boardAfter, enemyColor, language);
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
          bestMoveMotifs.push(
            language === "ar"
              ? "كش مات مباشرة"
              : language === "fr"
                ? "échec et mat immédiat"
                : "immediate checkmate"
          );
        } else if (sim.inCheck()) {
          bestMoveMotifs.push(
            language === "ar"
              ? "كش للملك"
              : language === "fr"
                ? "échec au roi"
                : "check to the king"
          );
        }
        if (bestMoveObj.captured) {
          const cap = pieceNames[bestMoveObj.captured];
          bestMoveMotifs.push(
            language === "ar"
              ? `أسر ${cap}`
              : language === "fr"
                ? `capture (${cap})`
                : `capturing ${cap}`
          );
        }
        if (bestMoveObj.isPromotion()) {
          bestMoveMotifs.push(
            language === "ar"
              ? "ترقية بيدق"
              : language === "fr"
                ? "promotion de pion"
                : "pawn promotion"
          );
        }
        if (detectForkFromSquare(sim, to, playerColor)) {
          bestMoveMotifs.push(
            language === "ar"
              ? "شوكة / هجوم مزدوج"
              : language === "fr"
                ? "fourchette / attaque double"
                : "fork / double attack"
          );
        }
        if (detectPinOrSkewerFromSquare(sim, to, playerColor)) {
          bestMoveMotifs.push(
            language === "ar"
              ? "ربط أو اختراق تكتيكي"
              : language === "fr"
                ? "clouage ou enfilade"
                : "pin or skewer"
          );
        }
      }
    } catch {
      // ignore invalid UCI on mismatched FEN
    }
  }

  const facts: string[] = [];
  const sep = language === "ar" ? "، " : ", ";

  if (language === "fr") {
    if (isCheckmate) {
      facts.push("Ce coup inflige échec et mat immédiatement.");
    } else if (isCheck) {
      facts.push("Ce coup met le roi adverse en échec.");
    }
    if (castled) {
      facts.push("Le roque met le roi à l'abri et active la tour.");
    } else if (lostCastlingRights) {
      facts.push("Le joueur perd le droit de roquer après ce coup.");
    }
    if (capturedPiece) {
      facts.push(`Capture : ${capturedPiece}.`);
    }
    if (newlyLeftHanging.length > 0) {
      facts.push(`Pièce laissée sans défense : ${newlyLeftHanging.join(sep)}.`);
    }
    if (hangingEnemySquares.length > 0) {
      facts.push(`Pièces adverses sans défense : ${hangingEnemySquares.join(sep)}.`);
    }
    if (kingZonePressureDelta >= 2) {
      facts.push("La pression autour du roi a augmenté après ce coup.");
    }
    if (passedPawns.white.length > 0) {
      facts.push(`Pions passés blancs : ${passedPawns.white.join(sep)}.`);
    }
    if (passedPawns.black.length > 0) {
      facts.push(`Pions passés noirs : ${passedPawns.black.join(sep)}.`);
    }
    if (bestMoveMotifs.length > 0 && bestMoveSan && bestMoveSan !== moveSan) {
      facts.push(`Le meilleur coup (${bestMoveSan}) permet : ${bestMoveMotifs.join(sep)}.`);
    }
  } else if (language === "en") {
    if (isCheckmate) {
      facts.push("The move delivers immediate checkmate.");
    } else if (isCheck) {
      facts.push("The move gives check to the opposing king.");
    }
    if (castled) {
      facts.push("Castling safeguards the king and activates the rook.");
    } else if (lostCastlingRights) {
      facts.push("The player loses castling rights after this move.");
    }
    if (capturedPiece) {
      facts.push(`Captures a ${capturedPiece} on the board.`);
    }
    if (newlyLeftHanging.length > 0) {
      facts.push(`Leaves piece(s) undefended: ${newlyLeftHanging.join(sep)}.`);
    }
    if (hangingEnemySquares.length > 0) {
      facts.push(`Undefended enemy piece(s): ${hangingEnemySquares.join(sep)}.`);
    }
    if (kingZonePressureDelta >= 2) {
      facts.push("Attacking pressure around the king zone increased.");
    }
    if (passedPawns.white.length > 0) {
      facts.push(`White passed pawn(s): ${passedPawns.white.join(sep)}.`);
    }
    if (passedPawns.black.length > 0) {
      facts.push(`Black passed pawn(s): ${passedPawns.black.join(sep)}.`);
    }
    if (bestMoveMotifs.length > 0 && bestMoveSan && bestMoveSan !== moveSan) {
      facts.push(`Best move (${bestMoveSan}) creates: ${bestMoveMotifs.join(sep)}.`);
    }
  } else {
    if (isCheckmate) {
      facts.push("النقلة تنفذ كش مات مباشرة.");
    } else if (isCheck) {
      facts.push("النقلة تعطي كشًا للملك المنافس.");
    }
    if (castled) {
      facts.push("تؤمّن النقلة الملك عبر التبييت وتفعّل القلعة.");
    } else if (lostCastlingRights) {
      facts.push("يفقد اللاعب حق التبييت بعد هذه النقلة.");
    }
    if (capturedPiece) {
      facts.push(`تم أسر ${capturedPiece} بهذه النقلة.`);
    }
    if (newlyLeftHanging.length > 0) {
      facts.push(`تركت النقلة قطعة غير محمية: ${newlyLeftHanging.join(sep)}.`);
    }
    if (hangingEnemySquares.length > 0) {
      facts.push(`توجد قطع مكشوفة لدى المنافس: ${hangingEnemySquares.join(sep)}.`);
    }
    if (kingZonePressureDelta >= 2) {
      facts.push("ازداد الضغط الهجومي حول مربع الملك بعد النقلة.");
    }
    if (passedPawns.white.length > 0) {
      facts.push(`بيادق سالكة للأبيض: ${passedPawns.white.join(sep)}.`);
    }
    if (passedPawns.black.length > 0) {
      facts.push(`بيادق سالكة للأسود: ${passedPawns.black.join(sep)}.`);
    }
    if (bestMoveMotifs.length > 0 && bestMoveSan && bestMoveSan !== moveSan) {
      facts.push(`النقلة الأفضل (${bestMoveSan}) تتيح: ${bestMoveMotifs.join(sep)}.`);
    }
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
    factsAr: facts,
    facts,
    language,
  };
}
