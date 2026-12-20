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
  clockSec?: number | null;
  timeSpentSec?: number | null;
}

export interface ParsedGame {
  pgn: string;
  initialFen: string;
  headers: Record<string, string>;
  result: string;
  moves: ParsedMoveStep[];
  baseSeconds?: number | null;
}

export interface ExtractedMoveClocks {
  clocksSec: Array<number | null>;
  timeSpentSec: Array<number | null>;
  baseSeconds: number | null;
  incrementSeconds: number;
}

export function parseTimeControlHeader(
  timeControl?: string
): { baseSeconds: number | null; incrementSeconds: number } {
  if (!timeControl) return { baseSeconds: null, incrementSeconds: 0 };
  const trimmed = timeControl.trim();
  const match = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(trimmed);
  if (!match) return { baseSeconds: null, incrementSeconds: 0 };
  const base = Number(match[1]);
  const inc = match[2] ? Number(match[2]) : 0;
  return {
    baseSeconds: Number.isFinite(base) && base > 0 ? base : null,
    incrementSeconds: Number.isFinite(inc) && inc >= 0 ? inc : 0,
  };
}

function parseClkTagSeconds(comment: string): number | null {
  const m = /\[%clk\s+(\d+):(\d+)(?::(\d+(?:\.\d+)?))?\s*\]/i.exec(comment);
  if (!m) return null;
  const p1 = Number(m[1]);
  const p2 = Number(m[2]);
  const p3 = m[3] !== undefined ? Number(m[3]) : null;
  const total = p3 !== null ? p1 * 3600 + p2 * 60 + p3 : p1 * 60 + p2;
  return Number.isFinite(total) && total >= 0 ? total : null;
}

/**
 * Extracts per-ply remaining clocks and time-spent durations aligned 1-to-1
 * with mainline moves, ignoring nested variations and non-clock comments.
 */
export function extractMoveClocksFromPgn(pgn: string): ExtractedMoveClocks {
  const tcMatch = /^\s*\[TimeControl\s+"([^"]*)"\]\s*$/m.exec(pgn);
  const { baseSeconds, incrementSeconds } = parseTimeControlHeader(tcMatch?.[1]);

  // Strip header lines
  let body = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, " ");
  // Strip line comments (;)
  body = body.replace(/;[^\n]*/g, " ");

  const clocksSec: Array<number | null> = [];
  let i = 0;
  const n = body.length;
  let lastMoveIndex = -1;

  const isResultToken = (tok: string) =>
    tok === "1-0" || tok === "0-1" || tok === "1/2-1/2" || tok === "*";

  while (i < n) {
    const ch = body[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    // Skip nested variations (...)
    if (ch === "(") {
      let depth = 1;
      i++;
      while (i < n && depth > 0) {
        if (body[i] === "{") {
          while (i < n && body[i] !== "}") i++;
        } else if (body[i] === "(") {
          depth++;
        } else if (body[i] === ")") {
          depth--;
        }
        i++;
      }
      continue;
    }
    // Parse comment block {...} and attach [%clk] to the preceding move
    if (ch === "{") {
      const start = i + 1;
      i++;
      while (i < n && body[i] !== "}") i++;
      const comment = body.slice(start, i);
      if (i < n) i++;
      if (lastMoveIndex >= 0 && clocksSec[lastMoveIndex] === null) {
        const clk = parseClkTagSeconds(comment);
        if (clk !== null) {
          clocksSec[lastMoveIndex] = clk;
        }
      }
      continue;
    }
    // Read next whitespace/delimiter-separated token
    const start = i;
    while (i < n && !/[\s{}()]/.test(body[i])) i++;
    const tok = body.slice(start, i);
    if (!tok) continue;
    // Skip move numbers (e.g. "1.", "23...", "12.e4") and NAGs ("$1")
    if (tok.startsWith("$") || isResultToken(tok)) continue;
    if (/^\d+\.+$/.test(tok)) continue;
    const stripped = tok.replace(/^\d+\.+/, "");
    if (!stripped) continue;
    // Record mainline move slot
    clocksSec.push(null);
    lastMoveIndex = clocksSec.length - 1;
  }

  const timeSpentSec: Array<number | null> = [];
  let prevWhiteClock: number | null = baseSeconds;
  let prevBlackClock: number | null = baseSeconds;

  for (let idx = 0; idx < clocksSec.length; idx++) {
    const clk = clocksSec[idx];
    const isWhite = idx % 2 === 0;
    const prevClock = isWhite ? prevWhiteClock : prevBlackClock;
    if (clk !== null && prevClock !== null) {
      const isFirstForColor = idx < 2;
      const spent = isFirstForColor
        ? Math.max(0, prevClock - clk)
        : Math.max(0, prevClock + incrementSeconds - clk);
      timeSpentSec.push(Math.round(spent * 10) / 10);
    } else {
      timeSpentSec.push(null);
    }
    if (clk !== null) {
      if (isWhite) prevWhiteClock = clk;
      else prevBlackClock = clk;
    }
  }

  return { clocksSec, timeSpentSec, baseSeconds, incrementSeconds };
}

export function formatMoveTimeSpent(seconds: number): string {
  const safe = Math.max(0, seconds);
  if (safe >= 60) {
    const mins = Math.floor(safe / 60);
    const secs = Math.floor(safe % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }
  return `${safe.toFixed(1)}s`;
}

export function formatClockDisplay(seconds: number): string {
  const safe = Math.max(0, seconds);
  if (safe >= 3600) {
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = Math.floor(safe % 60);
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  if (safe < 10 && Math.abs(safe - Math.round(safe)) >= 0.05) {
    const whole = Math.floor(safe);
    const tenth = Math.floor((safe - whole) * 10);
    return `0:${String(whole).padStart(2, "0")}.${tenth}`;
  }
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export interface PlayerClocksSnapshot {
  whiteSec: number | null;
  blackSec: number | null;
  hasAnyClock: boolean;
}

export function getClocksAtPly(
  moves: Array<{ ply: number; color: "w" | "b"; clockSec?: number | null }>,
  currentPly: number,
  baseSeconds?: number | null
): PlayerClocksSnapshot {
  const hasAnyClock = moves.some(
    (m) => typeof m.clockSec === "number" && Number.isFinite(m.clockSec)
  );
  if (!hasAnyClock) {
    return { whiteSec: null, blackSec: null, hasAnyClock: false };
  }

  let whiteSec: number | null =
    typeof baseSeconds === "number" && Number.isFinite(baseSeconds) && baseSeconds > 0
      ? baseSeconds
      : null;
  let blackSec: number | null = whiteSec;

  for (const m of moves) {
    if (m.ply > currentPly) break;
    if (typeof m.clockSec === "number" && Number.isFinite(m.clockSec)) {
      if (m.color === "w") whiteSec = m.clockSec;
      else blackSec = m.clockSec;
    }
  }

  // Fallback if PGN has clock comments but no TimeControl header: show each side's first recorded clock at ply 0
  if (whiteSec === null) {
    const firstW = moves.find(
      (m) => m.color === "w" && typeof m.clockSec === "number" && Number.isFinite(m.clockSec)
    );
    if (firstW && typeof firstW.clockSec === "number") whiteSec = firstW.clockSec;
  }
  if (blackSec === null) {
    const firstB = moves.find(
      (m) => m.color === "b" && typeof m.clockSec === "number" && Number.isFinite(m.clockSec)
    );
    if (firstB && typeof firstB.clockSec === "number") blackSec = firstB.clockSec;
  }

  return { whiteSec, blackSec, hasAnyClock: true };
}

export function isTimeTroubleClock(
  clockSec: number | null | undefined,
  baseSeconds: number | null | undefined
): boolean {
  if (clockSec === null || clockSec === undefined || !Number.isFinite(clockSec)) {
    return false;
  }
  if (clockSec <= 15) return true;
  if (baseSeconds && baseSeconds >= 180) {
    return clockSec <= Math.min(30, baseSeconds * 0.1);
  }
  return false;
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
  const extractedClocks = extractMoveClocksFromPgn(cleaned);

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
      clockSec: extractedClocks.clocksSec[idx] ?? null,
      timeSpentSec: extractedClocks.timeSpentSec[idx] ?? null,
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
    baseSeconds: extractedClocks.baseSeconds,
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
