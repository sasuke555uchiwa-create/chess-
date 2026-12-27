import test from "node:test";
import assert from "node:assert/strict";
import {
  getPseudoLegalPremoveTargets,
  isPremovePromotionMove,
  tryValidateQueuedPremove,
} from "./premove";

const START_BLACK_TURN =
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

test("getPseudoLegalPremoveTargets allows pawn forward, 2-step, and empty diagonal captures", () => {
  const targets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "d2", "w");
  assert.deepEqual(targets.sort(), ["c3", "d3", "d4", "e3"].sort());
});

test("getPseudoLegalPremoveTargets allows sliding pieces through blockers and onto occupied squares", () => {
  const targets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "d1", "w");
  assert.ok(targets.includes("d2"));
  assert.ok(targets.includes("d4"));
  assert.ok(targets.includes("h5"));
  assert.ok(targets.includes("a4"));
  assert.ok(!targets.includes("d1"));
});

test("getPseudoLegalPremoveTargets includes castling squares for unmoved king and blocks opponent pieces", () => {
  const kingTargets = getPseudoLegalPremoveTargets(START_BLACK_TURN, "e1", "w");
  assert.ok(kingTargets.includes("g1"));
  assert.ok(kingTargets.includes("c1"));
  assert.ok(kingTargets.includes("e2"));
  assert.deepEqual(getPseudoLegalPremoveTargets(START_BLACK_TURN, "e7", "w"), []);
});

test("tryValidateQueuedPremove executes legal premove immediately (including recapture and auto-queen)", () => {
  const afterBotCapture =
    "rnbqkbnr/pppp1ppp/8/8/3pP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 2";
  const res = tryValidateQueuedPremove(
    afterBotCapture,
    { from: "d1", to: "d4" },
    "w"
  );
  assert.equal(res.legal, true);
  if (res.legal) {
    assert.equal(res.from, "d1");
    assert.equal(res.to, "d4");
  }

  const promoFen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
  assert.equal(isPremovePromotionMove(promoFen, "a7", "a8", "w"), true);
  const promoRes = tryValidateQueuedPremove(
    promoFen,
    { from: "a7", to: "a8" },
    "w"
  );
  assert.equal(promoRes.legal, true);
  if (promoRes.legal) {
    assert.equal(promoRes.promotion, "q");
  }
});

test("tryValidateQueuedPremove silently rejects illegal premoves after bot reply", () => {
  const afterBotNf6 =
    "rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2";
  const illegalPawnDiag = tryValidateQueuedPremove(
    afterBotNf6,
    { from: "e4", to: "d5" },
    "w"
  );
  assert.deepEqual(illegalPawnDiag, { legal: false });

  assert.deepEqual(
    tryValidateQueuedPremove(START_BLACK_TURN, { from: "g1", to: "f3" }, "w"),
    { legal: false }
  );
});
