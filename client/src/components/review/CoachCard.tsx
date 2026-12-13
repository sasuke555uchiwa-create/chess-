import React, { memo, useEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronLeft,
  FastForward,
  Loader2,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type CoachExplainResponse,
  type GameReviewResult,
} from "@shared/chess";
import { formatEvalDisplay } from "@/lib/chessEngine";
import { MirqabLogo } from "../MirqabLogo";
import { MoveBadgeIcon } from "../MoveBadgeIcon";

const coachClientCache = new Map<string, CoachExplainResponse>();

interface CoachCardProps {
  analyzedMove: AnalyzedMove | null;
  review: GameReviewResult | null;
  currentPly: number;
  canStepNext: boolean;
  isPlayingFollowUp: boolean;
  nextMistakeOrKeyPly: number | null;
  onSelectPly: (ply: number) => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
}

export const CoachCard = memo(function CoachCard({
  analyzedMove,
  review,
  currentPly,
  canStepNext,
  isPlayingFollowUp,
  nextMistakeOrKeyPly,
  onSelectPly,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
}: CoachCardProps) {
  const activeCoachKey = analyzedMove
    ? `${analyzedMove.fenBefore}_${analyzedMove.san}`
    : null;

  const [cachedEntry, setCachedEntry] = useState<CoachExplainResponse | null>(
    () => (activeCoachKey ? coachClientCache.get(activeCoachKey) ?? null : null)
  );
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCoachError(null);
    if (activeCoachKey) {
      setCachedEntry(coachClientCache.get(activeCoachKey) ?? null);
    } else {
      setCachedEntry(null);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [activeCoachKey]);

  if (!analyzedMove) {
    return (
      <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <MirqabLogo className="w-9 h-9 shrink-0" />
          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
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
            className="px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[#071312] text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>ابدأ</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  const isImperfectMove =
    analyzedMove.classification === "inaccuracy" ||
    analyzedMove.classification === "mistake" ||
    analyzedMove.classification === "miss" ||
    analyzedMove.classification === "blunder";

  const handleAskAiCoach = async () => {
    if (!activeCoachKey) return;
    const hit = coachClientCache.get(activeCoachKey);
    if (hit) {
      setCachedEntry(hit);
      return;
    }
    if (loadingKey === activeCoachKey) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setCoachError(null);
    setLoadingKey(activeCoachKey);

    try {
      const res = await fetch("/api/coach/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          fenBefore: analyzedMove.fenBefore,
          moveSan: analyzedMove.san,
          bestMoveUci: analyzedMove.bestMoveUci,
          bestMoveSan: analyzedMove.bestMoveSan,
          pvSan: analyzedMove.pvSan,
          classification: analyzedMove.classification,
          evalBefore: analyzedMove.evalBefore,
          evalAfter: analyzedMove.evalAfter,
          cpLoss: analyzedMove.cpLoss,
        }),
      });
      const data = (await res.json()) as CoachExplainResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "تعذّر جلب تحليل المدرب الذكي.");
      }
      coachClientCache.set(activeCoachKey, data);
      if (!controller.signal.aborted) {
        setCachedEntry(data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setCoachError(
        err instanceof Error ? err.message : "تعذّر الاتصال بالمدرب الذكي."
      );
    } finally {
      setLoadingKey((prev) => (prev === activeCoachKey ? null : prev));
    }
  };

  const isLoadingThisMove = loadingKey === activeCoachKey;
  const meta = CLASSIFICATION_META[analyzedMove.classification];

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex flex-col items-center gap-1 shrink-0 pt-1">
        <MirqabLogo className="w-10 h-10" />
        <span className="text-[10px] font-semibold text-[var(--text-muted)]">
          المدرب
        </span>
      </div>

      <div
        className="flex-1 min-w-0 rounded-xl p-3.5 border space-y-2.5 transition-colors shadow-md"
        style={{
          backgroundColor: meta.bg,
          borderColor: meta.border,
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
                  {analyzedMove.color === "w" ? "." : "..."} {analyzedMove.san}
                </span>
                <span
                  className="text-xs font-bold"
                  style={{ color: meta.color }}
                >
                  {meta.labelAr}
                </span>
              </div>
              {analyzedMove.tacticalTagAr && (
                <div className="text-[11px] text-[var(--text-secondary)]/85 mt-0.5">
                  {analyzedMove.tacticalTagAr}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {analyzedMove.deepened && (
              <span className="text-[10px] font-mono tabular-nums text-[var(--accent-teal)] whitespace-nowrap">
                عمق 18
              </span>
            )}
            <span
              dir="ltr"
              className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[var(--surface-1)]/90 text-[#EFF4F8]"
            >
              {formatEvalDisplay(analyzedMove.evalAfter)}
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-primary)]">
          {analyzedMove.explanationAr}
        </p>

        {/* On-demand Hybrid Arabic AI Coach Explanation */}
        {cachedEntry && (
          <div className="rounded-lg bg-[var(--surface-1)]/85 border border-[var(--accent-teal)]/35 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--accent-teal)] font-semibold">
              <span className="flex items-center gap-1">
                <Bot className="w-3.5 h-3.5" />
                <span>تحليل المدرب الذكي</span>
              </span>
              <span className="text-[10px] text-[var(--text-muted)] font-normal">
                {cachedEntry.source === "gemini"
                  ? "تكتيكي + ذكاء اصطناعي"
                  : "تحليل تكتيكي"}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-primary)]">
              {cachedEntry.explanationAr}
            </p>
            {cachedEntry.motifs.factsAr.length > 0 && (
              <ul className="space-y-0.5 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                {cachedEntry.motifs.factsAr.slice(0, 3).map((fact, idx) => (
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
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-1)]/75 border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <MoveBadgeIcon classification="best" size="xs" />
                <span className="text-[var(--text-muted)]">الأفضل:</span>
                <span dir="ltr" className="font-mono font-bold text-[#84CC16]">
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
                className="px-2.5 py-1 rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[#071312] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Play className="w-2.5 h-2.5" />
                <span>تطبيق</span>
              </button>
            </div>
          )}

        {/* Coach Action Footer */}
        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isLoadingThisMove}
              onClick={handleAskAiCoach}
              className="px-2.5 py-1.5 rounded-md bg-[var(--surface-1)]/90 hover:bg-[var(--surface-2)] disabled:opacity-50 text-xs font-semibold text-[var(--accent-teal)] border border-[var(--accent-teal)]/40 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              {isLoadingThisMove ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Bot className="w-3 h-3" />
              )}
              <span>
                {isLoadingThisMove
                  ? "جارٍ الشرح..."
                  : cachedEntry
                    ? "تم الشرح"
                    : "اسأل المدرب الذكي"}
              </span>
            </button>

            {isImperfectMove && (
              <button
                type="button"
                onClick={() => onStartRetry(analyzedMove)}
                className="px-2.5 py-1.5 rounded-md bg-[var(--surface-1)]/90 hover:bg-[var(--surface-2)] text-xs font-semibold text-[#F59E0B] border border-[#F59E0B]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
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
                className="px-2.5 py-1.5 rounded-md bg-[var(--surface-1)]/90 hover:bg-[var(--surface-2)] disabled:opacity-45 text-xs font-semibold text-[var(--text-secondary)] border border-[var(--border-strong)] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <FastForward className="w-3 h-3 text-[var(--accent-teal)]" />
                <span>عرض التسلسل</span>
              </button>
            )}

            {nextMistakeOrKeyPly && (
              <button
                type="button"
                onClick={() => onSelectPly(nextMistakeOrKeyPly)}
                className="px-2.5 py-1.5 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-semibold text-[var(--accent-teal)] border border-[var(--accent-teal)]/30 whitespace-nowrap shrink-0"
              >
                اللحظة الحاسمة
              </button>
            )}
          </div>

          {canStepNext && (
            <button
              type="button"
              onClick={() => onSelectPly(currentPly + 1)}
              className="px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[#071312] text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>التالي</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
