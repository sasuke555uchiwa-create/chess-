import React, { useRef, useState } from "react";
import {
  BookOpen,
  ClipboardPaste,
  FileUp,
  Link2,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  UserSearch,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AnalysisMode,
  ChessComUserGame,
  ImportedGameResponse,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { SAMPLE_TRAINING_PGN } from "@/lib/pgnUtils";

export interface LoadedGameMeta {
  source?: "chesscom" | "lichess" | "pgn";
  whiteAvatar?: string | null;
  blackAvatar?: string | null;
  whiteTitle?: string | null;
  blackTitle?: string | null;
  initialPly?: number;
  autoPracticePly?: number;
}

interface ImportPanelProps {
  pgnInput: string;
  onPgnInputChange: (val: string) => void;
  onLoadAndAnalyze: (
    pgn: string,
    autoAnalyze?: boolean,
    meta?: LoadedGameMeta
  ) => void;
  isAnalyzing: boolean;
  analysisMode?: AnalysisMode;
  onAnalysisModeChange?: (mode: AnalysisMode) => void;
}

export function ImportPanel({
  pgnInput,
  onPgnInputChange,
  onLoadAndAnalyze,
  isAnalyzing,
  analysisMode = "standard",
  onAnalysisModeChange,
}: ImportPanelProps) {
  const { language, t, dir } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pgnTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [userGames, setUserGames] = useState<ChessComUserGame[]>([]);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [loadingUser, setLoadingUser] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setErrorMsg(null);
    setLoadingUrl(true);
    try {
      const res = await fetch("/api/import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim(), language }),
      });
      const data = (await res.json()) as Partial<ImportedGameResponse> & {
        error?: string;
      };
      if (!res.ok || !data.pgn) {
        setErrorMsg(data.error || t("import.errUrl"));
        return;
      }
      onPgnInputChange(data.pgn);
      onLoadAndAnalyze(data.pgn, true, {
        source: data.source,
        whiteAvatar: data.whiteAvatar,
        blackAvatar: data.blackAvatar,
        whiteTitle: data.whiteTitle,
        blackTitle: data.blackTitle,
      });
    } catch {
      setErrorMsg(t("import.errUrlNetwork"));
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleSearchChessComUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setErrorMsg(null);
    setLoadingUser(true);
    setUserGames([]);
    try {
      const res = await fetch(
        `/api/import/chesscom-user/${encodeURIComponent(usernameInput.trim())}?language=${encodeURIComponent(language)}`
      );
      const data = (await res.json()) as {
        games?: ChessComUserGame[];
        error?: string;
      };
      if (!res.ok || !data.games) {
        setErrorMsg(data.error || t("import.errUser"));
        return;
      }
      setUserGames(data.games);
    } catch {
      setErrorMsg(t("import.errUserNetwork"));
    } finally {
      setLoadingUser(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      if (!text.trim()) {
        setErrorMsg(t("import.errEmptyFile"));
        return;
      }
      onPgnInputChange(text);
      onLoadAndAnalyze(text, true);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handlePastePgn = async () => {
    setErrorMsg(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
        const clipText = await navigator.clipboard.readText();
        if (clipText.trim()) {
          onPgnInputChange(clipText);
          toast.success(t("import.pastedToast"));
          return;
        }
      }
      pgnTextareaRef.current?.focus();
      toast.info(t("import.pasteEmptyToast"));
    } catch {
      pgnTextareaRef.current?.focus();
      toast.info(t("import.pasteFallback"));
    }
  };

  const handleClearPgn = () => {
    setErrorMsg(null);
    onPgnInputChange("");
    pgnTextareaRef.current?.focus();
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/45 px-3 py-2 text-xs text-[#FECACA]"
        >
          {errorMsg}
        </div>
      )}

      {/* Import by URL */}
      <form onSubmit={handleImportUrl} className="space-y-2">
        <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          {t("import.urlLabel")}
        </label>
        <div className="flex gap-1.5">
          <input
            type="url"
            dir="ltr"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={t("import.urlPlaceholder")}
            className={`flex-1 min-w-0 h-10 rounded-lg bg-[var(--background)] border border-[var(--border-strong)] px-3 py-2 text-[13px] leading-6 ${
              urlInput ? "font-mono" : "font-sans"
            } text-white placeholder:font-sans placeholder:text-[var(--text-muted)]/65 focus:outline-none focus:border-[var(--accent-primary)]`}
          />
          <button
            type="submit"
            disabled={loadingUrl || !urlInput.trim()}
            className="h-10 px-3.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 text-xs font-semibold text-[var(--accent-primary)] border border-[var(--border-subtle)] shrink-0 flex items-center gap-1 whitespace-nowrap"
          >
            {loadingUrl ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              t("import.fetchBtn")
            )}
          </button>
        </div>
      </form>

      {/* Import by Chess.com Username */}
      <form onSubmit={handleSearchChessComUser} className="space-y-2">
        <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
          <UserSearch className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          {t("import.userLabel")}
        </label>
        <div className="flex gap-1.5">
          <input
            type="text"
            dir={usernameInput ? "ltr" : dir}
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder={t("import.userPlaceholder")}
            className={`flex-1 min-w-0 h-10 rounded-lg bg-[var(--background)] border border-[var(--border-strong)] px-3 py-2 text-[13px] leading-6 ${
              usernameInput ? "font-mono" : "font-sans"
            } text-white placeholder:font-sans placeholder:text-[var(--text-muted)]/65 focus:outline-none focus:border-[var(--accent-primary)]`}
          />
          <button
            type="submit"
            disabled={loadingUser || !usernameInput.trim()}
            className="h-10 px-3.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 text-xs font-semibold text-[var(--accent-primary)] border border-[var(--border-subtle)] shrink-0 flex items-center gap-1 whitespace-nowrap"
          >
            {loadingUser ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              t("import.searchBtn")
            )}
          </button>
        </div>

        {userGames.length > 0 && (
          <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)] p-2">
            {userGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onPgnInputChange(g.pgn);
                  onLoadAndAnalyze(g.pgn, true, {
                    source: "chesscom",
                    whiteAvatar: g.whiteAvatar ?? g.white.avatar ?? null,
                    blackAvatar: g.blackAvatar ?? g.black.avatar ?? null,
                    whiteTitle: g.whiteTitle ?? g.white.title ?? null,
                    blackTitle: g.blackTitle ?? g.black.title ?? null,
                  });
                }}
                className="w-full text-start rounded-md bg-[var(--surface-1)] hover:bg-[var(--surface-2)] px-2.5 py-2 text-xs border border-[var(--border-subtle)]"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-primary)]">
                  <span className="truncate" dir="ltr">
                    {g.whiteTitle || g.white.title ? `[${g.whiteTitle || g.white.title}] ` : ""}
                    {g.white.username} ({g.white.rating}) ×{" "}
                    {g.blackTitle || g.black.title ? `[${g.blackTitle || g.black.title}] ` : ""}
                    {g.black.username} ({g.black.rating})
                  </span>
                  <span className="text-[11px] text-[var(--accent-primary)] shrink-0">
                    {g.timeClass}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* PGN Paste & File Upload */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            {t("import.pgnLabel")}
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePastePgn}
              aria-label={t("import.pasteBtn")}
              title={t("import.pasteTitle")}
              className="px-2 py-1 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[11px] text-[var(--accent-primary)] flex items-center gap-1 border border-[var(--border-subtle)] whitespace-nowrap"
            >
              <ClipboardPaste className="w-3 h-3" />
              {t("import.pasteBtn")}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1 rounded bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[11px] text-[var(--text-secondary)] flex items-center gap-1 border border-[var(--border-subtle)] whitespace-nowrap"
            >
              <FileUp className="w-3 h-3 text-[var(--accent-primary)]" />
              {t("import.fileBtn")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pgn,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="relative">
          <textarea
            ref={pgnTextareaRef}
            dir="ltr"
            rows={5}
            value={pgnInput}
            onChange={(e) => onPgnInputChange(e.target.value)}
            placeholder={t("import.pgnPlaceholder")}
            className="w-full rounded-lg bg-[var(--background)] border border-[var(--border-strong)] p-2.5 pb-10 text-xs leading-5 font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 focus:outline-none focus:border-[var(--accent-primary)] resize-y"
          />
          <button
            type="button"
            disabled={pgnInput.length === 0}
            onClick={handleClearPgn}
            aria-label={t("import.clear")}
            title={t("import.clear")}
            className="absolute bottom-2.5 end-3 z-10 px-2.5 py-1 rounded-md bg-[var(--surface-2)]/95 hover:bg-[#CA3431]/25 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-semibold text-[#FCA5A5] disabled:text-[var(--text-muted)] border border-[#CA3431]/40 disabled:border-[var(--border-subtle)] shadow-sm flex items-center gap-1 whitespace-nowrap"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t("import.clear")}</span>
          </button>
        </div>

        {onAnalysisModeChange && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
              {t("import.modeTitle")}
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => onAnalysisModeChange("standard")}
                aria-pressed={analysisMode === "standard"}
                data-testid="import-mode-standard"
                className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  analysisMode === "standard"
                    ? "bg-[var(--accent-primary)] text-white font-bold"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("analysis.standardMode")}
              </button>
              <button
                type="button"
                onClick={() => onAnalysisModeChange("deep")}
                aria-pressed={analysisMode === "deep"}
                data-testid="import-mode-deep"
                className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  analysisMode === "deep"
                    ? "bg-[var(--accent-primary)] text-white font-bold"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("analysis.deepMode")}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={isAnalyzing || !pgnInput.trim()}
            onClick={() => onLoadAndAnalyze(pgnInput, true)}
            className="btn-chess-primary w-full py-2.5 px-4 disabled:opacity-45 disabled:cursor-not-allowed text-sm flex items-center justify-center gap-2"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{t("import.submitPgn")}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!pgnInput.trim()}
              onClick={() => onLoadAndAnalyze(pgnInput, false)}
              className="py-2 px-3 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-40 text-xs font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              {t("import.browseOnly")}
            </button>

            <button
              type="button"
              onClick={() => {
                onPgnInputChange(SAMPLE_TRAINING_PGN);
                onLoadAndAnalyze(SAMPLE_TRAINING_PGN, true);
              }}
              className="py-2 px-3 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-semibold text-[var(--accent-primary)] border border-[var(--border-subtle)] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {t("import.trainingGame")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
