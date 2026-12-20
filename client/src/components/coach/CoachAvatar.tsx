import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import type { MoveClassification } from "@shared/chess";
import { getCoachPersona, type CoachPersonaId } from "@shared/coachPersonas";
import {
  getCoachPresentation,
  preloadCoachAssets,
  type CoachEvent,
} from "@/lib/coach/coach-state-map";
import { getCoachMotionClass } from "@/lib/coach/coachEventResolver";
import { MirqabLogo } from "../MirqabLogo";

const preloadedCoaches = new Set<string>();

export const LOOPING_STATES = new Set([
  "idle_calm",
  "idle_blink",
  "thinking",
  "talking",
]);

export const ONE_SHOT_DURATION_MS = 2950;

const IDLE_CALM_WEBP = "/coach/animations/idle_calm.webp";
const IDLE_CALM_POSTER = "/coach/animations/posters/idle_calm.png";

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
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!persona.hasAvatarPack) return;
    if (preloadedCoaches.has(persona.id)) return;
    preloadedCoaches.add(persona.id);
    void preloadCoachAssets({
      basePath: "/coach",
      includeGifs: true,
      coachId: persona.id,
    });
  }, [persona.id, persona.hasAvatarPack]);

  const presentation = useMemo(
    () =>
      getCoachPresentation({
        classification,
        event,
        isThinking,
        speaking,
        coachId: persona.id,
        basePath: "/coach",
      }),
    [classification, event, isThinking, speaking, persona.id]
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
      ? `/coach/animations/posters/${targetClip}.png`
      : IDLE_CALM_POSTER;
  }, [persona.hasAvatarPack, presentation.image, targetClip]);

  const isLoopingClip = LOOPING_STATES.has(targetClip);

  // Playback state & smooth cross-fade without blank flicker
  const playCounterRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);
  const returnIdleTimerRef = useRef<number | null>(null);
  const displayedSrcRef = useRef<string | null>(
    !persona.hasAvatarPack
      ? null
      : allowMotion
        ? isLoopingClip
          ? `/coach/animations/${targetClip}.webp`
          : IDLE_CALM_WEBP
        : initialStaticPoster || IDLE_CALM_POSTER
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

  useEffect(() => {
    if (returnIdleTimerRef.current !== null) {
      window.clearTimeout(returnIdleTimerRef.current);
      returnIdleTimerRef.current = null;
    }

    if (!persona.hasAvatarPack) {
      displayedSrcRef.current = null;
      setDisplayedSrc(null);
      setActiveClip("idle_calm");
      setPlaybackMode("poster");
      return;
    }

    // Static poster mode when animations disabled or prefers-reduced-motion
    if (!allowMotion) {
      const posterSrc =
        targetClip === "idle_calm"
          ? IDLE_CALM_POSTER
          : `/coach/animations/posters/${targetClip}.png`;
      setActiveClip(targetClip);
      setPlaybackMode("poster");
      crossFadeTo(posterSrc);
      return;
    }

    // Looping states repeat continuously (idle_calm, idle_blink, thinking, talking)
    if (LOOPING_STATES.has(targetClip)) {
      const loopSrc =
        targetClip === "idle_calm"
          ? IDLE_CALM_WEBP
          : `/coach/animations/${targetClip}.webp`;
      setActiveClip(targetClip);
      setPlaybackMode(targetClip === "idle_calm" ? "idle_calm" : "loop");
      crossFadeTo(loopSrc);
      return;
    }

    // One-shot reaction: play once from frame 0 with unique ?t=<counter>, then return to idle_calm.webp
    playCounterRef.current += 1;
    const oneShotSrc = `/coach/animations/${targetClip}.webp?t=${playCounterRef.current}`;
    setActiveClip(targetClip);
    setPlaybackMode("oneshot");
    crossFadeTo(oneShotSrc);

    returnIdleTimerRef.current = window.setTimeout(() => {
      returnIdleTimerRef.current = null;
      setActiveClip("idle_calm");
      setPlaybackMode("idle_calm");
      crossFadeTo(IDLE_CALM_WEBP);
    }, ONE_SHOT_DURATION_MS);

    return () => {
      if (returnIdleTimerRef.current !== null) {
        window.clearTimeout(returnIdleTimerRef.current);
        returnIdleTimerRef.current = null;
      }
    };
  }, [
    persona.hasAvatarPack,
    persona.id,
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

  if (!persona.hasAvatarPack) {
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
              className="absolute inset-0 w-full h-full object-cover object-center opacity-0 transition-opacity duration-150 pointer-events-none"
            />
          )}
          {displayedSrc && (
            <img
              src={displayedSrc}
              alt={label}
              draggable={false}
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
          src={displayedSrc}
          alt={label}
          draggable={false}
          className={`w-full h-full object-cover object-[50%_20%] scale-[1.32] transition-opacity duration-150 ${motionClass}`}
        />
      )}
    </div>
  );
});
