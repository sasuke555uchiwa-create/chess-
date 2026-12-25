import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  Loader2,
  RotateCcw,
  Swords,
} from "lucide-react";
import type { EvalScore, UnifiedPuzzle } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  formatEvalDisplay,
  getSharedStockfishEngine,
  type EngineLine,
} from "@/lib/chessEngine";
import {
  playChessSound,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
} from "@/lib/preferences";
import { ChessBoard } from "@/components/ChessBoard";
import { EvalBar } from "@/components/review/EvalBar";

interface AnalysisStep {
  fen: string;
  san: string | null;
  lastMove: { from: string; to: string } | null;
}

interface PuzzleAnalysisModalProps {
  puzzle: UnifiedPuzzle;
  startFen: string;
  initialOrientation: "w" | "b";
  solutionSanTokens: string[];
  setupMove?: { from: string; to: string; san: string } | null;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  onClose: () => void;
  onPlayFromFen?: (fen: string, title?: string) => void;
}

const MULTIPV_TARGET_DEPTH = 16;

function parseUciMove(uci: string | undefined): {
  from: string;
  to: string;
  promotion?: string;
} | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2).toLowerCase();
  const to = uci.slice(2, 4).toLowerCase();
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null;
  const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
  return { from, to, promotion };
}

function getEvalBadgeStyle(line: EngineLine): string {
  const { cp, mate } = line.evalScore;
  if (mate !== null) {
    return mate > 0
      ? "bg-[#26C2A3]/20 text-[#5EEAD4] border-[#26C2A3]/45"
      : "bg-[#EF4444]/18 text-[#FCA5A5] border-[#EF4444]/40";
  }
  if (cp >= 150) {
    return "bg-[#81B64C]/22 text-[#B7E981] border-[#81B64C]/45";
  }
  if (cp <= -150) {
    return "bg-[#EF4444]/18 text-[#FCA5A5] border-[#EF4444]/40";
  }
  return "bg-[var(--surface-2)] text-white border-[var(--border-subtle)]";
}

function getArrowStyleForRank(rankIdx: number): { color: string; opacity: number } {
  if (rankIdx === 0) return { color: "#6BB644", opacity: 0.92 };
  if (rankIdx === 1) return { color: "#6BB644", opacity: 0.62 };
  return { color: "#9ED870", opacity: 0.42 };
}

export function PuzzleAnalysisModal({
  puzzle,
  startFen,
  initialOrientation,
  solutionSanTokens,
  setupMove = null,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  onClose,
  onPlayFromFen,
}: PuzzleAnalysisModalProps) {
  const { t, isRtl } = useLanguage();
  const [orientation, setOrientation] = useState<"w" | "b">(initialOrientation);
  const [history, setHistory] = useState<AnalysisStep[]>(() => [
    {
      fen: startFen,
      san: null,
      lastMove: setupMove ? { from: setupMove.from, to: setupMove.to } : null,
    },
  ]);
  const [cursor, setCursor] = useState(0);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [currentDepth, setCurrentDepth] = useState(0);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  const reqSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const currentStep = history[cursor] ?? history[0];
  const currentFen = currentStep.fen;

  const boardState = useMemo(() => {
    try {
      const ch = new Chess(currentFen);
      return {
        turn: ch.turn(),
        isCheckmate: ch.isCheckmate(),
        isDraw: ch.isDraw(),
        isStalemate: ch.isStalemate(),
      };
    } catch {
      return {
        turn: "w" as const,
        isCheckmate: false,
        isDraw: false,
        isStalemate: false,
      };
    }
  }, [currentFen]);

  // Run live Stockfish MultiPV=3 analysis on every position change
  useEffect(() => {
    const seq = ++reqSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (boardState.isCheckmate || boardState.isDraw || boardState.isStalemate) {
      setLines([]);
      setCurrentDepth(0);
      setIsEvaluating(false);
      setEvalError(null);
      return;
    }

    setIsEvaluating(true);
    setEvalError(null);
    setLines([]);
    setCurrentDepth(0);

    const engine = getSharedStockfishEngine();
    let lastEmitAt = 0;

    engine
      .evaluatePosition(
        currentFen,
        MULTIPV_TARGET_DEPTH,
        3,
        14000,
        controller.signal,
        undefined,
        (partial) => {
          if (reqSeqRef.current !== seq || controller.signal.aborted) return;
          const now = Date.now();
          if (now - lastEmitAt < 90) return;
          lastEmitAt = now;
          const topLines = partial.lines.slice(0, 3);
          const maxDepth = topLines.reduce((m, l) => Math.max(m, l.depth), 0);
          setLines(topLines);
          if (maxDepth > 0) setCurrentDepth(maxDepth);
        }
      )
      .then((res) => {
        if (reqSeqRef.current !== seq || controller.signal.aborted) return;
        const topLines = res.lines.slice(0, 3);
        const maxDepth = topLines.reduce((m, l) => Math.max(m, l.depth), 0);
        setLines(topLines);
        setCurrentDepth(maxDepth);
        setIsEvaluating(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || reqSeqRef.current !== seq) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIsEvaluating(false);
        setEvalError(t("puzzles.analysis.engineUnavailable"));
      });

    return () => {
      controller.abort();
    };
  }, [currentFen, boardState.isCheckmate, boardState.isDraw, boardState.isStalemate, t]);

  // Close cleanly on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        setCursor((c) => Math.max(0, c - 1));
      } else if (e.key === "ArrowRight") {
        setCursor((c) => Math.min(history.length - 1, c + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, history.length]);

  const handleMoveAttempt = useCallback(
    (from: string, to: string, promotion = "q"): boolean => {
      try {
        const ch = new Chess(currentFen);
        const mv = ch.move({
          from: from.toLowerCase(),
          to: to.toLowerCase(),
          promotion: promotion.toLowerCase(),
        });
        if (!mv) return false;
        const nextStep: AnalysisStep = {
          fen: ch.fen(),
          san: mv.san,
          lastMove: { from: mv.from, to: mv.to },
        };
        setHistory((prev) => [...prev.slice(0, cursor + 1), nextStep]);
        setCursor((prev) => prev + 1);
        if (soundEnabled) {
          playChessSound(
            ch.isCheckmate() || ch.inCheck() ? "check" : "move",
            soundPack
          );
        }
        return true;
      } catch {
        return false;
      }
    },
    [currentFen, cursor, soundEnabled, soundPack]
  );

  const handlePlayLine = useCallback(
    (pvUci: string[], maxPlies = 1) => {
      if (pvUci.length === 0) return;
      try {
        const ch = new Chess(currentFen);
        const added: AnalysisStep[] = [];
        for (let i = 0; i < Math.min(maxPlies, pvUci.length); i++) {
          const parsed = parseUciMove(pvUci[i]);
          if (!parsed) break;
          const mv = ch.move(parsed);
          if (!mv) break;
          added.push({
            fen: ch.fen(),
            san: mv.san,
            lastMove: { from: mv.from, to: mv.to },
          });
        }
        if (added.length === 0) return;
        setHistory((prev) => [...prev.slice(0, cursor + 1), ...added]);
        setCursor((prev) => prev + added.length);
        if (soundEnabled) {
          playChessSound(ch.inCheck() ? "check" : "move", soundPack);
        }
      } catch {
        // ignore invalid line replay
      }
    },
    [currentFen, cursor, soundEnabled, soundPack]
  );

  const handleReset = useCallback(() => {
    setHistory([
      {
        fen: startFen,
        san: null,
        lastMove: setupMove ? { from: setupMove.from, to: setupMove.to } : null,
      },
    ]);
    setCursor(0);
  }, [startFen, setupMove]);

  const multiPvArrows = useMemo(() => {
    const arrows: Array<{
      from: string;
      to: string;
      color: string;
      opacity: number;
    }> = [];
    // Draw lower-ranked arrows first so #1 renders crispest on top
    const sliced = lines.slice(0, 3);
    for (let i = sliced.length - 1; i >= 0; i--) {
      const parsed = parseUciMove(sliced[i]?.pvUci[0]);
      if (!parsed) continue;
      const style = getArrowStyleForRank(i);
      arrows.push({
        from: parsed.from,
        to: parsed.to,
        color: style.color,
        opacity: style.opacity,
      });
    }
    return arrows;
  }, [lines]);

  const topEvalScore: EvalScore = useMemo(() => {
    if (boardState.isCheckmate) {
      // Side to move is checkmated; whitePct should favor the winning side 100%
      return boardState.turn === "w"
        ? { cp: -10000, mate: -1 }
        : { cp: 10000, mate: 1 };
    }
    if (boardState.isDraw || boardState.isStalemate) {
      return { cp: 0, mate: null };
    }
    return lines[0]?.evalScore ?? { cp: 0, mate: null };
  }, [boardState.isCheckmate, boardState.isDraw, boardState.isStalemate, boardState.turn, lines]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const sourceLabel =
    puzzle.sourceTag === "lichess" || puzzle.source.startsWith("lichess")
      ? "Lichess"
      : puzzle.sourceTag === "chesscom" || puzzle.source.startsWith("chesscom")
        ? "Chess.com"
        : t("puzzles.daily.seedBadge");

  const canGoBack = cursor > 0;
  const canGoForward = cursor < history.length - 1;

  return (
    <div
      data-testid="puzzle-analysis-modal"
      className="fixed inset-0 z-50 bg-[#1B1A18] text-white overflow-y-auto"
    >
      <div className="w-full max-w-[1180px] mx-auto px-3 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 pb-10">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              data-testid="puzzle-analysis-back-btn"
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors shrink-0"
            >
              <BackIcon className="w-4 h-4 shrink-0" />
              <span>{t("puzzles.analysis.back")}</span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Cpu className="w-4 h-4 text-[#81B64C] shrink-0 hidden sm:block" />
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {t("puzzles.analysis.title")}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]">
              {sourceLabel}
            </span>
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[11px] font-mono tabular-nums text-[var(--text-muted)]"
            >
              {puzzle.rating}
            </span>
            <div
              data-testid="puzzle-analysis-depth"
              className="px-2.5 py-0.5 rounded-md bg-[#81B64C]/15 border border-[#81B64C]/40 text-[11px] font-semibold text-[#B7E981] flex items-center gap-1.5"
            >
              {isEvaluating && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
              <span>{t("puzzles.analysis.depth")}</span>
              <span dir="ltr" className="font-mono tabular-nums font-bold">
                {currentDepth > 0 ? currentDepth : "—"}
              </span>
            </div>
          </div>
        </header>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          {/* Interactive Board + Live EvalBar + Transport Controls */}
          <div className="flex flex-col items-center gap-2.5 w-full">
            <div className="flex items-stretch gap-1.5 sm:gap-2 w-full max-w-[612px]">
              <EvalBar
                evalScore={topEvalScore}
                orientation={orientation}
                isCheckmate={boardState.isCheckmate}
                isDraw={boardState.isDraw || boardState.isStalemate}
              />
              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={currentFen}
                  orientation={orientation}
                  themeKey={themeKey}
                  pieceStyle={pieceStyle}
                  lastMove={currentStep.lastMove}
                  secondaryArrows={multiPvArrows}
                  showCoordinates={showCoordinates}
                  animationsEnabled={animationsEnabled}
                  animationKey={`${puzzle.id}-an-${cursor}`}
                  onMoveAttempt={handleMoveAttempt}
                />
              </div>
            </div>

            {/* |<< < > >>| + Flip + Reset */}
            <div
              className="w-full max-w-[612px] flex items-center justify-between gap-2 bg-[var(--surface-1)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-2"
              dir="ltr"
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCursor(0)}
                  disabled={!canGoBack}
                  data-testid="puzzle-analysis-first-btn"
                  aria-label="First move"
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-35 border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursor((c) => Math.max(0, c - 1))}
                  disabled={!canGoBack}
                  data-testid="puzzle-analysis-prev-btn"
                  aria-label="Previous move"
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-35 border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCursor((c) => Math.min(history.length - 1, c + 1))
                  }
                  disabled={!canGoForward}
                  data-testid="puzzle-analysis-next-btn"
                  aria-label="Next move"
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-35 border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursor(history.length - 1)}
                  disabled={!canGoForward}
                  data-testid="puzzle-analysis-last-btn"
                  aria-label="Last move"
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-35 border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
                  data-testid="puzzle-analysis-flip-btn"
                  aria-label={t("puzzles.analysis.flip")}
                  title={t("puzzles.analysis.flip")}
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <ArrowUpDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  data-testid="puzzle-analysis-reset-btn"
                  aria-label={t("puzzles.analysis.reset")}
                  title={t("puzzles.analysis.reset")}
                  className="min-w-[40px] min-h-[38px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] flex items-center justify-center transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: MultiPV=3 Lines + Exploration History + Solution */}
          <aside className="flex flex-col gap-3 w-full">
            {/* Turn & Status strip */}
            <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3 h-3 rounded-sm border shrink-0 ${
                    boardState.turn === "w"
                      ? "bg-white border-white/80"
                      : "bg-[#141311] border-white/50"
                  }`}
                />
                <span className="text-xs font-bold text-white truncate">
                  {boardState.isCheckmate
                    ? t("puzzles.analysis.checkmate")
                    : boardState.isDraw || boardState.isStalemate
                      ? t("puzzles.analysis.draw")
                      : boardState.turn === "w"
                        ? t("puzzles.analysis.whiteToMove")
                        : t("puzzles.analysis.blackToMove")}
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0" dir="ltr">
                MultiPV 3
              </span>
            </div>

            {/* Play From Here vs Bot */}
            {onPlayFromFen && (
              <button
                type="button"
                data-testid="puzzle-analysis-play-bot-btn"
                onClick={() => {
                  const titleLabel = puzzle.sourceTag === "lichess"
                    ? `Lichess #${puzzle.rating}`
                    : t("puzzles.analysis.title");
                  onClose();
                  onPlayFromFen(currentFen, titleLabel);
                }}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#81B64C]/18 hover:bg-[#81B64C]/28 border border-[#81B64C]/45 text-[#B9EA85] text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <Swords className="w-4 h-4 text-[#A7E16C] shrink-0" />
                <span>{t("puzzles.analysis.playFromHere")}</span>
              </button>
            )}

            {/* Top 3 Stockfish Candidate Lines */}
            <section
              data-testid="puzzle-analysis-lines"
              className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-white">
                  {t("puzzles.analysis.topLines")}
                </h3>
                {isEvaluating && (
                  <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>{t("puzzles.analysis.evaluating")}</span>
                  </span>
                )}
              </div>

              {evalError && (
                <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/12 border border-[#EF4444]/30 rounded-lg px-2.5 py-2">
                  {evalError}
                </p>
              )}

              {!evalError && lines.length === 0 && isEvaluating && (
                <div className="flex flex-col gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-10 rounded-lg bg-[var(--surface-2)]/70 animate-pulse"
                    />
                  ))}
                </div>
              )}

              {!evalError && lines.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {lines.slice(0, 3).map((line, idx) => {
                    const evalText = formatEvalDisplay(line.evalScore);
                    const arrowStyle = getArrowStyleForRank(idx);
                    return (
                      <div
                        key={`pv-${line.multipv}`}
                        data-testid={`puzzle-analysis-line-${idx + 1}`}
                        className="rounded-lg bg-[var(--surface-2)]/75 hover:bg-[var(--surface-2)] border border-[var(--border-subtle)] px-2.5 py-2 flex flex-col gap-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{
                              backgroundColor: arrowStyle.color,
                              opacity: arrowStyle.opacity,
                            }}
                          />
                          <span
                            dir="ltr"
                            className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums border shrink-0 ${getEvalBadgeStyle(line)}`}
                          >
                            {evalText}
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePlayLine(line.pvUci, 1)}
                            dir="ltr"
                            className="text-xs font-mono font-extrabold text-white hover:text-[#B7E981] transition-colors truncate"
                          >
                            {line.pvSan[0] ?? "—"}
                          </button>
                          <span
                            dir="ltr"
                            className="ms-auto text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0"
                          >
                            d{line.depth}
                          </span>
                        </div>
                        {line.pvSan.length > 1 && (
                          <div
                            className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-[var(--text-muted)]"
                            dir="ltr"
                          >
                            {line.pvSan.slice(1, 7).map((san, moveIdx) => (
                              <button
                                key={`${line.multipv}-${moveIdx}-${san}`}
                                type="button"
                                onClick={() =>
                                  handlePlayLine(line.pvUci, moveIdx + 2)
                                }
                                className="px-1 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                              >
                                {san}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {(boardState.isCheckmate || boardState.isDraw || boardState.isStalemate) && (
                <p className="text-xs text-[var(--text-muted)] py-1">
                  {boardState.isCheckmate
                    ? t("puzzles.analysis.checkmate")
                    : t("puzzles.analysis.draw")}
                </p>
              )}
            </section>

            {/* Exploration Moves Trail */}
            <section className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-white">
                  {t("puzzles.analysis.movesTried")}
                </h3>
                {history.length > 1 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-[11px] font-semibold text-[#5EEAD4] hover:underline"
                  >
                    {t("puzzles.analysis.reset")}
                  </button>
                )}
              </div>
              {history.length <= 1 ? (
                <p className="text-[11px] text-[var(--text-muted)]">
                  {t("puzzles.analysis.exploreHint")}
                </p>
              ) : (
                <div
                  className="flex flex-wrap items-center gap-1 text-xs font-mono"
                  dir="ltr"
                >
                  {history.slice(1).map((step, i) => {
                    const targetIdx = i + 1;
                    const active = cursor === targetIdx;
                    return (
                      <button
                        key={`${step.san}-${targetIdx}`}
                        type="button"
                        onClick={() => setCursor(targetIdx)}
                        className={`px-2 py-0.5 rounded-md border transition-colors ${
                          active
                            ? "bg-[#81B64C]/25 border-[#81B64C]/60 text-[#B7E981] font-bold"
                            : "bg-[var(--surface-2)] border-transparent text-[var(--text-secondary)] hover:text-white"
                        }`}
                      >
                        {step.san}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Puzzle Official Solution Reference */}
            {solutionSanTokens.length > 0 && (
              <section className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 flex flex-col gap-2">
                <h3 className="text-xs font-extrabold text-white">
                  {t("puzzles.analysis.solutionLabel")}
                </h3>
                <div
                  className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums"
                  dir="ltr"
                >
                  {solutionSanTokens.map((san, idx) => (
                    <span
                      key={`sol-${san}-${idx}`}
                      className={`px-2 py-0.5 rounded-md ${
                        idx % 2 === 0
                          ? "bg-[#81B64C]/20 text-[#A7E16C] font-bold"
                          : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                      }`}
                    >
                      {san}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
