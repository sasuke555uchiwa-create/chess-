import { describe, expect, it } from "vitest";
import type { AnalyzedMove, GameReviewResult } from "@shared/chess";
import { extractTacticalMotifs } from "@shared/tacticalMotifs";
import {
  buildCloudPreferencesPayload,
  buildCoachRequestHeaders,
  dedupeConsecutiveUserMessages,
  filterAndSearchHistoryGames,
  hydrateCloudGameToReview,
  maskApiKeyPreview,
  mergeLocalAndCloudGames,
  normalizeGameDocId,
  parseCloudPreferences,
  sanitizeGeminiApiKey,
  serializeGameReviewForCloud,
} from "./cloudSync";
import {
  fetchChessComLinkedGames,
  sanitizeExternalUsername,
} from "./externalChessApi";
import { TRANSLATIONS } from "./i18n";
import {
  DEFAULT_PREFERENCES,
  MAX_BOARD_SIZE_PX,
  MIN_BOARD_SIZE_PX,
  sanitizeLinkedUsername,
  sanitizeUserPreferences,
  type UserPreferences,
} from "./preferences";
import {
  computeNextPuzzleState,
  evaluateVerifiedPuzzleCandidate,
  extractTacticalPuzzles,
  isPuzzleDue,
  isValidPuzzleMove,
  mergeExtractedPuzzles,
  verifyCandidatePuzzlesAtDepth18,
} from "./puzzleExtractor";

function makeMove(overrides: Partial<AnalyzedMove>): AnalyzedMove {
  return {
    ply: 10,
    moveNumber: 5,
    color: "b",
    san: "Nf6",
    uci: "g8f6",
    from: "g8",
    to: "f6",
    fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    fenAfter: "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
    evalBefore: { cp: 30, mate: null },
    evalAfter: { cp: 30, mate: null },
    bestMoveUci: "b8c6",
    bestMoveSan: "Nc6",
    pvSan: ["Nc6"],
    cpLoss: 0,
    classification: "good",
    explanationAr: "نقلة جيدة.",
    ...overrides,
  };
}

function makeReview(moves: AnalyzedMove[]): GameReviewResult {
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
  return {
    id: "rev_1",
    pgn: "1. e4 e5 2. Nf3 Nc6 *",
    initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    headers: { White: "Magnus", Black: "Hikaru", Result: "*" },
    opening: { eco: "C40", nameAr: "افتتاح الملك" },
    white: {
      name: "Magnus",
      accuracy: 92.4,
      estimatedElo: 2650,
      counts: { ...emptyCounts },
    },
    black: {
      name: "Hikaru",
      accuracy: 78.1,
      estimatedElo: 2150,
      counts: { ...emptyCounts },
    },
    result: "*",
    moves,
    criticalPlies: [10],
    coachVerdictAr: "ملخص تجريبي.",
    depth: 12,
    analyzedAt: "2026-12-15T10:00:00.000Z",
  };
}

describe("cloudSync serialization and puzzleExtractor", () => {
  it("normalizes PGN hashes deterministically across formatting differences", () => {
    const id1 = normalizeGameDocId('[Event "Test"]\n1. e4 e5 2. Nf3 Nc6 *');
    const id2 = normalizeGameDocId("1. e4   e5\n2. Nf3 Nc6 {comment} *");
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^gm_[0-9a-f]{16}$/);
  });

  it("serializes and hydrates GameReviewResult cleanly without undefined fields", () => {
    const review = makeReview([
      makeMove({
        ply: 5,
        color: "w",
        san: "Bc4",
        uci: "f1c4",
        from: "f1",
        to: "c4",
        classification: "best",
      }),
    ]);

    const serialized = serializeGameReviewForCloud(review);
    expect(serialized.id).toMatch(/^gm_[0-9a-f]{16}$/);
    expect(serialized.whiteAcc).toBe(92.4);
    expect(serialized.blackAcc).toBe(78.1);
    expect(serialized.summary.moves).toHaveLength(1);
    // Ensure JSON round-trip preserves structure without undefined keys
    const jsonRoundTrip = JSON.parse(JSON.stringify(serialized));
    const hydrated = hydrateCloudGameToReview(jsonRoundTrip);
    expect(hydrated.white.name).toBe("Magnus");
    expect(hydrated.moves[0].san).toBe("Bc4");
    expect(hydrated.opening?.nameAr).toBe("افتتاح الملك");
  });

  it("extracts up to 5 highest-swing blunder and miss puzzles and preserves progress on merge", () => {
    const moves: AnalyzedMove[] = [
      // Minor blunder with negligible swing -> filtered out
      makeMove({
        ply: 4,
        color: "b",
        san: "a6",
        uci: "a7a6",
        classification: "blunder",
        evalBefore: { cp: 20, mate: null },
        evalAfter: { cp: 40, mate: null },
        bestMoveUci: "b8c6",
        bestMoveSan: "Nc6",
      }),
      // 6 sharp blunder/miss candidates -> only top 5 by swing kept
      makeMove({
        ply: 7,
        color: "w",
        san: "Qe2",
        uci: "d1e2",
        classification: "miss",
        evalBefore: { cp: 420, mate: null },
        evalAfter: { cp: 20, mate: null },
        bestMoveUci: "f3f7",
        bestMoveSan: "Qxf7+",
      }),
      makeMove({
        ply: 9,
        color: "w",
        san: "h3",
        uci: "h2h3",
        classification: "blunder",
        evalBefore: { cp: 0, mate: null },
        evalAfter: { cp: -600, mate: null },
        bestMoveUci: "e1g1",
        bestMoveSan: "O-O",
      }),
      makeMove({
        ply: 11,
        color: "w",
        san: "a3",
        uci: "a2a3",
        classification: "blunder",
        evalBefore: { cp: 50, mate: null },
        evalAfter: { cp: -320, mate: null },
        bestMoveUci: "d2d4",
        bestMoveSan: "d4",
      }),
      makeMove({
        ply: 13,
        color: "w",
        san: "b3",
        uci: "b2b3",
        classification: "miss",
        evalBefore: { cp: 280, mate: null },
        evalAfter: { cp: 10, mate: null },
        bestMoveUci: "c4f7",
        bestMoveSan: "Bxf7+",
      }),
      makeMove({
        ply: 15,
        color: "w",
        san: "g3",
        uci: "g2g3",
        classification: "blunder",
        evalBefore: { cp: 10, mate: null },
        evalAfter: { cp: -450, mate: null },
        bestMoveUci: "f1e1",
        bestMoveSan: "Re1",
      }),
      makeMove({
        ply: 17,
        color: "w",
        san: "Kb1",
        uci: "c1b1",
        classification: "blunder",
        evalBefore: { cp: 20, mate: null },
        evalAfter: { cp: -180, mate: null },
        bestMoveUci: "h1e1",
        bestMoveSan: "Rhe1",
      }),
    ];

    const review = makeReview(moves);
    const extracted = extractTacticalPuzzles(review, 5);
    expect(extracted).toHaveLength(5);
    expect(extracted.every((p) => p.id.startsWith("pz_"))).toBe(true);
    expect(extracted.every((p) => p.solved === false && p.attempts === 0)).toBe(true);
    // Weakest swing (ply 17, 200cp) and negligible swing (ply 4) should be excluded
    expect(extracted.some((p) => p.ply === 4)).toBe(false);
    expect(extracted.some((p) => p.ply === 17)).toBe(false);

    // Merging keeps existing solved state untouched
    const solvedExisting = [{ ...extracted[0], attempts: 2, solved: true }];
    const merged = mergeExtractedPuzzles(solvedExisting, extracted);
    const matched = merged.find((p) => p.id === extracted[0].id);
    expect(matched?.solved).toBe(true);
    expect(matched?.attempts).toBe(2);
  });

  it("computes spaced repetition intervals (+1 -> +3 -> +7 -> +14 days) and due status", () => {
    const baseTime = new Date("2026-12-15T12:00:00.000Z");
    const puzzle = {
      id: "pz_sr_1",
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      bestMoveUci: "e2e4",
      bestMoveSan: "e4",
      playedSan: "a3",
      classification: "blunder" as const,
      evalSwing: 300,
      gameTitle: "Test × Test",
      createdAt: baseTime.toISOString(),
      attempts: 0,
      solved: false,
      nextReviewAt: baseTime.toISOString(),
      ply: 1,
      color: "w" as const,
    };

    expect(isPuzzleDue(puzzle, baseTime.getTime())).toBe(true);

    // Solve 1 -> +1 day
    const s1 = computeNextPuzzleState(puzzle, "solved", { now: baseTime });
    expect(s1.intervalDays).toBe(1);
    expect(s1.updated.solved).toBe(true);
    expect(s1.updated.solvedCount).toBe(1);
    expect(isPuzzleDue(s1.updated, baseTime.getTime() + 1000)).toBe(false);
    expect(isPuzzleDue(s1.updated, baseTime.getTime() + 86_400_000)).toBe(true);

    // Solve 2 -> +3 days
    const s2 = computeNextPuzzleState(s1.updated, "solved", { now: baseTime });
    expect(s2.intervalDays).toBe(3);
    expect(s2.updated.solvedCount).toBe(2);

    // Solve 3 -> +7 days
    const s3 = computeNextPuzzleState(s2.updated, "solved", { now: baseTime });
    expect(s3.intervalDays).toBe(7);
    expect(s3.updated.solvedCount).toBe(3);

    // Solve 4 -> +14 days (capped at 14)
    const s4 = computeNextPuzzleState(s3.updated, "solved", { now: baseTime });
    expect(s4.intervalDays).toBe(14);
    expect(s4.updated.solvedCount).toBe(4);

    // Solve with hint keeps it due immediately (intervalDays = 0)
    const withHelp = computeNextPuzzleState(puzzle, "solved", {
      usedHelp: true,
      now: baseTime,
    });
    expect(withHelp.intervalDays).toBe(0);
    expect(isPuzzleDue(withHelp.updated, baseTime.getTime())).toBe(true);
  });

  it("validates exact bestMoveUci, alternative immediate checkmates, wrong moves, and illegal moves", () => {
    // Black king on h8 trapped by pawn g7/h7? Actually White Queen on f7, Rook on a8? Better:
    // White has Qe6 and Rd1, Black King on h8, pawns on g7, f7? Let's use a simple classic two-mate position:
    // 6k1/5ppp/8/8/8/8/5Q2/R5K1 w - - 0 1 -> Wait: Ra8# and Qd8# are both mate if Rook covers? Wait: Qd8# isn't mate if Black has f7/g7/h7, Qa8# and Ra8# wait Queen is on f2 -> Qa7 doesn't reach.
    // Let's use: 6k1/5ppp/8/8/8/8/1Q6/R5K1 w - - 0 1 -> Ra8#, Qb8# (if a8/b8 open and g7/h7/f7 block).
    const fenTwoMates = "6k1/5ppp/8/8/8/8/1Q6/R5K1 w - - 0 1";
    // Expected best move is Ra8#, alternative checkmate is Qb8#
    const exactMatch = isValidPuzzleMove(fenTwoMates, "a1", "a8", "a1a8");
    expect(exactMatch.legal).toBe(true);
    expect(exactMatch.isCorrect).toBe(true);
    expect(exactMatch.isCheckmate).toBe(true);

    const altMate = isValidPuzzleMove(fenTwoMates, "b2", "b8", "a1a8");
    expect(altMate.legal).toBe(true);
    expect(altMate.isCorrect).toBe(true);
    expect(altMate.isCheckmate).toBe(true);
    expect(altMate.san).toBe("Qb8#");

    const wrongMove = isValidPuzzleMove(fenTwoMates, "b2", "b3", "a1a8");
    expect(wrongMove.legal).toBe(true);
    expect(wrongMove.isCorrect).toBe(false);
    expect(wrongMove.isCheckmate).toBe(false);

    const illegalMove = isValidPuzzleMove(fenTwoMates, "a1", "h8", "a1a8");
    expect(illegalMove.legal).toBe(false);
    expect(illegalMove.isCorrect).toBe(false);
  });

  it("verifies candidate puzzles at depth 18, updates pvLine/verifiedDepth, and discards false positives", async () => {
    const move1 = makeMove({
      ply: 9,
      color: "w",
      san: "h3",
      uci: "h2h3",
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p3/2B1P3/5N1P/PPPP1PP1/RNBQK2R b KQkq - 0 3",
      classification: "blunder",
      evalBefore: { cp: 40, mate: null },
      evalAfter: { cp: -310, mate: null },
      bestMoveUci: "e1g1",
      bestMoveSan: "O-O",
    });

    const moveFalsePositive = makeMove({
      ply: 11,
      color: "w",
      san: "a3",
      uci: "a2a3",
      fenBefore: "rnbqkb1r/pppp1ppp/5n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      fenAfter: "rnbqkb1r/pppp1ppp/5n2/4p3/2B1P3/P4N2/1PPP1PPP/RNBQK2R b KQkq - 0 4",
      classification: "blunder",
      evalBefore: { cp: 30, mate: null },
      evalAfter: { cp: -220, mate: null },
      bestMoveUci: "d2d3",
      bestMoveSan: "d3",
    });

    const review = makeReview([move1, moveFalsePositive]);
    const candidates = extractTacticalPuzzles(review, 5);
    expect(candidates).toHaveLength(2);

    const calls: Array<{ fen: string; depth: number; multiPv: number }> = [];
    const mockEngine = {
      async evaluatePosition(
        fen: string,
        depth = 12,
        multiPv = 1
      ) {
        calls.push({ fen, depth, multiPv });
        if (fen === move1.fenBefore) {
          // Depth 18 reveals an even better move c2c3 with sharp winDrop vs h2h3
          return {
            evalScore: { cp: 420, mate: null },
            bestMoveUci: "f3g5",
            bestMoveSan: "Ng5",
            pvUci: ["f3g5", "d7d5", "e4d5", "c6a5", "c4b5"],
            pvSan: ["Ng5", "d5", "exd5", "Na5", "Bb5+"],
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 420, mate: null },
                pvUci: ["f3g5", "d7d5", "e4d5", "c6a5", "c4b5"],
                pvSan: ["Ng5", "d5", "exd5", "Na5", "Bb5+"],
              },
              {
                multipv: 2,
                evalScore: { cp: -120, mate: null },
                pvUci: ["h2h3", "f8c5"],
                pvSan: ["h3", "Bc5"],
              },
            ],
            depth: 18,
          };
        }
        if (fen === moveFalsePositive.fenBefore) {
          // Depth 18 shows played move a2a3 has almost identical eval -> false positive
          return {
            evalScore: { cp: 35, mate: null },
            bestMoveUci: "d2d3",
            bestMoveSan: "d3",
            pvUci: ["d2d3"],
            pvSan: ["d3"],
            lines: [
              {
                multipv: 1,
                evalScore: { cp: 35, mate: null },
                pvUci: ["d2d3"],
                pvSan: ["d3"],
              },
            ],
            depth: 18,
          };
        }
        // fenAfter for moveFalsePositive: tiny drop (< 10% win prob)
        return {
          evalScore: { cp: 20, mate: null },
          bestMoveUci: "f8c5",
          bestMoveSan: "Bc5",
          pvUci: ["f8c5"],
          pvSan: ["Bc5"],
          lines: [
            {
              multipv: 1,
              evalScore: { cp: 20, mate: null },
              pvUci: ["f8c5"],
              pvSan: ["Bc5"],
            },
          ],
          depth: 18,
        };
      },
    };

    const verified = await verifyCandidatePuzzlesAtDepth18(
      candidates,
      [move1, moveFalsePositive],
      mockEngine
    );

    expect(calls.every((c) => c.depth === 18)).toBe(true);
    // move1 verified using 2nd MultiPV line without extra fenAfter call; moveFalsePositive evaluated at fenAfter & discarded
    expect(calls).toHaveLength(3);
    expect(verified).toHaveLength(1);
    expect(verified[0].bestMoveUci).toBe("f3g5");
    expect(verified[0].bestMoveSan).toBe("Ng5");
    expect(verified[0].verifiedDepth).toBe(18);
    expect(verified[0].pvLine).toEqual(["Ng5", "d5", "exd5", "Na5"]);

    // Also verify direct helper discards if depth 18 recommends the played move
    const sameMoveDiscarded = evaluateVerifiedPuzzleCandidate({
      puzzle: candidates[0],
      playedUci: "f3g5",
      beforeResDepth18: {
        evalScore: { cp: 100, mate: null },
        bestMoveUci: "f3g5",
        bestMoveSan: "Ng5",
        pvUci: ["f3g5"],
        pvSan: ["Ng5"],
        lines: [],
        depth: 18,
      },
    });
    expect(sameMoveDiscarded).toBeNull();
  });

  it("round-trips isFavorite and analysisMode, merges local & cloud games, and filters/searches history", () => {
    const cloudGame = {
      ...makeReview([]),
      pgn: "1. d4 d5 2. c4 e6 *",
      depth: 18,
      analysisMode: "deep" as const,
      isFavorite: true,
      opening: { eco: "D30", nameAr: "غامبيت الوزير المرفوض" },
      white: { ...makeReview([]).white, name: "Kasparov" },
      black: { ...makeReview([]).black, name: "Karpov" },
      analyzedAt: "2026-12-15T09:00:00.000Z",
    };

    const serialized = serializeGameReviewForCloud(cloudGame);
    expect(serialized.isFavorite).toBe(true);
    expect(serialized.analysisMode).toBe("deep");
    const hydrated = hydrateCloudGameToReview(JSON.parse(JSON.stringify(serialized)));
    expect(hydrated.isFavorite).toBe(true);
    expect(hydrated.analysisMode).toBe("deep");

    const localDuplicate = {
      ...cloudGame,
      pgn: '[Event "Casual"]\n1. d4 d5 2. c4 e6 *',
      isFavorite: false, // cloud version should win on merge
    };
    const localUnsynced = {
      ...makeReview([]),
      pgn: "1. c4 e5 2. Nc3 Nf6 *",
      depth: 11,
      analysisMode: "standard" as const,
      isFavorite: false,
      opening: { eco: "A22", nameAr: "الافتتاح الإنجليزي" },
      white: { ...makeReview([]).white, name: "Carlsen" },
      black: { ...makeReview([]).black, name: "Nepo" },
      analyzedAt: "2026-12-15T11:30:00.000Z",
    };

    const { mergedGames, unsyncedLocalGames } = mergeLocalAndCloudGames(
      [hydrated],
      [localDuplicate, localUnsynced]
    );
    expect(mergedGames).toHaveLength(2);
    expect(unsyncedLocalGames).toHaveLength(1);
    expect(unsyncedLocalGames[0].white.name).toBe("Carlsen");
    // Sorted newest first
    expect(mergedGames[0].white.name).toBe("Carlsen");
    expect(mergedGames[1].isFavorite).toBe(true);

    // Filter tabs & search query
    expect(filterAndSearchHistoryGames(mergedGames, "all", "")).toHaveLength(2);
    expect(filterAndSearchHistoryGames(mergedGames, "favorites", "")).toHaveLength(1);
    expect(filterAndSearchHistoryGames(mergedGames, "favorites", "")[0].white.name).toBe(
      "Kasparov"
    );
    expect(filterAndSearchHistoryGames(mergedGames, "deep", "")).toHaveLength(1);
    expect(
      filterAndSearchHistoryGames(mergedGames, "all", "غامبيت الوزير")
    ).toHaveLength(1);
    expect(filterAndSearchHistoryGames(mergedGames, "all", "carlsen")).toHaveLength(1);
    expect(filterAndSearchHistoryGames(mergedGames, "favorites", "carlsen")).toHaveLength(0);
  });

  it("defaults to English with coordinates enabled and sanitizes/syncs all UserPreferences including geminiModel", () => {
    expect(DEFAULT_PREFERENCES.language).toBe("en");
    expect(DEFAULT_PREFERENCES.showCoordinates).toBe(true);
    expect(DEFAULT_PREFERENCES.boardSizePx).toBeNull();
    expect(DEFAULT_PREFERENCES.geminiModel).toBe("gemini-3.5-flash-lite");

    const sanitized = sanitizeUserPreferences({
      language: "fr",
      boardTheme: "emerald",
      pieceStyle: "neo",
      soundPack: "crisp_modern",
      soundEnabled: false,
      animationsEnabled: false,
      showCoordinates: false,
      showBestMoveArrow: false,
      analysisMode: "deep",
      analysisDepth: 99,
      boardSizePx: 1200,
      geminiModel: "gemini-3.5-flash",
    });

    expect(sanitized.language).toBe("fr");
    expect(sanitized.analysisDepth).toBe(30);
    expect(sanitized.boardSizePx).toBe(MAX_BOARD_SIZE_PX);
    expect(sanitized.geminiModel).toBe("gemini-3.5-flash");

    const invalidFallback = sanitizeUserPreferences({
      language: "es" as unknown as UserPreferences["language"],
      boardTheme: "unknown" as unknown as UserPreferences["boardTheme"],
      boardSizePx: 120,
      geminiModel: "bad model!!",
    });
    expect(invalidFallback.language).toBe("en");
    expect(invalidFallback.boardTheme).toBe(DEFAULT_PREFERENCES.boardTheme);
    expect(invalidFallback.boardSizePx).toBe(MIN_BOARD_SIZE_PX);
    expect(invalidFallback.geminiModel).toBe("gemini-3.5-flash-lite");

    const customPrefs: UserPreferences = {
      language: "ar",
      boardTheme: "petrol",
      pieceStyle: "royal",
      soundPack: "soft_minimal",
      soundEnabled: false,
      animationsEnabled: true,
      showCoordinates: false,
      showBestMoveArrow: false,
      analysisMode: "deep",
      analysisDepth: 14,
      boardSizePx: 620,
      linkedLichessUsername: "DrNykterstein",
      linkedChessComUsername: null,
      geminiModel: "gemini-3.5-flash",
      selectedCoachId: "ahmad_alkhatib",
      coachUseGif: false,
      showCoachAvatar: true,
      premovesEnabled: false,
      addedOpeningIds: ["italian_game", "ruy_lopez", "sicilian_defense"],
    };

    const payload = buildCloudPreferencesPayload(customPrefs);
    expect(typeof payload.updatedAt).toBe("string");
    expect(payload.geminiModel).toBe("gemini-3.5-flash");
    expect(payload.selectedCoachId).toBe("ahmad_alkhatib");
    expect(payload.coachUseGif).toBe(false);
    expect(payload.showCoachAvatar).toBe(true);
    expect(payload.premovesEnabled).toBe(false);
    expect(payload.addedOpeningIds).toEqual(["italian_game", "ruy_lopez", "sicilian_defense"]);
    const parsed = parseCloudPreferences(payload as unknown as Record<string, unknown>);
    expect(parsed).toEqual(customPrefs);

    const headers = buildCoachRequestHeaders(
      undefined,
      null,
      "gemini-4-hydrogen"
    );
    expect(headers["x-gemini-model"]).toBe("gemini-4-hydrogen");
  });

  it("deduplicates consecutive identical user messages while keeping distinct turns", () => {
    const cleaned = dedupeConsecutiveUserMessages([
      { id: "1", role: "user", text: "What are my weaknesses?", createdAt: "t1" },
      { id: "2", role: "user", text: "  What are my weaknesses? ", createdAt: "t2" },
      { id: "3", role: "assistant", text: "You lose material in time trouble.", createdAt: "t3" },
      { id: "4", role: "user", text: "What are my weaknesses?", createdAt: "t4" },
      { id: "5", role: "user", text: "Give me a 14 day plan", createdAt: "t5" },
    ]);

    expect(cleaned.map((m) => m.id)).toEqual(["1", "3", "4", "5"]);
  });

  it("maintains translation key parity and non-empty strings across en, fr, and ar", () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const frKeys = Object.keys(TRANSLATIONS.fr).sort();
    const arKeys = Object.keys(TRANSLATIONS.ar).sort();

    expect(frKeys).toEqual(enKeys);
    expect(arKeys).toEqual(enKeys);

    for (const lang of ["en", "fr", "ar"] as const) {
      for (const key of enKeys) {
        const value = TRANSLATIONS[lang][key as keyof typeof TRANSLATIONS.en];
        expect(typeof value).toBe("string");
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("extracts localized tactical motifs in en, fr, and ar", () => {
    const fenBefore =
      "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3";
    const enMotifs = extractTacticalMotifs({
      fenBefore,
      moveSan: "a3",
      bestMoveUci: "e1g1",
      bestMoveSan: "O-O",
      language: "en",
    });
    const frMotifs = extractTacticalMotifs({
      fenBefore,
      moveSan: "O-O",
      language: "fr",
    });
    const arMotifs = extractTacticalMotifs({
      fenBefore,
      moveSan: "O-O",
      language: "ar",
    });

    expect(enMotifs.language).toBe("en");
    expect(frMotifs.language).toBe("fr");
    expect(frMotifs.castled).toBe(true);
    expect(frMotifs.facts.some((f) => f.includes("roque"))).toBe(true);
    expect(arMotifs.language).toBe("ar");
    expect(arMotifs.facts.some((f) => f.includes("التبييت"))).toBe(true);
  });

  it("masks Gemini API keys cleanly without exposing full key and enforces {2,32} usernames", () => {
    expect(sanitizeGeminiApiKey("   ")).toBeNull();
    expect(sanitizeGeminiApiKey("short")).toBeNull();
    expect(sanitizeGeminiApiKey("has space 12345")).toBeNull();
    expect(sanitizeGeminiApiKey("  AIzaSyDemoKey123456a1B2  ")).toBe(
      "AIzaSyDemoKey123456a1B2"
    );
    expect(maskApiKeyPreview("AIzaSyDemoKey123456a1B2")).toBe("•••••••a1B2");
    expect(maskApiKeyPreview("abcd")).toBe("••••");
    expect(maskApiKeyPreview(null)).toBe("");

    // Unified {2,32} bounds between preferences.ts and externalChessApi.ts
    const valid32 = "a".repeat(32);
    const invalid33 = "a".repeat(33);
    expect(sanitizeLinkedUsername("a")).toBeNull();
    expect(sanitizeExternalUsername("a")).toBeNull();
    expect(sanitizeLinkedUsername(valid32)).toBe(valid32);
    expect(sanitizeExternalUsername(valid32)).toBe(valid32);
    expect(sanitizeLinkedUsername(invalid33)).toBeNull();
    expect(sanitizeExternalUsername(invalid33)).toBeNull();
  });

  it("surfaces RATE_LIMITED when Chess.com monthly archives return HTTP 429", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/games/archives")) {
        return new Response(
          JSON.stringify({
            archives: ["https://api.chess.com/pub/player/hikaru/games/2026/12"],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("Too Many Requests", { status: 429 });
    }) as typeof fetch;

    try {
      await expect(fetchChessComLinkedGames("hikaru", 25)).rejects.toThrow(
        "RATE_LIMITED"
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

