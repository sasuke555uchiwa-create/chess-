import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FlipVertical2,
  History,
  Import,
  Navigation,
  Pause,
  Play,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AnalyzedMove,
  EvalScore,
  GameReviewResult,
  PlayerProfileInfo,
} from "@shared/chess";
import {
  analyzeGameWithStockfish,
  computeMaterialSummary,
  getSharedStockfishEngine,
  StockfishWorkerEngine,
  type EngineLine,
} from "@/lib/chessEngine";
import { detectOpening } from "@/lib/openingBook";
import {
  exportAnnotatedPgn,
  parsePgnGame,
  SAMPLE_TRAINING_PGN,
  type ParsedGame,
} from "@/lib/pgnUtils";
import {
  BOARD_THEMES,
  deleteReviewFromHistory,
  loadPreferences,
  loadSavedReviews,
  PIECE_STYLES,
  playChessSound,
  savePreferences,
  saveReviewToHistory,
  SOUND_PACKS,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
  type StudioPreferences,
} from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";
import { ChessPieceSvg } from "@/components/ChessPieces";
import { EvalBar } from "@/components/EvalBar";
import { ImportPanel, type LoadedGameMeta } from "@/components/ImportPanel";
import { MirqabLogo } from "@/components/MirqabLogo";
import { PlayerCrest, PlayerTitleBadge } from "@/components/PlayerCrest";
import { ReviewPanel, type RetryState } from "@/components/ReviewPanel";

type ActiveModal = "import" | "history" | "settings" | null;

interface BranchStep {
  fen: string;
  from: string;
  to: string;
}

export default function Home() {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [pgnInput, setPgnInput] = useState("");

  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadPreferences());
  const [history, setHistory] = useState<GameReviewResult[]>(() =>
    loadSavedReviews()
  );

  const [parsedGame, setParsedGame] = useState<ParsedGame>(() =>
    parsePgnGame(SAMPLE_TRAINING_PGN)
  );
  const [review, setReview] = useState<GameReviewResult | null>(null);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [orientation, setOrientation] = useState<"w" | "b">("w");

  // Multi-step branch stack + Coach follow-up playback + Auto-play + Retry Challenge
  const [branchStack, setBranchStack] = useState<BranchStep[]>([]);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isPlayingFollowUp, setIsPlayingFollowUp] = useState(false);
  const [retryState, setRetryState] = useState<RetryState | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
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

  const abortRef = useRef<AbortController | null>(null);
  const freeEngineRef = useRef<StockfishWorkerEngine | null>(null);
  const followUpTimersRef = useRef<number[]>([]);

  const clearFollowUpTimers = useCallback(() => {
    for (const id of followUpTimersRef.current) {
      window.clearTimeout(id);
    }
    followUpTimersRef.current = [];
    setIsPlayingFollowUp(false);
  }, []);

  const updatePrefs = useCallback((patch: Partial<StudioPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get("share");
    if (!shareId) return;

    fetch(`/api/reviews/share/${encodeURIComponent(shareId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { review?: GameReviewResult } | null) => {
        if (!data?.review) return;
        const shared = data.review;
        setParsedGame(parsePgnGame(shared.pgn));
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
        setBranchStack([]);
        toast.success("تم تحميل المراجعة المشتركة بنجاح.");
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
      abortRef.current?.abort();
      freeEngineRef.current?.terminate();
    };
  }, [clearFollowUpTimers]);

  const detectedOpening = useMemo(() => {
    if (parsedGame.headers.FEN) return null;
    return detectOpening(parsedGame.moves.map((m) => m.san));
  }, [parsedGame]);

  const activeStep = useMemo(() => {
    if (currentPly <= 0) return null;
    return parsedGame.moves[currentPly - 1] ?? null;
  }, [parsedGame.moves, currentPly]);

  const latestBranch =
    branchStack.length > 0 ? branchStack[branchStack.length - 1] : null;

  const activeFen = useMemo(() => {
    if (latestBranch) return latestBranch.fen;
    if (activeStep) return activeStep.fenAfter;
    return parsedGame.initialFen || DEFAULT_POSITION;
  }, [latestBranch, activeStep, parsedGame.initialFen]);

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
    if (!review || latestBranch || currentPly <= 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [review, latestBranch, currentPly]);

  const activeEvalScore = useMemo<EvalScore>(() => {
    if (latestBranch) return liveEval;
    if (currentAnalyzedMove) return currentAnalyzedMove.evalAfter;
    if (review && currentPly === 0 && review.moves[0]) {
      return review.moves[0].evalBefore;
    }
    return liveEval;
  }, [latestBranch, currentAnalyzedMove, review, currentPly, liveEval]);

  const { bestMoveArrow, threatArrow } = useMemo(() => {
    // Hide engine arrows while user is attempting a Retry Challenge!
    if (retryState?.active && retryState.status !== "solved") {
      return { bestMoveArrow: null, threatArrow: null };
    }
    if (!prefs.showBestMoveArrow) {
      return { bestMoveArrow: null, threatArrow: null };
    }

    if (latestBranch) {
      const uci = freeLines[0]?.pvUci[0];
      return {
        bestMoveArrow: uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null,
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
    latestBranch,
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

    let cancelled = false;
    const controller = new AbortController();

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
    };
  }, [activeFen, isAnalyzing, activeBoardStatus.isCheckmate, activeBoardStatus.isDraw]);

  const navigateToPly = useCallback(
    (targetPly: number) => {
      clearFollowUpTimers();
      setRetryState(null);
      const clamped = Math.max(0, Math.min(parsedGame.moves.length, targetPly));
      setBranchStack([]);
      setCurrentPly(clamped);

      if (clamped > 0) {
        const step = parsedGame.moves[clamped - 1];
        if (step) {
          if (step.san.includes("#")) {
            playChessSound("end", prefs.soundEnabled, prefs.soundPack);
          } else if (step.san.includes("+")) {
            playChessSound("check", prefs.soundEnabled, prefs.soundPack);
          } else if (step.san.startsWith("O-O")) {
            playChessSound("castle", prefs.soundEnabled, prefs.soundPack);
          } else if (step.san.includes("x")) {
            playChessSound("capture", prefs.soundEnabled, prefs.soundPack);
          } else {
            playChessSound("move", prefs.soundEnabled, prefs.soundPack);
          }

          const analyzedCls = review?.moves[clamped - 1]?.classification;
          if (analyzedCls === "brilliant") {
            playChessSound("brilliant", prefs.soundEnabled, prefs.soundPack);
          } else if (analyzedCls === "blunder") {
            playChessSound("blunder", prefs.soundEnabled, prefs.soundPack);
          }
        }
      }
    },
    [
      clearFollowUpTimers,
      parsedGame.moves,
      prefs.soundEnabled,
      prefs.soundPack,
      review,
    ]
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
    async (rawPgn: string, autoAnalyze = true, meta?: LoadedGameMeta) => {
      setEngineError(null);
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setRetryState(null);

      let nextGame: ParsedGame;
      try {
        nextGame = parsePgnGame(rawPgn);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "تعذّر قراءة نص PGN.";
        setEngineError(msg);
        toast.error(msg);
        return;
      }

      abortRef.current?.abort();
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
      setBranchStack([]);
      setCurrentPly(0);
      setActiveModal(null);

      if (!autoAnalyze) {
        toast.success("تم تحميل المباراة للاستعراض.");
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsAnalyzing(true);
      setAnalysisProgress({
        done: 0,
        total: nextGame.moves.length + 1,
        phaseLabelAr: `المسح الأولي (عمق ${prefs.analysisDepth})`,
      });

      try {
        const sharedEngine =
          freeEngineRef.current ?? getSharedStockfishEngine();
        freeEngineRef.current = sharedEngine;
        const result = await analyzeGameWithStockfish(
          nextGame.pgn,
          { depth: prefs.analysisDepth, engine: sharedEngine },
          (done, total, phaseLabelAr) =>
            setAnalysisProgress({ done, total, phaseLabelAr }),
          controller.signal
        );

        if (controller.signal.aborted) return;
        const latestProfiles = playerProfilesRef.current;
        const enrichedResult: GameReviewResult = {
          ...result,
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
        toast.success("اكتمل تحليل المباراة بنجاح.");
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error
            ? err.message
            : "تعذّر إكمال التحليل عبر Stockfish.";
        setEngineError(msg);
        toast.error(msg);
      } finally {
        if (!controller.signal.aborted) {
          setIsAnalyzing(false);
        }
      }
    },
    [clearFollowUpTimers, prefs.analysisDepth]
  );

  const handleCancelAnalysis = useCallback(() => {
    abortRef.current?.abort();
    setIsAnalyzing(false);
    toast.info("تم إيقاف التحليل.");
  }, []);

  const handleStartRetry = useCallback(
    (move: AnalyzedMove) => {
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setCurrentPly(move.ply - 1);
      setBranchStack([]);
      setRetryState({
        active: true,
        targetPly: move.ply,
        status: "prompt",
        messageAr: `حاول إيجاد النقلة الأفضل ل${move.color === "w" ? "لأبيض" : "لأسود"} بدلًا من ${move.san}.`,
      });
    },
    [clearFollowUpTimers]
  );

  const handleShowFollowUp = useCallback(
    (move: AnalyzedMove) => {
      if (!move.pvUci || move.pvUci.length === 0) return;
      setIsAutoPlaying(false);
      clearFollowUpTimers();
      setRetryState(null);
      setCurrentPly(move.ply - 1);
      setBranchStack([]);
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
          setBranchStack(sequence.slice(0, idx + 1));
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
            setBranchStack([{ fen: board.fen(), from: move.from, to: move.to }]);
            playChessSound("castle", prefs.soundEnabled, prefs.soundPack);
            setRetryState({
              active: true,
              targetPly: targetMove.ply,
              status: "solved",
              messageAr: `أحسنت! ${targetMove.bestMoveSan} هي النقلة الأفضل في هذا الموقف.`,
            });
            return true;
          } else {
            playChessSound("move", prefs.soundEnabled, prefs.soundPack);
            setRetryState({
              active: true,
              targetPly: retryState.targetPly,
              status: "wrong",
              messageAr: `النقلة ${move.san} ليست الأدق هنا. جرّب نقلة أخرى أو اضغط «إنهاء التحدي».`,
            });
            return false;
          }
        }

        const nextMainMove = parsedGame.moves[currentPly];
        if (
          branchStack.length === 0 &&
          nextMainMove &&
          nextMainMove.from === move.from &&
          nextMainMove.to === move.to &&
          (!move.promotion || nextMainMove.uci.endsWith(move.promotion))
        ) {
          navigateToPly(currentPly + 1);
          return true;
        }

        setBranchStack((prev) => [
          ...prev,
          { fen: board.fen(), from: move.from, to: move.to },
        ]);

        if (board.isGameOver()) {
          playChessSound("end", prefs.soundEnabled, prefs.soundPack);
        } else if (board.inCheck()) {
          playChessSound("check", prefs.soundEnabled, prefs.soundPack);
        } else if (move.isCapture()) {
          playChessSound("capture", prefs.soundEnabled, prefs.soundPack);
        } else {
          playChessSound("move", prefs.soundEnabled, prefs.soundPack);
        }
        return true;
      } catch {
        return false;
      }
    },
    [
      activeFen,
      branchStack.length,
      currentPly,
      navigateToPly,
      parsedGame.moves,
      prefs.soundEnabled,
      prefs.soundPack,
      retryState,
      review,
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
          promotion:
            move.bestMoveUci.length > 4 ? move.bestMoveUci[4] : "q",
        });
        if (!played) return;
        setCurrentPly(move.ply - 1);
        setBranchStack([{ fen: board.fen(), from: played.from, to: played.to }]);
        if (board.inCheck()) {
          playChessSound("check", prefs.soundEnabled, prefs.soundPack);
        } else if (played.isCapture()) {
          playChessSound("capture", prefs.soundEnabled, prefs.soundPack);
        } else {
          playChessSound("move", prefs.soundEnabled, prefs.soundPack);
        }
      } catch {
        // ignore invalid branch move
      }
    },
    [clearFollowUpTimers, prefs.soundEnabled, prefs.soundPack]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeModal) {
        e.preventDefault();
        setActiveModal(null);
        return;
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
        setIsAutoPlaying(false);
        navigateToPly(currentPly + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIsAutoPlaying(false);
        if (branchStack.length > 0) {
          setBranchStack((prev) => prev.slice(0, -1));
        } else {
          navigateToPly(currentPly - 1);
        }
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
    activeModal,
    bestMoveArrow,
    branchStack.length,
    currentPly,
    handleApplyBestMove,
    navigateToPly,
    parsedGame.moves.length,
  ]);

  const handleCopyFen = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeFen);
      toast.success("تم نسخ FEN للموضع الحالي.");
    } catch {
      toast.error("تعذّر النسخ إلى الحافظة.");
    }
  }, [activeFen]);

  const handleExportAnnotatedPgn = useCallback(() => {
    if (!review || isAnalyzing) return;
    const annotated = exportAnnotatedPgn(review);
    const blob = new Blob([annotated], { type: "application/x-chess-pgn" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mirqab-review-${review.id}.pgn`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("تم تنزيل ملف PGN المعلّق.");
  }, [review, isAnalyzing]);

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
          title: `مِرقاب الشطرنج — ${review.white.name} × ${review.black.name}`,
          text: `مراجعة مباراة بدقة ${review.white.accuracy}% مقابل ${review.black.accuracy}%`,
          url: shareUrl,
        });
        return;
      }

      await navigator.clipboard.writeText(shareUrl);
      toast.success("تم نسخ رابط مشاركة التحليل إلى الحافظة.");
    } catch {
      toast.error("تعذّر إنشاء رابط المشاركة.");
    }
  }, [review]);

  const boardLastMove = useMemo(() => {
    if (latestBranch) {
      return { from: latestBranch.from, to: latestBranch.to };
    }
    if (activeStep) {
      return { from: activeStep.from, to: activeStep.to };
    }
    return null;
  }, [latestBranch, activeStep]);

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

  const handleUndoBranch = useCallback(() => {
    setBranchStack((prev) => prev.slice(0, -1));
  }, []);

  const handleExitBranch = useCallback(() => {
    clearFollowUpTimers();
    setBranchStack([]);
  }, [clearFollowUpTimers]);

  const handleStepFirst = useCallback(() => {
    setIsAutoPlaying(false);
    navigateToPly(0);
  }, [navigateToPly]);

  const handleStepPrev = useCallback(() => {
    setIsAutoPlaying(false);
    if (branchStack.length > 0) {
      setBranchStack((prev) => prev.slice(0, -1));
    } else {
      navigateToPly(currentPly - 1);
    }
  }, [branchStack.length, currentPly, navigateToPly]);

  const handleStepNext = useCallback(() => {
    setIsAutoPlaying(false);
    navigateToPly(currentPly + 1);
  }, [currentPly, navigateToPly]);

  const handleStepLast = useCallback(() => {
    setIsAutoPlaying(false);
    navigateToPly(parsedGame.moves.length);
  }, [navigateToPly, parsedGame.moves.length]);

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

  const topSide: "w" | "b" = orientation === "w" ? "b" : "w";
  const bottomSide: "w" | "b" = orientation;

  const topPlayerName =
    topSide === "b"
      ? parsedGame.headers.Black || "الأسود"
      : parsedGame.headers.White || "الأبيض";
  const bottomPlayerName =
    bottomSide === "w"
      ? parsedGame.headers.White || "الأبيض"
      : parsedGame.headers.Black || "الأسود";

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
      latestBranch ||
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
    latestBranch,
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
      <header className="h-14 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] sticky top-0 z-30 shrink-0">
        <div className="max-w-[1360px] mx-auto w-full h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          {/* Logo Right (RTL Start) */}
          <div className="flex items-center gap-2 shrink-0">
            <MirqabLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <h1 className="text-sm sm:text-base font-bold text-white whitespace-nowrap">
              <span className="sm:hidden">مِرقاب</span>
              <span className="hidden sm:inline">مِرقاب الشطرنج</span>
            </h1>
          </div>

          {/* Action Buttons Left (RTL End) */}
          <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal("import")}
              className="btn-chess-primary px-2.5 py-1.5 text-xs sm:px-3.5 sm:text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Import className="w-3.5 h-3.5 shrink-0" />
              <span>استيراد مباراة</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("history")}
              aria-label="السجل"
              className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">السجل</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("settings")}
              aria-label="التخصيص"
              className="btn-chess-secondary px-2 py-1.5 sm:px-2.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">التخصيص</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePrefs({ soundEnabled: !prefs.soundEnabled })
              }
              title={prefs.soundEnabled ? "كتم الصوت" : "تفعيل الصوت"}
              aria-label={prefs.soundEnabled ? "كتم الصوت" : "تفعيل الصوت"}
              className="btn-chess-secondary p-2 text-[var(--accent-primary)] shrink-0"
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main 2-Column Balanced Workspace */}
      <div className="flex-1 w-full max-w-[1360px] mx-auto px-3 sm:px-6 py-3 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)] gap-5 items-start">
        {/* Column 1: Board Stage */}
        <main className="w-full flex flex-col items-center justify-start">
          <div className="w-full max-w-[min(560px,calc(100vh-260px))] mx-auto flex flex-col gap-2">
            {engineError && (
              <div
                role="alert"
                className="w-full rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/50 px-3.5 py-2.5 text-xs text-[#FECACA]"
              >
                {engineError}
              </div>
            )}

            {/* Top Player Bar */}
            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <PlayerCrest
                  side={topSide}
                  size="sm"
                  avatarUrl={topAvatar}
                  altName={topPlayerName}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <PlayerTitleBadge title={topTitle} />
                    <span className="text-sm font-semibold text-white truncate">
                      {topPlayerName}
                    </span>
                    {topPlayerRating && (
                      <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] shrink-0">
                        {topPlayerRating}
                      </span>
                    )}
                  </div>
                  {(topCaptured.length > 0 || topAdv > 0) && (
                    <div className="flex items-center gap-0.5 mt-0.5" dir="ltr">
                      {topCaptured.map((piece, idx) => (
                        <div key={`${piece}-${idx}`} className="w-3.5 h-3.5">
                          <ChessPieceSvg
                            type={piece}
                            color={topSide === "b" ? "w" : "b"}
                            styleKey={prefs.pieceStyle}
                          />
                        </div>
                      ))}
                      {topAdv > 0 && (
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--accent-primary)] ml-1">
                          +{topAdv}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {review ? (
                <div
                  title="دقة اللعب"
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold shrink-0 ${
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
                <span className="text-xs text-[var(--text-muted)] truncate max-w-[160px] shrink-0">
                  {parsedGame.headers.Event || "مباراة شطرنج"}
                </span>
              )}
            </div>

            {/* EvalBar + ChessBoard strictly aligned edge-to-edge */}
            <div className="w-full flex items-stretch gap-2">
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
                animationsEnabled={prefs.animationsEnabled}
                animationKey={currentPly}
                gameEndResult={boardEndResult}
                onMoveAttempt={handleBoardMoveAttempt}
              />
            </div>

            {/* Bottom Player Bar */}
            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <PlayerCrest
                  side={bottomSide}
                  size="sm"
                  avatarUrl={bottomAvatar}
                  altName={bottomPlayerName}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <PlayerTitleBadge title={bottomTitle} />
                    <span className="text-sm font-semibold text-white truncate">
                      {bottomPlayerName}
                    </span>
                    {bottomPlayerRating && (
                      <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] shrink-0">
                        {bottomPlayerRating}
                      </span>
                    )}
                  </div>
                  {(bottomCaptured.length > 0 || bottomAdv > 0) && (
                    <div className="flex items-center gap-0.5 mt-0.5" dir="ltr">
                      {bottomCaptured.map((piece, idx) => (
                        <div key={`${piece}-${idx}`} className="w-3.5 h-3.5">
                          <ChessPieceSvg
                            type={piece}
                            color={bottomSide === "w" ? "b" : "w"}
                            styleKey={prefs.pieceStyle}
                          />
                        </div>
                      ))}
                      {bottomAdv > 0 && (
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--accent-primary)] ml-1">
                          +{bottomAdv}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                  {parsedGame.result}
                </span>
                {review && (
                  <div
                    title="دقة اللعب"
                    className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold shrink-0 ${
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
                  disabled={currentPly === 0 && branchStack.length === 0}
                  title="البداية (Home)"
                  aria-label="البداية"
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleStepPrev}
                  disabled={currentPly === 0 && branchStack.length === 0}
                  title="النقلة السابقة (ArrowLeft)"
                  aria-label="النقلة السابقة"
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleAutoPlay}
                  title={isAutoPlaying ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي"}
                  aria-label={isAutoPlaying ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي"}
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
                  disabled={currentPly >= parsedGame.moves.length}
                  title="النقلة التالية (ArrowRight)"
                  aria-label="النقلة التالية"
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleStepLast}
                  disabled={currentPly >= parsedGame.moves.length}
                  title="النهاية (End)"
                  aria-label="النهاية"
                  className="btn-chess-secondary h-10 flex items-center justify-center disabled:opacity-35"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleOrientation}
                    title="قلب الرقعة"
                    className="btn-chess-secondary h-9 px-3 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>قلب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow })
                    }
                    title="إظهار أو إخفاء سهم النقلة الأفضل"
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
                    <span>سهم الأفضل</span>
                  </button>

                  <span className="px-1.5 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    {currentPly}/{parsedGame.moves.length}
                  </span>
                </div>

                {!review && (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleLoadAndAnalyze(parsedGame.pgn, true)}
                    className="btn-chess-primary w-full sm:w-auto h-9 px-3.5 disabled:opacity-50 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isAnalyzing ? "جارٍ التحليل..." : "حلّل المباراة"}</span>
                  </button>
                )}
              </div>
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
          isBranchMode={branchStack.length > 0}
          canUndoBranch={branchStack.length > 0}
          isPlayingFollowUp={isPlayingFollowUp}
          retryState={retryState}
          headers={parsedGame.headers}
          result={parsedGame.result}
          detectedOpening={detectedOpening}
          whiteAvatar={whiteAvatar}
          blackAvatar={blackAvatar}
          whiteTitle={whiteTitle}
          blackTitle={blackTitle}
          onSelectPly={handleSelectPlyFromPanel}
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
        />
      </div>

      {/* Modal Overlay for Import / History / Settings */}
      {activeModal && (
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
                    <span>استيراد مباراة جديدة</span>
                  </>
                )}
                {activeModal === "history" && (
                  <>
                    <History className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>سجل المراجعات المحفوظة</span>
                  </>
                )}
                {activeModal === "settings" && (
                  <>
                    <Settings className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>تخصيص الرقعة والمحرك</span>
                  </>
                )}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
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
              />
            )}

            {activeModal === "history" && (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--text-muted)]">
                  المراجعات المحفوظة محليًا على هذا المتصفح:
                </p>
                {history.length === 0 ? (
                  <div className="rounded-lg bg-[var(--surface-2)]/50 border border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                    لا توجد مراجعات محفوظة بعد. حلّل مباراة لإضافتها تلقائيًا.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg bg-[var(--surface-2)]/75 border border-[var(--border-subtle)] p-2.5 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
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
                            setParsedGame(parsePgnGame(item.pgn));
                            setReview(item);
                            setPgnInput(item.pgn);
                            setCurrentPly(0);
                            setBranchStack([]);
                            setRetryState(null);
                            setActiveModal(null);
                          }}
                          className="text-right flex-1 min-w-0"
                        >
                          <div className="text-xs font-semibold text-white truncate">
                            {item.white.name} × {item.black.name}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--accent-primary)] mt-0.5">
                            {item.white.accuracy}% — {item.black.accuracy}% ·{" "}
                            {item.result}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setHistory(deleteReviewFromHistory(item.id))
                          }
                          title="حذف من السجل"
                          className="p-1.5 rounded hover:bg-[#EF4444]/20 text-[var(--text-muted)] hover:text-[#EF4444]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeModal === "settings" && (
              <div className="space-y-4">
                {/* Board Themes with 2x2 Mini Swatch */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    لون الرقعة
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map(
                      (key) => {
                        const t = BOARD_THEMES[key];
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
                              style={{ borderColor: t.frame }}
                              aria-hidden="true"
                            >
                              <span style={{ backgroundColor: t.light }} />
                              <span style={{ backgroundColor: t.dark }} />
                              <span style={{ backgroundColor: t.dark }} />
                              <span style={{ backgroundColor: t.light }} />
                            </span>
                            <span className="truncate">{t.labelAr}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Piece Styles with White King + Black Knight Live Preview */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    نمط القطع
                  </label>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {(Object.keys(PIECE_STYLES) as PieceStyleKey[]).map(
                      (key) => {
                        const st = PIECE_STYLES[key];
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
                              {st.labelAr}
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
                      حزمة المؤثرات الصوتية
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
                      <span>تجربة</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(SOUND_PACKS) as SoundPackKey[]).map((key) => {
                      const pack = SOUND_PACKS[key];
                      const isSelected = prefs.soundPack === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updatePrefs({ soundPack: key })}
                          aria-pressed={isSelected}
                          className={`py-2 px-3 rounded-lg text-xs border text-right flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-semibold"
                              : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <span className="truncate">{pack.labelAr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Engine Depth */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    عمق التحليل (Stockfish)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[10, 12, 14].map((d) => (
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
                        عمق {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Behavior Toggles */}
                <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
                  <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer pt-2">
                    <span>إظهار سهم أفضل نقلة</span>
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
                    <span>حركات القطع المرئية</span>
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
    </div>
  );
}
