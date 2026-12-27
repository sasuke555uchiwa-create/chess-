import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  FastForward,
  Loader2,
  Play,
  RotateCcw,
  Share2,
  X,
} from "lucide-react";
import { Drawer } from "vaul";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type AnalyzedMove,
  type BranchVariationStep,
  type CoachExplainResponse,
  type GameReviewResult,
} from "@shared/chess";
import {
  DEFAULT_COACH_ID,
  getCoachPersona,
  type CoachPersonaId,
} from "@shared/coachPersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildCoachRequestHeaders } from "@/lib/cloudSync";
import {
  formatEvalDisplay,
  getLocalizedCoachVerdict,
  getLocalizedMoveExplanation,
  getLocalizedTacticalTag,
} from "@/lib/chessEngine";
import {
  getCoachPersonalityQuip,
  resolveCoachEvent,
  type CoachRetrySignal,
} from "@/lib/coach/coachEventResolver";
import { getLocalizedOpeningName } from "@/lib/openingBook";
import { CoachAvatar } from "../../coach/CoachAvatar";
import { CoachCountryFlag } from "../../coach/CoachCountryFlag";
import { CoachPersonaSwitcher } from "../../coach/CoachPersonaSwitcher";
import { MoveBadgeIcon } from "../../MoveBadgeIcon";
import { renderBiDiChessText } from "@/lib/bidiText";
import { coachClientCache } from "../CoachCard";

interface MobileCoachBubbleProps {
  analyzedMove: AnalyzedMove | null;
  review: GameReviewResult | null;
  currentPly: number;
  isBranchMode?: boolean;
  isBranchEvaluating?: boolean;
  isPlayingFollowUp?: boolean;
  activeBranchStep?: BranchVariationStep | null;
  retryState?: (CoachRetrySignal & { messageAr?: string }) | null;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  bottomColor?: "w" | "b";
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
  onOpenReport?: () => void;
  onShareMoveCard?: (move: AnalyzedMove) => void;
}

export const MobileCoachBubble = memo(function MobileCoachBubble({
  analyzedMove,
  review,
  currentPly,
  isBranchMode = false,
  isBranchEvaluating = false,
  isPlayingFollowUp = false,
  activeBranchStep = null,
  retryState = null,
  selectedCoachId = DEFAULT_COACH_ID,
  coachUseGif = true,
  showCoachAvatar = true,
  bottomColor = "w",
  onUpdateCoachPrefs,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
  onOpenReport,
  onShareMoveCard,
}: MobileCoachBubbleProps) {
  const { language, isRtl, t } = useLanguage();
  const persona = getCoachPersona(selectedCoachId);
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeCoachKey = analyzedMove
    ? `${analyzedMove.fenBefore}_${analyzedMove.san}_${language}_${persona.id}`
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

  const isLoadingThisMove = Boolean(activeCoachKey && loadingKey === activeCoachKey);

  const resolvedEvent = useMemo(
    () =>
      resolveCoachEvent({
        analyzedMove,
        review,
        currentPly,
        isBranchEvaluating,
        isPlayingFollowUp,
        isAskingAi: isLoadingThisMove,
        retryState,
      }),
    [
      analyzedMove,
      review,
      currentPly,
      isBranchEvaluating,
      isPlayingFollowUp,
      isLoadingThisMove,
      retryState,
    ]
  );

  const localizedOpeningName =
    review?.opening
      ? getLocalizedOpeningName(review.opening, language) ?? undefined
      : undefined;

  const meta = analyzedMove ? CLASSIFICATION_META[analyzedMove.classification] : null;
  const clsLabel = analyzedMove
    ? getClassificationLabel(analyzedMove.classification, language)
    : "";
  const localizedTag = analyzedMove
    ? getLocalizedTacticalTag(analyzedMove, language) ?? analyzedMove.tacticalTagAr
    : null;
  const localizedExplanation = analyzedMove
    ? getLocalizedMoveExplanation(analyzedMove, language, localizedOpeningName)
    : isBranchMode
      ? t("coach.emptyBranch")
      : review
        ? getLocalizedCoachVerdict(review, language) || t("coach.emptyReview")
        : t("coach.emptyStart");

  const personalityQuip = getCoachPersonalityQuip({
    coachId: persona.id,
    language,
    event: resolvedEvent,
    classification: analyzedMove?.classification,
    isWelcome: !analyzedMove && !isBranchMode,
  });

  const isImperfectMove = Boolean(
    analyzedMove &&
      (analyzedMove.classification === "inaccuracy" ||
        analyzedMove.classification === "mistake" ||
        analyzedMove.classification === "miss" ||
        analyzedMove.classification === "blunder")
  );
  const hasBetterAlternative = Boolean(
    analyzedMove?.bestMoveSan &&
      analyzedMove.bestMoveSan !== analyzedMove.san &&
      analyzedMove.bestMoveUci
  );

  const handleAskAiCoach = async () => {
    if (!analyzedMove || !activeCoachKey) return;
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
        headers: buildCoachRequestHeaders(),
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
          language,
          coachId: persona.id,
        }),
      });
      const data = (await res.json()) as CoachExplainResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("coach.errFetch"));
      }
      coachClientCache.set(activeCoachKey, data);
      if (!controller.signal.aborted) {
        setCachedEntry(data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setCoachError(err instanceof Error ? err.message : t("coach.errConnect"));
    } finally {
      setLoadingKey((prev) => (prev === activeCoachKey ? null : prev));
    }
  };

  const motifFacts = cachedEntry
    ? cachedEntry.motifs.facts ?? cachedEntry.motifs.factsAr
    : [];

  const moveLabel = analyzedMove
    ? `${analyzedMove.moveNumber}${analyzedMove.color === "w" ? "." : "..."}${analyzedMove.san}`
    : activeBranchStep
      ? `${activeBranchStep.moveNumber}${activeBranchStep.color === "w" ? "." : "..."}${activeBranchStep.san}`
      : null;

  const evalDisplay = analyzedMove ? formatEvalDisplay(analyzedMove.evalAfter) : null;

  const activeMovedColor: "w" | "b" | null =
    analyzedMove?.color ?? activeBranchStep?.color ?? null;

  const triggerKey = isBranchMode
    ? `m-branch-${activeBranchStep?.moveNumber ?? ""}-${activeBranchStep?.color ?? ""}-${activeBranchStep?.san ?? ""}-${bottomColor}`
    : `m-ply-${currentPly}-${analyzedMove?.uci ?? ""}-${resolvedEvent ?? ""}-${bottomColor}`;

  const bubbleTailClass = isRtl
    ? "w-2.5 h-2.5 rotate-45 absolute top-1/2 -translate-y-1/2 -right-[5px] border-t border-r"
    : "w-2.5 h-2.5 rotate-45 absolute top-1/2 -translate-y-1/2 -left-[5px] border-b border-l";

  return (
    <div className="lg:hidden shrink-0 w-full" data-testid="mobile-coach-bubble">
      <div className="flex items-center gap-1.5 h-[54px] min-h-[54px]">
        {showCoachAvatar && (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={persona.name[language]}
            className="shrink-0 relative rounded-lg overflow-hidden bg-[#1D1C19] border border-white/10 w-[52px] h-[54px] flex items-end justify-center active:scale-95 transition-transform"
          >
            <CoachAvatar
              coachId={persona.id}
              classification={analyzedMove?.classification ?? null}
              event={resolvedEvent}
              isThinking={isBranchEvaluating || isLoadingThisMove}
              speaking={isPlayingFollowUp}
              useGif={coachUseGif}
              variant="bust"
              sizeClass="w-[52px] h-[50px]"
              bottomColor={bottomColor}
              movedPieceColor={activeMovedColor}
              triggerKey={triggerKey}
              alt={persona.name[language]}
            />
          </button>
        )}

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          data-testid="mobile-coach-bubble-trigger"
          className="flex-1 min-w-0 h-[54px] min-h-[54px] relative rounded-xl px-2 py-1 text-start flex items-center justify-between gap-1.5 border shadow-[var(--shadow-card)] active:scale-[0.99] transition-transform"
          style={{
            backgroundColor: "#262522",
            borderColor: meta ? meta.border : "rgba(255,255,255,0.14)",
          }}
        >
          {showCoachAvatar && (
            <span
              aria-hidden="true"
              className={bubbleTailClass}
              style={{
                backgroundColor: "#262522",
                borderColor: meta ? meta.border : "rgba(255,255,255,0.14)",
              }}
            />
          )}

          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isBranchEvaluating ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#26C2A3] shrink-0" />
            ) : analyzedMove ? (
              <MoveBadgeIcon
                classification={analyzedMove.classification}
                size="sm"
              />
            ) : null}

            <div className="min-w-0 flex-1">
              {isBranchEvaluating ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  {moveLabel && (
                    <span
                      dir="ltr"
                      className="inline-block font-mono tabular-nums text-xs font-bold text-white shrink-0"
                    >
                      {moveLabel}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                    {t("coach.thinking")}
                  </span>
                </div>
              ) : analyzedMove && meta ? (
                <>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="text-xs font-extrabold truncate"
                      style={{ color: meta.color }}
                    >
                      {clsLabel}
                    </span>
                    {moveLabel && (
                      <span
                        dir="ltr"
                        className="inline-block font-mono tabular-nums text-xs font-bold text-white shrink-0"
                      >
                        {moveLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-[var(--text-secondary)] line-clamp-1 leading-[1.2] mt-0.5">
                    {renderBiDiChessText(
                      localizedExplanation || personalityQuip || localizedTag || ""
                    )}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-xs font-bold text-white truncate">
                    {persona.shortName[language]}
                    {retryState?.active ? ` · ${t("review.retryBannerTitle")}` : ""}
                  </div>
                  <p className="text-[10.5px] text-[var(--text-secondary)] line-clamp-1 leading-[1.2] mt-0.5">
                    {renderBiDiChessText(
                      retryState?.active
                        ? retryState.messageAr || ""
                        : localizedExplanation
                    )}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {evalDisplay && (
              <span
                dir="ltr"
                data-testid="mobile-coach-eval-pill"
                className="inline-block font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-[#1A1916] text-white border border-white/10"
              >
                {evalDisplay}
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          </div>
        </button>
      </div>

      <Drawer.Root open={sheetOpen} onOpenChange={setSheetOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs" />
          <Drawer.Content
            aria-describedby={undefined}
            data-testid="mobile-coach-sheet"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] flex flex-col rounded-t-2xl bg-[#262522] border-t border-white/15 text-[var(--foreground)] outline-none shadow-2xl"
          >
            <div className="pt-2 pb-1 flex justify-center shrink-0">
              <Drawer.Handle className="bg-white/20" />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 pb-2.5 border-b border-[var(--border-subtle)] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    dir="ltr"
                    className="px-1 py-[1.5px] rounded-[3px] text-[9px] font-mono font-extrabold text-white leading-none tracking-tight shrink-0"
                    style={{ backgroundColor: persona.titleBadgeBgColor }}
                  >
                    {persona.titleBadge}
                  </span>
                  <Drawer.Title className="text-sm font-bold text-white truncate">
                    {persona.name[language].replace(/^(?:GM|IM|FM|NM|WGM|WIM)\s+/i, "")}
                  </Drawer.Title>
                  <CoachCountryFlag
                    countryCode={persona.countryCode}
                    label={persona.originLabel[language]}
                    size="xs"
                  />
                </div>
                {analyzedMove && meta && (
                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border"
                    style={{
                      backgroundColor: meta.bg,
                      borderColor: meta.border,
                      color: meta.color,
                    }}
                  >
                    <span>{meta.symbol}</span>
                    {moveLabel && (
                      <span className="text-white tabular-nums">{moveLabel}</span>
                    )}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label={t("board.close")}
                className="p-1.5 rounded-lg bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {analyzedMove && meta && (
                <div
                  className="rounded-xl p-3 border flex items-center justify-between gap-2"
                  style={{ backgroundColor: meta.bg, borderColor: meta.border }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MoveBadgeIcon
                      classification={analyzedMove.classification}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-xs font-extrabold"
                          style={{ color: meta.color }}
                        >
                          {t("coach.movePrefix", { label: clsLabel })}
                        </span>
                        {moveLabel && (
                          <span
                            dir="ltr"
                            className="inline-block font-mono tabular-nums text-xs font-extrabold text-white"
                          >
                            {moveLabel}
                          </span>
                        )}
                      </div>
                      {localizedTag && (
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          {localizedTag}
                        </p>
                      )}
                    </div>
                  </div>
                  {evalDisplay && (
                    <span
                      dir="ltr"
                      className="inline-block font-mono tabular-nums text-xs font-extrabold px-2 py-1 rounded-md bg-[#1A1916] text-white border border-white/10 shrink-0"
                    >
                      {evalDisplay}
                    </span>
                  )}
                </div>
              )}

              {personalityQuip && (
                <p className="text-sm font-bold leading-snug text-[#E5F7F3]">
                  “{personalityQuip}”
                </p>
              )}

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {renderBiDiChessText(localizedExplanation)}
              </p>

              {cachedEntry && (
                <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--accent-primary)]/35 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--accent-primary)] font-semibold">
                    <span className="flex items-center gap-1">
                      <Bot className="w-3.5 h-3.5" />
                      <span>{persona.name[language]}</span>
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] font-normal">
                      {cachedEntry.source === "gemini"
                        ? t("coach.aiHybridSource")
                        : t("coach.aiSourceEngine")}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                    {renderBiDiChessText(
                      cachedEntry.explanation ?? cachedEntry.explanationAr
                    )}
                  </p>
                  {motifFacts.length > 0 && (
                    <ul className="space-y-0.5 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      {motifFacts.slice(0, 3).map((fact, idx) => (
                        <li key={idx}>• {renderBiDiChessText(fact)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {coachError && (
                <p className="text-[11px] text-[#FECACA]">{coachError}</p>
              )}

              {analyzedMove && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isLoadingThisMove}
                    onClick={handleAskAiCoach}
                    className="px-3 py-2 rounded-lg bg-[var(--surface-1)] border border-[var(--accent-primary)]/45 text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isLoadingThisMove ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Bot className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isLoadingThisMove
                        ? t("coach.askingAi")
                        : cachedEntry
                          ? t("coach.explained")
                          : t("coach.askAi")}
                    </span>
                  </button>

                  {isImperfectMove && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        onStartRetry(analyzedMove);
                      }}
                      className="px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[#F59E0B]/40 text-xs font-semibold text-[#F59E0B] flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t("coach.retryMove")}</span>
                    </button>
                  )}

                  {hasBetterAlternative && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        if (onApplyAlternative) {
                          onApplyAlternative(analyzedMove);
                        } else if (analyzedMove.bestMoveUci) {
                          onApplyBestMove(analyzedMove.bestMoveUci);
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[#81B64C]/40 text-xs font-semibold text-[#A7E16C] flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3" />
                      <span>{t("coach.showBestMove")}</span>
                      <span dir="ltr" className="inline-block font-mono text-white">
                        ({analyzedMove.bestMoveSan})
                      </span>
                    </button>
                  )}

                  {analyzedMove.pvUci && analyzedMove.pvUci.length > 0 && (
                    <button
                      type="button"
                      disabled={isPlayingFollowUp}
                      onClick={() => {
                        setSheetOpen(false);
                        onShowFollowUp(analyzedMove);
                      }}
                      className="px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 disabled:opacity-45"
                    >
                      <FastForward className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>{t("coach.showSequence")}</span>
                    </button>
                  )}

                  {onShareMoveCard && (
                    <button
                      type="button"
                      data-testid="mobile-coach-share-btn"
                      onClick={() => {
                        setSheetOpen(false);
                        onShareMoveCard(analyzedMove);
                      }}
                      className="px-3 py-2 rounded-lg bg-[#26C2A3]/18 border border-[#26C2A3]/45 text-xs font-bold text-[#5EEAD4] flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t("shareCard.moveAction")}</span>
                    </button>
                  )}
                </div>
              )}

              {onUpdateCoachPrefs && (
                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <CoachPersonaSwitcher
                    selectedCoachId={persona.id}
                    coachUseGif={coachUseGif}
                    showCoachAvatar={showCoachAvatar}
                    onSelectCoach={(nextId) =>
                      onUpdateCoachPrefs({ selectedCoachId: nextId })
                    }
                    onToggleGif={(next) =>
                      onUpdateCoachPrefs({ coachUseGif: next })
                    }
                    onToggleAvatar={(next) =>
                      onUpdateCoachPrefs({ showCoachAvatar: next })
                    }
                  />

                  {review && onOpenReport && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        onOpenReport();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap"
                    >
                      {t("review.tab.report")}
                    </button>
                  )}
                </div>
              )}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
});
