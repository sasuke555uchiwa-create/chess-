import { Chess } from "chess.js";
import type { TacticalPuzzle, UnifiedPuzzle } from "@shared/chess";
import type { OpeningCourseDefinition } from "./openingCourses";
import {
  applyPuzzleSetupMove,
  getCombinedSeedPuzzles,
  type UnifiedPuzzleThemeId,
} from "./puzzleSources";

export interface CoursePuzzleMatchCriteria {
  themes: UnifiedPuzzleThemeId[];
  openingTags: string[];
}

/**
 * Maps any Learn course (Opening, Fundamental, Endgame, or Skill)
 * to matching canonical Lichess-style puzzle themes and opening tags.
 */
export function getPuzzleCriteriaForCourse(
  course: OpeningCourseDefinition
): CoursePuzzleMatchCriteria {
  const id = course.id.toLowerCase();
  const eco = course.eco.toUpperCase();
  const themes: UnifiedPuzzleThemeId[] = [];
  const openingTags: string[] = [];

  // Opening courses
  if (id.includes("sicilian") || eco.startsWith("B")) {
    openingTags.push("Sicilian_Defense");
    themes.push("exposedKing", "attackingF2F7", "sacrifice");
  } else if (id.includes("french") || eco.startsWith("C0") || eco.startsWith("C1")) {
    openingTags.push("French_Defense");
    themes.push("pin", "removingDefender", "sacrifice");
  } else if (id.includes("caro") || eco.startsWith("B1")) {
    openingTags.push("Caro-Kann_Defense");
    themes.push("fork", "pin", "deflection");
  } else if (id.includes("italian") || eco.startsWith("C5")) {
    openingTags.push("Italian_Game");
    themes.push("attackingF2F7", "sacrifice", "pin");
  } else if (id.includes("ruy") || id.includes("spanish") || eco.startsWith("C6") || eco.startsWith("C7")) {
    openingTags.push("Ruy_Lopez");
    themes.push("pin", "discoveredAttack", "fork");
  } else if (id.includes("london") || id.includes("queens_gambit") || id.includes("qgd") || eco.startsWith("D")) {
    openingTags.push("Queens_Gambit_Declined", "Queens_Gambit", "London_System");
    themes.push("pin", "deflection", "advantage");
  } else if (id.includes("kings_gambit") || eco.startsWith("C3")) {
    openingTags.push("Kings_Gambit");
    themes.push("attackingF2F7", "exposedKing", "sacrifice");
  } else if (id.includes("scandinavian") || eco.startsWith("B0")) {
    openingTags.push("Scandinavian_Defense");
    themes.push("fork", "pin", "discoveredAttack");
  }

  // Endgame courses
  if (id === "end_rook") {
    themes.push("rookEndgame", "passedPawn", "skewer");
  } else if (id === "end_bishop") {
    themes.push("bishopEndgame", "passedPawn", "zugzwang");
  } else if (id === "end_opposition" || id === "end_passed_pawn") {
    themes.push("passedPawn", "zugzwang", "advantage");
  }

  // Fundamental courses
  if (id === "fund_center") {
    themes.push("fork", "pin", "discoveredAttack");
  } else if (id === "fund_king_safety") {
    themes.push("attackingF2F7", "exposedKing", "backRankMate");
  } else if (id === "fund_outposts") {
    themes.push("quietMove", "fork", "advantage");
  } else if (id === "fund_open_files") {
    themes.push("backRankMate", "skewer", "discoveredAttack");
  }

  // Skill courses by exact id / group
  if (id.includes("outpost")) themes.push("fork", "quietMove", "pin");
  if (id.includes("bishop_pair") || id.includes("good_bad_bishop")) {
    themes.push("bishopEndgame", "pin", "skewer");
  }
  if (id.includes("open_files") || id.includes("rook_7th")) {
    themes.push("backRankMate", "rookEndgame", "skewer");
  }
  if (id.includes("converting_advantage") || id.includes("art_of_exchanging") || id.includes("two_weaknesses")) {
    themes.push("advantage", "passedPawn", "rookEndgame");
  }
  if (id.includes("prophylaxis") || id.includes("color_complex")) {
    themes.push("defensiveMove", "quietMove", "zugzwang");
  }
  if (id.includes("space_advantage") || id.includes("piece_coordination")) {
    themes.push("intermezzo", "deflection", "advantage");
  }
  if (id.includes("opposite_castling") || id.includes("uncastled_king")) {
    themes.push("exposedKing", "attackingF2F7", "mateIn2");
  }
  if (id.includes("exchange_sacrifice")) {
    themes.push("sacrifice", "attraction", "deflection");
  }
  if (id.includes("horus_gambit")) {
    themes.push("attackingF2F7", "smotheredMate", "deflection", "exposedKing");
  }
  if (
    course.skillGroup === "pawn_structures" ||
    id.includes("minority") ||
    id.includes("iqp") ||
    id.includes("hanging") ||
    id.includes("pawn_")
  ) {
    themes.push("passedPawn", "advantage", "quietMove");
  }

  // Fallback by category if still sparse
  if (themes.length === 0) {
    if (course.category === "endgames") {
      themes.push("rookEndgame", "bishopEndgame", "passedPawn");
    } else if (course.category === "fundamentals") {
      themes.push("fork", "pin", "attackingF2F7");
    } else if (course.category === "skills") {
      themes.push("advantage", "quietMove", "pin");
    } else {
      themes.push("fork", "pin", "attackingF2F7");
    }
  }

  return {
    themes: Array.from(new Set(themes)),
    openingTags: Array.from(new Set(openingTags)),
  };
}

function toTacticalPuzzle(
  puzzle: UnifiedPuzzle,
  courseLabel: string
): TacticalPuzzle | null {
  try {
    const setup = applyPuzzleSetupMove(puzzle);
    const firstUci = setup.solutionMoves[0];
    if (!firstUci || firstUci.length < 4) return null;

    const chess = new Chess(setup.startFen);
    const moveObj = chess.move({
      from: firstUci.slice(0, 2).toLowerCase(),
      to: firstUci.slice(2, 4).toLowerCase(),
      promotion: firstUci.length > 4 ? firstUci[4].toLowerCase() : undefined,
    });
    if (!moveObj) return null;

    // Validate the remaining PV sequence cleanly in SAN for continuation display & coach explain
    const pvLine: string[] = [moveObj.san];
    for (let i = 1; i < setup.solutionMoves.length; i++) {
      const nextUci = setup.solutionMoves[i];
      if (!nextUci || nextUci.length < 4) break;
      const nextMv = chess.move({
        from: nextUci.slice(0, 2).toLowerCase(),
        to: nextUci.slice(2, 4).toLowerCase(),
        promotion: nextUci.length > 4 ? nextUci[4].toLowerCase() : undefined,
      });
      if (!nextMv) break;
      pvLine.push(nextMv.san);
    }

    const nowIso = new Date().toISOString();
    return {
      id: `learn_drill_${puzzle.id}`,
      fenBefore: setup.startFen,
      bestMoveUci: firstUci,
      bestMoveSan: moveObj.san,
      playedSan: setup.setupMove?.san ?? "",
      classification: "blunder",
      evalSwing: 280,
      gameTitle: courseLabel,
      createdAt: nowIso,
      attempts: 0,
      solved: false,
      nextReviewAt: nowIso,
      ply: 1,
      color: setup.playerColor,
      pvLine,
      verifiedDepth: 16,
    };
  } catch {
    return null;
  }
}

/**
 * Selects up to `count` (default 3) verified, strictly chess.js-legal TacticalPuzzle items
 * matching a Learn course's opening tags or tactical themes.
 * Falls back gracefully to the nearest verified pool so the Lesson Complete CTA always
 * launches a full 3-puzzle session when seed puzzles are available.
 */
export function getMatchingPuzzlesForCourse(
  course: OpeningCourseDefinition,
  options?: {
    count?: number;
    courseLabel?: string;
    poolOverride?: readonly UnifiedPuzzle[];
    seedKey?: string;
  }
): TacticalPuzzle[] {
  const count = options?.count ?? 3;
  const label = options?.courseLabel ?? course.title.en;
  const pool = options?.poolOverride ?? getCombinedSeedPuzzles();
  const criteria = getPuzzleCriteriaForCourse(course);

  const lowerThemes = new Set(criteria.themes.map((t) => t.toLowerCase()));
  const lowerTags = new Set(criteria.openingTags.map((t) => t.toLowerCase()));

  const scored = pool.map((p, idx) => {
    let score = 0;
    const pThemes = p.themes ?? [];
    const pTags = p.openingTags ?? [];

    for (const tag of pTags) {
      const lt = tag.toLowerCase();
      if (lowerTags.has(lt)) score += 6;
      else if (criteria.openingTags.some((ct) => lt.includes(ct.toLowerCase().split("_")[0]))) {
        score += 3;
      }
    }

    for (const th of pThemes) {
      const lt = th.toLowerCase();
      if (lowerThemes.has(lt)) score += 3;
    }

    // Small deterministic rotation based on optional seedKey so re-drilling gives variety
    const seedHash = (options?.seedKey ?? course.id)
      .split("")
      .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 0);
    const tieBreak = ((idx + seedHash) % Math.max(1, pool.length)) / 10000;

    return { puzzle: p, score, tieBreak };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.tieBreak - b.tieBreak;
  });

  const results: TacticalPuzzle[] = [];
  const usedIds = new Set<string>();

  for (const item of scored) {
    if (results.length >= count) break;
    if (usedIds.has(item.puzzle.id)) continue;
    const converted = toTacticalPuzzle(item.puzzle, label);
    if (!converted) continue;
    usedIds.add(item.puzzle.id);
    results.push(converted);
  }

  return results;
}
