import React, { memo, useEffect, useState } from "react";
import { BookOpen, Compass, Cpu, Loader2, ShieldAlert } from "lucide-react";
import {
  CLASSIFICATION_META,
  type ExplorerResponse,
  type TablebaseResponse,
} from "@shared/chess";
import { formatEvalDisplay, type EngineLine } from "@/lib/chessEngine";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { ORDERED_BADGES } from "./constants";

// Client-side Map caches keyed by FEN for instant navigation with zero duplicate requests
const explorerClientCache = new Map<string, ExplorerResponse>();
const tablebaseClientCache = new Map<string, TablebaseResponse>();

export type ExplorerViewMode = "engine" | "openings" | "tablebase";

interface ExplorerTabProps {
  mode: ExplorerViewMode;
  activeFen: string;
  freeLines: EngineLine[];
  openingInfo?: { eco: string; nameAr: string } | null;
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

function translateTablebaseCategory(category?: string): string {
  switch (category) {
    case "win":
      return "فوز إجباري لصاحب الدور";
    case "cursed-win":
      return "فوز نظري (مقيّد بقاعدة 50 نقلة)";
    case "draw":
      return "تعادل نظري";
    case "blessed-loss":
      return "خسارة نظرية (يمكن النجاة بقاعدة 50 نقلة)";
    case "loss":
      return "خسارة إجبارية لصاحب الدور";
    default:
      return "نهاية معروفة";
  }
}

export const ExplorerTab = memo(function ExplorerTab({
  mode,
  activeFen,
  freeLines,
  openingInfo,
  onApplyBestMove,
}: ExplorerTabProps) {
  const pieceCount = countPiecesOnFen(activeFen);
  const isTablebaseEligible = pieceCount <= 7;

  const [explorerData, setExplorerData] = useState<ExplorerResponse | null>(
    () => explorerClientCache.get(activeFen) ?? null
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
      const cachedExp = explorerClientCache.get(activeFen);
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
          const res = await fetch(
            `/api/explorer?fen=${encodeURIComponent(activeFen)}`,
            { signal: controller.signal }
          );
          if (active && res.ok) {
            const json = (await res.json()) as ExplorerResponse;
            explorerClientCache.set(activeFen, json);
            setExplorerData(json);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      } finally {
        if (active) setCloudLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeFen, mode, isTablebaseEligible]);

  if (mode === "engine") {
    return (
      <div className="space-y-3.5">
        {/* Live Stockfish MultiPV Lines */}
        <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>ترشيحات Stockfish 18 للموضع الحالي</span>
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              3 خطوط مرشّحة
            </span>
          </div>

          {freeLines.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              حرّك أي قطعة على الرقعة أو اختر نقلة لعرض خطوط التحليل الحية.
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
                        عمق {line.depth}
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
                      تنفيذ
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
            دليل علامات التصنيف
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {ORDERED_BADGES.map((clsKey) => {
              const meta = CLASSIFICATION_META[clsKey];
              return (
                <div
                  key={clsKey}
                  className="flex items-center gap-2.5 rounded-md bg-[var(--surface-1)]/80 px-2.5 py-2 border border-[var(--border-subtle)]"
                >
                  <MoveBadgeIcon classification={clsKey} size="sm" />
                  <span className="text-xs text-[var(--text-primary)] font-medium">
                    {meta.labelAr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (mode === "openings") {
    return (
      <div className="space-y-3">
        {openingInfo && (
          <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)]">
                  الافتتاحية المكتشفة
                </div>
                <div className="text-xs font-semibold text-white truncate">
                  {openingInfo.nameAr}
                </div>
              </div>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[var(--accent-primary)] shrink-0">
              {openingInfo.eco}
            </span>
          </div>
        )}

        <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>مستكشف الافتتاحيات (Lichess)</span>
            </h3>
            {cloudLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
            )}
          </div>

          {isTablebaseEligible ? (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              هذا الموضع يحتوي على {pieceCount} قطع فقط وهو من مواضع النهايات. افتح
              تبويب «النهايات» لاستعراض جدول Syzygy الدقيق.
            </p>
          ) : explorerData && explorerData.moves.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="truncate">
                  {explorerData.source === "masters"
                    ? "مباريات الأساتذة"
                    : "قاعدة Lichess"}
                  {explorerData.opening?.name
                    ? ` · ${explorerData.opening.name}`
                    : ""}
                </span>
                <span className="font-mono tabular-nums shrink-0">
                  {explorerData.totalGames.toLocaleString("en-US")} مباراة
                </span>
              </div>

              <div className="space-y-1.5">
                {explorerData.moves.slice(0, 6).map((m) => (
                  <button
                    key={m.uci}
                    type="button"
                    onClick={() => onApplyBestMove(m.uci)}
                    className="w-full rounded-md bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] px-2.5 py-2 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono font-bold text-white">
                        {m.san}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                        {m.whitePct}% / {m.drawsPct}% / {m.blackPct}% ·{" "}
                        {m.totalGames.toLocaleString("en-US")}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-[var(--surface-2)]">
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
              {cloudLoading
                ? "جارٍ البحث في قاعدة المباريات..."
                : "خرج الموضع عن قاعدة الافتتاحيات المتاحة."}
            </p>
          )}
        </div>
      </div>
    );
  }

  // mode === "tablebase"
  return (
    <div className="rounded-lg bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>قاعدة النهايات (Syzygy ≤ 7 قطع)</span>
        </h3>
        {cloudLoading && (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
        )}
      </div>

      {!isTablebaseEligible ? (
        <div className="rounded-md bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)] leading-relaxed space-y-1">
          <p className="text-[var(--text-secondary)] font-medium">
            عدد القطع الحالي على الرقعة: {pieceCount} قطعة
          </p>
          <p>
            قاعدة النهايات Syzygy توفر الحل النظري الدقيق للمواضع التي تحتوي على
            7 قطع أو أقل (شاملة الملكين).
          </p>
        </div>
      ) : tablebaseData?.eligible ? (
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--accent-primary)]">
              {translateTablebaseCategory(tablebaseData.category)}
            </span>
            {typeof tablebaseData.dtm === "number" && (
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                · DTM {Math.abs(tablebaseData.dtm)}
              </span>
            )}
            {typeof tablebaseData.dtz === "number" && (
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                · DTZ {Math.abs(tablebaseData.dtz)}
              </span>
            )}
          </div>

          {tablebaseData.moves.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              لا توجد نقلات متاحة في جدول النهايات لهذا الموضع.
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
                  <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                    {translateTablebaseCategory(m.category)}
                    {typeof m.dtm === "number"
                      ? ` · M${Math.abs(m.dtm)}`
                      : typeof m.dtz === "number"
                        ? ` · DTZ ${Math.abs(m.dtz)}`
                        : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          {cloudLoading
            ? "جارٍ جلب تقييم Syzygy للنهاية..."
            : "تعذّر جلب بيانات النهاية لهذا الموضع."}
        </p>
      )}
    </div>
  );
});
