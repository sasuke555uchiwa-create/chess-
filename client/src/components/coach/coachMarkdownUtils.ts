import type { CoachSampleGame } from "@shared/chess";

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
  /(\b\d+(?:\.\.\.|\.\s*\.\.\.|…|\.)\s*(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*)|\b(?:O-O-O|O-O)\b|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[a-h]x[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[a-h][1-8](?:=[QRBN])?[+#!?]*\b|\b[A-E]\d{2}\b|(?:^|(?<=[\s({:,"'«/\u060C\u061B—–[]))[-+]\d+(?:\.\d+)?%?(?=$|[\s).,;:\]}»"'/\u060C\u061B\u061F!?—–]))/g;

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
