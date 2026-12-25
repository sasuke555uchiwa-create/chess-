import { describe, expect, it } from "vitest";
import type {
  ActivityLogState,
  CoachPlayerProfile,
  GameReviewResult,
  LearningCourseProgress,
  MoveClassification,
  PuzzleActivityState,
  PuzzleRushStats,
  RepertoireCourseOverrides,
} from "@shared/chess";
import {
  appendPuzzleRatingAndThemeStats,
  buildActivityHeatmap12Weeks,
  computeDailyStreakFromActivity,
  computeProgressMetrics,
  formatUtcDateKey,
  incrementActivityDay,
  matchGameUserSide,
  matchOpeningToCourseId,
  mergeActivityLogs,
  sanitizeActivityLog,
} from "./progressAnalytics";

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    tricky: 0,
    excellent: 0,
    good: 0,
    book: 0,
    forced: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

function makeDummyGame(
  id: string,
  analyzedAt: string,
  whiteName: string,
  blackName: string,
  whiteAcc: number,
  blackAcc: number,
  openingName: string
): GameReviewResult {
  return {
    id,
    pgn: "1. e4 e5 2. Nf3 Nc6 *",
    initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    headers: {},
    opening: { eco: "C50", nameAr: openingName },
    white: {
      name: whiteName,
      accuracy: whiteAcc,
      estimatedElo: 1600,
      counts: emptyCounts(),
      phaseAccuracy: { opening: 88, middlegame: 76, endgame: 82 },
    },
    black: {
      name: blackName,
      accuracy: blackAcc,
      estimatedElo: 1550,
      counts: emptyCounts(),
      phaseAccuracy: { opening: 80, middlegame: 70, endgame: 74 },
    },
    result: "1-0",
    moves: [
      {
        ply: 1,
        moveNumber: 1,
        color: "w",
        san: "e4",
        uci: "e2e4",
        from: "e2",
        to: "e4",
        fenBefore: "start",
        fenAfter: "after",
        evalBefore: { cp: 20, mate: null },
        evalAfter: { cp: 25, mate: null },
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
        pvSan: ["e4"],
        cpLoss: 0,
        classification: "best",
        explanationAr: "",
      },
    ],
    criticalPlies: [],
    depth: 12,
    analyzedAt,
  };
}

describe("progressAnalytics", () => {
  it("returns strictly null / empty values with zero fake numbers when user has no data", () => {
    const metrics = computeProgressMetrics({
      coachProfile: null,
      savedGames: [],
      puzzleActivity: {
        id: "progress",
        rating: 1240,
        solvedIds: [],
        attemptedIds: [],
        dailyStatus: null,
        updatedAt: "2026-12-25T00:00:00.000Z",
      },
      rushStats: {
        bestBlitz3: 0,
        bestSurvival: 0,
        totalRuns: 0,
        updatedAt: "2026-12-25T00:00:00.000Z",
      },
      learningProgressMap: {},
      repertoireOverrides: {},
      activityLog: { days: {}, updatedAt: "2026-12-25T00:00:00.000Z" },
      today: new Date("2026-12-25T12:00:00.000Z"),
    });

    expect(metrics.overallAccuracyPct).toBeNull();
    expect(metrics.puzzleRatingDelta).toBeNull();
    expect(metrics.hasAnyRadarData).toBe(false);
    expect(metrics.radarAxes.every((a) => !a.hasData && a.score === null)).toBe(true);
    expect(metrics.accuracyTrend).toEqual([]);
    expect(metrics.puzzleRatingTrend).toEqual([]);
    expect(metrics.weakestOpenings).toEqual([]);
    expect(metrics.weakestThemes).toEqual([]);
    expect(metrics.heatmapWeeks).toHaveLength(12);
    expect(metrics.heatmapWeeks.flat()).toHaveLength(84);
    expect(metrics.heatmapTotalActions).toBe(0);
  });

  it("computes real KPIs, radar axes, chronological trends, weakest 3 openings, and themes >= 3 attempts", () => {
    const coachProfile: CoachPlayerProfile = {
      id: "latest",
      sourcePlatform: "lichess",
      lichessUsername: "HeroPlayer",
      chessComUsername: null,
      targetGamesCount: 50,
      totalGamesAnalyzed: 40,
      overallRecord: { wins: 20, draws: 5, losses: 15, winRatePct: 50 },
      avgGameLengthMoves: 34,
      earlyLossesBeforeMove15: 3,
      timeTroubleBlunders: 5,
      phaseAccuracy: { opening: 84, middlegame: 71, endgame: 66 },
      weakestOpenings: [
        {
          eco: "B20",
          openingName: "Sicilian Defense",
          color: "b",
          gamesCount: 12,
          wins: 3,
          draws: 1,
          losses: 8,
          winRatePct: 25,
          avgEvalAfter12Cp: -80,
          earlyLossesCount: 2,
        },
        {
          eco: "B10",
          openingName: "Caro-Kann Defense",
          color: "b",
          gamesCount: 8,
          wins: 3,
          draws: 1,
          losses: 4,
          winRatePct: 38,
          avgEvalAfter12Cp: -20,
          earlyLossesCount: 0,
        },
        {
          eco: "C50",
          openingName: "Italian Game",
          color: "w",
          gamesCount: 10,
          wins: 4,
          draws: 2,
          losses: 4,
          winRatePct: 40,
          avgEvalAfter12Cp: 10,
          earlyLossesCount: 0,
        },
        {
          eco: "D06",
          openingName: "Queen's Gambit",
          color: "w",
          gamesCount: 9,
          wins: 6,
          draws: 1,
          losses: 2,
          winRatePct: 67,
          avgEvalAfter12Cp: 50,
          earlyLossesCount: 0,
        },
      ],
      topMistakePatterns: [],
      worstSampleGames: [],
      analyzedAt: "2026-12-25T10:00:00.000Z",
    };

    const savedGames: GameReviewResult[] = [
      makeDummyGame("g2", "2026-12-24T10:00:00Z", "RivalB", "HeroPlayer", 70, 90, "Sicilian"),
      makeDummyGame("g1", "2026-12-20T10:00:00Z", "HeroPlayer", "RivalA", 80, 65, "Italian"),
    ];

    const puzzleActivity: PuzzleActivityState = {
      id: "progress",
      rating: 1320,
      solvedIds: ["p1", "p2", "p3"],
      attemptedIds: ["p1", "p2", "p3", "p4"],
      dailyStatus: null,
      updatedAt: "2026-12-25T10:00:00Z",
    };

    const rushStats: PuzzleRushStats = {
      bestBlitz3: 18,
      bestSurvival: 29,
      totalRuns: 6,
      ratingHistory: [
        { date: "2026-12-20T10:00:00Z", rating: 1280, delta: 12, theme: "fork" },
        { date: "2026-12-25T10:00:00Z", rating: 1320, delta: 16, theme: "pin" },
      ],
      themeStats: {
        fork: { attempts: 5, solved: 2 }, // 40%
        pin: { attempts: 4, solved: 1 }, // 25%
        skewer: { attempts: 3, solved: 2 }, // 67%
        mateIn1: { attempts: 2, solved: 0 }, // EXCLUDED (< 3 attempts!)
        deflection: { attempts: 6, solved: 5 }, // 83% (4th weakest)
      },
      updatedAt: "2026-12-25T10:00:00Z",
    };

    const learningProgressMap: Record<string, LearningCourseProgress> = {
      italian_game: {
        courseId: "italian_game",
        streak: 4,
        lastPracticedDate: "2026-12-25",
        xp: 120,
        completedNodes: ["n1"],
        nodeStats: {
          n1: { attempts: 3, successes: 3, mastery: 85, nextReviewAt: "2026-12-30T00:00:00Z" },
        },
        updatedAt: "2026-12-25T00:00:00Z",
      },
    };

    const repertoireOverrides: Record<string, RepertoireCourseOverrides> = {};
    const activityLog: ActivityLogState = {
      days: {
        "2026-12-23": 2,
        "2026-12-24": 5,
        "2026-12-25": 3,
      },
      updatedAt: "2026-12-25T10:00:00Z",
    };

    const metrics = computeProgressMetrics({
      coachProfile,
      savedGames,
      puzzleActivity,
      rushStats,
      learningProgressMap,
      repertoireOverrides,
      activityLog,
      today: new Date("2026-12-25T12:00:00Z"),
    });

    expect(metrics.puzzleRating).toBe(1320);
    expect(metrics.puzzleRatingDelta).toBe(40);
    expect(metrics.dailyStreak).toBe(4);
    expect(metrics.totalXp).toBe(120);
    expect(metrics.overallAccuracyPct).toBe(85); // (80 + 90) / 2
    expect(metrics.rushBestBlitz3).toBe(18);
    expect(metrics.rushBestSurvival).toBe(29);
    expect(metrics.hasAnyRadarData).toBe(true);
    expect(metrics.accuracyTrend[0].date).toBe("2026-12-20");
    expect(metrics.accuracyTrend[1].date).toBe("2026-12-24");

    // Tactics = 3 / 4 = 75%
    expect(metrics.radarAxes.find((a) => a.key === "tactics")?.score).toBe(75);
    expect(metrics.radarAxes.find((a) => a.key === "opening")?.score).toBe(84);
    expect(metrics.radarAxes.find((a) => a.key === "openingMastery")?.score).toBe(85);

    // Weakest 3 openings sorted ascending
    expect(metrics.weakestOpenings.map((o) => o.eco)).toEqual(["B20", "B10", "C50"]);
    expect(metrics.weakestOpenings[0].mappedCourseId).toBe("sicilian_defense");
    expect(metrics.weakestOpenings[1].mappedCourseId).toBe("caro_kann");
    expect(metrics.weakestOpenings[2].mappedCourseId).toBe("italian_game");

    // Weakest 3 themes strictly exclude mateIn1 (< 3 attempts)
    expect(metrics.weakestThemes.map((th) => th.themeId)).toEqual(["pin", "fork", "skewer"]);
    expect(metrics.heatmapTotalActions).toBe(10);
  });

  it("sanitizes, caps, merges, and increments activity log entries safely", () => {
    const manyDays: Record<string, number> = {};
    for (let i = 0; i < 150; i++) {
      const d = new Date(Date.UTC(2026, 0, 1 + i));
      manyDays[formatUtcDateKey(d)] = i % 2 === 0 ? 2 : 999;
    }
    const clean = sanitizeActivityLog({
      days: {
        ...manyDays,
        "invalid-key": 5,
      },
      updatedAt: "2026-12-25T00:00:00Z",
    });

    expect(Object.keys(clean.days).length).toBe(120);
    expect("invalid-key" in clean.days).toBe(false);
    expect(Math.max(...Object.values(clean.days))).toBe(500);

    const inc = incrementActivityDay(
      { days: { "2026-12-25": 2 }, updatedAt: "2026-12-25T00:00:00Z" },
      1,
      "2026-12-25"
    );
    expect(inc.days["2026-12-25"]).toBe(3);

    const merged = mergeActivityLogs(inc, {
      days: { "2026-12-24": 4, "2026-12-25": 1 },
      updatedAt: "2026-12-25T00:00:00Z",
    });
    expect(merged.days["2026-12-24"]).toBe(4);
    expect(merged.days["2026-12-25"]).toBe(3);

    const streak = computeDailyStreakFromActivity(
      merged,
      {},
      new Date("2026-12-25T12:00:00Z")
    );
    expect(streak).toBe(2);

    const heatmap = buildActivityHeatmap12Weeks(
      merged,
      new Date("2026-12-25T12:00:00Z")
    );
    expect(heatmap.cells).toHaveLength(84);
    expect(heatmap.totalActions).toBe(7);
  });

  it("appends puzzle rating history & theme stats capped safely and maps openings accurately", () => {
    const base: PuzzleRushStats = {
      bestBlitz3: 5,
      bestSurvival: 8,
      totalRuns: 2,
      updatedAt: "2026-12-25T00:00:00Z",
    };
    const next = appendPuzzleRatingAndThemeStats(base, {
      rating: 1295,
      delta: 15,
      solved: true,
      themes: ["fork", "mateIn2", "bad theme!"],
      dateIso: "2026-12-25T12:00:00Z",
    });

    expect(next.ratingHistory).toHaveLength(1);
    expect(next.ratingHistory?.[0]).toEqual({
      date: "2026-12-25T12:00:00Z",
      rating: 1295,
      delta: 15,
      theme: "fork",
    });
    expect(next.themeStats?.fork).toEqual({ attempts: 1, solved: 1 });
    expect(next.themeStats?.mateIn2).toEqual({ attempts: 1, solved: 1 });
    expect(next.themeStats?.["bad theme!"]).toBeUndefined();

    expect(matchOpeningToCourseId("B90", "Sicilian Najdorf")).toBe("sicilian_defense");
    expect(matchOpeningToCourseId("D37", "Queen's Gambit Declined")).toBe("queens_gambit");
    expect(matchOpeningToCourseId("E60", "King's Indian Defense")).toBeNull();
  });

  it("filters accuracy KPI, Phase Radar, and trend strictly to the user's matched side by default, excluding famous games until toggled to 'all'", () => {
    const morphyGame = makeDummyGame(
      "opera",
      "2026-12-20T10:00:00Z",
      "Paul Morphy",
      "Duke Karl",
      98,
      62,
      "Philidor Defense"
    );
    const friendGame = makeDummyGame(
      "friend",
      "2026-12-21T10:00:00Z",
      "Salim",
      "Karim",
      91,
      89,
      "Caro-Kann"
    );
    const userAsWhite: GameReviewResult = {
      ...makeDummyGame("u1", "2026-12-22T10:00:00Z", "Ali", "OpponentW", 74, 96, "Italian"),
      white: {
        name: "Ali",
        accuracy: 74,
        estimatedElo: 1450,
        counts: emptyCounts(),
        phaseAccuracy: { opening: 80, middlegame: 70, endgame: 60 },
      },
      black: {
        name: "OpponentW",
        accuracy: 96,
        estimatedElo: 1900,
        counts: emptyCounts(),
        phaseAccuracy: { opening: 98, middlegame: 95, endgame: 94 },
      },
    };
    const userAsBlack: GameReviewResult = {
      ...makeDummyGame("u2", "2026-12-24T10:00:00Z", "OpponentB", "ali", 92, 82, "Sicilian"),
      white: {
        name: "OpponentB",
        accuracy: 92,
        estimatedElo: 1850,
        counts: emptyCounts(),
        phaseAccuracy: { opening: 95, middlegame: 90, endgame: 88 },
      },
      black: {
        name: "ali",
        accuracy: 82,
        estimatedElo: 1550,
        counts: emptyCounts(),
        phaseAccuracy: { opening: 86, middlegame: 78, endgame: 74 },
      },
    };

    const games = [morphyGame, friendGame, userAsWhite, userAsBlack];

    // Token-safe matching: "ali" must NOT match "Salim"
    expect(matchGameUserSide(morphyGame, ["ali"])).toBeNull();
    expect(matchGameUserSide(friendGame, ["ali"])).toBeNull();
    expect(matchGameUserSide(userAsWhite, ["ali"])).toBe("w");
    expect(matchGameUserSide(userAsBlack, ["ali"])).toBe("b");

    const baseInput = {
      coachProfile: null,
      savedGames: games,
      puzzleActivity: {
        id: "progress",
        rating: 1240,
        solvedIds: [],
        attemptedIds: [],
        dailyStatus: null,
        updatedAt: "2026-12-25T00:00:00.000Z",
      },
      rushStats: {
        bestBlitz3: 0,
        bestSurvival: 0,
        totalRuns: 0,
        updatedAt: "2026-12-25T00:00:00.000Z",
      },
      learningProgressMap: {},
      repertoireOverrides: {},
      activityLog: { days: {}, updatedAt: "2026-12-25T00:00:00.000Z" },
      linkedHandles: ["Ali"],
      today: new Date("2026-12-25T12:00:00.000Z"),
    };

    // Default scope = "mine": only u1 (white=74) and u2 (black=82) -> avg 78%
    const mine = computeProgressMetrics(baseInput);
    expect(mine.hasLinkedAccounts).toBe(true);
    expect(mine.gamesScope).toBe("mine");
    expect(mine.myGamesCount).toBe(2);
    expect(mine.allGamesCount).toBe(4);
    expect(mine.overallAccuracyPct).toBe(78);
    expect(mine.accuracyTrend.map((p) => p.value)).toEqual([74, 82]);
    expect(mine.radarAxes.find((a) => a.key === "opening")?.score).toBe(83); // (80 + 86)/2
    expect(mine.radarAxes.find((a) => a.key === "middlegame")?.score).toBe(74); // (70 + 78)/2
    expect(mine.radarAxes.find((a) => a.key === "endgame")?.score).toBe(67); // (60 + 74)/2

    // Explicit scope = "all": includes Morphy and friend games too
    const all = computeProgressMetrics({ ...baseInput, gamesScope: "all" });
    expect(all.gamesScope).toBe("all");
    expect(all.accuracyTrend).toHaveLength(4);
    expect(all.accuracyTrend.map((p) => p.value)).toEqual([80, 90, 74, 82]);
    expect(all.overallAccuracyPct).toBe(82); // round((80+90+74+82)/4) = round(81.5) = 82
  });
});
