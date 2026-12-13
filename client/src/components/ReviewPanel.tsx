import React, { useEffect, useMemo, useState } from "react";
import {
  Copy,
  Download,
  Share2,
  Play,
  Filter,
  Cpu,
  Undo2,
  Compass,
  RotateCcw,
  FastForward,
  ChevronLeft,
  Award,
  CheckCircle2,
  AlertCircle,
  X,
  Bot,
  BookOpen,
  Loader2,
} from "lucide-react";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type CoachExplainResponse,
  type ExplorerResponse,
  type GameReviewResult,
  type MoveClassification,
  type TablebaseResponse,
} from "@shared/chess";
import {
  formatEvalDisplay,
  type EngineLine,
} from "@/lib/chessEngine";
import type { ParsedMoveStep } from "@/lib/pgnUtils";
import { EvalChart } from "./EvalChart";
import { MirqabLogo } from "./MirqabLogo";
import { MoveBadgeIcon } from "./MoveBadgeIcon";
import { PlayerCrest } from "./PlayerCrest";

type MoveFilter = "all" | "critical" | "accurate";
type PanelTab = "report" | "moves" | "engine";

export interface RetryState {
  active: boolean;
  targetPly: number;
  status: "prompt" | "wrong" | "solved";
  messageAr: string;
}

interface ReviewPanelProps {
  moves: ParsedMoveStep[];
  review: GameReviewResult | null;
  currentPly: number;
  activeFen: string;
  isAnalyzing: boolean;
  analysisProgress: { done: number; total: number; phaseLabelAr?: string };
  freeLines: EngineLine[];
  isBranchMode: boolean;
  canUndoBranch: boolean;
  isPlayingFollowUp: boolean;
  retryState: RetryState | null;
  headers: Record<string, string>;
  result?: string;
  detectedOpening?: { eco: string; nameAr: string } | null;
  onSelectPly: (ply: number) => void;
  onCancelAnalysis?: () => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
  onCancelRetry: () => void;
  onShareReview: () => void;
  onExportAnnotatedPgn: () => void;
  onCopyFen: () => void;
  onUndoBranch: () => void;
  onExitBranch: () => void;
}

const ORDERED_BADGES: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

function formatPhaseBadge(val: number | null | undefined): {
  text: string;
  tone: string;
} {
  if (val === null || val === undefined) {
    return { text: "—", tone: "text-[#8FB4C9]" };
  }
  if (val >= 85) return { text: `${val}% · ممتاز`, tone: "text-[#22C55E]" };
  if (val >= 72) return { text: `${val}% · جيد`, tone: "text-[#20C5C7]" };
  return { text: `${val}% · متذبذب`, tone: "text-[#F59E0B]" };
}

function formatResultLabel(result: string): string {
  if (result === "1-0") return "1-0 · فوز الأبيض";
  if (result === "0-1") return "0-1 · فوز الأسود";
  if (result === "1/2-1/2" || result === "½-½") return "½-½ · تعادل";
  return result || "*";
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

export function ReviewPanel({
  moves,
  review,
  currentPly,
  activeFen,
  isAnalyzing,
  analysisProgress,
  freeLines,
  isBranchMode,
  canUndoBranch,
  isPlayingFollowUp,
  retryState,
  headers,
  result,
  detectedOpening,
  onSelectPly,
  onCancelAnalysis,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
  onCancelRetry,
  onShareReview,
  onExportAnnotatedPgn,
  onCopyFen,
  onUndoBranch,
  onExitBranch,
}: ReviewPanelProps) {
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("all");
  const [badgeFilter, setBadgeFilter] = useState<MoveClassification | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<PanelTab>("moves");

  // On-demand Hybrid Arabic AI Coach state (keyed by `${fenBefore}_${san}`)
  const [coachExplanations, setCoachExplanations] = useState<
    Record<string, CoachExplainResponse>
  >({});
  const [coachLoadingKey, setCoachLoadingKey] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  // Lichess Opening Explorer & Syzygy Tablebase state
  const [explorerData, setExplorerData] = useState<ExplorerResponse | null>(
    null
  );
  const [tablebaseData, setTablebaseData] = useState<TablebaseResponse | null>(
    null
  );
  const [cloudLoading, setCloudLoading] = useState(false);

  // Automatically present the Chess.com-style Game Review Report when analysis completes
  useEffect(() => {
    if (review && !isAnalyzing) {
      setBadgeFilter(null);
      setMoveFilter("all");
      setActiveTab("report");
    }
  }, [review?.id, isAnalyzing]);

  // Fetch Lichess Explorer or Syzygy Tablebase when viewing the Engine tab
  useEffect(() => {
    if (activeTab !== "engine" || !activeFen) return;
    let cancelled = false;
    const pieceCount = countPiecesOnFen(activeFen);

    const timer = window.setTimeout(async () => {
      setCloudLoading(true);
      try {
        if (pieceCount <= 7) {
          setExplorerData(null);
          const res = await fetch(
            `/api/tablebase?fen=${encodeURIComponent(activeFen)}`
          );
          if (!cancelled && res.ok) {
            const json = (await res.json()) as TablebaseResponse;
            setTablebaseData(json);
          }
        } else {
          setTablebaseData(null);
          const res = await fetch(
            `/api/explorer?fen=${encodeURIComponent(activeFen)}`
          );
          if (!cancelled && res.ok) {
            const json = (await res.json()) as ExplorerResponse;
            setExplorerData(json);
          }
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (!cancelled) setCloudLoading(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, activeFen]);

  const analyzedMove: AnalyzedMove | null = useMemo(() => {
    if (!review || currentPly <= 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [review, currentPly]);

  const criticalMoments = useMemo(() => {
    if (!review) return [];
    return review.criticalPlies
      .map((ply) => review.moves[ply - 1])
      .filter((m): m is AnalyzedMove => Boolean(m));
  }, [review]);

  const nextMistakeOrKeyPly = useMemo(() => {
    if (!review) return null;
    const found = review.criticalPlies.find((p) => p > currentPly);
    return found ?? review.criticalPlies[0] ?? null;
  }, [review, currentPly]);

  const moveRows = useMemo(() => {
    const sourceMoves = review ? review.moves : moves;
    const rows: Array<{
      moveNumber: number;
      white?: ParsedMoveStep | AnalyzedMove;
      black?: ParsedMoveStep | AnalyzedMove;
    }> = [];

    for (const m of sourceMoves) {
      if (badgeFilter && "classification" in m) {
        if ((m as AnalyzedMove).classification !== badgeFilter) {
          continue;
        }
      } else if (moveFilter === "critical" && "classification" in m) {
        const cls = (m as AnalyzedMove).classification;
        if (
          cls !== "brilliant" &&
          cls !== "great" &&
          cls !== "inaccuracy" &&
          cls !== "mistake" &&
          cls !== "miss" &&
          cls !== "blunder"
        ) {
          continue;
        }
      } else if (moveFilter === "accurate" && "classification" in m) {
        const cls = (m as AnalyzedMove).classification;
        if (
          cls !== "brilliant" &&
          cls !== "great" &&
          cls !== "best" &&
          cls !== "excellent"
        ) {
          continue;
        }
      }

      const lastRow = rows[rows.length - 1];
      if (m.color === "w" || !lastRow || lastRow.black) {
        rows.push({
          moveNumber: m.moveNumber,
          white: m.color === "w" ? m : undefined,
          black: m.color === "b" ? m : undefined,
        });
      } else {
        lastRow.black = m;
      }
    }

    return rows;
  }, [review, moves, moveFilter, badgeFilter]);

  const whiteName = review?.white.name || headers.White || "الأبيض";
  const blackName = review?.black.name || headers.Black || "الأسود";
  const openingInfo = review?.opening ?? detectedOpening ?? null;
  const gameResult = review?.result || result || headers.Result || "*";

  const isImperfectMove = Boolean(
    analyzedMove &&
      (analyzedMove.classification === "inaccuracy" ||
        analyzedMove.classification === "mistake" ||
        analyzedMove.classification === "miss" ||
        analyzedMove.classification === "blunder")
  );

  const canStepNext = currentPly < (review?.moves.length ?? moves.length);

  const handleJumpToClassification = (clsKey: MoveClassification) => {
    if (!review) return;
    const firstMatch = review.moves.find((m) => m.classification === clsKey);
    if (!firstMatch) return;
    setBadgeFilter(clsKey);
    setMoveFilter("all");
    setActiveTab("moves");
    onSelectPly(firstMatch.ply);
  };

  const activeCoachKey = analyzedMove
    ? `${analyzedMove.fenBefore}_${analyzedMove.san}`
    : null;
  const activeCoachResponse = activeCoachKey
    ? coachExplanations[activeCoachKey] ?? null
    : null;

  useEffect(() => {
    setCoachError(null);
  }, [activeCoachKey]);

  const handleAskAiCoach = async (move: AnalyzedMove) => {
    const key = `${move.fenBefore}_${move.san}`;
    if (coachExplanations[key] || coachLoadingKey === key) return;
    setCoachError(null);
    setCoachLoadingKey(key);

    try {
      const res = await fetch("/api/coach/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fenBefore: move.fenBefore,
          moveSan: move.san,
          bestMoveUci: move.bestMoveUci,
          bestMoveSan: move.bestMoveSan,
          pvSan: move.pvSan,
          classification: move.classification,
          evalBefore: move.evalBefore,
          evalAfter: move.evalAfter,
          cpLoss: move.cpLoss,
        }),
      });
      const data = (await res.json()) as CoachExplainResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "تعذّر جلب تحليل المدرب الذكي.");
      }
      setCoachExplanations((prev) => ({ ...prev, [key]: data }));
    } catch (err) {
      setCoachError(
        err instanceof Error ? err.message : "تعذّر الاتصال بالمدرب الذكي."
      );
    } finally {
      setCoachLoadingKey((prev) => (prev === key ? null : prev));
    }
  };

  return (
    <aside className="w-full lg:w-[420px] xl:w-[450px] shrink-0 flex flex-col gap-3 rounded-xl bg-[#041E2E]/95 border border-white/12 p-4 shadow-xl">
      {/* Top Tabs + Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-1 rounded-lg bg-[#062A40] p-1">
          {review && (
            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
                activeTab === "report"
                  ? "bg-[#20C5C7] text-[#031B29]"
                  : "text-[#8FB4C9] hover:text-white"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              التقرير
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("moves")}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "moves"
                ? "bg-[#20C5C7] text-[#031B29]"
                : "text-[#8FB4C9] hover:text-white"
            }`}
          >
            المراجعة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("engine")}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
              activeTab === "engine"
                ? "bg-[#20C5C7] text-[#031B29]"
                : "text-[#8FB4C9] hover:text-white"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            المحرك
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopyFen}
            title="نسخ FEN للموضع الحالي"
            className="px-2 py-1.5 rounded-md bg-[#08334C] hover:bg-[#0D4668] text-xs text-[#D3E7F2] border border-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5 text-[#20C5C7]" />
            <span>FEN</span>
          </button>

          <button
            type="button"
            onClick={onExportAnnotatedPgn}
            disabled={!review || isAnalyzing}
            title="تصدير PGN مرفق بتعليقات مِرقاب"
            className="px-2 py-1.5 rounded-md bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[#D3E7F2] border border-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#20C5C7]" />
            <span>PGN</span>
          </button>

          <button
            type="button"
            onClick={onShareReview}
            disabled={!review}
            title="مشاركة رابط المراجعة"
            className="px-2 py-1.5 rounded-md bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[#D3E7F2] border border-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5 text-[#20C5C7]" />
            <span>مشاركة</span>
          </button>
        </div>
      </div>

      {/* Opening Classification Line */}
      {openingInfo && (
        <div className="flex items-center justify-between gap-2 text-xs text-[#8FB4C9] px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-[#20C5C7] shrink-0" />
            <span className="truncate text-[#D3E7F2] font-medium">
              {openingInfo.nameAr}
            </span>
          </div>
          <span className="font-mono text-[11px] tabular-nums shrink-0 text-[#20C5C7]">
            {openingInfo.eco}
          </span>
        </div>
      )}

      {/* Analysis Progress */}
      {isAnalyzing && (
        <div className="rounded-lg bg-[#08334C] border border-[#20C5C7]/35 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#20C5C7] flex items-center gap-1.5 min-w-0 truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="truncate">
                {analysisProgress.phaseLabelAr ||
                  "جارٍ مراجعة المباراة بمحرك Stockfish 18..."}
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-[#D3E7F2]">
                {analysisProgress.done} / {analysisProgress.total}
              </span>
              {onCancelAnalysis && (
                <button
                  type="button"
                  onClick={onCancelAnalysis}
                  className="px-2 py-0.5 rounded bg-[#041E2E] hover:bg-[#EF4444]/20 text-[11px] text-[#FECACA] border border-white/10 whitespace-nowrap"
                >
                  إيقاف
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#041E2E] overflow-hidden">
            <div
              className="h-full bg-[#20C5C7] transition-all duration-200"
              style={{
                width: `${
                  analysisProgress.total > 0
                    ? Math.round(
                        (analysisProgress.done / analysisProgress.total) * 100
                      )
                    : 10
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Retry Mistake Challenge Banner */}
      {retryState?.active && (
        <div
          className={`rounded-lg p-3 border space-y-2 ${
            retryState.status === "solved"
              ? "bg-[#22C55E]/15 border-[#22C55E]/55"
              : retryState.status === "wrong"
                ? "bg-[#F59E0B]/15 border-[#F59E0B]/55"
                : "bg-[#0B3D5C] border-[#20C5C7]/55"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              {retryState.status === "solved" ? (
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#20C5C7]" />
              )}
              <span>تحدي المدرب — أعد لعب الموقف</span>
            </div>
            <button
              type="button"
              onClick={onCancelRetry}
              className="text-[11px] text-[#D3E7F2] hover:text-white underline whitespace-nowrap shrink-0"
            >
              إنهاء التحدي
            </button>
          </div>
          <p className="text-xs text-[#E6F2F8] leading-relaxed">
            {retryState.messageAr}
          </p>
        </div>
      )}

      {/* Branch Exploration Controls + Live Engine Suggestion */}
      {isBranchMode && !retryState?.active && (
        <div className="rounded-lg bg-[#0B3D5C] border border-[#20C5C7]/40 px-3 py-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#E6F2F8] font-medium">
              {isPlayingFollowUp
                ? "جارٍ استعراض التسلسل الأفضل..."
                : "استكشاف تفريعة حرة على الرقعة"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {canUndoBranch && (
                <button
                  type="button"
                  onClick={onUndoBranch}
                  className="px-2.5 py-1 rounded bg-[#041E2E] hover:bg-[#08334C] text-[#D3E7F2] border border-white/10 flex items-center gap-1 whitespace-nowrap"
                >
                  <Undo2 className="w-3 h-3" />
                  تراجع
                </button>
              )}
              <button
                type="button"
                onClick={onExitBranch}
                className="px-2.5 py-1 rounded bg-[#20C5C7] hover:bg-[#19AEB0] text-[#031B29] font-semibold whitespace-nowrap"
              >
                العودة للمباراة
              </button>
            </div>
          </div>

          {freeLines[0] && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  dir="ltr"
                  className="font-mono tabular-nums font-bold text-[#20C5C7] shrink-0"
                >
                  {formatEvalDisplay(freeLines[0].evalScore)}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[11px] text-[#D3E7F2] truncate"
                >
                  {freeLines[0].pvSan.slice(0, 4).join(" ")}
                </span>
              </div>
              {freeLines[0].pvUci[0] && (
                <button
                  type="button"
                  onClick={() => onApplyBestMove(freeLines[0].pvUci[0])}
                  className="px-2 py-0.5 rounded bg-[#041E2E] hover:bg-[#08334C] text-[11px] text-[#20C5C7] font-semibold shrink-0 whitespace-nowrap"
                >
                  تنفيذ
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: CHESS.COM-STYLE GAME REPORT */}
      {activeTab === "report" && review && (
        <div className="space-y-3">
          {/* Players + Accuracy Cards (Chess.com Arabic Report Header) */}
          <div className="rounded-xl bg-[#08334C]/85 border border-white/10 p-3.5 space-y-3">
            {/* Compact Player Crests Header */}
            <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 pb-2 border-b border-white/10">
              <span className="text-xs font-semibold text-[#8FB4C9]">
                مراجعة المباراة
              </span>
              <div className="flex flex-col items-center gap-1 min-w-0">
                <PlayerCrest side="w" size="sm" />
                <span className="text-[11px] font-medium text-[#E6F2F8] truncate max-w-full">
                  {whiteName}
                </span>
              </div>
              <span className="text-[10px] font-mono text-[#8FB4C9] text-center">
                ضد
              </span>
              <div className="flex flex-col items-center gap-1 min-w-0">
                <PlayerCrest side="b" size="sm" />
                <span className="text-[11px] font-medium text-[#E6F2F8] truncate max-w-full">
                  {blackName}
                </span>
              </div>
            </div>

            {/* Accuracy Row (الدقة + تقييم الأداء + ACPL) */}
            <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#E6F2F8]">الدقة</span>
                <span className="text-[10px] text-[#8FB4C9]">
                  تقييم الأداء التقديري
                </span>
                {review.acpl && (
                  <span className="text-[10px] font-mono tabular-nums text-[#8FB4C9]/80 mt-0.5">
                    خسارة {review.acpl.white} · {review.acpl.black} cp
                  </span>
                )}
              </div>

              {/* White Accuracy Box */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-full py-1.5 px-2 rounded-md bg-[#EFF4F8] text-[#111827] font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
                  {review.white.accuracy.toFixed(1)}%
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[#20C5C7] font-semibold">
                  {review.estimatedElo?.white ?? review.white.estimatedElo}
                </span>
              </div>

              <div aria-hidden="true" />

              {/* Black Accuracy Box */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-full py-1.5 px-2 rounded-md bg-[#262D35] text-white border border-white/15 font-mono tabular-nums text-base font-extrabold text-center shadow-sm">
                  {review.black.accuracy.toFixed(1)}%
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[#20C5C7] font-semibold">
                  {review.estimatedElo?.black ?? review.black.estimatedElo}
                </span>
              </div>
            </div>

            {/* Key Skills Row (المهارات) */}
            <div className="grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 pt-2 border-t border-white/10">
              <span className="text-xs font-semibold text-[#D3E7F2]">
                المهارات
              </span>
              <span className="text-center font-mono tabular-nums text-sm font-bold text-[#60A5FA]">
                {(review.white.counts.brilliant ?? 0) +
                  (review.white.counts.great ?? 0)}
              </span>
              <div className="flex justify-center">
                <MoveBadgeIcon classification="great" size="sm" />
              </div>
              <span className="text-center font-mono tabular-nums text-sm font-bold text-[#60A5FA]">
                {(review.black.counts.brilliant ?? 0) +
                  (review.black.counts.great ?? 0)}
              </span>
            </div>

            {/* 10-Row Interactive Classification Breakdown */}
            <div className="divide-y divide-white/8 border-t border-white/10 pt-1">
              {ORDERED_BADGES.map((clsKey) => {
                const meta = CLASSIFICATION_META[clsKey];
                const whiteCount = review.white.counts[clsKey] ?? 0;
                const blackCount = review.black.counts[clsKey] ?? 0;
                const hasMoves = whiteCount + blackCount > 0;

                return (
                  <button
                    key={clsKey}
                    type="button"
                    disabled={!hasMoves}
                    onClick={() => handleJumpToClassification(clsKey)}
                    className={`w-full grid grid-cols-[1fr_76px_34px_76px] items-center gap-2 py-1.5 px-1 rounded text-xs text-right transition-colors ${
                      hasMoves
                        ? "hover:bg-white/[0.06] cursor-pointer"
                        : "opacity-70 cursor-default"
                    }`}
                  >
                    <span className="text-[#E6F2F8] font-medium">
                      {meta.labelAr}
                    </span>
                    <span
                      className="text-center font-mono tabular-nums text-sm font-bold"
                      style={{ color: meta.color }}
                    >
                      {whiteCount}
                    </span>
                    <div className="flex justify-center">
                      <MoveBadgeIcon classification={clsKey} size="sm" />
                    </div>
                    <span
                      className="text-center font-mono tabular-nums text-sm font-bold"
                      style={{ color: meta.color }}
                    >
                      {blackCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Coach Overall Summary Verdict */}
            {review.coachVerdictAr && (
              <div className="pt-2 border-t border-white/10 flex items-start gap-2.5 text-xs text-[#D3E7F2] leading-relaxed">
                <MirqabLogo className="w-7 h-7 shrink-0 mt-0.5" />
                <p>{review.coachVerdictAr}</p>
              </div>
            )}

            {/* Primary Chess.com-style CTA Button */}
            <button
              type="button"
              onClick={() => {
                setBadgeFilter(null);
                setMoveFilter("all");
                setActiveTab("moves");
                if (review.criticalPlies[0]) {
                  onSelectPly(review.criticalPlies[0]);
                } else if (review.moves.length > 0) {
                  onSelectPly(1);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#69923E] hover:bg-[#77A646] active:bg-[#5B8035] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-black/25 border border-white/10 whitespace-nowrap"
            >
              <span>بدء المراجعة</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Evaluation Chart */}
          <EvalChart
            moves={review.moves}
            currentPly={currentPly}
            onSelectPly={(ply) => {
              onSelectPly(ply);
              setActiveTab("moves");
            }}
          />

          {/* Game Phase Performance */}
          {review.white.phaseAccuracy && review.black.phaseAccuracy && (
            <div className="rounded-lg bg-[#08334C]/70 border border-white/10 p-3 space-y-2">
              <div className="grid grid-cols-[1fr_88px_88px] text-[11px] text-[#8FB4C9] pb-1.5 border-b border-white/10">
                <span>أداء المراحل</span>
                <span className="text-center">أبيض</span>
                <span className="text-center">أسود</span>
              </div>
              {(
                [
                  { key: "opening", label: "الافتتاح" },
                  { key: "middlegame", label: "وسط اللعب" },
                  { key: "endgame", label: "النهاية" },
                ] as const
              ).map((ph) => {
                const wPh = formatPhaseBadge(
                  review.white.phaseAccuracy?.[ph.key]
                );
                const bPh = formatPhaseBadge(
                  review.black.phaseAccuracy?.[ph.key]
                );
                if (wPh.text === "—" && bPh.text === "—") return null;
                return (
                  <div
                    key={ph.key}
                    className="grid grid-cols-[1fr_88px_88px] items-center text-xs"
                  >
                    <span className="text-[#D3E7F2] font-medium">{ph.label}</span>
                    <span
                      className={`text-center font-mono tabular-nums text-[11px] ${wPh.tone}`}
                    >
                      {wPh.text}
                    </span>
                    <span
                      className={`text-center font-mono tabular-nums text-[11px] ${bPh.tone}`}
                    >
                      {bPh.text}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CHESS.COM COACH SPEECH BUBBLE + MOVE NOTEBOOK */}
      {activeTab === "moves" && (
        <div className="space-y-3">
          {/* Chess.com Coach Speech Bubble Card */}
          {analyzedMove ? (
            <div className="flex items-start gap-2.5">
              <div className="flex flex-col items-center gap-1 shrink-0 pt-1">
                <MirqabLogo className="w-10 h-10" />
                <span className="text-[10px] font-semibold text-[#8FB4C9]">
                  المدرب
                </span>
              </div>

              <div
                className="flex-1 min-w-0 rounded-xl p-3.5 border space-y-2.5 transition-colors shadow-md"
                style={{
                  backgroundColor:
                    CLASSIFICATION_META[analyzedMove.classification].bg,
                  borderColor:
                    CLASSIFICATION_META[analyzedMove.classification].border,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MoveBadgeIcon
                      classification={analyzedMove.classification}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="font-mono text-sm font-bold text-white"
                          dir="ltr"
                        >
                          {analyzedMove.moveNumber}
                          {analyzedMove.color === "w" ? "." : "..."}{" "}
                          {analyzedMove.san}
                        </span>
                        <span
                          className="text-xs font-bold"
                          style={{
                            color:
                              CLASSIFICATION_META[analyzedMove.classification]
                                .color,
                          }}
                        >
                          {
                            CLASSIFICATION_META[analyzedMove.classification]
                              .labelAr
                          }
                        </span>
                      </div>
                      {analyzedMove.tacticalTagAr && (
                        <div className="text-[11px] text-[#D3E7F2]/85 mt-0.5">
                          {analyzedMove.tacticalTagAr}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {analyzedMove.deepened && (
                      <span className="text-[10px] font-mono tabular-nums text-[#20C5C7] whitespace-nowrap">
                        عمق 18
                      </span>
                    )}
                    <span
                      dir="ltr"
                      className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[#041E2E]/90 text-[#EFF4F8]"
                    >
                      {formatEvalDisplay(analyzedMove.evalAfter)}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#E6F2F8]">
                  {analyzedMove.explanationAr}
                </p>

                {/* On-demand Hybrid Arabic AI Coach Explanation */}
                {activeCoachResponse && (
                  <div className="rounded-lg bg-[#041E2E]/85 border border-[#20C5C7]/35 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#20C5C7] font-semibold">
                      <span className="flex items-center gap-1">
                        <Bot className="w-3.5 h-3.5" />
                        <span>تحليل المدرب الذكي</span>
                      </span>
                      <span className="text-[10px] text-[#8FB4C9] font-normal">
                        {activeCoachResponse.source === "gemini"
                          ? "تكتيكي + ذكاء اصطناعي"
                          : "تحليل تكتيكي"}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#E6F2F8]">
                      {activeCoachResponse.explanationAr}
                    </p>
                    {activeCoachResponse.motifs.factsAr.length > 0 && (
                      <ul className="space-y-0.5 pt-1 border-t border-white/10 text-[11px] text-[#8FB4C9]">
                        {activeCoachResponse.motifs.factsAr
                          .slice(0, 3)
                          .map((fact, idx) => (
                            <li key={idx}>• {fact}</li>
                          ))}
                      </ul>
                    )}
                  </div>
                )}

                {coachError && (
                  <p className="text-[11px] text-[#FECACA]">{coachError}</p>
                )}

                {/* Best Alternative Strip */}
                {analyzedMove.bestMoveSan &&
                  analyzedMove.bestMoveSan !== analyzedMove.san &&
                  analyzedMove.bestMoveUci && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#041E2E]/75 border border-white/10 px-2.5 py-1.5 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MoveBadgeIcon classification="best" size="xs" />
                        <span className="text-[#8FB4C9]">الأفضل:</span>
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-[#84CC16]"
                        >
                          {analyzedMove.bestMoveSan}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (onApplyAlternative) {
                            onApplyAlternative(analyzedMove);
                          } else if (analyzedMove.bestMoveUci) {
                            onApplyBestMove(analyzedMove.bestMoveUci);
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-[#69923E] hover:bg-[#77A646] text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Play className="w-2.5 h-2.5" />
                        <span>تطبيق</span>
                      </button>
                    </div>
                  )}

                {/* Chess.com Coach Action Footer */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={coachLoadingKey === activeCoachKey}
                      onClick={() => handleAskAiCoach(analyzedMove)}
                      className="px-2.5 py-1.5 rounded-md bg-[#041E2E]/90 hover:bg-[#08334C] disabled:opacity-50 text-xs font-semibold text-[#20C5C7] border border-[#20C5C7]/40 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {coachLoadingKey === activeCoachKey ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Bot className="w-3 h-3" />
                      )}
                      <span>
                        {coachLoadingKey === activeCoachKey
                          ? "جارٍ الشرح..."
                          : activeCoachResponse
                            ? "تم الشرح"
                            : "اسأل المدرب الذكي"}
                      </span>
                    </button>

                    {isImperfectMove && (
                      <button
                        type="button"
                        onClick={() => onStartRetry(analyzedMove)}
                        className="px-2.5 py-1.5 rounded-md bg-[#041E2E]/90 hover:bg-[#08334C] text-xs font-semibold text-[#F59E0B] border border-[#F59E0B]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>أعد المحاولة</span>
                      </button>
                    )}

                    {analyzedMove.pvUci && analyzedMove.pvUci.length > 0 && (
                      <button
                        type="button"
                        disabled={isPlayingFollowUp}
                        onClick={() => onShowFollowUp(analyzedMove)}
                        className="px-2.5 py-1.5 rounded-md bg-[#041E2E]/90 hover:bg-[#08334C] disabled:opacity-45 text-xs font-semibold text-[#D3E7F2] border border-white/15 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <FastForward className="w-3 h-3 text-[#20C5C7]" />
                        <span>عرض التسلسل</span>
                      </button>
                    )}

                    {nextMistakeOrKeyPly && (
                      <button
                        type="button"
                        onClick={() => onSelectPly(nextMistakeOrKeyPly)}
                        className="px-2.5 py-1.5 rounded-md bg-[#08334C] hover:bg-[#0D4668] text-xs font-semibold text-[#20C5C7] border border-[#20C5C7]/30 whitespace-nowrap shrink-0"
                      >
                        اللحظة الحاسمة
                      </button>
                    )}
                  </div>

                  {canStepNext && (
                    <button
                      type="button"
                      onClick={() => onSelectPly(currentPly + 1)}
                      className="px-3 py-1.5 rounded-md bg-[#69923E] hover:bg-[#77A646] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>التالي</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#08334C]/70 border border-white/10 p-3 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <MirqabLogo className="w-9 h-9 shrink-0" />
                <div className="text-xs text-[#D3E7F2] leading-relaxed">
                  {review
                    ? review.coachVerdictAr ||
                      "اختر أي نقلة من الدفتر أو المنحنى لقراءة تعليق المدرب واستعراض البدائل."
                    : "اضغط «حلّل المباراة» لتشغيل مراجعة Stockfish 18 الكاملة وتقييم كل نقلة."}
                </div>
              </div>
              {review && canStepNext && (
                <button
                  type="button"
                  onClick={() => onSelectPly(1)}
                  className="px-3 py-1.5 rounded-md bg-[#69923E] hover:bg-[#77A646] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>ابدأ</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Evaluation Curve */}
          {review && review.moves.length > 0 && (
            <EvalChart
              moves={review.moves}
              currentPly={currentPly}
              onSelectPly={onSelectPly}
            />
          )}

          {/* Critical Moments Strip */}
          {criticalMoments.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-[#8FB4C9]">
                اللحظات الحاسمة
              </span>
              <div className="flex flex-wrap gap-1.5">
                {criticalMoments.map((m) => (
                  <button
                    key={m.ply}
                    type="button"
                    onClick={() => onSelectPly(m.ply)}
                    className={`px-2 py-1 rounded-md border text-xs font-mono tabular-nums flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      currentPly === m.ply
                        ? "bg-[#20C5C7]/20 border-[#20C5C7] text-white"
                        : "bg-[#08334C]/70 border-white/10 text-[#D3E7F2] hover:bg-[#0D4668]"
                    }`}
                  >
                    <MoveBadgeIcon classification={m.classification} size="xs" />
                    <span dir="ltr">
                      {m.moveNumber}
                      {m.color === "w" ? "." : "..."} {m.san}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Move Notebook with Filters */}
          <div className="rounded-lg bg-[#08334C]/65 border border-white/10 p-2.5 flex flex-col min-h-[190px] max-h-[260px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#20C5C7]" />
                <span className="text-xs font-semibold text-[#D3E7F2]">
                  دفتر النقلات
                </span>
                {badgeFilter && (
                  <button
                    type="button"
                    onClick={() => setBadgeFilter(null)}
                    className="px-1.5 py-0.5 rounded bg-[#20C5C7]/20 text-[#20C5C7] text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>{CLASSIFICATION_META[badgeFilter].labelAr}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    { key: "all", label: "الكل" },
                    { key: "critical", label: "الحرجة" },
                    { key: "accurate", label: "الدقيقة" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    disabled={!review && tab.key !== "all"}
                    onClick={() => {
                      setBadgeFilter(null);
                      setMoveFilter(tab.key);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                      !badgeFilter && moveFilter === tab.key
                        ? "bg-[#20C5C7] text-[#031B29] font-semibold"
                        : "bg-[#041E2E] text-[#8FB4C9] hover:text-white disabled:opacity-40"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-y-auto space-y-1 pr-0.5 flex-1">
              {moveRows.length === 0 ? (
                <p className="text-xs text-[#8FB4C9] text-center py-6">
                  لا توجد نقلات مطابقة لهذا المرشّح.
                </p>
              ) : (
                <>
                  {moveRows.map((row, rowIdx) => (
                    <div
                      key={`${row.moveNumber}-${row.white?.ply ?? row.black?.ply}`}
                      className={`grid grid-cols-[34px_1fr_1fr] items-center gap-1 text-xs rounded ${
                        rowIdx % 2 === 1 ? "bg-white/[0.02]" : ""
                      }`}
                    >
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums text-[11px] text-[#8FB4C9] text-center"
                      >
                        {row.moveNumber}.
                      </span>

                      {[row.white, row.black].map((m, idx) => {
                        if (!m) {
                          return (
                            <span
                              key={`empty-${idx}`}
                              className="text-center text-[#8FB4C9]/40 font-mono"
                            >
                              —
                            </span>
                          );
                        }
                        const isActive = m.ply === currentPly;
                        const cls =
                          "classification" in m
                            ? (m as AnalyzedMove).classification
                            : null;

                        return (
                          <button
                            key={m.ply}
                            type="button"
                            onClick={() => onSelectPly(m.ply)}
                            className={`px-2 py-1.5 rounded flex items-center justify-between gap-1.5 font-mono transition-colors ${
                              isActive
                                ? "bg-[#20C5C7]/25 text-white ring-1 ring-[#20C5C7]"
                                : "bg-[#041E2E]/65 hover:bg-[#0D4668]/70 text-[#D3E7F2]"
                            }`}
                            dir="ltr"
                          >
                            <span className="truncate">{m.san}</span>
                            {cls && (
                              <MoveBadgeIcon classification={cls} size="xs" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}

                  {/* Game Result Footer inside Move Notebook */}
                  <div className="pt-2 mt-2 border-t border-white/10 text-center font-mono text-[11px] text-[#8FB4C9]">
                    {formatResultLabel(gameResult)}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE MULTIPV ENGINE & BADGE LEGEND */}
      {activeTab === "engine" && (
        <div className="space-y-3.5">
          <div className="rounded-lg bg-[#08334C]/80 border border-white/10 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#D3E7F2]">
                ترشيحات Stockfish 18 للموضع الحالي
              </h3>
              <span className="text-[11px] font-mono text-[#8FB4C9]">
                3 خطوط مرشّحة
              </span>
            </div>

            {freeLines.length === 0 ? (
              <p className="text-xs text-[#8FB4C9]">
                حرّك أي قطعة على الرقعة أو اختر نقلة لعرض خطوط التحليل الحية.
              </p>
            ) : (
              <div className="space-y-2">
                {freeLines.map((line) => (
                  <div
                    key={line.multipv}
                    className="rounded-md bg-[#041E2E] border border-white/10 p-2.5 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 text-xs">
                        <span
                          dir="ltr"
                          className="font-mono tabular-nums font-bold text-[#20C5C7]"
                        >
                          {formatEvalDisplay(line.evalScore)}
                        </span>
                        <span className="text-[#8FB4C9]">·</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#8FB4C9]">
                          عمق {line.depth}
                        </span>
                      </div>
                      <p
                        dir="ltr"
                        className="font-mono text-xs text-[#E6F2F8] truncate"
                      >
                        {line.pvSan.join(" ")}
                      </p>
                    </div>
                    {line.pvUci[0] && (
                      <button
                        type="button"
                        onClick={() => onApplyBestMove(line.pvUci[0])}
                        className="px-2.5 py-1 rounded bg-[#0C3D59] hover:bg-[#135377] text-[11px] text-[#20C5C7] font-semibold shrink-0 whitespace-nowrap"
                      >
                        تنفيذ
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lichess Opening Explorer / Syzygy Tablebase */}
          <div className="rounded-lg bg-[#08334C]/75 border border-white/10 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#D3E7F2] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#20C5C7]" />
                <span>
                  {tablebaseData?.eligible
                    ? "قاعدة النهايات (Syzygy ≤ 7 قطع)"
                    : "مستكشف الافتتاحيات (Lichess)"}
                </span>
              </h3>
              {cloudLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#20C5C7]" />
              )}
            </div>

            {tablebaseData?.eligible ? (
              <div className="space-y-2">
                <div className="text-[11px] text-[#D3E7F2] flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#20C5C7]">
                    {translateTablebaseCategory(tablebaseData.category)}
                  </span>
                  {typeof tablebaseData.dtm === "number" && (
                    <span className="font-mono tabular-nums text-[#8FB4C9]">
                      · DTM {Math.abs(tablebaseData.dtm)}
                    </span>
                  )}
                  {typeof tablebaseData.dtz === "number" && (
                    <span className="font-mono tabular-nums text-[#8FB4C9]">
                      · DTZ {Math.abs(tablebaseData.dtz)}
                    </span>
                  )}
                </div>

                {tablebaseData.moves.length === 0 ? (
                  <p className="text-xs text-[#8FB4C9]">
                    لا توجد نقلات متاحة في جدول النهايات لهذا الموضع.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {tablebaseData.moves.slice(0, 3).map((m) => (
                      <button
                        key={m.uci}
                        type="button"
                        onClick={() => onApplyBestMove(m.uci)}
                        className="w-full rounded-md bg-[#041E2E] hover:bg-[#0D4668] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs transition-colors"
                      >
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-white"
                        >
                          {m.san}
                        </span>
                        <span className="text-[11px] text-[#8FB4C9] font-mono tabular-nums">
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
            ) : explorerData && explorerData.moves.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#8FB4C9]">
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
                  {explorerData.moves.slice(0, 3).map((m) => (
                    <button
                      key={m.uci}
                      type="button"
                      onClick={() => onApplyBestMove(m.uci)}
                      className="w-full rounded-md bg-[#041E2E] hover:bg-[#0D4668] border border-white/10 px-2.5 py-1.5 space-y-1 text-xs transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-white"
                        >
                          {m.san}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#8FB4C9]">
                          {m.whitePct}% / {m.drawsPct}% / {m.blackPct}% ·{" "}
                          {m.totalGames.toLocaleString("en-US")}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-[#08334C]">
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
              <p className="text-xs text-[#8FB4C9]">
                {cloudLoading
                  ? "جارٍ البحث في قاعدة المباريات..."
                  : "خرج الموضع عن قاعدة الافتتاحيات المتاحة."}
              </p>
            )}
          </div>

          <div className="rounded-lg bg-[#08334C]/65 border border-white/10 p-3 space-y-2.5">
            <h3 className="text-xs font-semibold text-[#D3E7F2]">
              دليل علامات التصنيف
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {ORDERED_BADGES.map((clsKey) => {
                const meta = CLASSIFICATION_META[clsKey];
                return (
                  <div
                    key={clsKey}
                    className="flex items-center gap-2.5 rounded-md bg-[#041E2E]/75 px-2.5 py-2 border border-white/5"
                  >
                    <MoveBadgeIcon classification={clsKey} size="sm" />
                    <span className="text-xs text-[#E6F2F8] font-medium">
                      {meta.labelAr}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
