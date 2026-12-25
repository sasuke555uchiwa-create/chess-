import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, beforeEach } from "vitest";
import { Chess } from "chess.js";
import type { GameReviewResult, UnifiedPuzzle } from "@shared/chess";
import { SEED_PUZZLES } from "../data/seedPuzzles";
import { ServerPuzzlePool } from "../../../server/puzzlePool";
import { SerializedApiQueue } from "../../../server/lichessProxyHelper";
import {
  resetVaultMemoryForTests,
  vaultGetAllPuzzles,
  vaultGetScannedGameIds,
  vaultGetSeenIds,
  vaultMarkGamesScanned,
  vaultMarkSeenIds,
  vaultPutPuzzles,
  vaultRemoveSeenIds,
} from "./puzzleVault";
import {
  convertTacticalToUnifiedPuzzle,
  extractHighImpactBlunderPuzzles,
} from "./puzzleExtractor";
import { PUZZLE_THEME_CATALOG } from "./puzzleSources";

const SHARD_NAMES = ["tactics", "mates", "endgames", "openings"] as const;

describe("Lazy-loaded puzzle shards integrity", () => {
  it("contains >= 500 unique, chess.js-verified puzzles with zero duplicate IDs across base, extra, and shards", () => {
    const projectRoot = path.resolve(process.cwd());
    const extraPath = path.join(projectRoot, "client", "public", "data", "puzzles-extra.json");
    const extra = JSON.parse(fs.readFileSync(extraPath, "utf8")) as UnifiedPuzzle[];

    const seenIds = new Set<string>(SEED_PUZZLES.map((p) => p.id));
    for (const p of extra) seenIds.add(p.id);

    const shardAll: UnifiedPuzzle[] = [];
    const themeCounts = new Map<string, number>();

    for (const shard of SHARD_NAMES) {
      const filePath = path.join(projectRoot, "client", "public", "data", "puzzles", `${shard}.json`);
      expect(fs.existsSync(filePath)).toBe(true);
      const list = JSON.parse(fs.readFileSync(filePath, "utf8")) as UnifiedPuzzle[];
      expect(list.length).toBeGreaterThanOrEqual(50);

      for (const p of list) {
        expect(seenIds.has(p.id), `duplicate puzzle id ${p.id}`).toBe(false);
        seenIds.add(p.id);
        shardAll.push(p);

        const chess = new Chess(p.fen);
        expect(p.moves.length).toBeGreaterThanOrEqual(2);
        for (let i = 0; i < p.moves.length; i++) {
          const uci = p.moves[i];
          const mv = chess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4] || undefined,
          });
          expect(mv, `illegal move[${i}]=${uci} in ${p.id}`).toBeTruthy();
        }

        // Strict mate checks
        if (p.themes.includes("mateIn1")) {
          const c2 = new Chess(p.fen);
          for (let i = 0; i < 2; i++) {
            const u = p.moves[i];
            c2.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
          }
          expect(c2.isCheckmate(), `${p.id} tagged mateIn1 must mate on ply 2`).toBe(true);
        }
        if (p.themes.includes("mateIn2")) {
          const c2 = new Chess(p.fen);
          for (let i = 0; i < 4; i++) {
            const u = p.moves[i];
            c2.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
          }
          expect(c2.isCheckmate(), `${p.id} tagged mateIn2 must mate on ply 4`).toBe(true);
        }
        if (p.themes.includes("mateIn3")) {
          const c2 = new Chess(p.fen);
          for (let i = 0; i < 6; i++) {
            const u = p.moves[i];
            c2.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
          }
          expect(c2.isCheckmate(), `${p.id} tagged mateIn3 must mate on ply 6`).toBe(true);
        }

        for (const t of p.themes) {
          themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1);
        }
      }
    }

    expect(shardAll.length).toBeGreaterThanOrEqual(500);
    // Include strictly validated base + extra banks in combined coverage check
    for (const p of [...SEED_PUZZLES, ...extra]) {
      for (const t of p.themes) {
        themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1);
      }
    }
    // Every canonical catalog theme remains covered by strictly validated local banks
    for (const meta of PUZZLE_THEME_CATALOG) {
      expect(
        themeCounts.get(meta.id) ?? 0,
        `theme ${meta.id} should have >= 4 validated puzzles`
      ).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("ServerPuzzlePool batch endpoint logic", () => {
  it("caps count to 25, guarantees zero duplicates across consecutive batches, and falls back to mix mode", async () => {
    const pool = new ServerPuzzlePool({
      projectRoot: process.cwd(),
      queue: new SerializedApiQueue(0),
      userAgent: "mirqab-test/1.0",
      // Prevent external network calls during unit tests
      fetchFn: async () => new Response(JSON.stringify({}), { status: 503 }),
    });

    const first = await pool.getBatch(
      { theme: "fork", minRating: 900, maxRating: 1600, count: 50, excludeIds: [] },
      { waitForRefill: false }
    );
    expect(first.puzzles.length).toBe(25);
    expect(first.poolSize).toBeGreaterThan(500);
    expect(first.sources.seed).toBe(25);

    const firstIds = first.puzzles.map((p) => p.id);
    const second = await pool.getBatch(
      { theme: "fork", minRating: 900, maxRating: 1600, count: 20, excludeIds: firstIds },
      { waitForRefill: false }
    );
    expect(second.puzzles.length).toBe(20);
    for (const p of second.puzzles) {
      expect(firstIds).not.toContain(p.id);
    }

    const niche = await pool.getBatch(
      { theme: "nonExistentRareMotif", minRating: 1000, maxRating: 1500, count: 10, excludeIds: [] },
      { waitForRefill: false }
    );
    expect(niche.mixFallback).toBe(true);
    expect(niche.puzzles.length).toBe(10);
  });

  it("tags live Lichess/Chess.com/my_games sources accurately", async () => {
    const pool = new ServerPuzzlePool({
      projectRoot: process.cwd(),
      queue: new SerializedApiQueue(0),
      userAgent: "mirqab-test/1.0",
      seedDirs: [],
      fetchFn: async () => new Response("{}", { status: 503 }),
    });

    pool.addPuzzle({
      id: "li_abc",
      fen: "6k1/5ppp/8/8/8/5Q2/5PPP/6K1 b - - 0 1",
      moves: ["g8f8", "f3a8"],
      rating: 1400,
      themes: ["fork"],
      openingTags: [],
      source: "lichess-live",
    });
    pool.addPuzzle({
      id: "cc_xyz",
      fen: "6k1/5ppp/8/8/8/5Q2/5PPP/6K1 b - - 0 1",
      moves: ["g8f8", "f3a8"],
      rating: 1420,
      themes: ["fork"],
      openingTags: [],
      source: "chesscom-random",
    });
    pool.addPuzzle({
      id: "mg_1",
      fen: "6k1/5ppp/8/8/8/5Q2/5PPP/6K1 b - - 0 1",
      moves: ["", "f3a8"],
      rating: 1430,
      themes: ["fork"],
      openingTags: [],
      source: "my_games",
    });

    const batch = await pool.getBatch({ theme: "fork", count: 10 }, { waitForRefill: false });
    expect(batch.sources.lichess).toBe(1);
    expect(batch.sources.chesscom).toBe(1);
    expect(batch.sources.my_games).toBe(1);
  });
});

describe("puzzleVault fallback persistence", () => {
  beforeEach(() => {
    resetVaultMemoryForTests();
  });

  it("stores puzzles, seenIds, recycled removal, and scannedGameIds cleanly", async () => {
    const sample: UnifiedPuzzle = {
      id: "v_1",
      fen: "6k1/5ppp/8/8/8/5Q2/5PPP/6K1 b - - 0 1",
      moves: ["g8f8", "f3a8"],
      rating: 1200,
      themes: ["backRankMate"],
      openingTags: [],
      source: "lichess-live",
    };
    await vaultPutPuzzles([sample]);
    const stored = await vaultGetAllPuzzles();
    expect(stored).toHaveLength(1);
    expect(stored[0].sourceTag).toBe("lichess");

    await vaultMarkSeenIds(["v_1", "v_2"]);
    expect(await vaultGetSeenIds()).toEqual(["v_1", "v_2"]);

    await vaultRemoveSeenIds(["v_1"]);
    expect(await vaultGetSeenIds()).toEqual(["v_2"]);

    await vaultMarkGamesScanned(["li_game_1", "cc_game_2"], "lichess");
    const scanned = await vaultGetScannedGameIds();
    expect(scanned.has("li_game_1")).toBe(true);
    expect(scanned.has("cc_game_2")).toBe(true);
  });
});

describe("extractHighImpactBlunderPuzzles", () => {
  it("extracts only moves with winDrop >= 15% and respects playerColor filter", () => {
    const fakeReview = {
      id: "r1",
      pgn: "",
      white: { name: "Alice", rating: 1400, accuracy: 80 },
      black: { name: "Bob", rating: 1400, accuracy: 75 },
      result: "0-1",
      analyzedAt: "2026-12-24T00:00:00.000Z",
      moves: [
        {
          ply: 1,
          moveNumber: 1,
          color: "w",
          san: "Qh5",
          uci: "d1h5",
          fenBefore: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1",
          fenAfter: "rnbqkbnr/pppppppp/8/7Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 1",
          bestMoveUci: "g1f3",
          bestMoveSan: "Nf3",
          evalBefore: { cp: 150, mate: null },
          evalAfter: { cp: -200, mate: null },
          classification: "blunder",
          cpLoss: 350,
          pvSan: ["Nf3", "Nc6"],
        },
        {
          ply: 2,
          moveNumber: 1,
          color: "w",
          san: "h3",
          uci: "h2h3",
          fenBefore: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1",
          fenAfter: "rnbqkbnr/pppppppp/8/8/4P3/7P/PPPP1PP1/RNBQKBNR b KQkq - 0 1",
          bestMoveUci: "g1f3",
          bestMoveSan: "Nf3",
          evalBefore: { cp: 20, mate: null },
          evalAfter: { cp: -25, mate: null },
          classification: "blunder",
          cpLoss: 45,
        },
        {
          ply: 3,
          moveNumber: 2,
          color: "b",
          san: "a6",
          uci: "a7a6",
          fenBefore: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
          fenAfter: "rnbqkbnr/1ppppppp/p7/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
          bestMoveUci: "e7e5",
          bestMoveSan: "e5",
          evalBefore: { cp: -180, mate: null },
          evalAfter: { cp: 220, mate: null },
          classification: "blunder",
          cpLoss: 400,
        },
      ],
    } as unknown as GameReviewResult;

    const whiteOnly = extractHighImpactBlunderPuzzles(fakeReview, {
      playerColor: "w",
      minWinDrop: 15,
    });
    expect(whiteOnly).toHaveLength(1);
    expect(whiteOnly[0].playedSan).toBe("Qh5");

    const unified = convertTacticalToUnifiedPuzzle(whiteOnly[0]);
    expect(unified.source).toBe("my_games");
    expect(unified.sourceTag).toBe("my_games");
  });
});
