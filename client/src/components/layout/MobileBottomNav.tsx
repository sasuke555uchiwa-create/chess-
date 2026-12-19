import React from "react";
import { motion } from "framer-motion";
import type { AppSection } from "@shared/chess";
import type { TranslationKey } from "@/lib/i18n";
import { SECTION_NAV_ITEMS } from "./navConfig";

interface MobileBottomNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

export function MobileBottomNav({
  activeSection,
  onSelectSection,
  t,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label={t("app.name")}
      data-testid="mobile-bottom-nav"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 pb-[env(safe-area-inset-bottom)] surface-glass border-t border-[var(--border-subtle)] grid grid-cols-4 px-1 shadow-[0_-4px_20px_rgba(0,0,0,0.3)]"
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
            data-testid={`mobile-nav-${item.id}`}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold whitespace-nowrap interactive-surface ${
              active
                ? item.accentTextClass
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId="activeMobileNavPill"
                transition={{
                  type: "spring",
                  stiffness: 480,
                  damping: 36,
                }}
                className={`absolute top-0 inset-x-4 h-[2.5px] rounded-b-full ${item.accentBgClass}`}
                aria-hidden="true"
              />
            )}
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t(item.labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}
