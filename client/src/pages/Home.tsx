import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  History,
  Import,
  Keyboard,
  LayoutGrid,
  Link2,
  Minimize2,
  MoreHorizontal,
  Settings,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ActivityLogState,
  AnalysisMode,
  AnalyzedMove,
  AppSection,
  BranchVariation,
  BranchVariationStep,
  CoachChatSession,
  CoachPlayerProfile,
  CoachSampleGame,
  EvalScore,
  ExternalLinkedGame,
  GameReviewResult,
  LearningCourseProgress,
  MoveClassification,
  PlayerProfileInfo,
  PuzzleActivityState,
  PuzzleRushStats,
  RepertoireCourseOverrides,
  RepertoireOverrideEntry,
  TacticalPuzzle,
} from "@shared/chess";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getCachedAnalysis, saveCachedAnalysis } from "@/lib/analysisCache";
import {
  analyzeGameWithStockfish,
  computeMaterialSummary,
  evaluateBranchMoveWithEngine,
  formatEvalDisplay,
  getLocalizedTacticalTag,
  getSharedStockfishEngine,
  StockfishWorkerEngine,
  type EngineLine,
  type PositionEvalResult,
} from "@/lib/chessEngine";
import {
  createNewCoachThread,
  loadActiveCoachThreadId,
  loadLocalCoachProfile,
  loadLocalCoachThreads,
  mergeLocalAndCloudCoachThreads,
  saveActiveCoachThreadId,
  saveLocalCoachProfile,
  saveLocalCoachThreads,
} from "@/lib/bulkGameProfiler";
import {
  clearCloudGeminiApiKey,
  deleteCloudCoachThread,
  deleteCloudGame,
  deleteCloudPuzzle,
  deleteCloudRepertoireOverrideDoc,
  fetchCloudActivityLog,
  fetchCloudCoachProfile,
  fetchCloudCoachThreads,
  fetchCloudGames,
  fetchCloudGeminiApiKey,
  fetchCloudLearningProgress,
  fetchCloudPreferences,
  fetchCloudPuzzleActivity,
  fetchCloudPuzzleRushStats,
  fetchCloudPuzzles,
  fetchCloudRepertoireOverrides,
  fetchCloudSharedReview,
  filterAndSearchHistoryGames,
  loadLocalGeminiApiKey,
  maskApiKeyPreview,
  mergeLearningProgressMaps,
  mergeLocalAndCloudGames,
  normalizeGameDocId,
  saveCloudActivityLog,
  saveCloudCoachProfile,
  saveCloudCoachThread,
  saveCloudGame,
  saveCloudGeminiApiKey,
  saveCloudLearningProgress,
  resetCloudLearningProgress,
  saveCloudPreferences,
  saveCloudPuzzleActivity,
  saveCloudPuzzleRushStats,
  saveCloudPuzzles,
  saveCloudRepertoireOverrides,
  saveCloudSharedReview,
  saveLocalGeminiApiKey,
  updateCloudGameFavorite,
  updateCloudPuzzleProgress,
  type HistoryFilterTab,
} from "@/lib/cloudSync";
import {
  appendPuzzleRatingAndThemeStats,
  incrementActivityDay,
  loadLocalActivityLog,
  mergeActivityLogs,
  saveLocalActivityLog,
} from "@/lib/progressAnalytics";
import {
  loadLocalPuzzleRushStats,
  mergePuzzleRushStats,
  saveLocalPuzzleRushStats,
} from "@/lib/puzzleRush";
import {
  loadLocalRepertoireOverrides,
  mergeRepertoireOverridesMaps,
  removeCourseRepertoireOverrides,
  saveLocalRepertoireOverrides,
  upsertCourseRepertoireOverride,
} from "@/lib/repertoireOverrides";
import {
  fetchChessComLinkedGames,
  fetchLichessUserGames,
  loadCachedLinkedGames,
  saveCachedLinkedGames,
} from "@/lib/externalChessApi";
import {
  computeLearningMasteryUpdate,
  createEmptyCourseProgress,
  loadAllLearningProgress,
  saveAllLearningProgress,
} from "@/lib/learningHelpers";
import { nanoid } from "nanoid";
import { detectOpening, getLocalizedOpeningName } from "@/lib/openingBook";
import {
  exportAnnotatedPgn,
  getClocksAtPly,
  parsePgnGame,
  SAMPLE_TRAINING_PGN,
  type ParsedGame,
} from "@/lib/pgnUtils";
import { buildTacticalArrowSequence } from "@/lib/reviewVisuals";
import {
  clampBoardSizePx,
  deleteReviewFromHistory,
  loadPreferences,
  loadSavedReviews,
  playChessSound,
  sanitizeUserPreferences,
  savePreferences,
  saveReviewToHistory,
  toggleReviewFavoriteInHistory,
  type StudioPreferences,
} from "@/lib/preferences";
import {
  deleteLocalPuzzle,
  extractTacticalPuzzles,
  loadLocalPuzzles,
  mergeExtractedPuzzles,
  saveLocalPuzzles,
  updateLocalPuzzle,
  verifyCandidatePuzzlesAtDepth18,
} from "@/lib/puzzleExtractor";
import {
  loadLocalPuzzleActivity,
  mergePuzzleActivityStates,
  saveLocalPuzzleActivity,
} from "@/lib/puzzleSources";
import type { BoardStampId } from "@/components/BoardAnnotationPalette";
import { ChessBoard } from "@/components/ChessBoard";
import { ChessPieceSvg } from "@/components/ChessPieces";
import { AppHeader } from "@/components/layout/AppHeader";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { DesktopSidebar } from "@/components/layout/DesktopSidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { EvalBar } from "@/components/review/EvalBar";
import { ImportPanel, type LoadedGameMeta } from "@/components/ImportPanel";
import { SettingsModal } from "@/components/modals/SettingsModal";
import { ShortcutsModal } from "@/components/modals/ShortcutsModal";
import {
  findNextCriticalPly,
  findPrevCriticalPly,
  useChessHotkeys,
} from "@/hooks/useChessHotkeys";
import { PlayerClockBadge } from "@/components/PlayerClockBadge";
import { PlayerCrest, PlayerTitleBadge } from "@/components/PlayerCrest";
import { PuzzleTrainerModal } from "@/components/puzzles/PuzzleTrainerModal";
import { ReviewPanel, type RetryState } from "@/components/review/ReviewPanel";
import { MobileCoachBubble } from "@/components/review/mobile/MobileCoachBubble";
import { MobileMatchReportSheet } from "@/components/review/mobile/MobileMatchReportSheet";
import { MobileMoveStrip } from "@/components/review/mobile/MobileMoveStrip";
import { MobileReviewActionBar } from "@/components/review/mobile/MobileReviewActionBar";
import { MobileReviewToolsSheet } from "@/components/review/mobile/MobileReviewToolsSheet";
import type { PlayVsBotLaunchState } from "@/components/play/PlayVsBotModal";
import { resolveSampleBlunderPreview } from "@/components/coach/coachMarkdownUtils";
import { ShareCardModal } from "@/components/common/ShareCardModal";
import {
  detectShareSourcePlatform,
  formatPgnDateLabel,
  formatPgnTimeControlLabel,
  type MoveSpotlightSharePayload,
} from "@/lib/shareCardGenerator";

const STANDARD_START_FEN = DEFAULT_POSITION;

const LazyProgressDashboard = React.lazy(() =>
  import("@/components/progress/ProgressDashboard").then((m) => ({
    default: m.ProgressDashboard,
  }))
);
const LazyLotusLearnView = React.lazy(() =>
  import("@/components/learn/LotusLearnView").then((m) => ({
    default: m.LotusLearnView,
  }))
);
const LazyPuzzlesView = React.lazy(() =>
  import("@/components/puzzles/PuzzlesView").then((m) => ({
    default: m.PuzzlesView,
  }))
);
const LazyAiCoachView = React.lazy(() =>
  import("@/components/coach/AiCoachView").then((m) => ({
    default: m.AiCoachView,
  }))
);
const LazyLinkedGamesView = React.lazy(() =>
  import("@/components/LinkedGamesView").then((m) => ({
    default: m.LinkedGamesView,
  }))
);
const LazyHistoryModal = React.lazy(() =>
  import("@/components/modals/HistoryModal").then((m) => ({
    default: m.HistoryModal,
  }))
);
const LazyPlayVsBotModal = React.lazy(() =>
  import("@/components/play/PlayVsBotModal").then((m) => ({
    default: m.PlayVsBotModal,
  }))
);

function SectionLoadingFallback({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="w-full max-w-[1320px] mx-auto px-4 py-12 flex items-center justify-center"
    >
      <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-[#A7E16C] animate-spin" />
    </div>
  );
}

type ActiveModal =
  | "import"
  | "history"
  | "settings"
  | "puzzles"
  | "shortcuts"
  | null;
type AnalyzeSubTab = "board" | "linked";

interface BranchStep {
  fen: string;
  from: string;
  to: string;
}

export default function Home() {
  const {
    user,
    authReady,
    loading: authLoading,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [activeSection, setActiveSection] = useState<AppSection>("analyze");
  const [analyzeSubTab, setAnalyzeSubTab] = useState<AnalyzeSubTab>("board");
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [desktopFocusMode, setDesktopFocusMode] = useState(false);
  const [mobileShowReport, setMobileShowReport] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const lastAutoReportReviewIdRef = useRef<string | null>(null);
  const [pgnInput, setPgnInput] = useState("");

  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadPreferences());
  const [history, setHistory] = useState<GameReviewResult[]>(() =>
    loadSavedReviews()
  );
  const [puzzles, setPuzzles] = useState<TacticalPuzzle[]>(() =>
    loadLocalPuzzles()
  );
  const [puzzleActivity, setPuzzleActivity] = useState<PuzzleActivityState>(
    () => loadLocalPuzzleActivity()
  );
  const puzzleActivitySaveTimerRef = useRef<number | null>(null);
  const [puzzleRushStats, setPuzzleRushStats] = useState<PuzzleRushStats>(() =>
    loadLocalPuzzleRushStats()
  );
  const puzzleRushStatsRef = useRef(puzzleRushStats);
  puzzleRushStatsRef.current = puzzleRushStats;
  const [activityLog, setActivityLog] = useState<ActivityLogState>(() =>
    loadLocalActivityLog()
  );
  const activityLogRef = useRef(activityLog);
  activityLogRef.current = activityLog;
  const [puzzleRushFocused, setPuzzleRushFocused] = useState(false);
  const [puzzlePreferredThemeId, setPuzzlePreferredThemeId] = useState<
    string | null
  >(null);
  const [puzzlePreferredThemeTrigger, setPuzzlePreferredThemeTrigger] = useState(0);
  const [learningProgress, setLearningProgress] = useState<
    Record<string, LearningCourseProgress>
  >(() => loadAllLearningProgress());
  const [repertoireOverrides, setRepertoireOverrides] = useState<
    Record<string, RepertoireCourseOverrides>
  >(() => loadLocalRepertoireOverrides());
  const repertoireOverridesRef = useRef(repertoireOverrides);
  repertoireOverridesRef.current = repertoireOverrides;
  const [coachProfile, setCoachProfile] = useState<CoachPlayerProfile | null>(
    () => loadLocalCoachProfile()
  );
  const initialCoachThreadsRef = useRef<CoachChatSession[] | null>(null);
  if (!initialCoachThreadsRef.current) {
    initialCoachThreadsRef.current = loadLocalCoachThreads();
  }
  const [coachThreads, setCoachThreads] = useState<CoachChatSession[]>(
    initialCoachThreadsRef.current
  );
  const [activeCoachThreadId, setActiveCoachThreadId] = useState<string>(() =>
    loadActiveCoachThreadId(initialCoachThreadsRef.current!)
  );
  const activeCoachThread = useMemo(
    () =>
      coachThreads.find((t) => t.id === activeCoachThreadId) ??
      coachThreads[0] ??
      createNewCoachThread(prefs.selectedCoachId),
    [coachThreads, activeCoachThreadId, prefs.selectedCoachId]
  );
  const [linkedGames, setLinkedGames] = useState<ExternalLinkedGame[]>(() => [
    ...loadCachedLinkedGames("lichess", loadPreferences().linkedLichessUsername),
    ...loadCachedLinkedGames("chesscom", loadPreferences().linkedChessComUsername),
  ]);
  const [learnPreferredCourseId, setLearnPreferredCourseId] = useState<
    string | null
  >(null);
  const [learnPreferredTrigger, setLearnPreferredTrigger] = useState(0);
  const [learnFocusWeakest, setLearnFocusWeakest] = useState(false);
  const [learnDrillFocused, setLearnDrillFocused] = useState(false);
  const [botLaunch, setBotLaunch] = useState<PlayVsBotLaunchState | null>(null);
  useEffect(() => {
    if (activeSection !== "learn" && learnDrillFocused) {
      setLearnDrillFocused(false);
    }
    if (activeSection !== "puzzles" && puzzleRushFocused) {
      setPuzzleRushFocused(false);
    }
  }, [activeSection, learnDrillFocused, puzzleRushFocused]);
  const [linkedLoading, setLinkedLoading] = useState({
    lichess: false,
    chesscom: false,
  });
  const [linkedErrors, setLinkedErrors] = useState<{
    lichess: string | null;
    chesscom: string | null;
  }>({ lichess: null, chesscom: null });
  const [cloudLoading, setCloudLoading] = useState(false);
  const [savedGeminiKeyPreview, setSavedGeminiKeyPreview] = useState<string | null>(
    () => {
      const k = loadLocalGeminiApiKey();
      return k ? maskApiKeyPreview(k) : null;
    }
  );
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterTab>("all");
  const [historySearch, setHistorySearch] = useState("");

  const [parsedGame, setParsedGame] = useState<ParsedGame>(() =>
    parsePgnGame(SAMPLE_TRAINING_PGN, language)
  );
  const [review, setReview] = useState<GameReviewResult | null>(null);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [orientation, setOrientation] = useState<"w" | "b">("w");

  // Multi-step variations + Coach follow-up playback + Auto-play + Retry Challenge
  const [followUpStack, setFollowUpStack] = useState<BranchStep[]>([]);
  const [variations, setVariations] = useState<BranchVariation[]>([]);
  const [activeVariationId, setActiveVariationId] = useState<string | null>(
    null
  );
  const [activeVariationStepIdx, setActiveVariationStepIdx] =
    useState<number>(-1);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isPlayingFollowUp, setIsPlayingFollowUp] = useState(false);
  const [retryState, setRetryState] = useState<RetryState | null>(null);
  const [moveSharePayload, setMoveSharePayload] =
    useState<MoveSpotlightSharePayload | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeStamp, setActiveStamp] = useState<BoardStampId | null>(null);
  const [stampsByFen, setStampsByFen] = useState<
    Record<string, Record<string, BoardStampId>>
  >({});
  const [analysisProgress, setAnalysisProgress] = useState<{
    done: number;
    total: number;
    phaseLabelAr?: string;
  }>({ done: 0, total: 0 });
  const [engineError, setEngineError] = useState<string | null>(null);
  const [freeLines, setFreeLines] = useState<EngineLine[]>([]);
  const [liveEval, setLiveEval] = useState<EvalScore>({ cp: 20, mate: null });
  const [gameSourceHint, setGameSourceHint] = useState<
    "chesscom" | "lichess" | "pgn"
  >("pgn");
  const [playerProfiles, setPlayerProfiles] = useState<{
    w: { avatarUrl?: string | null; title?: string | null };
    b: { avatarUrl?: string | null; title?: string | null };
  }>({
    w: {},
    b: {},
  });
  const parsedGameRef = useRef(parsedGame);
  parsedGameRef.current = parsedGame;
  const playerProfilesRef = useRef(playerProfiles);
  playerProfilesRef.current = playerProfiles;
  const variationsRef = useRef(variations);
  variationsRef.current = variations;
  const activeVariationIdRef = useRef(activeVariationId);
  activeVariationIdRef.current = activeVariationId;
  const activeVariationStepIdxRef = useRef(activeVariationStepIdx);
  activeVariationStepIdxRef.current = activeVariationStepIdx;
  const isAnalyzingRef = useRef(isAnalyzing);
  isAnalyzingRef.current = isAnalyzing;

  const abortRef = useRef<AbortController | null>(null);
  const freeEvalAbortRef = useRef<AbortController | null>(null);
  const branchControllersRef = useRef<Set<AbortController>>(new Set());
  const positionEvalCacheRef = useRef<Map<string, PositionEvalResult>>(
    new Map()
  );
  const freeEngineRef = useRef<StockfishWorkerEngine | null>(null);
  const followUpTimersRef = useRef<number[]>([]);
  const userRef = useRef(user);
  userRef.current = user;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const languageRef = useRef(language);
  languageRef.current = language;
  const tRef = useRef(t);
  tRef.current = t;
  const puzzlesRef = useRef(puzzles);
  puzzlesRef.current = puzzles;
  const prefsSyncTimerRef = useRef<number | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const wasSignedInUidRef = useRef<string | null>(null);
  const pendingPracticeSampleRef = useRef<{
    pgnKey: string;
    targetPly: number;
  } | null>(null);

  useEffect(() => {
    const shared = getSharedStockfishEngine();
    freeEngineRef.current = shared;
    return shared.subscribeReady(setEngineReady);
  }, []);

  const cachePositionEval = useCallback(
    (fen: string, res: PositionEvalResult) => {
      const map = positionEvalCacheRef.current;
      if (map.has(fen)) {
        map.delete(fen);
      } else if (map.size >= 250) {
        const oldestKey = map.keys().next().value;
        if (oldestKey) map.delete(oldestKey);
      }
      map.set(fen, res);
    },
    []
  );

  const abortAllBranchEvaluations = useCallback(() => {
    for (const c of Array.from(branchControllersRef.current)) {
      c.abort();
    }
    branchControllersRef.current.clear();
  }, []);

  const clearFollowUpTimers = useCallback(() => {
    for (const id of followUpTimersRef.current) {
      window.clearTimeout(id);
    }
    followUpTimersRef.current = [];
    setIsPlayingFollowUp(false);
  }, []);

  const updatePrefs = useCallback(
    (patch: Partial<StudioPreferences>) => {
      const next = sanitizeUserPreferences(
        { ...prefsRef.current, ...patch },
        prefsRef.current
      );
      prefsRef.current = next;
      setPrefs(next);
      savePreferences(next);

      if ("language" in patch) {
        setLanguage(next.language);
      }

      const uid = userRef.current?.uid;
      if (uid) {
        const isDragResize =
          "boardSizePx" in patch &&
          typeof patch.boardSizePx === "number" &&
          Object.keys(patch).length === 1;

        if (prefsSyncTimerRef.current !== null) {
          window.clearTimeout(prefsSyncTimerRef.current);
          prefsSyncTimerRef.current = null;
        }

        if (isDragResize) {
          prefsSyncTimerRef.current = window.setTimeout(() => {
            prefsSyncTimerRef.current = null;
            void saveCloudPreferences(uid, next).catch(() => {
              toast.error(tRef.current("toast.cloudSyncError"));
            });
          }, 400);
        } else {
          void saveCloudPreferences(uid, next).catch(() => {
            toast.error(tRef.current("toast.cloudSyncError"));
          });
        }
      }
    },
    [setLanguage]
  );

  useEffect(() => {
    return () => {
      if (prefsSyncTimerRef.current !== null) {
        window.clearTimeout(prefsSyncTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!authReady) return;
    const uid = user?.uid;
    if (!uid) {
      setAccountMenuOpen(false);
      setHistory(loadSavedReviews());
      setPuzzles(loadLocalPuzzles());
      setLearningProgress(loadAllLearningProgress());
      setRepertoireOverrides(loadLocalRepertoireOverrides());
      setPuzzleRushStats(loadLocalPuzzleRushStats());
      setActivityLog(loadLocalActivityLog());
      setCoachProfile(loadLocalCoachProfile());
      const localThreads = loadLocalCoachThreads();
      setCoachThreads(localThreads);
      setActiveCoachThreadId(loadActiveCoachThreadId(localThreads));
      if (wasSignedInUidRef.current) {
        wasSignedInUidRef.current = null;
        saveLocalGeminiApiKey(null);
        setSavedGeminiKeyPreview(null);
      } else {
        const guestKey = loadLocalGeminiApiKey();
        setSavedGeminiKeyPreview(guestKey ? maskApiKeyPreview(guestKey) : null);
      }
      return;
    }

    wasSignedInUidRef.current = uid;
    let cancelled = false;
    setCloudLoading(true);

    void Promise.allSettled([
      fetchCloudPreferences(uid),
      fetchCloudGames(uid),
      fetchCloudPuzzles(uid),
      fetchCloudLearningProgress(uid),
      fetchCloudCoachProfile(uid),
      fetchCloudCoachThreads(uid),
      fetchCloudGeminiApiKey(uid),
      fetchCloudPuzzleActivity(uid),
      fetchCloudRepertoireOverrides(uid),
      fetchCloudPuzzleRushStats(uid),
      fetchCloudActivityLog(uid),
    ])
      .then(
        ([
          prefsRes,
          gamesRes,
          puzzlesRes,
          learningRes,
          coachProfileRes,
          coachChatRes,
          geminiKeyRes,
          puzzleActivityRes,
          repertoireRes,
          rushStatsRes,
          activityLogRes,
        ]) => {
          if (cancelled) return;

          if (prefsRes.status === "fulfilled") {
            const cloudPrefs = prefsRes.value;
            if (cloudPrefs) {
              const merged = sanitizeUserPreferences(
                cloudPrefs,
                prefsRef.current
              );
              prefsRef.current = merged;
              setPrefs(merged);
              savePreferences(merged);
              setLanguage(merged.language);
            } else {
              void saveCloudPreferences(uid, prefsRef.current).catch(() => {});
            }
          }

          if (gamesRes.status === "fulfilled") {
            const cloudGames = gamesRes.value;
            const localGames = loadSavedReviews();
            const { mergedGames, unsyncedLocalGames } =
              mergeLocalAndCloudGames(cloudGames, localGames);
            setHistory(mergedGames);

            // Automatically merge any unsynced local guest games into Cloud Firestore
            for (const unsynced of unsyncedLocalGames.slice(0, 15)) {
              void saveCloudGame(uid, unsynced).catch(() => {});
            }
          }

          if (puzzlesRes.status === "fulfilled") {
            const cloudPuzzles = puzzlesRes.value;
            const localPuzzles = loadLocalPuzzles();
            const cloudIds = new Set(cloudPuzzles.map((p) => p.id));
            const mergedPuzzles = mergeExtractedPuzzles(
              cloudPuzzles,
              localPuzzles
            );
            setPuzzles(mergedPuzzles);

            if (localPuzzles.some((p) => !cloudIds.has(p.id))) {
              void saveCloudPuzzles(uid, localPuzzles, cloudIds).catch(
                () => {}
              );
            }
          }

          if (puzzleActivityRes.status === "fulfilled") {
            const cloudAct = puzzleActivityRes.value;
            const localAct = loadLocalPuzzleActivity();
            const mergedAct = mergePuzzleActivityStates(localAct, cloudAct);
            setPuzzleActivity(mergedAct);
            saveLocalPuzzleActivity(mergedAct);
            const cloudUpdated = cloudAct ? Date.parse(cloudAct.updatedAt) || 0 : 0;
            const localUpdated = Date.parse(localAct.updatedAt) || 0;
            if (!cloudAct || localUpdated > cloudUpdated || mergedAct.solvedIds.length > (cloudAct.solvedIds?.length ?? 0)) {
              void saveCloudPuzzleActivity(uid, mergedAct).catch(() => {});
            }
          }

          if (rushStatsRes.status === "fulfilled") {
            const cloudRush = rushStatsRes.value;
            const localRush = loadLocalPuzzleRushStats();
            const mergedRush = mergePuzzleRushStats(localRush, cloudRush);
            setPuzzleRushStats(mergedRush);
            saveLocalPuzzleRushStats(mergedRush);
            if (
              !cloudRush ||
              mergedRush.bestBlitz3 > cloudRush.bestBlitz3 ||
              mergedRush.bestSurvival > cloudRush.bestSurvival ||
              mergedRush.totalRuns > cloudRush.totalRuns ||
              (mergedRush.ratingHistory?.length ?? 0) >
                (cloudRush.ratingHistory?.length ?? 0)
            ) {
              void saveCloudPuzzleRushStats(uid, mergedRush).catch(() => {});
            }
          }

          if (activityLogRes.status === "fulfilled") {
            const cloudActLog = activityLogRes.value;
            const localActLog = loadLocalActivityLog();
            const mergedActLog = mergeActivityLogs(localActLog, cloudActLog);
            activityLogRef.current = mergedActLog;
            setActivityLog(mergedActLog);
            saveLocalActivityLog(mergedActLog);
            const cloudKeysCount = Object.keys(cloudActLog?.days ?? {}).length;
            const mergedKeysCount = Object.keys(mergedActLog.days).length;
            if (
              !cloudActLog ||
              mergedKeysCount > cloudKeysCount ||
              Object.entries(mergedActLog.days).some(
                ([d, c]) => c > (cloudActLog.days?.[d] ?? 0)
              )
            ) {
              void saveCloudActivityLog(uid, mergedActLog).catch(() => {});
            }
          }

          if (learningRes.status === "fulfilled") {
            const cloudMap = learningRes.value;
            const localMap = loadAllLearningProgress();
            const { merged, unsyncedLocal } = mergeLearningProgressMaps(
              cloudMap,
              localMap
            );
            setLearningProgress(merged);
            saveAllLearningProgress(merged);
            for (const item of unsyncedLocal.slice(0, 10)) {
              void saveCloudLearningProgress(uid, item).catch(() => {});
            }
          }

          if (repertoireRes.status === "fulfilled") {
            const cloudOverrides = repertoireRes.value;
            const localOverrides = loadLocalRepertoireOverrides();
            const { merged, unsyncedLocal } = mergeRepertoireOverridesMaps(
              cloudOverrides,
              localOverrides
            );
            repertoireOverridesRef.current = merged;
            setRepertoireOverrides(merged);
            saveLocalRepertoireOverrides(merged);
            for (const item of unsyncedLocal.slice(0, 10)) {
              void saveCloudRepertoireOverrides(uid, item).catch(() => {});
            }
          }

          if (coachProfileRes.status === "fulfilled") {
            const cloudProfile = coachProfileRes.value;
            const localProfile = loadLocalCoachProfile();
            if (cloudProfile && localProfile) {
              const chosen =
                (localProfile.analyzedAt || "") > (cloudProfile.analyzedAt || "")
                  ? localProfile
                  : cloudProfile;
              setCoachProfile(chosen);
              saveLocalCoachProfile(chosen);
              if (chosen === localProfile) {
                void saveCloudCoachProfile(uid, localProfile).catch(() => {});
              }
            } else if (cloudProfile) {
              setCoachProfile(cloudProfile);
              saveLocalCoachProfile(cloudProfile);
            } else if (localProfile) {
              setCoachProfile(localProfile);
              void saveCloudCoachProfile(uid, localProfile).catch(() => {});
            }
          }

          if (coachChatRes.status === "fulfilled") {
            const cloudThreads = coachChatRes.value;
            const localThreads = loadLocalCoachThreads();
            const { merged, unsyncedLocal } = mergeLocalAndCloudCoachThreads(
              cloudThreads,
              localThreads
            );
            setCoachThreads(merged);
            saveLocalCoachThreads(merged);
            setActiveCoachThreadId((prevId) => {
              const nextId = merged.some((t) => t.id === prevId)
                ? prevId
                : loadActiveCoachThreadId(merged);
              saveActiveCoachThreadId(nextId);
              return nextId;
            });
            for (const unsynced of unsyncedLocal.slice(0, 10)) {
              void saveCloudCoachThread(uid, unsynced).catch(() => {});
            }
          }

          if (geminiKeyRes.status === "fulfilled") {
            const cloudKey = geminiKeyRes.value;
            const localKey = loadLocalGeminiApiKey();
            if (cloudKey) {
              saveLocalGeminiApiKey(cloudKey);
              setSavedGeminiKeyPreview(maskApiKeyPreview(cloudKey));
            } else if (localKey) {
              setSavedGeminiKeyPreview(maskApiKeyPreview(localKey));
              void saveCloudGeminiApiKey(uid, localKey).catch(() => {});
            } else {
              setSavedGeminiKeyPreview(null);
            }
          }
        }
      )
      .finally(() => {
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, setLanguage]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get("share");
    if (!shareId) return;

    let cancelled = false;
    void (async () => {
      let shared: GameReviewResult | null = null;
      try {
        const res = await fetch(`/api/reviews/share/${encodeURIComponent(shareId)}`);
        if (res.ok) {
          const data = (await res.json()) as { review?: GameReviewResult };
          shared = data?.review ?? null;
        }
      } catch {
        // fallback to Firestore below
      }
      if (!shared) {
        shared = await fetchCloudSharedReview(shareId).catch(() => null);
      }
      if (cancelled || !shared) return;

      setParsedGame(parsePgnGame(shared.pgn, languageRef.current));
      setReview(shared);
      setPlayerProfiles({
        w: {
          avatarUrl: shared.white.avatarUrl ?? null,
          title: shared.white.title ?? null,
        },
        b: {
          avatarUrl: shared.black.avatarUrl ?? null,
          title: shared.black.title ?? null,
        },
      });
      setPgnInput(shared.pgn);
      setCurrentPly(0);
      setFollowUpStack([]);
      setVariations([]);
      setActiveVariationId(null);
      setActiveVariationStepIdx(-1);
      toast.success(tRef.current("toast.sharedLoaded"));
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const whiteName = parsedGame.headers.White?.trim() || "";
    const blackName = parsedGame.headers.Black?.trim() || "";
    const headerWhiteTitle = parsedGame.headers.WhiteTitle?.trim() || null;
    const headerBlackTitle = parsedGame.headers.BlackTitle?.trim() || null;

    const site = (parsedGame.headers.Site || "").toLowerCase();
    const detectedSource: "chesscom" | "lichess" | "pgn" =
      gameSourceHint !== "pgn"
        ? gameSourceHint
        : site.includes("chess.com")
          ? "chesscom"
          : site.includes("lichess")
            ? "lichess"
            : "pgn";

    let cancelled = false;
    const controller = new AbortController();

    const fetchSide = async (
      name: string,
      side: "w" | "b",
      fallbackTitle: string | null
    ) => {
      if (!name) return;
      const existing = playerProfilesRef.current[side];
      if (existing.avatarUrl && (existing.title || fallbackTitle)) {
        return;
      }
      try {
        const res = await fetch(
          `/api/player-profile?name=${encodeURIComponent(name)}&source=${encodeURIComponent(detectedSource)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as PlayerProfileInfo;
        if (cancelled) return;
        setPlayerProfiles((prev) => ({
          ...prev,
          [side]: {
            avatarUrl: prev[side].avatarUrl ?? data.avatarUrl ?? null,
            title: prev[side].title ?? fallbackTitle ?? data.title ?? null,
          },
        }));
      } catch {
        // ignore network/abort errors
      }
    };

    void Promise.all([
      fetchSide(whiteName, "w", headerWhiteTitle),
      fetchSide(blackName, "b", headerBlackTitle),
    ]);

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    parsedGame.headers.White,
    parsedGame.headers.Black,
    parsedGame.headers.WhiteTitle,
    parsedGame.headers.BlackTitle,
    parsedGame.headers.Site,
    gameSourceHint,
  ]);

  useEffect(() => {
    return () => {
      clearFollowUpTimers();
      abortAllBranchEvaluations();
      abortRef.current?.abort();
      freeEngineRef.current?.terminate();
    };
  }, [clearFollowUpTimers, abortAllBranchEvaluations]);

  const detectedOpening = useMemo(() => {
    if (parsedGame.headers.FEN) return null;
    return detectOpening(parsedGame.moves.map((m) => m.san));
  }, [parsedGame]);

  const activeStep = useMemo(() => {
    if (currentPly <= 0) return null;
    return parsedGame.moves[currentPly - 1] ?? null;
  }, [parsedGame.moves, currentPly]);

  const activeVariation = useMemo(
    () => variations.find((v) => v.id === activeVariationId) ?? null,
    [variations, activeVariationId]
  );

  const activeBranchStep = useMemo(() => {
    if (!activeVariation || activeVariationStepIdx < 0) return null;
    return activeVariation.steps[activeVariationStepIdx] ?? null;
  }, [activeVariation, activeVariationStepIdx]);

  const latestFollowUp =
    followUpStack.length > 0 ? followUpStack[followUpStack.length - 1] : null;

  const isBranchMode = Boolean(activeBranchStep || latestFollowUp);

  const activeFen = useMemo(() => {
    if (latestFollowUp) return latestFollowUp.fen;
    if (activeBranchStep) return activeBranchStep.fenAfter;
    if (activeStep) return activeStep.fenAfter;
    return parsedGame.initialFen || DEFAULT_POSITION;
  }, [latestFollowUp, activeBranchStep, activeStep, parsedGame.initialFen]);

  const material = useMemo(
    () => computeMaterialSummary(activeFen),
    [activeFen]
  );

  const activeBoardStatus = useMemo(() => {
    try {
      const c = new Chess(activeFen);
      return {
        isCheckmate: c.isCheckmate(),
        isDraw: c.isDraw(),
        isCheck: c.inCheck(),
      };
    } catch {
      return { isCheckmate: false, isDraw: false, isCheck: false };
    }
  }, [activeFen]);

  const currentAnalyzedMove = useMemo(() => {
    if (latestFollowUp) return null;
    if (activeBranchStep) {
      return activeBranchStep.evalStatus === "ready"
        ? (activeBranchStep.analyzedMove ?? null)
        : null;
    }
    if (!review || currentPly <= 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [latestFollowUp, activeBranchStep, review, currentPly]);

  const activeEvalScore = useMemo<EvalScore>(() => {
    if (latestFollowUp) return liveEval;
    if (activeBranchStep) {
      if (
        activeBranchStep.evalStatus === "ready" &&
        activeBranchStep.analyzedMove
      ) {
        return activeBranchStep.analyzedMove.evalAfter;
      }
      return liveEval;
    }
    if (currentAnalyzedMove) return currentAnalyzedMove.evalAfter;
    if (review && currentPly === 0 && review.moves[0]) {
      return review.moves[0].evalBefore;
    }
    return liveEval;
  }, [
    latestFollowUp,
    activeBranchStep,
    currentAnalyzedMove,
    review,
    currentPly,
    liveEval,
  ]);

  const { bestMoveArrow, threatArrow, secondaryArrows } = useMemo(() => {
    const activeAnalyzed = activeBranchStep
      ? activeBranchStep.analyzedMove ?? null
      : currentAnalyzedMove;

    return buildTacticalArrowSequence({
      analyzedMove: activeAnalyzed,
      freeLinePvUci: freeLines[0]?.pvUci ?? [],
      showBestMoveArrow: prefs.showBestMoveArrow,
      isRetryingUnsolved: Boolean(retryState?.active && retryState.status !== "solved"),
      isFollowUpMode: Boolean(latestFollowUp),
      isBranchEvaluating: Boolean(
        activeBranchStep && activeBranchStep.evalStatus !== "ready"
      ),
    });
  }, [
    retryState,
    prefs.showBestMoveArrow,
    latestFollowUp,
    activeBranchStep,
    freeLines,
    currentAnalyzedMove,
  ]);

  const activeBranchStepId = activeBranchStep?.id ?? null;
  const activeBranchStepEvalStatus = activeBranchStep?.evalStatus ?? null;

  useEffect(() => {
    if (isAnalyzing) return;

    if (activeBoardStatus.isCheckmate || activeBoardStatus.isDraw) {
      setFreeLines([]);
      if (activeBoardStatus.isDraw) {
        setLiveEval({ cp: 0, mate: null });
      } else {
        const turn = activeFen.split(" ")[1] === "b" ? "b" : "w";
        const winnerSign = turn === "b" ? 1 : -1;
        setLiveEval({ cp: winnerSign * 10000, mate: winnerSign });
      }
      return;
    }

    // If a branch step evaluation is in flight for this position, let evaluateBranchMoveWithEngine drive freeLines/liveEval
    if (activeBranchStepEvalStatus === "evaluating") {
      return;
    }

    const cached = positionEvalCacheRef.current.get(activeFen);
    if (cached) {
      setFreeLines(cached.lines);
      setLiveEval(cached.evalScore);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    freeEvalAbortRef.current = controller;

    const timer = setTimeout(async () => {
      if (cancelled || controller.signal.aborted) return;
      try {
        if (!freeEngineRef.current) {
          freeEngineRef.current = getSharedStockfishEngine();
        }
        const res = await freeEngineRef.current.evaluatePosition(
          activeFen,
          10,
          3,
          15000,
          controller.signal
        );
        if (cancelled || controller.signal.aborted) return;
        cachePositionEval(activeFen, res);
        setFreeLines(res.lines);
        setLiveEval(res.evalScore);
      } catch (err) {
        if (
          cancelled ||
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }
        // ignore rapid scrub errors
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
      if (freeEvalAbortRef.current === controller) {
        freeEvalAbortRef.current = null;
      }
    };
  }, [
    activeFen,
    isAnalyzing,
    activeBoardStatus.isCheckmate,
    activeBoardStatus.isDraw,
    activeBranchStepId,
    activeBranchStepEvalStatus,
    cachePositionEval,
  ]);

  const playSoundForSan = useCallback(
    (san: string, classification?: AnalyzedMove["classification"]) => {
      if (san.includes("#")) {
        playChessSound("end", prefs.soundEnabled, prefs.soundPack);
      } else if (san.includes("+")) {
        playChessSound("check", prefs.soundEnabled, prefs.soundPack);
      } else if (san.startsWith("O-O")) {
        playChessSound("castle", prefs.soundEnabled, prefs.soundPack);
      } else if (san.includes("x")) {
        playChessSound("capture", prefs.soundEnabled, prefs.soundPack);
      } else {
        playChessSound("move", prefs.soundEnabled, prefs.soundPack);
      }

      if (classification === "brilliant") {
        playChessSound("brilliant", prefs.soundEnabled, prefs.soundPack);
      } else if (classification === "blunder") {
        playChessSound("blunder", prefs.soundEnabled, prefs.soundPack);
      }
    },
    [prefs.soundEnabled, prefs.soundPack]
  );

  const navigateToPly = useCallback(
    (targetPly: number) => {
      clearFollowUpTimers();
      setRetryState(null);
      const clamped = Math.max(0, Math.min(parsedGame.moves.length, targetPly));
      setFollowUpStack([]);
      setActiveVariationId(null);
      setActiveVariationStepIdx(-1);
      setCurrentPly(clamped);

      if (clamped > 0) {
        const step = parsedGame.moves[clamped - 1];
        if (step) {
          const analyzedCls = review?.moves[clamped - 1]?.classification;
          playSoundForSan(step.san, analyzedCls);
        }
      }
    },
    [clearFollowUpTimers, parsedGame.moves, playSoundForSan, review]
  );

  // Auto-play timer effect
  useEffect(() => {
    if (!isAutoPlaying) return;
    if (currentPly >= parsedGame.moves.length) {
      setIsAutoPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      navigateToPly(currentPly + 1);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, currentPly, parsedGame.moves.length, navigateToPly]);

  const handleLoadAndAnalyze = useCallback(
    async (
      rawPgn: string,
      autoAnalyze = true,
      meta?: LoadedGameMeta,
      forceReanalyze = false,
      overrideMode?: AnalysisMode
    ) => {
      setEngineError(null);
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setRetryState(null);

      let nextGame: ParsedGame;
      try {
        nextGame = parsePgnGame(rawPgn, languageRef.current);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : t("error.invalidPgn");
        setEngineError(msg);
        toast.error(msg);
        return;
      }

      abortRef.current?.abort();
      freeEvalAbortRef.current?.abort();
      abortAllBranchEvaluations();
      const siteLower = (nextGame.headers.Site || "").toLowerCase();
      const nextSource: "chesscom" | "lichess" | "pgn" =
        meta?.source ??
        (siteLower.includes("chess.com")
          ? "chesscom"
          : siteLower.includes("lichess")
            ? "lichess"
            : "pgn");

      setGameSourceHint(nextSource);
      const prevHeaders = parsedGameRef.current.headers;
      const samePlayers =
        !meta &&
        (nextGame.headers.White?.trim() || "") ===
          (prevHeaders.White?.trim() || "") &&
        (nextGame.headers.Black?.trim() || "") ===
          (prevHeaders.Black?.trim() || "") &&
        (nextGame.headers.Site?.trim() || "") ===
          (prevHeaders.Site?.trim() || "");
      setPlayerProfiles((prev) => ({
        w: {
          avatarUrl:
            meta?.whiteAvatar ?? (samePlayers ? (prev.w.avatarUrl ?? null) : null),
          title:
            meta?.whiteTitle ??
            nextGame.headers.WhiteTitle ??
            (samePlayers ? (prev.w.title ?? null) : null),
        },
        b: {
          avatarUrl:
            meta?.blackAvatar ?? (samePlayers ? (prev.b.avatarUrl ?? null) : null),
          title:
            meta?.blackTitle ??
            nextGame.headers.BlackTitle ??
            (samePlayers ? (prev.b.title ?? null) : null),
        },
      }));
      setParsedGame(nextGame);
      setReview(null);
      setFollowUpStack([]);
      setVariations([]);
      setActiveVariationId(null);
      setActiveVariationStepIdx(-1);
      const clampedInitialPly =
        typeof meta?.initialPly === "number" && Number.isFinite(meta.initialPly)
          ? Math.max(0, Math.min(nextGame.moves.length, Math.round(meta.initialPly)))
          : 0;
      pendingPracticeSampleRef.current =
        typeof meta?.autoPracticePly === "number" &&
        Number.isFinite(meta.autoPracticePly) &&
        meta.autoPracticePly > 0
          ? {
              pgnKey: normalizeGameDocId(nextGame.pgn),
              targetPly: Math.max(
                1,
                Math.min(nextGame.moves.length, Math.round(meta.autoPracticePly))
              ),
            }
          : null;
      setCurrentPly(clampedInitialPly);
      setActiveModal(null);

      if (!autoAnalyze) {
        toast.success(t("toast.loadedForReview"));
        return;
      }

      const activeMode: AnalysisMode = overrideMode ?? prefs.analysisMode;
      const activeDepth =
        activeMode === "deep"
          ? Math.max(12, prefs.analysisDepth)
          : prefs.analysisDepth;

      if (!forceReanalyze) {
        const cached = await getCachedAnalysis(
          nextGame.pgn,
          activeDepth,
          activeMode
        );
        if (cached) {
          const latestProfiles = playerProfilesRef.current;
          const mergedCached: GameReviewResult = {
            ...cached,
            analysisMode: cached.analysisMode ?? activeMode,
            white: {
              ...cached.white,
              avatarUrl:
                cached.white.avatarUrl ?? latestProfiles.w.avatarUrl ?? null,
              title: cached.white.title ?? latestProfiles.w.title ?? null,
            },
            black: {
              ...cached.black,
              avatarUrl:
                cached.black.avatarUrl ?? latestProfiles.b.avatarUrl ?? null,
              title: cached.black.title ?? latestProfiles.b.title ?? null,
            },
          };
          setReview(mergedCached);
          setHistory(saveReviewToHistory(mergedCached));
          toast.success(t("toast.loadedFromCache"));
          return;
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsAnalyzing(true);
      setAnalysisProgress({
        done: 0,
        total: nextGame.moves.length + 1,
        phaseLabelAr: t("analysis.initialScan", { depth: activeDepth }),
      });

      try {
        const sharedEngine =
          freeEngineRef.current ?? getSharedStockfishEngine();
        freeEngineRef.current = sharedEngine;
        const result = await analyzeGameWithStockfish(
          nextGame.pgn,
          {
            depth: activeDepth,
            mode: activeMode,
            language: languageRef.current,
            engine: sharedEngine,
          },
          (done, total, phaseLabelAr) =>
            setAnalysisProgress({ done, total, phaseLabelAr }),
          controller.signal
        );

        if (controller.signal.aborted) return;
        const latestProfiles = playerProfilesRef.current;
        const matchedExisting = loadSavedReviews().find(
          (g) => normalizeGameDocId(g.pgn) === normalizeGameDocId(result.pgn)
        );
        const enrichedResult: GameReviewResult = {
          ...result,
          isFavorite: Boolean(matchedExisting?.isFavorite),
          white: {
            ...result.white,
            avatarUrl: latestProfiles.w.avatarUrl ?? null,
            title: latestProfiles.w.title ?? null,
          },
          black: {
            ...result.black,
            avatarUrl: latestProfiles.b.avatarUrl ?? null,
            title: latestProfiles.b.title ?? null,
          },
        };
        setReview(enrichedResult);
        setHistory(saveReviewToHistory(enrichedResult));
        void saveCachedAnalysis(enrichedResult, activeDepth, activeMode);

        // Verify candidate tactical puzzles at Depth 18 (MultiPV 2) before saving
        const candidates = extractTacticalPuzzles(enrichedResult, 5);
        let verifiedPuzzles: TacticalPuzzle[] = [];
        if (candidates.length > 0) {
          setAnalysisProgress({
            done: 0,
            total: candidates.length,
            phaseLabelAr: t("analysis.verifyingPuzzles"),
          });
          verifiedPuzzles = await verifyCandidatePuzzlesAtDepth18(
            candidates,
            enrichedResult.moves,
            sharedEngine,
            {
              signal: controller.signal,
              onProgress: (done, total) =>
                setAnalysisProgress({
                  done,
                  total,
                  phaseLabelAr: t("analysis.verifyingPuzzles"),
                }),
            }
          );
        }
        if (controller.signal.aborted) return;

        const currentUser = userRef.current;
        if (verifiedPuzzles.length > 0) {
          const existingIds = new Set(puzzlesRef.current.map((p) => p.id));
          const { puzzles: localMerged } = saveLocalPuzzles(verifiedPuzzles);
          setPuzzles((prev) => mergeExtractedPuzzles(prev, verifiedPuzzles));
          if (currentUser) {
            void saveCloudPuzzles(
              currentUser.uid,
              verifiedPuzzles,
              existingIds
            ).catch(() => {});
          } else {
            setPuzzles(localMerged);
          }
        }
        if (currentUser) {
          void saveCloudGame(currentUser.uid, enrichedResult).catch(() => {});
        }
        const nextActAfterReview = saveLocalActivityLog(
          incrementActivityDay(activityLogRef.current, 1)
        );
        activityLogRef.current = nextActAfterReview;
        setActivityLog(nextActAfterReview);
        if (currentUser) {
          void saveCloudActivityLog(currentUser.uid, nextActAfterReview).catch(
            () => {}
          );
        }

        if (verifiedPuzzles.length > 0) {
          toast.success(
            t(
              currentUser
                ? "toast.analysisCompleteSynced"
                : "toast.analysisCompleteLocal",
              { count: verifiedPuzzles.length }
            )
          );
        } else {
          toast.success(
            t(
              activeMode === "deep"
                ? "toast.deepComplete"
                : "toast.analysisComplete"
            )
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        pendingPracticeSampleRef.current = null;
        const msg =
          err instanceof Error ? err.message : t("engine.error");
        setEngineError(msg);
        toast.error(msg);
      } finally {
        if (!controller.signal.aborted) {
          setIsAnalyzing(false);
        }
      }
    },
    [
      abortAllBranchEvaluations,
      clearFollowUpTimers,
      prefs.analysisDepth,
      prefs.analysisMode,
      t,
    ]
  );

  const handleAnalysisModeChange = useCallback(
    (mode: AnalysisMode) => {
      updatePrefs({
        analysisMode: mode,
        analysisDepth: mode === "deep" ? 12 : 11,
      });
    },
    [updatePrefs]
  );

  const handleUpgradeToDeepAnalysis = useCallback(() => {
    const targetPgn = review?.pgn || parsedGameRef.current.pgn;
    if (!targetPgn) return;
    void handleLoadAndAnalyze(targetPgn, true, undefined, false, "deep");
  }, [review?.pgn, handleLoadAndAnalyze]);

  const handleUpdatePuzzle = useCallback((updated: TacticalPuzzle) => {
    const next = updateLocalPuzzle(updated);
    setPuzzles((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (!exists) return next;
      return prev.map((p) => (p.id === updated.id ? updated : p));
    });
    const uid = userRef.current?.uid;
    if (uid) {
      void updateCloudPuzzleProgress(uid, updated).catch(() => {});
    }
  }, []);

  const handleDeletePuzzle = useCallback((puzzleId: string) => {
    deleteLocalPuzzle(puzzleId);
    setPuzzles((prev) => prev.filter((p) => p.id !== puzzleId));
    const uid = userRef.current?.uid;
    if (uid) {
      void deleteCloudPuzzle(uid, puzzleId).catch(() => {});
    }
  }, []);

  const fetchLinkedGamesForUsernames = useCallback(
    async (lichessUser: string | null, chessComUser: string | null) => {
      setLinkedErrors({ lichess: null, chesscom: null });

      const cachedLi = lichessUser
        ? loadCachedLinkedGames("lichess", lichessUser)
        : [];
      const cachedCc = chessComUser
        ? loadCachedLinkedGames("chesscom", chessComUser)
        : [];

      const nextCombined = new Map<string, ExternalLinkedGame>();
      for (const g of [...cachedLi, ...cachedCc]) {
        nextCombined.set(g.id, g);
      }

      if (!lichessUser && !chessComUser) {
        setLinkedGames([]);
        return;
      }

      setLinkedLoading({
        lichess: Boolean(lichessUser),
        chesscom: Boolean(chessComUser),
      });

      const tasks: Promise<void>[] = [];

      if (lichessUser) {
        tasks.push(
          fetchLichessUserGames(lichessUser, 50)
            .then((games) => {
              saveCachedLinkedGames("lichess", lichessUser, games);
              for (const g of Array.from(nextCombined.values())) {
                if (g.platform === "lichess") nextCombined.delete(g.id);
              }
              for (const g of games) nextCombined.set(g.id, g);
            })
            .catch((err: unknown) => {
              const code = err instanceof Error ? err.message : "";
              const msg =
                code === "USER_NOT_FOUND"
                  ? tRef.current("linked.notFound", {
                      username: lichessUser,
                      platform: "Lichess",
                    })
                  : code === "INVALID_USERNAME"
                    ? tRef.current("linked.invalidUsername")
                    : code === "RATE_LIMITED"
                      ? tRef.current("linked.rateLimited", {
                          platform: "Lichess",
                        })
                      : code === "REQUEST_TIMEOUT"
                        ? tRef.current("linked.timeout", {
                            platform: "Lichess",
                          })
                        : tRef.current("linked.fetchError", {
                            platform: "Lichess",
                          });
              setLinkedErrors((prev) => ({ ...prev, lichess: msg }));
            })
            .finally(() => {
              setLinkedLoading((prev) => ({ ...prev, lichess: false }));
            })
        );
      }

      if (chessComUser) {
        tasks.push(
          fetchChessComLinkedGames(chessComUser, 50)
            .then((games) => {
              saveCachedLinkedGames("chesscom", chessComUser, games);
              for (const g of Array.from(nextCombined.values())) {
                if (g.platform === "chesscom") nextCombined.delete(g.id);
              }
              for (const g of games) nextCombined.set(g.id, g);
            })
            .catch((err: unknown) => {
              const code = err instanceof Error ? err.message : "";
              const msg =
                code === "USER_NOT_FOUND"
                  ? tRef.current("linked.notFound", {
                      username: chessComUser,
                      platform: "Chess.com",
                    })
                  : code === "INVALID_USERNAME"
                    ? tRef.current("linked.invalidUsername")
                    : code === "RATE_LIMITED"
                      ? tRef.current("linked.rateLimited", {
                          platform: "Chess.com",
                        })
                      : code === "REQUEST_TIMEOUT"
                        ? tRef.current("linked.timeout", {
                            platform: "Chess.com",
                          })
                        : tRef.current("linked.fetchError", {
                            platform: "Chess.com",
                          });
              setLinkedErrors((prev) => ({ ...prev, chesscom: msg }));
            })
            .finally(() => {
              setLinkedLoading((prev) => ({ ...prev, chesscom: false }));
            })
        );
      }

      await Promise.allSettled(tasks);
      setLinkedGames(
        Array.from(nextCombined.values()).sort((a, b) =>
          (b.playedAt || "").localeCompare(a.playedAt || "")
        )
      );
    },
    []
  );

  useEffect(() => {
    if (!prefs.linkedLichessUsername && !prefs.linkedChessComUsername) {
      return;
    }
    void fetchLinkedGamesForUsernames(
      prefs.linkedLichessUsername,
      prefs.linkedChessComUsername
    );
  }, [
    prefs.linkedLichessUsername,
    prefs.linkedChessComUsername,
    fetchLinkedGamesForUsernames,
  ]);

  const handleSaveLinkedUsernames = useCallback(
    async (next: { lichess: string | null; chesscom: string | null }) => {
      updatePrefs({
        linkedLichessUsername: next.lichess,
        linkedChessComUsername: next.chesscom,
      });
      await fetchLinkedGamesForUsernames(next.lichess, next.chesscom);
      if (next.lichess || next.chesscom) {
        toast.success(t("linked.savedToast"));
      }
    },
    [updatePrefs, fetchLinkedGamesForUsernames, t]
  );

  const handleRefreshLinkedGames = useCallback(async () => {
    await fetchLinkedGamesForUsernames(
      prefsRef.current.linkedLichessUsername,
      prefsRef.current.linkedChessComUsername
    );
  }, [fetchLinkedGamesForUsernames]);

  const handleAnalyzeExternalGame = useCallback(
    (game: ExternalLinkedGame) => {
      setActiveSection("analyze");
      setAnalyzeSubTab("board");
      setOrientation(game.userColor);
      setPgnInput(game.pgn);
      void handleLoadAndAnalyze(game.pgn, true, {
        source: game.platform,
        whiteTitle: game.whiteTitle ?? null,
        blackTitle: game.blackTitle ?? null,
      });
    },
    [handleLoadAndAnalyze]
  );

  const handleRecordDrillResult = useCallback(
    (courseId: string, nodeId: string, cleanSolve: boolean) => {
      setLearningProgress((prev) => {
        const current =
          prev[courseId] ?? createEmptyCourseProgress(courseId);
        const updated = computeLearningMasteryUpdate(
          current,
          nodeId,
          cleanSolve
        );
        const nextMap = { ...prev, [courseId]: updated };
        saveAllLearningProgress(nextMap);
        const uid = userRef.current?.uid;
        if (uid) {
          void saveCloudLearningProgress(uid, updated).catch(() => {});
        }
        return nextMap;
      });
      if (cleanSolve) {
        const nextAct = saveLocalActivityLog(
          incrementActivityDay(activityLogRef.current, 1)
        );
        activityLogRef.current = nextAct;
        setActivityLog(nextAct);
        const uid = userRef.current?.uid;
        if (uid) {
          void saveCloudActivityLog(uid, nextAct).catch(() => {});
        }
      }
    },
    []
  );

  const handleResetCourseProgress = useCallback(
    (courseId: string) => {
      setLearningProgress((prev) => {
        const nextMap = { ...prev };
        delete nextMap[courseId];
        saveAllLearningProgress(nextMap);
        return nextMap;
      });
      const uid = userRef.current?.uid;
      if (uid) {
        void resetCloudLearningProgress(uid, courseId).catch(() => {});
      }
      toast.success(t("learn.reset.doneToast"));
    },
    [t]
  );

  const handleSaveRepertoireOverride = useCallback(
    (courseId: string, entry: RepertoireOverrideEntry) => {
      const { nextMap, updatedCourse } = upsertCourseRepertoireOverride(
        repertoireOverridesRef.current,
        courseId,
        entry
      );
      repertoireOverridesRef.current = nextMap;
      setRepertoireOverrides(nextMap);
      saveLocalRepertoireOverrides(nextMap);
      const uid = userRef.current?.uid;
      if (uid) {
        void saveCloudRepertoireOverrides(uid, updatedCourse).catch(() => {});
      }
    },
    []
  );

  const handleResetRepertoireOverrides = useCallback(
    (courseId: string, fenKeys: string[]) => {
      const { nextMap, updatedCourse } = removeCourseRepertoireOverrides(
        repertoireOverridesRef.current,
        courseId,
        fenKeys
      );
      repertoireOverridesRef.current = nextMap;
      setRepertoireOverrides(nextMap);
      saveLocalRepertoireOverrides(nextMap);
      const uid = userRef.current?.uid;
      if (uid) {
        if (updatedCourse) {
          void saveCloudRepertoireOverrides(uid, updatedCourse).catch(() => {});
        } else {
          void deleteCloudRepertoireOverrideDoc(uid, courseId).catch(() => {});
        }
      }
    },
    []
  );

  const handlePuzzleActivityChange = useCallback(
    (next: PuzzleActivityState) => {
      const clean = saveLocalPuzzleActivity(next);
      setPuzzleActivity(clean);
      const uid = userRef.current?.uid;
      if (uid) {
        if (puzzleActivitySaveTimerRef.current !== null) {
          window.clearTimeout(puzzleActivitySaveTimerRef.current);
        }
        puzzleActivitySaveTimerRef.current = window.setTimeout(() => {
          puzzleActivitySaveTimerRef.current = null;
          void saveCloudPuzzleActivity(uid, clean).catch(() => {});
        }, 1200);
      }
    },
    []
  );

  const handlePuzzleRushStatsChange = useCallback(
    (next: PuzzleRushStats) => {
      const clean = saveLocalPuzzleRushStats(next);
      puzzleRushStatsRef.current = clean;
      setPuzzleRushStats(clean);
      const uid = userRef.current?.uid;
      if (uid) {
        void saveCloudPuzzleRushStats(uid, clean).catch(() => {});
      }
    },
    []
  );

  const handlePuzzleAttemptRecorded = useCallback(
    (info: {
      rating: number;
      delta: number;
      solved: boolean;
      themes: string[];
    }) => {
      const updatedStats = saveLocalPuzzleRushStats(
        appendPuzzleRatingAndThemeStats(puzzleRushStatsRef.current, info)
      );
      puzzleRushStatsRef.current = updatedStats;
      setPuzzleRushStats(updatedStats);
      const uid = userRef.current?.uid;
      if (uid) {
        void saveCloudPuzzleRushStats(uid, updatedStats).catch(() => {});
      }
      if (info.solved) {
        const nextAct = saveLocalActivityLog(
          incrementActivityDay(activityLogRef.current, 1)
        );
        activityLogRef.current = nextAct;
        setActivityLog(nextAct);
        if (uid) {
          void saveCloudActivityLog(uid, nextAct).catch(() => {});
        }
      }
    },
    []
  );

  const handleCoachProfileReady = useCallback((profile: CoachPlayerProfile) => {
    setCoachProfile(profile);
    saveLocalCoachProfile(profile);
    const uid = userRef.current?.uid;
    if (uid) {
      void saveCloudCoachProfile(uid, profile).catch(() => {});
    }
  }, []);

  const handleCoachChatUpdate = useCallback((session: CoachChatSession) => {
    setCoachThreads((prev) => {
      const idx = prev.findIndex((t) => t.id === session.id);
      const next =
        idx >= 0
          ? prev.map((t) => (t.id === session.id ? session : t))
          : [session, ...prev];
      const sorted = [...next]
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
        .slice(0, 40);
      saveLocalCoachThreads(sorted);
      return sorted;
    });
    setActiveCoachThreadId(session.id);
    saveActiveCoachThreadId(session.id);
    const uid = userRef.current?.uid;
    if (uid && (session.messages.length > 0 || session.title)) {
      void saveCloudCoachThread(uid, session).catch(() => {});
    }
  }, []);

  const handleSelectCoachThread = useCallback((threadId: string) => {
    setActiveCoachThreadId(threadId);
    saveActiveCoachThreadId(threadId);
  }, []);

  const handleCreateNewCoachThread = useCallback(() => {
    setCoachThreads((prev) => {
      const existingEmpty = prev.find((t) => t.messages.length === 0);
      if (existingEmpty) {
        const refreshed: CoachChatSession = {
          ...existingEmpty,
          personaId: prefsRef.current.selectedCoachId,
          updatedAt: new Date().toISOString(),
        };
        const updated = [
          refreshed,
          ...prev.filter((t) => t.id !== existingEmpty.id),
        ];
        saveLocalCoachThreads(updated);
        setActiveCoachThreadId(refreshed.id);
        saveActiveCoachThreadId(refreshed.id);
        return updated;
      }
      const created = createNewCoachThread(prefsRef.current.selectedCoachId);
      const next = [created, ...prev].slice(0, 40);
      saveLocalCoachThreads(next);
      setActiveCoachThreadId(created.id);
      saveActiveCoachThreadId(created.id);
      return next;
    });
  }, []);

  const handleDeleteCoachThread = useCallback((threadId: string) => {
    setCoachThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      const next =
        remaining.length > 0
          ? remaining
          : [createNewCoachThread(prefsRef.current.selectedCoachId)];
      saveLocalCoachThreads(next);
      setActiveCoachThreadId((currId) => {
        const nextActive =
          currId === threadId || !next.some((t) => t.id === currId)
            ? next[0].id
            : currId;
        saveActiveCoachThreadId(nextActive);
        return nextActive;
      });
      return next;
    });
    const uid = userRef.current?.uid;
    if (uid) {
      void deleteCloudCoachThread(uid, threadId).catch(() => {});
    }
  }, []);

  const resolveSampleBlunderPly = useCallback((game: CoachSampleGame): number => {
    if (typeof game.worstBlunderPly === "number" && game.worstBlunderPly > 0) {
      return game.worstBlunderPly;
    }
    if (!game.worstBlunderMove) return 0;
    try {
      const parsed = parsePgnGame(game.pgn, "en");
      const match = /^(\d+)\.{1,3}(.+)$/.exec(game.worstBlunderMove.trim());
      const targetNum = match ? Number(match[1]) : null;
      const targetSan = (match ? match[2] : game.worstBlunderMove).trim();
      const found = parsed.moves.find(
        (m) =>
          m.color === game.userColor &&
          m.san === targetSan &&
          (targetNum === null || m.moveNumber === targetNum)
      );
      return found ? found.ply : 0;
    } catch {
      return 0;
    }
  }, []);

  const handleAnalyzeSampleGame = useCallback(
    (game: CoachSampleGame) => {
      const resolvedPly = resolveSampleBlunderPly(game);
      setActiveSection("analyze");
      setAnalyzeSubTab("board");
      setOrientation(game.userColor);
      setPgnInput(game.pgn);
      void handleLoadAndAnalyze(game.pgn, true, {
        source: game.platform,
        initialPly: resolvedPly,
      });
    },
    [handleLoadAndAnalyze, resolveSampleBlunderPly]
  );

  const handlePracticeSampleGame = useCallback(
    (game: CoachSampleGame) => {
      const resolvedPly = resolveSampleBlunderPly(game);
      const targetPracticePly = resolvedPly > 0 ? resolvedPly : 1;
      setActiveSection("analyze");
      setAnalyzeSubTab("board");
      setOrientation(game.userColor);
      setPgnInput(game.pgn);
      void handleLoadAndAnalyze(game.pgn, true, {
        source: game.platform,
        initialPly: Math.max(0, targetPracticePly - 1),
        autoPracticePly: targetPracticePly,
      });
    },
    [handleLoadAndAnalyze, resolveSampleBlunderPly]
  );

  const handlePlaySampleGameVsBot = useCallback((game: CoachSampleGame) => {
    const preview = resolveSampleBlunderPreview(game);
    let targetFen = preview?.fenBefore ?? STANDARD_START_FEN;
    if (!preview && game.pgn) {
      try {
        const parsed = parsePgnGame(game.pgn, languageRef.current);
        const last = parsed.moves[parsed.moves.length - 1];
        if (last?.fenAfter) {
          targetFen = last.fenAfter;
        }
      } catch {
        // fallback to standard start
      }
    }
    setBotLaunch({
      startFen: targetFen,
      defaultSide: game.userColor,
      title: game.openingName,
      eco: game.eco,
    });
  }, []);

  const handleReviewBotGame = useCallback(
    (pgn: string) => {
      setBotLaunch(null);
      setActiveSection("analyze");
      setAnalyzeSubTab("board");
      setPgnInput(pgn);
      void handleLoadAndAnalyze(pgn, true, { source: "pgn" });
    },
    [handleLoadAndAnalyze]
  );

  const handlePlayFromHere = useCallback(() => {
    const activeOpening = review?.opening ?? detectedOpening ?? null;
    setBotLaunch({
      startFen: activeFen,
      defaultSide: "current",
      title: activeOpening?.nameAr || review?.headers?.White || undefined,
      eco: activeOpening?.eco || undefined,
    });
  }, [activeFen, detectedOpening, review]);

  const effectiveLearnGames = useMemo<ExternalLinkedGame[]>(() => {
    const existingIds = new Set(linkedGames.map((g) => g.id));
    const extraFromCoach: ExternalLinkedGame[] = [];
    for (const s of coachProfile?.worstSampleGames ?? []) {
      if (existingIds.has(s.id)) continue;
      existingIds.add(s.id);
      extraFromCoach.push({
        id: s.id,
        platform: s.platform,
        url: s.url,
        pgn: s.pgn,
        whiteName: s.userColor === "w" ? "You" : "Opponent",
        whiteRating: null,
        blackName: s.userColor === "b" ? "You" : "Opponent",
        blackRating: null,
        userColor: s.userColor,
        userOutcome: s.userOutcome,
        resultLabel:
          s.userOutcome === "win"
            ? s.userColor === "w"
              ? "1-0"
              : "0-1"
            : s.userOutcome === "loss"
              ? s.userColor === "w"
                ? "0-1"
                : "1-0"
              : "1/2-1/2",
        timeControl: "rapid",
        openingName: s.openingName,
        eco: s.eco,
        playedAt: s.playedAt,
        rated: true,
      });
    }
    return [...linkedGames, ...extraFromCoach];
  }, [linkedGames, coachProfile?.worstSampleGames]);

  const handleToggleGameFavorite = useCallback((target: GameReviewResult) => {
    const nextFav = !target.isFavorite;
    const targetDocId = normalizeGameDocId(target.pgn);

    toggleReviewFavoriteInHistory(target, nextFav);
    setHistory((prev) => {
      const exists = prev.some(
        (g) => normalizeGameDocId(g.pgn) === targetDocId || g.id === target.id
      );
      if (!exists) {
        return [{ ...target, isFavorite: nextFav }, ...prev];
      }
      return prev.map((g) =>
        normalizeGameDocId(g.pgn) === targetDocId || g.id === target.id
          ? { ...g, isFavorite: nextFav }
          : g
      );
    });
    setReview((prev) => {
      if (!prev) return prev;
      if (
        normalizeGameDocId(prev.pgn) === targetDocId ||
        prev.id === target.id
      ) {
        return { ...prev, isFavorite: nextFav };
      }
      return prev;
    });

    const uid = userRef.current?.uid;
    if (uid) {
      void updateCloudGameFavorite(uid, target, nextFav).catch(() => {});
    }
      toast.success(t(nextFav ? "toast.favAdded" : "toast.favRemoved"));
    },
    [t]
  );

  const filteredHistory = useMemo(
    () => filterAndSearchHistoryGames(history, historyFilter, historySearch),
    [history, historyFilter, historySearch]
  );

  const historyCounts = useMemo(() => {
    let favorites = 0;
    let deep = 0;
    for (const g of history) {
      if (g.isFavorite) favorites++;
      if (g.analysisMode === "deep" || g.depth >= 16) deep++;
    }
    return { all: history.length, favorites, deep };
  }, [history]);

  const handleCancelAnalysis = useCallback(() => {
    abortRef.current?.abort();
    setIsAnalyzing(false);
    toast.info(t("toast.analysisStopped"));
  }, [t]);

  const handleStartRetry = useCallback(
    (move: AnalyzedMove) => {
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setActiveVariationId(null);
      setActiveVariationStepIdx(-1);
      setCurrentPly(move.ply - 1);
      setFollowUpStack([]);
      const sideLabel =
        move.color === "w" ? t("board.white") : t("board.black");
      setRetryState({
        active: true,
        targetPly: move.ply,
        status: "prompt",
        messageAr: t("toast.retryPrompt", { side: sideLabel, san: move.san }),
      });
    },
    [clearFollowUpTimers, t]
  );

  useEffect(() => {
    const pending = pendingPracticeSampleRef.current;
    if (!pending || !review) return;
    if (normalizeGameDocId(review.pgn) !== pending.pgnKey) return;
    pendingPracticeSampleRef.current = null;
    const targetMove =
      review.moves.find((m) => m.ply === pending.targetPly) ??
      review.moves.find((m) => m.classification === "blunder") ??
      review.moves.find((m) => m.classification === "mistake");
    if (targetMove) {
      handleStartRetry(targetMove);
    }
  }, [review, handleStartRetry]);

  const handleShowFollowUp = useCallback(
    (move: AnalyzedMove) => {
      if (!move.pvUci || move.pvUci.length === 0) return;
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setRetryState(null);
      if (!activeVariationIdRef.current) {
        setCurrentPly(move.ply - 1);
      }
      setFollowUpStack([]);
      setIsPlayingFollowUp(true);

      const board = new Chess(move.fenBefore);
      const sequence: BranchStep[] = [];
      for (const uci of move.pvUci.slice(0, 5)) {
        if (uci.length < 4) break;
        const played = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : "q",
        });
        if (!played) break;
        sequence.push({
          fen: board.fen(),
          from: played.from,
          to: played.to,
        });
      }

      if (sequence.length === 0) {
        setIsPlayingFollowUp(false);
        return;
      }

      sequence.forEach((step, idx) => {
        const timerId = window.setTimeout(() => {
          setFollowUpStack(sequence.slice(0, idx + 1));
          playChessSound("move", prefs.soundEnabled, prefs.soundPack);
          if (idx === sequence.length - 1) {
            setIsPlayingFollowUp(false);
          }
        }, (idx + 1) * 650);
        followUpTimersRef.current.push(timerId);
      });
    },
    [clearFollowUpTimers, prefs.soundEnabled, prefs.soundPack]
  );

  const recordAndEvaluateBranchMove = useCallback(
    (params: {
      anchorPly: number;
      parentStepIdx: number;
      existingVariationId: string | null;
      fenBefore: string;
      move: {
        san: string;
        lan: string;
        from: string;
        to: string;
        fenAfter: string;
      };
      prevMove?: { to: string; wasCapture: boolean } | null;
      opponentJustBlundered?: boolean;
    }) => {
      const {
        anchorPly,
        parentStepIdx,
        existingVariationId,
        fenBefore,
        move,
        prevMove = null,
        opponentJustBlundered = false,
      } = params;

      clearFollowUpTimers();
      setFollowUpStack([]);
      setRetryState(null);

      const currentVariations = variationsRef.current;
      const existingVar = existingVariationId
        ? (currentVariations.find((v) => v.id === existingVariationId) ?? null)
        : null;

      // Case 1: Advancing along the exact next step of the active variation
      if (
        existingVar &&
        parentStepIdx + 1 < existingVar.steps.length &&
        existingVar.steps[parentStepIdx + 1].uci.toLowerCase() ===
          move.lan.toLowerCase()
      ) {
        const existingStep = existingVar.steps[parentStepIdx + 1];
        setActiveVariationId(existingVar.id);
        setActiveVariationStepIdx(parentStepIdx + 1);
        playSoundForSan(
          existingStep.san,
          existingStep.analyzedMove?.classification
        );
        return;
      }

      // Case 2: Re-entering an existing sibling variation anchored at main-line anchorPly
      if (!existingVar) {
        const matchingRootVar = currentVariations.find(
          (v) =>
            v.anchorPly === anchorPly &&
            v.steps[0]?.uci.toLowerCase() === move.lan.toLowerCase()
        );
        if (matchingRootVar) {
          setActiveVariationId(matchingRootVar.id);
          setActiveVariationStepIdx(0);
          playSoundForSan(
            matchingRootVar.steps[0].san,
            matchingRootVar.steps[0].analyzedMove?.classification
          );
          return;
        }
      }

      const fenParts = fenBefore.split(" ");
      const color: "w" | "b" = fenParts[1] === "b" ? "b" : "w";
      const moveNumber = Number(fenParts[5]) || 1;
      const stepPly = anchorPly + Math.max(0, parentStepIdx + 1) + 1;

      const stepId = nanoid(8);
      const canRunLiveEval = !isAnalyzingRef.current;
      const newStep: BranchVariationStep = {
        id: stepId,
        ply: stepPly,
        moveNumber,
        color,
        san: move.san,
        uci: move.lan,
        from: move.from,
        to: move.to,
        fenBefore,
        fenAfter: move.fenAfter,
        evalStatus: canRunLiveEval ? "evaluating" : "ready",
        analyzedMove: null,
      };

      let targetVariationId: string;
      let targetStepIdx: number;

      if (existingVar && parentStepIdx === existingVar.steps.length - 1) {
        // Append to tail of active variation
        targetVariationId = existingVar.id;
        targetStepIdx = existingVar.steps.length;
        setVariations((prev) =>
          prev.map((v) =>
            v.id === existingVar.id
              ? { ...v, steps: [...v.steps, newStep] }
              : v
          )
        );
      } else {
        // Fork a new variation from main line or earlier variation step
        targetVariationId = nanoid(8);
        const prefixSteps = existingVar
          ? existingVar.steps.slice(0, Math.max(0, parentStepIdx + 1))
          : [];
        targetStepIdx = prefixSteps.length;
        const newVar: BranchVariation = {
          id: targetVariationId,
          anchorPly,
          steps: [...prefixSteps, newStep],
        };
        setVariations((prev) => [...prev, newVar]);
      }

      setActiveVariationId(targetVariationId);
      setActiveVariationStepIdx(targetStepIdx);
      playSoundForSan(move.san);

      if (!canRunLiveEval) {
        return;
      }

      const controller = new AbortController();
      branchControllersRef.current.add(controller);
      if (!freeEngineRef.current) {
        freeEngineRef.current = getSharedStockfishEngine();
      }
      const engine = freeEngineRef.current;
      const cachedBeforeRes =
        positionEvalCacheRef.current.get(fenBefore) ?? null;
      const cachedAfterRes =
        positionEvalCacheRef.current.get(move.fenAfter) ?? null;

      void evaluateBranchMoveWithEngine(engine, {
        ply: stepPly,
        moveNumber,
        color,
        san: move.san,
        uci: move.lan,
        from: move.from,
        to: move.to,
        fenBefore,
        fenAfter: move.fenAfter,
        cachedBeforeRes,
        cachedAfterRes,
        prevMove,
        opponentJustBlundered,
        depth: 10,
        language: languageRef.current,
        signal: controller.signal,
      })
        .then(({ analyzedMove, beforeRes, afterRes }) => {
          if (controller.signal.aborted) return;
          cachePositionEval(fenBefore, beforeRes);
          cachePositionEval(move.fenAfter, afterRes);

          setVariations((prev) =>
            prev.map((v) => {
              if (!v.steps.some((s) => s.id === stepId)) return v;
              return {
                ...v,
                steps: v.steps.map((s) =>
                  s.id === stepId
                    ? { ...s, evalStatus: "ready", analyzedMove }
                    : s
                ),
              };
            })
          );

          const curVarId = activeVariationIdRef.current;
          const curStepIdx = activeVariationStepIdxRef.current;
          const curVar = variationsRef.current.find((v) => v.id === curVarId);
          if (curVar?.steps[curStepIdx]?.id === stepId) {
            setFreeLines(afterRes.lines);
            setLiveEval(afterRes.evalScore);
          }

          if (analyzedMove.classification === "brilliant") {
            playChessSound("brilliant", prefs.soundEnabled, prefs.soundPack);
          } else if (analyzedMove.classification === "blunder") {
            playChessSound("blunder", prefs.soundEnabled, prefs.soundPack);
          }
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setVariations((prev) =>
            prev.map((v) => {
              if (!v.steps.some((s) => s.id === stepId)) return v;
              return {
                ...v,
                steps: v.steps.map((s) =>
                  s.id === stepId ? { ...s, evalStatus: "ready" } : s
                ),
              };
            })
          );
        })
        .finally(() => {
          branchControllersRef.current.delete(controller);
        });
    },
    [
      cachePositionEval,
      clearFollowUpTimers,
      playSoundForSan,
      prefs.soundEnabled,
      prefs.soundPack,
    ]
  );

  const handleBoardMoveAttempt = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      setIsAutoPlaying(false);
      try {
        const board = new Chess(activeFen);
        const move = board.move({
          from,
          to,
          promotion: promotion || "q",
        });
        if (!move) return false;

        // Evaluate Retry Challenge mode if active
        if (retryState?.active && review) {
          const targetMove = review.moves[retryState.targetPly - 1];
          const playedUci = move.lan.toLowerCase();
          const expectedUci = targetMove?.bestMoveUci?.toLowerCase();

          if (targetMove && expectedUci && playedUci === expectedUci) {
            setFollowUpStack([
              { fen: board.fen(), from: move.from, to: move.to },
            ]);
            playChessSound("castle", prefs.soundEnabled, prefs.soundPack);
            setRetryState({
              active: true,
              targetPly: targetMove.ply,
              status: "solved",
              messageAr: t("toast.retrySolved", {
                san: targetMove.bestMoveSan || move.san,
              }),
            });
            return true;
          } else {
            playChessSound("move", prefs.soundEnabled, prefs.soundPack);
            setRetryState({
              active: true,
              targetPly: retryState.targetPly,
              status: "wrong",
              messageAr: t("toast.retryWrong", { san: move.san }),
            });
            return false;
          }
        }

        const nextMainMove = parsedGame.moves[currentPly];
        if (
          !activeBranchStep &&
          followUpStack.length === 0 &&
          nextMainMove &&
          nextMainMove.from === move.from &&
          nextMainMove.to === move.to &&
          (!move.promotion || nextMainMove.uci.endsWith(move.promotion))
        ) {
          navigateToPly(currentPly + 1);
          return true;
        }

        const prevStepForSac = activeBranchStep
          ? {
              to: activeBranchStep.to,
              wasCapture: activeBranchStep.san.includes("x"),
            }
          : activeStep
            ? {
                to: activeStep.to,
                wasCapture: activeStep.san.includes("x"),
              }
            : null;

        const prevCls = activeBranchStep
          ? activeBranchStep.analyzedMove?.classification
          : currentPly > 0
            ? review?.moves[currentPly - 1]?.classification
            : undefined;

        const anchorPly = activeVariation ? activeVariation.anchorPly : currentPly;
        const parentStepIdx = activeVariation ? activeVariationStepIdx : -1;

        recordAndEvaluateBranchMove({
          anchorPly,
          parentStepIdx,
          existingVariationId: activeVariation?.id ?? null,
          fenBefore: activeFen,
          move: {
            san: move.san,
            lan: move.lan,
            from: move.from,
            to: move.to,
            fenAfter: board.fen(),
          },
          prevMove: prevStepForSac,
          opponentJustBlundered:
            prevCls === "blunder" || prevCls === "mistake",
        });

        return true;
      } catch {
        return false;
      }
    },
    [
      activeBranchStep,
      activeFen,
      activeStep,
      activeVariation,
      activeVariationStepIdx,
      currentPly,
      followUpStack.length,
      navigateToPly,
      parsedGame.moves,
      prefs.soundEnabled,
      prefs.soundPack,
      recordAndEvaluateBranchMove,
      retryState,
      review,
      t,
    ]
  );

  const handleApplyBestMove = useCallback(
    (uci: string) => {
      if (uci.length < 4) return;
      handleBoardMoveAttempt(
        uci.slice(0, 2),
        uci.slice(2, 4),
        uci.length > 4 ? uci[4] : undefined
      );
    },
    [handleBoardMoveAttempt]
  );

  const handleApplyAlternative = useCallback(
    (move: AnalyzedMove) => {
      if (!move.bestMoveUci || move.bestMoveUci.length < 4) return;
      try {
        clearFollowUpTimers();
        setIsAutoPlaying(false);
        setRetryState(null);
        const board = new Chess(move.fenBefore);
        const played = board.move({
          from: move.bestMoveUci.slice(0, 2),
          to: move.bestMoveUci.slice(2, 4),
          promotion: move.bestMoveUci.length > 4 ? move.bestMoveUci[4] : "q",
        });
        if (!played) return;

        const isActiveVarStep = Boolean(
          activeBranchStep && activeBranchStep.fenBefore === move.fenBefore
        );

        if (isActiveVarStep && activeVariation) {
          recordAndEvaluateBranchMove({
            anchorPly: activeVariation.anchorPly,
            parentStepIdx: activeVariationStepIdx - 1,
            existingVariationId: activeVariation.id,
            fenBefore: move.fenBefore,
            move: {
              san: played.san,
              lan: played.lan,
              from: played.from,
              to: played.to,
              fenAfter: board.fen(),
            },
          });
        } else {
          const anchorPly = move.ply - 1;
          setCurrentPly(anchorPly);
          recordAndEvaluateBranchMove({
            anchorPly,
            parentStepIdx: -1,
            existingVariationId: null,
            fenBefore: move.fenBefore,
            move: {
              san: played.san,
              lan: played.lan,
              from: played.from,
              to: played.to,
              fenAfter: board.fen(),
            },
          });
        }
      } catch {
        // ignore invalid branch move
      }
    },
    [
      activeBranchStep,
      activeVariation,
      activeVariationStepIdx,
      clearFollowUpTimers,
      recordAndEvaluateBranchMove,
    ]
  );

  const handleSelectVariationStep = useCallback(
    (variationId: string, stepIdx: number) => {
      clearFollowUpTimers();
      setIsAutoPlaying(false);
      setRetryState(null);
      setFollowUpStack([]);
      const targetVar = variationsRef.current.find((v) => v.id === variationId);
      const step = targetVar?.steps[stepIdx];
      if (!targetVar || !step) return;
      setCurrentPly(targetVar.anchorPly);
      setActiveVariationId(variationId);
      setActiveVariationStepIdx(stepIdx);
      playSoundForSan(step.san, step.analyzedMove?.classification);
    },
    [clearFollowUpTimers, playSoundForSan]
  );

  const handleDeleteVariation = useCallback(
    (variationId: string) => {
      const target = variationsRef.current.find((v) => v.id === variationId);
      setVariations((prev) => prev.filter((v) => v.id !== variationId));
      if (activeVariationIdRef.current === variationId) {
        clearFollowUpTimers();
        setFollowUpStack([]);
        setActiveVariationId(null);
        setActiveVariationStepIdx(-1);
        if (target) {
          setCurrentPly(target.anchorPly);
        }
      }
    },
    [clearFollowUpTimers]
  );

  const handleStepNext = useCallback(() => {
    setIsAutoPlaying(false);
    if (activeVariation && activeVariationStepIdx >= 0) {
      const nextIdx = activeVariationStepIdx + 1;
      if (nextIdx < activeVariation.steps.length) {
        const nextStep = activeVariation.steps[nextIdx];
        setActiveVariationStepIdx(nextIdx);
        if (nextStep) {
          playSoundForSan(nextStep.san, nextStep.analyzedMove?.classification);
        }
      }
      return;
    }
    if (followUpStack.length === 0) {
      navigateToPly(currentPly + 1);
    }
  }, [
    activeVariation,
    activeVariationStepIdx,
    currentPly,
    followUpStack.length,
    navigateToPly,
    playSoundForSan,
  ]);

  const handleStepPrev = useCallback(() => {
    setIsAutoPlaying(false);
    if (followUpStack.length > 0) {
      setFollowUpStack((prev) => prev.slice(0, -1));
      return;
    }
    if (activeVariation && activeVariationStepIdx >= 0) {
      if (activeVariationStepIdx > 0) {
        const prevStep = activeVariation.steps[activeVariationStepIdx - 1];
        setActiveVariationStepIdx(activeVariationStepIdx - 1);
        if (prevStep) {
          playSoundForSan(prevStep.san, prevStep.analyzedMove?.classification);
        }
      } else {
        setActiveVariationId(null);
        setActiveVariationStepIdx(-1);
        setCurrentPly(activeVariation.anchorPly);
      }
      return;
    }
    navigateToPly(currentPly - 1);
  }, [
    activeVariation,
    activeVariationStepIdx,
    currentPly,
    followUpStack.length,
    navigateToPly,
    playSoundForSan,
  ]);

  // Keyboard shortcuts wired cleanly via useChessHotkeys below after navigation callbacks are declared.

  const handleCopyFen = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeFen);
      toast.success(t("toast.fenCopied"));
    } catch {
      toast.error(t("toast.clipboardError"));
    }
  }, [activeFen, t]);

  const handleExportAnnotatedPgn = useCallback(() => {
    if (!review || isAnalyzing) return;
    const annotated = exportAnnotatedPgn(review, languageRef.current);
    const blob = new Blob([annotated], { type: "application/x-chess-pgn" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mirqab-review-${review.id}.pgn`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(t("toast.pgnDownloaded"));
  }, [review, isAnalyzing, t]);

  const handleSaveGeminiKey = useCallback(
    async (rawKey: string): Promise<{ ok: boolean; error?: string }> => {
      const uid = userRef.current?.uid;
      if (uid) {
        try {
          const saved = await saveCloudGeminiApiKey(uid, rawKey);
          setSavedGeminiKeyPreview(saved ? maskApiKeyPreview(saved) : null);
          return { ok: true };
        } catch {
          return { ok: false, error: tRef.current("toast.cloudSyncError") };
        }
      }
      const saved = saveLocalGeminiApiKey(rawKey);
      if (!saved) {
        return { ok: false, error: tRef.current("settings.aiKeyInvalidFormat") };
      }
      setSavedGeminiKeyPreview(maskApiKeyPreview(saved));
      return { ok: true };
    },
    []
  );

  const handleClearGeminiKey = useCallback(async () => {
    const uid = userRef.current?.uid;
    if (uid) {
      await clearCloudGeminiApiKey(uid).catch(() => {});
    }
    saveLocalGeminiApiKey(null);
    setSavedGeminiKeyPreview(null);
  }, []);

  const handleShareReview = useCallback(async () => {
    if (!review) return;
    try {
      const res = await fetch("/api/reviews/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review, language: languageRef.current }),
      });
      if (!res.ok) {
        toast.error(t("toast.shareFailed"));
        return;
      }
      const data = (await res.json()) as { shareId?: string };
      if (data.shareId && userRef.current) {
        void saveCloudSharedReview(data.shareId, {
          ...review,
          id: data.shareId,
        }).catch(() => {});
      }
      const shareUrl = data.shareId
        ? `${window.location.origin}/?share=${data.shareId}`
        : window.location.href;

      if (navigator.share) {
        await navigator.share({
          title: t("toast.shareTitle", {
            white: review.white.name,
            black: review.black.name,
          }),
          text: t("toast.shareBody", {
            whiteAcc: review.white.accuracy,
            blackAcc: review.black.accuracy,
          }),
          url: shareUrl,
        });
        return;
      }

      await navigator.clipboard.writeText(shareUrl);
      toast.success(t("toast.shareCreated"));
    } catch {
      toast.error(t("toast.shareFailed"));
    }
  }, [review, t]);

  const boardLastMove = useMemo(() => {
    if (latestFollowUp) {
      return { from: latestFollowUp.from, to: latestFollowUp.to };
    }
    if (activeBranchStep) {
      return { from: activeBranchStep.from, to: activeBranchStep.to };
    }
    if (activeStep) {
      return { from: activeStep.from, to: activeStep.to };
    }
    return null;
  }, [latestFollowUp, activeBranchStep, activeStep]);

  const handleSelectPlyFromPanel = useCallback(
    (ply: number) => {
      setIsAutoPlaying(false);
      navigateToPly(ply);
    },
    [navigateToPly]
  );

  const handleCancelRetry = useCallback(() => {
    if (retryState) {
      navigateToPly(retryState.targetPly);
    } else {
      setRetryState(null);
    }
  }, [retryState, navigateToPly]);

  const handleUndoBranch = handleStepPrev;

  const handleExitBranch = useCallback(() => {
    clearFollowUpTimers();
    const anchor = activeVariation?.anchorPly;
    setFollowUpStack([]);
    setActiveVariationId(null);
    setActiveVariationStepIdx(-1);
    if (typeof anchor === "number") {
      setCurrentPly(anchor);
    }
  }, [activeVariation?.anchorPly, clearFollowUpTimers]);

  const handleStepFirst = useCallback(() => {
    setIsAutoPlaying(false);
    navigateToPly(0);
  }, [navigateToPly]);

  const handleStepLast = useCallback(() => {
    setIsAutoPlaying(false);
    navigateToPly(parsedGame.moves.length);
  }, [navigateToPly, parsedGame.moves.length]);

  const canStepNext = useMemo(() => {
    if (activeVariation && activeVariationStepIdx >= 0) {
      return activeVariationStepIdx + 1 < activeVariation.steps.length;
    }
    if (followUpStack.length > 0) return false;
    return currentPly < (review?.moves.length ?? parsedGame.moves.length);
  }, [
    activeVariation,
    activeVariationStepIdx,
    currentPly,
    followUpStack.length,
    parsedGame.moves.length,
    review?.moves.length,
  ]);

  const handleToggleAutoPlay = useCallback(() => {
    if (currentPly >= parsedGame.moves.length) {
      navigateToPly(0);
      setIsAutoPlaying(true);
    } else {
      setIsAutoPlaying((prev) => !prev);
    }
  }, [currentPly, navigateToPly, parsedGame.moves.length]);

  const handleToggleOrientation = useCallback(() => {
    setOrientation((prev) => (prev === "w" ? "b" : "w"));
  }, []);

  const handleToggleFocusMode = useCallback(() => {
    setDesktopFocusMode((prev) => !prev);
  }, []);

  const handleJumpNextCritical = useCallback(() => {
    const nextPly = findNextCriticalPly(review?.criticalPlies, currentPly);
    if (nextPly === null) {
      toast.info(t("shortcuts.noCriticalMoments"));
      return;
    }
    setIsAutoPlaying(false);
    navigateToPly(nextPly);
  }, [currentPly, navigateToPly, review?.criticalPlies, t]);

  const handleJumpPrevCritical = useCallback(() => {
    const prevPly = findPrevCriticalPly(review?.criticalPlies, currentPly);
    if (prevPly === null) {
      toast.info(t("shortcuts.noCriticalMoments"));
      return;
    }
    setIsAutoPlaying(false);
    navigateToPly(prevPly);
  }, [currentPly, navigateToPly, review?.criticalPlies, t]);

  const boardHotkeysEnabled =
    activeSection === "analyze" &&
    analyzeSubTab === "board" &&
    !activeModal &&
    !commandPaletteOpen &&
    !botLaunch &&
    !mobileShowReport &&
    !mobileToolsOpen;

  const helpHotkeyAllowed =
    !commandPaletteOpen &&
    !botLaunch &&
    (!activeModal || activeModal === "shortcuts");

  useChessHotkeys({
    boardEnabled: boardHotkeysEnabled,
    helpAllowed: helpHotkeyAllowed,
    onEscape: () => {
      if (accountMenuOpen) {
        setAccountMenuOpen(false);
        return true;
      }
      if (activeModal) {
        setActiveModal(null);
        return true;
      }
      if (desktopFocusMode) {
        setDesktopFocusMode(false);
        return true;
      }
      return false;
    },
    onToggleHelp: () => {
      setActiveModal((prev) => (prev === "shortcuts" ? null : "shortcuts"));
    },
    onNextMove: handleStepNext,
    onPrevMove: handleStepPrev,
    onFirstMove: handleStepFirst,
    onLastMove: handleStepLast,
    onNextCritical: handleJumpNextCritical,
    onPrevCritical: handleJumpPrevCritical,
    onFlipBoard: handleToggleOrientation,
    onToggleFocusMode: handleToggleFocusMode,
    onToggleBestArrow: () =>
      updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow }),
    onToggleAutoPlay: handleToggleAutoPlay,
    onToggleMute: () => updatePrefs({ soundEnabled: !prefs.soundEnabled }),
    onPlayBestMove: () => {
      const uci = bestMoveArrow && `${bestMoveArrow.from}${bestMoveArrow.to}`;
      if (uci) handleApplyBestMove(uci);
    },
    onCopyFen: () => {
      void handleCopyFen();
    },
  });

  const currentSquareStamps = useMemo(
    () => stampsByFen[activeFen] ?? {},
    [stampsByFen, activeFen]
  );

  const handleToggleSquareStamp = useCallback(
    (square: string) => {
      if (!activeStamp) return;
      setStampsByFen((prev) => {
        const current = prev[activeFen] ?? {};
        const nextMap = { ...current };
        if (nextMap[square] === activeStamp) {
          delete nextMap[square];
        } else {
          nextMap[square] = activeStamp;
        }
        return { ...prev, [activeFen]: nextMap };
      });
    },
    [activeFen, activeStamp]
  );

  const handleRemoveSquareStamp = useCallback(
    (square: string) => {
      setStampsByFen((prev) => {
        const current = prev[activeFen];
        if (!current || !(square in current)) return prev;
        const nextMap = { ...current };
        delete nextMap[square];
        return { ...prev, [activeFen]: nextMap };
      });
    },
    [activeFen]
  );

  const handleClearAllStamps = useCallback(() => {
    setStampsByFen((prev) => {
      if (!(activeFen in prev)) return prev;
      const next = { ...prev };
      delete next[activeFen];
      return next;
    });
    setActiveStamp(null);
  }, [activeFen]);

  const handleBoardResize = useCallback(
    (nextWidthPx: number) => {
      const clamped = clampBoardSizePx(nextWidthPx);
      updatePrefs({ boardSizePx: clamped });
    },
    [updatePrefs]
  );

  const handleBoardResetSize = useCallback(() => {
    updatePrefs({ boardSizePx: null });
    toast.info(t("toast.boardSizeReset"));
  }, [updatePrefs, t]);

  const topSide: "w" | "b" = orientation === "w" ? "b" : "w";
  const bottomSide: "w" | "b" = orientation;

  const topPlayerName =
    topSide === "b"
      ? parsedGame.headers.Black || t("board.black")
      : parsedGame.headers.White || t("board.white");
  const bottomPlayerName =
    bottomSide === "w"
      ? parsedGame.headers.White || t("board.white")
      : parsedGame.headers.Black || t("board.black");

  const topPlayerRating =
    topSide === "b"
      ? parsedGame.headers.BlackElo
      : parsedGame.headers.WhiteElo;
  const bottomPlayerRating =
    bottomSide === "w"
      ? parsedGame.headers.WhiteElo
      : parsedGame.headers.BlackElo;

  const topCaptured =
    topSide === "b" ? material.capturedByBlack : material.capturedByWhite;
  const bottomCaptured =
    bottomSide === "w" ? material.capturedByWhite : material.capturedByBlack;

  const topAdv =
    topSide === "b"
      ? material.advantage < 0
        ? Math.abs(material.advantage)
        : 0
      : material.advantage > 0
        ? material.advantage
        : 0;
  const bottomAdv =
    bottomSide === "w"
      ? material.advantage > 0
        ? material.advantage
        : 0
      : material.advantage < 0
        ? Math.abs(material.advantage)
        : 0;

  const whiteAvatar = playerProfiles.w.avatarUrl ?? review?.white.avatarUrl ?? null;
  const blackAvatar = playerProfiles.b.avatarUrl ?? review?.black.avatarUrl ?? null;
  const whiteTitle =
    playerProfiles.w.title ??
    review?.white.title ??
    parsedGame.headers.WhiteTitle ??
    null;
  const blackTitle =
    playerProfiles.b.title ??
    review?.black.title ??
    parsedGame.headers.BlackTitle ??
    null;

  const topAvatar = topSide === "w" ? whiteAvatar : blackAvatar;
  const bottomAvatar = bottomSide === "w" ? whiteAvatar : blackAvatar;
  const topTitle = topSide === "w" ? whiteTitle : blackTitle;
  const bottomTitle = bottomSide === "w" ? whiteTitle : blackTitle;
  const matchResult = review?.result ?? parsedGame.result;
  const topIsWinner =
    (topSide === "w" && matchResult === "1-0") ||
    (topSide === "b" && matchResult === "0-1");

  const currentShareUserName =
    user?.displayName?.trim() ||
    prefs.linkedChessComUsername?.trim() ||
    prefs.linkedLichessUsername?.trim() ||
    t("app.name");
  const currentShareAvatarUrl = user?.photoURL ?? null;

  const handleShareMoveCard = useCallback(
    (move: AnalyzedMove) => {
      const playerName =
        move.color === "w"
          ? review?.white.name || parsedGame.headers.White || t("board.white")
          : review?.black.name || parsedGame.headers.Black || t("board.black");
      const avatarUrl = move.color === "w" ? whiteAvatar : blackAvatar;
      const opponentName =
        move.color === "w"
          ? review?.black.name || parsedGame.headers.Black || ""
          : review?.white.name || parsedGame.headers.White || "";

      const headers = { ...(review?.headers ?? {}), ...parsedGame.headers };
      const siteHeader = headers.Site ?? null;
      const linkHeader = headers.Link ?? headers.GameUrl ?? null;
      const sourcePlatform = detectShareSourcePlatform({
        source: gameSourceHint !== "pgn" ? gameSourceHint : null,
        site: siteHeader,
        link: linkHeader,
      });

      const openingInfo = review?.opening ?? detectedOpening ?? null;
      const localizedOpening = openingInfo
        ? getLocalizedOpeningName(openingInfo, language)
        : null;
      const openingTag = openingInfo
        ? localizedOpening
          ? `${openingInfo.eco} · ${localizedOpening}`
          : openingInfo.eco
        : headers.Opening
          ? headers.ECO
            ? `${headers.ECO} · ${headers.Opening}`
            : headers.Opening
          : null;
      const motifTag = getLocalizedTacticalTag(move, language) || null;
      const tacticalTag =
        motifTag && openingTag
          ? `${motifTag} · ${openingTag}`
          : motifTag || openingTag || null;

      const dateLabel = formatPgnDateLabel(headers.Date || headers.UTCDate);
      const timeControlLabel = formatPgnTimeControlLabel(headers.TimeControl);

      setMoveSharePayload({
        template: "move",
        fenAfter: move.fenAfter,
        from: move.from,
        to: move.to,
        san: move.san,
        moveNumber: move.moveNumber,
        color: move.color,
        classification: move.classification,
        isCheckmate: move.san.includes("#"),
        evalLabel: formatEvalDisplay(move.evalAfter),
        playerName,
        avatarUrl: avatarUrl ?? null,
        subtitle: opponentName ? `vs ${opponentName}` : null,
        tacticalTag,
        dateLabel,
        timeControlLabel,
        sourcePlatform,
        pgnSite: siteHeader,
        pgnLink: linkHeader,
        orientation,
        boardTheme: prefs.boardTheme,
        pieceStyle: prefs.pieceStyle,
        showCoordinates: prefs.showCoordinates,
      });
    },
    [
      review,
      parsedGame.headers,
      gameSourceHint,
      detectedOpening,
      language,
      whiteAvatar,
      blackAvatar,
      orientation,
      prefs.boardTheme,
      prefs.pieceStyle,
      prefs.showCoordinates,
      t,
    ]
  );
  const bottomIsWinner =
    (bottomSide === "w" && matchResult === "1-0") ||
    (bottomSide === "b" && matchResult === "0-1");
  const liveClocks = useMemo(
    () =>
      getClocksAtPly(
        review ? review.moves : parsedGame.moves,
        currentPly,
        parsedGame.baseSeconds
      ),
    [review, parsedGame.moves, parsedGame.baseSeconds, currentPly]
  );
  const topClockSec =
    topSide === "w" ? liveClocks.whiteSec : liveClocks.blackSec;
  const bottomClockSec =
    bottomSide === "w" ? liveClocks.whiteSec : liveClocks.blackSec;
  const activeSideToMove: "w" | "b" =
    activeFen.split(" ")[1] === "b" ? "b" : "w";
  const isMobileBoardReview =
    activeSection === "analyze" && analyzeSubTab === "board";

  const [mobileBoardSlotNode, setMobileBoardSlotNode] =
    useState<HTMLDivElement | null>(null);
  const [mobileBoardSize, setMobileBoardSize] = useState<number | null>(null);

  useLayoutEffect(() => {
    const slot = mobileBoardSlotNode;
    if (!slot || typeof ResizeObserver === "undefined") {
      setMobileBoardSize(null);
      return;
    }

    const computeFit = () => {
      if (typeof window === "undefined" || window.innerWidth >= 1024) {
        setMobileBoardSize(null);
        return;
      }
      const rect = slot.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      // EvalBar (14px) + mobile gap (3px) = 17px alongside square board
      const chromeAlongsideBoard = 17;
      const maxSquare = Math.floor(
        Math.min(rect.width - chromeAlongsideBoard, rect.height - 2)
      );
      if (maxSquare >= 80) {
        setMobileBoardSize((prev) => (prev === maxSquare ? prev : maxSquare));
      }
    };

    computeFit();
    const rafId = window.requestAnimationFrame(computeFit);
    const settleTimer = window.setTimeout(computeFit, 220);
    const ro = new ResizeObserver(computeFit);
    ro.observe(slot);
    window.addEventListener("resize", computeFit);
    window.addEventListener("orientationchange", computeFit);
    window.visualViewport?.addEventListener("resize", computeFit);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      ro.disconnect();
      window.removeEventListener("resize", computeFit);
      window.removeEventListener("orientationchange", computeFit);
      window.visualViewport?.removeEventListener("resize", computeFit);
    };
  }, [
    mobileBoardSlotNode,
    liveClocks.hasAnyClock,
    engineError,
    isAnalyzing,
  ]);

  useEffect(() => {
    if (
      review &&
      !isAnalyzing &&
      review.id !== lastAutoReportReviewIdRef.current
    ) {
      lastAutoReportReviewIdRef.current = review.id;
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobileShowReport(true);
      }
    }
  }, [review, isAnalyzing]);

  const mobileAnalyzedMove = useMemo(() => {
    if (activeBranchStep) {
      return activeBranchStep.analyzedMove ?? null;
    }
    if (!review || currentPly <= 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [activeBranchStep, review, currentPly]);

  const handleMobileJumpToClassification = useCallback(
    (clsKey: MoveClassification) => {
      if (!review) return;
      const firstMatch = review.moves.find((m) => m.classification === clsKey);
      if (!firstMatch) return;
      handleSelectPlyFromPanel(firstMatch.ply);
      setMobileShowReport(false);
    },
    [review, handleSelectPlyFromPanel]
  );

  const handleMobileStartReviewFromReport = useCallback(() => {
    setMobileShowReport(false);
    if (!review) return;
    if (review.criticalPlies[0]) {
      handleSelectPlyFromPanel(review.criticalPlies[0]);
    } else if (review.moves.length > 0) {
      handleSelectPlyFromPanel(1);
    }
  }, [review, handleSelectPlyFromPanel]);

  const boardEndResult = useMemo<"1-0" | "0-1" | "1/2-1/2" | null>(() => {
    if (
      isBranchMode ||
      parsedGame.moves.length === 0 ||
      currentPly !== parsedGame.moves.length
    ) {
      return null;
    }
    if (activeBoardStatus.isCheckmate) {
      const turn = activeFen.split(" ")[1] === "b" ? "b" : "w";
      return turn === "b" ? "1-0" : "0-1";
    }
    if (activeBoardStatus.isDraw) {
      return "1/2-1/2";
    }
    if (
      parsedGame.result === "1-0" ||
      parsedGame.result === "0-1" ||
      parsedGame.result === "1/2-1/2"
    ) {
      return parsedGame.result;
    }
    if (parsedGame.result === "½-½") {
      return "1/2-1/2";
    }
    return null;
  }, [
    isBranchMode,
    parsedGame.moves.length,
    parsedGame.result,
    currentPly,
    activeBoardStatus.isCheckmate,
    activeBoardStatus.isDraw,
    activeFen,
  ]);

  return (
    <div
      className={`${
        activeSection === "coach"
          ? "h-[100dvh] overflow-hidden"
          : isMobileBoardReview
            ? "h-[100dvh] overflow-hidden lg:h-dvh lg:overflow-hidden"
            : "min-h-screen lg:h-dvh lg:overflow-hidden"
      } bg-[var(--background)] text-[var(--foreground)] flex flex-col lg:flex-row`}
    >
      <AppHeader
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onLogoClick={() => {
          setActiveSection("analyze");
          setAnalyzeSubTab("board");
        }}
        onOpenImport={() => setActiveModal("import")}
        onOpenHistory={() => setActiveModal("history")}
        onOpenSettings={() => setActiveModal("settings")}
        onOpenLinkedGames={() => {
          setActiveSection("analyze");
          setAnalyzeSubTab("linked");
        }}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
        onChangeLanguage={(code) => updatePrefs({ language: code })}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOut()}
        soundEnabled={prefs.soundEnabled}
        engineReady={engineReady}
        puzzlesCount={puzzles.length}
        language={language}
        user={user}
        authLoading={authLoading}
        accountMenuOpen={accountMenuOpen}
        setAccountMenuOpen={setAccountMenuOpen}
        accountMenuRef={accountMenuRef}
        t={t}
      />

      <DesktopSidebar
        activeSection={activeSection}
        analyzeSubTab={analyzeSubTab}
        onSelectSection={setActiveSection}
        onSelectAnalyzeBoard={() => {
          setActiveSection("analyze");
          setAnalyzeSubTab("board");
        }}
        onOpenLinkedGames={() => {
          setActiveSection("analyze");
          setAnalyzeSubTab("linked");
        }}
        onLogoClick={() => {
          setActiveSection("analyze");
          setAnalyzeSubTab("board");
        }}
        onOpenPlayVsBot={() => {
          setBotLaunch({
            startFen: STANDARD_START_FEN,
            defaultSide: "w",
            title: t("playBot.sidebarBtn"),
          });
        }}
        onOpenImport={() => setActiveModal("import")}
        onOpenHistory={() => setActiveModal("history")}
        onOpenSettings={() => setActiveModal("settings")}
        onOpenShortcuts={() => setActiveModal("shortcuts")}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
        onChangeLanguage={(code) => updatePrefs({ language: code })}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOut()}
        collapsed={
          desktopFocusMode &&
          activeSection === "analyze" &&
          analyzeSubTab === "board"
        }
        soundEnabled={prefs.soundEnabled}
        engineReady={engineReady}
        puzzlesCount={puzzles.length}
        linkedGamesCount={linkedGames.length}
        language={language}
        user={user}
        authLoading={authLoading}
        t={t}
      />

      {/* Main Content Container (padded for Mobile Bottom Nav; full 100dvh beside DesktopSidebar on lg+) */}
      <div
        className={`flex-1 min-w-0 min-h-0 flex flex-col w-full ${
          activeSection === "coach"
            ? "max-w-[1600px] mx-auto px-2.5 sm:px-4 lg:max-w-none lg:mx-0 lg:px-6 lg:py-4 overflow-hidden"
            : activeSection === "analyze" && analyzeSubTab === "board"
              ? "max-w-[1600px] mx-auto px-2.5 sm:px-4 pt-1.5 sm:pt-3 pb-16 md:pb-6 space-y-1.5 sm:space-y-2.5 lg:max-w-none lg:mx-0 lg:px-0 lg:py-0 lg:space-y-0 lg:h-dvh lg:overflow-hidden"
              : activeSection === "learn" && learnDrillFocused
                ? "max-w-[1600px] mx-auto px-2.5 sm:px-4 lg:px-6 pt-1.5 pb-2 sm:pt-3 sm:pb-4 space-y-2 sm:space-y-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto"
                : "max-w-[1600px] mx-auto px-2.5 sm:px-4 lg:px-6 pt-1.5 sm:pt-3 lg:pt-4 pb-16 md:pb-6 lg:pb-8 space-y-1.5 sm:space-y-2.5 lg:space-y-2.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto"
        }`}
      >
        {activeSection === "analyze" && (
          <div
            className={`${
              analyzeSubTab === "board" ? "hidden" : "flex lg:hidden"
            } flex-wrap items-center justify-between gap-2`}
          >
            <div
              role="tablist"
              aria-label={t("section.analyze")}
              className="inline-flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={analyzeSubTab === "board"}
                data-testid="analyze-subtab-board"
                onClick={() => setAnalyzeSubTab("board")}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  analyzeSubTab === "board"
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>{t("analyze.sub.board")}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={analyzeSubTab === "linked"}
                data-testid="analyze-subtab-linked"
                onClick={() => setAnalyzeSubTab("linked")}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  analyzeSubTab === "linked"
                    ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                    : "text-[var(--text-muted)] hover:text-white"
                }`}
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t("analyze.sub.linkedGames")}</span>
                {linkedGames.length > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[10px] ${
                      analyzeSubTab === "linked"
                        ? "text-white/90"
                        : "text-[#A7E16C]"
                    }`}
                  >
                    {linkedGames.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeSection === "analyze" ? `analyze-${analyzeSubTab}` : activeSection}
            initial={
              activeSection === "coach" ? { opacity: 0 } : { opacity: 0, y: 6 }
            }
            animate={
              activeSection === "coach" ? { opacity: 1 } : { opacity: 1, y: 0 }
            }
            exit={
              activeSection === "coach" ? { opacity: 0 } : { opacity: 0, y: -4 }
            }
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={
              activeSection === "coach"
                ? "flex-1 min-h-0 flex flex-col"
                : activeSection === "analyze" && analyzeSubTab === "board"
                  ? "flex-1 min-h-0 flex flex-col lg:h-dvh lg:overflow-hidden"
                  : isMobileBoardReview
                    ? "flex-1 min-h-0 flex flex-col lg:block lg:w-full"
                    : "w-full"
            }
          >
        {activeSection === "analyze" && analyzeSubTab === "linked" ? (
          <React.Suspense
            fallback={<SectionLoadingFallback testId="linked-loading-fallback" />}
          >
            <LazyLinkedGamesView
              linkedLichessUsername={prefs.linkedLichessUsername}
              linkedChessComUsername={prefs.linkedChessComUsername}
              games={linkedGames}
              loadingPlatforms={linkedLoading}
              platformErrors={linkedErrors}
              onSaveUsernames={handleSaveLinkedUsernames}
              onRefreshAll={handleRefreshLinkedGames}
              onAnalyzeGame={handleAnalyzeExternalGame}
            />
          </React.Suspense>
        ) : activeSection === "learn" ? (
          <React.Suspense
            fallback={<SectionLoadingFallback testId="learn-loading-fallback" />}
          >
            <LazyLotusLearnView
              linkedGames={effectiveLearnGames}
              progressMap={learningProgress}
              repertoireOverrides={repertoireOverrides}
              themeKey={prefs.boardTheme}
              pieceStyle={prefs.pieceStyle}
              soundPack={prefs.soundPack}
              soundEnabled={prefs.soundEnabled}
              animationsEnabled={prefs.animationsEnabled}
              showCoordinates={prefs.showCoordinates}
              preferredCourseId={learnPreferredCourseId}
              preferredCourseTrigger={learnPreferredTrigger}
              weakestOpenings={coachProfile?.weakestOpenings}
              coachProfile={coachProfile}
              focusWeakestThree={learnFocusWeakest}
              onToggleFocusWeakest={setLearnFocusWeakest}
              onRecordDrillResult={handleRecordDrillResult}
              onSaveRepertoireOverride={handleSaveRepertoireOverride}
              onResetRepertoireOverrides={handleResetRepertoireOverrides}
              onGoToLinkedAccounts={() => {
                setActiveSection("analyze");
                setAnalyzeSubTab("linked");
              }}
              onDrillFocusChange={setLearnDrillFocused}
              onReviewBotGame={handleReviewBotGame}
              selectedCoachId={prefs.selectedCoachId}
              coachUseGif={prefs.coachUseGif}
              premovesEnabled={prefs.premovesEnabled}
              onTogglePremoves={(enabled) => updatePrefs({ premovesEnabled: enabled })}
              addedOpeningIds={prefs.addedOpeningIds}
              onChangeAddedOpeningIds={(nextIds) =>
                updatePrefs({ addedOpeningIds: nextIds })
              }
              onResetCourseProgress={handleResetCourseProgress}
            />
          </React.Suspense>
        ) : activeSection === "puzzles" ? (
          <React.Suspense
            fallback={<SectionLoadingFallback testId="puzzles-loading-fallback" />}
          >
            <LazyPuzzlesView
              puzzles={puzzles}
              coachProfile={coachProfile}
              linkedLichessUsername={prefs.linkedLichessUsername ?? null}
              linkedChessComUsername={prefs.linkedChessComUsername ?? null}
              themeKey={prefs.boardTheme}
              pieceStyle={prefs.pieceStyle}
              soundPack={prefs.soundPack}
              soundEnabled={prefs.soundEnabled}
              animationsEnabled={prefs.animationsEnabled}
              showCoordinates={prefs.showCoordinates}
              isSignedIn={Boolean(user)}
              playerName={currentShareUserName}
              playerAvatarUrl={currentShareAvatarUrl}
              puzzleActivity={puzzleActivity}
              rushStats={puzzleRushStats}
              initialThemeId={puzzlePreferredThemeId}
              initialThemeTrigger={puzzlePreferredThemeTrigger}
              onPuzzleActivityChange={handlePuzzleActivityChange}
              onPuzzleAttemptRecorded={handlePuzzleAttemptRecorded}
              onRushStatsChange={handlePuzzleRushStatsChange}
              onRushFocusChange={setPuzzleRushFocused}
              onUpdatePuzzle={handleUpdatePuzzle}
              onDeletePuzzle={handleDeletePuzzle}
              onHarvestedPuzzles={async (extracted) => {
                if (!extracted.length) return;
                const existingIds = new Set(puzzlesRef.current.map((p) => p.id));
                const { puzzles: localMerged } = saveLocalPuzzles(extracted);
                setPuzzles((prev) => mergeExtractedPuzzles(prev, extracted));
                const currentUser = userRef.current;
                if (currentUser) {
                  await saveCloudPuzzles(
                    currentUser.uid,
                    extracted,
                    existingIds
                  ).catch(() => {});
                } else {
                  setPuzzles(localMerged);
                }
              }}
              onPlayPositionVsBot={(fen, title) => {
                setBotLaunch({
                  startFen: fen,
                  defaultSide: "current",
                  title,
                });
              }}
            />
          </React.Suspense>
        ) : activeSection === "coach" ? (
          <div
            data-testid="coach-viewport-shell"
            className="fixed inset-x-0 top-[var(--top-bar-height)] bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] z-20 px-2.5 pt-1.5 pb-1 flex flex-col overflow-hidden md:static md:inset-auto md:z-auto md:px-0 md:pt-0 md:pb-0 md:flex-1 md:min-h-0"
          >
            <React.Suspense
              fallback={<SectionLoadingFallback testId="coach-loading-fallback" />}
            >
              <LazyAiCoachView
                linkedLichessUsername={prefs.linkedLichessUsername ?? null}
                linkedChessComUsername={prefs.linkedChessComUsername ?? null}
                coachProfile={coachProfile}
                coachChat={activeCoachThread}
                coachThreads={coachThreads}
                themeKey={prefs.boardTheme}
                pieceStyle={prefs.pieceStyle}
                selectedCoachId={prefs.selectedCoachId}
                coachUseGif={prefs.coachUseGif}
                showCoachAvatar={prefs.showCoachAvatar}
                onUpdateCoachPrefs={updatePrefs}
                onSaveLinkedUsernames={handleSaveLinkedUsernames}
                onProfileReady={handleCoachProfileReady}
                onChatUpdate={handleCoachChatUpdate}
                onSelectThread={handleSelectCoachThread}
                onCreateNewThread={handleCreateNewCoachThread}
                onDeleteThread={handleDeleteCoachThread}
                onAnalyzeSampleGame={handleAnalyzeSampleGame}
                onPracticeSampleGame={handlePracticeSampleGame}
                onPlaySampleGameVsBot={handlePlaySampleGameVsBot}
                onOpenLearn={() => {
                  setLearnPreferredCourseId("from_my_games");
                  setLearnFocusWeakest(true);
                  setLearnPreferredTrigger((n) => n + 1);
                  setActiveSection("learn");
                }}
                onOpenSettings={() => setActiveModal("settings")}
              />
            </React.Suspense>
          </div>
        ) : activeSection === "progress" ? (
          <React.Suspense
            fallback={
              <div
                data-testid="progress-loading-fallback"
                className="w-full max-w-[1320px] mx-auto px-4 py-8 grid grid-cols-2 lg:grid-cols-4 gap-3"
              >
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] animate-pulse"
                  />
                ))}
              </div>
            }
          >
            <LazyProgressDashboard
              language={language}
              coachProfile={coachProfile}
              savedGames={history}
              puzzleActivity={puzzleActivity}
              rushStats={puzzleRushStats}
              learningProgressMap={learningProgress}
              repertoireOverrides={repertoireOverrides}
              activityLog={activityLog}
              linkedHandles={[
                prefs.linkedLichessUsername,
                prefs.linkedChessComUsername,
              ]}
              playerName={currentShareUserName}
              playerAvatarUrl={currentShareAvatarUrl}
              onNavigateAnalyze={() => {
                setActiveSection("analyze");
                setAnalyzeSubTab("board");
              }}
              onNavigatePuzzles={() => {
                setActiveSection("puzzles");
              }}
              onPracticeOpening={(courseId) => {
                setLearnPreferredCourseId(courseId || "from_my_games");
                setLearnFocusWeakest(!courseId);
                setLearnPreferredTrigger((n) => n + 1);
                setActiveSection("learn");
              }}
              onSolveTheme={(themeId) => {
                setPuzzlePreferredThemeId(themeId);
                setPuzzlePreferredThemeTrigger((n) => n + 1);
                setActiveSection("puzzles");
              }}
              t={t}
            />
          </React.Suspense>
        ) : (
          <div
            data-testid="analyze-board-shell"
            className="fixed inset-x-0 top-[var(--top-bar-height)] bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] z-20 px-0.5 pt-0.5 pb-0.5 flex flex-col gap-0.5 overflow-hidden lg:static lg:inset-auto lg:z-auto lg:p-0 lg:flex-1 lg:min-h-0 lg:h-dvh lg:overflow-hidden lg:flex lg:flex-row lg:items-stretch lg:gap-0"
          >
            {/* Column 1: Centered Full-Height Chessboard Stage */}
            <main className="relative w-full flex-1 min-h-0 flex flex-col items-center justify-start lg:min-w-0 lg:h-dvh lg:justify-center lg:px-4 lg:py-3">
          {desktopFocusMode && (
            <button
              type="button"
              onClick={() => setDesktopFocusMode(false)}
              data-testid="exit-focus-mode-pill"
              title={t("shortcuts.focusModeExit")}
              className="hidden lg:inline-flex items-center gap-1.5 fixed top-3 start-3 z-40 px-2.5 py-1.5 rounded-lg bg-[#21201d]/90 hover:bg-[#2b2926] border border-white/10 text-xs font-semibold text-[#A7E16C] shadow-lg backdrop-blur-sm transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>{t("shortcuts.focusModeExit")}</span>
            </button>
          )}
          <div
            data-testid="board-stage"
            style={
              prefs.boardSizePx
                ? ({
                    "--board-stage-w": `${prefs.boardSizePx + 36}px`,
                  } as React.CSSProperties)
                : undefined
            }
            className={`w-full h-full min-h-0 lg:h-auto mx-auto flex flex-col gap-0.5 lg:gap-2 ${
              prefs.boardSizePx
                ? desktopFocusMode
                  ? "lg:w-[var(--board-stage-w)] lg:max-w-[min(calc(100dvh-120px),calc(100vw-404px))] xl:max-w-[min(calc(100dvh-120px),calc(100vw-434px))]"
                  : "lg:w-[var(--board-stage-w)] lg:max-w-[min(calc(100dvh-120px),calc(100vw-592px))] xl:max-w-[min(calc(100dvh-120px),calc(100vw-622px))]"
                : desktopFocusMode
                  ? "lg:w-[min(860px,calc(100dvh-120px),calc(100vw-404px))] xl:w-[min(860px,calc(100dvh-120px),calc(100vw-434px))]"
                  : "lg:w-[min(860px,calc(100dvh-120px),calc(100vw-592px))] xl:w-[min(860px,calc(100dvh-120px),calc(100vw-622px))]"
            }`}
          >
            {/* Slim Mobile Top Strip (Sub-tab switch + Report + Tools) */}
            <div className="lg:hidden h-[28px] shrink-0 flex items-center justify-between gap-1 px-0.5">
              <div
                role="tablist"
                aria-label={t("section.analyze")}
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  onClick={() => setAnalyzeSubTab("board")}
                  className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-[var(--accent-primary)] text-white flex items-center gap-1 whitespace-nowrap"
                >
                  <LayoutGrid className="w-3 h-3 shrink-0" />
                  <span>{t("analyze.sub.board")}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setAnalyzeSubTab("linked")}
                  className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold text-[var(--text-muted)] flex items-center gap-1 whitespace-nowrap"
                >
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span>{t("analyze.sub.linkedGames")}</span>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {review && (
                  <button
                    type="button"
                    onClick={() => setMobileShowReport(true)}
                    data-testid="mobile-open-report-btn"
                    className="h-[26px] px-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)] text-[10.5px] font-semibold text-[#F59E0B] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>{t("review.tab.report")}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileToolsOpen(true)}
                  aria-label={t("mobile.moreTools")}
                  data-testid="mobile-open-tools-btn"
                  className="h-[26px] w-[26px] rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center shrink-0"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {engineError && (
              <div
                role="alert"
                className="w-full shrink-0 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/50 px-3 py-1.5 text-[11px] text-[#FECACA]"
              >
                {engineError}
              </div>
            )}

            {/* Mobile Compact Coach Bubble (Directly Above Chessboard) */}
            <MobileCoachBubble
              analyzedMove={mobileAnalyzedMove}
              review={review}
              currentPly={currentPly}
              isBranchMode={isBranchMode}
              isBranchEvaluating={Boolean(
                activeBranchStep && activeBranchStep.evalStatus === "evaluating"
              )}
              isPlayingFollowUp={isPlayingFollowUp}
              activeBranchStep={activeBranchStep}
              retryState={retryState}
              selectedCoachId={prefs.selectedCoachId}
              coachUseGif={prefs.coachUseGif}
              showCoachAvatar={prefs.showCoachAvatar}
              bottomColor={orientation}
              onUpdateCoachPrefs={updatePrefs}
              onApplyBestMove={handleApplyBestMove}
              onApplyAlternative={handleApplyAlternative}
              onShowFollowUp={handleShowFollowUp}
              onStartRetry={handleStartRetry}
              onOpenReport={() => setMobileShowReport(true)}
              onShareMoveCard={handleShareMoveCard}
            />

            {/* Top Player Bar (Desktop) */}
            <div
              data-testid="top-player-bar"
              className="hidden lg:flex w-full items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PlayerCrest
                  side={topSide}
                  size="sm"
                  avatarUrl={topAvatar}
                  altName={topPlayerName}
                  isWinner={topIsWinner}
                />
                <div className="min-w-0 flex-1">
                  <div className="h-5 flex items-center gap-1.5 min-w-0">
                    <PlayerTitleBadge title={topTitle} />
                    <span className="text-sm leading-5 font-semibold text-white truncate whitespace-nowrap">
                      {topPlayerName}
                    </span>
                    {topPlayerRating && (
                      <span className="font-mono tabular-nums text-xs leading-4 text-[var(--text-muted)] shrink-0 whitespace-nowrap">
                        {topPlayerRating}
                      </span>
                    )}
                  </div>
                  <div
                    data-testid="top-captured-row"
                    className="h-4 min-h-[16px] sm:h-5 sm:min-h-[20px] flex items-center gap-0.5 mt-0.5 overflow-hidden whitespace-nowrap"
                    dir="ltr"
                  >
                    {topCaptured.map((piece, idx) => (
                      <div key={`${piece}-${idx}`} className="w-3.5 h-3.5 shrink-0">
                        <ChessPieceSvg
                          type={piece}
                          color={topSide === "b" ? "w" : "b"}
                          styleKey={prefs.pieceStyle}
                        />
                      </div>
                    ))}
                    {topAdv > 0 && (
                      <span className="font-mono tabular-nums text-[11px] leading-none font-semibold text-[var(--accent-primary)] ml-1 shrink-0 whitespace-nowrap">
                        +{topAdv}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {liveClocks.hasAnyClock && (
                  <PlayerClockBadge
                    side={topSide}
                    seconds={topClockSec}
                    active={activeSideToMove === topSide}
                    testId="top-player-clock"
                  />
                )}
                {review ? (
                  <div
                    title={t("board.accuracy")}
                    className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold shrink-0 whitespace-nowrap ${
                      topSide === "w"
                        ? "bg-[#F3F4F6] text-[#18181B]"
                        : "bg-[#1E1D1B] text-[#F3F4F6] border border-white/15"
                    }`}
                  >
                    {(topSide === "w"
                      ? review.white.accuracy
                      : review.black.accuracy
                    ).toFixed(1)}
                    %
                  </div>
                ) : (
                  <span className="text-xs text-[var(--text-muted)] truncate whitespace-nowrap max-w-[160px] shrink-0">
                    {parsedGame.headers.Event || t("board.defaultEvent")}
                  </span>
                )}
              </div>
            </div>

            {/* Slim Mobile Live Clock Strip (only rendered when PGN contains [%clk]) */}
            {liveClocks.hasAnyClock && (
              <div
                data-testid="mobile-clock-strip"
                className="lg:hidden h-[20px] shrink-0 w-full px-1 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10.5px] font-semibold text-[var(--text-secondary)] truncate max-w-[105px]">
                    {topPlayerName}
                  </span>
                  <PlayerClockBadge
                    side={topSide}
                    seconds={topClockSec}
                    active={activeSideToMove === topSide}
                    compact
                    testId="mobile-top-clock"
                  />
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <PlayerClockBadge
                    side={bottomSide}
                    seconds={bottomClockSec}
                    active={activeSideToMove === bottomSide}
                    compact
                    testId="mobile-bottom-clock"
                  />
                  <span className="text-[10.5px] font-semibold text-[var(--text-secondary)] truncate max-w-[105px]">
                    {bottomPlayerName}
                  </span>
                </div>
              </div>
            )}

            {/* EvalBar + ChessBoard strictly aligned edge-to-edge */}
            <div
              ref={setMobileBoardSlotNode}
              className="relative flex-1 min-h-0 w-full overflow-hidden lg:static lg:overflow-visible lg:flex-none"
            >
              <div className="absolute inset-0 flex items-center justify-center lg:static lg:inset-auto lg:block">
                <div
                  data-testid="board-row"
                  style={
                    mobileBoardSize !== null
                      ? ({
                          "--mobile-board-size": `${mobileBoardSize}px`,
                          "--mobile-board-row-w": `${mobileBoardSize + 17}px`,
                        } as React.CSSProperties)
                      : undefined
                  }
                  className={
                    mobileBoardSize !== null
                      ? "w-[var(--mobile-board-row-w)] h-[var(--mobile-board-size)] lg:!w-full lg:!h-auto flex items-stretch justify-center gap-[3px] lg:gap-2 mx-auto shrink-0"
                      : "w-full max-w-full max-h-full lg:!w-full lg:max-w-none lg:max-h-none flex items-center lg:items-stretch justify-center gap-[3px] lg:gap-2 mx-auto"
                  }
                >
                  <EvalBar
                    evalScore={activeEvalScore}
                    orientation={orientation}
                    isCheckmate={activeBoardStatus.isCheckmate}
                    isDraw={activeBoardStatus.isDraw}
                  />

                  <div
                    className={
                      mobileBoardSize !== null
                        ? "w-[var(--mobile-board-size)] h-[var(--mobile-board-size)] shrink-0 flex items-center justify-center lg:contents"
                        : "flex-1 min-w-0 flex items-center justify-center lg:contents"
                    }
                  >
                    <ChessBoard
                      fen={activeFen}
                      orientation={orientation}
                      themeKey={prefs.boardTheme}
                      pieceStyle={prefs.pieceStyle}
                      lastMove={boardLastMove}
                      moveClassification={currentAnalyzedMove?.classification ?? null}
                      bestMoveArrow={bestMoveArrow}
                      threatArrow={threatArrow}
                      secondaryArrows={secondaryArrows}
                      showCoordinates={prefs.showCoordinates}
                      animationsEnabled={prefs.animationsEnabled}
                      animationKey={
                        activeBranchStep
                          ? activeBranchStep.id
                          : latestFollowUp
                            ? `fu-${followUpStack.length}`
                            : currentPly
                      }
                      gameEndResult={boardEndResult}
                      activeStamp={activeStamp}
                      squareStamps={currentSquareStamps}
                      onToggleSquareStamp={handleToggleSquareStamp}
                      onRemoveSquareStamp={handleRemoveSquareStamp}
                      onBoardResize={handleBoardResize}
                      onBoardResetSize={handleBoardResetSize}
                      onMoveAttempt={handleBoardMoveAttempt}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Inline Horizontal Move Strip */}
            <MobileMoveStrip
              moves={parsedGame.moves}
              review={review}
              currentPly={currentPly}
              isBranchMode={isBranchMode}
              onSelectPly={handleSelectPlyFromPanel}
            />

            {/* Mobile Compact Pinned Action Bar */}
            <MobileReviewActionBar
              review={review}
              analyzedMove={mobileAnalyzedMove}
              isAnalyzing={isAnalyzing}
              analysisProgress={analysisProgress}
              canStepPrev={currentPly > 0 || isBranchMode}
              canStepNext={canStepNext}
              isBranchMode={isBranchMode}
              isPlayingFollowUp={isPlayingFollowUp}
              onStepPrev={handleStepPrev}
              onStepNext={handleStepNext}
              onStartAnalysis={() => handleLoadAndAnalyze(parsedGame.pgn, true)}
              onCancelAnalysis={handleCancelAnalysis}
              onFlipBoard={handleToggleOrientation}
              onApplyBest={() => {
                if (mobileAnalyzedMove?.bestMoveUci) {
                  handleApplyAlternative(mobileAnalyzedMove);
                }
              }}
              onShowLine={() => {
                if (mobileAnalyzedMove?.pvUci?.length) {
                  handleShowFollowUp(mobileAnalyzedMove);
                }
              }}
              onRetry={() => {
                if (mobileAnalyzedMove) {
                  handleStartRetry(mobileAnalyzedMove);
                }
              }}
              onOpenReport={() => setMobileShowReport(true)}
              onExitBranch={handleExitBranch}
            />

            {/* Bottom Player Bar (Desktop) */}
            <div
              data-testid="bottom-player-bar"
              className="hidden lg:flex w-full items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PlayerCrest
                  side={bottomSide}
                  size="sm"
                  avatarUrl={bottomAvatar}
                  altName={bottomPlayerName}
                  isWinner={bottomIsWinner}
                />
                <div className="min-w-0 flex-1">
                  <div className="h-5 flex items-center gap-1.5 min-w-0">
                    <PlayerTitleBadge title={bottomTitle} />
                    <span className="text-sm leading-5 font-semibold text-white truncate whitespace-nowrap">
                      {bottomPlayerName}
                    </span>
                    {bottomPlayerRating && (
                      <span className="font-mono tabular-nums text-xs leading-4 text-[var(--text-muted)] shrink-0 whitespace-nowrap">
                        {bottomPlayerRating}
                      </span>
                    )}
                  </div>
                  <div
                    data-testid="bottom-captured-row"
                    className="h-4 min-h-[16px] sm:h-5 sm:min-h-[20px] flex items-center gap-0.5 mt-0.5 overflow-hidden whitespace-nowrap"
                    dir="ltr"
                  >
                    {bottomCaptured.map((piece, idx) => (
                      <div key={`${piece}-${idx}`} className="w-3.5 h-3.5 shrink-0">
                        <ChessPieceSvg
                          type={piece}
                          color={bottomSide === "w" ? "b" : "w"}
                          styleKey={prefs.pieceStyle}
                        />
                      </div>
                    ))}
                    {bottomAdv > 0 && (
                      <span className="font-mono tabular-nums text-[11px] leading-none font-semibold text-[var(--accent-primary)] ml-1 shrink-0 whitespace-nowrap">
                        +{bottomAdv}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {liveClocks.hasAnyClock && (
                  <PlayerClockBadge
                    side={bottomSide}
                    seconds={bottomClockSec}
                    active={activeSideToMove === bottomSide}
                    testId="bottom-player-clock"
                  />
                )}
                <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] whitespace-nowrap">
                  {parsedGame.result}
                </span>
                {review && (
                  <div
                    title={t("board.accuracy")}
                    className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold shrink-0 whitespace-nowrap ${
                      bottomSide === "w"
                        ? "bg-[#F3F4F6] text-[#18181B]"
                        : "bg-[#1E1D1B] text-[#F3F4F6] border border-white/15"
                    }`}
                  >
                    {(bottomSide === "w"
                      ? review.white.accuracy
                      : review.black.accuracy
                    ).toFixed(1)}
                    %
                  </div>
                )}
              </div>
            </div>

          </div>
        </main>

        {/* Column 2: Sleek Full-Height Review Side Panel (Desktop) */}
        <div className="hidden lg:flex shrink-0 h-dvh">
          <ReviewPanel
            moves={parsedGame.moves}
            review={review}
            currentPly={currentPly}
            activeFen={activeFen}
            isAnalyzing={isAnalyzing}
            analysisProgress={analysisProgress}
            freeLines={freeLines}
            isBranchMode={isBranchMode}
            canUndoBranch={isBranchMode}
            canStepNext={canStepNext}
            isAutoPlaying={isAutoPlaying}
            showBestMoveArrow={prefs.showBestMoveArrow}
            paletteOpen={paletteOpen}
            activeStamp={activeStamp}
            squareStampsCount={Object.keys(currentSquareStamps).length}
            isPlayingFollowUp={isPlayingFollowUp}
            variations={variations}
            activeVariationId={activeVariationId}
            activeVariationStepIdx={activeVariationStepIdx}
            activeBranchStep={activeBranchStep}
            retryState={retryState}
            headers={parsedGame.headers}
            result={parsedGame.result}
            detectedOpening={detectedOpening}
            whiteAvatar={whiteAvatar}
            blackAvatar={blackAvatar}
            whiteTitle={whiteTitle}
            blackTitle={blackTitle}
            baseSeconds={parsedGame.baseSeconds}
            onSelectPly={handleSelectPlyFromPanel}
            onStepFirst={handleStepFirst}
            onStepPrev={handleStepPrev}
            onToggleAutoPlay={handleToggleAutoPlay}
            onStepNext={handleStepNext}
            onStepLast={handleStepLast}
            onStartAnalysis={() => handleLoadAndAnalyze(parsedGame.pgn, true)}
            onReanalyze={() =>
              handleLoadAndAnalyze(parsedGame.pgn, true, undefined, true)
            }
            onFlipBoard={handleToggleOrientation}
            onToggleBestMoveArrow={() =>
              updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow })
            }
            onTogglePalette={() => {
              setPaletteOpen((prev) => {
                if (prev) setActiveStamp(null);
                return !prev;
              });
            }}
            onSelectStamp={setActiveStamp}
            onClearAllStamps={handleClearAllStamps}
            onClosePalette={() => {
              setPaletteOpen(false);
              setActiveStamp(null);
            }}
            onCancelAnalysis={handleCancelAnalysis}
            onApplyBestMove={handleApplyBestMove}
            onApplyAlternative={handleApplyAlternative}
            onShowFollowUp={handleShowFollowUp}
            onStartRetry={handleStartRetry}
            onCancelRetry={handleCancelRetry}
            onShareReview={handleShareReview}
            onExportAnnotatedPgn={handleExportAnnotatedPgn}
            onCopyFen={handleCopyFen}
            onUndoBranch={handleUndoBranch}
            onExitBranch={handleExitBranch}
            onSelectVariationStep={handleSelectVariationStep}
            onDeleteVariation={handleDeleteVariation}
            onUpgradeToDeepAnalysis={handleUpgradeToDeepAnalysis}
            isFavorite={Boolean(review?.isFavorite)}
            onToggleFavorite={
              review ? () => handleToggleGameFavorite(review) : undefined
            }
            selectedCoachId={prefs.selectedCoachId}
            coachUseGif={prefs.coachUseGif}
            showCoachAvatar={prefs.showCoachAvatar}
            bottomColor={orientation}
            onUpdateCoachPrefs={updatePrefs}
            onPlayFromHere={handlePlayFromHere}
            onShareMoveCard={handleShareMoveCard}
            desktopFocusMode={desktopFocusMode}
            onToggleFocusMode={handleToggleFocusMode}
          />
        </div>

        {/* Mobile Tools & Explorer Bottom Sheet */}
        <MobileReviewToolsSheet
          open={mobileToolsOpen}
          onOpenChange={setMobileToolsOpen}
          review={review}
          activeFen={activeFen}
          freeLines={freeLines}
          openingInfo={review?.opening ?? detectedOpening ?? null}
          isAnalyzing={isAnalyzing}
          showBestMoveArrow={prefs.showBestMoveArrow}
          isFavorite={Boolean(review?.isFavorite)}
          activeStamp={activeStamp}
          stampCount={Object.keys(currentSquareStamps).length}
          onSelectStamp={setActiveStamp}
          onClearAllStamps={handleClearAllStamps}
          onFlipBoard={handleToggleOrientation}
          onToggleBestArrow={() =>
            updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow })
          }
          onCopyFen={handleCopyFen}
          onExportPgn={handleExportAnnotatedPgn}
          onToggleFavorite={
            review ? () => handleToggleGameFavorite(review) : undefined
          }
          onShareReview={handleShareReview}
          onUpgradeToDeep={handleUpgradeToDeepAnalysis}
          onReanalyze={() =>
            handleLoadAndAnalyze(parsedGame.pgn, true, undefined, true)
          }
          onOpenReport={() => setMobileShowReport(true)}
          onApplyBestMove={handleApplyBestMove}
          onPlayFromHere={handlePlayFromHere}
        />

        {/* Two-step Post-Analysis Mobile Match Summary Report */}
        <MobileMatchReportSheet
          open={mobileShowReport}
          review={review}
          whiteName={
            review?.white.name || parsedGame.headers.White || t("board.white")
          }
          blackName={
            review?.black.name || parsedGame.headers.Black || t("board.black")
          }
          whiteAvatar={whiteAvatar}
          blackAvatar={blackAvatar}
          whiteTitle={whiteTitle}
          blackTitle={blackTitle}
          currentPly={currentPly}
          selectedCoachId={prefs.selectedCoachId}
          coachUseGif={prefs.coachUseGif}
          showCoachAvatar={prefs.showCoachAvatar}
          onClose={() => setMobileShowReport(false)}
          onStartReview={handleMobileStartReviewFromReport}
          onJumpToClassification={handleMobileJumpToClassification}
          onSelectPlyFromChart={handleSelectPlyFromPanel}
          onShareReview={handleShareReview}
          onUpgradeToDeepAnalysis={handleUpgradeToDeepAnalysis}
        />
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Mobile Bottom Navigation Bar (hidden in distraction-free Learn / Puzzle Rush Focus Mode) */}
      {!(
        (activeSection === "learn" && learnDrillFocused) ||
        (activeSection === "puzzles" && puzzleRushFocused)
      ) && (
        <MobileBottomNav
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          t={t}
        />
      )}

      {/* Modal Overlay for Import / History / Settings */}
      {activeModal && activeModal !== "puzzles" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              activeModal === "shortcuts"
                ? "max-w-3xl"
                : activeModal === "settings"
                  ? "max-w-xl"
                  : "max-w-lg"
            } rounded-xl surface-elevated p-5 space-y-4 max-h-[85vh] overflow-y-auto`}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                {activeModal === "import" && (
                  <>
                    <Import className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("import.modalTitle")}</span>
                  </>
                )}
                {activeModal === "history" && (
                  <>
                    <History className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("history.title")}</span>
                  </>
                )}
                {activeModal === "settings" && (
                  <>
                    <Settings className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("settings.title")}</span>
                  </>
                )}
                {activeModal === "shortcuts" && (
                  <>
                    <Keyboard className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("shortcuts.title")}</span>
                  </>
                )}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("board.close")}
                className="p-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === "import" && (
              <ImportPanel
                pgnInput={pgnInput}
                onPgnInputChange={setPgnInput}
                onLoadAndAnalyze={handleLoadAndAnalyze}
                isAnalyzing={isAnalyzing}
                analysisMode={prefs.analysisMode}
                onAnalysisModeChange={handleAnalysisModeChange}
              />
            )}

            {activeModal === "history" && (
              <React.Suspense
                fallback={<SectionLoadingFallback testId="history-loading-fallback" />}
              >
                <LazyHistoryModal
                  language={language}
                  isSignedIn={Boolean(user)}
                  cloudLoading={cloudLoading}
                  puzzlesCount={puzzles.length}
                  history={history}
                  filteredHistory={filteredHistory}
                  historyFilter={historyFilter}
                  historySearch={historySearch}
                  historyCounts={historyCounts}
                  onFilterChange={setHistoryFilter}
                  onSearchChange={setHistorySearch}
                  onOpenPuzzles={() => setActiveModal("puzzles")}
                  onSignIn={() => void signInWithGoogle()}
                  onOpenGame={(item) => {
                    try {
                      const loadedGame = parsePgnGame(
                        item.pgn,
                        languageRef.current
                      );
                      setGameSourceHint("pgn");
                      setPlayerProfiles({
                        w: {
                          avatarUrl: item.white.avatarUrl ?? null,
                          title: item.white.title ?? null,
                        },
                        b: {
                          avatarUrl: item.black.avatarUrl ?? null,
                          title: item.black.title ?? null,
                        },
                      });
                      abortAllBranchEvaluations();
                      setParsedGame(loadedGame);
                      setReview(item);
                      setPgnInput(item.pgn);
                      setCurrentPly(0);
                      setFollowUpStack([]);
                      setVariations([]);
                      setActiveVariationId(null);
                      setActiveVariationStepIdx(-1);
                      setRetryState(null);
                      setActiveModal(null);
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : t("history.openError")
                      );
                    }
                  }}
                  onToggleFavorite={handleToggleGameFavorite}
                  onDeleteGame={(item) => {
                    setHistory(deleteReviewFromHistory(item.id));
                    if (user) {
                      void deleteCloudGame(user.uid, {
                        id: item.id,
                        pgn: item.pgn,
                      }).catch(() => {});
                    }
                  }}
                />
              </React.Suspense>
            )}

            {/* Personal Puzzle Bank uses dedicated PuzzleTrainerModal */}

            {activeModal === "settings" && (
              <SettingsModal
                prefs={prefs}
                language={language}
                isSignedIn={Boolean(user)}
                savedGeminiKeyPreview={savedGeminiKeyPreview}
                onUpdatePrefs={updatePrefs}
                onAnalysisModeChange={handleAnalysisModeChange}
                onBoardResetSize={handleBoardResetSize}
                onSaveGeminiKey={handleSaveGeminiKey}
                onClearGeminiKey={handleClearGeminiKey}
              />
            )}

            {activeModal === "shortcuts" && <ShortcutsModal />}
          </div>
        </div>
      )}

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        language={language}
        soundEnabled={prefs.soundEnabled}
        boardTheme={prefs.boardTheme}
        recentGames={history}
        onSelectSection={setActiveSection}
        onOpenOpeningCourse={(courseId) => {
          setLearnPreferredCourseId(courseId);
          setLearnFocusWeakest(false);
          setLearnPreferredTrigger((n) => n + 1);
          setActiveSection("learn");
        }}
        onLoadRecentGame={(item) => {
          try {
            const loadedGame = parsePgnGame(item.pgn, languageRef.current);
            setGameSourceHint("pgn");
            setPlayerProfiles({
              w: {
                avatarUrl: item.white.avatarUrl ?? null,
                title: item.white.title ?? null,
              },
              b: {
                avatarUrl: item.black.avatarUrl ?? null,
                title: item.black.title ?? null,
              },
            });
            abortAllBranchEvaluations();
            setParsedGame(loadedGame);
            setReview(item);
            setPgnInput(item.pgn);
            setCurrentPly(0);
            setFollowUpStack([]);
            setVariations([]);
            setActiveVariationId(null);
            setActiveVariationStepIdx(-1);
            setRetryState(null);
            setActiveSection("analyze");
            setAnalyzeSubTab("board");
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : t("history.openError")
            );
          }
        }}
        onOpenImport={() => setActiveModal("import")}
        onOpenHistory={() => setActiveModal("history")}
        onOpenSettings={() => setActiveModal("settings")}
        onOpenShortcuts={() => setActiveModal("shortcuts")}
        onChangeLanguage={(code) => updatePrefs({ language: code })}
        onChangeBoardTheme={(theme) => updatePrefs({ boardTheme: theme })}
        onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
        t={t}
      />

      <PuzzleTrainerModal
        open={activeModal === "puzzles"}
        puzzles={puzzles}
        themeKey={prefs.boardTheme}
        pieceStyle={prefs.pieceStyle}
        soundPack={prefs.soundPack}
        soundEnabled={prefs.soundEnabled}
        animationsEnabled={prefs.animationsEnabled}
        showCoordinates={prefs.showCoordinates}
        isSignedIn={Boolean(user)}
        onClose={() => setActiveModal(null)}
        onUpdatePuzzle={handleUpdatePuzzle}
        onDeletePuzzle={handleDeletePuzzle}
      />

      {botLaunch && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center">
              <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-[#A7E16C] animate-spin" />
            </div>
          }
        >
          <LazyPlayVsBotModal
            open={true}
            startFen={botLaunch.startFen ?? STANDARD_START_FEN}
            defaultSide={botLaunch.defaultSide ?? "current"}
            title={botLaunch.title}
            eco={botLaunch.eco}
            themeKey={prefs.boardTheme}
            pieceStyle={prefs.pieceStyle}
            soundPack={prefs.soundPack}
            soundEnabled={prefs.soundEnabled}
            animationsEnabled={prefs.animationsEnabled}
            showCoordinates={prefs.showCoordinates}
            selectedCoachId={prefs.selectedCoachId}
            coachUseGif={prefs.coachUseGif}
            premovesEnabled={prefs.premovesEnabled}
            onTogglePremoves={(enabled) => updatePrefs({ premovesEnabled: enabled })}
            onClose={() => setBotLaunch(null)}
            onReviewPlayedGame={handleReviewBotGame}
          />
        </React.Suspense>
      )}

      <ShareCardModal
        open={moveSharePayload !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setMoveSharePayload(null);
        }}
        payload={moveSharePayload}
      />
    </div>
  );
}
