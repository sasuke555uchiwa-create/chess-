import React from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ChevronDown,
  Cloud,
  History,
  Import,
  Link2,
  LogIn,
  LogOut,
  Puzzle,
  Search,
  Settings,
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

interface AppHeaderUser {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface AppHeaderProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onLogoClick: () => void;
  onOpenImport: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenLinkedGames: () => void;
  onOpenCommandPalette: () => void;
  onToggleSound: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  soundEnabled: boolean;
  engineReady: boolean;
  puzzlesCount: number;
  language: AppLanguage;
  user: AppHeaderUser | null;
  authLoading: boolean;
  accountMenuOpen: boolean;
  setAccountMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  accountMenuRef: React.RefObject<HTMLDivElement | null>;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

export function AppHeader({
  activeSection,
  onSelectSection,
  onLogoClick,
  onOpenImport,
  onOpenHistory,
  onOpenSettings,
  onOpenLinkedGames,
  onOpenCommandPalette,
  onToggleSound,
  onChangeLanguage,
  onSignIn,
  onSignOut,
  soundEnabled,
  engineReady,
  puzzlesCount,
  language,
  user,
  authLoading,
  accountMenuOpen,
  setAccountMenuOpen,
  accountMenuRef,
  t,
}: AppHeaderProps) {
  const activeMeta =
    SECTION_NAV_ITEMS.find((i) => i.id === activeSection) ?? SECTION_NAV_ITEMS[0];

  const safePhotoUrl = React.useMemo(() => {
    const raw = user?.photoURL?.trim();
    if (!raw) return null;
    if (raw.startsWith("https://") || raw.startsWith("/")) {
      return raw;
    }
    return null;
  }, [user?.photoURL]);

  const [photoFailed, setPhotoFailed] = React.useState(false);

  React.useEffect(() => {
    setPhotoFailed(false);
  }, [safePhotoUrl]);

  const userInitial = (user?.displayName || user?.email || "")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <header className="lg:hidden h-12 sm:h-14 border-b border-[var(--border-subtle)] surface-glass sticky top-0 z-30 shrink-0 shadow-[var(--rim-highlight)]">
      <div className="max-w-[1600px] mx-auto w-full h-full px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Logo Start + Desktop Unified Sliding Nav */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-start interactive-surface"
          >
            <MirqabLogo className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
            <h1 className="text-xs sm:text-base font-bold text-white whitespace-nowrap">
              <span className="sm:hidden">{t("nav.shortName")}</span>
              <span className="hidden sm:inline">{t("app.name")}</span>
            </h1>
          </button>

          <nav
            aria-label={t("app.name")}
            className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-[#1E1D1A]/80 border border-[var(--border-subtle)]"
          >
            {SECTION_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  aria-current={active ? "page" : undefined}
                  data-testid={`nav-section-${item.id}`}
                  className={`relative px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 interactive-surface ${
                    active
                      ? "text-[#141711] font-bold"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeNavPill"
                      transition={{
                        type: "spring",
                        stiffness: 460,
                        damping: 36,
                      }}
                      className={`absolute inset-0 rounded-md shadow-xs ${item.accentBgClass}`}
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                      active ? "text-[#141711]" : item.accentTextClass
                    }`}
                  />
                  <span className="relative z-10">{t(item.labelKey)}</span>
                  {item.id === "puzzles" && puzzlesCount > 0 && (
                    <span
                      className={`relative z-10 font-mono tabular-nums text-[10px] ${
                        active ? "text-[#141711]/85" : item.accentTextClass
                      }`}
                    >
                      {puzzlesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {engineReady && (
            <span
              data-testid="engine-ready-badge"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] whitespace-nowrap"
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: activeMeta.accentHex }}
              />
              <span>{t("engine.ready")}</span>
            </span>
          )}
        </div>

        {/* Action Buttons + Quick Command Palette + Language Switcher */}
        <nav className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={
              language === "ar"
                ? "بحث سريع (Ctrl+K)"
                : language === "fr"
                  ? "Palette rapide (Ctrl+K)"
                  : "Quick Jump (Ctrl+K)"
            }
            title={
              language === "ar"
                ? "بحث سريع (Ctrl+K)"
                : language === "fr"
                  ? "Palette rapide (Ctrl+K)"
                  : "Quick Jump (Ctrl+K)"
            }
            data-testid="navbar-command-button"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E1D1A]/80 hover:bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] hover:text-white interactive-surface whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">
              {language === "ar"
                ? "بحث سريع"
                : language === "fr"
                  ? "Rechercher"
                  : "Quick jump"}
            </span>
            <kbd
              dir="ltr"
              className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[var(--text-secondary)]"
            >
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            aria-label={t("nav.import")}
            data-testid="navbar-import-button"
            className="btn-chess-primary px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Import className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t("nav.import")}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("progress")}
            aria-label={t("section.progress")}
            title={t("progress.title")}
            data-testid="navbar-progress-button"
            className={`btn-chess-secondary px-2 py-1.5 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
              activeSection === "progress"
                ? "border-[#8B95F6]/60 text-[#C7CEFF]"
                : ""
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#8B95F6] shrink-0" />
            <span className="hidden sm:inline">{t("section.progress")}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("puzzles")}
            aria-label={t("nav.puzzles")}
            title={t("puzzles.title")}
            data-testid="navbar-puzzles-button"
            className="hidden sm:inline-flex md:hidden btn-chess-secondary px-2 py-1.5 text-xs font-semibold items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Puzzle className="w-3.5 h-3.5 text-[#26C2A3] shrink-0" />
            {puzzlesCount > 0 && (
              <span className="font-mono tabular-nums text-[10px] text-[#5EEAD4]">
                {puzzlesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={t("nav.history")}
            title={t("nav.history")}
            data-testid="navbar-history-button"
            className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <History className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="hidden lg:inline">{t("nav.history")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t("nav.settings")}
            title={t("nav.settings")}
            data-testid="navbar-settings-button"
            className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="hidden lg:inline">{t("nav.settings")}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
            aria-label={soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
            className="hidden sm:inline-flex btn-chess-secondary p-1.5 sm:p-2 text-[var(--accent-primary)] shrink-0"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </button>

          {/* Compact EN | FR | AR Language Switcher */}
          <div
            role="group"
            aria-label={t("nav.language")}
            dir="ltr"
            data-testid="navbar-language-switcher"
            className="inline-flex items-center rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] p-0.5 shrink-0"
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
                  data-testid={`navbar-lang-${code}`}
                  className={`px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md text-[10px] sm:text-[11px] font-bold tracking-tight interactive-surface whitespace-nowrap ${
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

          {!user ? (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              data-testid="google-signin-button"
              aria-label={t("nav.signIn")}
              className="btn-chess-secondary px-2 py-1.5 sm:px-3 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <span className="hidden sm:inline">{t("nav.signIn")}</span>
            </button>
          ) : (
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                data-testid="user-menu-button"
                className="btn-chess-secondary px-1.5 py-1 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {safePhotoUrl && !photoFailed ? (
                  <img
                    src={safePhotoUrl}
                    alt={user.displayName || t("nav.defaultUser")}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="w-5 h-5 rounded-full object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <span
                    data-testid="user-avatar-fallback"
                    className="w-5 h-5 rounded-full bg-[#81B64C]/25 border border-[#81B64C]/40 text-[#A7E16C] flex items-center justify-center text-[10px] font-bold leading-none shrink-0"
                  >
                    {userInitial || <UserIcon className="w-3 h-3" />}
                  </span>
                )}
                <span className="hidden sm:inline truncate max-w-[120px] text-white">
                  {user.displayName || t("nav.accountFallback")}
                </span>
                <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-2 w-56 rounded-xl surface-elevated p-1.5 z-50 space-y-1"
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
                      setAccountMenuOpen(false);
                      onSelectSection("progress");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start interactive-surface"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#8B95F6] shrink-0" />
                    <span>{t("progress.title")}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenHistory();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start interactive-surface"
                  >
                    <History className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    <span>{t("nav.myGames")}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenLinkedGames();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start interactive-surface"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    <span>{t("analyze.sub.linkedGames")}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSelectSection("puzzles");
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center justify-between gap-2 text-start interactive-surface"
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
                    onTriggered={() => setAccountMenuOpen(false)}
                  />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-[#FCA5A5] hover:bg-[#EF4444]/15 flex items-center gap-2 text-start interactive-surface"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>{t("nav.signOut")}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
