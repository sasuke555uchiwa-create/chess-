import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StockfishWorkerEngine } from "./chessEngine";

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
});
