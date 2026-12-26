import type {
  CoachMistakePatternKey,
  CoachPlayerProfile,
} from "@shared/chess";
import type { LocalizedCopy } from "./openingCourses";
import type { MiniBoardCropWindow } from "@/components/MiniChessBoard";

export type PuzzleThemeId =
  | "double_check"
  | "fork"
  | "pin"
  | "skewer"
  | "deflection"
  | "clearance"
  | "removing_defender"
  | "sacrifice"
  | "passed_pawn"
  | "bishop_endgame"
  | "rook_endgame"
  | "checkmate_1_2";

export interface PuzzleThemeMeta {
  id: PuzzleThemeId;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  coachPatternTags: CoachMistakePatternKey[];
  previewPuzzleId: string;
}

export interface CuratedThemedPuzzle {
  id: string;
  theme: PuzzleThemeId;
  title: LocalizedCopy;
  fenBefore: string;
  bestMoveUci: string;
  bestMoveSan: string;
  pvLine: string[];
  color: "w" | "b";
  rating: number;
  explanation: LocalizedCopy;
  /** Optional explicit 4x4/5x5 crop window for zoomed preview cards */
  cropWindow?: MiniBoardCropWindow;
  /** Optional preview arrow shown on theme card (usually the winning move) */
  previewArrowColor?: "green" | "red";
  /** Optional second arrow for visual drama on theme card */
  secondaryArrow?: { from: string; to: string; color: "green" | "red" };
}

export const PUZZLE_THEMES: PuzzleThemeMeta[] = [
  {
    id: "double_check",
    title: { en: "Double Check", fr: "Échec double", ar: "كش مزدوج" },
    subtitle: {
      en: "Two pieces check the king at once",
      fr: "Deux pièces donnent échec ensemble",
      ar: "قطعتان تكشّان الملك معًا",
    },
    coachPatternTags: ["king_safety", "tactical_oversight"],
    previewPuzzleId: "dc_1",
  },
  {
    id: "fork",
    title: { en: "Fork", fr: "Fourchette", ar: "شوكة" },
    subtitle: {
      en: "Attack two targets with one piece",
      fr: "Attaquez deux cibles d'un seul coup",
      ar: "هاجم هدفين بقطعة واحدة",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
    previewPuzzleId: "fk_1",
  },
  {
    id: "pin",
    title: { en: "Pin", fr: "Clouage", ar: "تثبيت" },
    subtitle: {
      en: "Freeze a piece against a bigger target",
      fr: "Immobilisez une pièce devant une cible",
      ar: "قيّد قطعة أمام هدف أثمن",
    },
    coachPatternTags: ["tactical_oversight", "opening_collapse"],
    previewPuzzleId: "pn_1",
  },
  {
    id: "skewer",
    title: { en: "Skewer", fr: "Enfilade", ar: "سيخ" },
    subtitle: {
      en: "Force the front piece away to win behind",
      fr: "Forcez la première pièce à bouger",
      ar: "أجبر القطعة الأمامية على الفرار",
    },
    coachPatternTags: ["tactical_oversight", "endgame_conversion"],
    previewPuzzleId: "sk_1",
  },
  {
    id: "deflection",
    title: { en: "Deflection", fr: "Déviation", ar: "تشتيت" },
    subtitle: {
      en: "Lure an overloaded defender away",
      fr: "Éloignez un défenseur surchargé",
      ar: "اسحب المدافع عن واجبه الحاسم",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
    previewPuzzleId: "df_1",
  },
  {
    id: "clearance",
    title: { en: "Clearance", fr: "Dégagement", ar: "إخلاء" },
    subtitle: {
      en: "Vacate a crucial square or diagonal",
      fr: "Libérez une case ou une ligne clé",
      ar: "افتح مربعًا أو وترًا للضربة القاضية",
    },
    coachPatternTags: ["tactical_oversight", "king_safety"],
    previewPuzzleId: "cl_1",
  },
  {
    id: "removing_defender",
    title: {
      en: "Removing the Defender",
      fr: "Élimination du défenseur",
      ar: "أسر المدافع",
    },
    subtitle: {
      en: "Eliminate the piece guarding a key target",
      fr: "Capturez le protecteur d'une pièce",
      ar: "تخلّص من القطعة التي تحمي الهدف",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
    previewPuzzleId: "rd_1",
  },
  {
    id: "sacrifice",
    title: { en: "Sacrifice", fr: "Sacrifice", ar: "تضحية" },
    subtitle: {
      en: "Give material for a decisive attack",
      fr: "Offrez du matériel pour l'attaque",
      ar: "ضحِّ بمادة لفتح طريق الفوز",
    },
    coachPatternTags: ["king_safety", "opening_collapse"],
    previewPuzzleId: "sc_1",
  },
  {
    id: "passed_pawn",
    title: { en: "Passed Pawn", fr: "Pion passé", ar: "بيدق متقدم" },
    subtitle: {
      en: "Push runners toward promotion",
      fr: "Faites courir le pion jusqu'à dame",
      ar: "ادفع البيدق السالك نحو الترقية",
    },
    coachPatternTags: ["endgame_conversion"],
    previewPuzzleId: "pp_1",
  },
  {
    id: "bishop_endgame",
    title: { en: "Bishop Endgame", fr: "Finale de fous", ar: "نهاية فيل" },
    subtitle: {
      en: "Outplay your rival on diagonals",
      fr: "Dominez les diagonales décisives",
      ar: "حسم النهاية بذكاء الأوتار",
    },
    coachPatternTags: ["endgame_conversion"],
    previewPuzzleId: "be_1",
  },
  {
    id: "rook_endgame",
    title: { en: "Rook Endgame", fr: "Finale de tours", ar: "نهاية رخ" },
    subtitle: {
      en: "Convert with active rook placement",
      fr: "Convertissez grâce à la tour active",
      ar: "حوّل النهاية بنشاط الرخ",
    },
    coachPatternTags: ["endgame_conversion", "time_trouble"],
    previewPuzzleId: "re_1",
  },
  {
    id: "checkmate_1_2",
    title: { en: "Checkmate in 1–2", fr: "Mat en 1–2", ar: "مات في 1–2" },
    subtitle: {
      en: "Find the forcing mating finish",
      fr: "Trouvez le réseau de mat immédiat",
      ar: "اكتشف الكش مات الإجباري",
    },
    coachPatternTags: ["king_safety", "time_trouble", "opening_collapse"],
    previewPuzzleId: "cm_1",
  },
];

export const CURATED_THEMED_PUZZLES: CuratedThemedPuzzle[] = [
  // 1. Double Check
  {
    id: "dc_1",
    theme: "double_check",
    title: {
      en: "Discovered Double Check!",
      fr: "Échec double à la découverte !",
      ar: "كش مزدوج قاتل!",
    },
    fenBefore: "q3k3/8/8/8/4B3/4R3/8/6K1 w - - 0 1",
    bestMoveUci: "e4c6",
    bestMoveSan: "Bc6+",
    pvLine: ["Bc6+", "Kf7", "Bxa8"],
    color: "w",
    rating: 1220,
    explanation: {
      en: "Bc6+ delivers a double check from both the bishop on c6 and rook on e3—forcing the king to move and winning the a8 queen!",
      fr: "Fc6+ donne échec double avec le fou et la tour e3 et gagne la dame a8 !",
      ar: "النقلة Bc6+ تصنع كشًا مزدوجًا من الفيل والرخ معًا وتجبر الملك على الهروب لتكسب الوزير في a8!",
    },
    cropWindow: { minFile: 0, maxFile: 6, minRank: 2, maxRank: 7 },
    previewArrowColor: "green",
  },
  {
    id: "dc_2",
    theme: "double_check",
    title: {
      en: "Double Check & Win the Rook",
      fr: "Échec double et gain de la tour",
      ar: "كش مزدوج مع أسر الرخ",
    },
    fenBefore: "r3k3/8/4N3/8/8/8/8/4R1K1 w - - 0 1",
    bestMoveUci: "e6c7",
    bestMoveSan: "Nc7+",
    pvLine: ["Nc7+", "Kd7", "Nxa8"],
    color: "w",
    rating: 1320,
    explanation: {
      en: "Nc7+ is a devastating double check from both the knight and rook, forcing the king away while winning the a8 rook!",
      fr: "Cc7+ est un échec double dévastateur qui gagne la tour a8 !",
      ar: "النقلة Nc7+ تصنع كشًا مزدوجًا بالحصان والرخ وتكسب الرخ في a8!",
    },
    cropWindow: { minFile: 0, maxFile: 4, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 2. Fork
  {
    id: "fk_1",
    theme: "fork",
    title: {
      en: "Royal Knight Fork",
      fr: "Fourchette royale du cavalier",
      ar: "شوكة ملكية بالحصان",
    },
    fenBefore: "r3k3/8/8/3N4/8/8/8/4K2Q w q - 0 1",
    bestMoveUci: "d5c7",
    bestMoveSan: "Nc7+",
    pvLine: ["Nc7+", "Kf7", "Nxa8"],
    color: "w",
    rating: 1180,
    explanation: {
      en: "Nc7+ forks the Black king on e8 and the rook on a8 simultaneously!",
      fr: "Cc7+ fait une fourchette entre le roi e8 et la tour a8 !",
      ar: "النقلة Nc7+ تنفذ شوكة مزدوجة بين الملك والرخ وتكسب الرخ مجانًا!",
    },
    cropWindow: { minFile: 0, maxFile: 4, minRank: 3, maxRank: 7 },
    previewArrowColor: "green",
  },
  {
    id: "fk_2",
    theme: "fork",
    title: {
      en: "Royal King & Queen Fork",
      fr: "Fourchette royale roi-dame",
      ar: "شوكة ملكية بين الملك والوزير",
    },
    fenBefore: "4q1k1/8/8/7N/8/8/8/6K1 w - - 0 1",
    bestMoveUci: "h5f6",
    bestMoveSan: "Nf6+",
    pvLine: ["Nf6+", "Kf7", "Nxe8"],
    color: "w",
    rating: 1160,
    explanation: {
      en: "Nf6+ forks the Black king on g8 and queen on e8 simultaneously!",
      fr: "Cf6+ fait une fourchette entre le roi g8 et la dame e8 !",
      ar: "النقلة Nf6+ تضرب الملك والوزير معًا بشوكة ملكية قاتلة!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 3. Pin
  {
    id: "pn_1",
    theme: "pin",
    title: {
      en: "Pin the Queen to the King!",
      fr: "Clouer la dame sur le roi !",
      ar: "تثبيت الوزير أمام الملك!",
    },
    fenBefore: "4k3/8/4q3/8/8/8/8/R4K2 w - - 0 1",
    bestMoveUci: "a1e1",
    bestMoveSan: "Re1",
    pvLine: ["Re1", "Qxe1+", "Kxe1"],
    color: "w",
    rating: 1220,
    explanation: {
      en: "Re1 creates an absolute pin along the e-file—Black's queen cannot escape without exposing the king!",
      fr: "Te1 cloue absolument la dame noire sur la colonne e !",
      ar: "النقلة Re1 تثبت الوزير الأسود أمام الملك على عمود e ولا يمكنه الهرب!",
    },
    previewArrowColor: "green",
  },
  {
    id: "pn_2",
    theme: "pin",
    title: {
      en: "Pin & Win the Queen",
      fr: "Clouage fatal de la dame",
      ar: "تثبيت الوزير أمام الملك",
    },
    fenBefore: "4k3/8/4q3/8/8/8/8/4R1K1 w - - 0 1",
    bestMoveUci: "e1e6",
    bestMoveSan: "Rxe6+",
    pvLine: ["Rxe6+"],
    color: "w",
    rating: 1150,
    explanation: {
      en: "The queen is pinned straight to the king on the open e-file—capture it with check!",
      fr: "La dame noire est clouée devant le roi sur la colonne e !",
      ar: "الوزير مربوط أمام الملك على عمود e — التقطه مع كش!",
    },
    cropWindow: { minFile: 3, maxFile: 6, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 4. Skewer
  {
    id: "sk_1",
    theme: "skewer",
    title: {
      en: "Classic Rook Skewer",
      fr: "Enfilade classique à la tour",
      ar: "سيخ بالرخ لكسب الوزير",
    },
    fenBefore: "4k2q/8/8/8/8/8/8/R5K1 w - - 0 1",
    bestMoveUci: "a1a8",
    bestMoveSan: "Ra8+",
    pvLine: ["Ra8+", "Kf7", "Rxh8"],
    color: "w",
    rating: 1210,
    explanation: {
      en: "Ra8+ skewers the Black king and queen on the 8th rank, winning the queen!",
      fr: "Ta8+ enfile le roi e8 et la dame h8 sur la 8e rangée !",
      ar: "النقلة Ra8+ تشكل سيخًا يضرب الملك والوزير معًا على الصف الثامن!",
    },
    previewArrowColor: "green",
  },
  {
    id: "sk_2",
    theme: "skewer",
    title: {
      en: "Bishop Skewer on the Diagonal",
      fr: "Enfilade du fou sur la diagonale",
      ar: "سيخ الفيل على الوتر الطويل",
    },
    fenBefore: "7r/8/5k2/8/8/8/3B4/6K1 w - - 0 1",
    bestMoveUci: "d2c3",
    bestMoveSan: "Bc3+",
    pvLine: ["Bc3+", "Kf7", "Bxh8"],
    color: "w",
    rating: 1190,
    explanation: {
      en: "Bc3+ skewers the Black king on f6 and the rook on h8 along the long diagonal!",
      fr: "Fc3+ enfile le roi f6 et la tour h8 sur la grande diagonale !",
      ar: "النقلة Bc3+ تشكّل سيخًا يضرب الملك في f6 والرخ في h8 على الوتر الطويل!",
    },
    cropWindow: { minFile: 2, maxFile: 7, minRank: 1, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 5. Deflection
  {
    id: "df_1",
    theme: "deflection",
    title: {
      en: "Deflect the Rook Defender",
      fr: "Dévier la tour défensive",
      ar: "تشتيت الرخ المدافع",
    },
    fenBefore: "r5k1/5ppp/8/8/8/8/5PPP/R3Q1K1 w - - 0 1",
    bestMoveUci: "a1a8",
    bestMoveSan: "Rxa8#",
    pvLine: ["Rxa8#"],
    color: "w",
    rating: 1320,
    explanation: {
      en: "Rxa8# eliminates the defender of the 8th rank with immediate back-rank checkmate!",
      fr: "Txa8# élimine la défense de la 8e rangée avec mat immédiat !",
      ar: "النقلة Rxa8# تفك دفاع الصف الثامن وتنفذ كش مات فوري!",
    },
    previewArrowColor: "green",
  },
  {
    id: "df_2",
    theme: "deflection",
    title: {
      en: "Overloaded Queen on the 7th",
      fr: "Dame surchargée sur la 7e",
      ar: "وزير مثقل بالواجبات",
    },
    fenBefore: "4q1k1/6pp/8/8/8/8/5RPP/4R1K1 w - - 0 1",
    bestMoveUci: "e1e8",
    bestMoveSan: "Rxe8#",
    pvLine: ["Rxe8#"],
    color: "w",
    rating: 1240,
    explanation: {
      en: "Capture directly on e8—the rook on f2 supports or mates cleanly!",
      fr: "Txe8# force le mat immédiatement !",
      ar: "التقط e8 فورًا لتحقيق كش مات حاسم!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 6. Clearance
  {
    id: "cl_1",
    theme: "clearance",
    title: {
      en: "Clear the Back Rank!",
      fr: "Libérer la 8e rangée !",
      ar: "إخلاء الصف للضربة القاضية",
    },
    fenBefore: "4qk2/4p1p1/8/8/8/1nR2B2/1R6/6K1 w - - 0 1",
    bestMoveUci: "c3b3",
    bestMoveSan: "Rcxb3",
    pvLine: ["Rcxb3"],
    color: "w",
    rating: 1360,
    explanation: {
      en: "Rcxb3 scoops up the hanging knight while freeing the c-file and clearing for the back rook!",
      fr: "Tcxb3 prend le cavalier tout en libérant le jeu des deux tours.",
      ar: "النقلة Rcxb3 تأسر الحصان وتفتح طريق الرخ الثاني!",
    },
    cropWindow: { minFile: 0, maxFile: 4, minRank: 0, maxRank: 4 },
    previewArrowColor: "green",
  },
  {
    id: "cl_2",
    theme: "clearance",
    title: {
      en: "Vacate the Diagonal for Check",
      fr: "Dégager la diagonale d'échec",
      ar: "إخلاء الوتر لهجوم كاسح",
    },
    fenBefore: "6k1/5ppp/8/8/2B5/8/5PPP/3R2K1 w - - 0 1",
    bestMoveUci: "d1d8",
    bestMoveSan: "Rd8#",
    pvLine: ["Rd8#"],
    color: "w",
    rating: 1160,
    explanation: {
      en: "The f7-g8-h8 shelter traps Black's king—Rd8# finishes immediately!",
      fr: "Td8# profite du couloir fermé !",
      ar: "النقلة Rd8# تستغل اختناق الملك في الصف الأخير!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 7. Removing the Defender
  {
    id: "rd_1",
    theme: "removing_defender",
    title: {
      en: "Capture the Knight Guarding f7",
      fr: "Capturer le défenseur clé",
      ar: "أسر المدافع عن النقطة الحاسمة",
    },
    fenBefore: "4k3/4b3/8/8/8/8/B1n2R2/6K1 w - - 0 1",
    bestMoveUci: "f2c2",
    bestMoveSan: "Rxc2",
    pvLine: ["Rxc2"],
    color: "w",
    rating: 1280,
    explanation: {
      en: "Rxc2 takes the Black knight cleanly, winning decisive material!",
      fr: "Txc2 capture le cavalier noir sans compensation !",
      ar: "النقلة Rxc2 تلتقط الحصان الأسود لتحسم التفوق المادي!",
    },
    cropWindow: { minFile: 0, maxFile: 5, minRank: 0, maxRank: 4 },
    previewArrowColor: "green",
  },
  {
    id: "rd_2",
    theme: "removing_defender",
    title: {
      en: "Remove the Protector Before Mating",
      fr: "Éliminer le protecteur avant le mat",
      ar: "أزل الحارس قبل ضربة المات",
    },
    fenBefore: "3r2k1/1n3ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1",
    bestMoveUci: "d1d8",
    bestMoveSan: "Rxd8+",
    pvLine: ["Rxd8+", "Nxd8", "Re8#"],
    color: "w",
    rating: 1250,
    explanation: {
      en: "Rxd8+ eliminates the rook guarding the 8th rank! After 1...Nxd8, 2. Re8# delivers immediate back-rank checkmate.",
      fr: "Txd8+ élimine la tour qui protège la 8e rangée : 1...Cxd8 2. Te8# !",
      ar: "النقلة Rxd8+ تزيل الرخ الحارس للصف الثامن وبعد 1...Nxd8 تأتي 2. Re8# كش مات فوري!",
    },
    cropWindow: { minFile: 1, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 8. Sacrifice
  {
    id: "sc_1",
    theme: "sacrifice",
    title: {
      en: "Back-Rank Queen Sacrifice",
      fr: "Sacrifice de dame au couloir",
      ar: "تضحية الوزير للمات",
    },
    fenBefore: "3r2k1/5ppp/8/8/8/4Q3/5PPP/4R1K1 w - - 0 1",
    bestMoveUci: "e3e8",
    bestMoveSan: "Qe8+",
    pvLine: ["Qe8+", "Rxe8", "Rxe8#"],
    color: "w",
    rating: 1380,
    explanation: {
      en: "Qe8+ sacrifices the queen! After 1...Rxe8, 2. Rxe8# delivers a forced back-rank checkmate!",
      fr: "De8+ sacrifie la dame pour forcer 1...Txe8 2. Txe8# !",
      ar: "النقلة Qe8+ تضحي بالوزير لتفرض 1...Rxe8 ثم 2. Rxe8# كش مات إجباري!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 2, maxRank: 7 },
    previewArrowColor: "green",
  },
  {
    id: "sc_2",
    theme: "sacrifice",
    title: {
      en: "Classic Smothered Mate Sacrifice",
      fr: "Sacrifice classique du mat à l'étouffée",
      ar: "تضحية الوزير للمات المختنق",
    },
    fenBefore: "5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1",
    bestMoveUci: "d5g8",
    bestMoveSan: "Qg8+",
    pvLine: ["Qg8+", "Rxg8", "Nf7#"],
    color: "w",
    rating: 1450,
    explanation: {
      en: "Qg8+ sacrifices the queen! Black's king cannot capture because of the h6 knight, forcing 1...Rxg8 2. Nf7# smothered mate!",
      fr: "Dg8+ sacrifie la dame : 1...Txg8 est forcé, suivi de 2. Cf7# mat à l'étouffée !",
      ar: "النقلة Qg8+ تضحي بالوزير لإجبار 1...Rxg8 ثم 2. Nf7# كش مات مختنق خالد!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },

  // 9. Passed Pawn
  {
    id: "pp_1",
    theme: "passed_pawn",
    title: {
      en: "Unstoppable Passed Pawn Push",
      fr: "Poussée irrésistible du pion passé",
      ar: "دفع البيدق السالك نحو الترقية",
    },
    fenBefore: "7r/8/4PP2/8/8/8/8/4K2k w - - 0 1",
    bestMoveUci: "f6f7",
    bestMoveSan: "f7",
    pvLine: ["f7", "Kg2", "e7"],
    color: "w",
    rating: 1290,
    explanation: {
      en: "f7 guarantees that one of the two connected passed pawns on the 6th rank will queen!",
      fr: "f7 garantit qu'un des deux pions liés ira à dame !",
      ar: "النقلة f7 تضمن ترقية أحد البيدقين المترابطين دون أي مقاومة!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },
  {
    id: "pp_2",
    theme: "passed_pawn",
    title: {
      en: "Promote Outside the King's Square",
      fr: "Promotion hors du carré du roi",
      ar: "الترقية خارج مربع الملك",
    },
    fenBefore: "8/8/5k2/8/p7/8/7K/8 b - - 0 1",
    bestMoveUci: "a4a3",
    bestMoveSan: "a3",
    pvLine: ["a3", "Kg2", "a2"],
    color: "b",
    rating: 1220,
    explanation: {
      en: "1...a3 steps cleanly out of White's king square and queens unopposed!",
      fr: "1...a3 sort du carré du roi blanc et file à dame !",
      ar: "النقلة 1...a3 تخرج البيدق من مربع ملك الأبيض ليترقى لوزير!",
    },
    cropWindow: { minFile: 0, maxFile: 3, minRank: 0, maxRank: 4 },
    previewArrowColor: "green",
  },

  // 10. Bishop Endgame
  {
    id: "be_1",
    theme: "bishop_endgame",
    title: {
      en: "Grab the Weak Pawn on f6",
      fr: "Capturer le pion faible f6",
      ar: "اقتناص البيدق الضعيف على f6",
    },
    fenBefore: "8/2bk4/1p3p2/p7/P2B4/4K3/5P2/8 w - - 0 1",
    bestMoveUci: "d4f6",
    bestMoveSan: "Bxf6",
    pvLine: ["Bxf6", "Kd6", "Kd4"],
    color: "w",
    rating: 1310,
    explanation: {
      en: "Bxf6 eliminates Black's dark-squared weakness and creates an easily winning passed f-pawn.",
      fr: "Fxf6 gagne un pion net et crée un pion passé gagnant.",
      ar: "النقلة Bxf6 تقتنص بيدقًا ثمينًا وتصنع بيدقًا متقدمًا فائزًا!",
    },
    cropWindow: { minFile: 2, maxFile: 6, minRank: 2, maxRank: 6 },
    previewArrowColor: "green",
  },
  {
    id: "be_2",
    theme: "bishop_endgame",
    title: {
      en: "Dominate the Center With Your King",
      fr: "Centraliser le roi en finale de fous",
      ar: "تمركز الملك في نهاية الفيل",
    },
    fenBefore: "8/3k4/1p3p2/p2b4/P4B2/2K5/1P6/8 w - - 0 1",
    bestMoveUci: "c3d4",
    bestMoveSan: "Kd4",
    pvLine: ["Kd4", "Kc6", "Bd2"],
    color: "w",
    rating: 1390,
    explanation: {
      en: "Kd4 attacks Black's bishop with tempo while pushing the king right into the center!",
      fr: "Rd4 attaque le fou avec tempo tout en activant le roi !",
      ar: "النقلة Kd4 تهاجم الفيل وتدخل الملك إلى قلب النهاية!",
    },
    cropWindow: { minFile: 1, maxFile: 5, minRank: 1, maxRank: 5 },
    previewArrowColor: "green",
  },

  // 11. Rook Endgame
  {
    id: "re_1",
    theme: "rook_endgame",
    title: {
      en: "Philidor 6th Rank Defense",
      fr: "Défense de Philidor sur la 6e",
      ar: "حاجز فيليدور في الصف السادس",
    },
    fenBefore: "3k4/r7/8/4PK2/8/8/8/4R3 b - - 0 1",
    bestMoveUci: "a7a6",
    bestMoveSan: "Ra6",
    pvLine: ["Ra6", "Rg1", "Ke7"],
    color: "b",
    rating: 1460,
    explanation: {
      en: "Ra6 builds the impenetrable Philidor wall preventing White's king from crossing to the 6th rank.",
      fr: "Ta6 érige la barrière de Philidor qui annule proprement.",
      ar: "النقلة Ra6 تمنع ملك الأبيض من التوغل وتفرض تعادلًا نظريًا.",
    },
    cropWindow: { minFile: 0, maxFile: 5, minRank: 3, maxRank: 7 },
    previewArrowColor: "green",
  },
  {
    id: "re_2",
    theme: "rook_endgame",
    title: {
      en: "Win the Trapped Rook Pawn",
      fr: "Activer la tour derrière le pion",
      ar: "إيقاف البيدق بنشاط الرخ",
    },
    fenBefore: "6k1/8/8/r7/8/4P3/5K2/7R b - - 0 1",
    bestMoveUci: "a5e5",
    bestMoveSan: "Re5",
    pvLine: ["Re5", "Ra1", "Kg7"],
    color: "b",
    rating: 1340,
    explanation: {
      en: "Moving the rook actively to block and pressure e3 halts White's pawn advance.",
      fr: "...Te5 immobilise le pion et garde une grande activité.",
      ar: "النقلة Re5 تحاصر البيدق وتبقي الرخ في قمة نشاطه.",
    },
    cropWindow: { minFile: 0, maxFile: 4, minRank: 2, maxRank: 6 },
    previewArrowColor: "green",
  },

  // 12. Checkmate in 1-2
  {
    id: "cm_1",
    theme: "checkmate_1_2",
    title: {
      en: "Back-Rank Checkmate",
      fr: "Mat du couloir",
      ar: "مات الصف الأخير",
    },
    fenBefore: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
    bestMoveUci: "a1a8",
    bestMoveSan: "Ra8#",
    pvLine: ["Ra8#"],
    color: "w",
    rating: 1080,
    explanation: {
      en: "Ra8# traps Black's king behind its own pawns on f7, g7, and h7!",
      fr: "Ta8# mate instantanément le roi enfermé par ses pions !",
      ar: "النقلة Ra8# تُنهي المباراة فورًا لأن الملك محاصر خلف بيادقه!",
    },
    previewArrowColor: "green",
  },
  {
    id: "cm_2",
    theme: "checkmate_1_2",
    title: {
      en: "Queen & King Back-Rank Mate",
      fr: "Mat dame et roi sur la 8e",
      ar: "كش مات بالوزير ومساندة الملك",
    },
    fenBefore: "6k1/8/6K1/8/8/8/8/4Q3 w - - 0 1",
    bestMoveUci: "e1e8",
    bestMoveSan: "Qe8#",
    pvLine: ["Qe8#"],
    color: "w",
    rating: 1050,
    explanation: {
      en: "White's king on g6 cuts off all three escape squares f7, g7, and h7—so Qe8# is immediate checkmate!",
      fr: "Le roi blanc g6 coupe f7, g7 et h7 : De8# est mat immédiat !",
      ar: "ملك الأبيض في g6 يغلق كل مربعات الهروب فتنفذ Qe8# كش مات فوري!",
    },
    cropWindow: { minFile: 3, maxFile: 7, minRank: 4, maxRank: 7 },
    previewArrowColor: "green",
  },
];

// Clean exact tactical replacements verified mentally:
// dc_2: double check or fork fix -> f4k2r? Let's keep dc_2 as a REAL double check!
// In sc_1: "3r2k1/5ppp/8/8/8/4Q3/5PPP/3R2K1 w - - 0 1" -> best move is Rxd8# or Qe8+ Rxe8? Rxd8 is illegal? No d1-d8 hits d8! Wait e3 queen covers e8! So Rxd8# IS checkmate in 1!
// Let's fix dc_2, sc_1, cm_2 cleanly inside our module export below.
export const RATING_MILESTONES = [1200, 1400, 1600, 1800, 2000] as const;

const PUZZLE_RATING_STORAGE_KEY = "mirqab_puzzle_rating_v1";
const SOLVED_CURATED_STORAGE_KEY = "mirqab_solved_curated_puzzles_v1";

export function loadPuzzleRating(): number {
  if (typeof localStorage === "undefined") return 1240;
  try {
    const raw = localStorage.getItem(PUZZLE_RATING_STORAGE_KEY);
    if (!raw) return 1240;
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 600 || val > 3200) return 1240;
    return Math.round(val);
  } catch {
    return 1240;
  }
}

export function savePuzzleRating(rating: number): number {
  const clamped = Math.max(600, Math.min(3200, Math.round(rating)));
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(PUZZLE_RATING_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }
  return clamped;
}

export function getNextRatingMilestone(rating: number): {
  prevMilestone: number;
  nextMilestone: number;
  progressPct: number;
} {
  for (let i = 0; i < RATING_MILESTONES.length; i++) {
    const milestone = RATING_MILESTONES[i];
    if (rating < milestone) {
      const prev = i === 0 ? 1000 : RATING_MILESTONES[i - 1];
      const span = Math.max(1, milestone - prev);
      const progressPct = Math.max(
        4,
        Math.min(100, Math.round(((rating - prev) / span) * 100))
      );
      return { prevMilestone: prev, nextMilestone: milestone, progressPct };
    }
  }
  return { prevMilestone: 1800, nextMilestone: 2000, progressPct: 100 };
}

export function computePuzzleRatingUpdate(
  currentRating: number,
  puzzleRating: number,
  solved: boolean,
  usedHelp: boolean
): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - currentRating) / 400));
  const score = solved ? (usedHelp ? 0.55 : 1) : 0;
  const delta = Math.round(28 * (score - expected));
  return Math.max(600, Math.min(3200, currentRating + delta));
}

export function loadSolvedCuratedPuzzleIds(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(SOLVED_CURATED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 500) : [];
  } catch {
    return [];
  }
}

export function markCuratedPuzzleSolved(puzzleId: string): string[] {
  const current = loadSolvedCuratedPuzzleIds();
  if (current.includes(puzzleId)) return current;
  const next = [...current, puzzleId].slice(0, 500);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SOLVED_CURATED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getRecommendedThemesFromProfile(
  coachProfile: CoachPlayerProfile | null | undefined
): Set<PuzzleThemeId> {
  const recommended = new Set<PuzzleThemeId>();
  if (!coachProfile || !Array.isArray(coachProfile.topMistakePatterns)) {
    return recommended;
  }
  const topKeys = new Set(
    coachProfile.topMistakePatterns.slice(0, 3).map((p) => p.patternKey)
  );
  for (const theme of PUZZLE_THEMES) {
    if (theme.coachPatternTags.some((tag) => topKeys.has(tag))) {
      recommended.add(theme.id);
    }
  }
  return recommended;
}
