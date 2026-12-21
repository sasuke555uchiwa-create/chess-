import { afterEach, describe, expect, it, vi } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  createApp,
  extractGeminiApiKeyFromRequest,
  extractGeminiModelFromRequest,
  getGeminiModel,
} from "./_core/index";
import {
  buildCoachGenerateContents,
  buildGeminiModelCandidates,
  buildLocalizedCoachErrorMessage,
  classifyGeminiError,
  DEFAULT_GEMINI_MODEL,
  extractUpstreamErrorMeta,
  generateCoachContentWithFallback,
  sanitizeErrorDetail,
  streamCoachContentWithFallback,
  testGeminiKeyWithFallback,
  type GenerateContentClientLike,
} from "./coachChatHelper";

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
    vi.restoreAllMocks();
  });

  it("defaults getGeminiModel to gemini-3.5-flash-lite and honors GEMINI_MODEL / x-gemini-model overrides", () => {
    delete process.env.GEMINI_MODEL;
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(getGeminiModel()).toBe("gemini-3.5-flash-lite");

    process.env.GEMINI_MODEL = "gemini-3.5-flash";
    expect(getGeminiModel()).toBe("gemini-3.5-flash");

    const mkModelReq = (headerVal?: string) =>
      ({
        header: (name: string) =>
          name.toLowerCase() === "x-gemini-model" ? headerVal : undefined,
      }) as unknown as Parameters<typeof extractGeminiModelFromRequest>[0];

    expect(extractGeminiModelFromRequest(mkModelReq(undefined))).toBe(
      "gemini-3.5-flash"
    );
    expect(extractGeminiModelFromRequest(mkModelReq("gemini-4-hydrogen"))).toBe(
      "gemini-4-hydrogen"
    );
    expect(extractGeminiModelFromRequest(mkModelReq("bad model!@#"))).toBe(
      "gemini-3.5-flash"
    );
    expect(buildGeminiModelCandidates("gemini-4-hydrogen")).toEqual([
      "gemini-4-hydrogen",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
    ]);
    expect(buildGeminiModelCandidates("gemini-3.5-flash-lite")).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
    ]);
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

    // Unified 8..32 char shareId validation rejects 6-char IDs too
    const tooShortIdRes = await fetch(`${baseUrl}/api/reviews/share/abc123`);
    expect(tooShortIdRes.status).toBe(400);

    // Non-share routes enforce the tighter 128kb JSON body limit
    const oversizedImportRes = await fetch(`${baseUrl}/api/import/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "x".repeat(150_000) }),
    });
    expect(oversizedImportRes.status).toBe(413);

    const emptyCounts = {
      brilliant: 0,
      great: 0,
      best: 0,
      tricky: 0,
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

  it("deduplicates trailing identical user turns in buildCoachGenerateContents", () => {
    const contents = buildCoachGenerateContents(
      [
        { role: "user", text: "Hello coach" },
        { role: "assistant", text: "Hi! Ask me anything." },
        { role: "user", text: "Analyze my Sicilian errors" },
      ],
      "Analyze my Sicilian errors"
    );

    expect(contents).toEqual([
      { role: "user", parts: [{ text: "Hello coach" }] },
      { role: "model", parts: [{ text: "Hi! Ask me anything." }] },
      { role: "user", parts: [{ text: "Analyze my Sicilian errors" }] },
    ]);
  });

  it("sanitizes API keys and bearer tokens from error details", () => {
    const secret = "AIzaSySecretKeyExample987654321";
    const msg = `Request to https://generativelanguage.googleapis.com?key=${secret} failed with Authorization: Bearer tok_12345 and ${secret}`;
    const cleaned = sanitizeErrorDetail(msg, secret);
    expect(cleaned).not.toContain(secret);
    expect(cleaned).not.toContain("tok_12345");
    expect(cleaned).toContain("[REDACTED]");
  });

  it("classifies Gemini errors, unwraps raw JSON payloads, and returns clean localized messages", () => {
    expect(
      classifyGeminiError({ status: 401, message: "API_KEY_INVALID" }).errorCode
    ).toBe("INVALID_API_KEY");
    expect(
      classifyGeminiError({ status: 429, message: "RESOURCE_EXHAUSTED" }).errorCode
    ).toBe("RATE_LIMIT");
    const abortErr = new DOMException("The operation was aborted", "AbortError");
    expect(classifyGeminiError(abortErr).errorCode).toBe("TIMEOUT");

    const rawJsonErr = new Error(
      '{"error":{"code":404,"message":"models/gemini-2.5-flash is not found for API version v1beta","status":"NOT_FOUND"}}'
    );
    const meta = extractUpstreamErrorMeta(rawJsonErr);
    expect(meta.status).toBe(404);
    expect(meta.code).toBe("NOT_FOUND");
    expect(meta.detail).not.toContain('{"error"');

    const classified404 = classifyGeminiError(rawJsonErr);
    const localizedAr = buildLocalizedCoachErrorMessage(
      classified404.errorCode,
      "ar",
      classified404.detail
    );
    expect(localizedAr).not.toContain("{");
    expect(localizedAr).toContain("نموذج");
  });

  it("uses googleSearch grounding first, retries once without tools on tool failure, and falls back on 404 model errors", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    // 1. Happy path with grounding citations
    const happyClient: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async () => ({
          text: "Focus on your Sicilian Najdorf move 8 mistakes.",
          candidates: [
            {
              groundingMetadata: {
                groundingChunks: [
                  {
                    web: {
                      uri: "https://lichess.org/study/example",
                      title: "Lichess Study",
                    },
                  },
                ],
              },
            },
          ],
        })),
      },
    };
    const happy = await generateCoachContentWithFallback({
      ai: happyClient,
      model: "gemini-3.5-flash-lite",
      contents: "Analyze me",
      systemInstruction: "Be concise.",
    });
    expect(happy.usedGoogleSearch).toBe(true);
    expect(happy.modelUsed).toBe("gemini-3.5-flash-lite");
    expect(happy.citations).toEqual([
      { url: "https://lichess.org/study/example", title: "Lichess Study" },
    ]);

    // 2. Retry without tools when googleSearch fails with 400/tool error
    const fallbackCalls: Array<boolean> = [];
    const fallbackClient: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async ({ config }) => {
          const hasSearch = Boolean(config?.tools && config.tools.length > 0);
          fallbackCalls.push(hasSearch);
          if (hasSearch) {
            const err = new Error("Google Search tool is unsupported for this project") as Error & {
              status?: number;
            };
            err.status = 400;
            throw err;
          }
          return { text: "Fallback answer without search." };
        }),
      },
    };
    const fallbackRes = await generateCoachContentWithFallback({
      ai: fallbackClient,
      model: "gemini-3.5-flash-lite",
      contents: "Analyze me",
      systemInstruction: "Be concise.",
    });
    expect(fallbackCalls).toEqual([true, false]);
    expect(fallbackRes.usedGoogleSearch).toBe(false);
    expect(fallbackRes.text).toBe("Fallback answer without search.");
    expect(fallbackRes.citations).toEqual([]);

    // 3. Fallback cleanly from gemini-3.5-flash-lite -> gemini-3.5-flash on 404 model error
    const triedModels: string[] = [];
    const model404Client: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async ({ model }) => {
          triedModels.push(model);
          if (model === "gemini-3.5-flash-lite") {
            const err = new Error(
              '{"error":{"code":404,"message":"models/gemini-3.5-flash-lite is not found","status":"NOT_FOUND"}}'
            ) as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          return { text: "Reply from fallback flash model." };
        }),
      },
    };
    const modelFallbackRes = await generateCoachContentWithFallback({
      ai: model404Client,
      model: "gemini-3.5-flash-lite",
      contents: "Analyze me",
      systemInstruction: "Be concise.",
    });
    expect(triedModels).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash"]);
    expect(modelFallbackRes.modelUsed).toBe("gemini-3.5-flash");
    expect(modelFallbackRes.text).toBe("Reply from fallback flash model.");

    // testGeminiKeyWithFallback also advances on 404
    const keyTestedModels: string[] = [];
    const key404Client: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async ({ model }) => {
          keyTestedModels.push(model);
          if (model === "gemini-3.5-flash-lite") {
            const err = new Error("Model not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          return { text: "OK" };
        }),
      },
    };
    const keyTestRes = await testGeminiKeyWithFallback({
      ai: key404Client,
      model: "gemini-3.5-flash-lite",
    });
    expect(keyTestedModels).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash"]);
    expect(keyTestRes.modelUsed).toBe("gemini-3.5-flash");

    // 4. Do NOT retry on INVALID_API_KEY
    const authFailClient: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async () => {
          const err = new Error("API key not valid. Please pass a valid API key.") as Error & {
            status?: number;
          };
          err.status = 400;
          throw err;
        }),
      },
    };
    await expect(
      generateCoachContentWithFallback({
        ai: authFailClient,
        model: "gemini-3.5-flash-lite",
        contents: "Analyze me",
        systemInstruction: "Be concise.",
      })
    ).rejects.toThrow(/API key not valid/i);
    expect(authFailClient.models.generateContent).toHaveBeenCalledTimes(1);
  });

  it("returns structured MISSING_API_KEY (503) and INVALID_API_KEY (401) on /api/coach/chat", async () => {
    delete process.env.GEMINI_API_KEY;
    const { baseUrl, close } = await startEphemeralApp();
    cleanups.push(close);

    const missingRes = await fetch(`${baseUrl}/api/coach/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Review my games", language: "en" }),
    });
    expect(missingRes.status).toBe(503);
    const missingBody = (await missingRes.json()) as {
      configured?: boolean;
      errorCode?: string;
      error?: string;
    };
    expect(missingBody.configured).toBe(false);
    expect(missingBody.errorCode).toBe("MISSING_API_KEY");
    expect(missingBody.error).toBeTruthy();

    const invalidHeaderRes = await fetch(`${baseUrl}/api/coach/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": "bad",
      },
      body: JSON.stringify({ message: "Review my games", language: "ar" }),
    });
    expect(invalidHeaderRes.status).toBe(401);
    const invalidBody = (await invalidHeaderRes.json()) as {
      errorCode?: string;
      error?: string;
    };
    expect(invalidBody.errorCode).toBe("INVALID_API_KEY");
    expect(invalidBody.error).toBeTruthy();
  });

  it("streams Gemini delta chunks incrementally and falls back on 404 / tool errors before first token", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const modelsTried: string[] = [];
    const streamingClient: GenerateContentClientLike = {
      models: {
        generateContent: vi.fn(async () => ({ text: "unused" })),
        generateContentStream: vi.fn(async ({ model, config }) => {
          modelsTried.push(`${model}:${Boolean(config?.tools?.length)}`);
          if (model === "gemini-3.5-flash-lite") {
            const err = new Error("models/gemini-3.5-flash-lite not found") as Error & {
              status?: number;
            };
            err.status = 404;
            throw err;
          }
          if (config?.tools?.length) {
            const err = new Error("Google Search tool unsupported") as Error & {
              status?: number;
            };
            err.status = 400;
            throw err;
          }
          async function* gen() {
            yield { text: "Focus on " };
            yield { text: "center control (-1.4)." };
          }
          return gen();
        }),
      },
    };

    const deltas: string[] = [];
    const streamRes = await streamCoachContentWithFallback({
      ai: streamingClient,
      model: "gemini-3.5-flash-lite",
      contents: "Coach me",
      systemInstruction: "Be concise.",
      onDelta: (piece) => deltas.push(piece),
    });

    expect(deltas).toEqual(["Focus on ", "center control (-1.4)."]);
    expect(streamRes.text).toBe("Focus on center control (-1.4).");
    expect(streamRes.modelUsed).toBe("gemini-3.5-flash");
    expect(streamRes.usedGoogleSearch).toBe(false);
    expect(modelsTried).toEqual([
      "gemini-3.5-flash-lite:true",
      "gemini-3.5-flash:true",
      "gemini-3.5-flash:false",
    ]);
  });
});


