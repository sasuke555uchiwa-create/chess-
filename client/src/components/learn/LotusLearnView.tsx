import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Flame,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import type {
  CoachOpeningStat,
  ExternalLinkedGame,
  LearningCourseProgress,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  buildPersonalOpeningCourse,
  computeOpeningDrillRefutation,
  COURSE_TIERS,
  createEmptyCourseProgress,
  CURATED_OPENING_COURSES,
  getDueItemsAcrossCourses,
  getLocalizedCopy,
  replayOpeningMovesToFen,
  type CourseTierId,
  type OpeningCourseDefinition,
  type OpeningCourseLine,
  type OpeningCourseNode,
  type OpeningCriticalTrap,
} from "@/lib/openingCourses";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";

type LearnSubTab = "course" | "critical" | "lines";

interface ActiveDrillSession {
  id: string;
  kind: "node" | "trap" | "line";
  title: string;
  eco: string;
  playerColor: "w" | "b";
  setupMovesSan: string[];
  steps: Array<{
    expectedSan: string;
    opponentReplySan?: string;
    blunderSan?: string;
    explanation: string;
  }>;
  nextNodeId?: string | null;
}

interface LotusLearnViewProps {
  linkedGames: ExternalLinkedGame[];
  progressMap: Record<string, LearningCourseProgress>;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  preferredCourseId?: string | null;
  preferredCourseTrigger?: number;
  weakestOpenings?: CoachOpeningStat[];
  focusWeakestThree?: boolean;
  onToggleFocusWeakest?: (next: boolean) => void;
  onRecordDrillResult: (
    courseId: string,
    nodeId: string,
    cleanSolve: boolean
  ) => void;
  onGoToLinkedAccounts: () => void;
}

export function LotusLearnView({
  linkedGames,
  progressMap,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  preferredCourseId = null,
  preferredCourseTrigger = 0,
  weakestOpenings,
  focusWeakestThree = false,
  onToggleFocusWeakest,
  onRecordDrillResult,
  onGoToLinkedAccounts,
}: LotusLearnViewProps) {
  const { language, isRtl, t } = useLanguage();
  const personalCourse = useMemo(
    () =>
      buildPersonalOpeningCourse(linkedGames, {
        weakestOpenings: focusWeakestThree ? weakestOpenings : undefined,
        limitWeakest: 3,
      }),
    [linkedGames, focusWeakestThree, weakestOpenings]
  );

  const allCourses = useMemo<OpeningCourseDefinition[]>(
    () => [...CURATED_OPENING_COURSES, personalCourse],
    [personalCourse]
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    preferredCourseId || CURATED_OPENING_COURSES[0].id
  );
  const [coursePickerOpen, setCoursePickerOpen] = useState(false);
  const [subTab, setSubTab] = useState<LearnSubTab>("course");
  const [activeDrill, setActiveDrill] = useState<ActiveDrillSession | null>(
    null
  );

  // Drill playback state
  const [boardFen, setBoardFen] = useState<string>("");
  const [stepIdx, setStepIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [bestMoveArrow, setBestMoveArrow] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [refutationArrow, setRefutationArrow] = useState<{
    from: string;
    to: string;
    color: "red";
  } | null>(null);
  const [drillStatus, setDrillStatus] = useState<
    "playing" | "wrong" | "waiting_reply" | "completed"
  >("playing");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [usedHelpInDrill, setUsedHelpInDrill] = useState(false);

  const timersRef = useRef<number[]>([]);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (preferredCourseId) {
      setSelectedCourseId(preferredCourseId);
      setSubTab("course");
      setActiveDrill(null);
    }
  }, [preferredCourseId, preferredCourseTrigger]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!coursePickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setCoursePickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [coursePickerOpen]);

  const activeCourse = useMemo(
    () =>
      allCourses.find((c) => c.id === selectedCourseId) ??
      CURATED_OPENING_COURSES[0],
    [allCourses, selectedCourseId]
  );

  const courseProgress = useMemo(
    () =>
      progressMap[activeCourse.id] ??
      createEmptyCourseProgress(activeCourse.id),
    [progressMap, activeCourse.id]
  );

  const totalStreak = useMemo(() => {
    let maxStreak = courseProgress.streak || 0;
    for (const p of Object.values(progressMap)) {
      if ((p.streak || 0) > maxStreak) maxStreak = p.streak;
    }
    return maxStreak;
  }, [progressMap, courseProgress.streak]);

  const totalXp = useMemo(() => {
    return Object.values(progressMap).reduce((sum, p) => sum + (p.xp || 0), 0);
  }, [progressMap]);

  const dueItems = useMemo(
    () => getDueItemsAcrossCourses(allCourses, progressMap),
    [allCourses, progressMap]
  );

  const completedSet = useMemo(
    () => new Set(courseProgress.completedNodes || []),
    [courseProgress.completedNodes]
  );

  const nextRecommendedNodeId = useMemo(() => {
    const firstPending = activeCourse.nodes.find((n) => !completedSet.has(n.id));
    return firstPending?.id ?? activeCourse.nodes[0]?.id ?? null;
  }, [activeCourse.nodes, completedSet]);

  const initializeDrillSession = useCallback(
    (session: ActiveDrillSession) => {
      clearTimers();
      let startFen: string;
      let initLastMove: { from: string; to: string } | null = null;
      try {
        const chess = new Chess();
        for (const san of session.setupMovesSan) {
          const played = chess.move(san);
          if (played) {
            initLastMove = { from: played.from, to: played.to };
          }
        }
        startFen = chess.fen();
      } catch {
        startFen = replayOpeningMovesToFen([]);
      }

      setActiveDrill(session);
      setBoardFen(startFen);
      setStepIdx(0);
      setLastMove(initLastMove);
      setHintSquare(null);
      setBestMoveArrow(null);
      setRefutationArrow(null);
      setDrillStatus("playing");
      setFeedback(null);
      setUsedHelpInDrill(false);
    },
    [clearTimers]
  );

  const startNodeDrill = useCallback(
    (node: OpeningCourseNode, courseOverride?: OpeningCourseDefinition) => {
      const targetCourse = courseOverride ?? activeCourse;
      const idx = targetCourse.nodes.findIndex((n) => n.id === node.id);
      const nextNode =
        idx >= 0 && idx + 1 < targetCourse.nodes.length
          ? targetCourse.nodes[idx + 1]
          : null;
      const side: "w" | "b" =
        node.setupMovesSan.length % 2 === 0 ? "w" : "b";

      initializeDrillSession({
        id: node.id,
        kind: "node",
        title: getLocalizedCopy(node.title, language),
        eco: node.eco,
        playerColor: side,
        setupMovesSan: node.setupMovesSan,
        steps: node.steps.map((s) => ({
          expectedSan: s.expectedSan,
          opponentReplySan: s.opponentReplySan,
          explanation: getLocalizedCopy(s.explanation, language),
        })),
        nextNodeId: nextNode?.id ?? null,
      });
    },
    [activeCourse, initializeDrillSession, language]
  );

  const handleStartDueReview = useCallback(() => {
    const firstDue = dueItems[0];
    if (!firstDue) return;
    const targetCourse = allCourses.find((c) => c.id === firstDue.courseId);
    if (!targetCourse) return;
    setSelectedCourseId(targetCourse.id);
    setSubTab("course");
    startNodeDrill(firstDue.node, targetCourse);
  }, [allCourses, dueItems, startNodeDrill]);

  const startTrapDrill = useCallback(
    (trap: OpeningCriticalTrap) => {
      const side: "w" | "b" =
        trap.setupMovesSan.length % 2 === 0 ? "w" : "b";
      initializeDrillSession({
        id: trap.id,
        kind: "trap",
        title: getLocalizedCopy(trap.title, language),
        eco: trap.eco,
        playerColor: side,
        setupMovesSan: trap.setupMovesSan,
        steps: [
          {
            expectedSan: trap.bestSan,
            opponentReplySan: trap.opponentReplySan,
            blunderSan: trap.blunderSan,
            explanation: getLocalizedCopy(trap.explanation, language),
          },
        ],
      });
    },
    [initializeDrillSession, language]
  );

  const startLineDrill = useCallback(
    (line: OpeningCourseLine) => {
      const color = activeCourse.playerColor;
      const setupMovesSan: string[] = [];
      const steps: ActiveDrillSession["steps"] = [];

      for (let i = 0; i < line.lineMovesSan.length; i++) {
        const moveColor = i % 2 === 0 ? "w" : "b";
        if (steps.length === 0 && moveColor !== color) {
          setupMovesSan.push(line.lineMovesSan[i]);
          continue;
        }
        if (moveColor === color) {
          const reply = line.lineMovesSan[i + 1];
          steps.push({
            expectedSan: line.lineMovesSan[i],
            opponentReplySan: reply,
            explanation: `${getLocalizedCopy(line.name, language)} (${line.eco}): ${line.lineMovesSan[i]}`,
          });
        }
      }

      if (steps.length === 0 && line.lineMovesSan.length > 0) {
        steps.push({
          expectedSan: line.lineMovesSan[0],
          opponentReplySan: line.lineMovesSan[1],
          explanation: getLocalizedCopy(line.name, language),
        });
      }

      initializeDrillSession({
        id: line.id,
        kind: "line",
        title: getLocalizedCopy(line.name, language),
        eco: line.eco,
        playerColor: color,
        setupMovesSan,
        steps,
      });
    },
    [activeCourse.playerColor, initializeDrillSession, language]
  );

  const handleDrillMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!activeDrill || drillStatus !== "playing") return false;
      const currentStep = activeDrill.steps[stepIdx];
      if (!currentStep) return false;

      let chess: Chess;
      try {
        chess = new Chess(boardFen);
      } catch {
        return false;
      }

      let played;
      try {
        played = chess.move({ from, to, promotion: promotion || "q" });
      } catch {
        return false;
      }
      if (!played) return false;

      const isExpected = played.san === currentStep.expectedSan;

      if (!isExpected) {
        const refutation = computeOpeningDrillRefutation({
          fenBeforeWrong: boardFen,
          playedSan: played.san,
          expectedSan: currentStep.expectedSan,
          blunderSan: currentStep.blunderSan,
          opponentPunishmentSan: currentStep.opponentReplySan,
          explanation: currentStep.explanation,
          language,
        });

        setBoardFen(chess.fen());
        setLastMove({ from: played.from, to: played.to });
        setRefutationArrow(refutation.arrow);
        setDrillStatus("wrong");
        setUsedHelpInDrill(true);
        playChessSound("blunder", soundEnabled, soundPack);

        const baseWrong =
          currentStep.blunderSan && played.san === currentStep.blunderSan
            ? `${t("learn.trapFell", { san: played.san })} ${currentStep.explanation}`
            : t("learn.wrongMove", { san: played.san });
        setFeedback(
          `${baseWrong} ${t("learn.whyFailsPrefix")} ${refutation.whyFails}`
        );

        const revertFen = boardFen;
        const timer = window.setTimeout(() => {
          setBoardFen(revertFen);
          setLastMove(null);
          setRefutationArrow(null);
          setDrillStatus("playing");
        }, 1400);
        timersRef.current.push(timer);
        return true;
      }

      // Exact repertoire move!
      setHintSquare(null);
      setBestMoveArrow(null);
      setRefutationArrow(null);
      setBoardFen(chess.fen());
      setLastMove({ from: played.from, to: played.to });
      playChessSound(
        played.san.includes("x") ? "capture" : "move",
        soundEnabled,
        soundPack
      );

      const nextStepIdx = stepIdx + 1;
      const hasMoreSteps = nextStepIdx < activeDrill.steps.length;

      if (currentStep.opponentReplySan && hasMoreSteps) {
        setDrillStatus("waiting_reply");
        setFeedback(
          `${
            activeDrill.kind === "trap"
              ? t("learn.trapAvoided", { san: played.san })
              : t("learn.correctMove", { san: played.san })
          } ${currentStep.explanation}`
        );

        const afterPlayerFen = chess.fen();
        const replyTimer = window.setTimeout(() => {
          try {
            const c2 = new Chess(afterPlayerFen);
            const replyMove = c2.move(currentStep.opponentReplySan!);
            if (replyMove) {
              setBoardFen(c2.fen());
              setLastMove({ from: replyMove.from, to: replyMove.to });
              playChessSound(
                replyMove.san.includes("x") ? "capture" : "move",
                soundEnabled,
                soundPack
              );
            }
          } catch {
            // ignore
          }
          setStepIdx(nextStepIdx);
          setDrillStatus("playing");
        }, 360);
        timersRef.current.push(replyTimer);
        return true;
      }

      // Completed all steps (optionally show final opponent reply if present)
      if (currentStep.opponentReplySan) {
        const afterPlayerFen = chess.fen();
        const finalReplyTimer = window.setTimeout(() => {
          try {
            const c2 = new Chess(afterPlayerFen);
            const replyMove = c2.move(currentStep.opponentReplySan!);
            if (replyMove) {
              setBoardFen(c2.fen());
              setLastMove({ from: replyMove.from, to: replyMove.to });
            }
          } catch {
            // ignore
          }
        }, 300);
        timersRef.current.push(finalReplyTimer);
      }

      setDrillStatus("completed");
      setFeedback(
        `${
          activeDrill.kind === "trap"
            ? t("learn.trapAvoided", { san: played.san })
            : t("learn.correctMove", { san: played.san })
        } ${currentStep.explanation}`
      );
      playChessSound("brilliant", soundEnabled, soundPack);
      onRecordDrillResult(activeCourse.id, activeDrill.id, !usedHelpInDrill);
      return true;
    },
    [
      activeCourse.id,
      activeDrill,
      boardFen,
      drillStatus,
      language,
      onRecordDrillResult,
      soundEnabled,
      soundPack,
      stepIdx,
      t,
      usedHelpInDrill,
    ]
  );

  const handleDrillHint = useCallback(() => {
    if (!activeDrill || drillStatus !== "playing") return;
    const step = activeDrill.steps[stepIdx];
    if (!step) return;
    try {
      const chess = new Chess(boardFen);
      const match = chess
        .moves({ verbose: true })
        .find((m) => m.san === step.expectedSan);
      if (match) {
        setHintSquare(match.from);
        setBestMoveArrow({ from: match.from, to: match.to });
        setUsedHelpInDrill(true);
      }
    } catch {
      // ignore
    }
  }, [activeDrill, boardFen, drillStatus, stepIdx]);

  const nodesByTier = useMemo(() => {
    const grouped: Record<CourseTierId, OpeningCourseNode[]> = {
      beginner: [],
      amateur: [],
      club: [],
      master: [],
    };
    for (const node of activeCourse.nodes) {
      grouped[node.tier].push(node);
    }
    return grouped;
  }, [activeCourse.nodes]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <section
      data-testid="lotus-learn-view"
      className="w-full max-w-[1160px] mx-auto space-y-4"
    >
      {/* LotusChess Course Selector Header + Streak & XP */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div ref={pickerRef} className="relative min-w-0">
          <button
            type="button"
            onClick={() => setCoursePickerOpen((prev) => !prev)}
            aria-expanded={coursePickerOpen}
            data-testid="learn-course-switcher"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-start transition-colors"
          >
            <span className="px-2 py-0.5 rounded bg-[#81B64C]/20 text-[#A7E16C] font-mono text-[11px] font-bold shrink-0">
              {activeCourse.eco}
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white truncate">
                {getLocalizedCopy(activeCourse.title, language)}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t("learn.mastered", {
                  done: completedSet.size,
                  total: Math.max(1, activeCourse.nodes.length),
                })}
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          </button>

          {coursePickerOpen && (
            <div
              role="menu"
              data-testid="learn-course-menu"
              className="absolute start-0 mt-2 w-[min(340px,90vw)] rounded-xl bg-[var(--surface-1)] border border-[var(--border-strong)] shadow-2xl p-2 z-50 space-y-1"
            >
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                {t("learn.selectCourseTitle")}
              </div>
              {allCourses.map((course) => {
                const active = course.id === activeCourse.id;
                const doneCount =
                  progressMap[course.id]?.completedNodes?.length ?? 0;
                return (
                  <button
                    key={course.id}
                    type="button"
                    role="menuitem"
                    data-testid={`learn-course-option-${course.id}`}
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setActiveDrill(null);
                      setCoursePickerOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-start flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? "bg-[#81B64C]/20 border border-[#81B64C]/50 text-white"
                        : "hover:bg-white/[0.06] text-[var(--text-secondary)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {getLocalizedCopy(course.title, language)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {course.eco} ·{" "}
                        {course.playerColor === "w"
                          ? t("board.white")
                          : t("board.black")}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-[#A7E16C] shrink-0">
                      {doneCount}/{course.nodes.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Streak, Due Today & XP Unboxed Stats */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 font-mono tabular-nums text-xs">
          <span
            data-testid="learn-streak-badge"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F97316]/15 border border-[#F97316]/35 text-[#FDBA74] font-bold"
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>{t("learn.streak", { count: totalStreak })}</span>
          </span>
          <span
            data-testid="learn-due-badge"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-bold ${
              dueItems.length > 0
                ? "bg-[#F7C631]/15 border-[#F7C631]/40 text-[#FDE68A]"
                : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {dueItems.length > 0
                ? t("learn.dueBadge", { count: dueItems.length })
                : t("learn.dueZero")}
            </span>
          </span>
          {dueItems.length > 0 && (
            <button
              type="button"
              onClick={handleStartDueReview}
              data-testid="learn-review-due-btn"
              className="btn-chess-primary px-3 py-1.5 text-xs font-sans font-bold whitespace-nowrap"
            >
              {t("learn.reviewDueCta", { count: dueItems.length })}
            </button>
          )}
          <span
            data-testid="learn-xp-badge"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#81B64C]/15 border border-[#81B64C]/35 text-[#A7E16C] font-bold"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>{t("learn.xp", { xp: totalXp })}</span>
          </span>
        </div>
      </div>

      {/* Interactive Drill Mode */}
      {activeDrill ? (
        <div
          data-testid="learn-drill-stage"
          className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setActiveDrill(null);
              }}
              data-testid="learn-back-to-path"
              className="btn-chess-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{t("learn.backToPath")}</span>
            </button>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--accent-primary)] font-bold">
                {activeDrill.eco}
              </span>
              <span>
                {t("learn.stepProgress", {
                  current: Math.min(stepIdx + 1, activeDrill.steps.length),
                  total: activeDrill.steps.length,
                })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-5 items-start">
            <div className="w-full max-w-[400px] mx-auto">
              <ChessBoard
                fen={boardFen}
                orientation={activeDrill.playerColor}
                themeKey={themeKey}
                pieceStyle={pieceStyle}
                lastMove={lastMove}
                moveClassification={
                  drillStatus === "completed"
                    ? "best"
                    : drillStatus === "wrong"
                      ? "miss"
                      : null
                }
                hintSquare={hintSquare}
                bestMoveArrow={bestMoveArrow}
                threatArrow={refutationArrow}
                animationsEnabled={animationsEnabled}
                showCoordinates={showCoordinates}
                animationKey={`${activeDrill.id}-${stepIdx}`}
                onMoveAttempt={handleDrillMove}
              />
            </div>

            <div className="space-y-3 min-w-0">
              <div className="rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] p-4 space-y-2">
                <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
                  {activeDrill.playerColor === "w"
                    ? t("learn.playAsWhite")
                    : t("learn.playAsBlack")}
                </div>
                <h3 className="text-base font-bold text-white">
                  {activeDrill.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {drillStatus === "completed"
                    ? t("learn.completedNode")
                    : t("learn.yourTurn")}
                </p>
              </div>

              {feedback && (
                <div
                  role="status"
                  data-testid="learn-drill-feedback"
                  className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed flex items-start gap-2 ${
                    drillStatus === "wrong"
                      ? "bg-[#EF4444]/15 border-[#EF4444]/45 text-[#FECACA]"
                      : "bg-[#22C55E]/15 border-[#22C55E]/45 text-[#DCFCE7]"
                  }`}
                >
                  {drillStatus === "wrong" ? (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={drillStatus !== "playing"}
                  onClick={handleDrillHint}
                  data-testid="learn-hint-button"
                  className="btn-chess-secondary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" />
                  <span>{t("learn.hintBtn")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => initializeDrillSession(activeDrill)}
                  data-testid="learn-reset-button"
                  className="btn-chess-secondary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{t("learn.retryBtn")}</span>
                </button>

                {drillStatus === "completed" && activeDrill.nextNodeId && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextNode = activeCourse.nodes.find(
                        (n) => n.id === activeDrill.nextNodeId
                      );
                      if (nextNode) startNodeDrill(nextNode);
                    }}
                    data-testid="learn-next-lesson-button"
                    className="btn-chess-primary flex-1 px-4 py-2 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <span>{t("learn.nextNodeBtn")}</span>
                    <ForwardIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* 3 Sub-Tabs: Course | Critical | Lines */}
          <div
            role="tablist"
            aria-label={getLocalizedCopy(activeCourse.title, language)}
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] max-w-md"
          >
            {(
              [
                { key: "course" as const, label: t("learn.tab.course") },
                { key: "critical" as const, label: t("learn.tab.critical") },
                { key: "lines" as const, label: t("learn.tab.lines") },
              ] as const
            ).map((tab) => {
              const active = subTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`learn-tab-${tab.key}`}
                  onClick={() => setSubTab(tab.key)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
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

          {/* Sub-Tab 1: Winding Node Path */}
          {subTab === "course" && (
            <div className="space-y-5">
              {activeCourse.isDynamicPersonal &&
                focusWeakestThree &&
                weakestOpenings &&
                weakestOpenings.length > 0 && (
                  <div
                    data-testid="learn-weakest-filter-banner"
                    className="rounded-xl bg-[#81B64C]/12 border border-[#81B64C]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#DCFCE7]">
                      <Sparkles className="w-4 h-4 text-[#A7E16C] shrink-0" />
                      <span>
                        {t("learn.weakestFilterBadge", {
                          count: Math.min(3, weakestOpenings.length),
                        })}
                      </span>
                    </div>
                    {onToggleFocusWeakest && (
                      <button
                        type="button"
                        onClick={() => onToggleFocusWeakest(false)}
                        data-testid="learn-show-all-personal"
                        className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white transition-colors"
                      >
                        {t("learn.showAllPersonalBtn")}
                      </button>
                    )}
                  </div>
                )}

              {activeCourse.isDynamicPersonal &&
              activeCourse.nodes.length === 0 ? (
                <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center space-y-3">
                  <Sparkles className="w-7 h-7 text-[var(--accent-primary)] mx-auto" />
                  <h3 className="text-sm font-bold text-white">
                    {t("learn.personalEmptyTitle")}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
                    {t("learn.personalEmptyBody")}
                  </p>
                  <button
                    type="button"
                    onClick={onGoToLinkedAccounts}
                    data-testid="learn-go-link-button"
                    className="btn-chess-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <span>{t("learn.goToLink")}</span>
                  </button>
                </div>
              ) : (
                COURSE_TIERS.map((tier) => {
                  const tierNodes = nodesByTier[tier];
                  if (tierNodes.length === 0) return null;

                  return (
                    <div
                      key={tier}
                      data-testid={`learn-tier-${tier}`}
                      className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] overflow-hidden"
                    >
                      {/* Highlighted Tier Banner */}
                      <div className="px-4 py-3 bg-[#1E2A22] border-b border-[#81B64C]/25 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#A7E16C]">
                            {t(`learn.tier.${tier}`)}
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-white truncate">
                            {getLocalizedCopy(
                              activeCourse.tierBanners[tier],
                              language
                            )}
                          </div>
                        </div>
                        <Award className="w-5 h-5 text-[#A7E16C] shrink-0" />
                      </div>

                      {/* Winding Circular Node Path */}
                      <div className="p-5 sm:p-6 flex flex-col items-center gap-3">
                        {tierNodes.map((node, idx) => {
                          const stat = courseProgress.nodeStats?.[node.id];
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
                                    Math.round(
                                      (Math.max(50, mastery) / 100) * totalSteps
                                    )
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
                            : "#81B64C";
                          const offsetPx =
                            idx % 2 === 0 ? -32 : 32;
                          const nextOffsetPx =
                            (idx + 1) % 2 === 0 ? -32 : 32;
                          const hasNext = idx < tierNodes.length - 1;
                          const nextDone =
                            hasNext &&
                            completedSet.has(tierNodes[idx + 1].id);
                          const ringR = 30;
                          const circumference = 2 * Math.PI * ringR;
                          const dashOffset =
                            circumference - (circumference * ringFillPct) / 100;

                          return (
                            <React.Fragment key={node.id}>
                              <div
                                className="relative flex flex-col items-center text-center max-w-[230px]"
                                style={{
                                  transform: `translateX(${offsetPx}px)`,
                                }}
                              >
                                {isNext && (
                                  <button
                                    type="button"
                                    onClick={() => startNodeDrill(node)}
                                    data-testid="learn-start-node-button"
                                    className="mb-2 px-3 py-1 rounded-full bg-[#81B64C] text-[#141711] text-[11px] font-extrabold shadow-md hover:brightness-105 transition-transform active:scale-95"
                                  >
                                    {isDone
                                      ? t("learn.reviewBtn")
                                      : t("learn.startBtn")}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => startNodeDrill(node)}
                                  data-testid={`learn-node-${node.id}`}
                                  data-mastered={isMasteredGold ? "true" : "false"}
                                  aria-label={getLocalizedCopy(
                                    node.title,
                                    language
                                  )}
                                  className={`relative w-18 h-18 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 ${
                                    isMasteredGold
                                      ? "bg-[#2C2512] text-[#F7C631]"
                                      : isDone
                                        ? "bg-[#203324] text-[#A7E16C]"
                                        : isNext
                                          ? "bg-[#2A3F23] text-white"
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
                                    <Play className="w-6 h-6 text-[#A7E16C] fill-[#A7E16C]" />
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
                                    data-testid={`learn-node-ratio-${node.id}`}
                                    className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[10px] ${
                                      isMasteredGold
                                        ? "text-[#F7C631] font-bold"
                                        : isDone || mastery > 0
                                          ? "text-[#A7E16C]"
                                          : "text-[var(--text-muted)]"
                                    }`}
                                  >
                                    <span>
                                      {t("learn.nodeProgressRatio", {
                                        done: doneSteps,
                                        total: totalSteps,
                                      })}
                                    </span>
                                    {mastery > 0 && (
                                      <>
                                        <span>·</span>
                                        <span>
                                          {t("learn.masteryPct", { pct: mastery })}
                                        </span>
                                      </>
                                    )}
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
                                    d={`M ${48 + offsetPx} 2 C ${48 + offsetPx} 14, ${48 + nextOffsetPx} 12, ${48 + nextOffsetPx} 24`}
                                    fill="none"
                                    stroke={
                                      isDone && nextDone
                                        ? "#81B64C"
                                        : isDone
                                          ? "rgba(129, 182, 76, 0.55)"
                                          : "rgba(255, 255, 255, 0.14)"
                                    }
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeDasharray={
                                      isDone ? undefined : "4 5"
                                    }
                                  />
                                </svg>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Sub-Tab 2: Critical Traps */}
          {subTab === "critical" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeCourse.criticalTraps.length === 0 ? (
                <div className="col-span-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {t("learn.personalEmptyBody")}
                </div>
              ) : (
                activeCourse.criticalTraps.map((trap) => (
                  <div
                    key={trap.id}
                    data-testid={`learn-trap-${trap.id}`}
                    className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/35 text-[#FCA5A5] text-[11px] font-bold inline-flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          <span>
                            {t("learn.criticalWarning", {
                              blunder: trap.blunderSan,
                            })}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {trap.eco}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white">
                        {getLocalizedCopy(trap.title, language)}
                      </h3>

                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {getLocalizedCopy(trap.explanation, language)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => startTrapDrill(trap)}
                      className="btn-chess-primary w-full py-2 text-xs flex items-center justify-center gap-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{t("learn.practiceBtn")}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Sub-Tab 3: ECO Lines + Master W/D/B Bars */}
          {subTab === "lines" && (
            <div className="space-y-2.5">
              {activeCourse.lines.length === 0 ? (
                <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {t("learn.personalEmptyBody")}
                </div>
              ) : (
                activeCourse.lines.map((line) => (
                  <div
                    key={line.id}
                    data-testid={`learn-line-${line.id}`}
                    className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--accent-primary)] font-mono text-[11px] font-bold shrink-0">
                          {line.eco}
                        </span>
                        <h3 className="text-xs sm:text-sm font-bold text-white truncate">
                          {getLocalizedCopy(line.name, language)}
                        </h3>
                      </div>

                      <div
                        dir="ltr"
                        className="font-mono text-[11px] text-[var(--text-secondary)] truncate"
                      >
                        {line.lineMovesSan.join(" ")}
                      </div>

                      <div className="space-y-1 max-w-md">
                        <div className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--surface-2)]">
                          <div
                            className="bg-[#E5E7EB] h-full"
                            style={{ width: `${line.masterStats.whitePct}%` }}
                          />
                          <div
                            className="bg-[#78716C] h-full"
                            style={{ width: `${line.masterStats.drawPct}%` }}
                          />
                          <div
                            className="bg-[#1F2937] h-full"
                            style={{ width: `${line.masterStats.blackPct}%` }}
                          />
                        </div>
                        <div className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                          {t("learn.wdlLabel", {
                            w: line.masterStats.whitePct,
                            d: line.masterStats.drawPct,
                            b: line.masterStats.blackPct,
                          })}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startLineDrill(line)}
                      className="btn-chess-secondary px-4 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>{t("learn.practiceBtn")}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
