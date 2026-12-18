import { Chess } from "chess.js";
import type { CoachSampleGame } from "@shared/chess";
import { parsePgnGame } from "@/lib/pgnUtils";

export interface BidiSegment {
  text: string;
  ltr: boolean;
}

/**
 * Splits plain text fragments inside Coach Markdown so chess notation
 * (e.g. Nf3, O-O, 12...Nc6, 4.Qxf7#), ECO codes (e.g. C50, B90), and signed
 * decimal evaluations (e.g. -2.2, +1.4) are isolated inside LTR spans when
 * rendered in Arabic RTL.
 */
const LTR_TOKEN_REGEX =
  /(\b\d+(?:\.\.\.|\.\s*\.\.\.|…|\.)\s*(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*)|\b(?:O-O-O|O-O)\b|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[a-h]x[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[A-E]\d{2}\b|(?:^|(?<=[\s([{:,"'«/\u060C\u061B—–]))[-+]\d+(?:\.\d+)?%?(?=$|[\s).,;:\]}»"'/\u060C\u061B\u061F!?—–]))/g;

export function splitBidiChessSegments(text: string): BidiSegment[] {
  if (!text) return [];
  const segments: BidiSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  LTR_TOKEN_REGEX.lastIndex = 0;

  while ((match = LTR_TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), ltr: false });
    }
    segments.push({ text: match[0], ltr: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), ltr: false });
  }

  return segments;
}

export function formatCpAsPawns(cp: number, signed = false): string {
  const pawns = cp / 100;
  const fixed = pawns.toFixed(1);
  if (signed && pawns > 0) return `+${fixed}`;
  return fixed;
}

/**
 * Finds CoachSampleGame objects referenced inside an AI Coach markdown reply
 * (either by URL / platform game ID, or by move notation + opening/ECO mention).
 */
export function findCitedSampleGames(
  replyText: string,
  sampleGames: CoachSampleGame[]
): CoachSampleGame[] {
  if (!replyText || !Array.isArray(sampleGames) || sampleGames.length === 0) {
    return [];
  }

  const normalizedReply = replyText.toLowerCase();
  const matched: CoachSampleGame[] = [];
  const seenIds = new Set<string>();

  for (const game of sampleGames) {
    if (!game || seenIds.has(game.id)) continue;

    const cleanUrl = (game.url || "").trim().toLowerCase();
    const rawIdSuffix = game.id.includes(":")
      ? game.id.split(":").pop()?.toLowerCase() || ""
      : game.id.toLowerCase();

    const urlMatched =
      (cleanUrl.length > 8 && normalizedReply.includes(cleanUrl)) ||
      (rawIdSuffix.length >= 6 && normalizedReply.includes(rawIdSuffix));

    const cleanMove = (game.worstBlunderMove || "")
      .replace(/^\d+\.+/, "")
      .toLowerCase();
    const fullMove = (game.worstBlunderMove || "").toLowerCase();
    const ecoLower = (game.eco || "").toLowerCase();
    const openingLower = (game.openingName || "").toLowerCase();

    const moveMatched =
      (fullMove.length >= 3 && normalizedReply.includes(fullMove)) ||
      (cleanMove.length >= 2 && normalizedReply.includes(cleanMove));
    const openingMatched =
      (ecoLower.length === 3 && normalizedReply.includes(ecoLower)) ||
      (openingLower.length >= 5 && normalizedReply.includes(openingLower));

    if (urlMatched || (moveMatched && openingMatched)) {
      seenIds.add(game.id);
      matched.push(game);
      if (matched.length >= 3) break;
    }
  }

  return matched;
}

const STREAM_COMPLETE_FOLLOWUPS_RE = /<!--\s*FOLLOWUPS\s*:[\s\S]*?-->/gi;
const STREAM_TRAILING_COMMENT_RE = /\s*<!--(?:\s*F(?:O(?:L(?:L(?:O(?:W(?:U(?:P(?:S[\s\S]*)?)?)?)?)?)?)?)?)?$/i;

/**
 * Removes completed or partially streamed `<!--FOLLOWUPS:[...]-->` markers
 * before rendering markdown in the chat bubble.
 */
export function stripFollowUpMarkerForDisplay(text: string): string {
  if (!text) return "";
  return text
    .replace(STREAM_COMPLETE_FOLLOWUPS_RE, "")
    .replace(STREAM_TRAILING_COMMENT_RE, "")
    .trimEnd();
}

export interface SampleBlunderPreview {
  ply: number;
  fenBefore: string;
  playedSan: string;
  playedFrom: string;
  playedTo: string;
  orientation: "w" | "b";
}

/**
 * Extracts the exact FEN immediately before the cited game's worst blunder
 * so the user can inspect or test alternatives on a mini board.
 */
export function resolveSampleBlunderPreview(
  game: CoachSampleGame
): SampleBlunderPreview | null {
  if (!game?.pgn) return null;
  try {
    const parsed = parsePgnGame(game.pgn, "en");
    if (!parsed.moves || parsed.moves.length === 0) return null;

    let targetStep =
      typeof game.worstBlunderPly === "number" && game.worstBlunderPly > 0
        ? parsed.moves.find((m) => m.ply === game.worstBlunderPly)
        : undefined;

    if (!targetStep && game.worstBlunderMove) {
      const match = /^(\d+)\.{1,3}(.+)$/.exec(game.worstBlunderMove.trim());
      const targetNum = match ? Number(match[1]) : null;
      const targetSan = (match ? match[2] : game.worstBlunderMove).trim();
      targetStep = parsed.moves.find(
        (m) =>
          m.color === game.userColor &&
          m.san === targetSan &&
          (targetNum === null || m.moveNumber === targetNum)
      );
    }

    if (!targetStep) {
      targetStep =
        parsed.moves.find((m) => m.color === game.userColor) ??
        parsed.moves[0];
    }
    if (!targetStep) return null;

    const chess = new Chess(targetStep.fenBefore);
    const legalMatch = chess
      .moves({ verbose: true })
      .find((m) => m.san === targetStep!.san);

    return {
      ply: targetStep.ply,
      fenBefore: targetStep.fenBefore,
      playedSan: targetStep.san,
      playedFrom: legalMatch?.from ?? targetStep.from,
      playedTo: legalMatch?.to ?? targetStep.to,
      orientation: game.userColor,
    };
  } catch {
    return null;
  }
}
