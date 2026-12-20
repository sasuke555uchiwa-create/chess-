import { describe, expect, it } from "vitest";
import { CLASSIFICATION_META, type AnalyzedMove } from "@shared/chess";
import { classifyMove } from "./chessEngine";
import {
  extractMoveClocksFromPgn,
  formatMoveTimeSpent,
  isTimeTroubleClock,
  parsePgnGame,
} from "./pgnUtils";
import {
  buildTacticalArrowSequence,
  resolveMoveClockEntries,
} from "./reviewVisuals";

function makeAnalyzedMove(overrides: Partial<AnalyzedMove>): AnalyzedMove {
  return {
    ply: 1,
    moveNumber: 1,
    color: "w",
    san: "e4",
    uci: "e2e4",
    from: "e2",
    to: "e4",
    fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    fenAfter: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    evalBefore: { cp: 30, mate: null },
    evalAfter: { cp: 15, mate: null },
    bestMoveUci: "d2d4",
    bestMoveSan: "d4",
    bestReplyUci: "e7e5",
    bestReplySan: "e5",
    pvSan: ["d4", "d5"],
    pvUci: ["d2d4", "d7d5"],
    replyPvSan: ["e5", "Nf3"],
    replyPvUci: ["e7e5", "g1f3"],
    cpLoss: 15,
    classification: "good",
    explanationAr: "",
    ...overrides,
  };
}

describe("Game Review Visual Cues", () => {
  it("defines purple !? tricky classification metadata across en/fr/ar", () => {
    expect(CLASSIFICATION_META.tricky.symbol).toBe("!?");
    expect(CLASSIFICATION_META.tricky.color).toBe("#A855F7");
    expect(CLASSIFICATION_META.tricky.labelEn).toBe("Tricky");
    expect(CLASSIFICATION_META.tricky.labelFr).toBe("Piégeux");
    expect(CLASSIFICATION_META.tricky.labelAr).toBe("مخادعة");
  });

  it("classifies playable sharp trap moves as tricky (!?) without flagging blunders", () => {
    const trickyMove = classifyMove({
      ply: 24,
      inOpeningBook: false,
      playedUci: "e8d8",
      bestMoveUci: "h4g3",
      winBefore: 56,
      winAfter: 51,
      cpLoss: 45,
      evalAfter: { cp: -10, mate: null },
      color: "b",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      isForced: false,
      isSacrifice: false,
      opponentReplyGap: 16,
      isSharpTactical: true,
    });
    expect(trickyMove).toBe("tricky");

    // A move dropping too much expected score must stay a mistake/blunder, not tricky
    const badMove = classifyMove({
      ply: 24,
      inOpeningBook: false,
      playedUci: "e8d8",
      bestMoveUci: "h4g3",
      winBefore: 60,
      winAfter: 35,
      cpLoss: 280,
      evalAfter: { cp: 200, mate: null },
      color: "b",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      isForced: false,
      isSacrifice: true,
      opponentReplyGap: 20,
      isSharpTactical: true,
    });
    expect(badMove).toBe("blunder");
  });

  it("extracts aligned PGN [%clk] timestamps ignoring variations and non-clock comments", () => {
    const pgn = `[Event "Blitz Test"]
[TimeControl "180+2"]
[Result "0-1"]

1. e4 {great opening} {[%clk 0:02:55.1]} e5 {[%clk 0:02:58.0]} (1... c5 {[%clk 0:01:00]}) 2. Nf3 {[%clk 0:02:42.2]} Nc6 {[%clk 0:02:55.3]} 3. Bb5 {[%clk 0:00:12.0]} a6 {[%clk 0:02:50.0]} 0-1`;

    const extracted = extractMoveClocksFromPgn(pgn);
    expect(extracted.baseSeconds).toBe(180);
    expect(extracted.incrementSeconds).toBe(2);
    expect(extracted.clocksSec).toEqual([175.1, 178, 162.2, 175.3, 12, 170]);
    expect(extracted.timeSpentSec).toEqual([4.9, 2, 14.9, 4.7, 152.2, 7.3]);

    expect(formatMoveTimeSpent(14.9)).toBe("14.9s");
    expect(formatMoveTimeSpent(4.7)).toBe("4.7s");
    expect(formatMoveTimeSpent(72)).toBe("1:12");
    expect(isTimeTroubleClock(12, 180)).toBe(true);
    expect(isTimeTroubleClock(120, 180)).toBe(false);

    const standardPgn = `[Event "Blitz Test"]
[TimeControl "180+2"]
[Result "0-1"]

1. e4 {[%clk 0:02:55.1]} 1... e5 {[%clk 0:02:58.0]} 2. Nf3 {[%clk 0:02:42.2]} 2... Nc6 {[%clk 0:02:55.3]} 3. Bb5 {[%clk 0:00:12.0]} 3... a6 {[%clk 0:02:50.0]} 0-1`;

    const parsed = parsePgnGame(standardPgn, "en");
    expect(parsed.moves[0].timeSpentSec).toBe(4.9);
    expect(parsed.moves[2].timeSpentSec).toBe(14.9);
    expect(parsed.moves[4].clockSec).toBe(12);

    // Fallback resolution from raw PGN flags time-trouble blunders cleanly
    const resolved = resolveMoveClockEntries(
      [
        makeAnalyzedMove({ ply: 5, moveNumber: 3, classification: "blunder" }),
      ],
      standardPgn
    );
    expect(resolved.hasAnyClockData).toBe(true);
    expect(resolved.byPly.get(5)?.isTimeTroubleBlunder).toBe(true);
  });

  it("builds 2-step primary + translucent secondary tactical arrows for !?, !!, and ??", () => {
    const trickyArrows = buildTacticalArrowSequence({
      analyzedMove: makeAnalyzedMove({
        classification: "tricky",
        bestReplyUci: "d8d1",
        replyPvUci: ["d8d1", "d1e2"],
      }),
      showBestMoveArrow: true,
    });
    expect(trickyArrows.threatArrow).toEqual({
      from: "d8",
      to: "d1",
      color: "amber",
    });
    expect(trickyArrows.secondaryArrows).toEqual([
      { from: "d1", to: "e2", color: "#F59E0B", opacity: 0.52 },
    ]);

    const brilliantArrows = buildTacticalArrowSequence({
      analyzedMove: makeAnalyzedMove({
        classification: "brilliant",
        bestReplyUci: "c4f7",
        replyPvUci: ["c4f7", "e8f7"],
      }),
      showBestMoveArrow: true,
    });
    expect(brilliantArrows.bestMoveArrow).toEqual({
      from: "c4",
      to: "f7",
      color: "#26C2A3",
    });
    expect(brilliantArrows.secondaryArrows).toEqual([
      { from: "e8", to: "f7", color: "#26C2A3", opacity: 0.48 },
    ]);

    const blunderArrows = buildTacticalArrowSequence({
      analyzedMove: makeAnalyzedMove({
        classification: "blunder",
        bestMoveUci: "g1f3",
        bestReplyUci: "d8h4",
        replyPvUci: ["d8h4", "h4f2"],
      }),
      showBestMoveArrow: true,
    });
    expect(blunderArrows.bestMoveArrow).toEqual({
      from: "g1",
      to: "f3",
      color: "#6BB644",
    });
    expect(blunderArrows.threatArrow).toEqual({
      from: "d8",
      to: "h4",
      color: "red",
    });
    expect(blunderArrows.secondaryArrows).toEqual([
      { from: "h4", to: "f2", color: "#EF4444", opacity: 0.48 },
    ]);

    // Hidden while user is retrying a mistake
    const hidden = buildTacticalArrowSequence({
      analyzedMove: makeAnalyzedMove({ classification: "blunder" }),
      showBestMoveArrow: true,
      isRetryingUnsolved: true,
    });
    expect(hidden.bestMoveArrow).toBeNull();
    expect(hidden.threatArrow).toBeNull();
    expect(hidden.secondaryArrows).toEqual([]);
  });
});
