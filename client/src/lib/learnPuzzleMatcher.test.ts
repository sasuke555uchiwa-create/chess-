import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  getMatchingPuzzlesForCourse,
  getPuzzleCriteriaForCourse,
} from "./learnPuzzleMatcher";
import { SKILL_COURSES } from "./skillCourses";
import { ENDGAME_COURSES, FUNDAMENTALS_COURSES } from "./extraLearnCourses";
import { CURATED_OPENING_COURSES } from "./openingCourses";
import { EXTRA_OPENING_COURSES } from "./extraLearnCourses";

describe("learnPuzzleMatcher", () => {
  it("maps openings, endgames, fundamentals, and skills to relevant puzzle themes/tags", () => {
    const rookEnd = ENDGAME_COURSES.find((c) => c.id === "end_rook")!;
    expect(getPuzzleCriteriaForCourse(rookEnd).themes).toContain("rookEndgame");

    const bishopEnd = ENDGAME_COURSES.find((c) => c.id === "end_bishop")!;
    expect(getPuzzleCriteriaForCourse(bishopEnd).themes).toContain("bishopEndgame");

    const sicilian = [...CURATED_OPENING_COURSES, ...EXTRA_OPENING_COURSES].find((c) =>
      c.id.includes("sicilian")
    )!;
    expect(getPuzzleCriteriaForCourse(sicilian).openingTags).toContain("Sicilian_Defense");

    const horus = SKILL_COURSES.find((c) => c.id === "skill_horus_gambit")!;
    expect(getPuzzleCriteriaForCourse(horus).themes).toContain("attackingF2F7");
  });

  it("returns 3 strictly legal TacticalPuzzle objects for every single Learn course", () => {
    const allCourses = [
      ...CURATED_OPENING_COURSES,
      ...EXTRA_OPENING_COURSES,
      ...FUNDAMENTALS_COURSES,
      ...ENDGAME_COURSES,
      ...SKILL_COURSES,
    ];
    for (const course of allCourses) {
      const matched = getMatchingPuzzlesForCourse(course, { count: 3 });
      expect(matched, `Course ${course.id} must match 3 puzzles`).toHaveLength(3);

      const seenIds = new Set<string>();
      for (const pz of matched) {
        expect(seenIds.has(pz.id)).toBe(false);
        seenIds.add(pz.id);
        const chess = new Chess(pz.fenBefore);
        expect(chess.turn()).toBe(pz.color);
        const firstMove = chess.move({
          from: pz.bestMoveUci.slice(0, 2),
          to: pz.bestMoveUci.slice(2, 4),
          promotion: pz.bestMoveUci.length > 4 ? pz.bestMoveUci[4] : undefined,
        });
        expect(firstMove, `Illegal bestMoveUci ${pz.bestMoveUci} for ${pz.id}`).toBeTruthy();
        expect(firstMove?.san).toBe(pz.bestMoveSan);
      }
    }
  });
});
