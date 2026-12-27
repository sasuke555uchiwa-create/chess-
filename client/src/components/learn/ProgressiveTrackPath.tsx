import React, { useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Play,
  RotateCcw,
  Shield,
} from "lucide-react";
import type { LearningCourseProgress } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  COURSE_TIERS,
  getLocalizedCopy,
  type CourseTierId,
  type OpeningCourseDefinition,
  type OpeningCourseNode,
} from "@/lib/openingCourses";

interface ProgressiveTrackPathProps {
  course: OpeningCourseDefinition;
  progress: LearningCourseProgress;
  accentVariant?: "emerald" | "amber";
  onStartNode: (course: OpeningCourseDefinition, node: OpeningCourseNode) => void;
  onResetProgress?: (courseId: string) => void;
}

export function ProgressiveTrackPath({
  course,
  progress,
  accentVariant = "emerald",
  onStartNode,
  onResetProgress,
}: ProgressiveTrackPathProps) {
  const { language, isRtl, t } = useLanguage();
  const [selectedTier, setSelectedTier] = useState<CourseTierId | "all">("all");
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const courseTiers = course.pathTiers ?? COURSE_TIERS;

  const completedSet = useMemo(
    () => new Set(progress.completedNodes || []),
    [progress.completedNodes]
  );

  const nodesByTier = useMemo(() => {
    const grouped: Record<CourseTierId, OpeningCourseNode[]> = {
      start: [],
      beginner: [],
      amateur: [],
      club: [],
      master: [],
    };
    for (const node of course.nodes) {
      grouped[node.tier].push(node);
    }
    return grouped;
  }, [course.nodes]);

  const nextRecommendedNodeId = useMemo(() => {
    const firstPending = course.nodes.find((n) => !completedSet.has(n.id));
    return firstPending?.id ?? course.nodes[0]?.id ?? null;
  }, [course.nodes, completedSet]);

  const totalDone = completedSet.size;
  const totalCount = Math.max(1, course.nodes.length);
  const totalPct = Math.round((totalDone / totalCount) * 100);

  const visibleTiers =
    selectedTier === "all" ? courseTiers : [selectedTier];

  const isAmber = accentVariant === "amber";
  const bannerBgClass = isAmber
    ? "bg-gradient-to-r from-[#5E2E0C] via-[#452410] to-[#2B1B12] border-b border-[#F59E0B]/40"
    : "bg-[#1E2E21] border-b border-[#81B64C]/30";
  const bannerLabelClass = isAmber ? "text-[#FCD34D]" : "text-[#A7E16C]";
  const activeRingClass = isAmber
    ? "bg-[#F59E0B]/20 ring-1 ring-[#F59E0B]/65"
    : "bg-[#81B64C]/18 ring-1 ring-[#81B64C]/60";
  const activeBadgeClass = isAmber
    ? "bg-[#F59E0B]/20 border-[#F59E0B]/55 text-[#FCD34D]"
    : "bg-[#81B64C]/20 border-[#81B64C]/55 text-[#A7E16C]";
  const startPillClass = isAmber
    ? "bg-[#F59E0B] text-[#1A1205]"
    : "bg-[#81B64C] text-[#141711]";
  const nextNodeFillClass = isAmber
    ? "bg-[#4A2E14] text-white"
    : "bg-[#2A3F23] text-white";
  const nextIconClass = isAmber
    ? "text-[#FCD34D] fill-[#FCD34D]"
    : "text-[#A7E16C] fill-[#A7E16C]";
  const gridColsClass =
    courseTiers.length >= 5 ? "grid-cols-5" : "grid-cols-4";

  return (
    <div
      data-testid={`progressive-track-${course.id}`}
      className="space-y-4"
    >
      {/* Header Summary + Reset Progress Action */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
              {getLocalizedCopy(course.title, language)}
            </h3>
            <span
              data-testid={`progressive-track-pct-${course.id}`}
              className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold ${
                isAmber
                  ? "bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40"
                  : "bg-[#81B64C]/18 text-[#A7E16C] border border-[#81B64C]/40"
              }`}
            >
              {totalDone}/{totalCount} · {totalPct}%
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {getLocalizedCopy(course.subtitle, language)}
          </p>
        </div>

        {onResetProgress && (
          <button
            type="button"
            data-testid={`reset-progress-btn-${course.id}`}
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-[#EF4444]/15 border border-[var(--border-subtle)] hover:border-[#EF4444]/40 text-xs font-semibold text-[var(--text-secondary)] hover:text-[#FCA5A5] transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t("learn.reset.button")}</span>
          </button>
        )}
      </div>

      {/* Horizontal Tier Stepper Bar */}
      <div
        data-testid={`track-tier-stepper-${course.id}`}
        className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
          <span>{t("learn.hub.tierProgression")}</span>
          {selectedTier !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedTier("all")}
              className={`${bannerLabelClass} hover:underline`}
            >
              {t("learn.showAllPersonalBtn")}
            </button>
          )}
        </div>

        <div className={`grid ${gridColsClass} gap-1 sm:gap-2`}>
          {courseTiers.map((tier, idx) => {
            const tierNodes = nodesByTier[tier];
            const tierDone = tierNodes.filter((n) =>
              completedSet.has(n.id)
            ).length;
            const allDone = tierNodes.length > 0 && tierDone >= tierNodes.length;
            const isActive = selectedTier === tier;

            return (
              <button
                key={tier}
                type="button"
                data-testid={`track-tier-btn-${course.id}-${tier}`}
                onClick={() =>
                  setSelectedTier((prev) => (prev === tier ? "all" : tier))
                }
                aria-pressed={isActive}
                className={`flex flex-col items-center gap-1 rounded-lg py-1.5 px-1 transition-colors ${
                  isActive ? activeRingClass : "hover:bg-white/[0.04]"
                }`}
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border ${
                    allDone
                      ? "bg-[#F7C631]/20 border-[#F7C631]/55 text-[#F7C631]"
                      : idx === 0 || tierDone > 0 || isActive
                        ? activeBadgeClass
                        : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {tier === "start" ? (
                    <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <Award className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-white truncate max-w-full">
                  {t(`learn.tier.${tier}`)}
                </span>
                <span className="text-[9px] font-mono tabular-nums text-[var(--text-muted)]">
                  {tierDone}/{tierNodes.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tier Banners + Winding Vertical Lesson Path */}
      <div className="space-y-4">
        {visibleTiers.map((tier) => {
          const tierNodes = nodesByTier[tier];
          if (tierNodes.length === 0) return null;
          const bannerCopy = course.tierBanners[tier];

          return (
            <div
              key={tier}
              data-testid={`track-tier-section-${course.id}-${tier}`}
              className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] overflow-hidden"
            >
              <div
                className={`px-4 py-3 ${bannerBgClass} flex items-center justify-between gap-2`}
              >
                <div className="min-w-0">
                  <div className={`text-[11px] font-bold ${bannerLabelClass}`}>
                    {t(`learn.tier.${tier}`)}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {bannerCopy
                      ? getLocalizedCopy(bannerCopy, language)
                      : t(`learn.tier.${tier}`)}
                  </div>
                </div>
                <Award className={`w-5 h-5 ${bannerLabelClass} shrink-0`} />
              </div>

              {/* Winding Circular Node Path */}
              <div className="p-5 sm:p-6 flex flex-col items-center gap-3">
                {tierNodes.map((node, idx) => {
                  const stat = progress.nodeStats?.[node.id];
                  const mastery = stat?.mastery ?? 0;
                  const isDone = completedSet.has(node.id);
                  const isMasteredGold = mastery >= 70;
                  const isNext = node.id === nextRecommendedNodeId;
                  const totalSteps = Math.max(1, node.steps.length);
                  const doneSteps = isMasteredGold
                    ? totalSteps
                    : isDone
                      ? Math.max(
                          1,
                          Math.min(
                            totalSteps,
                            Math.round((Math.max(50, mastery) / 100) * totalSteps)
                          )
                        )
                      : Math.min(
                          totalSteps,
                          Math.round((mastery / 100) * totalSteps)
                        );
                  const ringFillPct =
                    mastery > 0
                      ? mastery
                      : isDone
                        ? Math.round((doneSteps / totalSteps) * 100)
                        : 0;
                  const ringStrokeColor = isMasteredGold
                    ? "#F7C631"
                    : isAmber
                      ? "#F59E0B"
                      : "#81B64C";
                  const offsetPx = idx % 2 === 0 ? -32 : 32;
                  const nextOffsetPx = (idx + 1) % 2 === 0 ? -32 : 32;
                  const hasNext = idx < tierNodes.length - 1;
                  const nextDone =
                    hasNext && completedSet.has(tierNodes[idx + 1].id);
                  const ringR = 30;
                  const circumference = 2 * Math.PI * ringR;
                  const dashOffset =
                    circumference - (circumference * ringFillPct) / 100;

                  return (
                    <React.Fragment key={node.id}>
                      <div
                        className="relative flex flex-col items-center text-center max-w-[235px]"
                        style={{
                          transform: `translateX(${isRtl ? -offsetPx : offsetPx}px)`,
                        }}
                      >
                        {isNext && (
                          <button
                            type="button"
                            onClick={() => onStartNode(course, node)}
                            data-testid={`track-start-btn-${course.id}`}
                            className={`mb-2 px-3 py-1 rounded-full ${startPillClass} text-[11px] font-extrabold shadow-md hover:brightness-105 transition-transform active:scale-95`}
                          >
                            {isDone ? t("learn.reviewBtn") : t("learn.startBtn")}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onStartNode(course, node)}
                          data-testid={`track-node-${node.id}`}
                          aria-label={getLocalizedCopy(node.title, language)}
                          className={`relative w-18 h-18 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 ${
                            isMasteredGold
                              ? "bg-[#2C2512] text-[#F7C631]"
                              : isDone
                                ? "bg-[#203324] text-[#A7E16C]"
                                : isNext
                                  ? nextNodeFillClass
                                  : "bg-[var(--surface-2)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <svg
                            viewBox="0 0 72 72"
                            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                            aria-hidden="true"
                          >
                            <circle
                              cx="36"
                              cy="36"
                              r={ringR}
                              fill="none"
                              stroke="rgba(255,255,255,0.12)"
                              strokeWidth="5"
                            />
                            {ringFillPct > 0 && (
                              <circle
                                cx="36"
                                cy="36"
                                r={ringR}
                                fill="none"
                                stroke={ringStrokeColor}
                                strokeWidth="5"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={dashOffset}
                              />
                            )}
                          </svg>

                          {isDone ? (
                            <CheckCircle2
                              className={`w-7 h-7 ${
                                isMasteredGold
                                  ? "text-[#F7C631]"
                                  : "text-[#81B64C]"
                              }`}
                            />
                          ) : isNext ? (
                            <Play className={`w-6 h-6 ${nextIconClass}`} />
                          ) : (
                            <BookOpen className="w-6 h-6" />
                          )}
                        </button>

                        <div className="mt-2 space-y-0.5">
                          <div className="text-xs font-bold text-white">
                            {getLocalizedCopy(node.title, language)}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                            {getLocalizedCopy(node.subtitle, language)}
                          </div>
                          <div
                            className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[10px] ${
                              isMasteredGold
                                ? "text-[#F7C631] font-bold"
                                : isDone || mastery > 0
                                  ? bannerLabelClass
                                  : "text-[var(--text-muted)]"
                            }`}
                          >
                            <span>
                              {t("learn.nodeProgressRatio", {
                                done: doneSteps,
                                total: totalSteps,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      {hasNext && (
                        <svg
                          width="96"
                          height="26"
                          viewBox="0 0 96 26"
                          className="pointer-events-none shrink-0"
                          aria-hidden="true"
                        >
                          <path
                            d={`M ${48 + (isRtl ? -offsetPx : offsetPx)} 2 C ${48 + (isRtl ? -offsetPx : offsetPx)} 14, ${48 + (isRtl ? -nextOffsetPx : nextOffsetPx)} 12, ${48 + (isRtl ? -nextOffsetPx : nextOffsetPx)} 24`}
                            fill="none"
                            stroke={
                              isDone && nextDone
                                ? ringStrokeColor
                                : isDone
                                  ? "rgba(245, 158, 11, 0.45)"
                                  : "rgba(255, 255, 255, 0.14)"
                            }
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={isDone ? undefined : "4 5"}
                          />
                        </svg>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline Confirm Reset Modal */}
      {confirmResetOpen && onResetProgress && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid={`reset-confirm-modal-${course.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1A2220] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <h4 className="text-base font-extrabold text-white">
                {t("learn.reset.confirmTitle")}
              </h4>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t("learn.reset.confirmBody")}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="reset-cancel-btn"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-white transition-colors"
              >
                {t("learn.reset.cancel")}
              </button>
              <button
                type="button"
                data-testid="reset-confirm-btn"
                onClick={() => {
                  onResetProgress(course.id);
                  setConfirmResetOpen(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-xs font-bold text-white transition-colors"
              >
                {t("learn.reset.confirmAction")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
