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
  const resolvedSrc = useMemo(() => {
    if (!persona.hasAvatarPack) return null;
    if (allowMotion) {
      if (speaking && !event && !classification && presentation.talkingOverlay) {
        return presentation.talkingOverlay;
      }
      if (isThinking && presentation.animation) {
        return presentation.animation;
      }
      if (
        speaking &&
        presentation.talkingOverlay &&
        presentation.state !== "celebrate" &&
        presentation.state !== "shocked" &&
        presentation.state !== "facepalm"
      ) {
        return presentation.talkingOverlay;
      }
      return presentation.animation || presentation.image;
    }
    return presentation.image;
  }, [
    persona.hasAvatarPack,
    allowMotion,
    speaking,
    event,
    classification,
    isThinking,
    presentation,
  ]);

  // Smooth cross-fade without blank flicker on expression switches
  const [displayedSrc, setDisplayedSrc] = useState<string | null>(resolvedSrc);
  const [previousSrc, setPreviousSrc] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!resolvedSrc || resolvedSrc === displayedSrc) return;
    setPreviousSrc(displayedSrc);
    setDisplayedSrc(resolvedSrc);
    setIsTransitioning(true);
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
    }
    fadeTimerRef.current = window.setTimeout(() => {
      setIsTransitioning(false);
      setPreviousSrc(null);
    }, 180);
    return () => {
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, [resolvedSrc, displayedSrc]);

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
        <div
          className={`relative w-full h-full ${motionClass}`}
        >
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
