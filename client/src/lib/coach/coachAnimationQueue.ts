export interface QueuedCoachClip {
  clip: string;
  triggerKey: string | number | null;
}

export interface CoachQueueState {
  isAnimating: boolean;
  playingClip: string | null;
  playingTriggerKey?: string | number | null;
  lastCompletedClip?: string | null;
  lastCompletedTriggerKey?: string | number | null;
  pendingReaction: QueuedCoachClip | null;
  restingLoopClip: string;
}

export type CoachQueueAction =
  | { type: "play_oneshot"; clip: string; triggerKey: string | number | null }
  | { type: "play_loop"; clip: string }
  | { type: "enqueue_only" }
  | { type: "noop" };

/**
 * Resets queue state cleanly so StrictMode remounts, unmounts, or media errors
 * can never leave CoachAvatar permanently locked in an animating state.
 */
export function resetCoachQueue(restingLoopClip = "idle_calm"): CoachQueueState {
  return {
    isAnimating: false,
    playingClip: null,
    playingTriggerKey: null,
    lastCompletedClip: null,
    lastCompletedTriggerKey: null,
    pendingReaction: null,
    restingLoopClip,
  };
}

/**
 * Pure non-interrupting single-slot coalescing queue for CoachAvatar reactions.
 * Rapid moves (A -> B -> C -> D) while A plays keep only D pending, never cutting A short.
 */
export function requestCoachClip(
  state: CoachQueueState,
  targetClip: string,
  triggerKey: string | number | null,
  isLooping: boolean
): { nextState: CoachQueueState; action: CoachQueueAction } {
  if (isLooping) {
    if (state.isAnimating) {
      return {
        nextState: {
          ...state,
          restingLoopClip: targetClip,
          pendingReaction: { clip: targetClip, triggerKey },
        },
        action: { type: "enqueue_only" },
      };
    }

    if (state.playingClip === targetClip && state.restingLoopClip === targetClip) {
      return {
        nextState: {
          ...state,
          playingTriggerKey: triggerKey,
        },
        action: { type: "noop" },
      };
    }

    return {
      nextState: {
        ...state,
        isAnimating: false,
        playingClip: targetClip,
        playingTriggerKey: triggerKey,
        lastCompletedClip: null,
        lastCompletedTriggerKey: null,
        restingLoopClip: targetClip,
        pendingReaction: null,
      },
      action: { type: "play_loop", clip: targetClip },
    };
  }

  // One-shot reaction requested
  if (state.isAnimating) {
    // Coalesce latest-wins without interrupting the active animation
    return {
      nextState: {
        ...state,
        pendingReaction: { clip: targetClip, triggerKey },
      },
      action: { type: "enqueue_only" },
    };
  }

  // Avoid re-triggering the exact same clip + triggerKey on unrelated re-renders
  if (
    triggerKey !== null &&
    triggerKey !== undefined &&
    state.lastCompletedClip === targetClip &&
    state.lastCompletedTriggerKey === triggerKey
  ) {
    return {
      nextState: state,
      action: { type: "noop" },
    };
  }

  return {
    nextState: {
      ...state,
      isAnimating: true,
      playingClip: targetClip,
      playingTriggerKey: triggerKey,
      pendingReaction: null,
    },
    action: { type: "play_oneshot", clip: targetClip, triggerKey },
  };
}

/**
 * Called when the active one-shot clip finishes naturally.
 * Plays pending reaction if it is a different one-shot clip OR the same clip with a new triggerKey;
 * otherwise transitions cleanly to resting loop.
 */
export function finishCoachClip(
  state: CoachQueueState,
  isLoopingClip: (clip: string) => boolean
): { nextState: CoachQueueState; action: CoachQueueAction } {
  const pending = state.pendingReaction;
  const isSameClip = pending !== null && pending.clip === state.playingClip;
  const hasNewTriggerKey =
    pending !== null &&
    pending.triggerKey !== null &&
    pending.triggerKey !== undefined &&
    state.playingTriggerKey !== undefined &&
    pending.triggerKey !== state.playingTriggerKey;

  if (
    pending &&
    !isLoopingClip(pending.clip) &&
    (!isSameClip || hasNewTriggerKey)
  ) {
    return {
      nextState: {
        ...state,
        isAnimating: true,
        playingClip: pending.clip,
        playingTriggerKey: pending.triggerKey,
        lastCompletedClip: state.playingClip,
        lastCompletedTriggerKey: state.playingTriggerKey ?? null,
        pendingReaction: null,
      },
      action: {
        type: "play_oneshot",
        clip: pending.clip,
        triggerKey: pending.triggerKey,
      },
    };
  }

  const nextLoop =
    pending && isLoopingClip(pending.clip)
      ? pending.clip
      : state.restingLoopClip || "idle_calm";

  return {
    nextState: {
      ...state,
      isAnimating: false,
      playingClip: nextLoop,
      playingTriggerKey: null,
      lastCompletedClip: state.playingClip,
      lastCompletedTriggerKey: state.playingTriggerKey ?? null,
      restingLoopClip: nextLoop,
      pendingReaction: null,
    },
    action: { type: "play_loop", clip: nextLoop },
  };
}
