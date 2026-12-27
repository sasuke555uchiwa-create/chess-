import React, { useCallback, useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { ArrowLeft, ArrowRight, Bot, Loader2, RotateCcw, Undo2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChessBoard } from "@/components/ChessBoard";
import { getSharedStockfishEngine } from "@/lib/chessEngine";
import { estimatePositionEvalPawns, formatEvalPawns } from "@/lib/learningHelpers";
import {
  computeBotThinkingDelayMs,
  waitWithAbort,
} from "@/components/play/PlayVsBotModal";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import {
  tryValidateQueuedPremove,
  type PremovePromotionPiece,
  type QueuedPremove,
} from "@/lib/premove";

interface PlayVsEnginePanelProps {
  startFen: string;
  playerColor: "w" | "b";
  title: string;
  eco: string;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  premovesEnabled?: boolean;
  onBack: () => void;
}

function pickLocalFallbackMove(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;
    const turn = chess.turn();

    let bestSan = legal[0].san;
    let bestScore = turn === "w" ? -999 : 999;

    for (const mv of legal.slice(0, 28)) {
      const probe = new Chess(fen);
      if (!probe.move(mv.san)) continue;
      if (probe.isCheckmate()) return mv.san;
      const ev = estimatePositionEvalPawns(probe.fen());
      if (turn === "w" ? ev > bestScore : ev < bestScore) {
        bestScore = ev;
        bestSan = mv.san;
      }
    }
    return bestSan;
  } catch {
    return null;
  }
}

export function PlayVsEnginePanel({
  startFen,
  playerColor,
  title,
  eco,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  premovesEnabled = true,
  onBack,
}: PlayVsEnginePanelProps) {
  const { isRtl, t } = useLanguage();
  const [fenHistory, setFenHistory] = useState<string[]>([startFen]);
  const [sanHistory, setSanHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [queuedPremove, setQueuedPremove] = useState<QueuedPremove | null>(null);
  const [thinking, setThinking] = useState(false);
  const [engineSource, setEngineSource] = useState<"stockfish" | "fallback">("stockfish");
  const [evalPawns, setEvalPawns] = useState<number>(() =>
    estimatePositionEvalPawns(startFen)
  );
  const [confirmingReset, setConfirmingReset] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const premoveTimerRef = useRef<number | null>(null);
  const queuedPremoveRef = useRef<QueuedPremove | null>(null);
  const premovesEnabledRef = useRef<boolean>(premovesEnabled);
  premovesEnabledRef.current = premovesEnabled;
  const moveStripRef = useRef<HTMLDivElement | null>(null);
  const resetConfirmTimerRef = useRef<number | null>(null);

  const clearPremove = useCallback(() => {
    if (premoveTimerRef.current !== null) {
      window.clearTimeout(premoveTimerRef.current);
      premoveTimerRef.current = null;
    }
    queuedPremoveRef.current = null;
    setQueuedPremove(null);
  }, []);

  const setPremove = useCallback((from: string, to: string, promotion?: string) => {
    if (!premovesEnabledRef.current) return;
    const next: QueuedPremove = {
      from: from as Square,
      to: to as Square,
      promotion: (promotion as PremovePromotionPiece | undefined) ?? undefined,
    };
    queuedPremoveRef.current = next;
    setQueuedPremove(next);
  }, []);

  const currentFen = fenHistory[fenHistory.length - 1] ?? startFen;

  const boardStatus = (() => {
    try {
      const c = new Chess(currentFen);
      if (c.isCheckmate()) {
        return c.turn() === playerColor ? "loss" : "win";
      }
      if (c.isDraw() || c.isStalemate()) {
        return "draw";
      }
      return "playing";
    } catch {
      return "playing";
    }
  })();

  const isPlayerTurn = (() => {
    if (boardStatus !== "playing") return false;
    try {
      return new Chess(currentFen).turn() === playerColor;
    } catch {
      return false;
    }
  })();

  const runEngineReply = useCallback(
    async (fenForEngine: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setThinking(true);
      const thinkStartedAt = Date.now();
      const targetDelayMs = computeBotThinkingDelayMs();

      let chosenSan: string | null = null;
      let nextEval = estimatePositionEvalPawns(fenForEngine);

      try {
        const engine = getSharedStockfishEngine();
        const res = await engine.evaluatePosition(
          fenForEngine,
          8,
          1,
          3200,
          controller.signal
        );
        if (controller.signal.aborted) return;
        if (res.bestMoveSan) {
          chosenSan = res.bestMoveSan;
          setEngineSource("stockfish");
        }
        if (res.evalScore.mate !== null) {
          nextEval = res.evalScore.mate > 0 ? 9.9 : -9.9;
        } else if (res.evalScore.cp !== null) {
          nextEval = res.evalScore.cp / 100;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setEngineSource("fallback");
      }

      if (!chosenSan) {
        chosenSan = pickLocalFallbackMove(fenForEngine);
        setEngineSource("fallback");
      }

      if (controller.signal.aborted) return;

      const remainingDelayMs = targetDelayMs - (Date.now() - thinkStartedAt);
      if (remainingDelayMs > 0) {
        await waitWithAbort(remainingDelayMs, controller.signal);
        if (controller.signal.aborted) return;
      }

      let afterFen: string | null = null;
      let engineEndedGame = false;

      if (chosenSan) {
        try {
          const chess = new Chess(fenForEngine);
          const mv = chess.move(chosenSan);
          if (mv) {
            afterFen = chess.fen();
            engineEndedGame = chess.isGameOver();
            setFenHistory((prev) => [...prev, afterFen!]);
            setSanHistory((prev) => [...prev, mv.san]);
            setLastMove({ from: mv.from, to: mv.to });
            setEvalPawns(
              Number.isFinite(nextEval)
                ? nextEval
                : estimatePositionEvalPawns(afterFen)
            );
            playChessSound(
              mv.san.includes("x") ? "capture" : chess.isCheck() ? "check" : "move",
              soundEnabled,
              soundPack
            );
          }
        } catch {
          // ignore invalid fallback
        }
      }
      setThinking(false);

      const pendingPremove = queuedPremoveRef.current;
      queuedPremoveRef.current = null;
      setQueuedPremove(null);

      if (
        afterFen &&
        !engineEndedGame &&
        pendingPremove &&
        premovesEnabledRef.current
      ) {
        const validation = tryValidateQueuedPremove(
          afterFen,
          pendingPremove,
          playerColor
        );
        if (validation.legal) {
          if (premoveTimerRef.current !== null) {
            window.clearTimeout(premoveTimerRef.current);
          }
          const fenSnapshot = afterFen;
          premoveTimerRef.current = window.setTimeout(() => {
            premoveTimerRef.current = null;
            if (controller.signal.aborted || !premovesEnabledRef.current) return;
            try {
              const playerChess = new Chess(fenSnapshot);
              const playerMv = playerChess.move({
                from: validation.from,
                to: validation.to,
                promotion: validation.promotion ?? "q",
              });
              if (!playerMv) return;
              const postFen = playerChess.fen();
              setFenHistory((prev) => [...prev, postFen]);
              setSanHistory((prev) => [...prev, playerMv.san]);
              setLastMove({ from: playerMv.from, to: playerMv.to });
              setEvalPawns(estimatePositionEvalPawns(postFen));
              playChessSound(
                playerMv.san.includes("x")
                  ? "capture"
                  : playerChess.isCheck()
                    ? "check"
                    : "move",
                soundEnabled,
                soundPack
              );
              if (!playerChess.isGameOver()) {
                void runEngineReply(postFen);
              }
            } catch {
              // ignore invalid premove
            }
          }, 60);
        }
      }
    },
    [playerColor, soundEnabled, soundPack]
  );

  // If the starting FEN leaves the engine to move, kick off its reply
  useEffect(() => {
    try {
      const c = new Chess(currentFen);
      if (
        boardStatus === "playing" &&
        c.turn() !== playerColor &&
        !thinking &&
        fenHistory.length === 1
      ) {
        void runEngineReply(currentFen);
      }
    } catch {
      // ignore
    }
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePlayerMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!isPlayerTurn || thinking) return false;
      try {
        const chess = new Chess(currentFen);
        const mv = chess.move({ from, to, promotion: promotion || "q" });
        if (!mv) return false;
        const nextFen = chess.fen();
        setFenHistory((prev) => [...prev, nextFen]);
        setSanHistory((prev) => [...prev, mv.san]);
        setLastMove({ from: mv.from, to: mv.to });
        setEvalPawns(estimatePositionEvalPawns(nextFen));
        playChessSound(
          mv.san.includes("x") ? "capture" : "move",
          soundEnabled,
          soundPack
        );
        if (!chess.isGameOver()) {
          void runEngineReply(nextFen);
        }
        return true;
      } catch {
        return false;
      }
    },
    [currentFen, isPlayerTurn, runEngineReply, soundEnabled, soundPack, thinking]
  );

  const handleUndo = useCallback(() => {
    clearPremove();
    abortRef.current?.abort();
    setThinking(false);
    setFenHistory((prev) => {
      if (prev.length <= 1) return prev;
      const drop = prev.length >= 3 ? 2 : 1;
      const next = prev.slice(0, prev.length - drop);
      setEvalPawns(estimatePositionEvalPawns(next[next.length - 1] ?? startFen));
      return next;
    });
    setSanHistory((prev) => {
      if (prev.length === 0) return prev;
      const drop = prev.length >= 2 ? 2 : 1;
      return prev.slice(0, prev.length - drop);
    });
    setLastMove(null);
  }, [clearPremove, startFen]);

  const clearResetConfirm = useCallback(() => {
    if (resetConfirmTimerRef.current !== null) {
      window.clearTimeout(resetConfirmTimerRef.current);
      resetConfirmTimerRef.current = null;
    }
    setConfirmingReset(false);
  }, []);

  useEffect(() => {
    if (!premovesEnabled || boardStatus !== "playing") {
      clearPremove();
    }
  }, [boardStatus, clearPremove, premovesEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && queuedPremoveRef.current) {
        clearPremove();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearPremove]);

  useEffect(() => {
    return () => {
      clearPremove();
      if (resetConfirmTimerRef.current !== null) {
        window.clearTimeout(resetConfirmTimerRef.current);
      }
    };
  }, [clearPremove]);

  useEffect(() => {
    if (sanHistory.length === 0) {
      clearResetConfirm();
    }
  }, [clearResetConfirm, sanHistory.length]);

  useEffect(() => {
    const el = moveStripRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
  }, [sanHistory.length]);

  const handleReset = useCallback(() => {
    clearResetConfirm();
    clearPremove();
    abortRef.current?.abort();
    setThinking(false);
    setFenHistory([startFen]);
    setSanHistory([]);
    setLastMove(null);
    setEvalPawns(estimatePositionEvalPawns(startFen));
    try {
      const c = new Chess(startFen);
      if (!c.isGameOver() && c.turn() !== playerColor) {
        void runEngineReply(startFen);
      }
    } catch {
      // ignore
    }
  }, [clearPremove, clearResetConfirm, playerColor, runEngineReply, startFen]);

  const handleResetClick = useCallback(() => {
    if (sanHistory.length > 0 && boardStatus === "playing") {
      if (confirmingReset) {
        handleReset();
      } else {
        clearResetConfirm();
        setConfirmingReset(true);
        resetConfirmTimerRef.current = window.setTimeout(() => {
          resetConfirmTimerRef.current = null;
          setConfirmingReset(false);
        }, 3000);
      }
      return;
    }
    handleReset();
  }, [boardStatus, clearResetConfirm, confirmingReset, handleReset, sanHistory.length]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const formattedEval = formatEvalPawns(evalPawns);

  const statusText =
    boardStatus === "win"
      ? t("learn.engine.checkmateWin")
      : boardStatus === "loss"
        ? t("learn.engine.checkmateLoss")
        : boardStatus === "draw"
          ? t("learn.engine.draw")
          : queuedPremove
            ? t("playBot.premoveQueued")
            : thinking
              ? t("learn.engine.thinking")
              : t("learn.engine.yourTurn");

  return (
    <section
      data-testid="learn-play-vs-engine"
      className="w-full max-w-[540px] md:max-w-[920px] mx-auto space-y-3 pb-6"
    >
      <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            abortRef.current?.abort();
            onBack();
          }}
          data-testid="learn-engine-back"
          aria-label={t("learn.engine.backToLesson")}
          className="w-9 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-white flex items-center justify-center shrink-0"
        >
          <BackIcon className="w-4 h-4" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div className="text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-1.5">
            <Bot className="w-4 h-4 text-[#A7E16C] shrink-0" />
            <span>{t("learn.engine.title")}</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            {title} ·{" "}
            <span dir="ltr" className="font-mono">
              {eco}
            </span>
          </div>
        </div>

        <span
          dir="ltr"
          className="px-2 py-1 rounded-lg bg-[#203324] border border-[#81B64C]/40 text-[#A7E16C] font-mono tabular-nums text-xs font-bold shrink-0"
        >
          {formattedEval}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-3 md:gap-5 items-start">
        <div className="w-full max-w-[440px] mx-auto space-y-2.5">
          <ChessBoard
            fen={currentFen}
            orientation={playerColor}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            lastMove={lastMove}
            animationsEnabled={animationsEnabled}
            showCoordinates={showCoordinates}
            animationKey={`engine-${fenHistory.length}`}
            onMoveAttempt={handlePlayerMove}
            premoveColor={
              premovesEnabled && boardStatus === "playing" ? playerColor : null
            }
            premove={queuedPremove}
            onPremoveSet={setPremove}
            onPremoveClear={clearPremove}
          />

          <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-white font-semibold">
              {thinking && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A7E16C]" />
              )}
              <span>{statusText}</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              {engineSource === "stockfish"
                ? t("learn.engine.stockfishBadge")
                : t("learn.engine.fallbackBadge")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={fenHistory.length <= 1}
              onClick={handleUndo}
              className="btn-chess-secondary flex-1 h-10 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>{t("learn.engine.undo")}</span>
            </button>
            <button
              type="button"
              onClick={handleResetClick}
              data-testid="learn-engine-reset-btn"
              className={`flex-1 h-10 text-xs font-semibold flex items-center justify-center gap-1.5 rounded-lg border transition-colors ${
                confirmingReset
                  ? "bg-[#EF4444]/20 border-[#EF4444]/70 text-[#FECACA] hover:bg-[#EF4444]/30"
                  : "btn-chess-secondary border-transparent"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {confirmingReset ? t("playBot.confirm") : t("learn.engine.reset")}
              </span>
            </button>
          </div>
        </div>

        <aside
          className={`rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 md:p-4 space-y-2 md:space-y-3 min-w-0 ${
            sanHistory.length === 0 ? "hidden md:block" : ""
          }`}
        >
          <div className="hidden md:block text-xs font-bold text-white">{title}</div>
          {sanHistory.length > 0 ? (
            <div
              ref={moveStripRef}
              dir="ltr"
              className="flex flex-nowrap overflow-x-auto md:flex-wrap md:overflow-x-visible gap-1.5 font-mono text-xs text-[var(--text-secondary)] scrollbar-thin pb-0.5"
            >
              {sanHistory.map((san, i) => (
                <span
                  key={`${i}-${san}`}
                  className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded bg-[var(--surface-2)] text-white tabular-nums"
                >
                  {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ""}
                  {san}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t("learn.engine.yourTurn")}
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
