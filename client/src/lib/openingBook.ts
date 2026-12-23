import { Chess } from "chess.js";
import type { AppLanguage, ExplorerMove, ExplorerResponse } from "@shared/chess";
import { CC0_ECO_OPENINGS } from "@/data/ecoOpenings";

export interface OpeningMatch {
  eco: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  line: string;
  matchedPlies: number;
  transposed?: boolean;
}

interface OpeningEntry {
  eco: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  moves: string[];
}

const OPENING_BOOK: OpeningEntry[] = [
  // Deepest curated multilingual variations first so localized names win when matching
  { eco: "C52", nameEn: "Italian Game — Evans Gambit", nameFr: "Partie italienne — Gambit Evans", nameAr: "الافتتاح الإيطالي — مناورة إيفانز", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "b4"] },
  { eco: "C54", nameEn: "Italian Game — Giuoco Piano Main Line", nameFr: "Partie italienne — Giuoco Piano classique", nameAr: "الافتتاح الإيطالي — جيووكو بيانو الكلاسيكي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4"] },
  { eco: "C50", nameEn: "Italian Game — Giuoco Piano", nameFr: "Partie italienne — Giuoco Piano", nameAr: "الافتتاح الإيطالي — جيووكو بيانو", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"] },
  { eco: "C57", nameEn: "Two Knights Defense — Fried Liver Attack", nameFr: "Défense des deux cavaliers — Attaque Fried Liver", nameAr: "دفاع الحصانين — هجوم الكبد المقلي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5"] },
  { eco: "C55", nameEn: "Two Knights Defense", nameFr: "Défense des deux cavaliers", nameAr: "دفاع الحصانين", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"] },
  { eco: "C50", nameEn: "Italian Game", nameFr: "Partie italienne", nameAr: "الافتتاح الإيطالي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4"] },

  // Ruy Lopez (Spanish)
  { eco: "C89", nameEn: "Ruy Lopez — Marshall Attack", nameFr: "Partie espagnole — Attaque Marshall", nameAr: "الافتتاح الإسباني — هجوم مارشال", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "O-O", "c3", "d5"] },
  { eco: "C84", nameEn: "Ruy Lopez — Closed", nameFr: "Partie espagnole — Fermée", nameAr: "الافتتاح الإسباني (روي لوبيز) — المغلق", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"] },
  { eco: "C80", nameEn: "Ruy Lopez — Open", nameFr: "Partie espagnole — Ouverte", nameAr: "الافتتاح الإسباني (روي لوبيز) — المفتوح", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Nxe4"] },
  { eco: "C68", nameEn: "Ruy Lopez — Exchange Variation", nameFr: "Partie espagnole — Variante d'échange", nameAr: "الافتتاح الإسباني — تفريعة التبادل", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Bxc6"] },
  { eco: "C65", nameEn: "Ruy Lopez — Berlin Defense", nameFr: "Partie espagnole — Défense berlinoise", nameAr: "الافتتاح الإسباني (روي لوبيز) — دفاع برلين", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6"] },
  { eco: "C70", nameEn: "Ruy Lopez — Morphy Defense", nameFr: "Partie espagnole — Défense Morphy", nameAr: "الافتتاح الإسباني (روي لوبيز) — دفاع مورفي", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"] },
  { eco: "C60", nameEn: "Ruy Lopez (Spanish Opening)", nameFr: "Partie espagnole (Ruy Lopez)", nameAr: "الافتتاح الإسباني (روي لوبيز)", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5"] },

  // Scotch, Petrov, Philidor, King's Gambit, Vienna, Three Knights
  { eco: "C45", nameEn: "Scotch Game — Classical Variation", nameFr: "Partie écossaise — Variante classique", nameAr: "الافتتاح الإسكتلندي — التفريعة الكلاسيكية", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Bc5"] },
  { eco: "C44", nameEn: "Scotch Gambit", nameFr: "Gambit écossais", nameAr: "مناورة الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Bc4"] },
  { eco: "C45", nameEn: "Scotch Game", nameFr: "Partie écossaise", nameAr: "الافتتاح الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4"] },
  { eco: "C41", nameEn: "Philidor Defense — Morphy Attack", nameFr: "Défense Philidor — Attaque Morphy", nameAr: "دفاع فيليدور — هجوم مورفي", moves: ["e4", "e5", "Nf3", "d6", "d4", "Bg4"] },
  { eco: "C41", nameEn: "Philidor Defense", nameFr: "Défense Philidor", nameAr: "دفاع فيليدور", moves: ["e4", "e5", "Nf3", "d6"] },
  { eco: "C42", nameEn: "Petrov's Defense", nameFr: "Défense Petrov", nameAr: "دفاع بتروف (الروسي)", moves: ["e4", "e5", "Nf3", "Nf6"] },
  { eco: "C46", nameEn: "Four Knights Game", nameFr: "Partie des quatre cavaliers", nameAr: "افتتاح الأحصنة الأربعة", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"] },
  { eco: "C46", nameEn: "Three Knights Game", nameFr: "Partie des trois cavaliers", nameAr: "افتتاح الأحصنة الثلاثة", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3"] },
  { eco: "C33", nameEn: "King's Gambit Accepted", nameFr: "Gambit du roi accepté", nameAr: "مناورة الملك المقبولة", moves: ["e4", "e5", "f4", "exf4"] },
  { eco: "C31", nameEn: "King's Gambit — Falkbeer Countergambit", nameFr: "Gambit du roi — Contre-gambit Falkbeer", nameAr: "مناورة الملك — فالكبير المضادة", moves: ["e4", "e5", "f4", "d5"] },
  { eco: "C30", nameEn: "King's Gambit", nameFr: "Gambit du roi", nameAr: "مناورة الملك", moves: ["e4", "e5", "f4"] },
  { eco: "C25", nameEn: "Vienna Game", nameFr: "Partie viennoise", nameAr: "افتتاح فيينا", moves: ["e4", "e5", "Nc3"] },
  { eco: "C23", nameEn: "Bishop's Opening", nameFr: "Début du fou", nameAr: "افتتاح الفيل", moves: ["e4", "e5", "Bc4"] },
  { eco: "C20", nameEn: "King's Pawn Game", nameFr: "Début du pion roi", nameAr: "افتتاح بيدق الملك", moves: ["e4", "e5"] },

  // Sicilian Defense
  { eco: "B90", nameEn: "Sicilian Defense — Najdorf", nameFr: "Défense sicilienne — Najdorf", nameAr: "الدفاع الصقلي — تفريعة ناجدورف", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"] },
  { eco: "B70", nameEn: "Sicilian Defense — Dragon", nameFr: "Défense sicilienne — Dragon", nameAr: "الدفاع الصقلي — التنين", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6"] },
  { eco: "B60", nameEn: "Sicilian Defense — Classical", nameFr: "Défense sicilienne — Classique", nameAr: "الدفاع الصقلي — الكلاسيكي", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "Nc6"] },
  { eco: "B50", nameEn: "Open Sicilian", nameFr: "Sicilienne ouverte", nameAr: "الدفاع الصقلي المفتوح", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4"] },
  { eco: "B48", nameEn: "Sicilian Defense — Taimanov", nameFr: "Défense sicilienne — Taimanov", nameAr: "الدفاع الصقلي — تايمانوف", moves: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "Nc6"] },
  { eco: "B41", nameEn: "Sicilian Defense — Kan", nameFr: "Défense sicilienne — Kan", nameAr: "الدفاع الصقلي — كان", moves: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "a6"] },
  { eco: "B33", nameEn: "Sicilian Defense — Sveshnikov", nameFr: "Défense sicilienne — Sveshnikov", nameAr: "الدفاع الصقلي — سفيشنيكوف", moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5"] },
  { eco: "B35", nameEn: "Sicilian Defense — Accelerated Dragon", nameFr: "Défense sicilienne — Dragon accéléré", nameAr: "الدفاع الصقلي — التنين المتسارع", moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "g6"] },
  { eco: "B21", nameEn: "Sicilian Defense — Smith-Morra Gambit", nameFr: "Défense sicilienne — Gambit Smith-Morra", nameAr: "الدفاع الصقلي — مناورة سميث-مورا", moves: ["e4", "c5", "d4", "cxd4", "c3"] },
  { eco: "B23", nameEn: "Closed Sicilian", nameFr: "Sicilienne fermée", nameAr: "الدفاع الصقلي المغلق", moves: ["e4", "c5", "Nc3"] },
  { eco: "B22", nameEn: "Sicilian Defense — Alapin", nameFr: "Défense sicilienne — Alapin", nameAr: "الدفاع الصقلي — ألابين", moves: ["e4", "c5", "c3"] },
  { eco: "B20", nameEn: "Sicilian Defense", nameFr: "Défense sicilienne", nameAr: "الدفاع الصقلي", moves: ["e4", "c5"] },

  // French, Caro-Kann, Pirc, Scandinavian, Alekhine
  { eco: "C15", nameEn: "French Defense — Winawer", nameFr: "Défense française — Winawer", nameAr: "الدفاع الفرنسي — فيناوير", moves: ["e4", "e6", "d4", "d5", "Nc3", "Bb4"] },
  { eco: "C11", nameEn: "French Defense — Classical", nameFr: "Défense française — Classique", nameAr: "الدفاع الفرنسي — الكلاسيكي", moves: ["e4", "e6", "d4", "d5", "Nc3", "Nf6"] },
  { eco: "C03", nameEn: "French Defense — Tarrasch", nameFr: "Défense française — Tarrasch", nameAr: "الدفاع الفرنسي — تاراش", moves: ["e4", "e6", "d4", "d5", "Nd2"] },
  { eco: "C02", nameEn: "French Defense — Advance", nameFr: "Défense française — Variante d'avance", nameAr: "الدفاع الفرنسي — التقدم", moves: ["e4", "e6", "d4", "d5", "e5"] },
  { eco: "C01", nameEn: "French Defense — Exchange", nameFr: "Défense française — Variante d'échange", nameAr: "الدفاع الفرنسي — التبادل", moves: ["e4", "e6", "d4", "d5", "exd5"] },
  { eco: "C00", nameEn: "French Defense", nameFr: "Défense française", nameAr: "الدفاع الفرنسي", moves: ["e4", "e6"] },
  { eco: "B18", nameEn: "Caro-Kann Defense — Classical", nameFr: "Défense Caro-Kann — Classique", nameAr: "دفاع كارو-كان — الكلاسيكي", moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"] },
  { eco: "B13", nameEn: "Caro-Kann — Panov Attack", nameFr: "Caro-Kann — Attaque Panov", nameAr: "دفاع كارو-كان — هجوم بانوف", moves: ["e4", "c6", "d4", "d5", "exd5", "cxd5", "c4"] },
  { eco: "B12", nameEn: "Caro-Kann Defense — Advance", nameFr: "Défense Caro-Kann — Variante d'avance", nameAr: "دفاع كارو-كان — التقدم", moves: ["e4", "c6", "d4", "d5", "e5"] },
  { eco: "B10", nameEn: "Caro-Kann Defense", nameFr: "Défense Caro-Kann", nameAr: "دفاع كارو-كان", moves: ["e4", "c6"] },
  { eco: "B07", nameEn: "Pirc Defense", nameFr: "Défense Pirc", nameAr: "دفاع بيرتس", moves: ["e4", "d6", "d4", "Nf6"] },
  { eco: "B01", nameEn: "Scandinavian Defense — Modern", nameFr: "Défense scandinave — Moderne", nameAr: "الدفاع الإسكندنافي — الحديث", moves: ["e4", "d5", "exd5", "Nf6"] },
  { eco: "B01", nameEn: "Scandinavian Defense", nameFr: "Défense scandinave", nameAr: "الدفاع الإسكندنافي", moves: ["e4", "d5"] },
  { eco: "B02", nameEn: "Alekhine's Defense", nameFr: "Défense Alekhine", nameAr: "دفاع أليخين", moves: ["e4", "Nf6"] },

  // Queen's Pawn & Indian Defenses
  { eco: "D37", nameEn: "Queen's Gambit Declined — Classical", nameFr: "Gambit dame refusé — Classique", nameAr: "مناورة الملكة المرفوضة — الكلاسيكية", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bf4"] },
  { eco: "D35", nameEn: "Queen's Gambit Declined — Exchange", nameFr: "Gambit dame refusé — Échange", nameAr: "مناورة الملكة المرفوضة — التبادل", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5"] },
  { eco: "D30", nameEn: "Queen's Gambit Declined", nameFr: "Gambit dame refusé", nameAr: "مناورة الملكة المرفوضة", moves: ["d4", "d5", "c4", "e6"] },
  { eco: "D20", nameEn: "Queen's Gambit Accepted", nameFr: "Gambit dame accepté", nameAr: "مناورة الملكة المقبولة", moves: ["d4", "d5", "c4", "dxc4"] },
  { eco: "D43", nameEn: "Semi-Slav Defense", nameFr: "Défense semi-slave", nameAr: "الدفاع شبه السلافي", moves: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "e6"] },
  { eco: "D10", nameEn: "Slav Defense", nameFr: "Défense slave", nameAr: "الدفاع السلافي", moves: ["d4", "d5", "c4", "c6"] },
  { eco: "D06", nameEn: "Queen's Gambit", nameFr: "Gambit dame", nameAr: "مناورة الملكة", moves: ["d4", "d5", "c4"] },
  { eco: "D02", nameEn: "London System", nameFr: "Système de Londres", nameAr: "نظام لندن", moves: ["d4", "d5", "Bf4"] },
  { eco: "A45", nameEn: "London System", nameFr: "Système de Londres", nameAr: "نظام لندن", moves: ["d4", "Nf6", "Bf4"] },
  { eco: "E04", nameEn: "Catalan Opening", nameFr: "Ouverture catalane", nameAr: "الافتتاح الكتالوني", moves: ["d4", "Nf6", "c4", "e6", "g3", "d5", "Bg2"] },
  { eco: "E60", nameEn: "King's Indian Defense", nameFr: "Défense est-indienne", nameAr: "الدفاع الهندي الملكي", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7"] },
  { eco: "D80", nameEn: "Grünfeld Defense", nameFr: "Défense Grünfeld", nameAr: "دفاع غرونفيلد", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "d5"] },
  { eco: "E20", nameEn: "Nimzo-Indian Defense", nameFr: "Défense nimzo-indienne", nameAr: "الدفاع النيمزو-هندي", moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"] },
  { eco: "E12", nameEn: "Queen's Indian Defense", nameFr: "Défense ouest-indienne", nameAr: "الدفاع الهندي للملكة", moves: ["d4", "Nf6", "c4", "e6", "Nf3", "b6"] },
  { eco: "A60", nameEn: "Modern Benoni", nameFr: "Benoni moderne", nameAr: "دفاع بينوني الحديث", moves: ["d4", "Nf6", "c4", "c5", "d5", "e6"] },
  { eco: "A57", nameEn: "Benko Gambit", nameFr: "Gambit Benko", nameAr: "مناورة فولغا (بنكو)", moves: ["d4", "Nf6", "c4", "c5", "d5", "b5"] },
  { eco: "A80", nameEn: "Dutch Defense", nameFr: "Défense hollandaise", nameAr: "الدفاع الهولندي", moves: ["d4", "f5"] },
  { eco: "A40", nameEn: "Queen's Pawn Opening", nameFr: "Début du pion dame", nameAr: "افتتاح بيدق الملكة", moves: ["d4"] },

  // Flank Openings
  { eco: "A30", nameEn: "English Opening — Symmetrical", nameFr: "Ouverture anglaise — Symétrique", nameAr: "الافتتاح الإنجليزي — المتماثل", moves: ["c4", "c5"] },
  { eco: "A20", nameEn: "English Opening — Reversed Sicilian", nameFr: "Ouverture anglaise — Sicilienne inversée", nameAr: "الافتتاح الإنجليزي — الصقلي المعكوس", moves: ["c4", "e5"] },
  { eco: "A10", nameEn: "English Opening", nameFr: "Ouverture anglaise", nameAr: "الافتتاح الإنجليزي", moves: ["c4"] },
  { eco: "A07", nameEn: "King's Indian Attack", nameFr: "Attaque est-indienne", nameAr: "هجوم الملك الهندي", moves: ["Nf3", "d5", "g3"] },
  { eco: "A06", nameEn: "Réti Opening", nameFr: "Ouverture Réti", nameAr: "افتتاح ريتي", moves: ["Nf3", "d5"] },
  { eco: "A04", nameEn: "Réti Opening", nameFr: "Ouverture Réti", nameAr: "افتتاح ريتي", moves: ["Nf3"] },
  { eco: "A02", nameEn: "Bird's Opening", nameFr: "Ouverture Bird", nameAr: "افتتاح بيرد", moves: ["f4"] },
  { eco: "B00", nameEn: "King's Pawn Opening", nameFr: "Début du pion roi", nameAr: "افتتاح بيدق الملك", moves: ["e4"] },
];

// Lazy-built transposition & SAN prefix index over CC0_ECO_OPENINGS (1,325 verified lines, A00–E99)
interface IndexedCc0Entry {
  eco: string;
  name: string;
  moves: string[];
  line: string;
  posKey: string;
}

let cc0PosIndex: Map<string, IndexedCc0Entry> | null = null;
let cc0EntriesCache: IndexedCc0Entry[] | null = null;
let localizedByEcoPrefix: Map<string, OpeningEntry> | null = null;
const cc0NextMovesCache: Map<string, ExplorerResponse> = new Map();
let cc0NextMovesIndex: Map<
  string,
  Map<string, { san: string; uci: string; count: number; opening: { eco: string; name: string } }>
> | null = null;

function ensureCc0NextMovesIndex(entries: IndexedCc0Entry[]) {
  if (cc0NextMovesIndex) return cc0NextMovesIndex;
  const idx = new Map<
    string,
    Map<string, { san: string; uci: string; count: number; opening: { eco: string; name: string } }>
  >();

  const record = (
    posKey: string,
    san: string,
    uci: string,
    opening: { eco: string; name: string }
  ) => {
    let bucket = idx.get(posKey);
    if (!bucket) {
      bucket = new Map();
      idx.set(posKey, bucket);
    }
    const existing = bucket.get(san);
    if (existing) {
      existing.count += 1;
    } else {
      bucket.set(san, { san, uci, count: 1, opening });
    }
  };

  for (const entry of entries) {
    if (entry.moves.length === 0) continue;
    const maxPlies = Math.min(entry.moves.length, 14);
    try {
      const c = new Chess();
      for (let i = 0; i < maxPlies; i++) {
        const keyBefore = toPosKey(c.fen());
        const mv = c.move(entry.moves[i]);
        if (!mv) break;
        record(keyBefore, mv.san, `${mv.from}${mv.to}${mv.promotion ?? ""}`, {
          eco: entry.eco,
          name: entry.name,
        });
      }
    } catch {
      // skip invalid ECO entry
    }
  }

  cc0NextMovesIndex = idx;
  return idx;
}

/**
 * Canonical transposition-safe FEN/EPD key (piece placement + turn + castling rights).
 * Ignores en-passant, halfmove clock, and fullmove number so transpositions match reliably.
 */
export function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  const placement = parts[0] ?? "";
  const turn = parts[1] ?? "w";
  const castling = parts[2] ?? "-";
  return `${placement} ${turn} ${castling}`;
}

function toPosKey(fen: string): string {
  return normalizeFenKey(fen);
}

function ensureCc0Index(): {
  entries: IndexedCc0Entry[];
  posIndex: Map<string, IndexedCc0Entry>;
  ecoMap: Map<string, OpeningEntry>;
} {
  if (cc0EntriesCache && cc0PosIndex && localizedByEcoPrefix) {
    return {
      entries: cc0EntriesCache,
      posIndex: cc0PosIndex,
      ecoMap: localizedByEcoPrefix,
    };
  }

  const entries: IndexedCc0Entry[] = [];
  const posIndex = new Map<string, IndexedCc0Entry>();

  for (const [eco, name, movesSan, posKey] of CC0_ECO_OPENINGS) {
    const moves = movesSan.split(" ").filter(Boolean);
    const entry: IndexedCc0Entry = { eco, name, moves, line: movesSan, posKey };
    entries.push(entry);
    const existing = posIndex.get(posKey);
    if (!existing || moves.length > existing.moves.length) {
      posIndex.set(posKey, entry);
    }
  }

  const ecoMap = new Map<string, OpeningEntry>();
  for (const cur of OPENING_BOOK) {
    if (!ecoMap.has(cur.eco)) ecoMap.set(cur.eco, cur);
  }

  cc0EntriesCache = entries;
  cc0PosIndex = posIndex;
  localizedByEcoPrefix = ecoMap;
  return { entries, posIndex, ecoMap };
}

function localizeCc0Name(
  eco: string,
  englishName: string,
  ecoMap: Map<string, OpeningEntry>
): { nameEn: string; nameFr: string; nameAr: string } {
  const exact = ecoMap.get(eco);
  if (exact && exact.nameEn.toLowerCase() === englishName.toLowerCase()) {
    return {
      nameEn: exact.nameEn,
      nameFr: exact.nameFr,
      nameAr: exact.nameAr,
    };
  }
  const familyPrefix = englishName.split(":")[0].trim().toLowerCase();
  const byFamily = OPENING_BOOK.find((e) =>
    e.nameEn.toLowerCase().includes(familyPrefix)
  );
  if (byFamily && englishName.includes(":")) {
    const sub = englishName.split(":").slice(1).join(":").trim();
    return {
      nameEn: englishName,
      nameFr: `${byFamily.nameFr.split("—")[0].trim()} — ${sub}`,
      nameAr: `${byFamily.nameAr.split("—")[0].trim()} — ${sub}`,
    };
  }
  return {
    nameEn: englishName,
    nameFr: englishName,
    nameAr: englishName,
  };
}

export function getEcoDatabaseStats(): { lines: number; uniqueEcoCodes: number } {
  const { entries } = ensureCc0Index();
  const ecos = new Set(entries.map((e) => e.eco));
  return { lines: entries.length, uniqueEcoCodes: ecos.size };
}

export function detectOpening(
  sanList: string[],
  fen?: string
): OpeningMatch | null {
  if (sanList.length === 0 && !fen) return null;

  const { entries, posIndex, ecoMap } = ensureCc0Index();

  // 1. Longest SAN prefix match in curated multilingual book
  let bestCurated: OpeningEntry | null = null;
  if (sanList.length > 0) {
    for (const entry of OPENING_BOOK) {
      if (entry.moves.length > sanList.length) continue;
      let matches = true;
      for (let i = 0; i < entry.moves.length; i++) {
        if (sanList[i] !== entry.moves[i]) {
          matches = false;
          break;
        }
      }
      if (matches && (!bestCurated || entry.moves.length > bestCurated.moves.length)) {
        bestCurated = entry;
      }
    }
  }

  // 2. Longest SAN prefix match in full CC0 ECO database (1,325 lines, A00–E99)
  let bestCc0: IndexedCc0Entry | null = null;
  if (sanList.length > 0) {
    for (const entry of entries) {
      if (entry.moves.length > sanList.length) continue;
      let matches = true;
      for (let i = 0; i < entry.moves.length; i++) {
        if (sanList[i] !== entry.moves[i]) {
          matches = false;
          break;
        }
      }
      if (matches && (!bestCc0 || entry.moves.length > bestCc0.moves.length)) {
        bestCc0 = entry;
      }
    }
  }

  // 3. Transposition lookup via FEN `posKey` (handles move-order transpositions!)
  let transposedMatch: IndexedCc0Entry | null = null;
  let effectiveFen = fen;
  if (!effectiveFen && sanList.length > 0 && sanList.length <= 24) {
    try {
      const chess = new Chess();
      for (const san of sanList) {
        if (!chess.move(san)) break;
      }
      effectiveFen = chess.fen();
    } catch {
      effectiveFen = undefined;
    }
  }
  if (effectiveFen) {
    transposedMatch = posIndex.get(toPosKey(effectiveFen)) ?? null;
  }

  // Pick the deepest match; prefer curated multilingual on ties
  const curatedLen = bestCurated?.moves.length ?? 0;
  const cc0Len = bestCc0?.moves.length ?? 0;
  const transLen = transposedMatch?.moves.length ?? 0;

  if (curatedLen === 0 && cc0Len === 0 && transLen === 0) return null;

  if (transposedMatch && transLen > Math.max(curatedLen, cc0Len)) {
    const loc = localizeCc0Name(transposedMatch.eco, transposedMatch.name, ecoMap);
    return {
      eco: transposedMatch.eco,
      ...loc,
      line: transposedMatch.line,
      matchedPlies: transposedMatch.moves.length,
      transposed: true,
    };
  }

  if (bestCc0 && cc0Len > curatedLen) {
    const loc = localizeCc0Name(bestCc0.eco, bestCc0.name, ecoMap);
    return {
      eco: bestCc0.eco,
      ...loc,
      line: bestCc0.line,
      matchedPlies: bestCc0.moves.length,
      transposed: false,
    };
  }

  if (bestCurated) {
    return {
      eco: bestCurated.eco,
      nameEn: bestCurated.nameEn,
      nameFr: bestCurated.nameFr,
      nameAr: bestCurated.nameAr,
      line: bestCurated.moves.join(" "),
      matchedPlies: bestCurated.moves.length,
      transposed: false,
    };
  }

  if (transposedMatch) {
    const loc = localizeCc0Name(transposedMatch.eco, transposedMatch.name, ecoMap);
    return {
      eco: transposedMatch.eco,
      ...loc,
      line: transposedMatch.line,
      matchedPlies: transposedMatch.moves.length,
      transposed: true,
    };
  }

  return null;
}

export function getLocalizedOpeningName(
  opening: { eco?: string; nameAr?: string; nameEn?: string; nameFr?: string } | null | undefined,
  lang: AppLanguage
): string | null {
  if (!opening) return null;
  if (lang === "ar" && opening.nameAr) return opening.nameAr;
  if (lang === "fr" && opening.nameFr) return opening.nameFr;
  if (lang === "en" && opening.nameEn) return opening.nameEn;

  const byAr = opening.nameAr
    ? OPENING_BOOK.find((e) => e.nameAr === opening.nameAr)
    : undefined;
  const byEco =
    !byAr && opening.eco
      ? OPENING_BOOK.find((e) => e.eco === opening.eco)
      : undefined;
  const entry = byAr ?? byEco;
  if (entry) {
    return lang === "fr" ? entry.nameFr : lang === "ar" ? entry.nameAr : entry.nameEn;
  }
  return opening.nameEn ?? opening.nameFr ?? opening.nameAr ?? null;
}

/**
 * Local CC0 ECO book fallback used when Lichess Opening Explorer is offline or rate-limited (HTTP 429).
 * Matches by exact FEN transposition key so move-order transpositions yield legal book continuations.
 */
export function getLocalBookNextMoves(fen: string): ExplorerResponse {
  if (!fen) {
    return { source: "local", opening: null, totalGames: 0, moves: [] };
  }

  const targetKey = toPosKey(fen);
  const cachedResult = cc0NextMovesCache.get(targetKey);
  if (cachedResult) return cachedResult;

  const { entries } = ensureCc0Index();
  let matchedOpening: { eco: string; name: string } | null = null;

  // Check fast direct match for the current position label
  const exactPosEntry = cc0PosIndex?.get(targetKey);
  if (exactPosEntry) {
    matchedOpening = { eco: exactPosEntry.eco, name: exactPosEntry.name };
  }

  const nextIdx = ensureCc0NextMovesIndex(entries);
  const moveBuckets = nextIdx.get(targetKey);
  if (!moveBuckets || moveBuckets.size === 0) {
    const empty: ExplorerResponse = {
      source: "local",
      opening: matchedOpening,
      totalGames: 0,
      moves: [],
    };
    if (cc0NextMovesCache.size < 400) cc0NextMovesCache.set(targetKey, empty);
    return empty;
  }

  const totalCount = Array.from(moveBuckets.values()).reduce(
    (sum, b) => sum + b.count,
    0
  );
  if (totalCount === 0) {
    return { source: "local", opening: matchedOpening, totalGames: 0, moves: [] };
  }

  const moves: ExplorerMove[] = Array.from(moveBuckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((b) => ({
      san: b.san,
      uci: b.uci,
      whitePct: 38,
      drawsPct: 32,
      blackPct: 30,
      totalGames: b.count,
      opening: b.opening,
    }));

  const response: ExplorerResponse = {
    source: "local",
    opening: matchedOpening,
    totalGames: totalCount,
    moves,
  };
  if (cc0NextMovesCache.size < 400) {
    cc0NextMovesCache.set(targetKey, response);
  }
  return response;
}
