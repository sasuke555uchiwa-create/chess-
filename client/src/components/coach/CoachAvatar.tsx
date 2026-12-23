import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MoveClassification } from "@shared/chess";
import { getCoachPersona, type CoachPersonaId } from "@shared/coachPersonas";
import {
  getCoachPresentation,
  preloadCoachAssets,
  type CoachEvent,
} from "@/lib/coach/coach-state-map";
import { getCoachMotionClass } from "@/lib/coach/coachEventResolver";
import {
  finishCoachClip,
  requestCoachClip,
  resetCoachQueue,
  type CoachQueueState,
} from "@/lib/coach/coachAnimationQueue";
import { MirqabLogo } from "../MirqabLogo";

const preloadedCoaches = new Set<string>();

export const LOOPING_STATES = new Set([
  "idle_calm",
  "idle_blink",
  "thinking",
  "talking",
]);

export const ONE_SHOT_DURATION_MS = 2950;

const DEFAULT_COACH_ASSETS_BASE = "/coach";

function getClipNameFromPath(src: string | null | undefined): string {
  if (!src) return "idle_calm";
  const match = src.match(/\/([^/?#]+)\.(?:webp|png)(?:[?#]|$)/i);
  return match ? match[1] : "idle_calm";
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

export interface CoachAvatarProps {
  coachId?: CoachPersonaId;
  classification?: MoveClassification | string | null;
  event?: CoachEvent | string | null;
  isThinking?: boolean;
  speaking?: boolean;
  useGif?: boolean;
  variant?: "bust" | "portrait" | "chip";
  sizeClass?: string;
  alt?: string;
  className?: string;
  triggerKey?: string | number | null;
  /** Orientation color sitting at the bottom of the board ("w" | "b"). */
  bottomColor?: "w" | "b";
  /** Color of the side that just moved. When !== bottomColor, emotional reactions are suppressed. */
  movedPieceColor?: "w" | "b" | null;
}

export const CoachAvatar = memo(function CoachAvatar({
  coachId = "ahmad_alkhatib",
  classification = null,
  event = null,
  isThinking = false,
  speaking = false,
  useGif = true,
  variant = "bust",
  sizeClass,
  alt,
  className = "",
  triggerKey = null,
  bottomColor = "w",
  movedPieceColor = null,
}: CoachAvatarProps) {
  const persona = getCoachPersona(coachId);
  const assetsBase = persona.assetsBasePath || DEFAULT_COACH_ASSETS_BASE;
  const idleCalmWebp = `${assetsBase}/animations/idle_calm.webp`;
  const idleCalmPoster = `${assetsBase}/animations/posters/idle_calm.png`;
  const reducedMotion = usePrefersReducedMotion();

  // Preload all coach clips (posters + animated .webp) once into decoded memory cache
  useEffect(() => {
    if (!persona.hasAvatarPack) return;
    if (preloadedCoaches.has(persona.id)) return;
    preloadedCoaches.add(persona.id);
    void preloadCoachAssets({
      basePath: assetsBase,
      includeGifs: true,
      coachId: persona.id,
    });
  }, [persona.id, persona.hasAvatarPack, assetsBase]);

  // Suppress emotional reactions when the opponent (top player) made the move
  const isOpponentMove =
    movedPieceColor !== null && movedPieceColor !== bottomColor;
  const effectiveClassification = isOpponentMove ? null : classification;
  const effectiveEvent = isOpponentMove ? null : event;

  const presentation = useMemo(
    () =>
      getCoachPresentation({
        classification: effectiveClassification,
        event: effectiveEvent,
        isThinking,
        speaking,
        coachId: persona.id,
        basePath: assetsBase,
      }),
    [
      effectiveClassification,
      effectiveEvent,
      isThinking,
      speaking,
      persona.id,
      assetsBase,
    ]
  );

  const allowMotion = useGif && !reducedMotion;

  const targetClip = useMemo(() => {
    if (!persona.hasAvatarPack) return "idle_calm";
    if (isThinking) {
      return "thinking";
    }
    if (isOpponentMove) {
      return speaking && presentation.talkingOverlay
        ? getClipNameFromPath(presentation.talkingOverlay)
        : "idle_calm";
    }
    if (
      speaking &&
      !effectiveEvent &&
      !effectiveClassification &&
      presentation.talkingOverlay
    ) {
      return getClipNameFromPath(presentation.talkingOverlay);
    }
    if (
      speaking &&
      presentation.talkingOverlay &&
      presentation.state !== "celebrate" &&
      presentation.state !== "shocked" &&
      presentation.state !== "facepalm"
    ) {
      return getClipNameFromPath(presentation.talkingOverlay);
    }
    return getClipNameFromPath(presentation.animation || presentation.image);
  }, [
    persona.hasAvatarPack,
    isThinking,
    isOpponentMove,
    speaking,
    effectiveEvent,
    effectiveClassification,
    presentation,
  ]);

  const initialStaticPoster = useMemo(() => {
    if (!persona.hasAvatarPack) return null;
    if (presentation.image && presentation.image.includes("/posters/")) {
      return presentation.image;
    }
    return targetClip
      ? `${assetsBase}/animations/posters/${targetClip}.png`
      : idleCalmPoster;
  }, [
    persona.hasAvatarPack,
    presentation.image,
    targetClip,
    assetsBase,
    idleCalmPoster,
  ]);

  const isLoopingClip = LOOPING_STATES.has(targetClip);

  const initialSrc = !persona.hasAvatarPack
    ? null
    : allowMotion
      ? isLoopingClip
        ? `${assetsBase}/animations/${targetClip}.webp`
        : idleCalmWebp
      : initialStaticPoster || idleCalmPoster;

  // Double-buffered persistent image slots: load next clip on hidden slot, decode, then crossfade
  const [slots, setSlots] = useState<[string | null, string | null]>(() => [
    initialSrc,
    null,
  ]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const slotsRef = useRef<[string | null, string | null]>([initialSrc, null]);
  const activeSlotRef = useRef<0 | 1>(0);
  const slotImgRefs = useRef<[HTMLImageElement | null, HTMLImageElement | null]>([
    null,
    null,
  ]);
  const transitionTokenRef = useRef(0);
  const pendingSwapRef = useRef<{
    slot: 0 | 1;
    src: string;
    token: number;
  } | null>(null);
  const replayRafRef = useRef<number | null>(null);
  const swapRafRef = useRef<number | null>(null);
  const returnIdleTimerRef = useRef<number | null>(null);

  const queueStateRef = useRef<CoachQueueState>({
    isAnimating: false,
    playingClip: isLoopingClip ? targetClip : "idle_calm",
    playingTriggerKey: null,
    lastCompletedClip: null,
    lastCompletedTriggerKey: null,
    pendingReaction: null,
    restingLoopClip: "idle_calm",
  });
  const lastCoachIdRef = useRef<string>(persona.id);

  const [playbackMode, setPlaybackMode] = useState<
    "loop" | "oneshot" | "idle_calm" | "poster"
  >(
    !allowMotion
      ? "poster"
      : isLoopingClip
        ? targetClip === "idle_calm"
          ? "idle_calm"
          : "loop"
        : "oneshot"
  );
  const [activeClip, setActiveClip] = useState<string>(targetClip);
  const [posterFailed, setPosterFailed] = useState(false);

  const updateSlotSrc = useCallback((slot: 0 | 1, src: string | null) => {
    setSlots((prev) => {
      if (prev[slot] === src) return prev;
      const next: [string | null, string | null] = [prev[0], prev[1]];
      next[slot] = src;
      slotsRef.current = next;
      return next;
    });
  }, []);

  const commitSwap = useCallback((targetSlot: 0 | 1, token: number) => {
    if (transitionTokenRef.current !== token) return;
    const imgEl = slotImgRefs.current[targetSlot];

    const reveal = () => {
      if (transitionTokenRef.current !== token) return;
      if (swapRafRef.current !== null) {
        window.cancelAnimationFrame(swapRafRef.current);
      }
      swapRafRef.current = window.requestAnimationFrame(() => {
        swapRafRef.current = null;
        if (transitionTokenRef.current !== token) return;
        pendingSwapRef.current = null;
        activeSlotRef.current = targetSlot;
        setActiveSlot(targetSlot);
      });
    };

    if (imgEl && typeof imgEl.decode === "function") {
      imgEl.decode().then(reveal, reveal);
    } else {
      reveal();
    }
  }, []);

  const crossFadeTo = useCallback(
    (nextSrc: string | null, opts?: { forceReplay?: boolean }) => {
      const forceReplay = Boolean(opts?.forceReplay);
      if (replayRafRef.current !== null) {
        window.cancelAnimationFrame(replayRafRef.current);
        replayRafRef.current = null;
      }

      if (!nextSrc) {
        transitionTokenRef.current += 1;
        pendingSwapRef.current = null;
        slotsRef.current = [null, null];
        setSlots([null, null]);
        return;
      }

      const currentSlot = activeSlotRef.current;
      const currentSrc = slotsRef.current[currentSlot];

      if (nextSrc === currentSrc && !forceReplay) {
        return;
      }

      const token = ++transitionTokenRef.current;
      const nextSlot: 0 | 1 = currentSlot === 0 ? 1 : 0;

      // Replaying an animated one-shot clip cleanly without cache-busting or
      // flashing a blank frame: keep currentSlot visible, reset only the hidden
      // slot, then load from cache on the next frame and crossfade once decoded.
      const hiddenEl = slotImgRefs.current[nextSlot];
      const alreadyLoadedInHidden =
        slotsRef.current[nextSlot] === nextSrc &&
        hiddenEl &&
        hiddenEl.complete &&
        hiddenEl.naturalWidth > 0;

      if (forceReplay && (nextSrc === currentSrc || alreadyLoadedInHidden)) {
        pendingSwapRef.current = null;
        updateSlotSrc(nextSlot, null);
        replayRafRef.current = window.requestAnimationFrame(() => {
          replayRafRef.current = null;
          if (transitionTokenRef.current !== token) return;
          pendingSwapRef.current = { slot: nextSlot, src: nextSrc, token };
          updateSlotSrc(nextSlot, nextSrc);
        });
        return;
      }

      if (alreadyLoadedInHidden) {
        pendingSwapRef.current = { slot: nextSlot, src: nextSrc, token };
        commitSwap(nextSlot, token);
        return;
      }

      pendingSwapRef.current = { slot: nextSlot, src: nextSrc, token };
      updateSlotSrc(nextSlot, nextSrc);
    },
    [commitSwap, updateSlotSrc]
  );

  const handleSlotLoad = useCallback(
    (slot: 0 | 1, loadedSrc: string) => {
      const pending = pendingSwapRef.current;
      if (!pending || pending.slot !== slot || pending.src !== loadedSrc) return;
      commitSwap(slot, pending.token);
    },
    [commitSwap]
  );

  const clearReturnTimer = useCallback(() => {
    if (returnIdleTimerRef.current !== null) {
      window.clearTimeout(returnIdleTimerRef.current);
      returnIdleTimerRef.current = null;
    }
  }, []);

  const handleSlotError = useCallback(
    (slot: 0 | 1, failedUrl: string) => {
      const pending = pendingSwapRef.current;
      if (pending && pending.slot === slot && pending.src === failedUrl) {
        pendingSwapRef.current = null;
      }
      // Ignore background preload errors if the visible frame is already healthy
      if (slot !== activeSlotRef.current && failedUrl !== idleCalmPoster) {
        updateSlotSrc(slot, null);
        return;
      }

      clearReturnTimer();
      queueStateRef.current = resetCoachQueue("idle_calm");

      if (failedUrl === idleCalmPoster) {
        setPosterFailed(true);
        return;
      }
      setActiveClip("idle_calm");
      setPlaybackMode("poster");
      crossFadeTo(idleCalmPoster);
    },
    [clearReturnTimer, crossFadeTo, idleCalmPoster, updateSlotSrc]
  );

  const startOneShotClip = useCallback(
    (clip: string) => {
      // Clean stable URL — no ?t= cache-busting query params
      const oneShotSrc = `${assetsBase}/animations/${clip}.webp`;
      setActiveClip(clip);
      setPlaybackMode("oneshot");
      crossFadeTo(oneShotSrc, { forceReplay: true });

      clearReturnTimer();
      returnIdleTimerRef.current = window.setTimeout(() => {
        returnIdleTimerRef.current = null;
        const { nextState, action } = finishCoachClip(
          queueStateRef.current,
          (c) => LOOPING_STATES.has(c)
        );
        queueStateRef.current = nextState;

        if (action.type === "play_oneshot") {
          startOneShotClipRef.current(action.clip);
        } else if (action.type === "play_loop") {
          const loopSrc =
            action.clip === "idle_calm"
              ? idleCalmWebp
              : `${assetsBase}/animations/${action.clip}.webp`;
          setActiveClip(action.clip);
          setPlaybackMode(action.clip === "idle_calm" ? "idle_calm" : "loop");
          crossFadeTo(loopSrc);
        }
      }, ONE_SHOT_DURATION_MS);
    },
    [assetsBase, clearReturnTimer, crossFadeTo, idleCalmWebp]
  );
  const startOneShotClipRef = useRef(startOneShotClip);
  startOneShotClipRef.current = startOneShotClip;

  useEffect(() => {
    const coachChanged = lastCoachIdRef.current !== persona.id;
    if (coachChanged) {
      lastCoachIdRef.current = persona.id;
      setPosterFailed(false);
      clearReturnTimer();
      queueStateRef.current = resetCoachQueue("idle_calm");
    }

    if (!persona.hasAvatarPack) {
      clearReturnTimer();
      queueStateRef.current = resetCoachQueue("idle_calm");
      setActiveClip("idle_calm");
      setPlaybackMode("poster");
      crossFadeTo(null);
      return;
    }

    // Static poster mode when animations disabled or prefers-reduced-motion
    if (!allowMotion) {
      clearReturnTimer();
      queueStateRef.current = {
        isAnimating: false,
        playingClip: targetClip,
        playingTriggerKey: triggerKey,
        lastCompletedClip: null,
        lastCompletedTriggerKey: null,
        pendingReaction: null,
        restingLoopClip: targetClip,
      };
      const posterSrc =
        targetClip === "idle_calm"
          ? idleCalmPoster
          : `${assetsBase}/animations/posters/${targetClip}.png`;
      setActiveClip(targetClip);
      setPlaybackMode("poster");
      crossFadeTo(posterSrc);
      return;
    }

    const { nextState, action } = requestCoachClip(
      queueStateRef.current,
      targetClip,
      triggerKey,
      LOOPING_STATES.has(targetClip)
    );
    queueStateRef.current = nextState;

    if (action.type === "enqueue_only" || action.type === "noop") {
      return;
    }

    if (action.type === "play_loop") {
      clearReturnTimer();
      const loopSrc =
        action.clip === "idle_calm"
          ? idleCalmWebp
          : `${assetsBase}/animations/${action.clip}.webp`;
      setActiveClip(action.clip);
      setPlaybackMode(action.clip === "idle_calm" ? "idle_calm" : "loop");
      crossFadeTo(loopSrc);
      return;
    }

    startOneShotClipRef.current(action.clip);
  }, [
    persona.hasAvatarPack,
    persona.id,
    assetsBase,
    idleCalmPoster,
    idleCalmWebp,
    allowMotion,
    targetClip,
    isThinking,
    speaking,
    triggerKey,
    effectiveClassification,
    effectiveEvent,
    isOpponentMove,
    clearReturnTimer,
    crossFadeTo,
  ]);

  useEffect(() => {
    return () => {
      if (returnIdleTimerRef.current !== null) {
        window.clearTimeout(returnIdleTimerRef.current);
        returnIdleTimerRef.current = null;
      }
      if (replayRafRef.current !== null) {
        window.cancelAnimationFrame(replayRafRef.current);
        replayRafRef.current = null;
      }
      if (swapRafRef.current !== null) {
        window.cancelAnimationFrame(swapRafRef.current);
        swapRafRef.current = null;
      }
      pendingSwapRef.current = null;
      queueStateRef.current = resetCoachQueue("idle_calm");
    };
  }, []);

  const motionClass =
    allowMotion && presentation.animation
      ? ""
      : getCoachMotionClass({
          state: presentation.state,
          isSpeaking: speaking,
          animationsAllowed: allowMotion,
        });

  if (!persona.hasAvatarPack || posterFailed) {
    const fallbackSize =
      sizeClass ||
      (variant === "bust"
        ? "w-14 h-14"
        : variant === "portrait"
          ? "w-10 h-10"
          : "w-6 h-6");
    return (
      <div
        data-testid="coach-avatar-fallback"
        data-coach-id={persona.id}
        data-coach-state={presentation.state}
        className={`relative rounded-full bg-[#262522] border-2 border-[#81B64C]/55 flex items-center justify-center shadow-md shrink-0 ${fallbackSize} ${motionClass} ${className}`}
      >
        <MirqabLogo className={variant === "chip" ? "w-4 h-4" : "w-3/4 h-3/4"} />
      </div>
    );
  }

  const label = alt || `${persona.name.en} — ${presentation.labelAr}`;
  const isBust = variant === "bust";
  const imgCropClass = isBust
    ? "object-cover object-center"
    : "object-cover object-[50%_20%] scale-[1.32]";

  const renderDoubleBuffer = () => (
    <>
      {([0, 1] as const).map((slotIdx) => {
        const src = slots[slotIdx];
        const isActive = activeSlot === slotIdx;
        if (!src) return null;
        return (
          <img
            key={slotIdx}
            ref={(el) => {
              slotImgRefs.current[slotIdx] = el;
            }}
            src={src}
            alt={isActive ? label : ""}
            aria-hidden={!isActive}
            draggable={false}
            decoding="async"
            onLoad={() => handleSlotLoad(slotIdx, src)}
            onError={() => handleSlotError(slotIdx, src)}
            className={`absolute inset-0 w-full h-full ${imgCropClass} transition-opacity duration-200 ease-out pointer-events-none ${
              isActive ? "opacity-100 z-[2]" : "opacity-0 z-[1]"
            }`}
          />
        );
      })}
    </>
  );

  if (isBust) {
    return (
      <div
        data-testid="coach-avatar"
        data-coach-id={persona.id}
        data-coach-state={presentation.state}
        data-coach-clip={activeClip}
        data-coach-playback={playbackMode}
        data-coach-gif={allowMotion ? "on" : "off"}
        data-coach-reaction-suppressed={isOpponentMove ? "true" : "false"}
        className={`relative rounded-2xl bg-[#191f22] border border-white/10 overflow-hidden shrink-0 select-none shadow-[0_6px_18px_rgba(0,0,0,0.35)] ${sizeClass || "w-[116px] h-[66px] sm:w-[136px] sm:h-[78px]"} ${className}`}
      >
        {/* Subtle bottom aura anchored to coach accent */}
        <span
          aria-hidden="true"
          className="absolute inset-x-3 bottom-0 h-[2px] rounded-full opacity-70 pointer-events-none z-10"
          style={{
            background: `linear-gradient(90deg, transparent, ${persona.accentColor}, transparent)`,
          }}
        />
        <div className={`relative w-full h-full ${motionClass}`}>
          {renderDoubleBuffer()}
        </div>
      </div>
    );
  }

  const isChip = variant === "chip";
  const frameSize = sizeClass || (isChip ? "w-6 h-6" : "w-10 h-10");

  return (
    <div
      data-testid="coach-avatar"
      data-coach-id={persona.id}
      data-coach-state={presentation.state}
      data-coach-clip={activeClip}
      data-coach-playback={playbackMode}
      data-coach-gif={allowMotion ? "on" : "off"}
      data-coach-reaction-suppressed={isOpponentMove ? "true" : "false"}
      className={`relative rounded-full bg-[#191f22] border overflow-hidden shrink-0 select-none flex items-center justify-center shadow-sm ${frameSize} ${className}`}
      style={{ borderColor: `${persona.accentColor}77` }}
    >
      <div className={`relative w-full h-full ${motionClass}`}>
        {renderDoubleBuffer()}
      </div>
    </div>
  );
});
