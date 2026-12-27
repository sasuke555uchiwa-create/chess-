import { describe, expect, it } from "vitest";
import {
  buildCompactCoachChatPayloadHistory,
  buildCompactCoachProfileForChat,
  deriveCoachThreadTitle,
  getChecklistItemStorageKey,
  getMatchingSlashCommands,
  parseMessageWithWidgets,
  sanitizeChecklistMap,
  sanitizeSafeExternalUrl,
  stripPendingWidgetFencesForSave,
  stripWidgetsAndCompactTextForApi,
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

  describe("payload compaction and thread title helpers", () => {
    it("strips widget fences and follow-ups and caps assistant turns cleanly", () => {
      const raw = [
        "Focus on endgame rooks.",
        "",
        "```mirqab-widget",
        '{"type":"phase_chart","title":"Phase","metric":"accuracy","items":[{"label":"Opening","value":80}]}',
        "```",
        "",
        "Train 20 minutes daily.",
        '<!--FOLLOWUPS:["Endgame plan","Weakest opening"]-->',
      ].join("\n");

      const compacted = stripWidgetsAndCompactTextForApi(raw, 2500);
      expect(compacted).toBe("Focus on endgame rooks.\n\nTrain 20 minutes daily.");
      expect(compacted).not.toContain("mirqab-widget");
      expect(compacted).not.toContain("FOLLOWUPS");

      const widgetOnly = [
        "```mirqab-widget",
        '{"type":"phase_chart","title":"Phase","metric":"accuracy","items":[{"label":"Opening","value":80}]}',
        "```",
      ].join("\n");
      expect(stripWidgetsAndCompactTextForApi(widgetOnly, 2500)).toBe(
        "[Interactive visual summary shown]"
      );

      expect(stripWidgetsAndCompactTextForApi("a".repeat(200), 50).length).toBe(50);
    });

    it("compacts history to maxCount turns and strips raw PGNs from profile", () => {
      const turns = Array.from({ length: 16 }, (_, idx) => ({
        role: (idx % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
        text:
          idx % 2 === 0
            ? `User turn ${idx}`
            : `Reply ${idx}\n\`\`\`mirqab-widget\n{"type":"phase_chart"}\n\`\`\``,
      }));
      const compactHistory = buildCompactCoachChatPayloadHistory(turns, 12, 2500);
      expect(compactHistory).toHaveLength(12);
      expect(compactHistory[0].text).toBe("User turn 4");
      expect(compactHistory[1].text).toBe("Reply 5");

      expect(buildCompactCoachProfileForChat(null)).toBeNull();
      const compactedProfile = buildCompactCoachProfileForChat({
        id: "latest",
        sourcePlatform: "lichess",
        lichessUsername: "tester",
        chessComUsername: null,
        targetGamesCount: 100,
        totalGamesAnalyzed: 100,
        overallRecord: { wins: 50, draws: 10, losses: 40, winRatePct: 50 },
        avgGameLengthMoves: 30,
        earlyLossesBeforeMove15: 3,
        timeTroubleBlunders: 4,
        phaseAccuracy: { opening: 75, middlegame: 70, endgame: 65 },
        weakestOpenings: [],
        topMistakePatterns: [],
        worstSampleGames: Array.from({ length: 10 }, (_, idx) => ({
          id: `g-${idx}`,
          platform: "lichess",
          url: `https://lichess.org/g${idx}`,
          pgn: "1. e4 e5 ".repeat(500),
          openingName: "Italian",
          eco: "C50",
          userColor: "w",
          userOutcome: "loss",
          playedAt: "2026-06-01T12:00:00Z",
          worstBlunderMove: "12.Bg5",
          worstCpLoss: 250,
          reasonTag: "tactical_oversight",
        })),
        analyzedAt: "2026-06-02T12:00:00Z",
      });
      expect(compactedProfile?.worstSampleGames).toHaveLength(8);
      expect(compactedProfile?.worstSampleGames[0].pgn).toBe("");
    });

    it("derives concise thread titles with fallback and ellipsis", () => {
      expect(deriveCoachThreadTitle("   ", "New chat")).toBe("New chat");
      expect(deriveCoachThreadTitle("  Analyze   my Sicilian   errors ")).toBe(
        "Analyze my Sicilian errors"
      );
      const longTitle = deriveCoachThreadTitle("word ".repeat(20));
      expect(longTitle.length).toBeLessThanOrEqual(56);
      expect(longTitle.endsWith("...")).toBe(true);
    });
  });
});

