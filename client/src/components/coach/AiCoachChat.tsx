import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Filter,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Swords,
  Trash2,
} from "lucide-react";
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
import { useLanguage } from "@/contexts/LanguageContext";
import {
  buildCoachRequestHeaders,
  dedupeConsecutiveUserMessages,
} from "@/lib/cloudSync";
import type { TranslationKey } from "@/lib/i18n";

interface AiCoachChatProps {
  profile: CoachPlayerProfile;
  chatSession: CoachChatSession;
  onUpdateChat: (session: CoachChatSession) => void;
  onRequestReanalyze: () => void;
  onAnalyzeSampleGame: (game: CoachSampleGame) => void;
  onOpenLearn: () => void;
  onOpenSettings?: () => void;
}

function renderInlineFormatted(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Split inline bold **...**, inline code `...`, or markdown links [label](url) / bare https urls
  const tokenRegex =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)>\]]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          dir="ltr"
          className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] font-mono text-[11px] text-[#A7E16C]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={`l-${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#A7E16C] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5"
          >
            <span>{linkMatch[1]}</span>
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (/^https?:\/\//i.test(token)) {
      nodes.push(
        <a
          key={`u-${keyIdx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="text-[#A7E16C] underline underline-offset-2 hover:text-white break-all"
        >
          {token}
        </a>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CoachMessageBody({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;
  let keyCounter = 0;

  const flushList = () => {
    if (!listItems) return;
    const Tag = listItems.ordered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={`list-${keyCounter++}`}
        className={`space-y-1.5 ps-5 ${
          listItems.ordered ? "list-decimal" : "list-disc"
        } text-xs sm:text-[13px] text-[var(--text-secondary)]`}
      >
        {listItems.items.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineFormatted(item)}
          </li>
        ))}
      </Tag>
    );
    listItems = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems && listItems.ordered) flushList();
      if (!listItems) listItems = { ordered: false, items: [] };
      listItems.items.push(bulletMatch[1]);
      continue;
    }

    const numMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (numMatch) {
      if (listItems && !listItems.ordered) flushList();
      if (!listItems) listItems = { ordered: true, items: [] };
      listItems.items.push(numMatch[1]);
      continue;
    }

    flushList();

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${keyCounter++}`}
          className="text-xs sm:text-sm font-bold text-white pt-1"
        >
          {renderInlineFormatted(headingMatch[1])}
        </h4>
      );
      continue;
    }

    blocks.push(
      <p
        key={`p-${keyCounter++}`}
        className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed"
      >
        {renderInlineFormatted(trimmed)}
      </p>
    );
  }
  flushList();

  return <div className="space-y-2">{blocks}</div>;
}

export function AiCoachChat({
  profile,
  chatSession,
  onUpdateChat,
  onRequestReanalyze,
  onAnalyzeSampleGame,
  onOpenLearn,
  onOpenSettings,
}: AiCoachChatProps) {
  const { language, t } = useLanguage();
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
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatErrorCode, setChatErrorCode] = useState<CoachErrorCode | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const requestEpochRef = useRef(0);
  const isSendingRef = useRef(false);

  const dedupedMessages = React.useMemo(
    () => dedupeConsecutiveUserMessages(chatSession.messages),
    [chatSession.messages]
  );

  useEffect(() => {
    if (dedupedMessages.length !== chatSession.messages.length) {
      onUpdateChat({
        id: "default",
        messages: dedupedMessages,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [dedupedMessages, chatSession.messages.length, onUpdateChat]);

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [dedupedMessages.length, isSending, chatError]);

  useEffect(() => {
    return () => {
      requestEpochRef.current += 1;
      isSendingRef.current = false;
      chatAbortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (
    rawMessage: string,
    options?: { isRetry?: boolean; overrideFilters?: CoachCourseFilter }
  ) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || isSending || isSendingRef.current) return;

    isSendingRef.current = true;
    setChatError(null);
    setChatErrorCode(null);
    setLastFailedPrompt(null);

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
        updatedAt: now,
      });
      setInputText("");
    }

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

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30000);

    try {
      const activeFilters = options?.overrideFilters ?? courseFilters;
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: buildCoachRequestHeaders(),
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
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        citations?: CoachChatCitation[];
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

      const assistantMsg: CoachChatMessage = {
        id: nanoid(8),
        role: "assistant",
        text: data.reply,
        createdAt: new Date().toISOString(),
        citations:
          Array.isArray(data.citations) && data.citations.length > 0
            ? data.citations
            : undefined,
      };

      onUpdateChat({
        id: "default",
        messages: [...nextMessages, assistantMsg],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (myEpoch !== requestEpochRef.current) return;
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
        isSendingRef.current = false;
        setIsSending(false);
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    isSendingRef.current = false;
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setIsSending(false);
    setChatError(null);
    setChatErrorCode(null);
    setLastFailedPrompt(null);
    onUpdateChat({
      id: "default",
      messages: [],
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

  const handlesDisplay = [
    profile.lichessUsername ? `Lichess: ${profile.lichessUsername}` : null,
    profile.chessComUsername ? `Chess.com: ${profile.chessComUsername}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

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
      className="w-full max-w-[1040px] mx-auto flex-1 h-full flex flex-col min-h-0 overflow-hidden gap-2.5 sm:gap-4"
    >
      {/* Coach Header Strip */}
      <div className="shrink-0 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-lg bg-[#81B64C]/20 border border-[#81B64C]/40 flex items-center justify-center text-[#A7E16C] shrink-0">
            <Bot className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {t("coachView.title")}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] truncate tabular-nums">
              <span>
                {t("coach2.chat.headerMeta", {
                  games: profile.totalGamesAnalyzed,
                  winRate: profile.overallRecord.winRatePct,
                })}
              </span>
              {handlesDisplay ? (
                <span className="text-[var(--text-muted)]">
                  {" "}
                  · <span dir="ltr">{handlesDisplay}</span>
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLearn}
            className="btn-chess-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{t("coach2.chat.openLearnBtn")}</span>
          </button>

          <button
            type="button"
            onClick={onRequestReanalyze}
            data-testid="coach-reanalyze-button"
            className="btn-chess-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A7E16C]" />
            <span>{t("coach2.chat.reanalyzeBtn")}</span>
          </button>

          {dedupedMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              data-testid="coach-clear-chat-button"
              title={t("coach2.chat.clearChatBtn")}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[#EF4444]/20 border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:text-[#FECACA] flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {t("coach2.chat.clearChatBtn")}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Pinned Weakness Summary Card */}
      <div
        data-testid="coach-summary-card"
        className="shrink-0 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setSummaryExpanded((prev) => !prev)}
          data-testid="coach-summary-toggle"
          className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-start hover:bg-[var(--surface-2)]/40 transition-colors"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F7C631] shrink-0" />
              <span>{t("coach2.summary.title")}</span>
            </span>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {t("coach2.summary.overallRecord", {
                w: profile.overallRecord.wins,
                d: profile.overallRecord.draws,
                l: profile.overallRecord.losses,
              })}
            </span>
          </div>
          <span className="text-xs text-[var(--text-muted)] flex items-center gap-1 shrink-0">
            <span>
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
          <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-[var(--border-subtle)] space-y-4 max-h-[28dvh] sm:max-h-[34dvh] overflow-y-auto">
            {/* Compact key metrics strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs tabular-nums text-[var(--text-secondary)]">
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
                          {bar.value}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-1)] overflow-hidden">
                        <div
                          className={`h-full ${bar.colorClass} rounded-full`}
                          style={{ width: `${Math.max(4, bar.value)}%` }}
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
                                <span
                                  dir="ltr"
                                  className="inline-block font-mono"
                                >
                                  {(o.avgEvalAfter12Cp / 100).toFixed(1)} @ 12
                                </span>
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
                            {t("coach2.summary.mistakeDetail", {
                              count: m.count,
                              cp: m.avgCpLoss,
                            })}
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
                            <span dir="ltr" className="font-mono text-[#FCA5A5]">
                              {game.worstBlunderMove}
                            </span>{" "}
                            <span className="font-mono tabular-nums">
                              (-{game.worstCpLoss} cp)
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
                            className="px-2.5 py-1 rounded bg-[#81B64C]/20 hover:bg-[#81B64C]/30 border border-[#81B64C]/40 text-[11px] font-semibold text-[#A7E16C] whitespace-nowrap"
                          >
                            {t("coach2.summary.analyzeOnBoard")}
                          </button>
                          {game.url && (
                            <a
                              href={game.url}
                              target="_blank"
                              rel="noopener noreferrer"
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
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--surface-2)]/30 shrink-0 flex flex-wrap items-center justify-between gap-2">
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
          data-testid="coach-chat-messages"
          className="p-3.5 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto"
        >
          {dedupedMessages.length === 0 ? (
            <div className="py-6 text-center max-w-lg mx-auto space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#81B64C]/15 border border-[#81B64C]/30 flex items-center justify-center text-[#A7E16C] mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">
                {t("coach2.chat.emptyTitle")}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t("coach2.chat.emptyBody")}
              </p>
            </div>
          ) : (
            dedupedMessages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  data-testid={`coach-message-${msg.role}`}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-xl px-4 py-3 space-y-2 ${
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
                        <CoachMessageBody text={msg.text} />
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

          {isSending && (
            <div className="flex justify-start" data-testid="coach-chat-loading">
              <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] px-4 py-3 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Loader2 className="w-4 h-4 text-[#81B64C] animate-spin shrink-0" />
                <span>{t("coach2.chat.thinking")}</span>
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

        {/* 4 Quick-Action Chips + Composer */}
        <div className="p-3 sm:p-4 border-t border-[var(--border-subtle)] bg-[var(--surface-2)]/25 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {(["weaknesses", "openings", "course", "plan"] as const).map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isSending}
                  onClick={() => handleChipClick(chip)}
                  data-testid={`coach-chip-${chip}`}
                  className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 transition-colors"
                >
                  {t(`coach2.chip.${chip}` as TranslationKey)}
                </button>
              )
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(inputText);
                }
              }}
              disabled={isSending}
              placeholder={t("coach2.chat.inputPlaceholder")}
              data-testid="coach-chat-input"
              className="flex-1 resize-none rounded-xl bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-[var(--text-muted)] disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              data-testid="coach-chat-send"
              className="btn-chess-primary px-4 py-2.5 h-[44px] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 shrink-0 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">
                {t("coach2.chat.sendBtn")}
              </span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
