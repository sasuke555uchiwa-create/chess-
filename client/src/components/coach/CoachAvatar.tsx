import React, { memo, useEffect, useMemo, useRef, useState } from "react";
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
}: CoachAvatarProps) {
  const persona = getCoachPersona(coachId);
  const assetsBase = persona.assetsBasePath || DEFAULT_COACH_ASSETS_BASE;
  const idleCalmWebp = `${assetsBase}/animations/idle_calm.webp`;
  const idleCalmPoster = `${assetsBase}/animations/posters/idle_calm.png`;
  const reducedMotion = usePrefersReducedMotion();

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

  const presentation = useMemo(
    () =>
      getCoachPresentation({
        classification,
        event,
        isThinking,
        speaking,
        coachId: persona.id,
        basePath: assetsBase,
      }),
    [classification, event, isThinking, speaking, persona.id, assetsBase]
  );

  const allowMotion = useGif && !reducedMotion;

  const targetClip = useMemo(() => {
    if (!persona.hasAvatarPack) return "idle_calm";
    if (isThinking) {
      return "thinking";
    }
    if (speaking && !event && !classification && presentation.talkingOverlay) {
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
    speaking,
    event,
    classification,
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
  }, [persona.hasAvatarPack, presentation.image, targetClip, assetsBase, idleCalmPoster]);

  const isLoopingClip = LOOPING_STATES.has(targetClip);

  // Non-interrupting single-slot coalescing animation queue
  const playCounterRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);
  const returnIdleTimerRef = useRef<number | null>(null);
  const isAnimatingRef = useRef<boolean>(false);
  const pendingReactionRef = useRef<{
    clip: string;
    triggerKey: string | number | null;
  } | null>(null);
  const queueStateRef = useRef<CoachQueueState>({
    isAnimating: false,
    playingClip: isLoopingClip ? targetClip : "idle_calm",
    playingTriggerKey: null,
    pendingReaction: null,
    restingLoopClip: "idle_calm",
  });
  const lastCoachIdRef = useRef<string>(persona.id);
  const displayedSrcRef = useRef<string | null>(
    !persona.hasAvatarPack
      ? null
      : allowMotion
        ? isLoopingClip
          ? `${assetsBase}/animations/${targetClip}.webp`
          : idleCalmWebp
        : initialStaticPoster || idleCalmPoster
  );

  const [displayedSrc, setDisplayedSrc] = useState<string | null>(
    displayedSrcRef.current
  );
  const [previousSrc, setPreviousSrc] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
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

  const handleImageError = (failedUrl: string) => {
    clearReturnTimer();
    isAnimatingRef.current = false;
    pendingReactionRef.current = null;
    queueStateRef.current = {
      ...queueStateRef.current,
      isAnimating: false,
      playingClip: null,
      playingTriggerKey: null,
      pendingReaction: null,
      restingLoopClip: "idle_calm",
    };

    if (failedUrl === idleCalmPoster) {
      setPosterFailed(true);
      return;
    }
    displayedSrcRef.current = idleCalmPoster;
    setPreviousSrc(null);
    setIsTransitioning(false);
    setDisplayedSrc(idleCalmPoster);
    setActiveClip("idle_calm");
    setPlaybackMode("poster");
  };

  const crossFadeTo = (nextSrc: string) => {
    const prev = displayedSrcRef.current;
    if (nextSrc === prev) return;
    displayedSrcRef.current = nextSrc;
    setPreviousSrc(prev);
    setDisplayedSrc(nextSrc);
    setIsTransitioning(true);
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    fadeTimerRef.current = window.setTimeout(() => {
      setIsTransitioning(false);
      setPreviousSrc(null);
      fadeTimerRef.current = null;
    }, 180);
  };

  const clearReturnTimer = () => {
    if (returnIdleTimerRef.current !== null) {
      window.clearTimeout(returnIdleTimerRef.current);
      returnIdleTimerRef.current = null;
    }
  };

  const startOneShotClip = (clip: string) => {
    playCounterRef.current += 1;
    const oneShotSrc = `${assetsBase}/animations/${clip}.webp?t=${playCounterRef.current}`;
    isAnimatingRef.current = true;
    setActiveClip(clip);
    setPlaybackMode("oneshot");
    crossFadeTo(oneShotSrc);

    clearReturnTimer();
    returnIdleTimerRef.current = window.setTimeout(() => {
      returnIdleTimerRef.current = null;
      const { nextState, action } = finishCoachClip(queueStateRef.current, (c) =>
        LOOPING_STATES.has(c)
      );
      queueStateRef.current = nextState;
      pendingReactionRef.current = nextState.pendingReaction;
      isAnimatingRef.current = nextState.isAnimating;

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
  };
  const startOneShotClipRef = useRef(startOneShotClip);
  startOneShotClipRef.current = startOneShotClip;

  useEffect(() => {
    const coachChanged = lastCoachIdRef.current !== persona.id;
    if (coachChanged) {
      lastCoachIdRef.current = persona.id;
      setPosterFailed(false);
      clearReturnTimer();
      isAnimatingRef.current = false;
      pendingReactionRef.current = null;
      queueStateRef.current = {
        isAnimating: false,
        playingClip: "idle_calm",
        playingTriggerKey: null,
        pendingReaction: null,
        restingLoopClip: "idle_calm",
      };
    }

    if (!persona.hasAvatarPack) {
      clearReturnTimer();
      isAnimatingRef.current = false;
      pendingReactionRef.current = null;
      displayedSrcRef.current = null;
      setDisplayedSrc(null);
      setActiveClip("idle_calm");
      setPlaybackMode("poster");
      return;
    }

    // Static poster mode when animations disabled or prefers-reduced-motion
    if (!allowMotion) {
      clearReturnTimer();
      isAnimatingRef.current = false;
      pendingReactionRef.current = null;
      queueStateRef.current = {
        isAnimating: false,
        playingClip: targetClip,
        playingTriggerKey: triggerKey,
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
    pendingReactionRef.current = nextState.pendingReaction;
    isAnimatingRef.current = nextState.isAnimating;

    if (action.type === "enqueue_only") {
      // Keep active one-shot playing uninterrupted; pendingReactionRef will play when it ends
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
    classification,
    event,
  ]);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      if (returnIdleTimerRef.current !== null) {
        window.clearTimeout(returnIdleTimerRef.current);
        returnIdleTimerRef.current = null;
      }
      isAnimatingRef.current = false;
      pendingReactionRef.current = null;
      queueStateRef.current = {
        ...queueStateRef.current,
        isAnimating: false,
        playingClip: null,
        playingTriggerKey: null,
        pendingReaction: null,
      };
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

  if (variant === "bust") {
    return (
      <div
        data-testid="coach-avatar"
        data-coach-id={persona.id}
        data-coach-state={presentation.state}
        data-coach-clip={activeClip}
        data-coach-playback={playbackMode}
        data-coach-gif={allowMotion ? "on" : "off"}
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
          {isTransitioning && previousSrc && (
            <img
              src={previousSrc}
              alt=""
              aria-hidden="true"
              draggable={false}
              onError={() => {
                setPreviousSrc(null);
                setIsTransitioning(false);
              }}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-0 transition-opacity duration-150 pointer-events-none"
            />
          )}
          {displayedSrc && (
            <img
              key={displayedSrc}
              src={displayedSrc}
              alt={label}
              draggable={false}
              onError={() => handleImageError(displayedSrc)}
              className="relative w-full h-full object-cover object-center transition-opacity duration-150"
            />
          )}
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
      className={`relative rounded-full bg-[#191f22] border overflow-hidden shrink-0 select-none flex items-center justify-center shadow-sm ${frameSize} ${className}`}
      style={{ borderColor: `${persona.accentColor}77` }}
    >
      {displayedSrc && (
        <img
          key={displayedSrc}
          src={displayedSrc}
          alt={label}
          draggable={false}
          onError={() => handleImageError(displayedSrc)}
          className={`w-full h-full object-cover object-[50%_20%] scale-[1.32] transition-opacity duration-150 ${motionClass}`}
        />
      )}
    </div>
  );
});
