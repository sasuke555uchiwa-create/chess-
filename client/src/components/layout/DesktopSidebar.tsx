import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ChevronUp,
  Cloud,
  HelpCircle,
  History,
  Import,
  Link2,
  LogIn,
  LogOut,
  Puzzle,
  Search,
  Settings,
  Swords,
  User as UserIcon,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { AppLanguage, AppSection } from "@shared/chess";
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  type TranslationKey,
} from "@/lib/i18n";
import { MirqabLogo } from "@/components/MirqabLogo";
import { PWAInstallButton } from "./PWAInstallControl";
import { SECTION_NAV_ITEMS } from "./navConfig";

interface DesktopSidebarUser {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface DesktopSidebarProps {
  activeSection: AppSection;
  analyzeSubTab: "board" | "linked";
  onSelectSection: (section: AppSection) => void;
  onSelectAnalyzeBoard: () => void;
  onOpenLinkedGames: () => void;
  onLogoClick: () => void;
  onOpenPlayVsBot?: () => void;
  onOpenImport: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandPalette: () => void;
  onToggleSound: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  collapsed?: boolean;
  soundEnabled: boolean;
  engineReady: boolean;
  puzzlesCount: number;
  linkedGamesCount: number;
  language: AppLanguage;
  user: DesktopSidebarUser | null;
  authLoading: boolean;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

export function DesktopSidebar({
  activeSection,
  analyzeSubTab,
  onSelectSection,
  onSelectAnalyzeBoard,
  onOpenLinkedGames,
  onLogoClick,
  onOpenPlayVsBot,
  onOpenImport,
  onOpenHistory,
  onOpenSettings,
  onOpenShortcuts,
  onOpenCommandPalette,
  onToggleSound,
  onChangeLanguage,
  onSignIn,
  onSignOut,
  collapsed = false,
  soundEnabled,
  engineReady,
  puzzlesCount,
  linkedGamesCount,
  language,
  user,
  authLoading,
  t,
}: DesktopSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  const safePhotoUrl = useMemo(() => {
    const raw = user?.photoURL?.trim();
    if (!raw) return null;
    if (raw.startsWith("https://") || raw.startsWith("/")) {
      return raw;
    }
    return null;
  }, [user?.photoURL]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [safePhotoUrl]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  const userInitial = (user?.displayName || user?.email || "")
    .trim()
    .charAt(0)
    .toUpperCase();

  const quickJumpLabel =
    language === "ar"
      ? "بحث سريع"
      : language === "fr"
        ? "Rechercher"
        : "Quick jump";

  const isLinkedActive = activeSection === "analyze" && analyzeSubTab === "linked";

  return (
    <aside
      data-testid="desktop-sidebar"
      aria-label={t("app.name")}
      className={`hidden ${
        collapsed ? "lg:hidden" : "lg:flex"
      } w-[188px] shrink-0 h-dvh sticky top-0 bg-[#21201d] border-e border-white/[0.06] flex-col justify-between px-2.5 py-3 select-none z-30`}
    >
      {/* Top Group: Brand + Primary Nav + Quick Actions */}
      <div className="flex flex-col gap-3.5 min-h-0 overflow-y-auto pe-0.5">
        {/* Brand Header + Tiny SF 18 Dot */}
        <div className="flex items-center justify-between gap-1.5 px-1">
          <button
            type="button"
            onClick={onLogoClick}
            title={t("app.name")}
            className="flex items-center gap-2 min-w-0 text-start interactive-surface group"
          >
            <MirqabLogo className="w-6 h-6 shrink-0" />
            <span className="text-[14px] font-extrabold tracking-tight text-white whitespace-nowrap group-hover:text-[#A7E16C] transition-colors">
              {t("nav.shortName")}
            </span>
          </button>

          <span
            title={engineReady ? t("engine.ready") : t("engine.loading")}
            data-testid="desktop-sf18-indicator"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] shrink-0"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                engineReady ? "bg-[#81B64C]" : "bg-[#F59E0B] animate-pulse"
              }`}
            />
            <span dir="ltr" className="font-mono tabular-nums text-[9px] font-semibold text-[var(--text-secondary)]">
              SF 18
            </span>
          </span>
        </div>

        {/* Primary Section Navigation */}
        <nav aria-label={t("app.name")} className="flex flex-col gap-1">
          {SECTION_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.id === "analyze"
                ? activeSection === "analyze" && analyzeSubTab === "board"
                : activeSection === item.id;

            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id === "analyze") {
                      onSelectAnalyzeBoard();
                    } else {
                      onSelectSection(item.id);
                    }
                  }}
                  aria-current={active ? "page" : undefined}
                  data-testid={`sidebar-nav-${item.id}`}
                  className={`relative w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 text-start interactive-surface ${
                    active
                      ? "text-[#141711] font-bold"
                      : "text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktopSidebarActivePill"
                      transition={{
                        type: "spring",
                        stiffness: 460,
                        damping: 36,
                      }}
                      className={`absolute inset-0 rounded-lg shadow-xs ${item.accentBgClass}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[#141711]" : item.accentTextClass
                      }`}
                    />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </span>
                  {item.id === "puzzles" && puzzlesCount > 0 && (
                    <span
                      className={`relative z-10 font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded ${
                        active
                          ? "bg-black/15 text-[#141711] font-bold"
                          : "bg-white/[0.06] text-[#5EEAD4]"
                      }`}
                    >
                      {puzzlesCount}
                    </span>
                  )}
                </button>
                {item.id === "learn" && onOpenPlayVsBot && (
                  <button
                    type="button"
                    onClick={onOpenPlayVsBot}
                    data-testid="sidebar-play-bot-button"
                    className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-[#B9EA85] hover:text-white hover:bg-[#81B64C]/18 border border-[#81B64C]/25 bg-[#81B64C]/10 flex items-center gap-2 text-start interactive-surface"
                  >
                    <Swords className="w-4 h-4 shrink-0 text-[#95BB4A]" />
                    <span className="truncate">{t("playBot.sidebarBtn")}</span>
                  </button>
                )}
              </React.Fragment>
            );
          })}

          {/* Progress Radar entry directly below AI Coach */}
          {(() => {
            const active = activeSection === "progress";
            return (
              <button
                type="button"
                onClick={() => onSelectSection("progress")}
                aria-current={active ? "page" : undefined}
                data-testid="sidebar-nav-progress"
                className={`relative w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 text-start interactive-surface ${
                  active
                    ? "text-[#141711] font-bold"
                    : "text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopSidebarActivePill"
                    transition={{
                      type: "spring",
                      stiffness: 460,
                      damping: 36,
                    }}
                    className="absolute inset-0 rounded-lg shadow-xs bg-[#8B95F6]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2 min-w-0">
                  <Activity
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#141711]" : "text-[#C7CEFF]"
                    }`}
                  />
                  <span className="truncate">{t("section.progress")}</span>
                </span>
              </button>
            );
          })()}
        </nav>

        {/* Quick Actions */}
        <div className="pt-2.5 border-t border-white/[0.06] flex flex-col gap-1">
          <button
            type="button"
            onClick={onOpenImport}
            data-testid="sidebar-import-button"
            className="w-full px-2.5 py-2 rounded-lg bg-[#81B64C]/18 hover:bg-[#81B64C]/28 border border-[#81B64C]/35 text-[#B9EA85] text-xs font-bold flex items-center gap-2 text-start interactive-surface"
          >
            <Import className="w-4 h-4 shrink-0 text-[#95BB4A]" />
            <span className="truncate">{t("nav.import")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLinkedGames}
            aria-current={isLinkedActive ? "page" : undefined}
            data-testid="sidebar-linked-button"
            className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between gap-2 text-start interactive-surface ${
              isLinkedActive
                ? "bg-white/[0.1] text-white font-semibold border border-white/10"
                : "text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Link2 className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span className="truncate">{t("analyze.sub.linkedGames")}</span>
            </span>
            {linkedGamesCount > 0 && (
              <span className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A7E16C] shrink-0">
                {linkedGamesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            data-testid="sidebar-history-button"
            className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04] flex items-center gap-2 text-start interactive-surface"
          >
            <History className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span className="truncate">{t("nav.history")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            data-testid="sidebar-command-button"
            className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.04] flex items-center justify-between gap-1.5 text-start interactive-surface"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{quickJumpLabel}</span>
            </span>
            <kbd
              dir="ltr"
              className="font-mono text-[9.5px] px-1 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--text-secondary)] shrink-0"
            >
              ⌘K
            </kbd>
          </button>
        </div>
      </div>

      {/* Bottom Pinned Utilities */}
      <div className="pt-2.5 border-t border-white/[0.06] flex flex-col gap-2 shrink-0">
        {/* Compact Language Pill + Sound Toggle */}
        <div className="flex items-center justify-between gap-1.5">
          <div
            role="group"
            aria-label={t("nav.language")}
            dir="ltr"
            data-testid="sidebar-language-switcher"
            className="inline-flex flex-1 items-center justify-between rounded-lg bg-[#1A1916] border border-white/[0.06] p-0.5"
          >
            {SUPPORTED_LANGUAGES.map((code) => {
              const active = language === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  aria-pressed={active}
                  aria-label={LANGUAGE_LABELS[code].native}
                  data-testid={`sidebar-lang-${code}`}
                  className={`flex-1 py-1 rounded-md text-[10px] font-bold tracking-tight interactive-surface whitespace-nowrap ${
                    active
                      ? "bg-[#81B64C] text-[#141711] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  {LANGUAGE_LABELS[code].code}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            title={`${soundEnabled ? t("nav.muteSound") : t("nav.enableSound")} (M)`}
            aria-label={soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
            data-testid="sidebar-sound-button"
            className="p-1.5 rounded-lg bg-[#1A1916] border border-white/[0.06] text-[var(--accent-primary)] hover:bg-white/[0.06] shrink-0 interactive-surface"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title={`${t("shortcuts.title")} (?)`}
            aria-label={t("shortcuts.title")}
            data-testid="sidebar-shortcuts-button"
            className="p-1.5 rounded-lg bg-[#1A1916] border border-white/[0.06] text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] shrink-0 interactive-surface"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Dismissible One-Tap PWA Install Prompt */}
        <PWAInstallButton variant="sidebar" />

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          data-testid="sidebar-settings-button"
          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04] flex items-center gap-2 text-start interactive-surface"
        >
          <Settings className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]" />
          <span className="truncate">{t("nav.settings")}</span>
        </button>

        {/* User Profile Menu / Sign In */}
        {!user ? (
          <button
            type="button"
            disabled={authLoading}
            onClick={onSignIn}
            data-testid="sidebar-signin-button"
            className="w-full px-2.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.07] text-xs font-semibold text-white flex items-center gap-2 text-start disabled:opacity-60 interactive-surface"
          >
            <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span className="truncate">{t("nav.signIn")}</span>
          </button>
        ) : (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              data-testid="sidebar-user-menu-button"
              className="w-full px-2 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-xs font-semibold flex items-center justify-between gap-1.5 text-start interactive-surface"
            >
              <span className="flex items-center gap-2 min-w-0">
                {safePhotoUrl && !photoFailed ? (
                  <img
                    src={safePhotoUrl}
                    alt={user.displayName || t("nav.defaultUser")}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="w-5 h-5 rounded-full object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#81B64C]/25 border border-[#81B64C]/40 text-[#A7E16C] flex items-center justify-center text-[10px] font-bold leading-none shrink-0">
                    {userInitial || <UserIcon className="w-3 h-3" />}
                  </span>
                )}
                <span className="truncate text-white text-[11.5px]">
                  {user.displayName || t("nav.accountFallback")}
                </span>
              </span>
              <ChevronUp
                className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute bottom-full mb-1.5 start-0 w-52 rounded-xl surface-elevated p-1.5 z-50 space-y-1 shadow-2xl"
              >
                <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] text-start">
                  <div className="text-xs font-bold text-white truncate">
                    {user.displayName || t("nav.defaultUser")}
                  </div>
                  {user.email && (
                    <div
                      dir="ltr"
                      className="text-[11px] text-[var(--text-muted)] truncate text-start"
                    >
                      {user.email}
                    </div>
                  )}
                  <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#81B64C]">
                    <Cloud className="w-3 h-3" />
                    <span>{t("nav.cloudSyncActive")}</span>
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenHistory();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start interactive-surface"
                >
                  <History className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span>{t("nav.myGames")}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLinkedGames();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start interactive-surface"
                >
                  <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span>{t("analyze.sub.linkedGames")}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelectSection("puzzles");
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center justify-between gap-2 text-start interactive-surface"
                >
                  <span className="flex items-center gap-2">
                    <Puzzle className="w-3.5 h-3.5 text-[#26C2A3] shrink-0" />
                    <span>{t("puzzles.title")}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] font-mono tabular-nums text-[10px] text-[#5EEAD4]">
                    {puzzlesCount}
                  </span>
                </button>

                <PWAInstallButton
                  variant="menuitem"
                  onTriggered={() => setMenuOpen(false)}
                />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs text-[#FCA5A5] hover:bg-[#EF4444]/15 flex items-center gap-2 text-start interactive-surface"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>{t("nav.signOut")}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
