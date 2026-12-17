import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Cpu,
  Database,
  Link2,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import type { BulkProfilingProgress } from "@/lib/bulkGameProfiler";
import { sanitizeExternalUsername } from "@/lib/externalChessApi";
import { useLanguage } from "@/contexts/LanguageContext";

const PRESET_COUNTS = [100, 200, 300, 500] as const;

interface BulkProfilerSetupProps {
  linkedLichessUsername: string | null;
  linkedChessComUsername: string | null;
  hasExistingProfile: boolean;
  isRunning: boolean;
  isPaused: boolean;
  progress: BulkProfilingProgress | null;
  errorMessage: string | null;
  onStartProfiling: (params: {
    lichess: string | null;
    chesscom: string | null;
    targetGamesCount: number;
  }) => void;
  onTogglePause: () => void;
  onCancel: () => void;
  onBackToChat?: () => void;
}

export function BulkProfilerSetup({
  linkedLichessUsername,
  linkedChessComUsername,
  hasExistingProfile,
  isRunning,
  isPaused,
  progress,
  errorMessage,
  onStartProfiling,
  onTogglePause,
  onCancel,
  onBackToChat,
}: BulkProfilerSetupProps) {
  const { t } = useLanguage();
  const [lichessInput, setLichessInput] = useState(
    linkedLichessUsername ?? ""
  );
  const [chessComInput, setChessComInput] = useState(
    linkedChessComUsername ?? ""
  );
  const [targetGamesCount, setTargetGamesCount] = useState<number>(200);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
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

    if (!cleanLi && !cleanCc) {
      setValidationError(t("coach2.setup.needAccount"));
      return;
    }

    onStartProfiling({
      lichess: cleanLi,
      chesscom: cleanCc,
      targetGamesCount,
    });
  };

  const stagePercent = (() => {
    if (!progress) return 0;
    if (progress.stage === "fetching") {
      return Math.min(
        25,
        Math.round(
          (progress.fetchedCount / Math.max(1, progress.targetCount)) * 25
        )
      );
    }
    if (progress.stage === "scanning") {
      return (
        25 +
        Math.min(
          20,
          Math.round(
            (progress.scannedCount / Math.max(1, progress.fetchedCount)) * 20
          )
        )
      );
    }
    if (progress.stage === "evaluating" || progress.stage === "deepening") {
      return (
        45 +
        Math.min(
          52,
          Math.round(
            (progress.evaluatedCount / Math.max(1, progress.totalToEvaluate)) *
              52
          )
        )
      );
    }
    return 99;
  })();

  const stageLabel = progress
    ? t(`coach2.progress.${progress.stage}`)
    : t("coach2.progress.fetching");

  return (
    <section
      data-testid="coach-bulk-setup"
      className="w-full max-w-[920px] mx-auto space-y-4"
    >
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#81B64C]/20 border border-[#81B64C]/40 flex items-center justify-center text-[#A7E16C] shrink-0">
              <Bot className="w-5 h-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-white text-balance">
                {hasExistingProfile
                  ? t("coach2.setup.reanalyzeTitle")
                  : t("coach2.setup.welcomeTitle")}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                {t("coach2.setup.subtitle")}
              </p>
            </div>
          </div>

          {hasExistingProfile && onBackToChat && !isRunning && (
            <button
              type="button"
              onClick={onBackToChat}
              data-testid="coach-back-to-chat"
              className="btn-chess-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t("coach2.setup.backToChat")}</span>
            </button>
          )}
        </div>

        {!isRunning ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Step 1: Confirm or link accounts */}
            <div className="space-y-3 pt-1 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-xs font-bold text-white pt-3">
                <Link2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <span>{t("coach2.setup.step1")}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="coach-lichess-input"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t("linked.lichessLabel")}
                  </label>
                  <input
                    id="coach-lichess-input"
                    type="text"
                    dir="ltr"
                    value={lichessInput}
                    onChange={(e) => setLichessInput(e.target.value)}
                    placeholder={t("linked.lichessPlaceholder")}
                    data-testid="coach-lichess-input"
                    className="w-full rounded-lg bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3 py-2.5 text-xs text-white placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="coach-chesscom-input"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t("linked.chesscomLabel")}
                  </label>
                  <input
                    id="coach-chesscom-input"
                    type="text"
                    dir="ltr"
                    value={chessComInput}
                    onChange={(e) => setChessComInput(e.target.value)}
                    placeholder={t("linked.chesscomPlaceholder")}
                    data-testid="coach-chesscom-input"
                    className="w-full rounded-lg bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-3 py-2.5 text-xs text-white placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Select bulk game count (100 - 500) */}
            <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span>{t("coach2.setup.step2")}</span>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-[#A7E16C]">
                  {t("coach2.setup.gamesSelected", { count: targetGamesCount })}
                </span>
              </div>

              <div className="space-y-3">
                <input
                  type="range"
                  min={100}
                  max={500}
                  step={50}
                  value={targetGamesCount}
                  onChange={(e) => setTargetGamesCount(Number(e.target.value))}
                  aria-label={t("coach2.setup.step2")}
                  data-testid="coach-games-slider"
                  className="w-full accent-[#81B64C] cursor-pointer"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_COUNTS.map((preset) => {
                    const active = targetGamesCount === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTargetGamesCount(preset)}
                        data-testid={`coach-preset-${preset}`}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-mono tabular-nums font-bold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-[#81B64C] text-[#141711] shadow-xs"
                            : "bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)]"
                        }`}
                      >
                        {t("coach2.setup.presetLabel", { count: preset })}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {(validationError || errorMessage) && (
              <div
                role="alert"
                data-testid="coach-setup-error"
                className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 px-3.5 py-2.5 text-xs text-[#FECACA] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError || errorMessage}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-[var(--text-muted)]">
                {t("coach2.setup.twoStageHint")}
              </div>

              <button
                type="submit"
                data-testid="coach-start-profiling-button"
                className="btn-chess-primary px-5 py-2.5 text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {t("coach2.setup.startBtn", { count: targetGamesCount })}
                </span>
              </button>
            </div>
          </form>
        ) : (
          /* Active Two-Stage Progress View */
          <div
            data-testid="coach-profiling-progress"
            className="space-y-4 pt-3 border-t border-[var(--border-subtle)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                <Loader2
                  className={`w-4 h-4 text-[#81B64C] shrink-0 ${
                    isPaused ? "" : "animate-spin"
                  }`}
                />
                <span>
                  {isPaused ? t("coach2.progress.paused") : stageLabel}
                </span>
              </div>
              <span className="font-mono tabular-nums text-xs font-bold text-[#A7E16C]">
                {stagePercent}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
              <div
                className="h-full bg-[#81B64C] transition-all duration-200"
                style={{ width: `${Math.max(4, stagePercent)}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] px-3 py-2.5 flex items-center gap-2.5">
                <Database className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t("coach2.progress.stage1Title")}
                  </div>
                  <div className="font-mono tabular-nums font-bold text-white">
                    {progress?.fetchedCount ?? 0} /{" "}
                    {progress?.targetCount ?? targetGamesCount}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] px-3 py-2.5 flex items-center gap-2.5">
                <SlidersHorizontal className="w-4 h-4 text-[#F7C631] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t("coach2.progress.scannedLabel")}
                  </div>
                  <div className="font-mono tabular-nums font-bold text-white">
                    {progress?.scannedCount ?? 0}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[var(--surface-2)]/60 border border-[var(--border-subtle)] px-3 py-2.5 flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-[#A7E16C] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t("coach2.progress.stage2Title")}
                  </div>
                  <div className="font-mono tabular-nums font-bold text-white">
                    {progress?.evaluatedCount ?? 0} /{" "}
                    {progress?.totalToEvaluate || "—"}
                  </div>
                </div>
              </div>
            </div>

            {progress?.currentLabel && (
              <div className="text-xs text-[var(--text-muted)] truncate">
                {progress.currentLabel}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onTogglePause}
                data-testid="coach-pause-button"
                className="btn-chess-secondary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                {isPaused ? (
                  <Play className="w-3.5 h-3.5 text-[#81B64C]" />
                ) : (
                  <Pause className="w-3.5 h-3.5 text-[#F7C631]" />
                )}
                <span>
                  {isPaused
                    ? t("coach2.progress.resumeBtn")
                    : t("coach2.progress.pauseBtn")}
                </span>
              </button>

              <button
                type="button"
                onClick={onCancel}
                data-testid="coach-cancel-button"
                className="px-3.5 py-2 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs font-semibold text-[#FECACA] hover:bg-[#EF4444]/25 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                <span>{t("coach2.progress.cancelBtn")}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
