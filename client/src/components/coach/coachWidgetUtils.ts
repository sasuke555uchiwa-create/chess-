import type { CoachPlayerProfile } from "@shared/chess";
import { stripFollowUpMarkerForDisplay } from "./coachMarkdownUtils";

export type CoachWidgetType =
  | "phase_chart"
  | "openings_table"
  | "study_checklist"
  | "course_cards"
  | "quick_chart";

export interface PhaseChartItem {
  label: string;
  value?: number;
  wins?: number;
  draws?: number;
  losses?: number;
}

export interface PhaseChartWidgetSpec {
  type: "phase_chart";
  title: string;
  subtitle?: string;
  metric: "accuracy" | "wdl";
  items: PhaseChartItem[];
}

export interface OpeningTableRow {
  eco: string;
  name: string;
  color: "w" | "b";
  games: number;
  winRate: number;
  wins?: number;
  draws?: number;
  losses?: number;
  avgEvalPawns?: number;
}

export interface OpeningsTableWidgetSpec {
  type: "openings_table";
  title: string;
  subtitle?: string;
  rows: OpeningTableRow[];
}

export interface StudyChecklistItem {
  id: string;
  day: string;
  title: string;
  focus?: string;
  minutes?: number;
}

export interface StudyChecklistWidgetSpec {
  type: "study_checklist";
  id: string;
  title: string;
  subtitle?: string;
  items: StudyChecklistItem[];
}

export type CoursePlatformName =
  | "Chessable"
  | "YouTube"
  | "Lichess"
  | "Udemy"
  | "Chess.com";

export interface CourseCardItem {
  title: string;
  platform: CoursePlatformName;
  language: string;
  pricing: "free" | "paid";
  url: string;
  reason: string;
}

export interface CourseCardsWidgetSpec {
  type: "course_cards";
  title: string;
  subtitle?: string;
  items: CourseCardItem[];
}

export interface QuickChartItem {
  label: string;
  value: number;
}

export interface QuickChartWidgetSpec {
  type: "quick_chart";
  chartType: "bar" | "pie";
  title: string;
  subtitle?: string;
  unit?: string;
  items: QuickChartItem[];
}

export type CoachWidgetSpec =
  | PhaseChartWidgetSpec
  | OpeningsTableWidgetSpec
  | StudyChecklistWidgetSpec
  | CourseCardsWidgetSpec
  | QuickChartWidgetSpec;

export type CoachMessageSegment =
  | { kind: "markdown"; text: string }
  | { kind: "widget"; widget: CoachWidgetSpec; rawKey: string }
  | { kind: "widget_pending" };

export interface SlashCommandDef {
  id: "weakness" | "plan" | "openings" | "course";
  command: string;
  labelKey:
    | "coach2.slash.weakness.label"
    | "coach2.slash.plan.label"
    | "coach2.slash.openings.label"
    | "coach2.slash.course.label";
  descKey:
    | "coach2.slash.weakness.desc"
    | "coach2.slash.plan.desc"
    | "coach2.slash.openings.desc"
    | "coach2.slash.course.desc";
  promptKey:
    | "coach2.prompt.weaknesses"
    | "coach2.prompt.plan"
    | "coach2.prompt.openings"
    | "coach2.prompt.course";
}

export const SLASH_COMMANDS: SlashCommandDef[] = [
  {
    id: "weakness",
    command: "/weakness",
    labelKey: "coach2.slash.weakness.label",
    descKey: "coach2.slash.weakness.desc",
    promptKey: "coach2.prompt.weaknesses",
  },
  {
    id: "plan",
    command: "/plan",
    labelKey: "coach2.slash.plan.label",
    descKey: "coach2.slash.plan.desc",
    promptKey: "coach2.prompt.plan",
  },
  {
    id: "openings",
    command: "/openings",
    labelKey: "coach2.slash.openings.label",
    descKey: "coach2.slash.openings.desc",
    promptKey: "coach2.prompt.openings",
  },
  {
    id: "course",
    command: "/course",
    labelKey: "coach2.slash.course.label",
    descKey: "coach2.slash.course.desc",
    promptKey: "coach2.prompt.course",
  },
];

export function getMatchingSlashCommands(input: string): SlashCommandDef[] {
  if (!input.startsWith("/")) return [];
  if (/\s/.test(input)) return [];
  const q = input.toLowerCase();
  if (q === "/") return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter((cmd) => cmd.command.toLowerCase().startsWith(q));
}

export const COACH_CHECKLIST_STORAGE_KEY = "mirqab_coach_checklist_v1";
const MAX_CHECKLIST_KEYS = 120;

export function getChecklistItemStorageKey(widgetId: string, itemId: string): string {
  const safeWidget = widgetId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36) || "plan";
  const safeItem = itemId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36) || "item";
  return `${safeWidget}:${safeItem}`.slice(0, 80);
}

export function sanitizeChecklistMap(
  raw: unknown
): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, boolean> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_CHECKLIST_KEYS) break;
    const key = k.trim();
    if (!key || key.length > 80) continue;
    if (typeof v !== "boolean") continue;
    result[key] = v;
    count += 1;
  }
  return result;
}

export function readLocalCoachChecklists(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COACH_CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeChecklistMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLocalCoachChecklists(map: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    const bounded = sanitizeChecklistMap(map);
    window.localStorage.setItem(
      COACH_CHECKLIST_STORAGE_KEY,
      JSON.stringify(bounded)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function mergeLocalAndSessionChecklists(
  localMap: Record<string, boolean>,
  sessionMap?: Record<string, boolean>
): Record<string, boolean> {
  return sanitizeChecklistMap({
    ...localMap,
    ...(sessionMap ?? {}),
  });
}

function asTrimmedString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

function normalizeSlug(value: string, fallback: string, maxLen = 36): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen);
  return slug || fallback;
}

export function sanitizeSafeExternalUrl(raw?: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

function normalizePlatform(raw: unknown): CoursePlatformName | null {
  const str = asTrimmedString(raw, 40);
  if (!str) return null;
  const lower = str.toLowerCase();
  if (lower.includes("chessable")) return "Chessable";
  if (lower.includes("youtube")) return "YouTube";
  if (lower.includes("lichess")) return "Lichess";
  if (lower.includes("udemy")) return "Udemy";
  if (lower.includes("chess.com") || lower.includes("chesscom")) return "Chess.com";
  return null;
}

export function validateAndNormalizeWidget(raw: unknown): CoachWidgetSpec | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type;

  if (type === "phase_chart") {
    const title = asTrimmedString(obj.title, 120);
    if (!title || !Array.isArray(obj.items)) return null;
    const subtitle = asTrimmedString(obj.subtitle, 160) ?? undefined;
    const metric: "accuracy" | "wdl" = obj.metric === "wdl" ? "wdl" : "accuracy";

    const items: PhaseChartItem[] = [];
    for (const entry of obj.items.slice(0, 6)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const label = asTrimmedString(e.label, 48);
      if (!label) continue;
      if (metric === "wdl") {
        const wins = Math.max(0, Math.round(asFiniteNumber(e.wins) ?? 0));
        const draws = Math.max(0, Math.round(asFiniteNumber(e.draws) ?? 0));
        const losses = Math.max(0, Math.round(asFiniteNumber(e.losses) ?? 0));
        if (wins + draws + losses <= 0) continue;
        items.push({ label, wins, draws, losses });
      } else {
        const val = asFiniteNumber(e.value);
        if (val === null) continue;
        items.push({ label, value: clamp(Math.round(val * 10) / 10, 0, 100) });
      }
    }
    if (items.length === 0) return null;
    return { type: "phase_chart", title, subtitle, metric, items };
  }

  if (type === "openings_table") {
    const title = asTrimmedString(obj.title, 120);
    if (!title || !Array.isArray(obj.rows)) return null;
    const subtitle = asTrimmedString(obj.subtitle, 160) ?? undefined;

    const rows: OpeningTableRow[] = [];
    for (const entry of obj.rows.slice(0, 8)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const eco = (asTrimmedString(e.eco, 8) ?? "—").toUpperCase();
      const name = asTrimmedString(e.name, 90);
      if (!name) continue;
      const colorRaw = asTrimmedString(e.color, 10)?.toLowerCase() ?? "w";
      const color: "w" | "b" = colorRaw.startsWith("b") ? "b" : "w";
      const gamesRaw = asFiniteNumber(e.games);
      const winRateRaw = asFiniteNumber(e.winRate);
      if (gamesRaw === null || winRateRaw === null) continue;
      const games = Math.max(0, Math.round(gamesRaw));
      const winRate = clamp(Math.round(winRateRaw), 0, 100);
      const wins = asFiniteNumber(e.wins);
      const draws = asFiniteNumber(e.draws);
      const losses = asFiniteNumber(e.losses);
      const avgEval = asFiniteNumber(e.avgEvalPawns);

      rows.push({
        eco,
        name,
        color,
        games,
        winRate,
        wins: wins !== null ? Math.max(0, Math.round(wins)) : undefined,
        draws: draws !== null ? Math.max(0, Math.round(draws)) : undefined,
        losses: losses !== null ? Math.max(0, Math.round(losses)) : undefined,
        avgEvalPawns:
          avgEval !== null ? Math.round(clamp(avgEval, -15, 15) * 10) / 10 : undefined,
      });
    }
    if (rows.length === 0) return null;
    return { type: "openings_table", title, subtitle, rows };
  }

  if (type === "study_checklist") {
    const title = asTrimmedString(obj.title, 120);
    if (!title || !Array.isArray(obj.items)) return null;
    const subtitle = asTrimmedString(obj.subtitle, 160) ?? undefined;
    const rawId = asTrimmedString(obj.id, 40) ?? title;
    const id = normalizeSlug(rawId, "plan-7d");

    const items: StudyChecklistItem[] = [];
    const seenIds = new Set<string>();
    for (let i = 0; i < Math.min(obj.items.length, 14); i++) {
      const entry = obj.items[i];
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const itemTitle = asTrimmedString(e.title, 140);
      if (!itemTitle) continue;
      const day = asTrimmedString(e.day, 24) ?? `D${i + 1}`;
      const rawItemId = asTrimmedString(e.id, 40) ?? `d${i + 1}`;
      let itemId = normalizeSlug(rawItemId, `d${i + 1}`);
      if (seenIds.has(itemId)) {
        itemId = `${itemId.slice(0, 30)}-${i + 1}`;
      }
      seenIds.add(itemId);
      const focus = asTrimmedString(e.focus, 140) ?? undefined;
      const minNum = asFiniteNumber(e.minutes);
      const minutes =
        minNum !== null ? clamp(Math.round(minNum), 5, 240) : undefined;

      items.push({ id: itemId, day, title: itemTitle, focus, minutes });
    }
    if (items.length === 0) return null;
    return { type: "study_checklist", id, title, subtitle, items };
  }

  if (type === "course_cards") {
    const title = asTrimmedString(obj.title, 120);
    if (!title || !Array.isArray(obj.items)) return null;
    const subtitle = asTrimmedString(obj.subtitle, 160) ?? undefined;

    const items: CourseCardItem[] = [];
    for (const entry of obj.items.slice(0, 6)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const itemTitle = asTrimmedString(e.title, 140);
      const platform = normalizePlatform(e.platform);
      const safeUrl = sanitizeSafeExternalUrl(e.url);
      if (!itemTitle || !platform || !safeUrl) continue;
      const language = (asTrimmedString(e.language, 16) ?? "en").toLowerCase();
      const pricingRaw = asTrimmedString(e.pricing, 16)?.toLowerCase() ?? "free";
      const pricing: "free" | "paid" = pricingRaw.includes("paid") ? "paid" : "free";
      const reason = asTrimmedString(e.reason, 220) ?? "";

      items.push({
        title: itemTitle,
        platform,
        language,
        pricing,
        url: safeUrl,
        reason,
      });
    }
    if (items.length === 0) return null;
    return { type: "course_cards", title, subtitle, items };
  }

  if (type === "quick_chart") {
    const title = asTrimmedString(obj.title, 120);
    if (!title || !Array.isArray(obj.items)) return null;
    const subtitle = asTrimmedString(obj.subtitle, 160) ?? undefined;
    const unit = asTrimmedString(obj.unit, 16) ?? undefined;
    const chartType: "bar" | "pie" = obj.chartType === "pie" ? "pie" : "bar";

    const items: QuickChartItem[] = [];
    for (const entry of obj.items.slice(0, 8)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const label = asTrimmedString(e.label, 48);
      const value = asFiniteNumber(e.value);
      if (!label || value === null) continue;
      items.push({ label, value: Math.round(value * 10) / 10 });
    }
    if (items.length === 0) return null;
    return { type: "quick_chart", chartType, title, subtitle, unit, items };
  }

  return null;
}

const FENCE_TOKEN = "```mirqab-widget";
const COMPLETE_WIDGET_FENCE_RE = /```mirqab-widget[ \t]*\r?\n([\s\S]*?)```/gi;
const UNCLOSED_WIDGET_FENCE_RE = /```mirqab-widget[\s\S]*$/i;

function stripPartialTrailingFencePrefix(text: string): {
  cleaned: string;
  hasPending: boolean;
} {
  const lastBackticks = text.lastIndexOf("```");
  if (lastBackticks === -1) return { cleaned: text, hasPending: false };

  const tail = text.slice(lastBackticks);
  if (tail.includes("\n")) return { cleaned: text, hasPending: false };

  const lowerTail = tail.toLowerCase();
  if (
    lowerTail.length >= 3 &&
    lowerTail.length <= FENCE_TOKEN.length &&
    FENCE_TOKEN.startsWith(lowerTail)
  ) {
    return { cleaned: text.slice(0, lastBackticks), hasPending: true };
  }
  return { cleaned: text, hasPending: false };
}

/**
 * Strips unclosed widget fences and follow-up markers when persisting a
 * stopped/aborted partial stream into chat history.
 */
export function stripPendingWidgetFencesForSave(rawText: string): string {
  if (!rawText) return "";
  let cleaned = stripFollowUpMarkerForDisplay(rawText);
  cleaned = cleaned.replace(UNCLOSED_WIDGET_FENCE_RE, "");
  const tailResult = stripPartialTrailingFencePrefix(cleaned);
  return tailResult.cleaned.trim();
}

/**
 * Splits a coach message into safe markdown chunks, validated inline widgets,
 * and pending skeleton placeholders (so raw JSON fences never flash while streaming).
 */
export function parseMessageWithWidgets(
  rawText: string,
  isStreaming = false
): CoachMessageSegment[] {
  if (!rawText) return [];
  const stripped = stripFollowUpMarkerForDisplay(rawText);
  if (!stripped) return [];

  const segments: CoachMessageSegment[] = [];
  let cursor = 0;
  let widgetIdx = 0;
  COMPLETE_WIDGET_FENCE_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = COMPLETE_WIDGET_FENCE_RE.exec(stripped)) !== null) {
    const before = stripped.slice(cursor, match.index);
    if (before.trim()) {
      segments.push({ kind: "markdown", text: before.trim() });
    }

    const jsonBody = (match[1] ?? "").trim();
    try {
      const parsed = JSON.parse(jsonBody) as unknown;
      const widget = validateAndNormalizeWidget(parsed);
      if (widget) {
        segments.push({
          kind: "widget",
          widget,
          rawKey: `${widget.type}-${widgetIdx}`,
        });
      }
    } catch {
      // Silently ignore malformed closed JSON blocks rather than dumping raw JSON
    }
    widgetIdx += 1;
    cursor = match.index + match[0].length;
  }

  let remainder = stripped.slice(cursor);

  const unclosedMatch = UNCLOSED_WIDGET_FENCE_RE.exec(remainder);
  if (unclosedMatch) {
    const beforeUnclosed = remainder.slice(0, unclosedMatch.index);
    if (beforeUnclosed.trim()) {
      segments.push({ kind: "markdown", text: beforeUnclosed.trim() });
    }
    if (isStreaming) {
      segments.push({ kind: "widget_pending" });
    }
    return segments;
  }

  if (isStreaming) {
    const tail = stripPartialTrailingFencePrefix(remainder);
    remainder = tail.cleaned;
    if (remainder.trim()) {
      segments.push({ kind: "markdown", text: remainder.trim() });
    }
    if (tail.hasPending) {
      segments.push({ kind: "widget_pending" });
    }
    return segments;
  }

  if (remainder.trim()) {
    segments.push({ kind: "markdown", text: remainder.trim() });
  }
  return segments;
}

/**
 * Strips raw mirqab-widget JSON fences and follow-up comments from historical
 * assistant turns before sending them back to /api/coach/chat so payloads stay
 * compact and well under validation limits.
 */
export function stripWidgetsAndCompactTextForApi(
  rawText: string,
  maxLen = 2500
): string {
  if (typeof rawText !== "string") return "";
  const hadWidgetFence = /```mirqab-widget/i.test(rawText);
  let cleaned = stripFollowUpMarkerForDisplay(rawText);
  cleaned = cleaned.replace(COMPLETE_WIDGET_FENCE_RE, "\n");
  cleaned = cleaned.replace(UNCLOSED_WIDGET_FENCE_RE, "");
  cleaned = stripPartialTrailingFencePrefix(cleaned).cleaned;
  cleaned = cleaned
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) {
    return hadWidgetFence ? "[Interactive visual summary shown]" : "";
  }
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

export function buildCompactCoachChatPayloadHistory(
  messages: Array<{ role: "user" | "assistant"; text: string }>,
  maxCount = 12,
  maxPerMessage = 2500
): Array<{ role: "user" | "assistant"; text: string }> {
  if (!Array.isArray(messages) || messages.length === 0) return [];
  const compact: Array<{ role: "user" | "assistant"; text: string }> = [];
  for (const msg of messages.slice(-maxCount)) {
    if (!msg || (msg.role !== "user" && msg.role !== "assistant")) continue;
    const text =
      msg.role === "assistant"
        ? stripWidgetsAndCompactTextForApi(msg.text, maxPerMessage)
        : String(msg.text || "").trim().slice(0, maxPerMessage);
    if (!text) continue;
    compact.push({ role: msg.role, text });
  }
  return compact;
}

/**
 * Strips raw multi-kilobyte PGNs and bounds array lengths from CoachPlayerProfile
 * before attaching it to /api/coach/chat requests.
 */
export function buildCompactCoachProfileForChat(
  profile: CoachPlayerProfile | null | undefined
): CoachPlayerProfile | null {
  if (!profile) return null;
  return {
    id: "latest",
    sourcePlatform: profile.sourcePlatform,
    lichessUsername: profile.lichessUsername
      ? profile.lichessUsername.slice(0, 32)
      : null,
    chessComUsername: profile.chessComUsername
      ? profile.chessComUsername.slice(0, 32)
      : null,
    targetGamesCount: profile.targetGamesCount,
    totalGamesAnalyzed: profile.totalGamesAnalyzed,
    overallRecord: {
      wins: profile.overallRecord.wins,
      draws: profile.overallRecord.draws,
      losses: profile.overallRecord.losses,
      winRatePct: profile.overallRecord.winRatePct,
    },
    avgGameLengthMoves: profile.avgGameLengthMoves,
    earlyLossesBeforeMove15: profile.earlyLossesBeforeMove15,
    timeTroubleBlunders: profile.timeTroubleBlunders,
    phaseAccuracy: {
      opening: profile.phaseAccuracy.opening,
      middlegame: profile.phaseAccuracy.middlegame,
      endgame: profile.phaseAccuracy.endgame,
    },
    weakestOpenings: (profile.weakestOpenings || []).slice(0, 10).map((o) => ({
      eco: String(o.eco || "").slice(0, 16),
      openingName: String(o.openingName || "").slice(0, 160),
      color: o.color,
      gamesCount: o.gamesCount,
      wins: o.wins,
      draws: o.draws,
      losses: o.losses,
      winRatePct: o.winRatePct,
      avgEvalAfter12Cp: o.avgEvalAfter12Cp,
      earlyLossesCount: o.earlyLossesCount,
    })),
    topMistakePatterns: (profile.topMistakePatterns || []).slice(0, 10).map((p) => ({
      patternKey: p.patternKey,
      count: p.count,
      avgCpLoss: p.avgCpLoss,
      sampleMoves: (p.sampleMoves || [])
        .slice(0, 12)
        .map((m) => String(m || "").slice(0, 24)),
    })),
    worstSampleGames: (profile.worstSampleGames || []).slice(0, 8).map((g) => ({
      id: String(g.id || "").slice(0, 128),
      platform: g.platform,
      url: String(g.url || "").slice(0, 400),
      pgn: "",
      openingName: String(g.openingName || "").slice(0, 160),
      eco: String(g.eco || "").slice(0, 16),
      userColor: g.userColor,
      userOutcome: g.userOutcome,
      playedAt: String(g.playedAt || "").slice(0, 64),
      worstBlunderMove: String(g.worstBlunderMove || "").slice(0, 48),
      ...(typeof g.worstBlunderPly === "number"
        ? { worstBlunderPly: g.worstBlunderPly }
        : {}),
      worstCpLoss: g.worstCpLoss,
      reasonTag: g.reasonTag,
    })),
    analyzedAt: String(profile.analyzedAt || "").slice(0, 64),
  };
}

export function deriveCoachThreadTitle(
  firstUserMessage: string,
  fallbackTitle = "New chat"
): string {
  const clean = String(firstUserMessage || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return fallbackTitle;
  if (clean.length <= 56) return clean;
  return `${clean.slice(0, 53).trimEnd()}...`;
}
