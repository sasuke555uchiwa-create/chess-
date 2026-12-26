import fs from "node:fs";
import path from "node:path";
import { Chess } from "chess.js";
import type { UnifiedPuzzle } from "@shared/chess";
import {
  staticExchangeLoss,
  validatePuzzleStrict,
} from "../client/src/lib/puzzleValidation";
import { SEED_PUZZLES } from "../client/src/data/seedPuzzles";
import {
  CURATED_THEMED_PUZZLES,
  type CuratedThemedPuzzle,
} from "../client/src/lib/curatedPuzzles";

const JSON_SHARDS = [
  "client/public/data/puzzles/tactics.json",
  "client/public/data/puzzles/mates.json",
  "client/public/data/puzzles/endgames.json",
  "client/public/data/puzzles/openings.json",
  "client/public/data/puzzles-extra.json",
] as const;

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function computeMatDiff(chess: Chess, perspective: "w" | "b"): number {
  let diff = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const v = PIECE_VALUES[sq.type] ?? 0;
      diff += sq.color === perspective ? v : -v;
    }
  }
  return diff;
}

function validateCuratedPuzzle(p: CuratedThemedPuzzle): { ok: boolean; reason: string } {
  let chess: Chess;
  try {
    chess = new Chess(p.fenBefore);
  } catch {
    return { ok: false, reason: "invalid_fen" };
  }
  if (chess.turn() !== p.color) {
    return { ok: false, reason: "turn_mismatch" };
  }
  const startMat = computeMatDiff(chess, p.color);
  let lastPlayerTo: string | null = null;
  let promoted = false;
  let endsInMate = false;
  let allowsOppM1 = false;

  for (let i = 0; i < p.pvLine.length; i++) {
    const san = p.pvLine[i];
    const mv = chess.move(san);
    if (!mv) {
      return { ok: false, reason: `illegal_pv_move:${i}:${san}` };
    }
    if (i === 0) {
      const expectedFrom = p.bestMoveUci.slice(0, 2);
      const expectedTo = p.bestMoveUci.slice(2, 4);
      if (mv.from !== expectedFrom || mv.to !== expectedTo) {
        return { ok: false, reason: `uci_mismatch:${mv.from}${mv.to}!=${expectedFrom}${expectedTo}` };
      }
      if (mv.san !== p.bestMoveSan) {
        return { ok: false, reason: `san_mismatch:${mv.san}!=${p.bestMoveSan}` };
      }
    }
    if (mv.color === p.color) {
      lastPlayerTo = mv.to;
      if (mv.promotion) promoted = true;
      if (chess.isCheckmate()) {
        endsInMate = true;
      } else if (!chess.isGameOver() && chess.moves().some((m) => m.endsWith("#"))) {
        allowsOppM1 = true;
      }
    } else if (chess.isCheckmate()) {
      return { ok: false, reason: "opponent_mates_player" };
    }
  }

  if (allowsOppM1) {
    return { ok: false, reason: "allows_opp_mate_in_1" };
  }

  const endMat = computeMatDiff(chess, p.color);
  const gain = endMat - startMat;
  const isEndgame =
    p.theme === "passed_pawn" ||
    p.theme === "bishop_endgame" ||
    p.theme === "rook_endgame";

  if (!endsInMate && !promoted) {
    if (gain < 0) return { ok: false, reason: `loses_material:${gain}` };
    if (gain === 0 && !isEndgame) return { ok: false, reason: "no_tactical_gain" };
    if (lastPlayerTo) {
      const seeLoss = staticExchangeLoss(chess, lastPlayerTo);
      if (seeLoss > 0 && gain - seeLoss <= 0) {
        return { ok: false, reason: `hangs_final_piece:${lastPlayerTo}:${seeLoss}` };
      }
    }
  }

  return { ok: true, reason: "ok" };
}

function main() {
  const fix = process.argv.includes("--fix");
  const root = process.cwd();
  let totalFailures = 0;

  console.log("=== Mirqab Local Puzzle Audit ===");
  if (fix) console.log("Mode: --fix (JSON shards will be pruned in place)");

  for (const rel of JSON_SHARDS) {
    const full = path.join(root, rel);
    const list = JSON.parse(fs.readFileSync(full, "utf8")) as UnifiedPuzzle[];
    const kept: UnifiedPuzzle[] = [];
    const failed: Array<{ id: string; reason: string; themes: string[]; moves: string[] }> = [];

    for (const p of list) {
      const res = validatePuzzleStrict(p);
      if (res.ok) {
        kept.push(p);
      } else {
        failed.push({ id: p.id, reason: res.reason, themes: p.themes, moves: p.moves });
      }
    }

    totalFailures += failed.length;
    console.log(`\n${rel}: ${kept.length}/${list.length} valid (${failed.length} failed)`);
    for (const f of failed) {
      console.log(`  FAIL ${f.id} [${f.themes.join(",")}] ${f.reason} moves=${f.moves.join(" ")}`);
    }

    if (fix && failed.length > 0) {
      fs.writeFileSync(full, JSON.stringify(kept, null, 2) + "\n", "utf8");
      console.log(`  -> Wrote ${kept.length} clean puzzles to ${rel}`);
    }
  }

  const seedFailed: Array<{ id: string; reason: string; themes: string[]; moves: string[] }> = [];
  for (const p of SEED_PUZZLES) {
    const res = validatePuzzleStrict(p);
    if (!res.ok) {
      seedFailed.push({ id: p.id, reason: res.reason, themes: p.themes, moves: p.moves });
    }
  }
  totalFailures += seedFailed.length;
  console.log(
    `\nclient/src/data/seedPuzzles.ts: ${SEED_PUZZLES.length - seedFailed.length}/${SEED_PUZZLES.length} valid (${seedFailed.length} failed)`
  );
  for (const f of seedFailed) {
    console.log(`  FAIL ${f.id} [${f.themes.join(",")}] ${f.reason} moves=${f.moves.join(" ")}`);
  }

  const curatedFailed: Array<{ id: string; reason: string; theme: string }> = [];
  for (const p of CURATED_THEMED_PUZZLES) {
    const res = validateCuratedPuzzle(p);
    if (!res.ok) {
      curatedFailed.push({ id: p.id, reason: res.reason, theme: p.theme });
    }
  }
  totalFailures += curatedFailed.length;
  console.log(
    `\nclient/src/lib/curatedPuzzles.ts: ${CURATED_THEMED_PUZZLES.length - curatedFailed.length}/${CURATED_THEMED_PUZZLES.length} valid (${curatedFailed.length} failed)`
  );
  for (const f of curatedFailed) {
    console.log(`  FAIL ${f.id} [${f.theme}] ${f.reason}`);
  }

  console.log(`\nTotal failures: ${totalFailures}`);
  if (totalFailures > 0 && !fix) {
    process.exitCode = 1;
  }
}

main();
