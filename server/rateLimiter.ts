import type express from "express";
import type { AppLanguage } from "../shared/chess";

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

function resolveRequestLanguage(req: express.Request): AppLanguage {
  const bodyLang = (req.body as { language?: unknown } | undefined)?.language;
  if (bodyLang === "fr" || bodyLang === "ar" || bodyLang === "en") {
    return bodyLang;
  }
  const queryLang = req.query?.language;
  if (queryLang === "fr" || queryLang === "ar" || queryLang === "en") {
    return queryLang;
  }
  const accept = (req.header("accept-language") || "").toLowerCase();
  if (accept.startsWith("ar")) return "ar";
  if (accept.startsWith("fr")) return "fr";
  return "en";
}

function localizedRateLimitMessage(
  lang: AppLanguage,
  retryAfterSeconds: number
): string {
  if (lang === "ar") {
    return `تم تجاوز حد الطلبات المسموح به. يرجى المحاولة بعد ${retryAfterSeconds} ثانية.`;
  }
  if (lang === "fr") {
    return `Trop de requêtes. Veuillez réessayer dans ${retryAfterSeconds} s.`;
  }
  return `Too many requests. Please try again in ${retryAfterSeconds}s.`;
}

export function createRateLimiter(options: RateLimiterOptions): express.RequestHandler {
  const { windowMs, maxRequests, keyPrefix = "rl" } = options;
  const hits = new Map<string, number[]>();
  const MAX_TRACKED_KEYS = 10_000;

  return (req, res, next) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const ip =
      req.ip ||
      (typeof req.socket?.remoteAddress === "string"
        ? req.socket.remoteAddress
        : "unknown");
    const key = `${keyPrefix}:${ip}`;

    const timestamps = hits.get(key) ?? [];
    const active = timestamps.filter((ts) => ts > cutoff);

    if (active.length >= maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + windowMs - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", "0");
      const lang = resolveRequestLanguage(req);
      return res.status(429).json({
        error: localizedRateLimitMessage(lang, retryAfterSeconds),
      });
    }

    active.push(now);
    if (hits.has(key)) hits.delete(key);
    hits.set(key, active);

    if (hits.size > MAX_TRACKED_KEYS) {
      const oldestKey = hits.keys().next().value;
      if (oldestKey !== undefined) hits.delete(oldestKey);
    }

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, maxRequests - active.length))
    );
    return next();
  };
}
