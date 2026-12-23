import React from "react";
import { Keyboard, Navigation, Compass, Sparkles } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import type { TranslationKey } from "@/lib/i18n";

interface ShortcutRow {
  labelKey: TranslationKey;
  keys: string[];
  swatchColor?: string;
}

interface ShortcutGroup {
  titleKey: TranslationKey;
  Icon: React.ComponentType<{ className?: string }>;
  rows: ShortcutRow[];
}

export function ShortcutsModal() {
  const { t } = useLanguage();

  const groups: ShortcutGroup[] = [
    {
      titleKey: "shortcuts.group.navigation",
      Icon: Compass,
      rows: [
        { labelKey: "shortcuts.nextMove", keys: ["→"] },
        { labelKey: "shortcuts.prevMove", keys: ["←"] },
        { labelKey: "shortcuts.firstMove", keys: ["↑", "Home"] },
        { labelKey: "shortcuts.lastMove", keys: ["↓", "End"] },
        { labelKey: "shortcuts.nextCritical", keys: ["]", "N"] },
        { labelKey: "shortcuts.prevCritical", keys: ["[", "P"] },
      ],
    },
    {
      titleKey: "shortcuts.group.board",
      Icon: Navigation,
      rows: [
        { labelKey: "shortcuts.flipBoard", keys: ["X", "F"] },
        { labelKey: "shortcuts.focusMode", keys: ["Z"] },
        { labelKey: "shortcuts.bestArrow", keys: ["B"] },
        { labelKey: "shortcuts.autoPlay", keys: ["A"] },
        { labelKey: "shortcuts.muteSound", keys: ["M"] },
        { labelKey: "shortcuts.playBestMove", keys: ["Space"] },
      ],
    },
    {
      titleKey: "shortcuts.group.annotations",
      Icon: Sparkles,
      rows: [
        { labelKey: "shortcuts.copyFen", keys: ["Shift", "C"] },
        { labelKey: "shortcuts.quickJump", keys: ["Ctrl / ⌘", "K"] },
        { labelKey: "shortcuts.openHelp", keys: ["?"] },
        { labelKey: "shortcuts.closeModal", keys: ["Esc"] },
        {
          labelKey: "shortcuts.rightClickRed",
          keys: [t("shortcuts.rightClickDrag")],
          swatchColor: "#EF4444",
        },
        {
          labelKey: "shortcuts.rightClickGreen",
          keys: ["Shift / Ctrl", t("shortcuts.rightClickDrag")],
          swatchColor: "#22C55E",
        },
        {
          labelKey: "shortcuts.rightClickBlue",
          keys: ["Alt", t("shortcuts.rightClickDrag")],
          swatchColor: "#38BDF8",
        },
      ],
    },
  ];

  return (
    <div data-testid="shortcuts-modal-content" className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Keyboard className="w-4 h-4 text-[#81B64C] shrink-0" />
        <span>{t("shortcuts.subtitle")}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
        {groups.map(({ titleKey, Icon, rows }, groupIdx) => (
          <section
            key={titleKey}
            className={`rounded-xl bg-[#21201D] border border-white/[0.06] overflow-hidden ${
              groupIdx === 2 ? "md:col-span-2" : ""
            }`}
          >
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-white/[0.06] bg-white/[0.02]">
              <Icon className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {t(titleKey)}
              </h3>
            </div>

            <div
              className={
                groupIdx === 2
                  ? "grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-white/[0.04]"
                  : "divide-y divide-white/[0.04]"
              }
            >
              {rows.map((row) => (
                <div
                  key={row.labelKey}
                  className="flex items-center justify-between gap-2.5 px-3 py-1.5 text-xs bg-[#21201D]"
                >
                  <span className="flex items-center gap-2 text-[var(--text-primary)] min-w-0">
                    {row.swatchColor && (
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
                        style={{ backgroundColor: row.swatchColor }}
                      />
                    )}
                    <span className="truncate">{t(row.labelKey)}</span>
                  </span>

                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1 shrink-0"
                  >
                    {row.keys.map((k, idx) => (
                      <React.Fragment key={`${row.labelKey}-${k}-${idx}`}>
                        {idx > 0 &&
                          (row.labelKey.startsWith("shortcuts.rightClick") ||
                            row.labelKey === "shortcuts.copyFen" ||
                            row.labelKey === "shortcuts.quickJump") && (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              +
                            </span>
                          )}
                        {idx > 0 &&
                          !row.labelKey.startsWith("shortcuts.rightClick") &&
                          row.labelKey !== "shortcuts.copyFen" &&
                          row.labelKey !== "shortcuts.quickJump" && (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              /
                            </span>
                          )}
                        <kbd className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-md bg-[#161512] border border-white/15 border-b-2 text-[10.5px] font-mono font-semibold text-white shadow-xs whitespace-nowrap">
                          {k}
                        </kbd>
                      </React.Fragment>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
