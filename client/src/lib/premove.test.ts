import { describe, expect, it } from "vitest";
import {
  getPseudoLegalPremoveTargets,
  isPremovePromotionMove,
  tryValidateQueuedPremove,
} from "./premove";

const START_BLACK_TURN =
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("premove calculations and validation", () => {
  it("allows pawn forward, 2-step, and empty diagonal captures", () => {
    const targets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "d2", "w");
    expect(targets.slice().sort()).toEqual(["c3", "d3", "d4", "e3"]);
  });

  it("allows sliding pieces through blockers and onto occupied squares", () => {
    const targets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "d1", "w");
    expect(targets).toContain("d2");
    expect(targets).toContain("d4");
    expect(targets).toContain("h5");
    expect(targets).toContain("a4");
    expect(targets).not.toContain("d1");
  });

  it("includes castling squares for unmoved king and blocks opponent pieces", () => {
    const kingTargets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "e1", "w");
    expect(kingTargets).toContain("g1");
    expect(kingTargets).toContain("c1");
    expect(kingTargets).toContain("e2");
    expect(getPseudoLegalPremoveTargets(START_BLACK_TURN, "e7", "w")).toEqual([]);
  });

  it("validates legal premove recaptures and auto-promotes to queen", () => {
    const afterBotCapture =
      "rnbqkbnr/pppp1ppp/8/8/3pP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 2";
    const res = tryValidateQueuedPremove(
      afterBotCapture,
      { from: "d1", to: "d4" },
      "w"
    );
    expect(res).toEqual({ legal: true, from: "d1", to: "d4" });

    const promoFen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
    expect(isPremovePromotionMove(promoFen, "a7", "a8", "w")).toBe(true);
    const promoRes = tryValidateQueuedPremove(
      promoFen,
      { from: "a7", to: "a8" },
      "w"
    );
    expect(promoRes).toEqual({
      legal: true,
      from: "a7",
      to: "a8",
      promotion: "q",
    });
  });

  it("silently rejects illegal premoves after bot reply", () => {
    const afterBotNf6 =
      "rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2";
    expect(
      tryValidateQueuedPremove(afterBotNf6, { from: "e4", to: "d5" }, "w")
    ).toEqual({ legal: false });
    expect(
      tryValidateQueuedPremove(START_BLACK_TURN, { from: "g1", to: "f3" }, "w")
    ).toEqual({ legal: false });
  });
});
