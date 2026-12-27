import type {
  CoachMistakePatternKey,
  CoachPlayerProfile,
} from "@shared/chess";
import type {
  CourseTierId,
  EndgameGroupId,
  LocalizedCopy,
  OpeningCourseDefinition,
  OpeningCourseNode,
  OpeningDrillStep,
  SkillGroupId,
} from "./openingCourses";
import { SKILL_COURSE_DEEP_NODES } from "./skillCourseDeepNodes";

export interface SkillGroupMeta {
  id: SkillGroupId;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  accent: string;
}

export const SKILL_GROUPS: readonly SkillGroupMeta[] = [
  {
    id: "pawn_structures",
    title: {
      en: "Pawn Structures",
      fr: "Structures de pions",
      ar: "هياكل البيادق",
    },
    subtitle: {
      en: "Read the skeleton of every position before choosing a plan",
      fr: "Lire le squelette de chaque position avant d'agir",
      ar: "اقرأ هيكل البيادق لتكتشف خطتك الاستراتيجية الصحيحة",
    },
    accent: "#81B64C",
  },
  {
    id: "pieces_squares",
    title: {
      en: "Pieces & Squares",
      fr: "Pièces et cases",
      ar: "القطع والمربعات",
    },
    subtitle: {
      en: "Maximize bishops, outposts, open files, and 7th-rank invasions",
      fr: "Optimiser fous, avant-postes, colonnes ouvertes et 7e rangée",
      ar: "فعّل الفيلة ونقاط الارتكاز والأعمدة المفتوحة والصف السابع",
    },
    accent: "#60A5FA",
  },
  {
    id: "strategy_conversion",
    title: {
      en: "Strategy & Conversion",
      fr: "Stratégie et conversion",
      ar: "التخطيط الاستراتيجي",
    },
    subtitle: {
      en: "Stop counterplay, trade cleanly, and convert advantages calmly",
      fr: "Limiter le contre-jeu, échanger juste et convertir sereinement",
      ar: "امنع خطط الخصم وأتقن التبديلات وتحويل الأفضلية لفوز",
    },
    accent: "#F59E0B",
  },
  {
    id: "attack_defense",
    title: {
      en: "Attack & Defense",
      fr: "Attaque et défense",
      ar: "الهجوم والدفاع",
    },
    subtitle: {
      en: "Launch decisive races against uncastled or exposed kings",
      fr: "Lancer des attaques décisives contre les rois vulnérables",
      ar: "شنّ هجمات حاسمة ضد الملوك المكشوفة أو العالقة في الوسط",
    },
    accent: "#F87171",
  },
  {
    id: "fun_bonus",
    title: {
      en: "Fun Bonus Challenges",
      fr: "Défis bonus ludiques",
      ar: "تحديات ممتعة",
    },
    subtitle: {
      en: "Playful traps, bold queen decoys, and community chess lore",
      fr: "Pièges amusants, diversions de dame et défis viraux",
      ar: "مصائد طريفة وتضحيات جريئة مستوحاة من مجتمع الشطرنج",
    },
    accent: "#FBBF24",
  },
] as const;

function loc(en: string, fr: string, ar: string): LocalizedCopy {
  return { en, fr, ar };
}

function makeTierBanners(
  en: string,
  fr: string,
  ar: string
): Record<CourseTierId, LocalizedCopy> {
  return {
    start: loc(`Start — ${en}`, `Départ — ${fr}`, `البداية — ${ar}`),
    beginner: loc(`Section 1 — ${en}`, `Section 1 — ${fr}`, `القسم 1 — ${ar}`),
    amateur: loc(`Section 2 — ${en}`, `Section 2 — ${fr}`, `القسم 2 — ${ar}`),
    club: loc(`Section 3 — ${en}`, `Section 3 — ${fr}`, `القسم 3 — ${ar}`),
    master: loc(`Section 4 — ${en}`, `Section 4 — ${fr}`, `القسم 4 — ${ar}`),
  };
}

interface SkillNodeInput {
  id: string;
  tier?: CourseTierId;
  eco: string;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  setupFen: string;
  setupMovesSan?: string[];
  steps: OpeningDrillStep[];
  horusMetrics?: OpeningCourseNode["horusMetrics"];
}

function makeSkillCourse(cfg: {
  id: string;
  eco: string;
  skillGroup: SkillGroupId;
  playerColor: "w" | "b";
  previewFen: string;
  previewArrow?: { from: string; to: string };
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  isFunBonus?: boolean;
  recommendedForPatterns?: CoachMistakePatternKey[];
  recommendedForPhase?: "opening" | "middlegame" | "endgame";
  loreQuote?: LocalizedCopy;
  nodes: SkillNodeInput[];
}): OpeningCourseDefinition {
  const deepNodes = SKILL_COURSE_DEEP_NODES[cfg.id];
  const nodes: OpeningCourseNode[] =
    deepNodes && deepNodes.length > 0
      ? deepNodes
      : cfg.nodes.map((n, idx) => ({
          id: n.id,
          tier: n.tier ?? (idx === 0 ? "beginner" : idx === 1 ? "amateur" : "club"),
          eco: n.eco,
          title: n.title,
          subtitle: n.subtitle,
          setupFen: n.setupFen,
          setupMovesSan: n.setupMovesSan ?? [],
          steps: n.steps,
          horusMetrics: n.horusMetrics,
        }));

  const firstNode = nodes[0];
  const firstStep = firstNode?.steps[0];

  return {
    id: cfg.id,
    eco: cfg.eco,
    playerColor: cfg.playerColor,
    category: "skills",
    skillGroup: cfg.skillGroup,
    isFunBonus: cfg.isFunBonus,
    recommendedForPatterns: cfg.recommendedForPatterns,
    recommendedForPhase: cfg.recommendedForPhase,
    loreQuote: cfg.loreQuote,
    previewFen: cfg.previewFen,
    previewMovesSan: [],
    previewArrow: cfg.previewArrow,
    title: cfg.title,
    subtitle: cfg.subtitle,
    tierBanners: makeTierBanners(cfg.title.en, cfg.title.fr, cfg.title.ar),
    nodes,
    criticalTraps: firstNode && firstStep
      ? [
          {
            id: `${cfg.id}_trap_1`,
            eco: cfg.eco,
            title: firstNode.title,
            setupFen: firstNode.setupFen,
            setupMovesSan: [],
            blunderSan: firstStep.expectedSan,
            bestSan: firstStep.expectedSan,
            explanation: firstStep.explanation,
          },
        ]
      : [],
    lines: [],
  };
}

/**
 * 22 curated bite-sized positional, strategic & tactical skill courses
 * organized across 5 thematic groups — including the iconic Horus Gambit bonus track.
 * Every position & move sequence is strictly validated by chess.js in skillCourses.test.ts.
 */
export const SKILL_COURSES: OpeningCourseDefinition[] = [
  // =========================================================================
  // GROUP 1: PAWN STRUCTURES (6 Skills)
  // =========================================================================
  makeSkillCourse({
    id: "skill_minority_attack",
    eco: "S01",
    skillGroup: "pawn_structures",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/2pP4/1P2PN2/PB1NBPPP/R2Q1RK1 w - - 0 11",
    previewArrow: { from: "b2", to: "b4" },
    recommendedForPhase: "middlegame",
    title: loc("Minority Attack", "Attaque de minorité", "هجوم الأقلية"),
    subtitle: loc(
      "Advance fewer pawns (b4-b5) to shatter Black's queenside chain",
      "Avancer b4-b5 pour fragiliser la chaîne dame noire",
      "تقدّم ببيدق b4-b5 لتفكيك سلسلة بيادق جناح الوزير"
    ),
    nodes: [
      {
        id: "sk_ma_1",
        tier: "beginner",
        eco: "S01",
        title: loc("Spot the Minority Break", "Repérer la rupture b4-b5", "حدّد مربع كسر الأقلية"),
        subtitle: loc("Tap the square that prepares undermining c6", "Touchez la case clé", "اضغط على المربع الذي يضرب b7/c6"),
        setupFen: "2rq1rk1/pp3ppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/2RQ1RK1 w - - 0 12",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "b4",
            expectedSan: "b4",
            conceptLine: loc(
              "With 2 pawns vs 3 on the queenside, push the b-pawn to attack c6/b7.",
              "Avec 2 pions contre 3 à l'aile dame, préparez b4-b5.",
              "اضغط على المربعات الضعيفة b7/c6 عبر تجهيز دفع بيدق b إلى b4."
            ),
            conceptArrow: { from: "b2", to: "b4" },
            spotPrompt: loc(
              "Tap the square where White's b-pawn launches the minority attack",
              "Touchez la case d'avance du pion b",
              "اضغط على مربع انطلاق هجوم الأقلية بالبيدق b"
            ),
            explanation: loc(
              "b4 starts the classic Carlsbad minority attack toward b5.",
              "b4 lance l'attaque de minorité classique vers b5.",
              "النقلة b4 تبدأ هجوم الأقلية الكلاسيكي تمهيدًا لدفع b5 وتفكيك هيكل الخصم."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "b4",
            opponentReplySan: "a6",
            conceptLine: loc("Now execute b4 on the board!", "Jouez maintenant b4 !", "الآن نفّذ نقلة b4 على الرقعة!"),
            conceptArrow: { from: "b2", to: "b4" },
            explanation: loc(
              "Launching b4 prepares a3 + b5 to leave Black with a weak backward c-pawn.",
              "b4 prépare b5 pour créer un pion c faible.",
              "النقلة b4 تمهّد لدفع b5 وترك بيدق c ضعيفًا عند الأسود."
            ),
          },
        ],
      },
      {
        id: "sk_ma_2",
        tier: "amateur",
        eco: "S01",
        title: loc("Support b5 with Rook", "Soutenir b5 avec la tour", "ادعم b5 بالرخ"),
        subtitle: loc("Line up Rb1 behind the advancing b-pawn", "Aligner Tb1 derrière le pion b", "اصفّ الرخ خلف بيدق b قبل الاختراق"),
        setupFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/1P1P4/P1NBPN2/5PPP/R2Q1RK1 w - - 1 13",
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Rb1",
            conceptLine: loc(
              "Your pawn structure aims at the queenside—coordinate heavy pieces behind b4.",
              "Coordonnez la tour derrière le pion b avant b5.",
              "نسّق القطع الثقيلة خلف بيدق b لدعم اختراق b5."
            ),
            conceptArrow: { from: "a1", to: "b1" },
            planQuiz: {
              prompt: loc("Which plan best reinforces White's minority attack?", "Quel plan soutient le mieux l'attaque de minorité ?", "ما الخطة الأفضل لدعم هجوم الأقلية؟"),
              options: [
                { id: "a", label: loc("Shift the rook to b1 to back up b5", "Placer la tour en b1 pour soutenir b5", "نقل الرخ إلى b1 لدعم دفع b5"), isCorrect: true },
                { id: "b", label: loc("Push h4 recklessly on the kingside", "Pousser h4 au hasard à l'aile roi", "دفع h4 عشوائيًا في جناح الملك"), isCorrect: false },
                { id: "c", label: loc("Retreat the light bishop to f1", "Replier le fou en f1", "تراجع الفيل إلى f1"), isCorrect: false },
              ],
            },
            explanation: loc(
              "Rb1 prepares b5 with full rook backing.",
              "Tb1 prépare b5 avec le soutien complet de la tour.",
              "الرخ على b1 يدعم دفع b5 ويضمن الضغط على عمود b."
            ),
          },
        ],
      },
      {
        id: "sk_ma_3",
        tier: "club",
        eco: "S01",
        title: loc("Break Through with b5", "Percer avec b5", "اكسر السلسلة بـ b5"),
        subtitle: loc("Shatter c6 to create lasting pawn weaknesses", "Détruire la base c6", "حطّم بيدق c6 لتصنع ضعفًا دائمًا"),
        setupFen: "r2q1rk1/1p2bppp/p1n1pn2/3p4/1P1P4/P1NBPN2/5PPP/1R1Q1RK1 w - - 2 14",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "b5",
            opponentReplySan: "axb5",
            conceptLine: loc("Strike b5 right away to crack the queenside!", "Frappez avec b5 pour fissurer l'aile dame !", "اضرب الآن بـ b5 لفتح جناح الوزير وخلق أضعاف!"),
            conceptArrow: { from: "b4", to: "b5" },
            explanation: loc(
              "b5 trades off Black's pawn shield and leaves c6/b7 exposed.",
              "b5 ouvre la colonne b et fragilise les pions noirs.",
              "النقلة b5 تفكك البيادق وتترك أهدافًا سهلة لرخاخك."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Nxb5",
            conceptLine: loc("Recapture actively onto b5!", "Reprenez activement en b5 !", "استعد البيدق بنشاط نحو b5!"),
            explanation: loc(
              "Nxb5 centralizes the knight with pressure on a7 and d6.",
              "Cxb5 active le cavalier vers a7 et d6.",
              "الأخذ بالحصان يمنحه سيطرة ممتازة على a7 وd6."
            ),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_iqp",
    eco: "S02",
    skillGroup: "pawn_structures",
    playerColor: "w",
    previewFen: "r2q1rk1/pp3ppp/2n1pn2/8/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 12",
    previewArrow: { from: "d4", to: "d5" },
    recommendedForPhase: "middlegame",
    title: loc("Isolated Queen Pawn (IQP)", "Pion dame isolé (IQP)", "البيدق المعزول"),
    subtitle: loc(
      "Use open files and active pieces—or blockade it tightly",
      "Exploiter l'activité des pièces ou bloquer fermement le pion d",
      "استفد من النشاط والخطوط المفتوحة أو أحكم حصار البيدق المعزول"
    ),
    nodes: [
      {
        id: "sk_iqp_1",
        tier: "beginner",
        eco: "S02",
        title: loc("The d5 Liberation Break", "La rupture libératrice d5", "انطلاقة d5 التحررية"),
        subtitle: loc("Push d4-d5 to unleash both bishops", "Libérer les deux fous par d5", "ادفع d5 لإزالة الضعف وتفعيل القطع"),
        setupFen: "r2q1rk1/pp2bppp/2n1pn2/8/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 12",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "d5",
            opponentReplySan: "exd5",
            conceptLine: loc(
              "An isolated pawn dreams of advancing d4-d5 before the opponent blockades it.",
              "Un pion isolé rêve d'avancer en d5 avant d'être bloqué.",
              "البيدق المعزول يحلم بدفع d5 لتبسيط الموقف وفتح الأوتار."
            ),
            conceptArrow: { from: "d4", to: "d5" },
            explanation: loc(
              "d5 dissolves the IQP weakness and immediately opens diagonals!",
              "d5 dissout la faiblesse et ouvre les diagonales !",
              "التقدم d5 يحرر القطع ويزيل ضعف البيدق المعزول للأبد."
            ),
          },
        ],
      },
      {
        id: "sk_iqp_2",
        tier: "amateur",
        eco: "S02",
        title: loc("Spot the Ideal Blockade Square", "Repérer la case de blocus", "حدّد مربع حصار البيدق"),
        subtitle: loc("Know which square freezes an enemy IQP", "Bloquez juste devant le pion isolé", "اضغط على المربع الذي يشل حركة البيدق المعزول"),
        setupFen: "r2q1rk1/pp3ppp/2n1pn2/3p4/8/2N1PN2/PP2BPPP/R2Q1RK1 w - - 0 13",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d4",
            expectedSan: "Nd4",
            conceptLine: loc(
              "The golden rule vs an IQP: plant a knight directly in front of it!",
              "Règle d'or contre un IQP : placez un cavalier juste devant lui.",
              "القاعدة الذهبية ضد البيدق المعزول: ازرع حصانًا أمامه مباشرة!"
            ),
            conceptArrow: { from: "f3", to: "d4" },
            spotPrompt: loc(
              "Tap the classic blockade square directly in front of Black's d5 pawn",
              "Touchez la case de blocus devant le pion d5",
              "اضغط على مربع الحصار المثالي أمام بيدق d5 الأسود"
            ),
            explanation: loc(
              "d4 freezes Black's isolated pawn and restricts Black's pieces permanently.",
              "d4 immobilise le pion isolé d5.",
              "مربع d4 يجمد بيدق الأسود المعزول ويحوّله إلى هدف دائم."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Nd4",
            conceptLine: loc("Anchor the knight on d4!", "Ancrez le cavalier en d4 !", "ثبّت الحصان في مربع d4!"),
            explanation: loc(
              "A blockading knight on d4 dominates both wings and kills counterplay.",
              "Un cavalier en d4 neutralise tout le contre-jeu adverse.",
              "الحصان المحاصر على d4 يسيطر على كامل الرقعة."
            ),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_hanging_pawns",
    eco: "S03",
    skillGroup: "pawn_structures",
    playerColor: "w",
    previewFen: "r2q1rk1/pp3ppp/4pn2/2pp4/8/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 13",
    previewArrow: { from: "c5", to: "c4" },
    recommendedForPhase: "middlegame",
    title: loc("Hanging Pawns", "Pions pendants", "البيادق المعلقة"),
    subtitle: loc(
      "Control central pairs (c4/d4 or c5/d5) and provoke one to move",
      "Bloquer la paire c/d et forcer un pion à avancer",
      "حاصر زوج البيادق المعلقة وأجبر أحدهما على التقدم ليضعف الآخر"
    ),
    nodes: [
      {
        id: "sk_hp_1",
        tier: "beginner",
        eco: "S03",
        title: loc("Pressure the Hanging Duo", "Mettre la pression sur c5/d5", "اضغط على الزوج المعلق"),
        subtitle: loc("Attack c5/d5 with pieces so one pawn must weaken", "Forcer l'un des pions à bouger", "أجبر أحد البيدقين على الحركة لصنع مربع ضعيف"),
        setupFen: "2r2rk1/pp2bppp/4pn2/2pp4/8/2N1PN2/PP2BPPP/R1R3K1 w - - 0 15",
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "b3",
            conceptLine: loc(
              "Hanging pawns cannot defend each other with pawns—only pieces protect them.",
              "Les pions pendants sont forts en groupe mais faibles s'ils avancent.",
              "البيادق المعلقة لا تحميها بيادق مجاورة؛ إجبار أحدها على التقدم يصنع ثغرة."
            ),
            planQuiz: {
              prompt: loc("How should White fight Black's hanging c5/d5 pawns?", "Comment combattre les pions pendants c5/d5 ?", "كيف تحارب البيادق المعلقة c5 وd5؟"),
              options: [
                { id: "a", label: loc("Attack them with pieces and blockade the weak squares", "Les presser et bloquer les cases faibles", "الضغط عليها بالقطع وحصار المربعات الضعيفة"), isCorrect: true },
                { id: "b", label: loc("Allow Black to march ...d4-...e5 freely", "Laisser les Noirs pousser ...d4 librement", "ترك الأسود يدفع ...d4 بحرية تامة"), isCorrect: false },
              ],
            },
            explanation: loc(
              "Restraining hanging pawns turns them into static endgame targets.",
              "Immobiliser les pions pendants les rend très vulnérables.",
              "كبح البيادق المعلقة يحولها إلى أهداف ضعيفة يسهل اصطيادها."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "b3",
            conceptLine: loc("Prepare Rc2/Na4 to pile pressure onto c5.", "Préparez Na4/Tac1 sur c5.", "ثبّت جناح الوزير تمهيدًا للضغط على c5."),
            explanation: loc(
              "b3 denies ...c4 gains and prepares maneuvering against the hanging duo.",
              "b3 stabilise l'aile dame contre ...c4.",
              "النقلة b3 تمنع ...c4 المزعجة وتبقي البيادق تحت الحصار."
            ),
          },
        ],
      },
      {
        id: "sk_hp_2",
        tier: "amateur",
        eco: "S03",
        title: loc("Seize the c5 Hole", "Occuper la case c5", "احتلال ثغرة c5"),
        subtitle: loc("Target the square left behind after ...d4", "Profiter du trou après l'avance d'un pion", "استغل المربع الذي تخلّى عنه البيدق المتقدم"),
        setupFen: "2r2rk1/pp2bppp/4pn2/2p5/3p4/2N1PN2/PP2BPPP/R1R3K1 w - - 0 16",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "exd4",
            opponentReplySan: "cxd4",
            conceptLine: loc("Trade cleanly to isolate Black's remaining central pawn!", "Échangez pour isoler le pion adverse !", "تبادل لتعزل البيدق المتبقي في الوسط!"),
            conceptArrow: { from: "e3", to: "d4" },
            explanation: loc(
              "Opening the position isolates Black's d-pawn for easy capture.",
              "L'échange isole le pion d noir.",
              "الأخذ يعزل بيدق d الأسود تمامًا."
            ),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_pawn_breaks",
    eco: "S04",
    skillGroup: "pawn_structures",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9",
    previewArrow: { from: "c4", to: "c5" },
    recommendedForPhase: "middlegame",
    title: loc("Pawn Breaks", "Ruptures de pions", "اختراقات البيادق"),
    subtitle: loc(
      "Spot the exact lever (c4, f4, e4, ...c5) that opens winning files",
      "Trouver le levier exact pour ouvrir des colonnes décisives",
      "اعثر على البيدق الكاسر (c4، e4، f4) الذي يفتح الخطوط لقطعك"
    ),
    nodes: [
      {
        id: "sk_pb_1",
        tier: "beginner",
        eco: "S04",
        title: loc("Crack the Center with e4", "Ouvrir le centre avec e4", "اكسر الوسط بـ e4"),
        subtitle: loc("Every closed center eventually opens with a pawn lever", "Un levier ouvre les colonnes", "كل وسط مغلق يُفتح بضربة بيدق مدروسة"),
        setupFen: "r1bq1rk1/pp3pbp/2np1np1/2p1p3/2PP4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 8",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "dxe5",
            opponentReplySan: "dxe5",
            conceptLine: loc("Eliminate the tension cleanly to fight for the d5 outpost.", "Ouvrez le centre pour contrôler d5.", "حطّم التوتر الآن للسيطرة على مربع d5!"),
            conceptArrow: { from: "d4", to: "e5" },
            explanation: loc(
              "dxe5 opens the d-file for your queen and rooks.",
              "dxe5 ouvre la colonne d pour vos pièces lourdes.",
              "التكسير dxe5 يفتح عمود d لوزيرك ورخاخك."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qxd8",
            conceptLine: loc("Trade queens to dominate the endgame structure!", "Échangez les dames pour dominer d5.", "بدّل الوزراء للاستفراد بالسيطرة على d5!"),
            explanation: loc(
              "Simplifying hands White a permanent grip on d5.",
              "La simplification assure un contrôle durable sur d5.",
              "التبسيط يمنح الأبيض تفوقًا موضعيًا دائمًا."
            ),
          },
        ],
      },
      {
        id: "sk_pb_2",
        tier: "amateur",
        eco: "S04",
        title: loc("Classic f4 Kingside Lever", "Le levier f4 à l'aile roi", "كسر جناح الملك بـ f4"),
        subtitle: loc("Unleash your kingside rook on the f-file", "Ouvrir la colonne f pour la tour", "افتح عمود f لإطلاق الرخ نحو ملك الخصم"),
        setupFen: "r1bq1rk1/pp2bppp/2np1n2/4p3/2B1P3/2NP4/PPPN1PPP/R1BQ1RK1 w - - 0 8",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "f4",
            expectedSan: "f4",
            conceptLine: loc("Strike the base of Black's e5 stronghold with f4.", "Attaquez e5 avec f4.", "اضرب بيدق e5 وافتح عمود f عبر f4."),
            conceptArrow: { from: "f2", to: "f4" },
            spotPrompt: loc("Tap the pawn break square that attacks e5 and opens the f-file", "Touchez la case de rupture qui ouvre la colonne f", "اضغط على مربع الكسر الذي يهاجم e5 ويفتح عمود f"),
            explanation: loc("f4 opens the f-file directly for White's castled rook!", "f4 ouvre la colonne f pour la tour !", "النقلة f4 تفتح عمود f مباشرة أمام الرخ!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_pawn_chains",
    eco: "S05",
    skillGroup: "pawn_structures",
    playerColor: "b",
    previewFen: "r1bqkbnr/pp3ppp/2n1p3/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R b KQkq - 0 5",
    previewArrow: { from: "c5", to: "d4" },
    recommendedForPhase: "opening",
    title: loc("Pawn Chains", "Chaînes de pions", "سلاسل البيادق"),
    subtitle: loc(
      "Always attack the base of the opponent's pawn chain first",
      "Attaquez toujours la base de la chaîne adverse",
      "القاعدة الخالدة: هاجم قاعدة سلسلة الخصم دائمًا لا رأسها"
    ),
    nodes: [
      {
        id: "sk_pc_1",
        tier: "beginner",
        eco: "S05",
        title: loc("Attack the d4 Base", "Attaquer la base d4", "اضرب قاعدة d4"),
        subtitle: loc("Don't push aimlessly—strike the pawn supporting e5", "Sapez d4 pour faire tomber e5", "أسقط البيدق الداعم لينهار رأس السلسلة e5"),
        setupFen: "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "c5",
            opponentReplySan: "c3",
            conceptLine: loc(
              "White's chain is d4 -> e5. Attack its BASE (d4), not its tip (e5).",
              "Attaquez la base d4, pas la pointe e5.",
              "سلسلة الأبيض تبدأ من d4 نحو e5 — هاجم القاعدة d4 فورًا!"
            ),
            conceptArrow: { from: "c7", to: "c5" },
            explanation: loc("3...c5 is Nimzowitsch's textbook attack on the pawn chain base.", "3...c5 est l'attaque modèle contre la base d4.", "النقلة 3...c5 هي التطبيق المثالي لمهاجمة قاعدة السلسلة."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Nc6",
            conceptLine: loc("Pile another attacker onto d4!", "Ajoutez une pression sur d4 !", "زد الضغط على d4 بالحصان!"),
            explanation: loc("Nc6 brings immediate piece pressure behind ...c5.", "Cc6 accroît la pression sur d4.", "النقلة Nc6 تضاعف الضغط على قاعدة الأبيض."),
          },
        ],
      },
      {
        id: "sk_pc_2",
        tier: "amateur",
        eco: "S05",
        title: loc("Undermine the New Base", "Saper la nouvelle base e5", "قوّض رأس السلسلة بـ ...f6"),
        subtitle: loc("When d4 is locked, strike the e5 tip with ...f6", "Quand d4 tient, frappez e5 par ...f6", "عندما تصمد d4، اضرب e5 بنقلة ...f6"),
        setupFen: "r1bqkb1r/pp3ppp/2n1pn2/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R b KQkq - 0 5",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "f6",
            expectedSan: "Nfd7",
            conceptLine: loc("Preparing ...f6 undermines e5 when d4 is firmly overprotected.", "Préparez ...f6 pour saper e5.", "تحضير ...f6 يفكك رأس السلسلة e5."),
            conceptArrow: { from: "f7", to: "f6" },
            spotPrompt: loc("Tap the square that challenges White's e5 pawn directly", "Touchez la case qui attaque e5", "اضغط على المربع الذي سيضرب بيدق e5 لاحقًا"),
            explanation: loc("The ...f6 break tears down White's entire central wedge!", "La rupture ...f6 détruit le centre blanc !", "ضربة ...f6 تقوّض وتفكك وتد الأبيض المركزي!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_backward_pawn",
    eco: "S06",
    skillGroup: "pawn_structures",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/3p1n2/4p3/4P3/2N2N2/PP2BPPP/R2Q1RK1 w - - 0 11",
    previewArrow: { from: "c3", to: "d5" },
    recommendedForPhase: "middlegame",
    title: loc("Backward Pawn", "Pion arriéré", "البيدق المتأخر"),
    subtitle: loc(
      "Fix the enemy's lagging pawn and plant a knight on the hole in front",
      "Fixer le pion arriéré et occuper le trou devant lui",
      "ثبّت بيدق الخصم المتأخر واحتل المربع الضعيف أمامه بالحصان"
    ),
    nodes: [
      {
        id: "sk_bp_1",
        tier: "beginner",
        eco: "S06",
        title: loc("Invade the d5 Hole", "Occuper le trou d5", "احتل ثغرة d5"),
        subtitle: loc("Exploit Black's backward d6 pawn forever", "Exploiter le pion arriéré d6", "استثمر بيدق d6 المتأخر للأبد"),
        setupFen: "r2q1rk1/pp3ppp/3pbn2/4p3/4P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 11",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Bg5",
            opponentReplySan: "h6",
            conceptLine: loc("Eliminate the f6 knight guarding the d5 hole!", "Éliminez le défenseur de d5 !", "تخلص من الحصان المدافع عن مربع d5!"),
            conceptArrow: { from: "c1", to: "g5" },
            explanation: loc("Bg5 prepares Bxf6 to secure absolute control over d5.", "Fg5 prépare Fxf6 pour dominer d5.", "النقلة Bg5 تجهّز التخلص من مدافع d5."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxf6",
            conceptLine: loc("Trade off the defender of d5 now!", "Échangez le défenseur de d5 !", "بادل الفيل بالحصان لإخلاء مربع d5!"),
            explanation: loc("Now White's knight gets a monster outpost on d5!", "Votre cavalier domine maintenant d5 !", "الآن يقفز حصانك إلى d5 دون أي منافس!"),
          },
        ],
      },
    ],
  }),

  // =========================================================================
  // GROUP 2: PIECES & SQUARES (6 Skills)
  // =========================================================================
  makeSkillCourse({
    id: "skill_bishop_pair",
    eco: "S07",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "r2q1rk1/pp3ppp/2n1p3/3p4/3P4/2PB1N2/PP3PPP/R2Q1RK1 w - - 0 12",
    previewArrow: { from: "d3", to: "h7" },
    recommendedForPhase: "middlegame",
    title: loc("Bishop Pair", "Paire de fous", "امتياز الفيلين"),
    subtitle: loc(
      "Open the position so your two bishops slice across both wings",
      "Ouvrir le jeu pour maximiser les deux fous",
      "افتح الرقعة ليضرب فيلاك الجناحين معًا بقوة كاسحة"
    ),
    nodes: [
      {
        id: "sk_bp2_1",
        tier: "beginner",
        eco: "S07",
        title: loc("Keep Your Bishop Pair Alive", "Préserver la paire de fous", "حافظ على امتياز الفيلين"),
        subtitle: loc("Avoid needless trades when you own both bishops", "Évitez les échanges inutiles", "افتح خطوط الرقعة ولا تفرط في فيليك"),
        setupFen: "r2q1rk1/pp2nppp/4p3/3p4/3P4/2PB1N2/PP3PPP/R1BQ1RK1 w - - 0 12",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Re1",
            opponentReplySan: "Re8",
            conceptLine: loc("Activate the rook and keep both bishops aiming at both flanks.", "Activez la tour en gardant vos deux fous.", "فعّل الرخ مع إبقاء فيليك مسيطرين على الأوتار."),
            conceptArrow: { from: "f1", to: "e1" },
            explanation: loc("Centralized rooks amplify the long-range bishop pair.", "Les tours centrales décuplent la paire de fous.", "تنسيق الرخاخ يعظّم قوة الفيلين في الموقف المفتوح."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxh7+",
            conceptLine: loc("Now unleash the Greek Gift bishop sacrifice!", "Lancez le sacrifice grec Fxh7+ !", "الآن حانت لحظة تضحية الفيل الشهيرة على h7!"),
            explanation: loc("Bxh7+! rips open Black's king using your bishop pair!", "Fxh7+ ! ouvre le roi noir grâce aux deux fous !", "النقلة Bxh7+ تهدم دفاعات الملك بفضل هيمنة الفيلين!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_outposts",
    eco: "S08",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/2n1p3/3pN3/3P4/2N1P3/PP3PPP/R2Q1RK1 w - - 0 13",
    previewArrow: { from: "f3", to: "e5" },
    recommendedForPhase: "middlegame",
    title: loc("Outposts", "Avant-postes", "نقاط الارتكاز"),
    subtitle: loc(
      "Plant knights on squares no enemy pawn can ever kick them from",
      "Installer vos cavaliers sur des cases imprenables par les pions",
      "ازرع حصانك في مربع آمن لا يستطيع أي بيدق خصم طرده منه"
    ),
    nodes: [
      {
        id: "sk_out_1",
        tier: "beginner",
        eco: "S08",
        title: loc("Spot the Eternal Knight Outpost", "Trouver l'avant-poste éternel", "حدّد نقطة الارتكاز الذهبية"),
        subtitle: loc("Tap the square protected by d4 where no pawn can chase you", "Touchez la case intouchable", "اضغط على المربع المحمي الذي لا يصله أي بيدق أسود"),
        setupFen: "r2q1rk1/pp3ppp/2n1p3/3p4/3P4/2N1PN2/PP3PPP/R2Q1RK1 w - - 0 12",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "e5",
            expectedSan: "Ne5",
            conceptLine: loc("Black's d- and f-pawns cannot guard e5—an eternal knight home!", "Aucun pion noir ne peut chasser un cavalier en e5.", "لا بيدق أسود يستطيع طرد الحصان من مربع e5!"),
            conceptArrow: { from: "f3", to: "e5" },
            spotPrompt: loc("Tap the ideal knight outpost protected by White's d4 pawn", "Touchez l'avant-poste idéal du cavalier", "اضغط على نقطة الارتكاز المثالية لحصانك"),
            explanation: loc("e5 is protected by d4 and dominates Black's entire camp!", "e5 est protégé par d4 et domine l'échiquier !", "مربع e5 محمي بالبيدق d4 ويشل حركة الأسود تمامًا!"),
          },
          {
            challengeType: "play_move",
            expectedSan: "Ne5",
            conceptLine: loc("Leap your knight into the e5 outpost!", "Installez le cavalier en e5 !", "اقفز بالحصان نحو e5!"),
            explanation: loc("That monster knight acts like a permanent rook on the 5th rank.", "Ce cavalier vaut presque une tour en 5e rangée.", "هذا الحصان يعادل رخًا في الصف الخامس!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_good_bad_bishop",
    eco: "S09",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "8/2bk4/1p3p2/p3p3/P3P3/3B4/1P3PPP/6K1 w - - 0 28",
    previewArrow: { from: "d3", to: "c4" },
    recommendedForPatterns: ["endgame_conversion"],
    recommendedForPhase: "endgame",
    title: loc("Good vs Bad Bishop", "Bon et mauvais fou", "الفيل الجيد مقابل السيئ"),
    subtitle: loc(
      "Fix your pawns on the opposite color of your bishop to stay dominant",
      "Placer vos pions sur la couleur opposée à votre fou",
      "ضع بيادقك على لون مخالف للون فيلك لتحرّر أوتاره وتحبس فيل الخصم"
    ),
    nodes: [
      {
        id: "sk_gb_1",
        tier: "beginner",
        eco: "S09",
        title: loc("Trade the Wrong Minor Piece", "Garder le bon fou", "احتفظ بالفيل الجيد"),
        subtitle: loc("Avoid locking your own bishop behind fixed pawns", "Ne bloquez jamais votre propre fou", "تجنّب حبس فيلك خلف بيادقك الثابتة"),
        setupFen: "6k1/pp3pbp/3p2p1/2pPp3/2P1P3/3B1N2/PP3PPP/6K1 w - - 0 22",
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Bc2",
            conceptLine: loc(
              "White's central pawns sit on light squares (c4/e4/d5)—trade or reroute!",
              "Vos pions centraux occupent les cases blanches.",
              "بيادقك على المربعات الفاتحة — فكّر أي فيل أفضل وأكثر حرية!"
            ),
            planQuiz: {
              prompt: loc("Which rule defines a 'Good Bishop'?", "Qu'est-ce qu'un 'bon fou' ?", "ما القاعدة الذهبية لتمييز الفيل الجيد؟"),
              options: [
                { id: "a", label: loc("Most friendly pawns sit on the OPPOSITE color squares", "Ses propres pions sont sur l'autre couleur", "معظم بيادقك على لون مخالف للون فيلك"), isCorrect: true },
                { id: "b", label: loc("Most friendly pawns block the bishop's own diagonals", "Ses pions bloquent ses propres diagonales", "معظم بيادقك تغلق أوتار فيلك"), isCorrect: false },
              ],
            },
            explanation: loc("Pawns on the opposite color free your bishop to patrol open diagonals.", "Les pions de couleur opposée libèrent le fou.", "البيادق على اللون المخالف تمنح الفيل حرية كاملة للهجوم والدفاع."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Bc2",
            conceptLine: loc("Reroute the bishop to a4 to pressure the queenside!", "Redéployez le fou vers a4.", "أعد تموضع الفيل نحو a4 لتفعيل وتر جديد!"),
            explanation: loc("From c2-a4 the bishop finally escapes its own pawn chain.", "Via c2-a4, le fou retrouve de l'air.", "المناورة c2-a4 تحرّر الفيل من السلسلة المغلقة."),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_open_files",
    eco: "S10",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "2r2rk1/pp2bppp/4pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 12",
    previewArrow: { from: "a1", to: "c1" },
    recommendedForPhase: "middlegame",
    title: loc("Open Files", "Colonnes ouvertes", "الأعمدة المفتوحة"),
    subtitle: loc(
      "Seize open highways first, then double rooks to invade",
      "Occuper les colonnes ouvertes puis doubler les tours",
      "سيطر على الأعمدة المفتوحة أولًا ثم ضاعف رخاخك للاختراق"
    ),
    nodes: [
      {
        id: "sk_of_1",
        tier: "beginner",
        eco: "S10",
        title: loc("Claim the Open c-File", "Prendre la colonne c", "سيطر على عمود c المفتوح"),
        subtitle: loc("Rooks belong on open files without pawns", "Les tours dominent les colonnes ouvertes", "الرخاخ تعيش وتسيطر على الأعمدة الخالية من البيادق"),
        setupFen: "r2q1rk1/pp2bppp/4pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 12",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Rc1",
            opponentReplySan: "Rc8",
            conceptLine: loc("Take the open c-file immediately before Black grabs it!", "Occupez la colonne c avant les Noirs !", "احتل عمود c المفتوح قبل أن يسبقك الخصم!"),
            conceptArrow: { from: "a1", to: "c1" },
            explanation: loc("Rc1 gives White active pressure against c6 and c7.", "Tc1 met la pression sur c6 et c7.", "النقلة Rc1 تضع الرخ على الطريق المفتوح نحو معسكر الأسود."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qe2",
            conceptLine: loc("Connect both rooks so you can double on the c-file!", "Connectez vos tours pour les doubler.", "اربط الرخين معًا استعدادًا لمضاعفتها على العمود!"),
            explanation: loc("Connecting rooks maximizes control over the open highway.", "Connecter les tours consolide la colonne ouverte.", "ربط الرخين يضمن السيطرة المطلقة على العمود المفتوح."),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_rook_7th",
    eco: "S11",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "5rk1/ppR2ppp/8/8/8/8/PP3PPP/4R1K1 w - - 0 24",
    previewArrow: { from: "c1", to: "c7" },
    recommendedForPatterns: ["endgame_conversion"],
    recommendedForPhase: "endgame",
    title: loc("Rook on the 7th", "Tour sur la 7e rangée", "الرخ في الصف السابع"),
    subtitle: loc(
      "Cut off the enemy king and devour helpless base pawns",
      "Couper le roi adverse et attaquer tous les pions de la base",
      "اقطع ملك الخصم والتهم بيادقه العالقة في الصف السابع"
    ),
    nodes: [
      {
        id: "sk_r7_1",
        tier: "beginner",
        eco: "S11",
        title: loc("Invade the 7th Rank", "Infiltrer la 7e rangée", "التوغل للصف السابع"),
        subtitle: loc("A single rook on the 7th is worth a pawn!", "Une tour en 7e vaut un pion !", "رخ واحد على الصف السابع يساوي بيدقًا كاملًا!"),
        setupFen: "5rk1/pp3ppp/8/8/8/4P3/PP3PPP/2R3K1 w - - 0 22",
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "c7",
            expectedSan: "Rc7",
            conceptLine: loc("Blast onto the 7th rank to attack b7 and f7 simultaneously!", "Enfoncez la 7e rangée pour attaquer b7 et f7 !", "توغّل إلى الصف السابع لتهاجم b7 وf7 معًا!"),
            conceptArrow: { from: "c1", to: "c7" },
            spotPrompt: loc("Tap the devastating 7th-rank invasion square", "Touchez la case d'infiltration en 7e", "اضغط على مربع التوغل المدمر في الصف السابع"),
            explanation: loc("c7 hits b7 and cuts off the Black king on the back rank!", "c7 cible b7 et coupe le roi !", "مربع c7 يشل الملك ويهدد البيادق معًا!"),
          },
          {
            challengeType: "play_move",
            expectedSan: "Rc7",
            conceptLine: loc("Play Rc7 to dominate the endgame!", "Jouez Tc7 pour dominer la finale !", "العب Rc7 للسيطرة الكاملة على النهاية!"),
            explanation: loc("Rc7 immediately puts Black on the defensive.", "Tc7 paralyse la défense noire.", "الرخ على c7 يجبر الأسود على دفاع سلبي."),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_color_complex",
    eco: "S12",
    skillGroup: "pieces_squares",
    playerColor: "w",
    previewFen: "r2q1rk1/pp3p1p/2p2np1/3p4/3P1B2/2N1P3/PP3PPP/R2Q1RK1 w - - 0 13",
    previewArrow: { from: "f4", to: "h6" },
    recommendedForPhase: "middlegame",
    title: loc("Color Complex Control", "Contrôle d'une couleur", "السيطرة على الألوان"),
    subtitle: loc(
      "Exploit weak dark or light squares after a fianchetto bishop disappears",
      "Exploiter les cases faibles laissées par un fianchetto",
      "استغل المربعات الداكنة أو الفاتحة المكشوفة بعد غياب الفيل المدافع"
    ),
    nodes: [
      {
        id: "sk_cc_1",
        tier: "beginner",
        eco: "S12",
        title: loc("Infiltrate the Dark Squares", "Infiltrer les cases noires", "اختراق المربعات الداكنة"),
        subtitle: loc("When the g7 bishop is gone, f6/h6 turn deadly", "Sans le fou g7, f6 et h6 sont vulnérables", "بعد غياب فيل g7 تصبح f6 وh6 ثغرات قاتلة"),
        setupFen: "r2q1rk1/pp3p1p/2p2np1/3p4/3P1B2/2N1P3/PP3PPP/R2Q1RK1 w - - 0 13",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Bh6",
            opponentReplySan: "Re8",
            conceptLine: loc("Sink your bishop right into the weakened dark-square hole h6!", "Plantez le fou dans le trou h6 !", "اغرس الفيل في مربع h6 الداكن الضعيف!"),
            conceptArrow: { from: "f4", to: "h6" },
            explanation: loc("Bh6 permanently paralyzes Black's dark squares around the king.", "Fh6 paralyse les cases noires autour du roi.", "الفيل على h6 يشل دفاعات الملك الداكنة للأبد."),
          },
        ],
      },
    ],
  }),

  // =========================================================================
  // GROUP 3: STRATEGY & CONVERSION (6 Skills)
  // =========================================================================
  makeSkillCourse({
    id: "skill_converting_advantage",
    eco: "S13",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "4r1k1/pp3ppp/2n5/3p4/3P1N2/4P3/PP3PPP/3R2K1 w - - 0 24",
    previewArrow: { from: "f4", to: "d5" },
    recommendedForPatterns: ["endgame_conversion"],
    recommendedForPhase: "endgame",
    title: loc("Converting Advantage", "Convertir un avantage", "تحويل الأفضلية"),
    subtitle: loc(
      "Activate your king, deny counterplay, and simplify into a clean win",
      "Activer le roi, stopper le contre-jeu et simplifier proprement",
      "فعّل ملكك وأنهِ آمال الخصم قبل التبسيط نحو الفوز المؤكد"
    ),
    nodes: [
      {
        id: "sk_ca_1",
        tier: "beginner",
        eco: "S13",
        title: loc("Take Free Central Material", "Encaisser avec calme", "احصد التفوق بهدوء"),
        subtitle: loc("Don't rush fancy tactics when simple conversion wins", "Préférez la simplicité efficace", "لا تتسرع بتكتيكات خطرة حين يكون الكسب البسيط مضمونًا"),
        setupFen: "4r1k1/pp3ppp/8/3p4/3P1N2/4P3/PP3PPP/3R2K1 w - - 0 24",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Nxd5",
            conceptLine: loc("Cleanly convert the hanging central pawn with Nxd5!", "Gagnez le pion central proprement par Cxd5 !", "اكسب البيدق المركزي المعلّق بكل هدوء بـ Nxd5!"),
            conceptArrow: { from: "f4", to: "d5" },
            explanation: loc("Up a clean pawn with zero counterplay—textbook conversion!", "Un pion de plus sans contre-jeu adverse.", "بيدق إضافي نظيف بلا أي تعويض للخصم!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_prophylaxis",
    eco: "S14",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9",
    previewArrow: { from: "h2", to: "h3" },
    recommendedForPatterns: ["tactical_oversight", "hanging_pieces"],
    recommendedForPhase: "middlegame",
    title: loc("Prophylaxis", "Prophylaxie", "التفكير الوقائي"),
    subtitle: loc(
      "Always ask: 'What does my opponent want?' before playing your own move",
      "Demandez-vous toujours : 'Que veut mon adversaire ?'",
      "اسأل نفسك دائمًا: ماذا يريد خصمي؟ واقطع خطته قبل أن تبدأ"
    ),
    nodes: [
      {
        id: "sk_pr_1",
        tier: "beginner",
        eco: "S14",
        title: loc("Stop ...Bg4 Before It Pins", "Empêcher ...Fg4 avant le clouage", "امنع ...Bg4 قبل الربط"),
        subtitle: loc("A quiet prophylactic pawn move saves tons of headaches", "Un petit coup prophylactique évite bien des soucis", "نقلة وقائية صغيرة تمنع صداعًا كبيرًا لاحقًا"),
        setupFen: "r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "h3",
            conceptLine: loc("Ask what Black wants: ...Bg4 pinning your knight! Stop it calmly.", "Empêchez ...Fg4 avec h3.", "خصمك ينتظر ...Bg4 لربط الحصان — امنعه بهدوء بنقلة h3!"),
            conceptArrow: { from: "h2", to: "h3" },
            explanation: loc("h3 denies g4 AND creates a safe luft escape square for your king!", "h3 bloque g4 et offre une case de fuite au roi !", "النقلة h3 تمنع الربط وتفتح متنفسًا آمنًا لملكك!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_art_of_exchanging",
    eco: "S15",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "2r2rk1/pp3ppp/4pn2/3p4/3P4/3B1N2/PP3PPP/2R2RK1 w - - 0 18",
    previewArrow: { from: "c1", to: "c8" },
    recommendedForPatterns: ["endgame_conversion"],
    recommendedForPhase: "endgame",
    title: loc("Art of Exchanging", "Art de l'échange", "فن التبديلات"),
    subtitle: loc(
      "Trade your passive pieces for your opponent's best defenders",
      "Échangez vos pièces passives contre les meilleures pièces adverses",
      "بادل قطعك الأقل نشاطًا بأفضل قطع خصمك المدافعة"
    ),
    nodes: [
      {
        id: "sk_ex_1",
        tier: "beginner",
        eco: "S15",
        title: loc("Trade the Active Enemy Rook", "Échanger la tour active adverse", "تخلص من رخ الخصم النشط"),
        subtitle: loc("When ahead, simplify heavy pieces cleanly", "Simplifiez les pièces lourdes en étant devant", "عندما تتقدم بالمادة بسّط القطع الثقيلة"),
        setupFen: "2r3k1/pp3ppp/4p3/3p4/3P1N2/4P3/PP3PPP/2R3K1 w - - 0 24",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Rxc8+",
            conceptLine: loc("Eliminate Black's rook with check to cruise into a winning knight ending!", "Échangez les tours avec échec !", "بادل الرخ مع كش للوصول لنهاية حصان فائزة فورًا!"),
            conceptArrow: { from: "c1", to: "c8" },
            explanation: loc("Rxc8+ removes all counterplay in a single crisp move!", "Txc8+ supprime tout contre-jeu !", "التبادل بكش ينهي أي فرصة لخصمك!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_space_advantage",
    eco: "S16",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "r1bq1rk1/pp1nbppp/2p1p3/3pP3/3P1P2/2N2N2/PP4PP/R1BQKB1R w KQ - 0 9",
    previewArrow: { from: "f2", to: "f4" },
    recommendedForPhase: "middlegame",
    title: loc("Space Advantage", "Avantage d'espace", "ميزة المساحة"),
    subtitle: loc(
      "Cramp your opponent and avoid unnecessary trades when you own more space",
      "Évitez les échanges inutiles quand vous avez plus d'espace",
      "حين تمتلك مساحة أكبر تجنّب التبديلات واجعل قطع الخصم تختنق"
    ),
    nodes: [
      {
        id: "sk_sp_1",
        tier: "beginner",
        eco: "S16",
        title: loc("Expand Calmly Without Weakening", "Gagner de l'espace sereinement", "توسّع بهدوء وثبات"),
        subtitle: loc("More room lets your pieces swing between both wings", "Plus d'espace facilite les transferts", "المساحة تسهل نقل قطعك بسرعة بين الجناحين"),
        setupFen: "r1bq1rk1/pp1nbppp/2p1pn2/3pP3/3P4/2N2N2/PPP2PPP/R1BQKB1R w KQ - 0 8",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Bd3",
            conceptLine: loc("Build harmoniously around your space wedge on e5!", "Développez en profitant de l'espace e5.", "استثمر وتد e5 بنشر الفيل على الوتر الطويل d3!"),
            conceptArrow: { from: "f1", to: "d3" },
            explanation: loc("Bd3 eyes h7 while Black's pieces remain cramped on the back ranks.", "Fd3 vise h7 tandis que les Noirs sont à l'étroit.", "الفيل يصوّب نحو h7 بينما تختنق قطع الأسود."),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_piece_coordination",
    eco: "S17",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 11",
    previewArrow: { from: "d1", to: "e2" },
    recommendedForPhase: "middlegame",
    title: loc("Piece Coordination", "Coordination des pièces", "التنسيق وتفعيل القطع"),
    subtitle: loc(
      "Always improve your worst-placed piece until every piece works together",
      "Améliorez toujours votre pièce la moins active",
      "اسأل دائمًا: ما أضعف قطعة عندي؟ ثم حسّن موقعها فورًا"
    ),
    nodes: [
      {
        id: "sk_coord_1",
        tier: "beginner",
        eco: "S17",
        title: loc("Improve the Quiet Knight", "Améliorer le cavalier passif", "فعّل القطعة الأقل نشاطًا"),
        subtitle: loc("One great reroute beats three pointless pawn pushes", "Une manœuvre vaut trois coups de pion", "تحسين موقع قطعة واحدة يساوي ثلاث نقلات بيدق بلا هدف"),
        setupFen: "r2q1rk1/pp2bppp/4pn2/3p4/3P4/3BP3/PP1N1PPP/R2Q1RK1 w - - 0 13",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Nf3",
            conceptLine: loc("Bring the d2 knight actively toward e5!", "Activez le cavalier vers f3 puis e5 !", "وجّه الحصان إلى f3 ومنها نحو e5!"),
            conceptArrow: { from: "d2", to: "f3" },
            explanation: loc("From f3 the knight coordinates with the d3 bishop targeting e5 and h7.", "De f3 le cavalier coordonne parfaitement avec Fd3.", "من مربع f3 يتكامل الحصان مع الفيل نحو الهجوم."),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_two_weaknesses",
    eco: "S18",
    skillGroup: "strategy_conversion",
    playerColor: "w",
    previewFen: "4r1k1/p4ppp/1p6/3p4/3P1P2/P5P1/1P4KP/4R3 w - - 0 30",
    previewArrow: { from: "e1", to: "e7" },
    recommendedForPatterns: ["endgame_conversion"],
    recommendedForPhase: "endgame",
    title: loc("Principle of Two Weaknesses", "Principe des deux faiblesses", "مبدأ الضعفين"),
    subtitle: loc(
      "One weakness can be defended—open a second front to overload your foe",
      "Créez un second front pour surcharger la défense adverse",
      "الضعف الواحد يمكن الدفاع عنه — افتح جبهة ثانية لإرباك الخصم!"
    ),
    nodes: [
      {
        id: "sk_tw_1",
        tier: "beginner",
        eco: "S18",
        title: loc("Stretch the Defense", "Étirer la défense", "مدّد خطوط دفاع الخصم"),
        subtitle: loc("Pin Black down on the queenside then open the kingside", "Attaquez sur deux ailes", "شغل الخصم على جناح ثم اضرب في الجناح المقابل"),
        setupFen: "4r1k1/p4ppp/1p6/3p4/3P1P2/P5P1/1P4KP/4R3 w - - 0 30",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Rxe8+",
            conceptLine: loc("Check! Trading the active defender keeps Black stretched thin.", "Txe8+ simplifie vers une finale favorable.", "التبادل بكش يضمن دخول ملكك بسرعة لجبهة ثانية."),
            conceptArrow: { from: "e1", to: "e8" },
            explanation: loc("Rxe8+ simplifies cleanly so the White king can march forward.", "Txe8+ active le roi blanc vers le gain.", "الآن يقتحم ملكك معسكر الخصم بحرية."),
          },
        ],
      },
    ],
  }),

  // =========================================================================
  // GROUP 4: ATTACK & DEFENSE (3 Skills)
  // =========================================================================
  makeSkillCourse({
    id: "skill_opposite_castling",
    eco: "S19",
    skillGroup: "attack_defense",
    playerColor: "w",
    previewFen: "2kr1b1r/pppq1ppp/2np4/4p3/4P1P1/2N1BN2/PPP2P1P/2KR3R w - - 2 12",
    previewArrow: { from: "g4", to: "g5" },
    recommendedForPatterns: ["king_safety"],
    recommendedForPhase: "middlegame",
    title: loc("Opposite-Side Castling", "Roques opposés", "التبييت العكسي"),
    subtitle: loc(
      "Launch a fast pawn storm—every single tempo decides the race!",
      "Lancez l'assaut de pions vite : chaque tempo compte !",
      "في التبييت العكسي السباق بالسرعة — كل نقلة تحسم من يصل للملك أولًا!"
    ),
    nodes: [
      {
        id: "sk_oc_1",
        tier: "beginner",
        eco: "S19",
        title: loc("Start the Pawn Storm", "Lancer l'assaut de pions", "أطلق عاصفة البيادق"),
        subtitle: loc("Push g4-h4 when Black castles queenside", "Poussez vite sur l'aile du roi adverse", "اندفع بسرعة نحو ملك الخصم في الجناح المقابل"),
        setupFen: "r2q1rk1/ppp1bppp/2np1n2/4p3/4P3/2N1BQ2/PPPB1PPP/2KR3R w - - 4 10",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "g4",
            opponentReplySan: "h6",
            conceptLine: loc("Opposite castling means RACE! Throw g4 forward with tempo.", "Roques opposés = COURSE ! Lancez g4 !", "تبييت عكسي يعني سباق هجومي شرس — ادفع g4 فورًا!"),
            conceptArrow: { from: "g2", to: "g4" },
            explanation: loc("g4 threatens g5 blasting open lines straight at Black's castled king.", "g4 menace g5 pour ouvrir le roi noir.", "النقلة g4 تهدد بفتح خطوط قاتلة نحو ملك الخصم."),
          },
          {
            challengeType: "play_move",
            expectedSan: "g5",
            conceptLine: loc("Rip open the g-file immediately!", "Ouvrez la colonne g sans attendre !", "افتح عمود g الآن بلا تردد!"),
            explanation: loc("g5 shreds the f6/h6 shields around Black's king!", "g5 ouvre l'attaque décisive sur le roi noir !", "النقلة g5 تهدم درع الملك الأسود!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_uncastled_king",
    eco: "S20",
    skillGroup: "attack_defense",
    playerColor: "w",
    previewFen: "rnbqkb1r/ppp2ppp/3p1n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 4",
    previewArrow: { from: "f1", to: "e1" },
    recommendedForPatterns: ["king_safety", "opening_collapse"],
    recommendedForPhase: "opening",
    title: loc("Uncastled King", "Roi resté au centre", "معاقبة الملك في الوسط"),
    subtitle: loc(
      "Blast open central files whenever the enemy delays castling",
      "Ouvrez les colonnes centrales tant que le roi n'a pas roqué",
      "افتح أعمدة الوسط فورًا كلما تأخر خصمك في التبييت!"
    ),
    nodes: [
      {
        id: "sk_uk_1",
        tier: "beginner",
        eco: "S20",
        title: loc("Pin Down the Center e-File", "Exploiter la colonne e", "استهدف عمود e المفتوح"),
        subtitle: loc("Put a rook facing the uncastled king right away", "Placez la tour face au roi adverse", "ضع رخك في مواجهة ملك الخصم العالق في الوسط"),
        setupFen: "r1bqk2r/ppp2ppp/2np1n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 2 5",
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Re1",
            conceptLine: loc("Black's king is still stuck on e8—line up your rook on e1!", "Le roi noir est encore en e8 : jouez Te1 !", "ملك الخصم ما زال عالقًا على e8 — اصطفّ بالرخ على e1!"),
            conceptArrow: { from: "f1", to: "e1" },
            explanation: loc("Re1 prepares to rip open the center toward Black's king!", "Te1 prépare l'ouverture du centre vers le roi noir !", "النقلة Re1 تهدد بفتح الوسط مباشرة ضد الملك!"),
          },
        ],
      },
    ],
  }),

  makeSkillCourse({
    id: "skill_exchange_sacrifice",
    eco: "S21",
    skillGroup: "attack_defense",
    playerColor: "w",
    previewFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 11",
    previewArrow: { from: "f1", to: "f6" },
    recommendedForPhase: "middlegame",
    title: loc("Exchange Sacrifice", "Sacrifice de qualité", "تضحية الفرق الموضعية"),
    subtitle: loc(
      "Give a rook for a knight/bishop when you win total positional domination",
      "Sacrifier la qualité pour un contrôle positionnel écrasant",
      "ضحِّ بالرخ مقابل حصان أو فيل عندما تكسب سيطرة خالصة أو هجومًا ساحقًا"
    ),
    nodes: [
      {
        id: "sk_es_1",
        tier: "club",
        eco: "S21",
        title: loc("Classic Rook-for-Knight Sac", "Sacrifice classique tour contre cavalier", "تضحية الرخ الكلاسيكية بالحصان"),
        subtitle: loc("Shatter Black's castled fortress in one bold stroke", "Brisez le roque noir en un coup", "حطّم قلعة الملك بضربة جريئة واحدة"),
        setupFen: "r4rk1/pp1qbppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R4RK1 w - - 0 14",
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Rac1",
            conceptLine: loc("When is a positional exchange sacrifice (R for N/B) worth it?", "Quand sacrifier la qualité ?", "متى تكون تضحية الفرق الموضعية ناجحة؟"),
            planQuiz: {
              prompt: loc("Best reason to sacrifice a rook for a minor piece?", "Meilleure raison pour sacrifier la qualité ?", "ما أفضل سبب للتضحية برخ مقابل قطعة خفيفة؟"),
              options: [
                { id: "a", label: loc("Dominant outpost + shattered king or pawn structure", "Avant-poste écrasant + structure brisée", "كسب مربع ارتكاز دائم وتدمير هيكل الملك"), isCorrect: true },
                { id: "b", label: loc("Just to hope the opponent misses a mate", "Juste pour espérer une gaffe", "مجرد أمل أن يخطئ الخصم"), isCorrect: false },
              ],
            },
            explanation: loc("Petrosian proved exchange sacs crush opponents when compensation is permanent!", "Petrosian en a fait une arme redoutable !", "تضحية الفرق تنجح عندما تكون السيطرة الموضعية دائمة."),
          },
          {
            challengeType: "play_move",
            expectedSan: "Rac1",
            conceptLine: loc("Prepare the queenside squeeze with Rac1!", "Préparez la pression positionnelle avec Tac1 !", "اضغط على عمود c لتجهيز التضحية أو الحصار!"),
            explanation: loc("Rac1 controls the key file while setting up positional threats.", "Tac1 contrôle la colonne clé.", "النقلة Rac1 تبني ضغطًا استراتيجيًا هائلًا."),
          },
        ],
      },
    ],
  }),

  // =========================================================================
  // GROUP 5: FUN BONUS — غامبيت حورس (Horus Gambit — @Horuschess)
  // Original illustrative positions celebrating the long-range / check-reflex queen meme
  // =========================================================================
  makeSkillCourse({
    id: "skill_horus_gambit",
    eco: "HOR",
    skillGroup: "fun_bonus",
    isFunBonus: true,
    playerColor: "w",
    previewFen: "r3r1k1/pppn1ppp/3pp3/Q6q/1b1PP3/2N2N2/PP3PPP/R3R1K1 w - - 2 13",
    previewArrow: { from: "a5", to: "h5" },
    loreQuote: loc(
      "\"The probability of missing the queen rises directly with the square of the distance between queens (d²), falls inversely with Focus × Elo × Time, and spikes psychologically with Check (repeated checks program the king-escape reflex).\" — Horus Chess (@Horuschess)",
      "« La probabilité de rater la dame augmente avec le carré de la distance entre les dames (d²), diminue selon Concentration × Elo × Temps, et explose avec un Échec qui déclenche le réflexe automatique de fuite du roi. » — Horus Chess (@Horuschess)",
      "«تتناسب احتمالية عدم رؤية الوزير طردياً مع مربع المسافة بين الوزيرين (d²)، وعكسياً مع تركيز الخصم × تصنيفه (Elo) × الوقت المتبقي، مع مضاعِف نفسي إضافي لحالة الكش (الكشّات المتتالية تُبرمج الخصم على الهروب بالملك تلقائياً).» — حورس للشطرنج (@Horuschess)"
    ),
    title: loc("Horus Gambit", "Gambit d'Horus", "غامبيت حورس"),
    subtitle: loc(
      "Playful track to sharpen long-range sightlines — full ranks, corner diagonals & check-reflex defense!",
      "Parcours ludique pour aiguiser la vision longue portée — rangées, diagonales et défense sous échec !",
      "مسار ترفيهي لتقوية الانتباه على الخطوط الطويلة — الصفوف الكاملة، الأقطار البعيدة، وكسر برمجة الكش!"
    ),
    nodes: [
      {
        id: "horus_n1",
        tier: "beginner",
        eco: "HOR",
        title: loc(
          "Law #1: Distance Squared (d²)",
          "Loi #1 : Le carré de la distance (d²)",
          "القانون 1: مربع المسافة (d²)"
        ),
        subtitle: loc(
          "An entire open rank (a5 ↔ h5) hides a sniper queen in plain sight",
          "Une rangée entière (a5 ↔ h5) cache une dame sniper à l'autre bout",
          "صفّ كامل مكشوف (a5 ↔ h5) يُخفي الوزير القنّاص أمام عينيك!"
        ),
        setupFen: "r3r1k1/pppn1ppp/3pp3/Q6q/1b1PP3/2N2N2/PP3PPP/R3R1K1 w - - 2 13",
        horusMetrics: {
          distanceSquares: 7,
          activeCheck: false,
          missRiskPct: 71,
          channelLabel: loc("Rank 5 (a5 ↔ h5)", "Rangée 5 (a5 ↔ h5)", "الصفّ 5 (a5 ↔ h5)"),
        },
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "h5",
            expectedSan: "Qxh5",
            conceptLine: loc(
              "The pin on c3 begs for attention — scan ALL 8 squares across the 5th rank first!",
              "Le clouage en c3 attire l'œil — balayez d'abord toute la 5e rangée !",
              "الربط على c3 يخطف التركيز — امسح الصف الخامس كاملًا (a5 ↔ h5) أولًا!"
            ),
            spotPrompt: loc(
              "Tap the sniper queen hiding on the far edge of rank 5!",
              "Touchez la dame sniper cachée à l'autre bout de la 5e rangée !",
              "اضغط على مربع الوزير القنّاص المختبئ على الطرف المقابل من الصف الخامس!"
            ),
            explanation: loc(
              "Bullseye! Seven squares separate a5 and h5 (d² = 49) — textbook Horus Law territory!",
              "En plein dans le mille ! Sept cases séparent a5 et h5 (d² = 49) !",
              "أصبت الهدف! سبعة مربعات تفصل بين a5 و h5 (d² = 49) — منطقة القانون الأول تمامًا!"
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qxh5",
            prepareArrow: { from: "a5", to: "h5", color: "#F59E0B" },
            conceptLine: loc(
              "Punish the long-range oversight across the entire 5th rank!",
              "Punissez cet oubli sur toute la largeur de la 5e rangée !",
              "اقنص الوزير المعلّق عبر كامل عرض الصف الخامس!"
            ),
            explanation: loc(
              "Qxh5 snipes straight across all 7 squares (a5 → h5) to win a completely hanging queen!",
              "Dxh5 traverse les 7 cases (a5 → h5) pour capturer une dame totalement sans défense !",
              "Qxh5 تعبر كامل الصف الخامس (a5 → h5) وتأكل وزيرًا غير محمي إطلاقًا!"
            ),
          },
        ],
      },
      {
        id: "horus_n2",
        tier: "amateur",
        eco: "HOR",
        title: loc(
          "The Long-Range Diagonal Sniper",
          "Le sniper de la grande diagonale",
          "القناص القطري الطويل"
        ),
        subtitle: loc(
          "Corner-to-corner tension across a1 ↔ h8 while the center distracts",
          "Tension de coin à coin (a1 ↔ h8) pendant que le centre distrait",
          "وزيران على أقصى القطر (a1 ↔ h8) بينما ينشغل الذهن بصراع الوسط"
        ),
        setupFen: "r1k4q/pppr1p1p/2pnp1p1/3p4/2B2P2/P7/3N1PPP/Q3RRK1 w - - 2 18",
        horusMetrics: {
          distanceSquares: 7,
          activeCheck: false,
          missRiskPct: 76,
          channelLabel: loc("Diagonal a1 ↔ h8", "Diagonale a1 ↔ h8", "القطر a1 ↔ h8"),
        },
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Qxh8+",
            conceptLine: loc(
              "Before touching a piece in the center, sweep the board's longest diagonal!",
              "Avant de jouer au centre, balayez la plus longue diagonale !",
              "قبل أن تلمس قطعة في الوسط، افحص أطول قطر في الرقعة!"
            ),
            planQuiz: {
              prompt: loc(
                "Why is the risk of missing the hanging queen so high here?",
                "Pourquoi le risque de rater la dame est-il si élevé ici ?",
                "لماذا يرتفع خطر عدم رؤية الوزير هنا؟"
              ),
              options: [
                {
                  id: "a",
                  label: loc(
                    "Maximum distance (a1 ↔ h8) + focus pulled into the center",
                    "Distance maximale (a1 ↔ h8) + attention focalisée au centre",
                    "المسافة الطويلة (a1 ↔ h8) + التركيز على وسط الرقعة"
                  ),
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: loc(
                    "Because Black's queen is protected by the rook",
                    "Parce que la dame noire est défendue par la tour",
                    "لأن وزير الخصم محمي بالرخ"
                  ),
                  isCorrect: false,
                },
                {
                  id: "c",
                  label: loc(
                    "Because short-range captures are always harder to spot",
                    "Parce que les prises courtes sont toujours plus dures à voir",
                    "لأن النقلات القصيرة أصعب في الرؤية دائمًا"
                  ),
                  isCorrect: false,
                },
              ],
            },
            explanation: loc(
              "Full corner-to-corner distance (d² = 49) creates a classic tunnel-vision blind spot!",
              "La distance maximale de coin à coin (d² = 49) crée un angle mort classique !",
              "أقصى مسافة قطرية (d² = 49) مع اشتعال الوسط تصنع نقطة عمياء كلاسيكية!"
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qxh8+",
            prepareArrow: { from: "a1", to: "h8", color: "#06B6D4" },
            conceptLine: loc(
              "Fire the diagonal sniper shot from a1 all the way to h8!",
              "Tirez le coup sniper en diagonale de a1 jusqu'à h8 !",
              "أطلق سهم القناص القطري من a1 إلى h8!"
            ),
            explanation: loc(
              "Qxh8+ sweeps 7 full diagonal squares (a1 → h8), winning the queen with check!",
              "Dxh8+ traverse toute la diagonale (a1 → h8) et gagne la dame sur échec !",
              "Qxh8+ تكتسح 7 مربعات قطرية كاملة (a1 → h8) وتفوز بالوزير مع كش!"
            ),
          },
        ],
      },
      {
        id: "horus_n3",
        tier: "club",
        eco: "HOR",
        title: loc(
          "Law #2: Check-Spam Reflex",
          "Loi #2 : Le réflexe sous échec",
          "القانون 2: برمجة الكشّات"
        ),
        subtitle: loc(
          "Repeated checks program bullet players to flee with the king on autopilot",
          "Les échecs répétés programment le joueur à fuir mécaniquement avec le roi",
          "الكشّات المتتالية تبرمج اللاعب في السريع على الهروب بالملك تلقائيًا!"
        ),
        setupFen: "1n1q1rk1/4bp1p/7Q/pp1pP1p1/2p5/2PP1N2/PP4PP/R4RK1 b - - 1 20",
        setupMovesSan: ["Qb6+"],
        horusMetrics: {
          distanceSquares: 6,
          activeCheck: true,
          missRiskPct: 89,
          channelLabel: loc("Rank 6 (h6 ↔ b6)", "Rangée 6 (h6 ↔ b6)", "الصفّ 6 (h6 ↔ b6)"),
        },
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Qxb6",
            conceptLine: loc(
              "Shock check! Black just slammed Qb6+ — fight the autopilot urge to play Kh1!",
              "Échec surprise ! Résistez au réflexe automatique de jouer Rh1 !",
              "كشّ مفاجئ بـ Qb6+ — قاوم رغبة الهروب التلقائي بالملك إلى h1!"
            ),
            planQuiz: {
              prompt: loc(
                "When hit by a sudden queen check in blitz, what is the FIRST question you ask?",
                "Face à un échec soudain de la dame en blitz, quelle est la PREMIÈRE question ?",
                "عند التعرّض لكشّ مفاجئ من الوزير في مباراة سريعة، ما أول سؤال تسأله لنفسك؟"
              ),
              options: [
                {
                  id: "a",
                  label: loc(
                    "Can I capture the checking piece?",
                    "Puis-je capturer la pièce qui fait échec ?",
                    "هل يمكن أكل القطعة الكاشّة؟"
                  ),
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: loc(
                    "Which square can my king run to immediately?",
                    "Sur quelle case mon roi peut-il fuir aussitôt ?",
                    "إلى أي مربع أهرب بالملك فورًا؟"
                  ),
                  isCorrect: false,
                },
                {
                  id: "c",
                  label: loc(
                    "Can I throw any pawn forward to block?",
                    "Puis-je interposer n'importe quel pion ?",
                    "هل أسدّ الكش بأي قطعة دون فحص الأكل؟"
                  ),
                  isCorrect: false,
                },
              ],
            },
            explanation: loc(
              "Always check captures first — the Horus check multiplier hides the sniper queen on h6!",
              "Vérifiez toujours les prises d'abord — le facteur d'échec cache votre dame en h6 !",
              "افحص الأكل أولًا دائمًا — مضاعِف الكش في قانون حورس يخفي وزيرك القنّاص في h6!"
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qxb6",
            prepareArrow: { from: "h6", to: "b6", color: "#F59E0B" },
            conceptLine: loc(
              "Break the check-spam reflex and grab the checking queen!",
              "Brisez le réflexe de fuite et capturez la dame !",
              "اكسر برمجة الكشّات والتقط الوزير الكاشّ فورًا!"
            ),
            explanation: loc(
              "Qxb6 crosses 6 squares on rank 6 (h6 → b6) and punishes the blind checking queen!",
              "Dxb6 traverse 6 cases sur la 6e rangée (h6 → b6) et punit la dame imprudente !",
              "Qxb6 تعبر 6 مربعات على الصف السادس (h6 → b6) وتقضي على كش التشتيت فورًا!"
            ),
          },
        ],
      },
      {
        id: "horus_n4",
        tier: "master",
        eco: "HOR",
        title: loc(
          "Anti-Horus Sniper Defense",
          "Forteresse Anti-Horus",
          "حصن ضد غامبيت حورس"
        ),
        subtitle: loc(
          "Master the 3-step survival rule and scan edge files (a/h) & long diagonals",
          "Maîtrisez la règle en 3 étapes : Capturer → Bloquer → Fuir",
          "أتقن قاعدة النجاة الثلاثية وامسح العمودين (a/h) والأقطار الطويلة!"
        ),
        setupFen: "1k4q1/pppr1p2/2n1p1p1/2p5/2B2P2/1P3N2/P4PP1/Q4R1K b - - 1 25",
        setupMovesSan: ["Qh8+"],
        horusMetrics: {
          distanceSquares: 7,
          activeCheck: true,
          missRiskPct: 94,
          channelLabel: loc(
            "h-file check + Diagonal a1 ↔ h8",
            "Colonne h + Diagonale a1 ↔ h8",
            "عمود h + القطر a1 ↔ h8"
          ),
        },
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "h8",
            expectedSan: "Qxh8+",
            conceptLine: loc(
              "Maximum Horus danger: active check down the h-file (7 squares) + sniper line a1 ↔ h8!",
              "Danger Horus maximal : échec sur la colonne h (7 cases) + ligne a1 ↔ h8 !",
              "الخطر الأقصى: كشّ نشط عبر عمود h (7 مربعات) + خط القناص a1 ↔ h8!"
            ),
            spotPrompt: loc(
              "Tap the checking sniper queen hiding on the h-file corner!",
              "Touchez la dame sniper qui fait échec dans le coin de la colonne h !",
              "اضغط على مربع الوزير الكاشّ المختبئ في زاوية عمود h!"
            ),
            explanation: loc(
              "Always scan edge files (a/h) and far corners before touching your king!",
              "Balayez toujours les colonnes a/h et les coins éloignés avant de bouger le roi !",
              "امسح دائمًا العمودين a و h والزوايا البعيدة قبل لمس الملك!"
            ),
          },
          {
            challengeType: "plan_quiz",
            expectedSan: "Qxh8+",
            conceptLine: loc(
              "Lock in the 3-step Anti-Horus Checklist under blitz pressure!",
              "Mémorisez la check-list Anti-Horus en 3 étapes !",
              "ثبّت قاعدة النجاة الثلاثية ضد غامبيت حورس!"
            ),
            planQuiz: {
              prompt: loc(
                "What is the exact order of the 3-step Anti-Horus rule when in check?",
                "Quel est l'ordre exact de la règle Anti-Horus en 3 étapes ?",
                "ما الترتيب الصحيح لقاعدة النجاة الثلاثية ضد غامبيت حورس؟"
              ),
              options: [
                {
                  id: "a",
                  label: loc(
                    "(1) Capture the checker → (2) Block the check → (3) Move the king last",
                    "(1) Capturer l'attaquant → (2) Bloquer → (3) Fuir avec le roi",
                    "(1) أكل الكاشّ ← (2) سدّ الكشّ ← (3) الهروب بالملك أخيراً"
                  ),
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: loc(
                    "(1) Move the king → (2) Capture → (3) Block",
                    "(1) Fuir avec le roi → (2) Capturer → (3) Bloquer",
                    "(1) الهروب بالملك ← (2) أكل الكاشّ ← (3) سدّ الكشّ"
                  ),
                  isCorrect: false,
                },
                {
                  id: "c",
                  label: loc(
                    "(1) Block with any piece → (2) Run fast → (3) Resign",
                    "(1) Bloquer → (2) Fuir vite → (3) Abandonner",
                    "(1) سدّ الكشّ فورًا ← (2) الهروب بسرعة ← (3) الاستسلام"
                  ),
                  isCorrect: false,
                },
              ],
            },
            explanation: loc(
              "Capture → Block → Escape! That simple order makes you immune to Horus Gambit traps.",
              "Capturer → Bloquer → Fuir ! Cet ordre vous immunise contre le Gambit d'Horus.",
              "أكل ← سدّ ← هروب! هذا الترتيب البسيط يحصّنك تمامًا ضد غامبيت حورس."
            ),
          },
          {
            challengeType: "play_move",
            expectedSan: "Qxh8+",
            prepareArrow: { from: "a1", to: "h8", color: "#06B6D4" },
            conceptLine: loc(
              "Execute step #1 and claim the Eye of Horus badge!",
              "Exécutez l'étape #1 et décrochez l'Œil d'Horus !",
              "نفّذ الخطوة الأولى واربح وسام «عين حورس (صائد القنّاصين)»!"
            ),
            explanation: loc(
              "Qxh8+ fires across all 7 diagonal squares (a1 → h8) with counter-check! You earned «Eye of Horus (Sniper Hunter)»!",
              "Dxh8+ traverse les 7 cases (a1 → h8) avec contre-échec ! Badge Œil d'Horus débloqué !",
              "Qxh8+ تعبر أقصى القطر (a1 → h8) بكشّ مضاد! مبارك عليك وسام «عين حورس (صائد القنّاصين)»!"
            ),
          },
        ],
      },
    ],
  }),
];

/**
 * Checks if a skill course should show the "Recommended for you" tag
 * based on the player's analyzed AI Coach profile weaknesses.
 */
export function isSkillRecommendedForProfile(
  course: OpeningCourseDefinition,
  coachProfile?: CoachPlayerProfile | null
): boolean {
  if (!coachProfile) return false;

  const topPatterns = new Set(
    (coachProfile.topMistakePatterns ?? [])
      .slice(0, 3)
      .map((p) => p.patternKey)
  );
  if (
    course.recommendedForPatterns?.some((pat) => topPatterns.has(pat))
  ) {
    return true;
  }

  if (course.recommendedForPhase && coachProfile.phaseAccuracy) {
    const acc = coachProfile.phaseAccuracy;
    const vals: Array<["opening" | "middlegame" | "endgame", number]> = [];
    if (typeof acc.opening === "number") vals.push(["opening", acc.opening]);
    if (typeof acc.middlegame === "number")
      vals.push(["middlegame", acc.middlegame]);
    if (typeof acc.endgame === "number") vals.push(["endgame", acc.endgame]);
    if (vals.length > 0) {
      vals.sort((a, b) => a[1] - b[1]);
      if (vals[0][0] === course.recommendedForPhase && vals[0][1] < 80) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Cleanly classifies endgame courses into Pawn Endgames vs Piece Endgames
 * (replacing the confusing "As White / As Black" labels inside the Endgames tab).
 */
export function getEndgameGroupForCourse(
  course: OpeningCourseDefinition
): EndgameGroupId {
  if (course.endgameGroup) return course.endgameGroup;
  if (
    course.id.includes("pawn") ||
    course.id.includes("opposition")
  ) {
    return "pawn_endgames";
  }
  return "piece_endgames";
}
