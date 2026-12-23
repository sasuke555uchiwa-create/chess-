import { useEffect, useRef } from "react";

export type ChessHotkeyAction =
  | "escape"
  | "openHelp"
  | "nextMove"
  | "prevMove"
  | "firstMove"
  | "lastMove"
  | "nextCritical"
  | "prevCritical"
  | "flipBoard"
  | "toggleFocusMode"
  | "toggleBestArrow"
  | "toggleAutoPlay"
  | "toggleMute"
  | "playBestMove"
  | "copyFen";

export interface HotkeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  target?: {
    tagName?: string;
    isContentEditable?: boolean;
  } | null;
}

export function isEditableTarget(
  target: HotkeyEventLike["target"] | EventTarget | null | undefined
): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function findNextCriticalPly(
  criticalPlies: readonly number[] | undefined | null,
  currentPly: number
): number | null {
  if (!criticalPlies || criticalPlies.length === 0) return null;
  const sorted = [...criticalPlies]
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const next = sorted.find((p) => p > currentPly);
  return next ?? sorted[0];
}

export function findPrevCriticalPly(
  criticalPlies: readonly number[] | undefined | null,
  currentPly: number
): number | null {
  if (!criticalPlies || criticalPlies.length === 0) return null;
  const sorted = [...criticalPlies]
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i] < currentPly) {
      return sorted[i];
    }
  }
  return sorted[sorted.length - 1];
}

export function resolveChessHotkeyAction(
  e: HotkeyEventLike,
  options?: {
    boardEnabled?: boolean;
    helpAllowed?: boolean;
  }
): ChessHotkeyAction | null {
  const boardEnabled = options?.boardEnabled ?? true;
  const helpAllowed = options?.helpAllowed ?? true;

  if (e.key === "Escape") {
    return "escape";
  }

  // Ignore all other shortcuts while typing inside form inputs / editable surfaces
  if (isEditableTarget(e.target)) {
    return null;
  }

  // Never intercept browser/system Cmd/Ctrl/Alt combos (Cmd+K, Ctrl+C, Cmd+R, etc.)
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return null;
  }

  // `?` Help Modal toggle (Shift+/ or literal `?` / Arabic `؟`)
  if (
    helpAllowed &&
    (e.key === "?" ||
      e.key === "؟" ||
      (e.key === "/" && Boolean(e.shiftKey)))
  ) {
    return "openHelp";
  }

  if (!boardEnabled) {
    return null;
  }

  // Shift+C: Copy FEN
  if (e.shiftKey && e.key.toLowerCase() === "c") {
    return "copyFen";
  }

  // Avoid treating unexpected Shift+letter combos as bare-letter shortcuts
  if (e.shiftKey) {
    return null;
  }

  switch (e.key) {
    case "ArrowRight":
      return "nextMove";
    case "ArrowLeft":
      return "prevMove";
    case "ArrowUp":
    case "Home":
      return "firstMove";
    case "ArrowDown":
    case "End":
      return "lastMove";
    case " ":
      return "playBestMove";
    case "]":
      return "nextCritical";
    case "[":
      return "prevCritical";
    default:
      break;
  }

  const lower = e.key.toLowerCase();
  switch (lower) {
    case "n":
      return "nextCritical";
    case "p":
      return "prevCritical";
    case "x":
    case "f":
      return "flipBoard";
    case "z":
      return "toggleFocusMode";
    case "b":
      return "toggleBestArrow";
    case "a":
      return "toggleAutoPlay";
    case "m":
      return "toggleMute";
    default:
      return null;
  }
}

export interface UseChessHotkeysOptions {
  boardEnabled: boolean;
  helpAllowed: boolean;
  onEscape: () => boolean | void;
  onToggleHelp: () => void;
  onNextMove: () => void;
  onPrevMove: () => void;
  onFirstMove: () => void;
  onLastMove: () => void;
  onNextCritical: () => void;
  onPrevCritical: () => void;
  onFlipBoard: () => void;
  onToggleFocusMode: () => void;
  onToggleBestArrow: () => void;
  onToggleAutoPlay: () => void;
  onToggleMute: () => void;
  onPlayBestMove: () => void;
  onCopyFen: () => void;
}

export function useChessHotkeys(options: UseChessHotkeysOptions): void {
  const latestRef = useRef(options);
  latestRef.current = options;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const opts = latestRef.current;
      const action = resolveChessHotkeyAction(
        {
          key: e.key,
          code: e.code,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          shiftKey: e.shiftKey,
          target: e.target as HotkeyEventLike["target"],
        },
        {
          boardEnabled: opts.boardEnabled,
          helpAllowed: opts.helpAllowed,
        }
      );

      if (!action) return;

      if (action === "escape") {
        const handled = opts.onEscape();
        if (handled) {
          e.preventDefault();
        }
        return;
      }

      e.preventDefault();

      switch (action) {
        case "openHelp":
          opts.onToggleHelp();
          break;
        case "nextMove":
          opts.onNextMove();
          break;
        case "prevMove":
          opts.onPrevMove();
          break;
        case "firstMove":
          opts.onFirstMove();
          break;
        case "lastMove":
          opts.onLastMove();
          break;
        case "nextCritical":
          opts.onNextCritical();
          break;
        case "prevCritical":
          opts.onPrevCritical();
          break;
        case "flipBoard":
          opts.onFlipBoard();
          break;
        case "toggleFocusMode":
          opts.onToggleFocusMode();
          break;
        case "toggleBestArrow":
          opts.onToggleBestArrow();
          break;
        case "toggleAutoPlay":
          opts.onToggleAutoPlay();
          break;
        case "toggleMute":
          opts.onToggleMute();
          break;
        case "playBestMove":
          opts.onPlayBestMove();
          break;
        case "copyFen":
          opts.onCopyFen();
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
