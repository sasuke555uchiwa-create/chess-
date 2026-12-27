import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import { Drawer } from "vaul";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Eye,
  Infinity as InfinityIcon,
  Lightbulb,
  Loader2,
  Play,
  Puzzle,
  RotateCcw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  CoachPlayerProfile,
  MoveClassification,
  PuzzleActivityState,
  PuzzleRushMode,
  PuzzleRushStats,
  TacticalPuzzle,
  UnifiedPuzzle,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import { SEED_PUZZLES } from "@/data/seedPuzzles";
import {
  CURATED_THEMED_PUZZLES,
  RATING_MILESTONES,
  computePuzzleRatingUpdate,
  getNextRatingMilestone,
} from "@/lib/curatedPuzzles";
import {
  MAX_PREFETCH_PER_THEME,
  OPENING_FILTER_CATALOG,
  PUZZLE_FETCH_TIMEOUT_MS,
  PUZZLE_THEME_CATALOG,
  applyPuzzleSetupMove,
  dequeuePrefetchPuzzle,
  drawNextFromThemeDeck,
  enqueuePrefetchPuzzle,
  fetchDailyPuzzle,
  fetchNextRatedPuzzle,
  fetchPuzzleBatch,
  getDailyFallbackPuzzle,
  getDifficultyFromRating,
  getPrefetchQueueKey,
  getRecommendedOpeningTagsFromProfile,
  getRecommendedUnifiedThemes,
  getShardForTheme,
  getUtcDateKey,
  loadAllPuzzleShards,
  loadExtraSeedPuzzles,
  loadLocalPuzzleActivity,
  loadLocalSeenPuzzleIds,
  loadLocalThemeDecks,
  loadPuzzleShard,
  mergePuzzlePools,
  mergeSeenPuzzleIds,
  saveLocalPuzzleActivity,
  saveLocalSeenPuzzleIds,
  saveLocalThemeDecks,
  selectLocalSeedPuzzles,
  validateUserSolutionMove,
  type PuzzleSetupResult,
  type ThemeDeckMap,
  type UnifiedPuzzleThemeId,
} from "@/lib/puzzleSources";
import {
  vaultGetAllPuzzles,
  vaultGetScannedGameIds,
  vaultGetSeenIds,
  vaultMarkGamesScanned,
  vaultMarkSeenIds,
  vaultPutPuzzles,
  vaultRemoveSeenIds,
} from "@/lib/puzzleVault";
import { getLocalizedCopy } from "@/lib/learningHelpers";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import {
  convertTacticalToUnifiedPuzzle,
  extractHighImpactBlunderPuzzles,
  isPuzzleDue,
} from "@/lib/puzzleExtractor";
import { analyzeGameWithStockfish, getSharedStockfishEngine } from "@/lib/chessEngine";
import {
  fetchChessComLinkedGames,
  fetchLichessUserGames,
  loadCachedLinkedGames,
} from "@/lib/externalChessApi";
import { ChessBoard } from "@/components/ChessBoard";
import {
  MiniChessBoard,
  type MiniBoardCropWindow,
} from "@/components/MiniChessBoard";
import {
  cacheLivePuzzle,
  loadCachedLivePuzzles,
  loadLocalPuzzleRushStats,
  saveLocalPuzzleRushStats,
} from "@/lib/puzzleRush";
import {
  evaluateAlternativeMoveOutcome,
  isVerifiedExternalPuzzle,
  validatePuzzleStrict,
} from "@/lib/puzzleValidation";
import { PuzzleAnalysisModal } from "./PuzzleAnalysisModal";
import { PuzzleTrainerModal } from "./PuzzleTrainerModal";
import { ShareCardModal } from "@/components/common/ShareCardModal";
import {
  detectShareSourcePlatform,
  type MoveSpotlightSharePayload,
} from "@/lib/shareCardGenerator";

const LazyPuzzleRushView = React.lazy(() =>
  import("./PuzzleRushView").then((m) => ({ default: m.PuzzleRushView }))
);

type PuzzlesHubMode = "themes" | "openings" | "blunders";
type SolverStatus = "playing" | "checking" | "alt_winning" | "wrong" | "solved" | "revealed";

interface PuzzlesViewProps {
  puzzles: TacticalPuzzle[];
  coachProfile: CoachPlayerProfile | null;
  linkedLichessUsername?: string | null;
  linkedChessComUsername?: string | null;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  isSignedIn: boolean;
  playerName?: string;
  playerAvatarUrl?: string | null;
  puzzleActivity?: PuzzleActivityState;
  rushStats?: PuzzleRushStats;
  initialThemeId?: string | null;
  initialThemeTrigger?: number;
  onPuzzleActivityChange?: (next: PuzzleActivityState) => void;
  onPuzzleAttemptRecorded?: (info: {
    rating: number;
    delta: number;
    solved: boolean;
    themes: string[];
  }) => void;
  onRushStatsChange?: (next: PuzzleRushStats) => void;
  onRushFocusChange?: (focused: boolean) => void;
  onUpdatePuzzle: (updated: TacticalPuzzle) => void;
  onDeletePuzzle: (puzzleId: string) => void;
  onHarvestedPuzzles?: (extracted: TacticalPuzzle[]) => void | Promise<void>;
  onPlayPositionVsBot?: (fen: string, title?: string) => void;
}

const LEGACY_PREVIEW_MAP: Partial<Record<UnifiedPuzzleThemeId, string>> = {
  doubleCheck: "double_check",
  fork: "fork",
  pin: "pin",
  skewer: "skewer",
  deflection: "deflection",
  clearance: "clearance",
  removingDefender: "removing_defender",
  sacrifice: "sacrifice",
  passedPawn: "passed_pawn",
  bishopEndgame: "bishop_endgame",
  rookEndgame: "rook_endgame",
  mateIn1: "checkmate_1_2",
};

function parseUciPair(uci: string | undefined): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  return {
    from: uci.slice(0, 2).toLowerCase(),
    to: uci.slice(2, 4).toLowerCase(),
  };
}

function buildSolutionSanTokens(
  startFen: string,
  solutionMoves: string[]
): string[] {
  const tokens: string[] = [];
  try {
    const chess = new Chess(startFen);
    for (const uci of solutionMoves) {
      if (!uci || uci.length < 4) break;
      const mv = chess.move({
        from: uci.slice(0, 2).toLowerCase(),
        to: uci.slice(2, 4).toLowerCase(),
        promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
      });
      if (!mv) break;
      tokens.push(mv.san);
    }
  } catch {
    return solutionMoves;
  }
  return tokens;
}

function renderWithLtrSan(template: string, san: string): React.ReactNode {
  const token = "{san}";
  const idx = template.indexOf(token);
  if (idx === -1) return template;
  const before = template.slice(0, idx);
  const after = template.slice(idx + token.length);
  return (
    <>
      {before}
      <span
        dir="ltr"
        className="inline-block font-mono [unicode-bidi:isolate]"
      >
        {san}
      </span>
      {after}
    </>
  );
}

function getThemeCardPreview(
  themeId: UnifiedPuzzleThemeId,
  fallbackPuzzle: UnifiedPuzzle | undefined
): {
  fen: string;
  orientation: "w" | "b";
  cropWindow: MiniBoardCropWindow | null;
  arrows: { from: string; to: string; color: "green" | "red" }[];
} | null {
  const legacyId = LEGACY_PREVIEW_MAP[themeId];
  if (legacyId) {
    const legacy = CURATED_THEMED_PUZZLES.find((p) => p.theme === legacyId);
    if (legacy) {
      const pair = parseUciPair(legacy.bestMoveUci);
      return {
        fen: legacy.fenBefore,
        orientation: legacy.color,
        cropWindow: legacy.cropWindow ?? null,
        arrows: [
          ...(pair
            ? [
                {
                  from: pair.from,
                  to: pair.to,
                  color: legacy.previewArrowColor ?? ("green" as const),
                },
              ]
            : []),
          ...(legacy.secondaryArrow ? [legacy.secondaryArrow] : []),
        ],
      };
    }
  }

  if (!fallbackPuzzle) return null;
  try {
    const setup = applyPuzzleSetupMove(fallbackPuzzle);
    const pair = parseUciPair(setup.solutionMoves[0]);
    return {
      fen: setup.startFen,
      orientation: setup.playerColor,
      cropWindow: null,
      arrows: pair ? [{ from: pair.from, to: pair.to, color: "green" }] : [],
    };
  } catch {
    return null;
  }
}

export function PuzzlesView({
  puzzles,
  coachProfile,
  linkedLichessUsername,
  linkedChessComUsername,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  isSignedIn,
  playerName,
  playerAvatarUrl,
  puzzleActivity,
  rushStats,
  initialThemeId,
  initialThemeTrigger,
  onPuzzleActivityChange,
  onPuzzleAttemptRecorded,
  onRushStatsChange,
  onRushFocusChange,
  onUpdatePuzzle,
  onDeletePuzzle,
  onHarvestedPuzzles,
  onPlayPositionVsBot,
}: PuzzlesViewProps) {
  const { language, isRtl, t } = useLanguage();
  const [mode, setMode] = useState<PuzzlesHubMode>("themes");
  const [rushMode, setRushMode] = useState<PuzzleRushMode | null>(null);

  const [localActivity, setLocalActivity] = useState<PuzzleActivityState>(() =>
    puzzleActivity ?? loadLocalPuzzleActivity()
  );
  const [localRushStats, setLocalRushStats] = useState<PuzzleRushStats>(() =>
    rushStats ?? loadLocalPuzzleRushStats()
  );

  // Sync controlled activity prop when parent loads/merges from Firestore
  useEffect(() => {
    if (puzzleActivity) {
      setLocalActivity(puzzleActivity);
    }
  }, [puzzleActivity]);

  useEffect(() => {
    if (rushStats) {
      setLocalRushStats(rushStats);
    }
  }, [rushStats]);

  useEffect(() => {
    onRushFocusChange?.(rushMode !== null);
  }, [rushMode, onRushFocusChange]);

  useEffect(() => {
    return () => {
      onRushFocusChange?.(false);
    };
  }, [onRushFocusChange]);

  const effectiveRushStats = rushStats ?? localRushStats;

  const handleSaveRushStats = useCallback(
    (next: PuzzleRushStats) => {
      const clean = saveLocalPuzzleRushStats(next);
      setLocalRushStats(clean);
      onRushStatsChange?.(clean);
    },
    [onRushStatsChange]
  );

  const activity = puzzleActivity ?? localActivity;
  const activityRef = useRef<PuzzleActivityState>(activity);

  useEffect(() => {
    activityRef.current = activity;
  }, [activity]);

  const commitActivity = useCallback(
    (
      updater: (prev: PuzzleActivityState) => PuzzleActivityState
    ): PuzzleActivityState => {
      const base = activityRef.current;
      const next = saveLocalPuzzleActivity({
        ...updater(base),
        id: "progress",
        updatedAt: new Date().toISOString(),
      });
      activityRef.current = next;
      setLocalActivity(next);
      onPuzzleActivityChange?.(next);
      return next;
    },
    [onPuzzleActivityChange]
  );

  const rating = activity.rating;
  const solvedIds = activity.solvedIds;
  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds]);
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);

  // Lazy-loaded verified seed banks (/data/puzzles-extra.json + 4 shards) + IndexedDB Vault
  const [extraSeedPuzzles, setExtraSeedPuzzles] = useState<UnifiedPuzzle[]>([]);
  const [shardSeedPuzzles, setShardSeedPuzzles] = useState<UnifiedPuzzle[]>([]);
  const [vaultPuzzles, setVaultPuzzles] = useState<UnifiedPuzzle[]>([]);
  const [vaultSeenVersion, setVaultSeenVersion] = useState(0);
  const batchTopUpInFlightRef = useRef<Set<string>>(new Set());
  const [harvesting, setHarvesting] = useState(false);
  const [harvestProgress, setHarvestProgress] = useState<{ current: number; total: number } | null>(null);

  useEffect(() => {
    let active = true;
    void loadExtraSeedPuzzles().then((loaded) => {
      if (active && loaded.length > 0) setExtraSeedPuzzles(loaded);
    });
    void loadAllPuzzleShards().then((loaded) => {
      if (active && loaded.length > 0) setShardSeedPuzzles(loaded);
    });
    void vaultGetAllPuzzles().then((stored) => {
      if (active && stored.length > 0) setVaultPuzzles(stored);
    });
    void vaultGetSeenIds().then((storedSeen) => {
      if (!active || storedSeen.length === 0) return;
      const merged = mergeSeenPuzzleIds(storedSeen, seenIdsRef.current);
      seenIdsRef.current = merged;
      saveLocalSeenPuzzleIds(merged);
      setVaultSeenVersion((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  const allSeedPuzzles = useMemo(() => {
    const withExtra = mergePuzzlePools(SEED_PUZZLES, extraSeedPuzzles);
    const withShards = mergePuzzlePools(withExtra, shardSeedPuzzles);
    return mergePuzzlePools(withShards, vaultPuzzles);
  }, [extraSeedPuzzles, shardSeedPuzzles, vaultPuzzles]);

  // Persistent zero-repeat seenPuzzleIds & per-theme shuffled unseen decks
  const seenIdsRef = useRef<string[]>(
    mergeSeenPuzzleIds(
      activity.seenPuzzleIds ?? activity.attemptedIds,
      loadLocalSeenPuzzleIds()
    )
  );
  const themeDecksRef = useRef<ThemeDeckMap>(loadLocalThemeDecks());

  useEffect(() => {
    const merged = mergeSeenPuzzleIds(
      activity.seenPuzzleIds ?? activity.attemptedIds,
      seenIdsRef.current
    );
    seenIdsRef.current = merged;
    saveLocalSeenPuzzleIds(merged);
    if (merged.length > 0) {
      void vaultMarkSeenIds(merged.slice(-50));
    }
  }, [activity.seenPuzzleIds, activity.attemptedIds]);

  const markPuzzleSeen = useCallback(
    (puzzleId: string) => {
      if (!puzzleId) return;
      const merged = mergeSeenPuzzleIds([puzzleId], seenIdsRef.current);
      seenIdsRef.current = merged;
      saveLocalSeenPuzzleIds(merged);
      void vaultMarkSeenIds([puzzleId]);
      setVaultSeenVersion((v) => v + 1);
    },
    []
  );

  // Silent background batch top-up when unseen count drops below 5 for a theme
  const maybeTopUpThemeBatch = useCallback(
    (themeId: UnifiedPuzzleThemeId | null, currentPool: readonly UnifiedPuzzle[]) => {
      const key = themeId ?? "mix";
      if (batchTopUpInFlightRef.current.has(key)) return;
      const seenSet = new Set(seenIdsRef.current);
      const unseenCount = currentPool.filter((p) => !seenSet.has(p.id)).length;
      if (unseenCount >= 5) return;

      batchTopUpInFlightRef.current.add(key);
      const curRating = ratingRef.current;
      void fetchPuzzleBatch({
        theme: key,
        minRating: Math.max(600, curRating - 350),
        maxRating: Math.min(3200, curRating + 350),
        count: 20,
        excludeIds: [...seenIdsRef.current, ...solvedIdsRef.current],
        timeoutMs: PUZZLE_FETCH_TIMEOUT_MS,
      })
        .then(async (batch) => {
          if (batch.puzzles.length > 0) {
            await vaultPutPuzzles(batch.puzzles);
            if (isMountedRef.current) {
              setVaultPuzzles((prev) => mergePuzzlePools(prev, batch.puzzles));
            }
          }
        })
        .catch(() => {
          // strictly silent background refill
        })
        .finally(() => {
          batchTopUpInFlightRef.current.delete(key);
        });
    },
    []
  );

  const handleHarvestFromMyGames = useCallback(async () => {
    if (harvesting) return;
    const liUser = linkedLichessUsername?.trim() || "";
    const ccUser = linkedChessComUsername?.trim() || "";
    if (!liUser && !ccUser) {
      toast.info(t("puzzles.harvest.noneLinked"));
      return;
    }

    setHarvesting(true);
    setHarvestProgress(null);
    try {
      const scannedIds = await vaultGetScannedGameIds();
      const fetchedGames = [];

      // Reuse cached games first so harvesting works immediately when offline or rate-limited
      const cachedLi = liUser ? loadCachedLinkedGames("lichess", liUser) : [];
      const cachedCc = ccUser ? loadCachedLinkedGames("chesscom", ccUser) : [];
      for (const g of [...cachedLi, ...cachedCc]) {
        if (g.id && !scannedIds.has(g.id)) fetchedGames.push(g);
      }

      if (liUser) {
        try {
          const liGames = await fetchLichessUserGames(liUser, 15);
          for (const g of liGames) {
            if (g.id && !scannedIds.has(g.id) && !fetchedGames.some((x) => x.id === g.id)) {
              fetchedGames.push(g);
            }
          }
        } catch {
          // continue with Chess.com or cached games
        }
      }
      if (ccUser) {
        try {
          const ccGames = await fetchChessComLinkedGames(ccUser, 15);
          for (const g of ccGames) {
            if (g.id && !scannedIds.has(g.id) && !fetchedGames.some((x) => x.id === g.id)) {
              fetchedGames.push(g);
            }
          }
        } catch {
          // continue with available games
        }
      }

      const toScan = fetchedGames.filter((g) => g.pgn && g.pgn.trim().length > 20).slice(0, 3);
      if (toScan.length === 0) {
        toast.info(t("puzzles.harvest.noNew"));
        return;
      }

      const engine = getSharedStockfishEngine();
      const allExtracted: TacticalPuzzle[] = [];
      const scannedNow: string[] = [];

      for (let i = 0; i < toScan.length; i++) {
        if (!isMountedRef.current) break;
        const game = toScan[i];
        setHarvestProgress({ current: i + 1, total: toScan.length });
        try {
          const review = await analyzeGameWithStockfish(game.pgn, {
            depth: 9,
            mode: "standard",
            language,
            engine,
          });
          const extracted = extractHighImpactBlunderPuzzles(review, {
            playerColor: game.userColor,
            minWinDrop: 15,
            maxPuzzles: 4,
          });
          allExtracted.push(...extracted);
          scannedNow.push(game.id);
        } catch {
          // skip unreadable game safely
        }
      }

      if (scannedNow.length > 0) {
        await vaultMarkGamesScanned(
          scannedNow,
          toScan[0]?.platform === "chesscom" ? "chesscom" : "lichess"
        );
      }

      if (allExtracted.length > 0) {
        const unified = allExtracted.map(convertTacticalToUnifiedPuzzle);
        await vaultPutPuzzles(unified);
        if (isMountedRef.current) {
          setVaultPuzzles((prev) => mergePuzzlePools(prev, unified));
        }
        await onHarvestedPuzzles?.(allExtracted);
        toast.success(
          t("puzzles.harvest.done")
            .replace("{count}", String(allExtracted.length))
            .replace("{games}", String(scannedNow.length))
        );
      } else {
        toast.info(t("puzzles.harvest.noNew"));
      }
    } finally {
      if (isMountedRef.current) {
        setHarvesting(false);
        setHarvestProgress(null);
      }
    }
  }, [
    harvesting,
    linkedLichessUsername,
    linkedChessComUsername,
    language,
    onHarvestedPuzzles,
    t,
  ]);

  // Daily puzzle state
  const todayKey = useMemo(() => getUtcDateKey(), []);
  const [dailyPuzzle, setDailyPuzzle] = useState<UnifiedPuzzle>(() =>
    getDailyFallbackPuzzle(todayKey)
  );
  const [dailyLive, setDailyLive] = useState(false);
  const [dailyLoading, setDailyLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setDailyLoading(true);
    fetchDailyPuzzle(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setDailyPuzzle(res.puzzle);
          setDailyLive(res.live);
          if (res.live) {
            cacheLivePuzzle(res.puzzle);
          }
        }
      })
      .catch(() => {
        // fallback already loaded
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDailyLoading(false);
        }
      });
    return () => controller.abort();
  }, [todayKey]);

  // Silent background cache warm-up of higher-rated live puzzles for Puzzle Rush (zero-blocking)
  useEffect(() => {
    const highCachedCount = loadCachedLivePuzzles().filter(
      (p) => p.rating >= 1750
    ).length;
    if (highCachedCount >= 4) return;
    const controller = new AbortController();
    fetchNextRatedPuzzle({
      theme: null,
      rating: 1900,
      signal: controller.signal,
      timeoutMs: PUZZLE_FETCH_TIMEOUT_MS,
    })
      .then((res) => {
        if (!controller.signal.aborted && res.live) {
          cacheLivePuzzle(res.puzzle);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const isDailySolvedToday =
    activity.dailyStatus?.date === todayKey && activity.dailyStatus.solved;

  const dailyPreview = useMemo(() => {
    try {
      const setup = applyPuzzleSetupMove(dailyPuzzle);
      return {
        fen: setup.startFen,
        orientation: setup.playerColor,
        lastMove: setup.setupMove
          ? { from: setup.setupMove.from, to: setup.setupMove.to }
          : null,
      };
    } catch {
      return {
        fen: dailyPuzzle.fen,
        orientation: "w" as const,
        lastMove: null,
      };
    }
  }, [dailyPuzzle]);

  // Active solver state
  const [activePuzzle, setActivePuzzle] = useState<UnifiedPuzzle | null>(null);
  const [activeSetup, setActiveSetup] = useState<PuzzleSetupResult | null>(null);
  const [activeThemeId, setActiveThemeId] =
    useState<UnifiedPuzzleThemeId | null>(null);
  const [activeOpeningTag, setActiveOpeningTag] = useState<string | null>(null);
  const [activeContextLabel, setActiveContextLabel] = useState<string | null>(
    null
  );
  const [isDailySession, setIsDailySession] = useState(false);
  const [activeQueue, setActiveQueue] = useState<UnifiedPuzzle[]>([]);
  const [sessionSeenIds, setSessionSeenIds] = useState<string[]>([]);
  const [loadingNextLive, setLoadingNextLive] = useState(false);
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false);

  const [solutionStepIndex, setSolutionStepIndex] = useState(0);
  const [stepFen, setStepFen] = useState("");
  const [boardFen, setBoardFen] = useState("");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [wrongArrow, setWrongArrow] = useState<{
    from: string;
    to: string;
    color: "red";
  } | null>(null);
  const [wrongSan, setWrongSan] = useState<string | null>(null);
  const [altExpectedSan, setAltExpectedSan] = useState<string | null>(null);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [keepGoingReplySan, setKeepGoingReplySan] = useState<string | null>(
    null
  );
  const [awaitingAutoReply, setAwaitingAutoReply] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [status, setStatus] = useState<SolverStatus>("playing");
  const [moveClassification, setMoveClassification] =
    useState<MoveClassification | null>(null);
  const [ratedThisPuzzle, setRatedThisPuzzle] = useState(false);
  const [shareCardPayload, setShareCardPayload] =
    useState<MoveSpotlightSharePayload | null>(null);

  const wrongSnapTimerRef = useRef<number | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const nextAbortRef = useRef<AbortController | null>(null);
  const altCheckAbortRef = useRef<AbortController | null>(null);
  const prefetchQueueRef = useRef<Map<string, UnifiedPuzzle[]>>(new Map());
  const prefetchInFlightRef = useRef<Set<string>>(new Set());
  const prefetchAbortRefs = useRef<Map<string, AbortController>>(new Map());
  const sessionSeenIdsRef = useRef<string[]>([]);
  const solvedIdsRef = useRef<string[]>(solvedIds);
  const ratingRef = useRef<number>(rating);
  const isMountedRef = useRef(true);

  useEffect(() => {
    sessionSeenIdsRef.current = sessionSeenIds;
  }, [sessionSeenIds]);

  useEffect(() => {
    solvedIdsRef.current = solvedIds;
  }, [solvedIds]);

  useEffect(() => {
    ratingRef.current = rating;
  }, [rating]);

  const clearTimers = useCallback(() => {
    if (wrongSnapTimerRef.current !== null) {
      window.clearTimeout(wrongSnapTimerRef.current);
      wrongSnapTimerRef.current = null;
    }
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    if (nextAbortRef.current) {
      nextAbortRef.current.abort();
      nextAbortRef.current = null;
    }
    if (altCheckAbortRef.current) {
      altCheckAbortRef.current.abort();
      altCheckAbortRef.current = null;
    }
  }, []);

  const cancelAllPrefetches = useCallback(() => {
    prefetchAbortRefs.current.forEach((ctrl) => ctrl.abort());
    prefetchAbortRefs.current.clear();
    prefetchInFlightRef.current.clear();
  }, []);

  const schedulePrefetch = useCallback((themeId: UnifiedPuzzleThemeId | null) => {
    const key = getPrefetchQueueKey(themeId);
    const currentQueue = prefetchQueueRef.current.get(key) ?? [];
    if (
      currentQueue.length >= MAX_PREFETCH_PER_THEME ||
      prefetchInFlightRef.current.has(key)
    ) {
      return;
    }

    prefetchInFlightRef.current.add(key);
    const controller = new AbortController();
    prefetchAbortRefs.current.set(key, controller);

    const run = async () => {
      try {
        while (isMountedRef.current && !controller.signal.aborted) {
          const queued = prefetchQueueRef.current.get(key) ?? [];
          if (queued.length >= MAX_PREFETCH_PER_THEME) break;

          const excludeIds = new Set<string>([
            ...solvedIdsRef.current,
            ...sessionSeenIdsRef.current,
            ...queued.map((p) => p.id),
          ]);

          const res = await fetchNextRatedPuzzle({
            theme: themeId,
            rating: ratingRef.current,
            excludeIds,
            openingTag: null,
            signal: controller.signal,
            timeoutMs: PUZZLE_FETCH_TIMEOUT_MS,
          });

          if (!isMountedRef.current || controller.signal.aborted) break;

          if (res.live) {
            cacheLivePuzzle(res.puzzle);
          }

          const added = enqueuePrefetchPuzzle(
            prefetchQueueRef.current,
            key,
            res.puzzle,
            MAX_PREFETCH_PER_THEME
          );
          if (!added) break;
          // If upstream fell back to local seed, top off once and stop hammering
          if (!res.live) break;
        }
      } catch {
        // Prefetch is strictly silent; local seed bank remains ready at 0ms
      } finally {
        if (prefetchAbortRefs.current.get(key) === controller) {
          prefetchAbortRefs.current.delete(key);
        }
        prefetchInFlightRef.current.delete(key);
      }
    };

    void run();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimers();
      cancelAllPrefetches();
    };
  }, [clearTimers, cancelAllPrefetches]);

  const recommendedThemes = useMemo(
    () => getRecommendedUnifiedThemes(coachProfile),
    [coachProfile]
  );

  const recommendedOpenings = useMemo(
    () => getRecommendedOpeningTagsFromProfile(coachProfile),
    [coachProfile]
  );

  const dueBlunderCount = useMemo(
    () => puzzles.filter((p) => isPuzzleDue(p)).length,
    [puzzles]
  );

  const milestone = useMemo(() => getNextRatingMilestone(rating), [rating]);

  const seedByTheme = useMemo(() => {
    const map = new Map<UnifiedPuzzleThemeId, UnifiedPuzzle[]>();
    for (const theme of PUZZLE_THEME_CATALOG) {
      map.set(theme.id, []);
    }
    for (const puzzle of allSeedPuzzles) {
      for (const th of puzzle.themes) {
        const list = map.get(th as UnifiedPuzzleThemeId);
        if (list) list.push(puzzle);
      }
    }
    return map;
  }, [allSeedPuzzles]);

  const openingCatalogWithCounts = useMemo(() => {
    return OPENING_FILTER_CATALOG.map((item) => {
      const count = allSeedPuzzles.filter((p) =>
        p.openingTags.some(
          (tag) => tag.toLowerCase() === item.tag.toLowerCase()
        )
      ).length;
      return {
        ...item,
        count,
        isWeakest: recommendedOpenings.has(item.tag),
      };
    })
      .filter((item) => item.count > 0)
      .sort((a, b) => {
        if (a.isWeakest !== b.isWeakest) return a.isWeakest ? -1 : 1;
        return b.count - a.count;
      });
  }, [allSeedPuzzles, recommendedOpenings]);

  const loadUnifiedPuzzle = useCallback(
    (puzzle: UnifiedPuzzle) => {
      clearTimers();
      let setup: PuzzleSetupResult;
      try {
        setup = applyPuzzleSetupMove(puzzle);
      } catch {
        const chess = new Chess();
        setup = {
          startFen: chess.fen(),
          setupMove: null,
          playerColor: "w",
          solutionMoves: puzzle.moves.filter(Boolean),
        };
      }
      setActivePuzzle(puzzle);
      setActiveSetup(setup);
      setSolutionStepIndex(0);
      setStepFen(setup.startFen);
      setBoardFen(setup.startFen);
      setLastMove(
        setup.setupMove
          ? { from: setup.setupMove.from, to: setup.setupMove.to }
          : null
      );
      setWrongArrow(null);
      setWrongSan(null);
      setAltExpectedSan(null);
      setAnalysisOpen(false);
      setKeepGoingReplySan(null);
      setAwaitingAutoReply(false);
      setHintLevel(0);
      setStatus("playing");
      setMoveClassification(null);
      setRatedThisPuzzle(false);
      setSessionSeenIds((prev) =>
        prev.includes(puzzle.id) ? prev : [...prev.slice(-80), puzzle.id]
      );
      markPuzzleSeen(puzzle.id);
    },
    [clearTimers, markPuzzleSeen]
  );

  const drawFromSeedDeck = useCallback(
    (
      deckKey: string,
      pool: readonly UnifiedPuzzle[],
      themeIdForTopUp?: UnifiedPuzzleThemeId | null
    ): UnifiedPuzzle | null => {
      if (pool.length === 0) return null;
      // Filter out any invalid seed puzzle at runtime and ALWAYS prioritize verified real Lichess/Chess.com puzzles first
      const seenSet = new Set(seenIdsRef.current);
      const validPool = pool.filter(
        (p) => isVerifiedExternalPuzzle(p) || validatePuzzleStrict(p).ok
      );
      const activePool = validPool.length > 0 ? validPool : pool;
      const unseenVerifiedLive = activePool.filter(
        (p) => isVerifiedExternalPuzzle(p) && !seenSet.has(p.id)
      );
      if (unseenVerifiedLive.length > 0) {
        const pickedLive = unseenVerifiedLive[0];
        const nextSeenIds = mergeSeenPuzzleIds([pickedLive.id], seenIdsRef.current);
        seenIdsRef.current = nextSeenIds;
        saveLocalSeenPuzzleIds(nextSeenIds);
        void vaultMarkSeenIds([pickedLive.id]);
        setVaultSeenVersion((v) => v + 1);
        maybeTopUpThemeBatch(themeIdForTopUp ?? null, activePool);
        return pickedLive;
      }

      const poolIds = activePool.map((p) => p.id);
      const res = drawNextFromThemeDeck({
        themeKey: deckKey,
        poolIds,
        seenIds: seenIdsRef.current,
        decks: themeDecksRef.current,
        markDrawnAsSeen: true,
      });
      themeDecksRef.current = res.nextDecks;
      saveLocalThemeDecks(res.nextDecks);
      seenIdsRef.current = res.nextSeenIds;
      saveLocalSeenPuzzleIds(res.nextSeenIds);
      if (res.recycled) {
        void vaultRemoveSeenIds(poolIds);
        toast.info(t("puzzles.hub.themeRecycled"));
      } else if (res.puzzleId) {
        void vaultMarkSeenIds([res.puzzleId]);
      }
      setVaultSeenVersion((v) => v + 1);
      maybeTopUpThemeBatch(themeIdForTopUp ?? null, activePool);
      if (!res.puzzleId) return null;
      return activePool.find((p) => p.id === res.puzzleId) ?? activePool[0] ?? null;
    },
    [t, maybeTopUpThemeBatch]
  );

  const openThemeQueue = useCallback(
    (themeId: UnifiedPuzzleThemeId) => {
      // Ensure this theme's shard is requested eagerly if not warmed yet
      void loadPuzzleShard(getShardForTheme(themeId)).then((loaded) => {
        if (isMountedRef.current && loaded.length > 0) {
          setShardSeedPuzzles((prev) => mergePuzzlePools(prev, loaded));
        }
      });
      const pool = seedByTheme.get(themeId) ?? [];
      if (pool.length === 0) return;
      const queueKey = getPrefetchQueueKey(themeId);
      const excludeSet = new Set([...seenIdsRef.current, ...solvedIdsRef.current]);
      const prefetched = dequeuePrefetchPuzzle(
        prefetchQueueRef.current,
        queueKey,
        excludeSet
      );
      const picked = prefetched ?? drawFromSeedDeck(`theme:${themeId}`, pool, themeId);
      if (!picked) return;
      const meta = PUZZLE_THEME_CATALOG.find((m) => m.id === themeId);
      setActiveThemeId(themeId);
      setActiveOpeningTag(null);
      setIsDailySession(false);
      setActiveContextLabel(
        meta ? getLocalizedCopy(meta.title, language) : themeId
      );
      setActiveQueue(pool);
      setRatingDelta(null);
      loadUnifiedPuzzle(picked);
      schedulePrefetch(themeId);
      maybeTopUpThemeBatch(themeId, pool);
    },
    [
      seedByTheme,
      drawFromSeedDeck,
      language,
      loadUnifiedPuzzle,
      schedulePrefetch,
      maybeTopUpThemeBatch,
    ]
  );

  // Support deep-linking directly into a specific theme (e.g. from Progress Radar)
  const lastHandledThemeTriggerRef = useRef<number>(0);
  useEffect(() => {
    if (
      !initialThemeId ||
      !initialThemeTrigger ||
      initialThemeTrigger === lastHandledThemeTriggerRef.current
    ) {
      return;
    }
    const matched = PUZZLE_THEME_CATALOG.find(
      (m) => m.id === initialThemeId || m.lichessAngle === initialThemeId
    );
    if (!matched) return;
    lastHandledThemeTriggerRef.current = initialThemeTrigger;
    setRushMode(null);
    setMode("themes");
    openThemeQueue(matched.id);
  }, [initialThemeId, initialThemeTrigger, openThemeQueue]);

  const openOpeningQueue = useCallback(
    (openingTag: string, label: string) => {
      const pool = allSeedPuzzles.filter((p) =>
        p.openingTags.some(
          (tag) => tag.toLowerCase() === openingTag.toLowerCase()
        )
      );
      if (pool.length === 0) return;
      const picked = drawFromSeedDeck(`opening:${openingTag}`, pool);
      if (!picked) return;
      setActiveThemeId(null);
      setActiveOpeningTag(openingTag);
      setIsDailySession(false);
      setActiveContextLabel(label);
      setActiveQueue(pool);
      setRatingDelta(null);
      loadUnifiedPuzzle(picked);
    },
    [allSeedPuzzles, drawFromSeedDeck, loadUnifiedPuzzle]
  );

  const openDailyPuzzle = useCallback(() => {
    setActiveThemeId(null);
    setActiveOpeningTag(null);
    setIsDailySession(true);
    setActiveContextLabel(t("puzzles.daily.title"));
    setActiveQueue([dailyPuzzle]);
    setRatingDelta(null);
    loadUnifiedPuzzle(dailyPuzzle);
  }, [dailyPuzzle, t, loadUnifiedPuzzle]);

  const openSmartQueue = useCallback(() => {
    const recommendedPool = allSeedPuzzles.filter((p) =>
      p.themes.some((th) => recommendedThemes.has(th as UnifiedPuzzleThemeId))
    );
    const pool = recommendedPool.length >= 12 ? recommendedPool : allSeedPuzzles;
    const picked = drawFromSeedDeck("smart:__all__", pool);
    if (!picked) return;
    setActiveThemeId(null);
    setActiveOpeningTag(null);
    setIsDailySession(false);
    setActiveContextLabel(t("puzzles.hub.themesHeading"));
    setActiveQueue(pool);
    setRatingDelta(null);
    loadUnifiedPuzzle(picked);
    schedulePrefetch(null);
  }, [allSeedPuzzles, recommendedThemes, drawFromSeedDeck, t, loadUnifiedPuzzle, schedulePrefetch]);

  const handleCloseSolver = useCallback(() => {
    clearTimers();
    setActivePuzzle(null);
    setActiveSetup(null);
    setActiveThemeId(null);
    setActiveOpeningTag(null);
    setActiveContextLabel(null);
    setIsDailySession(false);
    setActiveQueue([]);
    setRatingDelta(null);
    setLoadingNextLive(false);
    setAnalysisOpen(false);
  }, [clearTimers]);

  const recordResult = useCallback(
    (
      puzzleId: string,
      puzzleRating: number,
      solved: boolean,
      usedHelp: boolean,
      markDaily: boolean,
      themes: string[] = []
    ) => {
      const prev = activityRef.current;
      const nextRating = computePuzzleRatingUpdate(
        prev.rating,
        puzzleRating,
        solved,
        usedHelp
      );
      const delta = nextRating - prev.rating;
      setRatingDelta(delta);

      commitActivity((current) => {
        const nextSolvedIds = solved
          ? Array.from(new Set([...current.solvedIds, puzzleId])).slice(-500)
          : current.solvedIds;
        const nextAttemptedIds = Array.from(
          new Set([...current.attemptedIds, puzzleId])
        ).slice(-500);

        let nextDaily = current.dailyStatus;
        if (markDaily) {
          const prevSameDay = current.dailyStatus?.date === todayKey;
          nextDaily = {
            date: todayKey,
            puzzleId,
            solved: (prevSameDay && current.dailyStatus?.solved) || solved,
            attempts: (prevSameDay ? current.dailyStatus?.attempts ?? 0 : 0) + 1,
            updatedAt: new Date().toISOString(),
          };
        }

        const nextSeenIds = mergeSeenPuzzleIds(
          [puzzleId],
          seenIdsRef.current
        );
        seenIdsRef.current = nextSeenIds;
        saveLocalSeenPuzzleIds(nextSeenIds);

        return {
          ...current,
          rating: nextRating,
          solvedIds: nextSolvedIds,
          attemptedIds: nextAttemptedIds,
          seenPuzzleIds: nextSeenIds,
          dailyStatus: nextDaily,
        };
      });

      onPuzzleAttemptRecorded?.({
        rating: nextRating,
        delta,
        solved,
        themes,
      });
    },
    [commitActivity, todayKey, onPuzzleAttemptRecorded]
  );

  // Also update rating smoothly when user solves a personal blunder in embedded trainer
  const handleWrappedUpdatePuzzle = useCallback(
    (updated: TacticalPuzzle) => {
      const prev = puzzles.find((p) => p.id === updated.id);
      if (prev && (updated.solvedCount ?? 0) > (prev.solvedCount ?? 0)) {
        recordResult(updated.id, 1350, true, false, false);
      }
      onUpdatePuzzle(updated);
    },
    [puzzles, onUpdatePuzzle, recordResult]
  );

  const handleMoveAttempt = useCallback(
    (from: string, to: string, promotion = "q"): boolean => {
      if (
        !activePuzzle ||
        !activeSetup ||
        status === "solved" ||
        status === "revealed" ||
        status === "checking" ||
        awaitingAutoReply
      ) {
        return false;
      }

      const expectedUci = activeSetup.solutionMoves[solutionStepIndex];
      if (!expectedUci) return false;

      const check = validateUserSolutionMove(
        stepFen,
        from,
        to,
        expectedUci,
        promotion
      );
      if (!check.legal || !check.fenAfter) {
        return false;
      }

      if (wrongSnapTimerRef.current !== null) {
        window.clearTimeout(wrongSnapTimerRef.current);
        wrongSnapTimerRef.current = null;
      }

      setLastMove({ from, to });

      if (check.isCorrect) {
        setBoardFen(check.fenAfter);
        setWrongArrow(null);
        setWrongSan(null);
        setHintLevel(0);

        const nextReplyUci = activeSetup.solutionMoves[solutionStepIndex + 1];
        const hasMorePlayerMoves =
          !check.isImmediateMate &&
          typeof nextReplyUci === "string" &&
          nextReplyUci.length >= 4 &&
          solutionStepIndex + 2 < activeSetup.solutionMoves.length;

        if (soundEnabled) {
          try {
            const chessAfter = new Chess(check.fenAfter);
            if (chessAfter.isCheckmate() || chessAfter.inCheck()) {
              playChessSound("check", soundPack);
            } else {
              playChessSound("move", soundPack);
            }
          } catch {
            playChessSound("move", soundPack);
          }
        }

        if (hasMorePlayerMoves) {
          setStatus("playing");
          setMoveClassification("best");
          setAwaitingAutoReply(true);
          replyTimerRef.current = window.setTimeout(() => {
            try {
              const chessReply = new Chess(check.fenAfter!);
              const replyMove = chessReply.move({
                from: nextReplyUci.slice(0, 2).toLowerCase(),
                to: nextReplyUci.slice(2, 4).toLowerCase(),
                promotion:
                  nextReplyUci.length > 4
                    ? nextReplyUci[4].toLowerCase()
                    : undefined,
              });
              if (replyMove) {
                const replyFen = chessReply.fen();
                setStepFen(replyFen);
                setBoardFen(replyFen);
                setLastMove({ from: replyMove.from, to: replyMove.to });
                setSolutionStepIndex((prev) => prev + 2);
                setKeepGoingReplySan(replyMove.san);
                setMoveClassification(null);
                if (soundEnabled) {
                  playChessSound(
                    chessReply.inCheck() ? "check" : "move",
                    soundPack
                  );
                }
              }
            } finally {
              setAwaitingAutoReply(false);
            }
          }, 380);
          return true;
        }

        // Puzzle solved!
        setStatus("solved");
        setMoveClassification("best");
        setKeepGoingReplySan(null);
        if (!ratedThisPuzzle) {
          const prevRating = activityRef.current.rating;
          const nextRating = computePuzzleRatingUpdate(
            prevRating,
            activePuzzle.rating,
            true,
            hintLevel > 0
          );
          const delta = nextRating - prevRating;
          setRatedThisPuzzle(true);
          recordResult(
            activePuzzle.id,
            activePuzzle.rating,
            true,
            hintLevel > 0,
            isDailySession,
            activePuzzle.themes
          );
          toast.success(
            language === "ar"
              ? `لغز محلول! ${delta >= 0 ? `+${delta}` : delta}`
              : language === "fr"
                ? `Problème résolu ! ${delta >= 0 ? `+${delta}` : delta}`
                : `Puzzle solved! ${delta >= 0 ? `+${delta}` : delta}`,
            {
              icon: <Sparkles className="w-4 h-4 text-[#26C2A3]" />,
            }
          );
        } else {
          // Ensure solvedId is recorded even after a previous wrong attempt
          recordResult(
            activePuzzle.id,
            activePuzzle.rating,
            true,
            true,
            isDailySession,
            activePuzzle.themes
          );
        }
        return true;
      }

      // Non-expected legal move: verify with Stockfish before EVER slapping a false ?? blunder!
      setBoardFen(check.fenAfter);
      setWrongSan(check.san ?? `${from}${to}`);
      setAltExpectedSan(null);
      setWrongArrow(null);
      setMoveClassification(null);
      setStatus("checking");

      if (altCheckAbortRef.current) {
        altCheckAbortRef.current.abort();
      }
      const controller = new AbortController();
      altCheckAbortRef.current = controller;

      const playedFenAfter = check.fenAfter;
      const currentPuzzle = activePuzzle;
      const currentPlayerColor = activeSetup.playerColor;
      const currentStepFen = stepFen;
      const wasDaily = isDailySession;
      const alreadyRated = ratedThisPuzzle;

      let expectedSan: string | null = null;
      let expectedFenAfter: string | null = null;
      try {
        const expChess = new Chess(currentStepFen);
        const expMv = expChess.move({
          from: expectedUci.slice(0, 2).toLowerCase(),
          to: expectedUci.slice(2, 4).toLowerCase(),
          promotion: expectedUci.length > 4 ? expectedUci[4].toLowerCase() : "q",
        });
        if (expMv) {
          expectedSan = expMv.san;
          expectedFenAfter = expChess.fen();
        }
      } catch {
        expectedSan = expectedUci;
      }

      const applyWrongOutcome = () => {
        if (controller.signal.aborted || !isMountedRef.current) return;
        setWrongArrow({ from, to, color: "red" });
        setStatus("wrong");
        setMoveClassification("blunder");

        if (!alreadyRated) {
          setRatedThisPuzzle(true);
          recordResult(
            currentPuzzle.id,
            currentPuzzle.rating,
            false,
            false,
            wasDaily,
            currentPuzzle.themes
          );
        }

        if (soundEnabled) {
          playChessSound("blunder", soundPack);
        }

        wrongSnapTimerRef.current = window.setTimeout(() => {
          setBoardFen(currentStepFen);
          setLastMove(null);
          setMoveClassification(null);
        }, 900);
      };

      const applyAltWinningOutcome = () => {
        if (controller.signal.aborted || !isMountedRef.current) return;
        setWrongArrow(null);
        setAltExpectedSan(expectedSan ?? expectedUci);
        setStatus("alt_winning");
        setMoveClassification("excellent");

        if (soundEnabled) {
          playChessSound("move", soundPack);
        }

        wrongSnapTimerRef.current = window.setTimeout(() => {
          setBoardFen(currentStepFen);
          setLastMove(null);
          setMoveClassification(null);
        }, 1100);
      };

      void (async () => {
        try {
          const engine = getSharedStockfishEngine();
          const userEval = await engine.evaluatePosition(
            playedFenAfter,
            10,
            1,
            2400,
            controller.signal
          );
          if (controller.signal.aborted || !isMountedRef.current) return;

          let expectedScore = null;
          if (expectedFenAfter) {
            try {
              const expEval = await engine.evaluatePosition(
                expectedFenAfter,
                10,
                1,
                2000,
                controller.signal
              );
              expectedScore = expEval.evalScore;
            } catch {
              expectedScore = null;
            }
          }
          if (controller.signal.aborted || !isMountedRef.current) return;

          const verdict = evaluateAlternativeMoveOutcome({
            playerColor: currentPlayerColor,
            isImmediateMate: false,
            userAfterScore: userEval.evalScore,
            expectedAfterScore: expectedScore,
          });

          if (verdict.verdict === "alternative_winning") {
            applyAltWinningOutcome();
          } else {
            applyWrongOutcome();
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
            return;
          }
          // Engine unavailable/timed out: fall back gracefully
          applyWrongOutcome();
        }
      })();

      return true;
    },
    [
      activePuzzle,
      activeSetup,
      status,
      awaitingAutoReply,
      solutionStepIndex,
      stepFen,
      soundEnabled,
      soundPack,
      ratedThisPuzzle,
      hintLevel,
      isDailySession,
      recordResult,
      language,
    ]
  );

  const handleHint = useCallback(() => {
    if (!activePuzzle || status === "solved" || status === "revealed") return;
    setHintLevel((prev) => (prev === 0 ? 1 : 2));
  }, [activePuzzle, status]);

  const handleReveal = useCallback(() => {
    if (!activePuzzle || !activeSetup) return;
    clearTimers();
    const expectedUci = activeSetup.solutionMoves[solutionStepIndex];
    const pair = parseUciPair(expectedUci);
    if (pair) {
      try {
        const chess = new Chess(stepFen);
        const move = chess.move({
          from: pair.from,
          to: pair.to,
          promotion:
            expectedUci && expectedUci.length > 4
              ? expectedUci[4].toLowerCase()
              : "q",
        });
        if (move) {
          setBoardFen(chess.fen());
          setLastMove({ from: move.from, to: move.to });
        }
      } catch {
        setBoardFen(stepFen);
      }
    }
    setWrongArrow(null);
    setWrongSan(null);
    setKeepGoingReplySan(null);
    setAwaitingAutoReply(false);
    setStatus("revealed");
    setMoveClassification("best");
    if (!ratedThisPuzzle) {
      setRatedThisPuzzle(true);
      recordResult(
        activePuzzle.id,
        activePuzzle.rating,
        false,
        true,
        isDailySession,
        activePuzzle.themes
      );
    }
  }, [
    activePuzzle,
    activeSetup,
    clearTimers,
    solutionStepIndex,
    stepFen,
    ratedThisPuzzle,
    isDailySession,
    recordResult,
  ]);

  const handleNextPuzzle = useCallback(() => {
    clearTimers();
    setRatingDelta(null);
    setIsDailySession(false);

    // Explicitly mark current puzzle as seen (covers skipped puzzles too!)
    if (activePuzzle?.id) {
      markPuzzleSeen(activePuzzle.id);
      commitActivity((current) => ({
        ...current,
        seenPuzzleIds: mergeSeenPuzzleIds(
          [activePuzzle.id],
          seenIdsRef.current
        ),
      }));
    }

    const excludeSet = new Set([
      ...solvedIds,
      ...seenIdsRef.current,
      ...sessionSeenIds,
      ...(activePuzzle ? [activePuzzle.id] : []),
    ]);

    try {
      // Opening-filtered sessions advance via shuffled zero-repeat deck
      if (activeOpeningTag) {
        const pool =
          activeQueue.length > 0
            ? activeQueue
            : allSeedPuzzles.filter((p) =>
                p.openingTags.some(
                  (tag) => tag.toLowerCase() === activeOpeningTag.toLowerCase()
                )
              );
        const picked = drawFromSeedDeck(`opening:${activeOpeningTag}`, pool);
        if (picked) {
          loadUnifiedPuzzle(picked);
        }
        return;
      }

      // 0ms instant serve from per-theme live prefetch queue (strictly unseen!)
      const queueKey = getPrefetchQueueKey(activeThemeId);
      const prefetched = dequeuePrefetchPuzzle(
        prefetchQueueRef.current,
        queueKey,
        excludeSet
      );
      if (prefetched) {
        loadUnifiedPuzzle(prefetched);
        schedulePrefetch(activeThemeId);
        return;
      }

      // Zero-repeat shuffled unseen deck draw (only recycles when 100% exhausted)
      const deckKey = activeThemeId ? `theme:${activeThemeId}` : "smart:__all__";
      const pool = activeThemeId
        ? seedByTheme.get(activeThemeId) ?? []
        : activeQueue.length > 0
          ? activeQueue
          : allSeedPuzzles;
      const picked =
        drawFromSeedDeck(deckKey, pool, activeThemeId) ??
        selectLocalSeedPuzzles({
          theme: activeThemeId,
          excludeIds: excludeSet,
          targetRating: rating,
          limit: 1,
          poolOverride: allSeedPuzzles,
        })[0] ??
        allSeedPuzzles[0];

      if (picked) {
        loadUnifiedPuzzle(picked);
      }
      schedulePrefetch(activeThemeId);
      maybeTopUpThemeBatch(activeThemeId, pool);
    } finally {
      setLoadingNextLive(false);
    }
  }, [
    clearTimers,
    solvedIds,
    sessionSeenIds,
    activePuzzle,
    activeOpeningTag,
    activeThemeId,
    activeQueue,
    allSeedPuzzles,
    seedByTheme,
    drawFromSeedDeck,
    markPuzzleSeen,
    commitActivity,
    rating,
    loadUnifiedPuzzle,
    schedulePrefetch,
    maybeTopUpThemeBatch,
  ]);

  const handleRetryCurrent = useCallback(() => {
    if (!activePuzzle) return;
    loadUnifiedPuzzle(activePuzzle);
  }, [activePuzzle, loadUnifiedPuzzle]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const formatSolvedRatio = (done: number, total: number) =>
    t("puzzles.hub.solvedCountTag")
      .replace("{done}", String(done))
      .replace("{total}", String(total));

  const formatReachRating = (target: number) =>
    t("puzzles.hub.reachRating").replace("{target}", String(target));

  const totalSeedSolved = useMemo(
    () => allSeedPuzzles.filter((p) => solvedSet.has(p.id)).length,
    [allSeedPuzzles, solvedSet]
  );

  const localVaultAvailableCount = useMemo(() => {
    void vaultSeenVersion;
    const seenSet = new Set(seenIdsRef.current);
    return allSeedPuzzles.filter((p) => !seenSet.has(p.id)).length;
  }, [allSeedPuzzles, vaultSeenVersion]);

  // =================== PUZZLE RUSH / SURVIVAL MODE ===================
  if (rushMode !== null) {
    return (
      <React.Suspense
        fallback={
          <div
            data-testid="puzzle-rush-loading-fallback"
            className="w-full min-h-[360px] flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)]"
          >
            <div className="w-6 h-6 rounded-full border-2 border-white/15 border-t-[#A7E16C] animate-spin" />
          </div>
        }
      >
        <LazyPuzzleRushView
          mode={rushMode}
          stats={effectiveRushStats}
          extraPuzzles={dailyLive ? [dailyPuzzle] : []}
          themeKey={themeKey}
          pieceStyle={pieceStyle}
          soundPack={soundPack}
          soundEnabled={soundEnabled}
          animationsEnabled={animationsEnabled}
          showCoordinates={showCoordinates}
          playerName={playerName}
          playerAvatarUrl={playerAvatarUrl}
          onSaveStats={handleSaveRushStats}
          onExit={() => setRushMode(null)}
        />
      </React.Suspense>
    );
  }

  // =================== SOLVER VIEW ===================
  if (activePuzzle && activeSetup) {
    const primaryThemeMeta = activeThemeId
      ? PUZZLE_THEME_CATALOG.find((m) => m.id === activeThemeId)
      : PUZZLE_THEME_CATALOG.find((m) => activePuzzle.themes.includes(m.id));
    const totalPlayerMoves = Math.max(
      1,
      Math.ceil(activeSetup.solutionMoves.length / 2)
    );
    const currentMoveStep = Math.min(
      totalPlayerMoves,
      Math.floor(solutionStepIndex / 2) + 1
    );
    const expectedUci = activeSetup.solutionMoves[solutionStepIndex];
    const bestPair = parseUciPair(expectedUci);
    const activeHintSquare =
      hintLevel >= 1 && status !== "solved" && status !== "revealed"
        ? bestPair?.from ?? null
        : null;
    const activeBestArrow =
      (status === "revealed" || hintLevel === 2) && bestPair ? bestPair : null;
    const isSolved = status === "solved";
    const isRevealed = status === "revealed";
    const isWrong = status === "wrong";
    const isAltWinning = status === "alt_winning";
    const isCheckingAlt = status === "checking";
    const isFinished = isSolved || isRevealed;
    const canAnalyzePostMove = isFinished || isWrong || isAltWinning;

    const difficultyLevel = getDifficultyFromRating(activePuzzle.rating);
    const solutionSanTokens =
      isFinished || canAnalyzePostMove
        ? buildSolutionSanTokens(activeSetup.startFen, activeSetup.solutionMoves)
        : [];
    const lastSolutionMoveSan =
      solutionSanTokens[0] ?? activeSetup.solutionMoves[0] ?? "";

    const handleSharePuzzle = () => {
      const shareLines = [
        `Mirqab Chess Puzzle (${activePuzzle.rating})`,
        activePuzzle.gameUrl ? activePuzzle.gameUrl : "",
        `FEN: ${activeSetup.startFen}`,
      ].filter(Boolean);
      const text = shareLines.join("\n");
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(text)
          .then(() => toast.success(t("puzzles.shareCopied")))
          .catch(() => toast.success(t("puzzles.shareCopied")));
      } else {
        toast.success(t("puzzles.shareCopied"));
      }
    };

    const handleOpenSolvedShareCard = () => {
      const playerTokenIdx = Math.max(0, solutionSanTokens.length - (solutionSanTokens.length % 2 === 1 ? 1 : 2));
      const winningSan =
        solutionSanTokens[playerTokenIdx] ??
        lastSolutionMoveSan ??
        "!";
      const finalUciIdx = Math.min(
        Math.max(0, activeSetup.solutionMoves.length - 1),
        playerTokenIdx
      );
      const uciPair = parseUciPair(activeSetup.solutionMoves[finalUciIdx]);
      const finalFrom = lastMove?.from ?? uciPair?.from ?? "e2";
      const finalTo = lastMove?.to ?? uciPair?.to ?? "e4";
      const isMate = winningSan.includes("#");

      const themeTitle = primaryThemeMeta
        ? getLocalizedCopy(primaryThemeMeta.title, language)
        : t("puzzles.title");

      setShareCardPayload({
        template: "move",
        fenAfter: boardFen || activeSetup.startFen,
        from: finalFrom,
        to: finalTo,
        san: winningSan,
        color: activeSetup.playerColor,
        classification: isMate ? "brilliant" : "best",
        isCheckmate: isMate,
        isPuzzleSolved: true,
        evalLabel: ratingDelta !== null ? (ratingDelta >= 0 ? `+${ratingDelta}` : `${ratingDelta}`) : `${activePuzzle.rating}`,
        playerName: playerName?.trim() || t("app.name"),
        avatarUrl: playerAvatarUrl ?? null,
        subtitle: `${themeTitle} · ${activePuzzle.rating}`,
        tacticalTag: isMate ? `${themeTitle} · ${t("shareCard.moveTitleCheckmate")}` : themeTitle,
        dateLabel: `#${activePuzzle.rating}`,
        sourcePlatform: detectShareSourcePlatform({ source: activePuzzle.source }),
        orientation: activeSetup.playerColor,
        boardTheme: themeKey,
        pieceStyle,
        showCoordinates,
      });
    };

    return (
      <div
        data-testid="curated-puzzle-solver"
        className="w-full max-w-[920px] mx-auto flex flex-col gap-3 pb-24 md:pb-6"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={handleCloseSolver}
            data-testid="puzzle-back-to-hub"
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <BackIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.backToHub")}</span>
          </button>

          <div className="min-w-0 flex-1 text-center px-1">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {activeContextLabel ||
                (primaryThemeMeta
                  ? getLocalizedCopy(primaryThemeMeta.title, language)
                  : t("section.puzzles"))}
            </div>
            <div
              className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums"
              dir="ltr"
            >
              {t("puzzles.solver.moveProgress")
                .replace("{step}", String(currentMoveStep))
                .replace("{total}", String(totalPlayerMoves))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
            <button
              type="button"
              data-testid="puzzle-theme-drawer-btn"
              aria-label={t("puzzles.hub.tabThemes")}
              onClick={() => setThemeDrawerOpen(true)}
              className="md:hidden w-8 h-8 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[#5EEAD4] flex items-center justify-center shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[#26C2A3]/35 text-xs font-bold font-mono tabular-nums text-[#5EEAD4]">
              {rating}
            </span>
            {ratingDelta !== null && ratingDelta !== 0 && (
              <motion.span
                key={`delta-${activePuzzle.id}-${ratingDelta}`}
                initial={{ opacity: 0, scale: 0.6, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 24 }}
                className={`text-xs font-extrabold font-mono tabular-nums ${
                  ratingDelta > 0 ? "text-[#5EEAD4]" : "text-[#F87171]"
                }`}
              >
                {ratingDelta > 0 ? `+${ratingDelta}` : ratingDelta}
              </motion.span>
            )}
          </div>
        </div>

        {/* Main Solver Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] gap-4 items-start justify-center">
          <div className="w-full max-w-[540px] mx-auto">
            <ChessBoard
              fen={boardFen || activeSetup.startFen}
              orientation={activeSetup.playerColor}
              themeKey={themeKey}
              pieceStyle={pieceStyle}
              lastMove={lastMove}
              moveClassification={moveClassification}
              bestMoveArrow={activeBestArrow}
              threatArrow={wrongArrow}
              hintSquare={activeHintSquare}
              showCoordinates={showCoordinates}
              animationsEnabled={animationsEnabled}
              animationKey={`${activePuzzle.id}-${solutionStepIndex}-${status}`}
              onMoveAttempt={handleMoveAttempt}
            />
          </div>

          {/* Right/Bottom Side Card */}
          <div className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white leading-snug">
                  {primaryThemeMeta
                    ? getLocalizedCopy(primaryThemeMeta.title, language)
                    : activeContextLabel ?? t("section.puzzles")}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {primaryThemeMeta
                    ? getLocalizedCopy(primaryThemeMeta.subtitle, language)
                    : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span
                  dir="ltr"
                  className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] text-[11px] font-mono tabular-nums text-white"
                >
                  {activePuzzle.rating}
                </span>
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  {activePuzzle.source.startsWith("lichess")
                    ? "Lichess"
                    : activePuzzle.source.startsWith("chesscom")
                      ? "Chess.com"
                      : t("puzzles.daily.seedBadge")}
                </span>
              </div>
            </div>

            {/* Adaptive Difficulty + Source Game link */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>
                {t("puzzles.solver.difficulty").replace(
                  "{level}",
                  t(`puzzles.difficulty.${difficultyLevel}`)
                )}
              </span>
              {activePuzzle.gameUrl && (
                <a
                  href={activePuzzle.gameUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#A7E16C] hover:underline font-medium"
                >
                  <span>{t("puzzles.solver.sourceGame")}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              )}
            </div>

            {/* Setup move caption / Turn banner */}
            <div
              data-testid="puzzle-solver-setup-caption"
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--surface-2)] text-xs font-semibold text-white"
            >
              <span
                className={`w-3 h-3 rounded-full border shrink-0 ${
                  activeSetup.playerColor === "w"
                    ? "bg-[#F3F4F6] border-white/40"
                    : "bg-[#1E1D1B] border-white/40"
                }`}
              />
              <span className="min-w-0">
                {keepGoingReplySan
                  ? renderWithLtrSan(
                      t("puzzles.solver.keepGoing"),
                      keepGoingReplySan
                    )
                  : activeSetup.setupMove
                    ? renderWithLtrSan(
                        t("puzzles.solver.setupCaption"),
                        activeSetup.setupMove.san
                      )
                    : activeSetup.playerColor === "w"
                      ? language === "ar"
                        ? "دور الأبيض — جد أفضل نقلة"
                        : language === "fr"
                          ? "Trait aux Blancs — trouvez le meilleur coup"
                          : "White to move — find the best tactic"
                      : language === "ar"
                        ? "دور الأسود — جد أفضل نقلة"
                        : language === "fr"
                          ? "Trait aux Noirs — trouvez le meilleur coup"
                          : "Black to move — find the best tactic"}
              </span>
            </div>

            {/* Status Feedback */}
            {isCheckingAlt && (
              <div
                data-testid="puzzle-checking-banner"
                className="rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] px-3 py-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]"
              >
                <Loader2 className="w-4 h-4 animate-spin text-[#F7C631] shrink-0" />
                <span>{t("puzzles.altChecking")}</span>
              </div>
            )}

            {isAltWinning && (
              <div
                data-testid="puzzle-alt-winning-banner"
                className="rounded-lg bg-[#26C2A3]/15 border border-[#26C2A3]/45 px-3 py-2.5 flex items-start gap-2 text-xs font-semibold text-[#5EEAD4]"
              >
                <Sparkles className="w-4 h-4 text-[#26C2A3] shrink-0 mt-0.5" />
                <span>
                  {renderWithLtrSan(
                    t("puzzles.altWinning").replace("{move}", "{san}"),
                    altExpectedSan ?? expectedUci ?? ""
                  )}
                </span>
              </div>
            )}

            {isWrong && (
              <div className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 px-3 py-2.5 flex items-start gap-2 text-xs text-[#FECACA]">
                <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                <span>
                  {renderWithLtrSan(
                    t("puzzles.hub.themeWrong"),
                    wrongSan ?? ""
                  )}
                </span>
              </div>
            )}

            {isSolved && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 460, damping: 26 }}
                className="rounded-lg bg-[#26C2A3]/15 border border-[#26C2A3]/45 px-3 py-2.5 flex items-center gap-2 text-xs font-bold text-[#5EEAD4]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {renderWithLtrSan(
                    t("puzzles.hub.themeCorrect"),
                    lastSolutionMoveSan
                  )}
                </span>
              </motion.div>
            )}

            {isRevealed && (
              <div className="rounded-lg bg-[#F7C631]/12 border border-[#F7C631]/35 px-3 py-2.5 text-xs font-bold text-[#FDE68A]">
                <span dir="ltr" className="font-mono">
                  {solutionSanTokens.join(" ")}
                </span>
              </div>
            )}

            {isFinished && solutionSanTokens.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums"
                dir="ltr"
              >
                {solutionSanTokens.map((san, idx) => (
                  <span
                    key={`${san}-${idx}`}
                    className={`px-2 py-0.5 rounded-md ${
                      idx % 2 === 0
                        ? "bg-[#81B64C]/25 text-[#A7E16C] font-bold"
                        : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                    }`}
                  >
                    {san}
                  </span>
                ))}
              </div>
            )}

            {/* Opening tags */}
            {activePuzzle.openingTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activePuzzle.openingTags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] text-[10px] font-medium text-[var(--text-muted)]"
                  >
                    {tag.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              {!isFinished ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleHint}
                      data-testid="puzzle-hint-btn"
                      className="flex-1 min-w-[96px] min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Lightbulb className="w-4 h-4 text-[#F7C631] shrink-0" />
                      <span>{t("puzzles.hint")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReveal}
                      data-testid="puzzle-reveal-btn"
                      className="flex-1 min-w-[104px] min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                      <span>{t("puzzles.solution")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextPuzzle}
                      data-testid="puzzle-skip-btn"
                      title={t("puzzles.solver.nextLiveBtn")}
                      className="min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    >
                      {isRtl ? (
                        <ArrowLeft className="w-4 h-4 shrink-0" />
                      ) : (
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                  </div>
                  {(isWrong || isAltWinning) && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAnalysisOpen(true)}
                        data-testid="puzzle-analyze-btn"
                        className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-[#81B64C]/18 hover:bg-[#81B64C]/28 border border-[#81B64C]/50 text-[#B7E981] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Search className="w-4 h-4 shrink-0" />
                        <span>{t("puzzles.analyzeBtn")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSharePuzzle}
                        data-testid="puzzle-share-btn"
                        className="min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Share2 className="w-4 h-4 shrink-0" />
                        <span>{t("puzzles.shareBtn")}</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAnalysisOpen(true)}
                      data-testid="puzzle-analyze-btn"
                      className="flex-1 min-w-[100px] min-h-[42px] px-3 py-2 rounded-lg bg-[#81B64C]/18 hover:bg-[#81B64C]/28 border border-[#81B64C]/50 text-[#B7E981] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Search className="w-4 h-4 shrink-0" />
                      <span>{t("puzzles.analyzeBtn")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={isSolved ? handleOpenSolvedShareCard : handleSharePuzzle}
                      data-testid="puzzle-share-btn"
                      className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                        isSolved
                          ? "bg-[#26C2A3]/18 hover:bg-[#26C2A3]/28 border-[#26C2A3]/45 text-[#5EEAD4]"
                          : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border-subtle)] text-white"
                      }`}
                    >
                      <Share2 className="w-4 h-4 shrink-0" />
                      <span>{isSolved ? t("shareCard.resultAction") : t("puzzles.shareBtn")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRetryCurrent}
                      className="min-h-[42px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      aria-label={t("puzzles.analysis.reset")}
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextPuzzle}
                    data-testid="puzzle-next-btn"
                    className="w-full min-h-[44px] px-4 py-2 rounded-lg btn-chess-primary text-sm font-bold flex items-center justify-center gap-2"
                  >
                    {loadingNextLive ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{t("puzzles.solver.nextLiveBtn")}</span>
                      </>
                    ) : (
                      <span>{t("puzzles.solver.nextLiveBtn")}</span>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <p
          data-testid="puzzle-attribution-footer"
          className="text-center text-[11px] text-[var(--text-muted)] pt-2"
        >
          {t("attribution.openData")}
        </p>

        <ShareCardModal
          open={shareCardPayload !== null}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setShareCardPayload(null);
          }}
          payload={shareCardPayload}
        />

        {/* Mobile Quick Theme Selector Drawer (vaul) */}
        <Drawer.Root open={themeDrawerOpen} onOpenChange={setThemeDrawerOpen}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md" />
            <Drawer.Content
              data-testid="puzzle-theme-drawer"
              className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg rounded-t-3xl bg-[#262522] border border-white/15 shadow-[var(--shadow-elevated)] outline-none max-h-[75vh] flex flex-col"
            >
              <div className="p-4 pt-3 border-b border-[var(--border-subtle)] space-y-2 shrink-0">
                <div className="w-10 h-1.5 rounded-full bg-white/25 mx-auto" />
                <Drawer.Title className="text-center text-sm font-extrabold text-white">
                  {t("puzzles.hub.tabThemes")}
                </Drawer.Title>
              </div>
              <div className="overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] grid grid-cols-2 gap-2">
                {PUZZLE_THEME_CATALOG.map((meta) => {
                  const active = activeThemeId === meta.id;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => {
                        setThemeDrawerOpen(false);
                        openThemeQueue(meta.id);
                      }}
                      className={`px-3 py-2.5 rounded-xl text-start interactive-surface ${
                        active
                          ? "bg-[#26C2A3]/18 border border-[#26C2A3]/50 text-[#5EEAD4]"
                          : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border border-transparent text-white"
                      }`}
                    >
                      <div className="text-xs font-bold truncate">
                        {getLocalizedCopy(meta.title, language)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                        {getLocalizedCopy(meta.subtitle, language)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>

        {analysisOpen && (
          <PuzzleAnalysisModal
            puzzle={activePuzzle}
            startFen={activeSetup.startFen}
            initialOrientation={activeSetup.playerColor}
            solutionSanTokens={solutionSanTokens}
            setupMove={activeSetup.setupMove}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            soundPack={soundPack}
            soundEnabled={soundEnabled}
            animationsEnabled={animationsEnabled}
            showCoordinates={showCoordinates}
            onClose={() => setAnalysisOpen(false)}
            onPlayFromFen={onPlayPositionVsBot}
          />
        )}
      </div>
    );
  }

  // =================== HUB VIEW ===================
  return (
    <div
      data-testid="puzzles-hub-view"
      className="w-full max-w-[1120px] mx-auto flex flex-col gap-3.5 pb-36 md:pb-10"
    >
      {/* Puzzle Rush / Survival Highlight Card */}
      <section
        data-testid="puzzle-rush-hub-card"
        className="w-full rounded-xl bg-gradient-to-r from-[#342B1E] via-[#2A2621] to-[#262522] border border-[#F7C631]/40 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#F7C631]/18 border border-[#F7C631]/40 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-[#F7C631] fill-[#F7C631]/25" />
          </div>
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                {t("puzzles.rush.title")}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("puzzles.rush.subtitle")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <Trophy className="w-3.5 h-3.5 text-[#F7C631] shrink-0" />
                <span>{t("puzzles.rush.bestBlitz3")}:</span>
                <strong
                  data-testid="puzzle-rush-best-blitz3"
                  dir="ltr"
                  className="font-mono tabular-nums text-white font-bold"
                >
                  {effectiveRushStats.bestBlitz3}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <InfinityIcon className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
                <span>{t("puzzles.rush.bestSurvival")}:</span>
                <strong
                  data-testid="puzzle-rush-best-survival"
                  dir="ltr"
                  className="font-mono tabular-nums text-white font-bold"
                >
                  {effectiveRushStats.bestSurvival}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="puzzle-rush-start-blitz3"
            onClick={() => setRushMode("blitz3")}
            className="flex-1 sm:flex-initial min-h-[42px] px-3.5 sm:px-4 py-2 rounded-lg btn-chess-primary text-xs sm:text-sm font-extrabold whitespace-nowrap flex items-center justify-center gap-1.5"
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{t("puzzles.rush.blitz3Btn")}</span>
          </button>
          <button
            type="button"
            data-testid="puzzle-rush-start-survival"
            onClick={() => setRushMode("survival")}
            className="flex-1 sm:flex-initial min-h-[42px] px-3.5 sm:px-4 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[#5EEAD4]/40 text-[#5EEAD4] text-xs sm:text-sm font-extrabold whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
          >
            <InfinityIcon className="w-4 h-4 shrink-0" />
            <span>{t("puzzles.rush.survivalBtn")}</span>
          </button>
        </div>
      </section>

      {/* Rating Goal Bar */}
      <section
        data-testid="puzzle-rating-goal-bar"
        className="w-full rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3.5 sm:p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F7C631]/15 border border-[#F7C631]/30 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#F7C631]" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {t("puzzles.hub.ratingTitle")}
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="puzzle-current-rating"
                  dir="ltr"
                  className="text-xl sm:text-2xl font-extrabold text-white font-mono tabular-nums leading-none"
                >
                  {rating}
                </span>
                <span className="text-xs text-[#A7E16C] font-semibold truncate">
                  {formatReachRating(milestone.nextMilestone)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1.5" dir="ltr">
              <Target className="w-4 h-4 text-[var(--text-muted)] hidden sm:block" />
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {rating} / {milestone.nextMilestone}
              </span>
            </div>
            <div
              data-testid="puzzle-vault-counter"
              className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]"
            >
              <span className="font-medium text-[#A7E16C]">
                {t("puzzles.vault.inventory").replace(
                  "{count}",
                  String(localVaultAvailableCount)
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t("puzzles.vault.solved").replace(
                  "{count}",
                  String(solvedSet.size)
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Progress track */}
        <div
          dir="ltr"
          style={{ direction: "ltr" }}
          className="w-full h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#699A3B] via-[#81B64C] to-[#A7E16C] transition-all duration-300"
            style={{ width: `${milestone.progressPct}%` }}
          />
        </div>

        {/* Milestone shield strip */}
        <div
          dir="ltr"
          style={{ direction: "ltr" }}
          className="flex flex-row items-center justify-between gap-1 px-0.5"
        >
          {RATING_MILESTONES.map((step) => {
            const reached = rating >= step;
            const isNext = step === milestone.nextMilestone && !reached;
            return (
              <div key={step} className="flex items-center gap-1 min-w-0">
                <Shield
                  className={`w-3.5 h-3.5 shrink-0 ${
                    reached
                      ? "text-[#F7C631] fill-[#F7C631]/25"
                      : isNext
                        ? "text-[#A7E16C]"
                        : "text-[var(--text-muted)]/45"
                  }`}
                />
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold ${
                    reached
                      ? "text-[#F7C631]"
                      : isNext
                        ? "text-white"
                        : "text-[var(--text-muted)]/60"
                  }`}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Puzzle Banner */}
      <section
        data-testid="daily-puzzle-banner"
        className="w-full rounded-xl bg-gradient-to-r from-[#2D3B24] via-[#273124] to-[#262522] border border-[#81B64C]/40 p-3 sm:p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border border-black/40 shrink-0">
            <MiniChessBoard
              fen={dailyPreview.fen}
              orientation={dailyPreview.orientation}
              themeKey={themeKey}
              pieceStyle={pieceStyle}
              lastMove={dailyPreview.lastMove}
            />
          </div>
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-white">
                <Calendar className="w-4 h-4 text-[#A7E16C] shrink-0" />
                <span>{t("puzzles.daily.title")}</span>
              </span>
              <span
                dir="ltr"
                className="text-[11px] font-mono tabular-nums font-bold text-[#F7C631]"
              >
                {dailyPuzzle.rating}
              </span>
              <span className="text-[10px] font-semibold text-[#A7E16C]/90">
                {dailyLoading
                  ? "..."
                  : dailyLive
                    ? t("puzzles.daily.liveBadge")
                    : t("puzzles.daily.seedBadge")}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              {isDailySolvedToday ? (
                <span className="inline-flex items-center gap-1 text-[#A7E16C] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t("puzzles.daily.solved")}</span>
                </span>
              ) : (
                <span dir="ltr" className="font-mono text-[11px] text-[var(--text-muted)]">
                  {todayKey}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="daily-puzzle-play-btn"
          onClick={openDailyPuzzle}
          className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg btn-chess-primary text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5 fill-current shrink-0" />
          <span>{t("puzzles.daily.play")}</span>
        </button>
      </section>

      {/* Mode Switcher: Themes | By Opening | My Blunders */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        <div
          role="tablist"
          aria-label={t("section.puzzles")}
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)] min-w-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "themes"}
            data-testid="puzzles-mode-themes"
            onClick={() => setMode("themes")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === "themes"
                ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <Puzzle className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.tabThemes")}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "openings"}
            data-testid="puzzles-mode-openings"
            onClick={() => setMode("openings")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === "openings"
                ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.tabByOpening")}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "blunders"}
            data-testid="puzzles-mode-blunders"
            onClick={() => setMode("blunders")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === "blunders"
                ? "bg-[var(--accent-primary)] text-white font-bold shadow-xs"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{t("puzzles.hub.tabMyBlunders")}</span>
            {(dueBlunderCount > 0 || puzzles.length > 0) && (
              <span
                dir="ltr"
                className={`font-mono tabular-nums text-[10px] ${
                  mode === "blunders" ? "text-white/90" : "text-[#A7E16C]"
                }`}
              >
                {dueBlunderCount > 0 ? dueBlunderCount : puzzles.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mode Content */}
      {mode === "blunders" ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-end">
            <button
              type="button"
              data-testid="harvest-my-games-btn"
              disabled={harvesting}
              onClick={() => void handleHarvestFromMyGames()}
              className="px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors shadow-sm"
            >
              {harvesting ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 shrink-0" />
              )}
              <span>
                {harvesting && harvestProgress
                  ? t("puzzles.harvest.loading")
                      .replace("{current}", String(harvestProgress.current))
                      .replace("{total}", String(harvestProgress.total))
                  : t("puzzles.harvest.btn")}
              </span>
            </button>
          </div>
          <PuzzleTrainerModal
            open={true}
            embedded={true}
            puzzles={puzzles}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            soundPack={soundPack}
            soundEnabled={soundEnabled}
            animationsEnabled={animationsEnabled}
            showCoordinates={showCoordinates}
            isSignedIn={isSignedIn}
            onClose={() => setMode("themes")}
            onUpdatePuzzle={handleWrappedUpdatePuzzle}
            onDeletePuzzle={onDeletePuzzle}
          />
        </div>
      ) : mode === "openings" ? (
        <>
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm sm:text-base font-bold text-white">
              {t("puzzles.opening.heading")}
            </h2>
          </div>

          <div
            data-testid="puzzle-openings-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            {openingCatalogWithCounts.map((item) => {
              const label = getLocalizedCopy(item.label, language);
              return (
                <button
                  key={item.tag}
                  type="button"
                  data-testid={`puzzle-opening-card-${item.tag}`}
                  onClick={() => openOpeningQueue(item.tag, label)}
                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 text-start transition-colors ${
                    item.isWeakest
                      ? "bg-[#2C3724] hover:bg-[#35422B] border-[#81B64C]/55"
                      : "bg-[var(--surface-1)] hover:bg-[var(--surface-2)] border-[var(--border-subtle)] hover:border-[#81B64C]/45"
                  }`}
                >
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] font-bold text-[#A7E16C] shrink-0"
                      >
                        {item.ecoPrefix}
                      </span>
                      <span className="text-sm font-bold text-white truncate">
                        {label}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">
                      {t("puzzles.opening.countTag").replace(
                        "{count}",
                        String(item.count)
                      )}
                    </span>
                  </div>

                  {item.isWeakest ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F7C631] shrink-0">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{t("puzzles.opening.weakestTag")}</span>
                    </span>
                  ) : (
                    <Play className="w-4 h-4 text-[#A7E16C] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {t("puzzles.hub.themesHeading")}
              </h2>
              <span
                title={t("puzzles.hub.noRepeatHint")}
                className="text-[11px] text-[var(--text-muted)] hover:text-white cursor-help truncate hidden sm:inline"
              >
                {t("puzzles.hub.noRepeatTooltip")}
              </span>
            </div>
            <span
              dir="ltr"
              title={t("puzzles.hub.noRepeatHint")}
              className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0"
            >
              {formatSolvedRatio(totalSeedSolved, allSeedPuzzles.length)}
            </span>
          </div>

          <div
            data-testid="puzzle-themes-grid"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3"
          >
            {PUZZLE_THEME_CATALOG.map((theme) => {
              const list = seedByTheme.get(theme.id) ?? [];
              if (list.length === 0) return null;

              const preview = getThemeCardPreview(theme.id, list[0]);
              const doneCount = list.filter((p) => solvedSet.has(p.id)).length;
              const isRecommended = recommendedThemes.has(theme.id);

              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`puzzle-theme-card-${theme.id}`}
                  onClick={() => openThemeQueue(theme.id)}
                  className="group rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[#81B64C]/60 p-2.5 flex flex-col gap-2 text-start transition-colors shadow-xs"
                >
                  <div className="flex items-start justify-between gap-1.5 min-h-[20px]">
                    <span className="text-xs sm:text-sm font-bold text-white leading-tight line-clamp-2">
                      {getLocalizedCopy(theme.title, language)}
                    </span>
                    {doneCount === list.length && list.length > 0 && (
                      <CheckCircle2 className="w-4 h-4 text-[#A7E16C] shrink-0" />
                    )}
                  </div>

                  {preview && (
                    <div className="w-full aspect-square rounded-lg overflow-hidden border border-black/30">
                      <MiniChessBoard
                        fen={preview.fen}
                        orientation={preview.orientation}
                        themeKey={themeKey}
                        pieceStyle={pieceStyle}
                        cropWindow={preview.cropWindow}
                        arrows={preview.arrows}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1 min-h-[18px]">
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]"
                    >
                      {formatSolvedRatio(doneCount, list.length)}
                    </span>
                    {isRecommended && (
                      <span
                        data-testid={`puzzle-recommended-${theme.id}`}
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#A7E16C] whitespace-nowrap truncate max-w-[110px]"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {t("puzzles.hub.recommendedBadge")}
                        </span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Floating primary Start Solving button above mobile bottom nav */}
          <div className="fixed bottom-[calc(var(--bottom-nav-height,56px)+12px+env(safe-area-inset-bottom))] inset-x-4 md:sticky md:bottom-4 md:inset-x-auto md:mx-auto md:w-full md:max-w-xs z-30 pointer-events-none flex justify-center">
            <button
              type="button"
              data-testid="puzzle-start-solving-cta"
              onClick={openSmartQueue}
              className="pointer-events-auto w-full max-w-sm min-h-[48px] px-6 py-3 rounded-xl btn-chess-primary text-sm sm:text-base font-extrabold shadow-[0_8px_28px_rgba(0,0,0,0.48)] flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{t("puzzles.hub.startSolvingCta")}</span>
            </button>
          </div>
        </>
      )}

      {/* Open Data Attribution Footer */}
      <footer
        data-testid="puzzle-attribution-footer"
        className="text-center text-[11px] text-[var(--text-muted)] pt-2 px-2"
      >
        {t("attribution.openData")}
      </footer>
    </div>
  );
}
