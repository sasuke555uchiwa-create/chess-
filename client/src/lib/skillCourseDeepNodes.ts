import type {
  CourseTierId,
  LocalizedCopy,
  OpeningCourseNode,
  OpeningDrillStep,
} from "./openingCourses";

function loc(en: string, fr: string, ar: string): LocalizedCopy {
  return { en, fr, ar };
}

function makeNode(
  id: string,
  tier: CourseTierId,
  eco: string,
  title: LocalizedCopy,
  subtitle: LocalizedCopy,
  setupFen: string,
  steps: OpeningDrillStep[]
): OpeningCourseNode {
  return {
    id,
    tier,
    eco,
    title,
    subtitle,
    setupFen,
    setupMovesSan: [],
    steps,
  };
}

/**
 * Rich, chess.js-verified extra lesson nodes so every single Mirqab skill course
 * delivers at least 3 distinct progressive lessons x 3–4 interactive steps,
 * blending `play_move`, `spot_square`, and `plan_quiz` (~40%+ variety).
 */
export const SKILL_COURSE_DEEP_NODES: Record<string, OpeningCourseNode[]> = {
  // ===== GROUP 1: PAWN STRUCTURES =====
  skill_minority_attack: [
    makeNode(
      "sk_ma_1",
      "beginner",
      "S01",
      loc("Spot the Minority Break", "Repérer la rupture b4-b5", "حدّد مربع كسر الأقلية"),
      loc("Launch 2-vs-3 queenside pressure against c6/b7", "Lancer l'assaut 2 contre 3", "ابدأ هجوم بيدقين ضد ثلاثة في جناح الوزير"),
      "2rq1rk1/pp3ppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/2RQ1RK1 w - - 0 12",
      [
        {
          challengeType: "spot_square",
          targetSquare: "b4",
          expectedSan: "b4",
          conceptLine: loc("With 2 pawns vs 3 on the queenside, start the b4-b5 march.", "Avec 2 pions contre 3, préparez b4-b5.", "اضغط على المربعات الضعيفة b7/c6 عبر دفع بيدق b إلى b4."),
          conceptArrow: { from: "b2", to: "b4" },
          spotPrompt: loc("Tap the square where White's b-pawn launches the minority attack", "Touchez la case d'avance du pion b", "اضغط على مربع انطلاق هجوم الأقلية بالبيدق b"),
          explanation: loc("b4 starts the classic Carlsbad minority attack toward b5.", "b4 lance l'attaque de minorité classique.", "النقلة b4 تبدأ هجوم الأقلية الكلاسيكي نحو b5."),
        },
        {
          challengeType: "play_move",
          expectedSan: "b4",
          opponentReplySan: "a6",
          explanation: loc("Launching b4 prepares a3 + b5 to leave Black with a weak c-pawn.", "b4 prépare b5 pour affaiblir la colonne c.", "النقلة b4 تمهّد لدفع b5 وترك بيدق c ضعيفًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "a3",
          explanation: loc("a3 clamps down on the b4 pawn so ...Nxb4 never works and b5 comes next!", "a3 consolide b4 avant de pousser b5 !", "النقلة a3 تحمي b4 وتجهّز الاختراق القادم بـ b5!"),
        },
      ]
    ),
    makeNode(
      "sk_ma_2",
      "amateur",
      "S01",
      loc("Support b5 with Rook", "Soutenir b5 avec la tour", "ادعم b5 بالرخ"),
      loc("Line up Rb1 behind the advancing b-pawn", "Aligner Tb1 derrière le pion b", "اصفّ الرخ خلف بيدق b قبل الاختراق"),
      "r2q1rk1/pp2bppp/2n1pn2/3p4/1P1P4/P1NBPN2/5PPP/R2Q1RK1 w - - 1 13",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Rb1",
          conceptLine: loc("Coordinate your heavy pieces directly behind the minority push.", "Coordonnez vos tours derrière b4.", "نسّق قطعك الثقيلة خلف بيدق b لدعم اختراق b5."),
          conceptArrow: { from: "a1", to: "b1" },
          planQuiz: {
            prompt: loc("Which plan best reinforces White's minority attack?", "Quel plan soutient le mieux l'attaque de minorité ?", "ما الخطة الأفضل لدعم هجوم الأقلية؟"),
            options: [
              { id: "a", label: loc("Shift the rook to b1 to back up b5", "Placer la tour en b1 pour soutenir b5", "نقل الرخ إلى b1 لدعم دفع b5"), isCorrect: true },
              { id: "b", label: loc("Push h4 recklessly on the kingside", "Pousser h4 au hasard à l'aile roi", "دفع h4 عشوائيًا في جناح الملك"), isCorrect: false },
              { id: "c", label: loc("Retreat the light bishop to f1", "Replier le fou en f1", "تراجع الفيل إلى f1"), isCorrect: false },
            ],
          },
          explanation: loc("Rb1 prepares b5 with full rook backing.", "Tb1 prépare b5 avec le soutien de la tour.", "الرخ على b1 يدعم دفع b5 ويضمن الضغط على عمود b."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rb1",
          opponentReplySan: "a6",
          explanation: loc("Rb1 keeps x-ray pressure aimed straight at b7.", "Tb1 maintient la pression directe sur b7.", "النقلة Rb1 تبقي ضغطًا مباشرًا على b7."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          explanation: loc("Na4 eyes the eternal c5 outpost left behind after b5!", "Ca4 vise la case forte c5 !", "الحصان في a4 يصوّب نحو مربع الارتكاز c5!"),
        },
      ]
    ),
    makeNode(
      "sk_ma_3",
      "club",
      "S01",
      loc("Break Through with b5", "Percer avec b5", "اكسر السلسلة بـ b5"),
      loc("Shatter c6 to create lasting pawn weaknesses", "Détruire la base c6", "حطّم بيدق c6 لتصنع ضعفًا دائمًا"),
      "r2q1rk1/1p2bppp/p1n1pn2/3p4/1P1P4/P1NBPN2/5PPP/1R1Q1RK1 w - - 2 14",
      [
        {
          challengeType: "play_move",
          expectedSan: "b5",
          opponentReplySan: "axb5",
          explanation: loc("b5 tears open the b-file and exposes c6/b7.", "b5 ouvre la colonne b et fragilise les pions noirs.", "النقلة b5 تفكك البيادق وتترك أهدافًا سهلة لرخاخك."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nxb5",
          opponentReplySan: "Bxa3",
          explanation: loc("Nxb5 centralizes actively against a7 and d6.", "Cxb5 active le cavalier vers a7 et d6.", "الأخذ بالحصان يمنحه سيطرة ممتازة على a7 وd6."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nxa3",
          explanation: loc("Nxa3 recaptures smoothly keeping Black's queenside shattered!", "Cxa3 laisse l'aile dame noire affaiblie !", "الأخذ يحفظ تفوقك الهيكلي الدائم في جناح الوزير!"),
        },
      ]
    ),
  ],

  skill_iqp: [
    makeNode(
      "sk_iqp_1",
      "beginner",
      "S02",
      loc("The d5 Liberation Break", "La rupture libératrice d5", "انطلاقة d5 التحررية"),
      loc("Push d4-d5 to unleash both bishops", "Libérer les deux fous par d5", "ادفع d5 لإزالة الضعف وتفعيل القطع"),
      "r2q1rk1/pp2bppp/2n1pn2/8/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 12",
      [
        {
          challengeType: "spot_square",
          targetSquare: "d5",
          expectedSan: "d5",
          conceptLine: loc("An isolated pawn wants to break forward before it gets frozen.", "Un pion isolé rêve d'avancer en d5.", "البيدق المعزول يحلم بالتقدم إلى d5 قبل حصاره."),
          conceptArrow: { from: "d4", to: "d5" },
          spotPrompt: loc("Tap the liberation square where White's isolated d4 pawn breaks through", "Touchez la case de rupture d5", "اضغط على مربع انطلاقة البيدق المعزول d4"),
          explanation: loc("d5 dissolves the IQP weakness and rips open diagonals.", "d5 dissout la faiblesse et ouvre les diagonales.", "مربع d5 يزيل ضعف البيدق ويفتح الأوتار فورًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "d5",
          opponentReplySan: "exd5",
          explanation: loc("d5 activates your entire army with tempo!", "d5 active immédiatement toute votre armée !", "النقلة d5 تحرّر جميع قطعك فورًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nb5",
          explanation: loc("Now White's knights eye the weakened d4 hole!", "Maintenant le cavalier vise d4 !", "الآن تستولي أحصنتك على المربع الضعيف d4!"),
        },
      ]
    ),
    makeNode(
      "sk_iqp_2",
      "amateur",
      "S02",
      loc("Blockade the Enemy IQP", "Bloquer l'IQP adverse", "حصار البيدق المعزول للخصم"),
      loc("Plant a knight directly in front of the isolated pawn", "Placer un cavalier juste devant le pion isolé", "ازرع حصانًا أمام البيدق المعزول مباشرة"),
      "r2q1rk1/pp3ppp/2n1pn2/3p4/8/2N1PN2/PP2BPPP/R2Q1RK1 w - - 0 13",
      [
        {
          challengeType: "spot_square",
          targetSquare: "d4",
          expectedSan: "Nd4",
          conceptLine: loc("Golden rule vs an IQP: occupy the square directly in front of it!", "Bloquez juste devant le pion isolé !", "القاعدة الذهبية ضد البيدق المعزول: احتل المربع الذي أمامه!"),
          conceptArrow: { from: "f3", to: "d4" },
          spotPrompt: loc("Tap the classic blockade square directly in front of Black's d5 pawn", "Touchez la case de blocus devant d5", "اضغط على مربع الحصار المثالي أمام بيدق d5"),
          explanation: loc("d4 freezes Black's isolated pawn permanently.", "d4 immobilise définitivement le pion d5.", "مربع d4 يجمّد بيدق d5 المعزول ويحوّله لهدف ثابت."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nd4",
          opponentReplySan: "Nxd4",
          explanation: loc("Nd4 clamps down on both wings.", "Cd4 neutralise le contre-jeu noir.", "الحصان في d4 يشل لعب الأسود تمامًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qxd4",
          explanation: loc("Even after trades, keep a heavy piece blockading d4!", "Maintenez le blocus sur d4 même après les échanges !", "حتى بعد التبادل، أبقِ قطعة ثقيلة تحاصر d4!"),
        },
      ]
    ),
    makeNode(
      "sk_iqp_3",
      "club",
      "S02",
      loc("Centralize & Attack With the IQP", "Attaquer avec l'IQP", "الهجوم بالقطع خلف البيدق المعزول"),
      loc("Use the e5 outpost created by your d4 pawn to launch kingside pressure", "Exploiter e5 pour attaquer le roi", "استغل مربع e5 الذي يحرسه البيدق المعزول للهجوم"),
      "r2q1rk1/pp2bppp/2n1pn2/8/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 2 12",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Re1",
          conceptLine: loc("When you hold the IQP, keep queens ON the board and attack with active pieces!", "Gardez les dames pour attaquer avec l'IQP !", "مع البيدق المعزول احتفظ بالوزراء وهاجم بالقطع النشطة!"),
          planQuiz: {
            prompt: loc("Which middlegame strategy favors the player WITH the IQP?", "Quelle stratégie favorise le joueur ayant l'IQP ?", "أي استراتيجية تناسب صاحب البيدق المعزول؟"),
            options: [
              { id: "a", label: loc("Keep pieces on the board and attack via e5/d5 breaks", "Garder les pièces et attaquer via e5/d5", "الاحتفاظ بالقطع والهجوم عبر e5 وكسر d5"), isCorrect: true },
              { id: "b", label: loc("Trade off every piece into a pawn endgame", "Tout échanger vers une finale de pions", "تبديل كل القطع للوصول لنهاية بيادق"), isCorrect: false },
            ],
          },
          explanation: loc("Piece activity is the IQP's compensation — trades only help the defender!", "L'activité des pièces compense l'IQP !", "نشاط القطع هو تعويض البيدق المعزول — التبديل يخدم الخصم!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          opponentReplySan: "Rc8",
          explanation: loc("Re1 backs up the center and prepares Ne5 / d5 dynamism.", "Te1 soutient le centre et prépare d5.", "النقلة Re1 تقوّي الوسط وتجهّز للانطلاق."),
        },
        {
          challengeType: "play_move",
          expectedSan: "a3",
          explanation: loc("a3 denies ...Nb4 hitting your prized attacking bishop on d3!", "a3 empêche ...Cb4 contre votre fou d'attaque d3 !", "النقلة a3 تمنع ...Nb4 وتحمي فيل الهجوم الثمين على d3!"),
        },
      ]
    ),
  ],

  skill_hanging_pawns: [
    makeNode(
      "sk_hp_1",
      "beginner",
      "S03",
      loc("Pressure the Hanging Duo", "Mettre la pression sur c5/d5", "اضغط على الزوج المعلق"),
      loc("Attack c5/d5 with pieces so one pawn must advance", "Forcer un pion à bouger", "أجبر أحد البيدقين على الحركة لصنع مربع ضعيف"),
      "2r2rk1/pp2bppp/4pn2/2pp4/8/2N1PN2/PP2BPPP/R1R3K1 w - - 0 15",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "b3",
          conceptLine: loc("Hanging pawns cannot defend each other with pawns — only pieces protect them.", "Les pions pendants sont faibles s'ils avancent.", "البيادق المعلقة ضعيفة إذا أُجبرت على التقدم."),
          planQuiz: {
            prompt: loc("How should White fight Black's hanging c5/d5 pawns?", "Comment combattre les pions pendants c5/d5 ?", "كيف تحارب البيادق المعلقة c5 وd5؟"),
            options: [
              { id: "a", label: loc("Attack them with pieces and blockade the weak squares", "Les presser et bloquer les cases faibles", "الضغط عليها بالقطع وحصار المربعات الضعيفة"), isCorrect: true },
              { id: "b", label: loc("Allow Black to march ...d4-...e5 freely", "Laisser les Noirs pousser ...d4 librement", "ترك الأسود يدفع ...d4 بحرية تامة"), isCorrect: false },
            ],
          },
          explanation: loc("Restraining hanging pawns turns them into static targets.", "Immobiliser les pions pendants les rend vulnérables.", "كبح البيادق المعلقة يحوّلها إلى أهداف ثابتة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "b3",
          opponentReplySan: "a6",
          explanation: loc("b3 denies ...c4 gains and stabilizes the queenside.", "b3 empêche ...c4 et stabilise l'aile dame.", "النقلة b3 تمنع ...c4 المزعجة وتثبّت الجناح."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          explanation: loc("Na4 hits c5 directly — textbook hanging-pawn pressure!", "Ca4 attaque directement c5 !", "الحصان في a4 يضرب c5 مباشرة — ضغط نموذجي!"),
        },
      ]
    ),
    makeNode(
      "sk_hp_2",
      "amateur",
      "S03",
      loc("Isolate the Remaining Pawn", "Isoler le pion restant", "اعزل البيدق المتبقي"),
      loc("Strike immediately after one hanging pawn advances", "Frapper dès qu'un pion avance", "اضرب فورًا بعد تقدم أحد البيدقين"),
      "2r2rk1/pp2bppp/4pn2/2p5/3p4/2N1PN2/PP2BPPP/R1R3K1 w - - 0 16",
      [
        {
          challengeType: "play_move",
          expectedSan: "exd4",
          opponentReplySan: "cxd4",
          explanation: loc("Opening the position isolates Black's remaining central pawn.", "L'échange isole le pion d noir.", "الأخذ يعزل بيدق d الأسود تمامًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nxd4",
          opponentReplySan: "Rfd8",
          explanation: loc("Nxd4 grabs the pawn cleanly with zero compensation!", "Cxd4 gagne le pion proprement !", "الأخذ بالحصان يكسب البيدق المعزول نظيفًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ndb5",
          explanation: loc("Now the knight stays active targeting a7 and d6!", "Le cavalier reste actif vers a7 et d6 !", "الحصان يواصل الضغط على a7 وd6!"),
        },
      ]
    ),
    makeNode(
      "sk_hp_3",
      "club",
      "S03",
      loc("Siege the c5 Square", "Assiéger c5", "حصار بيدق c5"),
      loc("Line up both rook and knight against the lagging hanging pawn", "Doubler la pression sur c5", "اضغط على البيدق المعلّق بالرخ والحصان معًا"),
      "2r2rk1/pp2bppp/4pn2/2pp4/8/1PN1PN2/P3BPPP/R1R3K1 w - - 0 16",
      [
        {
          challengeType: "spot_square",
          targetSquare: "a4",
          expectedSan: "Na4",
          conceptLine: loc("Force Black to either push ...c4 (giving up d4!) or defend c5 passively.", "Forcez ...c4 (offrant d4) ou une défense passive.", "أجبر الأسود على ...c4 لتأخذ مربع d4 أو على دفاع سلبي!"),
          conceptArrow: { from: "c3", to: "a4" },
          spotPrompt: loc("Tap the rim square that attacks Black's c5 hanging pawn", "Touchez la case qui attaque c5", "اضغط على المربع الذي يهاجم بيدق c5 المعلق"),
          explanation: loc("Na4 hits c5 with tempo and tempts ...c4 releasing d4!", "Ca4 attaque c5 et libère souvent d4 !", "النقلة Na4 تجبر الأسود على قرار صعب وتفتح مربع d4!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          opponentReplySan: "b6",
          explanation: loc("Na4 keeps the hanging pawns stuck under heavy pressure.", "Ca4 fixe la faiblesse noire.", "الحصان على a4 يربط بيادق الأسود تحت الضغط."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ba6",
          explanation: loc("Ba6 pins the rook off the c-file and doubles down on queenside dominance!", "Fa6 chasse la tour noire de la colonne c !", "النقلة Ba6 تطرد الرخ وتفرض الهيمنة على عمود c!"),
        },
      ]
    ),
  ],

  skill_pawn_breaks: [
    makeNode(
      "sk_pb_1",
      "beginner",
      "S04",
      loc("Crack the Center Open", "Ouvrir le centre", "اكسر الوسط وافتح الملفات"),
      loc("Resolve central tension to dominate the d5 square", "Résoudre la tension pour dominer d5", "حطّم التوتر المركزي للسيطرة على d5"),
      "r1bq1rk1/pp3pbp/2np1np1/2p1p3/2PP4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 8",
      [
        {
          challengeType: "play_move",
          expectedSan: "dxe5",
          opponentReplySan: "dxe5",
          explanation: loc("dxe5 opens the d-file for your queen and rooks.", "dxe5 ouvre la colonne d.", "التكسير dxe5 يفتح عمود d لوزيرك ورخاخك."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qxd8",
          opponentReplySan: "Rxd8",
          explanation: loc("Trading queens clarifies White's grip on d5.", "Échanger les dames consolide le contrôle de d5.", "تبديل الوزراء يثبّت سيطرتك على d5."),
        },
        {
          challengeType: "play_move",
          expectedSan: "b3",
          explanation: loc("Develop Bb2 smoothly and pressure Black's center!", "Développez Fb2 pour presser le centre !", "انشر الفيل على b2 وضاعف الضغط على الوسط!"),
        },
      ]
    ),
    makeNode(
      "sk_pb_2",
      "amateur",
      "S04",
      loc("Classic f4 Kingside Lever", "Le levier f4 à l'aile roi", "كسر جناح الملك بـ f4"),
      loc("Unleash your kingside rook straight down the f-file", "Ouvrir la colonne f pour la tour", "افتح عمود f لإطلاق الرخ نحو ملك الخصم"),
      "r1bq1rk1/pp2bppp/2np1n2/4p3/2B1P3/2NP4/PPPN1PPP/R1BQ1RK1 w - - 0 8",
      [
        {
          challengeType: "spot_square",
          targetSquare: "f4",
          expectedSan: "f4",
          conceptLine: loc("Strike the base of Black's e5 stronghold with f4.", "Attaquez e5 avec f4.", "اضرب بيدق e5 وافتح عمود f عبر f4."),
          conceptArrow: { from: "f2", to: "f4" },
          spotPrompt: loc("Tap the pawn break square that attacks e5 and opens the f-file", "Touchez la case qui ouvre la colonne f", "اضغط على مربع الكسر الذي يهاجم e5 ويفتح عمود f"),
          explanation: loc("f4 opens the f-file directly for White's castled rook!", "f4 ouvre la colonne f pour la tour !", "النقلة f4 تفتح عمود f مباشرة أمام الرخ!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "f4",
          opponentReplySan: "exf4",
          explanation: loc("f4 instantly forces central concessions from Black.", "f4 force une concession immédiate au centre.", "النقلة f4 تجبر الأسود على التنازل في الوسط."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nf3",
          explanation: loc("Nf3 prepares Bxf4 with a blazing kingside attack!", "Cf3 prépare Fxf4 avec une attaque violente !", "النقلة Nf3 تمهّد للأخذ Bxf4 مع هجوم ساحق!"),
        },
      ]
    ),
    makeNode(
      "sk_pb_3",
      "club",
      "S04",
      loc("Queenside c4 Break", "La rupture c4 à l'aile dame", "كسر جناح الوزير بـ c4"),
      loc("Undermine Black's solid d5 fortress before pieces get cramped", "Saper la forteresse d5", "فكّك حصن d5 الصلب قبل انغلاق الرقعة"),
      "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 11",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Rc1",
          conceptLine: loc("Prepare central breaks with rook coordination before striking pawns.", "Préparez les ruptures avec vos tours.", "نسّق الرخاخ أولًا قبل تنفيذ الكسر بالبيادق."),
          planQuiz: {
            prompt: loc("Why put a rook on c1 before opening the c-file?", "Pourquoi jouer Tc1 avant d'ouvrir la colonne c ?", "لماذا نضع الرخ على c1 قبل فتح عمود c؟"),
            options: [
              { id: "a", label: loc("To own the open file instantly the moment pawns trade", "Pour contrôler la colonne dès l'ouverture", "للسيطرة الفورية على العمود بمجرد تكسير البيادق"), isCorrect: true },
              { id: "b", label: loc("To trap the king safely on g1", "Pour enfermer le roi en g1", "لحبس الملك داخل g1"), isCorrect: false },
            ],
          },
          explanation: loc("Prophylactic rook placement turns pawn breaks into decisive invasions.", "Placer la tour en avance rend la rupture décisive.", "تموضع الرخ مسبقًا يجعل الكسر اختراقًا قاتلًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc1",
          opponentReplySan: "a6",
          explanation: loc("Rc1 controls the queenside highway.", "Tc1 contrôle la colonne c.", "النقلة Rc1 تحكم السيطرة على عمود c."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          explanation: loc("Ne5 opens room for f4 — dual-wing pawn breaks!", "Ce5 prépare f4 : une double attaque !", "النقلة Ne5 تجهّز لكسر مزدوج على الجناحين!"),
        },
      ]
    ),
  ],

  skill_pawn_chains: [
    makeNode(
      "sk_pc_1",
      "beginner",
      "S05",
      loc("Attack the d4 Base", "Attaquer la base d4", "اضرب قاعدة d4"),
      loc("Always undermine the base of the opponent's chain first", "Sapez la base d4 pour faire tomber e5", "أسقط البيدق الداعم لينهار رأس السلسلة e5"),
      "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
      [
        {
          challengeType: "play_move",
          expectedSan: "c5",
          opponentReplySan: "c3",
          explanation: loc("3...c5 is Nimzowitsch's textbook attack on the pawn chain base.", "3...c5 attaque la base d4.", "النقلة 3...c5 هي التطبيق المثالي لمهاجمة قاعدة السلسلة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc6",
          opponentReplySan: "Nf3",
          explanation: loc("Nc6 piles another attacker onto d4.", "Cc6 accroît la pression sur d4.", "النقلة Nc6 تضاعف الضغط على قاعدة الأبيض."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qb6",
          explanation: loc("Qb6 hits BOTH d4 and b2 simultaneously — classic French counterplay!", "Db6 attaque d4 et b2 en même temps !", "النقلة Qb6 تضرب d4 وb2 معًا — ضغط فرنسي نموذجي!"),
        },
      ]
    ),
    makeNode(
      "sk_pc_2",
      "amateur",
      "S05",
      loc("Undermine the e5 Tip", "Saper la pointe e5", "قوّض رأس السلسلة بـ ...f6"),
      loc("When d4 is locked, strike the e5 wedge with ...f6", "Quand d4 tient, frappez e5 par ...f6", "عندما تصمد d4، اضرب e5 بنقلة ...f6"),
      "r1bqkb1r/pp3ppp/2n1pn2/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R b KQkq - 0 5",
      [
        {
          challengeType: "spot_square",
          targetSquare: "f6",
          expectedSan: "Nfd7",
          conceptLine: loc("Clear f6 to prepare attacking White's e5 spearhead directly.", "Libérez f6 pour saper e5.", "أخلِ مربع f6 لتحضير ضرب رأس السلسلة e5."),
          conceptArrow: { from: "f7", to: "f6" },
          spotPrompt: loc("Tap the square that challenges White's e5 pawn directly", "Touchez la case qui attaque e5", "اضغط على المربع الذي سيضرب بيدق e5"),
          explanation: loc("The ...f6 break tears down White's entire central wedge!", "La rupture ...f6 détruit le centre blanc !", "ضربة ...f6 تفكك وتد الأبيض المركزي!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nfd7",
          opponentReplySan: "Bd3",
          explanation: loc("Nfd7 prepares ...f6 cleanly while defending b8/c5.", "Cfd7 prépare ...f6 proprement.", "النقلة Nfd7 تحضّر ...f6 بهدوء وتنظيم."),
        },
        {
          challengeType: "play_move",
          expectedSan: "f6",
          explanation: loc("...f6 shreds White's central chain wide open!", "...f6 fissure toute la chaîne blanche !", "النقلة ...f6 تفجّر وتد e5 وتفتح الخطوط!"),
        },
      ]
    ),
    makeNode(
      "sk_pc_3",
      "club",
      "S05",
      loc("Trade Off Your Bad Bishop", "Échanger son mauvais fou", "تبديل الفيل المحبوس خلف السلسلة"),
      loc("When pawns sit on light squares, swap the light-squared bishop", "Échangez votre fou bloqué par vos pions", "بادل الفيل العالق خلف بيادقك الثابتة"),
      "r1bq1rk1/pp2bppp/2n1pn2/2ppP3/3P4/2P2N2/PP3PPP/RNBQ1RK1 b - - 0 8",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "b6",
          conceptLine: loc("Black's c8 bishop is stuck behind e6/d5 — plan ...b6 + ...Ba6!", "Le fou c8 est bloqué : préparez ...Ba6 !", "فيل c8 محبوس خلف البيادق — خطط لإخراجه بـ ...b6 و...Ba6!"),
          planQuiz: {
            prompt: loc("How should Black fix the trapped c8 bishop in a closed pawn chain?", "Comment libérer le fou c8 bloqué ?", "كيف يعالج الأسود فيل c8 المحبوس في السلسلة المغلقة؟"),
            options: [
              { id: "a", label: loc("Play ...b6 and ...Ba6 to trade it for White's good light-squared bishop", "Jouer ...b6 et ...Fa6 pour l'échanger", "لعب ...b6 و...Ba6 لمبادلته بأفضل فيل عند الأبيض"), isCorrect: true },
              { id: "b", label: loc("Leave it sleeping on c8 forever", "Le laisser dormir en c8", "تركه محبوسًا في c8 طوال المباراة"), isCorrect: false },
            ],
          },
          explanation: loc("Trading your worst bishop for your opponent's best one wins positional games!", "Échanger le mauvais fou transforme la partie !", "تبديل أضعف فيل لديك بأفضل فيل لدى الخصم يقلب التفوق لصالحك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "b6",
          opponentReplySan: "Re1",
          explanation: loc("...b6 opens the a6-f1 diagonal immediately.", "...b6 ouvre la diagonale a6-f1.", "النقلة ...b6 تفتح وتر a6-f1 فورًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ba6",
          explanation: loc("...Ba6 forces a dream positional bishop trade!", "...Fa6 force un échange positionnel idéal !", "النقلة ...Ba6 تفرض تبديلًا موضعيًا ذهبيًا!"),
        },
      ]
    ),
  ],

  skill_backward_pawn: [
    makeNode(
      "sk_bp_1",
      "beginner",
      "S06",
      loc("Invade the d5 Hole", "Occuper le trou d5", "احتل ثغرة d5"),
      loc("Remove the defender of d5 in front of Black's lagging d6 pawn", "Éliminer le défenseur de d5", "أزل مدافع مربع d5 أمام بيدق d6 المتأخر"),
      "r2q1rk1/pp3ppp/3pbn2/4p3/4P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 11",
      [
        {
          challengeType: "play_move",
          expectedSan: "Bg5",
          opponentReplySan: "h6",
          explanation: loc("Bg5 targets the f6 knight guarding d5.", "Fg5 vise le défenseur de d5.", "النقلة Bg5 تجهّز التخلص من مدافع d5."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxf6",
          opponentReplySan: "Qxf6",
          explanation: loc("Bxf6 wipes out d5's chief defender!", "Fxf6 élimine le défenseur de d5 !", "التبادل Bxf6 يزيل أهم مدافع عن d5!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nd5",
          explanation: loc("Monster knight permanently anchored in front of d6!", "Cavalier monstrueux ancré devant d6 !", "حصان أسطوري ثابت للأبد أمام بيدق d6!"),
        },
      ]
    ),
    makeNode(
      "sk_bp_2",
      "amateur",
      "S06",
      loc("Fix the Backward Pawn", "Fixer le pion arriéré", "ثبّت البيدق المتأخر"),
      loc("Blockade directly ahead so it can never push to catch up", "Bloquer juste devant le pion arriéré", "حاصر المربع الذي أمامه حتى لا يتقدم أبدًا"),
      "r2q1rk1/pp2bppp/3p4/4p3/4P3/2N2N2/PP2BPPP/R2Q1RK1 w - - 0 12",
      [
        {
          challengeType: "spot_square",
          targetSquare: "d5",
          expectedSan: "Nd5",
          conceptLine: loc("A backward pawn turns deadly weak the moment you lock the square in front of it!", "Verrouillez la case devant le pion arriéré !", "البيدق المتأخر يصبح كارثة بمجرد إغلاق المربع الذي أمامه!"),
          conceptArrow: { from: "c3", to: "d5" },
          spotPrompt: loc("Tap the hole square directly in front of Black's backward d6 pawn", "Touchez le trou devant d6", "اضغط على المربع الضعيف أمام بيدق d6 المتأخر"),
          explanation: loc("d5 freezes d6 forever and dominates the entire board.", "d5 paralyse d6 pour toute la partie.", "مربع d5 يجمّد بيدق d6 ويسيطر على كامل الرقعة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nd5",
          opponentReplySan: "a6",
          explanation: loc("Nd5 stops ...d5 for good.", "Cd5 empêche ...d5 définitivement.", "النقلة Nd5 تمنع ...d5 نهائيًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "a4",
          explanation: loc("Clamp down on ...b5 so Black stays completely passive!", "Bloquez ...b5 pour figer les Noirs !", "امنع ...b5 وأبقِ الأسود مشلولًا تمامًا!"),
        },
      ]
    ),
    makeNode(
      "sk_bp_3",
      "club",
      "S06",
      loc("Pile Heavy Pieces on d6", "Doubler sur le pion d6", "ضاعف الرخاخ على بيدق d6"),
      loc("Put a rook battery straight down the semi-open d-file", "Doubler les tours sur la colonne d", "شكّل بطارية رخاخ على عمود d شبه المفتوح"),
      "r2q1rk1/pp2bppp/3p4/3Np3/4P3/5N2/PP2BPPP/R2Q1RK1 w - - 2 14",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Qd3",
          conceptLine: loc("With d6 frozen forever, line up Qd3 + Rfd1 + Rd2 to attack it!", "Alignez Dd3 et Tfd1 sur d6 !", "مع تجميد d6، اصطف بالوزير والرخاخ لضربه مباشرة!"),
          planQuiz: {
            prompt: loc("How do you convert a backward pawn weakness on a semi-open file?", "Comment exploiter un pion arriéré sur une colonne ouverte ?", "كيف تحسم ضعف البيدق المتأخر على عمود مفتوح؟"),
            options: [
              { id: "a", label: loc("Fix it with a blockade, then double heavy pieces down the file", "Bloquer puis doubler les pièces lourdes", "تثبيته ثم مضاعفة القطع الثقيلة على العمود"), isCorrect: true },
              { id: "b", label: loc("Trade into a knight ending giving up the pressure", "Tout échanger en perdant la pression", "تبديل كل القطع وإضاعة الضغط"), isCorrect: false },
            ],
          },
          explanation: loc("Overloading the backward pawn ties down the entire enemy army.", "Surcharger le pion arriéré paralyse l'adversaire.", "مضاعفة الضغط تشل جيش الخصم بالكامل."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qd3",
          opponentReplySan: "Rc8",
          explanation: loc("Qd3 clears d1 for the rooks while aiming at d6.", "Dd3 libère d1 et vise d6.", "النقلة Qd3 تخلي d1 للرخاخ وتضرب d6."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rfd1",
          explanation: loc("Now Black's d6 pawn falls under relentless siege!", "Le pion d6 est désormais assiégé !", "الآن يقع بيدق d6 تحت حصار لا يُطاق!"),
        },
      ]
    ),
  ],

  // ===== GROUP 2: PIECES & SQUARES =====
  skill_bishop_pair: [
    makeNode(
      "sk_bp2_1",
      "beginner",
      "S07",
      loc("Keep Your Bishop Pair Alive", "Préserver la paire de fous", "حافظ على امتياز الفيلين"),
      loc("Open lines with rooks to amplify both bishops", "Ouvrir le jeu pour vos deux fous", "افتح الخطوط لتعظيم قوة الفيلين"),
      "r2q1rk1/pp2nppp/4p3/3p4/3P4/2PB1N2/PP3PPP/R1BQ1RK1 w - - 0 12",
      [
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          opponentReplySan: "Re8",
          conceptLine: loc("Activate the rook and keep both bishops aiming at both flanks.", "Activez la tour en gardant vos deux fous.", "فعّل الرخ مع إبقاء فيليك مسيطرين على الأوتار."),
          conceptArrow: { from: "f1", to: "e1" },
          explanation: loc("Centralized rooks amplify the long-range bishop pair.", "Les tours centrales décuplent la paire de fous.", "تنسيق الرخاخ يعظّم قوة الفيلين."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxh7+",
          opponentReplySan: "Kxh7",
          explanation: loc("Bxh7+! launches the iconic Greek Gift sacrifice!", "Fxh7+ ! lance le sacrifice grec !", "النقلة Bxh7+ تطلق تضحية الفيل الإغريقية!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ng5+",
          explanation: loc("Ng5+ keeps the Black king completely exposed!", "Cg5+ expose totalement le roi noir !", "النقلة Ng5+ تجعل ملك الأسود مكشوفًا تمامًا!"),
        },
      ]
    ),
    makeNode(
      "sk_bp2_2",
      "amateur",
      "S07",
      loc("Open the Center for Two Bishops", "Ouvrir le centre pour les fous", "افتح الوسط لأجل الفيلين"),
      loc("Bishops thrive when pawns disappear from the center", "Les fous adorent les positions ouvertes", "الفيلان يتألقان كلما فُتحت الرقعة"),
      "r1bq1rk1/pp3ppp/2n1pn2/3p4/3P4/2PB1N2/PP3PPP/R1BQ1RK1 w - - 0 10",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Re1",
          conceptLine: loc("When you hold the bishop pair, should you lock the center or open it?", "Faut-il fermer ou ouvrir le centre ?", "هل نغلق الوسط أم نفتحه حين نمتلك الفيلين؟"),
          planQuiz: {
            prompt: loc("Which position maximizes the power of the bishop pair?", "Quelle position maximise la paire de fous ?", "أي وضع يُبرز أقصى قوة للفيلين؟"),
            options: [
              { id: "a", label: loc("Open positions with play on both wings", "Positions ouvertes sur les deux ailes", "مواقف مفتوحة مع لعب على الجناحين"), isCorrect: true },
              { id: "b", label: loc("Completely locked pawn chains with no breaks", "Chaînes de pions totalement fermées", "سلاسل بيادق مغلقة بالكامل"), isCorrect: false },
            ],
          },
          explanation: loc("Open diagonals turn the bishop pair into unstoppable snipers!", "Les diagonales ouvertes rendent les deux fous imparables !", "الأوتار المفتوحة تحوّل الفيلين إلى قناصين لا يُردّان!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          opponentReplySan: "a6",
          explanation: loc("Re1 supports the central e4/e5 expansion.", "Te1 soutient l'ouverture du centre.", "النقلة Re1 تجهّز لفتح الوسط بقوة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          explanation: loc("Ne5 cuts across the board alongside your menacing bishop duo!", "Ce5 domine l'échiquier avec les deux fous !", "الحصان في e5 يتكامل مع سيطرة فيليك!"),
        },
      ]
    ),
    makeNode(
      "sk_bp2_3",
      "club",
      "S07",
      loc("Slice Both Wings Simultaneously", "Viser les deux ailes", "اضرب الجناحين معًا بالفيلين"),
      loc("Avoid unnecessary bishop trades while attacking across the board", "Garder les deux fous actifs", "لا تفرّط في الفيلين ووزّع ضغطهما على الجناحين"),
      "r2q1rk1/1p3ppp/p1n1p3/3p4/3P4/3B1N2/PP3PPP/R1BQR1K1 w - - 0 14",
      [
        {
          challengeType: "spot_square",
          targetSquare: "g5",
          expectedSan: "Bg5",
          conceptLine: loc("Activate the second bishop onto a sharp diagonal targeting Black's queen!", "Activez le second fou sur une grande diagonale !", "فعّل فيلك الثاني على وتر حاد يضغط على الوزير!"),
          conceptArrow: { from: "c1", to: "g5" },
          spotPrompt: loc("Tap the active square for White's dark-squared bishop", "Touchez la case active du fou de cases noires", "اضغط على المربع النشط للفيل الثاني"),
          explanation: loc("g5 activates the dark-squared bishop while d3 attacks h7!", "g5 complète la batterie des deux fous !", "مربع g5 يكمّل قوة ثنائي الفيلين ضد جناح الملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bg5",
          opponentReplySan: "f6",
          explanation: loc("Bg5 forces weaknesses around Black's castled king.", "Fg5 provoque des faiblesses près du roi.", "النقلة Bg5 تجبر الأسود على إضعاف حماية ملكه."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bd2",
          explanation: loc("Drop back cleanly keeping the bishop pair alive — f6/e6 are ruined forever!", "Repliez en gardant les deux fous face aux trous noirs !", "تراجع بهدوء محتفظًا بالفيلين ضد مربعات الأسود الضعيفة!"),
        },
      ]
    ),
  ],

  skill_outposts: [
    makeNode(
      "sk_out_1",
      "beginner",
      "S08",
      loc("Spot the Eternal e5 Outpost", "Trouver l'avant-poste e5", "حدّد نقطة الارتكاز e5"),
      loc("Tap the square protected by d4 where no pawn can chase you", "Touchez la case intouchable", "اضغط على المربع المحمي الذي لا يصله أي بيدق أسود"),
      "r2q1rk1/pp3ppp/2n1p3/3p4/3P4/2N1PN2/PP3PPP/R2Q1RK1 w - - 0 12",
      [
        {
          challengeType: "spot_square",
          targetSquare: "e5",
          expectedSan: "Ne5",
          conceptLine: loc("Black's d- and f-pawns cannot guard e5 — an eternal knight home!", "Aucun pion noir ne peut chasser un cavalier en e5.", "لا بيدق أسود يستطيع طرد الحصان من مربع e5!"),
          conceptArrow: { from: "f3", to: "e5" },
          spotPrompt: loc("Tap the ideal knight outpost protected by White's d4 pawn", "Touchez l'avant-poste idéal du cavalier", "اضغط على نقطة الارتكاز المثالية لحصانك"),
          explanation: loc("e5 is protected by d4 and dominates Black's camp.", "e5 est protégé par d4 et domine l'échiquier.", "مربع e5 محمي بالبيدق d4 ويشل حركة الأسود."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          opponentReplySan: "Nxe5",
          explanation: loc("Leap your knight right into the e5 outpost!", "Installez le cavalier en e5 !", "اقفز بالحصان نحو e5!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "dxe5",
          explanation: loc("Recapturing with dxe5 creates a crushing wedge & opens the d-file!", "dxe5 crée un coin puissant et ouvre la colonne d !", "الأخذ dxe5 يصنع وتدًا قاتلًا ويفتح عمود d!"),
        },
      ]
    ),
    makeNode(
      "sk_out_2",
      "amateur",
      "S08",
      loc("Anchor on the d5 Outpost", "Ancrer sur d5", "التمركز في مربع d5"),
      loc("Exploit the permanent weakness left behind by Black's ...e5 push", "Exploiter le trou d5 après ...e5", "استغل الثغرة الدائمة على d5 بعد دفع ...e5"),
      "r1bq1rk1/pp2bppp/2np4/4p3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9",
      [
        {
          challengeType: "play_move",
          expectedSan: "Be3",
          opponentReplySan: "Be6",
          explanation: loc("Develop naturally keeping full control over the d5 hole.", "Développez en contrôlant d5.", "انشر قطعك مع مراقبة كاملة لمربع d5."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nd5",
          opponentReplySan: "Bxd5",
          explanation: loc("Nd5 claims the monster central outpost immediately!", "Cd5 occupe immédiatement l'avant-poste !", "النقلة Nd5 تستولي فورًا على مربع الارتكاز المثالي!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "cxd5",
          explanation: loc("cxd5 kicks the c6 knight and awards White a huge space edge!", "cxd5 chasse Cc6 avec un avantage d'espace !", "الأخذ بالبيدق يطرد الحصان ويمنحك مساحة هائلة!"),
        },
      ]
    ),
    makeNode(
      "sk_out_3",
      "club",
      "S08",
      loc("Outpost vs Passive Bishop", "Avant-poste contre fou passif", "حصان الارتكاز ضد الفيل المقيد"),
      loc("Keep the knight planted while your opponent's bishop fights pawns", "Garder votre cavalier dominant", "أبقِ حصانك متمركزًا بينما يصطدم فيل الخصم ببيادقه"),
      "r4rk1/pp3ppp/2p1p3/3pN3/3P4/4P3/PP3PPP/2R2RK1 w - - 0 18",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "b4",
          conceptLine: loc("A knight on e5 supported by d4 acts like a rook in the middlegame!", "Ce cavalier vaut une tour !", "الحصان في e5 المدعوم بـ d4 يعادل رخًا كاملًا!"),
          planQuiz: {
            prompt: loc("What makes a square a TRUE outpost?", "Qu'est-ce qu'un VRAI avant-poste ?", "ما الشرط الأساسي لنقطة الارتكاز الحقيقية؟"),
            options: [
              { id: "a", label: loc("Supported by a friendly pawn & safe from enemy pawn attacks", "Soutenu par un pion et inattaquable par les pions", "مدعوم ببيدق صديق ولا يستطيع بيدق خصم طرده"), isCorrect: true },
              { id: "b", label: loc("Any square deep on the enemy side regardless of pawns", "N'importe quelle case avancée", "أي مربع متقدم حتى لو هاجمه بيدق خصم"), isCorrect: false },
            ],
          },
          explanation: loc("Pawn immunity turns a central knight into a game-long monster.", "Être inattaquable par les pions rend le cavalier éternel.", "الحصانة من البيادق تجعل الحصان وحشًا طوال المباراة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "b4",
          opponentReplySan: "a6",
          explanation: loc("Expand calmly around your monster e5 knight.", "Progressez sereinement autour de votre cavalier e5.", "توسّع بهدوء حول حصانك القوي في e5."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc3",
          explanation: loc("Rc3 prepares Rfc1 doubling on the open c-file!", "Tc3 prépare Tfc1 pour doubler sur la colonne c !", "النقلة Rc3 تمهّد لمضاعفة الرخاخ على عمود c!"),
        },
      ]
    ),
  ],

  skill_good_bad_bishop: [
    makeNode(
      "sk_gb_1",
      "beginner",
      "S09",
      loc("Keep the Good Bishop", "Garder le bon fou", "احتفظ بالفيل الجيد"),
      loc("Avoid locking your own bishop behind fixed pawns", "Ne bloquez pas votre propre fou", "تجنّب حبس فيلك خلف بيادقك الثابتة"),
      "6k1/pp3pbp/3p2p1/2pPp3/2P1P3/3B1N2/PP3PPP/6K1 w - - 0 22",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Bc2",
          conceptLine: loc("White's central pawns sit on light squares — free the bishop!", "Vos pions occupent les cases blanches.", "بيادقك على المربعات الفاتحة — حرّر فيلك!"),
          planQuiz: {
            prompt: loc("Which rule defines a 'Good Bishop'?", "Qu'est-ce qu'un 'bon fou' ?", "ما القاعدة الذهبية لتمييز الفيل الجيد؟"),
            options: [
              { id: "a", label: loc("Most friendly pawns sit on the OPPOSITE color squares", "Ses pions sont sur la couleur opposée", "معظم بيادقك على لون مخالف للون فيلك"), isCorrect: true },
              { id: "b", label: loc("Most friendly pawns block the bishop's diagonals", "Ses pions bloquent ses diagonales", "معظم بيادقك تغلق أوتار فيلك"), isCorrect: false },
            ],
          },
          explanation: loc("Opposite-color pawns free your bishop to patrol open diagonals.", "Les pions opposés libèrent le fou.", "البيادق على اللون المخالف تحرّر حركة الفيل."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bc2",
          opponentReplySan: "Kf8",
          explanation: loc("Reroute the bishop via c2-a4 outside its pawn chain!", "Redéployez le fou via c2-a4.", "أعد تموضع الفيل عبر c2-a4 خارج سلسلة البيادق!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ba4",
          explanation: loc("From a4 the bishop escapes completely and patrols active squares!", "De a4 le fou retrouve toute son activité !", "من a4 ينطلق الفيل بحرية كاملة عبر الرقعة!"),
        },
      ]
    ),
    makeNode(
      "sk_gb_2",
      "amateur",
      "S09",
      loc("Target Pawns on Your Color", "Cibler les pions de votre couleur", "اضرب بيادق الخصم على لون فيلك"),
      loc("Fix enemy pawns onto squares your active bishop can chew up", "Fixer les pions adverses sur la couleur du fou", "ثبّت بيادق الخصم على نفس لون فيلك لاصطيادها"),
      "8/3b1k2/1p3p2/p3p3/P3P3/3B1K2/1P3P2/8 w - - 0 28",
      [
        {
          challengeType: "spot_square",
          targetSquare: "c4",
          expectedSan: "Bc4+",
          conceptLine: loc("Check the enemy king while slicing right across the light squares!", "Échec en coupant le roi noir !", "كش للملك الأسود عبر الوتر الفاتح النشط!"),
          conceptArrow: { from: "d3", to: "c4" },
          spotPrompt: loc("Tap the checking square that activates White's light-squared bishop", "Touchez la case d'échec qui active le fou", "اضغط على مربع الكش الذي ينشّط الفيل الفاتح"),
          explanation: loc("Bc4+ gains tempo and activates the bishop aggressively!", "Fc4+ gagne un tempo décisif !", "النقلة Bc4+ تكسب وقتًا وتفعّل الفيل بقوة!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bc4+",
          opponentReplySan: "Kg6",
          explanation: loc("Your bishop dominates the center while Black's bishop stays passive.", "Votre fou domine pendant que celui des Noirs subit.", "فيلك يسيطر على الوسط بينما يبقى فيل الخصم سلبيًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kg3",
          explanation: loc("Prepare f4 to open even more lines for your monster bishop!", "Préparez f4 pour ouvrir encore plus de lignes !", "جهّز f4 لفتح أوتار إضافية لفيلك النشط!"),
        },
      ]
    ),
    makeNode(
      "sk_gb_3",
      "club",
      "S09",
      loc("Put Pawns Off Your Bishop's Color", "Placer vos pions sur l'autre couleur", "حرّر فيلك بوضع البيادق على اللون المخالف"),
      loc("Make smart pawn decisions in the ending", "Gérer intelligemment la couleur de ses pions", "اختر لون بيادقك بذكاء في النهاية"),
      "8/2bk4/1p3p2/p3p3/P2B4/4K3/1P3PPP/8 w - - 0 28",
      [
        {
          challengeType: "play_move",
          expectedSan: "Bc3",
          opponentReplySan: "Ke6",
          explanation: loc("Keep the bishop nimble attacking b6/f6 simultaneously.", "Gardez le fou mobile vers b6 et f6.", "أبقِ الفيل مرنًا يراقب b6 وf6 معًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "g4",
          opponentReplySan: "Bd6",
          explanation: loc("Expanding on light squares keeps your dark-squared bishop super free!", "Avancer sur cases blanches libère votre fou noir !", "الدفع على المربعات الفاتحة يترك فيلك الداكن حرًا تمامًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ke4",
          explanation: loc("Centralized king + unrestricted bishop = winning endgame!", "Roi central + fou libre = finale gagnante !", "ملك مركزي وفيل حر يضمنان الفوز بالنهاية!"),
        },
      ]
    ),
  ],

  skill_open_files: [
    makeNode(
      "sk_of_1",
      "beginner",
      "S10",
      loc("Claim the Open c-File", "Prendre la colonne c", "سيطر على عمود c المفتوح"),
      loc("Rooks belong on open files before the opponent grabs them", "Les tours dominent les colonnes ouvertes", "احتل الأعمدة المفتوحة قبل أن يسبقك الخصم"),
      "r2q1rk1/pp2bppp/4pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 12",
      [
        {
          challengeType: "play_move",
          expectedSan: "Rc1",
          opponentReplySan: "Rc8",
          conceptLine: loc("Seize the open c-file immediately before Black does!", "Occupez la colonne c avant les Noirs !", "احتل عمود c المفتوح قبل أن يسبقك الخصم!"),
          conceptArrow: { from: "a1", to: "c1" },
          explanation: loc("Rc1 creates pressure toward c6 and c7.", "Tc1 met la pression sur c6 et c7.", "النقلة Rc1 تضع الرخ على الطريق المفتوح."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qe2",
          opponentReplySan: "a6",
          explanation: loc("Connect both rooks cleanly to prepare doubling!", "Connectez vos tours pour les doubler.", "اربط الرخين معًا تمهيدًا لمضاعفتهما!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc2",
          explanation: loc("Rc2 makes space for Rfc1 to build a dominating battery!", "Tc2 prépare Tfc1 !", "النقلة Rc2 تفسح المجال للرخ الثاني لمضاعفة القوة!"),
        },
      ]
    ),
    makeNode(
      "sk_of_2",
      "amateur",
      "S10",
      loc("Open File Invasion Check", "Invasion sur la colonne ouverte", "اقتحام العمود المفتوح"),
      loc("Don't trade your sole active rook for a sleeping one", "Ne troquez pas une tour active", "لا تبادل رخك النشط برُخ خامل"),
      "3r2k1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2R3K1 w - - 0 22",
      [
        {
          challengeType: "spot_square",
          targetSquare: "c7",
          expectedSan: "Rc7",
          conceptLine: loc("White already owns the c-file — crash onto the 7th rank now!", "Envahissez immédiatement la 7e rangée !", "تمتلك العمود بالفعل — اقتحم الصف السابع الآن!"),
          conceptArrow: { from: "c1", to: "c7" },
          spotPrompt: loc("Tap the devastating 7th-rank square on the open c-file", "Touchez la case d'invasion en 7e rangée", "اضغط على مربع التوغل القاتل في الصف السابع"),
          explanation: loc("Rc7 attacks b7 and cuts Black's king off on the back rank!", "Tc7 attaque b7 et coupe le roi noir !", "النقلة Rc7 تهاجم b7 وتحبس الملك الأسود!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc7",
          opponentReplySan: "Rb8",
          explanation: loc("Black's rook is forced into miserable passive defense on b8.", "La tour noire est réduite à la passivité en b8.", "رخ الأسود أُجبر على دفاع بائس في b8."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          explanation: loc("Now bring your king up to the center completely unopposed!", "Approchez votre roi tranquillement !", "الآن ادفع ملكك إلى الوسط بلا أي مقاومة!"),
        },
      ]
    ),
    makeNode(
      "sk_of_3",
      "club",
      "S10",
      loc("Double Rooks on the Open File", "Doubler les tours", "مضاعفة الرخاخ لفرض الحسم"),
      loc("Stack two rooks to crush the enemy's only defender", "Empiler les deux tours pour déborder", "اضغط برخين معًا لتحطيم آخر مدافع"),
      "2rr2k1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 w - - 0 20",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Kf1",
          conceptLine: loc("Both sides control the c-file — stay flexible and avoid hanging back-rank mates!", "Gardez votre roi en sécurité contre les mats du couloir !", "أمّن ملكك ضد مات الصف الأخير قبل مضاعفة الرخاخ!"),
          planQuiz: {
            prompt: loc("Why centralize the king toward f1/e2 during heavy rook fights?", "Pourquoi approcher le roi pendant la bataille des tours ?", "لماذا نقرّب الملك في معركة الرخاخ على العمود المفتوح؟"),
            options: [
              { id: "a", label: loc("Avoid back-rank mates & ready the king for the endgame", "Éviter le mat du couloir et préparer la finale", "تجنب مات الصف الأخير وتجهيز الملك للنهاية"), isCorrect: true },
              { id: "b", label: loc("To hide the king behind the rook forever", "Pour cacher le roi derrière la tour", "لإخفاء الملك خلف الرخ طوال اللعب"), isCorrect: false },
            ],
          },
          explanation: loc("A safe, active king is the secret weapon of rook endings.", "Un roi actif et sûr est décisif en finale de tours.", "الملك الآمن النشط هو السلاح السري في نهايات الرخ."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          opponentReplySan: "Kf8",
          explanation: loc("Eliminating back-rank tactics keeps your rooks fearless.", "Plus aucune menace de mat du couloir !", "إزالة تهديد الصف الأخير تحرّر رخاخك بالكامل."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ke2",
          explanation: loc("Your king connects both rooks ready to dominate the center!", "Votre roi connecte et soutient vos deux tours !", "ملكك يربط الرخين ويسيطر على الوسط!"),
        },
      ]
    ),
  ],

  skill_rook_7th: [
    makeNode(
      "sk_r7_1",
      "beginner",
      "S11",
      loc("Invade the 7th Rank", "Infiltrer la 7e rangée", "التوغل للصف السابع"),
      loc("A single rook on the 7th is worth a pawn!", "Une tour en 7e vaut un pion !", "رخ واحد على الصف السابع يساوي بيدقًا كاملًا!"),
      "5rk1/pp3ppp/8/8/8/4P3/PP3PPP/2R3K1 w - - 0 22",
      [
        {
          challengeType: "spot_square",
          targetSquare: "c7",
          expectedSan: "Rc7",
          conceptLine: loc("Crash onto the 7th rank attacking b7 and f7 simultaneously!", "Enfoncez la 7e rangée pour attaquer b7 et f7 !", "توغّل إلى الصف السابع لتهاجم b7 وf7 معًا!"),
          conceptArrow: { from: "c1", to: "c7" },
          spotPrompt: loc("Tap the devastating 7th-rank invasion square", "Touchez la case d'infiltration en 7e", "اضغط على مربع التوغل المدمر في الصف السابع"),
          explanation: loc("c7 hits b7 and cuts off the Black king!", "c7 cible b7 et coupe le roi !", "مربع c7 يضرب b7 ويحبس الملك الأسود!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc7",
          opponentReplySan: "Rb8",
          explanation: loc("Rc7 immediately puts Black on passive defense.", "Tc7 paralyse la défense noire.", "الرخ على c7 يجبر الأسود على دفاع سلبي."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          explanation: loc("Bring your king up while Black's rook stays chained to b7!", "Avancez le roi pendant que la tour noire est figée !", "تقدّم بملكك بينما يظل رخ الخصم مقيّدًا بـ b7!"),
        },
      ]
    ),
    makeNode(
      "sk_r7_2",
      "amateur",
      "S11",
      loc("Eat Pawns Horizontally", "Manger les pions sur la 7e", "التهام البيادق على الصف السابع"),
      loc("Sweep across the 7th rank gobbling unprotected pawns", "Balayer la 7e rangée", "اكتسح بيادق الصف السابع واحدًا تلو الآخر"),
      "6k1/ppR2ppp/8/8/8/4P3/PP3PPP/5RK1 w - - 0 24",
      [
        {
          challengeType: "play_move",
          expectedSan: "Rxb7",
          opponentReplySan: "a5",
          explanation: loc("Rxb7 snatches the base pawn AND stays on the killer 7th rank!", "Txb7 gagne le pion en restant en 7e !", "الأخذ Bxb7 يكسب البيدق مع بقاء الرخ في الصف السابع!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rfb1",
          opponentReplySan: "g6",
          explanation: loc("Even threats of Rb8+ mate paralyze Black's king!", "La menace Tb8+ paralyse le roi noir !", "تهديد Rb8+ يشل حركة ملك الأسود تمامًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "R7b5",
          explanation: loc("R7b5 picks off the last queenside pawn next!", "T7b5 cible le dernier pion noir !", "النقلة R7b5 تصطاد آخر بيدق في جناح الوزير!"),
        },
      ]
    ),
    makeNode(
      "sk_r7_3",
      "club",
      "S11",
      loc("Pigs on the 7th!", "Les deux tours sur la 7e !", "رخّان على الصف السابع!"),
      loc("Double rooks on the 7th rank to create unstoppable mating nets", "Doubler les tours sur la 7e rangée", "ضع الرخين معًا على الصف السابع لصنع شبكة مات حتمية"),
      "5rk1/ppR2ppp/8/8/8/4P3/PP3PPP/2R3K1 w - - 0 25",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Rxb7",
          conceptLine: loc("Two rooks on the 7th rank are called 'Pigs on the 7th' — deadly against king & pawns!", "Deux tours en 7e sont redoutables !", "الرخان معًا في الصف السابع يحسمان الموقف فورًا!"),
          planQuiz: {
            prompt: loc("Why is a rook on the 7th rank so devastating?", "Pourquoi la 7e rangée est-elle si forte ?", "لماذا يُعدّ الرخ في الصف السابع مدمرًا؟"),
            options: [
              { id: "a", label: loc("It attacks unmoved pawns AND traps the enemy king on the 8th rank", "Elle attaque les pions et enferme le roi", "يهاجم البيادق ويحبس ملك الخصم في الصف الأخير"), isCorrect: true },
              { id: "b", label: loc("It prevents your opponent from castling in the endgame", "Elle empêche le roque en finale", "يمنع التبييت في نهاية الدور"), isCorrect: false },
            ],
          },
          explanation: loc("Cutting off the king while attacking pawns creates dual winning threats.", "Double menace sur les pions et le roi !", "الضغط المزدوج على الملك والبيادق يحسم الفوز."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rxb7",
          opponentReplySan: "Rd8",
          explanation: loc("Material falls like dominoes.", "Les pions tombent comme des dominos.", "البيادق تتساقط واحدًا تلو الآخر."),
        },
        {
          challengeType: "play_move",
          expectedSan: "g3",
          explanation: loc("g3 opens safe luft against back-rank mate before sweeping the board!", "g3 crée une case de fuite contre le mat du couloir !", "النقلة g3 تؤمّن متنفسًا للملك قبل حصد كل البيادق!"),
        },
      ]
    ),
  ],

  skill_color_complex: [
    makeNode(
      "sk_cc_1",
      "beginner",
      "S12",
      loc("Infiltrate the Dark Squares", "Infiltrer les cases noires", "اختراق المربعات الداكنة"),
      loc("When the g7 bishop disappears, f6/h6 turn deadly", "Sans le fou g7, f6 et h6 sont vulnérables", "بعد غياب فيل g7 تصبح f6 وh6 ثغرات قاتلة"),
      "r2q1rk1/pp3p1p/2p2np1/3p4/3P1B2/2N1P3/PP3PPP/R2Q1RK1 w - - 0 13",
      [
        {
          challengeType: "spot_square",
          targetSquare: "h6",
          expectedSan: "Bh6",
          conceptLine: loc("Sink your bishop right into the weakened dark-square hole h6!", "Plantez le fou dans le trou h6 !", "اغرس الفيل في مربع h6 الداكن الضعيف!"),
          conceptArrow: { from: "f4", to: "h6" },
          spotPrompt: loc("Tap the dark square right next to Black's exposed king", "Touchez la case noire faible près du roi noir", "اضغط على المربع الداكن الضعيف بجوار ملك الأسود"),
          explanation: loc("Bh6 paralyzes Black's dark squares around the king permanently.", "Fh6 paralyse les cases noires autour du roi.", "الفيل على h6 يشل دفاعات الملك الداكنة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bh6",
          opponentReplySan: "Re8",
          explanation: loc("Bh6 kicks the rook and leaves f6/g7 hopelessly weak.", "Fh6 chasse la tour et fragilise g7.", "النقلة Bh6 تطرد الرخ وتضعف g7 للأبد."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qf3",
          explanation: loc("Qf3 adds heavy pressure straight onto the dark-square f6/g7 complex!", "Df3 double la pression sur f6/g7 !", "النقلة Qf3 تضاعف الضغط على المربعات الداكنة f6/g7!"),
        },
      ]
    ),
    makeNode(
      "sk_cc_2",
      "amateur",
      "S12",
      loc("Dominate Light Squares", "Dominer les cases blanches", "السيطرة على المربعات الفاتحة"),
      loc("Fix enemy pawns on dark squares to claim every light square forever", "Fixer les pions noirs sur cases noires", "ثبّت بيادق الخصم على الداكن لتملك كل المربعات الفاتحة"),
      "r2q1rk1/pp2bppp/2p5/3p4/3P1B2/2N1P3/PP3PPP/R2Q1RK1 w - - 0 13",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Qd3",
          conceptLine: loc("When an opponent trades their fianchetto bishop, attack those color holes!", "Exploitez la couleur du fou disparu !", "عند غياب الفيل المدافع، اجتح نفس لون مربعاته!"),
          planQuiz: {
            prompt: loc("Which squares turn weakest when a player loses their g7 fianchetto bishop?", "Quelles cases s'affaiblissent sans le fou g7 ?", "أي مربعات تضعف بعد اختفاء فيل الـ g7؟"),
            options: [
              { id: "a", label: loc("The dark squares around the king (f6, g7, h6)", "Les cases noires (f6, g7, h6)", "المربعات الداكنة حول الملك (f6 وg7 وh6)"), isCorrect: true },
              { id: "b", label: loc("Only the a2/b2 squares on the opposite side", "Seulement les cases a2 et b2", "مربعات a2 وb2 البعيدة فقط"), isCorrect: false },
            ],
          },
          explanation: loc("Without its guardian bishop, the entire color complex collapses!", "Sans son fou gardien, toute la couleur s'effondre !", "بدون الفيل الحارس تنهار منظومة اللون بالكامل!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qd3",
          opponentReplySan: "Re8",
          explanation: loc("Qd3 prepares centralization and pressure along open diagonals.", "Dd3 prépare la pression sur les diagonales.", "النقلة Qd3 تجهّز الضغط على الأوتار المفتوحة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Be5",
          explanation: loc("Be5 locks down the central dark-square fortress!", "Fe5 verrouille le contrôle des cases noires !", "النقلة Be5 تثبّت حصن المربعات الداكنة في الوسط!"),
        },
      ]
    ),
    makeNode(
      "sk_cc_3",
      "club",
      "S12",
      loc("Plant the Knight on Weak Dark Squares", "Installer le cavalier sur cases faibles", "زرع الحصان في المربعات الضعيفة"),
      loc("Combine bishop + knight + queen against the same weak color", "Coordonner fou, cavalier et dame", "نسّق الفيل والحصان والوزير على نفس اللون الضعيف"),
      "r2q1rk1/pp3p1p/2p2npB/3p4/3P4/2N1PQ2/PP3PPP/R4RK1 w - - 2 15",
      [
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          opponentReplySan: "Re8",
          explanation: loc("Na4 routes smoothly toward the weak dark square c5!", "Ca4 vise la case noire faible c5 !", "النقلة Na4 تمهّد لاحتلال مربع c5 الداكن الضعيف!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc5",
          opponentReplySan: "Rb8",
          explanation: loc("From c5 the knight combines with Bh6 to strangle Black on both wings!", "Cc5 et Fh6 étranglent les Noirs !", "الحصان في c5 والفيل في h6 يخنقان الأسود على الجناحين!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rfc1",
          explanation: loc("Total dark-square domination across the entire board!", "Domination totale des cases noires !", "هيمنة مطلقة على كامل المربعات الداكنة!"),
        },
      ]
    ),
  ],

  // ===== GROUP 3: STRATEGY & CONVERSION (ALL 6 DEEPENED TO 3 NODES × 3 STEPS) =====
  skill_converting_advantage: [
    makeNode(
      "sk_ca_1",
      "beginner",
      "S13",
      loc("Take Free Central Material", "Encaisser avec calme", "احصد التفوق بهدوء"),
      loc("Don't rush fancy tactics when simple conversion wins", "Préférez la simplicité efficace", "لا تتسرع بتكتيكات خطرة حين يكون الكسب البسيط مضمونًا"),
      "4r1k1/pp3ppp/8/3p4/3P1N2/4P3/PP3PPP/3R2K1 w - - 0 24",
      [
        {
          challengeType: "spot_square",
          targetSquare: "d5",
          expectedSan: "Nxd5",
          conceptLine: loc("Take the undefended central pawn cleanly — zero counterplay!", "Gagnez le pion central sans contre-jeu !", "اكسب البيدق المركزي المعلّق بكل هدوء!"),
          conceptArrow: { from: "f4", to: "d5" },
          spotPrompt: loc("Tap the hanging Black pawn you can win cleanly", "Touchez le pion noir sans défense", "اضغط على البيدق الأسود المعلّق"),
          explanation: loc("Nxd5 picks up a free pawn while staying ultra centralized.", "Cxd5 gagne un pion en restant actif.", "الأخذ Nxd5 يكسب بيدقًا مع بقاء الحصان نشطًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nxd5",
          opponentReplySan: "Kf8",
          explanation: loc("Up a clean pawn with zero counterplay — textbook conversion!", "Un pion de plus sans contre-jeu adverse.", "بيدق إضافي نظيف بلا أي تعويض للخصم!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          explanation: loc("Bring your king toward the center right away to finish the win!", "Activez votre roi pour conclure !", "تقدّم بملكك فورًا نحو الوسط لحسم الفوز!"),
        },
      ]
    ),
    makeNode(
      "sk_ca_2",
      "amateur",
      "S13",
      loc("Deny Counterplay Before Simplifying", "Couper le contre-jeu", "اقطع آمال الخصم قبل التبسيط"),
      loc("Always neutralize the opponent's sole active piece when ahead", "Neutralisez la pièce active adverse", "حيّد آخر قطعة نشطة عند خصمك وأنت متقدم"),
      "r1r3k1/pp3ppp/4p3/3p4/3P4/3BPN2/PP3PPP/2R1R1K1 w - - 0 24",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Rxc8+",
          conceptLine: loc("When up material, trading off Black's lone active rook kills all hope!", "Échanger la tour active tue tout contre-jeu !", "عند التقدم بالمادة، تبديل رخ الخصم النشط ينهي كل آماله!"),
          planQuiz: {
            prompt: loc("What is the #1 rule for converting a material advantage?", "Quelle est la règle n°1 pour convertir un avantage ?", "ما القاعدة الأولى لتحويل التفوق المادي إلى فوز؟"),
            options: [
              { id: "a", label: loc("Eliminate counterplay & trade off active enemy pieces", "Éliminer le contre-jeu et simplifier", "إزالة فرص الخصم وتبديل قطعه النشطة"), isCorrect: true },
              { id: "b", label: loc("Create wild chaos around your own king", "Créer du chaos près de son propre roi", "إحداث فوضى خطيرة حول ملكك"), isCorrect: false },
            ],
          },
          explanation: loc("Calm simplification turns +1 into a guaranteed victory.", "Simplifier transforme +1 en victoire assurée.", "التبسيط الهادئ يحوّل الأفضلية إلى فوز مضمون."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rxc8+",
          opponentReplySan: "Rxc8",
          explanation: loc("Rxc8+ removes Black's active rook with check!", "Txc8+ élimine la tour active avec échec !", "النقلة Rxc8+ تتخلص من رخ الخصم النشط مع كش!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          explanation: loc("Bring your king toward the center while dominating every square!", "Centralisez votre roi pour conclure sans risque !", "قرّب ملكك من الوسط لحسم الفوز بأمان!"),
        },
      ]
    ),
    makeNode(
      "sk_ca_3",
      "club",
      "S13",
      loc("Centralize the King in Conversion", "Centraliser le roi pour gagner", "تفعيل الملك لحسم النهاية"),
      loc("Do not hurry — improve every piece and escort your extra pawn", "Améliorez votre roi sans vous presser", "لا تستعجل — فعّل ملكك وارفق بيدقك الإضافي"),
      "5k2/5ppp/4p3/3pP3/3P4/4K3/P4PPP/8 w - - 0 36",
      [
        {
          challengeType: "play_move",
          expectedSan: "Kd3",
          opponentReplySan: "f6",
          explanation: loc("Activating your king toward the center secures every entry square.", "Activer le roi sécurise toutes les cases d'entrée.", "تفعيل الملك يضمن السيطرة على مربعات الاختراق."),
        },
        {
          challengeType: "play_move",
          expectedSan: "f4",
          opponentReplySan: "Kf7",
          explanation: loc("f4 maintains your solid e5 wedge without allowing breaks.", "f4 consolide solidement e5.", "النقلة f4 تحفظ وتد e5 متماسكًا تمامًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "g4",
          explanation: loc("Calmly gain space on both wings — textbook no-rush conversion!", "Gagnez de l'espace sans hâte !", "اكسب المساحة بهدوء تام — تحويل نموذجي للأفضلية!"),
        },
      ]
    ),
  ],

  skill_prophylaxis: [
    makeNode(
      "sk_pr_1",
      "beginner",
      "S14",
      loc("Stop ...Bg4 Before It Pins", "Empêcher ...Fg4 avant le clouage", "امنع ...Bg4 قبل الربط"),
      loc("A quiet prophylactic pawn move stops your opponent's plan cold", "Un petit coup prophylactique évite bien des soucis", "نقلة وقائية صغيرة تقطع خطة الخصم تمامًا"),
      "r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9",
      [
        {
          challengeType: "spot_square",
          targetSquare: "h3",
          expectedSan: "h3",
          conceptLine: loc("Ask: what does Black want? ...Bg4! Stop it calmly before it happens.", "Empêchez ...Fg4 avec h3.", "اسأل: ماذا يريد خصمك؟ ...Bg4! امنعه بهدوء الآن!"),
          conceptArrow: { from: "h2", to: "h3" },
          spotPrompt: loc("Tap the prophylactic square that stops Black's ...Bg4 pin", "Touchez la case prophylactique contre ...Fg4", "اضغط على المربع الوقائي الذي يمنع ربط ...Bg4"),
          explanation: loc("h3 denies g4 AND creates safe luft for your king!", "h3 bloque g4 et offre une case de fuite !", "النقلة h3 تمنع الربط وتفتح متنفسًا آمنًا للملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "h3",
          opponentReplySan: "dxc4",
          explanation: loc("h3 leaves Black's c8 bishop short of good squares.", "h3 limite le fou c8 noir.", "النقلة h3 تضيّق خيارات فيل الأسود."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxc4",
          explanation: loc("Recapturing develops your bishop comfortably with zero pins!", "Fxc4 développe proprement sans clouage !", "استعادة البيدق تنشّط الفيل دون أي ربط!"),
        },
      ]
    ),
    makeNode(
      "sk_pr_2",
      "amateur",
      "S14",
      loc("Create Back-Rank Luft Early", "Créer une case de fuite tôt", "افتح متنفسًا للملك مبكرًا"),
      loc("Prevent sudden back-rank mate blunders before opening files", "Prévenir le mat du couloir", "امنع أخطار مات الصف الأخير قبل فتح الملفات"),
      "2r2rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2R2RK1 w - - 0 19",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "h3",
          conceptLine: loc("Ask yourself before every move: 'Does my opponent threaten anything on the 1st rank?'", "Vérifiez toujours les menaces de mat du couloir !", "اسأل دائمًا: هل هناك خطر على الصف الأخير؟"),
          planQuiz: {
            prompt: loc("What is the core habit of prophylactic thinking?", "Quel est le réflexe clé de la prophylaxie ?", "ما العادة الأساسية في التفكير الوقائي؟"),
            options: [
              { id: "a", label: loc("Ask 'What does my opponent want to do next?' before moving", "Demander 'Que veut mon adversaire ?'", "اسأل: ماذا يريد خصمي في نقلته القادمة؟"), isCorrect: true },
              { id: "b", label: loc("Ignore opponent threats and push only your own pawns", "Ignorer totalement les menaces adverses", "تجاهل تهديدات الخصم والتركيز على خطتك فقط"), isCorrect: false },
            ],
          },
          explanation: loc("One moment of prophylaxis prevents half of all tactical blunders!", "La prophylaxie évite la moitié des gaffes !", "لحظة وقاية واحدة تمنع نصف الأخطاء التكتيكية!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "h3",
          opponentReplySan: "h6",
          explanation: loc("h3 gives your king breathing room before entering the rook fight.", "h3 donne de l'air au roi avant le combat.", "النقلة h3 تؤمّن ملكك تمامًا قبل صراع الرخاخ."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rfd1",
          explanation: loc("Now your rooks can maneuver freely without fear of mate!", "Vos tours sont libres sans menace de mat !", "الآن تتحرك رخاخك بحرية تامة بلا خوف!"),
        },
      ]
    ),
    makeNode(
      "sk_pr_3",
      "club",
      "S14",
      loc("Stop ...b5 Queenside Expansion", "Bloquer ...b5 à l'aile dame", "أوقف توسع ...b5 في جناح الوزير"),
      loc("Clamp down on your opponent's break before it gains momentum", "Stopper la rupture adverse à la source", "أغلق كسر خصمك قبل أن يكتسب زخمًا"),
      "r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10",
      [
        {
          challengeType: "play_move",
          expectedSan: "a3",
          opponentReplySan: "a6",
          explanation: loc("a3 stops ...Nb4 attacking your prized d3 bishop — classic Petrosian prophylaxis!", "a3 stoppe ...Cb4 contre Fd3 !", "النقلة a3 تمنع ...Nb4 المزعجة ضد فيل d3!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc1",
          opponentReplySan: "Re8",
          explanation: loc("Prophylaxis + development = total harmony!", "Prophylaxie + développement = harmonie !", "وقاية مع انتشار تعطي تناغمًا كاملًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "h3",
          explanation: loc("Now ...Bg4 AND ...Nb4 are both permanently prevented!", "...Fg4 et ...Cb4 sont définitivement stoppés !", "الآن تم منع ...Bg4 و...Nb4 نهائيًا!"),
        },
      ]
    ),
  ],

  skill_art_of_exchanging: [
    makeNode(
      "sk_ex_1",
      "beginner",
      "S15",
      loc("Trade the Active Enemy Rook", "Échanger la tour active adverse", "تخلص من رخ الخصم النشط"),
      loc("When ahead, simplify heavy pieces cleanly", "Simplifiez les pièces lourdes", "عندما تتقدم بالمادة بسّط القطع الثقيلة"),
      "r1r3k1/pp3ppp/4p3/3p4/3P1N2/4P3/PP3PPP/2R1R1K1 w - - 0 24",
      [
        {
          challengeType: "spot_square",
          targetSquare: "c8",
          expectedSan: "Rxc8+",
          conceptLine: loc("Eliminate Black's active rook with check to cruise into a winning position!", "Échangez les tours avec échec !", "بادل الرخ مع كش للوصول لنهاية فائزة فورًا!"),
          conceptArrow: { from: "c1", to: "c8" },
          spotPrompt: loc("Tap the square where White simplifies with check", "Touchez la case d'échange avec échec", "اضغط على المربع الذي نبادل عليه الرخ مع كش"),
          explanation: loc("Rxc8+ strips away counterplay in one crisp move!", "Txc8+ supprime tout contre-jeu !", "التبادل بكش ينهي أي فرصة لخصمك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rxc8+",
          opponentReplySan: "Rxc8",
          explanation: loc("Rxc8+ forces the trade of active rooks immediately!", "Les tours s'échangent sous vos conditions !", "التبادل بكش يزيل رخ الخصم النشط فورًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          explanation: loc("Centralize your king immediately — calm, textbook simplification!", "Centralisez votre roi pour conclure calmement !", "فعّل ملكك نحو الوسط لحسم الفوز بهدوء!"),
        },
      ]
    ),
    makeNode(
      "sk_ex_2",
      "amateur",
      "S15",
      loc("Trade Passive for Active", "Échanger votre pièce passive", "بادل قطعتك الضعيفة بأفضل قطعة عند الخصم"),
      loc("Spot which enemy piece holds their entire defense together", "Éliminez la meilleure pièce adverse", "اعرف أفضل قطعة عند خصمك وتخلص منها بالتبادل"),
      "r2q1rk1/pp2bppp/2n1pn2/3p4/3P1B2/2NBPN2/PP3PPP/R2Q1RK1 w - - 2 10",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Ne5",
          conceptLine: loc("Always ask: 'If queens/bishops disappear, who benefits?'", "Demandez-vous qui profite de l'échange !", "اسأل دائمًا: من يستفيد من التبادل القادم؟"),
          planQuiz: {
            prompt: loc("Which piece trade is almost always a great positional idea?", "Quel échange est presque toujours excellent ?", "أي تبديل يُعدّ غالبًا فكرة استراتيجية ممتازة؟"),
            options: [
              { id: "a", label: loc("Trade your passive piece for your opponent's most active defender", "Votre pièce passive contre leur meilleure pièce", "قطعتك الخاملة مقابل أفضل قطعة مدافعة عند الخصم"), isCorrect: true },
              { id: "b", label: loc("Trade your best outpost knight for a locked bad bishop", "Votre meilleur cavalier contre un mauvais fou", "أفضل حصان متقدم مقابل فيل محبوس سيئ"), isCorrect: false },
            ],
          },
          explanation: loc("Compare remaining pieces after the trade, not just the captured ones!", "Regardez les pièces qui RESTENT sur l'échiquier !", "قيّم القطع التي ستبقى على الرقعة بعد التبادل!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          opponentReplySan: "Nxe5",
          explanation: loc("Offer a trade that opens diagonals or leaves you dominant!", "Proposez un échange qui vous laisse dominant !", "اعرض تبادلًا يتركك مسيطرًا على الوسط!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxe5",
          explanation: loc("Now your bishop owns e5 with menacing kingside pressure!", "Votre fou domine e5 vers l'aile roi !", "الآن يهيمن فيلك على e5 ويهدد جناح الملك!"),
        },
      ]
    ),
    makeNode(
      "sk_ex_3",
      "club",
      "S15",
      loc("Keep Pieces When Attacking", "Garder les pièces en attaquant", "تجنب التبادل أثناء الهجوم"),
      loc("The flip side of exchanging: avoid swaps while your attack rages", "Évitez les échanges pendant l'attaque", "الوجه الآخر للفن: لا تبادل قطعك وأنت تملك الهجوم"),
      "r1bq1rk1/pp2bppp/2n1pn2/3pP3/3P4/3B1N2/PP3PPP/RNBQ1RK1 w - - 1 9",
      [
        {
          challengeType: "play_move",
          expectedSan: "h4",
          opponentReplySan: "Ne4",
          explanation: loc("Keep attackers aimed at Black's king instead of trading off early!", "Gardez vos attaquants tournés vers le roi !", "أبقِ قطعك الهجومية مصوبة نحو الملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc3",
          opponentReplySan: "Nxc3",
          explanation: loc("Developing forces Black to make concessions around e4.", "Développer force des concessions autour de e4.", "الانتشار يجبر الأسود على التنازل."),
        },
        {
          challengeType: "play_move",
          expectedSan: "bxc3",
          explanation: loc("bxc3 strengthens d4 AND opens the b-file for future pressure!", "bxc3 blinde d4 et ouvre la colonne b !", "الأخذ بالبيدق يقوّي d4 ويفتح عمود b!"),
        },
      ]
    ),
  ],

  skill_space_advantage: [
    makeNode(
      "sk_sp_1",
      "beginner",
      "S16",
      loc("Expand Calmly Without Weakening", "Gagner de l'espace sereinement", "توسّع بهدوء وثبات"),
      loc("Build harmoniously around your space wedge on e5", "Développez autour de l'espace e5", "استثمر وتد e5 بنشر الفيل على الوتر الطويل d3"),
      "r1bq1rk1/pp1nbppp/2p1pn2/3pP3/3P4/2N2N2/PPP2PPP/R1BQKB1R w KQ - 0 8",
      [
        {
          challengeType: "spot_square",
          targetSquare: "d3",
          expectedSan: "Bd3",
          conceptLine: loc("More room lets your pieces swing straight toward Black's king!", "Plus d'espace facilite l'attaque du roi !", "المساحة تتيح لقطعك التوجه فورًا نحو ملك الخصم!"),
          conceptArrow: { from: "f1", to: "d3" },
          spotPrompt: loc("Tap the attacking diagonal square for White's light-squared bishop", "Touchez la case d'attaque du fou blanc", "اضغط على المربع الهجومي للفيل الفاتح"),
          explanation: loc("Bd3 eyes h7 while Black's pieces remain cramped.", "Fd3 vise h7 face aux Noirs à l'étroit.", "الفيل في d3 يصوّب نحو h7 والأسود مختنق."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bd3",
          opponentReplySan: "Ne8",
          explanation: loc("Black retreats passively — your space wedge crushes!", "Les Noirs reculent passivement !", "الأسود يتراجع بضيق ووتد e5 يخنقه!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "O-O",
          explanation: loc("Secure your king while Black stays cramped behind the 6th rank!", "Roquez tranquillement pendant que les Noirs étouffent !", "بيّت ملكك بينما تختنق قطع الأسود!"),
        },
      ]
    ),
    makeNode(
      "sk_sp_2",
      "amateur",
      "S16",
      loc("Avoid Trades With More Space", "Éviter les échanges avec l'espace", "تجنّب التبديلات حين تملك المساحة"),
      loc("Cramped defenders pray for trades — deny them!", "Le camp serré rêve d'échanges : refusez-les !", "الخصم المختنق يحلم بالتبديلات — احرمه منها!"),
      "r1bq1rk1/pp1nbppp/2p1p3/3pP3/3P1P2/2N2N2/PP4PP/R1BQKB1R w KQ - 0 9",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Bd3",
          conceptLine: loc("With extra space, keep pieces on the board so the rival army stays tangled!", "Gardez les pièces : les Noirs manquent de cases !", "مع تفوق المساحة احتفظ بالقطع لتزدحم قطع الخصم!"),
          planQuiz: {
            prompt: loc("You have a big space advantage — should you seek or avoid piece trades?", "Avec plus d'espace, faut-il chercher ou éviter les échanges ?", "حين تمتلك ميزة المساحة، هل تبحث عن التبديلات أم تتجنبها؟"),
            options: [
              { id: "a", label: loc("Avoid unnecessary trades so cramped enemy pieces stumble over each other", "Éviter les échanges pour étouffer l'adversaire", "تجنّب التبديلات لتبقى قطع الخصم مختنقة"), isCorrect: true },
              { id: "b", label: loc("Swap every piece quickly to free their position", "Échanger vite pour libérer leur jeu", "تبديل القطع بسرعة لتحرير خصمك"), isCorrect: false },
            ],
          },
          explanation: loc("Fewer pieces mean more room for the cramped side — keep the squeeze ON!", "Moins de pièces = plus de place pour le défenseur !", "قلة القطع تمنح المختنق حرية — أبقِ الحصار!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bd3",
          opponentReplySan: "c5",
          explanation: loc("Bd3 keeps kingside pressure boiling while defending d4 indirectly.", "Fd3 maintient la pression vers l'aile roi.", "النقلة Bd3 تبقي الضغط الهجومي مشتعلًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Be3",
          explanation: loc("Be3 reinforces d4 solidly preserving your huge space wedge!", "Fe3 blinde d4 et garde l'avantage d'espace !", "النقلة Be3 تحمي d4 وتصون ميزة المساحة!"),
        },
      ]
    ),
    makeNode(
      "sk_sp_3",
      "club",
      "S16",
      loc("Transfer Across Both Wings", "Transférer d'une aile à l'autre", "التحويل السريع بين الجناحين"),
      loc("Use your extra highways behind the center to swing pieces quickly", "Profiter des routes intérieures", "استغل المساحة لنقل قطعك سريعًا بين الجناحين"),
      "r1bq1rk1/pp1nbppp/2p1p3/3pP3/3P1P2/3B1N2/PP4PP/R1BQ1RK1 w - - 2 11",
      [
        {
          challengeType: "play_move",
          expectedSan: "Qc2",
          opponentReplySan: "h6",
          explanation: loc("Qc2 eyes h7 forcing a weakening pawn push around Black's king!", "Dc2 vise h7 et provoque ...h6 !", "النقلة Qc2 تجبر الأسود على إضعاف غطاء ملكه!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "g4",
          opponentReplySan: "c5",
          explanation: loc("Now your kingside space turns into a raging storm!", "Votre espace à l'aile roi se transforme en tempête !", "الآن تتحول مساحتك إلى عاصفة هجومية شاملة!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kh1",
          explanation: loc("Kh1 clears g1 for a decisive rook swing straight toward Black's king!", "Rh1 libère g1 pour la tour d'attaque !", "النقلة Kh1 تفتح g1 لانتقال الرخ نحو الملك!"),
        },
      ]
    ),
  ],

  skill_piece_coordination: [
    makeNode(
      "sk_coord_1",
      "beginner",
      "S17",
      loc("Improve the Worst Piece", "Améliorer la pièce la moins active", "فعّل القطعة الأقل نشاطًا"),
      loc("One great reroute beats three aimless pawn pushes", "Une manœuvre vaut trois coups de pion", "تحسين موقع قطعة واحدة يساوي ثلاث نقلات بيدق بلا هدف"),
      "r2q1rk1/pp2bppp/4pn2/3p4/3P4/3BP3/PP1N1PPP/R2Q1RK1 w - - 0 13",
      [
        {
          challengeType: "spot_square",
          targetSquare: "f3",
          expectedSan: "Nf3",
          conceptLine: loc("Bring the quiet d2 knight actively toward e5 and h7!", "Activez le cavalier vers f3 puis e5 !", "وجّه الحصان إلى f3 ومنها نحو e5!"),
          conceptArrow: { from: "d2", to: "f3" },
          spotPrompt: loc("Tap the active centralizing square for the d2 knight", "Touchez la case active pour le cavalier d2", "اضغط على المربع النشط لحصان d2"),
          explanation: loc("From f3 the knight coordinates beautifully with Bd3 toward e5!", "De f3 le cavalier coordonne avec Fd3.", "من f3 يتناغم الحصان مع الفيل نحو e5!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nf3",
          opponentReplySan: "Rc8",
          explanation: loc("Nf3 activates the piece immediately toward the heart of the board.", "Cf3 active immédiatement le cavalier.", "الحصان ينتقل فورًا إلى قلب الرقعة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          explanation: loc("Harmonious coordination — every White piece now aims at the kingside!", "Coordination parfaite vers l'aile roi !", "تناغم رائع — كل قطعك الآن تستهدف جناح الملك!"),
        },
      ]
    ),
    makeNode(
      "sk_coord_2",
      "amateur",
      "S17",
      loc("Connect Both Rooks", "Connecter les deux tours", "اربط الرخين معًا"),
      loc("Finish harmony so rooks defend each other and share open files", "Unir vos tours sur la première rangée", "اربط الرخين ليدعم كل منهما الآخر على الصف الأول"),
      "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 2 11",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "Qe2",
          conceptLine: loc("Every grandmaster asks: 'Which piece is still doing nothing?'", "Quelle pièce ne travaille pas encore ?", "اسأل كالأساتذة: ما القطعة التي لا تزال خاملة؟"),
          planQuiz: {
            prompt: loc("Which quiet move best improves overall army coordination?", "Quel coup améliore le mieux la coordination ?", "أي نقلة هادئة ترفع تناغم كامل الجيش؟"),
            options: [
              { id: "a", label: loc("Qe2 / Qd2 connecting both rooks for the central files", "De2 pour connecter les deux tours", "Qe2 لربط الرخين وتوجيههما للأعمدة الوسطية"), isCorrect: true },
              { id: "b", label: loc("Randomly pushing h3 and a3 back and forth", "Pousser h3 et a3 sans but", "دفع h3 وa3 بلا خطة"), isCorrect: false },
            ],
          },
          explanation: loc("Connected rooks multiply your tactical and positional power instantly.", "Des tours connectées multiplient votre force.", "ربط الرخين يضاعف قوتك التكتيكية والموضعية فورًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qe2",
          opponentReplySan: "a6",
          explanation: loc("Qe2 defends c2/b2, aims toward a6, AND unites both rooks!", "De2 unit les deux tours avec harmonie !", "النقلة Qe2 تربط الرخين بتناغم كامل!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rfd1",
          explanation: loc("Every single piece is now active and backing up the center!", "Toutes vos pièces travaillent ensemble !", "الآن كل قطعة في جيشك نشطة ومتناسقة!"),
        },
      ]
    ),
    makeNode(
      "sk_coord_3",
      "club",
      "S17",
      loc("Centralize the Queen Safely", "Centraliser la dame prudemment", "تمركز الوزير بأمان وتناغم"),
      loc("Back up pawns and minor pieces without inviting cheap tempos", "Soutenir vos pièces sans exposer la dame", "ادعم قطعك بالوزير دون تعريضه لهجمات سهلة"),
      "r2q1rk1/pp2bppp/4pn2/3p4/3P4/2NBPN2/PP2QPPP/R4RK1 w - - 4 12",
      [
        {
          challengeType: "play_move",
          expectedSan: "Rac1",
          opponentReplySan: "Rc8",
          explanation: loc("Rac1 brings the last passive rook onto the open c-file.", "Tac1 active la dernière tour passive.", "النقلة Rac1 تفعّل آخر رخ خامل على عمود c."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          opponentReplySan: "Nd7",
          explanation: loc("With every piece coordinated, Ne5 starts real threats!", "Tout est coordonné : Ce5 lance l'action !", "بعد اكتمال التناغم، تبدأ Ne5 التهديدات الفعلية!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "f4",
          explanation: loc("A textbook coordinated clamp — zero wasted moves!", "Une étreinte positionnelle parfaite !", "حصار موضعي نموذجي دون نقلة ضائعة واحدة!"),
        },
      ]
    ),
  ],

  skill_two_weaknesses: [
    makeNode(
      "sk_tw_1",
      "beginner",
      "S18",
      loc("Stretch the Defense", "Étirer la défense", "مدّد خطوط دفاع الخصم"),
      loc("One weakness can be defended — open a second front to win!", "Ouvrez un second front pour gagner !", "الضعف الواحد يمكن حمايته — افتح جبهة ثانية لتفوز!"),
      "r3r1k1/p4ppp/1p6/3p4/3P1P2/P5P1/1P4KP/2R1R3 w - - 0 30",
      [
        {
          challengeType: "spot_square",
          targetSquare: "e8",
          expectedSan: "Rxe8+",
          conceptLine: loc("Trade off the e-file rook first so your other rook invades the 7th!", "Échangez sur e8 puis envahissez la 7e !", "بادل على عمود e أولًا ليغزو رخك الآخر الصف السابع!"),
          conceptArrow: { from: "e1", to: "e8" },
          spotPrompt: loc("Tap the square where White simplifies with check before invading", "Touchez la case d'échange avec échec", "اضغط على المربع الذي نبادل عليه بكش قبل الغزو"),
          explanation: loc("Rxe8+ clears the defender so Rc7 hits both wings at once!", "Txe8+ ouvre la voie vers la 7e rangée !", "التبادل بكش يفتح الطريق لاقتحام الصف السابع!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rxe8+",
          opponentReplySan: "Rxe8",
          explanation: loc("Now Black's rook is tied down passively on the e-file!", "La tour noire est occupée sur e8 !", "الآن صار رخ الأسود مقيدًا في الصف الخلفي!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc7",
          explanation: loc("Rc7 attacks a7 AND eyes f7 — textbook two-weaknesses invasion!", "Tc7 attaque a7 ET vise f7 : double faiblesse !", "النقلة Rc7 تضرب a7 وتهدد f7 — مبدأ الضعفين بامتياز!"),
        },
      ]
    ),
    makeNode(
      "sk_tw_2",
      "amateur",
      "S18",
      loc("Create a Second Front", "Créer un second front", "افتح جبهة ثانية"),
      loc("Tie Black down on the queenside then expand on the kingside", "Fixer l'aile dame puis ouvrir l'aile roi", "ثبّت الخصم على جناح الوزير ثم هاجم جناح الملك"),
      "8/p4ppp/1p1k4/3p4/3P1P2/P2K2P1/1P5P/8 w - - 0 34",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "g4",
          conceptLine: loc("When a single weakness holds steady, march pawns on the opposite wing!", "Créez une seconde faiblesse sur l'autre aile !", "حين يصمد الضعف الأول، افتح جبهة ثانية على الجناح المقابل!"),
          planQuiz: {
            prompt: loc("Why is the Principle of Two Weaknesses so effective?", "Pourquoi le principe des deux faiblesses est-il si fort ?", "لماذا يُعدّ مبدأ الضعفين فتاكًا في النهايات؟"),
            options: [
              { id: "a", label: loc("A defender can hold one weak point, but cracks racing between two distant fronts", "La défense craque en courant entre deux fronts", "المدافع يصمد أمام جبهة واحدة لكنه ينهار بين جبهتين"), isCorrect: true },
              { id: "b", label: loc("It guarantees perpetual check every game", "Il assure l'échec perpétuel", "يضمن التعادل بالكش الدائم"), isCorrect: false },
            ],
          },
          explanation: loc("Stretching the rival king between distant wings wins countless endings!", "Étirer le roi adverse gagne d'innombrables finales !", "تشتيت الملك المدافع بين جناحين يحسم مئات النهايات!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "g4",
          opponentReplySan: "Kc6",
          explanation: loc("g4 starts the second front while Black watches the queenside.", "g4 ouvre le second front à l'aile roi.", "النقلة g4 تفتح الجبهة الثانية بوضوح."),
        },
        {
          challengeType: "play_move",
          expectedSan: "h4",
          explanation: loc("Keep expanding calmly until Black's pieces run out of squares!", "Poussez sereinement jusqu'à la rupture !", "واصل التمدد بهدوء حتى تنهار دفاعات الخصم!"),
        },
      ]
    ),
    makeNode(
      "sk_tw_3",
      "club",
      "S18",
      loc("Do Not Hurry — Switch Flanks", "Changer d'aile sans se presser", "بدّل الجناح بصبر وهدوء"),
      loc("Use zig-zag king maneuvers to overload the defending king", "Alterner les menaces pour épuiser la défense", "ناور بملكك بين الجبهتين لإرهاق الملك المدافع"),
      "8/p4ppp/1p1k4/3p1P2/3P2P1/P2K3P/1P6/8 w - - 0 36",
      [
        {
          challengeType: "play_move",
          expectedSan: "Ke3",
          opponentReplySan: "Kc6",
          explanation: loc("Shift your king smoothly toward the kingside threat!", "Glissez votre roi vers l'aile roi !", "حرّك ملكك بسلاسة نحو تهديدات جناح الملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf4",
          opponentReplySan: "Kd6",
          explanation: loc("Now Black's king has to scramble across the whole board!", "Le roi noir doit courir partout !", "الآن يُجبر ملك الأسود على الجري عبر كامل الرقعة!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "g5",
          explanation: loc("Opening lines on the kingside breaks the stretched defense cleanly!", "Ouvrir l'aile roi fait craquer la défense !", "فتح الجناح الثاني يحطّم الدفاع المنهك!"),
        },
      ]
    ),
  ],

  // ===== GROUP 4: ATTACK & DEFENSE =====
  skill_opposite_castling: [
    makeNode(
      "sk_oc_1",
      "beginner",
      "S19",
      loc("Start the Pawn Storm", "Lancer l'assaut de pions", "أطلق عاصفة البيادق"),
      loc("Push g4-g5 fast when kings stand on opposite flanks", "Poussez vite sur l'aile du roi adverse", "اندفع بسرعة نحو ملك الخصم في الجناح المقابل"),
      "r2q1rk1/ppp1bppp/2np1n2/4p3/4P3/2N1BQ2/PPPB1PPP/2KR3R w - - 4 10",
      [
        {
          challengeType: "spot_square",
          targetSquare: "g4",
          expectedSan: "g4",
          conceptLine: loc("Opposite castling means RACE! Launch g4 with tempo.", "Roques opposés = COURSE ! Lancez g4 !", "تبييت عكسي يعني سباق هجومي — ادفع g4 فورًا!"),
          conceptArrow: { from: "g2", to: "g4" },
          spotPrompt: loc("Tap the pawn-storm launch square attacking Black's castled side", "Touchez la case qui lance l'assaut", "اضغط على مربع انطلاق عاصفة البيادق"),
          explanation: loc("g4 threatens g5 blasting lines wide open at Black's king!", "g4 menace g5 vers le roi noir !", "النقلة g4 تهدد بفتح خطوط قاتلة نحو الملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "g4",
          opponentReplySan: "h6",
          explanation: loc("g4 races straight toward Black's pawn shield.", "g4 fonce vers le bouclier noir.", "عاصفة البيادق تنطلق بسرعة قصوى."),
        },
        {
          challengeType: "play_move",
          expectedSan: "g5",
          explanation: loc("g5 shreds the f6/h6 shields around Black's king!", "g5 ouvre l'attaque décisive !", "النقلة g5 تهدم درع الملك الأسود!"),
        },
      ]
    ),
    makeNode(
      "sk_oc_2",
      "amateur",
      "S19",
      loc("Use the Hook h6 to Open Lines", "Exploiter ...h6 pour ouvrir", "استثمر ...h6 لفتح الملفات"),
      loc("When Black creates a target on h6, hit it with h4-g5!", "Frappez le point d'accroche h6 !", "كلما قدّم الخصم ...h6 استهدفها فورًا بـ h4 وg5!"),
      "r2q1rk1/ppp1bpp1/2np1n1p/4p3/4P1P1/2N1BQ2/PPPB1P1P/2KR3R w - - 0 11",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "g5",
          conceptLine: loc("Opposite castling is decided by whoever rips open a file FIRST!", "Celui qui ouvre la colonne en premier gagne !", "الفائز في التبييت العكسي هو من يفتح العمود أولًا!"),
          planQuiz: {
            prompt: loc("In opposite-side castling, what usually matters MORE than 1 pawn?", "Aux roques opposés, qu'est-ce qui prime sur 1 pion ?", "في التبييت العكسي، ما الأهم غالبًا من بيدق واحد؟"),
            options: [
              { id: "a", label: loc("Speed (tempos) and opening files straight at the enemy king", "La vitesse et l'ouverture des colonnes vers le roi", "السرعة وفتح الأعمدة مباشرة نحو ملك الخصم"), isCorrect: true },
              { id: "b", label: loc("Grabbing a harmless pawn far from the king", "Prendre un pion loin du roi", "التقاط بيدق بعيد لا علاقة له بالهجوم"), isCorrect: false },
            ],
          },
          explanation: loc("Every single tempo in a mutual king race can be the difference between mate and mated!", "Chaque tempo compte dans la course au mat !", "كل نقلة واحدة تحسم من يعطي الكش مات أولًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "g5",
          opponentReplySan: "hxg5",
          explanation: loc("g5 rips the kingside wide open on the spot!", "g5 ouvre brutalement l'aile roi !", "النقلة g5 تمزّق جناح الملك فورًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxg5",
          explanation: loc("Active recapture piling straight toward the g-file and f6!", "Fxg5 active le fou sur la colonne ouverte !", "استعادة نشطة تزيد الضغط على الملك!"),
        },
      ]
    ),
    makeNode(
      "sk_oc_3",
      "club",
      "S19",
      loc("Bring the Rook Into the Storm", "Engager la tour dans l'assaut", "أدخِل الرخ في عاصفة الهجوم"),
      loc("Never leave rooks asleep on h1 after opening the g-file", "Activez la tour h1 sur la colonne g !", "لا تترك رخ h1 نائمًا بعد فتح عمود g"),
      "r2q1rk1/ppp1bpp1/2np1n2/4p3/4P3/2N1BQ2/PPPB1P1P/2KR2R1 w - - 0 13",
      [
        {
          challengeType: "play_move",
          expectedSan: "Bh6",
          opponentReplySan: "g6",
          explanation: loc("Bh6 attacks g7 threatening Qg3/Bxf8!", "Fh6 menace g7 directement !", "النقلة Bh6 تهدد g7 بشكل مباشر!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Bxf8",
          opponentReplySan: "Kxf8",
          explanation: loc("Cleanly win the exchange while Black's king stays wide open!", "Gain net de qualité sur un roi exposé !", "كسب الفرق النظيف ضد ملك مكشوف تمامًا!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "h4",
          explanation: loc("Keep storming with h4-h5 — never let the initiative cool off!", "Continuez h4-h5 sans ralentir !", "واصل الضغط بـ h4-h5 حتى الحسم!"),
        },
      ]
    ),
  ],

  skill_uncastled_king: [
    makeNode(
      "sk_uk_1",
      "beginner",
      "S20",
      loc("Pin Down the Center e-File", "Exploiter la colonne e", "استهدف عمود e المفتوح"),
      loc("Put a rook facing the uncastled king right away", "Placez la tour face au roi adverse", "ضع رخك في مواجهة ملك الخصم العالق في الوسط"),
      "r1bqkb1r/ppp2ppp/2np1n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 2 5",
      [
        {
          challengeType: "spot_square",
          targetSquare: "e1",
          expectedSan: "Re1",
          conceptLine: loc("Black's king is still stuck on e8 — line up your rook straight on e1!", "Le roi noir est encore en e8 : jouez Te1 !", "ملك الخصم ما زال عالقًا على e8 — اصطفّ بالرخ على e1!"),
          conceptArrow: { from: "f1", to: "e1" },
          spotPrompt: loc("Tap the central file square that x-rays Black's uncastled king", "Touchez la case qui vise le roi noir en e8", "اضغط على مربع العمود الذي يصوّب نحو ملك الخصم"),
          explanation: loc("Re1 prepares to rip open the center straight toward e8!", "Te1 prépare l'ouverture du centre vers e8 !", "النقلة Re1 تهدد بفتح الوسط مباشرة ضد الملك!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          opponentReplySan: "Be7",
          explanation: loc("Re1 exerts nagging central pressure immediately.", "Te1 exerce une pression centrale constante.", "النقلة Re1 تفرض ضغطًا مركزيًا مزعجًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "d4",
          explanation: loc("d4 blasts open the center while Black lags behind!", "d4 ouvre le centre pendant le retard noir !", "النقلة d4 تفتح الوسط قبل أن ينجو الملك!"),
        },
      ]
    ),
    makeNode(
      "sk_uk_2",
      "amateur",
      "S20",
      loc("Blast Open Central Lines", "Ouvrir le centre violemment", "فجّر الوسط ضد الملك المتأخر"),
      loc("Every pawn break multiplies when the rival king sits on e8", "Chaque rupture devient mortelle !", "كل كسر وسط يصبح قاتلًا حين يبقى الملك في e8"),
      "r1bqkb1r/ppp2ppp/2n2n2/4p3/3PP3/5N2/PPP2PPP/RNBQ1RK1 w kq - 0 5",
      [
        {
          challengeType: "plan_quiz",
          expectedSan: "dxe5",
          conceptLine: loc("When ahead in development vs an uncastled king, OPEN the center!", "En avance de développement, OUVREZ le centre !", "عند تفوقك في الانتشار ضد ملك غير مبيّت: افتح الوسط!"),
          planQuiz: {
            prompt: loc("Best principle when your king is castled and your opponent's king is stuck on e8?", "Meilleur principe face à un roi resté au centre ?", "ما أفضل قاعدة عندما تبيّت بينما يبقى ملك الخصم في الوسط؟"),
            options: [
              { id: "a", label: loc("Open central files (d4/e5/c4) immediately to reach the king", "Ouvrir vite les colonnes centrales", "افتح أعمدة الوسط فورًا للوصول إلى الملك"), isCorrect: true },
              { id: "b", label: loc("Close the center completely so Black castles safely", "Fermer le centre pour laisser le roi s'abriter", "إغلاق الوسط ليتمكن الخصم من التبييت بأمان"), isCorrect: false },
            ],
          },
          explanation: loc("Opening the center turns a lead in development into a crushing attack!", "Ouvrir le centre convertit l'avance de développement !", "فتح الوسط يحوّل تفوق الانتشار إلى هجوم ساحق!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "dxe5",
          opponentReplySan: "Nxe4",
          explanation: loc("dxe5 rips open the d-file facing Black's queen and king!", "dxe5 ouvre la colonne d face au roi !", "النقلة dxe5 تفتح عمود d مباشرة أمام الملك والوزير!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          explanation: loc("Re1 pins the knight right along the deadly e-file!", "Te1 cloue le cavalier sur la colonne e !", "النقلة Re1 تربط الحصان على عمود e القاتل!"),
        },
      ]
    ),
    makeNode(
      "sk_uk_3",
      "club",
      "S20",
      loc("Strike With Checks Along the e-File", "Frapper avec échec sur e", "اضرب بالكش على عمود e"),
      loc("Use pins and checks to keep Black's king stranded permanently", "Garder le roi noir bloqué au milieu", "استخدم الربط والكش لإبقاء الملك محاصرًا في الوسط"),
      "r1bqk1nr/ppp2ppp/2n5/4p3/2B1P3/5N2/PPP2PPP/RNBQ1RK1 w kq - 0 6",
      [
        {
          challengeType: "play_move",
          expectedSan: "Ng5",
          opponentReplySan: "Nh6",
          explanation: loc("Ng5 targets f7 right next to the stranded Black king!", "Cg5 vise f7 près du roi noir !", "النقلة Ng5 تستهدف نقطة f7 بجوار الملك العالق!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Qh5",
          opponentReplySan: "Qf6",
          explanation: loc("Qh5 heaps unbearable pressure onto f7 before Black can castle!", "Dh5 ajoute une pression terrible sur f7 !", "النقلة Qh5 تضاعف الضغط على f7 قبل أن يبيّت الأسود!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc3",
          explanation: loc("Every single piece rushes into the central king hunt!", "Toutes les pièces participent à la chasse au roi !", "كل قطعة في جيشك تنقضّ على الملك في الوسط!"),
        },
      ]
    ),
  ],

  skill_exchange_sacrifice: [
    makeNode(
      "sk_es_1",
      "beginner",
      "S21",
      loc("When to Sacrifice the Exchange", "Quand sacrifier la qualité", "متى تكون تضحية الفرق رابحة"),
      loc("Petrosian's golden positional weapon explained cleanly", "L'arme positionnelle favorite de Petrosian", "افهم سلاح بتروسيان الموضعي الخطير"),
      "r4rk1/pp1qbppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R4RK1 w - - 0 14",
      [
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
          explanation: loc("Permanent positional compensation crushes passive rooks!", "Une compensation durable écrase les tours passives !", "التعويض الموضعي الدائم يسحق الرخاخ الخاملة!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rac1",
          opponentReplySan: "Rac8",
          explanation: loc("Build maximum pressure on c-file squares first.", "Accumulez la pression sur la colonne c.", "ابْنِ أقصى ضغط على عمود c أولًا."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          explanation: loc("Na4 aims straight at c5 to launch positional threats!", "Ca4 vise c5 pour lancer la pression !", "الحصان في a4 يمهّد للضغط الموضعي على c5!"),
        },
      ]
    ),
    makeNode(
      "sk_es_2",
      "amateur",
      "S21",
      loc("Build Compensation First", "Préparer la compensation", "جهّز التعويض الموضعي أولًا"),
      loc("Centralize your knight before unleashing positional sacrifices", "Centralisez le cavalier avant tout sacrifice", "مركز حصانك جيدًا قبل أي تضحية فرق"),
      "r1bq1rk1/pp2bppp/2np4/4p3/4P3/2N1BN2/PPPQ1PPP/R3R1K1 w - - 2 12",
      [
        {
          challengeType: "play_move",
          expectedSan: "Nd5",
          opponentReplySan: "Be6",
          explanation: loc("Nd5 locks down a monster outpost in the center!", "Cd5 occupe l'avant-poste central !", "النقلة Nd5 تسيطر على نقطة ارتكاز قوية في الوسط!"),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rad1",
          opponentReplySan: "Re8",
          explanation: loc("Rad1 brings every heavy piece straight into the fight.", "Tad1 engage toutes vos pièces lourdes.", "النقلة Rad1 تُدخل الرخين في قلب المعركة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "c4",
          explanation: loc("c4 cements your d5 outpost with crushing long-term pressure!", "c4 blinde l'avant-poste d5 durablement !", "النقلة c4 تثبّت حصان d5 بضغط دائم!"),
        },
      ]
    ),
    makeNode(
      "sk_es_3",
      "club",
      "S21",
      loc("Spot the Target Exchange Sac", "Repérer la cible du sacrifice", "حدّد هدف تضحية الفرق"),
      loc("Aim rooks at dominant defending minor pieces", "Visez la pièce maîtresse de la défense", "صوّب رخاخك نحو أفضل قطعة خفيفة مدافعة"),
      "r2qr1k1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2QR1K1 w - - 0 13",
      [
        {
          challengeType: "spot_square",
          targetSquare: "c1",
          expectedSan: "Rc1",
          conceptLine: loc("Line up rooks on the c-file where classic exchange sacrifices occur!", "Placez la tour sur la colonne c !", "اصطفّ بالرخ على عمود c حيث تكثر تضحيات الفرق الشهيرة!"),
          conceptArrow: { from: "a1", to: "c1" },
          spotPrompt: loc("Tap the open c-file square to prepare rook activity", "Touchez la case de la colonne ouverte c", "اضغط على مربع عمود c المفتوح"),
          explanation: loc("Rc1 controls the queenside highway ahead of tactical strikes.", "Tc1 contrôle la colonne c avant les frappes.", "النقلة Rc1 تسيطر على العمود المفتوح تمهيدًا للحسم."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Rc1",
          opponentReplySan: "Rc8",
          explanation: loc("Control of open files creates tactical exchange-sacrifice chances.", "La colonne c crée des opportunités tactiques.", "السيطرة على الأعمدة تصنع فرص التضحية الرابحة."),
        },
        {
          challengeType: "play_move",
          expectedSan: "Na4",
          explanation: loc("Na4 pressures c5 and puts Black's defense under real strain!", "Ca4 met la défense noire sous pression !", "الحصان في a4 يضغط على c5 ويرهق دفاع الخصم!"),
        },
      ]
    ),
  ],
};
