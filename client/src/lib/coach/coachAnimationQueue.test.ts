import { describe, expect, it } from "vitest";
import {
  finishCoachClip,
  requestCoachClip,
  resetCoachQueue,
  type CoachQueueState,
} from "./coachAnimationQueue";

const LOOPING = new Set(["idle_calm", "idle_blink", "thinking", "talking"]);
const isLooping = (clip: string) => LOOPING.has(clip);

describe("coachAnimationQueue", () => {
  it("plays a one-shot clip immediately when idle", () => {
    const initial: CoachQueueState = {
      isAnimating: false,
      playingClip: "idle_calm",
      pendingReaction: null,
      restingLoopClip: "idle_calm",
    };

    const { nextState, action } = requestCoachClip(initial, "celebrate", "ply-1", false);
    expect(action).toEqual({ type: "play_oneshot", clip: "celebrate", triggerKey: "ply-1" });
    expect(nextState.isAnimating).toBe(true);
    expect(nextState.playingClip).toBe("celebrate");
    expect(nextState.pendingReaction).toBeNull();
  });

  it("coalesces rapid moves A -> B -> C -> D so A finishes uninterrupted and only D plays next", () => {
    const initial: CoachQueueState = {
      isAnimating: false,
      playingClip: "idle_calm",
      pendingReaction: null,
      restingLoopClip: "idle_calm",
    };

    const rA = requestCoachClip(initial, "happy", "ply-1", false);
    expect(rA.action.type).toBe("play_oneshot");

    const rB = requestCoachClip(rA.nextState, "shocked", "ply-2", false);
    expect(rB.action.type).toBe("enqueue_only");
    expect(rB.nextState.playingClip).toBe("happy");
    expect(rB.nextState.pendingReaction?.clip).toBe("shocked");

    const rC = requestCoachClip(rB.nextState, "facepalm", "ply-3", false);
    expect(rC.action.type).toBe("enqueue_only");
    expect(rC.nextState.playingClip).toBe("happy");
    expect(rC.nextState.pendingReaction?.clip).toBe("facepalm");

    const rD = requestCoachClip(rC.nextState, "celebrate", "ply-4", false);
    expect(rD.action.type).toBe("enqueue_only");
    expect(rD.nextState.playingClip).toBe("happy");
    expect(rD.nextState.pendingReaction?.clip).toBe("celebrate");

    // When A completes naturally, D plays next
    const afterA = finishCoachClip(rD.nextState, isLooping);
    expect(afterA.action).toEqual({
      type: "play_oneshot",
      clip: "celebrate",
      triggerKey: "ply-4",
    });
    expect(afterA.nextState.isAnimating).toBe(true);
    expect(afterA.nextState.playingClip).toBe("celebrate");
    expect(afterA.nextState.pendingReaction).toBeNull();

    // When D completes naturally with nothing pending, return cleanly to idle_calm
    const afterD = finishCoachClip(afterA.nextState, isLooping);
    expect(afterD.action).toEqual({ type: "play_loop", clip: "idle_calm" });
    expect(afterD.nextState.isAnimating).toBe(false);
    expect(afterD.nextState.playingClip).toBe("idle_calm");
  });

  it("skips replaying when pending clip equals the clip that just finished", () => {
    const state: CoachQueueState = {
      isAnimating: true,
      playingClip: "happy",
      pendingReaction: { clip: "happy", triggerKey: "ply-5" },
      restingLoopClip: "idle_calm",
    };

    const done = finishCoachClip(state, isLooping);
    expect(done.action).toEqual({ type: "play_loop", clip: "idle_calm" });
    expect(done.nextState.isAnimating).toBe(false);
    expect(done.nextState.pendingReaction).toBeNull();
  });

  it("transitions to idle/thinking loop when a looping state overwrites pending during active one-shot", () => {
    const state: CoachQueueState = {
      isAnimating: true,
      playingClip: "shocked",
      pendingReaction: { clip: "celebrate", triggerKey: "ply-2" },
      restingLoopClip: "idle_calm",
    };

    const reqLoop = requestCoachClip(state, "thinking", "think-1", true);
    expect(reqLoop.action.type).toBe("enqueue_only");
    expect(reqLoop.nextState.playingClip).toBe("shocked");

    const done = finishCoachClip(reqLoop.nextState, isLooping);
    expect(done.action).toEqual({ type: "play_loop", clip: "thinking" });
    expect(done.nextState.isAnimating).toBe(false);
  });

  it("replays the same clip type when pending triggerKey differs from playingTriggerKey", () => {
    const initial: CoachQueueState = {
      isAnimating: false,
      playingClip: "idle_calm",
      playingTriggerKey: null,
      pendingReaction: null,
      restingLoopClip: "idle_calm",
    };

    const first = requestCoachClip(initial, "facepalm", "ply-6", false);
    expect(first.action).toEqual({
      type: "play_oneshot",
      clip: "facepalm",
      triggerKey: "ply-6",
    });
    expect(first.nextState.playingTriggerKey).toBe("ply-6");

    // Second consecutive blunder arrives with a distinct triggerKey while first plays
    const second = requestCoachClip(first.nextState, "facepalm", "ply-8", false);
    expect(second.action.type).toBe("enqueue_only");
    expect(second.nextState.pendingReaction).toEqual({
      clip: "facepalm",
      triggerKey: "ply-8",
    });

    const afterFirst = finishCoachClip(second.nextState, isLooping);
    expect(afterFirst.action).toEqual({
      type: "play_oneshot",
      clip: "facepalm",
      triggerKey: "ply-8",
    });
    expect(afterFirst.nextState.isAnimating).toBe(true);
    expect(afterFirst.nextState.playingTriggerKey).toBe("ply-8");
    expect(afterFirst.nextState.pendingReaction).toBeNull();
  });

  it("unlocks isAnimating and clears playing/pending slots cleanly on reset", () => {
    const reset = resetCoachQueue();
    expect(reset).toEqual({
      isAnimating: false,
      playingClip: null,
      playingTriggerKey: null,
      pendingReaction: null,
      restingLoopClip: "idle_calm",
    });

    const next = requestCoachClip(reset, "celebrate", "ply-10", false);
    expect(next.action).toEqual({
      type: "play_oneshot",
      clip: "celebrate",
      triggerKey: "ply-10",
    });
    expect(next.nextState.isAnimating).toBe(true);
  });
});
