import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchChessComUserGames,
  ImportError,
  importGameFromUrl,
  isAllowedChessComPubUrl,
  normalizePlayerLookupName,
  parseGameUrl,
  sanitizeExternalHttpsUrl,
} from "./importService";

describe("parseGameUrl", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it("throws localized ImportError for unsupported hosts", () => {
    expect(() => parseGameUrl("https://example.com/game/123")).toThrowError(
      ImportError
    );
    expect(() => parseGameUrl("https://example.com/game/123", "en")).toThrow(
      /lichess\.org or chess\.com/i
    );
    expect(() => parseGameUrl("https://example.com/game/123", "fr")).toThrow(
      /lichess\.org ou chess\.com/i
    );
    expect(() => parseGameUrl("https://example.com/game/123", "ar")).toThrow(
      /lichess\.org أو chess\.com/
    );
  });

  it("normalizes Last, First and Arabic famous player names and validates HTTPS URLs", () => {
    expect(normalizePlayerLookupName("Morphy, Paul")).toBe("Paul Morphy");
    expect(normalizePlayerLookupName("Carlsen, Magnus")).toBe("Magnus Carlsen");
    expect(normalizePlayerLookupName("بول مورفي")).toBe("Paul Morphy");
    expect(normalizePlayerLookupName("?")).toBe("");

    expect(
      sanitizeExternalHttpsUrl("https://images.chesscomfiles.com/avatar.jpg")
    ).toBe("https://images.chesscomfiles.com/avatar.jpg");
    expect(sanitizeExternalHttpsUrl("http://insecure.example.com/a.jpg")).toBeNull();
    expect(sanitizeExternalHttpsUrl("javascript:alert(1)")).toBeNull();
  });

  it("validates Chess.com pub archive URLs strictly and skips unsafe archive entries", async () => {
    expect(
      isAllowedChessComPubUrl(
        "https://api.chess.com/pub/player/hikaru/games/2026/12"
      )
    ).toBe(true);
    expect(
      isAllowedChessComPubUrl("http://api.chess.com/pub/player/hikaru/games/2026/12")
    ).toBe(false);
    expect(
      isAllowedChessComPubUrl("https://evil.example/pub/player/hikaru/games/2026/12")
    ).toBe(false);
    expect(
      isAllowedChessComPubUrl("https://api.chess.com/pub/../internal/secret")
    ).toBe(false);
    expect(
      isAllowedChessComPubUrl("https://user:pass@api.chess.com/pub/player/a/games")
    ).toBe(false);
    expect(
      isAllowedChessComPubUrl("https://api.chess.com/callback/live/game/123")
    ).toBe(false);

    const calledUrls: string[] = [];
    vi.spyOn(axios, "get").mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (url.endsWith("/games/archives")) {
        return {
          data: {
            archives: [
              "https://169.254.169.254/latest/meta-data/",
              "https://api.chess.com/pub/player/testuser_ssrf/games/2026/12",
            ],
          },
        } as unknown as Awaited<ReturnType<typeof axios.get>>;
      }
      if (url.endsWith("/games/2026/12")) {
        return {
          data: {
            games: [
              {
                url: "https://www.chess.com/game/live/987654",
                pgn: '[White "testuser_ssrf"]\n[Black "Opponent"]\n\n1. e4 e5 1-0',
                time_class: "blitz",
                end_time: 1766016000,
                rated: true,
                white: { username: "testuser_ssrf", rating: 2000, result: "win" },
                black: { username: "Opponent", rating: 1950, result: "resigned" },
              },
            ],
          },
        } as unknown as Awaited<ReturnType<typeof axios.get>>;
      }
      return {
        data: { avatar: null, title: null },
      } as unknown as Awaited<ReturnType<typeof axios.get>>;
    });

    const result = await fetchChessComUserGames("testuser_ssrf", "en");
    expect(result.games).toHaveLength(1);
    expect(calledUrls.some((u) => u.includes("169.254.169.254"))).toBe(false);
  });

  it("attaches whiteAvatar, blackAvatar, whiteTitle, and blackTitle on Chess.com URL import", async () => {
    vi.spyOn(axios, "get").mockImplementation(async (url: string) => {
      if (url.includes("/callback/live/game/")) {
        return {
          data: {
            pgn: '[Event "Live Chess"]\n[White "Hikaru"]\n[Black "MagnusCarlsen"]\n\n1. e4 e5 1-0',
          },
        } as any;
      }
      if (url.endsWith("/pub/player/hikaru")) {
        return {
          data: {
            avatar: "https://images.chesscomfiles.com/hikaru.jpeg",
            title: "GM",
          },
        } as any;
      }
      if (url.endsWith("/pub/player/magnuscarlsen")) {
        return {
          data: {
            avatar: "https://images.chesscomfiles.com/magnus.jpeg",
            title: "gm",
          },
        } as any;
      }
      throw new Error(`Unexpected url: ${url}`);
    });

    const imported = await importGameFromUrl(
      "https://www.chess.com/game/live/1234567890"
    );
    expect(imported.source).toBe("chesscom");
    expect(imported.whiteAvatar).toBe(
      "https://images.chesscomfiles.com/hikaru.jpeg"
    );
    expect(imported.blackAvatar).toBe(
      "https://images.chesscomfiles.com/magnus.jpeg"
    );
    expect(imported.whiteTitle).toBe("GM");
    expect(imported.blackTitle).toBe("GM");
  });
});
