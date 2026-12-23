import { describe, expect, it } from "vitest";
import {
  exportAnnotatedPgn,
  parsePgnGame,
  SAMPLE_FEN_PGN,
  SAMPLE_TRAINING_PGN,
} from "./pgnUtils";
import type { GameReviewResult } from "@shared/chess";

describe("pgnUtils", () => {
  it("parses the training PGN accurately", () => {
    const parsed = parsePgnGame(SAMPLE_TRAINING_PGN);
    expect(parsed.moves.length).toBe(33);
    expect(parsed.result).toBe("1-0");
    expect(parsed.headers.White).toBe("Paul Morphy");
    const parsedAr = parsePgnGame(SAMPLE_TRAINING_PGN, "ar");
    expect(parsedAr.headers.White).toBe("Paul Morphy");
  });

  it("supports custom FEN starting positions in PGN", () => {
    const parsed = parsePgnGame(SAMPLE_FEN_PGN);
    expect(parsed.initialFen).toContain("r1bqkb1r/pppp1ppp/2n2n2/4p2Q");
    expect(parsed.moves.length).toBe(1);
    expect(parsed.moves[0].san).toBe("Qxf7#");
  });

  it("exports PGN with Arabic Mirqab annotations", () => {
    const parsed = parsePgnGame(SAMPLE_FEN_PGN);
    const mockReview: GameReviewResult = {
      id: "test1",
      pgn: parsed.pgn,
      initialFen: parsed.initialFen,
      headers: parsed.headers,
      result: "1-0",
      white: {
        name: "الأبيض",
        accuracy: 100,
        estimatedElo: 2000,
        counts: {
          brilliant: 0,
          great: 0,
          best: 1,
          tricky: 0,
          excellent: 0,
          good: 0,
          book: 0,
          forced: 0,
          inaccuracy: 0,
          mistake: 0,
          miss: 0,
          blunder: 0,
        },
      },
      black: {
        name: "الأسود",
        accuracy: 0,
        estimatedElo: 1200,
        counts: {
          brilliant: 0,
          great: 0,
          best: 0,
          tricky: 0,
          excellent: 0,
          good: 0,
          book: 0,
          forced: 0,
          inaccuracy: 0,
          mistake: 0,
          miss: 0,
          blunder: 0,
        },
      },
      moves: [
        {
          ...parsed.moves[0],
          evalBefore: { cp: 10000, mate: 1 },
          evalAfter: { cp: 10000, mate: 1 },
          bestMoveUci: "h5f7",
          bestMoveSan: "Qxf7#",
          pvSan: ["Qxf7#"],
          cpLoss: 0,
          classification: "best",
          explanationAr: "كش مات.",
        },
      ],
      criticalPlies: [],
      depth: 11,
      analyzedAt: new Date().toISOString(),
    };

    const annotatedEn = exportAnnotatedPgn(mockReview);
    expect(annotatedEn).toContain("Mirqab: [Best]");
    expect(annotatedEn).toContain("Qxf7#");

    const annotatedAr = exportAnnotatedPgn(mockReview, "ar");
    expect(annotatedAr).toContain("مِرقاب: [أفضل]");
    expect(annotatedAr).toContain("Qxf7#");

    const annotatedFr = exportAnnotatedPgn(mockReview, "fr");
    expect(annotatedFr).toContain("Mirqab: [Meilleur]");
  });

  it("detects Arabic ECO opening names accurately", async () => {
    const { detectOpening } = await import("./openingBook");
    const match = detectOpening(["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"]);
    expect(match?.eco).toBe("B90");
    expect(match?.nameAr).toContain("ناجدورف");
  });

  it("computes captured pieces and material advantage", async () => {
    const { computeMaterialSummary } = await import("./chessEngine");
    // White is up a Queen after Black queen missing
    const mat = computeMaterialSummary("rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    expect(mat.advantage).toBe(9);
    expect(mat.capturedByWhite).toContain("q");
  });

  it("extracts tactical motifs including checkmate, hanging pieces, and forks", async () => {
    const { extractTacticalMotifs } = await import("@shared/tacticalMotifs");

    // 1) Scholar's mate Qxf7# (default EN + explicit AR)
    const mateMotifs = extractTacticalMotifs({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      moveSan: "Qxf7#",
      bestMoveUci: "h5f7",
      bestMoveSan: "Qxf7#",
    });
    expect(mateMotifs.isCheckmate).toBe(true);
    expect(mateMotifs.isCheck).toBe(true);
    expect(mateMotifs.capturedPiece).toBe("pawn");

    const mateMotifsAr = extractTacticalMotifs({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      moveSan: "Qxf7#",
      bestMoveUci: "h5f7",
      bestMoveSan: "Qxf7#",
      language: "ar",
    });
    expect(mateMotifsAr.capturedPiece).toBe("بيدق");

    // 2) Best move knight fork (Nc7+ forking King on e8 and Rook on a8)
    const forkMotifs = extractTacticalMotifs({
      fenBefore: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
      moveSan: "Kf1",
      bestMoveUci: "b5c7",
      bestMoveSan: "Nc7+",
      language: "ar",
    });
    expect(forkMotifs.bestMoveMotifs).toContain("شوكة / هجوم مزدوج");
    expect(forkMotifs.bestMoveMotifs).toContain("كش للملك");

    // 3) Leaving a queen hanging on g4 attacked by the c8 bishop
    const hangingMotifs = extractTacticalMotifs({
      fenBefore: "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3",
      moveSan: "Qg4",
    });
    expect(hangingMotifs.newlyLeftHanging.length).toBeGreaterThan(0);
  });

  it("computes volatility-weighted accuracy and performance Elo accurately", async () => {
    const { computeCaps2Accuracy, estimateGamePerformanceElo } = await import(
      "./chessEngine"
    );

    // One sharp move at 50% win (weight 1.5, acc 100) + one decided move at 96% win (weight 0.5, acc 60)
    // Pure weighted mean (harmonicShare = 0) = (100*1.5 + 60*0.5) / 2.0 = 180 / 2 = 90.0
    const weightedOnly = computeCaps2Accuracy(
      [
        { acc: 100, winBefore: 50 },
        { acc: 60, winBefore: 96 },
      ],
      0
    );
    expect(weightedOnly).toBe(90);

    // Default CAPS2 blend (harmonicShare = 0.5) penalizes the 60% move slightly below pure weighted mean
    const caps2Default = computeCaps2Accuracy([
      { acc: 100, winBefore: 50 },
      { acc: 60, winBefore: 96 },
    ]);
    expect(caps2Default).toBeLessThan(90);
    expect(caps2Default).toBeGreaterThan(80);

    const highElo = estimateGamePerformanceElo(94, 15);
    const lowElo = estimateGamePerformanceElo(58, 120);
    expect(highElo).toBeGreaterThan(lowElo);
    expect(highElo).toBeLessThanOrEqual(2950);
    expect(lowElo).toBeGreaterThanOrEqual(400);
  });

  it("classifies Morphy's 16. Qb8+ forced-mate Queen sacrifice as brilliant when secondBest is non-mating", async () => {
    const { classifyMove, detectPieceSacrifice } = await import(
      "./chessEngine"
    );

    const parsed = parsePgnGame(SAMPLE_TRAINING_PGN);
    const qb8Step = parsed.moves.find((m) => m.san === "Qb8+");
    const prevStep = parsed.moves.find((m) => m.ply === (qb8Step?.ply ?? 0) - 1);
    expect(qb8Step).toBeDefined();

    const isSacrifice = detectPieceSacrifice({
      fenBefore: qb8Step!.fenBefore,
      fenAfter: qb8Step!.fenAfter,
      from: qb8Step!.from,
      to: qb8Step!.to,
      color: qb8Step!.color,
      prevMove: prevStep
        ? { to: prevStep.to, wasCapture: prevStep.san.includes("x") }
        : null,
    });
    expect(isSacrifice).toBe(true);

    // 1) Even when 2nd-best move is non-mating (+1.8 or +5.5), 16. Qb8+ achieves +M1 so it is Brilliant (!!)
    const clsModerateAlt = classifyMove({
      ply: qb8Step!.ply,
      inOpeningBook: false,
      playedUci: qb8Step!.uci,
      bestMoveUci: qb8Step!.uci,
      winBefore: 100,
      winAfter: 100,
      cpLoss: 0,
      evalAfter: { cp: 10000, mate: 1 },
      color: "w",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      secondLine: { evalScore: { cp: 180, mate: null } },
      isSacrifice,
    });
    expect(clsModerateAlt).toBe("brilliant");

    const clsWinningNonMateAlt = classifyMove({
      ply: qb8Step!.ply,
      inOpeningBook: false,
      playedUci: qb8Step!.uci,
      bestMoveUci: qb8Step!.uci,
      winBefore: 100,
      winAfter: 100,
      cpLoss: 0,
      evalAfter: { cp: 10000, mate: 1 },
      color: "w",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      secondLine: { evalScore: { cp: 550, mate: null } },
      isSacrifice,
    });
    expect(clsWinningNonMateAlt).toBe("brilliant");

    // 2) If second-best move ALSO has a forced mate, the sacrifice is just 'best'
    const clsSecondAlsoMate = classifyMove({
      ply: qb8Step!.ply,
      inOpeningBook: false,
      playedUci: qb8Step!.uci,
      bestMoveUci: qb8Step!.uci,
      winBefore: 100,
      winAfter: 100,
      cpLoss: 0,
      evalAfter: { cp: 10000, mate: 1 },
      color: "w",
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      secondLine: { evalScore: { cp: 10000, mate: 3 } },
      isSacrifice,
    });
    expect(clsSecondAlsoMate).toBe("best");
  });

  it("follows Chess.com Expected Points V2 thresholds for excellent, good, great, miss, inaccuracy, mistake, and blunder", async () => {
    const { classifyMove } = await import("./chessEngine");

    const base = {
      ply: 20,
      inOpeningBook: false,
      playedUci: "e2e4",
      bestMoveUci: "d2d4",
      cpLoss: 15,
      evalAfter: { cp: 40, mate: null },
      color: "w" as const,
      missedForcedMate: false,
      opponentJustBlundered: false,
      isCheckmate: false,
      secondLine: { evalScore: { cp: 10, mate: null } },
      isSacrifice: false,
    };

    expect(
      classifyMove({ ...base, winBefore: 55, winAfter: 53.5 })
    ).toBe("excellent");
    expect(
      classifyMove({ ...base, winBefore: 55, winAfter: 51.0 })
    ).toBe("good");
    expect(
      classifyMove({ ...base, winBefore: 55, winAfter: 46.5 })
    ).toBe("inaccuracy");
    expect(
      classifyMove({ ...base, winBefore: 55, winAfter: 40.0 })
    ).toBe("mistake");
    expect(
      classifyMove({ ...base, winBefore: 55, winAfter: 30.0 })
    ).toBe("blunder");

    // Miss: winning >= 68%, drops >= 12%, still >= 44%
    expect(
      classifyMove({ ...base, winBefore: 75, winAfter: 55 })
    ).toBe("miss");

    // Great: only good move (gap >= 12%) with winDrop <= 1.5
    expect(
      classifyMove({
        ...base,
        playedUci: "d2d4",
        cpLoss: 0,
        winBefore: 65,
        winAfter: 65,
        secondLine: { evalScore: { cp: 0, mate: null } }, // 50% vs 65% => 15% gap
      })
    ).toBe("great");
  });

  it("exposes all 10 board themes, 9 piece styles, and 4 sound packs with valid metadata", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const {
      BOARD_THEMES,
      PIECE_STYLES,
      SOUND_PACKS,
      DEFAULT_PREFERENCES,
      playChessSound,
    } = await import("./preferences");

    expect(Object.keys(BOARD_THEMES)).toHaveLength(10);
    for (const theme of Object.values(BOARD_THEMES)) {
      expect(theme.light).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.dark).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.coordLight).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.coordDark).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.frame).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }

    expect(Object.keys(PIECE_STYLES)).toEqual([
      "classic",
      "staunton",
      "modern",
      "neo",
      "alpha",
      "royal",
      "minimal",
      "classic_outline",
      "royal_gold",
    ]);

    const pieces = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];
    for (const style of ["classic_outline", "royal_gold"] as const) {
      for (const piece of pieces) {
        const filePath = path.resolve(
          process.cwd(),
          "client/public/pieces",
          style,
          `${piece}.svg`
        );
        expect(fs.existsSync(filePath)).toBe(true);
      }
    }

    expect(Object.keys(SOUND_PACKS)).toEqual([
      "classic_wood",
      "crisp_modern",
      "soft_minimal",
      "arcade_retro",
    ]);
    expect(DEFAULT_PREFERENCES.soundPack).toBe("classic_wood");

    // Calling playChessSound in Node (without window) must not throw
    expect(() => playChessSound("move", "classic_wood")).not.toThrow();
    expect(() => playChessSound("brilliant", true, "arcade_retro")).not.toThrow();
  });

  it("classifies single-legal-move positions as forced immediately", async () => {
    const { Chess } = await import("chess.js");
    const { CLASSIFICATION_META } = await import("@shared/chess");
    const { classifyMove } = await import("./chessEngine");

    expect(CLASSIFICATION_META.forced.labelAr).toBe("إجبارية");
    expect(CLASSIFICATION_META.forced.squareTint).toBe("rgba(148, 163, 184, 0.35)");

    const parsed = parsePgnGame(SAMPLE_TRAINING_PGN);
    const nxb8Step = parsed.moves.find((m) => m.san === "Nxb8");
    expect(nxb8Step).toBeDefined();
    expect(new Chess(nxb8Step!.fenBefore).moves()).toHaveLength(1);

    expect(
      classifyMove({
        ply: nxb8Step!.ply,
        inOpeningBook: false,
        playedUci: nxb8Step!.uci,
        bestMoveUci: nxb8Step!.uci,
        winBefore: 10,
        winAfter: 10,
        cpLoss: 0,
        evalAfter: { cp: 10000, mate: 1 },
        color: "b",
        missedForcedMate: false,
        opponentJustBlundered: false,
        isCheckmate: false,
        isForced: true,
        secondLine: null,
        isSacrifice: false,
      })
    ).toBe("forced");
  });

  it("computes standard chess square colors (a1 dark, h1 light, d1 light, e1 dark)", async () => {
    const { isLightSquare } = await import("./pgnUtils");
    expect(isLightSquare("a1")).toBe(false);
    expect(isLightSquare("h1")).toBe(true);
    expect(isLightSquare("a8")).toBe(true);
    expect(isLightSquare("h8")).toBe(false);
    expect(isLightSquare("d1")).toBe(true);
    expect(isLightSquare("d8")).toBe(false);
    expect(isLightSquare("e1")).toBe(false);
    expect(isLightSquare("e8")).toBe(true);
  });
});




