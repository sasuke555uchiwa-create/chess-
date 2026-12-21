import { Chess } from "chess.js";
import { getLocalBookNextMoves } from "./openingBook";
import {
  computeMovePreparationArrow,
  getQuickMoveWhy,
  getStrategicMoveClue,
} from "./learnStrategicHints";
import type {
  CourseTierId,
  OpeningCourseDefinition,
  OpeningCourseNode,
  OpeningDrillStep,
} from "./openingCourses";

/**
 * Target minimum total depth (in plies, setup + steps) per learning tier:
 * - Beginner (مبتدئ): 3–4 full moves (6–8 plies)
 * - Amateur  (هاوٍ): 5–7 full moves (10–14 plies)
 * - Club     (متقدم): 8–10 full moves (16–20 plies)
 * - Master   (أستاذ): 10–14 full moves (20–28 plies)
 */
export const TIER_TARGET_DEPTH_PLIES: Record<
  CourseTierId,
  { min: number; max: number }
> = {
  beginner: { min: 6, max: 8 },
  amateur: { min: 10, max: 14 },
  club: { min: 16, max: 20 },
  master: { min: 20, max: 28 },
};

function boardTurnCastlingKey(fen: string): string {
  const parts = (fen || "").trim().split(/\s+/);
  return parts.length >= 3 ? `${parts[0]}|${parts[1]}|${parts[2]}` : fen;
}

function nodeTotalPlies(node: OpeningCourseNode): number {
  return (
    node.setupMovesSan.length +
    node.steps.reduce(
      (sum, s) => sum + 1 + (s.opponentReplySan ? 1 : 0),
      0
    )
  );
}

function findLineExtensionPlies(
  fen: string,
  course: OpeningCourseDefinition
): string[] {
  const targetKey = boardTurnCastlingKey(fen);
  let best: string[] = [];

  for (const line of course.lines) {
    try {
      const c = line.setupFen ? new Chess(line.setupFen) : new Chess();
      for (let i = 0; i < line.lineMovesSan.length; i++) {
        const mv = c.move(line.lineMovesSan[i]);
        if (!mv) break;
        if (boardTurnCastlingKey(c.fen()) === targetKey) {
          const rest = line.lineMovesSan.slice(i + 1);
          if (rest.length > best.length) {
            best = rest;
          }
          break;
        }
      }
    } catch {
      // ignore invalid sequence
    }
  }
  return best;
}

function pickSensibleFallbackMove(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;

    const scored = legal.map((m) => {
      let score = 0;
      if (m.san === "O-O") score += 4;
      if (m.san === "O-O-O") score += 2.2;
      if (["e4", "d4", "e5", "d5"].includes(m.to)) score += 2.4;
      if (["c3", "c4", "c5", "c6", "f3", "f6"].includes(m.to)) score += 1.4;
      if (m.piece === "n" || m.piece === "b") {
        const backRank = m.color === "w" ? "1" : "8";
        if (m.from[1] === backRank) score += 2.2;
      }
      if (m.piece === "r" && ["e1", "d1", "e8", "d8"].includes(m.to)) {
        score += 1.6;
      }
      if (m.captured) score += 1.8;
      if (m.san.includes("+")) score += 0.9;
      if (m.piece === "k" && m.san !== "O-O" && m.san !== "O-O-O") score -= 3;
      if (m.piece === "q") score -= 0.4;
      // Avoid hanging pieces carelessly via 1-ply counter check
      const after = new Chess(fen);
      const played = after.move(m.san);
      if (played) {
        const oppReplies = after.moves({ verbose: true });
        if (oppReplies.some((r) => r.captured === played.piece && !["p"].includes(played.piece))) {
          score -= 2.0;
        }
      }
      return { san: m.san, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.san ?? null;
  } catch {
    return null;
  }
}

const enrichedCourseCache = new Map<string, OpeningCourseDefinition>();

/**
 * Enriches an opening course so every tier's nodes hit progressive real-theory depth:
 * Beginner (3-4 moves), Amateur (5-7 moves), Club (8-10 moves), Master (10-14 moves),
 * using the course's own curated lines first, then the local CC0 ECO book.
 * Every step also receives a strategic clue (`hint`) and tactical arrow (`prepareArrow`).
 */
export function enrichOpeningCourse(
  course: OpeningCourseDefinition
): OpeningCourseDefinition {
  // Do not force-extend dynamic personal courses or fundamentals/endgames beyond authored depth
  if (
    course.isDynamicPersonal ||
    course.category === "fundamentals" ||
    course.category === "endgames"
  ) {
    return course;
  }

  const cacheKey = `${course.id}:${course.nodes.length}:${course.lines.length}`;
  const cached = enrichedCourseCache.get(cacheKey);
  if (cached) return cached;

  const enrichedNodes: OpeningCourseNode[] = course.nodes.map((node) => {
    const targetMin = TIER_TARGET_DEPTH_PLIES[node.tier]?.min ?? 6;
    const baseSteps: OpeningDrillStep[] = node.steps.map((s) => ({ ...s }));
    const chess = node.setupFen ? new Chess(node.setupFen) : new Chess();

    for (const san of node.setupMovesSan) {
      if (!chess.move(san)) break;
    }

    // Annotate authored steps with hint + prepareArrow if absent
    for (const step of baseSteps) {
      const fenBefore = chess.fen();
      if (!step.hint) {
        step.hint = {
          en: getStrategicMoveClue(fenBefore, step.expectedSan, "en"),
          fr: getStrategicMoveClue(fenBefore, step.expectedSan, "fr"),
          ar: getStrategicMoveClue(fenBefore, step.expectedSan, "ar"),
        };
      }
      if (!step.prepareArrow) {
        const arr = computeMovePreparationArrow(fenBefore, step.expectedSan);
        if (arr) step.prepareArrow = arr;
      }
      if (!chess.move(step.expectedSan)) break;
      if (step.opponentReplySan && !chess.move(step.opponentReplySan)) break;
    }

    // Extend node cleanly until it reaches the tier's minimum progressive depth
    let currentPlies = nodeTotalPlies({ ...node, steps: baseSteps });

    if (currentPlies < targetMin && !chess.isGameOver()) {
      const maxStepsToAdd = 8;
      let addedSteps = 0;

      // Prefer matching tail from course's own curated variations
      let queue = findLineExtensionPlies(chess.fen(), course);
      let qIdx = 0;

      const popNextSan = (curFen: string): string | null => {
        if (qIdx < queue.length) {
          const candidate = queue[qIdx++];
          try {
            const test = new Chess(curFen);
            if (test.move(candidate)) return candidate;
          } catch {
            // fall through to book
          }
        }
        const local = getLocalBookNextMoves(curFen);
        if (local.moves[0]?.san) return local.moves[0].san;
        return pickSensibleFallbackMove(curFen);
      };

      // If the last authored step stopped right on the player's move, add its opponent reply first
      const lastStep = baseSteps[baseSteps.length - 1];
      if (lastStep && !lastStep.opponentReplySan && !chess.isGameOver()) {
        const replyCandidate = popNextSan(chess.fen());
        if (replyCandidate) {
          try {
            const r = chess.move(replyCandidate);
            if (r) {
              lastStep.opponentReplySan = r.san;
              currentPlies += 1;
            }
          } catch {
            // ignore invalid reply
          }
        }
      }

      while (currentPlies < targetMin && addedSteps < maxStepsToAdd) {
        if (chess.isGameOver()) break;
        const fenBefore = chess.fen();
        const playerSan = popNextSan(fenBefore);
        if (!playerSan) break;

        let played: ReturnType<Chess["move"]> | null;
        try {
          played = chess.move(playerSan);
        } catch {
          break;
        }
        if (!played) break;

        const hint = {
          en: getStrategicMoveClue(fenBefore, played.san, "en"),
          fr: getStrategicMoveClue(fenBefore, played.san, "fr"),
          ar: getStrategicMoveClue(fenBefore, played.san, "ar"),
        };
        const explanation = {
          en: getQuickMoveWhy(fenBefore, played.san, "en"),
          fr: getQuickMoveWhy(fenBefore, played.san, "fr"),
          ar: getQuickMoveWhy(fenBefore, played.san, "ar"),
        };
        const prepareArrow =
          computeMovePreparationArrow(fenBefore, played.san) ?? undefined;

        currentPlies += 1;

        // Grab opponent reply when available so next step stays on player's turn
        let oppReplySan: string | undefined;
        if (!chess.isGameOver() && currentPlies < TIER_TARGET_DEPTH_PLIES[node.tier].max) {
          const replyCandidate = popNextSan(chess.fen());
          if (replyCandidate) {
            try {
              const r = chess.move(replyCandidate);
              if (r) {
                oppReplySan = r.san;
                currentPlies += 1;
              }
            } catch {
              // stop replying gracefully
            }
          }
        }

        baseSteps.push({
          expectedSan: played.san,
          opponentReplySan: oppReplySan,
          explanation,
          hint,
          prepareArrow,
        });
        addedSteps++;

        // If we hit the end of a queue branch, check if another course line matches the new FEN
        if (qIdx >= queue.length) {
          queue = findLineExtensionPlies(chess.fen(), course);
          qIdx = 0;
        }
      }
    }

    return {
      ...node,
      steps: baseSteps,
    };
  });

  const result: OpeningCourseDefinition = {
    ...course,
    nodes: enrichedNodes,
  };
  enrichedCourseCache.set(cacheKey, result);
  return result;
}
