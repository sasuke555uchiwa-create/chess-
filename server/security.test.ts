import { afterEach, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  createApp,
  extractGeminiApiKeyFromRequest,
  getGeminiModel,
} from "./_core/index";

function startEphemeralApp() {
  const app = createApp();
  const server = http.createServer(app);
  return new Promise<{
    baseUrl: string;
    close: () => Promise<void>;
  }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise<void>((res) => {
            server.close(() => res());
          }),
      });
    });
  });
}

describe("Server security, rate limits, share validation, and API key handling", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_API_KEY;
  });

  it("defaults getGeminiModel to gemini-2.5-flash and honors GEMINI_MODEL override", () => {
    delete process.env.GEMINI_MODEL;
    expect(getGeminiModel()).toBe("gemini-2.5-flash");

    process.env.GEMINI_MODEL = "gemini-2.5-pro";
    expect(getGeminiModel()).toBe("gemini-2.5-pro");
  });

  it("prefers x-gemini-api-key header over GEMINI_API_KEY and rejects malformed headers", () => {
    process.env.GEMINI_API_KEY = "env_default_key_12345";
    const mkReq = (headerVal?: string) =>
      ({
        header: (name: string) =>
          name.toLowerCase() === "x-gemini-api-key" ? headerVal : undefined,
      }) as unknown as Parameters<typeof extractGeminiApiKeyFromRequest>[0];

    expect(extractGeminiApiKeyFromRequest(mkReq(undefined))).toEqual({
      apiKey: "env_default_key_12345",
      fromUserHeader: false,
      invalidHeader: false,
    });

    expect(extractGeminiApiKeyFromRequest(mkReq("AIzaUserProvidedKey999"))).toEqual({
      apiKey: "AIzaUserProvidedKey999",
      fromUserHeader: true,
      invalidHeader: false,
    });

    expect(extractGeminiApiKeyFromRequest(mkReq("short"))).toEqual({
      apiKey: null,
      fromUserHeader: true,
      invalidHeader: true,
    });

    expect(extractGeminiApiKeyFromRequest(mkReq("key with spaces 12345"))).toEqual({
      apiKey: null,
      fromUserHeader: true,
      invalidHeader: true,
    });
  });

  it("sets helmet security headers and removes X-Powered-By", async () => {
    const { baseUrl, close } = await startEphemeralApp();
    cleanups.push(close);

    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-powered-by")).toBeNull();
    expect(res.headers.get("cross-origin-opener-policy")).toBe(
      "same-origin-allow-popups"
    );
  });

  it("validates shared reviews with Zod, mints fresh shareId, and enforces ID format", async () => {
    const { baseUrl, close } = await startEphemeralApp();
    cleanups.push(close);

    const invalidRes = await fetch(`${baseUrl}/api/reviews/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review: { pgn: "" } }),
    });
    expect(invalidRes.status).toBe(400);

    const badIdRes = await fetch(`${baseUrl}/api/reviews/share/bad`);
    expect(badIdRes.status).toBe(400);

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

    const validRes = await fetch(`${baseUrl}/api/reviews/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: "en",
        review: {
          id: "attacker_supplied_id",
          pgn: "1. e4 e5 *",
          white: { name: "White", accuracy: 90, counts: emptyCounts },
          black: { name: "Black", accuracy: 88, counts: emptyCounts },
          result: "*",
          moves: [],
          depth: 12,
          analyzedAt: "2026-12-17T00:00:00.000Z",
        },
      }),
    });
    expect(validRes.status).toBe(200);
    const data = (await validRes.json()) as { shareId: string };
    expect(data.shareId).toMatch(/^[a-zA-Z0-9_-]{12}$/);
    expect(data.shareId).not.toBe("attacker_supplied_id");

    const fetchBack = await fetch(`${baseUrl}/api/reviews/share/${data.shareId}`);
    expect(fetchBack.status).toBe(200);
    const fetchedJson = (await fetchBack.json()) as {
      review: { id: string; pgn: string };
    };
    expect(fetchedJson.review.id).toBe(data.shareId);
    expect(fetchedJson.review.pgn).toBe("1. e4 e5 *");
  });

  it("rejects missing or malformed keys on /api/coach/test-key and rate-limits excessive requests", async () => {
    const { baseUrl, close } = await startEphemeralApp();
    cleanups.push(close);

    const missingKeyRes = await fetch(`${baseUrl}/api/coach/test-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: "en" }),
    });
    expect(missingKeyRes.status).toBe(400);

    const shortKeyRes = await fetch(`${baseUrl}/api/coach/test-key`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": "abc",
      },
      body: JSON.stringify({ language: "en" }),
    });
    expect(shortKeyRes.status).toBe(401);

    // Exhaust the 30-req/min /api/coach rate limiter (already sent 2 requests)
    let got429 = false;
    for (let i = 0; i < 32; i++) {
      const r = await fetch(`${baseUrl}/api/coach/test-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "fr" }),
      });
      if (r.status === 429) {
        got429 = true;
        const body = (await r.json()) as { error?: string };
        expect(body.error).toContain("Trop de requêtes");
        break;
      }
    }
    expect(got429).toBe(true);
  });
});
