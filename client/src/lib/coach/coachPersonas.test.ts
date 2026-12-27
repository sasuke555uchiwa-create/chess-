import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AnalyzedMove, GameReviewResult, MoveClassification } from "@shared/chess";
import {
  COACH_PERSONAS,
  DEFAULT_COACH_ID,
  getCoachSystemStylePrompt,
  sanitizeCoachId,
} from "@shared/coachPersonas";
import { getCoachPresentation } from "@/lib/coach/coach-state-map";
import {
  getCoachMotionClass,
  getCoachPersonalityQuip,
  resolveCoachEvent,
} from "@/lib/coach/coachEventResolver";
import { buildCoachChatSystemInstruction } from "../../../../server/coachChatHelper";

function makeMove(overrides: Partial<AnalyzedMove> = {}): AnalyzedMove {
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
    evalBefore: { cp: 20, mate: null },
    evalAfter: { cp: 25, mate: null },
    winBefore: 51,
    winAfter: 51,
    winDrop: 0,
    cpLoss: 0,
    accuracy: 98,
    classification: "best",
    bestMoveUci: "e2e4",
    bestMoveSan: "e4",
    pvUci: ["e2e4"],
    pvSan: ["e4"],
    explanationAr: "",
    ...overrides,
  };
}

function makeReview(moves: AnalyzedMove[], result = "1-0"): GameReviewResult {
  return {
    id: "test-game",
    createdAt: new Date().toISOString(),
    pgn: "1. e4 e5 *",
    depth: 12,
    result,
    white: {
      name: "White",
      accuracy: 90,
      estimatedElo: 1800,
      counts: {
        brilliant: 0,
        great: 0,
        tricky: 0,
        best: 1,
        excellent: 0,
        good: 0,
        book: 0,
        inaccuracy: 0,
        mistake: 0,
        miss: 0,
        blunder: 0,
        forced: 0,
      },
    },
    black: {
      name: "Black",
      accuracy: 85,
      estimatedElo: 1700,
      counts: {
        brilliant: 0,
        great: 0,
        tricky: 0,
        best: 1,
        excellent: 0,
        good: 0,
        book: 0,
        inaccuracy: 0,
        mistake: 0,
        miss: 0,
        blunder: 0,
        forced: 0,
      },
    },
    opening: null,
    moves,
    criticalPlies: [],
    coachVerdictAr: "",
  };
}

describe("GM Ahmad Al-Khatib coach persona system", () => {
  it("defaults to ahmad_alkhatib and resolves real bundled assets for all 11 classifications", () => {
    expect(DEFAULT_COACH_ID).toBe("ahmad_alkhatib");
    expect(sanitizeCoachId("unknown_gm")).toBe("ahmad_alkhatib");
    expect(sanitizeCoachId("mirqab_master")).toBe("mirqab_master");
    expect(COACH_PERSONAS.ahmad_alkhatib.hasAvatarPack).toBe(true);

    const classes: MoveClassification[] = [
      "brilliant",
      "great",
      "tricky",
      "best",
      "excellent",
      "good",
      "book",
      "inaccuracy",
      "mistake",
      "miss",
      "blunder",
    ];

    const publicDir = path.resolve(process.cwd(), "client/public");
    for (const cls of classes) {
      const pres = getCoachPresentation({
        classification: cls,
        coachId: "ahmad_alkhatib",
        basePath: "/coach",
      });
      expect(pres.image.startsWith("/coach/animations/posters/")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.image))).toBe(true);
      expect(pres.animation?.startsWith("/coach/animations/")).toBe(true);
      expect(pres.animation?.endsWith(".webp")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.animation!))).toBe(true);
      expect(
        getCoachPersonalityQuip({
          coachId: "ahmad_alkhatib",
          language: "ar",
          event: null,
          classification: cls,
        })
      ).toBeTruthy();
    }

    const expectedAnims = [
      "idle_calm",
      "idle_blink",
      "thinking",
      "talking",
      "happy",
      "celebrate",
      "proud",
      "skeptical",
      "concerned",
      "facepalm",
      "shocked",
      "sad",
    ];
    for (const name of expectedAnims) {
      expect(fs.existsSync(path.join(publicDir, `coach/animations/${name}.webp`))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, `coach/animations/posters/${name}.png`))).toBe(true);
    }

    const idlePres = getCoachPresentation({ coachId: "ahmad_alkhatib", basePath: "/coach" });
    expect(idlePres.animation).toBe("/coach/animations/idle_calm.webp");
    expect(idlePres.image).toBe("/coach/animations/posters/idle_calm.png");

    const bookPres = getCoachPresentation({ classification: "book", coachId: "ahmad_alkhatib", basePath: "/coach" });
    expect(bookPres.animation).toBe("/coach/animations/idle_calm.webp");
    expect(bookPres.image).toBe("/coach/animations/posters/idle_calm.png");

    const drawPres = getCoachPresentation({ event: "draw", coachId: "ahmad_alkhatib", basePath: "/coach" });
    expect(drawPres.animation).toBe("/coach/animations/idle_calm.webp");
    expect(drawPres.image).toBe("/coach/animations/posters/idle_calm.png");
  });

  it("enforces strict coach event priority (retry > checkmate > thinking > tactical > classification)", () => {
    const moveMate = makeMove({ ply: 2, color: "b", san: "Qxf2#", classification: "brilliant" });
    const review = makeReview([makeMove({ ply: 1 }), moveMate], "0-1");

    expect(
      resolveCoachEvent({
        analyzedMove: moveMate,
        review,
        currentPly: 2,
        retryState: { active: true, targetPly: 2, status: "solved" },
      })
    ).toBe("retry_correct");

    expect(
      resolveCoachEvent({
        analyzedMove: moveMate,
        review,
        currentPly: 2,
        retryState: { active: true, targetPly: 2, status: "wrong" },
      })
    ).toBe("retry_incorrect");

    expect(
      resolveCoachEvent({
        analyzedMove: moveMate,
        review,
        currentPly: 2,
      })
    ).toBe("checkmate_won");

    expect(
      resolveCoachEvent({
        analyzedMove: makeMove({ ply: 1 }),
        review,
        currentPly: 1,
        isBranchEvaluating: true,
      })
    ).toBe("waiting_analysis");

    expect(
      resolveCoachEvent({
        analyzedMove: makeMove({ ply: 1, moveNumber: 1, classification: "book" }),
        review,
        currentPly: 1,
      })
    ).toBe("opening_intro");

    expect(
      getCoachMotionClass({
        state: "celebrate",
        isSpeaking: false,
        animationsAllowed: true,
      })
    ).toBe("coach-anim-celebrate");
    expect(
      getCoachMotionClass({
        state: "celebrate",
        isSpeaking: false,
        animationsAllowed: false,
      })
    ).toBe("");
  });

  it("injects GM Ahmad Al-Khatib personality into the Gemini coach system prompt", () => {
    const arPrompt = buildCoachChatSystemInstruction({
      profile: null,
      language: "ar",
      coachId: "ahmad_alkhatib",
    });
    expect(arPrompt).toContain("أحمد الخطيب");
    expect(arPrompt).toContain(getCoachSystemStylePrompt("ahmad_alkhatib", "ar"));

    const enMirqab = buildCoachChatSystemInstruction({
      profile: null,
      language: "en",
      coachId: "mirqab_master",
    });
    expect(enMirqab).toContain("Coach Mirqab");
  });

  it("registers GM Magnus Carlsen with Norway flag, red GM badge, and all 24 bundled animation/poster assets", () => {
    expect(sanitizeCoachId("magnus_carlsen")).toBe("magnus_carlsen");
    const magnus = COACH_PERSONAS.magnus_carlsen;
    const ahmad = COACH_PERSONAS.ahmad_alkhatib;

    expect(magnus.hasAvatarPack).toBe(true);
    expect(magnus.assetsBasePath).toBe("/coach/magnus");
    expect(magnus.countryCode).toBe("NO");
    expect(ahmad.countryCode).toBe("JO");
    expect(magnus.titleBadge).toBe("GM");
    expect(magnus.titleBadgeBgColor).toBe("#7A2629");
    expect(ahmad.titleBadgeBgColor).toBe("#7A2629");

    const publicDir = path.resolve(process.cwd(), "client/public");
    const expectedAnims = [
      "idle_calm",
      "idle_blink",
      "thinking",
      "talking",
      "happy",
      "celebrate",
      "proud",
      "skeptical",
      "concerned",
      "facepalm",
      "shocked",
      "sad",
    ];
    for (const name of expectedAnims) {
      expect(fs.existsSync(path.join(publicDir, `coach/magnus/animations/${name}.webp`))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, `coach/magnus/animations/posters/${name}.png`))).toBe(true);
    }

    const classes: MoveClassification[] = [
      "brilliant",
      "great",
      "tricky",
      "best",
      "excellent",
      "good",
      "book",
      "inaccuracy",
      "mistake",
      "miss",
      "blunder",
    ];
    for (const cls of classes) {
      const pres = getCoachPresentation({
        classification: cls,
        coachId: "magnus_carlsen",
        basePath: "/coach",
      });
      expect(pres.image.startsWith("/coach/magnus/animations/posters/")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.image))).toBe(true);
      expect(pres.animation?.startsWith("/coach/magnus/animations/")).toBe(true);
      expect(pres.animation?.endsWith(".webp")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.animation!))).toBe(true);
      expect(
        getCoachPersonalityQuip({
          coachId: "magnus_carlsen",
          language: "ar",
          event: null,
          classification: cls,
        })
      ).toBeTruthy();
    }

    const arPrompt = buildCoachChatSystemInstruction({
      profile: null,
      language: "ar",
      coachId: "magnus_carlsen",
    });
    expect(arPrompt).toContain("ماغنس كارلسن");
    expect(arPrompt).toContain(getCoachSystemStylePrompt("magnus_carlsen", "ar"));
  });

  it("registers GM Hikaru Nakamura with US flag, red GM badge, and all 24 bundled animation/poster assets", () => {
    expect(sanitizeCoachId("hikaru_nakamura")).toBe("hikaru_nakamura");
    const hikaru = COACH_PERSONAS.hikaru_nakamura;

    expect(hikaru.hasAvatarPack).toBe(true);
    expect(hikaru.assetsBasePath).toBe("/coach/hikaru");
    expect(hikaru.countryCode).toBe("US");
    expect(hikaru.titleBadge).toBe("GM");
    expect(hikaru.titleBadgeBgColor).toBe("#7A2629");

    const publicDir = path.resolve(process.cwd(), "client/public");
    const expectedAnims = [
      "idle_calm",
      "idle_blink",
      "thinking",
      "talking",
      "happy",
      "celebrate",
      "proud",
      "skeptical",
      "concerned",
      "facepalm",
      "shocked",
      "sad",
    ];
    for (const name of expectedAnims) {
      expect(fs.existsSync(path.join(publicDir, `coach/hikaru/animations/${name}.webp`))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, `coach/hikaru/animations/posters/${name}.png`))).toBe(true);
    }

    const classes: MoveClassification[] = [
      "brilliant",
      "great",
      "tricky",
      "best",
      "excellent",
      "good",
      "book",
      "inaccuracy",
      "mistake",
      "miss",
      "blunder",
    ];
    for (const cls of classes) {
      const pres = getCoachPresentation({
        classification: cls,
        coachId: "hikaru_nakamura",
        basePath: "/coach",
      });
      expect(pres.image.startsWith("/coach/hikaru/animations/posters/")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.image))).toBe(true);
      expect(pres.animation?.startsWith("/coach/hikaru/animations/")).toBe(true);
      expect(pres.animation?.endsWith(".webp")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.animation!))).toBe(true);
      expect(
        getCoachPersonalityQuip({
          coachId: "hikaru_nakamura",
          language: "ar",
          event: null,
          classification: cls,
        })
      ).toBeTruthy();
    }

    const arPrompt = buildCoachChatSystemInstruction({
      profile: null,
      language: "ar",
      coachId: "hikaru_nakamura",
    });
    expect(arPrompt).toContain("هيكارو ناكامورا");
    expect(arPrompt).toContain(getCoachSystemStylePrompt("hikaru_nakamura", "ar"));
  });

  it("registers IM Levy Rozman with US flag, red IM badge, and all 24 bundled animation/poster assets", () => {
    expect(sanitizeCoachId("levy_rozman")).toBe("levy_rozman");
    const levy = COACH_PERSONAS.levy_rozman;

    expect(levy.hasAvatarPack).toBe(true);
    expect(levy.assetsBasePath).toBe("/coach/levy");
    expect(levy.countryCode).toBe("US");
    expect(levy.titleBadge).toBe("IM");
    expect(levy.titleBadgeBgColor).toBe("#7A2629");

    const publicDir = path.resolve(process.cwd(), "client/public");
    const expectedAnims = [
      "idle_calm",
      "idle_blink",
      "thinking",
      "talking",
      "happy",
      "celebrate",
      "proud",
      "skeptical",
      "concerned",
      "facepalm",
      "shocked",
      "sad",
    ];
    for (const name of expectedAnims) {
      expect(fs.existsSync(path.join(publicDir, `coach/levy/animations/${name}.webp`))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, `coach/levy/animations/posters/${name}.png`))).toBe(true);
    }

    const classes: MoveClassification[] = [
      "brilliant",
      "great",
      "tricky",
      "best",
      "excellent",
      "good",
      "book",
      "inaccuracy",
      "mistake",
      "miss",
      "blunder",
    ];
    for (const cls of classes) {
      const pres = getCoachPresentation({
        classification: cls,
        coachId: "levy_rozman",
        basePath: "/coach",
      });
      expect(pres.image.startsWith("/coach/levy/animations/posters/")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.image))).toBe(true);
      expect(pres.animation?.startsWith("/coach/levy/animations/")).toBe(true);
      expect(pres.animation?.endsWith(".webp")).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pres.animation!))).toBe(true);
      expect(
        getCoachPersonalityQuip({
          coachId: "levy_rozman",
          language: "ar",
          event: null,
          classification: cls,
        })
      ).toBeTruthy();
    }

    const arPrompt = buildCoachChatSystemInstruction({
      profile: null,
      language: "ar",
      coachId: "levy_rozman",
    });
    expect(arPrompt).toContain("ليفي روزمان");
    expect(arPrompt).toContain(getCoachSystemStylePrompt("levy_rozman", "ar"));
  });
});
