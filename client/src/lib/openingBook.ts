export interface OpeningMatch {
  eco: string;
  nameAr: string;
  line: string;
  matchedPlies: number;
}

interface OpeningEntry {
  eco: string;
  nameAr: string;
  moves: string[];
}

const OPENING_BOOK: OpeningEntry[] = [
  // Deepest variations first so longest match wins
  // Italian & Two Knights
  { eco: "C52", nameAr: "الافتتاح الإيطالي — مناورة إيفانز", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "b4"] },
  { eco: "C54", nameAr: "الافتتاح الإيطالي — جيووكو بيانو الكلاسيكي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4"] },
  { eco: "C50", nameAr: "الافتتاح الإيطالي — جيووكو بيانو", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"] },
  { eco: "C57", nameAr: "دفاع الحصانين — هجوم الكبد المقلي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5"] },
  { eco: "C55", nameAr: "دفاع الحصانين", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"] },
  { eco: "C50", nameAr: "الافتتاح الإيطالي", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4"] },

  // Ruy Lopez (Spanish)
  { eco: "C89", nameAr: "الافتتاح الإسباني — هجوم مارشال", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "O-O", "c3", "d5"] },
  { eco: "C84", nameAr: "الافتتاح الإسباني (روي لوبيز) — المغلق", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"] },
  { eco: "C80", nameAr: "الافتتاح الإسباني (روي لوبيز) — المفتوح", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Nxe4"] },
  { eco: "C68", nameAr: "الافتتاح الإسباني — تفريعة التبادل", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Bxc6"] },
  { eco: "C65", nameAr: "الافتتاح الإسباني (روي لوبيز) — دفاع برلين", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6"] },
  { eco: "C70", nameAr: "الافتتاح الإسباني (روي لوبيز) — دفاع مورفي", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"] },
  { eco: "C60", nameAr: "الافتتاح الإسباني (روي لوبيز)", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5"] },

  // Scotch, Petrov, Philidor, King's Gambit, Vienna
  { eco: "C45", nameAr: "الافتتاح الإسكتلندي — التفريعة الكلاسيكية", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Bc5"] },
  { eco: "C44", nameAr: "مناورة الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Bc4"] },
  { eco: "C45", nameAr: "الافتتاح الإسكتلندي", moves: ["e4", "e5", "Nf3", "Nc6", "d4"] },
  { eco: "C41", nameAr: "دفاع فيليدور — هجوم مورفي", moves: ["e4", "e5", "Nf3", "d6", "d4", "Bg4"] },
  { eco: "C41", nameAr: "دفاع فيليدور", moves: ["e4", "e5", "Nf3", "d6"] },
  { eco: "C42", nameAr: "دفاع بتروف (الروسي)", moves: ["e4", "e5", "Nf3", "Nf6"] },
  { eco: "C46", nameAr: "افتتاح الأحصنة الأربعة", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"] },
  { eco: "C33", nameAr: "مناورة الملك المقبولة", moves: ["e4", "e5", "f4", "exf4"] },
  { eco: "C31", nameAr: "مناورة الملك — فالكبير المضادة", moves: ["e4", "e5", "f4", "d5"] },
  { eco: "C30", nameAr: "مناورة الملك", moves: ["e4", "e5", "f4"] },
  { eco: "C25", nameAr: "افتتاح فيينا", moves: ["e4", "e5", "Nc3"] },
  { eco: "C23", nameAr: "افتتاح الفيل", moves: ["e4", "e5", "Bc4"] },
  { eco: "C20", nameAr: "افتتاح بيدق الملك", moves: ["e4", "e5"] },

  // Sicilian Defense
  { eco: "B90", nameAr: "الدفاع الصقلي — تفريعة ناجدورف", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"] },
  { eco: "B70", nameAr: "الدفاع الصقلي — التنين", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6"] },
  { eco: "B60", nameAr: "الدفاع الصقلي — الكلاسيكي", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "Nc6"] },
  { eco: "B50", nameAr: "الدفاع الصقلي المفتوح", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4"] },
  { eco: "B48", nameAr: "الدفاع الصقلي — تايمانوف", moves: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "Nc6"] },
  { eco: "B41", nameAr: "الدفاع الصقلي — كان", moves: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "a6"] },
  { eco: "B33", nameAr: "الدفاع الصقلي — سفيشنيكوف", moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5"] },
  { eco: "B35", nameAr: "الدفاع الصقلي — التنين المتسارع", moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "g6"] },
  { eco: "B21", nameAr: "الدفاع الصقلي — مناورة سميث-مورا", moves: ["e4", "c5", "d4", "cxd4", "c3"] },
  { eco: "B23", nameAr: "الدفاع الصقلي المغلق", moves: ["e4", "c5", "Nc3"] },
  { eco: "B22", nameAr: "الدفاع الصقلي — ألابين", moves: ["e4", "c5", "c3"] },
  { eco: "B20", nameAr: "الدفاع الصقلي", moves: ["e4", "c5"] },

  // French, Caro-Kann, Pirc, Scandinavian, Alekhine
  { eco: "C15", nameAr: "الدفاع الفرنسي — فيناوير", moves: ["e4", "e6", "d4", "d5", "Nc3", "Bb4"] },
  { eco: "C11", nameAr: "الدفاع الفرنسي — الكلاسيكي", moves: ["e4", "e6", "d4", "d5", "Nc3", "Nf6"] },
  { eco: "C03", nameAr: "الدفاع الفرنسي — تاراش", moves: ["e4", "e6", "d4", "d5", "Nd2"] },
  { eco: "C02", nameAr: "الدفاع الفرنسي — التقدم", moves: ["e4", "e6", "d4", "d5", "e5"] },
  { eco: "C01", nameAr: "الدفاع الفرنسي — التبادل", moves: ["e4", "e6", "d4", "d5", "exd5"] },
  { eco: "C00", nameAr: "الدفاع الفرنسي", moves: ["e4", "e6"] },
  { eco: "B18", nameAr: "دفاع كارو-كان — الكلاسيكي", moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"] },
  { eco: "B13", nameAr: "دفاع كارو-كان — هجوم بانوف", moves: ["e4", "c6", "d4", "d5", "exd5", "cxd5", "c4"] },
  { eco: "B12", nameAr: "دفاع كارو-كان — التقدم", moves: ["e4", "c6", "d4", "d5", "e5"] },
  { eco: "B10", nameAr: "دفاع كارو-كان", moves: ["e4", "c6"] },
  { eco: "B07", nameAr: "دفاع بيرتس", moves: ["e4", "d6", "d4", "Nf6"] },
  { eco: "B01", nameAr: "الدفاع الإسكندنافي — الحديث", moves: ["e4", "d5", "exd5", "Nf6"] },
  { eco: "B01", nameAr: "الدفاع الإسكندنافي", moves: ["e4", "d5"] },
  { eco: "B02", nameAr: "دفاع أليخين", moves: ["e4", "Nf6"] },

  // Queen's Pawn & Indian Defenses
  { eco: "D37", nameAr: "مناورة الملكة المرفوضة — الكلاسيكية", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bf4"] },
  { eco: "D35", nameAr: "مناورة الملكة المرفوضة — التبادل", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5"] },
  { eco: "D30", nameAr: "مناورة الملكة المرفوضة", moves: ["d4", "d5", "c4", "e6"] },
  { eco: "D20", nameAr: "مناورة الملكة المقبولة", moves: ["d4", "d5", "c4", "dxc4"] },
  { eco: "D43", nameAr: "الدفاع شبه السلافي", moves: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "e6"] },
  { eco: "D10", nameAr: "الدفاع السلافي", moves: ["d4", "d5", "c4", "c6"] },
  { eco: "D06", nameAr: "مناورة الملكة", moves: ["d4", "d5", "c4"] },
  { eco: "D02", nameAr: "نظام لندن", moves: ["d4", "d5", "Bf4"] },
  { eco: "A45", nameAr: "نظام لندن", moves: ["d4", "Nf6", "Bf4"] },
  { eco: "E04", nameAr: "الافتتاح الكتالوني", moves: ["d4", "Nf6", "c4", "e6", "g3", "d5", "Bg2"] },
  { eco: "E60", nameAr: "الدفاع الهندي الملكي", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7"] },
  { eco: "D80", nameAr: "دفاع غرونفيلد", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "d5"] },
  { eco: "E20", nameAr: "الدفاع النيمزو-هندي", moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"] },
  { eco: "E12", nameAr: "الدفاع الهندي للملكة", moves: ["d4", "Nf6", "c4", "e6", "Nf3", "b6"] },
  { eco: "A60", nameAr: "دفاع بينوني الحديث", moves: ["d4", "Nf6", "c4", "c5", "d5", "e6"] },
  { eco: "A57", nameAr: "مناورة فولغا (بنكو)", moves: ["d4", "Nf6", "c4", "c5", "d5", "b5"] },
  { eco: "A80", nameAr: "الدفاع الهولندي", moves: ["d4", "f5"] },
  { eco: "A40", nameAr: "افتتاح بيدق الملكة", moves: ["d4"] },

  // Flank Openings
  { eco: "A30", nameAr: "الافتتاح الإنجليزي — المتماثل", moves: ["c4", "c5"] },
  { eco: "A20", nameAr: "الافتتاح الإنجليزي — الصقلي المعكوس", moves: ["c4", "e5"] },
  { eco: "A10", nameAr: "الافتتاح الإنجليزي", moves: ["c4"] },
  { eco: "A07", nameAr: "هجوم الملك الهندي", moves: ["Nf3", "d5", "g3"] },
  { eco: "A06", nameAr: "افتتاح ريتي", moves: ["Nf3", "d5"] },
  { eco: "A04", nameAr: "افتتاح ريتي", moves: ["Nf3"] },
  { eco: "A02", nameAr: "افتتاح بيرد", moves: ["f4"] },
  { eco: "B00", nameAr: "افتتاح بيدق الملك", moves: ["e4"] },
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
    nameAr: best.nameAr,
    line: best.moves.join(" "),
    matchedPlies: best.moves.length,
  };
}
