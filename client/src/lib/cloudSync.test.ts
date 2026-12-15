import { describe, expect, it } from "vitest";
import type { AnalyzedMove, GameReviewResult } from "@shared/chess";
import {
  hydrateCloudGameToReview,
  normalizeGameDocId,
  serializeGameReviewForCloud,
} from "./cloudSync";
import {
  computeNextPuzzleState,
  extractTacticalPuzzles,
  isPuzzleDue,
  mergeExtractedPuzzles,
} from "./puzzleExtractor";

function makeMove(overrides: Partial<AnalyzedMove>): AnalyzedMove {
  return {
    ply: 10,
    moveNumber: 5,
    color: "b",
    san: "Nf6",
    uci: "g8f6",
    from: "g8",
    to: "f6",
    fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    fenAfter: "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
    evalBefore: { cp: 30, mate: null },
    evalAfter: { cp: 30, mate: null },
    bestMoveUci: "b8c6",
    bestMoveSan: "Nc6",
    pvSan: ["Nc6"],
    cpLoss: 0,
    classification: "good",
    explanationAr: "نقلة جيدة.",
    ...overrides,
  };
}

function makeReview(moves: AnalyzedMove[]): GameReviewResult {
  const emptyCounts = {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    forced: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
  return {
    id: "rev_1",
    pgn: "1. e4 e5 2. Nf3 Nc6 *",
    initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    headers: { White: "Magnus", Black: "Hikaru", Result: "*" },
    opening: { eco: "C40", nameAr: "افتتاح الملك" },
    white: {
      name: "Magnus",
      accuracy: 92.4,
      estimatedElo: 2650,
      counts: { ...emptyCounts },
    },
    black: {
      name: "Hikaru",
      accuracy: 78.1,
      estimatedElo: 2150,
      counts: { ...emptyCounts },
    },
    result: "*",
    moves,
    criticalPlies: [10],
    coachVerdictAr: "ملخص تجريبي.",
    depth: 12,
    analyzedAt: "2026-12-15T10:00:00.000Z",
  };
}

describe("cloudSync serialization and puzzleExtractor", () => {
  it("normalizes PGN hashes deterministically across formatting differences", () => {
    const id1 = normalizeGameDocId('[Event "Test"]\n1. e4 e5 2. Nf3 Nc6 *');
    const id2 = normalizeGameDocId("1. e4   e5\n2. Nf3 Nc6 {comment} *");
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^gm_[0-9a-f]{16}$/);
  });

  it("serializes and hydrates GameReviewResult cleanly without undefined fields", () => {
    const review = makeReview([
      makeMove({
        ply: 5,
        color: "w",
        san: "Bc4",
        uci: "f1c4",
        from: "f1",
        to: "c4",
        classification: "best",
      }),
    ]);

    const serialized = serializeGameReviewForCloud(review);
    expect(serialized.id).toMatch(/^gm_[0-9a-f]{16}$/);
    expect(serialized.whiteAcc).toBe(92.4);
    expect(serialized.blackAcc).toBe(78.1);
    expect(serialized.summary.moves).toHaveLength(1);
    // Ensure JSON round-trip preserves structure without undefined keys
    const jsonRoundTrip = JSON.parse(JSON.stringify(serialized));
    const hydrated = hydrateCloudGameToReview(jsonRoundTrip);
    expect(hydrated.white.name).toBe("Magnus");
    expect(hydrated.moves[0].san).toBe("Bc4");
    expect(hydrated.opening?.nameAr).toBe("افتتاح الملك");
  });

  it("extracts up to 5 highest-swing blunder and miss puzzles and preserves progress on merge", () => {
    const moves: AnalyzedMove[] = [
      // Minor blunder with negligible swing -> filtered out
      makeMove({
        ply: 4,
        color: "b",
        san: "a6",
        uci: "a7a6",
        classification: "blunder",
        evalBefore: { cp: 20, mate: null },
        evalAfter: { cp: 40, mate: null },
        bestMoveUci: "b8c6",
        bestMoveSan: "Nc6",
      }),
      // 6 sharp blunder/miss candidates -> only top 5 by swing kept
      makeMove({
        ply: 7,
        color: "w",
        san: "Qe2",
        uci: "d1e2",
        classification: "miss",
        evalBefore: { cp: 420, mate: null },
        evalAfter: { cp: 20, mate: null },
        bestMoveUci: "f3f7",
        bestMoveSan: "Qxf7+",
      }),
      makeMove({
        ply: 9,
        color: "w",
        san: "h3",
        uci: "h2h3",
        classification: "blunder",
        evalBefore: { cp: 0, mate: null },
        evalAfter: { cp: -600, mate: null },
        bestMoveUci: "e1g1",
        bestMoveSan: "O-O",
      }),
      makeMove({
        ply: 11,
        color: "w",
        san: "a3",
        uci: "a2a3",
        classification: "blunder",
        evalBefore: { cp: 50, mate: null },
        evalAfter: { cp: -320, mate: null },
        bestMoveUci: "d2d4",
        bestMoveSan: "d4",
      }),
      makeMove({
        ply: 13,
        color: "w",
        san: "b3",
        uci: "b2b3",
        classification: "miss",
        evalBefore: { cp: 280, mate: null },
        evalAfter: { cp: 10, mate: null },
        bestMoveUci: "c4f7",
        bestMoveSan: "Bxf7+",
      }),
      makeMove({
        ply: 15,
        color: "w",
        san: "g3",
        uci: "g2g3",
        classification: "blunder",
        evalBefore: { cp: 10, mate: null },
        evalAfter: { cp: -450, mate: null },
        bestMoveUci: "f1e1",
        bestMoveSan: "Re1",
      }),
      makeMove({
        ply: 17,
        color: "w",
        san: "Kb1",
        uci: "c1b1",
        classification: "blunder",
        evalBefore: { cp: 20, mate: null },
        evalAfter: { cp: -180, mate: null },
        bestMoveUci: "h1e1",
        bestMoveSan: "Rhe1",
      }),
    ];

    const review = makeReview(moves);
    const extracted = extractTacticalPuzzles(review, 5);
    expect(extracted).toHaveLength(5);
    expect(extracted.every((p) => p.id.startsWith("pz_"))).toBe(true);
    expect(extracted.every((p) => p.solved === false && p.attempts === 0)).toBe(true);
    // Weakest swing (ply 17, 200cp) and negligible swing (ply 4) should be excluded
    expect(extracted.some((p) => p.ply === 4)).toBe(false);
    expect(extracted.some((p) => p.ply === 17)).toBe(false);

    // Merging keeps existing solved state untouched
    const solvedExisting = [{ ...extracted[0], attempts: 2, solved: true }];
    const merged = mergeExtractedPuzzles(solvedExisting, extracted);
    const matched = merged.find((p) => p.id === extracted[0].id);
    expect(matched?.solved).toBe(true);
    expect(matched?.attempts).toBe(2);
  });

  it("computes spaced repetition intervals (+1 -> +3 -> +7 -> +14 days) and due status", () => {
    const baseTime = new Date("2026-12-15T12:00:00.000Z");
    let puzzle = {
      id: "pz_sr_1",
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      bestMoveUci: "e2e4",
      bestMoveSan: "e4",
      playedSan: "a3",
      classification: "blunder" as const,
      evalSwing: 300,
      gameTitle: "Test × Test",
      createdAt: baseTime.toISOString(),
      attempts: 0,
      solved: false,
      nextReviewAt: baseTime.toISOString(),
      ply: 1,
      color: "w" as const,
    };

    expect(isPuzzleDue(puzzle, baseTime.getTime())).toBe(true);

    // Solve 1 -> +1 day
    const s1 = computeNextPuzzleState(puzzle, "solved", { now: baseTime });
    expect(s1.intervalDays).toBe(1);
    expect(s1.updated.solved).toBe(true);
    expect(s1.updated.solvedCount).toBe(1);
    expect(isPuzzleDue(s1.updated, baseTime.getTime() + 1000)).toBe(false);
    expect(isPuzzleDue(s1.updated, baseTime.getTime() + 86_400_000)).toBe(true);

    // Solve 2 -> +3 days
    const s2 = computeNextPuzzleState(s1.updated, "solved", { now: baseTime });
    expect(s2.intervalDays).toBe(3);
    expect(s2.updated.solvedCount).toBe(2);

    // Solve 3 -> +7 days
    const s3 = computeNextPuzzleState(s2.updated, "solved", { now: baseTime });
    expect(s3.intervalDays).toBe(7);
    expect(s3.updated.solvedCount).toBe(3);

    // Solve 4 -> +14 days (capped at 14)
    const s4 = computeNextPuzzleState(s3.updated, "solved", { now: baseTime });
    expect(s4.intervalDays).toBe(14);
    expect(s4.updated.solvedCount).toBe(4);

    // Solve with hint keeps it due immediately (intervalDays = 0)
    const withHelp = computeNextPuzzleState(puzzle, "solved", {
      usedHelp: true,
      now: baseTime,
    });
    expect(withHelp.intervalDays).toBe(0);
    expect(isPuzzleDue(withHelp.updated, baseTime.getTime())).toBe(true);
  });
});
