import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  normalizeChessComArchiveGames,
  parseLichessNdjsonGames,
  sanitizeExternalUsername,
  summarizeOpeningProfileFromGames,
} from "./externalChessApi";
import {
  buildPersonalOpeningCourse,
  computeLearningMasteryUpdate,
  computeOpeningDrillRefutation,
  createEmptyCourseProgress,
  CURATED_OPENING_COURSES,
  getDueItemsAcrossCourses,
  isLearningNodeDue,
} from "./openingCourses";
import {
  buildCloudPreferencesPayload,
  mergeLearningProgressMaps,
  parseCloudPreferences,
  sanitizeLearningProgressForCloud,
} from "./cloudSync";
import { DEFAULT_PREFERENCES } from "./preferences";

describe("Phase 1: External Chess Account API & Parsers", () => {
  it("validates Lichess and Chess.com handles safely", () => {
    expect(sanitizeExternalUsername("DrNykterstein")).toBe("DrNykterstein");
    expect(sanitizeExternalUsername("  Hikaru_123  ")).toBe("Hikaru_123");
    expect(sanitizeExternalUsername("a")).toBeNull();
    expect(sanitizeExternalUsername("bad/handle?x=1")).toBeNull();
    expect(sanitizeExternalUsername("")).toBeNull();
  });

  it("parses Lichess NDJSON games with user color, outcome, time control, and opening", () => {
    const ndjson = [
      JSON.stringify({
        id: "abc12345",
        rated: true,
        variant: "standard",
        speed: "blitz",
        createdAt: 1730000000000,
        lastMoveAt: 1730000500000,
        winner: "black",
        players: {
          white: { user: { name: "RivalPlayer", title: "FM" }, rating: 2350 },
          black: { user: { name: "MirqabHero" }, rating: 2210 },
        },
        opening: { eco: "B90", name: "Sicilian Defense: Najdorf" },
        pgn: '[Event "Rated Blitz"]\n[White "RivalPlayer"]\n[Black "MirqabHero"]\n[Result "0-1"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 0-1',
      }),
      JSON.stringify({
        id: "variant99",
        variant: "chess960",
        pgn: "1. e4 e5 *",
      }),
    ].join("\n");

    const parsed = parseLichessNdjsonGames(ndjson, "mirqabhero");
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      id: "lichess:abc12345",
      platform: "lichess",
      userColor: "b",
      userOutcome: "win",
      resultLabel: "0-1",
      timeControl: "blitz",
      eco: "B90",
      openingName: "Sicilian Defense: Najdorf",
      whiteTitle: "FM",
    });
  });

  it("normalizes Chess.com monthly archive games with user outcome and ECO detection", () => {
    const games = normalizeChessComArchiveGames(
      [
        {
          url: "https://www.chess.com/game/live/987654321",
          rules: "chess",
          time_class: "rapid",
          end_time: 1730001000,
          rated: true,
          white: { username: "MirqabHero", rating: 1850, result: "checkmated" },
          black: { username: "OpponentGM", rating: 1920, result: "win" },
          pgn: '[Event "Live Chess"]\n[White "MirqabHero"]\n[Black "OpponentGM"]\n[ECO "C50"]\n[ECOUrl "https://www.chess.com/openings/Italian-Game"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 0-1',
        },
      ],
      "mirqabhero"
    );

    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({
      id: "chesscom:987654321",
      platform: "chesscom",
      userColor: "w",
      userOutcome: "loss",
      resultLabel: "0-1",
      timeControl: "rapid",
      eco: "C50",
      openingName: "Italian Game",
    });
  });
});

describe("Phase 1: Curated Opening Courses Legal Move Integrity", () => {
  it("replays every node, critical trap, and ECO line across all 5 curated courses legally in chess.js", () => {
    expect(CURATED_OPENING_COURSES).toHaveLength(5);

    for (const course of CURATED_OPENING_COURSES) {
      expect(course.nodes.length).toBeGreaterThanOrEqual(8);
      expect(course.criticalTraps.length).toBeGreaterThanOrEqual(3);
      expect(course.lines.length).toBeGreaterThanOrEqual(4);

      for (const node of course.nodes) {
        const chess = new Chess();
        for (const san of node.setupMovesSan) {
          expect(() => chess.move(san), `${course.id}/${node.id} setup ${san}`).not.toThrow();
        }
        for (const step of node.steps) {
          expect(
            () => chess.move(step.expectedSan),
            `${course.id}/${node.id} expected ${step.expectedSan}`
          ).not.toThrow();
          if (step.opponentReplySan) {
            expect(
              () => chess.move(step.opponentReplySan!),
              `${course.id}/${node.id} reply ${step.opponentReplySan}`
            ).not.toThrow();
          }
        }
      }

      for (const trap of course.criticalTraps) {
        const cBlunder = new Chess();
        const cBest = new Chess();
        for (const san of trap.setupMovesSan) {
          expect(() => cBlunder.move(san)).not.toThrow();
          expect(() => cBest.move(san)).not.toThrow();
        }
        expect(
          () => cBlunder.move(trap.blunderSan),
          `${course.id}/${trap.id} blunder ${trap.blunderSan}`
        ).not.toThrow();
        expect(
          () => cBest.move(trap.bestSan),
          `${course.id}/${trap.id} best ${trap.bestSan}`
        ).not.toThrow();
        if (trap.opponentReplySan) {
          expect(
            () => cBest.move(trap.opponentReplySan!),
            `${course.id}/${trap.id} reply ${trap.opponentReplySan}`
          ).not.toThrow();
        }
      }

      for (const line of course.lines) {
        const chess = new Chess();
        for (const san of line.lineMovesSan) {
          expect(
            () => chess.move(san),
            `${course.id}/${line.id} move ${san}`
          ).not.toThrow();
        }
        const sum =
          line.masterStats.whitePct +
          line.masterStats.drawPct +
          line.masterStats.blackPct;
        expect(sum).toBe(100);
      }
    }
  });

  it("builds dynamic personal opening course from linked games", () => {
    const linked = parseLichessNdjsonGames(
      JSON.stringify({
        id: "pers01",
        variant: "standard",
        speed: "rapid",
        winner: "white",
        players: {
          white: { user: { name: "HeroUser" }, rating: 1600 },
          black: { user: { name: "Rival" }, rating: 1590 },
        },
        opening: { eco: "C50", name: "Italian Game" },
        pgn: '[White "HeroUser"]\n[Black "Rival"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 1-0',
      }),
      "herouser"
    );

    const summaries = summarizeOpeningProfileFromGames(linked);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].winRatePct).toBe(100);

    const personal = buildPersonalOpeningCourse(linked);
    expect(personal.id).toBe("from_my_games");
    expect(personal.nodes.length).toBe(1);
    expect(personal.lines.length).toBe(1);
  });
});

describe("Phase 1: Learning Progress Spaced Repetition & Cloud Sync", () => {
  it("computes streak, XP, mastery, and spaced repetition schedule", () => {
    const day1 = new Date("2026-04-01T10:00:00.000Z");
    const day2 = new Date("2026-04-02T11:00:00.000Z");

    const init = createEmptyCourseProgress("kings_gambit");
    const after1 = computeLearningMasteryUpdate(init, "kg_b1", true, day1);
    expect(after1.streak).toBe(1);
    expect(after1.xp).toBe(20);
    expect(after1.completedNodes).toEqual(["kg_b1"]);
    expect(after1.nodeStats.kg_b1.mastery).toBe(35);

    const after2 = computeLearningMasteryUpdate(after1, "kg_b1", true, day2);
    expect(after2.streak).toBe(2);
    expect(after2.xp).toBe(40);
    expect(after2.nodeStats.kg_b1.mastery).toBe(70);
  });

  it("merges local and cloud learning progress and syncs linked usernames in preferences", () => {
    const cloudPrefs = parseCloudPreferences({
      language: "fr",
      linkedLichessUsername: "DrNykterstein",
      linkedChessComUsername: "Hikaru",
    });
    expect(cloudPrefs.linkedLichessUsername).toBe("DrNykterstein");
    expect(cloudPrefs.linkedChessComUsername).toBe("Hikaru");

    const payload = buildCloudPreferencesPayload({
      ...DEFAULT_PREFERENCES,
      linkedLichessUsername: "MagnusCarlsen",
      linkedChessComUsername: null,
    });
    expect(payload.linkedLichessUsername).toBe("MagnusCarlsen");
    expect(payload.linkedChessComUsername).toBeNull();

    const cloudCourse = sanitizeLearningProgressForCloud({
      ...createEmptyCourseProgress("italian_game"),
      xp: 40,
      streak: 2,
      completedNodes: ["it_b1"],
      updatedAt: "2026-04-01T10:00:00.000Z",
    });
    const localCourse = sanitizeLearningProgressForCloud({
      ...createEmptyCourseProgress("italian_game"),
      xp: 60,
      streak: 3,
      completedNodes: ["it_b1", "it_b2"],
      updatedAt: "2026-04-02T10:00:00.000Z",
    });

    const { merged, unsyncedLocal } = mergeLearningProgressMaps(
      { italian_game: cloudCourse },
      { italian_game: localCourse }
    );
    expect(merged.italian_game.xp).toBe(60);
    expect(merged.italian_game.completedNodes).toEqual(["it_b1", "it_b2"]);
    expect(unsyncedLocal).toHaveLength(1);
  });

  it("filters personal opening course to top 3 weakest openings when requested", () => {
    const games = [
      normalizeChessComArchiveGames(
        [
          {
            url: "https://www.chess.com/game/live/1",
            rules: "chess",
            time_class: "rapid",
            end_time: 1730001000,
            rated: true,
            white: { username: "Hero", rating: 1500, result: "checkmated" },
            black: { username: "Opp", rating: 1500, result: "win" },
            pgn: '[ECO "C50"]\n[ECOUrl "https://www.chess.com/openings/Italian-Game"]\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 0-1',
          },
          {
            url: "https://www.chess.com/game/live/2",
            rules: "chess",
            time_class: "rapid",
            end_time: 1730002000,
            rated: true,
            white: { username: "Opp", rating: 1500, result: "win" },
            black: { username: "Hero", rating: 1500, result: "checkmated" },
            pgn: '[ECO "B20"]\n[ECOUrl "https://www.chess.com/openings/Sicilian-Defense"]\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 1-0',
          },
          {
            url: "https://www.chess.com/game/live/3",
            rules: "chess",
            time_class: "rapid",
            end_time: 1730003000,
            rated: true,
            white: { username: "Hero", rating: 1500, result: "win" },
            black: { username: "Opp", rating: 1500, result: "checkmated" },
            pgn: '[ECO "D06"]\n[ECOUrl "https://www.chess.com/openings/Queens-Gambit"]\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 1-0',
          },
          {
            url: "https://www.chess.com/game/live/4",
            rules: "chess",
            time_class: "rapid",
            end_time: 1730004000,
            rated: true,
            white: { username: "Opp", rating: 1500, result: "win" },
            black: { username: "Hero", rating: 1500, result: "checkmated" },
            pgn: '[ECO "B10"]\n[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense"]\n1. e4 c6 2. d4 d5 3. Nc3 dxe4 1-0',
          },
        ],
        "hero"
      ),
    ].flat();

    const filtered = buildPersonalOpeningCourse(games, {
      limitWeakest: 3,
      weakestOpenings: [
        {
          eco: "B10",
          openingName: "Caro-Kann Defense",
          color: "b",
          gamesCount: 1,
          wins: 0,
          draws: 0,
          losses: 1,
          winRatePct: 0,
          avgEvalAfter12Cp: -180,
          earlyLossesCount: 1,
        },
        {
          eco: "C50",
          openingName: "Italian Game",
          color: "w",
          gamesCount: 1,
          wins: 0,
          draws: 0,
          losses: 1,
          winRatePct: 0,
          avgEvalAfter12Cp: -120,
          earlyLossesCount: 0,
        },
      ],
    });

    expect(filtered.nodes).toHaveLength(2);
    expect(filtered.nodes.map((n) => n.eco)).toEqual(["B10", "C50"]);
  });

  it("identifies SM-2 due-today nodes across courses and computes red-arrow drill refutations", () => {
    const now = new Date("2026-04-05T12:00:00.000Z");
    const italianProgress = createEmptyCourseProgress("italian_game");
    italianProgress.nodeStats = {
      it_b1: {
        attempts: 2,
        successes: 1,
        mastery: 35,
        nextReviewAt: "2026-04-04T12:00:00.000Z", // overdue
      },
      it_b2: {
        attempts: 3,
        successes: 3,
        mastery: 100,
        nextReviewAt: "2026-04-10T12:00:00.000Z", // future
      },
    };

    expect(isLearningNodeDue(italianProgress.nodeStats.it_b1, now)).toBe(true);
    expect(isLearningNodeDue(italianProgress.nodeStats.it_b2, now)).toBe(false);

    const due = getDueItemsAcrossCourses(
      CURATED_OPENING_COURSES,
      { italian_game: italianProgress },
      now
    );
    expect(due).toHaveLength(1);
    expect(due[0].courseId).toBe("italian_game");
    expect(due[0].node.id).toBe("it_b1");

    // Falkbeer blunder 3. fxe5 allows 3...Qh4+! check refutation arrow
    const c = new Chess();
    c.move("e4");
    c.move("e5");
    c.move("f4");
    c.move("d5");
    const refutation = computeOpeningDrillRefutation({
      fenBeforeWrong: c.fen(),
      playedSan: "fxe5",
      expectedSan: "exd5",
      blunderSan: "fxe5",
      language: "en",
    });

    expect(refutation.arrow).toEqual({
      from: "d8",
      to: "h4",
      color: "red",
    });
    expect(refutation.whyFails).toContain("Qh4+");
  });
});

