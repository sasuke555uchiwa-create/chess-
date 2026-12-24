import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import { Drawer } from "vaul";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Crown,
  Flame,
  GitBranch,
  Heart,
  Lightbulb,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CoachOpeningStat,
  CoachPlayerProfile,
  ExternalLinkedGame,
  LearningCourseProgress,
  RepertoireCourseOverrides,
  RepertoireOverrideEntry,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  buildPersonalOpeningCourse,
  computeOpeningDrillRefutation,
  COURSE_TIERS,
  createEmptyCourseProgress,
  CURATED_OPENING_COURSES,
  estimatePositionEvalPawns,
  formatEvalPawns,
  getCoursePreviewFen,
  getDailyWorkoutTarget,
  getDueItemsAcrossCourses,
  getLocalizedCopy,
  loadDailyWorkoutState,
  recordDailyWorkoutCompletion,
  replayOpeningMovesToFen,
  type CourseTierId,
  type LearnCourseCategory,
  type MicroChallengeType,
  type OpeningCourseDefinition,
  type OpeningCourseLine,
  type OpeningCourseNode,
  type OpeningCriticalTrap,
} from "@/lib/openingCourses";
import {
  ENDGAME_COURSES,
  EXTRA_OPENING_COURSES,
  FUNDAMENTALS_COURSES,
} from "@/lib/extraLearnCourses";
import {
  getEndgameGroupForCourse,
  isSkillRecommendedForProfile,
  SKILL_COURSES,
  SKILL_GROUPS,
} from "@/lib/skillCourses";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";
import { LearnLinesList } from "@/components/learn/LearnLinesList";
import { PlayVsBotModal } from "@/components/play/PlayVsBotModal";
import type { CoachPersonaId } from "@shared/coachPersonas";
import { MiniChessBoard } from "@/components/MiniChessBoard";
import { renderBiDiChessText } from "@/lib/bidiText";
import { fetchExplorerMoves, getCachedExplorerMoves } from "@/lib/explorerApi";
import {
  computeMovePreparationArrow,
  getQuickMoveWhy,
  getStrategicMoveClue,
} from "@/lib/learnStrategicHints";
import { enrichOpeningCourse } from "@/lib/openingCurriculumEnricher";
import {
  buildLinkedGameOpeningMoveCounts,
  evaluateDrillMoveTier,
  fetchDynamicContinuationStep,
  findLinkedGameRepertoireSuggestion,
  inspectNodeRepertoireOverrides,
  lookupOverrideForFen,
  normalizeRepertoireFenKey,
  resolveLessonWithOverrides,
} from "@/lib/repertoireOverrides";
import {
  buildSpotTheIdeaPrompt,
  computeBlindRecallScore,
  getDueSrsPositions,
  loadSrsStore,
  recordPositionSrsReview,
  saveSrsStore,
  type SrsPositionStore,
} from "@/lib/srsEngine";

type LearnSubTab = "course" | "critical" | "lines";
type CompareViewMode = "both" | "best" | "played";
type DrillLearnMode = "guided" | "spot_idea" | "blind";

interface WrongMoveComparison {
  fenBefore: string;
  fenAfterBest: string;
  fenAfterPlayed: string;
  bestSan: string;
  playedSan: string;
  bestArrow: { from: string; to: string };
  playedArrow: { from: string; to: string; color: "red" };
  bestEval: number;
  playedEval: number;
  explanation: string;
}

interface AltMoveComparison {
  source: "played" | "linked_games";
  fenBefore: string;
  fenAfterBest: string;
  fenAfterAlt: string;
  bestSan: string;
  altSan: string;
  altUci: string;
  bestArrow: { from: string; to: string };
  altArrow: { from: string; to: string };
  engineEval: number;
  userEval: number;
  linkedGameCount: number;
}

interface ActiveDrillSession {
  id: string;
  kind: "node" | "trap" | "line";
  title: string;
  eco: string;
  playerColor: "w" | "b";
  setupFen?: string;
  setupMovesSan: string[];
  isCustomLine?: boolean;
  adoptedMoves?: Array<{ originalSan: string; overrideSan: string }>;
  branchDivergenceFen?: string | null;
  needsAsyncContinuation?: boolean;
  steps: Array<{
    expectedSan: string;
    opponentReplySan?: string;
    blunderSan?: string;
    explanation: string;
    hint?: string;
    prepareArrow?: { from: string; to: string };
    conceptLine?: string;
    conceptArrow?: { from: string; to: string; color?: string };
    challengeType?: MicroChallengeType;
    targetSquare?: string;
    spotPrompt?: string;
    planQuiz?: {
      prompt: string;
      options: Array<{ id: string; label: string; isCorrect: boolean }>;
    };
    isCustomOverride?: boolean;
    fromDynamicContinuation?: boolean;
  }>;
  totalPlayerMoves: number;
  nextNodeId?: string | null;
}

interface LessonSummaryStats {
  accuracyPct: number;
  xpEarned: number;
  maxCombo: number;
  finalFen: string;
  firstTryCorrect: number;
  totalSteps: number;
}

interface LotusLearnViewProps {
  linkedGames: ExternalLinkedGame[];
  progressMap: Record<string, LearningCourseProgress>;
  repertoireOverrides?: Record<string, RepertoireCourseOverrides>;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  preferredCourseId?: string | null;
  preferredCourseTrigger?: number;
  weakestOpenings?: CoachOpeningStat[];
  coachProfile?: CoachPlayerProfile | null;
  focusWeakestThree?: boolean;
  onToggleFocusWeakest?: (next: boolean) => void;
  onRecordDrillResult: (
    courseId: string,
    nodeId: string,
    cleanSolve: boolean
  ) => void;
  onSaveRepertoireOverride?: (
    courseId: string,
    entry: RepertoireOverrideEntry
  ) => void;
  onResetRepertoireOverrides?: (courseId: string, fenKeys: string[]) => void;
  onGoToLinkedAccounts: () => void;
  onDrillFocusChange?: (focused: boolean) => void;
  onReviewBotGame?: (pgn: string) => void;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
}

const OPENING_HUB_COURSES: OpeningCourseDefinition[] = [
  ...CURATED_OPENING_COURSES,
  ...EXTRA_OPENING_COURSES,
].map(enrichOpeningCourse);

const ALL_STATIC_COURSES: OpeningCourseDefinition[] = [
  ...OPENING_HUB_COURSES,
  ...FUNDAMENTALS_COURSES,
  ...ENDGAME_COURSES,
  ...SKILL_COURSES,
];

export function LotusLearnView({
  linkedGames,
  progressMap,
  repertoireOverrides = {},
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  preferredCourseId = null,
  preferredCourseTrigger = 0,
  weakestOpenings,
  coachProfile = null,
  focusWeakestThree = false,
  onToggleFocusWeakest,
  onRecordDrillResult,
  onSaveRepertoireOverride,
  onResetRepertoireOverrides,
  onGoToLinkedAccounts,
  onDrillFocusChange,
  onReviewBotGame,
  selectedCoachId,
  coachUseGif,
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
    () => [...ALL_STATIC_COURSES, personalCourse],
    [personalCourse]
  );

  const [hubLevel, setHubLevel] = useState<"hub" | "course">(
    preferredCourseId ? "course" : "hub"
  );
  const [hubCategory, setHubCategory] = useState<LearnCourseCategory>("openings");
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    preferredCourseId || OPENING_HUB_COURSES[0].id
  );
  const [subTab, setSubTab] = useState<LearnSubTab>("course");
  const [selectedTierFilter, setSelectedTierFilter] = useState<CourseTierId | "all">("all");
  const [activeDrill, setActiveDrill] = useState<ActiveDrillSession | null>(null);
  const [dailyWorkout, setDailyWorkout] = useState(() => loadDailyWorkoutState());

  // Drill playback & mistake comparison state
  const [boardFen, setBoardFen] = useState<string>("");
  const [stepIdx, setStepIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [bestMoveArrow, setBestMoveArrow] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [wrongComparison, setWrongComparison] = useState<WrongMoveComparison | null>(null);
  const [altComparison, setAltComparison] = useState<AltMoveComparison | null>(null);
  const [switchLineSheetOpen, setSwitchLineSheetOpen] = useState(false);
  const [coursePickerOpen, setCoursePickerOpen] = useState(false);
  const [loadingContinuation, setLoadingContinuation] = useState(false);
  const [compareView, setCompareView] = useState<CompareViewMode>("both");
  const [drillStatus, setDrillStatus] = useState<
    "playing" | "wrong" | "alternative" | "waiting_reply" | "completed"
  >("playing");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [usedHelpInDrill, setUsedHelpInDrill] = useState(false);

  // Per-position SM-2 SRS store + Interactive Learning Modes
  const [srsStore, setSrsStore] = useState<SrsPositionStore>(() => loadSrsStore());
  const [drillMode, setDrillMode] = useState<DrillLearnMode>("guided");
  const [spotIdeaState, setSpotIdeaState] = useState<{
    stepKey: string;
    selectedId: string | null;
    unlocked: boolean;
  }>({ stepKey: "", selectedId: null, unlocked: false });
  const [hearts, setHearts] = useState(3);
  const [spotSquareFeedback, setSpotSquareFeedback] = useState<{
    stepKey: string;
    square: string;
    status: "correct" | "wrong";
  } | null>(null);
  const [planQuizState, setPlanQuizState] = useState<{
    stepKey: string;
    selectedId: string | null;
    answeredCorrect: boolean;
  }>({ stepKey: "", selectedId: null, answeredCorrect: false });

  const dueSrsPositions = useMemo(
    () => getDueSrsPositions(srsStore),
    [srsStore]
  );

  // Gamification, post-move insight arrow, summary & Play vs Engine state
  const [drillCombo, setDrillCombo] = useState(0);
  const [drillMaxCombo, setDrillMaxCombo] = useState(0);
  const [stepMissedSet, setStepMissedSet] = useState<Set<number>>(() => new Set());
  const [completedSteps, setCompletedSteps] = useState(0);
  const [stepSnapshots, setStepSnapshots] = useState<
    Array<{
      stepIdx: number;
      completedSteps: number;
      boardFen: string;
      lastMove: { from: string; to: string } | null;
      drillCombo: number;
    }>
  >([]);
  const [whyBanner, setWhyBanner] = useState<{
    moveSan: string;
    text: string;
    isTrap?: boolean;
  } | null>(null);
  const [lessonSummary, setLessonSummary] = useState<LessonSummaryStats | null>(null);
  const [enginePlayState, setEnginePlayState] = useState<{
    fen: string;
    playerColor: "w" | "b";
    title: string;
    eco: string;
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const dismissedSuggestionsRef = useRef<Set<string>>(new Set());
  const continuationAbortRef = useRef<AbortController | null>(null);
  const completionRecordedRef = useRef(false);
  const historyPushedRef = useRef(false);
  const stepIdxRef = useRef(0);
  const drillStatusRef = useRef(drillStatus);

  stepIdxRef.current = stepIdx;
  drillStatusRef.current = drillStatus;

  useEffect(() => {
    onDrillFocusChange?.(Boolean(activeDrill));
  }, [activeDrill, onDrillFocusChange]);

  useEffect(() => {
    return () => {
      continuationAbortRef.current?.abort();
      onDrillFocusChange?.(false);
    };
  }, [onDrillFocusChange]);

  useEffect(() => {
    if (preferredCourseId) {
      setSelectedCourseId(preferredCourseId);
      setHubLevel("course");
      setSubTab("course");
      setSelectedTierFilter("all");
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

  const handleExitDrill = useCallback(
    (opts?: { fromPopState?: boolean }) => {
      clearTimers();
      continuationAbortRef.current?.abort();
      continuationAbortRef.current = null;
      completionRecordedRef.current = false;
      setSwitchLineSheetOpen(false);
      setAltComparison(null);
      setWrongComparison(null);
      setLoadingContinuation(false);
      setBestMoveArrow(null);
      setHintSquare(null);
      setWhyBanner(null);
      setFeedback(null);
      setEnginePlayState(null);
      setLessonSummary(null);
      setCompletedSteps(0);
      setStepIdx(0);
      setStepSnapshots([]);
      setDrillCombo(0);
      setDrillMaxCombo(0);
      setStepMissedSet(new Set());
      setHearts(3);
      setSpotSquareFeedback(null);
      setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
      setDrillStatus("playing");
      setActiveDrill(null);
      onDrillFocusChange?.(false);

      if (!opts?.fromPopState && historyPushedRef.current) {
        historyPushedRef.current = false;
        if (typeof window !== "undefined" && window.history.state?.mirqabLearnDrill) {
          window.history.back();
        }
      } else if (opts?.fromPopState) {
        historyPushedRef.current = false;
      }
    },
    [clearTimers, onDrillFocusChange]
  );

  // Push history entry when entering Focus Mode so Android/browser Back cleanly exits drill
  useEffect(() => {
    if (!activeDrill) return;
    if (typeof window === "undefined") return;
    if (!historyPushedRef.current) {
      window.history.pushState(
        { ...(window.history.state ?? {}), mirqabLearnDrill: true },
        ""
      );
      historyPushedRef.current = true;
    }
    const onPopState = () => {
      if (historyPushedRef.current) {
        handleExitDrill({ fromPopState: true });
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (switchLineSheetOpen) return;
      e.preventDefault();
      if (enginePlayState) {
        setEnginePlayState(null);
        return;
      }
      handleExitDrill();
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeDrill, enginePlayState, handleExitDrill, switchLineSheetOpen]);

  const activeCourse = useMemo(
    () =>
      allCourses.find((c) => c.id === selectedCourseId) ??
      OPENING_HUB_COURSES[0],
    [allCourses, selectedCourseId]
  );

  const commitSrsReview = useCallback(
    (
      fen: string,
      expectedSan: string,
      quality: 0 | 1 | 2 | 3 | 4 | 5
    ) => {
      if (!activeDrill || !fen) return;
      setSrsStore((prev) => {
        const next = recordPositionSrsReview(prev, {
          fen,
          courseId: activeCourse.id,
          nodeId: activeDrill.id,
          label: activeDrill.title,
          expectedSan,
          quality,
        });
        return saveSrsStore(next);
      });
    },
    [activeDrill, activeCourse.id]
  );

  const courseOverrides = useMemo(
    () => repertoireOverrides[activeCourse.id] ?? null,
    [repertoireOverrides, activeCourse.id]
  );

  const linkedGameMoveCounts = useMemo(
    () => buildLinkedGameOpeningMoveCounts(linkedGames),
    [linkedGames]
  );

  const resolveExpectedSanWithOverride = useCallback(
    (fenBefore: string, fallbackSan: string, overridesDoc?: RepertoireCourseOverrides | null) => {
      const targetOverrides = overridesDoc ?? courseOverrides;
      const hit = lookupOverrideForFen(targetOverrides?.overrides, fenBefore);
      if (!hit?.entry?.moveSan) return fallbackSan;
      try {
        const c = new Chess(fenBefore);
        const mv = c.move(hit.entry.moveSan);
        if (mv) return mv.san;
      } catch {
        // fallback if illegal for this position
      }
      return fallbackSan;
    },
    [courseOverrides]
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

  const categoryCourses = useMemo(() => {
    if (hubCategory === "fundamentals") return FUNDAMENTALS_COURSES;
    if (hubCategory === "endgames") return ENDGAME_COURSES;
    if (hubCategory === "skills") return SKILL_COURSES;
    return OPENING_HUB_COURSES;
  }, [hubCategory]);

  const whiteCourses = useMemo(
    () => categoryCourses.filter((c) => c.playerColor === "w"),
    [categoryCourses]
  );

  const blackCourses = useMemo(
    () => categoryCourses.filter((c) => c.playerColor === "b"),
    [categoryCourses]
  );

  const pawnEndgameCourses = useMemo(
    () =>
      ENDGAME_COURSES.filter(
        (c) => getEndgameGroupForCourse(c) === "pawn_endgames"
      ),
    []
  );

  const pieceEndgameCourses = useMemo(
    () =>
      ENDGAME_COURSES.filter(
        (c) => getEndgameGroupForCourse(c) === "piece_endgames"
      ),
    []
  );

  const dailyTarget = useMemo(
    () =>
      getDailyWorkoutTarget(weakestOpenings, OPENING_HUB_COURSES, progressMap),
    [weakestOpenings, progressMap]
  );

  const liveEvalPawns = useMemo(() => {
    if (!boardFen) return 0;
    return estimatePositionEvalPawns(boardFen);
  }, [boardFen]);

  const initializeDrillSession = useCallback(
    (session: ActiveDrillSession) => {
      clearTimers();
      let startFen: string;
      let initLastMove: { from: string; to: string } | null = null;
      try {
        const chess = session.setupFen ? new Chess(session.setupFen) : new Chess();
        for (const san of session.setupMovesSan) {
          const played = chess.move(san);
          if (played) {
            initLastMove = { from: played.from, to: played.to };
          }
        }
        startFen = chess.fen();
      } catch {
        startFen = replayOpeningMovesToFen([], session.setupFen);
      }

      continuationAbortRef.current?.abort();
      continuationAbortRef.current = null;
      completionRecordedRef.current = false;
      const normalizedTotal = Math.max(1, session.totalPlayerMoves || session.steps.length);
      const normalizedSession: ActiveDrillSession = {
        ...session,
        totalPlayerMoves: normalizedTotal,
      };
      setActiveDrill(normalizedSession);
      setBoardFen(startFen);
      setStepIdx(0);
      setCompletedSteps(0);
      setStepSnapshots([]);
      setLastMove(initLastMove);
      setHintSquare(null);
      setBestMoveArrow(null);
      setWrongComparison(null);
      setAltComparison(null);
      setSwitchLineSheetOpen(false);
      setLoadingContinuation(false);
      setCompareView("both");
      setSpotIdeaState({ stepKey: "", selectedId: null, unlocked: false });
      setHearts(3);
      setSpotSquareFeedback(null);
      setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
      setDrillStatus("playing");
      setFeedback(null);
      setUsedHelpInDrill(false);
      setDrillCombo(0);
      setDrillMaxCombo(0);
      setStepMissedSet(new Set());
      setWhyBanner(null);
      setLessonSummary(null);
      setEnginePlayState(null);

      // Asynchronously enrich branch tail from Lichess Explorer if resolver ran past course tree
      if (normalizedSession.needsAsyncContinuation && normalizedSession.branchDivergenceFen) {
        const controller = new AbortController();
        continuationAbortRef.current = controller;
        void fetchDynamicContinuationStep(
          normalizedSession.branchDivergenceFen,
          controller.signal
        )
          .then((cont) => {
            if (controller.signal.aborted || !cont.opponentReplySan) return;
            if (completionRecordedRef.current || drillStatusRef.current === "completed") return;
            if (cont.source !== "masters") return;
            setActiveDrill((prev) => {
              if (!prev || prev.id !== normalizedSession.id) return prev;
              const divIdx = prev.steps.findIndex((s) => s.isCustomOverride);
              if (divIdx < 0) return prev;
              // Never mutate steps the player has already passed or completed
              if (stepIdxRef.current > divIdx) return prev;
              const nextSteps = [...prev.steps];
              nextSteps[divIdx] = {
                ...nextSteps[divIdx],
                opponentReplySan: cont.opponentReplySan ?? nextSteps[divIdx].opponentReplySan,
              };
              if (cont.nextExpectedSan) {
                const updatedTail = {
                  expectedSan: cont.nextExpectedSan,
                  opponentReplySan: cont.nextOpponentReplySan ?? undefined,
                  explanation: "",
                  fromDynamicContinuation: true,
                };
                if (divIdx + 1 < nextSteps.length && nextSteps[divIdx + 1].fromDynamicContinuation) {
                  nextSteps[divIdx + 1] = updatedTail;
                } else if (divIdx + 1 >= nextSteps.length) {
                  nextSteps.push(updatedTail);
                }
              }
              return {
                ...prev,
                steps: nextSteps,
                totalPlayerMoves: Math.max(1, nextSteps.length),
                needsAsyncContinuation: false,
              };
            });
          })
          .catch(() => {});
      }
    },
    [clearTimers]
  );

  const completeActiveDrill = useCallback(
    (
      finalFen: string,
      opts?: {
        maxCombo?: number;
        totalSteps?: number;
        feedbackText?: string;
        skipToast?: boolean;
      }
    ) => {
      if (!activeDrill) return;
      continuationAbortRef.current?.abort();
      continuationAbortRef.current = null;
      const totalSteps = Math.max(
        1,
        opts?.totalSteps ?? (activeDrill.totalPlayerMoves || activeDrill.steps.length)
      );
      const firstTryCount = Math.max(0, totalSteps - stepMissedSet.size);
      const accuracyPct = Math.round((firstTryCount / totalSteps) * 100);
      const maxCombo = Math.max(opts?.maxCombo ?? drillMaxCombo, 0);
      const comboBonus = Math.min(30, Math.max(0, maxCombo - 1) * 5);
      const xpGain = (!usedHelpInDrill ? 25 : 15) + comboBonus;

      setCompletedSteps(totalSteps);
      setHintSquare(null);
      setAltComparison(null);
      setWrongComparison(null);
      setSwitchLineSheetOpen(false);
      setLoadingContinuation(false);
      setLessonSummary({
        accuracyPct,
        xpEarned: xpGain,
        maxCombo,
        finalFen: finalFen || boardFen,
        firstTryCorrect: firstTryCount,
        totalSteps,
      });
      setDrillStatus("completed");
      if (opts?.feedbackText) {
        setFeedback(opts.feedbackText);
      }

      if (!completionRecordedRef.current) {
        completionRecordedRef.current = true;
        playChessSound("brilliant", soundEnabled, soundPack);
        onRecordDrillResult(activeCourse.id, activeDrill.id, !usedHelpInDrill);
        const nextWorkout = recordDailyWorkoutCompletion(
          `${activeCourse.id}:${activeDrill.id}`
        );
        setDailyWorkout(nextWorkout);
        if (!opts?.skipToast) {
          const reachedDaily = nextWorkout.completedIds.length === nextWorkout.goal;
          toast.success(
            reachedDaily
              ? language === "ar"
                ? `أنجزت تمرين اليوم! +${xpGain} XP`
                : language === "fr"
                  ? `Entraînement du jour terminé ! +${xpGain} XP`
                  : `Daily workout complete! +${xpGain} XP`
              : language === "ar"
                ? `أحسنت! +${xpGain} XP`
                : language === "fr"
                  ? `Bien joué ! +${xpGain} XP`
                  : `Great drill! +${xpGain} XP`,
            {
              icon: <Trophy className="w-4 h-4 text-[#F59E0B]" />,
            }
          );
        }
      }
    },
    [
      activeCourse.id,
      activeDrill,
      boardFen,
      drillMaxCombo,
      language,
      onRecordDrillResult,
      soundEnabled,
      soundPack,
      stepMissedSet,
      usedHelpInDrill,
    ]
  );

  // Hard safety-net: never strand the user at totalPlayerMoves / totalPlayerMoves without completion card
  useEffect(() => {
    if (!activeDrill) return;
    if (drillStatus === "completed" || drillStatus === "waiting_reply") return;
    const total = Math.max(1, activeDrill.totalPlayerMoves || activeDrill.steps.length);
    if (completedSteps >= total || stepIdx >= total) {
      completeActiveDrill(boardFen, { totalSteps: total });
    }
  }, [activeDrill, boardFen, completeActiveDrill, completedSteps, drillStatus, stepIdx]);

  // Pre-warm Explorer Masters cache for the active drill position so Tier 2 checks are instant
  useEffect(() => {
    if (!activeDrill || !boardFen) return;
    if (drillStatus !== "playing" && drillStatus !== "alternative") return;
    const targetFen =
      drillStatus === "alternative" && altComparison
        ? altComparison.fenBefore
        : boardFen;
    if (getCachedExplorerMoves(targetFen, "masters")) return;
    const controller = new AbortController();
    void fetchExplorerMoves(targetFen, "masters", controller.signal).catch(
      () => {}
    );
    return () => controller.abort();
  }, [activeDrill, boardFen, drillStatus, altComparison]);

  // Proactive Smart Suggestion from user's Linked Games (>= 3x solid alternative)
  useEffect(() => {
    if (!activeDrill || drillStatus !== "playing") return;
    if (altComparison || wrongComparison || switchLineSheetOpen || usedHelpInDrill) return;
    const currentStep = activeDrill.steps[stepIdx];
    if (!currentStep || !boardFen) return;

    const fenKey = normalizeRepertoireFenKey(boardFen);
    // Do not nag if user already adopted a custom line or dismissed this session
    if (courseOverrides?.overrides?.[fenKey]) return;
    if (dismissedSuggestionsRef.current.has(fenKey)) return;

    const cached = getCachedExplorerMoves(boardFen, "masters");
    const suggestion = findLinkedGameRepertoireSuggestion({
      fenBefore: boardFen,
      expectedSan: currentStep.expectedSan,
      linkedGameCounts: linkedGameMoveCounts,
      minCount: 3,
      explorerMoves: cached?.moves ?? null,
    });
    if (!suggestion) return;

    const r = suggestion.evalResult;
    setAltComparison({
      source: "linked_games",
      fenBefore: r.fenBefore,
      fenAfterBest: r.fenAfterBest,
      fenAfterAlt: r.fenAfterPlayed,
      bestSan: r.bestSan,
      altSan: r.playedSan,
      altUci: r.playedUci,
      bestArrow: r.bestArrow,
      altArrow: r.playedArrow,
      engineEval: r.engineEvalPawns,
      userEval: r.userEvalPawns,
      linkedGameCount: suggestion.count,
    });
    setCompareView("both");
    setBestMoveArrow(r.bestArrow);
    setDrillStatus("alternative");
  }, [
    activeDrill,
    altComparison,
    boardFen,
    courseOverrides,
    drillStatus,
    linkedGameMoveCounts,
    stepIdx,
    switchLineSheetOpen,
    usedHelpInDrill,
    wrongComparison,
  ]);

  const resolveCopyStr = useCallback(
    (val: string | { en: string; fr: string; ar: string } | undefined) => {
      if (!val) return "";
      if (typeof val === "string") return val;
      return getLocalizedCopy(val, language);
    },
    [language]
  );

  const startNodeDrill = useCallback(
    (node: OpeningCourseNode, courseOverride?: OpeningCourseDefinition) => {
      const targetCourse = courseOverride ?? activeCourse;
      const targetOverrides = repertoireOverrides[targetCourse.id] ?? null;
      const idx = targetCourse.nodes.findIndex((n) => n.id === node.id);
      const nextNode =
        idx >= 0 && idx + 1 < targetCourse.nodes.length
          ? targetCourse.nodes[idx + 1]
          : null;

      let side: "w" | "b";
      try {
        const fen = replayOpeningMovesToFen(node.setupMovesSan, node.setupFen);
        side = new Chess(fen).turn();
      } catch {
        side = targetCourse.playerColor;
      }

      // Micro-lesson Skill courses bypass repertoire overrides so challenge metadata & duplicate pre-move steps stay intact
      if (targetCourse.category === "skills") {
        initializeDrillSession({
          id: node.id,
          kind: "node",
          title: getLocalizedCopy(node.title, language),
          eco: node.eco,
          playerColor: side,
          setupFen: node.setupFen,
          setupMovesSan: node.setupMovesSan,
          steps: node.steps.map((s) => ({
            expectedSan: s.expectedSan,
            opponentReplySan: s.opponentReplySan,
            explanation: resolveCopyStr(s.explanation),
            hint: resolveCopyStr(s.hint) || undefined,
            prepareArrow: s.prepareArrow,
            conceptLine: resolveCopyStr(s.conceptLine) || undefined,
            conceptArrow: s.conceptArrow,
            challengeType: s.challengeType ?? "play_move",
            targetSquare: s.targetSquare,
            spotPrompt: resolveCopyStr(s.spotPrompt) || undefined,
            planQuiz: s.planQuiz
              ? {
                  prompt: resolveCopyStr(s.planQuiz.prompt),
                  options: s.planQuiz.options.map((opt) => ({
                    id: opt.id,
                    label: resolveCopyStr(opt.label),
                    isCorrect: opt.isCorrect,
                  })),
                }
              : undefined,
          })),
          totalPlayerMoves: Math.max(1, node.steps.length),
          nextNodeId: nextNode?.id ?? null,
        });
        return;
      }

      // Single source of truth override propagation across ALL levels & tiers
      const resolved = resolveLessonWithOverrides({
        setupFen: node.setupFen,
        setupMovesSan: node.setupMovesSan,
        steps: node.steps,
        playerColor: side,
        course: targetCourse,
        courseOverrides: targetOverrides,
        siblingCourses: ALL_STATIC_COURSES,
        minRemainingPliesAfterBranch: 4,
      });

      initializeDrillSession({
        id: node.id,
        kind: "node",
        title: getLocalizedCopy(node.title, language),
        eco: node.eco,
        playerColor: side,
        setupFen: resolved.setupFen,
        setupMovesSan: resolved.setupMovesSan,
        isCustomLine: resolved.isCustomLine,
        adoptedMoves: resolved.adoptedMoves.map((m) => ({
          originalSan: m.originalSan,
          overrideSan: m.overrideSan,
        })),
        branchDivergenceFen: resolved.branchDivergenceFen,
        needsAsyncContinuation: resolved.needsAsyncContinuation,
        steps: resolved.steps.map((s) => ({
          expectedSan: s.expectedSan,
          opponentReplySan: s.opponentReplySan,
          explanation: resolveCopyStr(s.explanation),
          hint: resolveCopyStr(s.hint) || undefined,
          prepareArrow: s.prepareArrow,
          isCustomOverride: s.isCustomOverride,
          fromDynamicContinuation: s.fromDynamicContinuation,
        })),
        totalPlayerMoves: Math.max(1, resolved.steps.length),
        nextNodeId: nextNode?.id ?? null,
      });
    },
    [activeCourse, initializeDrillSession, language, repertoireOverrides, resolveCopyStr]
  );

  const handleStartDailyWorkout = useCallback(() => {
    setSelectedCourseId(dailyTarget.course.id);
    setHubLevel("course");
    setSubTab("course");
    startNodeDrill(dailyTarget.node, dailyTarget.course);
  }, [dailyTarget, startNodeDrill]);

  const handleStartDueReview = useCallback(() => {
    const firstSrs = dueSrsPositions[0];
    if (firstSrs) {
      const targetCourse = allCourses.find((c) => c.id === firstSrs.courseId);
      const targetNode = targetCourse?.nodes.find((n) => n.id === firstSrs.nodeId);
      if (targetCourse && targetNode) {
        setSelectedCourseId(targetCourse.id);
        setHubLevel("course");
        setSubTab("course");
        startNodeDrill(targetNode, targetCourse);
        return;
      }
    }
    const firstDue = dueItems[0];
    if (!firstDue) {
      toast.info(t("learn.srs.empty"));
      return;
    }
    const targetCourse = allCourses.find((c) => c.id === firstDue.courseId);
    if (!targetCourse) return;
    setSelectedCourseId(targetCourse.id);
    setHubLevel("course");
    setSubTab("course");
    startNodeDrill(firstDue.node, targetCourse);
  }, [allCourses, dueItems, dueSrsPositions, startNodeDrill, t]);

  const startTrapDrill = useCallback(
    (trap: OpeningCriticalTrap) => {
      let side: "w" | "b";
      try {
        const fen = replayOpeningMovesToFen(trap.setupMovesSan, trap.setupFen);
        side = new Chess(fen).turn();
      } catch {
        side = activeCourse.playerColor;
      }

      const resolved = resolveLessonWithOverrides({
        setupFen: trap.setupFen,
        setupMovesSan: trap.setupMovesSan,
        steps: [
          {
            expectedSan: trap.bestSan,
            opponentReplySan: trap.opponentReplySan,
            blunderSan: trap.blunderSan,
            explanation: getLocalizedCopy(trap.explanation, language),
          },
        ],
        playerColor: side,
        course: activeCourse,
        courseOverrides,
        siblingCourses: ALL_STATIC_COURSES,
        minRemainingPliesAfterBranch: 2,
      });

      initializeDrillSession({
        id: trap.id,
        kind: "trap",
        title: getLocalizedCopy(trap.title, language),
        eco: trap.eco,
        playerColor: side,
        setupFen: resolved.setupFen,
        setupMovesSan: resolved.setupMovesSan,
        isCustomLine: resolved.isCustomLine,
        adoptedMoves: resolved.adoptedMoves.map((m) => ({
          originalSan: m.originalSan,
          overrideSan: m.overrideSan,
        })),
        branchDivergenceFen: resolved.branchDivergenceFen,
        needsAsyncContinuation: resolved.needsAsyncContinuation,
        steps: resolved.steps.map((s) => ({
          expectedSan: s.expectedSan,
          opponentReplySan: s.opponentReplySan,
          blunderSan: s.blunderSan,
          explanation: resolveCopyStr(s.explanation),
          hint: resolveCopyStr(s.hint) || undefined,
          prepareArrow: s.prepareArrow,
          isCustomOverride: s.isCustomOverride,
          fromDynamicContinuation: s.fromDynamicContinuation,
        })),
        totalPlayerMoves: Math.max(1, resolved.steps.length),
      });
    },
    [activeCourse, courseOverrides, initializeDrillSession, language, resolveCopyStr]
  );

  const startLineDrill = useCallback(
    (line: OpeningCourseLine) => {
      const color = activeCourse.playerColor;
      const setupMovesSan: string[] = [];
      const steps: ActiveDrillSession["steps"] = [];

      let startTurn: "w" | "b" = "w";
      if (line.setupFen) {
        try {
          startTurn = new Chess(line.setupFen).turn();
        } catch {
          startTurn = color;
        }
      }

      for (let i = 0; i < line.lineMovesSan.length; i++) {
        const moveColor =
          i % 2 === 0 ? startTurn : startTurn === "w" ? "b" : "w";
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

      const resolved = resolveLessonWithOverrides({
        setupFen: line.setupFen,
        setupMovesSan,
        steps,
        playerColor: color,
        course: activeCourse,
        courseOverrides,
        siblingCourses: ALL_STATIC_COURSES,
        minRemainingPliesAfterBranch: 6,
      });

      initializeDrillSession({
        id: line.id,
        kind: "line",
        title: getLocalizedCopy(line.name, language),
        eco: line.eco,
        playerColor: color,
        setupFen: resolved.setupFen,
        setupMovesSan: resolved.setupMovesSan,
        isCustomLine: resolved.isCustomLine,
        adoptedMoves: resolved.adoptedMoves.map((m) => ({
          originalSan: m.originalSan,
          overrideSan: m.overrideSan,
        })),
        branchDivergenceFen: resolved.branchDivergenceFen,
        needsAsyncContinuation: resolved.needsAsyncContinuation,
        steps: resolved.steps.map((s) => ({
          expectedSan: s.expectedSan,
          opponentReplySan: s.opponentReplySan,
          explanation: resolveCopyStr(s.explanation),
          hint: resolveCopyStr(s.hint) || undefined,
          prepareArrow: s.prepareArrow,
          isCustomOverride: s.isCustomOverride,
          fromDynamicContinuation: s.fromDynamicContinuation,
        })),
        totalPlayerMoves: Math.max(1, resolved.steps.length),
      });
    },
    [activeCourse, courseOverrides, initializeDrillSession, language, resolveCopyStr]
  );

  const handleExitWrongComparison = useCallback(() => {
    if (!wrongComparison) return;
    setBoardFen(wrongComparison.fenBefore);
    setLastMove(null);
    setBestMoveArrow(null);
    setWrongComparison(null);
    setCompareView("both");
    setDrillStatus("playing");
    setFeedback(null);
  }, [wrongComparison]);

  const handleStayOnTrack = useCallback(() => {
    if (!altComparison) return;
    const fenKey = normalizeRepertoireFenKey(altComparison.fenBefore);
    dismissedSuggestionsRef.current.add(fenKey);
    setSwitchLineSheetOpen(false);
    setBoardFen(altComparison.fenBefore);
    setLastMove(null);
    setBestMoveArrow(null);
    setAltComparison(null);
    setCompareView("both");
    setDrillStatus("playing");
    setFeedback(null);
  }, [altComparison]);

  const handleAdoptNewLine = useCallback(async () => {
    if (!altComparison || !activeDrill) return;
    const target = altComparison;
    const fenKey = normalizeRepertoireFenKey(target.fenBefore);
    const nowIso = new Date().toISOString();

    // 1) Save personal repertoire override (localStorage + Cloud Firestore)
    onSaveRepertoireOverride?.(activeCourse.id, {
      fenKey,
      moveSan: target.altSan,
      moveUci: target.altUci,
      userEvalPawns: target.userEval,
      engineEvalPawns: target.engineEval,
      updatedAt: nowIso,
    });

    toast.success(t("learn.switch.savedToast", { move: target.altSan }));

    // 2) Immediately play the adopted move on the board & close modal
    setSwitchLineSheetOpen(false);
    setAltComparison(null);
    setWrongComparison(null);
    setHintSquare(null);
    setBestMoveArrow(null);
    setCompareView("both");
    setBoardFen(target.fenAfterAlt);
    setLastMove({ from: target.altArrow.from, to: target.altArrow.to });
    playChessSound(
      target.altSan.includes("x") ? "capture" : "move",
      soundEnabled,
      soundPack
    );

    // 3) Dynamically fetch next continuation moves from Lichess Explorer (with local CC0 book / 1-ply fallback)
    setLoadingContinuation(true);
    setDrillStatus("waiting_reply");
    setFeedback(t("learn.lines.loadingContinuation"));

    continuationAbortRef.current?.abort();
    const controller = new AbortController();
    continuationAbortRef.current = controller;

    try {
      const cont = await fetchDynamicContinuationStep(
        target.fenAfterAlt,
        controller.signal
      );
      if (controller.signal.aborted) return;

      if (!cont.opponentReplySan) {
        setLoadingContinuation(false);
        completeActiveDrill(target.fenAfterAlt, {
          maxCombo: Math.max(1, drillMaxCombo),
          totalSteps: Math.max(1, activeDrill.totalPlayerMoves || activeDrill.steps.length),
          feedbackText: t("learn.correctMove", { san: target.altSan }),
        });
        return;
      }

      // Play opponent reply immediately with subtle animation
      let fenAfterOpp = target.fenAfterAlt;
      let oppFromTo: { from: string; to: string } | null = null;
      let oppSanPlayed = cont.opponentReplySan;
      try {
        const c2 = new Chess(target.fenAfterAlt);
        const oppMove = c2.move(cont.opponentReplySan);
        if (oppMove) {
          fenAfterOpp = c2.fen();
          oppFromTo = { from: oppMove.from, to: oppMove.to };
          oppSanPlayed = oppMove.san;
        }
      } catch {
        // ignore
      }

      const replyTimer = window.setTimeout(() => {
        if (controller.signal.aborted) return;
        setBoardFen(fenAfterOpp);
        if (oppFromTo) setLastMove(oppFromTo);
        playChessSound(
          oppSanPlayed.includes("x") ? "capture" : "move",
          soundEnabled,
          soundPack
        );
        setLoadingContinuation(false);

        if (cont.nextExpectedSan) {
          const nextStepIdx = stepIdx + 1;
          setActiveDrill((prev) => {
            if (!prev) return prev;
            const kept = prev.steps.slice(0, stepIdx);
            kept.push({
              expectedSan: target.altSan,
              opponentReplySan: oppSanPlayed,
              explanation: getQuickMoveWhy(target.fenBefore, target.altSan, language),
              isCustomOverride: true,
            });
            kept.push({
              expectedSan: cont.nextExpectedSan!,
              opponentReplySan: cont.nextOpponentReplySan ?? undefined,
              explanation: getQuickMoveWhy(fenAfterOpp, cont.nextExpectedSan!, language),
              fromDynamicContinuation: true,
            });
            return {
              ...prev,
              isCustomLine: true,
              adoptedMoves: [
                ...(prev.adoptedMoves ?? []),
                { originalSan: target.bestSan, overrideSan: target.altSan },
              ],
              steps: kept,
              totalPlayerMoves: Math.max(1, kept.length),
            };
          });
          setCompletedSteps(nextStepIdx);
          setStepIdx(nextStepIdx);
          setDrillStatus("playing");
          setFeedback(null);
        } else {
          completeActiveDrill(fenAfterOpp, {
            maxCombo: Math.max(1, drillMaxCombo),
            totalSteps: Math.max(1, activeDrill.totalPlayerMoves || activeDrill.steps.length),
            feedbackText: t("learn.correctMove", { san: target.altSan }),
          });
        }
      }, 360);
      timersRef.current.push(replyTimer);
    } catch {
      if (!controller.signal.aborted) {
        setLoadingContinuation(false);
        completeActiveDrill(target.fenAfterAlt, {
          maxCombo: Math.max(1, drillMaxCombo),
          totalSteps: Math.max(1, activeDrill.totalPlayerMoves || activeDrill.steps.length),
          feedbackText: t("learn.correctMove", { san: target.altSan }),
        });
      }
    }
  }, [
    activeCourse.id,
    activeDrill,
    altComparison,
    completeActiveDrill,
    drillMaxCombo,
    language,
    onSaveRepertoireOverride,
    soundEnabled,
    soundPack,
    stepIdx,
    t,
  ]);

  const handleDrillMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!activeDrill) return false;
      if (
        drillStatus !== "playing" &&
        drillStatus !== "wrong" &&
        drillStatus !== "alternative"
      ) {
        return false;
      }
      const currentStep = activeDrill.steps[stepIdx];
      if (!currentStep) return false;

      const baseFen =
        drillStatus === "wrong" && wrongComparison
          ? wrongComparison.fenBefore
          : drillStatus === "alternative" && altComparison
            ? altComparison.fenBefore
            : boardFen;

      let chess: Chess;
      try {
        chess = new Chess(baseFen);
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

      const effectiveExpectedSan = resolveExpectedSanWithOverride(
        baseFen,
        currentStep.expectedSan
      );
      const fenKey = normalizeRepertoireFenKey(baseFen);
      const cachedExplorer = getCachedExplorerMoves(baseFen, "masters");
      const tierEval = evaluateDrillMoveTier({
        fenBefore: baseFen,
        playedSan: played.san,
        expectedSan: effectiveExpectedSan,
        explorerMoves: cachedExplorer?.moves ?? null,
        linkedGameAltCounts: linkedGameMoveCounts[fenKey] ?? null,
      });

      const isExpected = played.san === effectiveExpectedSan;

      // TIER 2 — Good Alternative (do NOT mark red/wrong!)
      if (!isExpected && tierEval && tierEval.tier === "alternative") {
        setWrongComparison(null);
        setAltComparison({
          source: "played",
          fenBefore: baseFen,
          fenAfterBest: tierEval.fenAfterBest,
          fenAfterAlt: tierEval.fenAfterPlayed,
          bestSan: tierEval.bestSan,
          altSan: tierEval.playedSan,
          altUci: tierEval.playedUci,
          bestArrow: tierEval.bestArrow,
          altArrow: tierEval.playedArrow,
          engineEval: tierEval.engineEvalPawns,
          userEval: tierEval.userEvalPawns,
          linkedGameCount: tierEval.linkedGameCount,
        });
        setSwitchLineSheetOpen(false);
        setCompareView("both");
        setBoardFen(baseFen);
        setLastMove(null);
        setHintSquare(null);
        setBestMoveArrow(tierEval.bestArrow);
        setDrillStatus("alternative");
        setFeedback(
          t("learn.alt.prompt", {
            best: tierEval.bestSan,
            played: tierEval.playedSan,
          })
        );
        playChessSound("move", soundEnabled, soundPack);
        return true;
      }

      // TIER 3 — True Mistake / Blunder
      if (!isExpected) {
        const bestArrow = tierEval?.bestArrow ?? { from: played.from, to: played.to };
        const fenAfterBest = tierEval?.fenAfterBest ?? baseFen;

        const refutation = computeOpeningDrillRefutation({
          fenBeforeWrong: baseFen,
          playedSan: played.san,
          expectedSan: effectiveExpectedSan,
          blunderSan: currentStep.blunderSan,
          opponentPunishmentSan: currentStep.opponentReplySan,
          explanation: currentStep.explanation,
          language,
        });

        const playedFen = chess.fen();
        const comparison: WrongMoveComparison = {
          fenBefore: baseFen,
          fenAfterBest,
          fenAfterPlayed: playedFen,
          bestSan: effectiveExpectedSan,
          playedSan: played.san,
          bestArrow,
          playedArrow: { from: played.from, to: played.to, color: "red" },
          bestEval: tierEval?.engineEvalPawns ?? estimatePositionEvalPawns(fenAfterBest),
          playedEval: tierEval?.userEvalPawns ?? estimatePositionEvalPawns(playedFen),
          explanation:
            currentStep.blunderSan && played.san === currentStep.blunderSan
              ? currentStep.explanation
              : refutation.whyFails,
        };

        setAltComparison(null);
        setSwitchLineSheetOpen(false);
        setWrongComparison(comparison);
        setCompareView("both");
        setBoardFen(baseFen);
        setLastMove(null);
        setHintSquare(null);
        setBestMoveArrow(bestArrow);
        setDrillStatus("wrong");
        setUsedHelpInDrill(true);
        setDrillCombo(0);
        setHearts((prev) => Math.max(0, prev - 1));
        setWhyBanner(null);
        setStepMissedSet((prev) => {
          const next = new Set(prev);
          next.add(stepIdx);
          return next;
        });
        setFeedback(
          t("learn.focus.mistakeBetter", {
            played: played.san,
            best: effectiveExpectedSan,
          })
        );
        commitSrsReview(baseFen, effectiveExpectedSan, 1);
        playChessSound("blunder", soundEnabled, soundPack);
        return true;
      }

      // TIER 1 — Exact repertoire move!
      const isFirstTry = !stepMissedSet.has(stepIdx);
      const nextCombo = isFirstTry ? drillCombo + 1 : 0;
      const nextMaxCombo = Math.max(drillMaxCombo, nextCombo);
      if (isFirstTry) {
        setDrillCombo(nextCombo);
        setDrillMaxCombo(nextMaxCombo);
      } else {
        setDrillCombo(0);
      }

      const prepArrow =
        currentStep.prepareArrow ??
        computeMovePreparationArrow(baseFen, played.san);
      const whyIdea =
        currentStep.explanation?.trim() ||
        getQuickMoveWhy(baseFen, played.san, language);

      setWrongComparison(null);
      setAltComparison(null);
      setSwitchLineSheetOpen(false);
      setCompareView("both");
      setHintSquare(null);
      setBestMoveArrow(prepArrow);
      setWhyBanner({
        moveSan: played.san,
        text: whyIdea,
        isTrap: activeDrill.kind === "trap",
      });
      commitSrsReview(
        baseFen,
        effectiveExpectedSan,
        isFirstTry ? (usedHelpInDrill ? 4 : 5) : 3
      );
      setSpotIdeaState({ stepKey: "", selectedId: null, unlocked: false });
      setBoardFen(chess.fen());
      setLastMove({ from: played.from, to: played.to });
      playChessSound(
        played.san.includes("x") ? "capture" : "move",
        soundEnabled,
        soundPack
      );

      setStepSnapshots((prev) => [
        ...prev,
        {
          stepIdx,
          completedSteps,
          boardFen: baseFen,
          lastMove,
          drillCombo,
        },
      ]);

      const totalSteps = Math.max(
        1,
        activeDrill.totalPlayerMoves || activeDrill.steps.length
      );
      const nextCompleted = completedSteps + 1;
      const nextStepIdx = stepIdx + 1;
      const hasMoreSteps =
        nextCompleted < totalSteps && nextStepIdx < activeDrill.steps.length;

      if (currentStep.opponentReplySan && hasMoreSteps) {
        setCompletedSteps(nextCompleted);
        setDrillStatus("waiting_reply");
        setFeedback(
          `${
            activeDrill.kind === "trap"
              ? t("learn.trapAvoided", { san: played.san })
              : t("learn.correctMove", { san: played.san })
          }${whyIdea ? ` — ${whyIdea}` : ""}`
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
          setBestMoveArrow(null);
          setStepIdx(nextStepIdx);
          setDrillStatus("playing");
        }, 720);
        timersRef.current.push(replyTimer);
        return true;
      }

      // Immediately cancel any background continuation fetches so final step completes cleanly
      continuationAbortRef.current?.abort();
      continuationAbortRef.current = null;

      let finalFenAfterDrill = chess.fen();
      if (currentStep.opponentReplySan) {
        const afterPlayerFen = chess.fen();
        try {
          const probe = new Chess(afterPlayerFen);
          const replyPreview = probe.move(currentStep.opponentReplySan);
          if (replyPreview) finalFenAfterDrill = probe.fen();
        } catch {
          // ignore
        }
        const finalReplyTimer = window.setTimeout(() => {
          try {
            const c2 = new Chess(afterPlayerFen);
            const replyMove = c2.move(currentStep.opponentReplySan!);
            if (replyMove) {
              setBoardFen(c2.fen());
              setLastMove({ from: replyMove.from, to: replyMove.to });
              setBestMoveArrow(null);
            }
          } catch {
            // ignore
          }
        }, 420);
        timersRef.current.push(finalReplyTimer);
      } else {
        setBestMoveArrow(null);
      }

      completeActiveDrill(finalFenAfterDrill, {
        maxCombo: nextMaxCombo,
        totalSteps,
        feedbackText: `${
          activeDrill.kind === "trap"
            ? t("learn.trapAvoided", { san: played.san })
            : t("learn.correctMove", { san: played.san })
        }${whyIdea ? ` — ${whyIdea}` : ""}`,
      });
      return true;
    },
    [
      activeDrill,
      altComparison,
      boardFen,
      commitSrsReview,
      completeActiveDrill,
      completedSteps,
      drillCombo,
      drillMaxCombo,
      drillStatus,
      language,
      lastMove,
      linkedGameMoveCounts,
      resolveExpectedSanWithOverride,
      soundEnabled,
      soundPack,
      stepIdx,
      stepMissedSet,
      t,
      usedHelpInDrill,
      wrongComparison,
    ]
  );

  const completeMicroChallengeStep = useCallback(
    (explanationText: string) => {
      if (!activeDrill) return;
      const currentStep = activeDrill.steps[stepIdx];
      if (!currentStep) return;
      const nextStep = activeDrill.steps[stepIdx + 1];
      const nextStepSameMove = Boolean(
        nextStep && nextStep.expectedSan === currentStep.expectedSan
      );
      const isFirstTry = !stepMissedSet.has(stepIdx);
      const nextCombo = isFirstTry ? drillCombo + 1 : 0;
      const nextMaxCombo = Math.max(drillMaxCombo, nextCombo);
      if (isFirstTry) {
        setDrillCombo(nextCombo);
        setDrillMaxCombo(nextMaxCombo);
      } else {
        setDrillCombo(0);
      }

      const totalSteps = Math.max(
        1,
        activeDrill.totalPlayerMoves || activeDrill.steps.length
      );
      const nextCompleted = completedSteps + 1;
      const nextStepIdx = stepIdx + 1;

      setStepSnapshots((prev) => [
        ...prev,
        {
          stepIdx,
          completedSteps,
          boardFen,
          lastMove,
          drillCombo,
        },
      ]);

      // Pre-move challenge paired with a follow-up play_move step on the same FEN
      if (nextStepSameMove && nextStepIdx < activeDrill.steps.length) {
        const advTimer = window.setTimeout(() => {
          setSpotSquareFeedback(null);
          setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
          setHintSquare(null);
          setCompletedSteps(nextCompleted);
          setStepIdx(nextStepIdx);
          setDrillStatus("playing");
          setFeedback(null);
        }, 420);
        timersRef.current.push(advTimer);
        return;
      }

      // Standalone spot_square / plan_quiz step: play expectedSan visually if possible, then advance/complete
      let afterMoveFen = boardFen;
      let moveFromTo: { from: string; to: string } | null = lastMove;
      try {
        const chess = new Chess(boardFen);
        const mv = chess.move(currentStep.expectedSan);
        if (mv) {
          afterMoveFen = chess.fen();
          moveFromTo = { from: mv.from, to: mv.to };
        }
      } catch {
        // leave fen unchanged if step is pure identification
      }

      if (nextCompleted < totalSteps && nextStepIdx < activeDrill.steps.length) {
        setBoardFen(afterMoveFen);
        setLastMove(moveFromTo);
        setDrillStatus("waiting_reply");
        const advTimer = window.setTimeout(() => {
          let finalFen = afterMoveFen;
          if (currentStep.opponentReplySan) {
            try {
              const c2 = new Chess(afterMoveFen);
              const r = c2.move(currentStep.opponentReplySan);
              if (r) {
                finalFen = c2.fen();
                setLastMove({ from: r.from, to: r.to });
              }
            } catch {
              // ignore
            }
          }
          setBoardFen(finalFen);
          setSpotSquareFeedback(null);
          setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
          setHintSquare(null);
          setCompletedSteps(nextCompleted);
          setStepIdx(nextStepIdx);
          setDrillStatus("playing");
          setFeedback(null);
        }, 520);
        timersRef.current.push(advTimer);
        return;
      }

      setBoardFen(afterMoveFen);
      setLastMove(moveFromTo);
      setSpotSquareFeedback(null);
      setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
      completeActiveDrill(afterMoveFen, {
        maxCombo: nextMaxCombo,
        totalSteps,
        feedbackText: explanationText,
      });
    },
    [
      activeDrill,
      boardFen,
      completeActiveDrill,
      completedSteps,
      drillCombo,
      drillMaxCombo,
      lastMove,
      stepIdx,
      stepMissedSet,
    ]
  );

  const handleSpotSquareClick = useCallback(
    (square: string) => {
      if (!activeDrill || drillStatus !== "playing") return;
      const currentStep = activeDrill.steps[stepIdx];
      if (!currentStep || currentStep.challengeType !== "spot_square") return;
      const stepKey = `${activeDrill.id}:${stepIdx}:${boardFen}`;
      const target = (currentStep.targetSquare || "").toLowerCase();
      if (!target) return;

      if (square.toLowerCase() === target) {
        setSpotSquareFeedback({ stepKey, square, status: "correct" });
        setHintSquare(null);
        playChessSound("brilliant", soundEnabled, soundPack);
        toast.success(t("learn.skill.spotSquareCorrect"));
        completeMicroChallengeStep(currentStep.explanation);
      } else {
        setSpotSquareFeedback({ stepKey, square, status: "wrong" });
        setUsedHelpInDrill(true);
        setDrillCombo(0);
        setHearts((prev) => Math.max(0, prev - 1));
        setStepMissedSet((prev) => {
          const next = new Set(prev);
          next.add(stepIdx);
          return next;
        });
        playChessSound("blunder", soundEnabled, soundPack);
        toast.error(t("learn.skill.spotSquareWrong"));
      }
    },
    [
      activeDrill,
      boardFen,
      completeMicroChallengeStep,
      drillStatus,
      soundEnabled,
      soundPack,
      stepIdx,
      t,
    ]
  );

  const handlePlanQuizChoice = useCallback(
    (opt: { id: string; label: string; isCorrect: boolean }) => {
      if (!activeDrill || drillStatus !== "playing") return;
      const currentStep = activeDrill.steps[stepIdx];
      if (!currentStep || currentStep.challengeType !== "plan_quiz") return;
      const stepKey = `${activeDrill.id}:${stepIdx}:${boardFen}`;
      if (planQuizState.stepKey === stepKey && planQuizState.answeredCorrect) return;

      if (opt.isCorrect) {
        setPlanQuizState({ stepKey, selectedId: opt.id, answeredCorrect: true });
        playChessSound("move", soundEnabled, soundPack);
        toast.success(t("learn.skill.quizCorrect"));
        completeMicroChallengeStep(currentStep.explanation);
      } else {
        setPlanQuizState({ stepKey, selectedId: opt.id, answeredCorrect: false });
        setUsedHelpInDrill(true);
        setDrillCombo(0);
        setHearts((prev) => Math.max(0, prev - 1));
        setStepMissedSet((prev) => {
          const next = new Set(prev);
          next.add(stepIdx);
          return next;
        });
        playChessSound("blunder", soundEnabled, soundPack);
        toast.error(t("learn.skill.quizWrong"));
      }
    },
    [
      activeDrill,
      boardFen,
      completeMicroChallengeStep,
      drillStatus,
      planQuizState.answeredCorrect,
      planQuizState.stepKey,
      soundEnabled,
      soundPack,
      stepIdx,
      t,
    ]
  );

  const handleStepBack = useCallback(() => {
    if (!activeDrill) return;
    clearTimers();
    setBestMoveArrow(null);
    setHintSquare(null);
    setWrongComparison(null);
    setAltComparison(null);
    setSwitchLineSheetOpen(false);
    setLoadingContinuation(false);
    setSpotIdeaState({ stepKey: "", selectedId: null, unlocked: false });
    setSpotSquareFeedback(null);
    setPlanQuizState({ stepKey: "", selectedId: null, answeredCorrect: false });
    setWhyBanner(null);
    setFeedback(null);
    if (stepSnapshots.length === 0) return;
    const prev = stepSnapshots[stepSnapshots.length - 1];
    setStepSnapshots((list) => list.slice(0, list.length - 1));
    setStepIdx(prev.stepIdx);
    setCompletedSteps(prev.completedSteps);
    setBoardFen(prev.boardFen);
    setLastMove(prev.lastMove);
    setDrillCombo(prev.drillCombo);
    setLessonSummary(null);
    completionRecordedRef.current = false;
    setDrillStatus("playing");
  }, [activeDrill, clearTimers, stepSnapshots]);

  const handleDrillHint = useCallback(() => {
    if (!activeDrill) return;
    const step = activeDrill.steps[stepIdx];
    if (!step) return;
    if (step.challengeType === "spot_square" && step.targetSquare) {
      setHintSquare(step.targetSquare);
      setUsedHelpInDrill(true);
      setDrillCombo(0);
      setStepMissedSet((prev) => {
        const next = new Set(prev);
        next.add(stepIdx);
        return next;
      });
      return;
    }
    const targetFen =
      drillStatus === "wrong" && wrongComparison
        ? wrongComparison.fenBefore
        : drillStatus === "alternative" && altComparison
          ? altComparison.fenBefore
          : boardFen;
    const expected = resolveExpectedSanWithOverride(targetFen, step.expectedSan);
    try {
      const chess = new Chess(targetFen);
      const match = chess
        .moves({ verbose: true })
        .find((m) => m.san === expected);
      if (match) {
        setBoardFen(targetFen);
        setHintSquare(match.from);
        setBestMoveArrow({ from: match.from, to: match.to });
        setUsedHelpInDrill(true);
        setDrillCombo(0);
        setStepMissedSet((prev) => {
          const next = new Set(prev);
          next.add(stepIdx);
          return next;
        });
      }
    } catch {
      // ignore
    }
  }, [
    activeDrill,
    altComparison,
    boardFen,
    drillStatus,
    resolveExpectedSanWithOverride,
    stepIdx,
    wrongComparison,
  ]);

  const handleSelectComparePill = useCallback(
    (mode: "best" | "played") => {
      if (!wrongComparison) return;
      if (compareView === mode) {
        setCompareView("both");
        setBoardFen(wrongComparison.fenBefore);
        setLastMove(null);
      } else {
        setCompareView(mode);
        if (mode === "best") {
          setBoardFen(wrongComparison.fenAfterBest);
          setLastMove({
            from: wrongComparison.bestArrow.from,
            to: wrongComparison.bestArrow.to,
          });
        } else {
          setBoardFen(wrongComparison.fenAfterPlayed);
          setLastMove({
            from: wrongComparison.playedArrow.from,
            to: wrongComparison.playedArrow.to,
          });
        }
      }
    },
    [compareView, wrongComparison]
  );

  const handleSelectAltPill = useCallback(
    (mode: "best" | "alt") => {
      if (!altComparison) return;
      if (mode === "alt") {
        // Preview the alternative move and immediately open the Switch Line confirmation bottom sheet
        setCompareView("played");
        setBoardFen(altComparison.fenAfterAlt);
        setLastMove({
          from: altComparison.altArrow.from,
          to: altComparison.altArrow.to,
        });
        setSwitchLineSheetOpen(true);
        return;
      }
      if (compareView === "best") {
        setCompareView("both");
        setBoardFen(altComparison.fenBefore);
        setLastMove(null);
      } else {
        setCompareView("best");
        setBoardFen(altComparison.fenAfterBest);
        setLastMove({
          from: altComparison.bestArrow.from,
          to: altComparison.bestArrow.to,
        });
      }
    },
    [altComparison, compareView]
  );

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

  // Render helper for a mini chessboard course preview card in Level 1 Hub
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
        onClick={() => {
          setSelectedCourseId(course.id);
          setSubTab("course");
          setSelectedTierFilter("all");
          setHubLevel("course");
        }}
        className={`group relative rounded-xl p-2.5 sm:p-3 text-start flex flex-col gap-2 transition-colors active:scale-[0.98] ${
          isBonus
            ? "bg-gradient-to-br from-[#332914] to-[#231E15] hover:from-[#3D3118] border border-[#F59E0B]/60 hover:border-[#FBBF24]"
            : "bg-[var(--surface-1)] hover:bg-[#2E2D29] border border-[var(--border-subtle)] hover:border-[#81B64C]/55"
        }`}
      >
        {/* Top badges row for skills / mastered courses */}
        {isSkill ? (
          <div className="absolute top-1.5 end-1.5 z-10 flex items-center gap-1">
            {isBonus && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#F59E0B] text-[#1A160B] text-[9px] font-extrabold shadow">
                <Crown className="w-2.5 h-2.5" />
                <span>{t("learn.skill.bonusBadge")}</span>
              </span>
            )}
            <div
              data-testid={`learn-skill-ring-${course.id}`}
              className="relative w-7 h-7 flex items-center justify-center rounded-full bg-black/55 backdrop-blur-xs"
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
              className={`absolute top-1.5 end-1.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold shadow-md ${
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

        <div className={`min-w-0 ${isSkill ? "pe-8" : ""}`}>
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

  // =========================================================================
  // PLAY VS ENGINE FROM DRILL POSITION
  // =========================================================================
  if (enginePlayState) {
    return (
      <PlayVsBotModal
        open={true}
        startFen={enginePlayState.fen}
        defaultSide={enginePlayState.playerColor}
        title={enginePlayState.title}
        eco={enginePlayState.eco}
        themeKey={themeKey}
        pieceStyle={pieceStyle}
        soundPack={soundPack}
        soundEnabled={soundEnabled}
        animationsEnabled={animationsEnabled}
        showCoordinates={showCoordinates}
        selectedCoachId={selectedCoachId}
        coachUseGif={coachUseGif}
        onClose={() => {
          setEnginePlayState(null);
          handleExitDrill();
        }}
        onReviewPlayedGame={(pgn) => {
          setEnginePlayState(null);
          handleExitDrill();
          onReviewBotGame?.(pgn);
        }}
      />
    );
  }

  // =========================================================================
  // FULL-FOCUS DRILL MODE (Bottom Nav Hidden on Mobile!)
  // =========================================================================
  if (activeDrill) {
    const totalPlayerMoves = Math.max(
      1,
      activeDrill.totalPlayerMoves || activeDrill.steps.length
    );
    const isBlindMode = drillMode === "blind";
    const isSpotIdeaMode = drillMode === "spot_idea";
    const isLessonComplete =
      drillStatus === "completed" || completedSteps >= totalPlayerMoves;
    const isBoardLockedBase =
      isLessonComplete || drillStatus === "waiting_reply";
    const resolvedSummary: LessonSummaryStats = lessonSummary ?? {
      accuracyPct: Math.round(
        (Math.max(0, totalPlayerMoves - stepMissedSet.size) / totalPlayerMoves) * 100
      ),
      xpEarned:
        (!usedHelpInDrill ? 25 : 15) +
        Math.min(30, Math.max(0, drillMaxCombo - 1) * 5),
      maxCombo: drillMaxCombo,
      finalFen: boardFen,
      firstTryCorrect: Math.max(0, totalPlayerMoves - stepMissedSet.size),
      totalSteps: totalPlayerMoves,
    };
    const progressPct = Math.round(
      (Math.min(
        isLessonComplete ? totalPlayerMoves : Math.max(completedSteps, stepIdx),
        totalPlayerMoves
      ) /
        totalPlayerMoves) *
        100
    );

    const currentStepObj = activeDrill.steps[stepIdx];
    const strategicClue =
      currentStepObj && boardFen
        ? currentStepObj.hint ||
          getStrategicMoveClue(
            boardFen,
            resolveExpectedSanWithOverride(boardFen, currentStepObj.expectedSan),
            language
          )
        : t("learn.yourTurn");

    const activeExpectedSan = currentStepObj
      ? resolveExpectedSanWithOverride(boardFen, currentStepObj.expectedSan)
      : "";
    const currentStepKey = `${activeDrill.id}:${stepIdx}:${boardFen}`;
    const spotPrompt =
      isSpotIdeaMode && currentStepObj && boardFen && !isLessonComplete
        ? buildSpotTheIdeaPrompt(boardFen, activeExpectedSan, language)
        : null;
    const isSpotUnlocked =
      !isSpotIdeaMode ||
      (spotIdeaState.stepKey === currentStepKey && spotIdeaState.unlocked);
    const isSkillStep = activeCourse.category === "skills" || Boolean(activeCourse.isFunBonus);
    const activeChallengeType: MicroChallengeType =
      currentStepObj?.challengeType ?? "play_move";
    const isSpotSquareStep =
      !isLessonComplete &&
      drillStatus === "playing" &&
      activeChallengeType === "spot_square" &&
      Boolean(currentStepObj?.targetSquare);
    const isPlanQuizStep =
      !isLessonComplete &&
      drillStatus === "playing" &&
      activeChallengeType === "plan_quiz" &&
      Boolean(currentStepObj?.planQuiz);
    const isOutOfHearts = isSkillStep && hearts <= 0 && !isLessonComplete;

    const isSpotWaitingChoice =
      isSpotIdeaMode &&
      activeChallengeType === "play_move" &&
      drillStatus === "playing" &&
      !isLessonComplete &&
      !isSpotUnlocked &&
      Boolean(spotPrompt);
    const isBoardLocked =
      isBoardLockedBase ||
      isSpotWaitingChoice ||
      isSpotSquareStep ||
      isPlanQuizStep ||
      isOutOfHearts;
    const blindRecall = computeBlindRecallScore(
      resolvedSummary.firstTryCorrect,
      resolvedSummary.totalSteps
    );

    const microHighlightSquares =
      spotSquareFeedback && spotSquareFeedback.stepKey === currentStepKey
        ? [
            {
              square: spotSquareFeedback.square,
              color:
                spotSquareFeedback.status === "correct"
                  ? "#22C55E"
                  : "#EF4444",
            },
          ]
        : [];

    const activeBestArrow = isBlindMode
      ? null
      : wrongComparison && compareView === "played"
        ? null
        : wrongComparison
          ? wrongComparison.bestArrow
          : altComparison && compareView === "played"
            ? null
            : altComparison
              ? altComparison.bestArrow
              : bestMoveArrow ??
                (drillStatus === "playing" &&
                currentStepObj?.conceptArrow &&
                !(
                  isSpotSquareStep &&
                  currentStepObj.conceptArrow.to.toLowerCase() ===
                    currentStepObj.targetSquare?.toLowerCase()
                )
                  ? currentStepObj.conceptArrow
                  : null);

    const activeAltGreenArrow =
      altComparison && (compareView === "both" || compareView === "played")
        ? {
            from: altComparison.altArrow.from,
            to: altComparison.altArrow.to,
            color: "#9ED870",
            opacity: compareView === "both" ? 0.58 : 0.88,
          }
        : null;

    const activePlayedRedArrow =
      wrongComparison && (compareView === "both" || compareView === "played")
        ? wrongComparison.playedArrow
        : null;

    const activeClassification =
      drillStatus === "completed"
        ? "best"
        : wrongComparison && compareView === "played"
          ? "mistake"
          : wrongComparison && compareView === "best"
            ? "best"
            : altComparison && compareView === "played"
              ? "good"
              : altComparison && compareView === "best"
                ? "best"
                : null;

    return (
      <section
        data-testid="learn-drill-focus"
        className="w-full max-w-[540px] md:max-w-[920px] mx-auto space-y-2.5 sm:space-y-3 pb-4"
      >
        {/* Slim Focus Top Header + Progress Bar */}
        <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleExitDrill()}
              data-testid="learn-back-to-path"
              aria-label={t("learn.backToPath")}
              className="relative z-30 shrink-0 cursor-pointer w-9 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white flex items-center justify-center"
            >
              <BackIcon className="w-4 h-4" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-xs sm:text-sm font-bold text-white truncate flex items-center justify-center gap-1.5">
                <span className="truncate">
                  {getLocalizedCopy(activeCourse.title, language)}
                </span>
                {activeDrill.isCustomLine && (
                  <span
                    data-testid="learn-drill-custom-pill"
                    className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40 shrink-0"
                  >
                    {t("learn.lines.yourLineBadge")}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {activeDrill.title} ·{" "}
                <span dir="ltr" className="font-mono">
                  {activeDrill.eco}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isSkillStep && (
                <div
                  data-testid="learn-hearts-bar"
                  aria-label={t("learn.skill.heartsLabel")}
                  className="h-9 px-2 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 flex items-center gap-0.5"
                >
                  {[0, 1, 2].map((idx) => (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 transition-colors ${
                        idx < hearts
                          ? "text-[#F87171] fill-[#F87171]"
                          : "text-white/20"
                      }`}
                    />
                  ))}
                </div>
              )}

              {drillCombo >= 2 && (
                <motion.div
                  key={`combo-${drillCombo}`}
                  initial={{ scale: 0.65, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 16 }}
                  data-testid="learn-combo-badge"
                  className="h-9 px-2 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#FCD34D] flex items-center gap-1 text-[11px] font-extrabold font-mono tabular-nums"
                >
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                  <span>{drillCombo}x</span>
                </motion.div>
              )}

              <div className="w-9 h-9 rounded-lg bg-[#81B64C]/15 border border-[#81B64C]/35 text-[#A7E16C] flex items-center justify-center shrink-0 font-mono tabular-nums text-[11px] font-bold">
                {Math.min(
                  isLessonComplete ? totalPlayerMoves : stepIdx + 1,
                  totalPlayerMoves
                )}
                /{totalPlayerMoves}
              </div>
            </div>
          </div>

          {/* Slim Emerald Progress Bar */}
          <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div
              className="h-full bg-[#81B64C] transition-all duration-300"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Live Eval Readout Bar */}
        <div
          dir="ltr"
          data-testid="learn-focus-eval-bar"
          style={{ direction: "ltr" }}
          className="flex items-center justify-between px-1 text-[11px] sm:text-xs font-mono tabular-nums"
        >
          {(() => {
            const renderEvalReadout = (
              key: "learn.eval.engineMove" | "learn.eval.userMove",
              val: number,
              colorClass: string
            ) => {
              const sentinel = "__EVAL__";
              const [before = "", after = ""] = t(key, {
                eval: sentinel,
              }).split(sentinel);
              const formatted = formatEvalPawns(val);
              return (
                <span
                  dir={isRtl ? "rtl" : "ltr"}
                  style={{ unicodeBidi: "isolate" }}
                  className={`inline-flex items-baseline gap-1 font-bold ${colorClass}`}
                >
                  <span className="font-sans">{before.trim()}</span>
                  <span
                    dir="ltr"
                    style={{ direction: "ltr", unicodeBidi: "isolate" }}
                    className="font-mono tabular-nums"
                  >
                    {formatted}
                  </span>
                  {after.trim() ? (
                    <span className="font-sans">{after.trim()}</span>
                  ) : null}
                </span>
              );
            };

            if (wrongComparison) {
              return (
                <>
                  {renderEvalReadout(
                    "learn.eval.engineMove",
                    wrongComparison.bestEval,
                    "text-[#A7E16C]"
                  )}
                  {renderEvalReadout(
                    "learn.eval.userMove",
                    wrongComparison.playedEval,
                    "text-[#FCA5A5]"
                  )}
                </>
              );
            }
            if (altComparison) {
              return (
                <>
                  {renderEvalReadout(
                    "learn.eval.userMove",
                    altComparison.userEval,
                    "text-[#D9F99D]"
                  )}
                  {renderEvalReadout(
                    "learn.eval.engineMove",
                    altComparison.engineEval,
                    "text-[#A7E16C]"
                  )}
                </>
              );
            }
            return (
              <>
                <span className="text-[var(--text-muted)] font-sans">
                  {activeDrill.playerColor === "w"
                    ? t("learn.playAsWhite")
                    : t("learn.playAsBlack")}
                </span>
                {(() => {
                  const sentinel = "__VAL__";
                  const [before = "", after = ""] = t("learn.focus.evalLabel", {
                    val: sentinel,
                  }).split(sentinel);
                  return (
                    <span
                      dir={isRtl ? "rtl" : "ltr"}
                      style={{ unicodeBidi: "isolate" }}
                      className="inline-flex items-baseline gap-1 text-white font-bold"
                    >
                      <span className="font-sans">{before.trim()}</span>
                      <span
                        dir="ltr"
                        style={{ direction: "ltr", unicodeBidi: "isolate" }}
                        className="font-mono tabular-nums"
                      >
                        {formatEvalPawns(liveEvalPawns)}
                      </span>
                      {after.trim() ? (
                        <span className="font-sans">{after.trim()}</span>
                      ) : null}
                    </span>
                  );
                })()}
              </>
            );
          })()}
        </div>

        {/* Responsive Board + Controls Layout */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-3 md:gap-5 items-start">
          {/* Interactive Board Column */}
          <div className="w-full max-w-[440px] mx-auto space-y-2.5">
            <ChessBoard
              fen={boardFen}
              orientation={activeDrill.playerColor}
              themeKey={themeKey}
              pieceStyle={pieceStyle}
              lastMove={lastMove}
              moveClassification={activeClassification}
              hintSquare={isBlindMode ? null : hintSquare}
              highlightSquares={microHighlightSquares}
              bestMoveArrow={activeBestArrow}
              altMoveArrow={isBlindMode ? null : activeAltGreenArrow}
              threatArrow={isBlindMode ? null : activePlayedRedArrow}
              animationsEnabled={animationsEnabled}
              showCoordinates={showCoordinates}
              animationKey={`${activeDrill.id}-${stepIdx}-${compareView}`}
              onSquareClick={
                isSpotSquareStep && !isOutOfHearts
                  ? handleSpotSquareClick
                  : undefined
              }
              onMoveAttempt={isBoardLocked ? undefined : handleDrillMove}
            />

            {/* Quick 1-line Concept Card shown in micro-lessons before the move (hidden during spot_square to avoid duplicating the prompt card) */}
            {!isLessonComplete && !isSpotSquareStep && currentStepObj?.conceptLine && (
              <div
                data-testid="learn-concept-card"
                className="rounded-xl bg-[#1E2A21] border border-[#81B64C]/40 px-3 py-2 text-xs flex items-start gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#A7E16C] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-[#A7E16C] uppercase tracking-wide">
                    {t("learn.skill.conceptLabel")}:{" "}
                  </span>
                  <span className="text-white/95 font-semibold leading-snug">
                    {renderBiDiChessText(currentStepObj.conceptLine)}
                  </span>
                </div>
              </div>
            )}

            {/* Out-of-hearts instant refill banner */}
            {isOutOfHearts && (
              <div
                data-testid="learn-out-of-hearts"
                className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/45 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#FECACA]">
                  <Heart className="w-4 h-4 text-[#F87171] shrink-0" />
                  <span>{t("learn.skill.outOfHearts")}</span>
                </div>
                <button
                  type="button"
                  data-testid="learn-refill-hearts-btn"
                  onClick={() => setHearts(3)}
                  className="px-3 py-1.5 rounded-lg bg-[#81B64C] text-[#11150F] text-xs font-extrabold whitespace-nowrap hover:brightness-105"
                >
                  {t("learn.skill.refillHearts")}
                </button>
              </div>
            )}

            {/* 3-Mode Learning Switcher: Guided | Spot the Idea | Blind Test (hidden during explicit spot_square / plan_quiz micro-challenges) */}
            {!isLessonComplete && !isSpotSquareStep && !isPlanQuizStep && (
              <div
                data-testid="learn-drill-mode-switcher"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]"
              >
                {(
                  [
                    { id: "guided" as const, label: t("learn.mode.guided") },
                    { id: "spot_idea" as const, label: t("learn.mode.spotIdea") },
                    { id: "blind" as const, label: t("learn.mode.blindTest") },
                  ] as const
                ).map((m) => {
                  const active = drillMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`learn-mode-${m.id}`}
                      onClick={() => {
                        setDrillMode(m.id);
                        setSpotIdeaState({ stepKey: "", selectedId: null, unlocked: false });
                        if (m.id === "blind") {
                          setHintSquare(null);
                          setBestMoveArrow(null);
                        }
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[10px] sm:text-[11px] font-bold truncate transition-colors ${
                        active
                          ? "bg-[#81B64C]/22 text-[#A7E16C] border border-[#81B64C]/50"
                          : "text-[var(--text-muted)] hover:text-white border border-transparent"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Comparison Banner + Clickable Move Pills right below the board */}
            {altComparison ? (
              <div
                data-testid="learn-alt-comparison"
                className="space-y-2.5"
              >
                <div className="rounded-xl bg-[#81B64C]/14 border border-[#81B64C]/45 px-3.5 py-2.5 text-center space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#ECFCCB]">
                    {renderBiDiChessText(
                      altComparison.source === "linked_games"
                        ? t("learn.alt.fromGamesPrompt", {
                            best: altComparison.bestSan,
                            alt: altComparison.altSan,
                          })
                        : t("learn.alt.prompt", {
                            best: altComparison.bestSan,
                            played: altComparison.altSan,
                          })
                    )}
                  </p>
                  <p className="text-[11px] text-[#D9F99D]/85">
                    {renderBiDiChessText(
                      altComparison.source === "linked_games"
                        ? t("learn.alt.fromGamesCount", {
                            count: altComparison.linkedGameCount,
                          })
                        : t("learn.alt.tapToSwitch", {
                            alt: altComparison.altSan,
                          })
                    )}
                  </p>
                </div>

                {/* 2 Clickable Comparison Pills + Hint Button */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="learn-alt-best-pill"
                    onClick={() => handleSelectAltPill("best")}
                    aria-pressed={compareView === "best" || compareView === "both"}
                    className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      compareView === "best" || compareView === "both"
                        ? "bg-[#81B64C] text-[#11150F] shadow-[0_3px_0_#45753C]"
                        : "bg-[var(--surface-2)] text-[#A7E16C] border border-[#81B64C]/45"
                    }`}
                  >
                    <span dir="ltr" style={{ direction: "ltr" }}>
                      {altComparison.bestSan}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="learn-alt-switch-pill"
                    onClick={() => handleSelectAltPill("alt")}
                    aria-pressed={compareView === "played"}
                    className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      compareView === "played"
                        ? "bg-[#9ED870] text-[#11150F] shadow-[0_3px_0_#4D7C0F]"
                        : "bg-[var(--surface-2)] text-[#D9F99D] border border-[#9ED870]/50 hover:bg-[#363932]"
                    }`}
                  >
                    <span dir="ltr" style={{ direction: "ltr" }}>
                      {altComparison.altSan}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDrillHint}
                    data-testid="learn-hint-button"
                    aria-label={t("learn.focus.hintAria")}
                    className="w-11 h-11 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-[#F7C631] flex items-center justify-center shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : wrongComparison ? (
              <div
                data-testid="learn-wrong-comparison"
                className="space-y-2.5"
              >
                <div className="rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/40 px-3.5 py-2.5 text-center space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#FECACA]">
                    {renderBiDiChessText(
                      t("learn.focus.mistakeBetter", {
                        played: wrongComparison.playedSan,
                        best: wrongComparison.bestSan,
                      })
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {renderBiDiChessText(wrongComparison.explanation)}
                  </p>
                </div>

                {/* 2 Clickable Comparison Pills + Hint Button */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="learn-compare-best-pill"
                    onClick={() => handleSelectComparePill("best")}
                    aria-pressed={compareView === "best"}
                    className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      compareView === "best" || compareView === "both"
                        ? "bg-[#81B64C] text-[#11150F] shadow-[0_3px_0_#45753C]"
                        : "bg-[var(--surface-2)] text-[#A7E16C] border border-[#81B64C]/45"
                    }`}
                  >
                    <span dir="ltr">{wrongComparison.bestSan}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="learn-compare-played-pill"
                    onClick={() => handleSelectComparePill("played")}
                    aria-pressed={compareView === "played"}
                    className={`flex-1 h-11 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      compareView === "played"
                        ? "bg-[#EF4444] text-white shadow-[0_3px_0_#991B1B]"
                        : "bg-[var(--surface-2)] text-[#FCA5A5] border border-[#EF4444]/45"
                    }`}
                  >
                    <span dir="ltr">{wrongComparison.playedSan}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDrillHint}
                    data-testid="learn-hint-button"
                    aria-label={t("learn.focus.hintAria")}
                    className="w-11 h-11 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-[#F7C631] flex items-center justify-center shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>

                {/* Try Again / Continue Action */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="learn-try-again-btn"
                    onClick={handleExitWrongComparison}
                    className="btn-chess-secondary flex-1 h-10 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t("learn.focus.tryAgainBtn")}</span>
                  </button>
                  {activeDrill.nextNodeId && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextNode = activeCourse.nodes.find(
                          (n) => n.id === activeDrill.nextNodeId
                        );
                        if (nextNode) startNodeDrill(nextNode);
                      }}
                      className="btn-chess-primary flex-1 h-10 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <span>{t("learn.focus.continueBtn")}</span>
                      <ForwardIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {isLessonComplete ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 360, damping: 24 }}
                    data-testid="learn-lesson-summary-card"
                    className="rounded-2xl bg-[#1E2B20] border border-[#81B64C]/55 p-4 space-y-3.5 shadow-[var(--shadow-elevated)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          activeCourse.isFunBonus
                            ? "bg-[#F59E0B]/25 border-[#FBBF24]/60"
                            : "bg-[#81B64C]/20 border-[#81B64C]/45"
                        }`}
                      >
                        {activeCourse.isFunBonus ? (
                          <Crown className="w-5 h-5 text-[#FCD34D]" />
                        ) : (
                          <Trophy className="w-5 h-5 text-[#FCD34D]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-white">
                          {activeCourse.category === "skills"
                            ? t("learn.skill.lessonCompleteTitle")
                            : t("learn.summary.title")}
                        </h3>
                        <p className="text-[11px] text-[#D9F99D]/85">
                          {t("learn.summary.subtitle")}
                        </p>
                      </div>
                    </div>

                    {activeCourse.isFunBonus && (
                      <div
                        data-testid="learn-horus-badge"
                        className="rounded-xl bg-gradient-to-r from-[#F59E0B]/25 via-[#FBBF24]/20 to-[#F59E0B]/25 border border-[#FBBF24]/60 px-3 py-2 flex items-center justify-center gap-2 text-xs font-extrabold text-[#FEF08A]"
                      >
                        <Crown className="w-4 h-4 text-[#FBBF24]" />
                        <span>{t("learn.skill.horusBadge")}</span>
                      </div>
                    )}

                    <div className={`grid gap-2 text-center ${isBlindMode ? "grid-cols-4" : "grid-cols-3"}`}>
                      <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {t("learn.summary.accuracy")}
                        </div>
                        <div
                          dir="ltr"
                          className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#A7E16C]"
                        >
                          {resolvedSummary.accuracyPct}%
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {t("learn.summary.xpEarned")}
                        </div>
                        <div
                          dir="ltr"
                          className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#FCD34D]"
                        >
                          +{resolvedSummary.xpEarned}
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/25 border border-white/10 py-2 px-1">
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {t("learn.summary.maxCombo")}
                        </div>
                        <div
                          dir="ltr"
                          className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-[#FB923C]"
                        >
                          {resolvedSummary.maxCombo}x
                        </div>
                      </div>
                      {isBlindMode && (
                        <div
                          data-testid="learn-blind-recall-badge"
                          className="rounded-xl bg-[#81B64C]/18 border border-[#81B64C]/45 py-2 px-1"
                        >
                          <div className="text-[10px] text-[#D9F99D]">
                            {t("learn.blind.recallGrade")}
                          </div>
                          <div
                            dir="ltr"
                            className="text-sm sm:text-base font-mono tabular-nums font-extrabold text-white"
                          >
                            {blindRecall.grade} · {blindRecall.pct}%
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {activeDrill.nextNodeId && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextNode = activeCourse.nodes.find(
                              (n) => n.id === activeDrill.nextNodeId
                            );
                            if (nextNode) startNodeDrill(nextNode);
                          }}
                          data-testid="learn-summary-next-btn"
                          className="btn-chess-primary h-10 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                        >
                          <span>{t("learn.summary.nextLevel")}</span>
                          <ForwardIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="learn-summary-replay-btn"
                        onClick={() => initializeDrillSession(activeDrill)}
                        className="btn-chess-secondary h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#A7E16C]" />
                        <span>{t("learn.summary.replay")}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="learn-summary-back-btn"
                        onClick={() => handleExitDrill()}
                        className="btn-chess-secondary h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <BackIcon className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        <span>{t("learn.summary.backToPath")}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="learn-summary-engine-btn"
                        onClick={() => {
                          clearTimers();
                          setEnginePlayState({
                            fen: resolvedSummary.finalFen,
                            playerColor: activeDrill.playerColor,
                            title: activeDrill.title,
                            eco: activeDrill.eco,
                          });
                        }}
                        className="btn-chess-secondary h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Bot className="w-3.5 h-3.5 text-[#A7E16C]" />
                        <span className="truncate">{t("learn.summary.playEngine")}</span>
                      </button>
                    </div>
                  </motion.div>
                ) : feedback ? (
                  <div
                    role="status"
                    data-testid="learn-drill-feedback"
                    className="rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/45 text-[#DCFCE7] px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2"
                  >
                    {loadingContinuation ? (
                      <Loader2 className="w-4 h-4 shrink-0 mt-0.5 text-[#81B64C] animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#81B64C]" />
                    )}
                    <div className="space-y-0.5 min-w-0">
                      {whyBanner && (
                        <div className="text-[10px] font-bold text-[#A7E16C]">
                          {t("learn.why.label")}
                        </div>
                      )}
                      <span>{renderBiDiChessText(feedback)}</span>
                    </div>
                  </div>
                ) : isSpotSquareStep ? (
                  <div
                    data-testid="learn-spot-square-card"
                    className="rounded-xl bg-[#1F2C24] border border-[#81B64C]/55 px-3.5 py-3 text-xs flex items-start gap-2.5"
                  >
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#A7E16C]" />
                    <div className="space-y-0.5 min-w-0 text-start">
                      <span className="font-bold text-[#A7E16C] text-[10px] uppercase tracking-wide">
                        {t("learn.skill.conceptLabel")}
                      </span>
                      <p className="font-bold text-white leading-snug">
                        {renderBiDiChessText(
                          currentStepObj?.spotPrompt || strategicClue
                        )}
                      </p>
                    </div>
                  </div>
                ) : isPlanQuizStep && currentStepObj?.planQuiz ? (
                  <div
                    data-testid="learn-plan-quiz-card"
                    className="rounded-xl bg-[var(--surface-1)] border border-[#81B64C]/45 p-3 space-y-2"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A7E16C]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{renderBiDiChessText(currentStepObj.planQuiz.prompt)}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {currentStepObj.planQuiz.options.map((opt) => {
                        const isThisStep = planQuizState.stepKey === currentStepKey;
                        const isPicked = isThisStep && planQuizState.selectedId === opt.id;
                        const showCorrect =
                          isThisStep && planQuizState.answeredCorrect && opt.isCorrect;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isOutOfHearts}
                            data-testid={`learn-plan-opt-${opt.id}`}
                            onClick={() => handlePlanQuizChoice(opt)}
                            className={`px-3 py-2 rounded-lg text-start text-xs font-semibold border transition-colors disabled:opacity-50 ${
                              showCorrect
                                ? "bg-[#22C55E]/20 border-[#22C55E]/65 text-[#DCFCE7]"
                                : isPicked && !opt.isCorrect
                                  ? "bg-[#EF4444]/20 border-[#EF4444]/65 text-[#FCA5A5]"
                                  : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-white"
                            }`}
                          >
                            {renderBiDiChessText(opt.label)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : isBlindMode ? (
                  <div
                    data-testid="learn-blind-badge"
                    className="rounded-xl bg-[#2B2523] border border-[#F59E0B]/35 px-3.5 py-2.5 text-xs flex items-center justify-center gap-2 text-[#FDE68A] font-bold"
                  >
                    <Shield className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                    <span>{t("learn.blind.badge")}</span>
                  </div>
                ) : isSpotIdeaMode && spotPrompt && !isSpotUnlocked ? (
                  <div
                    data-testid="learn-spot-idea-card"
                    className="rounded-xl bg-[var(--surface-1)] border border-[#81B64C]/40 p-3 space-y-2"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A7E16C]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{t("learn.spotIdea.prompt")}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {spotPrompt.options.map((opt) => {
                        const selectedId =
                          spotIdeaState.stepKey === currentStepKey
                            ? spotIdeaState.selectedId
                            : null;
                        const isPicked = selectedId === opt.id;
                        const revealCorrect = Boolean(selectedId && opt.isCorrect);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`learn-spot-opt-${opt.id}`}
                            onClick={() => {
                              setSpotIdeaState({
                                stepKey: currentStepKey,
                                selectedId: opt.id,
                                unlocked: true,
                              });
                              if (opt.isCorrect) {
                                toast.success(t("learn.spotIdea.correct"));
                              } else {
                                toast.info(t("learn.spotIdea.wrong"));
                              }
                            }}
                            className={`px-2.5 py-2 rounded-lg text-start text-[11px] font-semibold border transition-colors ${
                              revealCorrect
                                ? "bg-[#22C55E]/20 border-[#22C55E]/60 text-[#DCFCE7]"
                                : isPicked
                                  ? "bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FCA5A5]"
                                  : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-white"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div
                    data-testid="learn-strategic-clue"
                    className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs flex items-start gap-2 text-[var(--text-secondary)]"
                  >
                    <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[#F7C631]" />
                    <div className="space-y-0.5 min-w-0 text-start">
                      <span className="font-bold text-[#FDE68A] text-[10px] uppercase tracking-wide">
                        {t("learn.clue.label")}
                      </span>
                      <p className="font-semibold text-white/95 leading-snug">
                        {renderBiDiChessText(strategicClue)}
                      </p>
                    </div>
                  </div>
                )}

              </div>
            )}

            {/* Always-Visible Compact Bottom Action Bar (prevents trapped blank space) */}
            <div
              data-testid="learn-drill-bottom-bar"
              className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-1.5 flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => initializeDrillSession(activeDrill)}
                data-testid="learn-reset-button"
                className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                <span className="truncate">{t("learn.action.reset")}</span>
              </button>

              {isLessonComplete ? (
                activeDrill.nextNodeId ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextNode = activeCourse.nodes.find(
                        (n) => n.id === activeDrill.nextNodeId
                      );
                      if (nextNode) startNodeDrill(nextNode);
                    }}
                    data-testid="learn-bottom-next-btn"
                    className="btn-chess-primary flex-[1.4] min-w-0 h-10 px-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span className="truncate">{t("learn.summary.nextLevel")}</span>
                    <ForwardIcon className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ) : null
              ) : (
                <>
                  <button
                    type="button"
                    disabled={stepSnapshots.length === 0}
                    onClick={handleStepBack}
                    data-testid="learn-step-back-button"
                    className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40"
                  >
                    <Undo2 className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                    <span className="truncate">{t("learn.action.stepBack")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={drillStatus !== "playing" || isBlindMode}
                    onClick={handleDrillHint}
                    data-testid="learn-bottom-hint-button"
                    aria-label={t("learn.focus.hintAria")}
                    className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#F7C631] shrink-0" />
                    <span className="truncate">{t("learn.hintBtn")}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handleExitDrill()}
                data-testid="learn-exit-button"
                className="btn-chess-secondary flex-1 min-w-0 h-10 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap text-[#FCA5A5] border-[#EF4444]/30 hover:border-[#EF4444]/60"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t("learn.action.exit")}</span>
              </button>
            </div>
          </div>

          {/* Desktop Side Context Card */}
          <aside className="hidden md:block rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span dir="ltr" className="text-xs font-mono font-bold text-[#A7E16C]">
                {activeCourse.eco}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {getLocalizedCopy(activeCourse.title, language)}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-white">{activeDrill.title}</h3>
              {activeDrill.isCustomLine && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40">
                  {t("learn.lines.yourLineBadge")}
                </span>
              )}
            </div>
            {activeDrill.isCustomLine && activeDrill.adoptedMoves?.[0] && (
              <p className="text-[11px] text-[#A7E16C]">
                {renderBiDiChessText(
                  t("learn.lines.customAppliedNote", {
                    move: activeDrill.adoptedMoves[0].overrideSan,
                  })
                )}
              </p>
            )}
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {renderBiDiChessText(
                altComparison
                  ? altComparison.source === "linked_games"
                    ? t("learn.alt.fromGamesPrompt", {
                        best: altComparison.bestSan,
                        alt: altComparison.altSan,
                      })
                    : t("learn.alt.prompt", {
                        best: altComparison.bestSan,
                        played: altComparison.altSan,
                      })
                  : wrongComparison
                    ? t("learn.focus.playBestPrompt", {
                        best: wrongComparison.bestSan,
                      })
                    : drillStatus === "completed"
                      ? t("learn.summary.title")
                      : strategicClue
              )}
            </p>
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span>{t("learn.streak", { count: totalStreak })}</span>
              <span>{t("learn.xp", { xp: totalXp })}</span>
            </div>
          </aside>
        </div>

        {/* Switch Line Confirmation Bottom Sheet (vaul native drawer) */}
        <Drawer.Root
          open={switchLineSheetOpen && Boolean(altComparison)}
          onOpenChange={setSwitchLineSheetOpen}
        >
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md" />
            <Drawer.Content
              data-testid="learn-switch-line-sheet"
              aria-describedby="switch-line-desc"
              className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md rounded-t-3xl bg-[#262522] border border-white/15 shadow-[var(--shadow-elevated)] outline-none"
            >
              {altComparison && (
                <div className="p-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4">
                  <div className="w-10 h-1.5 rounded-full bg-white/25 mx-auto" />

                  <div className="text-center space-y-1.5">
                    <Drawer.Title
                      id="switch-line-title"
                      className="text-base sm:text-lg font-extrabold text-white"
                    >
                      {t("learn.switch.title")}
                    </Drawer.Title>
                    <Drawer.Description
                      id="switch-line-desc"
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      {renderBiDiChessText(
                        t("learn.switch.subtitle", { move: altComparison.altSan })
                      )}
                    </Drawer.Description>
                  </div>

                  {/* Side-by-Side Eval Comparison */}
                  <div
                    dir="ltr"
                    style={{ direction: "ltr" }}
                    className="grid grid-cols-2 rounded-xl bg-[#302E2B] border border-white/10 p-3"
                  >
                    <div className="flex flex-col items-center gap-0.5 px-2 min-w-0">
                      <span
                        dir="ltr"
                        className="text-xs font-mono font-bold text-white/90"
                      >
                        {altComparison.altSan}
                      </span>
                      <span className="text-[11px] font-sans text-[var(--text-muted)]">
                        {t("learn.eval.userMove", { eval: "" })
                          .trim()
                          .replace(/[:：]\s*$/, "")}
                      </span>
                      <span
                        dir="ltr"
                        style={{ direction: "ltr", unicodeBidi: "isolate" }}
                        className="text-base font-mono tabular-nums font-extrabold text-[#D9F99D]"
                      >
                        {formatEvalPawns(altComparison.userEval)}
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 px-2 min-w-0 border-l border-white/10">
                      <span
                        dir="ltr"
                        className="text-xs font-mono font-bold text-white/90"
                      >
                        {altComparison.bestSan}
                      </span>
                      <span className="text-[11px] font-sans text-[var(--text-muted)]">
                        {t("learn.eval.engineMove", { eval: "" })
                          .trim()
                          .replace(/[:：]\s*$/, "")}
                      </span>
                      <span
                        dir="ltr"
                        style={{ direction: "ltr", unicodeBidi: "isolate" }}
                        className="text-base font-mono tabular-nums font-extrabold text-[#A7E16C]"
                      >
                        {formatEvalPawns(altComparison.engineEval)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="learn-switch-stay-btn"
                      onClick={handleStayOnTrack}
                      className="h-12 rounded-xl bg-[#3C3A37] hover:bg-[#4A4743] text-white font-bold text-xs sm:text-sm interactive-surface"
                    >
                      {t("learn.switch.stay")}
                    </button>
                    <button
                      type="button"
                      data-testid="learn-switch-adopt-btn"
                      onClick={() => {
                        void handleAdoptNewLine();
                      }}
                      className="h-12 rounded-xl bg-[#81B64C] hover:bg-[#91C85A] text-[#11150F] font-extrabold text-xs sm:text-sm shadow-[0_3px_0_#45753C] active:translate-y-[1px] interactive-surface"
                    >
                      {t("learn.switch.adopt")}
                    </button>
                  </div>
                </div>
              )}
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      </section>
    );
  }

  // =========================================================================
  // LEVEL 1 — VISUAL COURSE HUB (Openings | Fundamentals | Endgames)
  // =========================================================================
  if (hubLevel === "hub") {
    const workoutDone = Math.min(dailyWorkout.goal, dailyWorkout.completedIds.length);
    const workoutPct = Math.round((workoutDone / dailyWorkout.goal) * 100);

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
                onClick={() => setHubCategory(tab.key)}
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

        {/* Highlight Card: Daily Workout (warm amber accent + subtle chessboard texture) */}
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

            {/* Progress bar */}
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
              onClick={handleStartDailyWorkout}
              className="btn-chess-primary h-11 px-6 text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap w-full sm:w-auto"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t("learn.startBtn")}</span>
            </button>
          </div>
        </div>

        {/* Unboxed compact stats row */}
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
            onClick={handleStartDueReview}
            data-testid="learn-review-due-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#FDE68A] font-sans font-bold text-xs transition-colors"
          >
            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {dueSrsPositions.length + dueItems.length > 0
                ? t("learn.srs.count", {
                    count: dueSrsPositions.length || dueItems.length,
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
                      className="rounded-xl bg-gradient-to-r from-[#2D2411] to-[#231E15] border border-[#F59E0B]/45 px-4 py-3 flex items-start gap-3"
                    >
                      <Crown className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-extrabold text-[#FDE68A]">
                          {t("learn.skill.horusLoreTitle")}
                        </div>
                        <p className="text-xs text-[#FEF3C7]/90 leading-relaxed">
                          {getLocalizedCopy(horusCourse.loreQuote, language)}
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
        ) : hubCategory === "endgames" ? (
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
        ) : (
          <>
            {/* Grouped Miniature Chessboard Preview Cards: As White */}
            <div className="space-y-2.5">
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {t("learn.hub.asWhite")}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                {whiteCourses.map(renderCourseCard)}
              </div>
            </div>

            {/* Grouped Miniature Chessboard Preview Cards: As Black */}
            <div className="space-y-2.5">
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {t("learn.hub.asBlack")}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {blackCourses.map(renderCourseCard)}
              </div>
            </div>
          </>
        )}

        {/* Personal "From My Games" Shortcut under Openings */}
        {hubCategory === "openings" && (
          <button
            type="button"
            data-testid="learn-course-card-from_my_games"
            onClick={() => {
              setSelectedCourseId("from_my_games");
              setSubTab("course");
              setHubLevel("course");
            }}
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

  // =========================================================================
  // LEVEL 2 — SELECTED COURSE PATH (Back Arrow + Tier Header + Winding Rings)
  // =========================================================================
  const visibleTiers =
    selectedTierFilter === "all" ? COURSE_TIERS : [selectedTierFilter];

  return (
    <section
      data-testid="lotus-learn-view"
      className="w-full max-w-[1160px] mx-auto space-y-4"
    >
      {/* Level 2 Header: Back to Hub + Title + Unboxed Stats */}
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="learn-back-to-hub"
            aria-label={t("learn.hub.backToHub")}
            onClick={() => {
              clearTimers();
              setActiveDrill(null);
              setHubLevel("hub");
            }}
            className="w-9 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white flex items-center justify-center shrink-0"
          >
            <BackIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="learn-course-picker-btn"
            onClick={() => setCoursePickerOpen(true)}
            className="min-w-0 text-start group flex items-center gap-1.5 rounded-lg hover:bg-white/[0.04] px-1.5 py-0.5 interactive-surface"
          >
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-white truncate flex items-center gap-1">
                <span className="truncate">
                  {getLocalizedCopy(activeCourse.title, language)}
                </span>
                <ChevronDown className="w-4 h-4 text-[#FCD34D] shrink-0" />
              </div>
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                <span dir="ltr" className="font-mono tabular-nums">
                  {activeCourse.eco}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  dir={isRtl ? "rtl" : "ltr"}
                  style={{ unicodeBidi: "isolate" }}
                  className="font-sans"
                >
                  {t("learn.mastered", {
                    done: completedSet.size,
                    total: Math.max(1, activeCourse.nodes.length),
                  })}
                </span>
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono tabular-nums text-xs shrink-0">
          <span
            data-testid="learn-streak-badge"
            className="inline-flex items-center gap-1 text-[#FDBA74] font-bold"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{totalStreak}</span>
          </span>
          <span
            data-testid="learn-xp-badge"
            className="hidden sm:inline-flex items-center gap-1 text-[#A7E16C] font-bold"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{t("learn.xp", { xp: totalXp })}</span>
          </span>
        </div>
      </div>

      {/* 3 Sub-Tabs: Course | Critical | Lines */}
      <div
        role="tablist"
        aria-label={getLocalizedCopy(activeCourse.title, language)}
        className="grid grid-cols-3 gap-1 border-b border-[var(--border-subtle)] max-w-md"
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
              className={`relative px-3 py-2 text-xs sm:text-sm font-bold whitespace-nowrap interactive-surface ${
                active
                  ? "text-[#FCD34D]"
                  : "text-[var(--text-muted)] hover:text-white"
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="learnSubTabUnderline"
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                  className="absolute bottom-0 inset-x-3 h-[3px] rounded-t-full bg-[#F59E0B]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Sub-Tab 1: Tier Progression Header + Winding Node Path */}
      {subTab === "course" && (
        <div className="space-y-4">
          {activeCourse.loreQuote && (
            <div
              data-testid="learn-course-lore"
              className="rounded-xl bg-gradient-to-r from-[#2D2411] to-[#231E15] border border-[#F59E0B]/50 p-3.5 sm:p-4 flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/20 border border-[#FBBF24]/50 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5 text-[#FBBF24]" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-[#FDE68A]">
                    {t("learn.skill.horusLoreTitle")}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#F59E0B] text-[#1A160B] text-[9px] font-extrabold">
                    {t("learn.skill.horusBadge")}
                  </span>
                </div>
                <p className="text-xs text-[#FEF3C7]/90 leading-relaxed">
                  {getLocalizedCopy(activeCourse.loreQuote, language)}
                </p>
              </div>
            </div>
          )}

          {/* Sleek Tier Header Card: Beginner -> Amateur -> Club -> Master */}
          {!activeCourse.isDynamicPersonal && (
            <div
              data-testid="learn-tier-stepper"
              className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                <span>{t("learn.hub.tierProgression")}</span>
                {selectedTierFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedTierFilter("all")}
                    className="text-[#A7E16C] hover:underline"
                  >
                    {t("learn.showAllPersonalBtn")}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {COURSE_TIERS.map((tier, idx) => {
                  const tierNodes = nodesByTier[tier];
                  if (tierNodes.length === 0) {
                    return (
                      <div
                        key={tier}
                        className="flex flex-col items-center gap-1 opacity-35"
                      >
                        <div className="w-10 h-10 rounded-xl bg-[var(--surface-2)] flex items-center justify-center">
                          <Shield className="w-5 h-5 text-[var(--text-muted)]" />
                        </div>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-[var(--text-muted)] truncate max-w-full">
                          {t(`learn.tier.${tier}`)}
                        </span>
                      </div>
                    );
                  }
                  const tierDone = tierNodes.filter((n) =>
                    completedSet.has(n.id)
                  ).length;
                  const allDone = tierDone >= tierNodes.length;
                  const isActive = selectedTierFilter === tier;

                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() =>
                        setSelectedTierFilter((prev) =>
                          prev === tier ? "all" : tier
                        )
                      }
                      aria-pressed={isActive}
                      className={`flex flex-col items-center gap-1 rounded-lg py-1.5 px-1 transition-colors ${
                        isActive
                          ? "bg-[#81B64C]/18 ring-1 ring-[#81B64C]/60"
                          : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                          allDone
                            ? "bg-[#F7C631]/20 border-[#F7C631]/55 text-[#F7C631]"
                            : idx === 0 || tierDone > 0 || isActive
                              ? "bg-[#81B64C]/20 border-[#81B64C]/55 text-[#A7E16C]"
                              : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                        }`}
                      >
                        <Award className="w-5 h-5" />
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
          )}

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

          {activeCourse.isDynamicPersonal && activeCourse.nodes.length === 0 ? (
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
            visibleTiers.map((tier) => {
              const tierNodes = nodesByTier[tier];
              if (tierNodes.length === 0) return null;

              return (
                <div
                  key={tier}
                  data-testid={`learn-tier-${tier}`}
                  className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] overflow-hidden"
                >
                  {/* Highlighted Active Tier Banner */}
                  <div className="px-4 py-3 bg-[#1E2E21] border-b border-[#81B64C]/30 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-[#A7E16C]">
                        <span>{t(`learn.tier.${tier}`)}</span>
                        {activeCourse.lines.length >= 3 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D9F99D]/80">
                            <GitBranch className="w-3 h-3" />
                            <span>
                              {t("learn.lines.variationsCount", {
                                count: activeCourse.lines.length,
                              })}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {getLocalizedCopy(activeCourse.tierBanners[tier], language)}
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
                      const offsetPx = idx % 2 === 0 ? -32 : 32;
                      const nextOffsetPx = (idx + 1) % 2 === 0 ? -32 : 32;
                      const hasNext = idx < tierNodes.length - 1;
                      const nextDone =
                        hasNext && completedSet.has(tierNodes[idx + 1].id);
                      const ringR = 30;
                      const circumference = 2 * Math.PI * ringR;
                      const dashOffset =
                        circumference - (circumference * ringFillPct) / 100;
                      const nodeOverrideInfo = inspectNodeRepertoireOverrides(
                        node,
                        activeCourse.playerColor,
                        activeCourse,
                        courseOverrides
                      );

                      return (
                        <React.Fragment key={node.id}>
                          <div
                            className="relative flex flex-col items-center text-center max-w-[230px]"
                            style={{ transform: `translateX(${offsetPx}px)` }}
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
                              aria-label={getLocalizedCopy(node.title, language)}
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
                              <div className="text-xs font-bold text-white flex flex-wrap items-center justify-center gap-1">
                                <span>{getLocalizedCopy(node.title, language)}</span>
                                {nodeOverrideInfo.isCustom && (
                                  <span
                                    data-testid={`learn-node-custom-pill-${node.id}`}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-[#81B64C]/20 text-[#A7E16C] border border-[#81B64C]/40"
                                  >
                                    {t("learn.lines.yourLineBadge")}
                                  </span>
                                )}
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
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#FCA5A5] inline-flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>
                        {t("learn.criticalWarning", { blunder: trap.blunderSan })}
                      </span>
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">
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

      {/* Sub-Tab 3: ECO Lines + Live Masters/Lichess Explorer W/D/B Bars */}
      {subTab === "lines" && (
        <LearnLinesList
          lines={activeCourse.lines}
          playerColor={activeCourse.playerColor}
          course={activeCourse}
          courseOverrides={courseOverrides}
          onPracticeLine={startLineDrill}
          onResetLineOverride={(fenKeys) => {
            onResetRepertoireOverrides?.(activeCourse.id, fenKeys);
            toast.success(t("learn.lines.resetToast"));
          }}
        />
      )}
      {/* Quick Course Selector Drawer (vaul) */}
      <Drawer.Root open={coursePickerOpen} onOpenChange={setCoursePickerOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md" />
          <Drawer.Content
            data-testid="learn-course-picker-drawer"
            className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg rounded-t-3xl bg-[#262522] border border-white/15 shadow-[var(--shadow-elevated)] outline-none max-h-[75vh] flex flex-col"
          >
            <div className="p-4 pt-3 border-b border-[var(--border-subtle)] space-y-2 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-white/25 mx-auto" />
              <Drawer.Title className="text-center text-sm font-extrabold text-white">
                {hubCategory === "skills"
                  ? t("learn.hub.skills")
                  : hubCategory === "endgames"
                    ? t("learn.hub.endgames")
                    : hubCategory === "fundamentals"
                      ? t("learn.hub.fundamentals")
                      : t("learn.hub.openings")}
              </Drawer.Title>
            </div>
            <div className="overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-1.5">
              {allCourses.map((course) => {
                const isSelected = course.id === activeCourse.id;
                const done = progressMap[course.id]?.completedNodes?.length ?? 0;
                const total = Math.max(1, course.nodes.length);
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      clearTimers();
                      setActiveDrill(null);
                      setSelectedCourseId(course.id);
                      setSubTab("course");
                      setSelectedTierFilter("all");
                      setCoursePickerOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-start interactive-surface ${
                      isSelected
                        ? "bg-[#F59E0B]/15 border border-[#F59E0B]/45 text-white"
                        : "bg-[var(--surface-2)]/50 hover:bg-[var(--surface-2)] border border-transparent text-[var(--text-secondary)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {getLocalizedCopy(course.title, language)}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {course.eco} · {done}/{total}
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-[#FCD34D] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </section>
  );
}
