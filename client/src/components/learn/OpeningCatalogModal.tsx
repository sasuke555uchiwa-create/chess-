import React, { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedCopy } from "@/lib/openingCourses";
import {
  WORLD_OPENING_CATALOG,
  type OpeningCatalogEntry,
  type OpeningCatalogFamily,
} from "@/lib/openingCatalog";
import { replayOpeningMovesToFen } from "@/lib/openingCourses";
import type { BoardThemeKey, PieceStyleKey } from "@/lib/preferences";
import { MiniChessBoard } from "@/components/MiniChessBoard";

interface OpeningCatalogModalProps {
  open: boolean;
  /** Optional shelf context that triggered the modal (defaults to showing all families). */
  preferredSide?: "w" | "b" | null;
  addedOpeningIds: readonly string[];
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  onToggleOpening: (entry: OpeningCatalogEntry) => void;
  onClose: () => void;
}

const PREVIEW_FEN_CACHE = new Map<string, string>();

function getCatalogPreviewFen(entry: OpeningCatalogEntry): string {
  const cached = PREVIEW_FEN_CACHE.get(entry.id);
  if (cached) return cached;
  const fen = replayOpeningMovesToFen(entry.previewMovesSan);
  PREVIEW_FEN_CACHE.set(entry.id, fen);
  return fen;
}

export function OpeningCatalogModal({
  open,
  preferredSide = null,
  addedOpeningIds,
  themeKey,
  pieceStyle,
  onToggleOpening,
  onClose,
}: OpeningCatalogModalProps) {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<OpeningCatalogFamily>("all");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setFamily("all");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const addedSet = useMemo(() => new Set(addedOpeningIds), [addedOpeningIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORLD_OPENING_CATALOG.filter((entry) => {
      if (family !== "all" && entry.family !== family) return false;
      if (!q) return true;
      return (
        entry.title.en.toLowerCase().includes(q) ||
        entry.title.fr.toLowerCase().includes(q) ||
        entry.title.ar.toLowerCase().includes(q) ||
        entry.eco.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      if (preferredSide) {
        const aMatch = a.defaultSide === preferredSide ? 0 : 1;
        const bMatch = b.defaultSide === preferredSide ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      return 0;
    });
  }, [family, preferredSide, query]);

  if (!open) return null;

  const tabs: Array<{ key: OpeningCatalogFamily; label: string }> = [
    { key: "all", label: t("learn.catalog.familyAll") },
    { key: "open_e4", label: t("learn.catalog.familyOpen") },
    { key: "semi_open", label: t("learn.catalog.familySemi") },
    { key: "closed_flank", label: t("learn.catalog.familyClosed") },
  ];

  return (
    <div
      data-testid="opening-catalog-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("learn.catalog.title")}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] sm:max-h-[85vh] rounded-t-3xl sm:rounded-2xl bg-[#18211E] border border-[#2C3E37] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0 bg-[#141C1A]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                {t("learn.catalog.title")}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#26C2A3]/18 border border-[#26C2A3]/40 text-[#5EEAD4] text-[11px] font-mono tabular-nums font-bold shrink-0">
                {t("learn.catalog.countAdded", { count: addedSet.size })}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
              {t("learn.catalog.subtitle")}
            </p>
          </div>
          <button
            type="button"
            data-testid="opening-catalog-close"
            onClick={onClose}
            aria-label={t("coach2.ui.closeModal")}
            className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Family Filters */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0 bg-[#161E1B]">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="opening-catalog-search"
              placeholder={t("learn.catalog.searchPlaceholder")}
              className="w-full h-10 rounded-xl bg-[#0F1513] border border-[var(--border-subtle)] focus:border-[#26C2A3] focus:outline-none ps-9 pe-3 text-sm text-white placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map((tab) => {
              const active = family === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-testid={`opening-catalog-filter-${tab.key}`}
                  onClick={() => setFamily(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? "bg-[#26C2A3] text-[#0A1714]"
                      : "bg-white/[0.06] text-[var(--text-secondary)] hover:bg-white/[0.12] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-3 Column Catalog Grid matching LotusChess frames */}
        <div className="overflow-y-auto p-3.5 sm:p-5 flex-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--text-muted)]">
              {t("learn.catalog.empty")}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filtered.map((entry) => {
                const isAdded = addedSet.has(entry.id);
                const previewFen = getCatalogPreviewFen(entry);

                return (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={`catalog-opening-card-${entry.id}`}
                    data-added={isAdded ? "true" : "false"}
                    onClick={() => onToggleOpening(entry)}
                    className={`group relative rounded-xl p-2.5 text-start flex flex-col gap-2 transition-colors border active:scale-[0.98] ${
                      isAdded
                        ? "bg-[#193029] border-[#81B64C] shadow-[0_0_0_1px_rgba(129,182,76,0.3)]"
                        : "bg-[#202B27] border-[var(--border-subtle)] hover:border-[#26C2A3]/60 hover:bg-[#24322D]"
                    }`}
                  >
                    {/* Header row: Title + ECO + Checkmark/Plus (zero overlap!) */}
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {getLocalizedCopy(entry.title, language)}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                          <span>{entry.eco}</span>
                          <span>·</span>
                          <span>
                            {entry.defaultSide === "w"
                              ? t("learn.hub.asWhite")
                              : t("learn.hub.asBlack")}
                          </span>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isAdded
                            ? "bg-[#81B64C] text-[#111A0E]"
                            : "bg-white/10 text-white group-hover:bg-[#26C2A3] group-hover:text-[#081512]"
                        }`}
                      >
                        {isAdded ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        )}
                      </span>
                    </div>

                    <MiniChessBoard
                      fen={previewFen}
                      orientation={entry.defaultSide}
                      themeKey={themeKey}
                      pieceStyle={pieceStyle}
                      arrows={[{ ...entry.previewArrow, color: "green" }]}
                      className="border border-black/35 shadow-inner"
                    />

                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                      <span
                        className={
                          isAdded ? "text-[#A7E16C]" : "text-[#5EEAD4]"
                        }
                      >
                        {isAdded
                          ? t("learn.catalog.added")
                          : t("learn.catalog.add")}
                      </span>
                      {isAdded && (
                        <span className="text-[10px] font-medium text-[var(--text-muted)]">
                          {t("learn.catalog.remove")}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
