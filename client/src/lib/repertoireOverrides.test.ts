import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import type { ExternalLinkedGame, RepertoireCourseOverrides } from "@shared/chess";
import {
  buildLinkedGameOpeningMoveCounts,
  evaluateDrillMoveTier,
  findLinkedGameRepertoireSuggestion,
  inspectLineRepertoireOverrides,
  MAX_REPERTOIRE_OVERRIDES_PER_COURSE,
  mergeRepertoireOverridesMaps,
  normalizeRepertoireFenKey,
  removeCourseRepertoireOverrides,
  upsertCourseRepertoireOverride,
} from "./repertoireOverrides";
import type { OpeningCourseLine } from "./openingCourses";

describe("repertoireOverrides", () => {
  it("normalizes FEN keys safely without slashes or dots and ignores move counters", () => {
    const f1 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";
    const f2 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 7 6";
    const k1 = normalizeRepertoireFenKey(f1);
    const k2 = normalizeRepertoireFenKey(f2);
    expect(k1).toBe(k2);
    expect(k1).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(k1).not.toContain("/");
    expect(k1).not.toContain(".");
  });

  it("evaluates Tier 1 exact repertoire match", () => {
    const startFen = new Chess().fen();
    const res = evaluateDrillMoveTier({
      fenBefore: startFen,
      playedSan: "e4",
      expectedSan: "e4",
    });
    expect(res).not.toBeNull();
    expect(res?.tier).toBe("exact");
    expect(res?.evalDropPawns).toBe(0);
  });

  it("evaluates Tier 2 good alternative when eval drop is within 0.6 pawns", () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("c5");
    chess.move("Nf3");
    chess.move("d6");
    const fen = chess.fen();

    const res = evaluateDrillMoveTier({
      fenBefore: fen,
      playedSan: "Nc3",
      expectedSan: "d4",
    });
    expect(res).not.toBeNull();
    expect(res?.tier).toBe("alternative");
    expect(res?.evalDropPawns).toBeLessThanOrEqual(0.6);
  });

  it("evaluates Tier 2 good alternative when move is popular in Explorer", () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("e5");
    chess.move("Nf3");
    chess.move("Nc6");
    const fen = chess.fen();

    const res = evaluateDrillMoveTier({
      fenBefore: fen,
      playedSan: "Bc4",
      expectedSan: "Bb5",
      explorerMoves: [
        {
          san: "Bb5",
          uci: "f1b5",
          whitePct: 40,
          drawsPct: 35,
          blackPct: 25,
          totalGames: 100000,
        },
        {
          san: "Bc4",
          uci: "f1c4",
          whitePct: 39,
          drawsPct: 34,
          blackPct: 27,
          totalGames: 50000,
        },
      ],
    });
    expect(res).not.toBeNull();
    expect(res?.tier).toBe("alternative");
    expect(res?.isPopularInExplorer).toBe(true);
  });

  it("evaluates Tier 3 mistake when a move blunders major material", () => {
    const qFen =
      "rnb1kbnr/pppp1ppp/8/4p3/4P2q/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 3";
    const res = evaluateDrillMoveTier({
      fenBefore: qFen,
      playedSan: "Qh5",
      expectedSan: "Nf3",
    });
    expect(res).not.toBeNull();
    expect(res?.tier).toBe("mistake");
    expect(res?.evalDropPawns).toBeGreaterThan(5);
  });

  it("triggers smart linked-game suggestion only at >= 3 games with solid eval", () => {
    const makeGame = (id: string, pgn: string): ExternalLinkedGame => ({
      id,
      platform: "lichess",
      url: `https://lichess.org/${id}`,
      pgn,
      whiteName: "hero",
      whiteRating: 1500,
      blackName: "opp",
      blackRating: 1500,
      userColor: "w",
      userOutcome: "win",
      resultLabel: "1-0",
      timeControl: "rapid",
      openingName: "Sicilian",
      eco: "B20",
      playedAt: "2026-12-01T00:00:00.000Z",
      rated: true,
    });

    const targetFen = "rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3";

    const twoGames = [
      makeGame("g1", "1. e4 c5 2. Nf3 d6 3. Nc3 Nc6 1-0"),
      makeGame("g2", "1. e4 c5 2. Nf3 d6 3. Nc3 Nf6 1-0"),
    ];
    const counts2 = buildLinkedGameOpeningMoveCounts(twoGames);
    expect(
      findLinkedGameRepertoireSuggestion({
        fenBefore: targetFen,
        expectedSan: "d4",
        linkedGameCounts: counts2,
        minCount: 3,
      })
    ).toBeNull();

    const threeGames = [
      ...twoGames,
      makeGame("g3", "1. e4 c5 2. Nf3 d6 3. Nc3 a6 1-0"),
    ];
    const counts3 = buildLinkedGameOpeningMoveCounts(threeGames);
    const suggestion = findLinkedGameRepertoireSuggestion({
      fenBefore: targetFen,
      expectedSan: "d4",
      linkedGameCounts: counts3,
      minCount: 3,
    });
    expect(suggestion).not.toBeNull();
    expect(suggestion?.altSan).toBe("Nc3");
    expect(suggestion?.count).toBe(3);
  });

  it("merges cloud and local overrides with latest updatedAt winning and caps at 100 entries", () => {
    const older: RepertoireCourseOverrides = {
      courseId: "sicilian",
      overrides: {
        k1: {
          fenKey: "k1",
          moveSan: "Nc3",
          moveUci: "b1c3",
          userEvalPawns: 0.25,
          engineEvalPawns: 0.3,
          updatedAt: "2026-12-01T10:00:00.000Z",
        },
      },
      updatedAt: "2026-12-01T10:00:00.000Z",
    };

    const newer: RepertoireCourseOverrides = {
      courseId: "sicilian",
      overrides: {
        k1: {
          fenKey: "k1",
          moveSan: "Bc4",
          moveUci: "f1c4",
          userEvalPawns: 0.18,
          engineEvalPawns: 0.28,
          updatedAt: "2026-12-02T10:00:00.000Z",
        },
      },
      updatedAt: "2026-12-02T10:00:00.000Z",
    };

    const { merged, unsyncedLocal } = mergeRepertoireOverridesMaps(
      { sicilian: older },
      { sicilian: newer }
    );
    expect(merged.sicilian.overrides.k1.moveSan).toBe("Bc4");
    expect(unsyncedLocal).toHaveLength(1);

    // Cap check at 100 entries
    let map: Record<string, RepertoireCourseOverrides> = {};
    for (let i = 0; i < MAX_REPERTOIRE_OVERRIDES_PER_COURSE + 15; i++) {
      map = upsertCourseRepertoireOverride(map, "italian", {
        fenKey: `pos_${i}`,
        moveSan: "d4",
        moveUci: "d2d4",
        userEvalPawns: 0.2,
        engineEvalPawns: 0.25,
        updatedAt: `2026-12-01T00:${String(i % 60).padStart(2, "0")}:${String(
          i % 60
        ).padStart(2, "0")}.000Z`,
      }).nextMap;
    }
    expect(Object.keys(map.italian.overrides).length).toBe(
      MAX_REPERTOIRE_OVERRIDES_PER_COURSE
    );

    const removed = removeCourseRepertoireOverrides(map, "italian", ["pos_0"]);
    expect(removed.nextMap.italian).toBeDefined();
  });

  it("detects custom overridden lines and resets cleanly", () => {
    const line: OpeningCourseLine = {
      id: "sic-open",
      eco: "B32",
      name: { en: "Open Sicilian", fr: "Sicilienne ouverte", ar: "الصقلية المفتوحة" },
      lineMovesSan: ["e4", "c5", "Nf3", "d6", "d4"],
      masterStats: { whitePct: 38, drawPct: 32, blackPct: 30 },
    };

    const c = new Chess();
    c.move("e4");
    c.move("c5");
    c.move("Nf3");
    c.move("d6");
    const fenKey = normalizeRepertoireFenKey(c.fen());

    const before = inspectLineRepertoireOverrides(line, "w", null);
    expect(before.isCustom).toBe(false);

    const { nextMap } = upsertCourseRepertoireOverride({}, "sicilian", {
      fenKey,
      moveSan: "Nc3",
      moveUci: "b1c3",
      userEvalPawns: 0.25,
      engineEvalPawns: 0.28,
      updatedAt: "2026-12-10T00:00:00.000Z",
    });

    const after = inspectLineRepertoireOverrides(line, "w", nextMap.sicilian);
    expect(after.isCustom).toBe(true);
    expect(after.overriddenKeys).toEqual([fenKey]);
    expect(after.displayMovesSan[after.displayMovesSan.length - 1]).toBe("Nc3");

    const reset = removeCourseRepertoireOverrides(nextMap, "sicilian", after.overriddenKeys);
    expect(inspectLineRepertoireOverrides(line, "w", reset.updatedCourse).isCustom).toBe(false);
  });
});
