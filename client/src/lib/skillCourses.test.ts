import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  SKILL_COURSES,
  SKILL_GROUPS,
  getEndgameGroupForCourse,
  isSkillRecommendedForProfile,
} from "./skillCourses";
import { ENDGAME_COURSES } from "./extraLearnCourses";
import type { CoachPlayerProfile } from "@shared/chess";

const SQUARE_RE = /^[a-h][1-8]$/;

describe("Skills Library & Endgames Partitioning", () => {
  it("defines all 5 thematic groups with EN/FR/AR copy", () => {
    expect(SKILL_GROUPS).toHaveLength(5);
    expect(SKILL_GROUPS.map((g) => g.id)).toEqual([
      "pawn_structures",
      "pieces_squares",
      "strategy_conversion",
      "attack_defense",
      "fun_bonus",
    ]);
    for (const g of SKILL_GROUPS) {
      expect(g.title.en.trim().length).toBeGreaterThan(0);
      expect(g.title.fr.trim().length).toBeGreaterThan(0);
      expect(g.title.ar.trim().length).toBeGreaterThan(0);
      expect(SKILL_COURSES.some((c) => c.skillGroup === g.id)).toBe(true);
    }
  });

  it("includes all 22 skill courses including Horus Gambit with complete localized copy", () => {
    expect(SKILL_COURSES.length).toBeGreaterThanOrEqual(22);
    const horus = SKILL_COURSES.find((c) => c.id === "skill_horus_gambit");
    expect(horus).toBeDefined();
    expect(horus?.skillGroup).toBe("fun_bonus");
    expect(horus?.isFunBonus).toBe(true);
    expect(horus?.loreQuote?.ar).toContain("حورس");
    expect(horus?.nodes.length).toBeGreaterThanOrEqual(4);

    const ids = new Set<string>();
    for (const c of SKILL_COURSES) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.category).toBe("skills");
      expect(c.title.en && c.title.fr && c.title.ar).toBeTruthy();
      expect(c.subtitle.en && c.subtitle.fr && c.subtitle.ar).toBeTruthy();
      expect(c.nodes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("keeps every skill course FEN, move, reply, arrow, and targetSquare 100% legal in chess.js", () => {
    for (const course of SKILL_COURSES) {
      expect(() => new Chess(course.previewFen)).not.toThrow();

      if (course.previewArrow) {
        expect(course.previewArrow.from).toMatch(SQUARE_RE);
        expect(course.previewArrow.to).toMatch(SQUARE_RE);
      }

      for (const node of course.nodes) {
        expect(node.setupFen).toBeTruthy();
        const chess = new Chess(node.setupFen);
        for (const san of node.setupMovesSan) {
          expect(chess.move(san), `Illegal setup move ${san} in ${node.id}`).toBeTruthy();
        }

        for (let i = 0; i < node.steps.length; i++) {
          const step = node.steps[i];
          if (step.conceptArrow) {
            expect(step.conceptArrow.from).toMatch(SQUARE_RE);
            expect(step.conceptArrow.to).toMatch(SQUARE_RE);
          }
          if (step.challengeType === "spot_square") {
            expect(step.targetSquare, `Missing targetSquare in ${node.id} step ${i}`).toBeTruthy();
            expect(step.targetSquare).toMatch(SQUARE_RE);
            expect(step.spotPrompt?.en && step.spotPrompt?.fr && step.spotPrompt?.ar).toBeTruthy();
            const nextStep = node.steps[i + 1];
            if (nextStep && nextStep.expectedSan === step.expectedSan) {
              const probe = new Chess(chess.fen());
              expect(
                probe.move(step.expectedSan),
                `Illegal expectedSan ${step.expectedSan} on spot_square in ${node.id} (${chess.fen()})`
              ).toBeTruthy();
              continue;
            }
          }
          if (step.challengeType === "plan_quiz") {
            expect(step.planQuiz, `Missing planQuiz in ${node.id} step ${i}`).toBeTruthy();
            expect(step.planQuiz!.options.length).toBeGreaterThanOrEqual(2);
            expect(step.planQuiz!.options.filter((o) => o.isCorrect)).toHaveLength(1);
            const nextStep = node.steps[i + 1];
            if (nextStep && nextStep.expectedSan === step.expectedSan) {
              const probe = new Chess(chess.fen());
              expect(
                probe.move(step.expectedSan),
                `Illegal expectedSan ${step.expectedSan} on plan_quiz in ${node.id} (${chess.fen()})`
              ).toBeTruthy();
              continue;
            }
          }

          expect(
            chess.move(step.expectedSan),
            `Illegal expectedSan "${step.expectedSan}" in ${course.id}/${node.id} step ${i} FEN=${chess.fen()}`
          ).toBeTruthy();
          if (step.opponentReplySan) {
            expect(
              chess.move(step.opponentReplySan),
              `Illegal opponentReplySan "${step.opponentReplySan}" in ${course.id}/${node.id} step ${i} FEN=${chess.fen()}`
            ).toBeTruthy();
          }
        }
      }
    }
  });

  it("matches mistake patterns and weakest phase in isSkillRecommendedForProfile", () => {
    const profile: CoachPlayerProfile = {
      id: "latest",
      sourcePlatform: "lichess",
      lichessUsername: "test",
      chessComUsername: null,
      targetGamesCount: 100,
      totalGamesAnalyzed: 100,
      overallRecord: { wins: 45, draws: 10, losses: 45, winRatePct: 45 },
      avgGameLengthMoves: 34,
      earlyLossesBeforeMove15: 8,
      timeTroubleBlunders: 12,
      phaseAccuracy: { opening: 84, middlegame: 79, endgame: 61 },
      weakestOpenings: [],
      topMistakePatterns: [
        { patternKey: "king_safety", count: 14, avgCpLoss: 240, sampleMoves: [] },
      ],
      worstSampleGames: [],
      analyzedAt: new Date().toISOString(),
    };

    const oppCastling = SKILL_COURSES.find((c) => c.id === "skill_opposite_castling")!;
    const rook7th = SKILL_COURSES.find((c) => c.id === "skill_rook_7th")!;
    const horus = SKILL_COURSES.find((c) => c.id === "skill_horus_gambit")!;

    expect(isSkillRecommendedForProfile(oppCastling, profile)).toBe(true);
    expect(isSkillRecommendedForProfile(rook7th, profile)).toBe(true);
    expect(isSkillRecommendedForProfile(horus, profile)).toBe(false);
    expect(isSkillRecommendedForProfile(oppCastling, null)).toBe(false);
  });

  it("cleanly partitions Endgame courses into pawn_endgames and piece_endgames", () => {
    const pawns = ENDGAME_COURSES.filter((c) => getEndgameGroupForCourse(c) === "pawn_endgames");
    const pieces = ENDGAME_COURSES.filter((c) => getEndgameGroupForCourse(c) === "piece_endgames");
    expect(pawns.some((c) => c.id === "end_opposition")).toBe(true);
    expect(pawns.some((c) => c.id === "end_passed_pawn")).toBe(true);
    expect(pieces.some((c) => c.id === "end_rook")).toBe(true);
    expect(pieces.some((c) => c.id === "end_bishop")).toBe(true);
    expect(pawns.length + pieces.length).toBe(ENDGAME_COURSES.length);
  });
});
