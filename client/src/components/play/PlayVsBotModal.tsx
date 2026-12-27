import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import {
  BarChart2,
  Bot,
  EyeOff,
  Flag,
  FlipVertical2,
  Handshake,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Settings,
  Swords,
  Trophy,
  Undo2,
  X,
} from "lucide-react";
import type { EvalScore, MoveClassification } from "@shared/chess";
import { DEFAULT_COACH_ID, type CoachPersonaId } from "@shared/coachPersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import type { TranslationKey } from "@/lib/i18n";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachAvatar } from "@/components/coach/CoachAvatar";
import { EvalBar } from "@/components/review/EvalBar";
import {
  evalToWinProbability,
  getSharedStockfishEngine,
  type BotEngineOptions,
} from "@/lib/chessEngine";
import { estimatePositionEvalPawns } from "@/lib/learningHelpers";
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

export const STANDARD_START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const PLAY_BOT_EVAL_STORAGE_KEY = "mirqab_play_bot_show_eval_v1";
export const BOT_MIN_DELAY_MS = 650;
export const BOT_MAX_DELAY_MS = 1300;

export function computeBotThinkingDelayMs(
  rng: () => number = Math.random
): number {
  const sample = Math.max(0, Math.min(0.999999, rng()));
  return (
    BOT_MIN_DELAY_MS +
    Math.floor(sample * (BOT_MAX_DELAY_MS - BOT_MIN_DELAY_MS + 1))
  );
}

export function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0 || signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function readStoredShowEvalBar(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    const raw = localStorage.getItem(PLAY_BOT_EVAL_STORAGE_KEY);
    if (raw === "0" || raw === "false") return false;
    return true;
  } catch {
    return true;
  }
}

export type BotSideChoice = "w" | "b" | "current";

export interface BotPreset {
  elo: number;
  labelKey: TranslationKey;
  skillLevel: number;
  limitStrength: boolean;
  uciElo?: number;
  depth: number;
  movetimeMs: number;
  multiPv: number;
  blunderChance: number;
}

export const BOT_PRESETS: readonly BotPreset[] = [
  {
    elo: 800,
    labelKey: "playBot.tier.800",
    skillLevel: 0,
    limitStrength: true,
    uciElo: 800,
    depth: 2,
    movetimeMs: 450,
    multiPv: 4,
    blunderChance: 0.42,
  },
  {
    elo: 1200,
    labelKey: "playBot.tier.1200",
    skillLevel: 3,
    limitStrength: true,
    uciElo: 1200,
    depth: 4,
    movetimeMs: 650,
    multiPv: 3,
    blunderChance: 0.24,
  },
  {
    elo: 1600,
    labelKey: "playBot.tier.1600",
    skillLevel: 8,
    limitStrength: true,
    uciElo: 1600,
    depth: 7,
    movetimeMs: 900,
    multiPv: 2,
    blunderChance: 0.1,
  },
  {
    elo: 2000,
    labelKey: "playBot.tier.2000",
    skillLevel: 13,
    limitStrength: true,
    uciElo: 2000,
    depth: 10,
    movetimeMs: 1200,
    multiPv: 1,
    blunderChance: 0,
  },
  {
    elo: 2400,
    labelKey: "playBot.tier.2400",
    skillLevel: 17,
    limitStrength: true,
    uciElo: 2400,
    depth: 13,
    movetimeMs: 1600,
    multiPv: 1,
    blunderChance: 0,
  },
  {
    elo: 2800,
    labelKey: "playBot.tier.2800",
    skillLevel: 20,
    limitStrength: false,
    depth: 16,
    movetimeMs: 2200,
    multiPv: 1,
    blunderChance: 0,
  },
];

export interface PlayVsBotLaunchState {
  startFen: string;
  title?: string;
  eco?: string;
  defaultSide?: BotSideChoice;
}

export interface PlayVsBotModalProps {
  open: boolean;
  startFen: string;
  title?: string;
  eco?: string;
  defaultSide?: BotSideChoice;
  initialDifficultyElo?: number;
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  premovesEnabled?: boolean;
  onTogglePremoves?: (enabled: boolean) => void;
  onClose: () => void;
  onReviewPlayedGame?: (pgn: string) => void;
}

function getTurnFromFen(fen: string): "w" | "b" {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

function normalizeFenEval(fen: string): EvalScore {
  const pawns = estimatePositionEvalPawns(fen);
  return { cp: Math.round(pawns * 100), mate: null };
}

function pickLocalFallbackMove(fen: string, elo: number): string | null {
  try {
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;
    if (elo <= 800 && Math.random() < 0.4) {
      return legal[Math.floor(Math.random() * legal.length)].san;
    }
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

function buildPlayedPgn(params: {
  startFen: string;
  sanHistory: string[];
  playerColor: "w" | "b";
  botElo: number;
  result: "1-0" | "0-1" | "1/2-1/2" | "*";
  title?: string;
}): string {
  const { startFen, sanHistory, playerColor, botElo, result, title } = params;
  const isStandard = startFen.trim() === STANDARD_START_FEN;
  const chess = isStandard ? new Chess() : new Chess(startFen);

  const headers: string[] = [
    `[Event "${(title || "Mirqab Play vs Bot").replace(/"/g, "'")}"]`,
    `[Site "Mirqab"]`,
    `[White "${playerColor === "w" ? "You" : `Stockfish ${botElo}`}"]`,
    `[Black "${playerColor === "b" ? "You" : `Stockfish ${botElo}`}"]`,
    `[Result "${result}"]`,
  ];
  if (!isStandard) {
    headers.push(`[SetUp "1"]`);
    headers.push(`[FEN "${startFen}"]`);
  }

  for (const san of sanHistory) {
    try {
      chess.move(san);
    } catch {
      break;
    }
  }

  const movePairs: string[] = [];
  const startTurn = getTurnFromFen(startFen);
  const startMoveNum = Number(startFen.split(" ")[5]) || 1;
  let moveNum = startMoveNum;

  for (let i = 0; i < sanHistory.length; i++) {
    const isWhiteMove = (startTurn === "w" ? i : i + 1) % 2 === 0;
    if (i === 0 && !isWhiteMove) {
      movePairs.push(`${moveNum}... ${sanHistory[i]}`);
      moveNum += 1;
    } else if (isWhiteMove) {
      movePairs.push(`${moveNum}. ${sanHistory[i]}`);
    } else {
      movePairs.push(sanHistory[i]);
      moveNum += 1;
    }
  }

  const body = `${movePairs.join(" ")} ${result}`.trim();
  return `${headers.join("\n")}\n\n${body}`;
}

export function PlayVsBotModal({
  open,
  startFen,
  title,
  eco,
  defaultSide = "current",
  initialDifficultyElo = 1600,
  themeKey,
  pieceStyle,
  soundPack,
  soundEnabled,
  animationsEnabled,
  showCoordinates,
  selectedCoachId = DEFAULT_COACH_ID,
  coachUseGif = true,
  premovesEnabled: premovesEnabledProp,
  onTogglePremoves,
  onClose,
  onReviewPlayedGame,
}: PlayVsBotModalProps) {
  const { t } = useLanguage();
  const safeStartFen = useMemo(() => {
    try {
      const c = new Chess(startFen);
      return c.fen();
    } catch {
      return STANDARD_START_FEN;
    }
  }, [startFen]);

  const [difficultyElo, setDifficultyElo] = useState<number>(
    BOT_PRESETS.some((p) => p.elo === initialDifficultyElo)
      ? initialDifficultyElo
      : 1600
  );
  const [sideChoice, setSideChoice] = useState<BotSideChoice>(defaultSide);
  const [boardOrientation, setBoardOrientation] = useState<"w" | "b">(() =>
    defaultSide === "current" ? getTurnFromFen(safeStartFen) : defaultSide
  );
  const [showEvalBar, setShowEvalBar] = useState<boolean>(() =>
    readStoredShowEvalBar()
  );
  const [localPremovesEnabled, setLocalPremovesEnabled] = useState<boolean>(
    premovesEnabledProp ?? true
  );
  useEffect(() => {
    if (typeof premovesEnabledProp === "boolean") {
      setLocalPremovesEnabled(premovesEnabledProp);
    }
  }, [premovesEnabledProp]);

  const premovesActive =
    onTogglePremoves && typeof premovesEnabledProp === "boolean"
      ? premovesEnabledProp
      : localPremovesEnabled;


  const [fenHistory, setFenHistory] = useState<string[]>([safeStartFen]);
  const [sanHistory, setSanHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [queuedPremove, setQueuedPremove] = useState<QueuedPremove | null>(null);
  const [evalScore, setEvalScore] = useState<EvalScore>(() =>
    normalizeFenEval(safeStartFen)
  );
  const [thinking, setThinking] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintArrow, setHintArrow] = useState<{
    from: string;
    to: string;
    san: string;
  } | null>(null);
  const [resigned, setResigned] = useState(false);
  const [coachCls, setCoachCls] = useState<MoveClassification | null>(null);
  const [coachTrigger, setCoachTrigger] = useState<string | number | null>(null);
  const [gameStarted, setGameStarted] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmingAction, setConfirmingAction] = useState<
    "resign" | "restart" | null
  >(null);

  const botAbortRef = useRef<AbortController | null>(null);
  const hintAbortRef = useRef<AbortController | null>(null);
  const premoveTimerRef = useRef<number | null>(null);
  const queuedPremoveRef = useRef<QueuedPremove | null>(null);
  const premovesActiveRef = useRef<boolean>(premovesActive);
  premovesActiveRef.current = premovesActive;
  const mobileMoveStripRef = useRef<HTMLDivElement | null>(null);
  const desktopMoveListRef = useRef<HTMLDivElement | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const prevOpenRef = useRef(false);

  const playerColor: "w" | "b" = useMemo(() => {
    if (sideChoice === "w" || sideChoice === "b") return sideChoice;
    return getTurnFromFen(safeStartFen);
  }, [sideChoice, safeStartFen]);

  const activePreset = useMemo(
    () =>
      BOT_PRESETS.find((p) => p.elo === difficultyElo) ??
      BOT_PRESETS[2],
    [difficultyElo]
  );

  const currentFen = fenHistory[fenHistory.length - 1] ?? safeStartFen;

  const gameOutcome = useMemo<{
    status: "playing" | "win" | "loss" | "draw" | "resigned";
    reasonKey: TranslationKey | null;
    pgnResult: "1-0" | "0-1" | "1/2-1/2" | "*";
    isCheckmate: boolean;
    isDraw: boolean;
  }>(() => {
    if (resigned) {
      return {
        status: "resigned",
        reasonKey: "playBot.resultResigned",
        pgnResult: playerColor === "w" ? "0-1" : "1-0",
        isCheckmate: false,
        isDraw: false,
      };
    }
    try {
      const c = new Chess(currentFen);
      if (c.isCheckmate()) {
        const playerWon = c.turn() !== playerColor;
        return {
          status: playerWon ? "win" : "loss",
          reasonKey: playerWon
            ? "playBot.resultCheckmateWin"
            : "playBot.resultCheckmateLoss",
          pgnResult: c.turn() === "w" ? "0-1" : "1-0",
          isCheckmate: true,
          isDraw: false,
        };
      }
      if (c.isStalemate()) {
        return {
          status: "draw",
          reasonKey: "playBot.resultStalemate",
          pgnResult: "1/2-1/2",
          isCheckmate: false,
          isDraw: true,
        };
      }
      if (c.isDraw()) {
        return {
          status: "draw",
          reasonKey: "playBot.resultDraw",
          pgnResult: "1/2-1/2",
          isCheckmate: false,
          isDraw: true,
        };
      }
    } catch {
      // ignore
    }
    return {
      status: "playing",
      reasonKey: null,
      pgnResult: "*",
      isCheckmate: false,
      isDraw: false,
    };
  }, [currentFen, playerColor, resigned]);

  const isPlayerTurn =
    gameOutcome.status === "playing" &&
    getTurnFromFen(currentFen) === playerColor;

  const clearConfirm = useCallback(() => {
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    setConfirmingAction(null);
  }, []);

  const requestConfirm = useCallback((action: "resign" | "restart") => {
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    setConfirmingAction(action);
    confirmTimerRef.current = window.setTimeout(() => {
      confirmTimerRef.current = null;
      setConfirmingAction(null);
    }, 3000);
  }, []);

  const clearPremove = useCallback(() => {
    if (premoveTimerRef.current !== null) {
      window.clearTimeout(premoveTimerRef.current);
      premoveTimerRef.current = null;
    }
    queuedPremoveRef.current = null;
    setQueuedPremove(null);
  }, []);

  const handleTogglePremoves = useCallback(
    (next: boolean) => {
      if (!next) {
        clearPremove();
      }
      setLocalPremovesEnabled(next);
      onTogglePremoves?.(next);
    },
    [clearPremove, onTogglePremoves]
  );

  const setPremove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!premovesActiveRef.current) return;
      const next: QueuedPremove = {
        from: from as Square,
        to: to as Square,
        promotion: (promotion as PremovePromotionPiece | undefined) ?? undefined,
      };
      queuedPremoveRef.current = next;
      setQueuedPremove(next);
    },
    []
  );

  const cancelPendingEngine = useCallback(() => {
    if (premoveTimerRef.current !== null) {
      window.clearTimeout(premoveTimerRef.current);
      premoveTimerRef.current = null;
    }
    botAbortRef.current?.abort();
    botAbortRef.current = null;
    hintAbortRef.current?.abort();
    hintAbortRef.current = null;
    setThinking(false);
    setHintLoading(false);
  }, []);

  const runBotMove = useCallback(
    async (fenForBot: string, preset: BotPreset, humanColor: "w" | "b") => {
      botAbortRef.current?.abort();
      const controller = new AbortController();
      botAbortRef.current = controller;
      setThinking(true);
      setHintArrow(null);

      const thinkStartedAt = Date.now();
      const targetDelayMs = computeBotThinkingDelayMs();

      let chosenSan: string | null = null;
      let nextScore: EvalScore | null = null;

      try {
        const engine = getSharedStockfishEngine();
        const botOpts: BotEngineOptions = {
          skillLevel: preset.skillLevel,
          limitStrength: preset.limitStrength,
          uciElo: preset.uciElo,
          maxMovetimeMs: preset.movetimeMs,
        };
        const res = await engine.evaluatePosition(
          fenForBot,
          preset.depth,
          preset.multiPv,
          preset.movetimeMs + 3000,
          controller.signal,
          botOpts
        );
        if (controller.signal.aborted) return;

        nextScore = res.evalScore;

        // Soften lower Elo tiers so 800/1200/1600 feel genuinely human & beatable
        if (
          preset.blunderChance > 0 &&
          res.lines.length > 1 &&
          Math.random() < preset.blunderChance
        ) {
          const altPool = res.lines.slice(1);
          const pick = altPool[Math.floor(Math.random() * altPool.length)];
          chosenSan = pick?.pvSan?.[0] ?? res.bestMoveSan;
        } else {
          chosenSan = res.bestMoveSan;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }

      if (!chosenSan) {
        chosenSan = pickLocalFallbackMove(fenForBot, preset.elo);
      }
      if (controller.signal.aborted) return;

      // Enforce natural 650-1300ms human-like thinking delay so bot moves never teleport at 0ms
      const remainingDelayMs = targetDelayMs - (Date.now() - thinkStartedAt);
      if (remainingDelayMs > 0) {
        await waitWithAbort(remainingDelayMs, controller.signal);
        if (controller.signal.aborted) return;
      }

      let afterFen: string | null = null;
      let botFinalEval: EvalScore | null = null;
      let botEndedGame = false;

      if (chosenSan) {
        try {
          const chess = new Chess(fenForBot);
          const mv = chess.move(chosenSan);
          if (mv) {
            afterFen = chess.fen();
            botEndedGame = chess.isGameOver();
            const prevEval = normalizeFenEval(fenForBot);
            const finalEval = nextScore ?? normalizeFenEval(afterFen);
            botFinalEval = finalEval;
            const wBefore = evalToWinProbability(prevEval);
            const wAfter = evalToWinProbability(finalEval);
            const humanBefore = humanColor === "w" ? wBefore : 100 - wBefore;
            const humanAfter = humanColor === "w" ? wAfter : 100 - wAfter;
            const drop = humanBefore - humanAfter;

            setFenHistory((prev) => [...prev, afterFen!]);
            setSanHistory((prev) => [...prev, mv.san]);
            setLastMove({ from: mv.from, to: mv.to });
            setEvalScore(finalEval);
            if (drop >= 14) {
              setCoachCls("blunder");
              setCoachTrigger(`bot-blunder-${Date.now()}`);
            } else if (drop >= 7) {
              setCoachCls("mistake");
              setCoachTrigger(`bot-mistake-${Date.now()}`);
            }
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

      // Consume any queued premove right after the bot's reply
      const pendingPremove = queuedPremoveRef.current;
      queuedPremoveRef.current = null;
      setQueuedPremove(null);

      if (
        afterFen &&
        !botEndedGame &&
        pendingPremove &&
        premovesActiveRef.current
      ) {
        const validation = tryValidateQueuedPremove(
          afterFen,
          pendingPremove,
          humanColor
        );
        if (validation.legal) {
          if (premoveTimerRef.current !== null) {
            window.clearTimeout(premoveTimerRef.current);
          }
          const fenSnapshot = afterFen;
          const baseEval = botFinalEval ?? normalizeFenEval(afterFen);
          premoveTimerRef.current = window.setTimeout(() => {
            premoveTimerRef.current = null;
            if (controller.signal.aborted || !premovesActiveRef.current) return;
            try {
              const playerChess = new Chess(fenSnapshot);
              const playerMv = playerChess.move({
                from: validation.from,
                to: validation.to,
                promotion: validation.promotion ?? "q",
              });
              if (!playerMv) return;

              const postPremoveFen = playerChess.fen();
              const beforeProb = evalToWinProbability(baseEval);
              const afterEval = normalizeFenEval(postPremoveFen);
              const afterProb = evalToWinProbability(afterEval);
              const humanBefore =
                humanColor === "w" ? beforeProb : 100 - beforeProb;
              const humanAfter =
                humanColor === "w" ? afterProb : 100 - afterProb;
              const drop = humanBefore - humanAfter;

              setFenHistory((prev) => [...prev, postPremoveFen]);
              setSanHistory((prev) => [...prev, playerMv.san]);
              setLastMove({ from: playerMv.from, to: playerMv.to });
              setEvalScore(afterEval);

              if (playerChess.isCheckmate()) {
                setCoachCls("brilliant");
                setCoachTrigger(`mate-premove-${Date.now()}`);
              } else if (drop <= 1.2 && playerMv.san.includes("x")) {
                setCoachCls("best");
                setCoachTrigger(`good-premove-${Date.now()}`);
              } else if (drop >= 14) {
                setCoachCls("mistake");
                setCoachTrigger(`drop-premove-${Date.now()}`);
              }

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
                void runBotMove(postPremoveFen, preset, humanColor);
              }
            } catch {
              // ignore invalid premove execution
            }
          }, 60);
        }
      }
    },
    [soundEnabled, soundPack]
  );

  const resetGame = useCallback(
    (
      nextSide: BotSideChoice = sideChoice,
      nextPreset: BotPreset = activePreset,
      autoStartBot = true
    ) => {
      clearConfirm();
      clearPremove();
      cancelPendingEngine();
      const resolvedPlayerColor =
        nextSide === "current" ? getTurnFromFen(safeStartFen) : nextSide;
      setBoardOrientation(resolvedPlayerColor);
      setFenHistory([safeStartFen]);
      setSanHistory([]);
      setLastMove(null);
      setHintArrow(null);
      setResigned(false);
      setCoachCls(null);
      setCoachTrigger(`reset-${Date.now()}`);
      setEvalScore(normalizeFenEval(safeStartFen));

      if (autoStartBot) {
        try {
          const c = new Chess(safeStartFen);
          if (!c.isGameOver() && c.turn() !== resolvedPlayerColor) {
            void runBotMove(safeStartFen, nextPreset, resolvedPlayerColor);
          }
        } catch {
          // ignore
        }
      }
    },
    [
      activePreset,
      cancelPendingEngine,
      clearConfirm,
      clearPremove,
      runBotMove,
      safeStartFen,
      sideChoice,
    ]
  );

  // Initialize cleanly whenever modal opens or starting FEN changes
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      const isDesktop =
        typeof window !== "undefined" ? window.innerWidth >= 1024 : true;
      setSideChoice(defaultSide);
      setSettingsOpen(false);
      setGameStarted(isDesktop);
      resetGame(defaultSide, activePreset, isDesktop);
    } else if (!open && prevOpenRef.current) {
      clearConfirm();
      clearPremove();
      setSettingsOpen(false);
      cancelPendingEngine();
    }
    prevOpenRef.current = open;
  }, [open, defaultSide, activePreset, resetGame, cancelPendingEngine, clearConfirm, clearPremove]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (queuedPremoveRef.current) {
          clearPremove();
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        clearConfirm();
        cancelPendingEngine();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, settingsOpen, cancelPendingEngine, clearConfirm, clearPremove, onClose]);

  useEffect(() => {
    return () => {
      clearConfirm();
      clearPremove();
      cancelPendingEngine();
    };
  }, [cancelPendingEngine, clearConfirm, clearPremove]);

  // Clear any queued premove or pending confirmation once the game finishes or premoves are turned off
  useEffect(() => {
    if (gameOutcome.status !== "playing") {
      clearConfirm();
      clearPremove();
    }
  }, [clearConfirm, clearPremove, gameOutcome.status]);

  useEffect(() => {
    if (!premovesActive) {
      clearPremove();
    }
  }, [clearPremove, premovesActive]);

  // Strictly container-only scrolling so outer page/modal never jumps
  useEffect(() => {
    const mobileStrip = mobileMoveStripRef.current;
    if (mobileStrip) {
      mobileStrip.scrollLeft = mobileStrip.scrollWidth;
    }
    const desktopList = desktopMoveListRef.current;
    if (desktopList) {
      desktopList.scrollTop = desktopList.scrollHeight;
    }
  }, [sanHistory.length]);

  const handlePlayerMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!isPlayerTurn || thinking) return false;
      try {
        const chess = new Chess(currentFen);
        const mv = chess.move({ from, to, promotion: promotion || "q" });
        if (!mv) return false;

        hintAbortRef.current?.abort();
        setHintLoading(false);
        setHintArrow(null);

        const nextFen = chess.fen();
        const beforeProb = evalToWinProbability(evalScore);
        const afterEval = normalizeFenEval(nextFen);
        const afterProb = evalToWinProbability(afterEval);
        const humanBefore = playerColor === "w" ? beforeProb : 100 - beforeProb;
        const humanAfter = playerColor === "w" ? afterProb : 100 - afterProb;
        const drop = humanBefore - humanAfter;

        setFenHistory((prev) => [...prev, nextFen]);
        setSanHistory((prev) => [...prev, mv.san]);
        setLastMove({ from: mv.from, to: mv.to });
        setEvalScore(afterEval);

        if (chess.isCheckmate()) {
          setCoachCls("brilliant");
          setCoachTrigger(`mate-${sanHistory.length + 1}`);
        } else if (drop <= 1.2 && mv.san.includes("x")) {
          setCoachCls("best");
          setCoachTrigger(`good-${sanHistory.length + 1}`);
        } else if (drop >= 14) {
          setCoachCls("mistake");
          setCoachTrigger(`drop-${sanHistory.length + 1}`);
        }

        playChessSound(
          mv.san.includes("x") ? "capture" : chess.isCheck() ? "check" : "move",
          soundEnabled,
          soundPack
        );

        if (!chess.isGameOver()) {
          void runBotMove(nextFen, activePreset, playerColor);
        }
        return true;
      } catch {
        return false;
      }
    },
    [
      activePreset,
      currentFen,
      evalScore,
      isPlayerTurn,
      playerColor,
      runBotMove,
      sanHistory.length,
      soundEnabled,
      soundPack,
      thinking,
    ]
  );

  const handleTakeback = useCallback(() => {
    if (fenHistory.length <= 1) return;
    clearConfirm();
    clearPremove();
    cancelPendingEngine();
    setResigned(false);
    setHintArrow(null);
    const drop = fenHistory.length >= 3 && isPlayerTurn ? 2 : 1;
    const nextFens = fenHistory.slice(0, Math.max(1, fenHistory.length - drop));
    const nextSans = sanHistory.slice(0, Math.max(0, sanHistory.length - drop));
    setFenHistory(nextFens);
    setSanHistory(nextSans);
    setLastMove(null);
    const targetFen = nextFens[nextFens.length - 1] ?? safeStartFen;
    setEvalScore(normalizeFenEval(targetFen));
  }, [cancelPendingEngine, clearConfirm, clearPremove, fenHistory, isPlayerTurn, safeStartFen, sanHistory]);

  const handleHint = useCallback(async () => {
    if (!isPlayerTurn || thinking || hintLoading) return;
    hintAbortRef.current?.abort();
    const controller = new AbortController();
    hintAbortRef.current = controller;
    setHintLoading(true);
    try {
      const engine = getSharedStockfishEngine();
      const res = await engine.evaluatePosition(
        currentFen,
        10,
        1,
        5000,
        controller.signal,
        { skillLevel: 20, limitStrength: false, maxMovetimeMs: 2500 }
      );
      if (controller.signal.aborted) return;
      if (res.bestMoveUci && res.bestMoveUci.length >= 4) {
        setHintArrow({
          from: res.bestMoveUci.slice(0, 2),
          to: res.bestMoveUci.slice(2, 4),
          san: res.bestMoveSan ?? res.bestMoveUci,
        });
        setEvalScore(res.evalScore);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    } finally {
      if (!controller.signal.aborted) {
        setHintLoading(false);
      }
    }
  }, [currentFen, hintLoading, isPlayerTurn, thinking]);

  const handleReviewGame = useCallback(() => {
    if (!onReviewPlayedGame) return;
    cancelPendingEngine();
    const pgn = buildPlayedPgn({
      startFen: safeStartFen,
      sanHistory,
      playerColor,
      botElo: activePreset.elo,
      result: gameOutcome.pgnResult,
      title,
    });
    onClose();
    onReviewPlayedGame(pgn);
  }, [
    activePreset.elo,
    cancelPendingEngine,
    gameOutcome.pgnResult,
    onClose,
    onReviewPlayedGame,
    playerColor,
    safeStartFen,
    sanHistory,
    title,
  ]);

  if (!open) return null;

  const isFinished = gameOutcome.status !== "playing";

  const coachEvent =
    gameOutcome.status === "win"
      ? "victory"
      : gameOutcome.status === "loss" || gameOutcome.status === "resigned"
        ? "defeat"
        : null;

  const statusText = isFinished && gameOutcome.reasonKey
    ? t(gameOutcome.reasonKey)
    : queuedPremove
      ? t("playBot.premoveQueued")
      : thinking
        ? t("playBot.botThinking")
        : hintLoading
          ? t("playBot.hintLoading")
          : t("playBot.yourTurn");

  const handleStartPlaying = () => {
    setSettingsOpen(false);
    setGameStarted(true);
    resetGame(sideChoice, activePreset, true);
  };

  const handleRestartClick = () => {
    if (sanHistory.length > 0 && !isFinished) {
      if (confirmingAction === "restart") {
        resetGame(sideChoice, activePreset, true);
      } else {
        requestConfirm("restart");
      }
      return;
    }
    resetGame(sideChoice, activePreset, true);
  };

  const handleResignClick = () => {
    if (isFinished) return;
    if (confirmingAction === "resign") {
      clearConfirm();
      clearPremove();
      cancelPendingEngine();
      setResigned(true);
    } else {
      requestConfirm("resign");
    }
  };

  const renderStrengthGrid = (compact = false) => (
    <div className="space-y-2">
      <div className="text-[11px] font-bold text-[var(--text-secondary)]">
        {t("playBot.difficultyLabel")}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {BOT_PRESETS.map((preset) => {
          const selected = preset.elo === difficultyElo;
          return (
            <button
              key={preset.elo}
              type="button"
              data-testid={
                compact
                  ? `play-bot-settings-elo-${preset.elo}`
                  : `play-bot-elo-${preset.elo}`
              }
              onClick={() => setDifficultyElo(preset.elo)}
              className={`px-2 ${compact ? "py-1.5" : "py-2"} rounded-lg border text-center transition-colors ${
                selected
                  ? "bg-[#81B64C]/20 border-[#81B64C] text-white"
                  : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              <div
                dir="ltr"
                className="font-mono tabular-nums text-xs font-extrabold leading-tight"
              >
                {preset.elo}
              </div>
              <div className="text-[10px] truncate mt-0.5 opacity-85">
                {t(preset.labelKey)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSidePicker = (compact = false, closeAfterPick = false) => (
    <div className="space-y-2">
      <div className="text-[11px] font-bold text-[var(--text-secondary)]">
        {t("playBot.sideLabel")}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: "w", labelKey: "playBot.sideWhite" },
            { id: "b", labelKey: "playBot.sideBlack" },
            { id: "current", labelKey: "playBot.sideCurrent" },
          ] as const
        ).map(({ id, labelKey }) => {
          const active = sideChoice === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={
                compact ? `play-bot-settings-side-${id}` : `play-bot-side-${id}`
              }
              onClick={() => {
                setSideChoice(id);
                resetGame(id, activePreset, gameStarted);
                if (closeAfterPick) setSettingsOpen(false);
              }}
              className={`${compact ? "h-8" : "h-9"} px-2 rounded-lg border text-xs font-bold transition-colors truncate ${
                active
                  ? "bg-[#81B64C] border-[#81B64C] text-[#141711]"
                  : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              {t(labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderOutcomeIcon = (size: "sm" | "md") => {
    const iconSize = size === "sm" ? "w-4 h-4" : "w-5 h-5";
    const boxSize = size === "sm" ? "w-8 h-8 rounded-lg" : "w-10 h-10 rounded-xl";
    if (gameOutcome.status === "win") {
      return (
        <div
          data-testid="play-bot-outcome-icon-win"
          className={`${boxSize} bg-[#81B64C]/20 flex items-center justify-center shrink-0`}
        >
          <Trophy className={`${iconSize} text-[#F7C631]`} />
        </div>
      );
    }
    if (gameOutcome.status === "draw") {
      return (
        <div
          data-testid="play-bot-outcome-icon-draw"
          className={`${boxSize} bg-[var(--surface-2)] flex items-center justify-center shrink-0`}
        >
          <Handshake className={`${iconSize} text-[var(--text-secondary)]`} />
        </div>
      );
    }
    if (gameOutcome.status === "loss") {
      return (
        <div
          data-testid="play-bot-outcome-icon-loss"
          className={`${boxSize} bg-[#EF4444]/15 flex items-center justify-center shrink-0`}
        >
          <Flag className={`${iconSize} text-[#FCA5A5]`} />
        </div>
      );
    }
    return (
      <div
        data-testid="play-bot-outcome-icon-resigned"
        className={`${boxSize} bg-[var(--surface-2)] flex items-center justify-center shrink-0`}
      >
        <Flag className={`${iconSize} text-[var(--text-secondary)]`} />
      </div>
    );
  };

  const outcomeCardTone =
    gameOutcome.status === "win"
      ? "bg-[#222B1E] border-[#81B64C]/50"
      : gameOutcome.status === "loss"
        ? "bg-[#261A1A] border-[#EF4444]/40"
        : "bg-[var(--surface-1)] border-[var(--border-subtle)]";

  const outcomeLabelTone =
    gameOutcome.status === "win"
      ? "text-[#A7E16C]"
      : gameOutcome.status === "loss"
        ? "text-[#FCA5A5]"
        : "text-[var(--text-secondary)]";

  const showMobilePreGame = !gameStarted && sanHistory.length === 0 && !isFinished;

  return (
    <div
      data-testid="play-vs-bot-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("playBot.title")}
      className="fixed inset-0 z-50 bg-[#141311]/95 lg:bg-black/85 flex flex-col lg:items-center lg:justify-center lg:p-4 overflow-hidden"
    >
      <div
        data-testid="play-vs-bot-shell"
        className="w-full h-[100dvh] lg:h-auto lg:max-h-[94dvh] lg:max-w-[1040px] bg-[#1B1A17] lg:rounded-2xl lg:border lg:border-white/15 lg:shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="relative shrink-0">
          <header className="relative z-30 px-2.5 py-2 sm:px-4 sm:py-2.5 border-b border-[var(--border-subtle)] bg-[#21201C] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  clearConfirm();
                  setSettingsOpen(false);
                  cancelPendingEngine();
                  onClose();
                }}
                data-testid="play-bot-exit-btn"
                aria-label={t("playBot.exit")}
                className="lg:hidden p-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="hidden lg:flex w-8 h-8 rounded-lg bg-[#81B64C]/20 border border-[#81B64C]/40 items-center justify-center shrink-0">
                <Swords className="w-4 h-4 text-[#A7E16C]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="text-xs sm:text-sm font-extrabold text-white truncate">
                    {t("playBot.title")}
                  </h2>
                  <span
                    dir="ltr"
                    className="lg:hidden px-1.5 py-0.5 rounded bg-[#203324] border border-[#81B64C]/35 text-[#A7E16C] font-mono tabular-nums text-[10px] font-bold shrink-0 inline-flex items-center gap-1"
                  >
                    <Bot className="w-2.5 h-2.5" />
                    {activePreset.elo}
                  </span>
                </div>
                <p className="hidden lg:block text-[11px] text-[var(--text-muted)] truncate">
                  {title || "Stockfish"}
                  {eco ? (
                    <>
                      {" "}
                      · <span dir="ltr" className="font-mono">{eco}</span>
                    </>
                  ) : null}{" "}
                  ·{" "}
                  <span dir="ltr" className="font-mono tabular-nums text-[#A7E16C]">
                    {activePreset.elo}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setShowEvalBar((prev) => {
                    const next = !prev;
                    try {
                      if (typeof localStorage !== "undefined") {
                        localStorage.setItem(
                          PLAY_BOT_EVAL_STORAGE_KEY,
                          next ? "1" : "0"
                        );
                      }
                    } catch {
                      // ignore storage quota errors
                    }
                    return next;
                  })
                }
                aria-pressed={showEvalBar}
                aria-label={t("playBot.evalToggle")}
                data-testid="play-bot-eval-toggle"
                title={t("playBot.evalToggle")}
                className={`p-1.5 lg:px-2 lg:py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  showEvalBar
                    ? "bg-[#81B64C]/18 border-[#81B64C]/45 text-[#A7E16C]"
                    : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {showEvalBar ? (
                  <BarChart2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                ) : (
                  <EyeOff className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                )}
                <span className="hidden lg:inline">{t("playBot.evalToggle")}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setBoardOrientation((o) => (o === "w" ? "b" : "w"))
                }
                title={t("playBot.flip")}
                className="p-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
              >
                <FlipVertical2 className="w-4 h-4" />
              </button>
              {!showMobilePreGame && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  aria-expanded={settingsOpen}
                  aria-label={t("playBot.settings")}
                  title={t("playBot.settings")}
                  data-testid="play-bot-settings-toggle"
                  className={`p-1.5 rounded-lg border transition-colors ${
                    settingsOpen
                      ? "bg-[#81B64C]/20 border-[#81B64C]/55 text-[#A7E16C]"
                      : "bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearConfirm();
                  setSettingsOpen(false);
                  cancelPendingEngine();
                  onClose();
                }}
                className="hidden lg:flex px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-xs font-semibold text-white items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t("playBot.exit")}</span>
              </button>
            </div>
          </header>

          {/* Mid-Game Settings Popover (Desktop + Mobile; never pushes layout vertically) */}
          {settingsOpen && (
            <>
              <button
                type="button"
                aria-label={t("playBot.exit")}
                onClick={() => setSettingsOpen(false)}
                className="fixed inset-0 z-20 bg-black/45"
              />
              <div
                data-testid="play-bot-settings-popover"
                className="absolute inset-x-2 lg:inset-x-auto lg:end-4 lg:w-80 top-[calc(100%+6px)] z-30 rounded-xl bg-[#21201C] border border-white/15 shadow-2xl p-3 space-y-3"
              >
                <div className="lg:hidden space-y-3">
                  {renderStrengthGrid(true)}
                  {renderSidePicker(true, true)}
                </div>

                <label className="flex items-center justify-between gap-3 pt-1 lg:pt-0 border-t border-[var(--border-subtle)] lg:border-t-0 cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">
                      {t("playBot.premovesToggle")}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                      {t("playBot.premovesDesc")}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={premovesActive}
                    onChange={(e) => handleTogglePremoves(e.target.checked)}
                    data-testid="play-bot-premoves-toggle"
                    className="accent-[#81B64C] w-4 h-4 shrink-0"
                  />
                </label>
              </div>
            </>
          )}
        </div>

        {/* Mobile Pre-Game Setup View (< lg before starting) */}
        {showMobilePreGame && (
          <div
            data-testid="play-bot-mobile-setup"
            className="lg:hidden flex-1 min-h-0 flex flex-col justify-between p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] gap-3 overflow-hidden"
          >
            <div className="space-y-2.5 flex-1 min-h-0 flex flex-col justify-center">
              <div className="w-full max-w-[min(240px,calc(100dvh-460px))] mx-auto opacity-95 pointer-events-none">
                <ChessBoard
                  fen={currentFen}
                  orientation={boardOrientation}
                  themeKey={themeKey}
                  pieceStyle={pieceStyle}
                  lastMove={lastMove}
                  animationsEnabled={animationsEnabled}
                  showCoordinates={false}
                  animationKey={`bot-preview-${boardOrientation}`}
                />
              </div>

              <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 space-y-3">
                {renderStrengthGrid(true)}
                {renderSidePicker(true, false)}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartPlaying}
              data-testid="play-bot-start-btn"
              className="btn-chess-primary w-full h-12 px-4 text-sm font-extrabold flex items-center justify-center gap-2 shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t("playBot.startPlaying")}</span>
            </button>
          </div>
        )}

        {/* Active Gameplay Grid (zero vertical scroll on mobile < lg) */}
        <div
          className={`${
            showMobilePreGame ? "hidden lg:grid" : "flex flex-col lg:grid"
          } flex-1 min-h-0 overflow-hidden lg:overflow-y-auto p-2 sm:p-3 lg:p-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:pb-4 lg:grid-cols-[minmax(0,520px)_minmax(300px,1fr)] gap-2 lg:gap-5 items-stretch lg:items-start justify-start lg:justify-center`}
        >
          {/* Board + Mobile Status / Move Strip / Action Row */}
          <div className="w-full max-w-[520px] mx-auto flex flex-col gap-2.5 flex-1 min-h-0 justify-start">
            <div className="flex flex-col gap-2 lg:gap-2.5 min-h-0">
              {/* Board + EvalBar */}
              <div className="flex items-stretch gap-1.5 sm:gap-2 w-full max-w-[min(100%,calc(100dvh-250px))] lg:max-w-none mx-auto">
                {showEvalBar && (
                  <EvalBar
                    evalScore={evalScore}
                    orientation={boardOrientation}
                    isCheckmate={gameOutcome.isCheckmate}
                    isDraw={gameOutcome.isDraw}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <ChessBoard
                    fen={currentFen}
                    orientation={boardOrientation}
                    themeKey={themeKey}
                    pieceStyle={pieceStyle}
                    lastMove={lastMove}
                    bestMoveArrow={
                      hintArrow
                        ? {
                            from: hintArrow.from,
                            to: hintArrow.to,
                            color: "#81B64C",
                          }
                        : null
                    }
                    animationsEnabled={animationsEnabled}
                    showCoordinates={showCoordinates}
                    animationKey={`bot-${fenHistory.length}`}
                    gameEndResult={
                      resigned || gameOutcome.pgnResult === "*"
                        ? null
                        : gameOutcome.pgnResult
                    }
                    onMoveAttempt={handlePlayerMove}
                    premoveColor={
                      premovesActive && !isFinished ? playerColor : null
                    }
                    premove={queuedPremove}
                    onPremoveSet={setPremove}
                    onPremoveClear={clearPremove}
                  />
                </div>
              </div>

              {/* Compact Coach Status / Mobile Inline Game Over */}
              {isFinished ? (
                <div
                  data-testid="play-bot-game-over-card-mobile"
                  className={`lg:hidden rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${outcomeCardTone}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {renderOutcomeIcon("sm")}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {gameOutcome.reasonKey ? t(gameOutcome.reasonKey) : ""}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] truncate">
                        {t("playBot.movesPlayed", {
                          count: String(sanHistory.length),
                        })}
                      </div>
                    </div>
                  </div>
                  {onReviewPlayedGame && sanHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={handleReviewGame}
                      data-testid="play-bot-review-btn-mobile"
                      className="btn-chess-primary h-8 px-2.5 text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t("playBot.reviewGame")}</span>
                    </button>
                  )}
                </div>
              ) : null}

              <div
                className={`${
                  isFinished ? "hidden lg:flex" : "flex"
                } rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] px-2.5 py-1.5 lg:px-3 lg:py-2 items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CoachAvatar
                    coachId={selectedCoachId}
                    classification={coachCls}
                    event={coachEvent}
                    isThinking={thinking || hintLoading}
                    useGif={coachUseGif}
                    variant="portrait"
                    sizeClass="w-8 h-8 lg:w-9 lg:h-9"
                    triggerKey={coachTrigger}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      {(thinking || hintLoading) && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A7E16C] shrink-0" />
                      )}
                      <span className="truncate">{statusText}</span>
                    </div>
                    {hintArrow && !isFinished && (
                      <div className="text-[11px] text-[#A7E16C] font-semibold truncate">
                        {t("playBot.hintArrow", { san: hintArrow.san })}
                      </div>
                    )}
                  </div>
                </div>

                <span
                  dir="ltr"
                  className="px-2 py-0.5 rounded bg-[#203324] border border-[#81B64C]/35 text-[#A7E16C] font-mono tabular-nums text-[11px] font-bold shrink-0 inline-flex items-center gap-1"
                >
                  <Bot className="w-3 h-3" />
                  {activePreset.elo}
                </span>
              </div>

              {/* Single Horizontal Move Strip (Mobile < lg only; container-only scrollLeft) */}
              <div
                ref={mobileMoveStripRef}
                dir="ltr"
                data-testid="play-bot-mobile-move-strip"
                className="lg:hidden h-8 rounded-lg bg-[var(--surface-1)] border border-[var(--border-subtle)] px-2 flex flex-nowrap items-center gap-1 overflow-x-auto overflow-y-hidden font-mono text-[11px] shrink-0"
              >
                {sanHistory.length > 0 ? (
                  sanHistory.map((san, idx) => (
                    <span
                      key={`${idx}-${san}`}
                      className="shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-white tabular-nums"
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ""}
                      {san}
                    </span>
                  ))
                ) : (
                  <span
                    dir="auto"
                    className="text-[11px] font-sans text-[var(--text-muted)] truncate"
                  >
                    {t("playBot.movesTitle")} ·{" "}
                    <span dir="ltr" className="font-mono">0</span>
                  </span>
                )}
              </div>
            </div>

            {/* Live Gameplay Action Row */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                disabled={fenHistory.length <= 1}
                onClick={handleTakeback}
                data-testid="play-bot-takeback-btn"
                className="btn-chess-secondary h-11 lg:h-10 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t("playBot.takeback")}</span>
              </button>
              <button
                type="button"
                disabled={!isPlayerTurn || thinking || hintLoading || isFinished}
                onClick={() => void handleHint()}
                data-testid="play-bot-hint-btn"
                className="btn-chess-secondary h-11 lg:h-10 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#F7C631] shrink-0" />
                <span className="truncate">{t("playBot.hint")}</span>
              </button>
              <button
                type="button"
                onClick={handleRestartClick}
                data-testid="play-bot-restart-btn"
                data-confirming={confirmingAction === "restart" ? "true" : "false"}
                className={`h-11 lg:h-10 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold rounded-lg border flex items-center justify-center gap-1 transition-colors ${
                  confirmingAction === "restart"
                    ? "bg-[#EF4444]/25 border-[#EF4444]/75 text-[#FECACA] hover:bg-[#EF4444]/35"
                    : "btn-chess-secondary border-transparent"
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {confirmingAction === "restart"
                    ? t("playBot.confirm")
                    : t("playBot.restart")}
                </span>
              </button>
              <button
                type="button"
                disabled={isFinished}
                onClick={handleResignClick}
                data-testid="play-bot-resign-btn"
                data-confirming={confirmingAction === "resign" ? "true" : "false"}
                className={`h-11 lg:h-10 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold rounded-lg border flex items-center justify-center gap-1 disabled:opacity-40 transition-colors ${
                  confirmingAction === "resign"
                    ? "bg-[#EF4444]/25 border-[#EF4444]/75 text-[#FECACA] hover:bg-[#EF4444]/35"
                    : "btn-chess-secondary border-transparent text-[#FCA5A5]"
                }`}
              >
                <Flag className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {confirmingAction === "resign"
                    ? t("playBot.confirm")
                    : t("playBot.resign")}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Right Panel: Game Over / Setup / Moves */}
          <aside className="hidden lg:block space-y-3 min-w-0">
            {isFinished && (
              <div
                data-testid="play-bot-game-over-card"
                className={`rounded-xl border p-4 space-y-3 shadow-lg ${outcomeCardTone}`}
              >
                <div className="flex items-center gap-2.5">
                  {renderOutcomeIcon("md")}
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] font-bold uppercase tracking-wide ${outcomeLabelTone}`}
                    >
                      {t("playBot.gameOverTitle")}
                    </div>
                    <div className="text-sm font-extrabold text-white">
                      {gameOutcome.reasonKey ? t(gameOutcome.reasonKey) : ""}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {t("playBot.movesPlayed", { count: String(sanHistory.length) })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  {onReviewPlayedGame && sanHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={handleReviewGame}
                      data-testid="play-bot-review-btn"
                      className="btn-chess-primary flex-1 h-10 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{t("playBot.reviewGame")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => resetGame(sideChoice, activePreset, true)}
                    className="btn-chess-secondary flex-1 h-10 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t("playBot.restart")}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Bot Strength Selector */}
            <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3">
              {renderStrengthGrid(false)}
            </div>

            {/* Side Picker */}
            <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3">
              {renderSidePicker(false, false)}
            </div>

            {/* Moves List (Desktop vertical container-only scroll) */}
            <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {t("playBot.movesTitle")}
                </span>
                <span
                  dir="ltr"
                  className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]"
                >
                  {sanHistory.length}
                </span>
              </div>
              {sanHistory.length > 0 ? (
                <div
                  ref={desktopMoveListRef}
                  dir="ltr"
                  className="max-h-[220px] overflow-y-auto flex flex-wrap gap-1 font-mono text-xs"
                >
                  {sanHistory.map((san, idx) => (
                    <span
                      key={`${idx}-${san}`}
                      className="px-2 py-0.5 rounded bg-[var(--surface-2)] text-white tabular-nums"
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ""}
                      {san}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {statusText}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
