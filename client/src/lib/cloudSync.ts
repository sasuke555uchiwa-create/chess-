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
  AnalysisMode,
  AnalyzedMove,
  GameReviewResult,
  PlayerSummary,
  TacticalPuzzle,
} from "@shared/chess";
import { normalizePgnForCache } from "./analysisCache";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  BOARD_THEMES,
  clampAnalysisDepth,
  clampBoardSizePx,
  DEFAULT_PREFERENCES,
  isValidAppLanguage,
  PIECE_STYLES,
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
    return snap.docs.map((d) => d.data() as TacticalPuzzle);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudPuzzles(
  uid: string,
  puzzles: TacticalPuzzle[],
  existingIds?: Set<string>
): Promise<number> {
  if (puzzles.length === 0) return 0;
  const toCreate = existingIds
    ? puzzles.filter((p) => !existingIds.has(p.id))
    : puzzles;
  if (toCreate.length === 0) return 0;

  const path = `users/${uid}/puzzles`;
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const rawPuzzle of toCreate) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(rawPuzzle.id)) continue;
      const puzzle = sanitizePuzzleForCloud(rawPuzzle);
      // Only write if not already in known set; avoids overwriting solved/attempts
      if (!existingIds) {
        const ref = doc(db, "users", uid, "puzzles", puzzle.id);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) continue;
        batch.set(ref, puzzle);
      } else {
        const ref = doc(db, "users", uid, "puzzles", puzzle.id);
        batch.set(ref, puzzle);
      }
      count++;
    }
    if (count > 0) {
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

