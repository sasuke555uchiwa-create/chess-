import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import type { CoachPlayerProfile } from "@shared/chess";
import {
  CURATED_OPENING_COURSES,
  getCoursePreviewFen,
  getDailyWorkoutTarget,
} from "./openingCourses";
import {
  ENDGAME_COURSES,
  EXTRA_OPENING_COURSES,
  FUNDAMENTALS_COURSES,
} from "./extraLearnCourses";
import {
  CURATED_THEMED_PUZZLES,
  PUZZLE_THEMES,
  computePuzzleRatingUpdate,
  getNextRatingMilestone,
  getRecommendedThemesFromProfile,
} from "./curatedPuzzles";

function countAttackersOfKing(chess: Chess, kingColor: "w" | "b"): number {
  const board = chess.board();
  let kingSq: string | null = null;
  const files = "abcdefgh";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && piece.type === "k" && piece.color === kingColor) {
        kingSq = `${files[c]}${8 - r}`;
      }
    }
  }
  if (!kingSq) return 0;
  const attackerColor = kingColor === "w" ? "b" : "w";
  return chess.attackers(kingSq as Parameters<Chess["attackers"]>[0], attackerColor).length;
}

describe("Learn Hub Courses: Extra Openings, Fundamentals & Endgames", () => {
  it("keeps CURATED_OPENING_COURSES at length 5", () => {
    expect(CURATED_OPENING_COURSES).toHaveLength(5);
  });

  it("replays every node, trap, and line legally in chess.js", () => {
    const allExtraCourses = [
      ...EXTRA_OPENING_COURSES,
      ...FUNDAMENTALS_COURSES,
      ...ENDGAME_COURSES,
    ];

    expect(allExtraCourses.length).toBe(11);

    for (const course of allExtraCourses) {
      // Preview FEN must be valid
      const previewFen = getCoursePreviewFen(course);
      expect(() => new Chess(previewFen), `course ${course.id} previewFen`).not.toThrow();

      for (const node of course.nodes) {
        const chess = node.setupFen ? new Chess(node.setupFen) : new Chess();
        for (const san of node.setupMovesSan) {
          const mv = chess.move(san);
          expect(mv, `${course.id}/${node.id} setup ${san}`).not.toBeNull();
        }
        for (let i = 0; i < node.steps.length; i++) {
          const step = node.steps[i];
          const nextStep = node.steps[i + 1];
          if (
            (step.challengeType === "spot_square" ||
              step.challengeType === "plan_quiz") &&
            nextStep &&
            nextStep.expectedSan === step.expectedSan
          ) {
            const probe = new Chess(chess.fen());
            expect(
              probe.move(step.expectedSan),
              `${course.id}/${node.id} probe ${step.expectedSan}`
            ).not.toBeNull();
            continue;
          }
          const mv = chess.move(step.expectedSan);
          expect(
            mv,
            `${course.id}/${node.id} expected ${step.expectedSan}`
          ).not.toBeNull();
          if (step.opponentReplySan) {
            const rep = chess.move(step.opponentReplySan);
            expect(
              rep,
              `${course.id}/${node.id} reply ${step.opponentReplySan}`
            ).not.toBeNull();
          }
        }
      }

      for (const trap of course.criticalTraps) {
        const chess = trap.setupFen ? new Chess(trap.setupFen) : new Chess();
        for (const san of trap.setupMovesSan) {
          const mv = chess.move(san);
          expect(mv, `${course.id}/trap-${trap.id} setup ${san}`).not.toBeNull();
        }
        const beforeBlunderFen = chess.fen();
        const blunderMv = new Chess(beforeBlunderFen).move(trap.blunderSan);
        expect(
          blunderMv,
          `${course.id}/trap-${trap.id} blunder ${trap.blunderSan}`
        ).not.toBeNull();

        const refuteMv = chess.move(trap.bestSan);
        expect(
          refuteMv,
          `${course.id}/trap-${trap.id} best ${trap.bestSan}`
        ).not.toBeNull();
      }

      for (const line of course.lines) {
        const chess = line.setupFen ? new Chess(line.setupFen) : new Chess();
        for (const san of line.lineMovesSan) {
          const mv = chess.move(san);
          expect(mv, `${course.id}/line-${line.id} move ${san}`).not.toBeNull();
        }
      }
    }
  });

  it("picks weakest opening from coach profile for daily workout target", () => {
    const allOpenings = [...CURATED_OPENING_COURSES, ...EXTRA_OPENING_COURSES];
    const target = getDailyWorkoutTarget(
      [
        {
          eco: "C50",
          openingName: "Italian Game",
          games: 20,
          wins: 4,
          losses: 14,
          draws: 2,
          winRate: 20,
          avgBlunders: 1.5,
        },
      ],
      allOpenings,
      {}
    );
    expect(target.course.id).toBe("italian_game");
    expect(target.isWeakestMatch).toBe(true);
  });
});

describe("Curated 12-Theme Puzzles Hub & Utilities", () => {
  it("defines 12 themes with 2 valid puzzles each", () => {
    expect(PUZZLE_THEMES).toHaveLength(12);
    expect(CURATED_THEMED_PUZZLES).toHaveLength(24);

    const themeIds = new Set(PUZZLE_THEMES.map((t) => t.id));
    for (const theme of PUZZLE_THEMES) {
      const matching = CURATED_THEMED_PUZZLES.filter((p) => p.theme === theme.id);
      expect(matching.length, `theme ${theme.id}`).toBe(2);
      expect(
        matching.some((p) => p.id === theme.previewPuzzleId),
        `preview id ${theme.previewPuzzleId}`
      ).toBe(true);
    }

    for (const puzzle of CURATED_THEMED_PUZZLES) {
      expect(themeIds.has(puzzle.theme)).toBe(true);

      const chess = new Chess(puzzle.fenBefore);
      expect(chess.turn(), `${puzzle.id} turn`).toBe(puzzle.color);

      if (puzzle.cropWindow) {
        const { minFile, maxFile, minRank, maxRank } = puzzle.cropWindow;
        expect(minFile).toBeGreaterThanOrEqual(0);
        expect(maxFile).toBeLessThanOrEqual(7);
        expect(minRank).toBeGreaterThanOrEqual(0);
        expect(maxRank).toBeLessThanOrEqual(7);
        expect(minFile).toBeLessThanOrEqual(maxFile);
        expect(minRank).toBeLessThanOrEqual(maxRank);
      }

      const from = puzzle.bestMoveUci.slice(0, 2);
      const to = puzzle.bestMoveUci.slice(2, 4);
      const promo = puzzle.bestMoveUci.length > 4 ? puzzle.bestMoveUci[4] : "q";
      const mv = chess.move({ from, to, promotion: promo });
      expect(mv, `${puzzle.id} legal move ${puzzle.bestMoveUci}`).not.toBeNull();
      expect(mv!.san, `${puzzle.id} SAN matches`).toBe(puzzle.bestMoveSan);

      if (puzzle.bestMoveSan.endsWith("#")) {
        expect(chess.isCheckmate(), `${puzzle.id} is checkmate`).toBe(true);
      }

      if (puzzle.theme === "double_check") {
        const oppColor = puzzle.color === "w" ? "b" : "w";
        expect(
          countAttackersOfKing(chess, oppColor),
          `${puzzle.id} gives genuine double check`
        ).toBe(2);
      }

      // Verify pvLine replays cleanly from fenBefore
      const pvChess = new Chess(puzzle.fenBefore);
      for (const san of puzzle.pvLine) {
        const pm = pvChess.move(san);
        expect(pm, `${puzzle.id} pv ${san}`).not.toBeNull();
      }
    }
  });

  it("computes rating milestones and Elo updates", () => {
    const m1 = getNextRatingMilestone(1240);
    expect(m1.nextMilestone).toBe(1400);
    expect(m1.prevMilestone).toBe(1200);

    const m2 = getNextRatingMilestone(2050);
    expect(m2.progressPct).toBe(100);

    const up = computePuzzleRatingUpdate(1240, 1280, true, false);
    expect(up).toBeGreaterThan(1240);

    const down = computePuzzleRatingUpdate(1240, 1200, false, false);
    expect(down).toBeLessThan(1240);
  });

  it("recommends themes matching top coach mistake patterns", () => {
    const mockProfile = {
      topMistakePatterns: [
        { patternKey: "endgame_conversion", count: 8, sharePct: 40 },
      ],
    } as unknown as CoachPlayerProfile;

    const recs = getRecommendedThemesFromProfile(mockProfile);
    expect(recs.has("passed_pawn")).toBe(true);
    expect(recs.has("rook_endgame")).toBe(true);
    expect(recs.has("bishop_endgame")).toBe(true);
    expect(recs.has("fork")).toBe(false);
  });
});
