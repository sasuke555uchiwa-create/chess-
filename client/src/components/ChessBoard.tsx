import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { CLASSIFICATION_META, type MoveClassification } from "@shared/chess";
import { BOARD_THEMES, type BoardThemeKey, type PieceStyleKey } from "@/lib/preferences";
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

interface ChessBoardProps {
  fen: string;
  orientation: "w" | "b";
  themeKey: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  lastMove?: { from: string; to: string } | null;
  moveClassification?: MoveClassification | null;
  bestMoveArrow?: { from: string; to: string } | null;
  threatArrow?: { from: string; to: string } | null;
  animationsEnabled?: boolean;
  onMoveAttempt?: (from: string, to: string, promotion?: string) => boolean;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

function squareToCoords(
  square: string,
  orientation: "w" | "b"
): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === "w" ? fileIdx : 7 - fileIdx;
  const row = orientation === "w" ? rankIdx : 7 - rankIdx;
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

function pickAnnotationColor(e: React.MouseEvent): string {
  if (e.altKey) return "#EF4444";
  if (e.ctrlKey || e.metaKey) return "#38BDF8";
  return "#22C55E";
}

export function ChessBoard({
  fen,
  orientation,
  themeKey,
  pieceStyle,
  lastMove,
  moveClassification,
  bestMoveArrow,
  threatArrow,
  animationsEnabled = true,
  onMoveAttempt,
}: ChessBoardProps) {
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
  const rightDragStart = useRef<{ square: string; color: string } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  // Clear selection when position changes
  useEffect(() => {
    setSelectedSquare(null);
    setLegalTargets([]);
    setPendingPromotion(null);
  }, [fen]);

  const checkKingSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = grid[r][c];
        if (piece && piece.type === "k" && piece.color === turn) {
          return piece.square;
        }
      }
    }
    return null;
  }, [chess]);

  const orderedRanks = useMemo(
    () => (orientation === "w" ? RANKS : [...RANKS].reverse()),
    [orientation]
  );
  const orderedFiles = useMemo(
    () => (orientation === "w" ? FILES : [...FILES].reverse()),
    [orientation]
  );

  const tryExecuteMove = useCallback(
    (from: string, to: string) => {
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
    [chess, onMoveAttempt]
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

  const handleSquareClick = (square: string) => {
    // Left-click clears user drawings if user clicks non-piece area, or handles move
    if (userArrows.length > 0 || userCircles.length > 0) {
      setUserArrows([]);
      setUserCircles([]);
    }

    if (!onMoveAttempt) return;

    if (selectedSquare && legalTargets.includes(square)) {
      tryExecuteMove(selectedSquare, square);
      return;
    }

    const piece = chess.get(square as Square);
    if (piece && piece.color === chess.turn()) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setLegalTargets([]);
      } else {
        const moves = chess.moves({
          square: square as Square,
          verbose: true,
        });
        setSelectedSquare(square);
        setLegalTargets(moves.map((m) => m.to));
      }
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleRightMouseDown = (
    e: React.MouseEvent,
    square: string
  ) => {
    if (e.button !== 2) return;
    e.preventDefault();
    rightDragStart.current = {
      square,
      color: pickAnnotationColor(e),
    };
  };

  const handleRightMouseUp = (e: React.MouseEvent, square: string) => {
    if (e.button !== 2 || !rightDragStart.current) return;
    e.preventDefault();
    const start = rightDragStart.current;
    rightDragStart.current = null;

    if (start.square === square) {
      // Toggle circle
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
      // Toggle arrow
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
          { from: start.square, to: square, color: start.color, opacity: 0.85 },
        ];
      });
    }
  };

  return (
    <div
      ref={boardRef}
      dir="ltr"
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full max-w-[540px] aspect-square rounded-lg overflow-hidden shadow-[0_20px_56px_rgba(0,0,0,0.5)] ring-1 ring-white/15 select-none"
    >
      {/* 8x8 Grid */}
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, cIdx) => {
            const square = `${file}${rank}` as Square;
            const fileNum = FILES.indexOf(file);
            const rankNum = Number(rank);
            const isLight = (fileNum + rankNum) % 2 === 1;
            const isLastMove =
              lastMove?.from === square || lastMove?.to === square;
            const isSelected = selectedSquare === square;
            const isLegalTarget = legalTargets.includes(square);
            const isCheckSquare = checkKingSquare === square;
            const piece = chess.get(square);
            const circle = userCircles.find((c) => c.square === square);
            const showBadge = Boolean(
              moveClassification && lastMove?.to === square
            );

            let bgColor = isLight ? theme.light : theme.dark;
            if (isLastMove || isSelected) {
              bgColor = isLight ? theme.highlightLight : theme.highlightDark;
            }

            const showRankLabel = cIdx === 0;
            const showFileLabel = rIdx === 7;
            const coordColor = isLight ? theme.coordLight : theme.coordDark;

            return (
              <div
                key={square}
                data-square={square}
                onClick={() => handleSquareClick(square)}
                onMouseDown={(e) => handleRightMouseDown(e, square)}
                onMouseUp={(e) => handleRightMouseUp(e, square)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromSq = e.dataTransfer.getData("text/plain");
                  if (fromSq && fromSq !== square) {
                    tryExecuteMove(fromSq, square);
                  }
                }}
                className="relative flex items-center justify-center"
                style={{
                  backgroundColor: bgColor,
                  transition: animationsEnabled
                    ? "background-color 150ms ease"
                    : "none",
                }}
              >
                {/* Subtle Chess.com classification tint on destination square */}
                {showBadge && moveClassification && !isSelected && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor:
                        CLASSIFICATION_META[moveClassification].color,
                      opacity: 0.2,
                    }}
                  />
                )}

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

                {/* Coordinates */}
                {showRankLabel && (
                  <span
                    className="absolute top-0.5 left-1 font-mono text-[10px] font-semibold leading-none pointer-events-none"
                    style={{ color: coordColor }}
                  >
                    {rank}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    className="absolute bottom-0.5 right-1 font-mono text-[10px] font-semibold leading-none pointer-events-none"
                    style={{ color: coordColor }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal target indicator */}
                {isLegalTarget && !piece && (
                  <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-[#062A40]/35 pointer-events-none z-10" />
                )}
                {isLegalTarget && piece && (
                  <span className="absolute inset-[5%] rounded-full border-[3px] border-[#062A40]/45 pointer-events-none z-10" />
                )}

                {/* Chess Piece */}
                {piece && (
                  <div
                    draggable={Boolean(onMoveAttempt) && piece.color === chess.turn()}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", square);
                      const moves = chess.moves({
                        square,
                        verbose: true,
                      });
                      setSelectedSquare(square);
                      setLegalTargets(moves.map((m) => m.to));
                    }}
                    className={`w-[82%] h-[82%] z-10 ${
                      animationsEnabled
                        ? "transition-transform duration-150 ease-out"
                        : ""
                    } ${
                      onMoveAttempt && piece.color === chess.turn()
                        ? "cursor-grab active:cursor-grabbing hover:scale-[1.04]"
                        : ""
                    }`}
                  >
                    <ChessPieceSvg
                      type={piece.type}
                      color={piece.color}
                      styleKey={pieceStyle}
                    />
                  </div>
                )}

                {/* Custom sculpted SVG move quality badge anchored cleanly at top-right corner */}
                {showBadge && moveClassification && (
                  <div className="absolute -top-0.5 -right-0.5 sm:top-0.5 sm:right-0.5 z-30 pointer-events-none">
                    <MoveBadgeIcon
                      classification={moveClassification}
                      size="sm"
                      variant="board"
                      className="sm:w-6 sm:h-6"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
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
        </defs>

        {bestMoveArrow &&
          (() => {
            const p1 = squareToCoords(bestMoveArrow.from, orientation);
            const p2 = squareToCoords(bestMoveArrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const endX = p2.x - (dx / len) * 24;
            const endY = p2.y - (dy / len) * 24;
            return (
              <g>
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
                  stroke="#6BB644"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeOpacity="0.92"
                  markerEnd="url(#arrow-best)"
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
            return (
              <g>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#041E2E"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeOpacity="0.28"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke="#F97316"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeOpacity="0.88"
                  strokeDasharray="18 10"
                  markerEnd="url(#arrow-threat)"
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
          dir="rtl"
          className="absolute inset-0 z-40 bg-[#041E2E]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4"
        >
          <p className="text-sm font-semibold text-white">اختر قطعة الترقية</p>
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
                className="w-14 h-14 rounded-lg bg-[#0B3954] hover:bg-[#135377] border border-[#20C5C7]/40 p-2 flex flex-col items-center justify-center transition-colors"
                title={`اختصار ${idx + 1}`}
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
            className="text-xs text-[#8FB4C9] hover:text-white"
          >
            إلغاء (Esc)
          </button>
        </div>
      )}
    </div>
  );
}
