import { describe, expect, it } from "vitest";
import type { PuzzleRushStats, UnifiedPuzzle } from "@shared/chess";
import {
  RUSH_BLITZ_SECONDS,
  RUSH_MAX_STRIKES,
  applyRushRunResult,
  createDefaultPuzzleRushStats,
  formatRushTimer,
  getRushRatingBand,
  mergePuzzleRushStats,
  sanitizePuzzleRushStats,
  selectNextRushPuzzle,
} from "./puzzleRush";
import { applyPuzzleSetupMove, validateUserSolutionMove } from "./puzzleSources";

describe("puzzleRush", () => {
  it("maps streaks cleanly to the four escalating rating bands", () => {
    expect(getRushRatingBand(0)).toEqual({ min: 800, max: 1150 });
    expect(getRushRatingBand(3)).toEqual({ min: 800, max: 1150 });
    expect(getRushRatingBand(4)).toEqual({ min: 1150, max: 1450 });
    expect(getRushRatingBand(7)).toEqual({ min: 1150, max: 1450 });
    expect(getRushRatingBand(8)).toEqual({ min: 1450, max: 1750 });
    expect(getRushRatingBand(12)).toEqual({ min: 1450, max: 1750 });
    expect(getRushRatingBand(13)).toEqual({ min: 1750, max: 3200 });
    expect(getRushRatingBand(25)).toEqual({ min: 1750, max: 3200 });
  });

  it("formats blitz countdown seconds cleanly with zero clamping", () => {
    expect(RUSH_BLITZ_SECONDS).toBe(180);
    expect(RUSH_MAX_STRIKES).toBe(3);
    expect(formatRushTimer(180)).toBe("3:00");
    expect(formatRushTimer(65)).toBe("1:05");
    expect(formatRushTimer(9)).toBe("0:09");
    expect(formatRushTimer(0)).toBe("0:00");
    expect(formatRushTimer(-4)).toBe("0:00");
  });

  it("selects puzzles synchronously inside the matching rating band and excludes usedIds", () => {
    const usedIds = new Set<string>();

    const first = selectNextRushPuzzle({
      streak: 1,
      usedIds,
      rng: () => 0.2,
    });
    expect(first.rating).toBeGreaterThanOrEqual(800);
    expect(first.rating).toBeLessThanOrEqual(1150);
    usedIds.add(first.id);

    const mid = selectNextRushPuzzle({
      streak: 5,
      usedIds,
      rng: () => 0.5,
    });
    expect(mid.rating).toBeGreaterThanOrEqual(1150);
    expect(mid.rating).toBeLessThanOrEqual(1450);
    expect(usedIds.has(mid.id)).toBe(false);
    usedIds.add(mid.id);

    const setup = applyPuzzleSetupMove(first);
    expect(setup.solutionMoves.length).toBeGreaterThanOrEqual(1);
    const uci = setup.solutionMoves[0];
    const check = validateUserSolutionMove(
      setup.startFen,
      uci.slice(0, 2),
      uci.slice(2, 4),
      uci,
      uci.length > 4 ? uci[4] : "q"
    );
    expect(check.legal).toBe(true);
    expect(check.isCorrect).toBe(true);
  });

  it("uses cached/extra 1750+ puzzles at streak 13+ and falls back gracefully when exhausted", () => {
    const liveHighPuzzle: UnifiedPuzzle = {
      id: "live_high_1",
      fen: "r4k2/5p2/8/3N4/8/7P/5PP1/6K1 b - - 0 1",
      moves: ["f8e8", "d5c7", "e8d7", "c7a8"],
      rating: 1920,
      themes: ["fork"],
      openingTags: [],
      source: "lichess-live",
    };

    const picked = selectNextRushPuzzle({
      streak: 14,
      usedIds: new Set(),
      extraPuzzles: [liveHighPuzzle],
      rng: () => 0,
    });
    expect(picked.id).toBe("live_high_1");

    // Exhaust 1750+ and ensure fallback still returns a valid highest-rated puzzle
    const fallback = selectNextRushPuzzle({
      streak: 14,
      usedIds: new Set(["live_high_1"]),
      extraPuzzles: [liveHighPuzzle],
      rng: () => 0,
    });
    expect(fallback.id).not.toBe("live_high_1");
    expect(fallback.rating).toBeGreaterThanOrEqual(1400);
  });

  it("tracks personal bests and merges cloud/local stats monotonically", () => {
    const initial = createDefaultPuzzleRushStats();
    const run1 = applyRushRunResult(initial, "blitz3", 14);
    expect(run1.isNewRecord).toBe(true);
    expect(run1.nextStats.bestBlitz3).toBe(14);
    expect(run1.nextStats.bestSurvival).toBe(0);
    expect(run1.nextStats.totalRuns).toBe(1);

    const run2 = applyRushRunResult(run1.nextStats, "blitz3", 10);
    expect(run2.isNewRecord).toBe(false);
    expect(run2.nextStats.bestBlitz3).toBe(14);
    expect(run2.nextStats.totalRuns).toBe(2);

    const run3 = applyRushRunResult(run2.nextStats, "survival", 21);
    expect(run3.isNewRecord).toBe(true);
    expect(run3.nextStats.bestSurvival).toBe(21);

    const cloud: PuzzleRushStats = {
      bestBlitz3: 18,
      bestSurvival: 12,
      totalRuns: 5,
      updatedAt: "2026-12-22T01:00:00.000Z",
    };
    const merged = mergePuzzleRushStats(run3.nextStats, cloud);
    expect(merged.bestBlitz3).toBe(18);
    expect(merged.bestSurvival).toBe(21);
    expect(merged.totalRuns).toBe(5);

    const sanitized = sanitizePuzzleRushStats({
      bestBlitz3: 9999,
      bestSurvival: -5,
      totalRuns: Number.NaN,
      updatedAt: "",
    });
    expect(sanitized.bestBlitz3).toBe(500);
    expect(sanitized.bestSurvival).toBe(0);
    expect(sanitized.totalRuns).toBe(0);
    expect(sanitized.updatedAt.length).toBeGreaterThan(0);
  });
});
