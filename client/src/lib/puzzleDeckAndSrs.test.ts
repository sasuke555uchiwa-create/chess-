import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import fs from "fs";
import path from "path";
import type { UnifiedPuzzle } from "@shared/chess";
import {
  MAX_SEEN_PUZZLE_IDS,
  PUZZLE_THEME_CATALOG,
  applyPuzzleSetupMove,
  drawNextFromThemeDeck,
  mergeSeenPuzzleIds,
  sanitizePuzzleActivity,
  sanitizeSeenPuzzleIds,
  type ThemeDeckMap,
} from "./puzzleSources";
import { getEcoDatabaseStats, normalizeFenKey } from "./openingBook";
import {
  buildSpotTheIdeaPrompt,
  computeBlindRecallScore,
  createInitialSrsCard,
  getDueSrsPositions,
  recordPositionSrsReview,
  reviewSrsCard,
  type SrsPositionStore,
} from "./srsEngine";

const NEW_10_THEMES = [
  "intermezzo",
  "zugzwang",
  "quietMove",
  "defensiveMove",
  "trappedPiece",
  "exposedKing",
  "attackingF2F7",
  "smotheredMate",
  "backRankMate",
  "advantage",
] as const;

describe("Zero-Repeat Puzzle Engine & 26 Themes", () => {
  it("contains 26 localized themes including all 10 new Lichess taxonomy themes", () => {
    expect(PUZZLE_THEME_CATALOG.length).toBeGreaterThanOrEqual(26);
    const ids = new Set(PUZZLE_THEME_CATALOG.map((t) => t.id));
    for (const id of NEW_10_THEMES) {
      expect(ids.has(id)).toBe(true);
    }
    for (const theme of PUZZLE_THEME_CATALOG) {
      expect(theme.title.en.length).toBeGreaterThan(0);
      expect(theme.title.fr.length).toBeGreaterThan(0);
      expect(theme.title.ar.length).toBeGreaterThan(0);
    }
  });

  it("loads client/public/data/puzzles-extra.json with 100% legal chess.js replays and all 10 new themes covered", () => {
    const filePath = path.resolve(process.cwd(), "client/public/data/puzzles-extra.json");
    const extra = JSON.parse(fs.readFileSync(filePath, "utf8")) as UnifiedPuzzle[];
    expect(extra.length).toBeGreaterThanOrEqual(140);

    const seenIds = new Set<string>();
    const themeCounts = new Map<string, number>();

    for (const p of extra) {
      expect(seenIds.has(p.id)).toBe(false);
      seenIds.add(p.id);

      const setup = applyPuzzleSetupMove(p);
      const board = new Chess(setup.startFen);
      expect(setup.solutionMoves.length).toBeGreaterThanOrEqual(1);

      for (const uci of setup.solutionMoves) {
        const mv = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        expect(mv, `illegal move ${uci} in ${p.id}`).toBeTruthy();
      }

      for (const th of p.themes) {
        themeCounts.set(th, (themeCounts.get(th) ?? 0) + 1);
      }
    }

    for (const th of NEW_10_THEMES) {
      expect(themeCounts.get(th) ?? 0, `missing theme ${th}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("draws every puzzle in a theme without repeating until 100% exhaustion, then recycles only that theme", () => {
    const poolA = ["a1", "a2", "a3", "a4", "a5"];
    const poolB = ["b1", "b2"];
    let decks: ThemeDeckMap = {};
    let seen: string[] = ["b1"];
    const drawn: string[] = [];

    for (let i = 0; i < poolA.length; i++) {
      const res = drawNextFromThemeDeck({
        themeKey: "theme:A",
        poolIds: poolA,
        seenIds: seen,
        decks,
      });
      expect(res.recycled).toBe(false);
      expect(res.puzzleId).not.toBeNull();
      drawn.push(res.puzzleId!);
      decks = res.nextDecks;
      seen = res.nextSeenIds;
    }

    expect(new Set(drawn).size).toBe(poolA.length);
    // Other theme's seen IDs remain untouched
    expect(seen).toContain("b1");

    // Next draw after 100% completion must recycle theme A ONLY
    const recycledDraw = drawNextFromThemeDeck({
      themeKey: "theme:A",
      poolIds: poolA,
      seenIds: seen,
      decks,
    });
    expect(recycledDraw.recycled).toBe(true);
    expect(poolA).toContain(recycledDraw.puzzleId!);
    expect(recycledDraw.nextSeenIds).toContain("b1");

    // Theme B must NOT see b1 again yet
    const drawB = drawNextFromThemeDeck({
      themeKey: "theme:B",
      poolIds: poolB,
      seenIds: recycledDraw.nextSeenIds,
      decks: recycledDraw.nextDecks,
    });
    expect(drawB.recycled).toBe(false);
    expect(drawB.puzzleId).toBe("b2");
  });

  it("caps seenPuzzleIds at 1000 and preserves them in PuzzleActivityState", () => {
    const huge = Array.from({ length: 1350 }, (_, i) => `p_${i}`);
    const clean = sanitizeSeenPuzzleIds(huge);
    expect(clean.length).toBe(MAX_SEEN_PUZZLE_IDS);
    expect(clean[0]).toBe("p_350");
    expect(clean[clean.length - 1]).toBe("p_1349");

    const merged = mergeSeenPuzzleIds(["x_1", "p_1349"], clean);
    expect(merged.length).toBe(MAX_SEEN_PUZZLE_IDS);
    expect(merged[merged.length - 1]).toBe("p_1349");
    expect(merged).toContain("x_1");

    const sanitizedActivity = sanitizePuzzleActivity({
      seenPuzzleIds: huge,
      rating: 1400,
    });
    expect(sanitizedActivity.seenPuzzleIds?.length).toBe(MAX_SEEN_PUZZLE_IDS);
  });
});

describe("Openings Transposition & ECO Coverage", () => {
  it("indexes 1,000+ ECO A–E lines and normalizes transpositions cleanly", () => {
    const stats = getEcoDatabaseStats();
    expect(stats.lines).toBeGreaterThanOrEqual(1000);
    expect(stats.uniqueEcoCodes).toBeGreaterThanOrEqual(350);

    const k1 = normalizeFenKey(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"
    );
    const k2 = normalizeFenKey(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 3 7"
    );
    expect(k1).toBe(k2);
  });
});

describe("SM-2 Per-Position SRS Engine & Learn Modes", () => {
  const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const now = 1_700_000_000_000;

  it("advances SM-2 intervals 1 -> 6 -> round(6 * ef) and resets on lapse", () => {
    let card = createInitialSrsCard({
      fen: startFen,
      courseId: "italian",
      nodeId: "n1",
      label: "Italian Intro",
      expectedSan: "e4",
      nowMs: now,
    });

    card = reviewSrsCard(card, 5, now);
    expect(card.repetitions).toBe(1);
    expect(card.intervalDays).toBe(1);
    expect(card.lapses).toBe(0);

    card = reviewSrsCard(card, 4, now + 86_400_000);
    expect(card.repetitions).toBe(2);
    expect(card.intervalDays).toBe(6);

    const prevEf = card.easeFactor;
    card = reviewSrsCard(card, 5, now + 7 * 86_400_000);
    expect(card.repetitions).toBe(3);
    expect(card.intervalDays).toBe(Math.round(6 * card.easeFactor));
    expect(card.easeFactor).toBeGreaterThanOrEqual(prevEf);

    // Lapse resets repetitions & increments lapses
    card = reviewSrsCard(card, 1, now + 25 * 86_400_000);
    expect(card.repetitions).toBe(0);
    expect(card.intervalDays).toBe(1);
    expect(card.lapses).toBe(1);
    expect(card.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it("prioritizes overdue SRS positions by lapses, lowest easeFactor, then earliest due date", () => {
    let store: SrsPositionStore = {};
    store = recordPositionSrsReview(store, {
      fen: startFen,
      courseId: "italian",
      nodeId: "n1",
      label: "Easy",
      expectedSan: "e4",
      quality: 5,
      nowMs: now - 10 * 86_400_000,
    });
    const fen2 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
    store = recordPositionSrsReview(store, {
      fen: fen2,
      courseId: "italian",
      nodeId: "n2",
      label: "Missed",
      expectedSan: "Nf3",
      quality: 1,
      nowMs: now - 3 * 86_400_000,
    });

    const due = getDueSrsPositions(store, now);
    expect(due.length).toBe(2);
    expect(due[0].nodeId).toBe("n2"); // higher lapses first
  });

  it("generates deterministic 4-option Spot the Idea prompts and grades Blind Repertoire recall %", () => {
    const p1 = buildSpotTheIdeaPrompt(startFen, "e4", "ar");
    const p2 = buildSpotTheIdeaPrompt(startFen, "e4", "ar");
    expect(p1.options.length).toBe(4);
    expect(p1.options.filter((o) => o.isCorrect).length).toBe(1);
    expect(p1.options.map((o) => o.id)).toEqual(p2.options.map((o) => o.id));
    expect(p1.goalId).toBe("control_center");

    const f7Fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    expect(buildSpotTheIdeaPrompt(f7Fen, "Bc4", "en").goalId).toBe("attack_f7");

    expect(computeBlindRecallScore(5, 5)).toEqual({ correct: 5, total: 5, pct: 100, grade: "S" });
    expect(computeBlindRecallScore(9, 10).grade).toBe("A");
    expect(computeBlindRecallScore(7, 10).grade).toBe("B");
    expect(computeBlindRecallScore(5, 10).grade).toBe("C");
    expect(computeBlindRecallScore(2, 10).grade).toBe("D");
  });
});
