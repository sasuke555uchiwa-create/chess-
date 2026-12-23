import { describe, expect, it } from "vitest";
import { pickAnnotationColor } from "../components/ChessBoard";
import {
  findNextCriticalPly,
  findPrevCriticalPly,
  isEditableTarget,
  resolveChessHotkeyAction,
} from "./useChessHotkeys";

describe("useChessHotkeys helpers", () => {
  it("resolves navigation, board control, and help hotkeys accurately", () => {
    expect(resolveChessHotkeyAction({ key: "ArrowRight" })).toBe("nextMove");
    expect(resolveChessHotkeyAction({ key: "ArrowLeft" })).toBe("prevMove");
    expect(resolveChessHotkeyAction({ key: "ArrowUp" })).toBe("firstMove");
    expect(resolveChessHotkeyAction({ key: "Home" })).toBe("firstMove");
    expect(resolveChessHotkeyAction({ key: "ArrowDown" })).toBe("lastMove");
    expect(resolveChessHotkeyAction({ key: "End" })).toBe("lastMove");
    expect(resolveChessHotkeyAction({ key: " " })).toBe("playBestMove");

    expect(resolveChessHotkeyAction({ key: "]" })).toBe("nextCritical");
    expect(resolveChessHotkeyAction({ key: "n" })).toBe("nextCritical");
    expect(resolveChessHotkeyAction({ key: "[" })).toBe("prevCritical");
    expect(resolveChessHotkeyAction({ key: "p" })).toBe("prevCritical");

    expect(resolveChessHotkeyAction({ key: "x" })).toBe("flipBoard");
    expect(resolveChessHotkeyAction({ key: "F" })).toBe("flipBoard");
    expect(resolveChessHotkeyAction({ key: "z" })).toBe("toggleFocusMode");
    expect(resolveChessHotkeyAction({ key: "b" })).toBe("toggleBestArrow");
    expect(resolveChessHotkeyAction({ key: "a" })).toBe("toggleAutoPlay");
    expect(resolveChessHotkeyAction({ key: "m" })).toBe("toggleMute");

    expect(resolveChessHotkeyAction({ key: "C", shiftKey: true })).toBe("copyFen");
    expect(resolveChessHotkeyAction({ key: "c" })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "?", shiftKey: true })).toBe("openHelp");
    expect(resolveChessHotkeyAction({ key: "/", shiftKey: true })).toBe("openHelp");
    expect(resolveChessHotkeyAction({ key: "Escape" })).toBe("escape");
  });

  it("ignores bare-letter and arrow shortcuts when focus is inside editable inputs", () => {
    const input = { tagName: "INPUT", isContentEditable: false };
    const textarea = { tagName: "TEXTAREA", isContentEditable: false };
    const select = { tagName: "SELECT", isContentEditable: false };
    const editable = { tagName: "DIV", isContentEditable: true };

    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
    expect(isEditableTarget(select)).toBe(true);
    expect(isEditableTarget(editable)).toBe(true);
    expect(isEditableTarget({ tagName: "BUTTON", isContentEditable: false })).toBe(false);

    expect(resolveChessHotkeyAction({ key: "x", target: input })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "ArrowRight", target: textarea })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "?", shiftKey: true, target: input })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "z", target: editable })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "Escape", target: input })).toBe("escape");
  });

  it("ignores shortcuts when Ctrl, Meta, or Alt modifiers are pressed", () => {
    expect(resolveChessHotkeyAction({ key: "c", ctrlKey: true })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "c", metaKey: true, shiftKey: true })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "x", ctrlKey: true })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "z", metaKey: true })).toBeNull();
    expect(resolveChessHotkeyAction({ key: "ArrowLeft", altKey: true })).toBeNull();
  });

  it("respects boardEnabled=false while preserving help and escape when allowed", () => {
    expect(
      resolveChessHotkeyAction(
        { key: "x" },
        { boardEnabled: false, helpAllowed: true }
      )
    ).toBeNull();
    expect(
      resolveChessHotkeyAction(
        { key: "?" },
        { boardEnabled: false, helpAllowed: true }
      )
    ).toBe("openHelp");
    expect(
      resolveChessHotkeyAction(
        { key: "?" },
        { boardEnabled: false, helpAllowed: false }
      )
    ).toBeNull();
    expect(
      resolveChessHotkeyAction(
        { key: "Escape" },
        { boardEnabled: false, helpAllowed: false }
      )
    ).toBe("escape");
  });

  it("steps cleanly to next and previous critical plies with wrap-around", () => {
    const criticalPlies = [29, 12, 19, 25];
    expect(findNextCriticalPly(criticalPlies, 0)).toBe(12);
    expect(findNextCriticalPly(criticalPlies, 12)).toBe(19);
    expect(findNextCriticalPly(criticalPlies, 29)).toBe(12);
    expect(findNextCriticalPly([], 5)).toBeNull();

    expect(findPrevCriticalPly(criticalPlies, 35)).toBe(29);
    expect(findPrevCriticalPly(criticalPlies, 25)).toBe(19);
    expect(findPrevCriticalPly(criticalPlies, 12)).toBe(29);
    expect(findPrevCriticalPly(null, 5)).toBeNull();
  });

  it("picks Chess.com right-click annotation colors accurately", () => {
    expect(pickAnnotationColor({})).toBe("#EF4444"); // Red default
    expect(pickAnnotationColor({ shiftKey: true })).toBe("#22C55E"); // Green
    expect(pickAnnotationColor({ ctrlKey: true })).toBe("#22C55E"); // Green
    expect(pickAnnotationColor({ metaKey: true })).toBe("#22C55E"); // Green
    expect(pickAnnotationColor({ altKey: true })).toBe("#38BDF8"); // Blue
  });
});
