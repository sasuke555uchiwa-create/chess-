import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  ExternalLink,
  Link2,
  Loader2,
  MinusCircle,
  RefreshCw,
  Sparkles,
  Unlink,
  XCircle,
} from "lucide-react";
import type {
  ExternalLinkedGame,
  ExternalPlatform,
  LinkedTimeControl,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { sanitizeExternalUsername } from "@/lib/externalChessApi";

type PlatformFilter = "all" | ExternalPlatform;

interface LinkedGamesViewProps {
  linkedLichessUsername: string | null;
  linkedChessComUsername: string | null;
  games: ExternalLinkedGame[];
  loadingPlatforms: { lichess: boolean; chesscom: boolean };
  platformErrors: { lichess: string | null; chesscom: string | null };
  onSaveUsernames: (next: {
    lichess: string | null;
    chesscom: string | null;
  }) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  onAnalyzeGame: (game: ExternalLinkedGame) => void;
}

export function LinkedGamesView({
  linkedLichessUsername,
  linkedChessComUsername,
  games,
  loadingPlatforms,
  platformErrors,
  onSaveUsernames,
  onRefreshAll,
  onAnalyzeGame,
}: LinkedGamesViewProps) {
  const { language, t } = useLanguage();
  const [lichessInput, setLichessInput] = useState(
    linkedLichessUsername ?? ""
  );
  const [chessComInput, setChessComInput] = useState(
    linkedChessComUsername ?? ""
  );
  const [filter, setFilter] = useState<PlatformFilter>("all");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAnyLoading =
    submitting || loadingPlatforms.lichess || loadingPlatforms.chesscom;

  const filteredGames = useMemo(() => {
    const base =
      filter === "all" ? games : games.filter((g) => g.platform === filter);
    return base
      .slice()
      .sort((a, b) => (b.playedAt || "").localeCompare(a.playedAt || ""));
  }, [games, filter]);

  const counts = useMemo(
    () => ({
      all: games.length,
      lichess: games.filter((g) => g.platform === "lichess").length,
      chesscom: games.filter((g) => g.platform === "chesscom").length,
    }),
    [games]
  );

  const formatTimeLabel = (tc: LinkedTimeControl) => {
    return t(`linked.time.${tc}`);
  };

  const formatDate = (iso: string) => {
    try {
      const locale =
        language === "ar" ? "ar-EG" : language === "fr" ? "fr-FR" : "en-US";
      return new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const rawLi = lichessInput.trim();
    const rawCc = chessComInput.trim();
    const cleanLi = rawLi ? sanitizeExternalUsername(rawLi) : null;
    const cleanCc = rawCc ? sanitizeExternalUsername(rawCc) : null;

    if ((rawLi && !cleanLi) || (rawCc && !cleanCc)) {
      setValidationError(t("linked.invalidUsername"));
      return;
    }

    setSubmitting(true);
    try {
      await onSaveUsernames({ lichess: cleanLi, chesscom: cleanCc });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlink = async (platform: ExternalPlatform) => {
    setValidationError(null);
    if (platform === "lichess") {
      setLichessInput("");
      await onSaveUsernames({
        lichess: null,
        chesscom: linkedChessComUsername,
      });
    } else {
      setChessComInput("");
      await onSaveUsernames({
        lichess: linkedLichessUsername,
        chesscom: null,
      });
    }
  };

  const hasLinkedAny = Boolean(linkedLichessUsername || linkedChessComUsername);

  return (
    <section
      data-testid="linked-games-view"
      className="w-full max-w-[1160px] mx-auto space-y-4"
    >
      {/* Account Linking Card */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span>{t("linked.title")}</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-2xl">
              {t("linked.subtitle")}
            </p>
          </div>

          {hasLinkedAny && (
            <button
              type="button"
              disabled={isAnyLoading}
              onClick={() => void onRefreshAll()}
              data-testid="linked-refresh-button"
              className="btn-chess-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[var(--accent-primary)] ${
                  isAnyLoading ? "animate-spin" : ""
                }`}
              />
              <span>{t("linked.refresh")}</span>
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="linked-lichess-input"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("linked.lichessLabel")}
              </label>
              {linkedLichessUsername && (
                <button
                  type="button"
                  onClick={() => void handleUnlink("lichess")}
                  className="text-[11px] text-[#FCA5A5] hover:underline inline-flex items-center gap-1"
                >
                  <Unlink className="w-3 h-3" />
                  <span>{t("linked.unlink")}</span>
                </button>
              )}
            </div>
            <input
              id="linked-lichess-input"
              type="text"
              dir="ltr"
              value={lichessInput}
              onChange={(e) => setLichessInput(e.target.value)}
              placeholder={t("linked.lichessPlaceholder")}
              data-testid="linked-lichess-input"
              className="w-full rounded-lg bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3 py-2.5 text-xs text-white placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="linked-chesscom-input"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("linked.chesscomLabel")}
              </label>
              {linkedChessComUsername && (
                <button
                  type="button"
                  onClick={() => void handleUnlink("chesscom")}
                  className="text-[11px] text-[#FCA5A5] hover:underline inline-flex items-center gap-1"
                >
                  <Unlink className="w-3 h-3" />
                  <span>{t("linked.unlink")}</span>
                </button>
              )}
            </div>
            <input
              id="linked-chesscom-input"
              type="text"
              dir="ltr"
              value={chessComInput}
              onChange={(e) => setChessComInput(e.target.value)}
              placeholder={t("linked.chesscomPlaceholder")}
              data-testid="linked-chesscom-input"
              className="w-full rounded-lg bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3 py-2.5 text-xs text-white placeholder:text-[var(--text-muted)]"
            />
          </div>

          <button
            type="submit"
            disabled={isAnyLoading}
            data-testid="linked-save-button"
            className="btn-chess-primary h-[38px] px-4 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            {isAnyLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
            <span>{t("linked.saveAndFetch")}</span>
          </button>
        </form>

        {(validationError ||
          platformErrors.lichess ||
          platformErrors.chesscom) && (
          <div
            role="alert"
            className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 px-3 py-2 text-xs text-[#FECACA] space-y-1"
          >
            {validationError && (
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
            {platformErrors.lichess && (
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Lichess: {platformErrors.lichess}</span>
              </div>
            )}
            {platformErrors.chesscom && (
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Chess.com: {platformErrors.chesscom}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Bar & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={t("linked.title")}
          className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
        >
          {(
            [
              {
                key: "all" as const,
                label: `${t("linked.filterAll")} (${counts.all})`,
              },
              {
                key: "lichess" as const,
                label: `${t("linked.filterLichess")} (${counts.lichess})`,
              },
              {
                key: "chesscom" as const,
                label: `${t("linked.filterChesscom")} (${counts.chesscom})`,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`linked-filter-${tab.key}`}
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono tabular-nums">
          {loadingPlatforms.lichess && (
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t("linked.loading", { platform: "Lichess" })}</span>
            </span>
          )}
          {loadingPlatforms.chesscom && (
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t("linked.loading", { platform: "Chess.com" })}</span>
            </span>
          )}
          {!loadingPlatforms.lichess &&
            !loadingPlatforms.chesscom &&
            games.length > 0 && (
              <span>{t("linked.gamesCount", { count: filteredGames.length })}</span>
            )}
        </div>
      </div>

      {/* Games Browser List */}
      {!hasLinkedAny ? (
        <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center space-y-2">
          <p className="text-sm font-bold text-white">
            {t("linked.title")}
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            {t("linked.emptyNoAccount")}
          </p>
        </div>
      ) : filteredGames.length === 0 && !isAnyLoading ? (
        <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
          {t("linked.emptyNoGames")}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredGames.map((game) => {
            const outcomeBadge =
              game.userOutcome === "win"
                ? {
                    icon: CheckCircle2,
                    label: t("linked.outcomeWin"),
                    cls: "bg-[#22C55E]/15 text-[#86EFAC] border-[#22C55E]/35",
                  }
                : game.userOutcome === "loss"
                  ? {
                      icon: XCircle,
                      label: t("linked.outcomeLoss"),
                      cls: "bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/35",
                    }
                  : {
                      icon: MinusCircle,
                      label: t("linked.outcomeDraw"),
                      cls: "bg-white/[0.06] text-[var(--text-secondary)] border-white/15",
                    };
            const OutcomeIcon = outcomeBadge.icon;
            const whiteWon = game.resultLabel === "1-0";
            const blackWon = game.resultLabel === "0-1";
            const isUserWin = game.userOutcome === "win";

            return (
              <div
                key={game.id}
                data-testid="linked-game-row"
                data-outcome={game.userOutcome}
                className={`rounded-xl bg-[var(--surface-1)] border p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isUserWin
                    ? "border-[#81B64C]/45 border-s-[3px] border-s-[#81B64C] shadow-[0_0_16px_rgba(129,182,76,0.12)]"
                    : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold shrink-0 ${outcomeBadge.cls}`}
                    >
                      <OutcomeIcon className="w-3 h-3" />
                      <span>{outcomeBadge.label}</span>
                    </span>

                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] shrink-0">
                      {game.platform === "lichess" ? "Lichess" : "Chess.com"}
                    </span>

                    <span
                      aria-hidden="true"
                      className="text-[var(--text-muted)]"
                    >
                      ·
                    </span>

                    <span className="text-xs font-semibold text-white truncate inline-flex flex-wrap items-center gap-1">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          whiteWon ? "text-[#A7E16C] font-bold" : ""
                        }`}
                      >
                        {whiteWon && (
                          <Crown className="w-3 h-3 text-[#81B64C] fill-[#81B64C]/30 shrink-0" />
                        )}
                        <span>
                          {game.whiteTitle ? `${game.whiteTitle} ` : ""}
                          {game.whiteName}
                          {game.whiteRating ? ` (${game.whiteRating})` : ""}
                        </span>
                      </span>
                      <span className="text-[var(--text-muted)] font-normal">
                        {t("board.vs")}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          blackWon ? "text-[#A7E16C] font-bold" : ""
                        }`}
                      >
                        {blackWon && (
                          <Crown className="w-3 h-3 text-[#81B64C] fill-[#81B64C]/30 shrink-0" />
                        )}
                        <span>
                          {game.blackTitle ? `${game.blackTitle} ` : ""}
                          {game.blackName}
                          {game.blackRating ? ` (${game.blackRating})` : ""}
                        </span>
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                    <span>{formatTimeLabel(game.timeControl)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--accent-primary)] font-sans font-semibold truncate max-w-[260px]">
                      {game.eco !== "—" ? `${game.eco} · ` : ""}
                      {game.openingName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(game.playedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${game.whiteName} vs ${game.blackName}`}
                    className="btn-chess-secondary p-2 text-[var(--text-muted)] hover:text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onAnalyzeGame(game)}
                    data-testid="linked-game-analyze-button"
                    className="btn-chess-primary px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t("linked.analyzeBtn")}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
