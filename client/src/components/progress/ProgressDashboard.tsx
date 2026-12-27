import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Flame,
  Puzzle,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ActivityLogState,
  AppLanguage,
  CoachPlayerProfile,
  GameReviewResult,
  LearningCourseProgress,
  PuzzleActivityState,
  PuzzleRushStats,
  RepertoireCourseOverrides,
} from "@shared/chess";
import type { TranslationKey } from "@/lib/i18n";
import { getLocalizedCopy } from "@/lib/learningHelpers";
import { PUZZLE_THEME_CATALOG } from "@/lib/puzzleSources";
import {
  computeProgressMetrics,
  type HeatmapCell,
  type RadarAxisKey,
} from "@/lib/progressAnalytics";

import { ShareCardModal } from "@/components/common/ShareCardModal";

export interface ProgressDashboardProps {
  language: AppLanguage;
  coachProfile: CoachPlayerProfile | null;
  savedGames: GameReviewResult[];
  puzzleActivity: PuzzleActivityState;
  rushStats: PuzzleRushStats;
  learningProgressMap: Record<string, LearningCourseProgress>;
  repertoireOverrides: Record<string, RepertoireCourseOverrides>;
  activityLog: ActivityLogState;
  linkedHandles?: Array<string | null | undefined>;
  playerName?: string;
  playerAvatarUrl?: string | null;
  onNavigateAnalyze: () => void;
  onNavigatePuzzles: () => void;
  onPracticeOpening: (courseId: string | null) => void;
  onSolveTheme: (themeId: string) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const HEATMAP_LEVEL_CLASSES: Record<HeatmapCell["level"], string> = {
  0: "bg-white/[0.045]",
  1: "bg-[#81B64C]/25",
  2: "bg-[#81B64C]/50",
  3: "bg-[#81B64C]/75",
  4: "bg-[#81B64C]",
};

function getAxisLabelKey(key: RadarAxisKey): TranslationKey {
  switch (key) {
    case "opening":
      return "progress.axis.opening";
    case "middlegame":
      return "progress.axis.middlegame";
    case "endgame":
      return "progress.axis.endgame";
    case "tactics":
      return "progress.axis.tactics";
    case "consistency":
      return "progress.axis.consistency";
    case "openingMastery":
      return "progress.axis.openingMastery";
  }
}

export function ProgressDashboard({
  language,
  coachProfile,
  savedGames,
  puzzleActivity,
  rushStats,
  learningProgressMap,
  repertoireOverrides,
  activityLog,
  linkedHandles = [],
  playerName,
  playerAvatarUrl,
  onNavigateAnalyze,
  onNavigatePuzzles,
  onPracticeOpening,
  onSolveTheme,
  t,
}: ProgressDashboardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [trendMode, setTrendMode] = useState<"accuracy" | "rating">("accuracy");
  const [gamesScope, setGamesScope] = useState<"mine" | "all">("mine");
  const [shareOpen, setShareOpen] = useState(false);

  const metrics = useMemo(
    () =>
      computeProgressMetrics({
        coachProfile,
        savedGames,
        puzzleActivity,
        rushStats,
        learningProgressMap,
        repertoireOverrides,
        activityLog,
        linkedHandles,
        gamesScope,
      }),
    [
      coachProfile,
      savedGames,
      puzzleActivity,
      rushStats,
      learningProgressMap,
      repertoireOverrides,
      activityLog,
      linkedHandles,
      gamesScope,
    ]
  );

  const themeTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const meta of PUZZLE_THEME_CATALOG) {
      map.set(meta.id, getLocalizedCopy(meta.title, language));
      map.set(meta.lichessAngle, getLocalizedCopy(meta.title, language));
    }
    return map;
  }, [language]);

  const radarData = useMemo(
    () =>
      metrics.radarAxes.map((axis) => ({
        key: axis.key,
        label: t(getAxisLabelKey(axis.key)),
        score: axis.hasData ? (axis.score ?? 0) : 0,
        displayScore: axis.hasData ? axis.score : null,
        hasData: axis.hasData,
      })),
    [metrics.radarAxes, t]
  );

  const fadeProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
      };

  const formattedDelta =
    metrics.puzzleRatingDelta === null
      ? null
      : metrics.puzzleRatingDelta > 0
        ? `+${metrics.puzzleRatingDelta}`
        : `${metrics.puzzleRatingDelta}`;

  return (
    <motion.div
      data-testid="progress-dashboard"
      {...fadeProps}
      className="w-full max-w-[1320px] mx-auto px-3 sm:px-5 lg:px-7 py-4 sm:py-6 space-y-5"
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#8B95F6] shrink-0" />
            <span>{t("progress.title")}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            {t("progress.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {metrics.hasLinkedAccounts && (
            <div
              role="group"
              aria-label={t("progress.scope.label")}
              data-testid="progress-scope-toggle"
              className="inline-flex items-center rounded-lg border border-white/[0.09] bg-[#1A1916] p-0.5"
            >
              <button
                type="button"
                aria-pressed={metrics.gamesScope === "mine"}
                data-testid="progress-scope-mine"
                onClick={() => setGamesScope("mine")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  metrics.gamesScope === "mine"
                    ? "bg-[#81B64C] text-[#141711]"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("progress.scope.mine")}
              </button>
              <button
                type="button"
                aria-pressed={metrics.gamesScope === "all"}
                data-testid="progress-scope-all"
                onClick={() => setGamesScope("all")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  metrics.gamesScope === "all"
                    ? "bg-[#8B95F6] text-[#141711]"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("progress.scope.all")}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onNavigateAnalyze}
            className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-xs font-medium text-[#A7E16C] flex items-center gap-1.5 interactive-surface"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t("section.analyze")}</span>
          </button>
          <button
            type="button"
            onClick={onNavigatePuzzles}
            className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-xs font-medium text-[#5EEAD4] flex items-center gap-1.5 interactive-surface"
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>{t("section.puzzles")}</span>
          </button>
          <button
            type="button"
            data-testid="progress-share-radar-btn"
            onClick={() => setShareOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-[#26C2A3]/45 bg-[#26C2A3]/16 hover:bg-[#26C2A3]/26 text-xs font-bold text-[#5EEAD4] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t("shareCard.radarAction")}</span>
          </button>
        </div>
      </header>

      {/* 1. Top KPI Strip (4 flat single-elevation cards) */}
      <section
        aria-label={t("progress.title")}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {/* Puzzle Rating */}
        <div
          data-testid="progress-kpi-rating"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 sm:p-4 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              {t("progress.kpi.puzzleRating")}
            </span>
            <Puzzle className="w-4 h-4 text-[#26C2A3] shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              dir="ltr"
              className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold text-white leading-none"
            >
              {metrics.puzzleRating}
            </span>
            {formattedDelta !== null ? (
              <span
                dir="ltr"
                className={`font-mono tabular-nums text-xs font-semibold ${
                  (metrics.puzzleRatingDelta ?? 0) >= 0
                    ? "text-[#81B64C]"
                    : "text-[#FF7769]"
                }`}
              >
                {formattedDelta}
              </span>
            ) : (
              <span dir="ltr" className="font-mono text-xs text-[var(--text-muted)]">
                —
              </span>
            )}
          </div>
        </div>

        {/* Daily Streak + XP */}
        <div
          data-testid="progress-kpi-streak"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 sm:p-4 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              {t("progress.kpi.streak")}
            </span>
            <Flame className="w-4 h-4 text-[#F59E0B] shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span
                dir="ltr"
                className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold text-white leading-none"
              >
                {metrics.dailyStreak}
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {t("progress.kpi.daysShort")}
              </span>
            </div>
            <span
              dir="ltr"
              className="font-mono tabular-nums text-xs font-medium text-[#FCD34D]"
            >
              {metrics.totalXp} XP
            </span>
          </div>
        </div>

        {/* Overall Accuracy */}
        <div
          data-testid="progress-kpi-accuracy"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 sm:p-4 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              {t("progress.kpi.accuracy")}
            </span>
            <Target className="w-4 h-4 text-[#81B64C] shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              dir="ltr"
              className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold text-white leading-none"
            >
              {metrics.overallAccuracyPct !== null
                ? `${metrics.overallAccuracyPct}%`
                : "—"}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] truncate">
              {metrics.accuracyTrend.length > 0
                ? t("progress.kpi.gamesCount", { count: metrics.accuracyTrend.length })
                : t("progress.kpi.noGamesYet")}
            </span>
          </div>
        </div>

        {/* Rush Best */}
        <div
          data-testid="progress-kpi-rush"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 sm:p-4 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              {t("progress.kpi.rushBest")}
            </span>
            <Trophy className="w-4 h-4 text-[#8B95F6] shrink-0" />
          </div>
          <div className="flex items-baseline gap-3">
            <div className="flex items-baseline gap-1">
              <span
                dir="ltr"
                className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold text-white leading-none"
              >
                {metrics.rushBestBlitz3}
              </span>
              <span dir="ltr" className="text-[10.5px] font-medium text-[var(--text-muted)]">
                3m
              </span>
            </div>
            <span className="text-[var(--text-muted)]/60">/</span>
            <div className="flex items-baseline gap-1">
              <span
                dir="ltr"
                className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#C7CEFF] leading-none"
              >
                {metrics.rushBestSurvival}
              </span>
              <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                {t("progress.kpi.survivalShort")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2 & 3. Main Charts Grid (Radar + Accuracy/Rating Trend) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Phase & Skill Radar */}
        <div
          data-testid="progress-radar-card"
          className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 sm:p-5 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-white">
                {t("progress.radar.title")}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {t("progress.radar.subtitle")}
              </p>
            </div>
          </div>

          {!metrics.hasAnyRadarData ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center px-4 gap-3">
              <Activity className="w-8 h-8 text-[#8B95F6]/50" />
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-[260px] leading-relaxed">
                {t("progress.radar.empty")}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onNavigateAnalyze}
                  className="px-3 py-1.5 rounded-lg bg-[#81B64C]/18 hover:bg-[#81B64C]/28 text-[#B9EA85] text-xs font-semibold interactive-surface"
                >
                  {t("section.analyze")}
                </button>
                <button
                  type="button"
                  onClick={onNavigatePuzzles}
                  className="px-3 py-1.5 rounded-lg bg-[#26C2A3]/18 hover:bg-[#26C2A3]/28 text-[#5EEAD4] text-xs font-semibold interactive-surface"
                >
                  {t("section.puzzles")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="w-full h-[250px] sm:h-[268px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.1)" />
                    <PolarAngleAxis
                      dataKey="label"
                      tick={{ fill: "#B8B5AD", fontSize: 11 }}
                    />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={false}
                      axisLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as (typeof radarData)[number];
                        return (
                          <div className="rounded-lg border border-white/15 bg-[#1B1A17]/95 px-2.5 py-1.5 text-xs shadow-xl">
                            <div className="text-[var(--text-secondary)]">
                              {item.label}
                            </div>
                            <div
                              dir="ltr"
                              className="font-mono tabular-nums font-bold text-[#C7CEFF] mt-0.5"
                            >
                              {item.hasData && item.displayScore !== null
                                ? `${item.displayScore}%`
                                : t("progress.radar.noDataShort")}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Radar
                      dataKey="score"
                      stroke="#8B95F6"
                      strokeWidth={2}
                      fill="#8B95F6"
                      fillOpacity={0.28}
                      animationDuration={350}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              {/* Clean axis readout so missing axes show "—" instead of implying 0% */}
              <div className="mt-2 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-x-3 gap-y-2">
                {metrics.radarAxes.map((axis) => (
                  <div
                    key={axis.key}
                    className="flex items-center justify-between gap-1 text-[11px]"
                  >
                    <span className="text-[var(--text-muted)] truncate">
                      {t(getAxisLabelKey(axis.key))}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                        axis.hasData ? "text-white" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {axis.hasData && axis.score !== null ? `${axis.score}%` : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Accuracy & Puzzle Rating Trend */}
        <div
          data-testid="progress-trend-card"
          className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 sm:p-5 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#81B64C]" />
                <span>{t("progress.trend.title")}</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {trendMode === "accuracy"
                  ? t("progress.trend.accuracySubtitle")
                  : t("progress.trend.ratingSubtitle")}
              </p>
            </div>

            <div
              role="group"
              aria-label={t("progress.trend.title")}
              className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#1A1916] p-0.5"
            >
              <button
                type="button"
                aria-pressed={trendMode === "accuracy"}
                data-testid="progress-trend-tab-accuracy"
                onClick={() => setTrendMode("accuracy")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  trendMode === "accuracy"
                    ? "bg-[#81B64C] text-[#141711]"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("progress.trend.tabAccuracy")}
              </button>
              <button
                type="button"
                aria-pressed={trendMode === "rating"}
                data-testid="progress-trend-tab-rating"
                onClick={() => setTrendMode("rating")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  trendMode === "rating"
                    ? "bg-[#26C2A3] text-[#0D1A17]"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {t("progress.trend.tabRating")}
              </button>
            </div>
          </div>

          {trendMode === "accuracy" ? (
            metrics.accuracyTrend.length === 0 ? (
              <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center gap-2.5 px-4">
                <Target className="w-7 h-7 text-[#81B64C]/50" />
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-[320px]">
                  {metrics.gamesScope === "mine" && metrics.allGamesCount > 0
                    ? t("progress.trend.emptyMyGames")
                    : t("progress.trend.emptyAccuracy")}
                </p>
                {metrics.gamesScope === "mine" && metrics.allGamesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setGamesScope("all")}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition-colors"
                  >
                    {t("progress.trend.showAllBtn")}
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full h-[268px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={metrics.accuracyTrend}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="mirqabAccFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#81B64C" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#81B64C" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: "#8E8B82", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: "#8E8B82", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as (typeof metrics.accuracyTrend)[number];
                        return (
                          <div className="rounded-lg border border-white/15 bg-[#1B1A17]/95 px-3 py-2 text-xs shadow-xl space-y-0.5 max-w-[220px]">
                            <div className="flex items-center justify-between gap-3">
                              <span dir="ltr" className="font-mono text-[10.5px] text-[var(--text-muted)]">
                                {pt.date}
                              </span>
                              <span dir="ltr" className="font-mono tabular-nums font-bold text-[#A7E16C]">
                                {pt.value}%
                              </span>
                            </div>
                            <div className="text-white truncate">{pt.opponent}</div>
                            {pt.opening !== "—" && (
                              <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                                {pt.opening}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#81B64C"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#mirqabAccFill)"
                      animationDuration={350}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )
          ) : metrics.puzzleRatingTrend.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center gap-2 px-4">
              <Puzzle className="w-7 h-7 text-[#26C2A3]/50" />
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-[300px]">
                {t("progress.trend.emptyRating")}
              </p>
            </div>
          ) : (
            <div className="w-full h-[268px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={metrics.puzzleRatingTrend}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#8E8B82", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={["dataMin - 25", "dataMax + 25"]}
                    tick={{ fill: "#8E8B82", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof metrics.puzzleRatingTrend)[number];
                      const themeLabel = pt.theme
                        ? themeTitleById.get(pt.theme) ?? pt.theme
                        : null;
                      return (
                        <div className="rounded-lg border border-white/15 bg-[#1B1A17]/95 px-3 py-2 text-xs shadow-xl space-y-0.5">
                          <div className="flex items-center justify-between gap-3">
                            <span dir="ltr" className="font-mono text-[10.5px] text-[var(--text-muted)]">
                              {pt.date}
                            </span>
                            <span dir="ltr" className="font-mono tabular-nums font-bold text-[#5EEAD4]">
                              {pt.value}
                              {pt.delta !== null && (
                                <span
                                  className={`ms-1.5 text-[10.5px] ${
                                    pt.delta >= 0 ? "text-[#81B64C]" : "text-[#FF7769]"
                                  }`}
                                >
                                  {pt.delta >= 0 ? `+${pt.delta}` : pt.delta}
                                </span>
                              )}
                            </span>
                          </div>
                          {themeLabel && (
                            <div className="text-[10.5px] text-[var(--text-secondary)]">
                              {themeLabel}
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#26C2A3"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: "#26C2A3", strokeWidth: 0 }}
                    activeDot={{ r: 4.5, fill: "#5EEAD4" }}
                    animationDuration={350}
                    isAnimationActive={!prefersReducedMotion}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* 4. Actionable Weaknesses (Weakest 3 Openings + Weakest 3 Tactical Themes) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weakest Openings */}
        <div
          data-testid="progress-weak-openings"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#F59E0B]" />
                <span>{t("progress.weakOpenings.title")}</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {t("progress.weakOpenings.subtitle")}
              </p>
            </div>
          </div>

          {metrics.weakestOpenings.length === 0 ? (
            <div className="py-7 text-center text-xs text-[var(--text-muted)]">
              {t("progress.weakOpenings.empty")}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {metrics.weakestOpenings.map((op) => (
                <li
                  key={`${op.eco}-${op.openingName}-${op.color}`}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        dir="ltr"
                        className="font-mono text-[10.5px] font-semibold text-[#FCD34D] shrink-0"
                      >
                        {op.eco}
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-white truncate">
                        {op.openingName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F59E0B]"
                          style={{ width: `${Math.max(4, op.winRatePct)}%` }}
                        />
                      </div>
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0"
                      >
                        {op.winRatePct}%
                      </span>
                      <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">
                        {t("progress.kpi.gamesCount", { count: op.gamesCount })}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPracticeOpening(op.mappedCourseId)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 text-[#FCD34D] text-[11px] font-semibold flex items-center gap-1 interactive-surface"
                  >
                    <span>{t("progress.weakOpenings.cta")}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Weakest Tactical Themes */}
        <div
          data-testid="progress-weak-themes"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Puzzle className="w-4 h-4 text-[#26C2A3]" />
                <span>{t("progress.weakThemes.title")}</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {t("progress.weakThemes.subtitle")}
              </p>
            </div>
          </div>

          {metrics.weakestThemes.length === 0 ? (
            <div className="py-7 text-center text-xs text-[var(--text-muted)]">
              {t("progress.weakThemes.empty")}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {metrics.weakestThemes.map((item) => {
                const label = themeTitleById.get(item.themeId) ?? item.themeId;
                return (
                  <li
                    key={item.themeId}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs sm:text-[13px] font-semibold text-white truncate">
                          {label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#26C2A3]"
                            style={{ width: `${Math.max(4, item.accuracyPct)}%` }}
                          />
                        </div>
                        <span
                          dir="ltr"
                          className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0"
                        >
                          {item.accuracyPct}%
                        </span>
                        <span
                          dir="ltr"
                          className="font-mono tabular-nums text-[10.5px] text-[var(--text-muted)] shrink-0"
                        >
                          {item.solved}/{item.attempts}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSolveTheme(item.themeId)}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#26C2A3]/15 hover:bg-[#26C2A3]/25 text-[#5EEAD4] text-[11px] font-semibold flex items-center gap-1 interactive-surface"
                    >
                      <span>{t("progress.weakThemes.cta")}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* 5. 12-Week Activity Heatmap */}
      <section
        data-testid="progress-heatmap-card"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">
              {t("progress.heatmap.title")}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {t("progress.heatmap.subtitle", { count: metrics.heatmapTotalActions })}
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
            <span>{t("progress.heatmap.less")}</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] ${HEATMAP_LEVEL_CLASSES[lvl]}`}
                aria-hidden="true"
              />
            ))}
            <span>{t("progress.heatmap.more")}</span>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="w-full md:flex-1 overflow-x-auto pb-1">
            <div
              dir="ltr"
              className="grid grid-cols-12 gap-1.5 w-full min-w-[300px]"
              role="img"
              aria-label={t("progress.heatmap.title")}
            >
              {metrics.heatmapWeeks.map((week, weekIdx) => (
                <div key={weekIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((cell) => (
                    <div
                      key={cell.date}
                      title={`${cell.date} · ${cell.count}`}
                      data-date={cell.date}
                      data-count={cell.count}
                      className={`h-3.5 sm:h-4 w-full rounded-[3px] transition-colors ${HEATMAP_LEVEL_CLASSES[cell.level]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center gap-3 md:gap-2 shrink-0 md:ps-4 md:border-s md:border-[var(--border-subtle)] text-xs">
            <div className="text-start md:text-end">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {t("progress.kpi.streak")}
              </div>
              <div
                dir="ltr"
                className="font-mono tabular-nums text-base font-bold text-[#FCD34D]"
              >
                {metrics.dailyStreak}
              </div>
            </div>
            <div className="text-start md:text-end">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {t("progress.axis.consistency")}
              </div>
              <div
                dir="ltr"
                className="font-mono tabular-nums text-base font-bold text-[#81B64C]"
              >
                {metrics.heatmapWeeks.flat().filter((c) => c.count > 0).length}/84
              </div>
            </div>
          </div>
        </div>
      </section>

      <ShareCardModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        payload={{
          template: "weekly_progress",
          puzzleRating: metrics.puzzleRating,
          puzzleRatingDelta: metrics.puzzleRatingDelta,
          overallAccuracyPct: metrics.overallAccuracyPct,
          dailyStreak: metrics.dailyStreak,
          totalXp: metrics.totalXp,
          openingScore:
            metrics.radarAxes.find((a) => a.key === "opening")?.score ?? null,
          middlegameScore:
            metrics.radarAxes.find((a) => a.key === "middlegame")?.score ?? null,
          endgameScore:
            metrics.radarAxes.find((a) => a.key === "endgame")?.score ?? null,
          rushBestBlitz3: metrics.rushBestBlitz3,
          playerName:
            playerName?.trim() ||
            linkedHandles.find((h) => h && h.trim())?.trim() ||
            t("app.name"),
          avatarUrl: playerAvatarUrl ?? null,
        }}
      />
    </motion.div>
  );
}
