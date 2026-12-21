import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Play, RotateCcw } from "lucide-react";
import type {
  ExplorerResponse,
  RepertoireCourseOverrides,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  fetchExplorerMoves,
  formatExplorerGameCount,
  type ExplorerSourceMode,
} from "@/lib/explorerApi";
import {
  getLocalizedCopy,
  replayOpeningMovesToFen,
  type OpeningCourseDefinition,
  type OpeningCourseLine,
} from "@/lib/openingCourses";
import { inspectLineRepertoireOverrides } from "@/lib/repertoireOverrides";

interface LearnLinesListProps {
  lines: OpeningCourseLine[];
  playerColor?: "w" | "b";
  course?: OpeningCourseDefinition | null;
  courseOverrides?: RepertoireCourseOverrides | null;
  onPracticeLine: (line: OpeningCourseLine) => void;
  onResetLineOverride?: (fenKeys: string[]) => void;
}

export function LearnLinesList({
  lines,
  playerColor = "w",
  course = null,
  courseOverrides = null,
  onPracticeLine,
  onResetLineOverride,
}: LearnLinesListProps) {
  const { isRtl, language, t } = useLanguage();
  const [source, setSource] = useState<ExplorerSourceMode>("masters");
  const [statsByLineId, setStatsByLineId] = useState<
    Record<string, ExplorerResponse>
  >({});
  const [loading, setLoading] = useState(false);

  const lineEntries = useMemo(
    () =>
      lines.map((line) => {
        const overrideInfo = inspectLineRepertoireOverrides(
          line,
          playerColor,
          courseOverrides,
          course
        );
        const movesSan = overrideInfo.isCustom
          ? overrideInfo.displayMovesSan
          : line.lineMovesSan;
        return {
          line,
          overrideInfo,
          movesSan,
          fen: replayOpeningMovesToFen(movesSan, line.setupFen),
        };
      }),
    [lines, playerColor, courseOverrides, course]
  );

  const lineFens = useMemo(
    () => lineEntries.map((entry) => ({ id: entry.line.id, fen: entry.fen })),
    [lineEntries]
  );

  useEffect(() => {
    if (lineFens.length === 0) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);

    (async () => {
      for (const item of lineFens) {
        if (!active || controller.signal.aborted) break;
        try {
          const data = await fetchExplorerMoves(
            item.fen,
            source,
            controller.signal
          );
          if (active) {
            setStatsByLineId((prev) => ({ ...prev, [item.id]: data }));
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") break;
        }
      }
      if (active) setLoading(false);
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [lineFens, source]);

  if (lines.length === 0) {
    return (
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
        {t("learn.personalEmptyBody")}
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="learn-lines-list">
      {/* Masters | Lichess Source Switcher */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div
          role="tablist"
          aria-label={t("explorer.sourceToggleAria")}
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={source === "masters"}
            data-testid="learn-explorer-source-masters"
            onClick={() => setSource("masters")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
              source === "masters"
                ? "bg-[var(--accent-primary)] text-white font-bold"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            {t("explorer.source.masters")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={source === "lichess"}
            data-testid="learn-explorer-source-lichess"
            onClick={() => setSource("lichess")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
              source === "lichess"
                ? "bg-[var(--accent-primary)] text-white font-bold"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            {t("explorer.source.lichess")}
          </button>
        </div>

        {loading && (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)] shrink-0" />
        )}
      </div>

      {lineEntries.map(({ line, overrideInfo, movesSan }) => {
        const live = statsByLineId[line.id];
        const hasLiveMoves = live && live.moves.length > 0 && live.totalGames > 0;
        const totalGames = hasLiveMoves ? live.totalGames : 0;

        // Compute aggregate W/D/L from live moves when available, otherwise use line's baseline stats
        let wPct = line.masterStats.whitePct;
        let dPct = line.masterStats.drawPct;
        let bPct = line.masterStats.blackPct;

        if (hasLiveMoves && live.source !== "local") {
          let wSum = 0;
          let dSum = 0;
          let bSum = 0;
          for (const mv of live.moves) {
            wSum += (mv.whitePct / 100) * mv.totalGames;
            dSum += (mv.drawsPct / 100) * mv.totalGames;
            bSum += (mv.blackPct / 100) * mv.totalGames;
          }
          const sum = wSum + dSum + bSum;
          if (sum > 0) {
            wPct = Math.round((wSum / sum) * 100);
            dPct = Math.round((dSum / sum) * 100);
            bPct = Math.max(0, 100 - wPct - dPct);
          }
        }

        return (
          <div
            key={line.id}
            data-testid={`learn-line-${line.id}`}
            data-custom-line={overrideInfo.isCustom ? "true" : "false"}
            className={`rounded-xl bg-[var(--surface-1)] border p-3.5 sm:px-4 space-y-2.5 ${
              overrideInfo.isCustom
                ? "border-[#81B64C]/55"
                : "border-[var(--border-subtle)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    dir="ltr"
                    className="font-mono text-[11px] font-bold text-[#A7E16C] shrink-0"
                  >
                    {line.eco}
                  </span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-white truncate">
                    {getLocalizedCopy(line.name, language)}
                  </h3>
                  {overrideInfo.isCustom && (
                    <span
                      data-testid={`learn-line-custom-badge-${line.id}`}
                      className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40 shrink-0"
                    >
                      {t("learn.lines.customBadge")}
                    </span>
                  )}
                  {totalGames > 0 && live?.source !== "local" && (
                    <span
                      dir="ltr"
                      className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0"
                    >
                      ({formatExplorerGameCount(totalGames)})
                    </span>
                  )}
                </div>

                <div
                  dir="ltr"
                  className="font-mono text-[11px] leading-relaxed text-[var(--text-secondary)] break-words"
                >
                  {movesSan.join(" ")}
                </div>

                <div className="space-y-1 max-w-md">
                  <div
                    dir="ltr"
                    className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--surface-2)]"
                  >
                    <div
                      className="bg-[#E5E7EB] h-full transition-all duration-300"
                      style={{ width: `${wPct}%` }}
                    />
                    <div
                      className="bg-[#78716C] h-full transition-all duration-300"
                      style={{ width: `${dPct}%` }}
                    />
                    <div
                      className="bg-[#1F2937] h-full transition-all duration-300"
                      style={{ width: `${bPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span
                      dir={isRtl ? "rtl" : "ltr"}
                      className="font-mono tabular-nums"
                    >
                      {t("learn.wdlLabel", { w: wPct, d: dPct, b: bPct })}
                    </span>
                    {live && live.source === "local" && (
                      <span className="truncate">{t("explorer.source.local")}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {overrideInfo.isCustom && onResetLineOverride && (
                  <button
                    type="button"
                    data-testid={`learn-line-reset-${line.id}`}
                    onClick={() => onResetLineOverride(overrideInfo.overriddenKeys)}
                    className="btn-chess-secondary px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap text-[#FDE68A] border-[#F7C631]/35 hover:border-[#F7C631]/60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t("learn.lines.resetDefault")}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onPracticeLine(line)}
                  className="btn-chess-secondary px-4 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{t("learn.practiceBtn")}</span>
                </button>
              </div>
            </div>

            {/* Live Candidate Next Moves from Opening Explorer */}
            {hasLiveMoves && (
              <div className="pt-2 border-t border-[var(--border-subtle)]/70 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {t("explorer.nextCandidates")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {live.moves.slice(0, 3).map((mv) => (
                    <div
                      key={mv.uci}
                      className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] px-2.5 py-1.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-white"
                        >
                          {mv.san}
                        </span>
                        <span
                          dir="ltr"
                          className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]"
                        >
                          {formatExplorerGameCount(mv.totalGames)}
                          {live.source !== "local"
                            ? ` · ${mv.whitePct}/${mv.drawsPct}/${mv.blackPct}`
                            : ""}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className="h-1 w-full rounded-full overflow-hidden flex bg-[var(--surface-1)]"
                      >
                        <div
                          className="bg-[#E5E7EB]"
                          style={{ width: `${mv.whitePct}%` }}
                        />
                        <div
                          className="bg-[#78716C]"
                          style={{ width: `${mv.drawsPct}%` }}
                        />
                        <div
                          className="bg-[#1F2937]"
                          style={{ width: `${mv.blackPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* CC0 Attribution Footer */}
      <p className="pt-2 text-center text-[11px] text-[var(--text-muted)]/85">
        {t("attribution.openData")}
      </p>
    </div>
  );
}
