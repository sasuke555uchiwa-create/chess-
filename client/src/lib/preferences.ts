import type { GameReviewResult } from "@shared/chess";

export type BoardThemeKey = "wood" | "petrol" | "emerald" | "slate";
export type PieceStyleKey = "classic" | "staunton" | "modern";

export interface BoardTheme {
  key: BoardThemeKey;
  labelAr: string;
  light: string;
  dark: string;
  highlightLight: string;
  highlightDark: string;
  coordLight: string;
  coordDark: string;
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
  },
};

export interface StudioPreferences {
  boardTheme: BoardThemeKey;
  pieceStyle: PieceStyleKey;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showBestMoveArrow: boolean;
  analysisDepth: number;
}

const PREFS_KEY = "mirqab_chess_prefs_v1";
const HISTORY_KEY = "mirqab_chess_history_v1";

export const DEFAULT_PREFERENCES: StudioPreferences = {
  boardTheme: "wood",
  pieceStyle: "classic",
  soundEnabled: true,
  animationsEnabled: true,
  showBestMoveArrow: true,
  analysisDepth: 12,
};

export function loadPreferences(): StudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      boardTheme:
        parsed.boardTheme && parsed.boardTheme in BOARD_THEMES
          ? parsed.boardTheme
          : DEFAULT_PREFERENCES.boardTheme,
      pieceStyle:
        parsed.pieceStyle === "classic" ||
        parsed.pieceStyle === "staunton" ||
        parsed.pieceStyle === "modern"
          ? parsed.pieceStyle
          : DEFAULT_PREFERENCES.pieceStyle,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: StudioPreferences): void {
  try {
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
  const existing = loadSavedReviews().filter((r) => r.id !== review.id);
  const next = [review, ...existing].slice(0, 15);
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

export function playChessSound(
  type: "move" | "capture" | "check" | "castle" | "end",
  enabled: boolean
): void {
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

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "capture") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === "check") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "castle") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.setValueAtTime(340, now + 0.05);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  } catch {
    // ignore WebAudio failures
  }
}
