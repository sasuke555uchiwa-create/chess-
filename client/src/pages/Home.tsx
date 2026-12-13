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
} from "lucide-react";
import { toast } from "sonner";
import type { AnalyzedMove, EvalScore, GameReviewResult } from "@shared/chess";
import {
  analyzeGameWithStockfish,
  computeMaterialSummary,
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
  playChessSound,
  savePreferences,
  saveReviewToHistory,
  type BoardThemeKey,
  type PieceStyleKey,
  type StudioPreferences,
} from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";
import { ChessPieceSvg } from "@/components/ChessPieces";
import { EvalBar } from "@/components/EvalBar";
import { ImportPanel } from "@/components/ImportPanel";
import { MirqabLogo } from "@/components/MirqabLogo";
import { PlayerCrest } from "@/components/PlayerCrest";
import { ReviewPanel, type RetryState } from "@/components/ReviewPanel";

type SidebarTab = "import" | "history" | "settings";

interface BranchStep {
  fen: string;
  from: string;
  to: string;
}

export default function Home() {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("import");
  const [pgnInput, setPgnInput] = useState("");
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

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
        setPgnInput(shared.pgn);
        setCurrentPly(0);
        setBranchStack([]);
        toast.success("تم تحميل المراجعة المشتركة بنجاح.");
      })
      .catch(() => {});
  }, []);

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
      freeLines[0]?.pvUci[0] ?? currentAnalyzedMove?.bestReplyUci ?? null;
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
    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        if (!freeEngineRef.current) {
          freeEngineRef.current = new StockfishWorkerEngine();
        }
        const res = await freeEngineRef.current.evaluatePosition(
          activeFen,
          10,
          3
        );
        if (cancelled) return;
        setFreeLines(res.lines);
        setLiveEval(res.evalScore);
      } catch {
        // ignore rapid scrub errors
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeFen, isAnalyzing]);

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
          if (step.san.includes("#") || step.san.includes("+")) {
            playChessSound("check", prefs.soundEnabled);
          } else if (step.san.startsWith("O-O")) {
            playChessSound("castle", prefs.soundEnabled);
          } else if (step.san.includes("x")) {
            playChessSound("capture", prefs.soundEnabled);
          } else {
            playChessSound("move", prefs.soundEnabled);
          }
        }
      }
    },
    [clearFollowUpTimers, parsedGame.moves, prefs.soundEnabled]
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
    async (rawPgn: string, autoAnalyze = true) => {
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
      setParsedGame(nextGame);
      setReview(null);
      setBranchStack([]);
      setCurrentPly(0);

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
        const result = await analyzeGameWithStockfish(
          nextGame.pgn,
          { depth: prefs.analysisDepth },
          (done, total, phaseLabelAr) =>
            setAnalysisProgress({ done, total, phaseLabelAr }),
          controller.signal
        );

        if (controller.signal.aborted) return;
        setReview(result);
        setHistory(saveReviewToHistory(result));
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
          playChessSound("move", prefs.soundEnabled);
          if (idx === sequence.length - 1) {
            setIsPlayingFollowUp(false);
          }
        }, (idx + 1) * 650);
        followUpTimersRef.current.push(timerId);
      });
    },
    [clearFollowUpTimers, prefs.soundEnabled]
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
            playChessSound("castle", prefs.soundEnabled);
            setRetryState({
              active: true,
              targetPly: targetMove.ply,
              status: "solved",
              messageAr: `أحسنت! ${targetMove.bestMoveSan} هي النقلة الأفضل في هذا الموقف.`,
            });
            return true;
          } else {
            playChessSound("move", prefs.soundEnabled);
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

        if (board.inCheck()) {
          playChessSound("check", prefs.soundEnabled);
        } else if (move.isCapture()) {
          playChessSound("capture", prefs.soundEnabled);
        } else {
          playChessSound("move", prefs.soundEnabled);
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
          playChessSound("check", prefs.soundEnabled);
        } else if (played.isCapture()) {
          playChessSound("capture", prefs.soundEnabled);
        } else {
          playChessSound("move", prefs.soundEnabled);
        }
      } catch {
        // ignore invalid branch move
      }
    },
    [clearFollowUpTimers, prefs.soundEnabled]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
    bestMoveArrow,
    branchStack.length,
    currentPly,
    handleApplyBestMove,
    navigateToPly,
    parsedGame.moves.length,
  ]);

  const handleCopyFen = async () => {
    try {
      await navigator.clipboard.writeText(activeFen);
      toast.success("تم نسخ FEN للموضع الحالي.");
    } catch {
      toast.error("تعذّر النسخ إلى الحافظة.");
    }
  };

  const handleExportAnnotatedPgn = () => {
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
  };

  const handleShareReview = async () => {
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
  };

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

  return (
    <div className="min-h-screen bg-[#062A40] text-[#E6F2F8] flex flex-col">
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row gap-5 items-start">
        {/* Column 1: Navigation & Tools Sidebar */}
        <aside className="w-full lg:w-[280px] xl:w-[295px] shrink-0 rounded-xl bg-[#041E2E]/95 border border-white/12 p-4 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <MirqabLogo className="w-9 h-9 shrink-0" />
              <div>
                <h1 className="text-base font-bold text-white leading-tight">
                  مِرقاب الشطرنج
                </h1>
                <p className="text-[11px] text-[#8FB4C9]">
                  غرفة مراجعة وتحليل المباريات
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                updatePrefs({ soundEnabled: !prefs.soundEnabled })
              }
              title={prefs.soundEnabled ? "كتم الصوت" : "تفعيل الصوت"}
              className="p-2 rounded-lg bg-[#08334C] hover:bg-[#0D4668] text-[#20C5C7] border border-white/10"
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#8FB4C9]" />
              )}
            </button>
          </div>

          <div className="relative rounded-lg overflow-hidden h-24 border border-white/10 bg-gradient-to-br from-[#08334C] to-[#041E2E]">
            {!bannerImgFailed && (
              <img
                src="/assets/mirqab_studio_banner_1797112478983.jpg"
                alt="استوديو مِرقاب الشطرنج"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgFailed(true)}
                className="w-full h-full object-cover opacity-80"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#041E2E]/95 via-[#041E2E]/45 to-transparent flex flex-col justify-end p-2.5">
              <p className="text-xs font-semibold text-white leading-snug">
                كل نقلة تترك أثرًا.
              </p>
              <p className="text-[11px] text-[#20C5C7]">
                اكتشف القرار الذي صنع الفارق
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#062A40] p-1">
            <button
              type="button"
              onClick={() => setSidebarTab("import")}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                sidebarTab === "import"
                  ? "bg-[#20C5C7] text-[#031B29]"
                  : "text-[#8FB4C9] hover:text-white"
              }`}
            >
              <Import className="w-3.5 h-3.5" />
              استيراد
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab("history")}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                sidebarTab === "history"
                  ? "bg-[#20C5C7] text-[#031B29]"
                  : "text-[#8FB4C9] hover:text-white"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              السجل
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab("settings")}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                sidebarTab === "settings"
                  ? "bg-[#20C5C7] text-[#031B29]"
                  : "text-[#8FB4C9] hover:text-white"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              التخصيص
            </button>
          </div>

          {sidebarTab === "import" && (
            <ImportPanel
              pgnInput={pgnInput}
              onPgnInputChange={setPgnInput}
              onLoadAndAnalyze={handleLoadAndAnalyze}
              isAnalyzing={isAnalyzing}
            />
          )}

          {sidebarTab === "history" && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#8FB4C9]">
                المراجعات المحفوظة محليًا على هذا المتصفح:
              </p>
              {history.length === 0 ? (
                <div className="rounded-lg bg-[#08334C]/50 border border-white/10 p-4 text-center text-xs text-[#8FB4C9]">
                  لا توجد مراجعات محفوظة بعد. حلّل مباراة لإضافتها تلقائيًا.
                </div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg bg-[#08334C]/75 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setParsedGame(parsePgnGame(item.pgn));
                          setReview(item);
                          setPgnInput(item.pgn);
                          setCurrentPly(0);
                          setBranchStack([]);
                          setRetryState(null);
                        }}
                        className="text-right flex-1 min-w-0"
                      >
                        <div className="text-xs font-semibold text-white truncate">
                          {item.white.name} × {item.black.name}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#20C5C7] mt-0.5">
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
                        className="p-1.5 rounded hover:bg-[#EF4444]/20 text-[#8FB4C9] hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {sidebarTab === "settings" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#D3E7F2]">
                  لون الرقعة
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map((key) => {
                    const t = BOARD_THEMES[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updatePrefs({ boardTheme: key })}
                        className={`px-2.5 py-2 rounded-lg text-xs flex items-center gap-2 border transition-colors ${
                          prefs.boardTheme === key
                            ? "bg-[#20C5C7]/20 border-[#20C5C7] text-white font-semibold"
                            : "bg-[#08334C]/60 border-white/10 text-[#D3E7F2]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                          style={{
                            background: `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)`,
                          }}
                        />
                        <span className="truncate">{t.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#D3E7F2]">
                  نمط القطع
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "classic", label: "كلاسيكي" },
                      { key: "staunton", label: "ستاونتن" },
                      { key: "modern", label: "حديث" },
                    ] as Array<{ key: PieceStyleKey; label: string }>
                  ).map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => updatePrefs({ pieceStyle: st.key })}
                      className={`py-1.5 px-2 rounded-lg text-xs border transition-colors ${
                        prefs.pieceStyle === st.key
                          ? "bg-[#20C5C7] text-[#031B29] border-[#20C5C7] font-bold"
                          : "bg-[#08334C]/60 border-white/10 text-[#D3E7F2]"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#D3E7F2]">
                  عمق التحليل (Stockfish)
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[10, 12, 14].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updatePrefs({ analysisDepth: d })}
                      className={`py-1.5 px-2 rounded-lg font-mono tabular-nums text-xs border transition-colors ${
                        prefs.analysisDepth === d
                          ? "bg-[#20C5C7] text-[#031B29] border-[#20C5C7] font-bold"
                          : "bg-[#08334C]/60 border-white/10 text-[#D3E7F2]"
                      }`}
                    >
                      عمق {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between text-xs text-[#D3E7F2] cursor-pointer">
                  <span>إظهار سهم أفضل نقلة</span>
                  <input
                    type="checkbox"
                    checked={prefs.showBestMoveArrow}
                    onChange={(e) =>
                      updatePrefs({ showBestMoveArrow: e.target.checked })
                    }
                    className="accent-[#20C5C7] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-[#D3E7F2] cursor-pointer">
                  <span>حركات القطع المرئية</span>
                  <input
                    type="checkbox"
                    checked={prefs.animationsEnabled}
                    onChange={(e) =>
                      updatePrefs({ animationsEnabled: e.target.checked })
                    }
                    className="accent-[#20C5C7] w-4 h-4"
                  />
                </label>
              </div>
            </div>
          )}
        </aside>

        {/* Column 2: Central Board Stage */}
        <main className="flex-1 w-full flex flex-col items-center justify-start gap-3">
          {engineError && (
            <div
              role="alert"
              className="w-full max-w-[540px] rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/50 px-3.5 py-2.5 text-xs text-[#FECACA]"
            >
              {engineError}
            </div>
          )}

          {/* Top Player Bar */}
          <div className="w-full max-w-[584px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#041E2E]/90 border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <PlayerCrest side={topSide} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-white truncate">
                    {topPlayerName}
                  </span>
                  {topPlayerRating && (
                    <span className="font-mono tabular-nums text-xs text-[#8FB4C9]">
                      {topPlayerRating}
                    </span>
                  )}
                </div>
                {topCaptured.length > 0 && (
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
                      <span className="font-mono tabular-nums text-[11px] text-[#20C5C7] ml-1">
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
                    ? "bg-[#EFF4F8] text-[#111827]"
                    : "bg-[#262D35] text-white border border-white/15"
                }`}
              >
                {(topSide === "w"
                  ? review.white.accuracy
                  : review.black.accuracy
                ).toFixed(1)}
                %
              </div>
            ) : (
              <span className="text-xs text-[#8FB4C9] truncate max-w-[160px]">
                {parsedGame.headers.Event || "مباراة شطرنج"}
              </span>
            )}
          </div>

          {/* EvalBar + ChessBoard */}
          <div className="w-full flex items-center justify-center gap-2.5 sm:gap-3">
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
              lastMove={
                latestBranch
                  ? { from: latestBranch.from, to: latestBranch.to }
                  : activeStep
                    ? { from: activeStep.from, to: activeStep.to }
                    : null
              }
              moveClassification={currentAnalyzedMove?.classification ?? null}
              bestMoveArrow={bestMoveArrow}
              threatArrow={threatArrow}
              animationsEnabled={prefs.animationsEnabled}
              onMoveAttempt={handleBoardMoveAttempt}
            />
          </div>

          {/* Bottom Player Bar */}
          <div className="w-full max-w-[584px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#041E2E]/90 border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <PlayerCrest side={bottomSide} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-white truncate">
                    {bottomPlayerName}
                  </span>
                  {bottomPlayerRating && (
                    <span className="font-mono tabular-nums text-xs text-[#8FB4C9]">
                      {bottomPlayerRating}
                    </span>
                  )}
                </div>
                {bottomCaptured.length > 0 && (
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
                      <span className="font-mono tabular-nums text-[11px] text-[#20C5C7] ml-1">
                        +{bottomAdv}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-xs text-[#8FB4C9]">
                {parsedGame.result}
              </span>
              {review && (
                <div
                  title="دقة اللعب"
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold shrink-0 ${
                    bottomSide === "w"
                      ? "bg-[#EFF4F8] text-[#111827]"
                      : "bg-[#262D35] text-white border border-white/15"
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

          {/* Transport + Auto-Play Bar */}
          <div className="w-full max-w-[584px] flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#041E2E]/95 border border-white/12 p-2.5">
            <div className="flex items-center gap-1" dir="ltr">
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  navigateToPly(0);
                }}
                disabled={currentPly === 0 && branchStack.length === 0}
                title="البداية (Home)"
                className="p-2.5 rounded-lg bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-35 text-[#E6F2F8]"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  if (branchStack.length > 0) {
                    setBranchStack((prev) => prev.slice(0, -1));
                  } else {
                    navigateToPly(currentPly - 1);
                  }
                }}
                disabled={currentPly === 0 && branchStack.length === 0}
                title="النقلة السابقة (ArrowLeft)"
                className="p-2.5 rounded-lg bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-35 text-[#E6F2F8]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (currentPly >= parsedGame.moves.length) {
                    navigateToPly(0);
                    setIsAutoPlaying(true);
                  } else {
                    setIsAutoPlaying((prev) => !prev);
                  }
                }}
                title={isAutoPlaying ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي"}
                className={`p-2.5 rounded-lg border transition-colors ${
                  isAutoPlaying
                    ? "bg-[#20C5C7] text-[#031B29] border-[#20C5C7]"
                    : "bg-[#08334C] hover:bg-[#0D4668] text-[#20C5C7] border-white/10"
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
                onClick={() => {
                  setIsAutoPlaying(false);
                  navigateToPly(currentPly + 1);
                }}
                disabled={currentPly >= parsedGame.moves.length}
                title="النقلة التالية (ArrowRight)"
                className="p-2.5 rounded-lg bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-35 text-[#E6F2F8]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  navigateToPly(parsedGame.moves.length);
                }}
                disabled={currentPly >= parsedGame.moves.length}
                title="النهاية (End)"
                className="p-2.5 rounded-lg bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-35 text-[#E6F2F8]"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono tabular-nums text-xs text-[#8FB4C9]">
                {currentPly}/{parsedGame.moves.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updatePrefs({ showBestMoveArrow: !prefs.showBestMoveArrow })
                }
                title="إظهار أو إخفاء سهم النقلة الأفضل"
                className={`px-2.5 py-2 rounded-lg text-xs flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  prefs.showBestMoveArrow
                    ? "bg-[#69923E]/25 border-[#69923E]/60 text-[#B7E48E]"
                    : "bg-[#08334C] hover:bg-[#0D4668] text-[#8FB4C9] border-white/10"
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>سهم الأفضل</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrientation((prev) => (prev === "w" ? "b" : "w"))
                }
                title="قلب الرقعة"
                className="px-2.5 py-2 rounded-lg bg-[#08334C] hover:bg-[#0D4668] text-xs text-[#D3E7F2] flex items-center gap-1.5 border border-white/10 whitespace-nowrap shrink-0"
              >
                <FlipVertical2 className="w-3.5 h-3.5 text-[#20C5C7]" />
                <span>قلب</span>
              </button>

              {!review && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleLoadAndAnalyze(parsedGame.pgn, true)}
                  className="px-3.5 py-2 rounded-lg bg-[#20C5C7] hover:bg-[#19AEB0] disabled:opacity-50 text-[#031B29] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAnalyzing ? "جارٍ التحليل..." : "حلّل المباراة"}</span>
                </button>
              )}
            </div>
          </div>
        </main>

        {/* Column 3: Analytical Review Panel */}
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
          onSelectPly={(ply) => {
            setIsAutoPlaying(false);
            navigateToPly(ply);
          }}
          onCancelAnalysis={handleCancelAnalysis}
          onApplyBestMove={handleApplyBestMove}
          onApplyAlternative={handleApplyAlternative}
          onShowFollowUp={handleShowFollowUp}
          onStartRetry={handleStartRetry}
          onCancelRetry={() => {
            if (retryState) {
              navigateToPly(retryState.targetPly);
            } else {
              setRetryState(null);
            }
          }}
          onShareReview={handleShareReview}
          onExportAnnotatedPgn={handleExportAnnotatedPgn}
          onCopyFen={handleCopyFen}
          onUndoBranch={() => setBranchStack((prev) => prev.slice(0, -1))}
          onExitBranch={() => {
            clearFollowUpTimers();
            setBranchStack([]);
          }}
        />
      </div>
    </div>
  );
}
