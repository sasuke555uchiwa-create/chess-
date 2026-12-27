import React from "react";
import { motion } from "framer-motion";
import {
  CalendarClock,
  Crown,
  Flame,
  Play,
  Plus,
  Shield,
  Sparkles,
  Trophy,
} from "lucide-react";
import type {
  CoachPlayerProfile,
  LearningCourseProgress,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  getCoursePreviewFen,
  getLocalizedCopy,
  type LearnCourseCategory,
  type OpeningCourseDefinition,
  type OpeningCourseNode,
} from "@/lib/openingCourses";
import {
  isSkillRecommendedForProfile,
  SKILL_COURSES,
  SKILL_GROUPS,
} from "@/lib/skillCourses";
import type { BoardThemeKey, PieceStyleKey } from "@/lib/preferences";
import { MiniChessBoard } from "@/components/MiniChessBoard";

interface LearnHubViewProps {
  hubCategory: LearnCourseCategory;
  onChangeHubCategory: (category: LearnCourseCategory) => void;
  dailyWorkout: { goal: number; completedIds: string[] };
  dailyTarget: {
    course: OpeningCourseDefinition;
    node: OpeningCourseNode;
    isWeakestMatch: boolean;
  };
  totalStreak: number;
  totalXp: number;
  dueSrsCount: number;
  dueItemsCount: number;
  progressMap: Record<string, LearningCourseProgress>;
  coachProfile: CoachPlayerProfile | null;
  whiteCourses: OpeningCourseDefinition[];
  blackCourses: OpeningCourseDefinition[];
  pawnEndgameCourses: OpeningCourseDefinition[];
  pieceEndgameCourses: OpeningCourseDefinition[];
  personalCourse: OpeningCourseDefinition;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  ForwardIcon: React.ComponentType<{ className?: string }>;
  onStartDailyWorkout: () => void;
  onStartDueReview: () => void;
  onOpenCourse: (courseId: string) => void;
  onOpenCatalog?: (preferredSide: "w" | "b") => void;
  inlineFundamentalsNode?: React.ReactNode;
  inlineEndgamesNode?: React.ReactNode;
}

export function LearnHubView({
  hubCategory,
  onChangeHubCategory,
  dailyWorkout,
  dailyTarget,
  totalStreak,
  totalXp,
  dueSrsCount,
  dueItemsCount,
  progressMap,
  coachProfile,
  whiteCourses,
  blackCourses,
  pawnEndgameCourses,
  pieceEndgameCourses,
  personalCourse,
  themeKey,
  pieceStyle,
  ForwardIcon,
  onStartDailyWorkout,
  onStartDueReview,
  onOpenCourse,
  onOpenCatalog,
  inlineFundamentalsNode,
  inlineEndgamesNode,
}: LearnHubViewProps) {
  const { language, t } = useLanguage();

  const workoutDone = Math.min(dailyWorkout.goal, dailyWorkout.completedIds.length);
  const workoutPct = Math.round((workoutDone / dailyWorkout.goal) * 100);

  const renderCourseCard = (course: OpeningCourseDefinition) => {
    const prog = progressMap[course.id];
    const doneCount = prog?.completedNodes?.length ?? 0;
    const totalCount = Math.max(1, course.nodes.length);
    const hasStarted = doneCount > 0;
    const isMastered = doneCount >= totalCount;
    const isSkill = course.category === "skills";
    const isRecommended =
      isSkill && isSkillRecommendedForProfile(course, coachProfile);
    const isBonus = Boolean(course.isFunBonus);
    const previewFen = getCoursePreviewFen(course);
    const ringPct = Math.min(100, Math.round((doneCount / totalCount) * 100));
    const ringR = 11;
    const ringCirc = 2 * Math.PI * ringR;
    const ringOffset = ringCirc - (ringCirc * ringPct) / 100;

    return (
      <button
        key={course.id}
        type="button"
        data-testid={`learn-course-card-${course.id}`}
        onClick={() => onOpenCourse(course.id)}
        className={`group relative rounded-xl p-2.5 sm:p-3 text-start flex flex-col gap-2 transition-colors active:scale-[0.98] ${
          isBonus
            ? "bg-gradient-to-br from-[#332914] to-[#231E15] hover:from-[#3D3118] border border-[#F59E0B]/60 hover:border-[#FBBF24]"
            : "bg-[var(--surface-1)] hover:bg-[#2E2D29] border border-[var(--border-subtle)] hover:border-[#81B64C]/55"
        }`}
      >
        {/* Top row: Title + Badge/Ring side-by-side with zero overlap */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div
              className={`text-xs sm:text-sm font-bold truncate transition-colors ${
                isBonus
                  ? "text-[#FDE68A] group-hover:text-[#FEF08A]"
                  : "text-white group-hover:text-[#A7E16C]"
              }`}
            >
              {getLocalizedCopy(course.title, language)}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5 flex-wrap">
              <span>{course.eco}</span>
              <span aria-hidden="true">·</span>
              <span>{course.nodes.length}</span>
              {isRecommended && (
                <span
                  data-testid={`learn-skill-recommended-${course.id}`}
                  className="font-sans px-1.5 py-0.2 rounded bg-[#81B64C]/22 border border-[#81B64C]/45 text-[#A7E16C] text-[9px] font-bold"
                >
                  {t("learn.skill.recommendedBadge")}
                </span>
              )}
            </div>
          </div>

          {isSkill ? (
            <div className="flex items-center gap-1 shrink-0">
              {isBonus && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#F59E0B] text-[#1A160B] text-[9px] font-extrabold shadow">
                  <Crown className="w-2.5 h-2.5" />
                  <span>{t("learn.skill.bonusBadge")}</span>
                </span>
              )}
              <div
                data-testid={`learn-skill-ring-${course.id}`}
                className="relative w-7 h-7 flex items-center justify-center rounded-full bg-black/55"
                title={`${doneCount}/${totalCount}`}
              >
                <svg
                  viewBox="0 0 28 28"
                  className="w-7 h-7 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="14"
                    cy="14"
                    r={ringR}
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="2.5"
                  />
                  {ringPct > 0 && (
                    <circle
                      cx="14"
                      cy="14"
                      r={ringR}
                      fill="none"
                      stroke={isMastered || isBonus ? "#F7C631" : "#81B64C"}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                    />
                  )}
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[8px] font-mono tabular-nums font-bold text-white">
                  {doneCount}/{totalCount}
                </span>
              </div>
            </div>
          ) : (
            hasStarted && (
              <span
                data-testid={`learn-course-badge-${course.id}`}
                className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-bold shadow-md ${
                  isMastered
                    ? "bg-[#F7C631] text-[#1A160B]"
                    : "bg-[#81B64C] text-[#141711]"
                }`}
              >
                <Shield className="w-2.5 h-2.5 fill-current" />
                <span>
                  {t("learn.hub.startedBadge", { done: doneCount, total: totalCount })}
                </span>
              </span>
            )
          )}
        </div>

        <MiniChessBoard
          fen={previewFen}
          orientation={course.playerColor}
          themeKey={themeKey}
          pieceStyle={pieceStyle}
          arrows={
            course.previewArrow
              ? [{ ...course.previewArrow, color: isBonus ? "amber" : "green" }]
              : []
          }
          className="border border-black/35 shadow-inner"
        />
      </button>
    );
  };

  return (
    <section
      data-testid="lotus-learn-hub"
      className="w-full max-w-[1160px] mx-auto space-y-4 sm:space-y-5"
    >
      {/* 4 Main Category Tabs: Openings | Fundamentals | Endgames | Skills */}
      <div
        role="tablist"
        aria-label={t("section.learn")}
        className="grid grid-cols-4 gap-1 border-b border-[var(--border-subtle)]"
      >
        {(
          [
            { key: "openings" as const, label: t("learn.hub.openings") },
            { key: "fundamentals" as const, label: t("learn.hub.fundamentals") },
            { key: "endgames" as const, label: t("learn.hub.endgames") },
            { key: "skills" as const, label: t("learn.hub.skills") },
          ] as const
        ).map((tab) => {
          const active = hubCategory === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`learn-hub-tab-${tab.key}`}
              onClick={() => onChangeHubCategory(tab.key)}
              className={`relative py-2.5 px-2 text-xs sm:text-sm font-bold whitespace-nowrap interactive-surface ${
                active
                  ? "text-[#FCD34D]"
                  : "text-[var(--text-muted)] hover:text-white"
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="learnHubTabUnderline"
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                  className="absolute bottom-0 inset-x-4 h-[3px] rounded-t-full bg-[#F59E0B]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Highlight Card: Daily Workout */}
      <div
        data-testid="learn-daily-workout-card"
        className="relative overflow-hidden rounded-2xl bg-[#262522] border border-[#F59E0B]/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--shadow-card)] chess-pattern-texture"
      >
        <div className="min-w-0 flex-1 space-y-2 relative z-10">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              {t("learn.hub.dailyWorkout")}
            </h2>
            <span className="font-mono tabular-nums text-xs font-bold text-[#FCD34D]">
              {workoutDone}/{dailyWorkout.goal}
            </span>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            {workoutDone >= dailyWorkout.goal
              ? t("learn.hub.dailyDone")
              : t("learn.hub.dailySub")}
          </p>

          <div className="h-2 w-full max-w-sm rounded-full bg-black/40 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ width: `${Math.max(4, workoutPct)}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-[#F59E0B]"
            />
          </div>

          <div className="text-xs text-[#FCD34D] font-semibold">
            {dailyTarget.isWeakestMatch
              ? t("learn.hub.dailyTargetWeak", {
                  name: getLocalizedCopy(dailyTarget.course.title, language),
                })
              : t("learn.hub.dailyTargetDefault", {
                  name: getLocalizedCopy(dailyTarget.course.title, language),
                })}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 relative z-10">
          <button
            type="button"
            data-testid="learn-daily-start-btn"
            onClick={onStartDailyWorkout}
            className="btn-chess-primary h-11 px-6 text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap w-full sm:w-auto"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{t("learn.startBtn")}</span>
          </button>
        </div>
      </div>

      {/* Compact Stats Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-[#FDBA74] font-bold">
            <Flame className="w-3.5 h-3.5" />
            {t("learn.streak", { count: totalStreak })}
          </span>
          <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
          <span className="inline-flex items-center gap-1 text-[#A7E16C] font-bold">
            <Trophy className="w-3.5 h-3.5" />
            {t("learn.xp", { xp: totalXp })}
          </span>
        </div>
        <button
          type="button"
          onClick={onStartDueReview}
          data-testid="learn-review-due-btn"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#FDE68A] font-sans font-bold text-xs transition-colors"
        >
          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
          <span>
            {dueSrsCount + dueItemsCount > 0
              ? t("learn.srs.count", {
                  count: dueSrsCount || dueItemsCount,
                })
              : t("learn.srs.title")}
          </span>
        </button>
      </div>

      {hubCategory === "skills" ? (
        <div className="space-y-6">
          {SKILL_GROUPS.map((group) => {
            const groupCourses = SKILL_COURSES.filter(
              (c) => c.skillGroup === group.id
            );
            if (groupCourses.length === 0) return null;
            const horusCourse =
              group.id === "fun_bonus"
                ? groupCourses.find((c) => c.isFunBonus && c.loreQuote)
                : undefined;

            return (
              <div
                key={group.id}
                data-testid={`learn-skill-group-${group.id}`}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: group.accent }}
                      aria-hidden="true"
                    />
                    <span>{getLocalizedCopy(group.title, language)}</span>
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {getLocalizedCopy(group.subtitle, language)}
                  </p>
                </div>

                {horusCourse?.loreQuote && (
                  <div
                    data-testid="learn-horus-lore-card"
                    className="rounded-xl bg-gradient-to-r from-[#2D2411] to-[#231E15] border border-[#F59E0B]/45 px-4 py-3.5 flex items-start gap-3"
                  >
                    <Crown className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" />
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="text-xs font-extrabold text-[#FDE68A]">
                          {t("learn.skill.horusLoreTitle")}
                        </div>
                        <span className="text-[10px] font-semibold text-[#FBBF24]/90">
                          {t("learn.skill.horusLoreTagline")}
                        </span>
                      </div>
                      <p className="text-xs text-[#FEF3C7]/90 leading-relaxed">
                        {getLocalizedCopy(horusCourse.loreQuote, language)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <code
                          dir="ltr"
                          data-testid="learn-horus-formula"
                          className="inline-block px-2.5 py-1 rounded-lg bg-[#1A1408] border border-[#F59E0B]/40 font-mono text-[11px] font-bold text-[#FDE68A] tracking-tight"
                        >
                          P(miss) ∝ d² × Check / (Focus × Elo × Time)
                        </code>
                      </div>
                      <p className="text-[10px] text-[#FEF3C7]/65 leading-relaxed">
                        {t("learn.skill.horusClarifier")}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                  {groupCourses.map(renderCourseCard)}
                </div>
              </div>
            );
          })}
        </div>
      ) : hubCategory === "fundamentals" && inlineFundamentalsNode ? (
        <div data-testid="learn-fundamentals-path-view" className="space-y-4">
          {inlineFundamentalsNode}
        </div>
      ) : hubCategory === "endgames" ? (
        inlineEndgamesNode ? (
          <div data-testid="learn-endgames-path-view" className="space-y-4">
            {inlineEndgamesNode}
          </div>
        ) : (
          <div className="space-y-5">
            <div
              data-testid="learn-endgames-pawn-group"
              className="space-y-2.5"
            >
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {t("learn.hub.pawnEndgames")}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {pawnEndgameCourses.map(renderCourseCard)}
              </div>
            </div>

            <div
              data-testid="learn-endgames-piece-group"
              className="space-y-2.5"
            >
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {t("learn.hub.pieceEndgames")}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {pieceEndgameCourses.map(renderCourseCard)}
              </div>
            </div>
          </div>
        )
      ) : (
        <>
          <div data-testid="learn-white-shelf" className="space-y-2.5">
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              {t("learn.hub.asWhite")}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
              {whiteCourses.map(renderCourseCard)}
              {hubCategory === "openings" && onOpenCatalog && (
                <button
                  type="button"
                  data-testid="learn-add-opening-white"
                  onClick={() => onOpenCatalog("w")}
                  className="group rounded-xl p-3 text-center flex flex-col items-center justify-center gap-2.5 min-h-[168px] border-2 border-dashed border-[#26C2A3]/40 bg-[#14201D]/60 hover:bg-[#192A26] hover:border-[#26C2A3] transition-colors active:scale-[0.98]"
                >
                  <span className="w-12 h-12 rounded-2xl bg-[#26C2A3]/15 group-hover:bg-[#26C2A3]/25 border border-[#26C2A3]/35 text-[#5EEAD4] flex items-center justify-center transition-colors">
                    <Plus className="w-6 h-6 stroke-[2.5]" />
                  </span>
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {t("learn.hub.addOpening")}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {t("learn.hub.addOpeningSub")}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>

          <div data-testid="learn-black-shelf" className="space-y-2.5">
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              {t("learn.hub.asBlack")}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
              {blackCourses.map(renderCourseCard)}
              {hubCategory === "openings" && onOpenCatalog && (
                <button
                  type="button"
                  data-testid="learn-add-opening-black"
                  onClick={() => onOpenCatalog("b")}
                  className="group rounded-xl p-3 text-center flex flex-col items-center justify-center gap-2.5 min-h-[168px] border-2 border-dashed border-[#26C2A3]/40 bg-[#14201D]/60 hover:bg-[#192A26] hover:border-[#26C2A3] transition-colors active:scale-[0.98]"
                >
                  <span className="w-12 h-12 rounded-2xl bg-[#26C2A3]/15 group-hover:bg-[#26C2A3]/25 border border-[#26C2A3]/35 text-[#5EEAD4] flex items-center justify-center transition-colors">
                    <Plus className="w-6 h-6 stroke-[2.5]" />
                  </span>
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {t("learn.hub.addOpening")}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {t("learn.hub.addOpeningSub")}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {hubCategory === "openings" && (
        <button
          type="button"
          data-testid="learn-course-card-from_my_games"
          onClick={() => onOpenCourse("from_my_games")}
          className="w-full rounded-xl bg-[var(--surface-1)] hover:bg-[#2E2D29] border border-[var(--border-subtle)] hover:border-[#81B64C]/50 p-4 flex items-center justify-between gap-3 text-start transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#81B64C]/18 text-[#A7E16C] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {t("learn.hub.personalTitle")}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                {t("learn.hub.personalSub")}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums text-[#A7E16C]">
            <span>{personalCourse.nodes.length}</span>
            <ForwardIcon className="w-4 h-4" />
          </div>
        </button>
      )}
    </section>
  );
}
