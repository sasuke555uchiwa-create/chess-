import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FlipVertical2,
  Globe,
  History,
  Import,
  LayoutGrid,
  Link2,
  LogIn,
  LogOut,
  Navigation,
  Pause,
  Play,
  Puzzle,
  RotateCcw,
  Search,
  Settings,
  SmilePlus,
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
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
  PlayerProfileInfo,
  TacticalPuzzle,
} from "@shared/chess";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getCachedAnalysis, saveCachedAnalysis } from "@/lib/analysisCache";
import {
  analyzeGameWithStockfish,
  computeMaterialSummary,
  evaluateBranchMoveWithEngine,
  getSharedStockfishEngine,
  StockfishWorkerEngine,
  type EngineLine,
  type PositionEvalResult,
} from "@/lib/chessEngine";
import {
  loadLocalCoachChat,
  loadLocalCoachProfile,
  saveLocalCoachChat,
  saveLocalCoachProfile,
} from "@/lib/bulkGameProfiler";
import {
  deleteCloudGame,
  deleteCloudPuzzle,
  fetchCloudCoachChat,
  fetchCloudCoachProfile,
  fetchCloudGames,
  fetchCloudLearningProgress,
  fetchCloudPreferences,
  fetchCloudPuzzles,
  filterAndSearchHistoryGames,
  mergeLearningProgressMaps,
  mergeLocalAndCloudGames,
  normalizeGameDocId,
  saveCloudCoachChat,
  saveCloudCoachProfile,
  saveCloudGame,
  saveCloudLearningProgress,
  saveCloudPreferences,
  saveCloudPuzzles,
  updateCloudGameFavorite,
  updateCloudPuzzleProgress,
  type HistoryFilterTab,
} from "@/lib/cloudSync";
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
} from "@/lib/openingCourses";
import { nanoid } from "nanoid";
import {
  getPieceStyleLabel,
  getSoundPackLabel,
  getThemeLabel,
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
} from "@/lib/i18n";
import { detectOpening, getLocalizedOpeningName } from "@/lib/openingBook";
import {
  exportAnnotatedPgn,
  parsePgnGame,
  SAMPLE_TRAINING_PGN,
  type ParsedGame,
} from "@/lib/pgnUtils";
import {
  BOARD_THEMES,
  clampBoardSizePx,
  deleteReviewFromHistory,
  loadPreferences,
  loadSavedReviews,
  MAX_BOARD_SIZE_PX,
  MIN_BOARD_SIZE_PX,
  PIECE_STYLES,
  playChessSound,
  sanitizeUserPreferences,
  savePreferences,
  saveReviewToHistory,
  SOUND_PACKS,
  toggleReviewFavoriteInHistory,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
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
import { AiCoachView } from "@/components/AiCoachView";
import {
  BoardAnnotationPalette,
  type BoardStampId,
} from "@/components/BoardAnnotationPalette";
import { ChessBoard } from "@/components/ChessBoard";
import { ChessPieceSvg } from "@/components/ChessPieces";
import { EvalBar } from "@/components/EvalBar";
import { ImportPanel, type LoadedGameMeta } from "@/components/ImportPanel";
import { LinkedGamesView } from "@/components/LinkedGamesView";
import { LotusLearnView } from "@/components/learn/LotusLearnView";
import { MirqabLogo } from "@/components/MirqabLogo";
import { PlayerCrest, PlayerTitleBadge } from "@/components/PlayerCrest";
import { PuzzleTrainerModal } from "@/components/PuzzleTrainerModal";
import { ReviewPanel, type RetryState } from "@/components/ReviewPanel";

type ActiveModal = "import" | "history" | "settings" | "puzzles" | null;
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [pgnInput, setPgnInput] = useState("");

  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadPreferences());
  const [history, setHistory] = useState<GameReviewResult[]>(() =>
    loadSavedReviews()
  );
  const [puzzles, setPuzzles] = useState<TacticalPuzzle[]>(() =>
    loadLocalPuzzles()
  );
  const [learningProgress, setLearningProgress] = useState<
    Record<string, LearningCourseProgress>
  >(() => loadAllLearningProgress());
  const [coachProfile, setCoachProfile] = useState<CoachPlayerProfile | null>(
    () => loadLocalCoachProfile()
  );
  const [coachChat, setCoachChat] = useState<CoachChatSession>(() =>
    loadLocalCoachChat()
  );
  const [linkedGames, setLinkedGames] = useState<ExternalLinkedGame[]>(() => [
    ...loadCachedLinkedGames("lichess", loadPreferences().linkedLichessUsername),
    ...loadCachedLinkedGames("chesscom", loadPreferences().linkedChessComUsername),
  ]);
  const [linkedLoading, setLinkedLoading] = useState({
    lichess: false,
    chesscom: false,
  });
  const [linkedErrors, setLinkedErrors] = useState<{
    lichess: string | null;
    chesscom: string | null;
  }>({ lichess: null, chesscom: null });
  const [cloudLoading, setCloudLoading] = useState(false);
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
      setCoachProfile(loadLocalCoachProfile());
      setCoachChat(loadLocalCoachChat());
      return;
    }

    let cancelled = false;
    setCloudLoading(true);

    void Promise.allSettled([
      fetchCloudPreferences(uid),
      fetchCloudGames(uid),
      fetchCloudPuzzles(uid),
      fetchCloudLearningProgress(uid),
      fetchCloudCoachProfile(uid),
      fetchCloudCoachChat(uid),
    ])
      .then(
        ([
          prefsRes,
          gamesRes,
          puzzlesRes,
          learningRes,
          coachProfileRes,
          coachChatRes,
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
            const cloudChat = coachChatRes.value;
            const localChat = loadLocalCoachChat();
            if (cloudChat && localChat.messages.length > 0) {
              const chosen =
                localChat.messages.length > cloudChat.messages.length ||
                (localChat.updatedAt || "") > (cloudChat.updatedAt || "")
                  ? localChat
                  : cloudChat;
              setCoachChat(chosen);
              saveLocalCoachChat(chosen);
              if (chosen === localChat) {
                void saveCloudCoachChat(uid, localChat).catch(() => {});
              }
            } else if (cloudChat) {
              setCoachChat(cloudChat);
              saveLocalCoachChat(cloudChat);
            } else if (localChat.messages.length > 0) {
              setCoachChat(localChat);
              void saveCloudCoachChat(uid, localChat).catch(() => {});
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

    fetch(`/api/reviews/share/${encodeURIComponent(shareId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { review?: GameReviewResult } | null) => {
        if (!data?.review) return;
        const shared = data.review;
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
      })
      .catch(() => {});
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

  const { bestMoveArrow, threatArrow } = useMemo(() => {
    // Hide engine arrows while user is attempting a Retry Challenge!
    if (retryState?.active && retryState.status !== "solved") {
      return { bestMoveArrow: null, threatArrow: null };
    }
    if (!prefs.showBestMoveArrow) {
      return { bestMoveArrow: null, threatArrow: null };
    }

    if (latestFollowUp) {
      const uci = freeLines[0]?.pvUci[0];
      return {
        bestMoveArrow: uci
          ? { from: uci.slice(0, 2), to: uci.slice(2, 4) }
          : null,
        threatArrow: null,
      };
    }

    if (activeBranchStep) {
      if (activeBranchStep.evalStatus !== "ready") {
        return { bestMoveArrow: null, threatArrow: null };
      }
      const analyzed = activeBranchStep.analyzedMove;
      const isImperfectBranch = Boolean(
        analyzed &&
          (analyzed.classification === "inaccuracy" ||
            analyzed.classification === "mistake" ||
            analyzed.classification === "miss" ||
            analyzed.classification === "blunder")
      );
      if (analyzed && isImperfectBranch) {
        const bestUci = analyzed.bestMoveUci;
        const replyUci =
          analyzed.bestReplyUci ?? freeLines[0]?.pvUci[0] ?? null;
        const best =
          bestUci && bestUci.length >= 4
            ? { from: bestUci.slice(0, 2), to: bestUci.slice(2, 4) }
            : null;
        const threat =
          replyUci &&
          replyUci.length >= 4 &&
          (!best ||
            best.from !== replyUci.slice(0, 2) ||
            best.to !== replyUci.slice(2, 4))
            ? { from: replyUci.slice(0, 2), to: replyUci.slice(2, 4) }
            : null;
        return { bestMoveArrow: best, threatArrow: threat };
      }
      const nextReplyUci =
        analyzed?.bestReplyUci ?? freeLines[0]?.pvUci[0] ?? null;
      return {
        bestMoveArrow:
          nextReplyUci && nextReplyUci.length >= 4
            ? { from: nextReplyUci.slice(0, 2), to: nextReplyUci.slice(2, 4) }
            : null,
        threatArrow: null,
      };
    }

    const isImperfect = Boolean(
      currentAnalyzedMove &&
        (currentAnalyzedMove.classification === "inaccuracy" ||
          currentAnalyzedMove.classification === "mistake" ||
          currentAnalyzedMove.classification === "miss" ||
          currentAnalyzedMove.classification === "blunder")
    );

    if (currentAnalyzedMove && isImperfect) {
      const bestUci = currentAnalyzedMove.bestMoveUci;
      const replyUci =
        currentAnalyzedMove.bestReplyUci ?? freeLines[0]?.pvUci[0] ?? null;

      const best =
        bestUci && bestUci.length >= 4
          ? { from: bestUci.slice(0, 2), to: bestUci.slice(2, 4) }
          : null;
      const threat =
        replyUci &&
        replyUci.length >= 4 &&
        (!best ||
          best.from !== replyUci.slice(0, 2) ||
          best.to !== replyUci.slice(2, 4))
          ? { from: replyUci.slice(0, 2), to: replyUci.slice(2, 4) }
          : null;

      return { bestMoveArrow: best, threatArrow: threat };
    }

    const nextBestUci =
      currentAnalyzedMove?.bestReplyUci ?? freeLines[0]?.pvUci[0] ?? null;
    return {
      bestMoveArrow:
        nextBestUci && nextBestUci.length >= 4
          ? { from: nextBestUci.slice(0, 2), to: nextBestUci.slice(2, 4) }
          : null,
      threatArrow: null,
    };
  }, [
    retryState,
    prefs.showBestMoveArrow,
    latestFollowUp,
    activeBranchStep,
    freeLines,
    currentAnalyzedMove,
  ]);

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
    if (activeBranchStep && activeBranchStep.evalStatus === "evaluating") {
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
    activeBranchStep?.id,
    activeBranchStep?.evalStatus,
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
      setCurrentPly(0);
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
    setCoachChat(session);
    saveLocalCoachChat(session);
    const uid = userRef.current?.uid;
    if (uid) {
      void saveCloudCoachChat(uid, session).catch(() => {});
    }
  }, []);

  const handleAnalyzeSampleGame = useCallback(
    (game: CoachSampleGame) => {
      setActiveSection("analyze");
      setAnalyzeSubTab("board");
      setOrientation(game.userColor);
      setPgnInput(game.pgn);
      void handleLoadAndAnalyze(game.pgn, true, {
        source: game.platform,
      });
    },
    [handleLoadAndAnalyze]
  );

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (accountMenuOpen) {
          e.preventDefault();
          setAccountMenuOpen(false);
          return;
        }
        if (activeModal) {
          e.preventDefault();
          setActiveModal(null);
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleStepNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleStepPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        setIsAutoPlaying(false);
        navigateToPly(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setIsAutoPlaying(false);
        navigateToPly(parsedGame.moves.length);
      } else if (e.key === " ") {
        e.preventDefault();
        const uci =
          bestMoveArrow && `${bestMoveArrow.from}${bestMoveArrow.to}`;
        if (uci) handleApplyBestMove(uci);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    accountMenuOpen,
    activeModal,
    bestMoveArrow,
    handleApplyBestMove,
    handleStepNext,
    handleStepPrev,
    navigateToPly,
    parsedGame.moves.length,
  ]);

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

  const handleShareReview = useCallback(async () => {
    if (!review) return;
    try {
      const res = await fetch("/api/reviews/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review }),
      });
      const data = (await res.json()) as { shareId?: string };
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
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col">
      {/* Slim Top Navbar */}
      <header className="h-12 sm:h-14 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] sticky top-0 z-30 shrink-0">
        <div className="max-w-[1360px] mx-auto w-full h-full px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Logo Start + Desktop Unified Nav */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveSection("analyze");
                setAnalyzeSubTab("board");
              }}
              className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-start"
            >
              <MirqabLogo className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
              <h1 className="text-xs sm:text-base font-bold text-white whitespace-nowrap">
                <span className="sm:hidden">{t("nav.shortName")}</span>
                <span className="hidden sm:inline">{t("app.name")}</span>
              </h1>
            </button>

            <nav
              aria-label={t("app.name")}
              className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]"
            >
              {(
                [
                  {
                    id: "analyze" as const,
                    label: t("section.analyze"),
                    icon: Sparkles,
                  },
                  {
                    id: "learn" as const,
                    label: t("section.learn"),
                    icon: BookOpen,
                  },
                  {
                    id: "puzzles" as const,
                    label: t("section.puzzles"),
                    icon: Puzzle,
                    badge: puzzles.length > 0 ? puzzles.length : undefined,
                  },
                  {
                    id: "coach" as const,
                    label: t("section.coach"),
                    icon: Bot,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    aria-current={active ? "page" : undefined}
                    data-testid={`nav-section-${item.id}`}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                        : "text-[var(--text-muted)] hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {"badge" in item && item.badge !== undefined && (
                      <span
                        className={`font-mono tabular-nums text-[10px] ${
                          active ? "text-white/90" : "text-[#A7E16C]"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {engineReady && (
              <span
                data-testid="engine-ready-badge"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#81B64C]" />
                <span>{t("engine.ready")}</span>
              </span>
            )}
          </div>

          {/* Action Buttons + Language Switcher */}
          <nav className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal("import")}
              aria-label={t("nav.import")}
              data-testid="navbar-import-button"
              className="btn-chess-primary px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Import className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t("nav.import")}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("puzzles")}
              aria-label={t("nav.puzzles")}
              title={t("puzzles.title")}
              data-testid="navbar-puzzles-button"
              className="md:hidden btn-chess-secondary px-2 py-1.5 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Puzzle className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              {puzzles.length > 0 && (
                <span className="font-mono tabular-nums text-[10px] text-[#A7E16C]">
                  {puzzles.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("history")}
              aria-label={t("nav.history")}
              title={t("nav.history")}
              data-testid="navbar-history-button"
              className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden lg:inline">{t("nav.history")}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("settings")}
              aria-label={t("nav.settings")}
              title={t("nav.settings")}
              data-testid="navbar-settings-button"
              className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden lg:inline">{t("nav.settings")}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePrefs({ soundEnabled: !prefs.soundEnabled })
              }
              title={prefs.soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
              aria-label={prefs.soundEnabled ? t("nav.muteSound") : t("nav.enableSound")}
              className="hidden sm:inline-flex btn-chess-secondary p-1.5 sm:p-2 text-[var(--accent-primary)] shrink-0"
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>

            {/* Compact EN | FR | AR Language Switcher */}
            <div
              role="group"
              aria-label={t("nav.language")}
              dir="ltr"
              data-testid="navbar-language-switcher"
              className="inline-flex items-center rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] p-0.5 shrink-0"
            >
              {SUPPORTED_LANGUAGES.map((code) => {
                const active = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => updatePrefs({ language: code })}
                    aria-pressed={active}
                    aria-label={LANGUAGE_LABELS[code].native}
                    data-testid={`navbar-lang-${code}`}
                    className={`px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md text-[10px] sm:text-[11px] font-bold tracking-tight transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[#81B64C] text-[#141711] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-white"
                    }`}
                  >
                    {LANGUAGE_LABELS[code].code}
                  </button>
                );
              })}
            </div>

            {!user ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle()}
                data-testid="google-signin-button"
                aria-label={t("nav.signIn")}
                className="btn-chess-secondary px-2 py-1.5 sm:px-3 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                <span className="hidden sm:inline">{t("nav.signIn")}</span>
              </button>
            ) : (
              <div ref={accountMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  data-testid="user-menu-button"
                  className="btn-chess-secondary px-1.5 py-1 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || t("nav.defaultUser")}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover border border-white/20 shrink-0"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[#81B64C]/25 text-[#A7E16C] flex items-center justify-center shrink-0">
                      <UserIcon className="w-3 h-3" />
                    </span>
                  )}
                  <span className="hidden sm:inline truncate max-w-[120px] text-white">
                    {user.displayName || t("nav.accountFallback")}
                  </span>
                  <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute end-0 mt-2 w-56 rounded-xl bg-[var(--surface-1)] border border-[var(--border-strong)] shadow-2xl p-1.5 z-50 space-y-1"
                  >
                    <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] text-start">
                      <div className="text-xs font-bold text-white truncate">
                        {user.displayName || t("nav.defaultUser")}
                      </div>
                      {user.email && (
                        <div
                          dir="ltr"
                          className="text-[11px] text-[var(--text-muted)] truncate text-start"
                        >
                          {user.email}
                        </div>
                      )}
                      <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#81B64C]">
                        <Cloud className="w-3 h-3" />
                        <span>{t("nav.cloudSyncActive")}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setActiveModal("history");
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start"
                    >
                      <History className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      <span>{t("nav.myGames")}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setActiveSection("analyze");
                        setAnalyzeSubTab("linked");
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 text-start"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      <span>{t("analyze.sub.linkedGames")}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setActiveSection("puzzles");
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center justify-between gap-2 text-start"
                    >
                      <span className="flex items-center gap-2">
                        <Puzzle className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                        <span>{t("puzzles.title")}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] font-mono tabular-nums text-[10px] text-[#A7E16C]">
                        {puzzles.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signOut();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs text-[#FCA5A5] hover:bg-[#EF4444]/15 flex items-center gap-2 text-start"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" />
                      <span>{t("nav.signOut")}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content Container (padded for Mobile Bottom Nav) */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 pb-16 md:pb-4 space-y-3">
        {activeSection === "analyze" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label={t("section.analyze")}
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={analyzeSubTab === "board"}
                data-testid="analyze-subtab-board"
                onClick={() => setAnalyzeSubTab("board")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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

        {activeSection === "analyze" && analyzeSubTab === "linked" ? (
          <LinkedGamesView
            linkedLichessUsername={prefs.linkedLichessUsername}
            linkedChessComUsername={prefs.linkedChessComUsername}
            games={linkedGames}
            loadingPlatforms={linkedLoading}
            platformErrors={linkedErrors}
            onSaveUsernames={handleSaveLinkedUsernames}
            onRefreshAll={handleRefreshLinkedGames}
            onAnalyzeGame={handleAnalyzeExternalGame}
          />
        ) : activeSection === "learn" ? (
          <LotusLearnView
            linkedGames={linkedGames}
            progressMap={learningProgress}
            themeKey={prefs.boardTheme}
            pieceStyle={prefs.pieceStyle}
            soundPack={prefs.soundPack}
            soundEnabled={prefs.soundEnabled}
            animationsEnabled={prefs.animationsEnabled}
            showCoordinates={prefs.showCoordinates}
            onRecordDrillResult={handleRecordDrillResult}
            onGoToLinkedAccounts={() => {
              setActiveSection("analyze");
              setAnalyzeSubTab("linked");
            }}
          />
        ) : activeSection === "puzzles" ? (
          <PuzzleTrainerModal
            open={true}
            embedded={true}
            puzzles={puzzles}
            themeKey={prefs.boardTheme}
            pieceStyle={prefs.pieceStyle}
            soundPack={prefs.soundPack}
            soundEnabled={prefs.soundEnabled}
            animationsEnabled={prefs.animationsEnabled}
            showCoordinates={prefs.showCoordinates}
            isSignedIn={Boolean(user)}
            onClose={() => setActiveSection("analyze")}
            onUpdatePuzzle={handleUpdatePuzzle}
            onDeletePuzzle={handleDeletePuzzle}
          />
        ) : activeSection === "coach" ? (
          <AiCoachView
            linkedLichessUsername={prefs.linkedLichessUsername ?? null}
            linkedChessComUsername={prefs.linkedChessComUsername ?? null}
            coachProfile={coachProfile}
            coachChat={coachChat}
            onSaveLinkedUsernames={handleSaveLinkedUsernames}
            onProfileReady={handleCoachProfileReady}
            onChatUpdate={handleCoachChatUpdate}
            onAnalyzeSampleGame={handleAnalyzeSampleGame}
            onOpenLearn={() => setActiveSection("learn")}
          />
        ) : (
          <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,auto)_minmax(360px,1fr)] gap-5 items-start">
            {/* Column 1: Board Stage */}
            <main className="w-full flex flex-col items-center justify-start">
          <div
            data-testid="board-stage"
            style={
              prefs.boardSizePx
                ? ({
                    "--board-stage-w": `${prefs.boardSizePx + 36}px`,
                  } as React.CSSProperties)
                : undefined
            }
            className={`w-full mx-auto flex flex-col gap-2 ${
              prefs.boardSizePx
                ? "lg:w-[var(--board-stage-w)] lg:max-w-[calc(100vw-410px)]"
                : "lg:w-[min(856px,calc(100vh-250px))] lg:max-w-[calc(100vw-410px)]"
            }`}
          >
            {engineError && (
              <div
                role="alert"
                className="w-full rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/50 px-3.5 py-2.5 text-xs text-[#FECACA]"
              >
                {engineError}
              </div>
            )}

            {/* Top Player Bar */}
            <div
              data-testid="top-player-bar"
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PlayerCrest
                  side={topSide}
                  size="sm"
                  avatarUrl={topAvatar}
                  altName={topPlayerName}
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
                    className="h-5 min-h-[20px] flex items-center gap-0.5 mt-0.5 overflow-hidden whitespace-nowrap"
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

            {/* EvalBar + ChessBoard strictly aligned edge-to-edge */}
            <div data-testid="board-row" className="w-full flex items-stretch gap-2">
              <EvalBar
                evalScore={activeEvalScore}
                orientation={orientation}
                isCheckmate={activeBoardStatus.isCheckmate}
                isDraw={activeBoardStatus.isDraw}
              />

              <ChessBoard
                fen={activeFen}
                orientation={orientation}
                themeKey={prefs.boardTheme}
                pieceStyle={prefs.pieceStyle}
                lastMove={boardLastMove}
                moveClassification={currentAnalyzedMove?.classification ?? null}
                bestMoveArrow={bestMoveArrow}
                threatArrow={threatArrow}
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

            {/* Bottom Player Bar */}
            <div
              data-testid="bottom-player-bar"
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PlayerCrest
                  side={bottomSide}
                  size="sm"
                  avatarUrl={bottomAvatar}
                  altName={bottomPlayerName}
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
                    className="h-5 min-h-[20px] flex items-center gap-0.5 mt-0.5 overflow-hidden whitespace-nowrap"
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

            {/* Unified Tactile Chess.com Bottom Control Bar */}
            <div className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-2 space-y-2">
              <div className="grid grid-cols-5 gap-1.5 w-full" dir="ltr">
                <button
                  type="button"
                  onClick={handleStepFirst}
                  disabled={currentPly === 0 && !isBranchMode}
                  title={`${t("board.start")} (Home)`}
                  aria-label={t("board.start")}
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleStepPrev}
                  disabled={currentPly === 0 && !isBranchMode}
                  title={`${t("board.prev")} (ArrowLeft)`}
                  aria-label={t("board.prev")}
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleAutoPlay}
                  title={isAutoPlaying ? t("board.pause") : t("board.play")}
                  aria-label={isAutoPlaying ? t("board.pause") : t("board.play")}
                  className={`h-10 flex items-center justify-center ${
                    isAutoPlaying
                      ? "btn-chess-primary"
                      : "btn-chess-secondary text-[var(--accent-primary)]"
                  }`}
                >
                  {isAutoPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStepNext}
                  disabled={!canStepNext}
                  title={`${t("board.next")} (ArrowRight)`}
                  aria-label={t("board.next")}
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleStepLast}
                  disabled={
                    currentPly >= parsedGame.moves.length && !isBranchMode
                  }
                  title={`${t("board.end")} (End)`}
                  aria-label={t("board.end")}
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleOrientation}
                    title={t("board.flip")}
                    className="btn-chess-secondary h-9 px-3 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{t("board.flipShort")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow })
                    }
                    title={t("board.bestArrowTitle")}
                    aria-pressed={prefs.showBestMoveArrow}
                    className={`btn-chess-secondary h-9 px-3 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      prefs.showBestMoveArrow
                        ? "text-[#A7E16C]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <Navigation
                      className={`w-3.5 h-3.5 ${
                        prefs.showBestMoveArrow
                          ? "text-[#81B64C]"
                          : "text-[var(--text-muted)]"
                      }`}
                    />
                    <span>{t("board.bestArrowBtn")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaletteOpen((prev) => {
                        if (prev) setActiveStamp(null);
                        return !prev;
                      });
                    }}
                    aria-expanded={paletteOpen}
                    title={t("anno.title")}
                    className={`btn-chess-secondary h-9 px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      paletteOpen || activeStamp
                        ? "text-[#A7E16C] ring-1 ring-[#81B64C]/60"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <SmilePlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{t("board.annotations")}</span>
                  </button>

                  <span className="px-1.5 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    {currentPly}/{parsedGame.moves.length}
                  </span>
                </div>

                {!review ? (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleLoadAndAnalyze(parsedGame.pgn, true)}
                    className="btn-chess-primary w-full sm:w-auto h-9 px-3.5 disabled:opacity-50 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isAnalyzing
                        ? t("engine.analyzing")
                        : t("analysis.startReview")}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() =>
                      handleLoadAndAnalyze(parsedGame.pgn, true, undefined, true)
                    }
                    className="btn-chess-secondary w-full sm:w-auto h-9 px-3 disabled:opacity-50 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>
                      {isAnalyzing
                        ? t("engine.analyzing")
                        : t("analysis.reanalyze")}
                    </span>
                  </button>
                )}
              </div>

              {paletteOpen && (
                <div className="pt-1">
                  <BoardAnnotationPalette
                    activeStamp={activeStamp}
                    stampCount={Object.keys(currentSquareStamps).length}
                    onSelectStamp={setActiveStamp}
                    onClearAll={handleClearAllStamps}
                    onClose={() => {
                      setPaletteOpen(false);
                      setActiveStamp(null);
                    }}
                  />
                </div>
              )}

              {engineReady && (
                <div className="flex lg:hidden items-center justify-center pt-0.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--surface-2)]/70 border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#81B64C]" />
                    <span>{t("engine.ready")}</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Column 2: Analytical Review Panel (Full Height Matching Board) */}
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
          onSelectPly={handleSelectPlyFromPanel}
          onStepNext={handleStepNext}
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
        />
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label={t("app.name")}
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[var(--surface-1)]/95 backdrop-blur-xs border-t border-[var(--border-subtle)] grid grid-cols-4 px-1"
      >
        {(
          [
            {
              id: "analyze" as const,
              label: t("section.analyze"),
              icon: Sparkles,
            },
            {
              id: "learn" as const,
              label: t("section.learn"),
              icon: BookOpen,
            },
            {
              id: "puzzles" as const,
              label: t("section.puzzles"),
              icon: Puzzle,
            },
            {
              id: "coach" as const,
              label: t("section.coach"),
              icon: Bot,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              aria-current={active ? "page" : undefined}
              data-testid={`mobile-nav-${item.id}`}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "text-[#A7E16C]"
                  : "text-[var(--text-muted)] hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal Overlay for Import / History / Settings */}
      {activeModal && activeModal !== "puzzles" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              activeModal === "settings" ? "max-w-xl" : "max-w-lg"
            } rounded-xl bg-[var(--surface-1)] border border-[var(--border-strong)] p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto`}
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
              <div className="space-y-3" data-testid="history-modal-body">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[var(--text-muted)]">
                    {user ? t("history.cloudSynced") : t("history.localOnly")}
                  </p>
                  <div className="flex items-center gap-3">
                    {puzzles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveModal("puzzles")}
                        data-testid="open-puzzle-bank-button"
                        className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
                      >
                        <Puzzle className="w-3 h-3" />
                        <span>
                          {t("nav.puzzles")} ({puzzles.length})
                        </span>
                      </button>
                    )}
                    {user ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#81B64C]">
                        <Cloud className="w-3 h-3" />
                        <span>
                          {cloudLoading ? t("nav.syncing") : t("nav.synced")}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="text-[11px] font-semibold text-[#81B64C] hover:underline"
                      >
                        {t("nav.signInToSync")}
                      </button>
                    )}
                  </div>
                </div>

                {/* History Filter Tabs & Search Input */}
                <div className="space-y-2">
                  <div
                    role="tablist"
                    aria-label={t("history.filterAria")}
                    className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]"
                  >
                    {(
                      [
                        {
                          key: "all",
                          label: `${t("history.tab.all")} (${historyCounts.all})`,
                        },
                        {
                          key: "favorites",
                          label: `${t("history.tab.favorites")} ★ (${historyCounts.favorites})`,
                        },
                        {
                          key: "deep",
                          label: `${t("history.tab.deep")} (${historyCounts.deep})`,
                        },
                      ] as const
                    ).map((tab) => {
                      const active = historyFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-testid={`history-filter-${tab.key}`}
                          onClick={() => setHistoryFilter(tab.key)}
                          className={`px-2 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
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

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder={t("history.searchPlaceholder")}
                      aria-label={t("history.searchPlaceholder")}
                      data-testid="history-search-input"
                      className="w-full rounded-lg bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none ps-9 pe-8 py-2 text-xs text-white placeholder:text-[var(--text-muted)]"
                    />
                    {historySearch && (
                      <button
                        type="button"
                        onClick={() => setHistorySearch("")}
                        aria-label={t("history.clearSearch")}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {history.length === 0 ? (
                  <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                    {t("history.emptyAll")}
                  </div>
                ) : filteredHistory.length === 0 ? (
                  <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)] space-y-2">
                    <p>{t("history.emptyFiltered")}</p>
                    {(historyFilter !== "all" || historySearch) && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryFilter("all");
                          setHistorySearch("");
                        }}
                        className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        {t("history.showAllGames")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[360px] overflow-y-auto">
                    {filteredHistory.map((item) => {
                      const isDeep =
                        item.analysisMode === "deep" || item.depth >= 16;
                      const openingText = getLocalizedOpeningName(
                        item.opening,
                        language
                      );
                      return (
                        <div
                          key={item.id}
                          data-testid="history-game-card"
                          className="rounded-lg bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] p-2.5 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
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
                            className="text-start flex-1 min-w-0"
                          >
                            <div className="text-xs font-semibold text-white truncate">
                              {item.white.name} × {item.black.name}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[var(--accent-primary)] mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>
                                {item.white.accuracy}% — {item.black.accuracy}% ·{" "}
                                {item.result}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-[var(--text-muted)]"
                              >
                                ·
                              </span>
                              <span
                                className={
                                  isDeep
                                    ? "text-[#A7E16C]"
                                    : "text-[var(--text-muted)]"
                                }
                              >
                                {isDeep
                                  ? t("history.deepLabel", { depth: item.depth })
                                  : t("history.depthBadge", {
                                      depth: item.depth,
                                    })}
                              </span>
                            </div>
                            {openingText && (
                              <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                {openingText}
                              </div>
                            )}
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleGameFavorite(item)}
                              aria-pressed={Boolean(item.isFavorite)}
                              aria-label={`${
                                item.isFavorite
                                  ? t("review.favoriteRemove")
                                  : t("review.favoriteAdd")
                              }: ${item.white.name} vs ${item.black.name}`}
                              title={
                                item.isFavorite
                                  ? t("review.favoriteRemove")
                                  : t("review.favoriteAdd")
                              }
                              data-testid="history-favorite-button"
                              className={`p-1.5 rounded transition-colors ${
                                item.isFavorite
                                  ? "text-[#F7C631] bg-[#F7C631]/15"
                                  : "text-[var(--text-muted)] hover:text-[#F7C631] hover:bg-white/[0.06]"
                              }`}
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  item.isFavorite ? "fill-[#F7C631]" : ""
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setHistory(deleteReviewFromHistory(item.id));
                                if (user) {
                                  void deleteCloudGame(user.uid, {
                                    id: item.id,
                                    pgn: item.pgn,
                                  }).catch(() => {});
                                }
                              }}
                              title={t("history.delete")}
                              aria-label={`${t("history.delete")}: ${item.white.name} vs ${item.black.name}`}
                              className="p-1.5 rounded hover:bg-[#EF4444]/20 text-[var(--text-muted)] hover:text-[#EF4444]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Personal Puzzle Bank uses dedicated PuzzleTrainerModal */}

            {activeModal === "settings" && (
              <div className="space-y-4" data-testid="settings-modal-body">
                {/* Cloud Sync Status Banner */}
                <div className="rounded-lg bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] px-3 py-2 flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                  <Cloud
                    className={`w-3.5 h-3.5 shrink-0 ${
                      user ? "text-[#81B64C]" : "text-[var(--text-muted)]"
                    }`}
                  />
                  <span>
                    {user ? t("settings.syncCloud") : t("settings.syncLocal")}
                  </span>
                </div>

                {/* Language Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{t("settings.language")}</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SUPPORTED_LANGUAGES.map((code) => {
                      const active = language === code;
                      const meta = LANGUAGE_LABELS[code];
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => updatePrefs({ language: code })}
                          aria-pressed={active}
                          data-testid={`settings-lang-${code}`}
                          className={`py-2 px-2.5 rounded-lg text-xs border flex items-center justify-center gap-1.5 transition-colors ${
                            active
                              ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-bold"
                              : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                            {meta.code}
                          </span>
                          <span>{meta.native}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Board Themes with 2x2 Mini Swatch */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {t("settings.boardTheme")}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map(
                      (key) => {
                        const theme = BOARD_THEMES[key];
                        const isSelected = prefs.boardTheme === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => updatePrefs({ boardTheme: key })}
                            aria-pressed={isSelected}
                            className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 border transition-colors ${
                              isSelected
                                ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-semibold"
                                : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                            }`}
                          >
                            <span
                              className="w-7 h-7 rounded overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border-2 shadow-sm"
                              style={{ borderColor: theme.frame }}
                              aria-hidden="true"
                            >
                              <span style={{ backgroundColor: theme.light }} />
                              <span style={{ backgroundColor: theme.dark }} />
                              <span style={{ backgroundColor: theme.dark }} />
                              <span style={{ backgroundColor: theme.light }} />
                            </span>
                            <span className="truncate">
                              {getThemeLabel(key, language)}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Piece Styles with White King + Black Knight Live Preview */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {t("settings.pieceStyle")}
                  </label>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {(Object.keys(PIECE_STYLES) as PieceStyleKey[]).map(
                      (key) => {
                        const isSelected = prefs.pieceStyle === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => updatePrefs({ pieceStyle: key })}
                            aria-pressed={isSelected}
                            className={`w-[calc(50%-3px)] sm:w-[calc(25%-5px)] py-1.5 px-2 rounded-lg text-[11px] border flex flex-col items-center justify-center gap-1 transition-colors ${
                              isSelected
                                ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-bold"
                                : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                            }`}
                          >
                            <div
                              className="flex items-center justify-center gap-1 rounded px-1.5 py-0.5"
                              style={{
                                backgroundColor:
                                  BOARD_THEMES[prefs.boardTheme].dark,
                              }}
                              aria-hidden="true"
                            >
                              <div className="w-6 h-6">
                                <ChessPieceSvg
                                  type="k"
                                  color="w"
                                  styleKey={key}
                                />
                              </div>
                              <div className="w-6 h-6">
                                <ChessPieceSvg
                                  type="n"
                                  color="b"
                                  styleKey={key}
                                />
                              </div>
                            </div>
                            <span className="truncate max-w-full whitespace-nowrap">
                              {getPieceStyleLabel(key, language)}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Sound Packs + Preview Button */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t("settings.soundPack")}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        playChessSound("move", prefs.soundPack);
                        window.setTimeout(() => {
                          playChessSound("capture", prefs.soundPack);
                        }, 180);
                      }}
                      className="px-2.5 py-1 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t("settings.testSound")}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(SOUND_PACKS) as SoundPackKey[]).map((key) => {
                      const isSelected = prefs.soundPack === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updatePrefs({ soundPack: key })}
                          aria-pressed={isSelected}
                          className={`py-2 px-3 rounded-lg text-xs border text-start flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-semibold"
                              : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <span className="truncate">
                            {getSoundPackLabel(key, language)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Analysis Mode */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {t("settings.defaultMode")}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => handleAnalysisModeChange("standard")}
                      aria-pressed={prefs.analysisMode === "standard"}
                      data-testid="settings-mode-standard"
                      className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        prefs.analysisMode === "standard"
                          ? "bg-[var(--accent-primary)] text-white font-bold"
                          : "text-[var(--text-muted)] hover:text-white"
                      }`}
                    >
                      {t("analysis.standardMode")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnalysisModeChange("deep")}
                      aria-pressed={prefs.analysisMode === "deep"}
                      data-testid="settings-mode-deep"
                      className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        prefs.analysisMode === "deep"
                          ? "bg-[var(--accent-primary)] text-white font-bold"
                          : "text-[var(--text-muted)] hover:text-white"
                      }`}
                    >
                      {t("analysis.deepMode")}
                    </button>
                  </div>
                </div>

                {/* Engine Depth */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {t("settings.analysisDepth")}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 11, 12, 14].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => updatePrefs({ analysisDepth: d })}
                        className={`py-1.5 px-2 rounded-lg font-mono tabular-nums text-xs border ${
                          prefs.analysisDepth === d
                            ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)] font-bold"
                            : "bg-[var(--surface-2)]/60 border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {t("analysis.depthLabel", { depth: d })}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Board Size */}
                <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <label
                      htmlFor="settings-board-size-slider"
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {t("settings.boardSize")}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)]">
                        {prefs.boardSizePx
                          ? t("settings.boardSizeCustom", {
                              size: prefs.boardSizePx,
                            })
                          : t("settings.boardSizeAuto", { size: 560 })}
                      </span>
                      {prefs.boardSizePx !== null && (
                        <button
                          type="button"
                          onClick={handleBoardResetSize}
                          data-testid="settings-reset-board-size"
                          className="text-[11px] text-[var(--text-muted)] hover:text-white underline"
                        >
                          {t("settings.resetBoardSize")}
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="settings-board-size-slider"
                    type="range"
                    min={MIN_BOARD_SIZE_PX}
                    max={MAX_BOARD_SIZE_PX}
                    step={10}
                    value={prefs.boardSizePx ?? 560}
                    onChange={(e) =>
                      updatePrefs({
                        boardSizePx: clampBoardSizePx(Number(e.target.value)),
                      })
                    }
                    className="w-full accent-[#81B64C] cursor-pointer"
                  />
                </div>

                {/* Behavior Toggles */}
                <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
                  <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer pt-2">
                    <span>{t("settings.soundToggle")}</span>
                    <input
                      type="checkbox"
                      checked={prefs.soundEnabled}
                      onChange={(e) =>
                        updatePrefs({ soundEnabled: e.target.checked })
                      }
                      className="accent-[#81B64C] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
                    <span>{t("settings.coordsToggle")}</span>
                    <input
                      type="checkbox"
                      checked={prefs.showCoordinates}
                      onChange={(e) =>
                        updatePrefs({ showCoordinates: e.target.checked })
                      }
                      data-testid="settings-coords-toggle"
                      className="accent-[#81B64C] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
                    <span>{t("settings.bestArrowToggle")}</span>
                    <input
                      type="checkbox"
                      checked={prefs.showBestMoveArrow}
                      onChange={(e) =>
                        updatePrefs({ showBestMoveArrow: e.target.checked })
                      }
                      className="accent-[#81B64C] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
                    <span>{t("settings.animationsToggle")}</span>
                    <input
                      type="checkbox"
                      checked={prefs.animationsEnabled}
                      onChange={(e) =>
                        updatePrefs({ animationsEnabled: e.target.checked })
                      }
                      className="accent-[#81B64C] w-4 h-4"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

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
    </div>
  );
}
