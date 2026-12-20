import type {
  AnalyzedMove,
  AppLanguage,
  GameReviewResult,
} from "@shared/chess";
import {
  getCoachPersona,
  type CoachPersonaId,
} from "@shared/coachPersonas";
import type { CoachEvent } from "./coach-state-map";

export interface CoachRetrySignal {
  active: boolean;
  targetPly: number;
  status: "prompt" | "wrong" | "solved";
}

export interface CoachEventContext {
  analyzedMove: AnalyzedMove | null;
  review: GameReviewResult | null;
  currentPly: number;
  isAnalyzing?: boolean;
  isBranchEvaluating?: boolean;
  isPlayingFollowUp?: boolean;
  isAskingAi?: boolean;
  justReceivedAi?: boolean;
  retryState?: CoachRetrySignal | null;
}

/**
 * Resolves the highest-priority CoachEvent following the coach pack hierarchy:
 * 1. Game end events (at the final ply of the game)
 * 2. User interaction events (retry challenge prompt/correct/incorrect)
 * 3. Tactical / teaching events (checkmate, fork, lost piece, follow-up, opening intro)
 * 4. Engine / thinking status
 * 5. Otherwise null (so move classification determines the expression).
 */
export function resolveCoachEvent(ctx: CoachEventContext): CoachEvent | null {
  const {
    analyzedMove,
    review,
    currentPly,
    isAnalyzing = false,
    isBranchEvaluating = false,
    isPlayingFollowUp = false,
    isAskingAi = false,
    retryState = null,
  } = ctx;

  // Priority 1: Active retry interaction
  if (retryState?.active) {
    if (retryState.status === "solved") return "retry_correct";
    if (retryState.status === "wrong") return "retry_incorrect";
    return "retry_prompt";
  }

  // Priority 1.5: Game End at the last mainline move
  if (
    review &&
    analyzedMove &&
    review.moves.length > 0 &&
    currentPly === review.moves.length
  ) {
    const isCheckmate = analyzedMove.san.includes("#");
    const result = review.result;
    if (isCheckmate) {
      if (result === "1-0") {
        return analyzedMove.color === "w" ? "checkmate_won" : "checkmate_lost";
      }
      if (result === "0-1") {
        return analyzedMove.color === "b" ? "checkmate_won" : "checkmate_lost";
      }
      return "checkmate_won";
    }
    if (result === "1-0" || result === "0-1") {
      return "win";
    }
    if (result === "1/2-1/2" || result === "½-½") {
      return "draw";
    }
  }

  // Priority 2: Engine calculation / AI thinking
  if (isAnalyzing || isBranchEvaluating || isAskingAi) {
    return "waiting_analysis";
  }

  // Priority 3: Playing a tactical follow-up line
  if (isPlayingFollowUp) {
    return "show_best_line";
  }

  // Priority 3: Tactical / teaching highlights (only when move is NOT a clear blunder/brilliant so
  // the core classification expression shines through on big moments unless it's mate/fork!)
  if (analyzedMove) {
    const tagLower = `${analyzedMove.tacticalTagAr || ""} ${analyzedMove.explanationAr || ""}`.toLowerCase();

    if (
      analyzedMove.san.includes("#") ||
      (analyzedMove.evalAfter.mate !== null &&
        Math.abs(analyzedMove.evalAfter.mate) <= 3 &&
        analyzedMove.classification !== "blunder")
    ) {
      return "show_checkmate";
    }

    if (
      analyzedMove.classification === "good" ||
      analyzedMove.classification === "best" ||
      analyzedMove.classification === "excellent" ||
      analyzedMove.classification === "book"
    ) {
      if (/fork|شوكة|fourchette/.test(tagLower)) {
        return "show_fork";
      }
      if (analyzedMove.moveNumber <= 3 && analyzedMove.classification === "book") {
        return "opening_intro";
      }
    }

    if (
      (analyzedMove.classification === "mistake" ||
        analyzedMove.classification === "miss") &&
      /hang|hanging|undefended|معلق|مكشوف|sans défense|en prise/.test(tagLower)
    ) {
      return "show_lost_piece";
    }
  }

  return null;
}

/**
 * Returns the short, lively, personality-specific reaction line for the active coach.
 * Returns null if the coach persona prefers pure objective engine copy.
 */
export function getCoachPersonalityQuip(params: {
  coachId: CoachPersonaId;
  language: AppLanguage;
  event: CoachEvent | null;
  classification?: AnalyzedMove["classification"] | null;
  isWelcome?: boolean;
}): string | null {
  const { coachId, language, event, classification, isWelcome = false } = params;
  const persona = getCoachPersona(coachId);

  if (isWelcome) {
    return persona.eventQuips.idle_welcome?.[language] ?? null;
  }

  if (event && persona.eventQuips[event]) {
    return persona.eventQuips[event][language] ?? null;
  }

  if (classification && persona.moveQuips[classification]) {
    return persona.moveQuips[classification]?.[language] ?? null;
  }

  return null;
}

/**
 * Resolves the subtle CSS animation class for a coach expression state.
 */
export function getCoachMotionClass(params: {
  state: string;
  isSpeaking: boolean;
  animationsAllowed: boolean;
}): string {
  const { state, isSpeaking, animationsAllowed } = params;
  if (!animationsAllowed) return "";
  if (state === "celebrate" || state === "proud") return "coach-anim-celebrate";
  if (state === "shocked") return "coach-anim-shocked";
  if (state === "thinking" || state === "deep_thinking") return "coach-anim-think";
  if (isSpeaking) return "coach-anim-speaking";
  return "coach-anim-idle";
}
