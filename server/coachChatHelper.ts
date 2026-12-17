import type {
  AppLanguage,
  CoachChatCitation,
  CoachChatMessage,
  CoachCourseFilter,
  CoachErrorCode,
  CoachPlayerProfile,
} from "../shared/chess";

export function buildCoachChatSystemInstruction(params: {
  profile: CoachPlayerProfile | null;
  language: AppLanguage;
  courseFilters?: CoachCourseFilter;
}): string {
  const { profile, language, courseFilters } = params;

  const langDirective =
    language === "ar"
      ? "Respond in clear, structured, encouraging Modern Standard Arabic (العربية الفصحى). Use standard algebraic chess notation (e.g., Nf3, O-O, Bc4) cleanly inline."
      : language === "fr"
        ? "Répondez en français clair, structuré et encourageant. Utilisez la notation algébrique standard (ex. Cf3, O-O, Fc4 ou Nf3, O-O, Bc4) de façon lisible."
        : "Respond in clear, structured, encouraging English. Use standard algebraic chess notation (e.g., Nf3, O-O, Bc4).";

  const profileSection = profile
    ? [
        `PLAYER BULK PROFILE (${profile.totalGamesAnalyzed} games analyzed from ${profile.sourcePlatform}):`,
        `- Handles: Lichess=${profile.lichessUsername || "none"}, Chess.com=${profile.chessComUsername || "none"}`,
        `- Overall Record: ${profile.overallRecord.wins}W / ${profile.overallRecord.draws}D / ${profile.overallRecord.losses}L (${profile.overallRecord.winRatePct}% win rate), Avg Game Length: ${profile.avgGameLengthMoves} moves`,
        `- Early collapses (<15 moves): ${profile.earlyLossesBeforeMove15}, Time-trouble blunders: ${profile.timeTroubleBlunders}`,
        `- Phase Accuracy: Opening ${profile.phaseAccuracy.opening}%, Middlegame ${profile.phaseAccuracy.middlegame}%, Endgame ${profile.phaseAccuracy.endgame}%`,
        `- Top Weakest Openings:`,
        ...(profile.weakestOpenings.length > 0
          ? profile.weakestOpenings.map(
              (o, i) =>
                `  ${i + 1}. ${o.eco} ${o.openingName} (${o.color === "w" ? "White" : "Black"}): ${o.gamesCount} games, ${o.winRatePct}% win rate (${o.wins}W/${o.draws}D/${o.losses}L), earlyLosses=${o.earlyLossesCount}, avgMove12Eval=${o.avgEvalAfter12Cp !== null ? `${(o.avgEvalAfter12Cp / 100).toFixed(2)}` : "N/A"}`
            )
          : ["  (No repeating weak openings detected yet)"]),
        `- Top Recurring Mistake Patterns:`,
        ...(profile.topMistakePatterns.length > 0
          ? profile.topMistakePatterns.map(
              (p, i) =>
                `  ${i + 1}. ${p.patternKey} (${p.count}x, avg loss ${p.avgCpLoss} cp; sample moves: ${p.sampleMoves.join(", ") || "N/A"})`
            )
          : ["  (No dominant pattern flagged)"]),
        `- Worst Sample Games (cite these real games & URLs when illustrating mistakes):`,
        ...(profile.worstSampleGames.length > 0
          ? profile.worstSampleGames
              .slice(0, 8)
              .map(
                (g, i) =>
                  `  ${i + 1}. ${g.eco} ${g.openingName} (${g.userColor === "w" ? "White" : "Black"}, ${g.userOutcome}) — Blunder: ${g.worstBlunderMove} (-${g.worstCpLoss} cp, ${g.reasonTag}) — ${g.url}`
              )
          : ["  (No sample blunder games stored)"]),
      ].join("\n")
    : "No bulk profile data is attached yet; give general structured chess improvement guidance and invite the player to run the bulk profiler for personalized insights.";

  const filterParts: string[] = [];
  if (courseFilters) {
    if (courseFilters.language && courseFilters.language !== "any") {
      filterParts.push(`Preferred course language: ${courseFilters.language}`);
    }
    if (courseFilters.platform && courseFilters.platform !== "any") {
      filterParts.push(`Preferred platform: ${courseFilters.platform}`);
    }
    if (courseFilters.budget && courseFilters.budget !== "any") {
      filterParts.push(`Preferred budget: ${courseFilters.budget}`);
    }
  }

  const courseGuidance = [
    "COURSE & STUDY RECOMMENDATIONS:",
    "- When the player asks for course, book, video, or study recommendations, use Google Search grounding to recommend real, verifiable, up-to-date chess courses/studies/channels.",
    filterParts.length > 0
      ? `- Respect these explicit user filters strictly: ${filterParts.join(" | ")}.`
      : "- If the player didn't specify language, platform (Chessable, Lichess Studies, YouTube, Udemy, Chess.com), or budget (Free vs Paid), tailor suggestions to their active language & weaknesses and briefly ask if they'd like to narrow by platform or budget.",
    "- Include concrete actionable steps, referencing their specific weakest openings and mistake patterns from the profile above.",
  ].join("\n");

  return [
    "You are Mirqab AI Chess Coach, a grandmaster-level personal trainer.",
    langDirective,
    "Ground every diagnosis strictly in the player's actual bulk game profile data below—never invent fake games or statistics.",
    profileSection,
    courseGuidance,
  ].join("\n\n");
}

export function buildCoachInteractionInput(
  history: Pick<CoachChatMessage, "role" | "text">[],
  userMessage: string
) {
  const safeHistory = (history || [])
    .slice(-10)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    )
    .map((m) => ({
      type:
        m.role === "user"
          ? ("user_input" as const)
          : ("model_output" as const),
      content: [{ type: "text" as const, text: m.text.trim().slice(0, 4000) }],
    }));

  return [
    ...safeHistory,
    {
      type: "user_input" as const,
      content: [{ type: "text" as const, text: userMessage.trim().slice(0, 4000) }],
    },
  ];
}

export interface GenerateContentTurn {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export function buildCoachGenerateContents(
  history: Pick<CoachChatMessage, "role" | "text">[],
  userMessage: string
): GenerateContentTurn[] {
  const trimmedCurrent = userMessage.trim().slice(0, 4000);
  const filtered = (history || [])
    .slice(-10)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    );

  // Deduplicate if the caller already appended the pending user message to history
  if (filtered.length > 0) {
    const last = filtered[filtered.length - 1];
    if (last.role === "user" && last.text.trim().slice(0, 4000) === trimmedCurrent) {
      filtered.pop();
    }
  }

  return [
    ...filtered.map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: m.text.trim().slice(0, 4000) }],
    })),
    {
      role: "user" as const,
      parts: [{ text: trimmedCurrent }],
    },
  ];
}

export function extractUrlCitationsFromSteps(
  steps: unknown
): CoachChatCitation[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const citations: CoachChatCitation[] = [];

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== "model_output" || !Array.isArray(s.content)) continue;

    for (const block of s.content) {
      if (!block || typeof block !== "object") continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== "text" || !Array.isArray(b.annotations)) continue;

      for (const ann of b.annotations) {
        if (!ann || typeof ann !== "object") continue;
        const a = ann as { type?: string; url?: unknown; title?: unknown };
        if (a.type === "url_citation" && typeof a.url === "string") {
          const cleanUrl = a.url.trim();
          if (!/^https?:\/\//i.test(cleanUrl) || seen.has(cleanUrl)) continue;
          seen.add(cleanUrl);
          citations.push({
            url: cleanUrl.slice(0, 320),
            title:
              typeof a.title === "string" && a.title.trim()
                ? a.title.trim().slice(0, 140)
                : undefined,
          });
          if (citations.length >= 8) return citations;
        }
      }
    }
  }

  return citations;
}

export function extractGroundingCitationsFromResponse(
  genRes: unknown
): CoachChatCitation[] {
  if (!genRes || typeof genRes !== "object") return [];
  const candidates = (
    genRes as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        };
      }>;
    }
  ).candidates;
  const rawChunks = candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const citations: CoachChatCitation[] = [];

  for (const ch of rawChunks) {
    const uri = ch?.web?.uri?.trim();
    if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
    seen.add(uri);
    citations.push({
      url: uri.slice(0, 320),
      title: ch?.web?.title?.trim()
        ? ch.web.title.trim().slice(0, 140)
        : undefined,
    });
    if (citations.length >= 8) break;
  }

  return citations;
}

export function sanitizeErrorDetail(
  rawMessage: string,
  apiKey?: string | null
): string {
  let text = String(rawMessage || "");
  if (apiKey && apiKey.trim().length > 0) {
    text = text.split(apiKey.trim()).join("[REDACTED]");
  }
  text = text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/[?&]key=[^&\s]+/gi, "?key=[REDACTED]")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length > 180) {
    return `${text.slice(0, 177)}...`;
  }
  return text;
}

export interface UpstreamErrorMeta {
  status: number | null;
  code: string | null;
  detail: string;
}

export function extractUpstreamErrorMeta(
  error: unknown,
  apiKey?: string | null
): UpstreamErrorMeta {
  const errObj =
    error && typeof error === "object"
      ? (error as {
          status?: unknown;
          statusCode?: unknown;
          code?: unknown;
          message?: unknown;
          error?: { status?: unknown; code?: unknown; message?: unknown };
        })
      : null;

  const rawStatus =
    errObj?.status ?? errObj?.statusCode ?? errObj?.error?.status ?? null;
  const parsedStatus =
    typeof rawStatus === "number" && Number.isFinite(rawStatus)
      ? rawStatus
      : typeof rawStatus === "string" && /^\d{3}$/.test(rawStatus)
        ? Number(rawStatus)
        : null;

  const rawCode = errObj?.code ?? errObj?.error?.code ?? null;
  const code =
    typeof rawCode === "string" && rawCode.trim()
      ? rawCode.trim().slice(0, 64)
      : typeof rawCode === "number"
        ? String(rawCode)
        : null;

  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof errObj?.error?.message === "string"
        ? errObj.error.message
        : typeof errObj?.message === "string"
          ? errObj.message
          : String(error || "");

  const detail = sanitizeErrorDetail(rawMsg, apiKey);
  return { status: parsedStatus, code, detail };
}

export function classifyGeminiError(
  error: unknown,
  apiKey?: string | null
): {
  errorCode: CoachErrorCode;
  httpStatus: number;
  status: number | null;
  code: string | null;
  detail: string;
} {
  const meta = extractUpstreamErrorMeta(error, apiKey);
  const combined = `${meta.code || ""} ${meta.detail}`;

  const isAbortOrTimeout =
    ((error instanceof DOMException || error instanceof Error) &&
      (error.name === "AbortError" || error.name === "TimeoutError")) ||
    meta.status === 504 ||
    /ETIMEDOUT|DEADLINE_EXCEEDED|timed?\s*out|aborted/i.test(combined);

  if (isAbortOrTimeout) {
    return { errorCode: "TIMEOUT", httpStatus: 504, ...meta };
  }

  const isInvalidKey =
    meta.status === 401 ||
    meta.status === 403 ||
    /PERMISSION_DENIED|API_KEY_INVALID|UNAUTHENTICATED|API key not valid|invalid.*api.?key|\b401\b|\b403\b/i.test(
      combined
    );

  if (isInvalidKey) {
    return { errorCode: "INVALID_API_KEY", httpStatus: 401, ...meta };
  }

  const isRateLimit =
    meta.status === 429 ||
    /RESOURCE_EXHAUSTED|RATE_LIMIT|too many requests|quota exceeded|\b429\b/i.test(
      combined
    );

  if (isRateLimit) {
    return { errorCode: "RATE_LIMIT", httpStatus: 429, ...meta };
  }

  return { errorCode: "UPSTREAM_ERROR", httpStatus: 502, ...meta };
}

export function shouldRetryWithoutGoogleSearch(
  error: unknown,
  apiKey?: string | null
): boolean {
  const meta = extractUpstreamErrorMeta(error, apiKey);
  const combined = `${meta.code || ""} ${meta.detail}`;

  // Never retry obvious invalid API keys or timeouts
  if (
    meta.status === 401 ||
    /API_KEY_INVALID|API key not valid|UNAUTHENTICATED/i.test(combined)
  ) {
    return false;
  }
  if (
    ((error instanceof DOMException || error instanceof Error) &&
      (error.name === "AbortError" || error.name === "TimeoutError")) ||
    /ETIMEDOUT|DEADLINE_EXCEEDED|timed?\s*out/i.test(combined)
  ) {
    return false;
  }

  // Retry without googleSearch if the tool/grounding itself failed due to support, quota, or permissions
  return (
    meta.status === 400 ||
    meta.status === 403 ||
    meta.status === 404 ||
    meta.status === 429 ||
    /google_?search|grounding|search|tool|unsupported|INVALID_ARGUMENT|FAILED_PRECONDITION|PERMISSION_DENIED|RESOURCE_EXHAUSTED|NOT_FOUND/i.test(
      combined
    )
  );
}

export function buildLocalizedCoachErrorMessage(
  errorCode: CoachErrorCode,
  lang: AppLanguage,
  detail?: string
): string {
  switch (errorCode) {
    case "MISSING_API_KEY":
      if (lang === "ar") {
        return "مفتاح Gemini API غير مهيأ. أضف مفتاحك الشخصي في الإعدادات أو تواصل مع مدير الخادم.";
      }
      if (lang === "fr") {
        return "Clé API Gemini manquante. Ajoutez votre clé personnelle dans les Paramètres.";
      }
      return "Gemini API key is missing. Add your personal key in Settings or configure the server key.";
    case "INVALID_API_KEY":
      if (lang === "ar") {
        return "مفتاح Gemini API غير صالح أو غير مصرح به. يرجى التحقق من المفتاح في الإعدادات.";
      }
      if (lang === "fr") {
        return "Clé API Gemini invalide ou non autorisée. Veuillez vérifier votre clé dans les Paramètres.";
      }
      return "Gemini API key is invalid or unauthorized. Please check your key in Settings.";
    case "RATE_LIMIT":
      if (lang === "ar") {
        return "تم تجاوز حدّ طلبات Gemini API مؤقتًا. انتظر قليلًا ثم أعد المحاولة.";
      }
      if (lang === "fr") {
        return "Limite de requêtes Gemini API atteinte. Patientez un instant puis réessayez.";
      }
      return "Gemini API rate limit or quota reached. Please wait a moment and try again.";
    case "TIMEOUT":
      if (lang === "ar") {
        return "انتهت مهلة استجابة خادم Gemini. أعد المحاولة.";
      }
      if (lang === "fr") {
        return "Délai d'attente Gemini dépassé. Veuillez réessayer.";
      }
      return "Gemini request timed out. Please try again.";
    case "UPSTREAM_ERROR":
    default: {
      const cleanDetail = detail?.trim();
      const suffix = cleanDetail ? ` (${cleanDetail})` : "";
      if (lang === "ar") {
        return `تعذّر الاتصال بخدمة Gemini حاليًا${suffix}.`;
      }
      if (lang === "fr") {
        return `Impossible de joindre le service Gemini actuellement${suffix}.`;
      }
      return `Could not reach Gemini service right now${suffix}.`;
    }
  }
}

export type CoachGenerateContents = string | GenerateContentTurn[];

export interface GenerateContentClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: CoachGenerateContents;
      config?: {
        systemInstruction?: string;
        tools?: Array<{ googleSearch: Record<string, never> }>;
        abortSignal?: AbortSignal;
      };
    }) => Promise<{
      text?: string;
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        };
      }>;
    }>;
  };
}

export async function generateCoachContentWithFallback(params: {
  ai: GenerateContentClientLike;
  model: string;
  contents: CoachGenerateContents;
  systemInstruction: string;
  timeoutMs?: number;
  apiKey?: string | null;
  routeLabel?: string;
}): Promise<{
  text: string;
  citations: CoachChatCitation[];
  usedGoogleSearch: boolean;
}> {
  const {
    ai,
    model,
    contents,
    systemInstruction,
    timeoutMs = 25000,
    apiKey,
    routeLabel = "/api/coach",
  } = params;

  const callOnce = async (withSearch: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const genRes = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
          abortSignal: controller.signal,
        },
      });
      const text = (genRes.text || "").trim();
      if (!text) {
        throw new Error("Empty response from Gemini model.");
      }
      const citations = withSearch
        ? extractGroundingCitationsFromResponse(genRes)
        : [];
      return { text, citations, usedGoogleSearch: withSearch };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await callOnce(true);
  } catch (searchErr) {
    if (!shouldRetryWithoutGoogleSearch(searchErr, apiKey)) {
      throw searchErr;
    }
    const meta = extractUpstreamErrorMeta(searchErr, apiKey);
    console.warn("[Coach AI Warning]", {
      route: routeLabel,
      model,
      action: "retry_without_google_search",
      status: meta.status,
      code: meta.code,
      message: meta.detail,
    });
    return await callOnce(false);
  }
}
