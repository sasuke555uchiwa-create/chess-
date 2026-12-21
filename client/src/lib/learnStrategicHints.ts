import { Chess, type Square } from "chess.js";
import type { AppLanguage } from "@shared/chess";

export interface MoveArrow {
  from: string;
  to: string;
}

const CENTER_SQUARES = new Set(["e4", "d4", "e5", "d5", "c4", "c5", "f4", "f5"]);
const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function pickByLang(
  lang: AppLanguage,
  en: string,
  fr: string,
  ar: string
): string {
  if (lang === "ar") return ar;
  if (lang === "fr") return fr;
  return en;
}

function getPieceLabel(piece: string, lang: AppLanguage): string {
  switch (piece) {
    case "n":
      return pickByLang(lang, "knight", "cavalier", "الحصان");
    case "b":
      return pickByLang(lang, "bishop", "fou", "الفيل");
    case "r":
      return pickByLang(lang, "rook", "tour", "الرخ");
    case "q":
      return pickByLang(lang, "queen", "dame", "الوزير");
    case "k":
      return pickByLang(lang, "king", "roi", "الملك");
    default:
      return pickByLang(lang, "pawn", "pion", "البيدق");
  }
}

/**
 * Generates a concise, position-specific strategic clue for the player BEFORE they move,
 * replacing repetitive generic prompts like "Your turn — find the repertoire move!".
 */
export function getStrategicMoveClue(
  fenBefore: string,
  expectedSan: string,
  language: AppLanguage
): string {
  if (!fenBefore || !expectedSan) {
    return pickByLang(
      language,
      "Improve piece activity and fight for the center",
      "Améliorez vos pièces et disputez le centre",
      "حسّن نشاط قطعك ونافس على الوسط"
    );
  }

  let chess: Chess;
  let move: ReturnType<Chess["move"]>;
  try {
    chess = new Chess(fenBefore);
    move = chess.move(expectedSan);
  } catch {
    return pickByLang(
      language,
      "Keep developing toward central control",
      "Poursuivez le développement vers le centre",
      "واصل تطوير قطعك للسيطرة على الوسط"
    );
  }

  if (!move) {
    return pickByLang(
      language,
      "Find the most active developing move",
      "Trouvez le coup de développement le plus actif",
      "ابحث عن أنشط نقلة تطويرية"
    );
  }

  // Checkmate / Check clues
  if (chess.isCheckmate()) {
    return pickByLang(
      language,
      "Deliver the decisive checkmate!",
      "Portez le mat décisif !",
      "نفّذ كش مات الحاسمة!"
    );
  }

  if (move.san === "O-O") {
    return pickByLang(
      language,
      "Safeguard your king and bring the rook into play",
      "Sécurisez votre roi et activez la tour",
      "أمّن ملكك بالتبييت وفعّل الرخ"
    );
  }
  if (move.san === "O-O-O") {
    return pickByLang(
      language,
      "Castle queenside to put immediate pressure on the d-file",
      "Grand roque pour presser la colonne d",
      "بيّت طويلًا للضغط فورًا على عمود d"
    );
  }

  if (chess.inCheck()) {
    return pickByLang(
      language,
      "Seize the initiative with a forcing check",
      "Prenez l'initiative avec un échec",
      "انتزع المبادرة بكش يجبر الخصم على الدفاع"
    );
  }

  const oppColor = move.color === "w" ? "b" : "w";
  const vulnerableF = move.color === "w" ? "f7" : "f2";
  const movesFromDest = chess
    .moves({ verbose: true })
    .filter((m) => m.from === move.to);
  const attacksTargetF = chess
    .attackers(vulnerableF as Square, move.color)
    .some((sq) => sq === move.to);

  if (move.captured) {
    if (CENTER_SQUARES.has(move.to)) {
      return pickByLang(
        language,
        `Capture on ${move.to} to contest the center`,
        `Prenez en ${move.to} pour contester le centre`,
        `خُذ على ${move.to} لكسر سيطرة الخصم على الوسط`
      );
    }
    return pickByLang(
      language,
      `Win key material or open lines with a tactical capture`,
      `Ouvrez des lignes par une capture tactique`,
      `افتح الخطوط أو اكسب ميزة بنقلة أخذ تكتيكية`
    );
  }

  // Bishop aiming at f7/f2
  if (move.piece === "b" && attacksTargetF) {
    return pickByLang(
      language,
      `Activate the bishop to pressure ${vulnerableF}`,
      `Activez le fou pour viser ${vulnerableF}`,
      `انشر الفيل على وتر نشط للضغط على ${vulnerableF}`
    );
  }

  // Pin detection (bishop or rook/queen lining up with enemy piece)
  if (move.piece === "b" && ["g5", "b5", "g4", "b4"].includes(move.to)) {
    const pinnedTarget = move.to === "b5" ? "c6" : move.to === "g5" ? "f6" : move.to === "b4" ? "c3" : "f3";
    if (chess.get(pinnedTarget as Square)?.color === oppColor) {
      return pickByLang(
        language,
        `Develop actively and pin or pressure the ${pinnedTarget} knight`,
        `Développez le fou en clouant le cavalier ${pinnedTarget}`,
        `طوّر الفيل للضغط أو التثبيت على ${pinnedTarget}`
      );
    }
  }

  // Fianchetto
  if (
    move.piece === "b" &&
    ["g2", "b2", "g7", "b7"].includes(move.to)
  ) {
    return pickByLang(
      language,
      "Complete the fianchetto to control the long diagonal",
      "Terminez le fianchetto pour dominer la grande diagonale",
      "أكمل الفيانشيتو للسيطرة على الوتر الطويل"
    );
  }

  // Knight development
  if (move.piece === "n") {
    const isFirstDev =
      (move.color === "w" && move.from[1] === "1") ||
      (move.color === "b" && move.from[1] === "8");
    if (isFirstDev) {
      if (["e5", "e4", "d5", "d4"].includes(move.to)) {
        return pickByLang(
          language,
          "Plant the knight on a strong central outpost",
          "Installez le cavalier sur un avant-poste central",
          "ثبّت الحصان في موقع مركزي متقدم"
        );
      }
      return pickByLang(
        language,
        `Develop the knight to boost central control and prepare castling`,
        `Développez le cavalier pour contrôler le centre et préparer le roque`,
        `طوّر الحصان للضغط على الوسط والتحضير للتبييت`
      );
    }
    if (["g5", "g4", "d5", "e5", "e4"].includes(move.to)) {
      return pickByLang(
        language,
        `Leap the knight forward to create sharp tactical threats`,
        `Bondissez avec le cavalier pour créer des menaces`,
        `تقدّم بالحصان لفرض تهديدات تكتيكية مباشرة`
      );
    }
  }

  // Central pawn break / claim
  if (move.piece === "p") {
    if (["e4", "d4", "e5", "d5"].includes(move.to)) {
      return pickByLang(
        language,
        "Fight directly for the center and open lines for your bishops",
        "Disputez directement le centre et libérez vos fous",
        "نافس على الوسط مباشرةً وافتح خطوط انتشار الأفيال"
      );
    }
    if (["c3", "c4", "c5", "c6"].includes(move.to)) {
      if (move.to === "c3" || move.to === "c6") {
        return pickByLang(
          language,
          "Support the central pawn break and stabilize your structure",
          "Soutenez la poussée centrale et consolidez votre structure",
          "ادعم اختراق الوسط وثبّت هيكل البيادق"
        );
      }
      return pickByLang(
        language,
        "Challenge the enemy center from the flank",
        "Attaquez le centre adverse depuis l'aile",
        "هاجم وسط الخصم جانبيًا بضغط البيدق"
      );
    }
    if (["g3", "g6", "b3", "b6"].includes(move.to)) {
      return pickByLang(
        language,
        "Prepare a fianchetto to fight along the long diagonal",
        "Préparez un fianchetto sur la grande diagonale",
        "هيّئ لنشر الفيل على الوتر الطويل"
      );
    }
    if (["a6", "h3", "h6", "a3"].includes(move.to)) {
      return pickByLang(
        language,
        "Make a useful waiting move to restrict enemy pieces",
        "Jouez un coup utile pour restreindre les pièces adverses",
        "احرم قطع الخصم من مربعات التسلل المهمة"
      );
    }
    return pickByLang(
      language,
      "Strengthen your pawn structure and free your pieces",
      "Renforcez votre structure de pions et libérez vos pièces",
      "عزّز هيكل بيادقك وافتح المجال لقطعك"
    );
  }

  // Fallback by piece type
  if (movesFromDest.length >= 4 && move.piece === "b") {
    return pickByLang(
      language,
      "Place the bishop on its most active diagonal",
      "Placez le fou sur sa diagonale la plus active",
      "ضع الفيل على أكثر أوتاره نشاطًا وفاعلية"
    );
  }

  const label = getPieceLabel(move.piece, language);
  return pickByLang(
    language,
    `Activate your ${label} to improve coordination and tempo`,
    `Activez votre ${label} pour améliorer la coordination`,
    `فعّل ${label} لتحسين تنسيق القطع وكسب الإيقاع`
  );
}

/**
 * Computes a clean tactical/preparation arrow showing what a played move targets or prepares.
 */
export function computeMovePreparationArrow(
  fenBefore: string,
  playedSan: string
): MoveArrow | null {
  try {
    const chess = new Chess(fenBefore);
    const move = chess.move(playedSan);
    if (!move) return null;

    const myColor = move.color;
    const oppColor = myColor === "w" ? "b" : "w";

    // Castling -> rook activation arrow
    if (move.san === "O-O") {
      return myColor === "w"
        ? { from: "f1", to: "e1" }
        : { from: "f8", to: "e8" };
    }
    if (move.san === "O-O-O") {
      return myColor === "w"
        ? { from: "d1", to: "d5" }
        : { from: "d8", to: "d4" };
    }

    // Priority 1: enemy king if checking
    const oppKingSq = chess.findPiece({ type: "k", color: oppColor })[0];
    if (oppKingSq && chess.attackers(oppKingSq, myColor).includes(move.to as Square)) {
      return { from: move.to, to: oppKingSq };
    }

    // Priority 2: vulnerable f7/f2 target
    const targetF = (myColor === "w" ? "f7" : "f2") as Square;
    if (chess.attackers(targetF, myColor).includes(move.to as Square)) {
      return { from: move.to, to: targetF };
    }

    // Priority 3: highest-value attacked enemy piece from the moved piece's destination
    const board = chess.board();
    let bestTarget: { sq: Square; score: number } | null = null;
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const piece = board[r][f];
        if (!piece || piece.color !== oppColor) continue;
        const sq = `${"abcdefgh"[f]}${8 - r}` as Square;
        if (!chess.attackers(sq, myColor).includes(move.to as Square)) continue;
        const score =
          (PIECE_VALUES[piece.type] ?? 1) + (CENTER_SQUARES.has(sq) ? 1.5 : 0);
        if (!bestTarget || score > bestTarget.score) {
          bestTarget = { sq, score };
        }
      }
    }
    if (bestTarget) {
      return { from: move.to, to: bestTarget.sq };
    }

    // Priority 4: central square controlled by this piece
    const centralPriority: Square[] = ["e5", "d5", "e4", "d4", "c5", "c4"];
    for (const sq of centralPriority) {
      if (sq === move.to) continue;
      if (chess.attackers(sq, myColor).includes(move.to as Square)) {
        return { from: move.to, to: sq };
      }
    }

    // Fallback: move vector itself
    return { from: move.from, to: move.to };
  } catch {
    return null;
  }
}

/**
 * Generates a concise 1-line "why" strategic takeaway right after a correct move
 * when no custom authored explanation is provided (e.g., branched dynamic lines).
 */
export function getQuickMoveWhy(
  fenBefore: string,
  playedSan: string,
  language: AppLanguage
): string {
  try {
    const chess = new Chess(fenBefore);
    const move = chess.move(playedSan);
    if (!move) return "";

    const targetF = move.color === "w" ? "f7" : "f2";
    if (move.san === "O-O") {
      return pickByLang(
        language,
        "Your king is safe and your rook is ready to control the center.",
        "Le roi est en sécurité et la tour prête à agir.",
        "تم تأمين الملك وتجهيز الرخ للضغط على الوسط."
      );
    }
    if (move.san === "O-O-O") {
      return pickByLang(
        language,
        "Castling long links the rooks and aims directly down the d-file.",
        "Le grand roque lie les tours et vise la colonne d.",
        "التبييت الطويل يربط الرخّين ويضغط على عمود d."
      );
    }
    if (chess.inCheck()) {
      return pickByLang(
        language,
        "Checks keep the tempo and disrupt the opponent's setup.",
        "Cet échec conserve le tempo et gêne l'adversaire.",
        "الكش يحافظ على المبادرة ويربك تنسيق الخصم."
      );
    }
    if (
      move.piece === "b" &&
      chess.attackers(targetF as Square, move.color).includes(move.to as Square)
    ) {
      return pickByLang(
        language,
        `Targets ${targetF} immediately — the weakest square near the enemy king.`,
        `Vise immédiatement ${targetF}, point faible du camp adverse.`,
        `تستهدف ${targetF} فورًا — أضعف نقطة بجوار ملك الخصم.`
      );
    }
    if (move.captured) {
      return pickByLang(
        language,
        `Exchanges favorably on ${move.to} and opens key attacking lines.`,
        `Simplifie en ${move.to} et ouvre des lignes actives.`,
        `تفتح الخطوط وتخفف ضغط الخصم عبر الأخذ في ${move.to}.`
      );
    }
    if (CENTER_SQUARES.has(move.to)) {
      return pickByLang(
        language,
        `Claims space around ${move.to} and boosts overall piece coordination.`,
        `Gagne de l'espace autour de ${move.to} et améliore la coordination.`,
        `تكسب مساحة حول ${move.to} وتعزّز تنسيق القطع.`
      );
    }
    if (move.piece === "n" || move.piece === "b") {
      return pickByLang(
        language,
        "Develops efficiently with tempo and prepares rapid castling.",
        "Développe avec tempo et prépare un roque rapide.",
        "تنشر القطعة بإيقاع سريع وتهيّئ للتبييت الآمن."
      );
    }
    return pickByLang(
      language,
      "Consolidates your structure while keeping maximum flexibility.",
      "Consolide la structure tout en gardant de la flexibilité.",
      "تدعم الهيكل وتحافظ على مرونة خطتك القادمة."
    );
  } catch {
    return "";
  }
}
