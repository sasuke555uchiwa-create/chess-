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
    expect(parsed.headers.White).toBe("بول مورفي");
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
          excellent: 0,
          good: 0,
          book: 0,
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
          excellent: 0,
          good: 0,
          book: 0,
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

    const annotated = exportAnnotatedPgn(mockReview);
    expect(annotated).toContain("مِرقاب: [أفضل]");
    expect(annotated).toContain("Qxf7#");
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

    // 1) Scholar's mate Qxf7#
    const mateMotifs = extractTacticalMotifs({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      moveSan: "Qxf7#",
      bestMoveUci: "h5f7",
      bestMoveSan: "Qxf7#",
    });
    expect(mateMotifs.isCheckmate).toBe(true);
    expect(mateMotifs.isCheck).toBe(true);
    expect(mateMotifs.capturedPiece).toBe("بيدق");

    // 2) Best move knight fork (Nc7+ forking King on e8 and Rook on a8)
    const forkMotifs = extractTacticalMotifs({
      fenBefore: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
      moveSan: "Kf1",
      bestMoveUci: "b5c7",
      bestMoveSan: "Nc7+",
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
    const { computeWeightedAccuracy, estimateGamePerformanceElo } = await import(
      "./chessEngine"
    );

    // One sharp move at 50% win (weight 1.5, acc 100) + one decided move at 96% win (weight 0.5, acc 60)
    // Weighted mean = (100*1.5 + 60*0.5) / 2.0 = 180 / 2 = 90.0 (arithmetic mean would be 80.0)
    const weighted = computeWeightedAccuracy([
      { acc: 100, winBefore: 50 },
      { acc: 60, winBefore: 96 },
    ]);
    expect(weighted).toBe(90);

    const highElo = estimateGamePerformanceElo(94, 15);
    const lowElo = estimateGamePerformanceElo(58, 120);
    expect(highElo).toBeGreaterThan(lowElo);
    expect(highElo).toBeLessThanOrEqual(2950);
    expect(lowElo).toBeGreaterThanOrEqual(400);
  });
});

