import React, { memo, useMemo } from "react";
import { Clock, Filter, Loader2, X } from "lucide-react";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type AnalyzedMove,
  type BranchVariation,
  type BranchVariationStep,
  type GameReviewResult,
  type MoveClassification,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import type { TranslationKey } from "@/lib/i18n";
import { formatMoveTimeSpent, type ParsedMoveStep } from "@/lib/pgnUtils";
import { resolveMoveClockEntries } from "@/lib/reviewVisuals";
import type { CoachPersonaId } from "@shared/coachPersonas";
import type { CoachRetrySignal } from "@/lib/coach/coachEventResolver";
import { EvalChart } from "./EvalChart";
import { MoveBadgeIcon } from "../MoveBadgeIcon";
import { CoachCard } from "./CoachCard";

export type MoveFilter = "all" | "critical" | "accurate";

interface MoveListTabProps {
  moves: ParsedMoveStep[];
  review: GameReviewResult | null;
  analyzedMove: AnalyzedMove | null;
  currentPly: number;
  canStepNext: boolean;
  isPlayingFollowUp: boolean;
  nextMistakeOrKeyPly: number | null;
  criticalMoments: AnalyzedMove[];
  moveFilter: MoveFilter;
  badgeFilter: MoveClassification | null;
  gameResult: string;
  variations?: BranchVariation[];
  activeVariationId?: string | null;
  activeVariationStepIdx?: number;
  isBranchMode?: boolean;
  isBranchEvaluating?: boolean;
  activeBranchStep?: BranchVariationStep | null;
  retryState?: CoachRetrySignal | null;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  bottomColor?: "w" | "b";
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onMoveFilterChange: (filter: MoveFilter) => void;
  onClearBadgeFilter: () => void;
  onSelectPly: (ply: number) => void;
  onStepNext?: () => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
  onSelectVariationStep?: (variationId: string, stepIdx: number) => void;
  onDeleteVariation?: (variationId: string) => void;
  onExitBranch?: () => void;
  onPlayFromHere?: () => void;
  onShareMoveCard?: (move: AnalyzedMove) => void;
}

function formatResultLabel(
  result: string,
  t: (key: TranslationKey) => string
): string {
  if (result === "1-0") return t("moves.resultWhite");
  if (result === "0-1") return t("moves.resultBlack");
  if (result === "1/2-1/2" || result === "½-½") return t("moves.resultDraw");
  return result || "*";
}

function renderVariationBlock(
  variation: BranchVariation,
  activeVariationId: string | null | undefined,
  activeVariationStepIdx: number | undefined,
  t: (key: TranslationKey) => string,
  onSelectVariationStep?: (variationId: string, stepIdx: number) => void,
  onDeleteVariation?: (variationId: string) => void
) {
  const isActiveVariation = variation.id === activeVariationId;
  return (
    <div
      key={variation.id}
      data-testid={`variation-block-${variation.id}`}
      className={`mx-1 my-1 rounded-md border-s-2 px-2 py-1.5 flex items-start justify-between gap-2 transition-colors ${
        isActiveVariation
          ? "bg-[#1C1B18] border-[#81B64C] ring-1 ring-white/10"
          : "bg-[#1F1E1B]/85 border-white/25"
      }`}
    >
      <div
        className="flex flex-wrap items-center gap-x-1.5 gap-y-1 flex-1 min-w-0"
        dir="ltr"
      >
        {variation.steps.map((step, sIdx) => {
          const isStepActive =
            isActiveVariation && activeVariationStepIdx === sIdx;
          const cls = step.analyzedMove?.classification ?? null;
          const isNotable =
            cls === "brilliant" ||
            cls === "great" ||
            cls === "tricky" ||
            cls === "inaccuracy" ||
            cls === "mistake" ||
            cls === "miss" ||
            cls === "blunder";
          const tintColor =
            isNotable && cls ? CLASSIFICATION_META[cls].color : undefined;
          const showMoveNum =
            step.color === "w" || (sIdx === 0 && step.color === "b");
          const movePrefix = showMoveNum
            ? `${step.moveNumber}${step.color === "w" ? "." : "..."}`
            : "";

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectVariationStep?.(variation.id, sIdx)}
              data-testid={`variation-step-${step.id}`}
              className={`px-1.5 py-0.5 rounded font-mono text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap ${
                isStepActive
                  ? "bg-[#81B64C]/25 text-white ring-1 ring-[#81B64C]/60 font-bold"
                  : "text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {movePrefix && (
                <span className="text-[var(--text-muted)] text-[10px]">
                  {movePrefix}
                </span>
              )}
              <span style={tintColor ? { color: tintColor } : undefined}>
                {step.san}
              </span>
              {step.evalStatus === "evaluating" ? (
                <Loader2
                  className="w-3 h-3 animate-spin text-[#81B64C] shrink-0"
                  aria-label={t("moves.evaluating")}
                />
              ) : (
                cls && <MoveBadgeIcon classification={cls} size="xs" />
              )}
            </button>
          );
        })}
      </div>

      {onDeleteVariation && (
        <button
          type="button"
          onClick={() => onDeleteVariation(variation.id)}
          aria-label={t("moves.deleteVar")}
          title={t("moves.deleteVar")}
          className="p-0.5 mt-0.5 rounded text-[var(--text-muted)] hover:text-[#FECACA] hover:bg-[#EF4444]/15 shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

export const MoveListTab = memo(function MoveListTab({
  moves,
  review,
  analyzedMove,
  currentPly,
  canStepNext,
  isPlayingFollowUp,
  nextMistakeOrKeyPly,
  criticalMoments,
  moveFilter,
  badgeFilter,
  gameResult,
  variations = [],
  activeVariationId = null,
  activeVariationStepIdx = -1,
  isBranchMode = false,
  isBranchEvaluating = false,
  activeBranchStep = null,
  retryState = null,
  selectedCoachId,
  coachUseGif,
  showCoachAvatar,
  bottomColor = "w",
  onUpdateCoachPrefs,
  onMoveFilterChange,
  onClearBadgeFilter,
  onSelectPly,
  onStepNext,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
  onSelectVariationStep,
  onDeleteVariation,
  onExitBranch,
  onPlayFromHere,
  onShareMoveCard,
}: MoveListTabProps) {
  const { language, t } = useLanguage();
  const variationsByAnchor = useMemo(() => {
    const map = new Map<number, BranchVariation[]>();
    for (const v of variations) {
      const list = map.get(v.anchorPly);
      if (list) {
        list.push(v);
      } else {
        map.set(v.anchorPly, [v]);
      }
    }
    return map;
  }, [variations]);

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
          cls !== "tricky" &&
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

  const clockSummary = useMemo(() => {
    const sourceMoves = review ? review.moves : moves;
    return resolveMoveClockEntries(sourceMoves, review?.pgn ?? null);
  }, [review, moves]);

  const timeTroubleLabel =
    language === "ar"
      ? "خطأ تحت ضغط الوقت"
      : language === "fr"
        ? "Erreur en manque de temps"
        : "Time-trouble error";

  const showInlineVariations = moveFilter === "all" && !badgeFilter;
  const rootVariations = showInlineVariations
    ? variationsByAnchor.get(0) ?? []
    : [];

  return (
    <div className="flex flex-col gap-3 min-h-full">
      {/* Coach Speech Bubble */}
      <CoachCard
        analyzedMove={analyzedMove}
        review={review}
        currentPly={currentPly}
        canStepNext={canStepNext}
        isPlayingFollowUp={isPlayingFollowUp}
        nextMistakeOrKeyPly={nextMistakeOrKeyPly}
        isBranchMode={isBranchMode}
        isBranchEvaluating={isBranchEvaluating}
        branchStep={
          activeBranchStep
            ? {
                moveNumber: activeBranchStep.moveNumber,
                color: activeBranchStep.color,
                san: activeBranchStep.san,
              }
            : null
        }
        retryState={retryState}
        selectedCoachId={selectedCoachId}
        coachUseGif={coachUseGif}
        showCoachAvatar={showCoachAvatar}
        bottomColor={bottomColor}
        onUpdateCoachPrefs={onUpdateCoachPrefs}
        onSelectPly={onSelectPly}
        onStepNext={onStepNext}
        onApplyBestMove={onApplyBestMove}
        onApplyAlternative={onApplyAlternative}
        onShowFollowUp={onShowFollowUp}
        onStartRetry={onStartRetry}
        onExitBranch={onExitBranch}
        onPlayFromHere={onPlayFromHere}
        onShareMoveCard={onShareMoveCard}
      />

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
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            {t("report.turningPoints")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {criticalMoments.map((m) => (
              <button
                key={m.ply}
                type="button"
                onClick={() => onSelectPly(m.ply)}
                className={`px-2 py-1 rounded-md border text-xs font-mono tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  !isBranchMode && currentPly === m.ply
                    ? "bg-[#81B64C]/20 border-[#81B64C]/55 text-[#C5EA9E] font-semibold"
                    : "bg-[var(--surface-2)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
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

      {/* Clean Alternating-Row Move Table */}
      <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-2.5 flex flex-col flex-1 min-h-[210px] lg:max-h-[420px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-1.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t("moves.title")}
            </span>
            {badgeFilter && (
              <button
                type="button"
                onClick={onClearBadgeFilter}
                className="px-1.5 py-0.5 rounded bg-[#81B64C]/20 text-[#A7E16C] text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <span>{getClassificationLabel(badgeFilter, language)}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { key: "all", label: t("moves.filterAll") },
                { key: "critical", label: t("moves.filterCritical") },
                { key: "accurate", label: t("moves.filterAccurate") },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                disabled={!review && tab.key !== "all"}
                onClick={() => {
                  onClearBadgeFilter();
                  onMoveFilterChange(tab.key);
                }}
                className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 ${
                  !badgeFilter && moveFilter === tab.key
                    ? "bg-[var(--accent-primary)] text-white font-semibold"
                    : "bg-[var(--surface-1)] text-[var(--text-muted)] hover:text-white disabled:opacity-40"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 pe-0.5">
          {rootVariations.length > 0 && (
            <div className="mb-1.5 space-y-1">
              {rootVariations.map((v) =>
                renderVariationBlock(
                  v,
                  activeVariationId,
                  activeVariationStepIdx,
                  t,
                  onSelectVariationStep,
                  onDeleteVariation
                )
              )}
            </div>
          )}

          {moveRows.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              {t("moves.emptyFilter")}
            </p>
          ) : (
            <div className="divide-y divide-white/[0.03]">
              {moveRows.map((row, rowIdx) => {
                const whiteVariations =
                  showInlineVariations && row.white
                    ? variationsByAnchor.get(row.white.ply) ?? []
                    : [];
                const blackVariations =
                  showInlineVariations && row.black
                    ? variationsByAnchor.get(row.black.ply) ?? []
                    : [];
                const rowVariations = [...whiteVariations, ...blackVariations];

                return (
                  <React.Fragment
                    key={`${row.moveNumber}-${row.white?.ply ?? row.black?.ply}`}
                  >
                    <div
                      className={`grid items-center text-xs ${
                        clockSummary.hasAnyClockData
                          ? "grid-cols-[30px_1fr_1fr_68px]"
                          : "grid-cols-[36px_1fr_1fr]"
                      } ${rowIdx % 2 === 0 ? "bg-white/[0.02]" : ""}`}
                    >
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] text-center py-1.5 select-none"
                      >
                        {row.moveNumber}.
                      </span>

                      {[row.white, row.black].map((m, idx) => {
                        if (!m) {
                          return (
                            <span
                              key={`empty-${idx}`}
                              className="text-center text-[var(--text-muted)]/35 font-mono py-1.5"
                            >
                              —
                            </span>
                          );
                        }
                        const isActive = !isBranchMode && m.ply === currentPly;
                        const cls =
                          "classification" in m
                            ? (m as AnalyzedMove).classification
                            : null;
                        const isNotable =
                          cls === "brilliant" ||
                          cls === "great" ||
                          cls === "tricky" ||
                          cls === "inaccuracy" ||
                          cls === "mistake" ||
                          cls === "miss" ||
                          cls === "blunder";
                        const textTintColor =
                          isNotable && cls
                            ? CLASSIFICATION_META[cls].color
                            : undefined;
                        const clkEntry = clockSummary.byPly.get(m.ply);
                        const isTimeTroubleErr = Boolean(
                          clkEntry?.isTimeTroubleBlunder
                        );

                        return (
                          <button
                            key={m.ply}
                            type="button"
                            onClick={() => onSelectPly(m.ply)}
                            title={isTimeTroubleErr ? timeTroubleLabel : undefined}
                            className={`px-2 py-1.5 rounded flex items-center justify-between gap-1 font-mono transition-colors min-w-0 ${
                              isActive
                                ? "bg-[#81B64C]/20 text-[#C5EA9E] font-semibold"
                                : isTimeTroubleErr
                                  ? "bg-[#FA412D]/12 ring-1 ring-[#FA412D]/35 text-[#FECACA] hover:bg-[#FA412D]/18"
                                  : "text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-white"
                            }`}
                            dir="ltr"
                          >
                            <span
                              className="truncate flex items-center gap-1 min-w-0"
                              style={
                                textTintColor && !isTimeTroubleErr
                                  ? { color: textTintColor }
                                  : undefined
                              }
                            >
                              {isTimeTroubleErr && (
                                <Clock
                                  className="w-2.5 h-2.5 text-[#FA412D] shrink-0"
                                  aria-label={timeTroubleLabel}
                                />
                              )}
                              <span className="truncate">{m.san}</span>
                            </span>
                            {cls && (
                              <MoveBadgeIcon classification={cls} size="xs" />
                            )}
                          </button>
                        );
                      })}

                      {clockSummary.hasAnyClockData && (
                        <div
                          dir="ltr"
                          data-testid={`move-clock-bars-${row.moveNumber}`}
                          className="flex flex-col justify-center gap-0.5 ps-1.5 pe-1 py-1 select-none"
                        >
                          {[
                            { move: row.white, isWhite: true },
                            { move: row.black, isWhite: false },
                          ].map(({ move, isWhite }) => {
                            if (!move) {
                              return (
                                <div
                                  key={isWhite ? "w-empty" : "b-empty"}
                                  className="h-[10px]"
                                />
                              );
                            }
                            const entry = clockSummary.byPly.get(move.ply);
                            const spent = entry?.timeSpentSec ?? null;
                            const isTT = Boolean(entry?.isTimeTroubleBlunder);
                            if (spent === null) {
                              return (
                                <div
                                  key={isWhite ? "w-none" : "b-none"}
                                  className="h-[10px]"
                                />
                              );
                            }
                            const pct = Math.max(
                              10,
                              Math.min(
                                100,
                                (spent / clockSummary.maxTimeSpentSec) * 100
                              )
                            );
                            return (
                              <div
                                key={isWhite ? "w-clk" : "b-clk"}
                                className="flex items-center justify-end gap-1 h-[10px]"
                                title={
                                  isTT
                                    ? `${formatMoveTimeSpent(spent)} — ${timeTroubleLabel}`
                                    : formatMoveTimeSpent(spent)
                                }
                              >
                                <div className="w-[26px] h-[5px] rounded-[1.5px] bg-white/[0.06] overflow-hidden flex items-center">
                                  <div
                                    className={`h-full rounded-[1.5px] transition-all ${
                                      isTT
                                        ? "bg-[#FA412D]"
                                        : isWhite
                                          ? "bg-[#E5E7EB]/85"
                                          : "bg-[#64748B]/90"
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span
                                  className={`font-mono tabular-nums text-[9px] leading-none w-[30px] text-right ${
                                    isTT
                                      ? "text-[#FCA5A5] font-bold"
                                      : "text-[var(--text-muted)]"
                                  }`}
                                >
                                  {formatMoveTimeSpent(spent)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {rowVariations.length > 0 && (
                      <div className="py-1 space-y-1 bg-black/15">
                        {rowVariations.map((v) =>
                          renderVariationBlock(
                            v,
                            activeVariationId,
                            activeVariationStepIdx,
                            t,
                            onSelectVariationStep,
                            onDeleteVariation
                          )
                        )}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {/* Game Result Footer inside Move Notebook */}
              <div className="pt-2.5 mt-1 text-center font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                {formatResultLabel(gameResult, t)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
