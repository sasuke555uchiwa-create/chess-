import { describe, expect, it } from "vitest";
import { ImportError, parseGameUrl } from "./importService";

describe("parseGameUrl", () => {
  it("parses standard Lichess URLs and black orientation suffix", () => {
    expect(parseGameUrl("https://lichess.org/AbCd1234/black")).toEqual({
      source: "lichess",
      gameId: "AbCd1234",
      canonicalUrl: "https://lichess.org/AbCd1234",
    });

    expect(parseGameUrl("https://lichess.org/game/export/XyZ98765")).toEqual({
      source: "lichess",
      gameId: "XyZ98765",
      canonicalUrl: "https://lichess.org/XyZ98765",
    });
  });

  it("parses Chess.com live and daily game URLs", () => {
    expect(
      parseGameUrl("https://www.chess.com/game/live/1234567890")
    ).toEqual({
      source: "chesscom",
      gameType: "live",
      gameId: "1234567890",
      canonicalUrl: "https://www.chess.com/game/live/1234567890",
    });

    expect(
      parseGameUrl("https://chess.com/analysis/game/daily/998877")
    ).toEqual({
      source: "chesscom",
      gameType: "daily",
      gameId: "998877",
      canonicalUrl: "https://www.chess.com/game/daily/998877",
    });
  });

  it("throws Arabic ImportError for unsupported hosts", () => {
    expect(() => parseGameUrl("https://example.com/game/123")).toThrowError(
      ImportError
    );
  });
});
