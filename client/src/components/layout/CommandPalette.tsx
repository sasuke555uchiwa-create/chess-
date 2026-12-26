import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Globe,
  History,
  Import,
  Keyboard,
  Palette,
  Search,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { AppLanguage, AppSection, GameReviewResult } from "@shared/chess";
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  type TranslationKey,
} from "@/lib/i18n";
import { getLocalizedCopy, type LocalizedCopy } from "@/lib/learningHelpers";
import type { BoardThemeKey } from "@/lib/preferences";
import { SECTION_NAV_ITEMS } from "./navConfig";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language: AppLanguage;
  soundEnabled: boolean;
  boardTheme: BoardThemeKey;
  recentGames: GameReviewResult[];
  onSelectSection: (section: AppSection) => void;
  onOpenOpeningCourse: (courseId: string) => void;
  onLoadRecentGame: (game: GameReviewResult) => void;
  onOpenImport: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeBoardTheme: (theme: BoardThemeKey) => void;
  onToggleSound: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const BOARD_THEME_CHOICES: Array<{ id: BoardThemeKey; label: string }> = [
  { id: "tournament_green", label: "Tournament Green" },
  { id: "wood", label: "Warm Wood" },
  { id: "slate", label: "Slate Blue" },
  { id: "petrol", label: "Mirqab Teal" },
];

interface OpeningCourseMenuItem {
  id: string;
  eco: string;
  title: LocalizedCopy;
}

export function CommandPalette({
  open,
  onOpenChange,
  language,
  soundEnabled,
  boardTheme,
  recentGames,
  onSelectSection,
  onOpenOpeningCourse,
  onLoadRecentGame,
  onOpenImport,
  onOpenHistory,
  onOpenSettings,
  onOpenShortcuts,
  onChangeLanguage,
  onChangeBoardTheme,
  onToggleSound,
  t,
}: CommandPaletteProps) {
  const [openingCourses, setOpeningCourses] = useState<OpeningCourseMenuItem[]>(
    []
  );

  useEffect(() => {
    if (!open || openingCourses.length > 0) return;
    let cancelled = false;
    void import("@/lib/openingCourses").then((mod) => {
      if (cancelled) return;
      setOpeningCourses(
        mod.CURATED_OPENING_COURSES.map((c) => ({
          id: c.id,
          eco: c.eco,
          title: c.title,
        }))
      );
    });
    return () => {
      cancelled = true;
    };
  }, [open, openingCourses.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const placeholder =
    language === "ar"
      ? "ابحث عن افتتاحية، تبويب، مباراة، أو إعداد..."
      : language === "fr"
        ? "Rechercher une ouverture, un onglet, une partie..."
        : "Jump to opening, section, recent game, or setting...";

  const labels = {
    sections:
      language === "ar"
        ? "الأقسام"
        : language === "fr"
          ? "Sections"
          : "Navigate",
    openings:
      language === "ar"
        ? "الافتتاحيات"
        : language === "fr"
          ? "Ouvertures"
          : "Opening Courses",
    recentGames:
      language === "ar"
        ? "المباريات الأخيرة"
        : language === "fr"
          ? "Parties récentes"
          : "Recent Games",
    actions:
      language === "ar"
        ? "إجراءات سريعة"
        : language === "fr"
          ? "Actions rapides"
          : "Quick Actions",
    preferences:
      language === "ar"
        ? "اللغة والمظهر"
        : language === "fr"
          ? "Langue et thème"
          : "Language & Theme",
    empty:
      language === "ar"
        ? "لا توجد نتائج مطابقة"
        : language === "fr"
          ? "Aucun résultat"
          : "No matching commands",
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cmdk-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => onOpenChange(false)}
          className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            key="cmdk-panel"
            role="dialog"
            aria-modal="true"
            aria-label={placeholder}
            data-testid="command-palette-dialog"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl surface-elevated overflow-hidden"
          >
            <Command className="w-full text-[var(--foreground)]">
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
                <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <Command.Input
                  autoFocus
                  data-testid="command-palette-input"
                  placeholder={placeholder}
                  className="w-full bg-transparent text-sm text-white placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <kbd
                  dir="ltr"
                  className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[var(--text-muted)] shrink-0"
                >
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[60vh] overflow-y-auto p-2 space-y-2">
                <Command.Empty className="py-8 text-center text-xs text-[var(--text-muted)]">
                  {labels.empty}
                </Command.Empty>

                <Command.Group
                  heading={labels.sections}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
                >
                  {SECTION_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Command.Item
                        key={item.id}
                        value={`section ${item.id} ${t(item.labelKey)}`}
                        onSelect={() => {
                          onSelectSection(item.id);
                          onOpenChange(false);
                        }}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${item.accentTextClass}`}
                        />
                        <span>{t(item.labelKey)}</span>
                      </Command.Item>
                    );
                  })}
                  <Command.Item
                    value={`section progress radar stats ${t("section.progress")} ${t("progress.title")}`}
                    onSelect={() => {
                      onSelectSection("progress");
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    <Activity className="w-4 h-4 shrink-0 text-[#C7CEFF]" />
                    <span>{t("progress.title")}</span>
                  </Command.Item>
                </Command.Group>

                {openingCourses.length > 0 && (
                  <Command.Group
                    heading={labels.openings}
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
                  >
                    {openingCourses.map((course) => (
                      <Command.Item
                        key={course.id}
                        value={`opening ${course.eco} ${course.title.en} ${course.title.fr} ${course.title.ar}`}
                        onSelect={() => {
                          onOpenOpeningCourse(course.id);
                          onOpenChange(false);
                        }}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <BookOpen className="w-3.5 h-3.5 text-[#FCD34D] shrink-0" />
                          <span className="truncate">
                            {getLocalizedCopy(course.title, language)}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                          {course.eco}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {recentGames.length > 0 && (
                  <Command.Group
                    heading={labels.recentGames}
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
                  >
                    {recentGames.slice(0, 5).map((g) => (
                      <Command.Item
                        key={g.id}
                        value={`game ${g.white.name} ${g.black.name} ${g.opening?.nameAr ?? ""}`}
                        onSelect={() => {
                          onLoadRecentGame(g);
                          onOpenChange(false);
                        }}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <History className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
                          <span className="truncate">
                            {g.white.name} vs {g.black.name}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                          {g.result || "—"}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                <Command.Group
                  heading={labels.actions}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
                >
                  <Command.Item
                    value="import pgn fen"
                    onSelect={() => {
                      onOpenImport();
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    <Import className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
                    <span>{t("nav.import")}</span>
                  </Command.Item>
                  <Command.Item
                    value="history archive games"
                    onSelect={() => {
                      onOpenHistory();
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
                    <span>{t("nav.history")}</span>
                  </Command.Item>
                  <Command.Item
                    value="settings preferences api model"
                    onSelect={() => {
                      onOpenSettings();
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span>{t("nav.settings")}</span>
                  </Command.Item>
                  <Command.Item
                    value="keyboard shortcuts help hotkeys ?"
                    onSelect={() => {
                      onOpenChange(false);
                      onOpenShortcuts();
                    }}
                    className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Keyboard className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
                      <span>{t("shortcuts.title")}</span>
                    </span>
                    <kbd
                      dir="ltr"
                      className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[var(--text-muted)] shrink-0"
                    >
                      ?
                    </kbd>
                  </Command.Item>
                  <Command.Item
                    value="sound mute audio toggle"
                    onSelect={() => {
                      onToggleSound();
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                  >
                    {soundEnabled ? (
                      <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
                    )}
                    <span>
                      {soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
                    </span>
                  </Command.Item>
                </Command.Group>

                <Command.Group
                  heading={labels.preferences}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
                >
                  {SUPPORTED_LANGUAGES.map((code) => (
                    <Command.Item
                      key={code}
                      value={`language lang ${code} ${LANGUAGE_LABELS[code].native}`}
                      onSelect={() => {
                        onChangeLanguage(code);
                        onOpenChange(false);
                      }}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Globe className="w-3.5 h-3.5 text-[#C7CEFF] shrink-0" />
                        <span>{LANGUAGE_LABELS[code].native}</span>
                      </span>
                      {language === code && (
                        <span className="text-[10px] font-bold text-[#A7E16C]">
                          ✓
                        </span>
                      )}
                    </Command.Item>
                  ))}
                  {BOARD_THEME_CHOICES.map((theme) => (
                    <Command.Item
                      key={theme.id}
                      value={`theme board ${theme.id} ${theme.label}`}
                      onSelect={() => {
                        onChangeBoardTheme(theme.id);
                        onOpenChange(false);
                      }}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Palette className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
                        <span>{theme.label}</span>
                      </span>
                      {boardTheme === theme.id && (
                        <span className="text-[10px] font-bold text-[#5EEAD4]">
                          ✓
                        </span>
                      )}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
