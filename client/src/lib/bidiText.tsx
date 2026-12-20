import React from "react";

export interface BiDiTextToken {
  text: string;
  isChess: boolean;
}

/**
 * Matches chess notation tokens that frequently get reversed inside Arabic RTL prose:
 * - Numbered moves: `10...cxb5`, `10... cxb5`, `9.Bg5`, `9. Bg5`, `20...Rxh3+`
 * - Castling: `O-O-O`, `O-O`, `0-0-0`, `0-0`
 * - Piece / capture / promotion / check SAN moves: `Nxb5`, `Rxh3+`, `Qxf7#`, `exd5`, `e8=Q+`, `Bg5`
 * - Simple pawn moves with check/mate or standalone square targets like `e4`, `d5`, `c6`
 * - Signed engine evals: `-3.16`, `+1.20`, `+M3`, `-M2`
 */
const CHESS_TOKEN_PATTERN =
  /((?:\b\d{1,3}(?:\.{3}|\.)\s?)?(?:O-O-O|O-O|0-0-0|0-0|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])[+#]?|[a-h][1-8][+#])|\b\d{1,3}(?:\.{3}|\.)\s?[a-h][1-8][+#]?|[+-]M\d+|[+-]\d+\.\d{1,2}|\b[a-h][1-8]\b)/g;

export function splitBiDiChessTokens(text: string): BiDiTextToken[] {
  if (!text) return [];
  const tokens: BiDiTextToken[] = [];
  let lastIndex = 0;

  CHESS_TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = CHESS_TOKEN_PATTERN.exec(text);
  while (match !== null) {
    const start = match.index;
    const raw = match[0];
    if (start > lastIndex) {
      tokens.push({ text: text.slice(lastIndex, start), isChess: false });
    }
    tokens.push({ text: raw, isChess: true });
    lastIndex = start + raw.length;
    match = CHESS_TOKEN_PATTERN.exec(text);
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.slice(lastIndex), isChess: false });
  }
  return tokens;
}

export function renderBiDiChessText(text: string): React.ReactNode {
  const tokens = splitBiDiChessTokens(text);
  if (tokens.length === 0) return text;
  if (tokens.length === 1 && !tokens[0].isChess) return text;

  return tokens.map((tok, idx) =>
    tok.isChess ? (
      <span
        key={`bidi-${idx}`}
        dir="ltr"
        className="inline-block tabular-nums font-mono font-semibold"
      >
        {tok.text}
      </span>
    ) : (
      <React.Fragment key={`txt-${idx}`}>{tok.text}</React.Fragment>
    )
  );
}
