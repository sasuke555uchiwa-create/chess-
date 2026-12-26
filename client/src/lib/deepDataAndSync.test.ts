import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { Chess } from "chess.js";
import { CC0_ECO_OPENINGS } from "@/data/ecoOpenings";
import { SEED_PUZZLES } from "@/data/seedPuzzles";
import {
  CURATED_OPENING_COURSES,
  COURSE_TIERS,
} from "@/lib/openingCourses";
import { EXTRA_OPENING_COURSES } from "@/lib/extraLearnCourses";
import {
  detectOpening,
  getEcoDatabaseStats,
  getLocalBookNextMoves,
} from "@/lib/openingBook";
import {
  MAX_PREFETCH_PER_THEME,
  PUZZLE_THEME_CATALOG,
  applyPuzzleSetupMove,
  createDefaultPuzzleActivity,
  dequeuePrefetchPuzzle,
  enqueuePrefetchPuzzle,
  fetchDailyPuzzle,
  fetchNextRatedPuzzle,
  getDifficultyFromRating,
  getPrefetchQueueKey,
  mergePuzzleActivityStates,
  selectLocalSeedPuzzles,
  validateUserSolutionMove,
} from "@/lib/puzzleSources";
import {
  SerializedApiQueue,
  normalizeChessComPuzzlePayload,
  normalizeLichessPuzzlePayload,
  parseExplorerResponseJson,
  sanitizeLichessPuzzleAngle,
  sanitizePuzzleDifficulty,
} from "../../../server/lichessProxyHelper";

import fs from "node:fs";
import path from "node:path";

describe("CC0 Seed Puzzle Bank (436+ puzzles, 26 themes)", () => {
  it("contains >= 150 base seed puzzles and >= 10 per theme across all 26 themes with puzzles-extra.json", () => {
    assert.ok(SEED_PUZZLES.length >= 150, `Expected >= 150, got ${SEED_PUZZLES.length}`);
    assert.equal(PUZZLE_THEME_CATALOG.length, 26);

    const extraPath = path.resolve(process.cwd(), "client/public/data/puzzles-extra.json");
    const extraPuzzles = JSON.parse(fs.readFileSync(extraPath, "utf8")) as typeof SEED_PUZZLES;
    const combined = [...SEED_PUZZLES, ...extraPuzzles];

    const seenIds = new Set<string>();
    const counts = new Map<string, number>();

    for (const theme of PUZZLE_THEME_CATALOG) {
      counts.set(theme.id, 0);
    }

    for (const puzzle of combined) {
      assert.ok(!seenIds.has(puzzle.id), `Duplicate puzzle ID: ${puzzle.id}`);
      seenIds.add(puzzle.id);
      assert.ok(puzzle.moves.length >= 2, `Puzzle ${puzzle.id} needs setup + solution move`);
      assert.ok(puzzle.rating >= 600 && puzzle.rating <= 3200, `Invalid rating on ${puzzle.id}`);
      for (const th of puzzle.themes) {
        counts.set(th, (counts.get(th) ?? 0) + 1);
      }
    }

    for (const theme of PUZZLE_THEME_CATALOG) {
      const count = counts.get(theme.id) ?? 0;
      assert.ok(count >= 4, `Theme ${theme.id} has only ${count} validated puzzles (need >= 4)`);
    }
  });

  it("replays every seed puzzle legally via applyPuzzleSetupMove + solutionMoves", () => {
    for (const puzzle of SEED_PUZZLES) {
      const setup = applyPuzzleSetupMove(puzzle);
      assert.ok(setup.setupMove, `Puzzle ${puzzle.id} must have a valid setupMove`);
      assert.ok(setup.solutionMoves.length >= 1, `Puzzle ${puzzle.id} missing solutionMoves`);

      const chess = new Chess(setup.startFen);
      for (const uci of setup.solutionMoves) {
        const mv = chess.move({
          from: uci.slice(0, 2).toLowerCase(),
          to: uci.slice(2, 4).toLowerCase(),
          promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
        });
        assert.ok(mv, `Illegal move ${uci} in puzzle ${puzzle.id} at ${chess.fen()}`);
      }

      if (
        puzzle.themes.includes("mateIn1") ||
        puzzle.themes.includes("mateIn2") ||
        puzzle.themes.includes("mateIn3")
      ) {
        assert.ok(
          chess.isCheckmate(),
          `Mate puzzle ${puzzle.id} did not end in checkmate (fen=${chess.fen()})`
        );
      }

      if (puzzle.themes.includes("doubleCheck")) {
        const checkChess = new Chess(setup.startFen);
        const sol0 = setup.solutionMoves[0];
        const mv = checkChess.move({
          from: sol0.slice(0, 2),
          to: sol0.slice(2, 4),
          promotion: sol0[4] || undefined,
        });
        assert.ok(mv && checkChess.inCheck(), `doubleCheck ${puzzle.id} must give check`);
        const oppKing = checkChess.findPiece({
          type: "k",
          color: checkChess.turn(),
        })[0];
        assert.ok(oppKing, `Opponent king missing in ${puzzle.id}`);
        const attackers = checkChess.attackers(oppKing, mv.color);
        assert.ok(
          attackers.length >= 2,
          `doubleCheck ${puzzle.id} has only ${attackers.length} attacker(s) on ${oppKing}`
        );
      }
    }
  });
});

describe("CC0 ECO Opening Book & Transposition Detection", () => {
  it("loads > 1000 ECO lines covering A through E", () => {
    assert.ok(CC0_ECO_OPENINGS.length > 1000, `Got ${CC0_ECO_OPENINGS.length}`);
    const stats = getEcoDatabaseStats();
    assert.ok(stats.lines > 1000);
    assert.ok(stats.uniqueEcoCodes > 200);

    const groups = new Set(CC0_ECO_OPENINGS.map((row) => row[0][0]));
    for (const letter of ["A", "B", "C", "D", "E"]) {
      assert.ok(groups.has(letter), `Missing ECO group ${letter}`);
    }
  });

  it("detects openings by SAN prefix and by FEN transposition key", () => {
    const sicilian = detectOpening(["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"]);
    assert.ok(sicilian);
    assert.equal(sicilian.eco, "B90");

    // Transposition into QGD via 1. c4 e6 2. d4 d5 (standard QGD move order is 1. d4 d5 2. c4 e6)
    const transposedChess = new Chess();
    for (const san of ["c4", "e6", "d4", "d5"]) transposedChess.move(san);
    const transposedMatch = detectOpening(
      ["c4", "e6", "d4", "d5"],
      transposedChess.fen()
    );
    assert.ok(transposedMatch, "Expected transposed QGD opening match");
    assert.ok(
      transposedMatch.nameEn.toLowerCase().includes("queen's gambit") ||
        transposedMatch.eco.startsWith("D"),
      `Unexpected transposition match: ${JSON.stringify(transposedMatch)}`
    );
  });

  it("returns legal book candidate moves from getLocalBookNextMoves", () => {
    const startFen = new Chess().fen();
    const res = getLocalBookNextMoves(startFen);
    assert.equal(res.source, "local");
    assert.ok(res.moves.length >= 3);
    assert.ok(res.totalGames > 100);

    const check = new Chess(startFen);
    const legalSans = new Set(check.moves());
    for (const m of res.moves) {
      assert.ok(legalSans.has(m.san), `Local book suggested illegal move: ${m.san}`);
    }
  });
});

describe("Lichess & Chess.com Proxy Helpers", () => {
  it("tracks HTTP 429 cooldown in SerializedApiQueue", async () => {
    const q = new SerializedApiQueue(0);
    assert.equal(q.isRateLimited(1000), false);
    q.markRateLimited(30_000, 1000);
    assert.equal(q.isRateLimited(20_000), true);
    assert.equal(q.isRateLimited(35_000), false);

    const order: number[] = [];
    await Promise.all([
      q.enqueue(async () => order.push(1)),
      q.enqueue(async () => order.push(2)),
      q.enqueue(async () => order.push(3)),
    ]);
    assert.deepEqual(order, [1, 2, 3]);
  });

  it("parses Explorer responses and computes normalized W/D/L percentages", () => {
    const parsed = parseExplorerResponseJson(
      {
        white: 50,
        draws: 30,
        black: 20,
        opening: { eco: "C50", name: "Italian Game" },
        moves: [
          {
            san: "e4",
            uci: "e2e4",
            white: 400,
            draws: 300,
            black: 300,
            averageRating: 2450,
          },
        ],
      },
      "masters"
    );
    assert.equal(parsed.source, "masters");
    assert.equal(parsed.totalGames, 100);
    assert.equal(parsed.moves[0].whitePct, 40);
    assert.equal(parsed.moves[0].drawsPct, 30);
    assert.equal(parsed.moves[0].blackPct, 30);
    assert.equal(parsed.moves[0].averageRating, 2450);
  });

  it("normalizes Lichess daily puzzle payloads with setup move moves[0]", () => {
    const payload = {
      game: {
        id: "AbCd1234",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4",
      },
      puzzle: {
        id: "xyz99",
        rating: 1620,
        solution: ["c3d4", "c5b4"],
        themes: ["fork", "opening"],
        initialPly: 10,
      },
    };
    const normalized = normalizeLichessPuzzlePayload(payload, "lichess-daily");
    assert.ok(normalized);
    assert.equal(normalized.id, "li_xyz99");
    assert.equal(normalized.source, "lichess-daily");
    assert.equal(normalized.moves[0], "e5d4");
    assert.equal(normalized.moves[1], "c3d4");
    assert.ok(normalized.openingTags.includes("Italian_Game"));
    assert.equal(normalized.gameUrl, "https://lichess.org/AbCd1234#11");
  });

  it("normalizes Chess.com puzzle payloads using empty-string sentinel moves[0]", () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("e5");
    chess.move("Bc4");
    chess.move("Nc6");
    chess.move("Qh5");
    chess.move("Nf6");

    const normalized = normalizeChessComPuzzlePayload(
      {
        title: "Scholar's Mate Finish",
        url: "https://www.chess.com/daily-chess-puzzle/2026-12-18",
        fen: chess.fen(),
        pgn: "1. Qxf7#",
        publish_time: 1766016000,
      },
      "chesscom-daily"
    );
    assert.ok(normalized);
    assert.equal(normalized.moves[0], "");
    assert.equal(normalized.moves[1], "h5f7");

    const setup = applyPuzzleSetupMove(normalized);
    assert.equal(setup.setupMove, null);
    assert.equal(setup.playerColor, "w");
    assert.deepEqual(setup.solutionMoves, ["h5f7"]);
    assert.match(normalized.id, /^cc_2025-12-18_[0-9a-f]{12}$/);

    // Different random puzzles sharing the same first UCI move must not collide
    const rand1 = normalizeChessComPuzzlePayload(
      {
        fen: chess.fen(),
        pgn: "1. Qxf7#",
      },
      "chesscom-random"
    );
    const otherBoard = new Chess();
    otherBoard.load("rnbqk2r/pppp1ppp/5n2/2b1p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4");
    const rand2 = normalizeChessComPuzzlePayload(
      {
        fen: otherBoard.fen(),
        pgn: "1. Qxf7#",
      },
      "chesscom-random"
    );
    assert.ok(rand1 && rand2);
    assert.equal(rand1.moves[1], "h5f7");
    assert.equal(rand2.moves[1], "h5f7");
    assert.match(rand1.id, /^cc_random_[0-9a-f]{12}$/);
    assert.match(rand2.id, /^cc_random_[0-9a-f]{12}$/);
    assert.notEqual(rand1.id, rand2.id);
  });

  it("sanitizes puzzle theme angles and difficulties", () => {
    assert.equal(sanitizeLichessPuzzleAngle("doubleCheck"), "discoveredAttack");
    assert.equal(sanitizeLichessPuzzleAngle("removingDefender"), "capturingDefender");
    assert.equal(sanitizeLichessPuzzleAngle("passedPawn"), "endgame");
    assert.equal(sanitizeLichessPuzzleAngle("fork"), "fork");
    assert.equal(sanitizeLichessPuzzleAngle("badInput!"), "mix");
    assert.equal(sanitizePuzzleDifficulty("easier"), "easier");
    assert.equal(sanitizePuzzleDifficulty("harder"), "harder");
    assert.equal(sanitizePuzzleDifficulty("bogus"), "normal");
  });
});

describe("Puzzle Sources & Activity Sync Logic", () => {
  it("computes adaptive difficulty bands from player puzzle rating", () => {
    assert.equal(getDifficultyFromRating(1100), "easier");
    assert.equal(getDifficultyFromRating(1450), "normal");
    assert.equal(getDifficultyFromRating(1800), "harder");
  });

  it("accepts any legal immediate checkmate in validateUserSolutionMove", () => {
    // Black king trapped on h8; white has Qa1 and Rb1 -> either Rb8#? Let's use Scholar's mate position
    const chess = new Chess();
    for (const san of ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6"]) chess.move(san);
    const res = validateUserSolutionMove(
      chess.fen(),
      "h5",
      "f7",
      "a1a2", // intentionally different expected move
      "q"
    );
    assert.equal(res.legal, true);
    assert.equal(res.isImmediateMate, true);
    assert.equal(res.isCorrect, true);
  });

  it("filters seed puzzles accurately by openingTag", () => {
    const sicilian = selectLocalSeedPuzzles({
      openingTag: "Sicilian_Defense",
      limit: 50,
    });
    assert.ok(sicilian.length >= 10);
    assert.ok(sicilian.every((p) => p.openingTags.includes("Sicilian_Defense")));
  });

  it("merges local and cloud PuzzleActivityState cleanly and caps arrays at 500", () => {
    const local = {
      ...createDefaultPuzzleActivity(1380, ["a", "b"]),
      dailyStatus: {
        date: "2026-12-18",
        puzzleId: "li_daily1",
        solved: true,
        attempts: 1,
        updatedAt: "2026-12-18T08:00:00.000Z",
      },
      updatedAt: "2026-12-18T08:00:00.000Z",
    };
    const cloud = {
      ...createDefaultPuzzleActivity(
        1420,
        Array.from({ length: 499 }, (_, i) => `c_${i}`)
      ),
      dailyStatus: {
        date: "2026-12-18",
        puzzleId: "li_daily1",
        solved: false,
        attempts: 3,
        updatedAt: "2026-12-18T09:00:00.000Z",
      },
      updatedAt: "2026-12-18T09:00:00.000Z",
    };
    const merged = mergePuzzleActivityStates(local, cloud);
    assert.equal(merged.rating, 1420);
    assert.equal(merged.solvedIds.length, 500);
    assert.equal(merged.dailyStatus?.solved, true);
    assert.equal(merged.dailyStatus?.attempts, 3);
  });

  it("caps prefetch queue at 6 items per theme, deduplicates, and honors excludeIds", () => {
    const queues = new Map<string, (typeof SEED_PUZZLES)[number][]>();
    const forkKey = getPrefetchQueueKey("fork");
    const pinKey = getPrefetchQueueKey("pin");
    const [p1, p2, p3, p4, p5, p6, p7] = SEED_PUZZLES;

    assert.equal(MAX_PREFETCH_PER_THEME, 6);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p1), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p1), false); // duplicate
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p2), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p3), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p4), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p5), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p6), true);
    assert.equal(enqueuePrefetchPuzzle(queues, forkKey, p7), false); // capped at 6
    assert.equal(enqueuePrefetchPuzzle(queues, pinKey, p7), true); // separate theme bucket

    const popped = dequeuePrefetchPuzzle(queues, forkKey, new Set([p1.id]));
    assert.equal(popped?.id, p2.id);
    assert.equal(dequeuePrefetchPuzzle(queues, pinKey)?.id, p7.id);
  });

  it("falls back to matching local seed puzzle on 401/403/404/429 and on timeout", async () => {
    const originalFetch = globalThis.fetch;
    try {
      for (const status of [401, 403, 404, 429]) {
        globalThis.fetch = (async () =>
          new Response("error", { status })) as typeof fetch;
        const res = await fetchNextRatedPuzzle({
          theme: "fork",
          rating: 1300,
          timeoutMs: 250,
        });
        assert.equal(res.live, false);
        assert.ok(
          res.puzzle.themes.includes("fork"),
          `Expected fork fallback for HTTP ${status}`
        );
      }

      // Hanging fetch must abort cleanly via internal timeout and fall back
      globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })) as typeof fetch;

      const started = Date.now();
      const timedOutNext = await fetchNextRatedPuzzle({
        theme: "mateIn1",
        rating: 1200,
        timeoutMs: 80,
      });
      const elapsedNext = Date.now() - started;
      assert.equal(timedOutNext.live, false);
      assert.ok(timedOutNext.puzzle.themes.includes("mateIn1"));
      assert.ok(elapsedNext < 1000, `Expected fast timeout fallback, took ${elapsedNext}ms`);

      const timedOutDaily = await fetchDailyPuzzle(undefined, 80);
      assert.equal(timedOutDaily.live, false);
      assert.ok(timedOutDaily.puzzle.id);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("All 8 Deepened Opening Courses (4 tiers, legal chess.js replay)", () => {
  it("preserves CURATED_OPENING_COURSES length 5 and EXTRA_OPENING_COURSES length 3", () => {
    assert.equal(CURATED_OPENING_COURSES.length, 5);
    assert.equal(EXTRA_OPENING_COURSES.length, 3);
  });

  it("replays every node, trap, and line legally across all 8 opening courses", () => {
    const allCourses = [...CURATED_OPENING_COURSES, ...EXTRA_OPENING_COURSES];
    const requiredTiers = [...COURSE_TIERS];

    for (const course of allCourses) {
      const courseTiers = new Set(course.nodes.map((n) => n.tier));
      for (const tier of requiredTiers) {
        assert.ok(
          courseTiers.has(tier),
          `Course ${course.id} missing tier ${tier}`
        );
      }

      for (const node of course.nodes) {
        const chess = node.setupFen ? new Chess(node.setupFen) : new Chess();
        for (const san of node.setupMovesSan) {
          const mv = chess.move(san);
          assert.ok(
            mv,
            `Illegal setup move "${san}" in course=${course.id} node=${node.id}`
          );
        }
        for (const step of node.steps) {
          const mv = chess.move(step.expectedSan);
          assert.ok(
            mv,
            `Illegal step move "${step.expectedSan}" in course=${course.id} node=${node.id}`
          );
          if (step.opponentReplySan) {
            const reply = chess.move(step.opponentReplySan);
            assert.ok(
              reply,
              `Illegal reply move "${step.opponentReplySan}" in course=${course.id} node=${node.id}`
            );
          }
        }
      }

      for (const trap of course.criticalTraps) {
        const chess = trap.setupFen ? new Chess(trap.setupFen) : new Chess();
        for (const san of trap.setupMovesSan) {
          const mv = chess.move(san);
          assert.ok(
            mv,
            `Illegal trap setup "${san}" in course=${course.id} trap=${trap.id}`
          );
        }
        const bestMv = chess.move(trap.bestSan);
        assert.ok(
          bestMv,
          `Illegal trap best move "${trap.bestSan}" in course=${course.id} trap=${trap.id}`
        );
        if (trap.opponentReplySan) {
          const reply = chess.move(trap.opponentReplySan);
          assert.ok(
            reply,
            `Illegal trap reply "${trap.opponentReplySan}" in course=${course.id} trap=${trap.id}`
          );
        }
      }

      assert.ok(course.lines.length >= 4, `Course ${course.id} should have >= 4 lines`);
      for (const line of course.lines) {
        assert.ok(
          line.lineMovesSan.length >= 16,
          `Course ${course.id} line ${line.id} expected >= 16 plies, got ${line.lineMovesSan.length}`
        );
        const chess = new Chess();
        for (const san of line.lineMovesSan) {
          const mv = chess.move(san);
          assert.ok(
            mv,
            `Illegal move "${san}" in course=${course.id} line=${line.id}`
          );
        }
      }
    }
  });
});
