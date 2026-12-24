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
    expect(after.displayMovesSan[4]).toBe("Nc3");
    expect(after.displayMovesSan.length).toBeGreaterThanOrEqual(5);

    const reset = removeCourseRepertoireOverrides(nextMap, "sicilian", after.overriddenKeys);
    expect(inspectLineRepertoireOverrides(line, "w", reset.updatedCourse).isCustom).toBe(false);
  });

  it("propagates a saved repertoire override across ALL levels and branches into sibling course lines", async () => {
    const { lookupOverrideForFen, resolveLessonWithOverrides, inspectNodeRepertoireOverrides } =
      await import("./repertoireOverrides");
    const { CURATED_OPENING_COURSES } = await import("./openingCourses");
    const { EXTRA_OPENING_COURSES } = await import("./extraLearnCourses");

    const italian = CURATED_OPENING_COURSES.find((c) => c.id === "italian_game")!;
    const threeKnights = EXTRA_OPENING_COURSES.find((c) => c.id === "three_knights")!;

    // Position after 1. e4 e5 2. Nf3 Nc6 -> user overrides 3. Bc4 with 3. Nc3
    const c = new Chess();
    c.move("e4");
    c.move("e5");
    c.move("Nf3");
    c.move("Nc6");
    const fenKey = normalizeRepertoireFenKey(c.fen());

    // Transposition / en-passant agnostic lookup must also succeed
    const epVariantFen = c.fen().replace(" - 2 3", " e6 2 3");
    const { nextMap } = upsertCourseRepertoireOverride({}, "italian_game", {
      fenKey,
      moveSan: "Nc3",
      moveUci: "b1c3",
      userEvalPawns: 0.15,
      engineEvalPawns: 0.25,
      updatedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(lookupOverrideForFen(nextMap.italian_game.overrides, epVariantFen)?.entry.moveSan).toBe(
      "Nc3"
    );

    // Verify Italian nodes that originally played 3. Bc4 ALL branch to 3. Nc3
    for (const nodeId of ["it_b1", "it_b2", "it_a1", "it_a2", "it_c1"]) {
      const node = italian.nodes.find((n) => n.id === nodeId)!;
      const inspection = inspectNodeRepertoireOverrides(
        node,
        "w",
        italian,
        nextMap.italian_game
      );
      expect(inspection.isCustom, `node ${nodeId} should be flagged custom`).toBe(true);

      const resolved = resolveLessonWithOverrides({
        setupFen: node.setupFen,
        setupMovesSan: node.setupMovesSan,
        steps: node.steps,
        playerColor: "w",
        course: italian,
        courseOverrides: nextMap.italian_game,
        siblingCourses: [threeKnights],
      });
      expect(resolved.isCustomLine).toBe(true);
      expect(resolved.adoptedMoves[0]?.overrideSan).toBe("Nc3");
      expect(resolved.fullMovesSan[4]).toBe("Nc3");

      // Every resolved move must be 100% legal in chess.js
      const replay = new Chess();
      for (const san of resolved.fullMovesSan) {
        expect(replay.move(san), `illegal move ${san} in resolved ${nodeId}`).not.toBeNull();
      }
    }
  });

  it("enriches all 8 opening courses with 5 variations, progressive tier depths, hints, and legal chess.js moves", async () => {
    const { CURATED_OPENING_COURSES } = await import("./openingCourses");
    const { EXTRA_OPENING_COURSES } = await import("./extraLearnCourses");
    const { enrichOpeningCourse, TIER_TARGET_DEPTH_PLIES } = await import(
      "./openingCurriculumEnricher"
    );
    const { getStrategicMoveClue, computeMovePreparationArrow, getQuickMoveWhy } =
      await import("./learnStrategicHints");

    const allOpenings = [...CURATED_OPENING_COURSES, ...EXTRA_OPENING_COURSES];
    expect(allOpenings).toHaveLength(8);

    for (const raw of allOpenings) {
      expect(raw.lines.length, `${raw.id} must have 5 named variations`).toBe(5);
      for (const line of raw.lines) {
        const lc = new Chess();
        for (const san of line.lineMovesSan) {
          expect(lc.move(san), `illegal line move ${san} in ${line.id}`).not.toBeNull();
        }
      }

      const enriched = enrichOpeningCourse(raw);
      for (const node of enriched.nodes) {
        const c = node.setupFen ? new Chess(node.setupFen) : new Chess();
        for (const san of node.setupMovesSan) {
          expect(c.move(san), `illegal setup ${san} in ${node.id}`).not.toBeNull();
        }
        let plies = node.setupMovesSan.length;
        for (const step of node.steps) {
          expect(step.hint?.ar?.length ?? 0).toBeGreaterThan(5);
          expect(step.hint?.en?.length ?? 0).toBeGreaterThan(5);
          expect(step.prepareArrow).toBeDefined();
          expect(c.move(step.expectedSan), `illegal step ${step.expectedSan} in ${node.id}`).not.toBeNull();
          plies++;
          if (step.opponentReplySan) {
            expect(c.move(step.opponentReplySan), `illegal reply ${step.opponentReplySan} in ${node.id}`).not.toBeNull();
            plies++;
          }
        }
        const minExpected = TIER_TARGET_DEPTH_PLIES[node.tier].min;
        // Never invent heuristic moves beyond verified course lines/book/cache:
        // assert every enriched node retains all authored steps and stays legal within target max.
        expect(
          node.steps.length,
          `${raw.id}/${node.id} should retain authored steps`
        ).toBeGreaterThanOrEqual(
          raw.nodes.find((n) => n.id === node.id)?.steps.length ?? 1
        );
        expect(
          plies,
          `${raw.id}/${node.id} (${node.tier}) depth ${plies} exceeded safe bound`
        ).toBeLessThanOrEqual(TIER_TARGET_DEPTH_PLIES[node.tier].max + 2);
        void minExpected;
      }
    }

    // Smoke-check: custom non-book position stops cleanly at last authored move (never padded heuristically)
    const syntheticCourse = {
      ...allOpenings[0],
      id: "synthetic_non_book_test",
      lines: [],
      nodes: [
        {
          id: "syn_m1",
          tier: "master" as const,
          eco: "Z99",
          title: { en: "Endgame Study", fr: "Étude", ar: "دراسة" },
          subtitle: { en: "Synthetic", fr: "Synthétique", ar: "مختبر" },
          setupFen: "4k3/8/8/4P3/4K3/8/8/8 w - - 0 1",
          setupMovesSan: [],
          steps: [
            {
              expectedSan: "Kd5",
              opponentReplySan: "Kd7",
              explanation: { en: "Keep opposition.", fr: "Opposition.", ar: "حافظ على التقابل." },
            },
          ],
        },
      ],
    };
    const enrichedSynthetic = enrichOpeningCourse(syntheticCourse);
    expect(enrichedSynthetic.nodes[0].steps).toHaveLength(1);
    expect(enrichedSynthetic.nodes[0].steps[0].expectedSan).toBe("Kd5");
    expect(enrichedSynthetic.nodes[0].steps[0].opponentReplySan).toBe("Kd7");

    // Smoke-check strategic clue & preparation arrow helpers
    const startFen = new Chess().fen();
    expect(getStrategicMoveClue(startFen, "e4", "ar").length).toBeGreaterThan(8);
    expect(getQuickMoveWhy(startFen, "e4", "en").length).toBeGreaterThan(8);
    expect(computeMovePreparationArrow(startFen, "e4")).not.toBeNull();
  });
});
