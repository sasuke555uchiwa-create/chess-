import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import { CLASSIFICATION_META, type MoveClassification } from "@shared/chess";
import {
  BOARD_THEMES,
  MAX_BOARD_SIZE_PX,
  MIN_BOARD_SIZE_PX,
  type BoardThemeKey,
  type PieceStyleKey,
} from "@/lib/preferences";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  BOARD_STAMPS_MAP,
  getStampLabel,
  type BoardStampId,
} from "./BoardAnnotationPalette";
import { isLightSquare } from "@/lib/pgnUtils";
import {
  getPseudoLegalPremoveTargets,
  isPremovePromotionMove,
} from "@/lib/premove";
import { ChessPieceSvg } from "./ChessPieces";
import { MoveBadgeIcon } from "./MoveBadgeIcon";

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
  opacity?: number;
}

interface UserCircle {
  square: string;
  color: string;
}

interface TrackedPiece {
  id: string;
  type: PieceSymbol;
  color: Color;
  square: Square;
}

interface DragState {
  fromSquare: Square;
  dx: number;
  dy: number;
  hoverSquare: Square | null;
}

interface ChessBoardProps {
  fen: string;
  orientation: "w" | "b";
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  lastMove?: { from: string; to: string } | null;
  moveClassification?: MoveClassification | null;
  bestMoveArrow?: { from: string; to: string; color?: string } | null;
  altMoveArrow?: {
    from: string;
    to: string;
    color?: string;
    opacity?: number;
  } | null;
  threatArrow?: {
    from: string;
    to: string;
    color?: "orange" | "red" | "purple" | "amber" | "teal";
  } | null;
  secondaryArrows?: Array<{
    from: string;
    to: string;
    color?: string;
    opacity?: number;
    dashed?: boolean;
  }>;
  hintSquare?: string | null;
  highlightSquares?: Array<{ square: string; color: string }>;
  showCoordinates?: boolean;
  animationsEnabled?: boolean;
  animationKey?: string | number;
  gameEndResult?: "1-0" | "0-1" | "1/2-1/2" | null;
  activeStamp?: BoardStampId | null;
  squareStamps?: Record<string, BoardStampId>;
  onToggleSquareStamp?: (square: string) => void;
  onRemoveSquareStamp?: (square: string) => void;
  onBoardResize?: (nextWidthPx: number) => void;
  onBoardResetSize?: () => void;
  onSquareClick?: (square: string) => void;
  onMoveAttempt?: (from: string, to: string, promotion?: string) => boolean;
  premoveColor?: "w" | "b" | null;
  premove?: { from: string; to: string } | null;
  onPremoveSet?: (from: string, to: string, promotion?: string) => void;
  onPremoveClear?: () => void;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

function squareToCoords(
  square: string,
  orientation: "w" | "b"
): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  const col = orientation === "w" ? fileIdx : 7 - fileIdx;
  const row = orientation === "w" ? rankIdx : 7 - rankIdx;
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

function squareToGridPos(
  square: string,
  orientation: "w" | "b"
): { col: number; row: number } {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  return {
    col: orientation === "w" ? fileIdx : 7 - fileIdx,
    row: orientation === "w" ? rankIdx : 7 - rankIdx,
  };
}

export function pickAnnotationColor(e: {
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}): string {
  if (e.altKey) return "#38BDF8";
  if (e.shiftKey || e.ctrlKey || e.metaKey) return "#22C55E";
  return "#EF4444";
}

function extractPiecesFromBoard(chess: Chess): Array<{
  type: PieceSymbol;
  color: Color;
  square: Square;
}> {
  const list: Array<{ type: PieceSymbol; color: Color; square: Square }> = [];
  const grid = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = grid[r][c];
      if (p) {
        list.push({ type: p.type, color: p.color, square: p.square });
      }
    }
  }
  return list;
}

function reconcilePieceIdentities(
  prev: TrackedPiece[] | null,
  nextRaw: Array<{ type: PieceSymbol; color: Color; square: Square }>,
  lastMove: { from: string; to: string } | null | undefined,
  allocId: () => string
): { items: TrackedPiece[]; isLargeJump: boolean } {
  if (!prev) {
    return {
      items: nextRaw.map((p) => ({ ...p, id: allocId() })),
      isLargeJump: true,
    };
  }

  const prevUsed = new Set<string>();
  const nextMatched = new Map<Square, TrackedPiece>();

  // 1) Exact square + piece match (stationary pieces)
  for (const np of nextRaw) {
    const match = prev.find(
      (pp) =>
        !prevUsed.has(pp.id) &&
        pp.square === np.square &&
        pp.color === np.color &&
        pp.type === np.type
    );
    if (match) {
      prevUsed.add(match.id);
      nextMatched.set(np.square, { ...np, id: match.id });
    }
  }

  // 2) Match explicit lastMove (including pawn promotion)
  if (lastMove) {
    const targetNext = nextRaw.find(
      (np) => np.square === lastMove.to && !nextMatched.has(np.square)
    );
    const sourcePrev = prev.find(
      (pp) => !prevUsed.has(pp.id) && pp.square === lastMove.from
    );
    if (targetNext && sourcePrev && targetNext.color === sourcePrev.color) {
      prevUsed.add(sourcePrev.id);
      nextMatched.set(targetNext.square, { ...targetNext, id: sourcePrev.id });
    }
  }

  // 3) Match remaining moved pieces (e.g. castling rook or step-back) by nearest Manhattan distance
  const remainingNext = nextRaw.filter((np) => !nextMatched.has(np.square));
  const remainingPrev = prev.filter((pp) => !prevUsed.has(pp.id));

  for (const np of remainingNext) {
    let bestPrev: TrackedPiece | null = null;
    let bestDist = Infinity;
    const nf = FILES.indexOf(np.square[0] as (typeof FILES)[number]);
    const nr = Number(np.square[1]);

    for (const pp of remainingPrev) {
      if (prevUsed.has(pp.id)) continue;
      if (pp.color !== np.color || pp.type !== np.type) continue;
      const pf = FILES.indexOf(pp.square[0] as (typeof FILES)[number]);
      const pr = Number(pp.square[1]);
      const dist = Math.abs(nf - pf) + Math.abs(nr - pr);
      if (dist < bestDist) {
        bestDist = dist;
        bestPrev = pp;
      }
    }

    if (bestPrev) {
      prevUsed.add(bestPrev.id);
      nextMatched.set(np.square, { ...np, id: bestPrev.id });
    } else {
      nextMatched.set(np.square, { ...np, id: allocId() });
    }
  }

  const changedCount = remainingNext.length + (lastMove ? 1 : 0);
  return {
    items: nextRaw.map((np) => nextMatched.get(np.square)!),
    isLargeJump: changedCount > 5,
  };
}

export const ChessBoard = memo(function ChessBoard({
  fen,
  orientation,
  themeKey,
  pieceStyle,
  lastMove,
  moveClassification,
  bestMoveArrow,
  altMoveArrow = null,
  threatArrow,
  secondaryArrows = [],
  hintSquare = null,
  highlightSquares = [],
  showCoordinates = true,
  animationsEnabled = true,
  animationKey,
  gameEndResult = null,
  activeStamp = null,
  squareStamps,
  onToggleSquareStamp,
  onRemoveSquareStamp,
  onBoardResize,
  onBoardResetSize,
  onSquareClick,
  onMoveAttempt,
  premoveColor = null,
  premove = null,
  onPremoveSet,
  onPremoveClear,
}: ChessBoardProps) {
  const { language, dir, t } = useLanguage();
  const theme = BOARD_THEMES[themeKey];
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<string[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: "w" | "b";
  } | null>(null);

  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [userCircles, setUserCircles] = useState<UserCircle[]>([]);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const rightDragStart = useRef<{ square: string; color: string } | null>(null);
  const lastSquarePointerTsRef = useRef(0);
  const pointerDragRef = useRef<{
    pointerId: number;
    fromSquare: Square;
    startX: number;
    startY: number;
    isDragging: boolean;
    wasAlreadySelected: boolean;
    wasQueuedOrigin: boolean;
  } | null>(null);

  // Persistent piece identities across moves so GPU transform slides smoothly
  const idCounterRef = useRef(0);
  const prevBoardTrackingRef = useRef<{
    fen: string;
    orientation: "w" | "b";
    items: TrackedPiece[];
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const isPremoveTurn = Boolean(
    premoveColor &&
      !gameEndResult &&
      onPremoveSet &&
      chess.turn() !== premoveColor
  );

  const { trackedPieces, skipSlideTransition } = useMemo(() => {
    const raw = extractPiecesFromBoard(chess);
    const prev = prevBoardTrackingRef.current;
    if (prev && prev.fen === fen && prev.orientation === orientation) {
      return { trackedPieces: prev.items, skipSlideTransition: false };
    }

    const orientationChanged = Boolean(prev && prev.orientation !== orientation);
    const allocId = () => {
      idCounterRef.current += 1;
      return `piece-${idCounterRef.current}`;
    };

    const { items, isLargeJump } = reconcilePieceIdentities(
      prev?.items ?? null,
      raw,
      lastMove,
      allocId
    );
    prevBoardTrackingRef.current = { fen, orientation, items };
    return {
      trackedPieces: items,
      skipSlideTransition: orientationChanged || isLargeJump,
    };
  }, [chess, fen, orientation, lastMove]);

  const pieceSquareSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of trackedPieces) {
      set.add(p.square);
    }
    return set;
  }, [trackedPieces]);

  // Clear selection and active drag when position changes
  useEffect(() => {
    setSelectedSquare(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setDragState(null);
    pointerDragRef.current = null;
  }, [fen]);

  const checkKingSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const kingSquares = chess.findPiece({ type: "k", color: turn });
    return kingSquares[0] ?? null;
  }, [chess]);

  const { whiteKingSquare, blackKingSquare } = useMemo(() => {
    if (!gameEndResult) {
      return { whiteKingSquare: null, blackKingSquare: null };
    }
    return {
      whiteKingSquare: chess.findPiece({ type: "k", color: "w" })[0] ?? null,
      blackKingSquare: chess.findPiece({ type: "k", color: "b" })[0] ?? null,
    };
  }, [chess, gameEndResult]);

  const orderedRanks = useMemo(
    () => (orientation === "w" ? RANKS : [...RANKS].reverse()),
    [orientation]
  );
  const orderedFiles = useMemo(
    () => (orientation === "w" ? FILES : [...FILES].reverse()),
    [orientation]
  );

  const getSquareFromPoint = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const relX = clientX - rect.left;
      const relY = clientY - rect.top;
      if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) {
        return null;
      }
      const col = Math.min(7, Math.max(0, Math.floor((relX / rect.width) * 8)));
      const row = Math.min(
        7,
        Math.max(0, Math.floor((relY / rect.height) * 8))
      );
      const file = orientation === "w" ? FILES[col] : FILES[7 - col];
      const rank = orientation === "w" ? RANKS[row] : RANKS[7 - row];
      return `${file}${rank}` as Square;
    },
    [orientation]
  );

  const tryExecuteMove = useCallback(
    (from: string, to: string) => {
      if (isPremoveTurn && premoveColor && onPremoveSet) {
        const targets = getPseudoLegalPremoveTargets(
          fen,
          from as Square,
          premoveColor
        );
        if (!targets.includes(to as Square)) return;
        const promo = isPremovePromotionMove(
          fen,
          from as Square,
          to as Square,
          premoveColor
        )
          ? "q"
          : undefined;
        onPremoveSet(from, to, promo);
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }

      if (!onMoveAttempt) return;
      const legalMoves = chess.moves({
        square: from as Square,
        verbose: true,
      });
      const matching = legalMoves.filter((m) => m.to === to);
      if (matching.length === 0) return;

      if (matching.some((m) => m.isPromotion())) {
        setPendingPromotion({ from, to, color: chess.turn() });
        return;
      }

      onMoveAttempt(from, to);
      setSelectedSquare(null);
      setLegalTargets([]);
    },
    [chess, fen, isPremoveTurn, onMoveAttempt, onPremoveSet, premoveColor]
  );

  // Keyboard shortcuts for promotion modal
  useEffect(() => {
    if (!pendingPromotion) return;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const map: Record<string, string> = {
        "1": "q",
        q: "q",
        "2": "r",
        r: "r",
        "3": "b",
        b: "b",
        "4": "n",
        n: "n",
      };
      if (key === "escape") {
        setPendingPromotion(null);
        return;
      }
      const promo = map[key];
      if (promo && onMoveAttempt) {
        onMoveAttempt(pendingPromotion.from, pendingPromotion.to, promo);
        setPendingPromotion(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingPromotion, onMoveAttempt]);

  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!onBoardResize || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const boardEl = boardRef.current;
      if (!boardEl) return;
      const startRect = boardEl.getBoundingClientRect();
      const startWidth = startRect.width;
      const startX = e.clientX;
      const startY = e.clientY;
      const targetBtn = e.currentTarget;

      try {
        targetBtn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
        const maxAllowed = Math.min(
          MAX_BOARD_SIZE_PX,
          window.innerWidth - 32,
          window.innerHeight - 140
        );
        const clampedMax = Math.max(MIN_BOARD_SIZE_PX, maxAllowed);
        const nextWidth = Math.round(
          Math.max(MIN_BOARD_SIZE_PX, Math.min(clampedMax, startWidth + delta))
        );
        onBoardResize(nextWidth);
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        try {
          targetBtn.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [onBoardResize]
  );

  const handleBoardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pendingPromotion) return;
      const sq = getSquareFromPoint(e.clientX, e.clientY);
      if (!sq) return;

      // Right-click annotations (or cancel queued premove / remove custom stamp)
      if (e.button === 2) {
        e.preventDefault();
        if (premove && onPremoveClear) {
          onPremoveClear();
          setSelectedSquare(null);
          setLegalTargets([]);
          return;
        }
        if (squareStamps?.[sq] && onRemoveSquareStamp) {
          onRemoveSquareStamp(sq);
          return;
        }
        rightDragStart.current = {
          square: sq,
          color: pickAnnotationColor(e),
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }

      if (e.button !== 0 && e.pointerType === "mouse") return;

      // When an annotation stamp is active, clicking a square places/toggles it instead of moving pieces
      if (activeStamp && onToggleSquareStamp) {
        onToggleSquareStamp(sq);
        return;
      }

      // Clear user drawings on left click/touch
      if (userArrows.length > 0 || userCircles.length > 0) {
        setUserArrows([]);
        setUserCircles([]);
      }

      // When a square-selection challenge is active, pass clicked square directly
      if (onSquareClick) {
        lastSquarePointerTsRef.current = Date.now();
        onSquareClick(sq);
        return;
      }

      if (!onMoveAttempt && !isPremoveTurn) return;

      // Immediate click-to-move (or click-to-premove) if destination is a target of selected piece
      if (selectedSquare && legalTargets.includes(sq)) {
        tryExecuteMove(selectedSquare, sq);
        return;
      }

      const piece = chess.get(sq);
      const selectableColor = isPremoveTurn ? premoveColor : chess.turn();
      if (piece && selectableColor && piece.color === selectableColor) {
        const wasAlreadySelected = selectedSquare === sq;
        const wasQueuedOrigin = Boolean(
          isPremoveTurn && premove && premove.from === sq
        );
        if (!wasAlreadySelected) {
          if (isPremoveTurn && premoveColor) {
            setSelectedSquare(sq);
            setLegalTargets(
              getPseudoLegalPremoveTargets(fen, sq, premoveColor)
            );
          } else {
            const moves = chess.moves({
              square: sq,
              verbose: true,
            });
            setSelectedSquare(sq);
            setLegalTargets(moves.map((m) => m.to));
          }
        }

        pointerDragRef.current = {
          pointerId: e.pointerId,
          fromSquare: sq,
          startX: e.clientX,
          startY: e.clientY,
          isDragging: false,
          wasAlreadySelected,
          wasQueuedOrigin,
        };

        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        setSelectedSquare(null);
        setLegalTargets([]);
        if (isPremoveTurn && premove && onPremoveClear) {
          onPremoveClear();
        }
      }
    },
    [
      activeStamp,
      chess,
      fen,
      getSquareFromPoint,
      isPremoveTurn,
      legalTargets,
      onMoveAttempt,
      onPremoveClear,
      onRemoveSquareStamp,
      onSquareClick,
      onToggleSquareStamp,
      pendingPromotion,
      premove,
      premoveColor,
      selectedSquare,
      squareStamps,
      tryExecuteMove,
      userArrows.length,
      userCircles.length,
    ]
  );

  const handleBoardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.isDragging && Math.hypot(dx, dy) > 5) {
        drag.isDragging = true;
      }

      if (drag.isDragging) {
        const hoverSquare = getSquareFromPoint(e.clientX, e.clientY);
        setDragState({
          fromSquare: drag.fromSquare,
          dx,
          dy,
          hoverSquare,
        });
      }
    },
    [getSquareFromPoint]
  );

  const finishPointerInteraction = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      // Handle right-click arrow/circle completion
      if (e.button === 2 && rightDragStart.current) {
        e.preventDefault();
        const start = rightDragStart.current;
        rightDragStart.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        const square = getSquareFromPoint(e.clientX, e.clientY);
        if (!square || cancelled) return;

        if (start.square === square) {
          setUserCircles((prev) => {
            const exists = prev.some(
              (c) => c.square === square && c.color === start.color
            );
            if (exists) {
              return prev.filter(
                (c) => !(c.square === square && c.color === start.color)
              );
            }
            return [
              ...prev.filter((c) => c.square !== square),
              { square, color: start.color },
            ];
          });
        } else {
          setUserArrows((prev) => {
            const exists = prev.some(
              (a) =>
                a.from === start.square &&
                a.to === square &&
                a.color === start.color
            );
            if (exists) {
              return prev.filter(
                (a) =>
                  !(
                    a.from === start.square &&
                    a.to === square &&
                    a.color === start.color
                  )
              );
            }
            return [
              ...prev.filter(
                (a) => !(a.from === start.square && a.to === square)
              ),
              {
                from: start.square,
                to: square,
                color: start.color,
                opacity: 0.85,
              },
            ];
          });
        }
        return;
      }

      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      pointerDragRef.current = null;
      setDragState(null);

      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (cancelled) return;

      if (drag.isDragging) {
        const dropSq = getSquareFromPoint(e.clientX, e.clientY);
        if (dropSq && dropSq !== drag.fromSquare) {
          tryExecuteMove(drag.fromSquare, dropSq);
        }
      } else if (drag.wasAlreadySelected || drag.wasQueuedOrigin) {
        setSelectedSquare(null);
        setLegalTargets([]);
        if (drag.wasQueuedOrigin) {
          onPremoveClear?.();
        }
      }
    },
    [getSquareFromPoint, onPremoveClear, tryExecuteMove]
  );

  const turnColor = chess.turn();

  return (
    <div
      dir="ltr"
      className={`relative flex-1 min-w-0 max-h-full aspect-square self-center select-none chess-board-surface ${
        activeStamp || onSquareClick ? "cursor-crosshair" : ""
      }`}
    >
      <div
        ref={boardRef}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handleBoardPointerDown}
        onClick={(e) => {
          if (!onSquareClick) return;
          if (Date.now() - lastSquarePointerTsRef.current < 450) return;
          const targetEl = (e.target as HTMLElement | null)?.closest?.(
            "[data-square]"
          ) as HTMLElement | null;
          const sqFromAttr = targetEl?.getAttribute("data-square") as Square | null;
          const sq = sqFromAttr ?? getSquareFromPoint(e.clientX, e.clientY);
          if (sq) onSquareClick(sq);
        }}
        onPointerMove={handleBoardPointerMove}
        onPointerUp={(e) => finishPointerInteraction(e, false)}
        onPointerCancel={(e) => finishPointerInteraction(e, true)}
        className="relative w-full h-full rounded-md overflow-hidden border lg:border-2 shadow-[0_18px_48px_rgba(0,0,0,0.45)] touch-none chess-board-surface"
        style={{ borderColor: theme.frame }}
      >
      {/* 8x8 Square Grid (backgrounds, highlights, coordinates, legal indicators, classification badges) */}
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, cIdx) => {
            const square = `${file}${rank}` as Square;
            const isLight = isLightSquare(square);
            const isLastMove =
              lastMove?.from === square || lastMove?.to === square;
            const isSelected = selectedSquare === square;
            const isLegalTarget = legalTargets.includes(square);
            const hasPiece = pieceSquareSet.has(square);
            const isCheckSquare = checkKingSquare === square;
            const isDragTarget =
              dragState?.hoverSquare === square && isLegalTarget;
            const circle = userCircles.find((c) => c.square === square);
            const showBadge = Boolean(
              moveClassification && lastMove?.to === square
            );
            const customStampId = squareStamps?.[square] ?? null;
            const customStamp = customStampId
              ? BOARD_STAMPS_MAP[customStampId]
              : null;

            let kingEndBadge: "win" | "loss" | "draw" | null = null;
            if (gameEndResult === "1-0") {
              if (square === whiteKingSquare) kingEndBadge = "win";
              else if (square === blackKingSquare) kingEndBadge = "loss";
            } else if (gameEndResult === "0-1") {
              if (square === blackKingSquare) kingEndBadge = "win";
              else if (square === whiteKingSquare) kingEndBadge = "loss";
            } else if (gameEndResult === "1/2-1/2") {
              if (square === whiteKingSquare || square === blackKingSquare) {
                kingEndBadge = "draw";
              }
            }

            let bgColor = isLight ? theme.light : theme.dark;
            if (isSelected) {
              bgColor = isLight ? theme.highlightLight : theme.highlightDark;
            }

            const isPremoveSquare = Boolean(
              premove && (premove.from === square || premove.to === square)
            );

            const lastMoveTint =
              isLastMove && !isSelected && !isPremoveSquare
                ? moveClassification
                  ? CLASSIFICATION_META[moveClassification].squareTint
                  : "rgba(245, 214, 70, 0.42)"
                : null;

            const showRankLabel = showCoordinates && cIdx === 0;
            const showFileLabel = showCoordinates && rIdx === 7;
            const coordColor = isLight ? theme.coordLight : theme.coordDark;

            const badgeAnimClass = animationsEnabled
              ? moveClassification === "blunder" || moveClassification === "miss"
                ? "animate-badge-shake"
                : "animate-badge-pop"
              : "";

            const badgePosClass = `${rIdx === 0 ? "top-[2%]" : "-top-[19%]"} ${
              cIdx === 7 ? "right-[2%]" : "-right-[19%]"
            }`;

            return (
              <div
                key={square}
                data-square={square}
                data-square-color={isLight ? "light" : "dark"}
                className="relative flex items-center justify-center"
                style={{
                  backgroundColor: bgColor,
                  transition: animationsEnabled
                    ? "background-color 150ms ease"
                    : "none",
                }}
              >
                {/* Classification-based square highlight on both from & to squares */}
                {lastMoveTint && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: lastMoveTint,
                      transition: animationsEnabled
                        ? "background-color 150ms ease"
                        : "none",
                    }}
                  />
                )}

                {/* Queued Premove soft crimson/coral square highlight */}
                {isPremoveSquare && (
                  <div
                    data-premove-square={square}
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: "rgba(235, 97, 80, 0.55)",
                      transition: animationsEnabled
                        ? "background-color 120ms ease"
                        : "none",
                    }}
                  />
                )}

                {/* Signature Square Ripple / Pulse Effects on Destination Square */}
                {showBadge && moveClassification && animationsEnabled && (
                  <React.Fragment
                    key={`fx-${square}-${moveClassification}-${animationKey ?? "0"}`}
                  >
                    {moveClassification === "brilliant" && (
                      <div className="absolute inset-1 rounded-md border-2 border-[#26C2A3] shadow-[0_0_18px_rgba(38,194,163,0.7)] pointer-events-none z-20 animate-brilliant-ripple" />
                    )}
                    {moveClassification === "great" && (
                      <div className="absolute inset-1 rounded-md border-2 border-[#749BBF] pointer-events-none z-20 animate-great-ripple" />
                    )}
                    {(moveClassification === "blunder" ||
                      moveClassification === "miss") && (
                      <div className="absolute inset-1 rounded-md border-2 border-[#FA412D] bg-[#FA412D]/20 pointer-events-none z-20 animate-blunder-pulse" />
                    )}
                  </React.Fragment>
                )}

                {/* Drag hover ring for valid targets */}
                {isDragTarget && (
                  <div className="absolute inset-0 ring-2 ring-inset ring-white/75 pointer-events-none z-10" />
                )}

                {/* Puzzle Hint Origin Square Glow */}
                {hintSquare === square && (
                  <div
                    data-hint-square={square}
                    className="absolute inset-[4%] rounded-md ring-3 ring-[#F7C631] bg-[#F7C631]/25 pointer-events-none z-10 animate-pulse"
                  />
                )}

                {/* Highlighted Target / Feedback Squares (Micro-lessons) */}
                {(() => {
                  const hs = highlightSquares.find((h) => h.square === square);
                  if (!hs) return null;
                  const ringClass =
                    hs.color === "green"
                      ? "ring-3 ring-[#22C55E] bg-[#22C55E]/32"
                      : hs.color === "red"
                        ? "ring-3 ring-[#EF4444] bg-[#EF4444]/32"
                        : "ring-3 ring-[#F59E0B] bg-[#F59E0B]/28";
                  return (
                    <div
                      data-highlight-square={square}
                      className={`absolute inset-[3%] rounded-md pointer-events-none z-10 ${ringClass}`}
                    />
                  );
                })()}

                {/* Check radial glow */}
                {isCheckSquare && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(239,68,68,0.88) 0%, rgba(239,68,68,0.35) 55%, transparent 75%)",
                    }}
                  />
                )}

                {/* Right-click circle annotation */}
                {circle && (
                  <div
                    className="absolute inset-[6%] rounded-full border-[3.5px] pointer-events-none z-10"
                    style={{ borderColor: circle.color, opacity: 0.88 }}
                  />
                )}

                {/* Coordinates (Chess.com style: ranks on left top-left, files on bottom bottom-right) */}
                {showRankLabel && (
                  <span
                    className="absolute top-0.5 left-1 font-mono text-[10px] font-bold leading-none opacity-85 pointer-events-none"
                    style={{ color: coordColor }}
                  >
                    {rank}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    className="absolute bottom-0.5 right-1 font-mono text-[10px] font-bold leading-none opacity-85 pointer-events-none"
                    style={{ color: coordColor }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal target indicator */}
                {isLegalTarget && !hasPiece && (
                  <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-[#062A40]/35 pointer-events-none z-10" />
                )}
                {isLegalTarget && hasPiece && (
                  <span className="absolute inset-[5%] rounded-full border-[3px] border-[#062A40]/45 pointer-events-none z-10" />
                )}

                {/* Proportional 38% Classification Badge pinned to top-right corner */}
                {showBadge && moveClassification && (
                  <div
                    key={`badge-${square}-${moveClassification}-${animationKey ?? "0"}`}
                    className={`absolute ${badgePosClass} w-[38%] h-[38%] z-30 pointer-events-none ${badgeAnimClass}`}
                  >
                    <MoveBadgeIcon
                      classification={moveClassification}
                      size="fill"
                      variant="board"
                      className={
                        moveClassification === "brilliant"
                          ? "shadow-[0_0_18px_rgba(38,194,163,0.7)]"
                          : ""
                      }
                    />
                    {animationsEnabled && moveClassification === "brilliant" && (
                      <>
                        <span className="absolute -top-1 -left-1 w-1.5 h-1.5 rounded-full bg-[#7FFFD4] animate-sparkle-twinkle" />
                        <span className="absolute -bottom-1 -right-1 w-1.5 h-1.5 rounded-full bg-[#26C2A3] animate-sparkle-twinkle" />
                        <span className="absolute -top-1.5 right-1/4 w-1 h-1 rounded-full bg-white animate-sparkle-twinkle" />
                      </>
                    )}
                  </div>
                )}

                {/* User Custom Stamp Annotation Badge */}
                {customStamp && (
                  <div
                    data-stamp-square={square}
                    data-stamp-id={customStamp.id}
                    aria-label={getStampLabel(customStamp, language)}
                    className={`absolute ${
                      showBadge
                        ? `${rIdx === 0 ? "top-[2%]" : "-top-[19%]"} ${cIdx === 0 ? "left-[2%]" : "-left-[19%]"}`
                        : badgePosClass
                    } w-[36%] h-[36%] z-30 pointer-events-none rounded-full flex items-center justify-center font-mono font-black shadow-lg ring-2 ring-black/35 ${
                      customStamp.isEmoji ? "text-xs sm:text-sm" : "text-[11px] sm:text-xs"
                    }`}
                    style={{
                      backgroundColor: customStamp.bg,
                      color: customStamp.text,
                    }}
                  >
                    {customStamp.symbol}
                  </div>
                )}

                {/* End-of-Game King Crown / Loss / Draw Badge */}
                {kingEndBadge && (
                  <div
                    data-king-badge={kingEndBadge}
                    aria-label={
                      kingEndBadge === "win"
                        ? language === "ar"
                          ? "الملك الفائز"
                          : language === "fr"
                            ? "Roi vainqueur"
                            : "Winning King"
                        : kingEndBadge === "loss"
                          ? language === "ar"
                            ? "الملك الخاسر"
                            : language === "fr"
                              ? "Roi vaincu"
                              : "Losing King"
                          : t("board.gameEnd.draw")
                    }
                    className={`absolute ${
                      showBadge
                        ? `${rIdx === 0 ? "top-[2%]" : "-top-[19%]"} ${cIdx === 0 ? "left-[2%]" : "-left-[19%]"}`
                        : badgePosClass
                    } w-[36%] h-[36%] z-30 pointer-events-none rounded-full flex items-center justify-center text-white ring-2 ring-black/35 shadow-lg ${
                      animationsEnabled ? "animate-badge-pop" : ""
                    } ${
                      kingEndBadge === "win"
                        ? "bg-[#81B64C]"
                        : kingEndBadge === "loss"
                          ? "bg-[#CA3431]"
                          : "bg-[#6B7280]"
                    }`}
                  >
                    {kingEndBadge === "win" ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="w-[62%] h-[62%] fill-current text-[#FEF08A]"
                        aria-hidden="true"
                      >
                        <path d="M5 16L3 6l5.5 4.5L12 4l3.5 6.5L21 6l-2 10H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
                      </svg>
                    ) : kingEndBadge === "loss" ? (
                      <span className="font-mono font-black text-[11px] sm:text-xs leading-none">
                        #
                      </span>
                    ) : (
                      <span className="font-mono font-black text-[11px] sm:text-xs leading-none">
                        ½
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* GPU-Accelerated Absolute-Positioned Piece Layer */}
      <div className="absolute inset-0 pointer-events-none z-10">
        {trackedPieces.map((item) => {
          const { col, row } = squareToGridPos(item.square, orientation);
          const isBeingDragged = dragState?.fromSquare === item.square;
          const isMovable =
            (Boolean(onMoveAttempt) && item.color === turnColor) ||
            (isPremoveTurn && item.color === premoveColor);

          const transform = isBeingDragged
            ? `translate3d(calc(${col * 100}% + ${dragState.dx}px), calc(${row * 100}% + ${dragState.dy}px), 0) scale(1.12)`
            : `translate3d(${col * 100}%, ${row * 100}%, 0)`;

          const transition =
            isBeingDragged || !animationsEnabled || skipSlideTransition
              ? "none"
              : "transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)";

          return (
            <div
              key={item.id}
              style={{
                width: "12.5%",
                height: "12.5%",
                transform,
                transition,
                willChange: "transform",
                zIndex: isBeingDragged ? 35 : 10,
              }}
              className={`absolute top-0 left-0 flex items-center justify-center ${
                isMovable
                  ? isBeingDragged
                    ? "pointer-events-auto cursor-grabbing"
                    : "pointer-events-auto cursor-grab"
                  : "pointer-events-none"
              }`}
            >
              <div className="w-[82%] h-[82%] pointer-events-none">
                <ChessPieceSvg
                  type={item.type}
                  color={item.color}
                  styleKey={pieceStyle}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* SVG Arrow Layer */}
      <svg
        viewBox="0 0 800 800"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
      >
        <defs>
          <marker
            id="arrow-best"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#6BB644" />
          </marker>
          <marker
            id="arrow-alt-green"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#9ED870" />
          </marker>
          <marker
            id="arrow-green"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#22C55E" />
          </marker>
          <marker
            id="arrow-blue"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#38BDF8" />
          </marker>
          <marker
            id="arrow-threat"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#F97316" />
          </marker>
          <marker
            id="arrow-red"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#EF4444" />
          </marker>
          <marker
            id="arrow-amber"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#F59E0B" />
          </marker>
          <marker
            id="arrow-purple"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#A855F7" />
          </marker>
          <marker
            id="arrow-teal"
            markerWidth="4"
            markerHeight="4"
            refX="2.4"
            refY="2"
            orient="auto"
          >
            <polygon points="0 0, 4 2, 0 4" fill="#26C2A3" />
          </marker>
        </defs>

        {secondaryArrows.map((arrow, idx) => {
          const p1 = squareToCoords(arrow.from, orientation);
          const p2 = squareToCoords(arrow.to, orientation);
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const endX = p2.x - (dx / len) * 24;
          const endY = p2.y - (dy / len) * 24;
          const stroke = arrow.color || "#F59E0B";
          const markerUrl =
            stroke === "#EF4444"
              ? "url(#arrow-red)"
              : stroke === "#A855F7"
                ? "url(#arrow-purple)"
                : stroke === "#26C2A3"
                  ? "url(#arrow-teal)"
                  : stroke === "#6BB644" || stroke === "#9ED870"
                    ? "url(#arrow-alt-green)"
                    : "url(#arrow-amber)";
          return (
            <g
              key={`sec-${arrow.from}-${arrow.to}-${idx}`}
              data-secondary-arrow={`${arrow.from}-${arrow.to}`}
            >
              <line
                x1={p1.x}
                y1={p1.y}
                x2={endX}
                y2={endY}
                stroke="#041E2E"
                strokeWidth="16"
                strokeLinecap="round"
                strokeOpacity="0.16"
              />
              <line
                x1={p1.x}
                y1={p1.y}
                x2={endX}
                y2={endY}
                stroke={stroke}
                strokeWidth="12"
                strokeLinecap="round"
                strokeOpacity={arrow.opacity ?? 0.52}
                strokeDasharray={arrow.dashed ? "14 10" : undefined}
                markerEnd={markerUrl}
              />
            </g>
          );
        })}

        {bestMoveArrow &&
          (() => {
            const p1 = squareToCoords(bestMoveArrow.from, orientation);
            const p2 = squareToCoords(bestMoveArrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const endX = p2.x - (dx / len) * 24;
            const endY = p2.y - (dy / len) * 24;
            const stroke = bestMoveArrow.color || "#6BB644";
            const markerUrl =
              stroke === "#26C2A3"
                ? "url(#arrow-teal)"
                : stroke === "#A855F7"
                  ? "url(#arrow-purple)"
                  : stroke === "#F59E0B"
                    ? "url(#arrow-amber)"
                    : "url(#arrow-best)";
            return (
              <g data-best-arrow={`${bestMoveArrow.from}-${bestMoveArrow.to}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#041E2E"
                  strokeWidth="20"
                  strokeLinecap="round"
                  strokeOpacity="0.28"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={stroke}
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeOpacity="0.92"
                  markerEnd={markerUrl}
                />
              </g>
            );
          })()}

        {altMoveArrow &&
          (() => {
            const p1 = squareToCoords(altMoveArrow.from, orientation);
            const p2 = squareToCoords(altMoveArrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const endX = p2.x - (dx / len) * 24;
            const endY = p2.y - (dy / len) * 24;
            const arrowColor = altMoveArrow.color || "#9ED870";
            const arrowOpacity = altMoveArrow.opacity ?? 0.58;
            return (
              <g data-alt-arrow={`${altMoveArrow.from}-${altMoveArrow.to}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#041E2E"
                  strokeWidth="17"
                  strokeLinecap="round"
                  strokeOpacity="0.16"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={arrowColor}
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeOpacity={arrowOpacity}
                  markerEnd="url(#arrow-alt-green)"
                />
              </g>
            );
          })()}

        {threatArrow &&
          (() => {
            const p1 = squareToCoords(threatArrow.from, orientation);
            const p2 = squareToCoords(threatArrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const endX = p2.x - (dx / len) * 24;
            const endY = p2.y - (dy / len) * 24;
            const colorKey = threatArrow.color ?? "orange";
            const stroke =
              colorKey === "red"
                ? "#EF4444"
                : colorKey === "purple"
                  ? "#A855F7"
                  : colorKey === "amber"
                    ? "#F59E0B"
                    : colorKey === "teal"
                      ? "#26C2A3"
                      : "#F97316";
            const markerUrl =
              colorKey === "red"
                ? "url(#arrow-red)"
                : colorKey === "purple"
                  ? "url(#arrow-purple)"
                  : colorKey === "amber"
                    ? "url(#arrow-amber)"
                    : colorKey === "teal"
                      ? "url(#arrow-teal)"
                      : "url(#arrow-threat)";
            const isSolid =
              colorKey === "red" ||
              colorKey === "amber" ||
              colorKey === "purple" ||
              colorKey === "teal";
            return (
              <g data-threat-arrow={`${threatArrow.from}-${threatArrow.to}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#041E2E"
                  strokeWidth={isSolid ? "20" : "18"}
                  strokeLinecap="round"
                  strokeOpacity="0.28"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={stroke}
                  strokeWidth={isSolid ? "15" : "13"}
                  strokeLinecap="round"
                  strokeOpacity={isSolid ? "0.92" : "0.88"}
                  strokeDasharray={isSolid ? undefined : "18 10"}
                  markerEnd={markerUrl}
                />
              </g>
            );
          })()}

        {userArrows.map((arrow, i) => {
          const p1 = squareToCoords(arrow.from, orientation);
          const p2 = squareToCoords(arrow.to, orientation);
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const endX = p2.x - (dx / len) * 24;
          const endY = p2.y - (dy / len) * 24;
          const markerId =
            arrow.color === "#38BDF8"
              ? "url(#arrow-blue)"
              : arrow.color === "#EF4444"
                ? "url(#arrow-red)"
                : "url(#arrow-green)";

          return (
            <line
              key={`${arrow.from}-${arrow.to}-${i}`}
              x1={p1.x}
              y1={p1.y}
              x2={endX}
              y2={endY}
              stroke={arrow.color}
              strokeWidth="14"
              strokeLinecap="round"
              strokeOpacity={arrow.opacity ?? 0.85}
              markerEnd={markerId}
            />
          );
        })}
      </svg>

      {/* Pawn Promotion Picker Modal */}
      {pendingPromotion && (
        <div
          dir={dir}
          className="absolute inset-0 z-40 bg-[var(--surface-1)]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4"
        >
          <p className="text-sm font-semibold text-white">
            {t("board.promotionTitle")}
          </p>
          <div className="flex items-center gap-2">
            {(["q", "r", "b", "n"] as const).map((promoPiece, idx) => (
              <button
                key={promoPiece}
                type="button"
                onClick={() => {
                  onMoveAttempt?.(
                    pendingPromotion.from,
                    pendingPromotion.to,
                    promoPiece
                  );
                  setPendingPromotion(null);
                }}
                className="w-14 h-14 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--accent-teal)]/40 p-2 flex flex-col items-center justify-center"
                title={`${language === "ar" ? "اختصار" : language === "fr" ? "Raccourci" : "Shortcut"} ${idx + 1}`}
              >
                <ChessPieceSvg
                  type={promoPiece}
                  color={pendingPromotion.color}
                  styleKey={pieceStyle}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPendingPromotion(null)}
            className="text-xs text-[var(--text-muted)] hover:text-white"
          >
            {language === "ar"
              ? "إلغاء (Esc)"
              : language === "fr"
                ? "Annuler (Échap)"
                : "Cancel (Esc)"}
          </button>
        </div>
      )}
      </div>

      {/* Chess.com-style Corner Drag-Resize Handle (Desktop) */}
      {onBoardResize && (
        <button
          type="button"
          data-testid="board-resize-handle"
          aria-label={t("settings.boardSize")}
          title={t("board.resizeHint")}
          onPointerDown={handleResizePointerDown}
          onDoubleClick={(e) => {
            e.preventDefault();
            onBoardResetSize?.();
          }}
          className="hidden lg:flex items-center justify-center absolute -bottom-2 -right-2 w-6 h-6 rounded-full bg-[#262522]/95 hover:bg-[#3C3A37] border border-white/20 text-[var(--text-secondary)] hover:text-white shadow-md cursor-nwse-resize z-30 transition-colors"
        >
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 5l6 6M11 6v5H6" />
          </svg>
        </button>
      )}
    </div>
  );
});
