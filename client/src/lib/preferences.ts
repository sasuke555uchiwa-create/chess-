import type { AnalysisMode, AppLanguage, GameReviewResult } from "@shared/chess";
import {
  DEFAULT_COACH_ID,
  sanitizeCoachId,
  type CoachPersonaId,
} from "@shared/coachPersonas";

export type BoardThemeKey =
  | "wood"
  | "petrol"
  | "emerald"
  | "slate"
  | "tournament_green"
  | "icy_blue"
  | "walnut"
  | "marble"
  | "midnight_violet"
  | "amber_sand";

export type PieceStyleKey =
  | "classic"
  | "staunton"
  | "modern"
  | "neo"
  | "alpha"
  | "royal"
  | "minimal"
  | "classic_outline"
  | "royal_gold";

export type SoundPackKey =
  | "classic_wood"
  | "crisp_modern"
  | "soft_minimal"
  | "arcade_retro";

export type ChessSoundType =
  | "move"
  | "capture"
  | "check"
  | "castle"
  | "end"
  | "brilliant"
  | "blunder";

export interface BoardTheme {
  key: BoardThemeKey;
  labelAr: string;
  light: string;
  dark: string;
  highlightLight: string;
  highlightDark: string;
  coordLight: string;
  coordDark: string;
  frame: string;
}

export const BOARD_THEMES: Record<BoardThemeKey, BoardTheme> = {
  wood: {
    key: "wood",
    labelAr: "خشب دافئ",
    light: "#E9D6B5",
    dark: "#A9784B",
    highlightLight: "#F4E27A",
    highlightDark: "#C7A641",
    coordLight: "#7B512D",
    coordDark: "#F4E7D0",
    frame: "#744E2C",
  },
  tournament_green: {
    key: "tournament_green",
    labelAr: "أخضر البطولات",
    light: "#EEEED2",
    dark: "#769656",
    highlightLight: "#F6F669",
    highlightDark: "#BACA2B",
    coordLight: "#4B6435",
    coordDark: "#EEEED2",
    frame: "#4E6837",
  },
  icy_blue: {
    key: "icy_blue",
    labelAr: "أزرق جليدي",
    light: "#EAE9D2",
    dark: "#4B7399",
    highlightLight: "#98E2F5",
    highlightDark: "#45B3D6",
    coordLight: "#355573",
    coordDark: "#EAE9D2",
    frame: "#355370",
  },
  walnut: {
    key: "walnut",
    labelAr: "جوزي فاخر",
    light: "#E6D3B3",
    dark: "#8B5A3C",
    highlightLight: "#F5DC79",
    highlightDark: "#C4953A",
    coordLight: "#653E26",
    coordDark: "#F2E4CC",
    frame: "#5A3722",
  },
  marble: {
    key: "marble",
    labelAr: "رخامي مصقول",
    light: "#E8ECEF",
    dark: "#5C6773",
    highlightLight: "#87E8DE",
    highlightDark: "#38A89D",
    coordLight: "#3B444E",
    coordDark: "#F1F5F8",
    frame: "#3D4650",
  },
  midnight_violet: {
    key: "midnight_violet",
    labelAr: "بنفسجي ليلي",
    light: "#DDD6FE",
    dark: "#4C3F78",
    highlightLight: "#C4B5FD",
    highlightDark: "#7C5FD4",
    coordLight: "#372C5B",
    coordDark: "#EDE9FE",
    frame: "#322852",
  },
  amber_sand: {
    key: "amber_sand",
    labelAr: "رملي ذهبي",
    light: "#F3E5AB",
    dark: "#B07D4F",
    highlightLight: "#FCE67B",
    highlightDark: "#D4A338",
    coordLight: "#78502C",
    coordDark: "#FAF0CA",
    frame: "#7A522E",
  },
  petrol: {
    key: "petrol",
    labelAr: "أزرق المِرقاب",
    light: "#DCE9F0",
    dark: "#3A6E8C",
    highlightLight: "#77E8E6",
    highlightDark: "#24A3AA",
    coordLight: "#1F4B66",
    coordDark: "#EAF5FA",
    frame: "#264B63",
  },
  emerald: {
    key: "emerald",
    labelAr: "زمردي",
    light: "#E6EED4",
    dark: "#5E8B5A",
    highlightLight: "#F2EB8A",
    highlightDark: "#B2BD44",
    coordLight: "#3F643C",
    coordDark: "#F2F7E9",
    frame: "#3E5F3B",
  },
  slate: {
    key: "slate",
    labelAr: "رمادي هندسي",
    light: "#E2E8F0",
    dark: "#53687E",
    highlightLight: "#7FE4E6",
    highlightDark: "#25969C",
    coordLight: "#364657",
    coordDark: "#F1F5F9",
    frame: "#384757",
  },
};

export interface PieceStyleMeta {
  key: PieceStyleKey;
  labelAr: string;
}

export const PIECE_STYLES: Record<PieceStyleKey, PieceStyleMeta> = {
  classic: { key: "classic", labelAr: "كلاسيكي" },
  staunton: { key: "staunton", labelAr: "ستاونتن" },
  modern: { key: "modern", labelAr: "حديث" },
  neo: { key: "neo", labelAr: "نيو حديث" },
  alpha: { key: "alpha", labelAr: "ألفا هندسي" },
  royal: { key: "royal", labelAr: "ملكي ثلاثي الأبعاد" },
  minimal: { key: "minimal", labelAr: "مينيمال بسيط" },
  classic_outline: { key: "classic_outline", labelAr: "Classic Outline" },
  royal_gold: { key: "royal_gold", labelAr: "Royal Gold" },
};

export interface SoundPackMeta {
  key: SoundPackKey;
  labelAr: string;
}

export const SOUND_PACKS: Record<SoundPackKey, SoundPackMeta> = {
  classic_wood: { key: "classic_wood", labelAr: "خشب كلاسيكي" },
  crisp_modern: { key: "crisp_modern", labelAr: "عصري حاد" },
  soft_minimal: { key: "soft_minimal", labelAr: "هادئ ناعم" },
  arcade_retro: { key: "arcade_retro", labelAr: "ريترو رقمي" },
};

export interface UserPreferences {
  language: AppLanguage;
  boardTheme: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundPack: SoundPackKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showCoordinates: boolean;
  showBestMoveArrow: boolean;
  analysisMode: AnalysisMode;
  analysisDepth: number;
  boardSizePx: number | null;
  geminiModel: string;
  linkedLichessUsername: string | null;
  linkedChessComUsername: string | null;
  selectedCoachId: CoachPersonaId;
  coachUseGif: boolean;
  showCoachAvatar: boolean;
  premovesEnabled: boolean;
  addedOpeningIds: string[];
}

export type StudioPreferences = UserPreferences;

const PREFS_KEY = "mirqab_chess_prefs_v1";
const HISTORY_KEY = "mirqab_chess_history_v1";

export const MIN_BOARD_SIZE_PX = 340;
export const MAX_BOARD_SIZE_PX = 820;

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_MODEL_OPTIONS = [
  { id: "gemini-3.5-flash-lite", labelKey: "settings.aiModelLite" },
  { id: "gemini-3.5-flash", labelKey: "settings.aiModelFlash" },
  { id: "gemini-4-hydrogen", labelKey: "settings.aiModelHydrogen" },
] as const;

export function sanitizeGeminiModel(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_GEMINI_MODEL;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length < 3 || trimmed.length > 64) {
    return DEFAULT_GEMINI_MODEL;
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return trimmed;
}

export function clampBoardSizePx(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(
    Math.max(MIN_BOARD_SIZE_PX, Math.min(MAX_BOARD_SIZE_PX, value))
  );
}

export function clampAnalysisDepth(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 11;
  return Math.round(Math.max(1, Math.min(30, value)));
}

export function isValidAppLanguage(value: unknown): value is AppLanguage {
  return value === "en" || value === "fr" || value === "ar";
}

export function sanitizeLinkedUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(trimmed)) return null;
  return trimmed;
}

export const DEFAULT_ADDED_OPENING_IDS: readonly string[] = [
  "kings_gambit",
  "italian_game",
  "queens_gambit",
  "three_knights",
  "london_system",
  "sicilian_defense",
  "caro_kann",
  "french_defense",
];

export const MAX_ADDED_OPENING_IDS = 50;

export function sanitizeAddedOpeningIds(
  value: unknown,
  fallback: readonly string[] = DEFAULT_ADDED_OPENING_IDS
): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= MAX_ADDED_OPENING_IDS) break;
  }
  return out;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: "en",
  boardTheme: "wood",
  pieceStyle: "classic",
  soundPack: "classic_wood",
  soundEnabled: true,
  animationsEnabled: true,
  showCoordinates: true,
  showBestMoveArrow: true,
  analysisMode: "standard",
  analysisDepth: 11,
  boardSizePx: null,
  geminiModel: DEFAULT_GEMINI_MODEL,
  linkedLichessUsername: null,
  linkedChessComUsername: null,
  selectedCoachId: DEFAULT_COACH_ID,
  coachUseGif: true,
  showCoachAvatar: true,
  premovesEnabled: true,
  addedOpeningIds: [...DEFAULT_ADDED_OPENING_IDS],
};

export function sanitizeUserPreferences(
  parsed: Partial<UserPreferences> | Record<string, unknown>,
  fallback: UserPreferences = DEFAULT_PREFERENCES
): UserPreferences {
  return {
    language: isValidAppLanguage(parsed.language)
      ? parsed.language
      : fallback.language,
    boardTheme:
      typeof parsed.boardTheme === "string" && parsed.boardTheme in BOARD_THEMES
        ? (parsed.boardTheme as BoardThemeKey)
        : fallback.boardTheme,
    pieceStyle:
      typeof parsed.pieceStyle === "string" && parsed.pieceStyle in PIECE_STYLES
        ? (parsed.pieceStyle as PieceStyleKey)
        : fallback.pieceStyle,
    soundPack:
      typeof parsed.soundPack === "string" && parsed.soundPack in SOUND_PACKS
        ? (parsed.soundPack as SoundPackKey)
        : fallback.soundPack,
    soundEnabled:
      typeof parsed.soundEnabled === "boolean"
        ? parsed.soundEnabled
        : fallback.soundEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === "boolean"
        ? parsed.animationsEnabled
        : fallback.animationsEnabled,
    showCoordinates:
      typeof parsed.showCoordinates === "boolean"
        ? parsed.showCoordinates
        : fallback.showCoordinates,
    showBestMoveArrow:
      typeof parsed.showBestMoveArrow === "boolean"
        ? parsed.showBestMoveArrow
        : fallback.showBestMoveArrow,
    analysisMode:
      parsed.analysisMode === "deep" || parsed.analysisMode === "standard"
        ? parsed.analysisMode
        : fallback.analysisMode,
    analysisDepth:
      typeof parsed.analysisDepth === "number" &&
      Number.isFinite(parsed.analysisDepth)
        ? clampAnalysisDepth(parsed.analysisDepth)
        : fallback.analysisDepth,
    boardSizePx:
      parsed.boardSizePx === null || typeof parsed.boardSizePx === "number"
        ? clampBoardSizePx(parsed.boardSizePx)
        : fallback.boardSizePx,
    geminiModel:
      typeof parsed.geminiModel === "string"
        ? sanitizeGeminiModel(parsed.geminiModel)
        : fallback.geminiModel,
    linkedLichessUsername:
      parsed.linkedLichessUsername === null
        ? null
        : typeof parsed.linkedLichessUsername === "string"
          ? sanitizeLinkedUsername(parsed.linkedLichessUsername)
          : fallback.linkedLichessUsername,
    linkedChessComUsername:
      parsed.linkedChessComUsername === null
        ? null
        : typeof parsed.linkedChessComUsername === "string"
          ? sanitizeLinkedUsername(parsed.linkedChessComUsername)
          : fallback.linkedChessComUsername,
    selectedCoachId:
      typeof parsed.selectedCoachId === "string"
        ? sanitizeCoachId(parsed.selectedCoachId)
        : fallback.selectedCoachId,
    coachUseGif:
      typeof parsed.coachUseGif === "boolean"
        ? parsed.coachUseGif
        : fallback.coachUseGif,
    showCoachAvatar:
      typeof parsed.showCoachAvatar === "boolean"
        ? parsed.showCoachAvatar
        : fallback.showCoachAvatar,
    premovesEnabled:
      typeof parsed.premovesEnabled === "boolean"
        ? parsed.premovesEnabled
        : fallback.premovesEnabled,
    addedOpeningIds: Array.isArray(parsed.addedOpeningIds)
      ? sanitizeAddedOpeningIds(parsed.addedOpeningIds, fallback.addedOpeningIds)
      : [...fallback.addedOpeningIds],
  };
}

export function loadPreferences(): UserPreferences {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_PREFERENCES;
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return sanitizeUserPreferences(parsed, DEFAULT_PREFERENCES);
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedReviews(): GameReviewResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReviewToHistory(review: GameReviewResult): GameReviewResult[] {
  const prevList = loadSavedReviews();
  const prevMatch = prevList.find(
    (r) => r.id === review.id || r.pgn.trim() === review.pgn.trim()
  );
  const normalizedReview: GameReviewResult = {
    ...review,
    isFavorite:
      typeof review.isFavorite === "boolean"
        ? review.isFavorite
        : Boolean(prevMatch?.isFavorite),
    analysisMode:
      review.analysisMode ?? (review.depth >= 16 ? "deep" : "standard"),
  };
  const existing = prevList.filter(
    (r) => r.id !== review.id && r.pgn.trim() !== review.pgn.trim()
  );
  const next = [normalizedReview, ...existing].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function toggleReviewFavoriteInHistory(
  review: GameReviewResult,
  isFavorite: boolean
): GameReviewResult[] {
  const existing = loadSavedReviews();
  const found = existing.some(
    (r) => r.id === review.id || r.pgn.trim() === review.pgn.trim()
  );
  const updatedReview: GameReviewResult = {
    ...review,
    isFavorite,
  };
  const next = found
    ? existing.map((r) =>
        r.id === review.id || r.pgn.trim() === review.pgn.trim()
          ? { ...r, isFavorite }
          : r
      )
    : [updatedReview, ...existing].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteReviewFromHistory(id: string): GameReviewResult[] {
  const next = loadSavedReviews().filter((r) => r.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function triggerTone(
  ctx: AudioContext,
  startAt: number,
  duration: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  gainPeak: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startAt);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      startAt + duration
    );
  }
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0008, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.01);
}

function triggerFilteredNoise(
  ctx: AudioContext,
  startAt: number,
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gainPeak: number
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, startAt);
  filter.Q.setValueAtTime(q, startAt);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0008, startAt + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(startAt);
  src.stop(startAt + duration + 0.01);
}

export function playChessSound(
  type: ChessSoundType,
  enabledOrPack: boolean | SoundPackKey = true,
  soundPack: SoundPackKey = "classic_wood"
): void {
  const enabled = typeof enabledOrPack === "boolean" ? enabledOrPack : true;
  const pack: SoundPackKey =
    typeof enabledOrPack === "string" ? enabledOrPack : soundPack;
  if (!enabled || typeof window === "undefined") return;

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }

    const ctx = audioCtx;
    const now = ctx.currentTime;

    // Classification audio cues (work uniformly across packs)
    if (type === "brilliant") {
      const onset = now + 0.05;
      triggerTone(ctx, onset, 0.14, "sine", 880, 920, 0.055);
      triggerTone(ctx, onset + 0.065, 0.2, "triangle", 1318.5, 1340, 0.06);
      return;
    }

    if (type === "blunder") {
      const onset = now + 0.04;
      triggerTone(ctx, onset, 0.15, "sine", 125, 58, 0.09);
      triggerFilteredNoise(ctx, onset, 0.09, "lowpass", 240, 1.2, 0.05);
      return;
    }

    if (pack === "crisp_modern") {
      if (type === "capture") {
        triggerFilteredNoise(ctx, now, 0.032, "bandpass", 2100, 1.8, 0.14);
        triggerTone(ctx, now, 0.055, "triangle", 520, 145, 0.15);
      } else if (type === "check") {
        triggerFilteredNoise(ctx, now, 0.025, "highpass", 1800, 1.0, 0.09);
        triggerTone(ctx, now, 0.12, "sine", 740, 520, 0.13);
      } else if (type === "castle") {
        triggerFilteredNoise(ctx, now, 0.02, "bandpass", 1700, 1.6, 0.1);
        triggerTone(ctx, now, 0.04, "sine", 420, 190, 0.11);
        triggerFilteredNoise(ctx, now + 0.058, 0.022, "bandpass", 1900, 1.6, 0.11);
        triggerTone(ctx, now + 0.058, 0.045, "sine", 480, 220, 0.11);
      } else if (type === "end") {
        triggerTone(ctx, now, 0.12, "sine", 587.3, 587.3, 0.1);
        triggerTone(ctx, now + 0.08, 0.18, "sine", 880, 880, 0.11);
      } else {
        triggerFilteredNoise(ctx, now, 0.022, "bandpass", 1650, 1.8, 0.1);
        triggerTone(ctx, now, 0.04, "sine", 430, 185, 0.11);
      }
      return;
    }

    if (pack === "soft_minimal") {
      if (type === "capture") {
        triggerTone(ctx, now, 0.06, "sine", 280, 125, 0.085);
        triggerFilteredNoise(ctx, now, 0.03, "lowpass", 650, 0.8, 0.04);
      } else if (type === "check") {
        triggerTone(ctx, now, 0.14, "sine", 460, 390, 0.075);
      } else if (type === "castle") {
        triggerTone(ctx, now, 0.045, "sine", 250, 140, 0.06);
        triggerTone(ctx, now + 0.075, 0.045, "sine", 290, 160, 0.06);
      } else if (type === "end") {
        triggerTone(ctx, now, 0.2, "sine", 392, 349.2, 0.075);
      } else {
        triggerTone(ctx, now, 0.045, "sine", 260, 140, 0.065);
      }
      return;
    }

    if (pack === "arcade_retro") {
      if (type === "capture") {
        triggerTone(ctx, now, 0.075, "square", 560, 190, 0.065);
        triggerTone(ctx, now + 0.025, 0.055, "triangle", 320, 120, 0.08);
      } else if (type === "check") {
        triggerTone(ctx, now, 0.06, "square", 660, 740, 0.06);
        triggerTone(ctx, now + 0.055, 0.09, "square", 880, 880, 0.065);
      } else if (type === "castle") {
        triggerTone(ctx, now, 0.045, "square", 370, 440, 0.055);
        triggerTone(ctx, now + 0.055, 0.06, "square", 520, 620, 0.06);
      } else if (type === "end") {
        triggerTone(ctx, now, 0.08, "triangle", 523.2, 523.2, 0.09);
        triggerTone(ctx, now + 0.075, 0.08, "triangle", 659.2, 659.2, 0.09);
        triggerTone(ctx, now + 0.15, 0.15, "triangle", 784, 784, 0.1);
      } else {
        triggerTone(ctx, now, 0.048, "triangle", 390, 470, 0.085);
      }
      return;
    }

    // Default: classic_wood (Warm resonant wooden thock/clack)
    if (type === "capture") {
      triggerFilteredNoise(ctx, now, 0.048, "bandpass", 920, 2.2, 0.14);
      triggerTone(ctx, now, 0.08, "triangle", 250, 95, 0.17);
    } else if (type === "check") {
      triggerFilteredNoise(ctx, now, 0.032, "bandpass", 780, 2.0, 0.09);
      triggerTone(ctx, now, 0.14, "triangle", 520, 350, 0.15);
    } else if (type === "castle") {
      triggerFilteredNoise(ctx, now, 0.032, "bandpass", 560, 2.4, 0.1);
      triggerTone(ctx, now, 0.055, "triangle", 210, 100, 0.13);
      triggerFilteredNoise(ctx, now + 0.068, 0.035, "bandpass", 640, 2.4, 0.11);
      triggerTone(ctx, now + 0.068, 0.06, "triangle", 255, 115, 0.13);
    } else if (type === "end") {
      triggerTone(ctx, now, 0.16, "triangle", 330, 320, 0.12);
      triggerTone(ctx, now + 0.06, 0.22, "sine", 495, 490, 0.11);
    } else {
      triggerFilteredNoise(ctx, now, 0.036, "bandpass", 560, 2.5, 0.11);
      triggerTone(ctx, now, 0.055, "triangle", 195, 95, 0.13);
    }
  } catch {
    // ignore WebAudio failures
  }
}
