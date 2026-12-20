import React from "react";
import { Cloud, Crown, Puzzle, Search, Star, Trash2, X } from "lucide-react";
import type { AppLanguage, GameReviewResult } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import type { HistoryFilterTab } from "@/lib/cloudSync";
import { getLocalizedOpeningName } from "@/lib/openingBook";

interface HistoryModalProps {
  language: AppLanguage;
  isSignedIn: boolean;
  cloudLoading: boolean;
  puzzlesCount: number;
  history: GameReviewResult[];
  filteredHistory: GameReviewResult[];
  historyFilter: HistoryFilterTab;
  historySearch: string;
  historyCounts: {
    all: number;
    favorites: number;
    deep: number;
  };
  onFilterChange: (tab: HistoryFilterTab) => void;
  onSearchChange: (value: string) => void;
  onOpenPuzzles: () => void;
  onSignIn: () => void;
  onOpenGame: (item: GameReviewResult) => void;
  onToggleFavorite: (item: GameReviewResult) => void;
  onDeleteGame: (item: GameReviewResult) => void;
}

export function HistoryModal({
  language,
  isSignedIn,
  cloudLoading,
  puzzlesCount,
  history,
  filteredHistory,
  historyFilter,
  historySearch,
  historyCounts,
  onFilterChange,
  onSearchChange,
  onOpenPuzzles,
  onSignIn,
  onOpenGame,
  onToggleFavorite,
  onDeleteGame,
}: HistoryModalProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-3" data-testid="history-modal-body">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-muted)]">
          {isSignedIn ? t("history.cloudSynced") : t("history.localOnly")}
        </p>
        <div className="flex items-center gap-3">
          {puzzlesCount > 0 && (
            <button
              type="button"
              onClick={onOpenPuzzles}
              data-testid="open-puzzle-bank-button"
              className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
            >
              <Puzzle className="w-3 h-3" />
              <span>
                {t("nav.puzzles")} ({puzzlesCount})
              </span>
            </button>
          )}
          {isSignedIn ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#81B64C]">
              <Cloud className="w-3 h-3" />
              <span>{cloudLoading ? t("nav.syncing") : t("nav.synced")}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="text-[11px] font-semibold text-[#81B64C] hover:underline"
            >
              {t("nav.signInToSync")}
            </button>
          )}
        </div>
      </div>

      {/* History Filter Tabs & Search Input */}
      <div className="space-y-2">
        <div
          role="tablist"
          aria-label={t("history.filterAria")}
          className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]"
        >
          {(
            [
              {
                key: "all",
                label: `${t("history.tab.all")} (${historyCounts.all})`,
              },
              {
                key: "favorites",
                label: `${t("history.tab.favorites")} ★ (${historyCounts.favorites})`,
              },
              {
                key: "deep",
                label: `${t("history.tab.deep")} (${historyCounts.deep})`,
              },
            ] as const
          ).map((tab) => {
            const active = historyFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`history-filter-${tab.key}`}
                onClick={() => onFilterChange(tab.key)}
                className={`px-2 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={historySearch}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("history.searchPlaceholder")}
            aria-label={t("history.searchPlaceholder")}
            data-testid="history-search-input"
            className="w-full rounded-lg bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none ps-9 pe-8 py-2 text-xs text-white placeholder:text-[var(--text-muted)]"
          />
          {historySearch && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label={t("history.clearSearch")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
          {t("history.emptyAll")}
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)] space-y-2">
          <p>{t("history.emptyFiltered")}</p>
          {(historyFilter !== "all" || historySearch) && (
            <button
              type="button"
              onClick={() => {
                onFilterChange("all");
                onSearchChange("");
              }}
              className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              {t("history.showAllGames")}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2 max-h-[360px] overflow-y-auto">
          {filteredHistory.map((item) => {
            const isDeep = item.analysisMode === "deep" || item.depth >= 16;
            const openingText = getLocalizedOpeningName(item.opening, language);
            const whiteWon = item.result === "1-0";
            const blackWon = item.result === "0-1";
            const isDecisive = whiteWon || blackWon;
            return (
              <div
                key={item.id}
                data-testid="history-game-card"
                data-winner={whiteWon ? "w" : blackWon ? "b" : "draw"}
                className={`rounded-lg bg-[var(--surface-2)]/75 border p-2.5 flex items-center justify-between gap-2 ${
                  isDecisive
                    ? "border-[var(--border-subtle)] border-s-[3px] border-s-[#81B64C]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenGame(item)}
                  className="text-start flex-1 min-w-0"
                >
                  <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-0.5 truncate ${
                        whiteWon ? "text-[#A7E16C] font-bold" : ""
                      }`}
                    >
                      {whiteWon && (
                        <Crown className="w-3 h-3 text-[#81B64C] fill-[#81B64C]/30 shrink-0" />
                      )}
                      <span className="truncate">{item.white.name}</span>
                    </span>
                    <span className="text-[var(--text-muted)] font-normal shrink-0">
                      ×
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 truncate ${
                        blackWon ? "text-[#A7E16C] font-bold" : ""
                      }`}
                    >
                      {blackWon && (
                        <Crown className="w-3 h-3 text-[#81B64C] fill-[#81B64C]/30 shrink-0" />
                      )}
                      <span className="truncate">{item.black.name}</span>
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--accent-primary)] mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>
                      {item.white.accuracy}% — {item.black.accuracy}% ·{" "}
                      {item.result}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      ·
                    </span>
                    <span
                      className={
                        isDeep ? "text-[#A7E16C]" : "text-[var(--text-muted)]"
                      }
                    >
                      {isDeep
                        ? t("history.deepLabel", { depth: item.depth })
                        : t("history.depthBadge", { depth: item.depth })}
                    </span>
                  </div>
                  {openingText && (
                    <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                      {openingText}
                    </div>
                  )}
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item)}
                    aria-pressed={Boolean(item.isFavorite)}
                    aria-label={`${
                      item.isFavorite
                        ? t("review.favoriteRemove")
                        : t("review.favoriteAdd")
                    }: ${item.white.name} vs ${item.black.name}`}
                    title={
                      item.isFavorite
                        ? t("review.favoriteRemove")
                        : t("review.favoriteAdd")
                    }
                    data-testid="history-favorite-button"
                    className={`p-1.5 rounded transition-colors ${
                      item.isFavorite
                        ? "text-[#F7C631] bg-[#F7C631]/15"
                        : "text-[var(--text-muted)] hover:text-[#F7C631] hover:bg-white/[0.06]"
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        item.isFavorite ? "fill-[#F7C631]" : ""
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteGame(item)}
                    title={t("history.delete")}
                    aria-label={`${t("history.delete")}: ${item.white.name} vs ${item.black.name}`}
                    className="p-1.5 rounded hover:bg-[#EF4444]/20 text-[var(--text-muted)] hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
