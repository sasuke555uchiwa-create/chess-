import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import {
  analyzeGameWithStockfish,
  buildMoveExplanation,
  classifyMove,
  classifySingleMoveFromEvals,
  computeCaps2Accuracy,
  detectPieceSacrifice,
  estimateGamePerformanceElo,
  evalToWinProbability,
  evaluateBranchMoveWithEngine,
  expectedAccuracyForElo,
  formatEvalDisplay,
  parseUciEvalScore,
  StockfishWorkerEngine,
} from "./chessEngine";

type Listener = (event: any) => void;

class MockWorker {
  static instances: MockWorker[] = [];
  posted: string[] = [];
  terminated = false;
  autoReplyBestmoveOnStop = true;
  private listeners = new Map<string, Set<Listener>>();

  constructor(public scriptURL: string) {
    MockWorker.instances.push(this);
  }

  addEventListener(type: string, cb: Listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(cb);
  }

  removeEventListener(type: string, cb: Listener) {
    this.listeners.get(type)?.delete(cb);
  }

  emit(type: string, event: any) {
    for (const cb of Array.from(this.listeners.get(type) ?? [])) {
      cb(event);
    }
  }

  emitLine(line: string) {
    this.emit("message", { data: line });
  }

  postMessage(msg: string) {
    this.posted.push(msg);
    if (msg === "uci") {
      queueMicrotask(() => this.emitLine("uciok"));
    } else if (msg === "isready") {
      queueMicrotask(() => this.emitLine("readyok"));
    } else if (msg === "stop" && this.autoReplyBestmoveOnStop) {
      queueMicrotask(() => this.emitLine("bestmove e2e4"));
    }
  }

  terminate() {
    this.terminated = true;
  }
}

describe("StockfishWorkerEngine UCI search serialization", () => {
  const originalWorker = globalThis.Worker;

  beforeEach(() => {
    MockWorker.instances = [];
    (globalThis as any).Worker = MockWorker;
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as any).Worker = originalWorker;
  });

  it("short-circuits checkmate and stalemate FENs without spawning a Worker", async () => {
    const engine = new StockfishWorkerEngine();

    // Scholar's mate (Black to move is checkmated -> White wins +M1)
    const mateRes = await engine.evaluatePosition(
      "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4",
      12,
      2
    );
    expect(mateRes.evalScore).toEqual({ cp: 10000, mate: 1 });
    expect(mateRes.bestMoveUci).toBeNull();
    expect(MockWorker.instances).toHaveLength(0);

    // Stalemate (Black to move has no legal moves, not in check)
    const stalemateRes = await engine.evaluatePosition(
      "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
      12,
      2
    );
    expect(stalemateRes.evalScore).toEqual({ cp: 0, mate: null });
    expect(MockWorker.instances).toHaveLength(0);
  });

  it("rejects pre-aborted AbortSignal without starting a search or spawning a Worker", async () => {
    const engine = new StockfishWorkerEngine();
    const controller = new AbortController();
    controller.abort();

    await expect(
      engine.evaluatePosition(
        "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        10,
        2,
        5000,
        controller.signal
      )
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(MockWorker.instances).toHaveLength(0);
  });

  it("awaits bestmove after stop on abort before sending the next position/go command", async () => {
    const engine = new StockfishWorkerEngine();
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const secondFen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    const controller = new AbortController();
    const firstPromise = engine.evaluatePosition(
      startFen,
      12,
      2,
      10000,
      controller.signal
    );

    // Wait until the first search has posted its "go ..." command
    await vi.waitFor(() => {
      expect(MockWorker.instances).toHaveLength(1);
      expect(
        MockWorker.instances[0].posted.some((m) => m.startsWith("go "))
      ).toBe(true);
    });

    const worker = MockWorker.instances[0];
    // Hold bestmove manually so we can verify ordering strictly
    worker.autoReplyBestmoveOnStop = false;

    controller.abort();

    // Queue the second evaluation immediately after abort
    const secondPromise = engine.evaluatePosition(secondFen, 12, 2, 10000);

    await vi.waitFor(() => {
      expect(worker.posted).toContain("stop");
    });

    // While bestmove hasn't arrived yet, position for secondFen MUST NOT have been sent
    expect(
      worker.posted.some((m) => m === `position fen ${secondFen}`)
    ).toBe(false);

    // Now Stockfish finishes unwinding and emits bestmove
    worker.emitLine("bestmove e2e4");

    await expect(firstPromise).rejects.toMatchObject({ name: "AbortError" });

    // Once bestmove arrives, the second evaluation sends its position + go
    await vi.waitFor(() => {
      expect(worker.posted).toContain(`position fen ${secondFen}`);
      expect(
        worker.posted.filter((m) => m.startsWith("go ")).length
      ).toBe(2);
    });

    const stopIdx = worker.posted.indexOf("stop");
    const secondPosIdx = worker.posted.indexOf(`position fen ${secondFen}`);
    expect(secondPosIdx).toBeGreaterThan(stopIdx);

    worker.emitLine(
      "info depth 12 multipv 1 score cp 20 pv e7e5"
    );
    worker.emitLine("bestmove e7e5");

    const res2 = await secondPromise;
    expect(res2.bestMoveUci).toBe("e7e5");
    expect(res2.evalScore).toEqual({ cp: -20, mate: null });
    engine.terminate();
  });

  it("serializes two concurrent evaluatePosition() calls with zero listener cross-talk", async () => {
    const engine = new StockfishWorkerEngine();
    const fen1 =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const fen2 =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    const progress1: Array<string | null> = [];
    const progress2: Array<string | null> = [];

    const p1 = engine.evaluatePosition(
      fen1,
      10,
      2,
      10000,
      undefined,
      undefined,
      (partial) => progress1.push(partial.bestMoveUci)
    );
    const p2 = engine.evaluatePosition(
      fen2,
      10,
      2,
      10000,
      undefined,
      undefined,
      (partial) => progress2.push(partial.bestMoveUci)
    );

    await vi.waitFor(() => {
      expect(MockWorker.instances).toHaveLength(1);
      expect(MockWorker.instances[0].posted).toContain(`position fen ${fen1}`);
    });

    const worker = MockWorker.instances[0];
    // Second search must NOT have posted position/go while first is active
    expect(worker.posted).not.toContain(`position fen ${fen2}`);
    expect(worker.posted.filter((m) => m.startsWith("go "))).toHaveLength(1);

    worker.emitLine("info depth 8 multipv 1 score cp 35 pv e2e4 e7e5");
    // Listener 2 must NOT see lines emitted during search 1
    expect(progress1).toContain("e2e4");
    expect(progress2).toHaveLength(0);

    worker.emitLine("bestmove e2e4");
    const res1 = await p1;
    expect(res1.bestMoveUci).toBe("e2e4");
    expect(res1.evalScore).toEqual({ cp: 35, mate: null });

    // Now search 2 starts on the same shared worker
    await vi.waitFor(() => {
      expect(worker.posted).toContain(`position fen ${fen2}`);
      expect(worker.posted.filter((m) => m.startsWith("go "))).toHaveLength(2);
    });

    worker.emitLine("info depth 9 multipv 1 score cp -10 pv c7c5 g1f3");
    worker.emitLine("bestmove c7c5");

    const res2 = await p2;
    expect(res2.bestMoveUci).toBe("c7c5");
    expect(res2.evalScore).toEqual({ cp: 10, mate: null });
    expect(progress2).toEqual(["c7c5"]);
    // Listener 1 must NOT receive updates from search 2
    expect(progress1).not.toContain("c7c5");

    engine.terminate();
  });

  it("rejects an aborted queued evaluation immediately without disturbing the active search", async () => {
    const engine = new StockfishWorkerEngine();
    const fen1 =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const fen2 =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    const p1 = engine.evaluatePosition(fen1, 10, 2, 10000);
    const queuedAbort = new AbortController();
    const p2 = engine.evaluatePosition(fen2, 10, 2, 10000, queuedAbort.signal);

    await vi.waitFor(() => {
      expect(MockWorker.instances).toHaveLength(1);
      expect(MockWorker.instances[0].posted).toContain(`position fen ${fen1}`);
    });

    const worker = MockWorker.instances[0];
    queuedAbort.abort();

    await expect(p2).rejects.toMatchObject({ name: "AbortError" });
    // Active search must NOT have been stopped or disturbed
    expect(worker.posted).not.toContain("stop");
    expect(worker.posted).not.toContain(`position fen ${fen2}`);

    worker.emitLine("info depth 10 multipv 1 score cp 28 pv d2d4");
    worker.emitLine("bestmove d2d4");

    const res1 = await p1;
    expect(res1.bestMoveUci).toBe("d2d4");
    expect(res1.evalScore).toEqual({ cp: 28, mate: null });
    engine.terminate();
  });

  it("resets a wedged worker if stop does not yield bestmove within the wait window", async () => {
    vi.useFakeTimers();
    const engine = new StockfishWorkerEngine();
    const fen1 =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const fen2 =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    const firstPromise = engine.evaluatePosition(fen1, 12, 2, 1000);

    // Flush microtasks for uci/isready
    await vi.advanceTimersByTimeAsync(10);
    expect(MockWorker.instances).toHaveLength(1);
    const worker1 = MockWorker.instances[0];
    worker1.autoReplyBestmoveOnStop = false;

    // Trigger evaluation timeout (1000ms) + stop wait window (2500ms)
    await vi.advanceTimersByTimeAsync(1000);
    expect(worker1.posted).toContain("stop");

    await vi.advanceTimersByTimeAsync(2500);
    const res1 = await firstPromise;
    expect(res1.bestMoveUci).toBeNull();
    expect(worker1.terminated).toBe(true);

    // Next evaluation spawns a fresh Worker rather than touching the terminated one
    const secondPromise = engine.evaluatePosition(fen2, 12, 2, 5000);
    await vi.advanceTimersByTimeAsync(10);
    expect(MockWorker.instances).toHaveLength(2);
    const worker2 = MockWorker.instances[1];
    expect(worker2.terminated).toBe(false);

    worker2.emitLine("info depth 12 multipv 1 score cp 15 pv c7c5");
    worker2.emitLine("bestmove c7c5");

    const res2 = await secondPromise;
    expect(res2.bestMoveUci).toBe("c7c5");
    engine.terminate();
  });

  it("falls back to stockfish-18-asm.js when stockfish-18-lite-single.js times out during init", async () => {
    vi.useFakeTimers();

    class HangSingleThenAsmWorker extends MockWorker {
      override postMessage(msg: string) {
        this.posted.push(msg);
        if (this.scriptURL.includes("stockfish-18-lite-single.js")) {
          // Simulate slow/hung WASM fetch never responding uciok
          return;
        }
        super.postMessage(msg);
      }
    }

    (globalThis as any).Worker = HangSingleThenAsmWorker;
    const engine = new StockfishWorkerEngine({ bootTimeoutMs: 500 });

    const evalPromise = engine.evaluatePosition(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      10,
      1,
      5000
    );

    // Advance past the single-thread boot timeout so asm.js fallback triggers
    await vi.advanceTimersByTimeAsync(600);

    expect(MockWorker.instances).toHaveLength(2);
    expect(MockWorker.instances[0].scriptURL).toBe(
      "/stockfish/stockfish-18-lite-single.js"
    );
    expect(MockWorker.instances[0].terminated).toBe(true);
    expect(MockWorker.instances[1].scriptURL).toBe(
      "/stockfish/stockfish-18-asm.js"
    );

    const asmWorker = MockWorker.instances[1];
    asmWorker.emitLine("info depth 10 multipv 1 score cp 25 pv e2e4");
    asmWorker.emitLine("bestmove e2e4");

    const res = await evalPromise;
    expect(res.bestMoveUci).toBe("e2e4");
    engine.terminate();
  });

  it("resets readyPromise on total boot failure so a subsequent init call recovers", async () => {
    let failAll = true;
    class FlakyWorker extends MockWorker {
      override postMessage(msg: string) {
        this.posted.push(msg);
        if (failAll && msg === "uci") {
          queueMicrotask(() =>
            this.emit("error", { message: "Network offline" })
          );
          return;
        }
        super.postMessage(msg);
      }
    }

    (globalThis as any).Worker = FlakyWorker;
    const engine = new StockfishWorkerEngine({ bootTimeoutMs: 500 });

    await expect(engine.init()).rejects.toThrow();

    failAll = false;
    await expect(engine.init()).resolves.toBeUndefined();
    expect(
      MockWorker.instances[MockWorker.instances.length - 1].scriptURL
    ).toBe("/stockfish/stockfish-18-lite-single.js");
    engine.terminate();
  });

  it("tracks ready state transitions through subscribeReady", async () => {
    const engine = new StockfishWorkerEngine();
    const states: boolean[] = [];
    const unsubscribe = engine.subscribeReady((r) => states.push(r));

    expect(engine.isReady).toBe(false);
    await engine.init();
    expect(engine.isReady).toBe(true);

    engine.terminate();
    expect(engine.isReady).toBe(false);
    expect(states).toEqual([false, true, false]);
    unsubscribe();
  });
});

describe("analyzeGameWithStockfish optimizations and forced move lines", () => {
  it("populates forced move pvUci/pvSan with the forced move itself and skips Stockfish on that ply", async () => {
    const puzzleFen = "6k1/8/8/8/8/8/PP1R4/K6r w - - 0 1";
    const c = new Chess(puzzleFen);
    const legal = c.moves({ verbose: true });
    expect(legal).toHaveLength(1);
    expect(legal[0].san).toBe("Rd1");

    const pgn = `[FEN "${puzzleFen}"]
[SetUp "1"]

1. Rd1 Rxd1# 0-1`;

    const evaluatedDepths: Array<{ fen: string; depth: number }> = [];
    const fakeEngine = {
      init: vi.fn(async () => undefined),
      terminate: vi.fn(),
      evaluatePosition: vi.fn(async (fen: string, depth: number) => {
        evaluatedDepths.push({ fen, depth });
        return {
          evalScore: { cp: -900, mate: -1 },
          bestMoveUci: "h1d1",
          bestMoveSan: "Rxd1#",
          lines: [
            {
              multipv: 1,
              evalScore: { cp: -900, mate: -1 },
              pvUci: ["h1d1"],
              pvSan: ["Rxd1#"],
              depth,
            },
          ],
        };
      }),
    } as unknown as StockfishWorkerEngine;

    const review = await analyzeGameWithStockfish(pgn, {
      depth: 12,
      engine: fakeEngine,
    });

    expect(review.moves[0].classification).toBe("forced");
    expect(review.moves[0].pvUci).toEqual(["d2d1"]);
    expect(review.moves[0].pvSan).toEqual(["Rd1"]);
    // Stockfish should only have been called for non-forced non-terminal positions (Black's turn after 1. Rd1)
    expect(evaluatedDepths).toHaveLength(1);
    expect(evaluatedDepths[0].fen).not.toBe(puzzleFen);
  });

  it("evaluates opening-book plies within the first 10 plies at depth <= 8 during Pass 1", async () => {
    const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. d3 *`;
    const calls: number[] = [];

    const fakeEngine = {
      init: vi.fn(async () => undefined),
      terminate: vi.fn(),
      evaluatePosition: vi.fn(async (_fen: string, depth: number) => {
        calls.push(depth);
        return {
          evalScore: { cp: 25, mate: null },
          bestMoveUci: "e2e4",
          bestMoveSan: "e4",
          lines: [
            {
              multipv: 1,
              evalScore: { cp: 25, mate: null },
              pvUci: ["e2e4"],
              pvSan: ["e4"],
              depth,
            },
          ],
        };
      }),
    } as unknown as StockfishWorkerEngine;

    await analyzeGameWithStockfish(pgn, { depth: 12, engine: fakeEngine });

    // Early book positions should use depth 8, while out-of-book / beyond ply 10 uses full pass1Depth (12)
    expect(calls).toContain(8);
    expect(calls).toContain(12);
  });

  it("skips Pass 2 deepening in standard mode and runs Pass 2 (depth 18, MultiPV 3) in deep mode", async () => {
    // 10+ moves out of book with a sharp swing so Pass 2 triggers in deep mode
    const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. d4 exd4 7. Re1 b5 8. Bb3 d6 *`;

    const standardCalls: Array<{ depth: number; multiPv: number }> = [];
    const standardEngine = {
      init: vi.fn(async () => undefined),
      terminate: vi.fn(),
      evaluatePosition: vi.fn(
        async (_fen: string, depth: number, multiPv: number) => {
          standardCalls.push({ depth, multiPv });
          return {
            evalScore: { cp: 35, mate: null },
            bestMoveUci: "e2e4",
            bestMoveSan: "e4",
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 35, mate: null },
                pvUci: ["e2e4"],
                pvSan: ["e4"],
                depth,
              },
            ],
          };
        }
      ),
    } as unknown as StockfishWorkerEngine;

    const standardReview = await analyzeGameWithStockfish(pgn, {
      mode: "standard",
      engine: standardEngine,
    });

    expect(standardReview.analysisMode).toBe("standard");
    expect(standardReview.depth).toBe(11);
    expect(standardCalls.some((c) => c.depth === 18)).toBe(false);
    expect(standardCalls.every((c) => c.multiPv === 2)).toBe(true);

    const deepCalls: Array<{ depth: number; multiPv: number }> = [];
    const deepEngine = {
      init: vi.fn(async () => undefined),
      terminate: vi.fn(),
      evaluatePosition: vi.fn(
        async (_fen: string, depth: number, multiPv: number) => {
          deepCalls.push({ depth, multiPv });
          return {
            evalScore: { cp: 35, mate: null },
            bestMoveUci: "e2e4",
            bestMoveSan: "e4",
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 35, mate: null },
                pvUci: ["e2e4"],
                pvSan: ["e4"],
                depth,
              },
            ],
          };
        }
      ),
    } as unknown as StockfishWorkerEngine;

    const deepReview = await analyzeGameWithStockfish(pgn, {
      mode: "deep",
      depth: 12,
      engine: deepEngine,
    });

    expect(deepReview.analysisMode).toBe("deep");
    expect(deepReview.depth).toBe(18);
    expect(deepCalls.some((c) => c.depth === 18 && c.multiPv === 3)).toBe(true);
  });
});

describe("branch move evaluation and classification", () => {
  it("classifies best move, blunder, forced move, and piece sacrifice brilliant via classifySingleMoveFromEvals", () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const afterE4Fen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    const bestRes = classifySingleMoveFromEvals({
      ply: 11,
      moveNumber: 6,
      color: "w",
      san: "e4",
      uci: "e2e4",
      from: "e2",
      to: "e4",
      fenBefore: startFen,
      fenAfter: afterE4Fen,
      beforeRes: {
        evalScore: { cp: 30, mate: null },
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
        lines: [
          {
            multipv: 1,
            evalScore: { cp: 30, mate: null },
            pvUci: ["e2e4", "e7e5"],
            pvSan: ["e4", "e5"],
            depth: 10,
          },
        ],
      },
      afterRes: {
        evalScore: { cp: 30, mate: null },
        bestMoveUci: "e7e5",
        bestMoveSan: "e5",
        lines: [
          {
            multipv: 1,
            evalScore: { cp: 30, mate: null },
            pvUci: ["e7e5"],
            pvSan: ["e5"],
            depth: 10,
          },
        ],
      },
    });
    expect(bestRes.analyzedMove.classification).toBe("best");
    expect(bestRes.analyzedMove.bestReplyUci).toBe("e7e5");

    // Blunder allowing steep drop in evaluation
    const blunderRes = classifySingleMoveFromEvals({
      ply: 11,
      moveNumber: 6,
      color: "w",
      san: "Qh5",
      uci: "d1h5",
      from: "d1",
      to: "h5",
      fenBefore: startFen,
      fenAfter: afterE4Fen,
      beforeRes: {
        evalScore: { cp: 50, mate: null },
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
        lines: [
          {
            multipv: 1,
            evalScore: { cp: 50, mate: null },
            pvUci: ["e2e4"],
            pvSan: ["e4"],
            depth: 10,
          },
        ],
      },
      afterRes: {
        evalScore: { cp: -650, mate: null },
        bestMoveUci: "g7g6",
        bestMoveSan: "g6",
        lines: [],
      },
    });
    expect(blunderRes.analyzedMove.classification).toBe("blunder");

    // Sound piece sacrifice -> brilliant (Nxb5 where knight can be captured by pawn c6)
    const sacBeforeFen =
      "r1b1kbnr/pp1pqppp/2p5/1p2p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K2R w KQkq - 0 10";
    const sacBoard = new Chess(sacBeforeFen);
    const sacMove = sacBoard.move("Nxb5");
    expect(sacMove).toBeTruthy();

    const brilliantRes = classifySingleMoveFromEvals({
      ply: 19,
      moveNumber: 10,
      color: "w",
      san: sacMove!.san,
      uci: sacMove!.lan,
      from: sacMove!.from,
      to: sacMove!.to,
      fenBefore: sacBeforeFen,
      fenAfter: sacBoard.fen(),
      beforeRes: {
        evalScore: { cp: 210, mate: null },
        bestMoveUci: sacMove!.lan,
        bestMoveSan: sacMove!.san,
        lines: [
          {
            multipv: 1,
            evalScore: { cp: 210, mate: null },
            pvUci: [sacMove!.lan],
            pvSan: [sacMove!.san],
            depth: 10,
          },
          {
            multipv: 2,
            evalScore: { cp: 40, mate: null },
            pvUci: ["c4b3"],
            pvSan: ["Bb3"],
            depth: 10,
          },
        ],
      },
      afterRes: {
        evalScore: { cp: 210, mate: null },
        bestMoveUci: "c6b5",
        bestMoveSan: "cxb5",
        lines: [],
      },
    });
    expect(brilliantRes.analyzedMove.classification).toBe("brilliant");
  });

  it("reuses cachedBeforeRes in evaluateBranchMoveWithEngine so only fenAfter requires Stockfish", async () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const board = new Chess(startFen);
    const mv = board.move("d4");

    const evaluatePositionMock = vi.fn(async () => ({
      evalScore: { cp: 25, mate: null },
      bestMoveUci: "d7d5",
      bestMoveSan: "d5",
      lines: [
        {
          multipv: 1,
          evalScore: { cp: 25, mate: null },
          pvUci: ["d7d5"],
          pvSan: ["d5"],
          depth: 10,
        },
      ],
    }));

    const fakeEngine = {
      evaluatePosition: evaluatePositionMock,
    } as unknown as StockfishWorkerEngine;

    const cachedBefore = {
      evalScore: { cp: 28, mate: null },
      bestMoveUci: "e2e4",
      bestMoveSan: "e4",
      lines: [
        {
          multipv: 1,
          evalScore: { cp: 28, mate: null },
          pvUci: ["e2e4"],
          pvSan: ["e4"],
          depth: 10,
        },
        {
          multipv: 2,
          evalScore: { cp: 25, mate: null },
          pvUci: ["d2d4"],
          pvSan: ["d4"],
          depth: 10,
        },
      ],
    };

    const result = await evaluateBranchMoveWithEngine(fakeEngine, {
      ply: 11,
      moveNumber: 6,
      color: "w",
      san: mv.san,
      uci: mv.lan,
      from: mv.from,
      to: mv.to,
      fenBefore: startFen,
      fenAfter: board.fen(),
      cachedBeforeRes: cachedBefore,
      depth: 10,
    });

    expect(evaluatePositionMock).toHaveBeenCalledTimes(1);
    expect(evaluatePositionMock).toHaveBeenCalledWith(
      board.fen(),
      10,
      3,
      15000,
      undefined
    );
    expect(result.analyzedMove.san).toBe("d4");
    expect(result.analyzedMove.classification).toBe("best");
    expect(result.analyzedMove.bestReplySan).toBe("d5");
  });
});

describe("CAPS2 accuracy model (Harmonic + Volatility-Weighted Blend)", () => {
  it("scores a game with 4 perfect moves and 1 major blunder (winDrop = 30) realistically lower than a naive arithmetic average", () => {
    const blunderMoveAcc = Math.max(
      0,
      Math.min(100, 103.1668 * Math.exp(-0.04354 * 30) - 3.1669)
    );
    const entries = [
      { acc: 100, winBefore: 50 },
      { acc: 100, winBefore: 52 },
      { acc: 100, winBefore: 54 },
      { acc: 100, winBefore: 55 },
      { acc: blunderMoveAcc, winBefore: 55 },
    ];
    const naiveArithmetic =
      entries.reduce((sum, e) => sum + e.acc, 0) / entries.length;
    const caps2Overall = computeCaps2Accuracy(entries, 0.45);
    const caps2Phase = computeCaps2Accuracy(entries, 0.55);

    expect(caps2Overall).toBeLessThan(naiveArithmetic - 5);
    expect(caps2Overall).toBeGreaterThan(60);
    expect(caps2Phase).toBeLessThan(caps2Overall);

    // Catastrophic 0-accuracy move is clamped to floor 4 in the harmonic reciprocal (no division by zero)
    const zeroSafe = computeCaps2Accuracy(
      [
        { acc: 100, winBefore: 50 },
        { acc: 0, winBefore: 50 },
      ],
      0.45
    );
    expect(Number.isFinite(zeroSafe)).toBe(true);
    expect(zeroSafe).toBeGreaterThan(0);
    expect(zeroSafe).toBeLessThan(50);
  });

  it("assigns 100.0 accuracy for all-best, book, and forced moves", () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const afterE4Fen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    // Book move (even with slight winDrop > 0.3) -> moveAcc 100
    const bookOutcome = classifySingleMoveFromEvals({
      ply: 1,
      moveNumber: 1,
      color: "w",
      san: "e4",
      uci: "e2e4",
      from: "e2",
      to: "e4",
      fenBefore: startFen,
      fenAfter: afterE4Fen,
      inOpeningBook: true,
      beforeRes: {
        evalScore: { cp: 35, mate: null },
        bestMoveUci: "d2d4",
        bestMoveSan: "d4",
        lines: [],
      },
      afterRes: {
        evalScore: { cp: 15, mate: null },
        bestMoveUci: "e7e5",
        bestMoveSan: "e5",
        lines: [],
      },
    });
    expect(bookOutcome.analyzedMove.classification).toBe("book");
    expect(bookOutcome.moveAcc).toBe(100);

    // Engine top move -> moveAcc 100
    const topOutcome = classifySingleMoveFromEvals({
      ply: 15,
      moveNumber: 8,
      color: "w",
      san: "e4",
      uci: "e2e4",
      from: "e2",
      to: "e4",
      fenBefore: startFen,
      fenAfter: afterE4Fen,
      beforeRes: {
        evalScore: { cp: 40, mate: null },
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
        lines: [],
      },
      afterRes: {
        evalScore: { cp: 20, mate: null },
        bestMoveUci: "e7e5",
        bestMoveSan: "e5",
        lines: [],
      },
    });
    expect(topOutcome.moveAcc).toBe(100);

    // Forced single-legal-move -> moveAcc 100
    const forcedOutcome = classifySingleMoveFromEvals({
      ply: 21,
      moveNumber: 11,
      color: "w",
      san: "Rd1",
      uci: "d2d1",
      from: "d2",
      to: "d1",
      fenBefore: "6k1/8/8/8/8/8/PP1R4/K6r w - - 0 1",
      fenAfter: "6k1/8/8/8/8/8/PP6/K2R3r b - - 1 1",
      isForced: true,
      beforeRes: {
        evalScore: { cp: -900, mate: -1 },
        bestMoveUci: "d2d1",
        bestMoveSan: "Rd1",
        lines: [],
      },
      afterRes: {
        evalScore: { cp: -900, mate: -1 },
        bestMoveUci: "h1d1",
        bestMoveSan: "Rxd1#",
        lines: [],
      },
    });
    expect(forcedOutcome.analyzedMove.classification).toBe("forced");
    expect(forcedOutcome.moveAcc).toBe(100);

    const gameScore = computeCaps2Accuracy(
      [
        { acc: bookOutcome.moveAcc, winBefore: bookOutcome.playerWinBefore },
        { acc: topOutcome.moveAcc, winBefore: topOutcome.playerWinBefore },
        { acc: forcedOutcome.moveAcc, winBefore: forcedOutcome.playerWinBefore },
      ],
      0.45
    );
    expect(gameScore).toBe(100);
  });

  it("excludes book and forced moves from computeCaps2Accuracy and analyzeGameWithStockfish", async () => {
    const withBook = computeCaps2Accuracy(
      [
        { acc: 100, winBefore: 52, classification: "book" },
        { acc: 100, winBefore: 50, classification: "book" },
        { acc: 100, winBefore: 50, classification: "forced" },
        { acc: 60, winBefore: 50, classification: "inaccuracy" },
        { acc: 40, winBefore: 50, classification: "mistake" },
      ],
      0.45
    );
    const withoutBook = computeCaps2Accuracy(
      [
        { acc: 60, winBefore: 50, classification: "inaccuracy" },
        { acc: 40, winBefore: 50, classification: "mistake" },
      ],
      0.45
    );
    expect(withBook).toBe(withoutBook);

    // End-to-end check: 4 book plies + 2 non-book plies where White blunders on move 3
    const pgn = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4";
    const fakeEvalByMoveIndex = new Map<string, any>();
    const startFen = new Chess().fen();
    const g = new Chess();
    const seq = ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4"];
    const fens: string[] = [startFen];
    for (const san of seq) {
      g.move(san);
      fens.push(g.fen());
    }
    const evals = [30, 25, 30, 25, 40, -180, -180, -180];
    fens.forEach((f, idx) => {
      fakeEvalByMoveIndex.set(f, {
        evalScore: { cp: evals[idx] ?? 0, mate: null },
        bestMoveUci: idx === 4 ? "d2d4" : "e2e4",
        bestMoveSan: idx === 4 ? "d4" : "e4",
        lines: [],
      });
    });

    const fakeEngine = {
      init: vi.fn(async () => {}),
      evaluatePosition: vi.fn(async (fen: string) => {
        return (
          fakeEvalByMoveIndex.get(fen) ?? {
            evalScore: { cp: 0, mate: null },
            bestMoveUci: null,
            bestMoveSan: null,
            lines: [],
          }
        );
      }),
      terminate: vi.fn(),
    } as unknown as StockfishWorkerEngine;

    const review = await analyzeGameWithStockfish(pgn, {
      engine: fakeEngine,
      mode: "fast",
    });
    expect(review.white.counts.book).toBeGreaterThanOrEqual(2);
    // If book moves (acc 100) were included, White's accuracy would stay much higher (~80%+)
    expect(review.white.accuracy).toBeLessThan(65);
  });

  it("never awards brilliant when secondLine is null or shallow", () => {
    const base = {
      ply: 20,
      inOpeningBook: false,
      playedUci: "d5e6",
      bestMoveUci: "d5e6",
      winBefore: 55,
      winAfter: 70,
      cpLoss: 0,
      evalAfter: { cp: 10000, mate: 1 },
      color: "w" as const,
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      isSacrifice: true,
    };

    expect(classifyMove({ ...base, secondLine: null })).not.toBe("brilliant");
    expect(
      classifyMove({
        ...base,
        secondLine: { evalScore: { cp: 40, mate: null }, depth: 5 },
      })
    ).not.toBe("brilliant");
    expect(
      classifyMove({
        ...base,
        secondLine: { evalScore: { cp: 40, mate: null }, depth: 10 },
      })
    ).toBe("brilliant");
  });

  it("uses minimax-sound great criteria without noisy eval flips", () => {
    // Losing->equal swing alone without narrow alternative or opponent blunder is not great
    expect(
      classifyMove({
        ply: 24,
        inOpeningBook: false,
        playedUci: "e4e5",
        bestMoveUci: "d2d4",
        winBefore: 35,
        winAfter: 50,
        cpLoss: 0,
        evalAfter: { cp: 0, mate: null },
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
        secondLine: { evalScore: { cp: -60, mate: null }, depth: 10 },
      })
    ).toBe("best");

    // Critical punishment after opponent blunder qualifies as great
    expect(
      classifyMove({
        ply: 24,
        inOpeningBook: false,
        playedUci: "e4e5",
        bestMoveUci: "e4e5",
        winBefore: 60,
        winAfter: 60,
        cpLoss: 0,
        evalAfter: { cp: 110, mate: null },
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: true,
        isCheckmate: false,
        isSacrifice: false,
        secondLine: { evalScore: { cp: 0, mate: null }, depth: 10 },
      })
    ).toBe("great");

    // Only good move (gap >= 12%) qualifies as great
    expect(
      classifyMove({
        ply: 24,
        inOpeningBook: false,
        playedUci: "e4e5",
        bestMoveUci: "e4e5",
        winBefore: 60,
        winAfter: 60,
        cpLoss: 0,
        evalAfter: { cp: 110, mate: null },
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
        secondLine: { evalScore: { cp: -100, mate: null }, depth: 10 },
      })
    ).toBe("great");
  });

  it("never lets tricky overwrite excellent moves while keeping sharp good/inaccuracy moves tricky", () => {
    const excellentTrap = classifyMove({
      ply: 18,
      inOpeningBook: false,
      playedUci: "g1f3",
      bestMoveUci: "d2d4",
      winBefore: 56,
      winAfter: 54.5,
      cpLoss: 15,
      evalAfter: { cp: 45, mate: null },
      color: "w",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      isSacrifice: false,
      opponentReplyGap: 20,
      isSharpTactical: true,
    });
    expect(excellentTrap).toBe("excellent");

    const goodTrap = classifyMove({
      ply: 18,
      inOpeningBook: false,
      playedUci: "g1f3",
      bestMoveUci: "d2d4",
      winBefore: 56,
      winAfter: 52,
      cpLoss: 45,
      evalAfter: { cp: 20, mate: null },
      color: "w",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      isSacrifice: false,
      opponentReplyGap: 15,
      isSharpTactical: true,
    });
    expect(goodTrap).toBe("tricky");
  });

  it("handles UCI score mate 0 consistently for both White and Black turns", () => {
    const blackMated = parseUciEvalScore("info depth 1 score mate 0", "b");
    expect(blackMated).toEqual({ cp: 10000, mate: 0 });
    expect(evalToWinProbability(blackMated!)).toBe(100);
    expect(formatEvalDisplay(blackMated!)).toBe("+M0");

    const whiteMated = parseUciEvalScore("info depth 1 score mate 0", "w");
    expect(whiteMated).toEqual({ cp: -10000, mate: 0 });
    expect(evalToWinProbability(whiteMated!)).toBe(0);
    expect(formatEvalDisplay(whiteMated!)).toBe("-M0");
  });

  it("classifies mate-in-1 as best and slower forced mate-in-2 (e.g. Qf7+ vs Re8#) as excellent (👍)", () => {
    // 42. Re8# delivers immediate checkmate -> best
    expect(
      classifyMove({
        ply: 83,
        inOpeningBook: false,
        playedUci: "e6e8",
        bestMoveUci: "e6e8",
        winBefore: 100,
        winAfter: 100,
        cpLoss: 0,
        evalBefore: { cp: 10000, mate: 1 },
        evalAfter: { cp: 10000, mate: 0 },
        bestMoveIsCheckmate: true,
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: true,
        isSacrifice: false,
      })
    ).toBe("best");

    // 42. Qf7+ leaves +M1 (mate in 2 total) when 42. Re8# (mate in 1) was available -> excellent (👍)
    expect(
      classifyMove({
        ply: 83,
        inOpeningBook: false,
        playedUci: "f6f7",
        bestMoveUci: "e6e8",
        winBefore: 100,
        winAfter: 100,
        cpLoss: 0,
        evalBefore: { cp: 10000, mate: 1 },
        evalAfter: { cp: 10000, mate: 1 },
        bestMoveIsCheckmate: true,
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
      })
    ).toBe("excellent");

    // Even if engine missed depth-1 mate score, bestMoveIsCheckmate catches delayed M2
    expect(
      classifyMove({
        ply: 83,
        inOpeningBook: false,
        playedUci: "f6f7",
        bestMoveUci: "e6e8",
        winBefore: 100,
        winAfter: 100,
        cpLoss: 0,
        evalBefore: { cp: 10000, mate: 2 },
        evalAfter: { cp: 10000, mate: 1 },
        bestMoveIsCheckmate: true,
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
      })
    ).toBe("excellent");

    // Tied fastest forced mate (evalBefore +M3, alternative leaves +M2 -> also M3) stays best
    expect(
      classifyMove({
        ply: 83,
        inOpeningBook: false,
        playedUci: "f6f7",
        bestMoveUci: "e6e8",
        winBefore: 100,
        winAfter: 100,
        cpLoss: 0,
        evalBefore: { cp: 10000, mate: 3 },
        evalAfter: { cp: 10000, mate: 2 },
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
      })
    ).toBe("best");

    // Much slower mate (M5 when M1 existed, delay = 4) -> good
    expect(
      classifyMove({
        ply: 83,
        inOpeningBook: false,
        playedUci: "d5d6",
        bestMoveUci: "e6e8",
        winBefore: 100,
        winAfter: 100,
        cpLoss: 0,
        evalBefore: { cp: 10000, mate: 1 },
        evalAfter: { cp: 10000, mate: 4 },
        bestMoveIsCheckmate: true,
        color: "w",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isSacrifice: false,
      })
    ).toBe("good");
  });

  it("calibrates low-accuracy Elo below 800 and anchors expected accuracy by opponent rating", () => {
    const weakElo = estimateGamePerformanceElo(35, 230);
    expect(weakElo).toBeGreaterThanOrEqual(200);
    expect(weakElo).toBeLessThanOrEqual(600);

    expect(expectedAccuracyForElo(800)).toBe(62);
    expect(expectedAccuracyForElo(1200)).toBe(72);
    expect(expectedAccuracyForElo(1600)).toBe(78);
    expect(expectedAccuracyForElo(2000)).toBe(84);
    expect(expectedAccuracyForElo(2400)).toBe(90);

    const lowOppPerf = estimateGamePerformanceElo(62, 110, 800);
    const highOppPerf = estimateGamePerformanceElo(62, 110, 2000);
    expect(lowOppPerf).toBeLessThan(1200);
    expect(highOppPerf).toBeGreaterThan(lowOppPerf);
  });

  it("never classifies a move exploiting an absolute pin (18. Nf5+) as a sacrifice or brilliant", () => {
    // Reproduces screenshot: Black Ke7, e6 pawn pinned by White Re1, Qd6, White Nf5+ forks Ke7 & Qd6.
    // 18...exf5 is ILLEGAL due to the e-file pin (and Black is in check).
    const beforeFen =
      "r6r/3nkpp1/3qp2p/1p1b4/3N1P2/8/PPPQ2PP/4RRK1 w - - 0 18";
    const chess = new Chess(beforeFen);
    const move = chess.move("Nf5+");
    expect(move).toBeTruthy();
    const afterFen = chess.fen();

    // Verify chess.js itself confirms exf5 is illegal while attackers() would pseudo-legally see e6
    expect(
      chess.moves({ verbose: true }).some((m) => m.from === "e6" && m.to === "f5")
    ).toBe(false);

    expect(
      detectPieceSacrifice({
        fenBefore: beforeFen,
        fenAfter: afterFen,
        from: move!.from,
        to: move!.to,
        color: "w",
      })
    ).toBe(false);

    const outcome = classifySingleMoveFromEvals({
      ply: 35,
      moveNumber: 18,
      color: "w",
      san: move!.san,
      uci: move!.lan,
      from: move!.from,
      to: move!.to,
      fenBefore: beforeFen,
      fenAfter: afterFen,
      beforeRes: {
        evalScore: { cp: 580, mate: null },
        bestMoveUci: move!.lan,
        bestMoveSan: move!.san,
        lines: [
          {
            multipv: 1,
            evalScore: { cp: 580, mate: null },
            pvUci: [move!.lan],
            pvSan: [move!.san],
            depth: 14,
          },
          {
            multipv: 2,
            evalScore: { cp: 80, mate: null },
            pvUci: ["a2a3"],
            pvSan: ["a3"],
            depth: 14,
          },
        ],
      },
      afterRes: {
        evalScore: { cp: 580, mate: null },
        bestMoveUci: "e7f6",
        bestMoveSan: "Kf6",
        lines: [],
      },
    });
    expect(outcome.analyzedMove.classification).not.toBe("brilliant");
    expect(outcome.analyzedMove.classification).toBe("great");
  });

  it("ignores pinned attackers even without check and deduplicates promotion-captures", () => {
    // Non-check pin: Re1 pins e6 pawn to Ke8; knight moves d4->f5
    const nonCheckPinBefore = "4k3/8/4p3/8/3N4/8/8/4R1K1 w - - 0 1";
    const c1 = new Chess(nonCheckPinBefore);
    const m1 = c1.move("Nf5");
    expect(m1).toBeTruthy();
    expect(
      detectPieceSacrifice({
        fenBefore: nonCheckPinBefore,
        fenAfter: c1.fen(),
        from: m1!.from,
        to: m1!.to,
        color: "w",
      })
    ).toBe(false);

    // Legal undefended piece capture (unpinned pawn c6 can take b5): still a true sacrifice
    const realSacBefore =
      "r1b1kbnr/pp1pqppp/2p5/1p2p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K2R w KQkq - 0 10";
    const c2 = new Chess(realSacBefore);
    const m2 = c2.move("Nxb5");
    expect(m2).toBeTruthy();
    expect(
      detectPieceSacrifice({
        fenBefore: realSacBefore,
        fenAfter: c2.fen(),
        from: m2!.from,
        to: m2!.to,
        color: "w",
      })
    ).toBe(true);

    // Legal promotion-capture of a defended rook (gxf1=Q/R/B/N) is still a real sacrifice
    const promoCaptureBefore = "7k/8/8/8/8/5R2/6pK/R7 w - - 0 1";
    const c3 = new Chess(promoCaptureBefore);
    const m3 = c3.move("Rff1");
    expect(m3).toBeTruthy();
    expect(
      detectPieceSacrifice({
        fenBefore: promoCaptureBefore,
        fenAfter: c3.fen(),
        from: m3!.from,
        to: m3!.to,
        color: "w",
      })
    ).toBe(true);

    // Defended piece attacked only by the enemy king is NOT a sacrifice
    const kingOnlyBefore = "8/8/4k3/8/8/5R2/8/5R1K w - - 0 1";
    const c4 = new Chess(kingOnlyBefore);
    const m4 = c4.move("Rf5");
    expect(m4).toBeTruthy();
    expect(
      detectPieceSacrifice({
        fenBefore: kingOnlyBefore,
        fenAfter: c4.fen(),
        from: m4!.from,
        to: m4!.to,
        color: "w",
      })
    ).toBe(false);
  });

  it("penalizes moves that accelerate forced mate against the moving player", () => {
    const base = {
      ply: 63,
      cpLoss: 0,
      winBefore: 0,
      winAfter: 0,
      playedUci: "g1f1",
      bestMoveUci: "g1f1",
      inOpeningBook: false,
      isForced: false,
      isCheckmate: false,
      color: "w" as const,
    };

    // -M2 -> -M1 (e.g. 32. Kf1 Rd1#): must NEVER be classified as best
    const m2ToM1 = classifyMove({
      ...base,
      evalBefore: { cp: -10000, mate: -2 },
      evalAfter: { cp: -10000, mate: -1 },
    });
    expect(m2ToM1).toBe("mistake");
    expect(m2ToM1).not.toBe("best");

    // -M4 -> -M1 (3 moves faster): mistake
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -4 },
        evalAfter: { cp: -10000, mate: -1 },
      })
    ).toBe("mistake");

    // -M5 -> -M1 (4 moves faster): blunder
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -5 },
        evalAfter: { cp: -10000, mate: -1 },
      })
    ).toBe("blunder");

    // -M4 -> -M2 (2 moves faster): mistake
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -4 },
        evalAfter: { cp: -10000, mate: -2 },
      })
    ).toBe("mistake");

    // -M4 -> -M3 (1 move faster, not dropping to -M1): inaccuracy
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -4 },
        evalAfter: { cp: -10000, mate: -3 },
      })
    ).toBe("inaccuracy");

    // Matching (-M2 -> -M2) or prolonging (-M3 -> -M4) stays best
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -2 },
        evalAfter: { cp: -10000, mate: -2 },
      })
    ).toBe("best");
    expect(
      classifyMove({
        ...base,
        evalBefore: { cp: -10000, mate: -3 },
        evalAfter: { cp: -10000, mate: -4 },
      })
    ).toBe("best");

    // Black symmetry: +M2 -> +M1 means Black is now facing M1 instead of M2
    expect(
      classifyMove({
        ...base,
        color: "b",
        evalBefore: { cp: 10000, mate: 2 },
        evalAfter: { cp: 10000, mate: 1 },
      })
    ).toBe("mistake");

    // Verify localized explanations mention accelerating forced mate
    const expBase = {
      san: "Kf1",
      classification: "mistake" as const,
      evalBefore: { cp: -10000, mate: -2 },
      evalAfter: { cp: -10000, mate: -1 },
      bestMoveSan: "Kh1",
      cpLoss: 0,
      color: "w" as const,
      isCheckmate: false,
      isCheck: false,
      opponentJustBlundered: false,
      tactical: {
        isCastle: false,
        isPromotion: false,
        isFork: false,
        isFreeCapture: false,
        isTurningPoint: false,
      },
    };
    const expEn = buildMoveExplanation({ ...expBase, language: "en" });
    expect(expEn.toLowerCase()).toContain("mate");

    const expAr = buildMoveExplanation({ ...expBase, language: "ar" });
    expect(expAr).toContain("مات");
  });

  it("never flags an engine-top move as a mate blunder and penalizes avoidable forced mates when losing", () => {
    // Playing the engine's #1 move (e.g. from +2.3 horizon blindspot -> +M2) must never return blunder
    const engineTopMateBlindspot = classifyMove({
      ply: 30,
      cpLoss: 0,
      winBefore: 30,
      winAfter: 0,
      playedUci: "f6d7",
      bestMoveUci: "f6d7",
      evalBefore: { cp: 230, mate: null },
      evalAfter: { cp: 10000, mate: 2 },
      inOpeningBook: false,
      isForced: false,
      isCheckmate: false,
      color: "b",
    });
    expect(engineTopMateBlindspot).toBe("best");
    expect(engineTopMateBlindspot).not.toBe("blunder");

    // Non-top move walking into avoidable immediate mate (+8.07 -> +M2, winBefore ~4.9%) is penalized as mistake, never good
    const avoidableMateFromLosing = classifyMove({
      ply: 30,
      cpLoss: 9193,
      winBefore: 4.9,
      winAfter: 0,
      playedUci: "f6d7",
      bestMoveUci: "e6d7",
      evalBefore: { cp: 807, mate: null },
      evalAfter: { cp: 10000, mate: 2 },
      inOpeningBook: false,
      isForced: false,
      isCheckmate: false,
      color: "b",
    });
    expect(avoidableMateFromLosing).toBe("mistake");
    expect(avoidableMateFromLosing).not.toBe("good");
  });

  it("never recommends the played move as the better alternative in explanations and explains avoidable forced mate", () => {
    const tacticalEmpty = {
      isCastle: false,
      isPromotion: false,
      isFork: false,
      isFreeCapture: false,
      isTurningPoint: false,
    };

    for (const language of ["ar", "en", "fr"] as const) {
      const blunderSame = buildMoveExplanation({
        classification: "blunder",
        san: "Nxd7",
        bestMoveSan: "Nxd7",
        cpLoss: 500,
        evalBefore: { cp: 230, mate: null },
        evalAfter: { cp: 10000, mate: 2 },
        color: "b",
        isCheckmate: false,
        isCheck: false,
        opponentJustBlundered: false,
        tactical: tacticalEmpty,
        language,
      });
      expect(blunderSame).not.toContain("كان يجب لعب Nxd7");
      expect(blunderSame).not.toContain("Nxd7 was required");
      expect(blunderSame).not.toContain("Il fallait jouer Nxd7");
    }

    const mistakeAr = buildMoveExplanation({
      classification: "mistake",
      san: "Nxd7",
      bestMoveSan: "Qxd7",
      cpLoss: 9193,
      evalBefore: { cp: 807, mate: null },
      evalAfter: { cp: 10000, mate: 2 },
      color: "b",
      isCheckmate: false,
      isCheck: false,
      opponentJustBlundered: false,
      tactical: { ...tacticalEmpty, missedCapturePiece: "b" },
      language: "ar",
    });
    expect(mistakeAr).toContain("Qxd7");
    expect(mistakeAr).toContain("مات");

    const mistakeEn = buildMoveExplanation({
      classification: "mistake",
      san: "Nxd7",
      bestMoveSan: "Qxd7",
      cpLoss: 9193,
      evalBefore: { cp: 807, mate: null },
      evalAfter: { cp: 10000, mate: 2 },
      color: "b",
      isCheckmate: false,
      isCheck: false,
      opponentJustBlundered: false,
      tactical: { ...tacticalEmpty, missedCapturePiece: "b" },
      language: "en",
    });
    expect(mistakeEn).toContain("Qxd7");
    expect(mistakeEn.toLowerCase()).toContain("mate");
  });

  it("resolves the Opera Game horizon blindspot in standard mode without dipping 15. Bxd7+ or blaming Nxd7 as its own best move", async () => {
    const operaSnippetPgn = `[Event "Paris"]
1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8
13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

    const fenBeforeBxd7 = "4kb1r/p2r1ppp/4qn2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 2 15";
    const fenAfterBxd7 = "4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15";
    const fenAfterNxd7 = "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16";

    const calls: Array<{ fen: string; depth: number }> = [];
    const fakeEngine = {
      init: vi.fn(async () => undefined),
      terminate: vi.fn(),
      evaluatePosition: vi.fn(async (fen: string, depth: number) => {
        calls.push({ fen, depth });
        if (fen === fenBeforeBxd7) {
          return {
            evalScore: { cp: depth >= 18 ? 715 : 700, mate: null },
            bestMoveUci: "b5d7",
            bestMoveSan: "Bxd7+",
            lines: [
              {
                multipv: 1,
                evalScore: { cp: depth >= 18 ? 715 : 700, mate: null },
                pvUci: ["b5d7", "e6d7"],
                pvSan: ["Bxd7+", "Qxd7"],
                depth,
              },
              {
                multipv: 2,
                evalScore: { cp: 650, mate: null },
                pvUci: ["g5f6"],
                pvSan: ["Bxf6"],
                depth,
              },
            ],
          };
        }
        if (fen === fenAfterBxd7) {
          if (depth < 18) {
            return {
              evalScore: { cp: 230, mate: null },
              bestMoveUci: "f6d7",
              bestMoveSan: "Nxd7",
              lines: [
                {
                  multipv: 1,
                  evalScore: { cp: 230, mate: null },
                  pvUci: ["f6d7"],
                  pvSan: ["Nxd7"],
                  depth,
                },
              ],
            };
          }
          return {
            evalScore: { cp: 807, mate: null },
            bestMoveUci: "e6d7",
            bestMoveSan: "Qxd7",
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 807, mate: null },
                pvUci: ["e6d7", "d1d7"],
                pvSan: ["Qxd7", "Rxd7"],
                depth,
              },
              {
                multipv: 2,
                evalScore: { cp: 10000, mate: 4 },
                pvUci: ["e8e7"],
                pvSan: ["Ke7"],
                depth,
              },
            ],
          };
        }
        if (fen === fenAfterNxd7) {
          return {
            evalScore: { cp: 10000, mate: 2 },
            bestMoveUci: "b3b8",
            bestMoveSan: "Qb8+",
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 10000, mate: 2 },
                pvUci: ["b3b8", "d7b8", "d1d8"],
                pvSan: ["Qb8+", "Nxb8", "Rd8#"],
                depth,
              },
            ],
          };
        }
        return {
          evalScore: { cp: 100, mate: null },
          bestMoveUci: "e2e4",
          bestMoveSan: "e4",
          lines: [],
        };
      }),
    } as unknown as StockfishWorkerEngine;

    const review = await analyzeGameWithStockfish(operaSnippetPgn, {
      mode: "standard",
      language: "ar",
      engine: fakeEngine,
    });

    const bxd7Move = review.moves.find((m) => m.ply === 29);
    const nxd7Move = review.moves.find((m) => m.ply === 30);

    expect(calls.some((c) => c.depth === 18 && c.fen === fenAfterBxd7)).toBe(true);
    expect(bxd7Move?.san).toBe("Bxd7+");
    expect(bxd7Move?.classification).toBe("best");
    expect(bxd7Move?.evalAfter.cp).toBe(807);

    expect(nxd7Move?.san).toBe("Nxd7");
    expect(nxd7Move?.bestMoveSan).toBe("Qxd7");
    expect(nxd7Move?.classification).not.toBe("best");
    expect(nxd7Move?.classification).not.toBe("good");
    expect(nxd7Move?.explanationAr).toContain("Qxd7");
    expect(nxd7Move?.explanationAr).not.toContain("كان يجب لعب Nxd7");
  });
});

