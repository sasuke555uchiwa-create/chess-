import { Chess } from "chess.js";
import type { EvalScore, PuzzleSourceTag, UnifiedPuzzle } from "@shared/chess";

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const ENDGAME_OR_QUIET_THEMES = new Set([
  "passedPawn",
  "zugzwang",
  "quietMove",
  "defensiveMove",
  "rookEndgame",
  "bishopEndgame",
  "endgame",
]);

function computeMaterialDiff(chess: Chess, perspective: "w" | "b"): number {
  let diff = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const val = PIECE_VALUES[sq.type] ?? 0;
      diff += sq.color === perspective ? val : -val;
    }
  }
  return diff;
}

/**
 * Computes the Static Exchange Evaluation (SEE) loss for the piece currently
 * occupying `targetSq` assuming the side to move captures with the cheapest
 * attacker first and both sides recapture with cheapest attackers.
 * Returns 0 if the square is empty, occupied by the side to move, or safe.
 */
export function staticExchangeLoss(chess: Chess, targetSq: string): number {
  let clone: Chess;
  try {
    clone = new Chess(chess.fen());
  } catch {
    return 0;
  }

  const target = clone.get(targetSq as Parameters<Chess["get"]>[0]);
  if (!target) return 0;
  const targetVal = PIECE_VALUES[target.type] ?? 0;
  if (targetVal === 0) return 0;
  if (clone.turn() === target.color) return 0;

  const evalGain = (board: Chess, depth: number): number => {
    if (depth > 12) return 0;
    const captures = board
      .moves({ verbose: true })
      .filter((m) => m.to === targetSq && (Boolean(m.captured) || m.flags.includes("c")));
    if (captures.length === 0) return 0;

    captures.sort(
      (a, b) => (PIECE_VALUES[a.piece] ?? 99) - (PIECE_VALUES[b.piece] ?? 99)
    );
    const best = captures[0];
    const capVal =
      (best.captured ? PIECE_VALUES[best.captured] ?? 0 : 0) +
      (best.promotion ? (PIECE_VALUES[best.promotion] ?? 0) - 1 : 0);

    const moved = board.move(best);
    if (!moved) return 0;
    const res = Math.max(0, capVal - evalGain(board, depth + 1));
    board.undo();
    return res;
  };

  return evalGain(clone, 0);
}

/**
 * Checks whether the side currently to move has any immediate checkmate in 1.
 */
function hasImmediateMate(chess: Chess): boolean {
  if (chess.isGameOver()) return false;
  return chess.moves().some((san) => san.endsWith("#"));
}

export interface PuzzleValidationResult {
  ok: boolean;
  reason: string;
  playerColor?: "w" | "b";
  materialGain?: number;
  endMaterial?: number;
  endsInPlayerMate?: boolean;
  promoted?: boolean;
  playerMovesCount?: number;
}

/**
 * Strictly validates a puzzle using chess.js replay:
 * - Valid loadable FEN and even move count >= 2 (setup + player moves + opponent replies)
 * - Every UCI move in moves[] is strictly legal in sequence
 * - Never allows the opponent immediate mate-in-1 after any player move
 * - Never ends with the opponent checkmating the player or in a draw
 * - Mate tags (mateIn1 / mateIn2 / mateIn3) MUST deliver checkmate on the exact ply
 * - smotheredMate / backRankMate MUST deliver checkmate or win >= +3 material
 * - Non-mate, non-promotion final moves must not hang the moved piece or leave
 *   a minor/major piece hanging with zero net tactical compensation
 * - Non-endgame / non-quiet puzzles MUST deliver checkmate, promote, or gain > 0 material
 */
export function validatePuzzleStrict(puzzle: UnifiedPuzzle): PuzzleValidationResult {
  if (!puzzle || typeof puzzle.id !== "string" || !puzzle.id.trim()) {
    return { ok: false, reason: "missing_id" };
  }
  if (!Array.isArray(puzzle.moves) || puzzle.moves.length < 2) {
    return { ok: false, reason: "too_few_moves" };
  }
  if (puzzle.moves.length % 2 !== 0) {
    return { ok: false, reason: "odd_move_count" };
  }

  let chess: Chess;
  try {
    chess = new Chess(puzzle.fen);
  } catch {
    return { ok: false, reason: "invalid_fen" };
  }

  let playerColor: "w" | "b" | null = null;
  let startMat = 0;
  let endsInPlayerMate = false;
  let endsInOppMate = false;
  let endsInDraw = false;
  let promoted = false;
  let firstPlayerMoveIsDoubleCheck = false;
  let lastPlayerMoveTo: string | null = null;
  let allowsOppMateIn1 = false;

  for (let i = 0; i < puzzle.moves.length; i++) {
    const raw = String(puzzle.moves[i] ?? "").trim();
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(raw)) {
      return { ok: false, reason: `bad_uci_format:${i}` };
    }
    const from = raw.slice(0, 2).toLowerCase();
    const to = raw.slice(2, 4).toLowerCase();
    const promotion = raw.length > 4 ? raw[4].toLowerCase() : undefined;

    let mv;
    try {
      mv = chess.move({ from, to, promotion });
    } catch {
      mv = null;
    }
    if (!mv) {
      return { ok: false, reason: `illegal_move:${i}:${raw}` };
    }

    if (i === 0) {
      playerColor = chess.turn();
      startMat = computeMaterialDiff(chess, playerColor);
    } else if (i === 1 && playerColor) {
      lastPlayerMoveTo = mv.to;
      if (mv.promotion) promoted = true;
      if (chess.inCheck()) {
        const oppKing = chess.findPiece({ type: "k", color: chess.turn() })[0];
        if (oppKing && chess.attackers(oppKing, playerColor).length >= 2) {
          firstPlayerMoveIsDoubleCheck = true;
        }
      }
      if (!chess.isCheckmate() && hasImmediateMate(chess)) {
        allowsOppMateIn1 = true;
      }
    } else if (i % 2 === 1) {
      lastPlayerMoveTo = mv.to;
      if (mv.promotion) promoted = true;
      if (!chess.isCheckmate() && hasImmediateMate(chess)) {
        allowsOppMateIn1 = true;
      }
    }

    if (chess.isCheckmate()) {
      if (mv.color === playerColor) {
        endsInPlayerMate = true;
      } else {
        endsInOppMate = true;
      }
    } else if (chess.isDraw()) {
      endsInDraw = true;
    }
  }

  if (!playerColor) {
    return { ok: false, reason: "missing_player_color" };
  }
  if (endsInOppMate) {
    return { ok: false, reason: "opponent_mates_player" };
  }
  if (allowsOppMateIn1) {
    return { ok: false, reason: "allows_opp_mate_in_1" };
  }
  if (endsInDraw) {
    return { ok: false, reason: "ends_in_draw" };
  }

  const endMaterial = computeMaterialDiff(chess, playerColor);
  const materialGain = endMaterial - startMat;
  const playerMovesCount = puzzle.moves.length / 2;
  const themes = Array.isArray(puzzle.themes) ? puzzle.themes : [];

  if (themes.includes("mateIn1") && (!endsInPlayerMate || playerMovesCount !== 1)) {
    return { ok: false, reason: "mislabeled_mateIn1" };
  }
  if (themes.includes("mateIn2") && (!endsInPlayerMate || playerMovesCount !== 2)) {
    return { ok: false, reason: "mislabeled_mateIn2" };
  }
  if (themes.includes("mateIn3") && (!endsInPlayerMate || playerMovesCount !== 3)) {
    return { ok: false, reason: "mislabeled_mateIn3" };
  }
  if (
    (themes.includes("smotheredMate") || themes.includes("backRankMate")) &&
    !endsInPlayerMate &&
    materialGain < 3
  ) {
    return { ok: false, reason: "mislabeled_mate_theme" };
  }
  if (themes.includes("doubleCheck") && !firstPlayerMoveIsDoubleCheck) {
    return { ok: false, reason: "mislabeled_doubleCheck" };
  }

  const isEndgameOrQuiet = themes.some((t) => ENDGAME_OR_QUIET_THEMES.has(t));
  if (!endsInPlayerMate && !promoted) {
    if (materialGain < 0) {
      return { ok: false, reason: "loses_material" };
    }
    if (materialGain === 0 && !isEndgameOrQuiet) {
      return { ok: false, reason: "no_tactical_gain" };
    }

    // Check if the final player move hangs the moved piece with no net win
    if (lastPlayerMoveTo) {
      const movedSeeLoss = staticExchangeLoss(chess, lastPlayerMoveTo);
      if (movedSeeLoss > 0 && materialGain - movedSeeLoss <= 0) {
        return {
          ok: false,
          reason: `hangs_final_piece:${lastPlayerMoveTo}:${movedSeeLoss}`,
        };
      }
    }

    // Check if another minor/major piece is left hanging with no net win
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const piece = board[r][f];
        if (!piece || piece.color !== playerColor) continue;
        if (piece.type === "k" || piece.type === "p") continue;
        if (piece.square === lastPlayerMoveTo) continue;
        const seeLoss = staticExchangeLoss(chess, piece.square);
        if (seeLoss >= 3 && materialGain - seeLoss <= 0) {
          return {
            ok: false,
            reason: `leaves_hanging_piece:${piece.square}:${seeLoss}`,
          };
        }
      }
    }
  }

  return {
    ok: true,
    reason: "ok",
    playerColor,
    materialGain,
    endMaterial,
    endsInPlayerMate,
    promoted,
    playerMovesCount,
  };
}

/**
 * Resolve canonical source tier so verified live Lichess & Chess.com puzzles
 * are ALWAYS prioritized strictly ahead of local seed packs.
 */
export function getPuzzleSourceTier(
  puzzle: Pick<UnifiedPuzzle, "source" | "sourceTag">
): number {
  const tag: PuzzleSourceTag | string =
    puzzle.sourceTag ??
    (puzzle.source?.startsWith("lichess")
      ? "lichess"
      : puzzle.source?.startsWith("chesscom")
        ? "chesscom"
        : puzzle.source === "my_games"
          ? "my_games"
          : "seed");

  if (tag === "lichess" || tag === "chesscom") return 0;
  if (tag === "my_games") return 1;
  return 2;
}

export function isVerifiedExternalPuzzle(
  puzzle: Pick<UnifiedPuzzle, "source" | "sourceTag">
): boolean {
  return getPuzzleSourceTier(puzzle) === 0;
}

/**
 * Sort puzzles placing verified real Lichess/Chess.com puzzles strictly first,
 * followed by personal blunder puzzles, and validated local seeds last.
 * Ties break by closeness to targetRating (when provided) and deterministic ID order.
 */
export function sortPuzzlesBySourcePriority(
  puzzles: readonly UnifiedPuzzle[],
  targetRating?: number
): UnifiedPuzzle[] {
  return [...puzzles].sort((a, b) => {
    const tierDiff = getPuzzleSourceTier(a) - getPuzzleSourceTier(b);
    if (tierDiff !== 0) return tierDiff;
    if (typeof targetRating === "number" && Number.isFinite(targetRating)) {
      const da = Math.abs(a.rating - targetRating);
      const db = Math.abs(b.rating - targetRating);
      if (da !== db) return da - db;
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * Convert an EvalScore (white-perspective, as returned by chessEngine.ts) into
 * player-perspective centipawns and mate score.
 */
export function evalScoreToPlayerPerspective(
  score: EvalScore,
  playerColor: "w" | "b"
): { cp: number; mate: number | null } {
  const sign = playerColor === "w" ? 1 : -1;
  return {
    cp: score.cp * sign,
    mate: score.mate === null ? null : score.mate * sign,
  };
}

export type AlternativeMoveVerdict =
  | "solved_mate"
  | "alternative_winning"
  | "wrong";

export interface AlternativeMoveEvaluation {
  verdict: AlternativeMoveVerdict;
  playerCp: number;
  playerMate: number | null;
  expectedCp: number | null;
  expectedMate: number | null;
  cpGap: number | null;
}

export const ALT_WINNING_CP_THRESHOLD = 500; // +5.0 pawns
export const ALT_MAX_CP_GAP = 80; // within 0.8 pawns of solution

/**
 * Classify a non-expected legal move so winning alternatives and mates are NEVER
 * falsely slapped with a red blunder `??` badge or unfair rating deduction.
 */
export function evaluateAlternativeMoveOutcome(params: {
  playerColor: "w" | "b";
  isImmediateMate: boolean;
  userAfterScore: EvalScore | null;
  expectedAfterScore: EvalScore | null;
}): AlternativeMoveEvaluation {
  if (params.isImmediateMate) {
    return {
      verdict: "solved_mate",
      playerCp: 10000,
      playerMate: 1,
      expectedCp: null,
      expectedMate: null,
      cpGap: 0,
    };
  }

  if (!params.userAfterScore) {
    return {
      verdict: "wrong",
      playerCp: 0,
      playerMate: null,
      expectedCp: null,
      expectedMate: null,
      cpGap: null,
    };
  }

  const user = evalScoreToPlayerPerspective(params.userAfterScore, params.playerColor);
  const expected = params.expectedAfterScore
    ? evalScoreToPlayerPerspective(params.expectedAfterScore, params.playerColor)
    : null;

  const cpGap = expected ? expected.cp - user.cp : null;

  // 1) Any forced checkmate delivered by the player's alternative move is winning
  if (user.mate !== null && user.mate > 0) {
    return {
      verdict: "alternative_winning",
      playerCp: user.cp,
      playerMate: user.mate,
      expectedCp: expected?.cp ?? null,
      expectedMate: expected?.mate ?? null,
      cpGap,
    };
  }

  // 2) Still completely crushing (+5.0 or better) AND opponent doesn't have forced mate
  if (user.mate === null && user.cp >= ALT_WINNING_CP_THRESHOLD) {
    return {
      verdict: "alternative_winning",
      playerCp: user.cp,
      playerMate: user.mate,
      expectedCp: expected?.cp ?? null,
      expectedMate: expected?.mate ?? null,
      cpGap,
    };
  }

  // 3) Within 0.8 pawns (80cp) of the solution line (and not losing to mate)
  if (
    expected &&
    expected.mate === null &&
    user.mate === null &&
    cpGap !== null &&
    cpGap <= ALT_MAX_CP_GAP
  ) {
    return {
      verdict: "alternative_winning",
      playerCp: user.cp,
      playerMate: user.mate,
      expectedCp: expected.cp,
      expectedMate: expected.mate,
      cpGap,
    };
  }

  return {
    verdict: "wrong",
    playerCp: user.cp,
    playerMate: user.mate,
    expectedCp: expected?.cp ?? null,
    expectedMate: expected?.mate ?? null,
    cpGap,
  };
}
