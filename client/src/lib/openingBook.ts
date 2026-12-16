import type { AppLanguage } from "@shared/chess";

export interface OpeningMatch {
  eco: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  line: string;
  matchedPlies: number;
}

interface OpeningEntry {
  eco: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  moves: string[];
}

const OPENING_BOOK: OpeningEntry[] = [
  // Deepest variations first so longest match wins
  // Italian & Two Knights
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

  // Scotch, Petrov, Philidor, King's Gambit, Vienna
  { eco: "C45", nameEn: "Scotch Game — Classical Variation", nameFr: "Partie écossaise — Variante classique", nameAr: "الافتتاح الإسكتلندي — التفريعة الكلاسيكية", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Bc5"] },
  { eco: "C44", nameEn: "Scotch Gambit", nameFr: "Gambit écossais", nameAr: "مناورة الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Bc4"] },
  { eco: "C45", nameEn: "Scotch Game", nameFr: "Partie écossaise", nameAr: "الافتتاح الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4"] },
  { eco: "C41", nameEn: "Philidor Defense — Morphy Attack", nameFr: "Défense Philidor — Attaque Morphy", nameAr: "دفاع فيليدور — هجوم مورفي", moves: ["e4", "e5", "Nf3", "d6", "d4", "Bg4"] },
  { eco: "C41", nameEn: "Philidor Defense", nameFr: "Défense Philidor", nameAr: "دفاع فيليدور", moves: ["e4", "e5", "Nf3", "d6"] },
  { eco: "C42", nameEn: "Petrov's Defense", nameFr: "Défense Petrov", nameAr: "دفاع بتروف (الروسي)", moves: ["e4", "e5", "Nf3", "Nf6"] },
  { eco: "C46", nameEn: "Four Knights Game", nameFr: "Partie des quatre cavaliers", nameAr: "افتتاح الأحصنة الأربعة", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"] },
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

export function detectOpening(sanList: string[]): OpeningMatch | null {
  if (sanList.length === 0) return null;

  let best: OpeningEntry | null = null;
  for (const entry of OPENING_BOOK) {
    if (entry.moves.length > sanList.length) continue;
    let matches = true;
    for (let i = 0; i < entry.moves.length; i++) {
      if (sanList[i] !== entry.moves[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      if (!best || entry.moves.length > best.moves.length) {
        best = entry;
      }
    }
  }

  if (!best) return null;
  return {
    eco: best.eco,
    nameEn: best.nameEn,
    nameFr: best.nameFr,
    nameAr: best.nameAr,
    line: best.moves.join(" "),
    matchedPlies: best.moves.length,
  };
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
  const byEco = !byAr && opening.eco
    ? OPENING_BOOK.find((e) => e.eco === opening.eco)
    : undefined;
  const entry = byAr ?? byEco;
  if (entry) {
    return lang === "fr" ? entry.nameFr : lang === "ar" ? entry.nameAr : entry.nameEn;
  }
  return opening.nameEn ?? opening.nameFr ?? opening.nameAr ?? null;
}
