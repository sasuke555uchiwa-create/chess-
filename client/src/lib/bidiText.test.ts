import { describe, expect, it } from "vitest";
import { splitBiDiChessTokens } from "./bidiText";

describe("splitBiDiChessTokens", () => {
  it("isolates numbered Black and White SAN moves inside Arabic sentences", () => {
    const input = "النقلة 10...cxb5 أفضل من 9.Bg5 و 10.Nxb5 في هذا الموقف.";
    const chessTokens = splitBiDiChessTokens(input)
      .filter((t) => t.isChess)
      .map((t) => t.text);

    expect(chessTokens).toEqual(["10...cxb5", "9.Bg5", "10.Nxb5"]);
  });

  it("isolates checks, checkmates, captures, castling, and spaced move numbers", () => {
    const input = "تضحية 20...Rxh3+ ثم 3. Qh1 أو O-O-O وتنتهي بـ Rd8#";
    const chessTokens = splitBiDiChessTokens(input)
      .filter((t) => t.isChess)
      .map((t) => t.text);

    expect(chessTokens).toEqual(["20...Rxh3+", "3. Qh1", "O-O-O", "Rd8#"]);
  });

  it("isolates signed evaluation numbers and mate scores without touching percentages", () => {
    const input = "تراجع التقييم من +0.5 إلى -3.16 بدقة 56.2% أو +M3";
    const chessTokens = splitBiDiChessTokens(input)
      .filter((t) => t.isChess)
      .map((t) => t.text);

    expect(chessTokens).toEqual(["+0.5", "-3.16", "+M3"]);
  });

  it("preserves exact original text when tokens are joined back", () => {
    const input = "بعد 10...cxb5 11.Bxb5+ كان e4 قويًا (-2.40).";
    const reconstructed = splitBiDiChessTokens(input)
      .map((t) => t.text)
      .join("");

    expect(reconstructed).toBe(input);
  });
});
