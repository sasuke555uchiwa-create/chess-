import { Chess, DEFAULT_POSITION } from "chess.js";
import {
  getClassificationLabel,
  type AppLanguage,
  type GameReviewResult,
} from "@shared/chess";

export const SAMPLE_TRAINING_PGN = `[Event "The Opera Game"]
[Site "Paris"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl & Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

export const SAMPLE_FEN_PGN = `[Event "Tactical Mate Setup"]
[Site "Mirqab Studio"]
[White "White"]
[Black "Black"]
[FEN "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"]
[SetUp "1"]
[Result "1-0"]

4. Qxf7# 1-0`;

export interface ParsedMoveStep {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedGame {
  pgn: string;
  initialFen: string;
  headers: Record<string, string>;
  result: string;
  moves: ParsedMoveStep[];
}

export function parsePgnGame(rawPgn: string, lang: AppLanguage = "en"): ParsedGame {
  const cleaned = rawPgn.trim();
  if (!cleaned) {
    throw new Error(
      lang === "ar"
        ? "حقل PGN فارغ. الرجاء لصق نص المباراة أو استيراد رابط."
        : lang === "fr"
          ? "Le champ PGN est vide. Collez une partie ou importez un lien."
          : "PGN field is empty. Paste game moves or import a URL."
    );
  }

  const chess = new Chess();
  try {
    chess.loadPgn(cleaned);
  } catch {
    throw new Error(
      lang === "ar"
        ? "تعذّر قراءة نص PGN. تأكد من صحة تدوين النقلات أو صيغة FEN المرفقة."
        : lang === "fr"
          ? "Impossible de lire le PGN. Vérifiez la notation des coups ou l'en-tête FEN."
          : "Could not parse PGN. Check the move notation or FEN header."
    );
  }

  const headers = chess.getHeaders();
  const initialFen = headers.FEN ? headers.FEN : DEFAULT_POSITION;
  const history = chess.history({ verbose: true });

  if (history.length === 0) {
    throw new Error(
      lang === "ar"
        ? "المباراة لا تحتوي على أي نقلات صالحة للتحليل."
        : lang === "fr"
          ? "Cette partie ne contient aucun coup valide à analyser."
          : "This game contains no valid moves to analyze."
    );
  }

  const startTurnOffset = initialFen.split(" ")[1] === "b" ? 1 : 0;
  const baseMoveNumber = Number(initialFen.split(" ")[5]) || 1;

  const moves: ParsedMoveStep[] = history.map((m, idx) => {
    const ply = idx + 1;
    const totalHalfMoves = (baseMoveNumber - 1) * 2 + startTurnOffset + idx;
    const moveNumber = Math.floor(totalHalfMoves / 2) + 1;

    return {
      ply,
      moveNumber,
      color: m.color,
      san: m.san,
      uci: m.lan,
      from: m.from,
      to: m.to,
      fenBefore: m.before,
      fenAfter: m.after,
    };
  });

  const result =
    headers.Result && headers.Result !== "*"
      ? headers.Result
      : chess.isCheckmate()
        ? chess.turn() === "w"
          ? "0-1"
          : "1-0"
        : chess.isDraw()
          ? "1/2-1/2"
          : "*";

  return {
    pgn: cleaned,
    initialFen,
    headers,
    result,
    moves,
  };
}

export function exportAnnotatedPgn(
  review: GameReviewResult,
  lang: AppLanguage = "en"
): string {
  const chess = new Chess(review.initialFen);
  for (const [k, v] of Object.entries(review.headers)) {
    if (v) chess.setHeader(k, v);
  }
  const annotator =
    lang === "ar"
      ? "مِرقاب الشطرنج (Stockfish 18)"
      : "Mirqab Chess (Stockfish 18)";
  const bestLabel =
    lang === "ar" ? "الأفضل" : lang === "fr" ? "Meilleur" : "Best";
  const prefix = lang === "ar" ? "مِرقاب" : "Mirqab";

  chess.setHeader("Annotator", annotator);

  for (const move of review.moves) {
    const played = chess.move(move.san);
    if (!played) break;
    const clsLabel = getClassificationLabel(move.classification, lang);
    const evalStr =
      move.evalAfter.mate !== null
        ? `#${move.evalAfter.mate}`
        : `${move.evalAfter.cp >= 0 ? "+" : ""}${(move.evalAfter.cp / 100).toFixed(2)}`;
    const bestPart =
      move.bestMoveSan &&
      move.bestMoveSan !== move.san &&
      (move.classification === "inaccuracy" ||
        move.classification === "mistake" ||
        move.classification === "miss" ||
        move.classification === "blunder")
        ? ` | ${bestLabel}: ${move.bestMoveSan}`
        : "";

    chess.setComment(`${prefix}: [${clsLabel}] (${evalStr})${bestPart}`);
  }

  return chess.pgn({ maxWidth: 80, newline: "\n" });
}

export function isLightSquare(square: string): boolean {
  const fileIdx = "abcdefgh".indexOf(square[0]);
  const rankNum = Number(square[1]);
  if (fileIdx < 0 || !Number.isFinite(rankNum)) return false;
  return (fileIdx + rankNum) % 2 === 0;
}
