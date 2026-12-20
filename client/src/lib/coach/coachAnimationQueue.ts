export interface QueuedCoachClip {
  clip: string;
  triggerKey: string | number | null;
}

export interface CoachQueueState {
  isAnimating: boolean;
  playingClip: string;
  pendingReaction: QueuedCoachClip | null;
  restingLoopClip: string;
}

export type CoachQueueAction =
  | { type: "play_oneshot"; clip: string; triggerKey: string | number | null }
  | { type: "play_loop"; clip: string }
  | { type: "enqueue_only" };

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
      // Do not cut off active one-shot; update desired resting loop & clear stale reaction only if target is thinking/talking?
      // Wait: if user lands back on an idle/book move (D) while A plays, overwrite pending with D so A transitions cleanly to D!
      return {
        nextState: {
          ...state,
          restingLoopClip: targetClip,
          pendingReaction: { clip: targetClip, triggerKey },
        },
        action: { type: "enqueue_only" },
      };
    }

    return {
      nextState: {
        ...state,
        isAnimating: false,
        playingClip: targetClip,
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

  return {
    nextState: {
      ...state,
      isAnimating: true,
      playingClip: targetClip,
      pendingReaction: null,
    },
    action: { type: "play_oneshot", clip: targetClip, triggerKey },
  };
}

/**
 * Called when the active one-shot clip finishes naturally.
 * Plays pending reaction if it is a different one-shot clip; otherwise transitions cleanly to resting loop.
 */
export function finishCoachClip(
  state: CoachQueueState,
  isLoopingClip: (clip: string) => boolean
): { nextState: CoachQueueState; action: CoachQueueAction } {
  const pending = state.pendingReaction;

  if (
    pending &&
    !isLoopingClip(pending.clip) &&
    pending.clip !== state.playingClip
  ) {
    return {
      nextState: {
        ...state,
        isAnimating: true,
        playingClip: pending.clip,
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
      restingLoopClip: nextLoop,
      pendingReaction: null,
    },
    action: { type: "play_loop", clip: nextLoop },
  };
}
