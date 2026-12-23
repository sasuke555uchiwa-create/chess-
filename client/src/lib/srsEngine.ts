import { Chess, type Square } from "chess.js";
import type { AppLanguage } from "@shared/chess";
import { normalizeFenKey } from "./openingBook";

export const SRS_STORAGE_KEY = "mirqab_srs_positions_v1";
export const MAX_SRS_CARDS = 600;
const DAY_MS = 24 * 60 * 60 * 1000;

export type SrsQuality = 0 | 1 | 2 | 3 | 4 | 5;

export interface SrsPositionCard {
  fenKey: string;
  fen: string;
  courseId: string;
  nodeId: string;
  label: string;
  expectedSan: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt: number; // epoch ms
}

export type SrsPositionStore = Record<string, SrsPositionCard>;

export function createInitialSrsCard(params: {
  fen: string;
  courseId: string;
  nodeId: string;
  label: string;
  expectedSan: string;
  nowMs?: number;
}): SrsPositionCard {
  const nowMs = params.nowMs ?? Date.now();
  return {
    fenKey: normalizeFenKey(params.fen),
    fen: params.fen,
    courseId: params.courseId,
    nodeId: params.nodeId,
    label: params.label,
    expectedSan: params.expectedSan,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewAt: nowMs,
    lastReviewedAt: nowMs,
  };
}

/**
 * Classic SuperMemo SM-2 algorithm keyed per normalized FEN position.
 * - `quality` 0..2: lapse (reset repetitions to 0, interval to 1 day, increment lapses)
 * - `quality` 3..5: pass (interval: 1 -> 6 -> round(interval * easeFactor))
 * - `easeFactor` clamped at >= 1.3
 */
export function reviewSrsCard(
  prev: SrsPositionCard,
  quality: SrsQuality,
  nowMs: number = Date.now()
): SrsPositionCard {
  const q = Math.max(0, Math.min(5, Math.round(quality))) as SrsQuality;
  let ef = prev.easeFactor;
  let reps = prev.repetitions;
  let interval = prev.intervalDays;
  let lapses = prev.lapses;

  // Classic SM-2 ease-factor update formula
  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  ef = Math.max(1.3, Number((ef + delta).toFixed(2)));

  if (q < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
  } else {
    if (reps === 0) {
      interval = 1;
    } else if (reps === 1) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * ef));
    }
    reps += 1;
  }

  return {
    ...prev,
    easeFactor: ef,
    intervalDays: interval,
    repetitions: reps,
    lapses,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + interval * DAY_MS,
  };
}

export function loadSrsStore(): SrsPositionStore {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: SrsPositionStore = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const c = v as Partial<SrsPositionCard>;
      if (
        typeof c.fenKey === "string" &&
        typeof c.courseId === "string" &&
        typeof c.nodeId === "string" &&
        typeof c.expectedSan === "string" &&
        typeof c.easeFactor === "number" &&
        typeof c.intervalDays === "number" &&
        typeof c.nextReviewAt === "number"
      ) {
        out[k] = {
          fenKey: c.fenKey,
          fen: typeof c.fen === "string" ? c.fen : "",
          courseId: c.courseId,
          nodeId: c.nodeId,
          label: typeof c.label === "string" ? c.label : "",
          expectedSan: c.expectedSan,
          easeFactor: Math.max(1.3, c.easeFactor),
          intervalDays: Math.max(0, c.intervalDays),
          repetitions: Math.max(0, Math.round(c.repetitions ?? 0)),
          lapses: Math.max(0, Math.round(c.lapses ?? 0)),
          nextReviewAt: c.nextReviewAt,
          lastReviewedAt:
            typeof c.lastReviewedAt === "number" ? c.lastReviewedAt : c.nextReviewAt,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSrsStore(store: SrsPositionStore): SrsPositionStore {
  const entries = Object.entries(store);
  let trimmed = store;
  if (entries.length > MAX_SRS_CARDS) {
    // Keep highest-priority cards (most lapsed / lowest ease / most recent)
    entries.sort((a, b) => {
      if (b[1].lapses !== a[1].lapses) return b[1].lapses - a[1].lapses;
      if (a[1].easeFactor !== b[1].easeFactor) return a[1].easeFactor - b[1].easeFactor;
      return b[1].lastReviewedAt - a[1].lastReviewedAt;
    });
    trimmed = Object.fromEntries(entries.slice(0, MAX_SRS_CARDS));
  }
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota errors
    }
  }
  return trimmed;
}

export function recordPositionSrsReview(
  store: SrsPositionStore,
  params: {
    fen: string;
    courseId: string;
    nodeId: string;
    label: string;
    expectedSan: string;
    quality: SrsQuality;
    nowMs?: number;
  }
): SrsPositionStore {
  const fenKey = normalizeFenKey(params.fen);
  const existing =
    store[fenKey] ??
    createInitialSrsCard({
      fen: params.fen,
      courseId: params.courseId,
      nodeId: params.nodeId,
      label: params.label,
      expectedSan: params.expectedSan,
      nowMs: params.nowMs,
    });
  const updated = reviewSrsCard(
    {
      ...existing,
      fen: params.fen,
      courseId: params.courseId,
      nodeId: params.nodeId,
      label: params.label,
      expectedSan: params.expectedSan,
    },
    params.quality,
    params.nowMs
  );
  return {
    ...store,
    [fenKey]: updated,
  };
}

/**
 * Returns exact FEN positions currently due for review, prioritized by:
 * 1) Overdue lapse count (highest first)
 * 2) Lowest easeFactor (hardest positions first)
 * 3) Earliest nextReviewAt (most overdue first)
 */
export function getDueSrsPositions(
  store: SrsPositionStore,
  nowMs: number = Date.now()
): SrsPositionCard[] {
  const due = Object.values(store).filter((c) => c.nextReviewAt <= nowMs);
  due.sort((a, b) => {
    if (b.lapses !== a.lapses) return b.lapses - a.lapses;
    if (a.easeFactor !== b.easeFactor) return a.easeFactor - b.easeFactor;
    return a.nextReviewAt - b.nextReviewAt;
  });
  return due;
}

// =========================================================================
// SPOT THE IDEA — Strategic Goal Multiple-Choice Quiz Generator
// =========================================================================

export type StrategicGoalId =
  | "castle_safe"
  | "attack_f7"
  | "control_center"
  | "develop_piece"
  | "deliver_check"
  | "capture_material"
  | "fianchetto"
  | "pin_pressure"
  | "support_break"
  | "restrict_enemy"
  | "knight_outpost";

export interface SpotIdeaOption {
  id: StrategicGoalId;
  label: string;
  isCorrect: boolean;
}

export interface SpotIdeaPrompt {
  goalId: StrategicGoalId;
  options: SpotIdeaOption[];
}

const GOAL_COPY: Record<
  StrategicGoalId,
  { en: string; fr: string; ar: string }
> = {
  castle_safe: {
    en: "Safe castling & rook activation",
    fr: "Roque sûr et activation de la tour",
    ar: "التبييت الآمن وتفعيل الرخ",
  },
  attack_f7: {
    en: "Attack the weak f2/f7 square",
    fr: "Attaquer la case faible f2/f7",
    ar: "الهجوم على مربع f2/f7 الضعيف",
  },
  control_center: {
    en: "Fight directly for the center",
    fr: "Contrôler directement le centre",
    ar: "السيطرة المباشرة على الوسط",
  },
  develop_piece: {
    en: "Develop a piece with tempo",
    fr: "Développer une pièce avec tempo",
    ar: "تطوير قطعة نشطة بإيقاع سريع",
  },
  deliver_check: {
    en: "Seize initiative with a forcing check",
    fr: "Prendre l'initiative par un échec",
    ar: "انتزاع المبادرة بكش إجباري",
  },
  capture_material: {
    en: "Open lines or win key material",
    fr: "Ouvrir des lignes ou gagner du matériel",
    ar: "فتح الخطوط أو كسب مادة حاسمة",
  },
  fianchetto: {
    en: "Claim the long diagonal (fianchetto)",
    fr: "Dominer la grande diagonale",
    ar: "السيطرة على الوتر الطويل (فيانشيتو)",
  },
  pin_pressure: {
    en: "Pin or pressure an enemy knight",
    fr: "Clouer ou presser un cavalier adverse",
    ar: "تثبيت أو ضغط على قطعة الخصم",
  },
  support_break: {
    en: "Support a central pawn break",
    fr: "Soutenir une poussée centrale",
    ar: "دعم اختراق الوسط وتثبيت البيادق",
  },
  restrict_enemy: {
    en: "Restrict enemy piece squares",
    fr: "Restreindre les cases adverses",
    ar: "تقييد مربعات تسلل قطع الخصم",
  },
  knight_outpost: {
    en: "Plant a knight on an outpost",
    fr: "Installer le cavalier en avant-poste",
    ar: "تثبيت الحصان في موقع متقدم",
  },
};

function pickCopy(
  entry: { en: string; fr: string; ar: string },
  lang: AppLanguage
): string {
  if (lang === "ar") return entry.ar;
  if (lang === "fr") return entry.fr;
  return entry.en;
}

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function detectStrategicGoalId(
  fenBefore: string,
  expectedSan: string
): StrategicGoalId {
  try {
    const chess = new Chess(fenBefore);
    const mv = chess.move(expectedSan);
    if (!mv) return "develop_piece";

    if (mv.san === "O-O" || mv.san === "O-O-O") return "castle_safe";
    if (chess.inCheck()) return "deliver_check";

    const oppColor = mv.color === "w" ? "b" : "w";
    const targetF = (mv.color === "w" ? "f7" : "f2") as Square;
    if (
      mv.piece === "b" &&
      chess.attackers(targetF, mv.color).includes(mv.to as Square)
    ) {
      return "attack_f7";
    }
    if (mv.captured) return "capture_material";

    if (mv.piece === "b" && ["g2", "b2", "g7", "b7"].includes(mv.to)) {
      return "fianchetto";
    }
    if (mv.piece === "b" && ["g5", "b5", "g4", "b4"].includes(mv.to)) {
      const pinnedSq = (
        mv.to === "b5" ? "c6" : mv.to === "g5" ? "f6" : mv.to === "b4" ? "c3" : "f3"
      ) as Square;
      if (chess.get(pinnedSq)?.color === oppColor) return "pin_pressure";
    }
    if (mv.piece === "p") {
      if (["e4", "d4", "e5", "d5"].includes(mv.to)) return "control_center";
      if (["c3", "c4", "c5", "c6"].includes(mv.to)) return "support_break";
      if (["g3", "g6", "b3", "b6"].includes(mv.to)) return "fianchetto";
      if (["a6", "h6", "a3", "h3"].includes(mv.to)) return "restrict_enemy";
      return "control_center";
    }
    if (mv.piece === "n" && ["d5", "e5", "d4", "e4"].includes(mv.to)) {
      return "knight_outpost";
    }
    return "develop_piece";
  } catch {
    return "develop_piece";
  }
}

const ALL_GOAL_IDS: StrategicGoalId[] = Object.keys(GOAL_COPY) as StrategicGoalId[];

export function buildSpotTheIdeaPrompt(
  fenBefore: string,
  expectedSan: string,
  language: AppLanguage
): SpotIdeaPrompt {
  const goalId = detectStrategicGoalId(fenBefore, expectedSan);
  const seed = stableHash(`${normalizeFenKey(fenBefore)}|${expectedSan}`);

  const distractors = ALL_GOAL_IDS.filter((id) => id !== goalId)
    .map((id, idx) => ({ id, score: stableHash(`${seed}:${idx}:${id}`) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((d) => d.id);

  const combined = [goalId, ...distractors]
    .map((id) => ({ id, score: stableHash(`opt:${seed}:${id}`) }))
    .sort((a, b) => a.score - b.score)
    .map((item) => ({
      id: item.id,
      label: pickCopy(GOAL_COPY[item.id], language),
      isCorrect: item.id === goalId,
    }));

  return { goalId, options: combined };
}

// =========================================================================
// BLIND REPERTOIRE TEST — Recall Score Grader
// =========================================================================

export type RecallGrade = "S" | "A" | "B" | "C" | "D";

export interface BlindRecallScore {
  correct: number;
  total: number;
  pct: number;
  grade: RecallGrade;
}

export function computeBlindRecallScore(
  firstTryCorrect: number,
  totalMoves: number
): BlindRecallScore {
  const total = Math.max(1, Math.round(totalMoves));
  const correct = Math.max(0, Math.min(total, Math.round(firstTryCorrect)));
  const pct = Math.round((correct / total) * 100);
  const grade: RecallGrade =
    pct === 100 ? "S" : pct >= 85 ? "A" : pct >= 70 ? "B" : pct >= 50 ? "C" : "D";
  return { correct, total, pct, grade };
}
