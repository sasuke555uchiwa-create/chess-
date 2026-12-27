import { describe, expect, it } from "vitest";
import {
  clampBoardBadgeCenter,
  detectShareSourcePlatform,
  extractSanPieceType,
  formatPgnDateLabel,
  formatPgnTimeControlLabel,
  formatPlayerInitials,
  formatSpotlightMoveNotation,
  formatSpotlightMoveParts,
  getMoveSpotlightHeadline,
  getShareCardDimensions,
  parseFenPlacement,
  resolveSpotlightPalette,
  squareToBoardCoords,
  stripLeadingSanPieceLetter,
} from "./shareCardGenerator";

describe("shareCardGenerator helpers", () => {
  it("returns crisp 1200x630 and 1080x1080 sizes", () => {
    expect(getShareCardDimensions("16:9")).toEqual({ width: 1200, height: 630 });
    expect(getShareCardDimensions("1:1")).toEqual({ width: 1080, height: 1080 });
  });

  it("decodes starting position FEN and piece colors accurately", () => {
    const board = parseFenPlacement(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
    expect(board[0][0]).toEqual({ color: "b", type: "r" });
    expect(board[0][4]).toEqual({ color: "b", type: "k" });
    expect(board[4][4]).toEqual({ color: "w", type: "p" });
    expect(board[6][4]).toBeNull();
    expect(board[7][4]).toEqual({ color: "w", type: "k" });
  });

  it("flips squareToBoardCoords cleanly for White vs Black orientation", () => {
    expect(squareToBoardCoords("a1", "w")).toEqual({ col: 0, row: 7 });
    expect(squareToBoardCoords("h8", "w")).toEqual({ col: 7, row: 0 });
    expect(squareToBoardCoords("a1", "b")).toEqual({ col: 7, row: 0 });
    expect(squareToBoardCoords("h8", "b")).toEqual({ col: 0, row: 7 });
    expect(squareToBoardCoords("z9", "w")).toBeNull();
  });

  it("matches badge colors for !!, !, ★, and checkmate", () => {
    const brilliant = resolveSpotlightPalette("brilliant", false);
    expect(brilliant.badgeSymbol).toBe("!!");
    expect(brilliant.accentHex).toBe("#26C2A3");

    const great = resolveSpotlightPalette("great", false);
    expect(great.badgeSymbol).toBe("!");
    expect(great.accentHex).toBe("#5C8BB0");

    const best = resolveSpotlightPalette("best", false);
    expect(best.badgeSymbol).toBe("★");
    expect(best.accentHex).toBe("#81B64C");

    const mate = resolveSpotlightPalette("best", true);
    expect(mate.badgeSymbol).toBe("#");
    expect(mate.accentHex).toBe("#F7C631");
  });

  it("formats localized headlines and move notation across en / fr / ar", () => {
    const brilliantMove = {
      template: "move" as const,
      fenAfter: "4k3/8/8/8/8/8/8/4K2R b - - 0 1",
      from: "g2",
      to: "g7",
      san: "Rxg7+",
      moveNumber: 17,
      color: "w" as const,
      classification: "brilliant" as const,
      playerName: "Paul Morphy",
    };
    expect(getMoveSpotlightHeadline(brilliantMove, "en")).toBe("Brilliant Move!");
    expect(getMoveSpotlightHeadline(brilliantMove, "fr")).toBe("Coup brillant !");
    expect(getMoveSpotlightHeadline(brilliantMove, "ar")).toBe("نقلة مدهشة!");
    expect(formatSpotlightMoveNotation(brilliantMove)).toBe("!! 17. Rxg7+");
  });

  it("extracts initials cleanly for single, multi-word, and Arabic usernames", () => {
    expect(formatPlayerInitials("Paul Morphy")).toBe("PM");
    expect(formatPlayerInitials("Hikaru")).toBe("HI");
    expect(formatPlayerInitials("أحمد الشريف")).toBe("أا");
    expect(formatPlayerInitials("")).toBe("MC");
  });

  it("detects Chess.com, Lichess, and unknown game origins cleanly", () => {
    expect(detectShareSourcePlatform({ site: "Chess.com" })).toBe("chesscom");
    expect(
      detectShareSourcePlatform({ link: "https://www.chess.com/game/live/12345" })
    ).toBe("chesscom");
    expect(
      detectShareSourcePlatform({ site: "https://lichess.org/abcdef12" })
    ).toBe("lichess");
    expect(detectShareSourcePlatform({ source: "lichess" })).toBe("lichess");
    expect(detectShareSourcePlatform({ site: "Paris" })).toBeNull();
    expect(detectShareSourcePlatform({})).toBeNull();
  });

  it("extracts SAN piece glyphs and formats PGN date & time control headers", () => {
    expect(extractSanPieceType("Qg1+")).toBe("q");
    expect(extractSanPieceType("Rxg7+")).toBe("r");
    expect(extractSanPieceType("Nxf7#")).toBe("n");
    expect(extractSanPieceType("Bxd7+")).toBe("b");
    expect(extractSanPieceType("Kf1")).toBe("k");
    expect(extractSanPieceType("O-O-O")).toBe("k");
    expect(extractSanPieceType("e4")).toBe("p");
    expect(extractSanPieceType("e8=Q+")).toBe("q");

    expect(formatPgnDateLabel("2025.03.14")).toBe("2025-03-14");
    expect(formatPgnDateLabel("1858.??.??")).toBe("1858");
    expect(formatPgnDateLabel("????.??.??")).toBeNull();

    expect(formatPgnTimeControlLabel("180+2")).toBe("3+2");
    expect(formatPgnTimeControlLabel("600")).toBe("10+0");
    expect(formatPgnTimeControlLabel("1/259200")).toBe("3d");
    expect(formatPgnTimeControlLabel("-")).toBeNull();
  });

  it("strips leading piece letters when a piece icon is rendered", () => {
    expect(stripLeadingSanPieceLetter("Qg1+")).toBe("g1+");
    expect(stripLeadingSanPieceLetter("Rxg7+")).toBe("xg7+");
    expect(stripLeadingSanPieceLetter("Bxd7+")).toBe("xd7+");
    expect(stripLeadingSanPieceLetter("Nxf7#")).toBe("xf7#");
    expect(stripLeadingSanPieceLetter("Kf1")).toBe("f1");
    expect(stripLeadingSanPieceLetter("e4")).toBe("e4");
    expect(stripLeadingSanPieceLetter("e8=Q+")).toBe("e8=Q+");
    expect(stripLeadingSanPieceLetter("O-O-O")).toBe("O-O-O");
    expect(stripLeadingSanPieceLetter("!!Qg1+")).toBe("g1+");
  });

  it("formats spotlight move parts with clean move prefixes and castling handling", () => {
    const blackQueenMove = {
      template: "move" as const,
      fenAfter: "4k3/8/8/8/8/8/8/4K1q1 w - - 0 18",
      from: "g4",
      to: "g1",
      san: "Qg1+",
      moveNumber: 17,
      color: "b" as const,
      classification: "brilliant" as const,
      playerName: "Player",
    };
    expect(formatSpotlightMoveParts(blackQueenMove, true)).toEqual({
      movePrefix: "17...",
      sanDisplay: "g1+",
      pieceType: "q",
      badgeSymbol: "!!",
    });
    expect(formatSpotlightMoveParts(blackQueenMove, false)).toEqual({
      movePrefix: "17...",
      sanDisplay: "Qg1+",
      pieceType: "q",
      badgeSymbol: "!!",
    });

    const whiteCastleMove = {
      template: "move" as const,
      fenAfter: "4k3/8/8/8/8/8/8/5RK1 b - - 1 16",
      from: "e1",
      to: "g1",
      san: "O-O",
      moveNumber: 16,
      color: "w" as const,
      classification: "best" as const,
      playerName: "Player",
    };
    expect(formatSpotlightMoveParts(whiteCastleMove, true)).toEqual({
      movePrefix: "16.",
      sanDisplay: "O-O",
      pieceType: null,
      badgeSymbol: "★",
    });
  });

  it("clamps floating board badges strictly inside all four board edges", () => {
    const boardX = 24;
    const boardY = 24;
    const boardSize = 582;
    const r = 26;
    const minCoord = boardX + r + 6;
    const maxCoord = boardX + boardSize - r - 6;

    const corners = [
      { col: 0, row: 0 },
      { col: 7, row: 0 },
      { col: 0, row: 7 },
      { col: 7, row: 7 },
    ];
    for (const { col, row } of corners) {
      const { bx, by } = clampBoardBadgeCenter(boardX, boardY, boardSize, col, row, r);
      expect(bx).toBeGreaterThanOrEqual(minCoord);
      expect(bx).toBeLessThanOrEqual(maxCoord);
      expect(by).toBeGreaterThanOrEqual(boardY + r + 6);
      expect(by).toBeLessThanOrEqual(boardY + boardSize - r - 6);
    }

    const edgeRightTop = clampBoardBadgeCenter(boardX, boardY, boardSize, 7, 0, r);
    expect(edgeRightTop.bx).toBe(maxCoord);
    expect(edgeRightTop.by).toBe(boardY + r + 6);
  });
});
