import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  SKILL_COURSES,
  SKILL_GROUPS,
  getEndgameGroupForCourse,
  isSkillRecommendedForProfile,
} from "./skillCourses";
import { ENDGAME_COURSES, FUNDAMENTALS_COURSES } from "./extraLearnCourses";
import type { CoachPlayerProfile } from "@shared/chess";
import type { OpeningCourseDefinition } from "./openingCourses";

const SQUARE_RE = /^[a-h][1-8]$/;

function assertCourseLegality(courses: OpeningCourseDefinition[]) {
  for (const course of courses) {
    expect(() => new Chess(course.previewFen), `Invalid previewFen in ${course.id}`).not.toThrow();

    if (course.previewArrow) {
      expect(course.previewArrow.from).toMatch(SQUARE_RE);
      expect(course.previewArrow.to).toMatch(SQUARE_RE);
    }

    for (const node of course.nodes) {
      const chess = node.setupFen ? new Chess(node.setupFen) : new Chess();
      for (const san of node.setupMovesSan) {
        expect(chess.move(san), `Illegal setup move ${san} in ${course.id}/${node.id}`).toBeTruthy();
      }

      for (let i = 0; i < node.steps.length; i++) {
        const step = node.steps[i];
        if (step.conceptArrow) {
          expect(step.conceptArrow.from).toMatch(SQUARE_RE);
          expect(step.conceptArrow.to).toMatch(SQUARE_RE);
        }
        if (step.challengeType === "spot_square") {
          expect(step.targetSquare, `Missing targetSquare in ${course.id}/${node.id} step ${i}`).toBeTruthy();
          expect(step.targetSquare).toMatch(SQUARE_RE);
          expect(step.spotPrompt?.en && step.spotPrompt?.fr && step.spotPrompt?.ar).toBeTruthy();
          const nextStep = node.steps[i + 1];
          if (nextStep && nextStep.expectedSan === step.expectedSan) {
            const probe = new Chess(chess.fen());
            expect(
              probe.move(step.expectedSan),
              `Illegal expectedSan ${step.expectedSan} on spot_square in ${course.id}/${node.id} (${chess.fen()})`
            ).toBeTruthy();
            continue;
          }
        }
        if (step.challengeType === "plan_quiz") {
          expect(step.planQuiz, `Missing planQuiz in ${course.id}/${node.id} step ${i}`).toBeTruthy();
          expect(step.planQuiz!.options.length).toBeGreaterThanOrEqual(2);
          expect(step.planQuiz!.options.filter((o) => o.isCorrect)).toHaveLength(1);
          const nextStep = node.steps[i + 1];
          if (nextStep && nextStep.expectedSan === step.expectedSan) {
            const probe = new Chess(chess.fen());
            expect(
              probe.move(step.expectedSan),
              `Illegal expectedSan ${step.expectedSan} on plan_quiz in ${course.id}/${node.id} (${chess.fen()})`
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
}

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

  it("includes all 22 skill courses with at least 3 distinct nodes each", () => {
    expect(SKILL_COURSES.length).toBeGreaterThanOrEqual(22);
    const horus = SKILL_COURSES.find((c) => c.id === "skill_horus_gambit");
    expect(horus).toBeDefined();
    expect(horus?.skillGroup).toBe("fun_bonus");
    expect(horus?.isFunBonus).toBe(true);
    expect(horus?.loreQuote?.ar).toContain("حورس");
    expect(horus?.loreQuote?.ar).toContain("d²");
    expect(horus?.nodes.length).toBe(4);

    // Verify Horus Gambit rebuilt positions strictly
    const totalHorusSteps = horus!.nodes.reduce((sum, n) => sum + n.steps.length, 0);
    expect(totalHorusSteps).toBeGreaterThanOrEqual(8);
    expect(totalHorusSteps).toBeLessThanOrEqual(10);

    for (const node of horus!.nodes) {
      expect(node.horusMetrics, `${node.id} missing horusMetrics`).toBeDefined();
      expect(node.horusMetrics!.distanceSquares).toBeGreaterThanOrEqual(6);
      const lastStep = node.steps[node.steps.length - 1];
      expect(lastStep.challengeType).toBe("play_move");
      expect(lastStep.prepareArrow?.color, `${node.id} missing colored sniper arrow`).toMatch(/^#(F59E0B|06B6D4)$/i);

      const chess = new Chess(node.setupFen);
      for (const san of node.setupMovesSan) {
        const sm = chess.move(san);
        expect(sm, `Illegal setup move ${san} in ${node.id}`).toBeTruthy();
      }
      if (node.horusMetrics!.activeCheck) {
        expect(chess.inCheck(), `${node.id} claims activeCheck but King is not in check`).toBe(true);
      }
      const mv = chess.move(lastStep.expectedSan);
      expect(mv, `Illegal Horus move ${lastStep.expectedSan} in ${node.id}`).toBeTruthy();
      expect(mv?.captured, `${node.id} should capture the sniper queen`).toBe("q");

      // Confirm target queen had zero Black defenders before capture
      const pre = new Chess(node.setupFen);
      for (const san of node.setupMovesSan) pre.move(san);
      expect(pre.attackers(mv!.to, "b"), `${node.id} target ${mv!.to} must be undefended`).toEqual([]);
    }

    const ids = new Set<string>();
    for (const c of SKILL_COURSES) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.category).toBe("skills");
      expect(c.title.en && c.title.fr && c.title.ar).toBeTruthy();
      expect(c.subtitle.en && c.subtitle.fr && c.subtitle.ar).toBeTruthy();
      expect(c.nodes.length, `${c.id} must have >= 3 nodes`).toBeGreaterThanOrEqual(3);
    }
  });

  it("expands all 4 Fundamentals and 4 Endgames courses to 4 progressive nodes each", () => {
    expect(FUNDAMENTALS_COURSES).toHaveLength(4);
    expect(ENDGAME_COURSES).toHaveLength(4);
    for (const c of [...FUNDAMENTALS_COURSES, ...ENDGAME_COURSES]) {
      expect(c.nodes.length, `${c.id} should have >= 4 nodes`).toBeGreaterThanOrEqual(4);
    }
  });

  it("mixes play_move, spot_square, and plan_quiz generously across Skills, Fundamentals, and Endgames", () => {
    const all = [...SKILL_COURSES, ...FUNDAMENTALS_COURSES, ...ENDGAME_COURSES];
    let totalSteps = 0;
    let nonPlayMoveSteps = 0;
    let spotCount = 0;
    let quizCount = 0;
    let totalNodes = 0;
    let nodesWithVariety = 0;
    for (const c of all) {
      for (const n of c.nodes) {
        totalNodes++;
        let hasVar = false;
        for (const s of n.steps) {
          totalSteps++;
          if (s.challengeType === "spot_square") {
            spotCount++;
            nonPlayMoveSteps++;
            hasVar = true;
          } else if (s.challengeType === "plan_quiz") {
            quizCount++;
            nonPlayMoveSteps++;
            hasVar = true;
          }
        }
        if (hasVar) nodesWithVariety++;
      }
    }
    expect(spotCount).toBeGreaterThanOrEqual(30);
    expect(quizCount).toBeGreaterThanOrEqual(30);
    expect(nodesWithVariety / totalNodes).toBeGreaterThanOrEqual(0.65);
    expect(nonPlayMoveSteps / totalSteps).toBeGreaterThanOrEqual(0.2);
  });

  it("keeps every Skills, Fundamentals, and Endgames course FEN, move, reply, arrow, and targetSquare 100% legal in chess.js", () => {
    assertCourseLegality(SKILL_COURSES);
    assertCourseLegality(FUNDAMENTALS_COURSES);
    assertCourseLegality(ENDGAME_COURSES);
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
