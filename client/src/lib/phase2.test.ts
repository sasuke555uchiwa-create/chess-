import { describe, expect, it } from "vitest";
import type {
  CoachChatSession,
  CoachPlayerProfile,
  ExternalLinkedGame,
} from "@shared/chess";
import { Chess } from "chess.js";
import {
  extractPlyClocksFromPgn,
  finalizeCoachProfile,
  isCheckEvasionOrProphylacticKingMove,
  mergeLocalAndCloudCoachThreads,
  scanBulkGamesStatistically,
} from "./bulkGameProfiler";
import {
  sanitizeCoachChatForCloud,
  sanitizeCoachProfileForCloud,
  sanitizeCoachThreadId,
} from "./cloudSync";
import {
  escapePgnHeaderValue,
  parseLichessNdjsonGames,
} from "./externalChessApi";
import {
  findCitedSampleGames,
  formatCpAsPawns,
  resolveSampleBlunderPreview,
  splitBidiChessSegments,
  stripFollowUpMarkerForDisplay,
} from "../components/coach/coachMarkdownUtils";
import {
  buildCoachChatSystemInstruction,
  buildCoachInteractionInput,
  buildContextualFollowUps,
  extractUrlCitationsFromSteps,
  parseCoachFollowUpsFromText,
} from "../../../server/coachChatHelper";

function makeLinkedGame(
  overrides: Partial<ExternalLinkedGame> & { id: string }
): ExternalLinkedGame {
  return {
    platform: "lichess",
    url: `https://lichess.org/${overrides.id}`,
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 12. Nbd2 Nc6 0-1",
    whiteName: "tester",
    whiteRating: 1500,
    blackName: "opponent",
    blackRating: 1520,
    userColor: "w",
    userOutcome: "loss",
    resultLabel: "0-1",
    timeControl: "blitz",
    openingName: "Ruy Lopez",
    eco: "C84",
    playedAt: "2026-06-01T12:00:00Z",
    rated: true,
    ...overrides,
  };
}

describe("bulkGameProfiler helpers", () => {
  it("extracts [%clk] annotations sequentially in seconds", () => {
    const pgn = `
[Event "Blitz"]
1. e4 {[%clk 0:03:00]} e5 {[%clk 0:02:58]} 2. Nf3 {[%clk 0:02:55]} Nc6 {[%clk 0:00:14]}
`;
    const clocks = extractPlyClocksFromPgn(pgn);
    expect(clocks).toEqual([180, 178, 175, 14]);
  });

  it("scans bulk games accurately for W/D/L, early losses (<15 moves), and opening buckets", async () => {
    const shortLossPgn =
      "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0"; // 7 plies => 4 full moves
    const timeTroublePgn = [
      "1. e4 {[%clk 0:03:00]} c5 {[%clk 0:03:00]}",
      "2. Nf3 {[%clk 0:02:58]} d6 {[%clk 0:02:58]}",
      "3. d4 {[%clk 0:02:54]} cxd4 {[%clk 0:02:54]}",
      "4. Nxd4 {[%clk 0:02:50]} Nf6 {[%clk 0:02:50]}",
      "5. Nc3 {[%clk 0:02:45]} a6 {[%clk 0:02:45]}",
      "6. Be3 {[%clk 0:02:40]} e5 {[%clk 0:02:40]}",
      "7. Nb3 {[%clk 0:02:35]} Be6 {[%clk 0:02:35]}",
      "8. f3 {[%clk 0:02:30]} Be7 {[%clk 0:02:30]}",
      "9. Qd2 {[%clk 0:02:20]} O-O {[%clk 0:02:20]}",
      "10. O-O-O {[%clk 0:02:10]} Nbd7 {[%clk 0:02:10]}",
      "11. g4 {[%clk 0:01:40]} b5 {[%clk 0:02:00]}",
      "12. g5 {[%clk 0:00:12]} b4 {[%clk 0:01:55]}",
      "13. Ne2 {[%clk 0:00:08]} Ne8 {[%clk 0:01:50]} 0-1",
    ].join(" ");

    const games: ExternalLinkedGame[] = [
      makeLinkedGame({
        id: "g1",
        userColor: "b",
        userOutcome: "loss",
        resultLabel: "1-0",
        eco: "C20",
        openingName: "King's Pawn Game",
        pgn: shortLossPgn,
      }),
      makeLinkedGame({
        id: "g2",
        userColor: "w",
        userOutcome: "loss",
        resultLabel: "0-1",
        eco: "B90",
        openingName: "Sicilian Najdorf",
        pgn: timeTroublePgn,
      }),
      makeLinkedGame({
        id: "g3",
        userColor: "w",
        userOutcome: "win",
        resultLabel: "1-0",
        eco: "B90",
        openingName: "Sicilian Najdorf",
      }),
    ];

    const summary = await scanBulkGamesStatistically(games);
    expect(summary.totalGamesAnalyzed).toBe(3);
    expect(summary.overallRecord).toEqual({
      wins: 1,
      draws: 0,
      losses: 2,
      winRatePct: 33,
    });
    expect(summary.earlyLossesBeforeMove15).toBe(2);
    expect(summary.timeTroubleBlunders).toBeGreaterThanOrEqual(1);
    expect(summary.openingBuckets.size).toBe(2);

    const profile = finalizeCoachProfile({
      sourcePlatform: "lichess",
      lichessUsername: "tester",
      chessComUsername: null,
      targetGamesCount: 100,
      scan: summary,
      phaseLosses: {
        opening: [80, 120],
        middlegame: [140],
        endgame: [60],
      },
    });

    expect(profile.id).toBe("latest");
    expect(profile.weakestOpenings.length).toBeLessThanOrEqual(5);
    expect(profile.phaseAccuracy.opening).toBeGreaterThanOrEqual(25);
    expect(profile.phaseAccuracy.opening).toBeLessThanOrEqual(98);
    expect(profile.worstSampleGames.length).toBeGreaterThanOrEqual(1);
    for (const sample of profile.worstSampleGames) {
      expect(sample.worstCpLoss).not.toBe(220);
      expect(sample.worstCpLoss).not.toBe(-220);
    }
  });

  it("recognizes check evasions and prophylactic corner king moves so Kf1/Ke8/Kh1 are not falsely flagged as -220 blunders", async () => {
    const checkPos = new Chess();
    checkPos.move("e4");
    checkPos.move("e5");
    checkPos.move("Bc4");
    checkPos.move("Nc6");
    checkPos.move("Qh5");
    checkPos.move("Nf6");
    checkPos.move("Qxf7+");
    // Black king is in check and plays Kxf7 / Ke7
    expect(isCheckEvasionOrProphylacticKingMove(checkPos.fen(), "Ke7")).toBe(
      true
    );

    const quietCorner = new Chess();
    quietCorner.move("e4");
    quietCorner.move("e5");
    expect(
      isCheckEvasionOrProphylacticKingMove(quietCorner.fen(), "Kf1")
    ).toBe(true);
    expect(
      isCheckEvasionOrProphylacticKingMove(quietCorner.fen(), "Kh1")
    ).toBe(true);

    // A short game with prophylactic Kf1 should NOT fabricate a 220cp blunder on Kf1
    const kingQuietGame = makeLinkedGame({
      id: "kingquiet",
      userColor: "w",
      userOutcome: "loss",
      resultLabel: "0-1",
      pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. Kf1 b5 6. Bb3 Be7 0-1",
    });
    const scan = await scanBulkGamesStatistically([kingQuietGame]);
    const finalized = finalizeCoachProfile({
      sourcePlatform: "lichess",
      lichessUsername: "tester",
      chessComUsername: null,
      targetGamesCount: 100,
      scan,
      phaseLosses: { opening: [], middlegame: [], endgame: [] },
    });
    const kf1Sample = finalized.worstSampleGames.find((g) => g.id === "kingquiet");
    expect(kf1Sample).toBeUndefined();
  });
});

describe("Firestore sanitizers for coachProfile and coachChat", () => {
  it("caps weakestOpenings to 5, topMistakePatterns to 5, worstSampleGames to 10, and truncates long PGNs", () => {
    const oversizedProfile: CoachPlayerProfile = {
      id: "latest",
      sourcePlatform: "both",
      lichessUsername: "tester_li",
      chessComUsername: "tester_cc",
      targetGamesCount: 500,
      totalGamesAnalyzed: 350,
      overallRecord: { wins: 180, draws: 20, losses: 150, winRatePct: 51 },
      avgGameLengthMoves: 32,
      earlyLossesBeforeMove15: 14,
      timeTroubleBlunders: 22,
      phaseAccuracy: { opening: 76, middlegame: 71, endgame: 64 },
      weakestOpenings: Array.from({ length: 8 }, (_, i) => ({
        eco: `B0${i}`,
        openingName: `Opening ${i}`,
        color: i % 2 === 0 ? "w" : "b",
        gamesCount: 10,
        wins: 2,
        draws: 1,
        losses: 7,
        winRatePct: 20,
        avgEvalAfter12Cp: -90,
        earlyLossesCount: 2,
      })),
      topMistakePatterns: Array.from({ length: 7 }, (_, i) => ({
        patternKey: "hanging_pieces",
        count: 10 + i,
        avgCpLoss: 180,
        sampleMoves: ["12.Nxe5", "14.Qd3", "18.Rb1", "21.Bf4", "24.Kg2", "30.a4"],
      })),
      worstSampleGames: Array.from({ length: 14 }, (_, i) => ({
        id: `sample-${i}`,
        platform: "lichess",
        url: `https://lichess.org/sample${i}`,
        pgn: "1. e4 e5 ".repeat(3000),
        openingName: "Sicilian",
        eco: "B20",
        userColor: "w",
        userOutcome: "loss",
        playedAt: "2026-06-01T10:00:00Z",
        worstBlunderMove: "14.Bg5",
        worstCpLoss: 350 - i * 10,
        reasonTag: "tactical_oversight",
      })),
      analyzedAt: "2026-06-02T10:00:00Z",
    };

    const clean = sanitizeCoachProfileForCloud(oversizedProfile);
    expect(clean.weakestOpenings).toHaveLength(5);
    expect(clean.topMistakePatterns).toHaveLength(5);
    expect(clean.topMistakePatterns[0].sampleMoves).toHaveLength(5);
    expect(clean.worstSampleGames).toHaveLength(10);
    expect(clean.worstSampleGames[0].pgn.length).toBeLessThanOrEqual(12000);
  });

  it("caps chat messages to 80, strips invalid citation URLs, and preserves followUps up to 3 items", () => {
    const rawChat: CoachChatSession = {
      id: "default",
      updatedAt: "2026-06-02T12:00:00Z",
      messages: Array.from({ length: 95 }, (_, i) => ({
        id: `m-${i}`,
        role: i % 2 === 0 ? "user" : "assistant",
        text: `Message #${i}`,
        createdAt: "2026-06-02T12:00:00Z",
        citations: [
          { title: "Valid", url: "https://lichess.org/study/abc" },
          { title: "Evil", url: "javascript:alert(1)" },
        ],
        followUps:
          i % 2 === 1
            ? ["Drill Italian", "7-day plan", "Review C50", "Extra 4th"]
            : undefined,
      })),
    };

    const clean = sanitizeCoachChatForCloud(rawChat);
    expect(clean.messages).toHaveLength(80);
    expect(clean.messages[0].id).toBe("m-15");
    expect(clean.messages[0].citations).toEqual([
      { title: "Valid", url: "https://lichess.org/study/abc" },
    ]);
    expect(clean.messages[0].followUps).toEqual([
      "Drill Italian",
      "7-day plan",
      "Review C50",
    ]);
  });

  it("sanitizes custom multi-thread chat metadata and merges local + cloud threads cleanly", () => {
    expect(sanitizeCoachThreadId("chat_abc123")).toBe("chat_abc123");
    expect(sanitizeCoachThreadId("bad/id with spaces")).toBe("default");

    const customThread = sanitizeCoachChatForCloud({
      id: "chat_abc123",
      title: "  Fix my Sicilian Defense  ",
      personaId: "hikaru_nakamura",
      createdAt: "2026-06-01T10:00:00Z",
      updatedAt: "2026-06-02T12:00:00Z",
      messages: [
        {
          id: "u1",
          role: "user",
          text: "Why do I lose in the Najdorf?",
          createdAt: "2026-06-02T12:00:00Z",
        },
      ],
    });
    expect(customThread.id).toBe("chat_abc123");
    expect(customThread.title).toBe("Fix my Sicilian Defense");
    expect(customThread.personaId).toBe("hikaru_nakamura");
    expect(customThread.createdAt).toBe("2026-06-01T10:00:00Z");

    const cloudThread: CoachChatSession = {
      id: "chat_cloud1",
      title: "Cloud Opening Plan",
      updatedAt: "2026-06-02T12:00:00Z",
      messages: [
        {
          id: "c1",
          role: "user",
          text: "Build a 7-day plan",
          createdAt: "2026-06-02T12:00:00Z",
        },
      ],
    };
    const emptyStarter: CoachChatSession = {
      id: "chat_empty_local",
      updatedAt: "2026-06-03T12:00:00Z",
      messages: [],
    };
    const unsyncedNonEmpty: CoachChatSession = {
      id: "chat_local_only",
      title: "Endgame Drill",
      updatedAt: "2026-06-03T09:00:00Z",
      messages: [
        {
          id: "l1",
          role: "user",
          text: "How do I play Lucena?",
          createdAt: "2026-06-03T09:00:00Z",
        },
      ],
    };

    const { merged, unsyncedLocal } = mergeLocalAndCloudCoachThreads(
      [cloudThread],
      [emptyStarter, unsyncedNonEmpty]
    );
    expect(merged.map((t) => t.id)).toEqual(["chat_local_only", "chat_cloud1"]);
    expect(unsyncedLocal.map((t) => t.id)).toEqual(["chat_local_only"]);
  });

  it("preserves existing cloud createdAt when pushing a newer local default thread", () => {
    const cloudDefault: CoachChatSession = {
      id: "default",
      createdAt: "2026-05-01T08:00:00Z",
      updatedAt: "2026-05-01T08:05:00Z",
      messages: [
        {
          id: "c1",
          role: "user",
          text: "Initial question",
          createdAt: "2026-05-01T08:00:00Z",
        },
      ],
    };
    const localDefault: CoachChatSession = {
      id: "default",
      createdAt: "2026-06-01T10:00:00Z",
      updatedAt: "2026-06-01T10:05:00Z",
      messages: [
        {
          id: "c1",
          role: "user",
          text: "Initial question",
          createdAt: "2026-05-01T08:00:00Z",
        },
        {
          id: "a1",
          role: "assistant",
          text: "Coach reply",
          createdAt: "2026-06-01T10:05:00Z",
        },
      ],
    };

    const { merged, unsyncedLocal } = mergeLocalAndCloudCoachThreads(
      [cloudDefault],
      [localDefault]
    );
    expect(merged[0]?.createdAt).toBe("2026-05-01T08:00:00Z");
    expect(unsyncedLocal[0]?.createdAt).toBe("2026-05-01T08:00:00Z");
  });
});

describe("server coachChatHelper", () => {
  it("builds system instruction with profile weaknesses, active language, and course filters", () => {
    const profile: CoachPlayerProfile = {
      id: "latest",
      sourcePlatform: "lichess",
      lichessUsername: "magnus_fan",
      chessComUsername: null,
      targetGamesCount: 200,
      totalGamesAnalyzed: 200,
      overallRecord: { wins: 95, draws: 15, losses: 90, winRatePct: 48 },
      avgGameLengthMoves: 31,
      earlyLossesBeforeMove15: 9,
      timeTroubleBlunders: 16,
      phaseAccuracy: { opening: 74, middlegame: 68, endgame: 62 },
      weakestOpenings: [
        {
          eco: "C50",
          openingName: "Italian Game",
          color: "b",
          gamesCount: 18,
          wins: 4,
          draws: 2,
          losses: 12,
          winRatePct: 22,
          avgEvalAfter12Cp: -135,
          earlyLossesCount: 3,
        },
      ],
      topMistakePatterns: [
        {
          patternKey: "hanging_pieces",
          count: 11,
          avgCpLoss: 240,
          sampleMoves: ["12...Nc6"],
        },
      ],
      worstSampleGames: [
        {
          id: "g99",
          platform: "lichess",
          url: "https://lichess.org/g99",
          pgn: "1. e4 e5 *",
          openingName: "Italian Game",
          eco: "C50",
          userColor: "b",
          userOutcome: "loss",
          playedAt: "2026-06-01T12:00:00Z",
          worstBlunderMove: "12...Nc6",
          worstCpLoss: 310,
          reasonTag: "hanging_pieces",
        },
      ],
      analyzedAt: "2026-06-02T12:00:00Z",
    };

    const sys = buildCoachChatSystemInstruction({
      profile,
      language: "ar",
      courseFilters: {
        language: "en",
        platform: "Chessable",
        budget: "free",
      },
    });

    expect(sys).toContain("magnus_fan");
    expect(sys).toContain("C50 Italian Game");
    expect(sys).toContain("hanging_pieces");
    expect(sys).toContain("https://lichess.org/g99");
    expect(sys).toContain("Chessable");
    expect(sys).toContain("العربية");
    expect(sys).toContain("-1.4 pawns");
    expect(sys).toContain("2.4 pawns");
    expect(sys).toContain("3.1 pawns");
    expect(sys).not.toContain("-135 cp");
    expect(sys).not.toContain("240 cp");
    expect(sys).not.toContain("310 cp");
  });

  it("formats interaction history turns and extracts deduplicated http/https url citations", () => {
    const turns = buildCoachInteractionInput(
      [
        { role: "user", text: "Hi coach" },
        { role: "assistant", text: "Let's review your Sicilian." },
      ],
      "Recommend a course"
    );
    expect(turns).toHaveLength(3);
    expect(turns[0].type).toBe("user_input");
    expect(turns[1].type).toBe("model_output");
    expect(turns[2].content[0].text).toBe("Recommend a course");

    const citations = extractUrlCitationsFromSteps([
      {
        type: "model_output",
        content: [
          {
            type: "text",
            annotations: [
              {
                type: "url_citation",
                title: "Lichess Study",
                url: "https://lichess.org/study/xyz",
              },
              {
                type: "url_citation",
                title: "Dup",
                url: "https://lichess.org/study/xyz",
              },
              {
                type: "url_citation",
                title: "Unsafe",
                url: "ftp://example.com/file",
              },
            ],
          },
        ],
      },
    ]);
    expect(citations).toEqual([
      { title: "Lichess Study", url: "https://lichess.org/study/xyz" },
    ]);
  });

  it("isolates chess moves, ECO codes, and negative pawn numbers for Arabic RTL BiDi and detects cited sample games", () => {
    const segments = splitBidiChessSegments(
      "في مباراة C50 كانت النقلة 12...Nc6 تقييمها -2.2، وأيضاً (-2.6) أفضل من 12. ...Nc6 أو O-O بعد e4."
    );
    const ltrTokens = segments.filter((s) => s.ltr).map((s) => s.text);
    expect(ltrTokens).toContain("C50");
    expect(ltrTokens).toContain("12...Nc6");
    expect(ltrTokens).toContain("-2.2");
    expect(ltrTokens).toContain("-2.6");
    expect(ltrTokens).toContain("12. ...Nc6");
    expect(ltrTokens).toContain("O-O");
    expect(ltrTokens).toContain("e4");

    expect(formatCpAsPawns(-220, true)).toBe("-2.2");
    expect(formatCpAsPawns(140, true)).toBe("+1.4");

    const samples: CoachPlayerProfile["worstSampleGames"] = [
      {
        id: "lichess:abc12345",
        platform: "lichess",
        url: "https://lichess.org/abc12345",
        pgn: "1. e4 e5 *",
        openingName: "Italian Game",
        eco: "C50",
        userColor: "b",
        userOutcome: "loss",
        playedAt: "2026-06-01T12:00:00Z",
        worstBlunderMove: "12...Nc6",
        worstBlunderPly: 24,
        worstCpLoss: 220,
        reasonTag: "tactical_oversight",
      },
    ];
    const citedByUrl = findCitedSampleGames(
      "Review https://lichess.org/abc12345 to fix your dark squares.",
      samples
    );
    expect(citedByUrl).toHaveLength(1);
    expect(citedByUrl[0].worstBlunderPly).toBe(24);
  });

  it("parses and strips <!--FOLLOWUPS:[...]--> markers, builds contextual fallbacks, and resolves sample blunder FEN", () => {
    const parsed = parseCoachFollowUpsFromText(
      `Focus on castle safety first.\n\n<!--FOLLOWUPS:["Practice C50 Italian", "Review blunder #1", "Build 7-day plan", "Ignored 4th"]-->`
    );
    expect(parsed.cleanText).toBe("Focus on castle safety first.");
    expect(parsed.followUps).toEqual([
      "Practice C50 Italian",
      "Review blunder #1",
      "Build 7-day plan",
    ]);

    expect(
      stripFollowUpMarkerForDisplay("Great plan!\n<!--FOLLOWUPS:[\"Half")
    ).toBe("Great plan!");
    expect(stripFollowUpMarkerForDisplay("Great plan!\n<!--")).toBe("Great plan!");

    const fallbackAr = buildContextualFollowUps({
      reply: "في الافتتاح C50 تكررت أخطاء حماية الملك.",
      userMessage: "ما هي نقاط ضعفي؟",
      language: "ar",
      profile: {
        id: "latest",
        sourcePlatform: "lichess",
        lichessUsername: "tester",
        chessComUsername: null,
        targetGamesCount: 100,
        totalGamesAnalyzed: 100,
        overallRecord: { wins: 48, draws: 4, losses: 48, winRatePct: 48 },
        avgGameLengthMoves: 28,
        earlyLossesBeforeMove15: 6,
        timeTroubleBlunders: 8,
        phaseAccuracy: { opening: 70, middlegame: 68, endgame: 65 },
        weakestOpenings: [
          {
            eco: "C50",
            openingName: "Italian Game",
            color: "b",
            gamesCount: 12,
            wins: 3,
            draws: 1,
            losses: 8,
            winRatePct: 25,
            avgEvalAfter12Cp: -120,
            earlyLossesCount: 2,
          },
        ],
        topMistakePatterns: [
          {
            patternKey: "king_safety",
            count: 5,
            avgCpLoss: 210,
            sampleMoves: ["9...Kf8"],
          },
        ],
        worstSampleGames: [],
        analyzedAt: "2026-06-02T12:00:00Z",
      },
    });
    expect(fallbackAr).toHaveLength(3);
    expect(fallbackAr[0]).toContain("C50");

    const samplePreview = resolveSampleBlunderPreview({
      id: "lichess:preview1",
      platform: "lichess",
      url: "https://lichess.org/preview1",
      pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 5. Nxf7 Qe7 0-1",
      openingName: "Italian Game",
      eco: "C50",
      userColor: "b",
      userOutcome: "loss",
      playedAt: "2026-06-01T12:00:00Z",
      worstBlunderMove: "4...Bc5",
      worstBlunderPly: 8,
      worstCpLoss: 320,
      reasonTag: "tactical_oversight",
    });
    expect(samplePreview).not.toBeNull();
    expect(samplePreview?.ply).toBe(8);
    expect(samplePreview?.playedSan).toBe("Bc5");
    expect(samplePreview?.playedFrom).toBe("f8");
    expect(samplePreview?.playedTo).toBe("c5");
    expect(samplePreview?.orientation).toBe("b");
    expect(samplePreview?.fenBefore.split(" ")[1]).toBe("b");
  });

  it("aligns extractPlyClocksFromPgn per mainline ply with nulls for missing clocks and skips variations", () => {
    const pgn =
      '[Event "Test"]\n\n1. e4 {[%clk 0:03:00]} e5 (1... c5 {[%clk 0:09:99]}) 2. Nf3 {[%clk 0:02:55]} Nc6 {[%clk 0:02:50]} 3. O-O 1-0';
    expect(extractPlyClocksFromPgn(pgn)).toEqual([180, null, 175, 170, null]);
  });

  it("returns null phaseAccuracy when a phase has no evaluated cpLoss samples and preserves null in cloud sanitization", async () => {
    const summary = await scanBulkGamesStatistically([
      makeLinkedGame({
        id: "only_opening",
        userOutcome: "win",
        pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0",
      }),
    ]);

    const profile = finalizeCoachProfile({
      sourcePlatform: "lichess",
      lichessUsername: "tester",
      chessComUsername: null,
      targetGamesCount: 100,
      scan: summary,
      phaseLosses: {
        opening: [40, 60],
        middlegame: [],
        endgame: [],
      },
    });

    expect(profile.phaseAccuracy.opening).not.toBeNull();
    expect(profile.phaseAccuracy.middlegame).toBeNull();
    expect(profile.phaseAccuracy.endgame).toBeNull();

    const sanitized = sanitizeCoachProfileForCloud(profile);
    expect(sanitized.phaseAccuracy.middlegame).toBeNull();
    expect(sanitized.phaseAccuracy.endgame).toBeNull();
  });

  it("escapes backslashes, quotes, and brackets in fallback Lichess PGN headers", () => {
    expect(escapePgnHeaderValue('Name "X"] \\test\nline2')).toBe(
      'Name \\"X\\" \\\\test line2'
    );

    const ndjson = JSON.stringify({
      id: "abc12345",
      variant: "standard",
      speed: "blitz",
      status: "resign",
      winner: "white",
      players: {
        white: { user: { name: 'Alice"] [Result "0-1' }, rating: 1500 },
        black: { user: { name: "Bob\\One" }, rating: 1500 },
      },
      opening: { eco: "C20", name: 'King "Pawn"] Opening' },
      moves: "e4 e5",
    });
    const parsed = parseLichessNdjsonGames(ndjson, "Bob\\One");
    expect(parsed).toHaveLength(1);
    expect(parsed[0].pgn).toContain('[White "Alice\\" [Result \\"0-1"]');
    expect(parsed[0].pgn).toContain('[Black "Bob\\\\One"]');
    expect(parsed[0].pgn).toContain('[Opening "King \\"Pawn\\" Opening"]');
  });
});

