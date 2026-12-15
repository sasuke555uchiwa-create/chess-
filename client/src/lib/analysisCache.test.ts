import { describe, expect, it } from "vitest";
import {
  hashAnalysisCacheKey,
  MAX_CACHED_ANALYSES,
  normalizePgnForCache,
  selectEvictionKeys,
} from "./analysisCache";

describe("analysisCache hashing and LRU eviction", () => {
  it("normalizes PGN comments, headers, and whitespace into an identical cache key", () => {
    const pgnA = `[Event "Match A"]
[White "Morphy"]
[Black "Allies"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 1-0`;

    const pgnB = `[Event "Different Event"]
[Date "2026.01.01"]

1. e4 {best by test} e5   2. Nf3   d6 3. d4 Bg4 *`;

    expect(normalizePgnForCache(pgnA)).toBe(normalizePgnForCache(pgnB));
    expect(hashAnalysisCacheKey(pgnA, 12)).toBe(hashAnalysisCacheKey(pgnB, 12));
  });

  it("differentiates cache keys by analysis depth, mode, and move list", () => {
    const pgn1 = "1. e4 e5 2. Nf3 Nc6 *";
    const pgn2 = "1. d4 d5 2. c4 e6 *";

    expect(hashAnalysisCacheKey(pgn1, 10)).not.toBe(
      hashAnalysisCacheKey(pgn1, 12)
    );
    expect(hashAnalysisCacheKey(pgn1, 12, "standard")).not.toBe(
      hashAnalysisCacheKey(pgn1, 12, "deep")
    );
    expect(hashAnalysisCacheKey(pgn1, 12)).not.toBe(
      hashAnalysisCacheKey(pgn2, 12)
    );
  });

  it("evicts oldest entries beyond MAX_CACHED_ANALYSES (50)", () => {
    const records = Array.from({ length: 55 }, (_, i) => ({
      key: `game-${i}`,
      cachedAt: 1000 + i * 10,
    }));

    const evictKeys = selectEvictionKeys(records, MAX_CACHED_ANALYSES);
    expect(evictKeys).toHaveLength(5);
    expect(evictKeys).toEqual([
      "game-4",
      "game-3",
      "game-2",
      "game-1",
      "game-0",
    ]);
  });
});
