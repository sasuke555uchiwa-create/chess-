import { Chess, type PieceSymbol } from "chess.js";
import { nanoid } from "nanoid";
import type {
  CoachChatSession,
  CoachMistakePattern,
  CoachMistakePatternKey,
  CoachOpeningStat,
  CoachPlayerProfile,
  CoachSampleGame,
  EvalScore,
  ExternalLinkedGame,
} from "@shared/chess";
import type { CoachPersonaId } from "@shared/coachPersonas";
import { extractTacticalMotifs } from "@shared/tacticalMotifs";
import {
  evalToWinProbability,
  StockfishWorkerEngine,
} from "./chessEngine";
import {
  fetchChessComLinkedGames,
  fetchLichessUserGames,
  sanitizeExternalUsername,
} from "./externalChessApi";
import { parsePgnGame, type ParsedMoveStep } from "./pgnUtils";
import {
  dedupeConsecutiveUserMessages,
  sanitizeCoachThreadId,
} from "./cloudSync";

const COACH_PROFILE_STORAGE_KEY = "mirqab_coach_profile_v1";
const COACH_CHAT_STORAGE_KEY = "mirqab_coach_chat_v1";
const COACH_THREADS_STORAGE_KEY = "mirqab_coach_threads_v1";
const COACH_ACTIVE_THREAD_STORAGE_KEY = "mirqab_coach_active_thread_v1";

export type BulkProfilingStage =
  | "fetching"
  | "scanning"
  | "evaluating"
  | "deepening"
  | "finalizing";

export interface BulkProfilingProgress {
  stage: BulkProfilingStage;
  fetchedCount: number;
  targetCount: number;
  scannedCount: number;
  evaluatedCount: number;
  totalToEvaluate: number;
  currentLabel: string;
}

export interface BulkPauseController {
  waitIfPaused: () => Promise<void>;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function scoreToUserCp(score: EvalScore, userColor: "w" | "b"): number {
  const whiteCp =
    score.mate !== null
      ? score.mate > 0
        ? 1500
        : -1500
      : Math.max(-1500, Math.min(1500, score.cp));
  return userColor === "w" ? whiteCp : -whiteCp;
}

function scoreToUserWinProb(score: EvalScore, userColor: "w" | "b"): number {
  const whiteProb = evalToWinProbability(score);
  return userColor === "w" ? whiteProb : 100 - whiteProb;
}

export function getNonKingMaterialFromFen(fen: string): number {
  try {
    const chess = new Chess(fen);
    let total = 0;
    for (const row of chess.board()) {
      for (const sq of row) {
        if (!sq || sq.type === "k") continue;
        total += PIECE_VALUES[sq.type];
      }
    }
    return total;
  } catch {
    return 40;
  }
}

function parseClkCommentSeconds(comment: string): number | null {
  const m = comment.match(/\[%clk\s+(\d+):(\d+)(?::(\d+(?:\.\d+)?))?\]/);
  if (!m) return null;
  const p1 = Number(m[1]);
  const p2 = Number(m[2]);
  const p3 = m[3] !== undefined ? Number(m[3]) : null;
  const totalSeconds =
    p3 !== null ? p1 * 3600 + p2 * 60 + p3 : p1 * 60 + p2;
  return Number.isFinite(totalSeconds) ? totalSeconds : null;
}

export function extractPlyClocksFromPgn(pgn: string): Array<number | null> {
  const clocks: Array<number | null> = [];
  // Strip PGN headers first
  const body = pgn.replace(/^\[[^\]]*\]\s*$/gm, " ");

  let variationDepth = 0;
  let i = 0;
  const len = body.length;

  while (i < len) {
    const ch = body[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Semicolon line comment
    if (ch === ";") {
      while (i < len && body[i] !== "\n") i++;
      continue;
    }

    // Brace comment { ... }
    if (ch === "{") {
      const start = i + 1;
      let end = start;
      while (end < len && body[end] !== "}") end++;
      const commentText = body.slice(start, end);
      if (variationDepth === 0 && clocks.length > 0) {
        const parsedClk = parseClkCommentSeconds(commentText);
        if (parsedClk !== null) {
          clocks[clocks.length - 1] = parsedClk;
        }
      }
      i = end < len ? end + 1 : len;
      continue;
    }

    // Variation nesting ( ... ) — ignore sidelines completely
    if (ch === "(") {
      variationDepth++;
      i++;
      continue;
    }
    if (ch === ")") {
      if (variationDepth > 0) variationDepth--;
      i++;
      continue;
    }

    // Read next bare token
    let end = i;
    while (end < len && !/[\s{}();]/.test(body[end])) end++;
    const token = body.slice(i, end);
    i = end;

    if (variationDepth > 0 || !token) continue;

    // Skip move numbers (e.g., "1.", "12...", "..."), NAGs ("$1"), and game results
    if (
      /^\d+\.*$/.test(token) ||
      /^\.+$/.test(token) ||
      /^\$\d+$/.test(token) ||
      token === "1-0" ||
      token === "0-1" ||
      token === "1/2-1/2" ||
      token === "*"
    ) {
      continue;
    }

    // Mainline move token: reserve its exact ply slot with null until/unless a [%clk] comment follows
    const isMoveToken =
      /^(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#!?]*$/i.test(
        token
      );
    if (isMoveToken) {
      clocks.push(null);
    }
  }

  return clocks;
}

function getGamePhaseForMove(ply: number, fenBefore: string): "opening" | "middlegame" | "endgame" {
  const moveNumber = Math.ceil(ply / 2);
  if (moveNumber <= 12) return "opening";
  const material = getNonKingMaterialFromFen(fenBefore);
  if (material <= 24 || moveNumber >= 36) return "endgame";
  return "middlegame";
}

const PROPHYLACTIC_KING_TARGETS = new Set([
  "a1",
  "b1",
  "c1",
  "d1",
  "e1",
  "f1",
  "g1",
  "h1",
  "g2",
  "h2",
  "a8",
  "b8",
  "c8",
  "d8",
  "e8",
  "f8",
  "g8",
  "h8",
  "g7",
  "h7",
]);

const PIECE_VALUES_CP: Record<PieceSymbol, number> = {
  p: 100,
  n: 300,
  b: 320,
  r: 500,
  q: 900,
  k: 0,
};

export function getSideMaterialAdvantageCp(
  fen: string,
  userColor: "w" | "b"
): number {
  try {
    const chess = new Chess(fen);
    let userCp = 0;
    let oppCp = 0;
    for (const row of chess.board()) {
      for (const sq of row) {
        if (!sq || sq.type === "k") continue;
        const val = PIECE_VALUES_CP[sq.type];
        if (sq.color === userColor) userCp += val;
        else oppCp += val;
      }
    }
    return userCp - oppCp;
  } catch {
    return 0;
  }
}

export function isCheckEvasionOrProphylacticKingMove(
  fenBefore: string,
  moveSan: string
): boolean {
  const clean = moveSan.trim();
  if (!clean.startsWith("K")) return false;
  try {
    const chess = new Chess(fenBefore);
    if (chess.inCheck()) {
      return true;
    }
  } catch {
    // fallback to target-square heuristic below
  }
  const stripped = clean.replace(/[+#!?]+$/, "");
  const destMatch = stripped.match(/([a-h][1-8])$/);
  if (destMatch && PROPHYLACTIC_KING_TARGETS.has(destMatch[1])) {
    return true;
  }
  return false;
}

export function estimateRealTacticalLossCp(
  moves: ParsedMoveStep[],
  moveIdx: number,
  userColor: "w" | "b"
): number {
  const move = moves[moveIdx];
  if (!move) return 0;

  const nextMove = moves[moveIdx + 1];
  if (nextMove && nextMove.san.endsWith("#")) {
    return 1000;
  }

  try {
    const afterChess = new Chess(move.fenAfter);
    if (afterChess.inCheck()) {
      // Check itself isn't a blunder; measure actual net material loss
    }
  } catch {
    // ignore
  }

  const beforeBalance = getSideMaterialAdvantageCp(move.fenBefore, userColor);
  const compareFen = nextMove ? nextMove.fenAfter : move.fenAfter;
  const afterReplyBalance = getSideMaterialAdvantageCp(compareFen, userColor);
  const netMaterialDropCp = Math.max(0, beforeBalance - afterReplyBalance);

  // Also check if two half-moves ahead finishes a capture exchange loss
  const userFollowUp = moves[moveIdx + 2];
  if (netMaterialDropCp > 0 && userFollowUp) {
    const afterRecaptureBalance = getSideMaterialAdvantageCp(
      userFollowUp.fenAfter,
      userColor
    );
    const exchangeNetDropCp = Math.max(0, beforeBalance - afterRecaptureBalance);
    if (exchangeNetDropCp > 0) {
      return exchangeNetDropCp;
    }
    return 0;
  }

  if (netMaterialDropCp >= 100) {
    return netMaterialDropCp;
  }

  return 0;
}

function didUserCastleByPly(moves: ParsedMoveStep[], userColor: "w" | "b", maxPly: number): boolean {
  for (const m of moves) {
    if (m.ply > maxPly) break;
    if (m.color === userColor && (m.san.startsWith("O-O"))) {
      return true;
    }
  }
  return false;
}

interface CandidateEvalTask {
  gameIndex: number;
  game: ExternalLinkedGame;
  moves: ParsedMoveStep[];
  openingKey: string;
  ply: number;
  phase: "opening" | "middlegame" | "endgame";
  kind: "move12_check" | "transition_check" | "blunder_candidate";
  move?: ParsedMoveStep;
  isTimeTrouble: boolean;
  hasCastledBefore: boolean;
  heuristicWeight: number;
}

export interface StatisticalScanSummary {
  totalGamesAnalyzed: number;
  overallRecord: {
    wins: number;
    draws: number;
    losses: number;
    winRatePct: number;
  };
  avgGameLengthMoves: number;
  earlyLossesBeforeMove15: number;
  timeTroubleBlunders: number;
  openingBuckets: Map<
    string,
    {
      eco: string;
      openingName: string;
      color: "w" | "b";
      gamesCount: number;
      wins: number;
      draws: number;
      losses: number;
      earlyLossesCount: number;
      move12Cps: number[];
    }
  >;
  candidateTasks: CandidateEvalTask[];
  patternStats: Map<
    CoachMistakePatternKey,
    { count: number; totalCpLoss: number; sampleMoves: string[] }
  >;
  worstGamesMap: Map<string, CoachSampleGame>;
}

function recordPatternHit(
  map: StatisticalScanSummary["patternStats"],
  key: CoachMistakePatternKey,
  cpLoss: number,
  sampleMoveLabel: string
) {
  const prev = map.get(key) ?? { count: 0, totalCpLoss: 0, sampleMoves: [] };
  prev.count += 1;
  prev.totalCpLoss += Math.max(0, cpLoss);
  if (
    sampleMoveLabel &&
    !prev.sampleMoves.includes(sampleMoveLabel) &&
    prev.sampleMoves.length < 5
  ) {
    prev.sampleMoves.push(sampleMoveLabel);
  }
  map.set(key, prev);
}

export async function scanBulkGamesStatistically(
  games: ExternalLinkedGame[],
  onProgress?: (scanned: number, label: string) => void,
  signal?: AbortSignal
): Promise<StatisticalScanSummary> {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let totalFullMoves = 0;
  let earlyLossesBeforeMove15 = 0;
  let timeTroubleFlags = 0;

  const openingBuckets: StatisticalScanSummary["openingBuckets"] = new Map();
  const patternStats: StatisticalScanSummary["patternStats"] = new Map();
  const worstGamesMap = new Map<string, CoachSampleGame>();
  const candidateTasks: CandidateEvalTask[] = [];

  for (let idx = 0; idx < games.length; idx++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const g = games[idx];
    if (g.userOutcome === "win") wins++;
    else if (g.userOutcome === "loss") losses++;
    else draws++;

    let parsedMoves: ParsedMoveStep[];
    try {
      const parsed = parsePgnGame(g.pgn, "en");
      parsedMoves = parsed.moves;
    } catch {
      parsedMoves = [];
    }

    const fullMoves = Math.ceil(parsedMoves.length / 2);
    totalFullMoves += fullMoves;

    const isEarlyLoss = g.userOutcome === "loss" && fullMoves > 0 && fullMoves < 15;
    if (isEarlyLoss) {
      earlyLossesBeforeMove15++;
    }

    const openingKey = `${g.userColor}:${g.eco}:${g.openingName}`.toLowerCase();
    const bucket = openingBuckets.get(openingKey) ?? {
      eco: g.eco || "—",
      openingName: g.openingName || "Custom Opening",
      color: g.userColor,
      gamesCount: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      earlyLossesCount: 0,
      move12Cps: [],
    };
    bucket.gamesCount++;
    if (g.userOutcome === "win") bucket.wins++;
    else if (g.userOutcome === "loss") bucket.losses++;
    else bucket.draws++;
    if (isEarlyLoss) {
      bucket.earlyLossesCount++;
      // Find the real tactical blunder (mate allowed or net material loss) in Stage 1 without using fake sentinel evals
      let bestStage1Move: ParsedMoveStep | null = null;
      let bestStage1LossCp = 0;
      for (let mIdx = parsedMoves.length - 1; mIdx >= 0; mIdx--) {
        const candidate = parsedMoves[mIdx];
        if (candidate.color !== g.userColor) continue;
        const lossCp = estimateRealTacticalLossCp(parsedMoves, mIdx, g.userColor);
        const isProtectedKing = isCheckEvasionOrProphylacticKingMove(
          candidate.fenBefore,
          candidate.san
        );
        const minRequiredCp = isProtectedKing ? 150 : 100;
        if (lossCp >= minRequiredCp && lossCp > bestStage1LossCp) {
          bestStage1LossCp = lossCp;
          bestStage1Move = candidate;
        }
      }

      if (bestStage1Move && bestStage1LossCp > 0) {
        recordPatternHit(
          patternStats,
          "opening_collapse",
          bestStage1LossCp,
          `${bestStage1Move.moveNumber}${bestStage1Move.color === "w" ? "." : "..."}${bestStage1Move.san}`
        );
        if (!worstGamesMap.has(g.id)) {
          worstGamesMap.set(g.id, {
            id: g.id,
            platform: g.platform,
            url: g.url,
            pgn: g.pgn,
            openingName: g.openingName,
            eco: g.eco,
            userColor: g.userColor,
            userOutcome: g.userOutcome,
            playedAt: g.playedAt,
            worstBlunderMove: `${bestStage1Move.moveNumber}${bestStage1Move.color === "w" ? "." : "..."}${bestStage1Move.san}`,
            worstBlunderPly: bestStage1Move.ply,
            worstCpLoss: Math.round(bestStage1LossCp),
            reasonTag: "opening_collapse",
          });
        }
      }
    }
    openingBuckets.set(openingKey, bucket);

    // Inspect clocks and tactical heuristics for user moves
    const clocks = extractPlyClocksFromPgn(g.pgn);
    const hasClocks = clocks.some((c) => c !== null);
    const castledBy14 = didUserCastleByPly(parsedMoves, g.userColor, 28);

    // Check Move 12 sample task (priority on losses & frequent openings)
    if (parsedMoves.length >= 22) {
      const move12Idx = Math.min(parsedMoves.length - 1, g.userColor === "w" ? 22 : 23);
      const m12 = parsedMoves[move12Idx];
      candidateTasks.push({
        gameIndex: idx,
        game: g,
        moves: parsedMoves,
        openingKey,
        ply: m12.ply,
        phase: "opening",
        kind: "move12_check",
        move: m12,
        isTimeTrouble: false,
        hasCastledBefore: didUserCastleByPly(parsedMoves, g.userColor, m12.ply),
        heuristicWeight: (g.userOutcome === "loss" ? 30 : 12) + Math.max(0, 15 - Math.floor(idx / 8)),
      });
    }

    // Queue early-loss critical moves for real Stage 2 Stockfish evaluation (excluding bare prophylactic king moves)
    let gameCandidateAdded = 0;
    if (isEarlyLoss) {
      const userMoves = parsedMoves.filter((m) => m.color === g.userColor);
      for (let uIdx = userMoves.length - 1; uIdx >= 0 && gameCandidateAdded < 2; uIdx--) {
        const move = userMoves[uIdx];
        if (move.moveNumber < 3) continue;
        const isProtectedKing = isCheckEvasionOrProphylacticKingMove(
          move.fenBefore,
          move.san
        );
        const origIdx = parsedMoves.indexOf(move);
        const tacticalLoss =
          origIdx >= 0 ? estimateRealTacticalLossCp(parsedMoves, origIdx, g.userColor) : 0;
        if (isProtectedKing && tacticalLoss < 150) continue;

        candidateTasks.push({
          gameIndex: idx,
          game: g,
          moves: parsedMoves,
          openingKey,
          ply: move.ply,
          phase: "opening",
          kind: "blunder_candidate",
          move,
          isTimeTrouble: false,
          hasCastledBefore: didUserCastleByPly(parsedMoves, g.userColor, move.ply),
          heuristicWeight: 52 + (tacticalLoss >= 100 ? 30 : 0) + Math.max(0, 15 - Math.floor(idx / 6)),
        });
        gameCandidateAdded++;
      }
    }

    // Scan user moves for heuristic blunder clues
    for (let mIdx = 0; mIdx < parsedMoves.length; mIdx++) {
      const move = parsedMoves[mIdx];
      if (move.color !== g.userColor) continue;

      const remainingClock = hasClocks ? clocks[mIdx] ?? null : null;
      const isTimeTrouble =
        remainingClock !== null && remainingClock <= 20 && move.moveNumber >= 12;
      const realTacticalLoss = estimateRealTacticalLossCp(
        parsedMoves,
        mIdx,
        g.userColor
      );
      if (isTimeTrouble && g.userOutcome === "loss" && mIdx >= parsedMoves.length - 6) {
        timeTroubleFlags++;
        if (realTacticalLoss >= 100) {
          recordPatternHit(
            patternStats,
            "time_trouble",
            realTacticalLoss,
            `${move.moveNumber}${move.color === "w" ? "." : "..."}${move.san}`
          );
        }
      }

      if (move.moveNumber >= 6 && gameCandidateAdded < 2) {
        const motifs = extractTacticalMotifs({
          fenBefore: move.fenBefore,
          moveSan: move.san,
          language: "en",
        });

        const phase = getGamePhaseForMove(move.ply, move.fenBefore);
        const isProtectedKing = isCheckEvasionOrProphylacticKingMove(
          move.fenBefore,
          move.san
        );
        const leftHanging = motifs.newlyLeftHanging.length > 0;
        const lostCastle =
          !isProtectedKing &&
          (motifs.lostCastlingRights ||
            (!castledBy14 &&
              move.moveNumber >= 13 &&
              motifs.kingZonePressureDelta > 0));
        const endgameMoment = phase === "endgame" && g.userOutcome !== "win";

        // Skip check-evasion / prophylactic corner king moves unless genuine material/hanging crisis
        if (isProtectedKing && !leftHanging && realTacticalLoss < 150) {
          continue;
        }

        if (leftHanging || lostCastle || endgameMoment || isTimeTrouble || realTacticalLoss >= 150) {
          const weight =
            (g.userOutcome === "loss" ? 40 : 15) +
            (leftHanging ? 25 : 0) +
            (realTacticalLoss >= 150 ? 25 : 0) +
            (lostCastle ? 18 : 0) +
            (endgameMoment ? 20 : 0) +
            (isTimeTrouble ? 18 : 0) +
            Math.max(0, 20 - Math.floor(idx / 6));

          candidateTasks.push({
            gameIndex: idx,
            game: g,
            moves: parsedMoves,
            openingKey,
            ply: move.ply,
            phase,
            kind: "blunder_candidate",
            move,
            isTimeTrouble,
            hasCastledBefore: didUserCastleByPly(parsedMoves, g.userColor, move.ply),
            heuristicWeight: weight,
          });
          gameCandidateAdded++;
        }
      }
    }

    if (idx % 12 === 0 || idx === games.length - 1) {
      onProgress?.(idx + 1, `${g.openingName} (${g.eco})`);
      await yieldToMainThread();
    }
  }

  const totalGamesAnalyzed = games.length;
  const winRatePct =
    totalGamesAnalyzed > 0 ? Math.round((wins / totalGamesAnalyzed) * 100) : 0;
  const avgGameLengthMoves =
    totalGamesAnalyzed > 0 ? Math.round(totalFullMoves / totalGamesAnalyzed) : 0;

  return {
    totalGamesAnalyzed,
    overallRecord: { wins, draws, losses, winRatePct },
    avgGameLengthMoves,
    earlyLossesBeforeMove15,
    timeTroubleBlunders: timeTroubleFlags,
    openingBuckets,
    candidateTasks,
    patternStats,
    worstGamesMap,
  };
}

function classifyMistakeFromPosition(params: {
  phase: "opening" | "middlegame" | "endgame";
  fenBefore: string;
  moveSan: string;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  isTimeTrouble: boolean;
  hasCastledBefore: boolean;
  moveNumber: number;
}): CoachMistakePatternKey {
  const {
    phase,
    fenBefore,
    moveSan,
    bestMoveUci,
    bestMoveSan,
    isTimeTrouble,
    hasCastledBefore,
    moveNumber,
  } = params;

  if (isTimeTrouble) return "time_trouble";

  const motifs = extractTacticalMotifs({
    fenBefore,
    moveSan,
    bestMoveUci,
    bestMoveSan,
    language: "en",
  });

  if (motifs.newlyLeftHanging.length > 0 || motifs.hangingFriendlySquares.length > 0) {
    return "hanging_pieces";
  }
  if (
    motifs.lostCastlingRights ||
    motifs.kingZonePressureDelta >= 2 ||
    (!hasCastledBefore && moveNumber >= 12 && phase !== "endgame")
  ) {
    return "king_safety";
  }
  if (phase === "endgame") {
    return "endgame_conversion";
  }
  if (phase === "opening") {
    return "opening_collapse";
  }
  return "tactical_oversight";
}

function accuracyFromAvgCpLoss(avgCpLoss: number | null): number | null {
  if (avgCpLoss === null || !Number.isFinite(avgCpLoss)) {
    return null;
  }
  // Calibration similar to Lichess/Chess.com ACPL->accuracy curve
  const raw = 100 * Math.exp(-0.0038 * Math.max(0, avgCpLoss));
  return Math.max(25, Math.min(98, Math.round(raw)));
}

export function finalizeCoachProfile(params: {
  sourcePlatform: "lichess" | "chesscom" | "both";
  lichessUsername: string | null;
  chessComUsername: string | null;
  targetGamesCount: number;
  scan: StatisticalScanSummary;
  phaseLosses: {
    opening: number[];
    middlegame: number[];
    endgame: number[];
  };
}): CoachPlayerProfile {
  const {
    sourcePlatform,
    lichessUsername,
    chessComUsername,
    targetGamesCount,
    scan,
    phaseLosses,
  } = params;

  const avgOf = (arr: number[]): number | null =>
    arr.length > 0
      ? Math.round(arr.reduce((sum, v) => sum + v, 0) / arr.length)
      : null;

  const openingPenalty = scan.earlyLossesBeforeMove15 * 2;
  const rawOpeningAcc = accuracyFromAvgCpLoss(avgOf(phaseLosses.opening));

  const phaseAccuracy = {
    opening:
      rawOpeningAcc !== null
        ? Math.max(25, rawOpeningAcc - Math.min(12, openingPenalty))
        : null,
    middlegame: accuracyFromAvgCpLoss(avgOf(phaseLosses.middlegame)),
    endgame: accuracyFromAvgCpLoss(avgOf(phaseLosses.endgame)),
  };

  // Build Weakest Openings (top 5: prioritize openings with >= 2 games if available)
  const allOpenings: CoachOpeningStat[] = Array.from(
    scan.openingBuckets.values()
  ).map((b) => {
    const winRatePct =
      b.gamesCount > 0 ? Math.round((b.wins / b.gamesCount) * 100) : 0;
    const avgEvalAfter12Cp =
      b.move12Cps.length > 0
        ? Math.round(
            b.move12Cps.reduce((s, v) => s + v, 0) / b.move12Cps.length
          )
        : null;
    return {
      eco: b.eco,
      openingName: b.openingName,
      color: b.color,
      gamesCount: b.gamesCount,
      wins: b.wins,
      draws: b.draws,
      losses: b.losses,
      winRatePct,
      avgEvalAfter12Cp,
      earlyLossesCount: b.earlyLossesCount,
    };
  });

  const recurrentOpenings = allOpenings.filter((o) => o.gamesCount >= 2);
  const openingPool = recurrentOpenings.length >= 3 ? recurrentOpenings : allOpenings;

  const weakestOpenings = openingPool
    .slice()
    .sort((a, b) => {
      // Score lower is weaker
      const scoreA =
        a.winRatePct +
        (a.avgEvalAfter12Cp !== null ? Math.max(-300, Math.min(300, a.avgEvalAfter12Cp)) / 12 : 0) -
        a.earlyLossesCount * 15 -
        a.losses * 4;
      const scoreB =
        b.winRatePct +
        (b.avgEvalAfter12Cp !== null ? Math.max(-300, Math.min(300, b.avgEvalAfter12Cp)) / 12 : 0) -
        b.earlyLossesCount * 15 -
        b.losses * 4;
      return scoreA - scoreB;
    })
    .slice(0, 5);

  const topMistakePatterns: CoachMistakePattern[] = Array.from(
    scan.patternStats.entries()
  )
    .map(([patternKey, stat]) => ({
      patternKey,
      count: stat.count,
      avgCpLoss: Math.round(stat.totalCpLoss / Math.max(1, stat.count)),
      sampleMoves: stat.sampleMoves.slice(0, 4),
    }))
    .sort((a, b) => b.count * Math.max(40, b.avgCpLoss) - a.count * Math.max(40, a.avgCpLoss))
    .slice(0, 5);

  const worstSampleGames = Array.from(scan.worstGamesMap.values())
    .sort((a, b) => b.worstCpLoss - a.worstCpLoss)
    .slice(0, 10);

  return {
    id: "latest",
    sourcePlatform,
    lichessUsername,
    chessComUsername,
    targetGamesCount,
    totalGamesAnalyzed: scan.totalGamesAnalyzed,
    overallRecord: scan.overallRecord,
    avgGameLengthMoves: scan.avgGameLengthMoves,
    earlyLossesBeforeMove15: scan.earlyLossesBeforeMove15,
    timeTroubleBlunders: scan.timeTroubleBlunders,
    phaseAccuracy,
    weakestOpenings,
    topMistakePatterns,
    worstSampleGames,
    analyzedAt: new Date().toISOString(),
  };
}

export async function runBulkGameProfiling(params: {
  lichessUsername: string | null;
  chessComUsername: string | null;
  targetGamesCount: number;
  engine?: StockfishWorkerEngine;
  signal?: AbortSignal;
  pauseController?: BulkPauseController;
  onProgress?: (progress: BulkProfilingProgress) => void;
}): Promise<CoachPlayerProfile> {
  const {
    lichessUsername,
    chessComUsername,
    targetGamesCount,
    signal,
    pauseController,
    onProgress,
  } = params;

  const cleanLi = sanitizeExternalUsername(lichessUsername);
  const cleanCc = sanitizeExternalUsername(chessComUsername);

  if (!cleanLi && !cleanCc) {
    throw new Error("NO_LINKED_ACCOUNTS");
  }

  const clampedTarget = Math.max(100, Math.min(500, Math.round(targetGamesCount)));
  const sourcePlatform: "lichess" | "chesscom" | "both" =
    cleanLi && cleanCc ? "both" : cleanLi ? "lichess" : "chesscom";

  let fetchedLiCount = 0;
  let fetchedCcCount = 0;

  const reportFetchProgress = (label: string) => {
    onProgress?.({
      stage: "fetching",
      fetchedCount: Math.min(clampedTarget, fetchedLiCount + fetchedCcCount),
      targetCount: clampedTarget,
      scannedCount: 0,
      evaluatedCount: 0,
      totalToEvaluate: 0,
      currentLabel: label,
    });
  };

  reportFetchProgress(cleanLi || cleanCc || "");

  const perPlatformLimit =
    cleanLi && cleanCc ? Math.ceil(clampedTarget / 2) : clampedTarget;

  const fetchPromises: Array<Promise<ExternalLinkedGame[]>> = [];
  if (cleanLi) {
    fetchPromises.push(
      fetchLichessUserGames(cleanLi, perPlatformLimit, {
        signal,
        onProgress: (count) => {
          fetchedLiCount = count;
          reportFetchProgress(`Lichess: ${cleanLi}`);
        },
      })
    );
  }
  if (cleanCc) {
    fetchPromises.push(
      fetchChessComLinkedGames(cleanCc, perPlatformLimit, {
        signal,
        onProgress: (count) => {
          fetchedCcCount = count;
          reportFetchProgress(`Chess.com: ${cleanCc}`);
        },
      })
    );
  }

  const batches = await Promise.allSettled(fetchPromises);
  const combinedGames: ExternalLinkedGame[] = [];
  let firstError: Error | null = null;

  for (const res of batches) {
    if (res.status === "fulfilled") {
      combinedGames.push(...res.value);
    } else if (!firstError) {
      firstError =
        res.reason instanceof Error
          ? res.reason
          : new Error(String(res.reason || "FETCH_ERROR"));
    }
  }

  if (combinedGames.length === 0) {
    throw firstError ?? new Error("NO_GAMES_FOUND");
  }

  // Sort newest first & cap to target count
  const games = combinedGames
    .sort((a, b) => (b.playedAt || "").localeCompare(a.playedAt || ""))
    .slice(0, clampedTarget);

  if (pauseController) await pauseController.waitIfPaused();

  onProgress?.({
    stage: "scanning",
    fetchedCount: games.length,
    targetCount: clampedTarget,
    scannedCount: 0,
    evaluatedCount: 0,
    totalToEvaluate: 0,
    currentLabel: "",
  });

  const scan = await scanBulkGamesStatistically(
    games,
    (scanned, label) => {
      onProgress?.({
        stage: "scanning",
        fetchedCount: games.length,
        targetCount: clampedTarget,
        scannedCount: scanned,
        evaluatedCount: 0,
        totalToEvaluate: 0,
        currentLabel: label,
      });
    },
    signal
  );

  // Select top priority positions for Stage 2 Stockfish profiling
  const move12Tasks = scan.candidateTasks
    .filter((t) => t.kind === "move12_check")
    .sort((a, b) => b.heuristicWeight - a.heuristicWeight)
    .slice(0, 24);

  const blunderTasks = scan.candidateTasks
    .filter((t) => t.kind === "blunder_candidate")
    .sort((a, b) => b.heuristicWeight - a.heuristicWeight)
    .slice(0, 28);

  const stage2Tasks = [...move12Tasks, ...blunderTasks];
  const totalEvalBudget = stage2Tasks.length + 12; // approx depth 10 + depth 16 deepening

  const phaseLosses = {
    opening: [] as number[],
    middlegame: [] as number[],
    endgame: [] as number[],
  };

  let ownedEngine = false;
  const engine = params.engine ?? (() => {
    ownedEngine = true;
    return new StockfishWorkerEngine();
  })();

  try {
    await engine.init();

    const confirmedBlunders: Array<{
      task: CandidateEvalTask;
      cpLoss: number;
      winDrop: number;
      bestMoveUci: string | null;
      bestMoveSan: string | null;
    }> = [];

    let completedEvals = 0;

    for (const task of stage2Tasks) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      if (pauseController) {
        await pauseController.waitIfPaused();
      }

      const targetFen =
        task.kind === "move12_check"
          ? task.move?.fenAfter
          : task.move?.fenBefore;
      if (!targetFen) continue;

      onProgress?.({
        stage: "evaluating",
        fetchedCount: games.length,
        targetCount: clampedTarget,
        scannedCount: games.length,
        evaluatedCount: completedEvals,
        totalToEvaluate: totalEvalBudget,
        currentLabel: `${task.game.openingName} (#${Math.ceil(task.ply / 2)})`,
      });

      if (task.kind === "move12_check") {
        const res = await engine.evaluatePosition(
          targetFen,
          10,
          1,
          4500,
          signal
        );
        const userCp = scoreToUserCp(res.evalScore, task.game.userColor);
        const bucket = scan.openingBuckets.get(task.openingKey);
        if (bucket) {
          bucket.move12Cps.push(userCp);
        }
        // Estimate opening cp loss relative to equality when significantly worse
        if (userCp < 0) {
          phaseLosses.opening.push(Math.min(350, Math.abs(userCp)));
        } else {
          phaseLosses.opening.push(15);
        }
        completedEvals++;
      } else if (task.move) {
        const beforeRes = await engine.evaluatePosition(
          task.move.fenBefore,
          10,
          1,
          4500,
          signal
        );
        const afterRes = await engine.evaluatePosition(
          task.move.fenAfter,
          10,
          1,
          4500,
          signal
        );

        const cpBefore = scoreToUserCp(beforeRes.evalScore, task.game.userColor);
        const cpAfter = scoreToUserCp(afterRes.evalScore, task.game.userColor);
        const cpLoss = Math.max(0, cpBefore - cpAfter);

        const winBefore = scoreToUserWinProb(
          beforeRes.evalScore,
          task.game.userColor
        );
        const winAfter = scoreToUserWinProb(
          afterRes.evalScore,
          task.game.userColor
        );
        const winDrop = Math.max(0, winBefore - winAfter);

        phaseLosses[task.phase].push(Math.min(600, cpLoss));

        const isProtectedKing = isCheckEvasionOrProphylacticKingMove(
          task.move.fenBefore,
          task.move.san
        );
        const qualifiesForConfirm = isProtectedKing
          ? cpLoss >= 150
          : cpLoss >= 95 || winDrop >= 11;

        if (qualifiesForConfirm) {
          confirmedBlunders.push({
            task,
            cpLoss,
            winDrop,
            bestMoveUci: beforeRes.bestMoveUci,
            bestMoveSan: beforeRes.bestMoveSan,
          });
        }
        completedEvals++;
      }

      await yieldToMainThread();
    }

    // Stage 2B: Deepen (depth 16) top recurring blunder positions (max 12)
    const topBlundersToDeepen = confirmedBlunders
      .sort((a, b) => b.cpLoss - a.cpLoss)
      .slice(0, 12);

    const stockfishEvaluatedGameIds = new Set<string>();
    for (const task of blunderTasks) {
      stockfishEvaluatedGameIds.add(task.game.id);
    }
    for (const evaluatedId of Array.from(stockfishEvaluatedGameIds)) {
      const prelim = scan.worstGamesMap.get(evaluatedId);
      if (prelim && prelim.reasonTag === "opening_collapse" && prelim.worstCpLoss < 100) {
        scan.worstGamesMap.delete(evaluatedId);
      }
    }

    for (const item of topBlundersToDeepen) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      if (pauseController) {
        await pauseController.waitIfPaused();
      }
      const move = item.task.move;
      if (!move) continue;

      onProgress?.({
        stage: "deepening",
        fetchedCount: games.length,
        targetCount: clampedTarget,
        scannedCount: games.length,
        evaluatedCount: completedEvals,
        totalToEvaluate: stage2Tasks.length + topBlundersToDeepen.length,
        currentLabel: `${item.task.game.openingName} (${move.moveNumber}.${move.san})`,
      });

      const deepBefore = await engine.evaluatePosition(
        move.fenBefore,
        16,
        2,
        6500,
        signal
      );
      const deepAfter = await engine.evaluatePosition(
        move.fenAfter,
        16,
        1,
        5500,
        signal
      );

      const cpBefore = scoreToUserCp(
        deepBefore.evalScore,
        item.task.game.userColor
      );
      const cpAfter = scoreToUserCp(
        deepAfter.evalScore,
        item.task.game.userColor
      );
      const deepCpLoss = Math.max(0, cpBefore - cpAfter);

      const isProtectedKing = isCheckEvasionOrProphylacticKingMove(
        move.fenBefore,
        move.san
      );
      const deepThresholdCp = isProtectedKing ? 150 : 85;

      const patternKey = classifyMistakeFromPosition({
        phase: item.task.phase,
        fenBefore: move.fenBefore,
        moveSan: move.san,
        bestMoveUci: deepBefore.bestMoveUci,
        bestMoveSan: deepBefore.bestMoveSan,
        isTimeTrouble: item.task.isTimeTrouble,
        hasCastledBefore: item.task.hasCastledBefore,
        moveNumber: move.moveNumber,
      });

      const moveNotation = `${move.moveNumber}${move.color === "w" ? "." : "..."}${move.san}`;
      if (deepCpLoss >= deepThresholdCp) {
        recordPatternHit(scan.patternStats, patternKey, deepCpLoss, moveNotation);
        const existingWorst = scan.worstGamesMap.get(item.task.game.id);
        if (!existingWorst || deepCpLoss > existingWorst.worstCpLoss) {
          scan.worstGamesMap.set(item.task.game.id, {
            id: item.task.game.id,
            platform: item.task.game.platform,
            url: item.task.game.url,
            pgn: item.task.game.pgn,
            openingName: item.task.game.openingName,
            eco: item.task.game.eco,
            userColor: item.task.game.userColor,
            userOutcome: item.task.game.userOutcome,
            playedAt: item.task.game.playedAt,
            worstBlunderMove: moveNotation,
            worstBlunderPly: move.ply,
            worstCpLoss: Math.round(deepCpLoss),
            reasonTag: patternKey,
          });
        }
      }

      completedEvals++;
      await yieldToMainThread();
    }

    onProgress?.({
      stage: "finalizing",
      fetchedCount: games.length,
      targetCount: clampedTarget,
      scannedCount: games.length,
      evaluatedCount: totalEvalBudget,
      totalToEvaluate: totalEvalBudget,
      currentLabel: "",
    });

    return finalizeCoachProfile({
      sourcePlatform,
      lichessUsername: cleanLi,
      chessComUsername: cleanCc,
      targetGamesCount: clampedTarget,
      scan,
      phaseLosses,
    });
  } finally {
    if (ownedEngine) {
      engine.terminate();
    }
  }
}

export function loadLocalCoachProfile(): CoachPlayerProfile | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(COACH_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoachPlayerProfile;
    if (!parsed || parsed.id !== "latest") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalCoachProfile(profile: CoachPlayerProfile): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(COACH_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalCoachChat(): CoachChatSession {
  if (typeof localStorage === "undefined") {
    return { id: "default", messages: [], updatedAt: new Date().toISOString() };
  }
  try {
    const raw = localStorage.getItem(COACH_CHAT_STORAGE_KEY);
    if (!raw) {
      return { id: "default", messages: [], updatedAt: new Date().toISOString() };
    }
    const parsed = JSON.parse(raw) as CoachChatSession;
    if (!parsed || !Array.isArray(parsed.messages)) {
      return { id: "default", messages: [], updatedAt: new Date().toISOString() };
    }
    return {
      id: "default",
      messages: dedupeConsecutiveUserMessages(parsed.messages).slice(-80),
      ...(parsed.checklistStates && typeof parsed.checklistStates === "object"
        ? { checklistStates: parsed.checklistStates }
        : {}),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { id: "default", messages: [], updatedAt: new Date().toISOString() };
  }
}

export function saveLocalCoachChat(session: CoachChatSession): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(
      COACH_CHAT_STORAGE_KEY,
      JSON.stringify({
        ...session,
        messages: dedupeConsecutiveUserMessages(session.messages).slice(-80),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function createNewCoachThread(
  personaId?: CoachPersonaId
): CoachChatSession {
  const now = new Date().toISOString();
  return {
    id: `chat_${nanoid(10)}`,
    ...(personaId ? { personaId } : {}),
    createdAt: now,
    messages: [],
    updatedAt: now,
  };
}

function normalizeLocalCoachThread(raw: CoachChatSession): CoachChatSession {
  const now = new Date().toISOString();
  const safeId = sanitizeCoachThreadId(raw.id);
  return {
    id: safeId,
    ...(typeof raw.title === "string" && raw.title.trim()
      ? { title: raw.title.trim().slice(0, 100) }
      : {}),
    ...(typeof raw.personaId === "string" && raw.personaId.trim()
      ? { personaId: raw.personaId.trim().slice(0, 40) as CoachPersonaId }
      : {}),
    ...(typeof raw.createdAt === "string" && raw.createdAt.trim()
      ? { createdAt: raw.createdAt.trim().slice(0, 64) }
      : {}),
    messages: dedupeConsecutiveUserMessages(raw.messages || []).slice(-80),
    ...(raw.checklistStates && typeof raw.checklistStates === "object"
      ? { checklistStates: raw.checklistStates }
      : {}),
    updatedAt: raw.updatedAt || now,
  };
}

export function loadLocalCoachThreads(): CoachChatSession[] {
  if (typeof localStorage === "undefined") {
    return [createNewCoachThread()];
  }
  try {
    const raw = localStorage.getItem(COACH_THREADS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed
          .filter(
            (item): item is CoachChatSession =>
              Boolean(item && typeof item === "object" && Array.isArray((item as CoachChatSession).messages))
          )
          .slice(0, 40)
          .map(normalizeLocalCoachThread);
        if (cleaned.length > 0) {
          cleaned.sort((a, b) =>
            (b.updatedAt || "").localeCompare(a.updatedAt || "")
          );
          return cleaned;
        }
      }
    }

    // Migrate legacy single-thread chat if non-empty
    const legacy = loadLocalCoachChat();
    if (legacy.messages.length > 0) {
      const migrated = normalizeLocalCoachThread(legacy);
      saveLocalCoachThreads([migrated]);
      return [migrated];
    }
  } catch {
    // ignore storage errors
  }
  return [createNewCoachThread()];
}

export function saveLocalCoachThreads(threads: CoachChatSession[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    const cleaned = threads
      .slice(0, 40)
      .map(normalizeLocalCoachThread)
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    localStorage.setItem(COACH_THREADS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveCoachThreadId(threads: CoachChatSession[]): string {
  const fallback = threads[0]?.id ?? "default";
  if (typeof localStorage === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(COACH_ACTIVE_THREAD_STORAGE_KEY);
    if (raw && threads.some((t) => t.id === raw)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function saveActiveCoachThreadId(threadId: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(COACH_ACTIVE_THREAD_STORAGE_KEY, threadId);
  } catch {
    // ignore storage errors
  }
}

export function mergeLocalAndCloudCoachThreads(
  cloudThreads: CoachChatSession[],
  localThreads: CoachChatSession[]
): {
  merged: CoachChatSession[];
  unsyncedLocal: CoachChatSession[];
} {
  const byId = new Map<string, CoachChatSession>();
  const cloudMap = new Map<string, CoachChatSession>();
  for (const t of cloudThreads) {
    const clean = normalizeLocalCoachThread(t);
    cloudMap.set(clean.id, clean);
    byId.set(clean.id, clean);
  }

  const unsyncedLocal: CoachChatSession[] = [];
  for (const local of localThreads) {
    const clean = normalizeLocalCoachThread(local);
    // Avoid pushing empty starter placeholder threads over cloud history
    const existingCloud = cloudMap.get(clean.id);
    if (!existingCloud) {
      if (clean.messages.length > 0) {
        byId.set(clean.id, clean);
        unsyncedLocal.push(clean);
      } else if (byId.size === 0) {
        byId.set(clean.id, clean);
      }
      continue;
    }

    const localNewer =
      clean.messages.length > existingCloud.messages.length ||
      (clean.messages.length === existingCloud.messages.length &&
        (clean.updatedAt || "") > (existingCloud.updatedAt || ""));
    if (localNewer) {
      const reconciled: CoachChatSession = existingCloud.createdAt
        ? { ...clean, createdAt: existingCloud.createdAt }
        : clean;
      byId.set(reconciled.id, reconciled);
      unsyncedLocal.push(reconciled);
    }
  }

  const merged = Array.from(byId.values())
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .slice(0, 40);

  return {
    merged: merged.length > 0 ? merged : [createNewCoachThread()],
    unsyncedLocal,
  };
}
