import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  ExternalLink,
  Filter,
  KeyRound,
  Loader2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Swords,
  Target,
  Trash2,
} from "lucide-react";
import { Chess } from "chess.js";
import { nanoid } from "nanoid";
import type {
  CoachChatCitation,
  CoachChatMessage,
  CoachChatSession,
  CoachCourseFilter,
  CoachErrorCode,
  CoachPlayerProfile,
  CoachSampleGame,
} from "@shared/chess";
import {
  DEFAULT_COACH_ID,
  getCoachPersona,
  type CoachPersonaId,
} from "@shared/coachPersonas";
import { CoachAvatar } from "./CoachAvatar";
import { CoachCountryFlag } from "./CoachCountryFlag";
import { CoachPersonaSwitcher } from "./CoachPersonaSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  buildCoachRequestHeaders,
  dedupeConsecutiveUserMessages,
} from "@/lib/cloudSync";
import type { TranslationKey } from "@/lib/i18n";
import type { BoardThemeKey, PieceStyleKey } from "@/lib/preferences";
import { ChessBoard } from "../ChessBoard";
import {
  findCitedSampleGames,
  formatCpAsPawns,
  resolveSampleBlunderPreview,
  splitBidiChessSegments,
  stripFollowUpMarkerForDisplay,
} from "./coachMarkdownUtils";
import {
  CoachWidgetRenderer,
  WidgetStreamingSkeleton,
} from "./CoachWidgets";
import {
  getMatchingSlashCommands,
  mergeLocalAndSessionChecklists,
  parseMessageWithWidgets,
  readLocalCoachChecklists,
  sanitizeChecklistMap,
  saveLocalCoachChecklists,
  stripPendingWidgetFencesForSave,
  type SlashCommandDef,
} from "./coachWidgetUtils";

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtorLike = new () => SpeechRecognitionInstanceLike;

interface AiCoachChatProps {
  profile: CoachPlayerProfile;
  chatSession: CoachChatSession;
  themeKey?: BoardThemeKey;
  pieceStyle?: PieceStyleKey;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onUpdateChat: (session: CoachChatSession) => void;
  onRequestReanalyze: () => void;
  onAnalyzeSampleGame: (game: CoachSampleGame) => void;
  onPracticeSampleGame?: (game: CoachSampleGame) => void;
  onPlaySampleGameVsBot?: (game: CoachSampleGame) => void;
  onOpenLearn: () => void;
  onOpenSettings?: () => void;
}

function renderBidiText(text: string): React.ReactNode {
  const segments = splitBidiChessSegments(text);
  if (segments.length === 0) return text;
  if (segments.length === 1 && !segments[0].ltr) return text;
  return segments.map((seg, idx) =>
    seg.ltr ? (
      <bdi
        key={idx}
        dir="ltr"
        style={{ direction: "ltr", unicodeBidi: "isolate-override" }}
        className="inline-block font-mono text-[0.94em] text-[#E5E7EB]"
      >
        {seg.text}
      </bdi>
    ) : (
      <React.Fragment key={idx}>{seg.text}</React.Fragment>
    )
  );
}

function renderBidiChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string") {
      return renderBidiText(child);
    }
    return child;
  });
}

const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
      {renderBidiChildren(children)}
    </p>
  ),
  h1: ({ children }) => (
    <h3 className="text-sm sm:text-[15px] font-bold text-white pt-1.5">
      {renderBidiChildren(children)}
    </h3>
  ),
  h2: ({ children }) => (
    <h4 className="text-xs sm:text-sm font-bold text-white pt-1.5">
      {renderBidiChildren(children)}
    </h4>
  ),
  h3: ({ children }) => (
    <h5 className="text-xs sm:text-[13px] font-bold text-white pt-1">
      {renderBidiChildren(children)}
    </h5>
  ),
  ul: ({ children }) => (
    <ul className="space-y-2 ps-5 my-2 list-disc text-xs sm:text-[13px] text-[var(--text-secondary)]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="space-y-2 ps-5 my-2 list-decimal text-xs sm:text-[13px] text-[var(--text-secondary)]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="leading-relaxed">{renderBidiChildren(children)}</li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-white">
      {renderBidiChildren(children)}
    </strong>
  ),
  em: ({ children }) => (
    <em className="italic text-[#E2E8F0]">{renderBidiChildren(children)}</em>
  ),
  hr: () => <hr className="my-3 border-t border-[var(--border-strong)]/60" />,
  blockquote: ({ children }) => (
    <blockquote className="border-s-2 border-[#81B64C]/60 ps-3 my-2 text-xs text-[var(--text-muted)] italic">
      {renderBidiChildren(children)}
    </blockquote>
  ),
  del: ({ children }) => (
    <del className="line-through opacity-80">{renderBidiChildren(children)}</del>
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className && className.includes("language-"));
    if (isBlock) {
      return (
        <pre
          dir="ltr"
          style={{ direction: "ltr", unicodeBidi: "isolate" }}
          className="my-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)] p-2.5 overflow-x-auto font-mono text-[11px] text-[#A7E16C]"
        >
          <code>{children}</code>
        </pre>
      );
    }
    return (
      <code
        dir="ltr"
        style={{ direction: "ltr", unicodeBidi: "isolate-override" }}
        className="inline-block px-1.5 py-0.5 rounded bg-[var(--surface-1)] border border-[var(--border-subtle)] font-mono text-[11px] text-[#A7E16C]"
      >
        {children}
      </code>
    );
  },
  a: ({ href, children }) => {
    const safeHref =
      typeof href === "string" && /^https?:\/\//i.test(href) ? href : undefined;
    if (!safeHref) return <span>{children}</span>;
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#A7E16C] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5 break-words"
      >
        <span>{renderBidiChildren(children)}</span>
      </a>
    );
  },
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
      <table className="w-full text-start text-xs border-collapse">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="bg-[var(--surface-1)] px-2.5 py-1.5 text-start font-bold text-white border-b border-[var(--border-subtle)]">
      {renderBidiChildren(children)}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-2.5 py-1.5 text-[var(--text-secondary)] border-b border-[var(--border-subtle)]/50">
      {renderBidiChildren(children)}
    </td>
  ),
};

function CoachMessageBody({
  text,
  streaming = false,
  checklistStates,
  onToggleChecklistItem,
  onTrainOpening,
}: {
  text: string;
  streaming?: boolean;
  checklistStates: Record<string, boolean>;
  onToggleChecklistItem?: (key: string, nextChecked: boolean) => void;
  onTrainOpening?: (eco: string, openingName: string) => void;
}) {
  const segments = useMemo(
    () => parseMessageWithWidgets(text, streaming),
    [text, streaming]
  );

  const hasPending = segments.some((s) => s.kind === "widget_pending");

  return (
    <div className="space-y-2.5 coach-markdown-body">
      {segments.map((seg, idx) => {
        if (seg.kind === "widget") {
          return (
            <CoachWidgetRenderer
              key={seg.rawKey}
              widget={seg.widget}
              checklistStates={checklistStates}
              onToggleChecklistItem={onToggleChecklistItem}
              onTrainOpening={onTrainOpening}
            />
          );
        }
        if (seg.kind === "widget_pending") {
          return <WidgetStreamingSkeleton key={`pending-${idx}`} />;
        }
        return (
          <ReactMarkdown
            key={`md-${idx}`}
            remarkPlugins={[remarkGfm]}
            components={MARKDOWN_COMPONENTS}
          >
            {seg.text}
          </ReactMarkdown>
        );
      })}
      {streaming && !hasPending && (
        <span
          data-testid="coach-streaming-cursor"
          aria-hidden="true"
          className="inline-block w-1.5 h-4 align-middle bg-[#A7E16C] animate-pulse rounded-xs"
        />
      )}
    </div>
  );
}

function CitedSampleGameCard({
  game,
  themeKey = "tournament_green",
  pieceStyle = "neo",
  onAnalyzeSampleGame,
  onPracticeSampleGame,
  onPlaySampleGameVsBot,
}: {
  game: CoachSampleGame;
  themeKey?: BoardThemeKey;
  pieceStyle?: PieceStyleKey;
  onAnalyzeSampleGame: (game: CoachSampleGame) => void;
  onPracticeSampleGame?: (game: CoachSampleGame) => void;
  onPlaySampleGameVsBot?: (game: CoachSampleGame) => void;
}) {
  const { t } = useLanguage();
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewInfo = useMemo(() => resolveSampleBlunderPreview(game), [game]);
  const [previewFen, setPreviewFen] = useState<string | null>(null);
  const [previewLastMove, setPreviewLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [previewFeedback, setPreviewFeedback] = useState<{
    kind: "warning" | "ok";
    text: string;
  } | null>(null);

  const activePreviewFen = previewFen ?? previewInfo?.fenBefore ?? null;

  const handleTogglePreview = () => {
    setPreviewOpen((prev) => {
      const next = !prev;
      if (next && previewInfo) {
        setPreviewFen(previewInfo.fenBefore);
        setPreviewLastMove(null);
        setPreviewFeedback(null);
      }
      return next;
    });
  };

  const handleResetPreview = () => {
    if (!previewInfo) return;
    setPreviewFen(previewInfo.fenBefore);
    setPreviewLastMove(null);
    setPreviewFeedback(null);
  };

  const handlePreviewMoveAttempt = (
    from: string,
    to: string,
    promotion?: string
  ): boolean => {
    if (!activePreviewFen || !previewInfo) return false;
    try {
      const chess = new Chess(activePreviewFen);
      const played = chess.move({
        from,
        to,
        promotion: promotion || "q",
      });
      if (!played) return false;

      if (
        activePreviewFen === previewInfo.fenBefore &&
        played.san === previewInfo.playedSan
      ) {
        setPreviewLastMove({ from: played.from, to: played.to });
        setPreviewFeedback({
          kind: "warning",
          text: t("coach2.cited.playedBlunderWarning", {
            move: game.worstBlunderMove,
          }),
        });
        return false;
      }

      setPreviewFen(chess.fen());
      setPreviewLastMove({ from: played.from, to: played.to });
      setPreviewFeedback({
        kind: "ok",
        text: t("coach2.cited.playedAlternativeNote", { move: played.san }),
      });
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div
      data-testid={`coach-cited-card-${game.id}`}
      className="rounded-lg bg-[var(--surface-1)]/90 border border-[var(--border-subtle)] p-2.5 space-y-2"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div
            dir="ltr"
            className="flex items-center gap-1.5 text-xs font-semibold text-white min-w-0"
          >
            <span className="font-mono text-[#A7E16C] shrink-0">
              {game.eco}
            </span>
            <span className="truncate">{game.openingName}</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 min-w-0">
            <span
              dir="ltr"
              className="inline-block font-mono text-[#FCA5A5] shrink-0"
            >
              {game.worstBlunderMove}
            </span>
            <span
              dir="ltr"
              className="inline-block font-mono tabular-nums shrink-0"
            >
              (-{formatCpAsPawns(game.worstCpLoss)})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {previewInfo && (
            <button
              type="button"
              onClick={handleTogglePreview}
              aria-expanded={previewOpen}
              data-testid={`coach-cited-preview-toggle-${game.id}`}
              className={`px-2.5 py-1.5 rounded border text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-colors ${
                previewOpen
                  ? "bg-[#81B64C]/20 border-[#81B64C]/50 text-[#A7E16C]"
                  : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>{t("coach2.cited.previewToggle")}</span>
            </button>
          )}

          {onPracticeSampleGame && (
            <button
              type="button"
              onClick={() => onPracticeSampleGame(game)}
              data-testid={`coach-cited-practice-${game.id}`}
              className="px-2.5 py-1.5 rounded bg-[#81B64C] hover:brightness-105 text-xs font-bold text-[#141711] whitespace-nowrap inline-flex items-center gap-1"
            >
              <Target className="w-3.5 h-3.5 shrink-0" />
              <span>{t("coach2.cited.practicePosition")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAnalyzeSampleGame(game)}
            data-testid={`coach-cited-analyze-${game.id}`}
            className="px-2.5 py-1.5 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-xs font-semibold text-white whitespace-nowrap inline-flex items-center gap-1"
          >
            <Play className="w-3 h-3 fill-current shrink-0 text-[#A7E16C]" />
            <span>{t("coach2.summary.analyzeOnBoard")}</span>
          </button>

          {onPlaySampleGameVsBot && (
            <button
              type="button"
              onClick={() => onPlaySampleGameVsBot(game)}
              data-testid={`coach-cited-bot-${game.id}`}
              className="px-2.5 py-1.5 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[#81B64C]/40 text-xs font-semibold text-[#A7E16C] whitespace-nowrap inline-flex items-center gap-1"
            >
              <Swords className="w-3.5 h-3.5 shrink-0" />
              <span>{t("playBot.launchShort")}</span>
            </button>
          )}

          {game.url && (
            <a
              href={game.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("coach2.summary.viewExternal")}
              title={t("coach2.summary.viewExternal")}
              className="p-1.5 rounded bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {previewOpen && previewInfo && activePreviewFen && (
        <div
          data-testid={`coach-cited-preview-${game.id}`}
          className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center sm:items-start gap-3"
        >
          <div className="w-[176px] sm:w-[196px] shrink-0">
            <ChessBoard
              fen={activePreviewFen}
              orientation={previewInfo.orientation}
              themeKey={themeKey}
              pieceStyle={pieceStyle}
              lastMove={previewLastMove}
              showCoordinates={false}
              animationsEnabled={true}
              onMoveAttempt={handlePreviewMoveAttempt}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2 w-full">
            <p
              className={`text-xs leading-relaxed ${
                previewFeedback?.kind === "warning"
                  ? "text-[#FCA5A5] font-medium"
                  : previewFeedback?.kind === "ok"
                    ? "text-[#A7E16C] font-medium"
                    : "text-[var(--text-secondary)]"
              }`}
            >
              {previewFeedback
                ? previewFeedback.text
                : t("coach2.cited.tryBetterMoveHint", {
                    move: game.worstBlunderMove,
                  })}
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              {(previewFen !== previewInfo.fenBefore || previewFeedback) && (
                <button
                  type="button"
                  onClick={handleResetPreview}
                  data-testid={`coach-cited-preview-reset-${game.id}`}
                  className="px-2.5 py-1.5 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>{t("coach2.cited.resetPreview")}</span>
                </button>
              )}

              {onPracticeSampleGame && (
                <button
                  type="button"
                  onClick={() => onPracticeSampleGame(game)}
                  className="px-2.5 py-1.5 rounded bg-[#81B64C]/20 hover:bg-[#81B64C]/30 border border-[#81B64C]/40 text-xs font-semibold text-[#A7E16C] inline-flex items-center gap-1"
                >
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>{t("coach2.cited.practicePosition")}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AiCoachChat({
  profile,
  chatSession,
  themeKey = "tournament_green",
  pieceStyle = "neo",
  selectedCoachId = DEFAULT_COACH_ID,
  coachUseGif = true,
  showCoachAvatar = true,
  onUpdateCoachPrefs,
  onUpdateChat,
  onRequestReanalyze,
  onAnalyzeSampleGame,
  onPracticeSampleGame,
  onPlaySampleGameVsBot,
  onOpenLearn,
  onOpenSettings,
}: AiCoachChatProps) {
  const { language, t } = useLanguage();
  const activePersona = getCoachPersona(selectedCoachId);
  const [summaryExpanded, setSummaryExpanded] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );
  const [worstGamesExpanded, setWorstGamesExpanded] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [courseFilters, setCourseFilters] = useState<CoachCourseFilter>({
    language: "any",
    platform: "any",
    budget: "any",
  });
  const [inputText, setInputText] = useState("");
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [slashActiveIdx, setSlashActiveIdx] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [streamStage, setStreamStage] = useState<
    "reading_profile" | "designing_reply" | null
  >(null);
  const [streamingReply, setStreamingReply] = useState<{
    id: string;
    text: string;
  } | null>(null);
  const [checklistStates, setChecklistStates] = useState<Record<string, boolean>>(
    () =>
      mergeLocalAndSessionChecklists(
        readLocalCoachChecklists(),
        chatSession.checklistStates
      )
  );
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatErrorCode, setChatErrorCode] = useState<CoachErrorCode | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);
  const latestAssistantMsgRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const hadStreamingRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const chatAbortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const requestEpochRef = useRef(0);
  const isSendingRef = useRef(false);
  const streamTargetRef = useRef("");
  const streamDisplayedLenRef = useRef(0);
  const streamIdRef = useRef<string | null>(null);
  const streamRafRef = useRef<number | null>(null);
  const streamStageTimerRef = useRef<number | null>(null);
  const activeNextMessagesRef = useRef<CoachChatMessage[]>([]);
  const checklistStatesRef = useRef<Record<string, boolean>>(checklistStates);

  const SpeechRecognitionCtor = useMemo<SpeechRecognitionCtorLike | null>(() => {
    if (typeof window === "undefined") return null;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtorLike;
      webkitSpeechRecognition?: SpeechRecognitionCtorLike;
    };
    return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
  }, []);

  const dedupedMessages = useMemo(
    () => dedupeConsecutiveUserMessages(chatSession.messages),
    [chatSession.messages]
  );

  const latestAssistantFollowUps = useMemo(() => {
    for (let i = dedupedMessages.length - 1; i >= 0; i--) {
      const m = dedupedMessages[i];
      if (m.role === "assistant") {
        return Array.isArray(m.followUps) ? m.followUps.slice(0, 3) : [];
      }
    }
    return [];
  }, [dedupedMessages]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (e: MediaQueryListEvent) => {
      setSummaryExpanded(e.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [inputText]);

  useEffect(() => {
    checklistStatesRef.current = checklistStates;
  }, [checklistStates]);

  useEffect(() => {
    if (!chatSession.checklistStates) return;
    setChecklistStates((prev) => {
      const merged = mergeLocalAndSessionChecklists(
        prev,
        chatSession.checklistStates
      );
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(merged);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => prev[k] === merged[k])
      ) {
        return prev;
      }
      saveLocalCoachChecklists(merged);
      return merged;
    });
  }, [chatSession.checklistStates]);

  const matchingSlashCommands = useMemo(
    () => (isSending || slashDismissed ? [] : getMatchingSlashCommands(inputText)),
    [inputText, isSending, slashDismissed]
  );

  useEffect(() => {
    setSlashActiveIdx(0);
  }, [inputText]);

  const cancelTypewriter = () => {
    if (streamRafRef.current !== null) {
      window.cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
    }
    if (streamStageTimerRef.current !== null) {
      window.clearTimeout(streamStageTimerRef.current);
      streamStageTimerRef.current = null;
    }
  };

  const ensureTypewriterRunning = (epoch: number) => {
    if (streamRafRef.current !== null) return;
    const step = () => {
      if (epoch !== requestEpochRef.current) {
        streamRafRef.current = null;
        return;
      }
      const target = streamTargetRef.current;
      const cur = streamDisplayedLenRef.current;
      const backlog = target.length - cur;
      if (backlog > 0) {
        // Reveal ~3–6 chars/frame smoothly; move faster through hidden widget JSON fences
        const tailBefore = target.slice(Math.max(0, cur - 18), cur + 32).toLowerCase();
        const openFenceIdx = target.lastIndexOf("```mirqab-widget", cur);
        const closeFenceIdx =
          openFenceIdx !== -1 ? target.indexOf("```", openFenceIdx + 16) : -1;
        const insideWidgetFence =
          openFenceIdx !== -1 && (closeFenceIdx === -1 || cur < closeFenceIdx + 3);
        const stepSize = insideWidgetFence
          ? Math.min(backlog, 32)
          : tailBefore.includes("```mirqab-widget")
            ? Math.min(backlog, 16)
            : backlog > 180
              ? Math.min(backlog, 14)
              : backlog > 80
                ? 6
                : Math.min(backlog, 4);
        const nextLen = cur + stepSize;
        streamDisplayedLenRef.current = nextLen;
        if (streamIdRef.current) {
          setStreamingReply({
            id: streamIdRef.current,
            text: target.slice(0, nextLen),
          });
        }
        streamRafRef.current = window.requestAnimationFrame(step);
      } else {
        streamRafRef.current = null;
      }
    };
    streamRafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    if (dedupedMessages.length !== chatSession.messages.length) {
      onUpdateChat({
        id: "default",
        messages: dedupedMessages,
        checklistStates: checklistStatesRef.current,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [dedupedMessages, chatSession.messages.length, onUpdateChat]);

  const handleMessagesScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    isNearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
  };

  useEffect(() => {
    const prevCount = prevMsgCountRef.current;
    const nextCount = dedupedMessages.length;
    const streamingNow = Boolean(streamingReply);
    const streamingJustStarted = streamingNow && !hadStreamingRef.current;
    hadStreamingRef.current = streamingNow;
    prevMsgCountRef.current = nextCount;

    const container = messagesScrollRef.current;
    if (!container) return;

    // During active streaming, ONLY follow the stream when already within 80px of bottom
    if (streamingNow && !streamingJustStarted) {
      if (isNearBottomRef.current) {
        container.scrollTop = container.scrollHeight;
      }
      return;
    }

    if (streamingJustStarted) {
      if (isNearBottomRef.current) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
      return;
    }

    if (nextCount > prevCount) {
      const lastMsg = dedupedMessages[nextCount - 1];
      if (lastMsg?.role === "user") {
        isNearBottomRef.current = true;
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
        return;
      }
      if (isNearBottomRef.current) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
      return;
    }

    if (chatError && isNearBottomRef.current) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [dedupedMessages, streamingReply, chatError]);

  useEffect(() => {
    return () => {
      requestEpochRef.current += 1;
      isSendingRef.current = false;
      cancelTypewriter();
      chatAbortRef.current?.abort();
      try {
        recognitionRef.current?.abort?.();
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const handleToggleVoiceInput = () => {
    if (!SpeechRecognitionCtor || isSending) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
      }
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang =
        language === "ar" ? "ar-SA" : language === "fr" ? "fr-FR" : "en-US";
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const transcript = ev.results[i]?.[0]?.transcript?.trim();
          if (transcript) parts.push(transcript);
        }
        const spoken = parts.join(" ").trim();
        if (spoken) {
          setInputText((prev) =>
            prev.trim() ? `${prev.trim()} ${spoken}` : spoken
          );
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  const handleToggleChecklistItem = (key: string, nextChecked: boolean) => {
    const next = sanitizeChecklistMap({
      ...checklistStatesRef.current,
      [key]: nextChecked,
    });
    checklistStatesRef.current = next;
    setChecklistStates(next);
    saveLocalCoachChecklists(next);
    onUpdateChat({
      id: "default",
      messages: dedupedMessages,
      checklistStates: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleStopStreaming = () => {
    if (!isSending && !isSendingRef.current) return;
    requestEpochRef.current += 1;
    cancelTypewriter();
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;

    const displayed = streamTargetRef.current.slice(
      0,
      streamDisplayedLenRef.current
    );
    const partialText = stripPendingWidgetFencesForSave(
      displayed || streamingReply?.text || ""
    );

    isSendingRef.current = false;
    setIsSending(false);
    setStreamStage(null);
    setStreamingReply(null);
    streamTargetRef.current = "";
    streamDisplayedLenRef.current = 0;
    streamIdRef.current = null;

    if (partialText) {
      const assistantMsg: CoachChatMessage = {
        id: nanoid(8),
        role: "assistant",
        text: partialText,
        createdAt: new Date().toISOString(),
      };
      onUpdateChat({
        id: "default",
        messages: [...activeNextMessagesRef.current, assistantMsg],
        checklistStates: checklistStatesRef.current,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const sendMessage = async (
    rawMessage: string,
    options?: { isRetry?: boolean; overrideFilters?: CoachCourseFilter }
  ) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || isSending || isSendingRef.current) return;

    isSendingRef.current = true;
    isNearBottomRef.current = true;
    cancelTypewriter();
    streamTargetRef.current = "";
    streamDisplayedLenRef.current = 0;
    streamIdRef.current = null;
    setChatError(null);
    setChatErrorCode(null);
    setLastFailedPrompt(null);
    setStreamingReply(null);
    setStreamStage("reading_profile");
    setSlashDismissed(false);

    const priorMessages = dedupedMessages;
    const now = new Date().toISOString();
    const lastExistingMsg = priorMessages[priorMessages.length - 1];
    const isDuplicatePendingUserMsg = Boolean(
      lastExistingMsg &&
        lastExistingMsg.role === "user" &&
        lastExistingMsg.text.trim() === trimmed
    );

    let nextMessages = priorMessages;
    if (!options?.isRetry && !isDuplicatePendingUserMsg) {
      const userMsg: CoachChatMessage = {
        id: nanoid(8),
        role: "user",
        text: trimmed,
        createdAt: now,
      };
      nextMessages = [...priorMessages, userMsg];
      onUpdateChat({
        id: "default",
        messages: nextMessages,
        checklistStates: checklistStatesRef.current,
        updatedAt: now,
      });
      setInputText("");
    }
    activeNextMessagesRef.current = nextMessages;

    // Do not include the pending trailing user turn in `history`; server appends `message`.
    const historyForRequest =
      nextMessages.length > 0 &&
      nextMessages[nextMessages.length - 1]?.role === "user" &&
      nextMessages[nextMessages.length - 1]?.text.trim() === trimmed
        ? nextMessages.slice(0, -1)
        : nextMessages;

    setIsSending(true);
    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;
    const myEpoch = ++requestEpochRef.current;

    streamStageTimerRef.current = window.setTimeout(() => {
      if (
        myEpoch === requestEpochRef.current &&
        streamTargetRef.current.length === 0
      ) {
        setStreamStage((prev) =>
          prev === "reading_profile" ? "designing_reply" : prev
        );
      }
    }, 900);

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30000);

    try {
      const activeFilters = options?.overrideFilters ?? courseFilters;
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: buildCoachRequestHeaders({
          Accept: "text/event-stream, application/json",
        }),
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          profile,
          history: historyForRequest.slice(-10).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          language,
          courseFilters: activeFilters,
          coachId: activePersona.id,
          stream: true,
        }),
      });

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      let finalReply = "";
      let finalCitations: CoachChatCitation[] | undefined;
      let finalFollowUps: string[] | undefined;

      if (res.ok && contentType.includes("text/event-stream") && res.body) {
        const streamId = nanoid(8);
        streamIdRef.current = streamId;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        const processLineBlock = (block: string) => {
          const dataLines = block
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart());
          if (dataLines.length === 0) return;

          const rawJson = dataLines.join("\n").trim();
          if (!rawJson) return;
          let evt: {
            type?: string;
            stage?: string;
            text?: string;
            reply?: string;
            citations?: CoachChatCitation[];
            followUps?: string[];
            error?: string;
            errorCode?: CoachErrorCode;
          };
          try {
            evt = JSON.parse(rawJson);
          } catch {
            return;
          }

          if (evt.type === "stage") {
            if (myEpoch === requestEpochRef.current && !controller.signal.aborted) {
              if (evt.stage === "reading_profile" || evt.stage === "designing_reply") {
                setStreamStage(evt.stage);
              }
            }
          } else if (evt.type === "delta" && typeof evt.text === "string" && evt.text) {
            accumulated += evt.text;
            if (myEpoch === requestEpochRef.current && !controller.signal.aborted) {
              streamTargetRef.current = accumulated;
              if (streamStageTimerRef.current !== null) {
                window.clearTimeout(streamStageTimerRef.current);
                streamStageTimerRef.current = null;
              }
              setStreamStage(null);
              ensureTypewriterRunning(myEpoch);
            }
          } else if (evt.type === "done") {
            finalReply =
              typeof evt.reply === "string" && evt.reply.trim()
                ? evt.reply.trim()
                : accumulated.trim();
            if (Array.isArray(evt.citations) && evt.citations.length > 0) {
              finalCitations = evt.citations;
            }
            if (Array.isArray(evt.followUps) && evt.followUps.length > 0) {
              finalFollowUps = evt.followUps
                .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
                .slice(0, 3);
            }
          } else if (evt.type === "error") {
            const apiErr = new Error(
              evt.error || t("coach2.chat.errorGeneric")
            ) as Error & { errorCode?: CoachErrorCode };
            if (evt.errorCode) apiErr.errorCode = evt.errorCode;
            throw apiErr;
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundaryIdx = buffer.indexOf("\n\n");
          while (boundaryIdx !== -1) {
            const block = buffer.slice(0, boundaryIdx);
            buffer = buffer.slice(boundaryIdx + 2);
            processLineBlock(block);
            boundaryIdx = buffer.indexOf("\n\n");
          }
        }
        if (buffer.trim()) {
          processLineBlock(buffer);
        }
        if (!finalReply && accumulated.trim()) {
          finalReply = accumulated.trim();
        }
        if (!finalReply) {
          throw new Error(t("coach2.chat.errorGeneric"));
        }
      } else {
        const data = (await res.json()) as {
          reply?: string;
          citations?: CoachChatCitation[];
          followUps?: string[];
          error?: string;
          errorCode?: CoachErrorCode;
        };

        if (myEpoch !== requestEpochRef.current || controller.signal.aborted) {
          return;
        }

        if (!res.ok || !data.reply) {
          const apiErr = new Error(
            data.error || t("coach2.chat.errorGeneric")
          ) as Error & { errorCode?: CoachErrorCode };
          if (data.errorCode) {
            apiErr.errorCode = data.errorCode;
          }
          throw apiErr;
        }

        finalReply = data.reply;
        if (Array.isArray(data.citations) && data.citations.length > 0) {
          finalCitations = data.citations;
        }
        if (Array.isArray(data.followUps) && data.followUps.length > 0) {
          finalFollowUps = data.followUps
            .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
            .slice(0, 3);
        }
      }

      if (myEpoch !== requestEpochRef.current || controller.signal.aborted) {
        return;
      }

      cancelTypewriter();
      const cleanedFinalReply = stripFollowUpMarkerForDisplay(finalReply).trim();
      setStreamingReply(null);
      setStreamStage(null);
      streamTargetRef.current = "";
      streamDisplayedLenRef.current = 0;
      streamIdRef.current = null;

      const assistantMsg: CoachChatMessage = {
        id: nanoid(8),
        role: "assistant",
        text: cleanedFinalReply || finalReply,
        createdAt: new Date().toISOString(),
        citations: finalCitations,
        followUps: finalFollowUps,
      };

      onUpdateChat({
        id: "default",
        messages: [...nextMessages, assistantMsg],
        checklistStates: checklistStatesRef.current,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (myEpoch !== requestEpochRef.current) return;
      cancelTypewriter();
      setStreamingReply(null);
      setStreamStage(null);
      if (err instanceof DOMException && err.name === "AbortError") {
        if (timedOut) {
          setChatError(t("coach2.chat.errorTimeout"));
          setChatErrorCode("TIMEOUT");
          setLastFailedPrompt(trimmed);
        }
        return;
      }
      const typedErr = err as Error & { errorCode?: CoachErrorCode };
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t("coach2.chat.errorGeneric");
      setChatError(msg);
      setChatErrorCode(typedErr?.errorCode ?? "UPSTREAM_ERROR");
      setLastFailedPrompt(trimmed);
    } finally {
      window.clearTimeout(timeoutId);
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
      }
      if (myEpoch === requestEpochRef.current) {
        cancelTypewriter();
        isSendingRef.current = false;
        setIsSending(false);
        setStreamStage(null);
        setStreamingReply(null);
      }
    }
  };

  const handleSelectSlashCommand = (cmd: SlashCommandDef) => {
    if (cmd.id === "course") {
      setFiltersOpen(true);
    }
    setInputText("");
    setSlashDismissed(true);
    void sendMessage(t(cmd.promptKey));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (matchingSlashCommands.length > 0) {
      const picked = matchingSlashCommands[Math.min(slashActiveIdx, matchingSlashCommands.length - 1)];
      if (picked && inputText.trim().toLowerCase() === picked.command.toLowerCase()) {
        handleSelectSlashCommand(picked);
        return;
      }
    }
    void sendMessage(inputText);
  };

  const handleRetryLastMessage = () => {
    if (isSending || isSendingRef.current) return;
    const existingLastUserText = [...dedupedMessages]
      .reverse()
      .find((m) => m.role === "user")?.text;
    const retryPrompt = (existingLastUserText || lastFailedPrompt || "").trim();
    if (!retryPrompt) return;
    void sendMessage(retryPrompt, { isRetry: true });
  };

  const handleClearChat = () => {
    requestEpochRef.current += 1;
    cancelTypewriter();
    isSendingRef.current = false;
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    streamTargetRef.current = "";
    streamDisplayedLenRef.current = 0;
    streamIdRef.current = null;
    setIsSending(false);
    setStreamStage(null);
    setStreamingReply(null);
    setChatError(null);
    setChatErrorCode(null);
    setLastFailedPrompt(null);
    onUpdateChat({
      id: "default",
      messages: [],
      checklistStates: checklistStatesRef.current,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleChipClick = (chipKey: "weaknesses" | "openings" | "course" | "plan") => {
    if (chipKey === "course") {
      setFiltersOpen(true);
    }
    const prompt = t(`coach2.prompt.${chipKey}` as TranslationKey);
    void sendMessage(prompt);
  };

  const handleEntries = [
    profile.lichessUsername ? `Lichess: ${profile.lichessUsername}` : null,
    profile.chessComUsername ? `Chess.com: ${profile.chessComUsername}` : null,
  ].filter((v): v is string => Boolean(v));

  const phaseBars = [
    {
      key: "opening",
      label: t("coach2.summary.phaseOpening"),
      value: profile.phaseAccuracy.opening,
      colorClass: "bg-[#60A5FA]",
    },
    {
      key: "middlegame",
      label: t("coach2.summary.phaseMiddlegame"),
      value: profile.phaseAccuracy.middlegame,
      colorClass: "bg-[#81B64C]",
    },
    {
      key: "endgame",
      label: t("coach2.summary.phaseEndgame"),
      value: profile.phaseAccuracy.endgame,
      colorClass: "bg-[#F7C631]",
    },
  ];

  const hasActiveFilter =
    courseFilters.language !== "any" ||
    courseFilters.platform !== "any" ||
    courseFilters.budget !== "any";

  return (
    <section
      data-testid="ai-coach-chat"
      className="w-full max-w-[1040px] mx-auto flex-1 min-h-0 flex flex-col overflow-hidden gap-1.5 sm:gap-2.5"
    >
      {/* Coach Header Strip — sleek single-row toolbar (~46px) on mobile */}
      <div
        data-testid="coach-header-bar"
        className="shrink-0 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-2.5 py-1.5 sm:px-5 sm:py-3 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {showCoachAvatar && (
            <CoachAvatar
              coachId={activePersona.id}
              variant="portrait"
              sizeClass="w-8 h-8 sm:w-10 sm:h-10"
              useGif={coachUseGif}
              isThinking={isSending && !streamingReply}
              speaking={Boolean(streamingReply)}
              event={isSending && !streamingReply ? "waiting_analysis" : null}
              alt={activePersona.name[language]}
            />
          )}
          <div className="min-w-0 flex-1">
            {/* Mobile compact single-line title + switcher */}
            <div className="flex sm:hidden items-center gap-1.5 min-w-0">
              {onUpdateCoachPrefs ? (
                <CoachPersonaSwitcher
                  selectedCoachId={activePersona.id}
                  coachUseGif={coachUseGif}
                  showCoachAvatar={showCoachAvatar}
                  compact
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
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    dir="ltr"
                    className="px-1 py-[1.5px] rounded-[3px] text-[9px] font-mono font-extrabold text-white leading-none shrink-0"
                    style={{ backgroundColor: activePersona.titleBadgeBgColor }}
                  >
                    {activePersona.titleBadge}
                  </span>
                  <h2 className="text-[13px] font-bold text-white truncate">
                    {activePersona.name[language].replace(/^(?:GM|IM|FM|NM|WGM|WIM)\s+/i, "")}
                  </h2>
                  <CoachCountryFlag
                    countryCode={activePersona.countryCode}
                    label={activePersona.originLabel[language]}
                    size="xs"
                  />
                </div>
              )}
              <span
                dir="ltr"
                data-testid="coach-mobile-stat-badge"
                className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[10px] font-mono tabular-nums text-[var(--text-secondary)] shrink-0 whitespace-nowrap"
              >
                {profile.totalGamesAnalyzed} • {profile.overallRecord.winRatePct}%
              </span>
            </div>

            {/* Desktop full title + switcher + metadata */}
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    dir="ltr"
                    data-testid="coach-chat-header-title-badge"
                    className="px-1.5 py-[2px] rounded-[3px] text-[10px] font-mono font-extrabold text-white leading-none tracking-tight shrink-0"
                    style={{ backgroundColor: activePersona.titleBadgeBgColor }}
                  >
                    {activePersona.titleBadge}
                  </span>
                  <h2 className="text-base font-bold text-white truncate">
                    {activePersona.name[language].replace(/^(?:GM|IM|FM|NM|WGM|WIM)\s+/i, "")}
                  </h2>
                  <CoachCountryFlag
                    countryCode={activePersona.countryCode}
                    label={activePersona.originLabel[language]}
                    size="sm"
                  />
                </div>
                {onUpdateCoachPrefs && (
                  <CoachPersonaSwitcher
                    selectedCoachId={activePersona.id}
                    coachUseGif={coachUseGif}
                    showCoachAvatar={showCoachAvatar}
                    compact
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
                )}
              </div>
              <div className="text-xs text-[var(--text-secondary)] tabular-nums flex flex-wrap items-center gap-x-1.5 min-w-0">
                <span className="shrink-0">
                  {t("coach2.chat.headerMeta", {
                    games: profile.totalGamesAnalyzed,
                    winRate: profile.overallRecord.winRatePct,
                  })}
                </span>
                {handleEntries.map((entry) => (
                  <span
                    key={entry}
                    className="inline-flex items-center gap-1.5 text-[var(--text-muted)] min-w-0 max-w-full"
                  >
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="truncate">
                      {entry}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLearn}
            data-testid="coach-open-learn"
            aria-label={t("coach2.chat.openLearnBtn")}
            title={t("coach2.chat.openLearnBtn")}
            className="btn-chess-secondary w-8 h-8 sm:w-auto sm:h-auto p-0 sm:px-3 sm:py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span className="hidden sm:inline">
              {t("coach2.chat.openLearnBtn")}
            </span>
          </button>

          <button
            type="button"
            onClick={onRequestReanalyze}
            data-testid="coach-reanalyze-button"
            aria-label={t("coach2.chat.reanalyzeBtn")}
            title={t("coach2.chat.reanalyzeBtn")}
            className="btn-chess-secondary w-8 h-8 sm:w-auto sm:h-auto p-0 sm:px-3 sm:py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A7E16C] shrink-0" />
            <span className="hidden sm:inline">
              {t("coach2.chat.reanalyzeBtn")}
            </span>
          </button>

          {dedupedMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              data-testid="coach-clear-chat-button"
              aria-label={t("coach2.chat.clearChatBtn")}
              title={t("coach2.chat.clearChatBtn")}
              className="w-8 h-8 sm:w-auto sm:h-auto p-0 sm:px-2.5 sm:py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[#EF4444]/20 border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:text-[#FECACA] flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {t("coach2.chat.clearChatBtn")}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Pinned Weakness Summary Card — strict 1-row ~36px when collapsed on mobile */}
      <div
        data-testid="coach-summary-card"
        className="shrink-0 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setSummaryExpanded((prev) => !prev)}
          data-testid="coach-summary-toggle"
          aria-expanded={summaryExpanded}
          className="w-full px-3 py-1.5 sm:px-5 sm:py-2.5 min-h-[36px] flex items-center justify-between gap-2 text-start rounded-xl hover:bg-[var(--surface-2)]/40 transition-colors"
        >
          <div className="flex items-center gap-x-2.5 min-w-0 flex-1">
            <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 min-w-0 truncate">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F7C631] shrink-0" />
              <span className="truncate">{t("coach2.summary.title")}</span>
            </span>

            {summaryExpanded ? (
              <span className="hidden sm:inline text-xs tabular-nums text-[var(--text-secondary)] shrink-0">
                {t("coach2.summary.overallRecord", {
                  w: profile.overallRecord.wins,
                  d: profile.overallRecord.draws,
                  l: profile.overallRecord.losses,
                })}
              </span>
            ) : (
              <div
                data-testid="coach-collapsed-kpis"
                className="hidden sm:flex flex-wrap items-center gap-1.5 min-w-0"
              >
                <span className="px-2 py-0.5 rounded-md bg-[#81B64C]/15 border border-[#81B64C]/35 text-[11px] font-semibold tabular-nums text-[#A7E16C] shrink-0">
                  {t("coach2.summary.kpiWinRate", {
                    pct: profile.overallRecord.winRatePct,
                  })}
                </span>
                {profile.topMistakePatterns[0] && (
                  <span className="px-2 py-0.5 rounded-md bg-[#F7C631]/12 border border-[#F7C631]/30 text-[11px] font-medium text-[#FDE68A] truncate max-w-[140px] sm:max-w-[200px]">
                    {t("coach2.summary.kpiTopWeakness", {
                      label: t(
                        `coach2.pattern.${profile.topMistakePatterns[0].patternKey}` as TranslationKey
                      ),
                    })}
                  </span>
                )}
                {profile.weakestOpenings[0] && (
                  <span className="inline-flex px-2 py-0.5 rounded-md bg-[#EF4444]/12 border border-[#EF4444]/30 text-[11px] font-medium text-[#FECACA] truncate max-w-[150px] sm:max-w-[210px]">
                    <span dir="ltr" className="truncate">
                      {profile.weakestOpenings[0].eco}{" "}
                      {profile.weakestOpenings[0].openingName}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>
          <span className="text-xs text-[var(--text-muted)] flex items-center gap-1 shrink-0">
            <span className="hidden sm:inline">
              {summaryExpanded
                ? t("coach2.summary.toggleCollapse")
                : t("coach2.summary.toggleExpand")}
            </span>
            {summaryExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {summaryExpanded && (
          <div className="px-3.5 pb-3.5 sm:px-5 sm:pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-3 max-h-[25dvh] sm:max-h-[30dvh] overflow-y-auto">
            {/* Mobile-only KPI pills + linked account handles inside expanded panel */}
            <div className="sm:hidden space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-[#81B64C]/15 border border-[#81B64C]/35 text-[11px] font-semibold tabular-nums text-[#A7E16C] shrink-0">
                  {t("coach2.summary.kpiWinRate", {
                    pct: profile.overallRecord.winRatePct,
                  })}
                </span>
                {profile.topMistakePatterns[0] && (
                  <span className="px-2 py-0.5 rounded-md bg-[#F7C631]/12 border border-[#F7C631]/30 text-[11px] font-medium text-[#FDE68A] truncate max-w-[180px]">
                    {t("coach2.summary.kpiTopWeakness", {
                      label: t(
                        `coach2.pattern.${profile.topMistakePatterns[0].patternKey}` as TranslationKey
                      ),
                    })}
                  </span>
                )}
                {profile.weakestOpenings[0] && (
                  <span className="inline-flex px-2 py-0.5 rounded-md bg-[#EF4444]/12 border border-[#EF4444]/30 text-[11px] font-medium text-[#FECACA] truncate max-w-[200px]">
                    <span dir="ltr" className="truncate">
                      {profile.weakestOpenings[0].eco}{" "}
                      {profile.weakestOpenings[0].openingName}
                    </span>
                  </span>
                )}
              </div>
              {handleEntries.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  {handleEntries.map((entry) => (
                    <span key={entry} dir="ltr" className="truncate font-mono">
                      {entry}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Compact key metrics strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs tabular-nums text-[var(--text-secondary)]">
              <span className="sm:hidden">
                {t("coach2.summary.overallRecord", {
                  w: profile.overallRecord.wins,
                  d: profile.overallRecord.draws,
                  l: profile.overallRecord.losses,
                })}
              </span>
              <span>
                {t("coach2.summary.avgLength", {
                  moves: profile.avgGameLengthMoves,
                })}
              </span>
              <span>
                {t("coach2.summary.earlyLosses", {
                  count: profile.earlyLossesBeforeMove15,
                })}
              </span>
              <span>
                {t("coach2.summary.timeTrouble", {
                  count: profile.timeTroubleBlunders,
                })}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Phase Accuracy Bars */}
              <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-3.5 space-y-3">
                <h3 className="text-xs font-bold text-white">
                  {t("coach2.summary.phaseAccuracy")}
                </h3>
                <div className="space-y-2.5">
                  {phaseBars.map((bar) => (
                    <div key={bar.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          {bar.label}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-white">
                          {bar.value !== null ? `${bar.value}%` : "—"}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-1)] overflow-hidden">
                        <div
                          className={`h-full ${bar.colorClass} rounded-full`}
                          style={{
                            width:
                              bar.value !== null
                                ? `${Math.max(4, bar.value)}%`
                                : "0%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Weakest Openings */}
              <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-white">
                  {t("coach2.summary.weakestOpenings")}
                </h3>
                {profile.weakestOpenings.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    {t("coach2.summary.noWeakOpenings")}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {profile.weakestOpenings.slice(0, 5).map((o, idx) => (
                      <li
                        key={`${o.eco}-${o.color}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div
                            dir="ltr"
                            className="flex items-baseline gap-1.5 font-medium text-white truncate"
                          >
                            <span className="font-mono text-[#A7E16C] shrink-0">
                              {o.eco}
                            </span>
                            <span className="truncate">{o.openingName}</span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {o.color === "w"
                              ? t("board.white")
                              : t("board.black")}
                            {o.avgEvalAfter12Cp !== null ? (
                              <>
                                {" · "}
                                <bdi
                                  dir="ltr"
                                  style={{
                                    direction: "ltr",
                                    unicodeBidi: "isolate-override",
                                  }}
                                  className="inline-block font-mono"
                                >
                                  {(o.avgEvalAfter12Cp / 100).toFixed(1)}
                                </bdi>{" "}
                                <bdi
                                  dir="ltr"
                                  style={{
                                    direction: "ltr",
                                    unicodeBidi: "isolate-override",
                                  }}
                                  className="inline-block font-mono"
                                >
                                  @ 12
                                </bdi>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <span className="tabular-nums text-[11px] font-bold text-[#FCA5A5] shrink-0">
                          {t("coach2.summary.openingStats", {
                            games: o.gamesCount,
                            winRate: o.winRatePct,
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Top Mistake Patterns */}
              <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-white">
                  {t("coach2.summary.topMistakes")}
                </h3>
                {profile.topMistakePatterns.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    {t("coach2.summary.noMistakes")}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {profile.topMistakePatterns.slice(0, 5).map((m) => (
                      <li key={m.patternKey} className="space-y-0.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-white truncate">
                            {t(
                              `coach2.pattern.${m.patternKey}` as TranslationKey
                            )}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-[#F7C631] shrink-0">
                            {renderBidiText(
                              t("coach2.summary.mistakeDetail", {
                                count: m.count,
                                loss: `-${formatCpAsPawns(m.avgCpLoss)}`,
                              })
                            )}
                          </span>
                        </div>
                        {m.sampleMoves.length > 0 && (
                          <div
                            dir="ltr"
                            className="text-[11px] font-mono text-[var(--text-muted)] truncate"
                          >
                            {m.sampleMoves.slice(0, 3).join(", ")}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Expandable Worst Sample Games */}
            {profile.worstSampleGames.length > 0 && (
              <div className="pt-1 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setWorstGamesExpanded((v) => !v)}
                  data-testid="coach-worst-games-toggle"
                  className="text-xs font-semibold text-[#A7E16C] hover:text-white flex items-center gap-1.5 py-1"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>
                    {t("coach2.summary.worstGames")} (
                    {profile.worstSampleGames.length})
                  </span>
                  {worstGamesExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {worstGamesExpanded && (
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {profile.worstSampleGames.map((game) => (
                      <div
                        key={game.id}
                        className="rounded-lg bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div
                            dir="ltr"
                            className="flex items-baseline gap-1.5 text-xs font-semibold text-white truncate"
                          >
                            <span className="font-mono text-[#A7E16C] shrink-0">
                              {game.eco}
                            </span>
                            <span className="truncate">{game.openingName}</span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            <span dir="ltr" className="inline-block font-mono text-[#FCA5A5]">
                              {game.worstBlunderMove}
                            </span>{" "}
                            <span
                              dir="ltr"
                              className="inline-block font-mono tabular-nums"
                            >
                              (-{formatCpAsPawns(game.worstCpLoss)})
                            </span>{" "}
                            ·{" "}
                            {t(
                              `coach2.pattern.${game.reasonTag}` as TranslationKey
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAnalyzeSampleGame(game)}
                            data-testid={`coach-sample-analyze-${game.id}`}
                            className="px-2.5 py-1 rounded bg-[#81B64C] hover:brightness-105 text-[11px] font-bold text-[#141711] whitespace-nowrap inline-flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current shrink-0" />
                            <span>{t("coach2.summary.analyzeOnBoard")}</span>
                          </button>
                          {onPlaySampleGameVsBot && (
                            <button
                              type="button"
                              onClick={() => onPlaySampleGameVsBot(game)}
                              data-testid={`coach-sample-bot-${game.id}`}
                              className="px-2 py-1 rounded bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[#81B64C]/40 text-[11px] font-semibold text-[#A7E16C] whitespace-nowrap inline-flex items-center gap-1"
                            >
                              <Swords className="w-3 h-3 shrink-0" />
                              <span>{t("playBot.launchShort")}</span>
                            </button>
                          )}
                          {game.url && (
                            <a
                              href={game.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t("coach2.summary.viewExternal")}
                              title={t("coach2.summary.viewExternal")}
                              className="p-1.5 rounded bg-[var(--surface-1)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Interactive Chat Container */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] min-h-0 flex-1 flex flex-col overflow-hidden">
        {/* Course Filters Drawer / Bar */}
        <div
          data-testid="coach-course-filters-bar"
          className="px-3 py-1.5 sm:px-4 sm:py-2.5 border-b border-[var(--border-subtle)] bg-[var(--surface-2)]/30 shrink-0 rounded-t-xl flex flex-wrap items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            data-testid="coach-course-filters-toggle"
            className={`text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              hasActiveFilter || filtersOpen
                ? "text-[#A7E16C]"
                : "text-[var(--text-secondary)] hover:text-white"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{t("coach2.filters.title")}</span>
            {filtersOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {filtersOpen && (
            <div
              data-testid="coach-course-filters"
              className="w-full pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            >
              <label className="space-y-1 block">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {t("coach2.filters.language")}
                </span>
                <select
                  value={courseFilters.language}
                  onChange={(e) =>
                    setCourseFilters((prev) => ({
                      ...prev,
                      language: e.target.value as CoachCourseFilter["language"],
                    }))
                  }
                  data-testid="coach-filter-language"
                  className="w-full rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="any">{t("coach2.filters.any")}</option>
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="fr">Français</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {t("coach2.filters.platform")}
                </span>
                <select
                  value={courseFilters.platform}
                  onChange={(e) =>
                    setCourseFilters((prev) => ({
                      ...prev,
                      platform: e.target.value as CoachCourseFilter["platform"],
                    }))
                  }
                  data-testid="coach-filter-platform"
                  className="w-full rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="any">{t("coach2.filters.any")}</option>
                  <option value="Chessable">Chessable</option>
                  <option value="Lichess Studies">Lichess Studies</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Udemy">Udemy</option>
                  <option value="Chess.com">Chess.com</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {t("coach2.filters.budget")}
                </span>
                <select
                  value={courseFilters.budget}
                  onChange={(e) =>
                    setCourseFilters((prev) => ({
                      ...prev,
                      budget: e.target.value as CoachCourseFilter["budget"],
                    }))
                  }
                  data-testid="coach-filter-budget"
                  className="w-full rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="any">{t("coach2.filters.any")}</option>
                  <option value="free">{t("coach2.filters.budgetFree")}</option>
                  <option value="under_20">
                    {t("coach2.filters.budgetUnder20")}
                  </option>
                  <option value="under_50">
                    {t("coach2.filters.budgetUnder50")}
                  </option>
                  <option value="paid">{t("coach2.filters.budgetPaid")}</option>
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Message List */}
        <div
          ref={messagesScrollRef}
          onScroll={handleMessagesScroll}
          data-testid="coach-chat-messages"
          className="p-3 sm:p-5 space-y-3 sm:space-y-4 flex-1 min-h-0 overflow-y-auto"
        >
          {dedupedMessages.length === 0 && !streamingReply ? (
            <div className="my-4 p-5 sm:p-6 text-center max-w-lg mx-auto rounded-2xl bg-[#262522] border border-[#26C2A3]/30 shadow-[var(--shadow-card)] chess-pattern-texture space-y-2.5">
              {showCoachAvatar ? (
                <div className="flex justify-center">
                  <CoachAvatar
                    coachId={activePersona.id}
                    variant="bust"
                    sizeClass="w-[126px] h-[86px]"
                    useGif={coachUseGif}
                    classification="best"
                    triggerKey="empty-welcome"
                    alt={activePersona.name[language]}
                  />
                </div>
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#8B95F6]/15 border border-[#8B95F6]/35 flex items-center justify-center text-[#C7CEFF] mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {activePersona.hasAvatarPack
                    ? activePersona.eventQuips.idle_welcome?.[language] ||
                      t("coach2.chat.emptyTitle")
                    : t("coach2.chat.emptyTitle")}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {t("coach2.chat.emptyBody")}
                </p>
              </div>
            </div>
          ) : (
            dedupedMessages.map((msg, msgIdx) => {
              const isUser = msg.role === "user";
              const isLatestAssistant =
                !isUser &&
                !streamingReply &&
                msgIdx === dedupedMessages.length - 1;
              const citedGames = !isUser
                ? findCitedSampleGames(msg.text, profile.worstSampleGames)
                : [];

              return (
                <div
                  key={msg.id}
                  ref={isLatestAssistant ? latestAssistantMsgRef : undefined}
                  data-testid={`coach-message-${msg.role}`}
                  className={`flex items-start gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && showCoachAvatar && (
                    <CoachAvatar
                      coachId={activePersona.id}
                      variant="chip"
                      sizeClass="w-7 h-7 mt-1"
                      useGif={isLatestAssistant && coachUseGif}
                      classification={isLatestAssistant ? "best" : null}
                      triggerKey={msg.id}
                    />
                  )}
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-xl px-4 py-3 space-y-2.5 ${
                      isUser
                        ? "bg-[#81B64C]/20 border border-[#81B64C]/40 text-white"
                        : "bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {isUser ? (
                      <p className="text-xs sm:text-[13px] text-white whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    ) : (
                      <>
                        <CoachMessageBody
                          text={msg.text}
                          checklistStates={checklistStates}
                          onToggleChecklistItem={handleToggleChecklistItem}
                          onTrainOpening={() => onOpenLearn()}
                        />

                        {citedGames.length > 0 && (
                          <div
                            data-testid="coach-cited-games"
                            className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5"
                          >
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                              {t("coach2.chat.citedGamesLabel")}
                            </div>
                            <div className="flex flex-col gap-2">
                              {citedGames.map((game) => (
                                <CitedSampleGameCard
                                  key={game.id}
                                  game={game}
                                  themeKey={themeKey}
                                  pieceStyle={pieceStyle}
                                  onAnalyzeSampleGame={onAnalyzeSampleGame}
                                  onPracticeSampleGame={onPracticeSampleGame}
                                  onPlaySampleGameVsBot={onPlaySampleGameVsBot}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.citations && msg.citations.length > 0 && (
                          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                              {t("coach2.chat.sourcesLabel")}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {msg.citations.map((c, idx) => (
                                <a
                                  key={`${c.url}-${idx}`}
                                  href={c.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-[#A7E16C] hover:text-white underline underline-offset-2 inline-flex items-center gap-1 max-w-[260px] truncate"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span className="truncate">
                                    {c.title || c.url}
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {streamingReply && (
            <div
              ref={latestAssistantMsgRef}
              data-testid="coach-message-streaming"
              className="flex items-start gap-2 justify-start"
            >
              {showCoachAvatar && (
                <CoachAvatar
                  coachId={activePersona.id}
                  variant="chip"
                  sizeClass="w-7 h-7 mt-1"
                  useGif={coachUseGif}
                  speaking
                />
              )}
              <div className="max-w-[90%] sm:max-w-[80%] rounded-xl px-4 py-3 space-y-2 bg-[var(--surface-2)]/70 border border-[#26C2A3]/45 text-[var(--text-secondary)]">
                <CoachMessageBody
                  text={streamingReply.text}
                  streaming
                  checklistStates={checklistStates}
                  onToggleChecklistItem={handleToggleChecklistItem}
                  onTrainOpening={() => onOpenLearn()}
                />
              </div>
            </div>
          )}

          {isSending && !streamingReply && (
            <div className="flex items-center gap-2 justify-start" data-testid="coach-chat-loading">
              {showCoachAvatar && (
                <CoachAvatar
                  coachId={activePersona.id}
                  variant="portrait"
                  sizeClass="w-9 h-9"
                  useGif={coachUseGif}
                  isThinking
                  event="waiting_analysis"
                />
              )}
              <div
                data-testid="coach-stream-stage-pill"
                className="rounded-xl bg-[var(--surface-2)]/80 border border-[#26C2A3]/35 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#D1FAE5]"
              >
                <Loader2 className="w-3.5 h-3.5 text-[#26C2A3] animate-spin shrink-0" />
                <span>
                  {streamStage === "designing_reply"
                    ? t("coach2.stream.designingReply")
                    : t("coach2.stream.readingProfile")}
                </span>
              </div>
            </div>
          )}

          {chatError && (
            <div
              role="alert"
              data-testid="coach-chat-error"
              data-error-code={chatErrorCode || undefined}
              className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#FECACA]"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <span className="break-words block leading-relaxed">{chatError}</span>
                  {chatErrorCode && (
                    <span
                      dir="ltr"
                      data-testid="coach-chat-error-code"
                      className="inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EF4444]/25 border border-[#EF4444]/35 text-[#FCA5A5]"
                    >
                      {chatErrorCode}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                {(chatErrorCode === "MISSING_API_KEY" ||
                  chatErrorCode === "INVALID_API_KEY") &&
                  onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      data-testid="coach-chat-open-settings"
                      className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold flex items-center gap-1 shrink-0"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>{t("nav.settings")}</span>
                    </button>
                  )}
                {lastFailedPrompt && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={handleRetryLastMessage}
                    data-testid="coach-chat-retry"
                    className="px-3 py-1 rounded bg-[#EF4444]/25 hover:bg-[#EF4444]/40 disabled:opacity-50 text-white font-semibold flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t("coach2.chat.retryBtn")}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div ref={scrollAnchorRef} />
        </div>

        {/* Dynamic Follow-Up Chips (or Default 4 Chips) + Composer */}
        <div className="px-2.5 pb-2 pt-1.5 sm:p-3.5 border-t border-[var(--border-subtle)] bg-[var(--surface-2)]/25 space-y-1.5 sm:space-y-2 shrink-0 rounded-b-xl">
          <div
            data-testid="coach-chips-row"
            className="flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {!streamingReply && latestAssistantFollowUps.length > 0
              ? latestAssistantFollowUps.map((followUpText, idx) => (
                  <button
                    key={`${idx}-${followUpText}`}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(followUpText)}
                    data-testid={`coach-followup-chip-${idx}`}
                    className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[#81B64C]/12 hover:bg-[#81B64C]/22 border border-[#81B64C]/35 text-[11px] sm:text-xs font-medium text-[#D9F99D] disabled:opacity-50 transition-colors shrink-0 whitespace-nowrap"
                  >
                    {followUpText}
                  </button>
                ))
              : (["weaknesses", "openings", "course", "plan"] as const).map(
                  (chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleChipClick(chip)}
                      data-testid={`coach-chip-${chip}`}
                      className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 transition-colors shrink-0 whitespace-nowrap"
                    >
                      {t(`coach2.chip.${chip}` as TranslationKey)}
                    </button>
                  )
                )}
          </div>

          <div className="relative">
            {matchingSlashCommands.length > 0 && (
              <div
                role="listbox"
                aria-label={t("coach2.slash.heading")}
                data-testid="coach-slash-menu"
                className="absolute bottom-full inset-x-0 mb-2 z-30 rounded-xl bg-[#21201d] border border-[#26C2A3]/40 shadow-2xl overflow-hidden"
              >
                <div className="px-3.5 py-2 bg-[#1B1A17] border-b border-[var(--border-subtle)] text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                  {t("coach2.slash.heading")}
                </div>
                <ul className="divide-y divide-[var(--border-subtle)]/40 max-h-56 overflow-y-auto">
                  {matchingSlashCommands.map((cmd, idx) => {
                    const active = idx === slashActiveIdx;
                    return (
                      <li key={cmd.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-testid={`coach-slash-option-${cmd.id}`}
                          onMouseEnter={() => setSlashActiveIdx(idx)}
                          onClick={() => handleSelectSlashCommand(cmd)}
                          className={`w-full px-3 py-2 text-start flex items-center justify-between gap-3 transition-colors ${
                            active
                              ? "bg-[#26C2A3]/18 text-white"
                              : "hover:bg-[#2A2824] text-[var(--text-secondary)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {t(cmd.labelKey)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              {t(cmd.descKey)}
                            </div>
                          </div>
                          <span
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded bg-[#181715] border border-[var(--border-subtle)] font-mono text-[11px] font-semibold text-[#A7E16C] shrink-0"
                          >
                            {cmd.command}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="flex items-end gap-1.5 sm:gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  setSlashDismissed(false);
                }}
                onKeyDown={(e) => {
                  if (matchingSlashCommands.length > 0) {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setSlashActiveIdx((prev) => (prev + 1) % matchingSlashCommands.length);
                      return;
                    }
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setSlashActiveIdx(
                        (prev) =>
                          (prev - 1 + matchingSlashCommands.length) %
                          matchingSlashCommands.length
                      );
                      return;
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setSlashDismissed(true);
                      return;
                    }
                    if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
                      e.preventDefault();
                      const picked =
                        matchingSlashCommands[
                          Math.min(slashActiveIdx, matchingSlashCommands.length - 1)
                        ];
                      if (picked) handleSelectSlashCommand(picked);
                      return;
                    }
                  }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(inputText);
                  }
                }}
                disabled={isSending}
                placeholder={t("coach2.chat.inputPlaceholder")}
                data-testid="coach-chat-input"
                className="flex-1 min-w-0 min-h-[40px] max-h-24 resize-none overflow-y-auto rounded-xl bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3 py-2 text-xs sm:text-sm leading-5 text-white placeholder:text-[var(--text-muted)] disabled:opacity-60"
              />

              {SpeechRecognitionCtor && !isSending && (
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  data-testid="coach-voice-mic"
                  aria-pressed={isListening}
                  aria-label={
                    isListening ? t("coach2.voice.stop") : t("coach2.voice.start")
                  }
                  title={
                    isListening ? t("coach2.voice.stop") : t("coach2.voice.start")
                  }
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                    isListening
                      ? "bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FCA5A5] animate-pulse"
                      : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <Mic className="w-4 h-4 shrink-0" />
                  )}
                </button>
              )}

              {isSending ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  data-testid="coach-chat-stop"
                  aria-label={t("coach2.stream.stopBtn")}
                  title={t("coach2.stream.stopBtn")}
                  className="h-10 w-10 sm:w-auto sm:px-4 rounded-xl bg-[#EF4444]/20 hover:bg-[#EF4444]/35 border border-[#EF4444]/55 text-[#FECACA] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span className="hidden sm:inline">
                    {t("coach2.stream.stopBtn")}
                  </span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  data-testid="coach-chat-send"
                  aria-label={t("coach2.chat.sendBtn")}
                  className="btn-chess-primary h-10 w-10 sm:w-auto sm:px-4 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0 whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">
                    {t("coach2.chat.sendBtn")}
                  </span>
                </button>
              )}
            </form>
          </div>

          <div className="hidden sm:block text-[11px] text-[var(--text-muted)] px-0.5">
            {t("coach2.chat.composerHint")}
          </div>
        </div>
      </div>
    </section>
  );
}
