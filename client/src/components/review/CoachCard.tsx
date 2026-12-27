import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Loader2,
  MoreHorizontal,
  Play,
  RotateCcw,
  Share2,
  Swords,
} from "lucide-react";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type AnalyzedMove,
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
import { renderBiDiChessText } from "@/lib/bidiText";
import { CoachAvatar } from "../coach/CoachAvatar";
import { CoachCountryFlag } from "../coach/CoachCountryFlag";
import { CoachPersonaSwitcher } from "../coach/CoachPersonaSwitcher";
import { MoveBadgeIcon } from "../MoveBadgeIcon";

export const coachClientCache = new Map<string, CoachExplainResponse>();

interface CoachCardProps {
  analyzedMove: AnalyzedMove | null;
  review: GameReviewResult | null;
  currentPly: number;
  canStepNext: boolean;
  isPlayingFollowUp: boolean;
  nextMistakeOrKeyPly: number | null;
  isBranchMode?: boolean;
  isBranchEvaluating?: boolean;
  branchStep?: {
    moveNumber: number;
    color: "w" | "b";
    san: string;
  } | null;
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
  onSelectPly: (ply: number) => void;
  onStepNext?: () => void;
  onApplyBestMove: (uci: string) => void;
  onApplyAlternative?: (move: AnalyzedMove) => void;
  onShowFollowUp: (move: AnalyzedMove) => void;
  onStartRetry: (move: AnalyzedMove) => void;
  onExitBranch?: () => void;
  onPlayFromHere?: () => void;
  onShareMoveCard?: (move: AnalyzedMove) => void;
}

export const CoachCard = memo(function CoachCard({
  analyzedMove,
  review,
  currentPly,
  canStepNext,
  isPlayingFollowUp,
  nextMistakeOrKeyPly,
  isBranchMode = false,
  isBranchEvaluating = false,
  branchStep = null,
  retryState = null,
  selectedCoachId = DEFAULT_COACH_ID,
  coachUseGif = true,
  showCoachAvatar = true,
  bottomColor = "w",
  onUpdateCoachPrefs,
  onSelectPly,
  onStepNext,
  onApplyBestMove,
  onApplyAlternative,
  onShowFollowUp,
  onStartRetry,
  onExitBranch,
  onPlayFromHere,
  onShareMoveCard,
}: CoachCardProps) {
  const { language, isRtl, t } = useLanguage();
  const persona = getCoachPersona(selectedCoachId);

  const activeCoachKey = analyzedMove
    ? `${analyzedMove.fenBefore}_${analyzedMove.san}_${language}_${persona.id}`
    : null;

  const [cachedEntry, setCachedEntry] = useState<CoachExplainResponse | null>(
    () => (activeCoachKey ? coachClientCache.get(activeCoachKey) ?? null : null)
  );
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [isSpeakingPulse, setIsSpeakingPulse] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCoachError(null);
    setToolsMenuOpen(false);
    if (activeCoachKey) {
      setCachedEntry(coachClientCache.get(activeCoachKey) ?? null);
    } else {
      setCachedEntry(null);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [activeCoachKey]);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setToolsMenuOpen(false);
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [toolsMenuOpen]);

  useEffect(() => {
    return () => {
      if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
    };
  }, []);

  const triggerSpeakPulse = () => {
    setIsSpeakingPulse(true);
    if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
    speakTimerRef.current = window.setTimeout(() => {
      setIsSpeakingPulse(false);
    }, 2600);
  };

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

  const bubblePointerClass = isRtl
    ? "w-2.5 h-2.5 rotate-45 bg-[#262522] border-t border-r border-white/15 absolute bottom-[40px] -right-[6px]"
    : "w-2.5 h-2.5 rotate-45 bg-[#262522] border-b border-l border-white/15 absolute bottom-[40px] -left-[6px]";
  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;

  const activeMovedColor: "w" | "b" | null =
    analyzedMove?.color ?? branchStep?.color ?? null;

  const renderCoachColumn = (
    classificationOverride?: AnalyzedMove["classification"] | null,
    thinkingOverride = false,
    speakingOverride = false
  ) => (
    <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5 self-end">
      {showCoachAvatar && (
        <CoachAvatar
          coachId={persona.id}
          classification={classificationOverride ?? analyzedMove?.classification ?? null}
          event={resolvedEvent}
          isThinking={thinkingOverride || isBranchEvaluating || isLoadingThisMove}
          speaking={speakingOverride || isPlayingFollowUp || isSpeakingPulse}
          useGif={coachUseGif}
          variant="bust"
          sizeClass="w-[88px] h-[54px]"
          bottomColor={bottomColor}
          movedPieceColor={activeMovedColor}
          triggerKey={
            isBranchMode
              ? `branch-${branchStep?.moveNumber ?? ""}-${branchStep?.color ?? ""}-${branchStep?.san ?? ""}-${bottomColor}`
              : `ply-${currentPly}-${analyzedMove?.uci ?? ""}-${resolvedEvent ?? ""}-${bottomColor}`
          }
          alt={persona.name[language]}
        />
      )}
      {onUpdateCoachPrefs ? (
        <CoachPersonaSwitcher
          selectedCoachId={persona.id}
          coachUseGif={coachUseGif}
          showCoachAvatar={showCoachAvatar}
          compact
          onSelectCoach={(nextId) =>
            onUpdateCoachPrefs({ selectedCoachId: nextId })
          }
          onToggleGif={(next) => onUpdateCoachPrefs({ coachUseGif: next })}
          onToggleAvatar={(next) =>
            onUpdateCoachPrefs({ showCoachAvatar: next })
          }
        />
      ) : (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)] whitespace-nowrap">
          <span
            dir="ltr"
            className="px-1 py-px rounded-[3px] text-[8.5px] font-mono font-extrabold text-white leading-none"
            style={{ backgroundColor: persona.titleBadgeBgColor }}
          >
            {persona.titleBadge}
          </span>
          <span>{persona.shortName[language]}</span>
          <CoachCountryFlag
            countryCode={persona.countryCode}
            label={persona.originLabel[language]}
            size="xs"
          />
        </span>
      )}
    </div>
  );

  if (isBranchEvaluating) {
    const thinkingQuip = getCoachPersonalityQuip({
      coachId: persona.id,
      language,
      event: "waiting_analysis",
    });

    return (
      <div className="flex items-end gap-2.5 sm:gap-3" data-testid="coach-thinking-card">
        {renderCoachColumn(null, true, false)}

        <div className="flex-1 min-w-0 bg-[#262522] border border-white/12 rounded-2xl relative p-3.5 space-y-2 shadow-[var(--shadow-card)]">
          {showCoachAvatar && <span aria-hidden="true" className={bubblePointerClass} />}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-[#26C2A3] shrink-0" />
              {branchStep && (
                <span
                  dir="ltr"
                  className="font-mono text-xs font-bold text-white px-2 py-0.5 rounded bg-white/10 shrink-0"
                >
                  {branchStep.moveNumber}
                  {branchStep.color === "w" ? "." : "..."} {branchStep.san}
                </span>
              )}
              <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                {thinkingQuip || t("coach.thinking")}
              </span>
            </div>
            <div className="h-5 w-12 rounded bg-white/10 animate-pulse shrink-0" />
          </div>

          <div className="space-y-2 pt-0.5" aria-hidden="true">
            <div className="h-2.5 w-full rounded bg-white/10 animate-pulse" />
            <div className="h-2.5 w-3/4 rounded bg-white/10 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!analyzedMove) {
    const welcomeQuip = getCoachPersonalityQuip({
      coachId: persona.id,
      language,
      event: null,
      isWelcome: true,
    });

    return (
      <div className="flex items-end gap-2.5 sm:gap-3" data-testid="coach-welcome-card">
        {renderCoachColumn(null, false, false)}

        <div className="flex-1 min-w-0 bg-[#262522] border border-white/15 rounded-2xl relative p-3.5 flex items-center justify-between gap-2.5 shadow-[var(--shadow-card)]">
          {showCoachAvatar && <span aria-hidden="true" className={bubblePointerClass} />}
          <div className="space-y-1 min-w-0">
            {persona.hasAvatarPack && welcomeQuip && !isBranchMode && (
              <p className="text-xs font-bold text-white leading-snug">
                {welcomeQuip}
              </p>
            )}
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isBranchMode
                ? t("coach.emptyBranch")
                : review
                  ? getLocalizedCoachVerdict(review, language) ||
                    t("coach.emptyReview")
                  : t("coach.emptyStart")}
            </p>
          </div>
          {isBranchMode && onExitBranch ? (
            <button
              type="button"
              onClick={onExitBranch}
              className="btn-chess-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
            >
              {t("coach.exitSandbox")}
            </button>
          ) : (
            review &&
            canStepNext && (
              <button
                type="button"
                onClick={() => onSelectPly(1)}
                className="btn-chess-primary px-3 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>{t("coach.beginBtn")}</span>
                <ForwardChevron className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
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
      triggerSpeakPulse();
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
        triggerSpeakPulse();
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setCoachError(err instanceof Error ? err.message : t("coach.errConnect"));
    } finally {
      setLoadingKey((prev) => (prev === activeCoachKey ? null : prev));
    }
  };

  const meta = CLASSIFICATION_META[analyzedMove.classification];
  const clsLabel = getClassificationLabel(analyzedMove.classification, language);
  const localizedOpeningName =
    review?.opening
      ? getLocalizedOpeningName(review.opening, language) ?? undefined
      : undefined;
  const localizedTag =
    getLocalizedTacticalTag(analyzedMove, language) ??
    analyzedMove.tacticalTagAr;
  const localizedExplanation = getLocalizedMoveExplanation(
    analyzedMove,
    language,
    localizedOpeningName
  );
  const personalityQuip = getCoachPersonalityQuip({
    coachId: persona.id,
    language,
    event: resolvedEvent,
    classification: analyzedMove.classification,
  });

  const hasBetterAlternative = Boolean(
    analyzedMove.bestMoveSan &&
      analyzedMove.bestMoveSan !== analyzedMove.san &&
      analyzedMove.bestMoveUci
  );

  const handleShowBestMoveInline = () => {
    triggerSpeakPulse();
    if (onApplyAlternative) {
      onApplyAlternative(analyzedMove);
    } else if (analyzedMove.bestMoveUci) {
      onApplyBestMove(analyzedMove.bestMoveUci);
    }
  };

  const motifFacts = cachedEntry
    ? cachedEntry.motifs.facts ?? cachedEntry.motifs.factsAr
    : [];

  return (
    <div
      className="space-y-2"
      data-testid="coach-card"
      data-coach-id={persona.id}
      data-coach-event={resolvedEvent || analyzedMove.classification}
    >
      <div className="flex items-end gap-2">
        {renderCoachColumn()}

        <div className="flex-1 min-w-0 bg-[#262522] border border-white/15 rounded-2xl relative p-2.5 space-y-2 shadow-[var(--shadow-card)]">
          {showCoachAvatar && <span aria-hidden="true" className={bubblePointerClass} />}

          {/* Chess.com-style Move Verdict Header */}
          <div
            className="rounded-xl px-2.5 py-2 border space-y-1.5"
            style={{
              backgroundColor: meta.bg,
              borderColor: meta.border,
            }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <MoveBadgeIcon
                  classification={analyzedMove.classification}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span
                      className="font-mono text-[13px] font-extrabold text-white whitespace-nowrap"
                      dir="ltr"
                    >
                      {analyzedMove.moveNumber}
                      {analyzedMove.color === "w" ? "." : "..."} {analyzedMove.san}
                    </span>
                    <span
                      className="text-[11px] font-bold whitespace-nowrap"
                      style={{ color: meta.color }}
                    >
                      {t("coach.movePrefix", { label: clsLabel })}{" "}
                      <span dir="ltr" className="font-mono">
                        {meta.symbol}
                      </span>
                    </span>
                  </div>
                  {localizedTag && (
                    <div className="text-[10.5px] text-[var(--text-secondary)]/85 mt-0.5 leading-snug">
                      {localizedTag}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {analyzedMove.deepened && (
                  <span className="text-[10px] font-mono tabular-nums text-[var(--accent-primary)] whitespace-nowrap">
                    {t("coach.deepShort")}
                  </span>
                )}
                <span
                  dir="ltr"
                  className="inline-block font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded-md bg-[#1B1A17] text-white border border-white/10"
                >
                  {formatEvalDisplay(analyzedMove.evalAfter)}
                </span>
              </div>
            </div>

            {(isImperfectMove || hasBetterAlternative) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {isImperfectMove && (
                  <button
                    type="button"
                    onClick={() => onStartRetry(analyzedMove)}
                    className="btn-chess-secondary px-2 py-1 text-[10.5px] font-semibold text-[#F59E0B] border border-[#F59E0B]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t("coach.retryMove")}</span>
                  </button>
                )}

                {hasBetterAlternative && (
                  <button
                    type="button"
                    onClick={handleShowBestMoveInline}
                    className="btn-chess-secondary px-2 py-1 text-[10.5px] font-semibold text-[#81B64C] border border-[#81B64C]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-2.5 h-2.5" />
                    <span>{t("coach.showBestMove")}</span>
                    <span dir="ltr" className="font-mono font-bold text-white">
                      ({analyzedMove.bestMoveSan})
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Personality Reaction + Engine-Grounded Body */}
          <div className="space-y-1.5">
            {personalityQuip && (
              <p
                data-testid="coach-personality-quip"
                className="text-xs font-bold leading-snug px-0.5"
                style={{ color: persona.hasAvatarPack ? "#E5F7F3" : "#F3F4F6" }}
              >
                “{personalityQuip}”
              </p>
            )}
            <p className="text-xs leading-relaxed text-[var(--text-secondary)] px-0.5">
              {renderBiDiChessText(localizedExplanation)}
            </p>

            {/* On-demand Hybrid AI Coach Explanation */}
            {cachedEntry && (
              <div className="rounded-lg bg-[var(--surface-1)]/85 border border-[var(--accent-primary)]/35 p-2.5 space-y-1.5">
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
          </div>
        </div>
      </div>

      {/* Full-Width Coach Action Bar */}
      <div className="flex items-start justify-between gap-1.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          <button
            type="button"
            disabled={isLoadingThisMove}
            onClick={handleAskAiCoach}
            className="px-2.5 py-1.5 rounded-lg bg-[#21201D] hover:bg-white/[0.06] disabled:opacity-50 text-[11px] font-semibold text-[var(--accent-primary)] border border-[var(--accent-primary)]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {isLoadingThisMove ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Bot className="w-3 h-3" />
            )}
            <span>
              {isLoadingThisMove
                ? t("coach.askingAi")
                : cachedEntry
                  ? t("coach.explained")
                  : t("coach.askAi")}
            </span>
          </button>

          {analyzedMove.pvUci && analyzedMove.pvUci.length > 0 && (
            <button
              type="button"
              disabled={isPlayingFollowUp}
              onClick={() => {
                triggerSpeakPulse();
                onShowFollowUp(analyzedMove);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#21201D] hover:bg-white/[0.06] disabled:opacity-45 text-[11px] font-semibold text-[var(--text-secondary)] border border-white/[0.08] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <FastForward className="w-3 h-3 text-[var(--accent-primary)]" />
              <span>{t("coach.showSequence")}</span>
            </button>
          )}

          {nextMistakeOrKeyPly && !isBranchMode && (
            <button
              type="button"
              onClick={() => onSelectPly(nextMistakeOrKeyPly)}
              className="px-2.5 py-1.5 rounded-lg bg-[#21201D] hover:bg-white/[0.06] text-[11px] font-semibold text-[var(--accent-primary)] border border-[var(--accent-primary)]/30 whitespace-nowrap shrink-0"
            >
              {t("coach.criticalMoment")}
            </button>
          )}

          {onPlayFromHere && (
            <button
              type="button"
              data-testid="coach-card-play-bot-btn"
              onClick={onPlayFromHere}
              className="px-2.5 py-1.5 rounded-lg bg-[#21201D] hover:bg-white/[0.06] text-[11px] font-semibold text-[#A7E16C] border border-[#81B64C]/35 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Swords className="w-3 h-3" />
              <span>{t("playBot.launchFromHere")}</span>
            </button>
          )}

          {onShareMoveCard &&
            (analyzedMove.classification === "brilliant" ||
              analyzedMove.classification === "great" ||
              analyzedMove.san.includes("#")) && (
              <button
                type="button"
                data-testid="coach-card-share-btn"
                onClick={() => onShareMoveCard(analyzedMove)}
                className="px-2.5 py-1.5 rounded-lg bg-[#26C2A3]/15 hover:bg-[#26C2A3]/25 text-[11px] font-bold text-[#5EEAD4] border border-[#26C2A3]/45 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Share2 className="w-3 h-3 shrink-0" />
                <span>{t("shareCard.moveAction")}</span>
              </button>
            )}

          {isBranchMode && (
            <span className="px-2 py-0.5 rounded bg-[#81B64C]/15 border border-[#81B64C]/35 text-[10px] font-semibold text-[#A7E16C]">
              {t("coach.branchTag")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onShareMoveCard && (
            <div className="relative" ref={toolsMenuRef}>
              <button
                type="button"
                onClick={() => setToolsMenuOpen((v) => !v)}
                aria-label={t("shareCard.moreTools")}
                title={t("shareCard.moreTools")}
                aria-expanded={toolsMenuOpen}
                data-testid="coach-card-more-btn"
                className="w-7 h-7 rounded-lg bg-[#21201D] hover:bg-white/[0.08] border border-white/[0.08] text-[var(--text-muted)] hover:text-white flex items-center justify-center transition-colors"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {toolsMenuOpen && (
                <div
                  role="menu"
                  className={`absolute bottom-full mb-1.5 z-40 min-w-[164px] rounded-xl bg-[#1B1A17] border border-white/15 shadow-xl p-1 ${
                    isRtl ? "left-0" : "right-0"
                  }`}
                >
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="coach-card-menu-share-btn"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      onShareMoveCard(analyzedMove);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-white/[0.07] text-xs font-semibold text-[#5EEAD4] flex items-center gap-2 whitespace-nowrap text-start"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t("shareCard.moveAction")}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {canStepNext && onStepNext && (
            <button
              type="button"
              onClick={() => onStepNext()}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
            >
              {t("coach.nextBtn")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
