import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { UnifiedPuzzle } from "@shared/chess";
import { SEED_PUZZLES } from "../data/seedPuzzles";
import {
  evaluateAlternativeMoveOutcome,
  isVerifiedExternalPuzzle,
  sortPuzzlesBySourcePriority,
  validatePuzzleStrict,
} from "./puzzleValidation";
import { validateUserSolutionMove } from "./puzzleSources";

const SHARD_FILES = [
  "client/public/data/puzzles/tactics.json",
  "client/public/data/puzzles/mates.json",
  "client/public/data/puzzles/endgames.json",
  "client/public/data/puzzles/openings.json",
  "client/public/data/puzzles-extra.json",
];

describe("Strict local seed puzzle bank audit", () => {
  it("passes strict chess.js legality, mate-accuracy, and tactical soundness for 100% of SEED_PUZZLES", () => {
    expect(SEED_PUZZLES.length).toBeGreaterThanOrEqual(140);
    for (const puzzle of SEED_PUZZLES) {
      const res = validatePuzzleStrict(puzzle);
      expect(res.ok, `SEED_PUZZLES ${puzzle.id} failed: ${res.reason}`).toBe(true);
    }
  });

  it("passes strict chess.js legality, mate-accuracy, and tactical soundness for 100% of JSON shards & puzzles-extra.json", () => {
    const projectRoot = path.resolve(process.cwd());
    let totalChecked = 0;

    for (const relPath of SHARD_FILES) {
      const fullPath = path.join(projectRoot, relPath);
      const list = JSON.parse(fs.readFileSync(fullPath, "utf8")) as UnifiedPuzzle[];
      expect(list.length, `${relPath} should stay populated`).toBeGreaterThan(40);
      totalChecked += list.length;

      for (const puzzle of list) {
        const res = validatePuzzleStrict(puzzle);
        expect(res.ok, `${relPath} ${puzzle.id} failed: ${res.reason}`).toBe(true);
      }
    }

    expect(totalChecked).toBeGreaterThanOrEqual(700);
  });

  it("rejects illegal moves, odd move counts, draws, and mislabeled mateIn1 puzzles", () => {
    const badMateIn1: UnifiedPuzzle = {
      id: "bad_m1",
      fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1",
      moves: ["g8h8", "a1a7"], // check? not even checkmate!
      rating: 1000,
      themes: ["mateIn1"],
      openingTags: [],
      source: "seed",
    };
    expect(validatePuzzleStrict(badMateIn1).ok).toBe(false);
    expect(validatePuzzleStrict(badMateIn1).reason).toBe("mislabeled_mateIn1");

    const badDraw: UnifiedPuzzle = {
      id: "bad_draw",
      fen: "7r/8/8/5k2/8/8/3B4/6K1 b - - 0 1",
      moves: ["f5f6", "d2c3", "f6f7", "c3h8"], // K+B vs K draw
      rating: 1200,
      themes: ["skewer"],
      openingTags: [],
      source: "seed",
    };
    expect(validatePuzzleStrict(badDraw).ok).toBe(false);
    expect(validatePuzzleStrict(badDraw).reason).toBe("ends_in_draw");

    // Regression: old sh_tac_sk_2_d hung the rook directly to Rxg1 with zero compensation
    const brokenSkewer: UnifiedPuzzle = {
      id: "sh_tac_sk_2_d",
      fen: "6k1/7r/8/8/8/8/8/R6K w - - 0 1",
      moves: ["h1g2", "h7g7", "g2f3", "g7g1"],
      rating: 1200,
      themes: ["skewer", "rookEndgame"],
      openingTags: [],
      source: "seed",
    };
    const skRes = validatePuzzleStrict(brokenSkewer);
    expect(skRes.ok).toBe(false);
    expect(skRes.reason).toContain("hangs_final_piece:g1:5");

    // Regression: allowing opponent immediate mate-in-1 must be rejected
    const allowsOppM1: UnifiedPuzzle = {
      id: "bad_opp_m1",
      fen: "3r2k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1",
      moves: ["g8h8", "a1a7"], // Black plays Rd1# next move!
      rating: 1100,
      themes: ["fork"],
      openingTags: [],
      source: "seed",
    };
    expect(validatePuzzleStrict(allowsOppM1).ok).toBe(false);
    expect(validatePuzzleStrict(allowsOppM1).reason).toBe("allows_opp_mate_in_1");

    // Valid royal fork where knight is recaptured after winning queen (+9 - 3 = +6 net) MUST pass
    const validFork: UnifiedPuzzle = {
      id: "good_royal_fork",
      fen: "4q2k/5pp1/8/7N/8/7P/5PP1/6K1 b - - 0 1",
      moves: ["h8g8", "h5f6", "g8f8", "f6e8"],
      rating: 1120,
      themes: ["fork"],
      openingTags: [],
      source: "seed",
    };
    expect(validatePuzzleStrict(validFork).ok).toBe(true);
  });
});

describe("Verified real puzzle source prioritization", () => {
  it("always ranks lichess & chesscom verified puzzles ahead of my_games and local seeds", () => {
    const seed: UnifiedPuzzle = {
      id: "s1",
      fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1",
      moves: ["g8h8", "a1a8"],
      rating: 1200,
      themes: ["mateIn1"],
      openingTags: [],
      source: "seed",
    };
    const mine: UnifiedPuzzle = {
      ...seed,
      id: "m1",
      source: "my_games",
      sourceTag: "my_games",
      rating: 1200,
    };
    const cc: UnifiedPuzzle = {
      ...seed,
      id: "c1",
      source: "chesscom-daily",
      sourceTag: "chesscom",
      rating: 1550,
    };
    const li: UnifiedPuzzle = {
      ...seed,
      id: "l1",
      source: "lichess-live",
      sourceTag: "lichess",
      rating: 1450,
    };

    expect(isVerifiedExternalPuzzle(li)).toBe(true);
    expect(isVerifiedExternalPuzzle(cc)).toBe(true);
    expect(isVerifiedExternalPuzzle(mine)).toBe(false);
    expect(isVerifiedExternalPuzzle(seed)).toBe(false);

    const sorted = sortPuzzlesBySourcePriority([seed, mine, cc, li], 1200);
    expect(sorted.map((p) => p.id)).toEqual(["l1", "c1", "m1", "s1"]);
  });
});

describe("Smart alternative-move tolerance", () => {
  it("immediately accepts any alternative legal checkmate as correct", () => {
    // White has Ra8# AND Qd8# available — playing Ra8# when Qd8# is expected must be accepted
    const res = validateUserSolutionMove(
      "6k1/5ppp/8/8/8/8/5PPP/RQ4K1 w - - 0 1",
      "a1",
      "a8",
      "b1b8"
    );
    expect(res.legal).toBe(true);
    expect(res.isImmediateMate).toBe(true);
    expect(res.isCorrect).toBe(true);
  });

  it("classifies forced mate-in-N as alternative_winning (NOT blunder)", () => {
    const out = evaluateAlternativeMoveOutcome({
      playerColor: "w",
      isImmediateMate: false,
      userAfterScore: { cp: 10000, mate: 2 },
      expectedAfterScore: { cp: 10000, mate: 1 },
    });
    expect(out.verdict).toBe("alternative_winning");
  });

  it("classifies completely winning alternative (+5.0 or better) as alternative_winning", () => {
    const out = evaluateAlternativeMoveOutcome({
      playerColor: "w",
      isImmediateMate: false,
      userAfterScore: { cp: 560, mate: null },
      expectedAfterScore: { cp: 900, mate: null },
    });
    expect(out.verdict).toBe("alternative_winning");

    // Works symmetrically from Black's perspective
    const outBlack = evaluateAlternativeMoveOutcome({
      playerColor: "b",
      isImmediateMate: false,
      userAfterScore: { cp: -520, mate: null },
      expectedAfterScore: { cp: -850, mate: null },
    });
    expect(outBlack.verdict).toBe("alternative_winning");
  });

  it("classifies move within 0.8 pawns (80cp) of expected solution as alternative_winning", () => {
    const out = evaluateAlternativeMoveOutcome({
      playerColor: "w",
      isImmediateMate: false,
      userAfterScore: { cp: 245, mate: null },
      expectedAfterScore: { cp: 320, mate: null },
    });
    expect(out.verdict).toBe("alternative_winning");
  });

  it("classifies real mistake losing decisive edge as wrong", () => {
    const out = evaluateAlternativeMoveOutcome({
      playerColor: "w",
      isImmediateMate: false,
      userAfterScore: { cp: -180, mate: null },
      expectedAfterScore: { cp: 550, mate: null },
    });
    expect(out.verdict).toBe("wrong");
  });
});
