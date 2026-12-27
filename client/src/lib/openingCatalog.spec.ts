import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  buildCatalogOpeningCourse,
  WORLD_OPENING_CATALOG,
} from "./openingCatalog";
import {
  ENDGAMES_PATH_COURSE,
  FUNDAMENTALS_PATH_COURSE,
} from "./masteryPaths";
import {
  DEFAULT_ADDED_OPENING_IDS,
  MAX_ADDED_OPENING_IDS,
  sanitizeAddedOpeningIds,
} from "./preferences";
import {
  createEmptyCourseProgress,
  ENDGAMES_PATH_TIERS,
  FUNDAMENTALS_PATH_TIERS,
  type OpeningCourseDefinition,
} from "./openingCourses";

function assertCourseLegality(course: OpeningCourseDefinition): void {
  assert.ok(course.nodes.length > 0, `Course ${course.id} must have nodes`);

  for (const node of course.nodes) {
    assert.ok(node.title.en && node.title.fr && node.title.ar, `Missing localized title on ${course.id}/${node.id}`);
    const chess = node.setupFen ? new Chess(node.setupFen) : new Chess();
    for (const san of node.setupMovesSan) {
      const mv = chess.move(san);
      assert.ok(mv, `Illegal setup move "${san}" in ${course.id}/${node.id} (fen=${chess.fen()})`);
    }
    assert.ok(node.steps.length > 0, `Node ${course.id}/${node.id} must have at least 1 step`);
    for (const step of node.steps) {
      const cType = step.challengeType ?? "play_move";
      if (cType === "spot_square" || cType === "plan_quiz") {
        const clone = new Chess(chess.fen());
        const mv = clone.move(step.expectedSan);
        assert.ok(
          mv,
          `Illegal ${cType} expected move "${step.expectedSan}" in ${course.id}/${node.id} (fen=${chess.fen()})`
        );
        if (cType === "spot_square") {
          assert.ok(step.targetSquare, `Missing targetSquare in ${course.id}/${node.id}`);
        }
        continue;
      }
      const mv = chess.move(step.expectedSan);
      assert.ok(mv, `Illegal step move "${step.expectedSan}" in ${course.id}/${node.id} (fen=${chess.fen()})`);
      if (step.opponentReplySan) {
        const reply = chess.move(step.opponentReplySan);
        assert.ok(reply, `Illegal reply "${step.opponentReplySan}" in ${course.id}/${node.id} (fen=${chess.fen()})`);
      }
    }
  }

  for (const trap of course.criticalTraps) {
    const cBlunder = trap.setupFen ? new Chess(trap.setupFen) : new Chess();
    for (const san of trap.setupMovesSan) {
      assert.ok(cBlunder.move(san), `Illegal trap setup "${san}" in ${course.id}/${trap.id}`);
    }
    const baseFen = cBlunder.fen();
    assert.ok(cBlunder.move(trap.blunderSan), `Illegal trap blunder "${trap.blunderSan}" in ${course.id}/${trap.id} (fen=${baseFen})`);
    const cBest = new Chess(baseFen);
    assert.ok(cBest.move(trap.bestSan), `Illegal trap best "${trap.bestSan}" in ${course.id}/${trap.id} (fen=${baseFen})`);
  }

  for (const line of course.lines) {
    const cLine = line.setupFen ? new Chess(line.setupFen) : new Chess();
    for (const san of line.lineMovesSan) {
      assert.ok(cLine.move(san), `Illegal line move "${san}" in ${course.id}/${line.id} (fen=${cLine.fen()})`);
    }
  }
}

describe("World Openings Catalog (36 openings)", () => {
  it("contains 36 unique openings across Open/e4, Semi-Open, and Closed/Flank families", () => {
    assert.equal(WORLD_OPENING_CATALOG.length, 36);
    const ids = new Set(WORLD_OPENING_CATALOG.map((e) => e.id));
    assert.equal(ids.size, 36);

    const openCount = WORLD_OPENING_CATALOG.filter((e) => e.family === "open_e4").length;
    const semiCount = WORLD_OPENING_CATALOG.filter((e) => e.family === "semi_open").length;
    const closedCount = WORLD_OPENING_CATALOG.filter((e) => e.family === "closed_flank").length;

    assert.equal(openCount, 12);
    assert.equal(semiCount, 8);
    assert.equal(closedCount, 16);
  });

  it("generates 100% legal chess.js-verified drill courses for every catalog opening", () => {
    for (const entry of WORLD_OPENING_CATALOG) {
      const preview = new Chess();
      for (const san of entry.previewMovesSan) {
        assert.ok(preview.move(san), `Illegal preview move "${san}" for ${entry.id}`);
      }
      const course = buildCatalogOpeningCourse(entry);
      assertCourseLegality(course);
      const fresh = createEmptyCourseProgress(course.id);
      assert.equal(fresh.completedNodes.length, 0);
      assert.equal(fresh.xp, 0);
    }
  });
});

describe("Fundamentals & Endgames Unified Progressive Paths", () => {
  it("Fundamentals path covers Start -> Beginner -> Amateur -> Club with 100% legal chess.js replay", () => {
    assert.deepEqual(FUNDAMENTALS_PATH_COURSE.pathTiers, FUNDAMENTALS_PATH_TIERS);
    const presentTiers = new Set(FUNDAMENTALS_PATH_COURSE.nodes.map((n) => n.tier));
    for (const tier of FUNDAMENTALS_PATH_TIERS) {
      assert.ok(presentTiers.has(tier), `Fundamentals missing tier ${tier}`);
    }
    assert.ok(FUNDAMENTALS_PATH_COURSE.nodes.length >= 14);
    assertCourseLegality(FUNDAMENTALS_PATH_COURSE);
  });

  it("Endgames path covers Start -> Beginner -> Amateur -> Club -> Master with 100% legal chess.js replay", () => {
    assert.deepEqual(ENDGAMES_PATH_COURSE.pathTiers, ENDGAMES_PATH_TIERS);
    const presentTiers = new Set(ENDGAMES_PATH_COURSE.nodes.map((n) => n.tier));
    for (const tier of ENDGAMES_PATH_TIERS) {
      assert.ok(presentTiers.has(tier), `Endgames missing tier ${tier}`);
    }
    assert.ok(ENDGAMES_PATH_COURSE.nodes.length >= 17);
    assertCourseLegality(ENDGAMES_PATH_COURSE);
  });
});

describe("sanitizeAddedOpeningIds", () => {
  it("deduplicates, trims, drops unsafe IDs, and caps at 50 entries", () => {
    const dirty = [
      " ruy_lopez ",
      "ruy_lopez",
      "bad id with spaces!",
      "../../../evil",
      ...Array.from({ length: 60 }, (_, i) => `op_${i}`),
    ];
    const clean = sanitizeAddedOpeningIds(dirty);
    assert.equal(clean[0], "ruy_lopez");
    assert.equal(clean.includes("bad id with spaces!"), false);
    assert.equal(clean.includes("../../../evil"), false);
    assert.equal(clean.length, MAX_ADDED_OPENING_IDS);

    assert.deepEqual(sanitizeAddedOpeningIds(null), [...DEFAULT_ADDED_OPENING_IDS]);
  });
});
