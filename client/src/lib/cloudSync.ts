import {
  sanitizeCoachId,
} from "@shared/coachPersonas";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import type {
  ActivityLogState,
  AnalysisMode,
  AnalyzedMove,
  CoachChatMessage,
  CoachChatSession,
  CoachPlayerProfile,
  GameReviewResult,
  LearningCourseProgress,
  LearningNodeStat,
  PlayerSummary,
  PuzzleActivityState,
  PuzzleRushStats,
  RepertoireCourseOverrides,
  TacticalPuzzle,
} from "@shared/chess";
import { normalizePgnForCache } from "./analysisCache";
import { auth, db, handleFirestoreError, OperationType } from "./firebase";
import {
  mergeActivityLogs,
  sanitizeActivityLog,
} from "./progressAnalytics";
import {
  mergePuzzleRushStats,
  sanitizePuzzleRushStats,
} from "./puzzleRush";
import { sanitizePuzzleActivity } from "./puzzleSources";
import { sanitizeRepertoireCourseOverrides } from "./repertoireOverrides";
import {
  BOARD_THEMES,
  clampAnalysisDepth,
  clampBoardSizePx,
  DEFAULT_PREFERENCES,
  isValidAppLanguage,
  loadPreferences,
  PIECE_STYLES,
  sanitizeAddedOpeningIds,
  sanitizeGeminiModel,
  sanitizeLinkedUsername,
  SOUND_PACKS,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
  type UserPreferences,
} from "./preferences";

function fnvHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

export function normalizeGameDocId(pgn: string): string {
  const normalized = normalizePgnForCache(pgn);
  return `gm_${fnvHashHex(normalized)}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export interface CloudGameSummary {
  initialFen: string;
  headers: Record<string, string>;
  opening: { eco: string; nameAr: string } | null;
  white: PlayerSummary;
  black: PlayerSummary;
  estimatedElo?: { white: number; black: number };
  acpl?: { white: number; black: number };
  moves: AnalyzedMove[];
  criticalPlies: number[];
  coachVerdictAr?: string;
}

export interface CloudGameDocument {
  id: string;
  pgn: string;
  whiteName: string;
  blackName: string;
  whiteAcc: number;
  blackAcc: number;
  openingName: string;
  result: string;
  depth: number;
  analyzedAt: string;
  isFavorite: boolean;
  analysisMode: AnalysisMode;
  summary: CloudGameSummary;
}

export function serializeGameReviewForCloud(
  review: GameReviewResult
): CloudGameDocument {
  const docId = normalizeGameDocId(review.pgn);
  const clampedWhiteAcc = Math.max(
    0,
    Math.min(100, Number.isFinite(review.white.accuracy) ? review.white.accuracy : 0)
  );
  const clampedBlackAcc = Math.max(
    0,
    Math.min(100, Number.isFinite(review.black.accuracy) ? review.black.accuracy : 0)
  );
  const clampedDepth = Math.max(
    1,
    Math.min(30, Math.round(Number.isFinite(review.depth) ? review.depth : 12))
  );
  const resolvedMode: AnalysisMode =
    review.analysisMode === "deep" || clampedDepth >= 16 ? "deep" : "standard";

  const compactMoves = (review.moves || []).slice(0, 500).map((m) =>
    stripUndefined({
      ply: m.ply,
      moveNumber: m.moveNumber,
      color: m.color,
      san: m.san,
      uci: m.uci,
      from: m.from,
      to: m.to,
      fenBefore: m.fenBefore,
      fenAfter: m.fenAfter,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      bestMoveUci: m.bestMoveUci ?? null,
      bestMoveSan: m.bestMoveSan ?? null,
      bestReplyUci: m.bestReplyUci ?? null,
      bestReplySan: m.bestReplySan ?? null,
      pvSan: (m.pvSan || []).slice(0, 8),
      pvUci: (m.pvUci || []).slice(0, 8),
      replyPvSan: (m.replyPvSan || []).slice(0, 6),
      replyPvUci: (m.replyPvUci || []).slice(0, 6),
      cpLoss: m.cpLoss,
      classification: m.classification,
      deepened: Boolean(m.deepened),
      tacticalTagAr: m.tacticalTagAr ?? "",
      explanationAr: m.explanationAr,
    })
  );

  const summary: CloudGameSummary = stripUndefined({
    initialFen: review.initialFen,
    headers: review.headers || {},
    opening: review.opening ?? null,
    white: {
      ...review.white,
      accuracy: clampedWhiteAcc,
    },
    black: {
      ...review.black,
      accuracy: clampedBlackAcc,
    },
    estimatedElo: review.estimatedElo,
    acpl: review.acpl,
    moves: compactMoves,
    criticalPlies: review.criticalPlies || [],
    coachVerdictAr: review.coachVerdictAr || "",
  });

  return {
    id: docId,
    pgn: (review.pgn || "*").slice(0, 65536),
    whiteName: (review.white.name || "اللاعب الأبيض").slice(0, 160),
    blackName: (review.black.name || "اللاعب الأسود").slice(0, 160),
    whiteAcc: clampedWhiteAcc,
    blackAcc: clampedBlackAcc,
    openingName: (review.opening?.nameAr || "افتتاح غير مصنف").slice(0, 200),
    result: (review.result || "*").slice(0, 24),
    depth: clampedDepth,
    analyzedAt: (review.analyzedAt || new Date().toISOString()).slice(0, 64),
    isFavorite: Boolean(review.isFavorite),
    analysisMode: resolvedMode,
    summary,
  };
}

export function hydrateCloudGameToReview(
  docData: CloudGameDocument
): GameReviewResult {
  const s = docData.summary;
  const resolvedMode: AnalysisMode =
    docData.analysisMode === "deep" || docData.depth >= 16
      ? "deep"
      : "standard";
  return {
    id: docData.id,
    pgn: docData.pgn,
    initialFen: s.initialFen,
    headers: s.headers || {},
    opening: s.opening ?? null,
    white: {
      ...s.white,
      name: s.white?.name || docData.whiteName,
      accuracy:
        typeof s.white?.accuracy === "number"
          ? s.white.accuracy
          : docData.whiteAcc,
    },
    black: {
      ...s.black,
      name: s.black?.name || docData.blackName,
      accuracy:
        typeof s.black?.accuracy === "number"
          ? s.black.accuracy
          : docData.blackAcc,
    },
    estimatedElo: s.estimatedElo,
    acpl: s.acpl,
    result: docData.result,
    moves: Array.isArray(s.moves) ? s.moves : [],
    criticalPlies: Array.isArray(s.criticalPlies) ? s.criticalPlies : [],
    coachVerdictAr: s.coachVerdictAr || undefined,
    depth: docData.depth,
    analysisMode: resolvedMode,
    isFavorite: Boolean(docData.isFavorite),
    analyzedAt: docData.analyzedAt,
  };
}

export type HistoryFilterTab = "all" | "favorites" | "deep";

export function mergeLocalAndCloudGames(
  cloudGames: GameReviewResult[],
  localGames: GameReviewResult[]
): {
  mergedGames: GameReviewResult[];
  unsyncedLocalGames: GameReviewResult[];
} {
  const byKey = new Map<string, GameReviewResult>();
  for (const g of cloudGames) {
    const key = normalizeGameDocId(g.pgn);
    byKey.set(key, {
      ...g,
      isFavorite: Boolean(g.isFavorite),
      analysisMode: g.analysisMode ?? (g.depth >= 16 ? "deep" : "standard"),
    });
  }

  const unsyncedLocalGames: GameReviewResult[] = [];
  for (const g of localGames) {
    const key = normalizeGameDocId(g.pgn);
    if (!byKey.has(key)) {
      const normalized: GameReviewResult = {
        ...g,
        isFavorite: Boolean(g.isFavorite),
        analysisMode: g.analysisMode ?? (g.depth >= 16 ? "deep" : "standard"),
      };
      byKey.set(key, normalized);
      unsyncedLocalGames.push(normalized);
    }
  }

  const mergedGames = Array.from(byKey.values()).sort((a, b) =>
    (b.analyzedAt || "").localeCompare(a.analyzedAt || "")
  );

  return { mergedGames, unsyncedLocalGames };
}

export function filterAndSearchHistoryGames(
  games: GameReviewResult[],
  filter: HistoryFilterTab,
  searchQuery: string
): GameReviewResult[] {
  const q = searchQuery.trim().toLowerCase();

  return games.filter((g) => {
    if (filter === "favorites" && !g.isFavorite) {
      return false;
    }
    if (filter === "deep" && g.analysisMode !== "deep" && g.depth < 16) {
      return false;
    }

    if (!q) return true;

    const haystacks = [
      g.white?.name,
      g.black?.name,
      g.opening?.nameAr,
      g.opening?.eco,
      g.headers?.White,
      g.headers?.Black,
      g.headers?.Opening,
    ];
    return haystacks.some(
      (val) => typeof val === "string" && val.toLowerCase().includes(q)
    );
  });
}

export function parseCloudPreferences(
  raw: Record<string, unknown>
): Partial<UserPreferences> {
  const out: Partial<UserPreferences> = {};
  if (isValidAppLanguage(raw.language)) {
    out.language = raw.language;
  }
  if (typeof raw.boardTheme === "string" && raw.boardTheme in BOARD_THEMES) {
    out.boardTheme = raw.boardTheme as BoardThemeKey;
  }
  if (typeof raw.pieceStyle === "string" && raw.pieceStyle in PIECE_STYLES) {
    out.pieceStyle = raw.pieceStyle as PieceStyleKey;
  }
  if (typeof raw.soundPack === "string" && raw.soundPack in SOUND_PACKS) {
    out.soundPack = raw.soundPack as SoundPackKey;
  }
  if (typeof raw.soundEnabled === "boolean") {
    out.soundEnabled = raw.soundEnabled;
  }
  if (typeof raw.animationsEnabled === "boolean") {
    out.animationsEnabled = raw.animationsEnabled;
  }
  if (typeof raw.showCoordinates === "boolean") {
    out.showCoordinates = raw.showCoordinates;
  }
  if (typeof raw.showBestMoveArrow === "boolean") {
    out.showBestMoveArrow = raw.showBestMoveArrow;
  }
  if (raw.analysisMode === "deep" || raw.analysisMode === "standard") {
    out.analysisMode = raw.analysisMode;
  }
  if (typeof raw.analysisDepth === "number" && Number.isFinite(raw.analysisDepth)) {
    out.analysisDepth = clampAnalysisDepth(raw.analysisDepth);
  }
  if (raw.boardSizePx === null || typeof raw.boardSizePx === "number") {
    out.boardSizePx = clampBoardSizePx(raw.boardSizePx);
  }
  if (typeof raw.geminiModel === "string") {
    out.geminiModel = sanitizeGeminiModel(raw.geminiModel);
  }
  if (raw.linkedLichessUsername === null || typeof raw.linkedLichessUsername === "string") {
    out.linkedLichessUsername = sanitizeLinkedUsername(raw.linkedLichessUsername);
  }
  if (raw.linkedChessComUsername === null || typeof raw.linkedChessComUsername === "string") {
    out.linkedChessComUsername = sanitizeLinkedUsername(raw.linkedChessComUsername);
  }
  if (typeof raw.selectedCoachId === "string") {
    out.selectedCoachId = sanitizeCoachId(raw.selectedCoachId);
  }
  if (typeof raw.coachUseGif === "boolean") {
    out.coachUseGif = raw.coachUseGif;
  }
  if (typeof raw.showCoachAvatar === "boolean") {
    out.showCoachAvatar = raw.showCoachAvatar;
  }
  if (typeof raw.premovesEnabled === "boolean") {
    out.premovesEnabled = raw.premovesEnabled;
  }
  if (Array.isArray(raw.addedOpeningIds)) {
    out.addedOpeningIds = sanitizeAddedOpeningIds(raw.addedOpeningIds);
  }
  return out;
}

export function buildCloudPreferencesPayload(prefs: UserPreferences) {
  return {
    language: isValidAppLanguage(prefs.language)
      ? prefs.language
      : DEFAULT_PREFERENCES.language,
    boardTheme:
      prefs.boardTheme in BOARD_THEMES
        ? prefs.boardTheme
        : DEFAULT_PREFERENCES.boardTheme,
    pieceStyle:
      prefs.pieceStyle in PIECE_STYLES
        ? prefs.pieceStyle
        : DEFAULT_PREFERENCES.pieceStyle,
    soundPack:
      prefs.soundPack in SOUND_PACKS
        ? prefs.soundPack
        : DEFAULT_PREFERENCES.soundPack,
    soundEnabled: Boolean(prefs.soundEnabled),
    animationsEnabled: Boolean(prefs.animationsEnabled),
    showCoordinates: Boolean(prefs.showCoordinates),
    showBestMoveArrow: Boolean(prefs.showBestMoveArrow),
    analysisMode:
      prefs.analysisMode === "deep" || prefs.analysisMode === "standard"
        ? prefs.analysisMode
        : DEFAULT_PREFERENCES.analysisMode,
    analysisDepth: clampAnalysisDepth(prefs.analysisDepth),
    boardSizePx: clampBoardSizePx(prefs.boardSizePx),
    geminiModel: sanitizeGeminiModel(prefs.geminiModel),
    linkedLichessUsername: sanitizeLinkedUsername(prefs.linkedLichessUsername),
    linkedChessComUsername: sanitizeLinkedUsername(prefs.linkedChessComUsername),
    selectedCoachId: sanitizeCoachId(prefs.selectedCoachId),
    coachUseGif: Boolean(prefs.coachUseGif),
    showCoachAvatar: Boolean(prefs.showCoachAvatar),
    premovesEnabled: Boolean(prefs.premovesEnabled),
    addedOpeningIds: sanitizeAddedOpeningIds(prefs.addedOpeningIds),
    updatedAt: new Date().toISOString().slice(0, 64),
  };
}

export async function fetchCloudPreferences(
  uid: string
): Promise<Partial<UserPreferences> | null> {
  const path = `users/${uid}/preferences/settings`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "preferences", "settings"));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return parseCloudPreferences(raw);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudPreferences(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${uid}/preferences/settings`;
  const payload = buildCloudPreferencesPayload(prefs);

  try {
    await setDoc(doc(db, "users", uid, "preferences", "settings"), payload, {
      merge: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudGames(uid: string): Promise<GameReviewResult[]> {
  const path = `users/${uid}/games`;
  try {
    const q = query(
      collection(db, "users", uid, "games"),
      orderBy("analyzedAt", "desc"),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      hydrateCloudGameToReview(d.data() as CloudGameDocument)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudGame(
  uid: string,
  review: GameReviewResult
): Promise<string> {
  const payload = serializeGameReviewForCloud(review);
  const path = `users/${uid}/games/${payload.id}`;
  try {
    await setDoc(doc(db, "users", uid, "games", payload.id), payload);
    return payload.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudGameFavorite(
  uid: string,
  review: GameReviewResult,
  isFavorite: boolean
): Promise<void> {
  const docId = normalizeGameDocId(review.pgn);
  const path = `users/${uid}/games/${docId}`;
  const ref = doc(db, "users", uid, "games", docId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, serializeGameReviewForCloud({ ...review, isFavorite }));
    } else {
      await updateDoc(ref, { isFavorite: Boolean(isFavorite) });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudGame(
  uid: string,
  target: { id?: string; pgn?: string }
): Promise<void> {
  const docId = target.pgn
    ? normalizeGameDocId(target.pgn)
    : target.id && /^[a-zA-Z0-9_-]{1,128}$/.test(target.id)
      ? target.id
      : null;
  if (!docId) return;
  const path = `users/${uid}/games/${docId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "games", docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function sanitizePuzzleForCloud(puzzle: TacticalPuzzle): TacticalPuzzle {
  const sanitized = stripUndefined({
    ...puzzle,
    fenBefore: puzzle.fenBefore.slice(0, 120),
    bestMoveUci: puzzle.bestMoveUci.slice(0, 10),
    bestMoveSan: puzzle.bestMoveSan.slice(0, 24),
    playedSan: puzzle.playedSan.slice(0, 24),
    evalSwing: Math.min(10000, Math.max(0, Math.round(puzzle.evalSwing))),
    gameTitle: puzzle.gameTitle.slice(0, 240),
    createdAt: puzzle.createdAt.slice(0, 64),
    attempts: Math.max(0, Math.min(100000, Math.round(puzzle.attempts))),
    solved: Boolean(puzzle.solved),
    nextReviewAt: puzzle.nextReviewAt.slice(0, 64),
    pvLine:
      Array.isArray(puzzle.pvLine) && puzzle.pvLine.length > 0
        ? puzzle.pvLine
            .filter((s) => typeof s === "string" && s.length > 0)
            .slice(0, 4)
            .map((s) => s.slice(0, 24))
        : undefined,
    verifiedDepth:
      typeof puzzle.verifiedDepth === "number" &&
      Number.isFinite(puzzle.verifiedDepth)
        ? Math.max(1, Math.min(30, Math.round(puzzle.verifiedDepth)))
        : undefined,
  });
  return sanitized;
}

export async function fetchCloudPuzzles(uid: string): Promise<TacticalPuzzle[]> {
  const path = `users/${uid}/puzzles`;
  try {
    const q = query(
      collection(db, "users", uid, "puzzles"),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .filter((d) => d.id !== "progress")
      .map((d) => d.data() as TacticalPuzzle);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCloudPuzzleActivity(
  uid: string
): Promise<PuzzleActivityState | null> {
  const path = `users/${uid}/puzzles/progress`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "puzzles", "progress"));
    if (!snap.exists()) return null;
    return sanitizePuzzleActivity(snap.data() as Partial<PuzzleActivityState>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudPuzzleActivity(
  uid: string,
  state: PuzzleActivityState
): Promise<void> {
  const path = `users/${uid}/puzzles/progress`;
  const ref = doc(db, "users", uid, "puzzles", "progress");
  const clean = sanitizePuzzleActivity(state);
  const payload = {
    id: "progress" as const,
    rating: clean.rating,
    solvedIds: clean.solvedIds.slice(-500),
    attemptedIds: clean.attemptedIds.slice(-500),
    seenPuzzleIds: (clean.seenPuzzleIds ?? []).slice(-1000),
    dailyStatus: clean.dailyStatus ?? null,
    updatedAt: clean.updatedAt.slice(0, 64),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        rating: payload.rating,
        solvedIds: payload.solvedIds,
        attemptedIds: payload.attemptedIds,
        seenPuzzleIds: payload.seenPuzzleIds,
        dailyStatus: payload.dailyStatus,
        updatedAt: payload.updatedAt,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudPuzzleRushStats(
  uid: string
): Promise<PuzzleRushStats | null> {
  const path = `users/${uid}/preferences/puzzleStats`;
  try {
    const snap = await getDoc(
      doc(db, "users", uid, "preferences", "puzzleStats")
    );
    if (!snap.exists()) return null;
    return sanitizePuzzleRushStats(
      snap.data() as Partial<PuzzleRushStats>
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudPuzzleRushStats(
  uid: string,
  stats: PuzzleRushStats
): Promise<PuzzleRushStats> {
  const path = `users/${uid}/preferences/puzzleStats`;
  const ref = doc(db, "users", uid, "preferences", "puzzleStats");
  const clean = sanitizePuzzleRushStats(stats);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = stripUndefined({
        bestBlitz3: clean.bestBlitz3,
        bestSurvival: clean.bestSurvival,
        totalRuns: clean.totalRuns,
        ratingHistory: clean.ratingHistory?.slice(-100),
        themeStats: clean.themeStats,
        updatedAt: clean.updatedAt.slice(0, 64),
      });
      await setDoc(ref, payload);
      return clean;
    }

    const existing = sanitizePuzzleRushStats(
      snap.data() as Partial<PuzzleRushStats>
    );
    const merged = mergePuzzleRushStats(clean, existing);
    const payload = stripUndefined({
      bestBlitz3: merged.bestBlitz3,
      bestSurvival: merged.bestSurvival,
      totalRuns: merged.totalRuns,
      ratingHistory: merged.ratingHistory?.slice(-100),
      themeStats: merged.themeStats,
      updatedAt: merged.updatedAt.slice(0, 64),
    });
    await updateDoc(ref, payload);
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudActivityLog(
  uid: string
): Promise<ActivityLogState | null> {
  const path = `users/${uid}/preferences/activityLog`;
  try {
    const snap = await getDoc(
      doc(db, "users", uid, "preferences", "activityLog")
    );
    if (!snap.exists()) return null;
    return sanitizeActivityLog(snap.data() as Partial<ActivityLogState>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudActivityLog(
  uid: string,
  log: ActivityLogState
): Promise<ActivityLogState> {
  const path = `users/${uid}/preferences/activityLog`;
  const ref = doc(db, "users", uid, "preferences", "activityLog");
  const clean = sanitizeActivityLog(log);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        days: clean.days,
        updatedAt: clean.updatedAt.slice(0, 64),
      };
      await setDoc(ref, payload);
      return clean;
    }
    const existing = sanitizeActivityLog(
      snap.data() as Partial<ActivityLogState>
    );
    const merged = mergeActivityLogs(clean, existing);
    await updateDoc(ref, {
      days: merged.days,
      updatedAt: merged.updatedAt.slice(0, 64),
    });
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

const MAX_BATCH_OPS = 450;

export async function saveCloudPuzzles(
  uid: string,
  puzzles: TacticalPuzzle[],
  existingIds?: Set<string>
): Promise<number> {
  if (puzzles.length === 0) return 0;
  const candidates = puzzles.filter((p) => {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(p.id)) return false;
    return existingIds ? !existingIds.has(p.id) : true;
  });
  if (candidates.length === 0) return 0;

  const path = `users/${uid}/puzzles`;
  try {
    let toWrite: TacticalPuzzle[] = candidates;
    if (!existingIds) {
      // Check existence in parallel chunks instead of sequentially awaiting getDoc
      const CHECK_CHUNK = 50;
      const missing: TacticalPuzzle[] = [];
      for (let i = 0; i < candidates.length; i += CHECK_CHUNK) {
        const slice = candidates.slice(i, i + CHECK_CHUNK);
        const snaps = await Promise.all(
          slice.map((p) => getDoc(doc(db, "users", uid, "puzzles", p.id)))
        );
        for (let j = 0; j < slice.length; j++) {
          if (!snaps[j].exists()) {
            missing.push(slice[j]);
          }
        }
      }
      toWrite = missing;
    }

    if (toWrite.length === 0) return 0;

    let count = 0;
    for (let i = 0; i < toWrite.length; i += MAX_BATCH_OPS) {
      const chunk = toWrite.slice(i, i + MAX_BATCH_OPS);
      const batch = writeBatch(db);
      for (const rawPuzzle of chunk) {
        const puzzle = sanitizePuzzleForCloud(rawPuzzle);
        const ref = doc(db, "users", uid, "puzzles", puzzle.id);
        batch.set(ref, puzzle);
        count++;
      }
      await batch.commit();
    }
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudPuzzleProgress(
  uid: string,
  puzzle: TacticalPuzzle
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(puzzle.id)) return;
  const path = `users/${uid}/puzzles/${puzzle.id}`;
  const ref = doc(db, "users", uid, "puzzles", puzzle.id);
  const sanitized = sanitizePuzzleForCloud(puzzle);
  const patch: Record<string, unknown> = {
    attempts: sanitized.attempts,
    solved: sanitized.solved,
    nextReviewAt: sanitized.nextReviewAt,
  };
  if (typeof sanitized.solvedCount === "number" && Number.isFinite(sanitized.solvedCount)) {
    patch.solvedCount = Math.max(
      0,
      Math.min(100000, Math.round(sanitized.solvedCount))
    );
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...sanitized,
        ...patch,
      });
    } else {
      await updateDoc(ref, patch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPuzzle(
  uid: string,
  puzzleId: string
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(puzzleId)) return;
  const path = `users/${uid}/puzzles/${puzzleId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "puzzles", puzzleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function sanitizeLearningProgressForCloud(
  progress: LearningCourseProgress
): LearningCourseProgress {
  const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(progress.courseId)
    ? progress.courseId
    : "custom_course";

  const nodeEntries = Object.entries(progress.nodeStats || {}).slice(0, 200);
  const safeNodeStats: Record<string, LearningNodeStat> = {};
  for (const [nodeId, stat] of nodeEntries) {
    if (!nodeId || nodeId.length > 64 || !stat) continue;
    safeNodeStats[nodeId] = {
      attempts: Math.max(0, Math.min(100000, Math.round(stat.attempts || 0))),
      successes: Math.max(0, Math.min(100000, Math.round(stat.successes || 0))),
      mastery: Math.max(0, Math.min(100, Math.round(stat.mastery || 0))),
      nextReviewAt: (stat.nextReviewAt || new Date().toISOString()).slice(0, 64),
    };
  }

  return {
    courseId: safeId,
    streak: Math.max(0, Math.min(10000, Math.round(progress.streak || 0))),
    lastPracticedDate: (progress.lastPracticedDate || "").slice(0, 20),
    xp: Math.max(0, Math.min(1000000, Math.round(progress.xp || 0))),
    completedNodes: Array.isArray(progress.completedNodes)
      ? Array.from(
          new Set(
            progress.completedNodes
              .filter((id): id is string => typeof id === "string" && id.length > 0)
              .map((id) => id.slice(0, 64))
          )
        ).slice(0, 200)
      : [],
    nodeStats: safeNodeStats,
    updatedAt: (progress.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

export function mergeLearningProgressMaps(
  cloudMap: Record<string, LearningCourseProgress>,
  localMap: Record<string, LearningCourseProgress>
): {
  merged: Record<string, LearningCourseProgress>;
  unsyncedLocal: LearningCourseProgress[];
} {
  const merged: Record<string, LearningCourseProgress> = {};
  const unsyncedLocal: LearningCourseProgress[] = [];

  const allIds = new Set([
    ...Object.keys(cloudMap || {}),
    ...Object.keys(localMap || {}),
  ]);

  for (const courseId of Array.from(allIds)) {
    const c = cloudMap[courseId];
    const l = localMap[courseId];
    if (c && !l) {
      merged[courseId] = sanitizeLearningProgressForCloud(c);
    } else if (l && !c) {
      const clean = sanitizeLearningProgressForCloud(l);
      merged[courseId] = clean;
      unsyncedLocal.push(clean);
    } else if (c && l) {
      const completed = Array.from(
        new Set([...(c.completedNodes || []), ...(l.completedNodes || [])])
      ).slice(0, 200);
      const nodeStats: Record<string, LearningNodeStat> = { ...(c.nodeStats || {}) };
      for (const [k, lv] of Object.entries(l.nodeStats || {})) {
        const cv = nodeStats[k];
        if (!cv || lv.attempts > cv.attempts || lv.mastery > cv.mastery) {
          nodeStats[k] = lv;
        }
      }
      const useLocalMeta = (l.updatedAt || "") > (c.updatedAt || "");
      const combined = sanitizeLearningProgressForCloud({
        courseId,
        streak: Math.max(c.streak || 0, l.streak || 0),
        lastPracticedDate: useLocalMeta
          ? l.lastPracticedDate || c.lastPracticedDate
          : c.lastPracticedDate || l.lastPracticedDate,
        xp: Math.max(c.xp || 0, l.xp || 0),
        completedNodes: completed,
        nodeStats,
        updatedAt: useLocalMeta ? l.updatedAt : c.updatedAt,
      });
      merged[courseId] = combined;
      if ((l.xp || 0) > (c.xp || 0) || completed.length > (c.completedNodes || []).length) {
        unsyncedLocal.push(combined);
      }
    }
  }

  return { merged, unsyncedLocal };
}

export async function fetchCloudLearningProgress(
  uid: string
): Promise<Record<string, LearningCourseProgress>> {
  const path = `users/${uid}/learningProgress`;
  try {
    const q = query(collection(db, "users", uid, "learningProgress"), limit(100));
    const snap = await getDocs(q);
    const out: Record<string, LearningCourseProgress> = {};
    for (const d of snap.docs) {
      const data = d.data() as LearningCourseProgress;
      if (data && data.courseId) {
        out[data.courseId] = sanitizeLearningProgressForCloud(data);
      }
    }
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudLearningProgress(
  uid: string,
  progress: LearningCourseProgress
): Promise<void> {
  const clean = sanitizeLearningProgressForCloud(progress);
  const path = `users/${uid}/learningProgress/${clean.courseId}`;
  try {
    await setDoc(doc(db, "users", uid, "learningProgress", clean.courseId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function resetCloudLearningProgress(
  uid: string,
  courseId: string
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(courseId)) return;
  const path = `users/${uid}/learningProgress/${courseId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "learningProgress", courseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudRepertoireOverrides(
  uid: string
): Promise<Record<string, RepertoireCourseOverrides>> {
  const path = `users/${uid}/repertoireOverrides`;
  try {
    const q = query(collection(db, "users", uid, "repertoireOverrides"), limit(40));
    const snap = await getDocs(q);
    const out: Record<string, RepertoireCourseOverrides> = {};
    for (const d of snap.docs) {
      const data = d.data() as Partial<RepertoireCourseOverrides>;
      if (data && typeof d.id === "string") {
        const clean = sanitizeRepertoireCourseOverrides(data, d.id);
        if (Object.keys(clean.overrides).length > 0) {
          out[clean.courseId] = clean;
        }
      }
    }
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudRepertoireOverrides(
  uid: string,
  courseOverrides: RepertoireCourseOverrides
): Promise<void> {
  const clean = sanitizeRepertoireCourseOverrides(
    courseOverrides,
    courseOverrides.courseId
  );
  const path = `users/${uid}/repertoireOverrides/${clean.courseId}`;
  try {
    await setDoc(
      doc(db, "users", uid, "repertoireOverrides", clean.courseId),
      clean
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudRepertoireOverrideDoc(
  uid: string,
  courseId: string
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(courseId)) return;
  const path = `users/${uid}/repertoireOverrides/${courseId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "repertoireOverrides", courseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function sanitizeCoachProfileForCloud(
  profile: CoachPlayerProfile
): CoachPlayerProfile {
  const validSource =
    profile.sourcePlatform === "lichess" ||
    profile.sourcePlatform === "chesscom" ||
    profile.sourcePlatform === "both"
      ? profile.sourcePlatform
      : "lichess";

  const wins = Math.max(0, Math.round(profile.overallRecord?.wins || 0));
  const draws = Math.max(0, Math.round(profile.overallRecord?.draws || 0));
  const losses = Math.max(0, Math.round(profile.overallRecord?.losses || 0));
  const totalWdl = Math.max(1, wins + draws + losses);
  const winRatePct = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        typeof profile.overallRecord?.winRatePct === "number"
          ? profile.overallRecord.winRatePct
          : (wins / totalWdl) * 100
      )
    )
  );

  return stripUndefined({
    id: "latest" as const,
    sourcePlatform: validSource,
    lichessUsername: sanitizeLinkedUsername(profile.lichessUsername),
    chessComUsername: sanitizeLinkedUsername(profile.chessComUsername),
    targetGamesCount: Math.max(
      1,
      Math.min(500, Math.round(profile.targetGamesCount || 100))
    ),
    totalGamesAnalyzed: Math.max(
      0,
      Math.min(1000, Math.round(profile.totalGamesAnalyzed || 0))
    ),
    overallRecord: {
      wins,
      draws,
      losses,
      winRatePct,
    },
    avgGameLengthMoves: Math.max(
      0,
      Math.min(500, Math.round(profile.avgGameLengthMoves || 0))
    ),
    earlyLossesBeforeMove15: Math.max(
      0,
      Math.min(1000, Math.round(profile.earlyLossesBeforeMove15 || 0))
    ),
    timeTroubleBlunders: Math.max(
      0,
      Math.min(5000, Math.round(profile.timeTroubleBlunders || 0))
    ),
    phaseAccuracy: {
      opening:
        typeof profile.phaseAccuracy?.opening === "number" &&
        Number.isFinite(profile.phaseAccuracy.opening)
          ? Math.max(0, Math.min(100, Math.round(profile.phaseAccuracy.opening)))
          : null,
      middlegame:
        typeof profile.phaseAccuracy?.middlegame === "number" &&
        Number.isFinite(profile.phaseAccuracy.middlegame)
          ? Math.max(0, Math.min(100, Math.round(profile.phaseAccuracy.middlegame)))
          : null,
      endgame:
        typeof profile.phaseAccuracy?.endgame === "number" &&
        Number.isFinite(profile.phaseAccuracy.endgame)
          ? Math.max(0, Math.min(100, Math.round(profile.phaseAccuracy.endgame)))
          : null,
    },
    weakestOpenings: (profile.weakestOpenings || []).slice(0, 5).map((o) => ({
      eco: String(o.eco || "—").slice(0, 12),
      openingName: String(o.openingName || "Custom Opening").slice(0, 160),
      color: o.color === "b" ? ("b" as const) : ("w" as const),
      gamesCount: Math.max(0, Math.round(o.gamesCount || 0)),
      wins: Math.max(0, Math.round(o.wins || 0)),
      draws: Math.max(0, Math.round(o.draws || 0)),
      losses: Math.max(0, Math.round(o.losses || 0)),
      winRatePct: Math.max(0, Math.min(100, Math.round(o.winRatePct || 0))),
      avgEvalAfter12Cp:
        typeof o.avgEvalAfter12Cp === "number" &&
        Number.isFinite(o.avgEvalAfter12Cp)
          ? Math.max(-2000, Math.min(2000, Math.round(o.avgEvalAfter12Cp)))
          : null,
      earlyLossesCount: Math.max(0, Math.round(o.earlyLossesCount || 0)),
    })),
    topMistakePatterns: (profile.topMistakePatterns || [])
      .slice(0, 5)
      .map((p) => ({
        patternKey: p.patternKey,
        count: Math.max(0, Math.round(p.count || 0)),
        avgCpLoss: Math.max(0, Math.round(p.avgCpLoss || 0)),
        sampleMoves: (p.sampleMoves || [])
          .filter((s): s is string => typeof s === "string")
          .slice(0, 5)
          .map((s) => s.slice(0, 60)),
      })),
    worstSampleGames: (profile.worstSampleGames || []).slice(0, 10).map((g) =>
      stripUndefined({
        id: String(g.id || "").slice(0, 100),
        platform: g.platform === "chesscom" ? ("chesscom" as const) : ("lichess" as const),
        url: String(g.url || "").slice(0, 240),
        pgn: String(g.pgn || "*").slice(0, 12000),
        openingName: String(g.openingName || "Custom Opening").slice(0, 160),
        eco: String(g.eco || "—").slice(0, 12),
        userColor: g.userColor === "b" ? ("b" as const) : ("w" as const),
        userOutcome:
          g.userOutcome === "win" || g.userOutcome === "draw"
            ? g.userOutcome
            : ("loss" as const),
        playedAt: String(g.playedAt || new Date().toISOString()).slice(0, 64),
        worstBlunderMove: String(g.worstBlunderMove || "—").slice(0, 40),
        worstBlunderPly:
          typeof g.worstBlunderPly === "number" &&
          Number.isFinite(g.worstBlunderPly) &&
          g.worstBlunderPly > 0
            ? Math.min(600, Math.round(g.worstBlunderPly))
            : undefined,
        worstCpLoss: Math.max(0, Math.round(g.worstCpLoss || 0)),
        reasonTag: g.reasonTag,
      })
    ),
    analyzedAt: String(profile.analyzedAt || new Date().toISOString()).slice(
      0,
      64
    ),
  });
}

export async function fetchCloudCoachProfile(
  uid: string
): Promise<CoachPlayerProfile | null> {
  const path = `users/${uid}/coachProfile/latest`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "coachProfile", "latest"));
    if (!snap.exists()) return null;
    const raw = snap.data() as CoachPlayerProfile;
    if (!raw || raw.id !== "latest") return null;
    return sanitizeCoachProfileForCloud(raw);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudCoachProfile(
  uid: string,
  profile: CoachPlayerProfile
): Promise<void> {
  const clean = sanitizeCoachProfileForCloud(profile);
  const path = `users/${uid}/coachProfile/latest`;
  try {
    await setDoc(doc(db, "users", uid, "coachProfile", "latest"), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function dedupeConsecutiveUserMessages<
  T extends Pick<CoachChatMessage, "role" | "text">,
>(messages: T[]): T[] {
  const result: T[] = [];
  for (const msg of messages) {
    if (!msg || typeof msg.text !== "string") continue;
    const trimmed = msg.text.trim();
    if (!trimmed) continue;
    const prev = result[result.length - 1];
    if (
      msg.role === "user" &&
      prev &&
      prev.role === "user" &&
      prev.text.trim() === trimmed
    ) {
      continue;
    }
    result.push(msg);
  }
  return result;
}

export function sanitizeCoachThreadId(raw: unknown): string {
  if (typeof raw !== "string") return "default";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return "default";
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return "default";
  return trimmed;
}

export function sanitizeCoachChatForCloud(
  session: CoachChatSession
): CoachChatSession {
  const safeId = sanitizeCoachThreadId(session.id);
  const safeTitle =
    typeof session.title === "string" && session.title.trim()
      ? session.title.trim().slice(0, 100)
      : undefined;
  const safePersonaId =
    typeof session.personaId === "string" && session.personaId.trim()
      ? (session.personaId.trim().slice(0, 40) as CoachChatSession["personaId"])
      : undefined;
  const safeCreatedAt =
    typeof session.createdAt === "string" && session.createdAt.trim()
      ? session.createdAt.trim().slice(0, 64)
      : undefined;

  const safeMessages: CoachChatMessage[] = dedupeConsecutiveUserMessages(
    (session.messages || [])
      .slice(-80)
      .filter(
        (m) =>
          m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.text === "string" &&
          m.text.trim().length > 0
      )
      .map((m) =>
        stripUndefined({
          id: String(m.id || "").slice(0, 64),
          role: m.role,
          text: m.text.slice(0, 8000),
          createdAt: String(m.createdAt || new Date().toISOString()).slice(0, 64),
          citations:
            Array.isArray(m.citations) && m.citations.length > 0
              ? m.citations
                  .filter(
                    (c) =>
                      c &&
                      typeof c.url === "string" &&
                      /^https?:\/\//i.test(c.url)
                  )
                  .slice(0, 8)
                  .map((c) =>
                    stripUndefined({
                      title:
                        typeof c.title === "string"
                          ? c.title.slice(0, 140)
                          : undefined,
                      url: c.url.slice(0, 320),
                    })
                  )
              : undefined,
          followUps:
            Array.isArray(m.followUps) && m.followUps.length > 0
              ? m.followUps
                  .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
                  .slice(0, 3)
                  .map((f) => f.trim().slice(0, 80))
              : undefined,
        })
      )
  );

  const rawChecklist =
    session.checklistStates && typeof session.checklistStates === "object"
      ? session.checklistStates
      : undefined;
  let safeChecklist: Record<string, boolean> | undefined;
  if (rawChecklist) {
    const entries = Object.entries(rawChecklist)
      .filter(
        ([k, v]) =>
          typeof k === "string" &&
          k.trim().length > 0 &&
          k.length <= 80 &&
          typeof v === "boolean"
      )
      .slice(0, 120);
    if (entries.length > 0) {
      safeChecklist = Object.fromEntries(entries);
    }
  }

  return stripUndefined({
    id: safeId,
    title: safeTitle,
    personaId: safePersonaId,
    createdAt: safeCreatedAt,
    messages: safeMessages,
    checklistStates: safeChecklist,
    updatedAt: String(session.updatedAt || new Date().toISOString()).slice(0, 64),
  });
}

export async function fetchCloudCoachChat(
  uid: string
): Promise<CoachChatSession | null> {
  const path = `users/${uid}/coachChats/default`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "coachChats", "default"));
    if (!snap.exists()) return null;
    const raw = snap.data() as CoachChatSession;
    if (!raw || !Array.isArray(raw.messages)) return null;
    return sanitizeCoachChatForCloud({ ...raw, id: "default" });
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudCoachChat(
  uid: string,
  session: CoachChatSession
): Promise<void> {
  const clean = sanitizeCoachChatForCloud({ ...session, id: "default" });
  const path = `users/${uid}/coachChats/default`;
  try {
    await setDoc(doc(db, "users", uid, "coachChats", "default"), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudCoachThreads(
  uid: string
): Promise<CoachChatSession[]> {
  const path = `users/${uid}/coachChats`;
  try {
    const snap = await getDocs(collection(db, "users", uid, "coachChats"));
    const threads: CoachChatSession[] = [];
    for (const d of snap.docs) {
      const raw = d.data() as CoachChatSession;
      if (!raw || !Array.isArray(raw.messages)) continue;
      threads.push(sanitizeCoachChatForCloud({ ...raw, id: d.id }));
    }
    threads.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return threads;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudCoachThread(
  uid: string,
  session: CoachChatSession
): Promise<void> {
  const clean = sanitizeCoachChatForCloud(session);
  const path = `users/${uid}/coachChats/${clean.id}`;
  try {
    await setDoc(doc(db, "users", uid, "coachChats", clean.id), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudCoachThread(
  uid: string,
  threadId: string
): Promise<void> {
  const safeId = sanitizeCoachThreadId(threadId);
  const path = `users/${uid}/coachChats/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "coachChats", safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

const LOCAL_GEMINI_KEY_STORAGE = "mirqab_gemini_api_key_v1";

export function sanitizeGeminiApiKey(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 10 || trimmed.length > 256) return null;
  if (/\s/.test(trimmed)) return null;
  return trimmed;
}

export function maskApiKeyPreview(key: string | null | undefined): string {
  if (!key) return "";
  const clean = key.trim();
  if (!clean) return "";
  if (clean.length <= 4) return "••••";
  return `•••••••${clean.slice(-4)}`;
}

export function loadLocalGeminiApiKey(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return sanitizeGeminiApiKey(localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE));
  } catch {
    return null;
  }
}

export function saveLocalGeminiApiKey(rawKey: string | null): string | null {
  const clean = sanitizeGeminiApiKey(rawKey);
  if (typeof localStorage !== "undefined") {
    try {
      if (clean) {
        localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, clean);
      } else {
        localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE);
      }
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function buildCoachRequestHeaders(
  extra?: Record<string, string>,
  overrideKey?: string | null,
  overrideModel?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extra || {}),
  };
  const key =
    overrideKey !== undefined
      ? sanitizeGeminiApiKey(overrideKey)
      : loadLocalGeminiApiKey();
  if (key) {
    headers["x-gemini-api-key"] = key;
  }
  const model =
    overrideModel !== undefined && overrideModel !== null
      ? sanitizeGeminiModel(overrideModel)
      : loadPreferences().geminiModel;
  if (model) {
    headers["x-gemini-model"] = model;
  }
  return headers;
}

export async function fetchCloudGeminiApiKey(
  uid: string
): Promise<string | null> {
  const path = `users/${uid}/secrets/apiKeys`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "secrets", "apiKeys"));
    if (!snap.exists()) return null;
    const raw = snap.data() as { geminiApiKey?: unknown } | undefined;
    return sanitizeGeminiApiKey(raw?.geminiApiKey);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudGeminiApiKey(
  uid: string,
  rawKey: string
): Promise<string | null> {
  const clean = sanitizeGeminiApiKey(rawKey);
  if (!clean) {
    throw new Error("INVALID_API_KEY_FORMAT");
  }
  const path = `users/${uid}/secrets/apiKeys`;
  try {
    await setDoc(doc(db, "users", uid, "secrets", "apiKeys"), {
      geminiApiKey: clean,
      updatedAt: new Date().toISOString().slice(0, 64),
    });
    saveLocalGeminiApiKey(clean);
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearCloudGeminiApiKey(uid: string): Promise<void> {
  const path = `users/${uid}/secrets/apiKeys`;
  try {
    await deleteDoc(doc(db, "users", uid, "secrets", "apiKeys"));
    saveLocalGeminiApiKey(null);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudSharedReview(
  shareId: string,
  review: GameReviewResult
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{8,32}$/.test(shareId)) return;
  const path = `sharedReviews/${shareId}`;
  const safeReview = stripUndefined({
    ...review,
    id: shareId,
    pgn: (review.pgn || "*").slice(0, 65536),
    moves: (review.moves || []).slice(0, 500),
  });
  try {
    const ownerUid = auth.currentUser?.uid;
    if (!ownerUid) return;
    await setDoc(doc(db, "sharedReviews", shareId), {
      id: shareId,
      pgn: safeReview.pgn,
      createdAt: new Date().toISOString().slice(0, 64),
      review: safeReview,
      ownerUid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCloudSharedReview(
  shareId: string
): Promise<GameReviewResult | null> {
  if (!/^[a-zA-Z0-9_-]{8,32}$/.test(shareId)) return null;
  const path = `sharedReviews/${shareId}`;
  try {
    const snap = await getDoc(doc(db, "sharedReviews", shareId));
    if (!snap.exists()) return null;
    const raw = snap.data() as { review?: GameReviewResult } | undefined;
    return raw?.review ?? null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

