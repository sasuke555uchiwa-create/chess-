import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Eye, EyeOff, Sparkles } from "lucide-react";
import {
  COACH_PERSONA_LIST,
  getCoachPersona,
  type CoachPersonaId,
} from "@shared/coachPersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import { CoachAvatar } from "./CoachAvatar";
import { CoachCountryFlag } from "./CoachCountryFlag";

interface CoachPersonaSwitcherProps {
  selectedCoachId: CoachPersonaId;
  coachUseGif: boolean;
  showCoachAvatar: boolean;
  onSelectCoach: (coachId: CoachPersonaId) => void;
  onToggleGif?: (next: boolean) => void;
  onToggleAvatar?: (next: boolean) => void;
  compact?: boolean;
  menuAlign?: "start" | "center";
}

export function CoachPersonaSwitcher({
  selectedCoachId,
  coachUseGif,
  showCoachAvatar,
  onSelectCoach,
  onToggleGif,
  onToggleAvatar,
  compact = false,
  menuAlign = "start",
}: CoachPersonaSwitcherProps) {
  const { language, isRtl, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const active = getCoachPersona(selectedCoachId);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const menuPositionClass =
    menuAlign === "center"
      ? "left-1/2 -translate-x-1/2"
      : isRtl
        ? "right-0"
        : "left-0";

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="coach-persona-switcher-trigger"
        className={`inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#302E2B]/90 hover:bg-[#3C3A37] text-[var(--text-secondary)] hover:text-white transition-colors ${
          compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"
        }`}
        title={t("coachPersona.switchTitle")}
      >
        <span
          dir="ltr"
          data-testid="coach-title-badge-active"
          className="px-1 py-[1.5px] rounded-[3px] text-[9px] font-extrabold font-mono leading-none text-white tracking-tight shrink-0"
          style={{ backgroundColor: active.titleBadgeBgColor }}
        >
          {active.titleBadge}
        </span>
        <span className="font-semibold truncate max-w-[110px]">
          {active.shortName[language]}
        </span>
        <CoachCountryFlag
          countryCode={active.countryCode}
          label={active.originLabel[language]}
          size="xs"
        />
        <ChevronDown className="w-3 h-3 opacity-70 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          data-testid="coach-persona-menu"
          className={`absolute top-full mt-1.5 z-50 w-[272px] rounded-xl bg-[#262522] border border-white/15 shadow-2xl p-2 space-y-1.5 ${menuPositionClass}`}
        >
          <div className="px-2 pt-1 pb-0.5 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t("coachPersona.menuHeading")}
            </span>
            <span className="text-[9px] font-semibold text-[#26C2A3]">
              {t("coachPersona.moreSoon")}
            </span>
          </div>

          <div className="space-y-1">
            {COACH_PERSONA_LIST.map((persona) => {
              const isSelected = persona.id === active.id;
              return (
                <button
                  key={persona.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  data-testid={`coach-persona-option-${persona.id}`}
                  onClick={() => {
                    onSelectCoach(persona.id);
                    setOpen(false);
                  }}
                  className={`w-full rounded-lg p-2 flex items-center gap-2.5 text-start border transition-colors ${
                    isSelected
                      ? "bg-[#81B64C]/15 border-[#81B64C]/45 text-white"
                      : "bg-[#302E2B]/50 hover:bg-[#3C3A37]/80 border-transparent text-[var(--text-secondary)]"
                  }`}
                >
                  <CoachAvatar
                    coachId={persona.id}
                    variant="portrait"
                    sizeClass="w-9 h-9"
                    useGif={isSelected && coachUseGif}
                    classification={isSelected ? "best" : null}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        dir="ltr"
                        data-testid={`coach-title-badge-${persona.id}`}
                        className="px-1 py-[1.5px] rounded-[3px] text-[8.5px] font-mono font-extrabold text-white leading-none tracking-tight shrink-0"
                        style={{ backgroundColor: persona.titleBadgeBgColor }}
                      >
                        {persona.titleBadge}
                      </span>
                      <span className="text-xs font-bold truncate">
                        {persona.name[language].replace(/^(?:GM|IM|FM|NM|WGM|WIM)\s+/i, "")}
                      </span>
                      <CoachCountryFlag
                        countryCode={persona.countryCode}
                        label={persona.originLabel[language]}
                        size="xs"
                      />
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">
                      {persona.subtitle[language]}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {(onToggleGif || onToggleAvatar) && (
            <div className="pt-1.5 mt-1 border-t border-white/10 space-y-1 px-1">
              {onToggleGif && (
                <button
                  type="button"
                  onClick={() => onToggleGif(!coachUseGif)}
                  className="w-full px-2 py-1.5 rounded-md hover:bg-white/[0.06] flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#26C2A3]" />
                    <span>{t("coachPersona.animateToggle")}</span>
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      coachUseGif ? "bg-[#81B64C]" : "bg-white/25"
                    }`}
                  />
                </button>
              )}
              {onToggleAvatar && (
                <button
                  type="button"
                  onClick={() => onToggleAvatar(!showCoachAvatar)}
                  className="w-full px-2 py-1.5 rounded-md hover:bg-white/[0.06] flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
                >
                  <span className="flex items-center gap-1.5">
                    {showCoachAvatar ? (
                      <Eye className="w-3 h-3 text-[#81B64C]" />
                    ) : (
                      <EyeOff className="w-3 h-3 text-[var(--text-muted)]" />
                    )}
                    <span>{t("coachPersona.showAvatarToggle")}</span>
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      showCoachAvatar ? "bg-[#81B64C]" : "bg-white/25"
                    }`}
                  />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
