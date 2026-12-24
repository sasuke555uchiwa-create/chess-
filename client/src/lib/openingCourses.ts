import { Chess } from "chess.js";
import type {
  AppLanguage,
  CoachMistakePatternKey,
  CoachOpeningStat,
  ExternalLinkedGame,
  LearningCourseProgress,
  LearningNodeStat,
} from "@shared/chess";
import { parsePgnGame } from "@/lib/pgnUtils";
import { summarizeOpeningProfileFromGames } from "@/lib/externalChessApi";

export type CourseTierId = "beginner" | "amateur" | "club" | "master";
export type LearnCourseCategory =
  | "openings"
  | "fundamentals"
  | "endgames"
  | "skills";

export type SkillGroupId =
  | "pawn_structures"
  | "pieces_squares"
  | "strategy_conversion"
  | "attack_defense"
  | "fun_bonus";

export type EndgameGroupId = "pawn_endgames" | "piece_endgames";

export type MicroChallengeType = "play_move" | "spot_square" | "plan_quiz";

export interface LocalizedCopy {
  en: string;
  fr: string;
  ar: string;
}

export interface MicroPlanQuizOption {
  id: string;
  label: LocalizedCopy;
  isCorrect: boolean;
}

export interface MicroPlanQuiz {
  prompt: LocalizedCopy;
  options: MicroPlanQuizOption[];
}

export interface OpeningDrillStep {
  expectedSan: string;
  opponentReplySan?: string;
  explanation: LocalizedCopy;
  hint?: LocalizedCopy;
  prepareArrow?: { from: string; to: string; color?: string };
  /** 1-line quick concept card displayed before the move in micro-lessons */
  conceptLine?: LocalizedCopy;
  /** Visual board arrow showing target square/file/pawn structure before the move */
  conceptArrow?: { from: string; to: string; color?: string };
  /** Micro-lesson challenge type (defaults to 'play_move') */
  challengeType?: MicroChallengeType;
  /** Target algebraic square for 'spot_square' challenges */
  targetSquare?: string;
  /** Prompt shown during 'spot_square' challenges */
  spotPrompt?: LocalizedCopy;
  /** Multiple-choice strategic plan prompt for 'plan_quiz' challenges */
  planQuiz?: MicroPlanQuiz;
}

export interface HorusNodeMetrics {
  distanceSquares: number;
  activeCheck: boolean;
  missRiskPct: number;
  channelLabel: LocalizedCopy;
}

export interface OpeningCourseNode {
  id: string;
  tier: CourseTierId;
  eco: string;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  setupFen?: string;
  setupMovesSan: string[];
  steps: OpeningDrillStep[];
  horusMetrics?: HorusNodeMetrics;
}

export interface OpeningCriticalTrap {
  id: string;
  eco: string;
  title: LocalizedCopy;
  setupFen?: string;
  setupMovesSan: string[];
  blunderSan: string;
  bestSan: string;
  opponentReplySan?: string;
  explanation: LocalizedCopy;
}

export interface OpeningCourseLine {
  id: string;
  eco: string;
  name: LocalizedCopy;
  setupFen?: string;
  lineMovesSan: string[];
  masterStats: {
    whitePct: number;
    drawPct: number;
    blackPct: number;
  };
}

export interface OpeningCourseDefinition {
  id: string;
  eco: string;
  playerColor: "w" | "b";
  category?: LearnCourseCategory;
  skillGroup?: SkillGroupId;
  endgameGroup?: EndgameGroupId;
  isFunBonus?: boolean;
  recommendedForPatterns?: CoachMistakePatternKey[];
  recommendedForPhase?: "opening" | "middlegame" | "endgame";
  loreQuote?: LocalizedCopy;
  previewFen?: string;
  previewMovesSan?: string[];
  previewArrow?: { from: string; to: string };
  isDynamicPersonal?: boolean;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  tierBanners: Record<CourseTierId, LocalizedCopy>;
  nodes: OpeningCourseNode[];
  criticalTraps: OpeningCriticalTrap[];
  lines: OpeningCourseLine[];
}

export function getLocalizedCopy(
  copy: LocalizedCopy,
  lang: AppLanguage
): string {
  return copy[lang] || copy.en;
}

export const COURSE_TIERS: readonly CourseTierId[] = [
  "beginner",
  "amateur",
  "club",
  "master",
];

export const CURATED_OPENING_COURSES: OpeningCourseDefinition[] = [
  {
    id: "kings_gambit",
    eco: "C30",
    playerColor: "w",
    title: {
      en: "King's Gambit",
      fr: "Gambit du Roi",
      ar: "غامبت الملك",
    },
    subtitle: {
      en: "Aggressive romantic kingside attack starting with 1. e4 e5 2. f4",
      fr: "Attaque romantique et tranchante débutant par 1. e4 e5 2. f4",
      ar: "هجوم كلاسيكي جريء على جناح الملك يبدأ بـ 1. e4 e5 2. f4",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Gambit Core & King Safety",
        fr: "Débutant, Section 1 — Bases du gambit et sécurité du roi",
        ar: "مبتدئ، القسم 1 — جوهر الغامبت وحماية الملك",
      },
      amateur: {
        en: "Amateur, Section 1 — Learn the Top 50 Positions",
        fr: "Amateur, Section 1 — Maîtrisez les 50 positions clés",
        ar: "هاوٍ، القسم 1 — تعلّم أهم 50 موضعًا",
      },
      club: {
        en: "Club, Section 1 — Countergambits & Central Breaks",
        fr: "Club, Section 1 — Contre-gambits et ruptures centrales",
        ar: "متقدم، القسم 1 — الغامبت المضاد واختراق الوسط",
      },
      master: {
        en: "Master, Section 1 — Kieseritzky & Declined Precision",
        fr: "Maître, Section 1 — Précision dans le Kieseritzky et le refusé",
        ar: "أستاذ، القسم 1 — دقة كيزيريتسكي والغامبت المرفوض",
      },
    },
    nodes: [
      {
        id: "kg_b1",
        tier: "beginner",
        eco: "C30",
        title: {
          en: "Launch the Gambit",
          fr: "Lancer le Gambit",
          ar: "إطلاق الغامبت",
        },
        subtitle: {
          en: "Deflect Black's e5 pawn immediately",
          fr: "Dévier le pion e5 noir immédiatement",
          ar: "تشتيت بيدق e5 فورًا",
        },
        setupMovesSan: ["e4", "e5"],
        steps: [
          {
            expectedSan: "f4",
            opponentReplySan: "exf4",
            explanation: {
              en: "2. f4 challenges Black's center and opens the f-file for White's rook after castling.",
              fr: "2. f4 attaque le centre noir et prépare l'ouverture de la colonne f après le roque.",
              ar: "النقلة 2. f4 تتحدى وسط الأسود وتفتح عمود f لرخ الأبيض بعد التبييت.",
            },
          },
        ],
      },
      {
        id: "kg_b2",
        tier: "beginner",
        eco: "C33",
        title: {
          en: "Guard the h4 Diagonal",
          fr: "Contrôler h4",
          ar: "تأمين وتر h4",
        },
        subtitle: {
          en: "Stop ...Qh4+ with natural development",
          fr: "Empêcher ...Dh4+ par un développement naturel",
          ar: "منع كش ...Qh4+ بنشر الحصان",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4"],
        steps: [
          {
            expectedSan: "Nf3",
            opponentReplySan: "g5",
            explanation: {
              en: "3. Nf3 develops a piece toward the center and blocks Black's dangerous ...Qh4+ check.",
              fr: "3. Cf3 développe une pièce vers le centre et empêche l'échec gênant ...Dh4+.",
              ar: "النقلة 3. Nf3 تنشر الحصان نحو الوسط وتمنع كش الوزير المزعج ...Qh4+.",
            },
          },
        ],
      },
      {
        id: "kg_a1",
        tier: "amateur",
        eco: "C37",
        title: {
          en: "Target f7 & Castle Boldly",
          fr: "Viser f7 et roquer",
          ar: "استهداف f7 والتبييت",
        },
        subtitle: {
          en: "Muzio Gambit attacking setup",
          fr: "Mise en place du gambit Muzio",
          ar: "التحضير لهجوم غامبت موزيو",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "g5"],
        steps: [
          {
            expectedSan: "Bc4",
            opponentReplySan: "g4",
            explanation: {
              en: "4. Bc4 aims straight at Black's vulnerable f7 pawn.",
              fr: "4. Fc4 vise directement le pion faible f7 des Noirs.",
              ar: "النقلة 4. Bc4 تصوب الفيل مباشرة نحو بيدق f7 الضعيف.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "In the Muzio Gambit, 5. O-O sacrifices the knight for blazing piece activity along the f-file.",
              fr: "Dans le gambit Muzio, 5. O-O sacrifie le cavalier pour une attaque fulgurante sur la colonne f.",
              ar: "في غامبت موزيو، التبييت 5. O-O يضحي بالحصان مقابل نشاط كاسح على عمود f.",
            },
          },
        ],
      },
      {
        id: "kg_a2",
        tier: "amateur",
        eco: "C34",
        title: {
          en: "Seize the Full Center",
          fr: "Prendre le centre complet",
          ar: "السيطرة على كامل الوسط",
        },
        subtitle: {
          en: "Against 3...d6, claim d4 with tempo",
          fr: "Contre 3...d6, occuper d4 avec tempo",
          ar: "ضد 3...d6، احتلال المربع d4 بقوة",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "d6"],
        steps: [
          {
            expectedSan: "Bc4",
            opponentReplySan: "h6",
            explanation: {
              en: "Develop the bishop actively to c4 first.",
              fr: "Développez d'abord le fou activement en c4.",
              ar: "انشر الفيل بنشاط إلى c4 أولًا.",
            },
          },
          {
            expectedSan: "d4",
            explanation: {
              en: "5. d4 builds an ideal e4-d4 pawn center and prepares Bxf4.",
              fr: "5. d4 construit un centre idéal e4-d4 et prépare Fxf4.",
              ar: "النقلة 5. d4 تبني وسطًا مثاليًا وتمهّد لاستعادة البيدق بـ Bxf4.",
            },
          },
        ],
      },
      {
        id: "kg_c1",
        tier: "club",
        eco: "C31",
        title: {
          en: "Answer the Falkbeer",
          fr: "Répondre au Falkbeer",
          ar: "مواجهة غامبت فالكبير",
        },
        subtitle: {
          en: "Handle Black's sharp 2...d5 countergambit",
          fr: "Gérer le contre-gambit tranchant 2...d5",
          ar: "التعامل الدقيق مع الهجوم المضاد 2...d5",
        },
        setupMovesSan: ["e4", "e5", "f4", "d5"],
        steps: [
          {
            expectedSan: "exd5",
            opponentReplySan: "e4",
            explanation: {
              en: "Always take on d5! Taking on e5 allows a crushing ...Qh4+ check.",
              fr: "Prenez toujours en d5 ! Prendre en e5 permettrait ...Dh4+.",
              ar: "التقط d5 دائمًا! لأن الأخذ على e5 يسمح بكش قاتل بالوزير ...Qh4+.",
            },
          },
          {
            expectedSan: "d3",
            explanation: {
              en: "3. d3 immediately challenges Black's overextended e4 pawn.",
              fr: "3. d3 attaque immédiatement le pion avancé e4.",
              ar: "النقلة 3. d3 تهاجم فورًا بيدق e4 المتقدم وتفكك دعمه.",
            },
          },
        ],
      },
      {
        id: "kg_c2",
        tier: "club",
        eco: "C36",
        title: {
          en: "Modern 3...d5 Pin",
          fr: "Clouage moderne 3...d5",
          ar: "مواجهة التفرع الحديث 3...d5",
        },
        subtitle: {
          en: "Disrupt Black's coordination with Bb5+",
          fr: "Troubler la coordination noire avec Fb5+",
          ar: "إرباك تنسيق الأسود بالكش Bb5+",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "d5"],
        steps: [
          {
            expectedSan: "exd5",
            opponentReplySan: "Nf6",
            explanation: {
              en: "Capture the central pawn so Black spends time recapturing.",
              fr: "Capturez le pion central pour obliger les Noirs à perdre du temps.",
              ar: "التقط البيدق المركزي لإجبار الأسود على استهلاك نقلات للاستعادة.",
            },
          },
          {
            expectedSan: "Bb5+",
            explanation: {
              en: "5. Bb5+ forces an awkward interposition on d7 or c6.",
              fr: "5. Fb5+ force une réponse inconfortable sur d7 ou c6.",
              ar: "الكش 5. Bb5+ يجبر الأسود على التغطية بمربعات غير مريحة.",
            },
          },
        ],
      },
      {
        id: "kg_m1",
        tier: "master",
        eco: "C39",
        title: {
          en: "Kieseritzky Outpost",
          fr: "Avant-poste Kieseritzky",
          ar: "موقع كيزيريتسكي المتقدم",
        },
        subtitle: {
          en: "Centralize the knight on e5 under fire",
          fr: "Centraliser le cavalier en e5 sous pression",
          ar: "تثبيت الحصان في e5 تحت الضغط",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "g5", "h4", "g4"],
        steps: [
          {
            expectedSan: "Ne5",
            opponentReplySan: "Nf6",
            explanation: {
              en: "5. Ne5 keeps all White pieces intact and attacks g4 immediately.",
              fr: "5. Ce5 préserve les pièces blanches tout en attaquant g4.",
              ar: "النقلة 5. Ne5 تحفظ الحصان وتضغط فورًا على بيدق g4.",
            },
          },
          {
            expectedSan: "Bc4",
            explanation: {
              en: "6. Bc4 creates double threats against f7 and forces Black into tactical precision.",
              fr: "6. Fc4 exerce une forte pression sur f7 et exige une précision tactique.",
              ar: "النقلة 6. Bc4 تضغط بقوة على f7 وتجبر الأسود على دقة تكتيكية عالية.",
            },
          },
        ],
      },
      {
        id: "kg_m2",
        tier: "master",
        eco: "C30",
        title: {
          en: "Refused Gambit Center",
          fr: "Centre contre le Gambit refusé",
          ar: "الوسط ضد الغامبت المرفوض",
        },
        subtitle: {
          en: "Handle 2...Bc5 without tactical mishaps",
          fr: "Maîtriser 2...Fc5 sans erreur tactique",
          ar: "التعامل الصحيح مع 2...Bc5",
        },
        setupMovesSan: ["e4", "e5", "f4", "Bc5"],
        steps: [
          {
            expectedSan: "Nf3",
            opponentReplySan: "d6",
            explanation: {
              en: "3. Nf3 is essential—2...Bc5 stops White from castling easily unless Nf3 covers h4.",
              fr: "3. Cf3 est essentiel pour couvrir h4 et préparer le développement.",
              ar: "النقلة 3. Nf3 ضرورية لحماية h4 والتحضير للوسط.",
            },
          },
          {
            expectedSan: "c3",
            explanation: {
              en: "4. c3 prepares d4 with full support against Black's bishop on c5.",
              fr: "4. c3 prépare d4 tout en repoussant le fou de c5.",
              ar: "النقلة 4. c3 تحضر دفعة d4 القوية ضد فيل c5.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "kg_trap_1",
        eco: "C31",
        title: {
          en: "Never Grab e5 Against Falkbeer!",
          fr: "Ne prenez jamais en e5 dans le Falkbeer !",
          ar: "احذر أخذ بيدق e5 ضد فالكبير!",
        },
        setupMovesSan: ["e4", "e5", "f4", "d5"],
        blunderSan: "fxe5",
        bestSan: "exd5",
        opponentReplySan: "e4",
        explanation: {
          en: "3. fxe5?? runs straight into 3...Qh4+! 4. g3 Qxe4+, losing the rook on h1. Always play 3. exd5.",
          fr: "3. fxe5?? s'expose à 3...Dh4+! 4. g3 Dxe4+, perdant la tour h1. Jouez toujours 3. exd5.",
          ar: "النقلة 3. fxe5?? تتلقى 3...Qh4+ ثم 4...Qxe4+ وخسارة الرخ في h1! العب 3. exd5 دائمًا.",
        },
      },
      {
        id: "kg_trap_2",
        eco: "C30",
        title: {
          en: "2...Bc5 Poisoned Pawn Trap",
          fr: "Piège du pion empoisonné après 2...Fc5",
          ar: "فخ البيدق المسموم بعد 2...Bc5",
        },
        setupMovesSan: ["e4", "e5", "f4", "Bc5"],
        blunderSan: "fxe5",
        bestSan: "Nf3",
        opponentReplySan: "d6",
        explanation: {
          en: "After 2...Bc5, 3. fxe5?? fails to 3...Qh4+! 4. Ke2 Qxe4# or heavy material loss. Play 3. Nf3!",
          fr: "Après 2...Fc5, 3. fxe5?? échoue face à 3...Dh4+! Jouez toujours 3. Cf3.",
          ar: "بعد 2...Bc5، أخذ البيدق 3. fxe5?? يخسر فورًا أمام 3...Qh4+! العب 3. Nf3 لحماية h4.",
        },
      },
      {
        id: "kg_trap_3",
        eco: "C37",
        title: {
          en: "Muzio Queen Recapture",
          fr: "Reprise de la Dame dans le Muzio",
          ar: "استعادة المربع بالوزير في موزيو",
        },
        setupMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "g5", "Bc4", "g4", "O-O", "gxf3"],
        blunderSan: "d4",
        bestSan: "Qxf3",
        explanation: {
          en: "Leaving the f3 pawn alive ruins White's attack. 6. Qxf3 activates the queen down the f-file toward f7!",
          fr: "Laisser le pion en f3 ruine l'attaque blanche. 6. Dxf3 active la dame sur la colonne f !",
          ar: "ترك بيدق f3 يفسد الهجوم! النقلة 6. Qxf3 تفعّل الوزير على عمود f المفتوح نحو f7.",
        },
      },
    ],
    lines: [
      {
        id: "kg_line_1",
        eco: "C33",
        name: {
          en: "Bishop's Gambit",
          fr: "Gambit du Fou",
          ar: "غامبت الفيل",
        },
        lineMovesSan: ["e4", "e5", "f4", "exf4", "Bc4", "d5", "Bxd5", "Nf6", "Nc3", "Bb4", "Nf3", "O-O", "O-O", "Bxc3", "dxc3", "c6"],
        masterStats: { whitePct: 48, drawPct: 24, blackPct: 28 },
      },
      {
        id: "kg_line_2",
        eco: "C39",
        name: {
          en: "Kieseritzky Gambit",
          fr: "Gambit Kieseritzky",
          ar: "غامبت كيزيريتسكي",
        },
        lineMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "g5", "h4", "g4", "Ne5", "Nf6", "Bc4", "d5", "exd5", "Bd6", "d4", "Nh5"],
        masterStats: { whitePct: 46, drawPct: 28, blackPct: 26 },
      },
      {
        id: "kg_line_3",
        eco: "C31",
        name: {
          en: "Falkbeer Countergambit",
          fr: "Contre-gambit Falkbeer",
          ar: "غامبت فالكبير المضاد",
        },
        lineMovesSan: ["e4", "e5", "f4", "d5", "exd5", "e4", "d3", "Nf6", "dxe4", "Nxe4", "Nf3", "Bc5", "Qe2", "Bf2+", "Kd1", "Qxd5+"],
        masterStats: { whitePct: 44, drawPct: 29, blackPct: 27 },
      },
      {
        id: "kg_line_4",
        eco: "C30",
        name: {
          en: "King's Gambit Declined (Classical)",
          fr: "Gambit du Roi refusé (Classique)",
          ar: "غامبت الملك المرفوض الكلاسيكي",
        },
        lineMovesSan: ["e4", "e5", "f4", "Bc5", "Nf3", "d6", "c3", "Nf6", "fxe5", "dxe5", "Nxe5", "O-O", "d4", "Bd6", "Nf3", "Nxe4"],
        masterStats: { whitePct: 45, drawPct: 30, blackPct: 25 },
      },
      {
        id: "kg_line_5",
        eco: "C37",
        name: {
          en: "Muzio Gambit (Wild Sacrifice)",
          fr: "Gambit Muzio (Sacrifice)",
          ar: "غامبت موزيو (تضحية هجومية)",
        },
        lineMovesSan: ["e4", "e5", "f4", "exf4", "Nf3", "g5", "Bc4", "g4", "O-O", "gxf3", "Qxf3", "Qf6", "e5", "Qxe5", "d3", "Bh6", "Bd2", "Ne7"],
        masterStats: { whitePct: 44, drawPct: 22, blackPct: 34 },
      },
    ],
  },
  {
    id: "sicilian_defense",
    eco: "B20",
    playerColor: "b",
    title: {
      en: "Sicilian Defense",
      fr: "Défense Sicilienne",
      ar: "الدفاع الصقلي",
    },
    subtitle: {
      en: "Black's dynamic, combative reply 1...c5 fighting for the initiative",
      fr: "La riposte dynamique 1...c5 des Noirs pour combattre d'entrée",
      ar: "رد الأسود الديناميكي 1...c5 للمنافسة على المبادرة منذ النقلة الأولى",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Flank Counterplay Basics",
        fr: "Débutant, Section 1 — Principes de la contre-attaque",
        ar: "مبتدئ، القسم 1 — أساسيات الهجوم المضاد",
      },
      amateur: {
        en: "Amateur, Section 1 — Najdorf & Dragon Structures",
        fr: "Amateur, Section 1 — Structures Najdorf et Dragon",
        ar: "هاوٍ، القسم 1 — تراكيب نايدورف والتنين",
      },
      club: {
        en: "Club, Section 1 — Anti-Sicilian Weapons",
        fr: "Club, Section 1 — Réponses aux Anti-Siciliennes",
        ar: "متقدم، القسم 1 — التصدي لمضادات الصقلي",
      },
      master: {
        en: "Master, Section 1 — Sharp English Attack & Sveshnikov",
        fr: "Maître, Section 1 — Attaque Anglaise et Sveshnikov",
        ar: "أستاذ، القسم 1 — الهجوم الإنجليزي وسفيشنيكوف",
      },
    },
    nodes: [
      {
        id: "sic_b1",
        tier: "beginner",
        eco: "B20",
        title: {
          en: "Claim the d4 Square",
          fr: "Contrôler d4",
          ar: "الضغط على d4",
        },
        subtitle: {
          en: "Answer 1. e4 asymmetrically",
          fr: "Répondre à 1. e4 de façon asymétrique",
          ar: "الرد غير المتماثل على 1. e4",
        },
        setupMovesSan: ["e4"],
        steps: [
          {
            expectedSan: "c5",
            opponentReplySan: "Nf3",
            explanation: {
              en: "1...c5 fights for d4 without mirroring White's e-pawn, promising an unbalanced middlegame.",
              fr: "1...c5 lutte pour d4 de façon asymétrique et crée des déséquilibres riches.",
              ar: "النقلة 1...c5 تنافس على المربع d4 من الجناح وتخلق صراعًا غنيًا في منتصف الدور.",
            },
          },
        ],
      },
      {
        id: "sic_b2",
        tier: "beginner",
        eco: "B32",
        title: {
          en: "Trade the Wing Pawn",
          fr: "Échanger le pion de l'aile",
          ar: "مبادلة بيدق الجناح",
        },
        subtitle: {
          en: "Get two central pawns for one",
          fr: "Obtenir deux pions centraux contre un",
          ar: "كسب أفضلية البيادق المركزية",
        },
        setupMovesSan: ["e4", "c5", "Nf3"],
        steps: [
          {
            expectedSan: "d6",
            opponentReplySan: "d4",
            explanation: {
              en: "2...d6 guards e5 and prepares to meet 3. d4 immediately.",
              fr: "2...d6 contrôle e5 et prépare la capture sur d4.",
              ar: "النقلة 2...d6 تحمي e5 وتمهد لملاقاة 3. d4.",
            },
          },
          {
            expectedSan: "cxd4",
            explanation: {
              en: "Capturing on d4 leaves Black with two central pawns (d6, e7) vs White's one (e4) and an open c-file.",
              fr: "Prendre en d4 donne aux Noirs une majorité centrale et une colonne c semi-ouverte.",
              ar: "الأخذ 3...cxd4 يمنح الأسود أغلبية في الوسط وعمود c مفتوح للهجوم.",
            },
          },
        ],
      },
      {
        id: "sic_a1",
        tier: "amateur",
        eco: "B90",
        title: {
          en: "The Najdorf Key Move",
          fr: "Le coup clé de la Najdorf",
          ar: "نقلة نايدورف المفتاحية",
        },
        subtitle: {
          en: "Control b5 before pushing ...e5",
          fr: "Contrôler b5 avant de jouer ...e5",
          ar: "حماية b5 قبل دفع ...e5",
        },
        setupMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3"],
        steps: [
          {
            expectedSan: "a6",
            opponentReplySan: "Be3",
            explanation: {
              en: "5...a6 prevents Bb5+ and Ndb5 while preparing queenside expansion with ...b5.",
              fr: "5...a6 empêche Fb5+ et Cdb5 tout en préparant ...b5.",
              ar: "النقلة 5...a6 تمنع Bb5+ وNdb5 وتمهد للتوسع بـ ...b5.",
            },
          },
          {
            expectedSan: "e5",
            explanation: {
              en: "6...e5 kicks the d4 knight and grabs crucial central space.",
              fr: "6...e5 chasse le cavalier de d4 et gagne un espace central précieux.",
              ar: "النقلة 6...e5 تطرد الحصان من d4 وتكسب مساحة مهمة في الوسط.",
            },
          },
        ],
      },
      {
        id: "sic_a2",
        tier: "amateur",
        eco: "B70",
        title: {
          en: "Unleash the Dragon",
          fr: "Déployer le Dragon",
          ar: "إطلاق فيل التنين",
        },
        subtitle: {
          en: "Fianchetto the dark-squared bishop",
          fr: "Mettre le fou de cases noires en fianchetto",
          ar: "فانكيتو الفيل على الوتر الطويل",
        },
        setupMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3"],
        steps: [
          {
            expectedSan: "g6",
            opponentReplySan: "Be3",
            explanation: {
              en: "5...g6 prepares the deadly Dragon bishop on g7.",
              fr: "5...g6 prépare le redoutable fou du Dragon en g7.",
              ar: "النقلة 5...g6 تهيئ مربع g7 لفيل التنين القوي.",
            },
          },
          {
            expectedSan: "Bg7",
            explanation: {
              en: "6...Bg7 fires down the h8-a1 diagonal toward White's queenside.",
              fr: "6...Fg7 contrôle toute la grande diagonale noire vers l'aile dame.",
              ar: "النقلة 6...Bg7 تضع الفيل على الوتر الطويل مستهدفًا جناح الوزير.",
            },
          },
        ],
      },
      {
        id: "sic_c1",
        tier: "club",
        eco: "B22",
        title: {
          en: "Defuse the Alapin (2. c3)",
          fr: "Neutraliser l'Alapin (2. c3)",
          ar: "تفكيك تفريع ألابين (2. c3)",
        },
        subtitle: {
          en: "Attack e4 immediately with ...Nf6",
          fr: "Attaquer e4 immédiatement avec ...Cf6",
          ar: "مهاجمة بيدق e4 فورًا بـ ...Nf6",
        },
        setupMovesSan: ["e4", "c5", "c3"],
        steps: [
          {
            expectedSan: "Nf6",
            opponentReplySan: "e5",
            explanation: {
              en: "2...Nf6 prevents White from comfortably playing d4 without losing tempo.",
              fr: "2...Cf6 empêche les Blancs d'installer un centre d4-e4 idéal sans concession.",
              ar: "النقلة 2...Nf6 تمنع الأبيض من بناء وسط d4-e4 بسهولة.",
            },
          },
          {
            expectedSan: "Nd5",
            explanation: {
              en: "3...Nd5 keeps the knight active and prepares ...d6 and ...Nc6 to pressure White's center.",
              fr: "3...Cd5 place le cavalier activement et prépare ...d6 et ...Cc6.",
              ar: "النقلة 3...Nd5 تحافظ على نشاط الحصان وتمهد لتفكيك وسط الأبيض بـ ...d6 و...Nc6.",
            },
          },
        ],
      },
      {
        id: "sic_c2",
        tier: "club",
        eco: "B23",
        title: {
          en: "Meet the Closed Sicilian",
          fr: "Contrer la Sicilienne fermée",
          ar: "مواجهة الصقلي المغلق",
        },
        subtitle: {
          en: "Control d4 with ...Nc6 and ...g6",
          fr: "Contrôler d4 avec ...Cc6 et ...g6",
          ar: "السيطرة على d4 بـ ...Nc6 و...g6",
        },
        setupMovesSan: ["e4", "c5", "Nc3"],
        steps: [
          {
            expectedSan: "Nc6",
            opponentReplySan: "g3",
            explanation: {
              en: "2...Nc6 reinforces d4 and e5 from the start.",
              fr: "2...Cc6 renforce immédiatement le contrôle de d4 et e5.",
              ar: "النقلة 2...Nc6 تدعم السيطرة على d4 وe5 منذ البداية.",
            },
          },
          {
            expectedSan: "g6",
            explanation: {
              en: "3...g6 mirrors White's fianchetto to fight for the central dark squares.",
              fr: "3...g6 répond par un fianchetto pour disputer les cases noires centrales.",
              ar: "النقلة 3...g6 تنافس على المربعات السوداء في الوسط عبر الفانكيتو.",
            },
          },
        ],
      },
      {
        id: "sic_m1",
        tier: "master",
        eco: "B90",
        title: {
          en: "Counter the English Attack",
          fr: "Contrer l'Attaque Anglaise",
          ar: "مضاد الهجوم الإنجليزي",
        },
        subtitle: {
          en: "Launch queenside counterplay with ...b5",
          fr: "Lancer le contre-jeu à l'aile dame avec ...b5",
          ar: "توليد هجوم مضاد في جناح الوزير",
        },
        setupMovesSan: [
          "e4",
          "c5",
          "Nf3",
          "d6",
          "d4",
          "cxd4",
          "Nxd4",
          "Nf6",
          "Nc3",
          "a6",
          "Be3",
          "e6",
          "f3",
        ],
        steps: [
          {
            expectedSan: "b5",
            opponentReplySan: "Qd2",
            explanation: {
              en: "7...b5 takes space on the queenside before White castles long.",
              fr: "7...b5 gagne de l'espace à l'aile dame avant le grand roque blanc.",
              ar: "النقلة 7...b5 تكسب مساحة في جناح الوزير قبل التبييت الطويل.",
            },
          },
          {
            expectedSan: "Bb7",
            explanation: {
              en: "8...Bb7 develops the bishop onto the active long diagonal targeting e4.",
              fr: "8...Fb7 place le fou sur la grande diagonale en visant e4.",
              ar: "النقلة 8...Bb7 تنشر الفيل على الوتر الطويل ضاغطًا على e4.",
            },
          },
        ],
      },
      {
        id: "sic_m2",
        tier: "master",
        eco: "B33",
        title: {
          en: "Sveshnikov Strike",
          fr: "Poussée Sveshnikov",
          ar: "اختراق سفيشنيكوف",
        },
        subtitle: {
          en: "Accept the backward d6 pawn for piece activity",
          fr: "Accepter d6 arriéré pour l'activité des pièces",
          ar: "نشر حيوية القطع بنقلة ...e5 الجريئة",
        },
        setupMovesSan: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3"],
        steps: [
          {
            expectedSan: "e5",
            opponentReplySan: "Ndb5",
            explanation: {
              en: "5...e5 drives away White's centralized knight immediately.",
              fr: "5...e5 chasse immédiatement le cavalier blanc centralisé.",
              ar: "النقلة 5...e5 تطرد الحصان المركزي فورًا.",
            },
          },
          {
            expectedSan: "d6",
            explanation: {
              en: "6...d6 blocks Nd6+ and prepares ...a6 to boot the b5 knight.",
              fr: "6...d6 empêche Cd6+ et prépare ...a6 pour chasser le cavalier de b5.",
              ar: "النقلة 6...d6 تمنع Nd6+ وتحضّر لطرد الحصان بـ ...a6.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "sic_trap_1",
        eco: "B70",
        title: {
          en: "Dragon 6...Ng4?? Blunder",
          fr: "Gaffe 6...Cg4?? dans le Dragon",
          ar: "فخ التنين الشهير 6...Ng4??",
        },
        setupMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6", "Be3"],
        blunderSan: "Ng4",
        bestSan: "Bg7",
        explanation: {
          en: "6...Ng4?? loses a piece immediately to 7. Bb5+ Bd7 8. Qxg4! Finish development with 6...Bg7 first.",
          fr: "6...Cg4?? perd une pièce après 7. Fb5+ Fd7 8. Dxg4 ! Jouez d'abord 6...Fg7.",
          ar: "النقلة 6...Ng4?? تخسر قطعة كاملة أمام 7. Bb5+ Bd7 8. Qxg4! أكمل الفانكيتو بـ 6...Bg7 أولًا.",
        },
      },
      {
        id: "sic_trap_2",
        eco: "B53",
        title: {
          en: "Chekhover Trap (...Nf6??)",
          fr: "Piège de la variante Chekhover",
          ar: "فخ تشيخوفر بعد أخذ الوزير",
        },
        setupMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Qxd4"],
        blunderSan: "Nf6",
        bestSan: "Nc6",
        explanation: {
          en: "Play 4...Nc6 to develop with tempo against the exposed queen instead of allowing 5. e5 or 5. Bb5.",
          fr: "Jouez 4...Cc6 pour gagner un tempo sur la dame blanche au lieu de 4...Cf6.",
          ar: "العب 4...Nc6 لمهاجمة الوزير المكشوف وكسب إيقاع مهم بدلًا من السماح لـ e5.",
        },
      },
      {
        id: "sic_trap_3",
        eco: "B21",
        title: {
          en: "Smith-Morra Siberian Setup",
          fr: "Piège sibérien contre le Smith-Morra",
          ar: "الفخ السيبيري ضد غامبت سميث-مورا",
        },
        setupMovesSan: ["e4", "c5", "d4", "cxd4", "c3", "dxc3", "Nxc3", "Nc6", "Nf3", "e6", "Bc4"],
        blunderSan: "Nf6",
        bestSan: "Qc7",
        explanation: {
          en: "6...Qc7 prepares ...Nf6 and ...Ng4 with dangerous threats against e5 and h2 while keeping d5 covered.",
          fr: "6...Dc7 prépare ...Cf6 et ...Cg4 tout en protégeant la case d5.",
          ar: "النقلة 6...Qc7 تهيئ ...Nf6 و...Ng4 بتهديدات خطيرة مع تأمين الوسط.",
        },
      },
    ],
    lines: [
      {
        id: "sic_line_1",
        eco: "B90",
        name: {
          en: "Najdorf Variation",
          fr: "Variante Najdorf",
          ar: "تفريع نايدورف",
        },
        lineMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6", "Be3", "e5", "Nb3", "Be6", "f3", "Be7", "Qd2", "O-O"],
        masterStats: { whitePct: 37, drawPct: 33, blackPct: 30 },
      },
      {
        id: "sic_line_2",
        eco: "B70",
        name: {
          en: "Dragon Variation",
          fr: "Variante du Dragon",
          ar: "تفريع التنين",
        },
        lineMovesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6", "Be3", "Bg7", "f3", "O-O", "Qd2", "Nc6", "Bc4", "Bd7"],
        masterStats: { whitePct: 40, drawPct: 28, blackPct: 32 },
      },
      {
        id: "sic_line_3",
        eco: "B22",
        name: {
          en: "Alapin Variation",
          fr: "Variante Alapin",
          ar: "تفريع ألابين",
        },
        lineMovesSan: ["e4", "c5", "c3", "Nf6", "e5", "Nd5", "d4", "cxd4", "Nf3", "Nc6", "cxd4", "d6", "Bc4", "Nb6", "Bb5", "dxe5"],
        masterStats: { whitePct: 36, drawPct: 34, blackPct: 30 },
      },
      {
        id: "sic_line_4",
        eco: "B33",
        name: {
          en: "Sveshnikov Variation",
          fr: "Variante Sveshnikov",
          ar: "تفريع سفيشنيكوف",
        },
        lineMovesSan: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5", "Ndb5", "d6", "Bg5", "a6", "Na3", "b5", "Nd5", "Be7"],
        masterStats: { whitePct: 35, drawPct: 37, blackPct: 28 },
      },
      {
        id: "sic_line_5",
        eco: "B36",
        name: {
          en: "Accelerated Dragon (Maróczy Bind)",
          fr: "Dragon accéléré (Maróczy)",
          ar: "التنين المعجّل (ماروتزي)",
        },
        lineMovesSan: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "g6", "c4", "Bg7", "Be3", "Nf6", "Nc3", "O-O", "Be2", "d6", "O-O", "Bd7"],
        masterStats: { whitePct: 36, drawPct: 37, blackPct: 27 },
      },
    ],
  },
  {
    id: "italian_game",
    eco: "C50",
    playerColor: "w",
    title: {
      en: "Italian Game",
      fr: "Partie Italienne",
      ar: "الافتتاح الإيطالي",
    },
    subtitle: {
      en: "Classic pressure on f7 and rapid kingside development via 3. Bc4",
      fr: "Pression classique sur f7 et développement rapide avec 3. Fc4",
      ar: "ضغط كلاسيكي على f7 وانتشار سريع للقطع بنقلة 3. Bc4",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Targeting f7 & Center",
        fr: "Débutant, Section 1 — Viser f7 et le centre",
        ar: "مبتدئ، القسم 1 — استهداف f7 والوسط",
      },
      amateur: {
        en: "Amateur, Section 1 — Giuoco Piano & Fried Liver",
        fr: "Amateur, Section 1 — Giuoco Piano et Attaque Fegatello",
        ar: "هاوٍ، القسم 1 — جويوكو بيانو وهجوم الكبد المقلي",
      },
      club: {
        en: "Club, Section 1 — Evans Gambit & Two Knights",
        fr: "Club, Section 1 — Gambit Evans et Deux Cavaliers",
        ar: "متقدم، القسم 1 — غامبت إيفانز والحصانين",
      },
      master: {
        en: "Master, Section 1 — Greco Sacrifices & Quiet Maneuvers",
        fr: "Maître, Section 1 — Sacrifices de Greco et manœuvres fines",
        ar: "أستاذ، القسم 1 — تضحيات غريكو والمناورات الدقيقة",
      },
    },
    nodes: [
      {
        id: "it_b1",
        tier: "beginner",
        eco: "C50",
        title: {
          en: "The Italian Bishop",
          fr: "Le Fou Italien",
          ar: "الفيل الإيطالي",
        },
        subtitle: {
          en: "Aim directly at Black's f7 weakness",
          fr: "Pointer directement vers la faiblesse f7",
          ar: "تصويب الفيل نحو أضعف مربع f7",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6"],
        steps: [
          {
            expectedSan: "Bc4",
            opponentReplySan: "Bc5",
            explanation: {
              en: "3. Bc4 eyes f7 and prepares quick kingside castling.",
              fr: "3. Fc4 attaque f7 et prépare rapidement le petit roque.",
              ar: "النقلة 3. Bc4 تضغط على f7 وتفتح المجال للتبييت السريع.",
            },
          },
        ],
      },
      {
        id: "it_b2",
        tier: "beginner",
        eco: "C54",
        title: {
          en: "Build the d4 Center",
          fr: "Construire le centre d4",
          ar: "بناء وسط d4",
        },
        subtitle: {
          en: "Prepare d4 cleanly with c3",
          fr: "Préparer d4 solidement avec c3",
          ar: "تهيئة دفعة d4 عبر c3",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
        steps: [
          {
            expectedSan: "c3",
            opponentReplySan: "Nf6",
            explanation: {
              en: "4. c3 supports a strong d4 push and creates an escape square on c2 for the bishop.",
              fr: "4. c3 soutient la poussée d4 et offre une retraite en c2 pour le fou.",
              ar: "النقلة 4. c3 تدعم الدفع بـ d4 وتمنح الفيل مربعًا آمنًا عند التراجع.",
            },
          },
          {
            expectedSan: "d4",
            explanation: {
              en: "5. d4 strikes Black's bishop and seizes the center with tempo.",
              fr: "5. d4 attaque le fou noir et prend le contrôle du centre avec tempo.",
              ar: "النقلة 5. d4 تهاجم الفيل وتفرض السيطرة على الوسط.",
            },
          },
        ],
      },
      {
        id: "it_a1",
        tier: "amateur",
        eco: "C50",
        title: {
          en: "Giuoco Pianissimo Setup",
          fr: "Système Giuoco Pianissimo",
          ar: "خطة اللعب الهادئ",
        },
        subtitle: {
          en: "Solid positional buildup with d3 and O-O",
          fr: "Construction positionnelle solide avec d3 et O-O",
          ar: "بناء هادئ متين بـ d3 والتبييت",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"],
        steps: [
          {
            expectedSan: "d3",
            opponentReplySan: "d6",
            explanation: {
              en: "5. d3 keeps the center closed and prepares long-term Ruy-Lopez-style maneuvering.",
              fr: "5. d3 maintient un centre solide pour une lutte positionnelle de longue haleine.",
              ar: "النقلة 5. d3 تحافظ على صلابة الوسط وتفتح مسار الفيل الداكن.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "6. O-O secures the king before launching a4-b4 or Nbd2-Nf1-Ng3.",
              fr: "6. O-O met le roi à l'abri avant le plan Cbd2-Cf1-Cg3.",
              ar: "التبييت 6. O-O يؤمّن الملك قبل بدء خطة المناورة المعتادة.",
            },
          },
        ],
      },
      {
        id: "it_a2",
        tier: "amateur",
        eco: "C57",
        title: {
          en: "Two Knights 4. Ng5",
          fr: "Deux Cavaliers 4. Cg5",
          ar: "هجوم الحصانين 4. Ng5",
        },
        subtitle: {
          en: "Put immediate pressure on f7",
          fr: "Exercer une pression immédiate sur f7",
          ar: "تهديد مباشر لمربع f7",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"],
        steps: [
          {
            expectedSan: "Ng5",
            opponentReplySan: "d5",
            explanation: {
              en: "4. Ng5 combines with Bc4 to attack f7, forcing 4...d5.",
              fr: "4. Cg5 attaque f7 conjointement avec Fc4, forçant 4...d5.",
              ar: "النقلة 4. Ng5 تضغط مع الفيل على f7 وتجبر الأسود على 4...d5.",
            },
          },
          {
            expectedSan: "exd5",
            explanation: {
              en: "5. exd5 wins a central pawn and keeps all attacking threats alive.",
              fr: "5. exd5 gagne un pion central tout en conservant les menaces sur f7.",
              ar: "الأخذ 5. exd5 يكسب بيدقًا مركزيًا مع إبقاء التهديدات قائمة.",
            },
          },
        ],
      },
      {
        id: "it_c1",
        tier: "club",
        eco: "C51",
        title: {
          en: "The Evans Gambit",
          fr: "Le Gambit Evans",
          ar: "غامبت إيفانز",
        },
        subtitle: {
          en: "Sacrifice b4 for devastating tempo",
          fr: "Sacrifier b4 pour un gain de temps décisif",
          ar: "التضحية ببيدق b4 لكسب المبادرة",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
        steps: [
          {
            expectedSan: "b4",
            opponentReplySan: "Bxb4",
            explanation: {
              en: "4. b4 deflects Black's bishop and lets White build a massive center with tempo.",
              fr: "4. b4 dévie le fou noir et permet d'ériger un centre puissant avec tempo.",
              ar: "النقلة 4. b4 تشتت الفيل الأسود وتمنح الأبيض وقتًا لبناء وسط ضخم.",
            },
          },
          {
            expectedSan: "c3",
            explanation: {
              en: "5. c3 attacks the bishop again and readies d4 immediately.",
              fr: "5. c3 chasse à nouveau le fou tout en préparant d4.",
              ar: "النقلة 5. c3 تهاجم الفيل مجددًا وتمهّد لدفعة d4 فورًا.",
            },
          },
        ],
      },
      {
        id: "it_c2",
        tier: "club",
        eco: "C58",
        title: {
          en: "Polerio Counter-Check",
          fr: "Échec Polerio 6. Fb5+",
          ar: "كش بوليريو 6. Bb5+",
        },
        subtitle: {
          en: "Meet 5...Na5 with the modern check",
          fr: "Répondre à 5...Ca5 par l'échec moderne",
          ar: "الرد العصري على 5...Na5",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Na5"],
        steps: [
          {
            expectedSan: "Bb5+",
            opponentReplySan: "c6",
            explanation: {
              en: "6. Bb5+ preserves the light-squared bishop and disrupts Black's pawn formation.",
              fr: "6. Fb5+ sauve le fou avec échec et disloque la structure noire.",
              ar: "النقلة 6. Bb5+ تنقذ الفيل بكش وتربك هيكل بيادق الأسود.",
            },
          },
          {
            expectedSan: "dxc6",
            explanation: {
              en: "7. dxc6 accepts the second pawn before dropping the bishop back to e2 or d3.",
              fr: "7. dxc6 prend le deuxième pion avant de replier le fou en sécurité.",
              ar: "النقلة 7. dxc6 تأخذ البيدق الثاني مع تفوق هيكلي واضح.",
            },
          },
        ],
      },
      {
        id: "it_m1",
        tier: "master",
        eco: "C54",
        title: {
          en: "Greco Gambit Attack",
          fr: "Attaque de Greco",
          ar: "تضحية غريكو الهجومية",
        },
        subtitle: {
          en: "Sacrifice e4 to storm down the e-file",
          fr: "Sacrifier e4 pour attaquer sur la colonne e",
          ar: "التضحية ببيدق e4 لفتح عمود e",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4", "cxd4", "Bb4+"],
        steps: [
          {
            expectedSan: "Nc3",
            opponentReplySan: "Nxe4",
            explanation: {
              en: "7. Nc3 offers the e4 pawn boldly rather than trading passively on d2.",
              fr: "7. Cc3 offre hardiment le pion e4 plutôt que d'échanger passivement en d2.",
              ar: "النقلة 7. Nc3 تعرض بيدق e4 بشجاعة بدلًا من التبادل السلبي.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "8. O-O puts the king to safety and threatens 9. d5 or 9. Re1 against Black's uncastled king.",
              fr: "8. O-O met le roi en sécurité et menace 9. d5 ou 9. Te1.",
              ar: "التبييت 8. O-O يهدد 9. Re1 ضد ملك الأسود العالق في الوسط.",
            },
          },
        ],
      },
      {
        id: "it_m2",
        tier: "master",
        eco: "C50",
        title: {
          en: "Quiet Bishop Tuck",
          fr: "Repli prophylactique du fou",
          ar: "تأمين الفيل الإيطالي",
        },
        subtitle: {
          en: "Keep the bishop safe on b3 and stop ...Bg4",
          fr: "Mettre le fou à l'abri en b3 et prévenir ...Fg4",
          ar: "حفظ الفيل في b3 ومنع ربط ...Bg4",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d3", "a6", "O-O", "d6"],
        steps: [
          {
            expectedSan: "Bb3",
            opponentReplySan: "Ba7",
            explanation: {
              en: "7. Bb3 ducks away from ...Na5 while keeping eyes on f7.",
              fr: "7. Fb3 évite ...Ca5 tout en gardant un œil sur f7.",
              ar: "النقلة 7. Bb3 تحمي الفيل من تهديد ...Na5 مع إبقاء الضغط على f7.",
            },
          },
          {
            expectedSan: "h3",
            explanation: {
              en: "8. h3 prevents ...Bg4 from pinning the f3 knight.",
              fr: "8. h3 empêche le clouage désagréable ...Fg4.",
              ar: "النقلة 8. h3 تمنع الأسود من ربط الحصان بـ ...Bg4.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "it_trap_1",
        eco: "C50",
        title: {
          en: "Blackburne Shilling Trap!",
          fr: "Le piège Blackburne Shilling !",
          ar: "فخ بلاكبيرن شيلينغ!",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nd4"],
        blunderSan: "Nxe5",
        bestSan: "Nxd4",
        explanation: {
          en: "4. Nxe5?? falls for 4...Qg5! attacking g2 and e5 (leading to 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#). Capture 4. Nxd4!",
          fr: "4. Cxe5?? tombe dans 4...Dg5! menaçant g2 et e5. Prenez simplement 4. Cxd4 !",
          ar: "النقلة 4. Nxe5?? تقع في فخ 4...Qg5! الذي يهدد g2 وكش مات قاتل! التقط الحصان 4. Nxd4!",
        },
      },
      {
        id: "it_trap_2",
        eco: "C57",
        title: {
          en: "Punish 5...Nxd5? with Fried Liver",
          fr: "Punir 5...Cxd5? par l'Attaque Fegatello",
          ar: "معاقبة 5...Nxd5 بهجوم الكبد المقلي",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5"],
        blunderSan: "O-O",
        bestSan: "Nxf7",
        explanation: {
          en: "When Black recaptures 5...Nxd5?, unleash 6. Nxf7! Kxf7 7. Qf3+ to drag the Black king into the center.",
          fr: "Après 5...Cxd5?, jouez 6. Cxf7! Rxf7 7. Df3+ pour attirer le roi noir au centre.",
          ar: "عندما يستعيد الأسود 5...Nxd5?، اضرب بـ 6. Nxf7! ثم 7. Qf3+ لجر الملك إلى الوسط.",
        },
      },
      {
        id: "it_trap_3",
        eco: "C50",
        title: {
          en: "Legal's Mate Trap",
          fr: "Le Mat de Légal",
          ar: "فخ مات ليغال الشهير",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "d6", "Nc3", "Bg4", "h3", "Bh5"],
        blunderSan: "O-O",
        bestSan: "Nxe5",
        explanation: {
          en: "6. Nxe5!! ignores the pin—if 6...Bxd1, White delivers checkmate with 7. Bxf7+ Ke7 8. Nd5#!",
          fr: "6. Cxe5!! sacrifie la dame : sur 6...Fxd1 suit 7. Fxf7+ Re7 8. Cd5# !",
          ar: "النقلة 6. Nxe5!! تتجاهل الربط: إذا أخذ الأسود الوزير 6...Bxd1 يربح الأبيض بـ 7. Bxf7+ Ke7 8. Nd5#!",
        },
      },
    ],
    lines: [
      {
        id: "it_line_1",
        eco: "C54",
        name: {
          en: "Giuoco Piano Mainline",
          fr: "Giuoco Piano (Ligne principale)",
          ar: "التفريع الرئيسي لجويوكو بيانو",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4", "cxd4", "Bb4+", "Bd2", "Bxd2+", "Nbxd2", "d5", "exd5", "Nxd5"],
        masterStats: { whitePct: 39, drawPct: 35, blackPct: 26 },
      },
      {
        id: "it_line_2",
        eco: "C50",
        name: {
          en: "Giuoco Pianissimo",
          fr: "Giuoco Pianissimo",
          ar: "جويوكو بيانيسيمو",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d3", "d6", "O-O", "a6", "a4", "Ba7", "Re1", "O-O", "h3", "h6"],
        masterStats: { whitePct: 38, drawPct: 37, blackPct: 25 },
      },
      {
        id: "it_line_3",
        eco: "C57",
        name: {
          en: "Two Knights — Fried Liver",
          fr: "Deux Cavaliers — Fegatello",
          ar: "الحصانين — الكبد المقلي",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5", "Nxf7", "Kxf7", "Qf3+", "Ke6", "Nc3", "Nb4", "O-O", "c6"],
        masterStats: { whitePct: 51, drawPct: 20, blackPct: 29 },
      },
      {
        id: "it_line_4",
        eco: "C51",
        name: {
          en: "Evans Gambit",
          fr: "Gambit Evans",
          ar: "غامبت إيفانز",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "b4", "Bxb4", "c3", "Ba5", "d4", "exd4", "O-O", "d6", "cxd4", "Bb6", "Nc3", "Nf6"],
        masterStats: { whitePct: 45, drawPct: 25, blackPct: 30 },
      },
      {
        id: "it_line_5",
        eco: "C55",
        name: {
          en: "Two Knights — Modern d3",
          fr: "Deux Cavaliers — Moderne d3",
          ar: "الدفاع بالحصانين — d3 الحديث",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "d3", "Be7", "O-O", "O-O", "Re1", "d6", "c3", "Na5", "Bb5", "a6", "Ba4", "b5"],
        masterStats: { whitePct: 35, drawPct: 39, blackPct: 26 },
      },
    ],
  },
  {
    id: "queens_gambit",
    eco: "D06",
    playerColor: "w",
    title: {
      en: "Queen's Gambit",
      fr: "Gambit Dame",
      ar: "غامبت الوزير",
    },
    subtitle: {
      en: "Strategic mastery of the center starting with 1. d4 d5 2. c4",
      fr: "Maîtrise stratégique du centre dès 1. d4 d5 2. c4",
      ar: "السيطرة الاستراتيجية على الوسط بدءًا بـ 1. d4 d5 2. c4",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Pressure on d5",
        fr: "Débutant, Section 1 — Pression sur d5",
        ar: "مبتدئ، القسم 1 — الضغط على d5",
      },
      amateur: {
        en: "Amateur, Section 1 — QGA & Slav Foundations",
        fr: "Amateur, Section 1 — Fondamentaux GDA et Slave",
        ar: "هاوٍ، القسم 1 — أساسيات المقبول والدفاع السلافي",
      },
      club: {
        en: "Club, Section 1 — Minority Attack & Catalan Ideas",
        fr: "Club, Section 1 — Attaque de minorité et Catalane",
        ar: "متقدم، القسم 1 — هجوم الأقلية وأفكار الكاتالان",
      },
      master: {
        en: "Master, Section 1 — Tarrasch & Albin Refutations",
        fr: "Maître, Section 1 — Tarrasch et réfutation de l'Albin",
        ar: "أستاذ، القسم 1 — تاراش وتفنيد ألبين",
      },
    },
    nodes: [
      {
        id: "qg_b1",
        tier: "beginner",
        eco: "D06",
        title: {
          en: "Offer the c4 Pawn",
          fr: "Offrir le pion c4",
          ar: "عرض بيدق c4",
        },
        subtitle: {
          en: "Challenge Black's d5 anchor immediately",
          fr: "Attaquer immédiatement le point d'appui d5",
          ar: "تحدي ركيزة الأسود في d5",
        },
        setupMovesSan: ["d4", "d5"],
        steps: [
          {
            expectedSan: "c4",
            opponentReplySan: "e6",
            explanation: {
              en: "2. c4 offers a flank pawn to trade for Black's central d5 pawn and seize control of e4.",
              fr: "2. c4 propose un pion de l'aile pour déloger le pion central d5.",
              ar: "النقلة 2. c4 تعرض بيدق الجناح لإزاحة بيدق الوسط d5 وبسط السيطرة.",
            },
          },
        ],
      },
      {
        id: "qg_b2",
        tier: "beginner",
        eco: "D37",
        title: {
          en: "Classical Pin on f6",
          fr: "Clouage classique en g5",
          ar: "الربط الكلاسيكي على f6",
        },
        subtitle: {
          en: "Pile pressure onto d5 with Nc3 and Bg5",
          fr: "Accumuler la pression sur d5 avec Cc3 et Fg5",
          ar: "مضاعفة الضغط على d5 بـ Nc3 وBg5",
        },
        setupMovesSan: ["d4", "d5", "c4", "e6"],
        steps: [
          {
            expectedSan: "Nc3",
            opponentReplySan: "Nf6",
            explanation: {
              en: "3. Nc3 adds an attacker to d5 while keeping the c-pawn pressure.",
              fr: "3. Cc3 ajoute un attaquant sur d5 tout en développant le cavalier.",
              ar: "النقلة 3. Nc3 تزيد الضغط على مربع d5.",
            },
          },
          {
            expectedSan: "Bg5",
            explanation: {
              en: "4. Bg5 pins the f6 knight, indirectly undermining the d5 square.",
              fr: "4. Fg5 cloue le cavalier f6 et affaiblit la défense de d5.",
              ar: "النقلة 4. Bg5 تربط حصان f6 وتضعف حماية d5.",
            },
          },
        ],
      },
      {
        id: "qg_a1",
        tier: "amateur",
        eco: "D26",
        title: {
          en: "Meet the Accepted Gambit",
          fr: "Contrer le Gambit Accepté",
          ar: "مواجهة الغامبت المقبول",
        },
        subtitle: {
          en: "Stop ...e5 and prepare Bxc4 cleanly",
          fr: "Empêcher ...e5 et préparer Fxc4",
          ar: "منع ...e5 واستعادة البيدق بهدوء",
        },
        setupMovesSan: ["d4", "d5", "c4", "dxc4"],
        steps: [
          {
            expectedSan: "Nf3",
            opponentReplySan: "Nf6",
            explanation: {
              en: "3. Nf3 prevents Black from comfortably pushing ...e5.",
              fr: "3. Cf3 empêche les Noirs de pousser ...e5 librement.",
              ar: "النقلة 3. Nf3 تمنع الأسود من دفع ...e5 بسهولة.",
            },
          },
          {
            expectedSan: "e3",
            explanation: {
              en: "4. e3 opens the diagonal for Bxc4 while securing the d4 pawn.",
              fr: "4. e3 ouvre la diagonale pour Fxc4 tout en soutenant d4.",
              ar: "النقلة 4. e3 تفتح مسار الفيل لاستعادة البيدق على c4.",
            },
          },
        ],
      },
      {
        id: "qg_a2",
        tier: "amateur",
        eco: "D11",
        title: {
          en: "Handle the Slav Defense",
          fr: "Gérer la Défense Slave",
          ar: "مواجهة الدفاع السلافي",
        },
        subtitle: {
          en: "Maintain flexible pressure against 2...c6",
          fr: "Maintenir une pression souple contre 2...c6",
          ar: "مواصلة الضغط المرن ضد 2...c6",
        },
        setupMovesSan: ["d4", "d5", "c4", "c6"],
        steps: [
          {
            expectedSan: "Nf3",
            opponentReplySan: "Nf6",
            explanation: {
              en: "3. Nf3 prevents ...e5 and develops harmoniously.",
              fr: "3. Cf3 développe naturellement tout en contrôlant e5.",
              ar: "النقلة 3. Nf3 تنشر الحصان بمرونة وتراقب e5.",
            },
          },
          {
            expectedSan: "Nc3",
            explanation: {
              en: "4. Nc3 forces Black to commit on c4 or play symmetrically.",
              fr: "4. Cc3 oblige les Noirs à se décider entre ...dxc4 ou ...e6.",
              ar: "النقلة 4. Nc3 تضغط على الوسط وتجبر الأسود على تحديد خطته.",
            },
          },
        ],
      },
      {
        id: "qg_c1",
        tier: "club",
        eco: "D35",
        title: {
          en: "Exchange Variation Structure",
          fr: "Structure d'échange Carlsbad",
          ar: "هيكل كارلسباد في التبديل",
        },
        subtitle: {
          en: "Set up the classic queenside minority attack",
          fr: "Préparer l'attaque de minorité à l'aile dame",
          ar: "تجهيز هجوم الأقلية في جناح الوزير",
        },
        setupMovesSan: ["d4", "d5", "c4", "e6", "Nc3", "Nf6"],
        steps: [
          {
            expectedSan: "cxd5",
            opponentReplySan: "exd5",
            explanation: {
              en: "4. cxd5 locks in the Carlsbad pawn structure, giving White a clear queenside plan.",
              fr: "4. cxd5 fixe la structure de Carlsbad et ouvre la colonne c.",
              ar: "النقلة 4. cxd5 تثبت هيكل البيادق وتمنح الأبيض خطة واضحة على عمود c.",
            },
          },
          {
            expectedSan: "Bg5",
            explanation: {
              en: "5. Bg5 develops actively outside the pawn chain before playing e3.",
              fr: "5. Fg5 sort le fou avant e3 pour un jeu actif des pièces.",
              ar: "النقلة 5. Bg5 تخرج بالفيل قبل إغلاق الوتر بـ e3.",
            },
          },
        ],
      },
      {
        id: "qg_c2",
        tier: "club",
        eco: "E00",
        title: {
          en: "Catalan Fianchetto",
          fr: "Fianchetto Catalan",
          ar: "فانكيتو الكاتالان",
        },
        subtitle: {
          en: "Apply relentless long-diagonal pressure",
          fr: "Exercer une pression durable sur la grande diagonale",
          ar: "ضغط مستمر على الوتر الطويل",
        },
        setupMovesSan: ["d4", "d5", "c4", "e6", "Nf3", "Nf6"],
        steps: [
          {
            expectedSan: "g3",
            opponentReplySan: "Be7",
            explanation: {
              en: "4. g3 transitions into the Catalan, aiming the bishop at d5 and b7.",
              fr: "4. g3 adopte la Catalane en visant la diagonale h1-a8.",
              ar: "النقلة 4. g3 تنتقل إلى الكاتالان لاستهداف d5 وb7.",
            },
          },
          {
            expectedSan: "Bg2",
            explanation: {
              en: "5. Bg2 turns the light-squared bishop into a long-range powerhouse.",
              fr: "5. Fg2 installe le fou catalan sur son poste le plus puissant.",
              ar: "النقلة 5. Bg2 تفعّل الفيل الأبيض كأقوى قطعة استراتيجية.",
            },
          },
        ],
      },
      {
        id: "qg_m1",
        tier: "master",
        eco: "D32",
        title: {
          en: "Isolate the Tarrasch Pawn",
          fr: "Isoler le pion Tarrasch",
          ar: "عزل بيدق دفاع تاراش",
        },
        subtitle: {
          en: "Play against Black's isolated d5 pawn",
          fr: "Jouer contre le pion isolé d5",
          ar: "استغلال البيدق المعزول في d5",
        },
        setupMovesSan: ["d4", "d5", "c4", "e6", "Nc3", "c5"],
        steps: [
          {
            expectedSan: "cxd5",
            opponentReplySan: "exd5",
            explanation: {
              en: "4. cxd5 resolves tension immediately to saddle Black with an isolated d-pawn.",
              fr: "4. cxd5 crée un pion d5 isolé que les Blancs pourront assiéger.",
              ar: "النقلة 4. cxd5 تفرض بيدقًا معزولًا على الأسود في d5.",
            },
          },
          {
            expectedSan: "Nf3",
            explanation: {
              en: "5. Nf3 controls d4 and prepares g3-Bg2 to pile onto d5.",
              fr: "5. Cf3 contrôle d4 et prépare le fianchetto g3-Fg2 contre d5.",
              ar: "النقلة 5. Nf3 تسيطر على d4 وتمهد للضغط الكامل على d5.",
            },
          },
        ],
      },
      {
        id: "qg_m2",
        tier: "master",
        eco: "D08",
        title: {
          en: "Refute the Albin",
          fr: "Réfuter l'Albin",
          ar: "تفنيد غامبت ألبين",
        },
        subtitle: {
          en: "Take cleanly and undermine d4",
          fr: "Prendre proprement et saper d4",
          ar: "التقاط البيدق وتفكيك وتد d4",
        },
        setupMovesSan: ["d4", "d5", "c4", "e5"],
        steps: [
          {
            expectedSan: "dxe5",
            opponentReplySan: "d4",
            explanation: {
              en: "3. dxe5 accepts the free central pawn without weakening White's kingside.",
              fr: "3. dxe5 accepte le pion central sans affaiblir l'aile roi.",
              ar: "الأخذ 3. dxe5 يكسب البيدق المركزي بأمان.",
            },
          },
          {
            expectedSan: "Nf3",
            explanation: {
              en: "4. Nf3 immediately puts pressure on d4 and stops ...Bb4+ tricks.",
              fr: "4. Cf3 attaque aussitôt d4 et développe l'aile roi.",
              ar: "النقلة 4. Nf3 تهاجم d4 فورًا وتنشر الحصان.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "qg_trap_1",
        eco: "D52",
        title: {
          en: "Avoid the Elephant Trap!",
          fr: "Évitez le Piège de l'Éléphant !",
          ar: "تجنّب فخ الفيل الشهير!",
        },
        setupMovesSan: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Nbd7", "cxd5", "exd5"],
        blunderSan: "Nxd5",
        bestSan: "e3",
        explanation: {
          en: "6. Nxd5?? looks like a free pawn, but 6...Nxd5! 7. Bxd8 Bb4+ wins White's queen! Consolidate with 6. e3.",
          fr: "6. Cxd5?? semble gagner un pion, mais 6...Cxd5! 7. Fxd8 Fb4+ gagne la dame blanche ! Jouez 6. e3.",
          ar: "النقلة 6. Nxd5?? تبدو مكسبًا مجانيًا، لكن 6...Nxd5! 7. Bxd8 Bb4+ تخسر الوزير الأبيض! العب 6. e3.",
        },
      },
      {
        id: "qg_trap_2",
        eco: "D20",
        title: {
          en: "Punish QGA Greed (3...b5?)",
          fr: "Punir l'avidité dans le GDA (3...b5?)",
          ar: "معاقبة الطمع في غامبت الوزير المقبول",
        },
        setupMovesSan: ["d4", "d5", "c4", "dxc4", "e3", "b5", "a4", "c6", "axb5", "cxb5"],
        blunderSan: "Nc3",
        bestSan: "Qf3",
        explanation: {
          en: "After 5...cxb5?, 6. Qf3! attacks the undefended rook on a8 and wins material immediately!",
          fr: "Après 5...cxb5?, 6. Df3! attaque la tour sans défense en a8 et gagne du matériel !",
          ar: "بعد 5...cxb5?، النقلة 6. Qf3! تصوب مباشرة على الرخ غير المحمي في a8 وتكسب قطعة!",
        },
      },
      {
        id: "qg_trap_3",
        eco: "D15",
        title: {
          en: "Stop ...b5 in the Slav (5. a4)",
          fr: "Empêcher ...b5 dans la Slave (5. a4)",
          ar: "منع ...b5 في الدفاع السلافي",
        },
        setupMovesSan: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "dxc4"],
        blunderSan: "e3",
        bestSan: "a4",
        explanation: {
          en: "5. a4 stops Black from clinging to the c4 pawn with ...b5, keeping full equality/advantage when White plays e3 next.",
          fr: "5. a4 empêche ...b5 de défendre le pion c4 avant de reprendre par e3 et Fxc4.",
          ar: "النقلة 5. a4 تمنع الأسود من التمسك ببيدق c4 عبر ...b5.",
        },
      },
    ],
    lines: [
      {
        id: "qg_line_1",
        eco: "D35",
        name: {
          en: "QGD Exchange Variation",
          fr: "Variante d'Échange",
          ar: "تفريع التبديل",
        },
        lineMovesSan: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5", "exd5", "Bg5", "c6", "e3", "Be7", "Bd3", "Nbd7", "Qc2", "O-O", "Nf3", "Re8"],
        masterStats: { whitePct: 40, drawPct: 38, blackPct: 22 },
      },
      {
        id: "qg_line_2",
        eco: "D27",
        name: {
          en: "Queen's Gambit Accepted",
          fr: "Gambit Dame Accepté",
          ar: "غامبت الوزير المقبول",
        },
        lineMovesSan: ["d4", "d5", "c4", "dxc4", "Nf3", "Nf6", "e3", "e6", "Bxc4", "c5", "O-O", "a6", "Qe2", "b5", "Bb3", "Bb7"],
        masterStats: { whitePct: 38, drawPct: 39, blackPct: 23 },
      },
      {
        id: "qg_line_3",
        eco: "D15",
        name: {
          en: "Slav Defense Mainline",
          fr: "Défense Slave (Ligne principale)",
          ar: "التفريع الرئيسي للدفاع السلافي",
        },
        lineMovesSan: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "dxc4", "a4", "Bf5", "e3", "e6", "Bxc4", "Bb4", "O-O", "O-O"],
        masterStats: { whitePct: 37, drawPct: 40, blackPct: 23 },
      },
      {
        id: "qg_line_4",
        eco: "D08",
        name: {
          en: "Albin Countergambit",
          fr: "Contre-gambit Albin",
          ar: "غامبت ألبين المضاد",
        },
        lineMovesSan: ["d4", "d5", "c4", "e5", "dxe5", "d4", "Nf3", "Nc6", "a3", "Nge7", "Nbd2", "Ng6", "Nb3", "Ngxe5", "Nxe5", "Nxe5"],
        masterStats: { whitePct: 47, drawPct: 26, blackPct: 27 },
      },
      {
        id: "qg_line_5",
        eco: "D53",
        name: {
          en: "QGD Tartakower / Lasker",
          fr: "GD Tartakower / Lasker",
          ar: "غامبت الوزير المرفوض — تارتاكاور",
        },
        lineMovesSan: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Nf3", "Be7", "Bg5", "O-O", "e3", "h6", "Bh4", "b6", "Rc1", "Bb7", "cxd5", "Nxd5"],
        masterStats: { whitePct: 36, drawPct: 42, blackPct: 22 },
      },
    ],
  },
  {
    id: "caro_kann",
    eco: "B10",
    playerColor: "b",
    title: {
      en: "Caro-Kann Defense",
      fr: "Défense Caro-Kann",
      ar: "دفاع كارو-كان",
    },
    subtitle: {
      en: "Rock-solid structure with active light-squared bishop via 1. e4 c6",
      fr: "Structure solide et fou de cases blanches actif dès 1. e4 c6",
      ar: "صلابة هيكلية عالية مع حرية الفيل الأبيض بـ 1. e4 c6",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Build the c6-d5 Chain",
        fr: "Débutant, Section 1 — La chaîne c6-d5",
        ar: "مبتدئ، القسم 1 — بناء سلسلة c6-d5",
      },
      amateur: {
        en: "Amateur, Section 1 — Escape with ...Bf5",
        fr: "Amateur, Section 1 — Libérer le fou en f5",
        ar: "هاوٍ، القسم 1 — إخراج الفيل إلى f5",
      },
      club: {
        en: "Club, Section 1 — Karpov & Exchange Lines",
        fr: "Club, Section 1 — Variantes Karpov et d'Échange",
        ar: "متقدم، القسم 1 — تفريع كاربوف والتبديل",
      },
      master: {
        en: "Master, Section 1 — Fantasy & Two Knights Counter",
        fr: "Maître, Section 1 — Contre Fantasy et Deux Cavaliers",
        ar: "أستاذ، القسم 1 — الفانتازيا والحصانين",
      },
    },
    nodes: [
      {
        id: "ck_b1",
        tier: "beginner",
        eco: "B10",
        title: {
          en: "Prepare the d5 Strike",
          fr: "Préparer la poussée d5",
          ar: "تهيئة ضربة d5",
        },
        subtitle: {
          en: "Back up ...d5 without blocking the c8 bishop",
          fr: "Soutenir ...d5 sans enfermer le fou c8",
          ar: "دعم ...d5 دون حبس فيل c8",
        },
        setupMovesSan: ["e4"],
        steps: [
          {
            expectedSan: "c6",
            opponentReplySan: "d4",
            explanation: {
              en: "1...c6 prepares 2...d5 so Black can recapture with a pawn and keep the light-squared bishop free.",
              fr: "1...c6 prépare 2...d5 en laissant le fou c8 libre de sortir.",
              ar: "النقلة 1...c6 تحضّر لدفعة ...d5 مع إبقاء مسار فيل c8 مفتوحًا.",
            },
          },
          {
            expectedSan: "d5",
            explanation: {
              en: "2...d5 immediately challenges White's e4 pawn in the center.",
              fr: "2...d5 conteste immédiatement le pion e4 au centre.",
              ar: "النقلة 2...d5 تتحدى بيدق e4 في قلب الرقعة.",
            },
          },
        ],
      },
      {
        id: "ck_b2",
        tier: "beginner",
        eco: "B18",
        title: {
          en: "Classical Bishop Escape",
          fr: "Sortie classique du fou",
          ar: "خروج الفيل الكلاسيكي",
        },
        subtitle: {
          en: "Develop ...Bf5 before playing ...e6",
          fr: "Développer ...Ff5 avant ...e6",
          ar: "تطوير الفيل إلى f5 قبل إغلاق السلسلة",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "Nc3"],
        steps: [
          {
            expectedSan: "dxe4",
            opponentReplySan: "Nxe4",
            explanation: {
              en: "3...dxe4 relieves the central tension cleanly.",
              fr: "3...dxe4 résout la tension centrale proprement.",
              ar: "الأخذ 3...dxe4 يخفف الضغط المركزي بنظافة.",
            },
          },
          {
            expectedSan: "Bf5",
            explanation: {
              en: "4...Bf5 attacks the e4 knight and places the bishop outside the pawn chain!",
              fr: "4...Ff5 attaque le cavalier e4 et place le fou hors de la chaîne de pions.",
              ar: "النقلة 4...Bf5 تطرد الحصان وتخرج بالفيل خارج سلسلة البيادق!",
            },
          },
        ],
      },
      {
        id: "ck_a1",
        tier: "amateur",
        eco: "B12",
        title: {
          en: "Advance Variation Setup",
          fr: "Contre la variante d'Avance",
          ar: "مواجهة تفريع التقدم (3. e5)",
        },
        subtitle: {
          en: "Get the bishop out before closing e6",
          fr: "Sortir le fou avant de jouer ...e6",
          ar: "إخراج الفيل قبل ...e6",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "e5"],
        steps: [
          {
            expectedSan: "Bf5",
            opponentReplySan: "Nf3",
            explanation: {
              en: "3...Bf5 solves the #1 problem of the French Defense by activating the light-squared bishop.",
              fr: "3...Ff5 résout le problème classique de la Française en activant le fou c8.",
              ar: "النقلة 3...Bf5 تمنح الأسود ميزة كارو-كان الكبرى بنشاط الفيل الأبيض.",
            },
          },
          {
            expectedSan: "e6",
            explanation: {
              en: "4...e6 locks in a rock-solid pawn chain while preparing ...c5.",
              fr: "4...e6 consolide la chaîne avant de contre-attaquer par ...c5.",
              ar: "النقلة 4...e6 تحكم السلسلة وتمهد للهجوم المضاد بـ ...c5.",
            },
          },
        ],
      },
      {
        id: "ck_a2",
        tier: "amateur",
        eco: "B12",
        title: {
          en: "Undermine d4 with ...c5",
          fr: "Saper d4 par ...c5",
          ar: "تقويض d4 بـ ...c5",
        },
        subtitle: {
          en: "Attack the base of White's pawn chain",
          fr: "Attaquer la base de la chaîne blanche",
          ar: "ضرب قاعدة سلسلة الأبيض",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "e5", "Bf5", "Nf3", "e6", "Be2"],
        steps: [
          {
            expectedSan: "c5",
            opponentReplySan: "Be3",
            explanation: {
              en: "5...c5 puts immediate pressure on White's d4 pawn.",
              fr: "5...c5 met immédiatement la pression sur le pion d4.",
              ar: "النقلة 5...c5 تضغط فورًا على بيدق d4 المركزي.",
            },
          },
          {
            expectedSan: "Qb6",
            explanation: {
              en: "6...Qb6 targets both b2 and d4 simultaneously.",
              fr: "6...Db6 vise simultanément les pions b2 et d4.",
              ar: "النقلة 6...Qb6 تضغط على b2 وd4 في آنٍ واحد.",
            },
          },
        ],
      },
      {
        id: "ck_c1",
        tier: "club",
        eco: "B17",
        title: {
          en: "The Karpov Knight Route",
          fr: "La manœuvre Karpov",
          ar: "مناورة كاربوف المرنة",
        },
        subtitle: {
          en: "Prepare ...Ngf6 without doubled f-pawns",
          fr: "Préparer ...Cgf6 sans doubler les pions f",
          ar: "تحضير ...Ngf6 دون تضعيف جناح الملك",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4"],
        steps: [
          {
            expectedSan: "Nd7",
            opponentReplySan: "Ng5",
            explanation: {
              en: "4...Nd7 covers f6 so Black can meet Nxf6+ cleanly with ...Nxf6.",
              fr: "4...Cd7 protège f6 pour reprendre du cavalier après Cxf6+.",
              ar: "النقلة 4...Nd7 تحمي f6 لتبادل مرن دون إضعاف هيكل البيادق.",
            },
          },
          {
            expectedSan: "Ngf6",
            explanation: {
              en: "5...Ngf6 challenges White's active e4/g5 knights safely.",
              fr: "5...Cgf6 développe le second cavalier et contrôle le centre.",
              ar: "النقلة 5...Ngf6 تكمل نشر الحصانين وتطرد ضغط الأبيض.",
            },
          },
        ],
      },
      {
        id: "ck_c2",
        tier: "club",
        eco: "B13",
        title: {
          en: "Exchange Variation Counterplay",
          fr: "Contre-jeu dans l'Échange",
          ar: "اللعب المضاد في تفريع التبديل",
        },
        subtitle: {
          en: "Develop harmoniously after 3. exd5",
          fr: "Se développer harmonieusement après 3. exd5",
          ar: "الانتشار المتناغم بعد 3. exd5",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "exd5"],
        steps: [
          {
            expectedSan: "cxd5",
            opponentReplySan: "Bd3",
            explanation: {
              en: "3...cxd5 opens the c-file and keeps White's bishop targets under watch.",
              fr: "3...cxd5 ouvre la colonne c pour le contre-jeu noir.",
              ar: "الأخذ 3...cxd5 يفتح عمود c لهجمات الأسود المستقبلية.",
            },
          },
          {
            expectedSan: "Nc6",
            explanation: {
              en: "4...Nc6 attacks d4 right away and prepares ...Nf6 and ...Bg4.",
              fr: "4...Cc6 met la pression sur d4 et prépare ...Fg4.",
              ar: "النقلة 4...Nc6 تضغط فورًا على d4 وتمهد لـ ...Bg4.",
            },
          },
        ],
      },
      {
        id: "ck_m1",
        tier: "master",
        eco: "B12",
        title: {
          en: "Counter the Fantasy (3. f3)",
          fr: "Contrer la variante Fantaisie",
          ar: "مواجهة تفريع الفانتازيا (3. f3)",
        },
        subtitle: {
          en: "Exploit White's weakened dark-square diagonals",
          fr: "Exploiter les diagonales affaiblies des Blancs",
          ar: "استغلال الأوتار الضعيفة حول ملك الأبيض",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "f3"],
        steps: [
          {
            expectedSan: "e6",
            opponentReplySan: "Nc3",
            explanation: {
              en: "3...e6 keeps a flexible center and prepares ...Bb4 or ...c5.",
              fr: "3...e6 maintient un centre souple et prépare ...Fb4 ou ...c5.",
              ar: "النقلة 3...e6 تحفظ مرونة الوسط وتمهد لـ ...Bb4 أو ...c5.",
            },
          },
          {
            expectedSan: "Bb4",
            explanation: {
              en: "4...Bb4 pins the c3 knight and presses on the weakened e1-a5 diagonal.",
              fr: "4...Fb4 cloue le cavalier et exploite la diagonale affaiblie.",
              ar: "النقلة 4...Bb4 تربط الحصان وتستغل ضعف القطر بعد f3.",
            },
          },
        ],
      },
      {
        id: "ck_m2",
        tier: "master",
        eco: "B11",
        title: {
          en: "Two Knights Pin",
          fr: "Clouage contre les Deux Cavaliers",
          ar: "ربط الفيل ضد الحصانين",
        },
        subtitle: {
          en: "Fight for light squares with 3...Bg4",
          fr: "Lutter pour les cases blanches avec 3...Fg4",
          ar: "القتال على المربعات البيضاء بـ 3...Bg4",
        },
        setupMovesSan: ["e4", "c6", "Nc3", "d5", "Nf3"],
        steps: [
          {
            expectedSan: "Bg4",
            opponentReplySan: "h3",
            explanation: {
              en: "3...Bg4 puts immediate pressure on f3 before playing ...e6.",
              fr: "3...Fg4 met la pression sur f3 avant de jouer ...e6.",
              ar: "النقلة 3...Bg4 تضغط فورًا على الحصان قبل إغلاق ...e6.",
            },
          },
          {
            expectedSan: "Bxf3",
            explanation: {
              en: "4...Bxf3 trades the bishop for a key central defender before locking in light-square pawns with ...e6.",
              fr: "4...Fxf3 échange le fou contre un défenseur clé avant ...e6.",
              ar: "النقلة 4...Bxf3 تلتقط المدافع الرئيسي قبل تثبيت السلسلة بـ ...e6.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "ck_trap_1",
        eco: "B17",
        title: {
          en: "Smothered Mate in 6 Moves!",
          fr: "Mat étouffé en 6 coups !",
          ar: "احذر المات المخنوق في 6 نقلات!",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Nd7", "Qe2"],
        blunderSan: "Ngf6",
        bestSan: "e6",
        explanation: {
          en: "5...Ngf6?? loses immediately to 6. Nd6#! Always guard d6 with 5...e6 or 5...Ndf6 when White plays Qe2!",
          fr: "5...Cgf6?? perd immédiatement sur 6. Cd6#! Défendez d6 avec 5...e6 ou 5...Cdf6 !",
          ar: "النقلة 5...Ngf6?? تخسر فورًا بمات مخنوق 6. Nd6#! احمِ مربع d6 بـ 5...e6 أو 5...Ndf6!",
        },
      },
      {
        id: "ck_trap_2",
        eco: "B12",
        title: {
          en: "Tal Variation Bishop Trap",
          fr: "Piège du fou dans la variante Tal",
          ar: "فخ حبس الفيل في تفريع تال",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "e5", "Bf5", "h4"],
        blunderSan: "e6",
        bestSan: "h5",
        explanation: {
          en: "After 4. h4, 4...e6?? lets White trap your bishop with 5. g4 Be4 6. f3! Create an escape square with 4...h5.",
          fr: "Après 4. h4, 4...e6?? laisse les Blancs enfermer le fou par 5. g4 Fe4 6. f3 ! Jouez 4...h5.",
          ar: "بعد 4. h4، النقلة 4...e6?? تحبس الفيل عبر 5. g4 و6. f3! افتح منفذًا بـ 4...h5.",
        },
      },
      {
        id: "ck_trap_3",
        eco: "B19",
        title: {
          en: "Classical 6. h4 Escape Square",
          fr: "Case de fuite après 6. h4",
          ar: "حماية الفيل في g6 بعد 6. h4",
        },
        setupMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5", "Ng3", "Bg6", "h4"],
        blunderSan: "e6",
        bestSan: "h6",
        explanation: {
          en: "6...e6?? gets your bishop trapped after 7. h5! Always make room with 6...h6 first.",
          fr: "6...e6?? perd le fou après 7. h5 ! Créez d'abord une case de repli avec 6...h6.",
          ar: "النقلة 6...e6?? تخسر الفيل بعد 7. h5! وفّر له مربع هروب أولًا بـ 6...h6.",
        },
      },
    ],
    lines: [
      {
        id: "ck_line_1",
        eco: "B18",
        name: {
          en: "Classical Variation",
          fr: "Variante Classique",
          ar: "التفريع الكلاسيكي",
        },
        lineMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5", "Ng3", "Bg6", "h4", "h6", "Nf3", "Nd7", "h5", "Bh7", "Bd3", "Bxd3"],
        masterStats: { whitePct: 35, drawPct: 39, blackPct: 26 },
      },
      {
        id: "ck_line_2",
        eco: "B12",
        name: {
          en: "Advance Variation",
          fr: "Variante d'Avance",
          ar: "تفريع التقدم",
        },
        lineMovesSan: ["e4", "c6", "d4", "d5", "e5", "Bf5", "Nf3", "e6", "Be2", "c5", "Be3", "cxd4", "Nxd4", "Ne7", "O-O", "Nbc6"],
        masterStats: { whitePct: 37, drawPct: 34, blackPct: 29 },
      },
      {
        id: "ck_line_3",
        eco: "B17",
        name: {
          en: "Karpov Variation",
          fr: "Variante Karpov",
          ar: "تفريع كاربوف",
        },
        lineMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Nd7", "Nf3", "Ngf6", "Nxf6+", "Nxf6", "Bc4", "Bf5", "O-O", "e6"],
        masterStats: { whitePct: 34, drawPct: 41, blackPct: 25 },
      },
      {
        id: "ck_line_4",
        eco: "B13",
        name: {
          en: "Panov-Botvinnik Attack",
          fr: "Attaque Panov-Botvinnik",
          ar: "هجوم بانوف-بوتفنيك",
        },
        lineMovesSan: ["e4", "c6", "d4", "d5", "exd5", "cxd5", "c4", "Nf6", "Nc3", "Nc6", "Bg5", "e6", "Nf3", "Be7", "c5", "O-O"],
        masterStats: { whitePct: 38, drawPct: 36, blackPct: 26 },
      },
      {
        id: "ck_line_5",
        eco: "B15",
        name: {
          en: "Tartakower / Bronstein-Larsen",
          fr: "Tartakower / Bronstein-Larsen",
          ar: "تفريع تارتاكاور المرن",
        },
        lineMovesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Nf6", "Nxf6+", "exf6", "c3", "Bd6", "Bd3", "O-O", "Qc2", "Re8+", "Ne2", "h5"],
        masterStats: { whitePct: 37, drawPct: 36, blackPct: 27 },
      },
    ],
  },
];

export interface PersonalCourseOptions {
  weakestOpenings?: CoachOpeningStat[];
  limitWeakest?: number;
}

export function buildPersonalOpeningCourse(
  linkedGames: ExternalLinkedGame[],
  options?: PersonalCourseOptions
): OpeningCourseDefinition {
  const allSummaries = summarizeOpeningProfileFromGames(linkedGames);
  let summaries = allSummaries;

  if (options?.weakestOpenings && options.weakestOpenings.length > 0) {
    const topWeak = options.weakestOpenings.slice(
      0,
      Math.max(1, options.limitWeakest ?? 3)
    );
    const matched: typeof allSummaries = [];
    const seen = new Set<string>();

    for (const weak of topWeak) {
      const weakEco = weak.eco.trim().toLowerCase();
      const weakName = weak.openingName.trim().toLowerCase();
      const exactMatch = allSummaries.find((s) => {
        const key = `${s.eco}:${s.sampleGame.userColor}:${s.openingName}`;
        if (seen.has(key)) return false;
        const ecoMatches =
          weakEco.length > 0 && s.eco.trim().toLowerCase() === weakEco;
        const nameMatches =
          weakName.length > 0 &&
          s.openingName.trim().toLowerCase().includes(weakName);
        return (
          (ecoMatches && s.sampleGame.userColor === weak.color) ||
          ecoMatches ||
          nameMatches
        );
      });
      if (exactMatch) {
        const key = `${exactMatch.eco}:${exactMatch.sampleGame.userColor}:${exactMatch.openingName}`;
        seen.add(key);
        matched.push(exactMatch);
      }
    }

    if (matched.length > 0) {
      summaries = matched;
    }
  }

  const nodes: OpeningCourseNode[] = [];
  const criticalTraps: OpeningCriticalTrap[] = [];
  const lines: OpeningCourseLine[] = [];

  for (let i = 0; i < summaries.length; i++) {
    const s = summaries[i];
    try {
      const parsed = parsePgnGame(s.sampleGame.pgn, "en");
      const allSans = parsed.moves.map((m) => m.san);
      if (allSans.length < 4) continue;

      const userColor = s.sampleGame.userColor;
      const drillIndex = Math.min(
        allSans.length - 1,
        userColor === "w" ? 4 : 5
      );
      const validDrillIndex =
        (drillIndex % 2 === 0 && userColor === "w") ||
        (drillIndex % 2 === 1 && userColor === "b")
          ? drillIndex
          : Math.max(0, drillIndex - 1);

      const expectedSan = allSans[validDrillIndex];
      const setupMovesSan = allSans.slice(0, validDrillIndex);
      const opponentReplySan = allSans[validDrillIndex + 1];
      const tier: CourseTierId =
        i < 2 ? "beginner" : i < 4 ? "amateur" : i < 6 ? "club" : "master";

      nodes.push({
        id: `my_${i}_${s.eco.replace(/[^a-zA-Z0-9]/g, "")}`,
        tier,
        eco: s.eco,
        title: {
          en: s.openingName,
          fr: s.openingName,
          ar: s.openingName,
        },
        subtitle: {
          en: `${s.gamesCount} games · ${s.winRatePct}% win rate`,
          fr: `${s.gamesCount} parties · ${s.winRatePct}% victoires`,
          ar: `${s.gamesCount} مباراة · نسبة الفوز ${s.winRatePct}%`,
        },
        setupMovesSan,
        steps: [
          {
            expectedSan,
            opponentReplySan,
            explanation: {
              en: `From your game vs ${
                userColor === "w"
                  ? s.sampleGame.blackName
                  : s.sampleGame.whiteName
              } (${s.openingName}). Practice recalling this key repertoire move.`,
              fr: `Issu de votre partie contre ${
                userColor === "w"
                  ? s.sampleGame.blackName
                  : s.sampleGame.whiteName
              } (${s.openingName}).`,
              ar: `من مباراتك ضد ${
                userColor === "w"
                  ? s.sampleGame.blackName
                  : s.sampleGame.whiteName
              } (${s.openingName}). تدرّب على تذكّر هذه النقلة المحورية.`,
            },
          },
        ],
      });

      const lineSans = allSans.slice(0, Math.min(10, allSans.length));
      const total = Math.max(1, s.gamesCount);
      lines.push({
        id: `my_line_${i}`,
        eco: s.eco,
        name: {
          en: s.openingName,
          fr: s.openingName,
          ar: s.openingName,
        },
        lineMovesSan: lineSans,
        masterStats: {
          whitePct: Math.round((s.wins / total) * 100),
          drawPct: Math.round((s.draws / total) * 100),
          blackPct: Math.round((s.losses / total) * 100),
        },
      });
    } catch {
      // skip invalid PGN sample
    }
  }

  return {
    id: "from_my_games",
    eco: summaries[0]?.eco || "MY",
    playerColor: summaries[0]?.sampleGame.userColor ?? "w",
    isDynamicPersonal: true,
    title: {
      en: "From My Games",
      fr: "Depuis mes parties",
      ar: "من مبارياتي",
    },
    subtitle: {
      en: "Adaptive opening drills built directly from your linked Lichess & Chess.com games",
      fr: "Exercices d'ouverture générés à partir de vos parties Lichess & Chess.com",
      ar: "تدريبات افتتاحية مستخرجة مباشرة من مبارياتك المرتبطة في Lichess وChess.com",
    },
    tierBanners: {
      beginner: {
        en: "Personal Repertoire — Most Played Lines",
        fr: "Répertoire personnel — Lignes les plus jouées",
        ar: "مجموعتك الشخصية — الافتتاحات الأكثر لعبًا",
      },
      amateur: {
        en: "Personal Repertoire — Key Moments",
        fr: "Répertoire personnel — Moments clés",
        ar: "مجموعتك الشخصية — المواقف المحورية",
      },
      club: {
        en: "Personal Repertoire — Secondary Setups",
        fr: "Répertoire personnel — Variantes secondaires",
        ar: "مجموعتك الشخصية — التفريعات الثانوية",
      },
      master: {
        en: "Personal Repertoire — Deep Precision",
        fr: "Répertoire personnel — Précision avancée",
        ar: "مجموعتك الشخصية — الدقة المتقدمة",
      },
    },
    nodes,
    criticalTraps,
    lines,
  };
}

export function replayOpeningMovesToFen(
  movesSan: string[],
  setupFen?: string
): string {
  const chess = setupFen ? new Chess(setupFen) : new Chess();
  for (const san of movesSan) {
    chess.move(san);
  }
  return chess.fen();
}

const LEARNING_STORAGE_KEY = "mirqab_learning_progress_v1";

export function getTodayDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createEmptyCourseProgress(
  courseId: string
): LearningCourseProgress {
  return {
    courseId,
    streak: 0,
    lastPracticedDate: "",
    xp: 0,
    completedNodes: [],
    nodeStats: {},
    updatedAt: new Date().toISOString(),
  };
}

export function computeLearningMasteryUpdate(
  current: LearningCourseProgress,
  nodeId: string,
  cleanSolve: boolean,
  now = new Date()
): LearningCourseProgress {
  const today = getTodayDateKey(now);
  const yesterday = getTodayDateKey(
    new Date(now.getTime() - 24 * 60 * 60 * 1000)
  );

  let nextStreak = current.streak || 0;
  if (current.lastPracticedDate === today) {
    nextStreak = Math.max(1, nextStreak);
  } else if (current.lastPracticedDate === yesterday) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  const prevStat: LearningNodeStat = current.nodeStats[nodeId] ?? {
    attempts: 0,
    successes: 0,
    mastery: 0,
    nextReviewAt: now.toISOString(),
  };

  const attempts = prevStat.attempts + 1;
  const successes = cleanSolve ? prevStat.successes + 1 : prevStat.successes;
  const nextMastery = cleanSolve
    ? Math.min(100, Math.max(35, prevStat.mastery + 35))
    : Math.max(10, prevStat.mastery - 10);

  const daysAhead = cleanSolve ? (nextMastery >= 90 ? 7 : 3) : 1;
  const nextReviewAt = new Date(
    now.getTime() + daysAhead * 24 * 60 * 60 * 1000
  ).toISOString();

  const nextCompleted =
    cleanSolve && !current.completedNodes.includes(nodeId)
      ? [...current.completedNodes, nodeId].slice(0, 200)
      : current.completedNodes;

  const nextNodeStats: Record<string, LearningNodeStat> = {
    ...current.nodeStats,
    [nodeId]: {
      attempts,
      successes,
      mastery: nextMastery,
      nextReviewAt,
    },
  };

  return {
    courseId: current.courseId,
    streak: nextStreak,
    lastPracticedDate: today,
    xp: (current.xp || 0) + (cleanSolve ? 20 : 5),
    completedNodes: nextCompleted,
    nodeStats: nextNodeStats,
    updatedAt: now.toISOString(),
  };
}

export function loadAllLearningProgress(): Record<
  string,
  LearningCourseProgress
> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(LEARNING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LearningCourseProgress>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAllLearningProgress(
  map: Record<string, LearningCourseProgress>
): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function isLearningNodeDue(
  stat: LearningNodeStat | undefined,
  now = new Date()
): boolean {
  if (!stat || stat.attempts <= 0) return false;
  if (!stat.nextReviewAt) return true;
  const dueMs = Date.parse(stat.nextReviewAt);
  if (!Number.isFinite(dueMs)) return true;
  return dueMs <= now.getTime();
}

export interface DueCourseItem {
  courseId: string;
  node: OpeningCourseNode;
  mastery: number;
  nextReviewAt: string;
}

export function getDueItemsAcrossCourses(
  courses: OpeningCourseDefinition[],
  progressMap: Record<string, LearningCourseProgress>,
  now = new Date()
): DueCourseItem[] {
  const items: DueCourseItem[] = [];
  for (const course of courses) {
    const progress = progressMap[course.id];
    if (!progress) continue;
    for (const node of course.nodes) {
      const stat = progress.nodeStats?.[node.id];
      if (isLearningNodeDue(stat, now)) {
        items.push({
          courseId: course.id,
          node,
          mastery: stat?.mastery ?? 0,
          nextReviewAt: stat?.nextReviewAt ?? "",
        });
      }
    }
  }
  items.sort((a, b) => {
    if (a.mastery !== b.mastery) return a.mastery - b.mastery;
    return a.nextReviewAt.localeCompare(b.nextReviewAt);
  });
  return items;
}

export interface DrillRefutationResult {
  arrow: { from: string; to: string; color: "red" } | null;
  whyFails: string;
}

const REFUTATION_PIECE_VALUE: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 10000,
};

export function computeOpeningDrillRefutation(params: {
  fenBeforeWrong: string;
  playedSan: string;
  expectedSan: string;
  blunderSan?: string;
  opponentPunishmentSan?: string;
  explanation?: string;
  language: AppLanguage;
}): DrillRefutationResult {
  const {
    fenBeforeWrong,
    playedSan,
    expectedSan,
    opponentPunishmentSan,
    language,
  } = params;

  const fallbackNote =
    language === "ar"
      ? `النقلة ${playedSan} تفقد الدقة المطلوبة؛ جرب ${expectedSan}.`
      : language === "fr"
        ? `${playedSan} perd l'initiative — cherchez plutôt ${expectedSan}.`
        : `${playedSan} gives up the initiative — look for ${expectedSan}.`;

  try {
    const afterWrong = new Chess(fenBeforeWrong);
    const playedMove = afterWrong.move(playedSan);
    if (!playedMove) {
      return { arrow: null, whyFails: fallbackNote };
    }

    const legalReplies = afterWrong.moves({ verbose: true });
    if (legalReplies.length === 0) {
      return { arrow: null, whyFails: fallbackNote };
    }

    let bestReply = legalReplies[0];
    let bestScore = -Infinity;

    for (const reply of legalReplies) {
      let score = 0;
      if (opponentPunishmentSan && reply.san === opponentPunishmentSan) {
        score += 5000;
      }
      if (reply.san.includes("#")) {
        score += 10000;
      } else if (reply.san.includes("+")) {
        score += 160;
        // 1-ply follow-up check: if every legal evasion still allows a safe capture/check or rook fork
        try {
          const afterCheck = new Chess(afterWrong.fen());
          afterCheck.move(reply);
          const evasions = afterCheck.moves({ verbose: true });
          if (evasions.length > 0 && evasions.length <= 8) {
            let minPunishment = Infinity;
            for (const ev of evasions.slice(0, 6)) {
              const afterEv = new Chess(afterCheck.fen());
              afterEv.move(ev);
              let bestFollow = 0;
              for (const f of afterEv.moves({ verbose: true })) {
                let fg = 0;
                if (f.san.includes("#")) fg = 9000;
                else {
                  if (f.captured) fg += REFUTATION_PIECE_VALUE[f.captured] ?? 100;
                  if (f.san.includes("+")) fg += 120;
                }
                if (fg > bestFollow) bestFollow = fg;
              }
              if (bestFollow < minPunishment) minPunishment = bestFollow;
            }
            if (Number.isFinite(minPunishment) && minPunishment > 0) {
              score += minPunishment;
            }
          }
        } catch {
          // ignore follow-up error
        }
      }

      if (reply.captured) {
        const gain = REFUTATION_PIECE_VALUE[reply.captured] ?? 100;
        const ownVal = REFUTATION_PIECE_VALUE[reply.piece] ?? 300;
        const probe = new Chess(afterWrong.fen());
        probe.move(reply);
        const canRecapture = probe
          .moves({ verbose: true })
          .some((m) => m.to === reply.to && Boolean(m.captured));
        score += canRecapture ? gain - ownVal * 0.85 : gain + 80;
      }

      if (["d4", "e4", "d5", "e5", "c4", "c5", "f7", "f2", "g5", "b5", "h4"].includes(reply.to)) {
        score += 25;
      }
      if (reply.piece === "q" && !reply.captured && !reply.san.includes("+")) {
        score -= 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestReply = reply;
      }
    }

    const replySan = bestReply.san;
    let whyFails: string;

    if (replySan.includes("#")) {
      whyFails =
        language === "ar"
          ? `يسمح بكش مات فوري عبر ${replySan} — العب ${expectedSan}.`
          : language === "fr"
            ? `Permet un mat immédiat par ${replySan} — jouez ${expectedSan}.`
            : `Allows immediate checkmate with ${replySan} — play ${expectedSan}.`;
    } else if (bestReply.captured) {
      whyFails =
        language === "ar"
          ? `تخسر قطعة أو بيدقًا أمام ${replySan} بدلًا من ${expectedSan}.`
          : language === "fr"
            ? `Perd du matériel après ${replySan} au lieu de ${expectedSan}.`
            : `Drops material to ${replySan} instead of securing the line with ${expectedSan}.`;
    } else if (replySan.includes("+")) {
      whyFails =
        language === "ar"
          ? `يكشف ملكك أمام كش ${replySan}؛ النقلة الأدق هي ${expectedSan}.`
          : language === "fr"
            ? `Expose votre roi à l'échec ${replySan} — préférez ${expectedSan}.`
            : `Exposes your king to ${replySan}; ${expectedSan} keeps control.`;
    } else {
      whyFails =
        language === "ar"
          ? `يمنح الخصم نشاطًا قويًا عبر ${replySan}؛ جرب ${expectedSan}.`
          : language === "fr"
            ? `Laisse l'adversaire prendre l'initiative avec ${replySan} — jouez ${expectedSan}.`
            : `Lets the opponent seize space with ${replySan} — try ${expectedSan}.`;
    }

    return {
      arrow: { from: bestReply.from, to: bestReply.to, color: "red" },
      whyFails,
    };
  } catch {
    return { arrow: null, whyFails: fallbackNote };
  }
}

export function getCoursePreviewFen(course: OpeningCourseDefinition): string {
  if (course.previewFen) return course.previewFen;
  const moves =
    course.previewMovesSan && course.previewMovesSan.length > 0
      ? course.previewMovesSan
      : course.lines[0]?.lineMovesSan?.slice(0, 6) ??
        course.nodes[0]?.setupMovesSan ??
        [];
  const setupFen =
    course.lines[0]?.setupFen ?? course.nodes[0]?.setupFen ?? undefined;
  try {
    return replayOpeningMovesToFen(moves, setupFen);
  } catch {
    return new Chess().fen();
  }
}

const EVAL_PIECE_VALS: Record<string, number> = {
  p: 1,
  n: 3.1,
  b: 3.25,
  r: 5,
  q: 9,
  k: 0,
};

const CENTER_SQ = new Set(["d4", "e4", "d5", "e5"]);
const EXTENDED_CENTER_SQ = new Set([
  "c3",
  "d3",
  "e3",
  "f3",
  "c4",
  "f4",
  "c5",
  "f5",
  "c6",
  "d6",
  "e6",
  "f6",
]);

/**
 * Fast deterministic position evaluation in pawns from White's perspective
 * for instant feedback during opening & endgame drills.
 */
export function estimatePositionEvalPawns(fen: string): number {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      return chess.turn() === "w" ? -10 : 10;
    }
    if (chess.isDraw()) return 0;

    let score = 0;
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = grid[r][c];
        if (!p) continue;
        const sign = p.color === "w" ? 1 : -1;
        let val = EVAL_PIECE_VALS[p.type] ?? 0;

        // Subtle positional bonuses for pawns & minor pieces
        const rankFromOwn = p.color === "w" ? 7 - r : r;
        if (p.type === "p") {
          if (CENTER_SQ.has(p.square)) val += 0.28;
          else if (EXTENDED_CENTER_SQ.has(p.square)) val += 0.08;
          val += Math.max(0, rankFromOwn - 2) * 0.06;
        } else if (p.type === "n" || p.type === "b") {
          if (CENTER_SQ.has(p.square)) val += 0.3;
          else if (EXTENDED_CENTER_SQ.has(p.square)) val += 0.14;
          if (rankFromOwn === 0) val -= 0.12;
        } else if (p.type === "k") {
          if (p.square === "g1" || p.square === "c1" || p.square === "g8" || p.square === "c8") {
            val += 0.32;
          }
        }
        score += sign * val;
      }
    }

    // Mobility signal (small)
    const mobility = chess.moves().length;
    score += (chess.turn() === "w" ? 1 : -1) * Math.min(0.6, mobility * 0.012);

    return Math.round(score * 100) / 100;
  } catch {
    return 0;
  }
}

export function formatEvalPawns(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Math.abs(rounded) < 0.01) return "0.00";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}`;
}

// Daily Workout state (persisted locally)
const DAILY_WORKOUT_KEY = "mirqab_daily_workout_v1";
export const DAILY_WORKOUT_GOAL = 3;

export interface DailyWorkoutState {
  date: string;
  completedIds: string[];
  goal: number;
}

export function loadDailyWorkoutState(now = new Date()): DailyWorkoutState {
  const today = getTodayDateKey(now);
  const empty: DailyWorkoutState = {
    date: today,
    completedIds: [],
    goal: DAILY_WORKOUT_GOAL,
  };
  if (typeof localStorage === "undefined") return empty;
  try {
    const raw = localStorage.getItem(DAILY_WORKOUT_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyWorkoutState>;
    if (parsed.date !== today || !Array.isArray(parsed.completedIds)) {
      return empty;
    }
    return {
      date: today,
      completedIds: parsed.completedIds.slice(0, 50),
      goal: DAILY_WORKOUT_GOAL,
    };
  } catch {
    return empty;
  }
}

export function recordDailyWorkoutCompletion(
  drillId: string,
  now = new Date()
): DailyWorkoutState {
  const current = loadDailyWorkoutState(now);
  const completedIds = current.completedIds.includes(drillId)
    ? current.completedIds
    : [...current.completedIds, drillId].slice(0, 50);
  const next: DailyWorkoutState = {
    date: current.date,
    completedIds,
    goal: DAILY_WORKOUT_GOAL,
  };
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(DAILY_WORKOUT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function matchCourseToWeakestOpening(
  weakestOpening: CoachOpeningStat | undefined,
  courses: OpeningCourseDefinition[]
): OpeningCourseDefinition | null {
  if (!weakestOpening) return null;
  const eco = weakestOpening.eco.trim().toLowerCase();
  const name = weakestOpening.openingName.trim().toLowerCase();

  // Direct keyword/ECO match first
  const byNameOrEco = courses.find((c) => {
    if (c.isDynamicPersonal) return false;
    const titleEn = c.title.en.toLowerCase();
    const firstWord = titleEn.split(" ")[0];
    if (c.eco.toLowerCase() === eco && eco.length > 0) return true;
    if (name.includes(titleEn) || titleEn.includes(name)) return true;
    if (firstWord.length >= 5 && name.includes(firstWord)) return true;
    if (eco.startsWith("b2") || eco.startsWith("b3") || eco.startsWith("b9")) {
      return c.id === "sicilian_defense";
    }
    if (eco.startsWith("b1")) return c.id === "caro_kann";
    if (eco.startsWith("c0") || eco.startsWith("c1")) return c.id === "french_defense";
    if (eco.startsWith("c3")) return c.id === "kings_gambit";
    if (eco.startsWith("c46") || eco.startsWith("c47") || eco.startsWith("c48")) {
      return c.id === "three_knights";
    }
    if (eco.startsWith("c5")) return c.id === "italian_game";
    if (eco.startsWith("d02")) return c.id === "london_system";
    if (eco.startsWith("d0") || eco.startsWith("d3") || eco.startsWith("d4")) {
      return c.id === "queens_gambit";
    }
    return false;
  });

  return byNameOrEco ?? null;
}

export function getDailyWorkoutTarget(
  weakestOpenings: CoachOpeningStat[] | undefined,
  courses: OpeningCourseDefinition[],
  progressMap: Record<string, LearningCourseProgress>
): {
  course: OpeningCourseDefinition;
  node: OpeningCourseNode;
  isWeakestMatch: boolean;
} {
  const matched = matchCourseToWeakestOpening(weakestOpenings?.[0], courses);
  const chosenCourse = matched ?? courses[0];
  const progress = progressMap[chosenCourse.id];
  const doneSet = new Set(progress?.completedNodes ?? []);
  const nextNode =
    chosenCourse.nodes.find((n) => !doneSet.has(n.id)) ?? chosenCourse.nodes[0];
  return {
    course: chosenCourse,
    node: nextNode,
    isWeakestMatch: Boolean(matched),
  };
}


