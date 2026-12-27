import { describe, expect, it } from "vitest";
import {
  getChecklistItemStorageKey,
  getMatchingSlashCommands,
  parseMessageWithWidgets,
  sanitizeChecklistMap,
  sanitizeSafeExternalUrl,
  stripPendingWidgetFencesForSave,
  validateAndNormalizeWidget,
} from "./coachWidgetUtils";

describe("coachWidgetUtils", () => {
  describe("sanitizeSafeExternalUrl", () => {
    it("allows valid https and http URLs", () => {
      expect(sanitizeSafeExternalUrl("https://www.chessable.com/course/123")).toBe(
        "https://www.chessable.com/course/123"
      );
      expect(sanitizeSafeExternalUrl("http://lichess.org/study/abc")).toBe(
        "http://lichess.org/study/abc"
      );
    });

    it("blocks javascript:, data:, and malformed URLs", () => {
      expect(sanitizeSafeExternalUrl("javascript:alert(1)")).toBeUndefined();
      expect(sanitizeSafeExternalUrl("data:text/html,<script>x</script>")).toBeUndefined();
      expect(sanitizeSafeExternalUrl("ftp://example.com/file")).toBeUndefined();
      expect(sanitizeSafeExternalUrl("not-a-url")).toBeUndefined();
      expect(sanitizeSafeExternalUrl("")).toBeUndefined();
    });
  });

  describe("validateAndNormalizeWidget", () => {
    it("validates phase_chart (accuracy and wdl)", () => {
      const acc = validateAndNormalizeWidget({
        type: "phase_chart",
        title: "Phase Accuracy",
        metric: "accuracy",
        items: [
          { label: "Opening", value: 120 },
          { label: "Middlegame", value: 68.4 },
          { label: "Endgame", value: -5 },
        ],
      });
      expect(acc).toEqual({
        type: "phase_chart",
        title: "Phase Accuracy",
        subtitle: undefined,
        metric: "accuracy",
        items: [
          { label: "Opening", value: 100 },
          { label: "Middlegame", value: 68.4 },
          { label: "Endgame", value: 0 },
        ],
      });

      const wdl = validateAndNormalizeWidget({
        type: "phase_chart",
        title: "Phase W/D/L",
        metric: "wdl",
        items: [{ label: "Endgame", wins: 4, draws: 2, losses: 5 }],
      });
      expect(wdl?.type).toBe("phase_chart");
      if (wdl?.type === "phase_chart") {
        expect(wdl.metric).toBe("wdl");
        expect(wdl.items[0]).toEqual({ label: "Endgame", wins: 4, draws: 2, losses: 5 });
      }
    });

    it("validates openings_table", () => {
      const widget = validateAndNormalizeWidget({
        type: "openings_table",
        title: "Weakest Openings",
        rows: [
          { eco: "b90", name: "Sicilian Najdorf", color: "black", games: 10, winRate: 30 },
        ],
      });
      expect(widget).toEqual({
        type: "openings_table",
        title: "Weakest Openings",
        subtitle: undefined,
        rows: [
          {
            eco: "B90",
            name: "Sicilian Najdorf",
            color: "b",
            games: 10,
            winRate: 30,
            wins: undefined,
            draws: undefined,
            losses: undefined,
            avgEvalPawns: undefined,
          },
        ],
      });
    });

    it("validates study_checklist and deduplicates item IDs", () => {
      const widget = validateAndNormalizeWidget({
        type: "study_checklist",
        id: "Week Plan!",
        title: "7-Day Plan",
        items: [
          { id: "d1", day: "Day 1", title: "Review Italian", minutes: 20 },
          { id: "d1", day: "Day 2", title: "Tactics forks", minutes: 15 },
        ],
      });
      expect(widget?.type).toBe("study_checklist");
      if (widget?.type === "study_checklist") {
        expect(widget.id).toBe("week-plan");
        expect(widget.items[0].id).toBe("d1");
        expect(widget.items[1].id).toBe("d1-2");
      }
    });

    it("validates course_cards and strips unsafe URLs", () => {
      const widget = validateAndNormalizeWidget({
        type: "course_cards",
        title: "Recommended Courses",
        items: [
          {
            title: "Safe Course",
            platform: "Chessable",
            language: "en",
            pricing: "free",
            url: "https://www.chessable.com/short-sweet",
            reason: "Solid Italian intro",
          },
          {
            title: "Unsafe Course",
            platform: "YouTube",
            language: "en",
            pricing: "free",
            url: "javascript:alert(1)",
            reason: "Should be dropped",
          },
        ],
      });
      expect(widget?.type).toBe("course_cards");
      if (widget?.type === "course_cards") {
        expect(widget.items).toHaveLength(1);
        expect(widget.items[0].url).toBe("https://www.chessable.com/short-sweet");
      }
    });

    it("validates quick_chart (bar and pie)", () => {
      const widget = validateAndNormalizeWidget({
        type: "quick_chart",
        chartType: "pie",
        title: "Blunder Causes",
        unit: "%",
        items: [
          { label: "Hanging pieces", value: 45 },
          { label: "Time trouble", value: 30 },
        ],
      });
      expect(widget).toEqual({
        type: "quick_chart",
        chartType: "pie",
        title: "Blunder Causes",
        subtitle: undefined,
        unit: "%",
        items: [
          { label: "Hanging pieces", value: 45 },
          { label: "Time trouble", value: 30 },
        ],
      });
    });
  });

  describe("parseMessageWithWidgets", () => {
    it("splits markdown and valid fenced widget blocks and strips FOLLOWUPS", () => {
      const raw = [
        "Here is your breakdown:",
        "",
        "```mirqab-widget",
        JSON.stringify({
          type: "phase_chart",
          title: "Accuracy by Phase",
          metric: "accuracy",
          items: [{ label: "Opening", value: 76 }],
        }),
        "```",
        "",
        "Focus on endgames next.",
        '<!--FOLLOWUPS:["Drill rooks","Italian traps"]-->',
      ].join("\n");

      const segments = parseMessageWithWidgets(raw, false);
      expect(segments).toHaveLength(3);
      expect(segments[0]).toEqual({ kind: "markdown", text: "Here is your breakdown:" });
      expect(segments[1].kind).toBe("widget");
      expect(segments[2]).toEqual({ kind: "markdown", text: "Focus on endgames next." });
    });

    it("shows widget_pending skeleton for unclosed or partial streaming fences", () => {
      const unclosed =
        'Analysis first:\n```mirqab-widget\n{"type":"phase_chart","title":"Acc';
      const segs1 = parseMessageWithWidgets(unclosed, true);
      expect(segs1).toEqual([
        { kind: "markdown", text: "Analysis first:" },
        { kind: "widget_pending" },
      ]);

      const partialPrefix = "Analysis first:\n```mirq";
      const segs2 = parseMessageWithWidgets(partialPrefix, true);
      expect(segs2).toEqual([
        { kind: "markdown", text: "Analysis first:" },
        { kind: "widget_pending" },
      ]);
    });

    it("silently drops malformed closed JSON blocks without dumping raw JSON", () => {
      const broken = "Intro.\n```mirqab-widget\n{broken json\n```\nOutro.";
      const segments = parseMessageWithWidgets(broken, false);
      expect(segments).toEqual([
        { kind: "markdown", text: "Intro." },
        { kind: "markdown", text: "Outro." },
      ]);
    });

    it("strips unclosed widget fences when saving a stopped partial reply", () => {
      const stopped =
        'Useful tip here.\n```mirqab-widget\n{"type":"study_checklist","ti';
      expect(stripPendingWidgetFencesForSave(stopped)).toBe("Useful tip here.");
    });
  });

  describe("slash commands & checklist helpers", () => {
    it("filters slash commands accurately", () => {
      expect(getMatchingSlashCommands("/")).toHaveLength(4);
      expect(getMatchingSlashCommands("/pl").map((c) => c.command)).toEqual(["/plan"]);
      expect(getMatchingSlashCommands("/PLAN").map((c) => c.command)).toEqual(["/plan"]);
      expect(getMatchingSlashCommands("hello")).toEqual([]);
      expect(getMatchingSlashCommands("/plan details")).toEqual([]);
    });

    it("sanitizes checklist maps and keys within Firestore bounds", () => {
      const key = getChecklistItemStorageKey("Plan 7D", "Day 1!");
      expect(key).toBe("plan-7d:day-1");
      const map = sanitizeChecklistMap({
        [key]: true,
        invalidVal: "yes",
        [""]: true,
        "ok:2": false,
      });
      expect(map).toEqual({
        [key]: true,
        "ok:2": false,
      });
    });
  });
});
