import { Chess } from "chess.js";
import type {
  ExplorerMove,
  ExternalLinkedGame,
  RepertoireCourseOverrides,
  RepertoireOverrideEntry,
} from "@shared/chess";
import { fetchExplorerMoves } from "./explorerApi";
import { getLocalBookNextMoves } from "./openingBook";
import {
  estimatePositionEvalPawns,
  type OpeningCourseLine,
} from "./openingCourses";

export const REPERTOIRE_OVERRIDES_STORAGE_KEY = "mirqab_repertoire_overrides_v1";
export const MAX_REPERTOIRE_OVERRIDES_PER_COURSE = 100;
export const GOOD_ALTERNATIVE_EVAL_DROP_MAX = 0.6;
export const EXPLORER_BLUNDER_GUARD_DROP = 1.2;

/**
 * Produces a Firestore-safe, transposition-friendly position key
 * (board placement + side to move + castling rights + en-passant).
 * Replaces `/` with `_` and spaces with `__` so only `[a-zA-Z0-9_-]` appear.
 */
export function normalizeRepertoireFenKey(fen: string): string {
  const parts = (fen || "").trim().split(/\s+/);
  if (parts.length < 2) {
    return "invalid";
  }
  const board = parts[0].replace(/\//g, "_");
  const turn = parts[1] === "b" ? "b" : "w";
  const castling = (parts[2] || "-").replace(/[^KQkq-]/g, "") || "-";
  const ep = (parts[3] || "-").replace(/[^a-h36-]/g, "") || "-";
  return `${board}__${turn}__${castling}__${ep}`
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
}

export function sanitizeRepertoireOverrideEntry(
  raw: Partial<RepertoireOverrideEntry> | null | undefined,
  fallbackFenKey?: string
): RepertoireOverrideEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const fenKey = String(raw.fenKey || fallbackFenKey || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
  const moveSan = String(raw.moveSan || "").trim().slice(0, 24);
  const moveUci = String(raw.moveUci || "").trim().slice(0, 10);
  if (!fenKey || !moveSan) return null;

  const clampEval = (val: unknown): number => {
    const n = typeof val === "number" && Number.isFinite(val) ? val : 0;
    return Math.round(Math.max(-20, Math.min(20, n)) * 100) / 100;
  };

  return {
    fenKey,
    moveSan,
    moveUci,
    userEvalPawns: clampEval(raw.userEvalPawns),
    engineEvalPawns: clampEval(raw.engineEvalPawns),
    updatedAt: String(raw.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

export function sanitizeRepertoireCourseOverrides(
  raw: Partial<RepertoireCourseOverrides> | null | undefined,
  fallbackCourseId: string
): RepertoireCourseOverrides {
  const safeCourseId = /^[a-zA-Z0-9_-]{1,128}$/.test(
    raw?.courseId || fallbackCourseId
  )
    ? String(raw?.courseId || fallbackCourseId)
    : "custom_course";

  const entries: RepertoireOverrideEntry[] = [];
  for (const [k, v] of Object.entries(raw?.overrides || {})) {
    const clean = sanitizeRepertoireOverrideEntry(v, k);
    if (clean) entries.push(clean);
  }

  // Keep the most recent MAX_REPERTOIRE_OVERRIDES_PER_COURSE entries
  entries.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  const bounded: Record<string, RepertoireOverrideEntry> = {};
  for (const entry of entries.slice(0, MAX_REPERTOIRE_OVERRIDES_PER_COURSE)) {
    bounded[entry.fenKey] = entry;
  }

  const latestEntryTs = entries[0]?.updatedAt || "";
  const docTs = String(raw?.updatedAt || latestEntryTs || new Date().toISOString()).slice(
    0,
    64
  );

  return {
    courseId: safeCourseId,
    overrides: bounded,
    updatedAt: docTs,
  };
}

export function loadLocalRepertoireOverrides(): Record<
  string,
  RepertoireCourseOverrides
> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(REPERTOIRE_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<
      string,
      Partial<RepertoireCourseOverrides>
    >;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, RepertoireCourseOverrides> = {};
    for (const [courseId, doc] of Object.entries(parsed)) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(courseId)) continue;
      const clean = sanitizeRepertoireCourseOverrides(doc, courseId);
      if (Object.keys(clean.overrides).length > 0) {
        out[courseId] = clean;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalRepertoireOverrides(
  map: Record<string, RepertoireCourseOverrides>
): void {
  if (typeof localStorage === "undefined") return;
  try {
    const cleanMap: Record<string, RepertoireCourseOverrides> = {};
    for (const [courseId, doc] of Object.entries(map || {})) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(courseId)) continue;
      const clean = sanitizeRepertoireCourseOverrides(doc, courseId);
      if (Object.keys(clean.overrides).length > 0) {
        cleanMap[courseId] = clean;
      }
    }
    localStorage.setItem(
      REPERTOIRE_OVERRIDES_STORAGE_KEY,
      JSON.stringify(cleanMap)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function mergeRepertoireOverridesMaps(
  cloudMap: Record<string, RepertoireCourseOverrides>,
  localMap: Record<string, RepertoireCourseOverrides>
): {
  merged: Record<string, RepertoireCourseOverrides>;
  unsyncedLocal: RepertoireCourseOverrides[];
} {
  const merged: Record<string, RepertoireCourseOverrides> = {};
  const unsyncedLocal: RepertoireCourseOverrides[] = [];

  const allCourseIds = new Set([
    ...Object.keys(cloudMap || {}),
    ...Object.keys(localMap || {}),
  ]);

  for (const courseId of Array.from(allCourseIds)) {
    const c = cloudMap[courseId];
    const l = localMap[courseId];
    if (c && !l) {
      merged[courseId] = sanitizeRepertoireCourseOverrides(c, courseId);
    } else if (l && !c) {
      const clean = sanitizeRepertoireCourseOverrides(l, courseId);
      if (Object.keys(clean.overrides).length > 0) {
        merged[courseId] = clean;
        unsyncedLocal.push(clean);
      }
    } else if (c && l) {
      const combinedOverrides: Record<string, RepertoireOverrideEntry> = {};
      let localHadNewer = false;

      const allKeys = new Set([
        ...Object.keys(c.overrides || {}),
        ...Object.keys(l.overrides || {}),
      ]);

      for (const fenKey of Array.from(allKeys)) {
        const ce = sanitizeRepertoireOverrideEntry(c.overrides?.[fenKey], fenKey);
        const le = sanitizeRepertoireOverrideEntry(l.overrides?.[fenKey], fenKey);
        if (ce && !le) {
          combinedOverrides[fenKey] = ce;
        } else if (le && !ce) {
          combinedOverrides[fenKey] = le;
          localHadNewer = true;
        } else if (ce && le) {
          if ((le.updatedAt || "") > (ce.updatedAt || "")) {
            combinedOverrides[fenKey] = le;
            localHadNewer = true;
          } else {
            combinedOverrides[fenKey] = ce;
          }
        }
      }

      const maxTs =
        (l.updatedAt || "") > (c.updatedAt || "") ? l.updatedAt : c.updatedAt;
      const cleanCombined = sanitizeRepertoireCourseOverrides(
        {
          courseId,
          overrides: combinedOverrides,
          updatedAt: maxTs || new Date().toISOString(),
        },
        courseId
      );

      if (Object.keys(cleanCombined.overrides).length > 0) {
        merged[courseId] = cleanCombined;
        if (localHadNewer) {
          unsyncedLocal.push(cleanCombined);
        }
      }
    }
  }

  return { merged, unsyncedLocal };
}

export function upsertCourseRepertoireOverride(
  prevMap: Record<string, RepertoireCourseOverrides>,
  courseId: string,
  entry: RepertoireOverrideEntry
): {
  nextMap: Record<string, RepertoireCourseOverrides>;
  updatedCourse: RepertoireCourseOverrides;
} {
  const existing = prevMap[courseId];
  const nowIso = entry.updatedAt || new Date().toISOString();
  const cleanEntry =
    sanitizeRepertoireOverrideEntry({ ...entry, updatedAt: nowIso }) ?? entry;

  const updatedCourse = sanitizeRepertoireCourseOverrides(
    {
      courseId,
      overrides: {
        ...(existing?.overrides || {}),
        [cleanEntry.fenKey]: cleanEntry,
      },
      updatedAt: nowIso,
    },
    courseId
  );

  return {
    nextMap: {
      ...prevMap,
      [courseId]: updatedCourse,
    },
    updatedCourse,
  };
}

export function removeCourseRepertoireOverrides(
  prevMap: Record<string, RepertoireCourseOverrides>,
  courseId: string,
  fenKeys: string[]
): {
  nextMap: Record<string, RepertoireCourseOverrides>;
  updatedCourse: RepertoireCourseOverrides | null;
} {
  const existing = prevMap[courseId];
  if (!existing || fenKeys.length === 0) {
    return { nextMap: prevMap, updatedCourse: existing ?? null };
  }
  const keySet = new Set(fenKeys);
  const remaining: Record<string, RepertoireOverrideEntry> = {};
  for (const [k, v] of Object.entries(existing.overrides || {})) {
    if (!keySet.has(k)) {
      remaining[k] = v;
    }
  }
  const nextMap = { ...prevMap };
  if (Object.keys(remaining).length === 0) {
    delete nextMap[courseId];
    return { nextMap, updatedCourse: null };
  }
  const updatedCourse = sanitizeRepertoireCourseOverrides(
    {
      courseId,
      overrides: remaining,
      updatedAt: new Date().toISOString(),
    },
    courseId
  );
  nextMap[courseId] = updatedCourse;
  return { nextMap, updatedCourse };
}

export type DrillMoveTier = "exact" | "alternative" | "mistake";

export interface DrillMoveEvaluationResult {
  tier: DrillMoveTier;
  evalDropPawns: number;
  userEvalPawns: number;
  engineEvalPawns: number;
  isPopularInExplorer: boolean;
  linkedGameCount: number;
  playedSan: string;
  playedUci: string;
  playedArrow: { from: string; to: string };
  bestSan: string;
  bestUci: string;
  bestArrow: { from: string; to: string };
  fenBefore: string;
  fenAfterPlayed: string;
  fenAfterBest: string;
}

const localBookCache = new Map<string, ExplorerMove[]>();

function getCachedLocalBookMoves(fenBefore: string): ExplorerMove[] {
  const key = normalizeRepertoireFenKey(fenBefore);
  const hit = localBookCache.get(key);
  if (hit) return hit;
  const res = getLocalBookNextMoves(fenBefore);
  if (localBookCache.size >= 200) {
    const oldest = localBookCache.keys().next().value;
    if (oldest) localBookCache.delete(oldest);
  }
  localBookCache.set(key, res.moves);
  return res.moves;
}

/**
 * Evaluates a position after a move from White's perspective, looking at
 * opponent forcing captures/checks/promotions (with a 1-ply recapture on the
 * destination square) so hanging a piece or queen is caught immediately.
 */
function evaluateTacticalAfterMoveWhite(fenAfterMove: string): number {
  const staticWhite = estimatePositionEvalPawns(fenAfterMove);
  try {
    const chess = new Chess(fenAfterMove);
    if (chess.isCheckmate()) {
      return chess.turn() === "w" ? -10 : 10;
    }
    if (chess.isDraw()) return 0;

    const oppTurn = chess.turn();
    const oppSign = oppTurn === "w" ? 1 : -1;
    const moves = chess.moves({ verbose: true });
    const forcing = moves.filter(
      (m) => m.isCapture() || m.isPromotion() || m.san.includes("+") || m.san.includes("#")
    );
    if (forcing.length === 0) return staticWhite;

    let worstWhiteForMover = staticWhite;
    for (const fm of forcing.slice(0, 14)) {
      const c1 = new Chess(fenAfterMove);
      const played1 = c1.move(fm);
      if (!played1) continue;
      if (c1.isCheckmate()) {
        return oppTurn === "w" ? 10 : -10;
      }

      // 1-ply recapture check on the destination square so trades don't look like blunders
      let lineEvalWhite = estimatePositionEvalPawns(c1.fen());
      const recaptures = c1
        .moves({ verbose: true })
        .filter((rm) => rm.to === fm.to || rm.san.includes("#"));
      if (recaptures.length > 0) {
        let bestRecapWhite = lineEvalWhite;
        for (const rm of recaptures.slice(0, 6)) {
          const c2 = new Chess(c1.fen());
          if (!c2.move(rm)) continue;
          const ev2 = c2.isCheckmate()
            ? oppTurn === "w"
              ? -10
              : 10
            : estimatePositionEvalPawns(c2.fen());
          if (oppTurn === "w") {
            if (ev2 < bestRecapWhite) bestRecapWhite = ev2;
          } else {
            if (ev2 > bestRecapWhite) bestRecapWhite = ev2;
          }
        }
        lineEvalWhite = bestRecapWhite;
      }

      if (oppSign === 1) {
        if (lineEvalWhite > worstWhiteForMover) worstWhiteForMover = lineEvalWhite;
      } else {
        if (lineEvalWhite < worstWhiteForMover) worstWhiteForMover = lineEvalWhite;
      }
    }

    return Math.round(worstWhiteForMover * 100) / 100;
  } catch {
    return staticWhite;
  }
}

export function evaluateDrillMoveTier(params: {
  fenBefore: string;
  playedSan: string;
  expectedSan: string;
  explorerMoves?: ExplorerMove[] | null;
  linkedGameAltCounts?: Record<string, number> | null;
}): DrillMoveEvaluationResult | null {
  const { fenBefore, playedSan, expectedSan, explorerMoves, linkedGameAltCounts } =
    params;

  let moverColor: "w" | "b";
  let fenAfterPlayed: string;
  let fenAfterBest = fenBefore;
  let playedArrow: { from: string; to: string };
  let playedUci = "";
  let actualPlayedSan = playedSan;
  let bestArrow = { from: "a1", to: "a1" };
  let bestUci = "";
  let actualBestSan = expectedSan;

  try {
    const cPlayed = new Chess(fenBefore);
    moverColor = cPlayed.turn();
    const mv = cPlayed.move(playedSan);
    if (!mv) return null;
    actualPlayedSan = mv.san;
    playedUci = `${mv.from}${mv.to}${mv.promotion || ""}`;
    playedArrow = { from: mv.from, to: mv.to };
    fenAfterPlayed = cPlayed.fen();
  } catch {
    return null;
  }

  try {
    const cBest = new Chess(fenBefore);
    const mv = cBest.move(expectedSan);
    if (mv) {
      actualBestSan = mv.san;
      bestUci = `${mv.from}${mv.to}${mv.promotion || ""}`;
      bestArrow = { from: mv.from, to: mv.to };
      fenAfterBest = cBest.fen();
    }
  } catch {
    // keep fallback
  }

  // Use tactical 2-ply check for drop detection so hanging pieces are flagged as mistakes
  const userTacticalEval = evaluateTacticalAfterMoveWhite(fenAfterPlayed);
  const engineTacticalEval = evaluateTacticalAfterMoveWhite(fenAfterBest);

  // Display clean static eval for quiet positions, tactical eval if a major drop occurred
  const staticUserEval = estimatePositionEvalPawns(fenAfterPlayed);
  const staticEngineEval = estimatePositionEvalPawns(fenAfterBest);
  const sign = moverColor === "w" ? 1 : -1;
  const rawDrop = (engineTacticalEval - userTacticalEval) * sign;
  const evalDropPawns = Math.max(0, Math.round(rawDrop * 100) / 100);
  const userEvalPawns =
    Math.abs(userTacticalEval - staticUserEval) > 0.75
      ? userTacticalEval
      : staticUserEval;
  const engineEvalPawns =
    Math.abs(engineTacticalEval - staticEngineEval) > 0.75
      ? engineTacticalEval
      : staticEngineEval;

  // Explorer popularity check (skip expensive local scan if clearly a tactical blunder)
  let isPopularInExplorer = false;
  if (
    actualPlayedSan !== actualBestSan &&
    evalDropPawns <= EXPLORER_BLUNDER_GUARD_DROP
  ) {
    const candidateLists: ExplorerMove[][] = [];
    if (Array.isArray(explorerMoves) && explorerMoves.length > 0) {
      candidateLists.push(explorerMoves);
    }
    if (evalDropPawns > GOOD_ALTERNATIVE_EVAL_DROP_MAX) {
      const localMoves = getCachedLocalBookMoves(fenBefore);
      if (localMoves.length > 0) candidateLists.push(localMoves);
    } else if (candidateLists.length === 0) {
      const localMoves = getCachedLocalBookMoves(fenBefore);
      if (localMoves.length > 0) candidateLists.push(localMoves);
    }

    for (const list of candidateLists) {
      const totalGames = list.reduce((sum, m) => sum + (m.totalGames || 0), 0);
      const hit = list.find(
        (m) => m.san === actualPlayedSan || m.uci === playedUci
      );
      if (hit) {
        const share = totalGames > 0 ? hit.totalGames / totalGames : 0;
        if (hit.totalGames >= 5 || share >= 0.05 || totalGames === 0) {
          isPopularInExplorer = true;
          break;
        }
      }
    }
  }

  const linkedGameCount = linkedGameAltCounts?.[actualPlayedSan] ?? 0;

  let tier: DrillMoveTier;
  if (actualPlayedSan === actualBestSan) {
    tier = "exact";
  } else if (
    evalDropPawns <= GOOD_ALTERNATIVE_EVAL_DROP_MAX ||
    (isPopularInExplorer && evalDropPawns <= EXPLORER_BLUNDER_GUARD_DROP)
  ) {
    tier = "alternative";
  } else {
    tier = "mistake";
  }

  return {
    tier,
    evalDropPawns,
    userEvalPawns,
    engineEvalPawns,
    isPopularInExplorer,
    linkedGameCount,
    playedSan: actualPlayedSan,
    playedUci,
    playedArrow,
    bestSan: actualBestSan,
    bestUci,
    bestArrow,
    fenBefore,
    fenAfterPlayed,
    fenAfterBest,
  };
}

/**
 * Indexes the user's opening moves across linked games (up to ply 16)
 * so drills can proactively suggest solid personal alternatives played >= 3 times.
 */
export function buildLinkedGameOpeningMoveCounts(
  linkedGames: ExternalLinkedGame[],
  maxGames = 120,
  maxPly = 16
): Record<string, Record<string, number>> {
  const index: Record<string, Record<string, number>> = {};
  if (!Array.isArray(linkedGames) || linkedGames.length === 0) return index;

  for (const game of linkedGames.slice(0, maxGames)) {
    if (!game?.pgn) continue;
    const userColor = game.userColor;
    try {
      const parser = new Chess();
      parser.loadPgn(game.pgn);
      const history = parser.history();
      if (history.length === 0) continue;

      const replay = new Chess();
      const limit = Math.min(maxPly, history.length);
      for (let i = 0; i < limit; i++) {
        const turn = replay.turn();
        const san = history[i];
        if (turn === userColor) {
          const fenKey = normalizeRepertoireFenKey(replay.fen());
          if (!index[fenKey]) index[fenKey] = {};
          index[fenKey][san] = (index[fenKey][san] || 0) + 1;
        }
        const played = replay.move(san);
        if (!played) break;
      }
    } catch {
      // skip malformed PGN
    }
  }

  return index;
}

export interface LinkedGameRepertoireSuggestion {
  altSan: string;
  count: number;
  evalResult: DrillMoveEvaluationResult;
}

export function findLinkedGameRepertoireSuggestion(params: {
  fenBefore: string;
  expectedSan: string;
  linkedGameCounts: Record<string, Record<string, number>>;
  minCount?: number;
  explorerMoves?: ExplorerMove[] | null;
}): LinkedGameRepertoireSuggestion | null {
  const {
    fenBefore,
    expectedSan,
    linkedGameCounts,
    minCount = 3,
    explorerMoves,
  } = params;
  const fenKey = normalizeRepertoireFenKey(fenBefore);
  const bucket = linkedGameCounts[fenKey];
  if (!bucket) return null;

  const candidates = Object.entries(bucket)
    .filter(([san, count]) => san !== expectedSan && count >= minCount)
    .sort((a, b) => b[1] - a[1]);

  for (const [altSan, count] of candidates) {
    const evalResult = evaluateDrillMoveTier({
      fenBefore,
      playedSan: altSan,
      expectedSan,
      explorerMoves,
      linkedGameAltCounts: bucket,
    });
    if (
      evalResult &&
      evalResult.tier === "alternative" &&
      evalResult.evalDropPawns <= GOOD_ALTERNATIVE_EVAL_DROP_MAX
    ) {
      return {
        altSan: evalResult.playedSan,
        count,
        evalResult,
      };
    }
  }

  return null;
}

function pickBestLegalMoveFallback(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    const legal = chess.moves();
    if (legal.length === 0) return null;
    const turn = chess.turn();
    const sign = turn === "w" ? 1 : -1;

    let bestSan = legal[0];
    let bestScore = -Infinity;
    for (const san of legal.slice(0, 32)) {
      const copy = new Chess(fen);
      if (!copy.move(san)) continue;
      const evalWhite = estimatePositionEvalPawns(copy.fen());
      const score = evalWhite * sign;
      if (score > bestScore) {
        bestScore = score;
        bestSan = san;
      }
    }
    return bestSan;
  } catch {
    return null;
  }
}

async function pickTopExplorerOrBookMove(
  fen: string,
  signal?: AbortSignal
): Promise<{ san: string; source: "masters" | "local" | "engine" } | null> {
  try {
    const res = await fetchExplorerMoves(fen, "masters", signal);
    if (res.moves.length > 0) {
      return {
        san: res.moves[0].san,
        source: res.source === "local" ? "local" : "masters",
      };
    }
  } catch {
    // fall through to local book
  }

  const local = getLocalBookNextMoves(fen);
  if (local.moves.length > 0) {
    return { san: local.moves[0].san, source: "local" };
  }

  const fallback = pickBestLegalMoveFallback(fen);
  if (fallback) {
    return { san: fallback, source: "engine" };
  }
  return null;
}

export interface DynamicContinuationResult {
  opponentReplySan: string | null;
  nextExpectedSan: string | null;
  nextOpponentReplySan?: string | null;
  source: "masters" | "local" | "engine";
}

/**
 * Dynamically extends an opening drill after the user adopts a new repertoire line.
 * Queries Lichess Masters Explorer -> local CC0 ECO book -> 1-ply positional fallback.
 */
export async function fetchDynamicContinuationStep(
  fenAfterUserMove: string,
  signal?: AbortSignal
): Promise<DynamicContinuationResult> {
  const oppChoice = await pickTopExplorerOrBookMove(fenAfterUserMove, signal);
  if (!oppChoice) {
    return {
      opponentReplySan: null,
      nextExpectedSan: null,
      source: "engine",
    };
  }

  let fenAfterOpp: string;
  try {
    const c = new Chess(fenAfterUserMove);
    const mv = c.move(oppChoice.san);
    if (!mv) {
      return { opponentReplySan: null, nextExpectedSan: null, source: "engine" };
    }
    fenAfterOpp = c.fen();
  } catch {
    return { opponentReplySan: null, nextExpectedSan: null, source: "engine" };
  }

  const playerNext = await pickTopExplorerOrBookMove(fenAfterOpp, signal);
  let nextOpponentReplySan: string | null = null;
  if (playerNext) {
    try {
      const c2 = new Chess(fenAfterOpp);
      if (c2.move(playerNext.san)) {
        const opp2 = await pickTopExplorerOrBookMove(c2.fen(), signal);
        nextOpponentReplySan = opp2?.san ?? null;
      }
    } catch {
      // ignore
    }
  }

  return {
    opponentReplySan: oppChoice.san,
    nextExpectedSan: playerNext?.san ?? null,
    nextOpponentReplySan,
    source: oppChoice.source,
  };
}

export interface LineOverrideInspection {
  isCustom: boolean;
  overriddenKeys: string[];
  overriddenCount: number;
  displayMovesSan: string[];
}

export function inspectLineRepertoireOverrides(
  line: OpeningCourseLine,
  playerColor: "w" | "b",
  courseOverrides?: RepertoireCourseOverrides | null
): LineOverrideInspection {
  const overrides = courseOverrides?.overrides;
  if (!overrides || Object.keys(overrides).length === 0) {
    return {
      isCustom: false,
      overriddenKeys: [],
      overriddenCount: 0,
      displayMovesSan: line.lineMovesSan,
    };
  }

  const overriddenKeys: string[] = [];
  const displayMovesSan: string[] = [];

  try {
    const chess = line.setupFen ? new Chess(line.setupFen) : new Chess();
    for (const san of line.lineMovesSan) {
      const turn = chess.turn();
      const fenKey = normalizeRepertoireFenKey(chess.fen());
      const custom = turn === playerColor ? overrides[fenKey] : undefined;
      if (custom && custom.moveSan !== san) {
        overriddenKeys.push(fenKey);
        displayMovesSan.push(custom.moveSan);
        // Stop replaying the old continuation after divergence, keep remaining as reference only
        break;
      }
      displayMovesSan.push(san);
      const played = chess.move(san);
      if (!played) break;
    }
  } catch {
    return {
      isCustom: false,
      overriddenKeys: [],
      overriddenCount: 0,
      displayMovesSan: line.lineMovesSan,
    };
  }

  return {
    isCustom: overriddenKeys.length > 0,
    overriddenKeys,
    overriddenCount: overriddenKeys.length,
    displayMovesSan,
  };
}
