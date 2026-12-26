import { describe, expect, it } from "vitest";
import {
  BOT_MAX_DELAY_MS,
  BOT_MIN_DELAY_MS,
  computeBotThinkingDelayMs,
  waitWithAbort,
} from "./PlayVsBotModal";

describe("Play vs Bot thinking delay helper", () => {
  it("always returns a delay within [650ms, 1300ms]", () => {
    expect(BOT_MIN_DELAY_MS).toBe(650);
    expect(BOT_MAX_DELAY_MS).toBe(1300);
    expect(computeBotThinkingDelayMs(() => 0)).toBe(650);
    expect(computeBotThinkingDelayMs(() => 0.5)).toBe(975);
    expect(computeBotThinkingDelayMs(() => 1)).toBe(1300);

    for (let i = 0; i < 40; i++) {
      const val = computeBotThinkingDelayMs();
      expect(val).toBeGreaterThanOrEqual(650);
      expect(val).toBeLessThanOrEqual(1300);
    }
  });

  it("aborts cleanly and promptly when signal fires", async () => {
    const controller = new AbortController();
    const started = Date.now();
    const promise = waitWithAbort(2000, controller.signal);
    setTimeout(() => controller.abort(), 25);
    await promise;
    expect(Date.now() - started).toBeLessThan(500);
  });
});
