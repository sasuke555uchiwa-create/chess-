import React, { memo, useEffect, useState } from "react";
import { BookOpen, Compass, Cpu, Loader2, ShieldAlert } from "lucide-react";
import {
  getClassificationLabel,
  type ExplorerResponse,
  type TablebaseResponse,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatEvalDisplay, type EngineLine } from "@/lib/chessEngine";
import {
  fetchExplorerMoves,
  formatExplorerGameCount,
  getCachedExplorerMoves,
  type ExplorerSourceMode,
} from "@/lib/explorerApi";
import type { TranslationKey } from "@/lib/i18n";
import { getLocalizedOpeningName } from "@/lib/openingBook";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { ORDERED_BADGES } from "./constants";

const tablebaseClientCache = new Map<string, TablebaseResponse>();

export type ExplorerViewMode = "engine" | "openings" | "tablebase";

interface ExplorerTabProps {
  mode: ExplorerViewMode;
  activeFen: string;
  freeLines: EngineLine[];
  openingInfo?: {
    eco: string;
    nameAr?: string;
    nameEn?: string;
    nameFr?: string;
  } | null;
  onApplyBestMove: (uci: string) => void;
}

function countPiecesOnFen(fen: string): number {
  const boardPart = fen.split(" ")[0] || "";
  let count = 0;
  for (const ch of boardPart) {
    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
      count++;
    }
  }
  return count;
}

function translateTablebaseCategory(
  category: string | undefined,
  t: (key: TranslationKey) => string
): string {
  switch (category) {
    case "win":
      return t("endgame.cat.win");
    case "cursed-win":
      return t("endgame.cat.cursed-win");
    case "draw":
      return t("endgame.cat.draw");
    case "blessed-loss":
      return t("endgame.cat.blessed-loss");
    case "loss":
      return t("endgame.cat.loss");
    default:
      return t("endgame.known");
  }
}

export const ExplorerTab = memo(function ExplorerTab({
  mode,
  activeFen,
  freeLines,
  openingInfo,
  onApplyBestMove,
}: ExplorerTabProps) {
  const { language, t } = useLanguage();
  const pieceCount = countPiecesOnFen(activeFen);
  const isTablebaseEligible = pieceCount <= 7;
  const localizedOpeningName = getLocalizedOpeningName(openingInfo, language);

  const [explorerSource, setExplorerSource] =
    useState<ExplorerSourceMode>("masters");
  const [explorerData, setExplorerData] = useState<ExplorerResponse | null>(
    () => getCachedExplorerMoves(activeFen, "masters")
  );
  const [tablebaseData, setTablebaseData] = useState<TablebaseResponse | null>(
    () => tablebaseClientCache.get(activeFen) ?? null
  );
  const [cloudLoading, setCloudLoading] = useState(false);

  useEffect(() => {
    if (!activeFen) return;
    if (mode !== "openings" && mode !== "tablebase") return;

    if (mode === "tablebase") {
      if (!isTablebaseEligible) {
        setTablebaseData(null);
        setCloudLoading(false);
        return;
      }
      const cachedTb = tablebaseClientCache.get(activeFen);
      if (cachedTb) {
        setTablebaseData(cachedTb);
        setCloudLoading(false);
        return;
      }
    }

    if (mode === "openings") {
      if (isTablebaseEligible) {
        setExplorerData(null);
        setCloudLoading(false);
        return;
      }
      const cachedExp = getCachedExplorerMoves(activeFen, explorerSource);
      if (cachedExp) {
        setExplorerData(cachedExp);
        setCloudLoading(false);
        return;
      }
    }

    const controller = new AbortController();
    let active = true;

    const timer = window.setTimeout(async () => {
      setCloudLoading(true);
      try {
        if (mode === "tablebase" && isTablebaseEligible) {
          const res = await fetch(
            `/api/tablebase?fen=${encodeURIComponent(activeFen)}`,
            { signal: controller.signal }
          );
          if (active && res.ok) {
            const json = (await res.json()) as TablebaseResponse;
            tablebaseClientCache.set(activeFen, json);
            setTablebaseData(json);
          }
        } else if (mode === "openings" && !isTablebaseEligible) {
          const json = await fetchExplorerMoves(
            activeFen,
            explorerSource,
            controller.signal
          );
          if (active) {
            setExplorerData(json);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      } finally {
        if (active) setCloudLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeFen, mode, explorerSource, isTablebaseEligible]);

  if (mode === "engine") {
    return (
      <div className="space-y-3.5">
        {/* Live Stockfish MultiPV Lines */}
        <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{t("engineTab.title")}</span>
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {t("engineTab.linesCount")}
            </span>
          </div>

          {freeLines.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              {t("engineTab.waiting")}
            </p>
          ) : (
            <div className="space-y-2">
              {freeLines.map((line) => (
                <div
                  key={line.multipv}
                  className="rounded-md bg-[var(--surface-1)] border border-[var(--border-subtle)] p-2.5 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 text-xs">
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums font-bold text-[var(--accent-primary)]"
                      >
                        {formatEvalDisplay(line.evalScore)}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {t("engineTab.depth", { depth: line.depth })}
                      </span>
                    </div>
                    <p
                      dir="ltr"
                      className="font-mono text-xs text-[var(--text-primary)] truncate"
                    >
                      {line.pvSan.join(" ")}
                    </p>
                  </div>
                  {line.pvUci[0] && (
                    <button
                      type="button"
                      onClick={() => onApplyBestMove(line.pvUci[0])}
                      className="px-2.5 py-1 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[11px] text-[var(--accent-primary)] font-semibold shrink-0 whitespace-nowrap border border-[var(--border-subtle)]"
                    >
                      {t("review.applyMove")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Classification Badge Legend */}
        <div className="rounded-lg bg-[var(--surface-2)]/55 border border-[var(--border-subtle)] p-3 space-y-2.5">
          <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
            {t("engineTab.legendTitle")}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {ORDERED_BADGES.map((clsKey) => (
              <div
                key={clsKey}
                className="flex items-center gap-2.5 rounded-md bg-[var(--surface-1)]/80 px-2.5 py-2 border border-[var(--border-subtle)]"
              >
                <MoveBadgeIcon classification={clsKey} size="sm" />
                <span className="text-xs text-[var(--text-primary)] font-medium">
                  {getClassificationLabel(clsKey, language)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === "openings") {
    return (
      <div className="space-y-3" data-testid="analyze-explorer-openings">
        {openingInfo && localizedOpeningName && (
          <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)]">
                  {t("explorer.detectedOpening")}
                </div>
                <div className="text-xs font-semibold text-white truncate">
                  {localizedOpeningName}
                </div>
              </div>
            </div>
            <span
              dir="ltr"
              className="font-mono tabular-nums text-xs font-bold text-[var(--accent-primary)] shrink-0"
            >
              {openingInfo.eco}
            </span>
          </div>
        )}

        <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{t("explorer.title")}</span>
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              {cloudLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
              )}
              <div
                role="tablist"
                aria-label={t("explorer.sourceToggleAria")}
                className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--surface-1)] border border-[var(--border-subtle)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={explorerSource === "masters"}
                  data-testid="explorer-source-masters"
                  onClick={() => setExplorerSource("masters")}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    explorerSource === "masters"
                      ? "bg-[var(--accent-primary)] text-white font-bold"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  {t("explorer.source.masters")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={explorerSource === "lichess"}
                  data-testid="explorer-source-lichess"
                  onClick={() => setExplorerSource("lichess")}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    explorerSource === "lichess"
                      ? "bg-[var(--accent-primary)] text-white font-bold"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  {t("explorer.source.lichess")}
                </button>
              </div>
            </div>
          </div>

          {isTablebaseEligible ? (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t("explorer.tablebaseHint", { count: pieceCount })}
            </p>
          ) : explorerData && explorerData.moves.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] gap-2">
                <span className="truncate">
                  {explorerData.source === "masters"
                    ? t("explorer.source.masters")
                    : explorerData.source === "local"
                      ? t("explorer.source.local")
                      : t("explorer.source.lichess")}
                  {explorerData.opening?.name
                    ? ` · ${explorerData.opening.name}`
                    : ""}
                </span>
                <span
                  dir="ltr"
                  className="font-mono tabular-nums shrink-0"
                >
                  {t("explorer.totalGames", {
                    count: formatExplorerGameCount(explorerData.totalGames),
                  })}
                </span>
              </div>

              <div className="space-y-1.5">
                {explorerData.moves.slice(0, 6).map((m) => (
                  <button
                    key={m.uci}
                    type="button"
                    onClick={() => onApplyBestMove(m.uci)}
                    className="w-full rounded-md bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] px-2.5 py-2 space-y-1.5 text-xs transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-white"
                        >
                          {m.san}
                        </span>
                        {typeof m.averageRating === "number" && (
                          <span
                            dir="ltr"
                            className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]"
                          >
                            {m.averageRating}
                          </span>
                        )}
                      </div>
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0"
                      >
                        {explorerData.source !== "local"
                          ? `${m.whitePct}% / ${m.drawsPct}% / ${m.blackPct}% · `
                          : ""}
                        {formatExplorerGameCount(m.totalGames)}
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      className="w-full h-1.5 rounded-full overflow-hidden flex bg-[var(--surface-2)]"
                    >
                      <div
                        className="bg-[#EFF4F8]"
                        style={{ width: `${m.whitePct}%` }}
                      />
                      <div
                        className="bg-[#64748B]"
                        style={{ width: `${m.drawsPct}%` }}
                      />
                      <div
                        className="bg-[#1E293B]"
                        style={{ width: `${m.blackPct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              {cloudLoading ? t("explorer.loading") : t("explorer.empty")}
            </p>
          )}
        </div>

        <p className="text-center text-[10px] text-[var(--text-muted)]/85">
          {t("attribution.openData")}
        </p>
      </div>
    );
  }

  // mode === "tablebase"
  return (
    <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{t("endgame.title")}</span>
        </h3>
        {cloudLoading && (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
        )}
      </div>

      {!isTablebaseEligible ? (
        <div className="rounded-md bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)] leading-relaxed space-y-1">
          <p className="text-[var(--text-secondary)] font-medium">
            {t("endgame.pieceCount", { count: pieceCount })}
          </p>
          <p>{t("endgame.notEligible")}</p>
        </div>
      ) : tablebaseData?.eligible ? (
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--accent-primary)]">
              {translateTablebaseCategory(tablebaseData.category, t)}
            </span>
            {typeof tablebaseData.dtm === "number" && (
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[var(--text-muted)]"
              >
                · {t("endgame.dtm")} {Math.abs(tablebaseData.dtm)}
              </span>
            )}
            {typeof tablebaseData.dtz === "number" && (
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[var(--text-muted)]"
              >
                · {t("endgame.dtz")} {Math.abs(tablebaseData.dtz)}
              </span>
            )}
          </div>

          {tablebaseData.moves.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              {t("endgame.noMoves")}
            </p>
          ) : (
            <div className="space-y-1.5">
              {tablebaseData.moves.slice(0, 6).map((m) => (
                <button
                  key={m.uci}
                  type="button"
                  onClick={() => onApplyBestMove(m.uci)}
                  className="w-full rounded-md bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span dir="ltr" className="font-mono font-bold text-white">
                    {m.san}
                  </span>
                  <span
                    dir="ltr"
                    className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums"
                  >
                    {translateTablebaseCategory(m.category, t)}
                    {typeof m.dtm === "number"
                      ? ` · M${Math.abs(m.dtm)}`
                      : typeof m.dtz === "number"
                        ? ` · ${t("endgame.dtz")} ${Math.abs(m.dtz)}`
                        : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          {cloudLoading ? t("endgame.loading") : t("endgame.error")}
        </p>
      )}
    </div>
  );
});
