import type { AnalyzedMove, MoveClassification } from "@shared/chess";
import {
  extractMoveClocksFromPgn,
  isTimeTroubleClock,
  type ParsedMoveStep,
} from "./pgnUtils";

export interface BoardArrowSpec {
  from: string;
  to: string;
  color?: string;
  opacity?: number;
  dashed?: boolean;
}

export interface TacticalArrowSequence {
  bestMoveArrow: { from: string; to: string; color?: string } | null;
  threatArrow: {
    from: string;
    to: string;
    color?: "orange" | "red" | "purple" | "amber" | "teal";
  } | null;
  secondaryArrows: BoardArrowSpec[];
}

function uciToArrow(uci: string | null | undefined): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2).toLowerCase();
  const to = uci.slice(2, 4).toLowerCase();
  if (from === to) return null;
  return { from, to };
}

function sameArrow(
  a: { from: string; to: string } | null | undefined,
  b: { from: string; to: string } | null | undefined
): boolean {
  if (!a || !b) return false;
  return a.from === b.from && a.to === b.to;
}

export function isTacticalHighlightMove(cls: MoveClassification | null | undefined): boolean {
  return cls === "tricky" || cls === "brilliant" || cls === "blunder" || cls === "mistake" || cls === "miss";
}

export function isImperfectClassification(cls: MoveClassification | null | undefined): boolean {
  return cls === "inaccuracy" || cls === "mistake" || cls === "miss" || cls === "blunder";
}

/**
 * Builds primary (solid) + secondary (translucent) 2-step tactical arrow sequences
 * for Game Review moves (especially !?, !!, ??, ?, and CoachCard hints).
 */
export function buildTacticalArrowSequence(params: {
  analyzedMove: AnalyzedMove | null | undefined;
  freeLinePvUci?: string[];
  showBestMoveArrow: boolean;
  isRetryingUnsolved?: boolean;
  isFollowUpMode?: boolean;
  isBranchEvaluating?: boolean;
}): TacticalArrowSequence {
  const {
    analyzedMove,
    freeLinePvUci = [],
    showBestMoveArrow,
    isRetryingUnsolved = false,
    isFollowUpMode = false,
    isBranchEvaluating = false,
  } = params;

  if (isRetryingUnsolved || !showBestMoveArrow || isBranchEvaluating) {
    return { bestMoveArrow: null, threatArrow: null, secondaryArrows: [] };
  }

  // During active Coach follow-up playback, show 2-step preview arrows from live PV
  if (isFollowUpMode) {
    const first = uciToArrow(freeLinePvUci[0]);
    const second = uciToArrow(freeLinePvUci[1]);
    return {
      bestMoveArrow: first ? { ...first, color: "#6BB644" } : null,
      threatArrow: null,
      secondaryArrows:
        second && !sameArrow(first, second)
          ? [{ ...second, color: "#9ED870", opacity: 0.52 }]
          : [],
    };
  }

  const replyPv =
    analyzedMove?.replyPvUci && analyzedMove.replyPvUci.length > 0
      ? analyzedMove.replyPvUci
      : freeLinePvUci;

  // Imperfect moves (inaccuracy, mistake, miss, blunder):
  // - green solid arrow = best move that should have been played
  // - red/orange solid threat arrow = opponent's refutation step 1
  // - red/orange translucent secondary arrow = refutation step 2
  if (analyzedMove && isImperfectClassification(analyzedMove.classification)) {
    const best = uciToArrow(analyzedMove.bestMoveUci);
    const refutationStep1 = uciToArrow(analyzedMove.bestReplyUci ?? replyPv[0]);
    const refutationStep2 = uciToArrow(replyPv[1] ?? replyPv[2]);
    const isBlunderOrMiss =
      analyzedMove.classification === "blunder" ||
      analyzedMove.classification === "miss";

    const threat =
      refutationStep1 && !sameArrow(best, refutationStep1)
        ? {
            ...refutationStep1,
            color: (isBlunderOrMiss ? "red" : "orange") as "red" | "orange",
          }
        : null;

    const secondaryArrows: BoardArrowSpec[] = [];
    if (
      (isBlunderOrMiss || analyzedMove.classification === "mistake") &&
      refutationStep2 &&
      !sameArrow(best, refutationStep2) &&
      !sameArrow(threat, refutationStep2)
    ) {
      secondaryArrows.push({
        ...refutationStep2,
        color: isBlunderOrMiss ? "#EF4444" : "#F59E0B",
        opacity: 0.48,
      });
    }

    return {
      bestMoveArrow: best ? { ...best, color: "#6BB644" } : null,
      threatArrow: threat,
      secondaryArrows,
    };
  }

  // Tricky (!?): amber/purple primary tactical threat + translucent 2nd-step follow-up
  if (analyzedMove?.classification === "tricky") {
    const step1 = uciToArrow(analyzedMove.bestReplyUci ?? replyPv[0]);
    const step2 = uciToArrow(replyPv[1]);
    return {
      bestMoveArrow: null,
      threatArrow: step1 ? { ...step1, color: "amber" } : null,
      secondaryArrows:
        step2 && !sameArrow(step1, step2)
          ? [{ ...step2, color: "#F59E0B", opacity: 0.52 }]
          : [],
    };
  }

  // Brilliant (!!): teal primary crushing continuation + translucent 2nd-step follow-up
  if (analyzedMove?.classification === "brilliant") {
    const step1 = uciToArrow(analyzedMove.bestReplyUci ?? replyPv[0]);
    const step2 = uciToArrow(replyPv[1]);
    return {
      bestMoveArrow: step1 ? { ...step1, color: "#26C2A3" } : null,
      threatArrow: null,
      secondaryArrows:
        step2 && !sameArrow(step1, step2)
          ? [{ ...step2, color: "#26C2A3", opacity: 0.48 }]
          : [],
    };
  }

  // Default: single best move arrow
  const nextBest = uciToArrow(analyzedMove?.bestReplyUci ?? freeLinePvUci[0]);
  return {
    bestMoveArrow: nextBest,
    threatArrow: null,
    secondaryArrows: [],
  };
}

export interface MoveClockEntry {
  clockSec: number | null;
  timeSpentSec: number | null;
  isTimeTroubleBlunder: boolean;
}

export function isTimeTroubleMistake(
  cls: MoveClassification | null | undefined,
  clockSec: number | null | undefined,
  baseSeconds: number | null | undefined,
  flagged?: boolean
): boolean {
  const isError = cls === "blunder" || cls === "mistake" || cls === "miss";
  if (!isError) return false;
  if (flagged) return true;
  return isTimeTroubleClock(clockSec, baseSeconds);
}

/**
 * Resolves per-ply clock & time-spent entries from either analyzed moves or
 * the raw PGN (so previously saved games immediately display time bars).
 */
export function resolveMoveClockEntries(
  moves: Array<ParsedMoveStep | AnalyzedMove>,
  pgn?: string | null
): {
  hasAnyClockData: boolean;
  maxTimeSpentSec: number;
  baseSeconds: number | null;
  byPly: Map<number, MoveClockEntry>;
} {
  const extracted = pgn ? extractMoveClocksFromPgn(pgn) : null;
  const byPly = new Map<number, MoveClockEntry>();
  let hasAnyClockData = false;
  let maxTimeSpentSec = 0;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const moveClock = "clockSec" in m ? m.clockSec ?? null : null;
    const moveSpent = "timeSpentSec" in m ? m.timeSpentSec ?? null : null;
    const plyIdx = Math.max(0, m.ply - 1);
    const clockSec = moveClock ?? extracted?.clocksSec[plyIdx] ?? null;
    const timeSpentSec = moveSpent ?? extracted?.timeSpentSec[plyIdx] ?? null;
    const cls = "classification" in m ? m.classification : null;
    const flagged = "isTimeTrouble" in m ? m.isTimeTrouble : false;

    if (clockSec !== null || timeSpentSec !== null) {
      hasAnyClockData = true;
    }
    if (timeSpentSec !== null && timeSpentSec > maxTimeSpentSec) {
      maxTimeSpentSec = timeSpentSec;
    }

    byPly.set(m.ply, {
      clockSec,
      timeSpentSec,
      isTimeTroubleBlunder: isTimeTroubleMistake(
        cls,
        clockSec,
        extracted?.baseSeconds ?? null,
        flagged
      ),
    });
  }

  return {
    hasAnyClockData,
    maxTimeSpentSec: Math.max(1, maxTimeSpentSec),
    baseSeconds: extracted?.baseSeconds ?? null,
    byPly,
  };
}
