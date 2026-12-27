import {
  ENDGAMES_PATH_TIERS,
  FUNDAMENTALS_PATH_TIERS,
  type OpeningCourseDefinition,
} from "./openingCourses";

/**
 * Single unified Lotus-style progressive Fundamentals path:
 * Start -> Beginner -> Amateur -> Club (14 lessons, starting cleanly at 0%).
 */
export const FUNDAMENTALS_PATH_COURSE: OpeningCourseDefinition = {
  id: "fundamentals_path",
  eco: "F00",
  playerColor: "w",
  category: "fundamentals",
  pathTiers: FUNDAMENTALS_PATH_TIERS,
  previewMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4"],
  previewArrow: { from: "e4", to: "d5" },
  title: {
    en: "Fundamentals Path",
    fr: "Parcours des bases",
    ar: "مسار الأساسيات",
  },
  subtitle: {
    en: "Master chess from your very first move to club-level strategy",
    fr: "Maîtrisez les échecs du premier coup jusqu'au niveau club",
    ar: "تعلّم أساسيات الشطرنج خطوة بخطوة من الصفر حتى مستوى الأندية",
  },
  tierBanners: {
    start: {
      en: "Start, Section 1 — Opening Principles & Activity",
      fr: "Départ, Section 1 — Principes d'ouverture et activité",
      ar: "البداية، القسم 1 — القواعد الذهبية للافتتاح والنشاط",
    },
    beginner: {
      en: "Beginner, Section 2 — Center, Safety & Protection",
      fr: "Débutant, Section 2 — Centre, sécurité et défense",
      ar: "مبتدئ، القسم 2 — الوسط، أمان الملك وحماية القطع",
    },
    amateur: {
      en: "Amateur, Section 3 — Outposts, Files & Pawn Breaks",
      fr: "Amateur, Section 3 — Avant-postes, colonnes et ruptures",
      ar: "هاوٍ، القسم 3 — القواعد المتقدمة، الأعمدة المفتوحة وكسر البيادق",
    },
    club: {
      en: "Club, Section 4 — Coordination, Prophylaxis & Attack",
      fr: "Club, Section 4 — Coordination, prophylaxie et attaque",
      ar: "متقدم، القسم 4 — التنسيق، الوقاية والهجوم على الملك",
    },
  },
  nodes: [
    // ======================= START (3 lessons) =======================
    {
      id: "fp_s1",
      tier: "start",
      eco: "F01",
      title: {
        en: "The 3 Golden Rules",
        fr: "Les 3 règles d'or",
        ar: "القواعد الذهبية الثلاث للافتتاح",
      },
      subtitle: {
        en: "Center, development, and king safety in three crisp moves",
        fr: "Centre, développement et sécurité du roi",
        ar: "الوسط، نشر القطع، وأمان الملك في نقلات حاسمة",
      },
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "e4",
          opponentReplySan: "e5",
          conceptLine: {
            en: "Rule 1: Stake a claim in the center immediately.",
            fr: "Règle 1 : occupez le centre dès le premier coup.",
            ar: "القاعدة 1: سيطر على وسط الرقعة منذ النقلة الأولى.",
          },
          conceptArrow: { from: "e2", to: "e4" },
          explanation: {
            en: "1.e4 opens lines for both your queen and light-squared bishop.",
            fr: "1.e4 libère immédiatement la dame et le fou.",
            ar: "1.e4 تفتح المسار للوزير والفيل الفاتح معًا.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nf3",
          opponentReplySan: "Nc6",
          conceptLine: {
            en: "Rule 2: Develop knights toward the center with a threat.",
            fr: "Règle 2 : développez un cavalier vers le centre en menaçant e5.",
            ar: "القاعدة 2: انشر الحصان نحو الوسط مع تهديد بيدق e5.",
          },
          explanation: {
            en: "Nf3 develops smoothly, eyes d4 & e5, and prepares castling.",
            fr: "Cf3 développe harmonieusement et prépare le roque.",
            ar: "النقلة Nf3 تنشر الحصان وتستعد للتبييت.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bc4",
          opponentReplySan: "Bc5",
          explanation: {
            en: "Bc4 clears the kingside so your king can castle safely next move.",
            fr: "Fc4 dégage l'aile roi pour roquer en sécurité.",
            ar: "Bc4 تفرغ جناح الملك لتبييت آمن في النقلة التالية.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "O-O",
          conceptLine: {
            en: "Rule 3: Castle early to tuck your king away and activate the rook!",
            fr: "Règle 3 : roquez tôt pour protéger le roi et activer la tour !",
            ar: "القاعدة 3: بيّت مبكرًا لحماية الملك وتفعيل الرخ!",
          },
          explanation: {
            en: "All three golden rules completed by move 4!",
            fr: "Les trois règles d'or sont respectées dès le 4e coup !",
            ar: "أتممت القواعد الذهبية الثلاث في أول 4 نقلات!",
          },
        },
      ],
    },
    {
      id: "fp_s2",
      tier: "start",
      eco: "F02",
      title: {
        en: "Piece Activity",
        fr: "Activité des pièces",
        ar: "نشاط القطع والسيطرة",
      },
      subtitle: {
        en: "Put bishops and rooks on open diagonals and files",
        fr: "Placez fous et tours sur des lignes ouvertes",
        ar: "ضع الأفيال والأرخاخ على الأوتار والأعمدة المفتوحة",
      },
      setupFen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Bg5",
          conceptLine: {
            en: "Every piece needs an active job — look at the pinned f6 knight!",
            fr: "Chaque pièce doit être active : clouez le cavalier f6 !",
            ar: "كل قطعة تحتاج مهمة نشطة — انظر إلى ربط الحصان في f6!",
          },
          planQuiz: {
            prompt: {
              en: "Which move activates your last undeveloped minor piece best?",
              fr: "Quel coup active au mieux votre dernière pièce mineure ?",
              ar: "أي نقلة تنشّط آخر قطعة خفيفة لديك بأفضل شكل؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "Develop Bg5 pinning the f6 knight to the queen",
                  fr: "Développer Fg5 en clouant le cavalier f6",
                  ar: "تطوير الفيل إلى g5 لربط الحصان f6 بالوزير",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Shuffle a3 passively without developing",
                  fr: "Jouer a3 passivement",
                  ar: "لعب a3 ببطء دون نشر أي قطعة",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Bg5 creates instant tension and connects your rooks next.",
            fr: "Fg5 crée une pression immédiate et relie les tours.",
            ar: "النقلة Bg5 تصنع ضغطًا فوريًا وتساعد على ربط الأرخاخ.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bg5",
          opponentReplySan: "h6",
          explanation: {
            en: "Bg5 puts real pressure on Black's coordination.",
            fr: "Fg5 gêne immédiatement la coordination noire.",
            ar: "الفيل في g5 يضغط بقوة على تنسيق قطع الأسود.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bh4",
          explanation: {
            en: "Keeping the pin alive maintains maximum piece activity!",
            fr: "Maintenir le clouage conserve toute l'activité du fou !",
            ar: "إبقاء الربط يحافظ على أقصى نشاط للفيل!",
          },
        },
      ],
    },
    {
      id: "fp_s3",
      tier: "start",
      eco: "F03",
      title: {
        en: "Attackers vs Defenders",
        fr: "Attaquants et défenseurs",
        ar: "حساب المهاجمين والمدافعين",
      },
      subtitle: {
        en: "Always count twice before capturing or leaving a piece hanging",
        fr: "Comptez toujours avant de capturer ou de défendre",
        ar: "احسب عدد المهاجمين والمدافعين قبل كل أخذ أو تبديل",
      },
      setupFen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "e5",
          expectedSan: "Nc3",
          conceptLine: {
            en: "e5 is attacked once (Nf3) and defended once (Nc6) — develop while guarding e4!",
            fr: "e5 est attaqué une fois et défendu une fois : développez tout en protégeant e4.",
            ar: "مربع e5 مهاجَم مرة ومدافَع عنه مرة — انشر قطعة تحمي e4.",
          },
          conceptArrow: { from: "b1", to: "c3" },
          spotPrompt: {
            en: "Tap the pawn currently attacked by White's f3 knight",
            fr: "Touchez le pion attaqué par le cavalier f3",
            ar: "اضغط على البيدق المهاجَم من حصانك في f3",
          },
          explanation: {
            en: "Counting attackers vs defenders prevents painful blunders!",
            fr: "Compter les attaquants évite les gaffes coûteuses !",
            ar: "عدّ المهاجمين والمدافعين يحميك من الخسائر المجانية!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc3",
          opponentReplySan: "d6",
          explanation: {
            en: "Nc3 develops a piece AND defends e4 solidly.",
            fr: "Cc3 développe une pièce tout en défendant e4.",
            ar: "Nc3 تطوّر الحصان وتحمي بيدق e4 بإحكام.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "d3",
          explanation: {
            en: "Now e4 is doubly protected and your dark bishop awakens!",
            fr: "Maintenant e4 est solidement soutenu et le fou c1 s'ouvre !",
            ar: "الآن أصبح e4 محميًا مرتين وفتح الطريق أمام الفيل الأسود!",
          },
        },
      ],
    },

    // ======================= BEGINNER (4 lessons) =======================
    {
      id: "fp_b1",
      tier: "beginner",
      eco: "F04",
      title: {
        en: "Center Control",
        fr: "Contrôle du centre",
        ar: "السيطرة الكاملة على الوسط",
      },
      subtitle: {
        en: "Build the ideal two-pawn central duo when Black allows it",
        fr: "Installez le duo central idéal e4+d4",
        ar: "ابنِ الثنائي المركزي المثالي e4 وd4 متى سنحت الفرصة",
      },
      setupFen: "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "d4",
          opponentReplySan: "exd4",
          conceptLine: {
            en: "Challenge Black's center immediately with d4!",
            fr: "Frappez immédiatement le centre noir avec d4 !",
            ar: "اضرب وسط الأسود فورًا بنقلة d4!",
          },
          conceptArrow: { from: "d2", to: "d4" },
          explanation: {
            en: "d4 creates massive space and frees your c1 bishop.",
            fr: "d4 gagne de l'espace et ouvre la diagonale du fou.",
            ar: "d4 تمنحك مساحة كبيرة وتفتح وتر الفيل الأسود.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nxd4",
          opponentReplySan: "Nf6",
          explanation: {
            en: "Recapture with the knight to keep a dominant central outpost.",
            fr: "Reprenez du cavalier pour dominer le centre.",
            ar: "أعِد الأخذ بالحصان للبقاء مهيمنًا على قلب الرقعة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nc3",
          explanation: {
            en: "Develop harmoniously while protecting your e4 pawn!",
            fr: "Développez en protégeant votre pion e4 !",
            ar: "تطوير متناسق مع حماية كاملة لبيدق e4!",
          },
        },
      ],
    },
    {
      id: "fp_b2",
      tier: "beginner",
      eco: "F05",
      title: {
        en: "Early Castling & Safety",
        fr: "Roque précoce et sécurité",
        ar: "التبييت المبكر وأمان الملك",
      },
      subtitle: {
        en: "Get your king off the open e-file before tactics strike",
        fr: "Éloignez votre roi de la colonne e avant les tactiques",
        ar: "أبعد ملكك عن عمود e المفتوح قبل بدء التكتيكات",
      },
      setupFen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "O-O",
          opponentReplySan: "O-O",
          conceptLine: {
            en: "Never delay castling when both knights and bishops are out.",
            fr: "Ne tardez jamais à roquer une fois l'aile roi dégagée.",
            ar: "لا تؤخّر التبييت أبدًا بعد فراغ جناح الملك.",
          },
          conceptArrow: { from: "e1", to: "g1" },
          explanation: {
            en: "Your king is safe behind three pawns and your rook joins the e-file!",
            fr: "Votre roi est à l'abri et la tour se prépare pour la colonne e !",
            ar: "ملكك الآن محمي خلف ثلاثة بيادق ورخك جاهز لعمود e!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "d3",
          opponentReplySan: "d6",
          explanation: {
            en: "d3 reinforces e4 and opens the dark-squared bishop cleanly.",
            fr: "d3 consolide e4 et libère le fou c1.",
            ar: "d3 تحصّن e4 وتفتح المسار للفيل الآخر.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "c3",
          explanation: {
            en: "Preparing d4 while keeping your king completely secure!",
            fr: "Vous préparez d4 avec un roi parfaitement en sécurité !",
            ar: "تحضير ممتاز لـ d4 مع بقاء ملكك بأمان تام!",
          },
        },
      ],
    },
    {
      id: "fp_b3",
      tier: "beginner",
      eco: "F06",
      title: {
        en: "Avoid Early Queen Traps",
        fr: "Éviter les sorties précoces de dame",
        ar: "تجنّب إخراج الوزير مبكرًا",
      },
      subtitle: {
        en: "Punish premature queen raids with fast developing tempos",
        fr: "Punissez les raids de dame avec des coups de développement",
        ar: "عاقِب خروج الوزير المبكر بتطوير سريع يكسب النقلات",
      },
      setupFen: "rnb1kbnr/pppp1ppp/8/4p3/4P2q/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Nc3",
          opponentReplySan: "Bc5",
          conceptLine: {
            en: "Defend e4 smoothly with Nc3 — don't weaken your kingside with g3?? (Qxe4+!).",
            fr: "Défendez e4 par Cc3 — évitez g3?? qui perd la tour après Dxe4+ !",
            ar: "احمِ e4 بـ Nc3 وتجنّب g3?? التي تخسر الرخ بعد Qxe4+!",
          },
          explanation: {
            en: "Nc3 defends e4 cleanly and develops a piece with zero weaknesses.",
            fr: "Cc3 défend e4 sans créer la moindre faiblesse.",
            ar: "النقلة Nc3 تحمي e4 وتطوّر حصانًا دون أي ضعف.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "g3",
          opponentReplySan: "Qf6",
          explanation: {
            en: "NOW g3 hits the queen with tempo because e4 is safely protected!",
            fr: "MAINTENANT g3 attaque la dame car e4 est bien gardé !",
            ar: "الآن فقط نطرد الوزير بـ g3 بأمان لأن e4 محمي تمامًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nf3",
          explanation: {
            en: "Nf3 blocks the f2 mate threat and builds a crushing lead in development!",
            fr: "Cf3 pare le mat en f2 avec une énorme avance de développement !",
            ar: "Nf3 توقف تهديد المات في f2 وتمنحك تفوقًا ساحقًا في التطور!",
          },
        },
      ],
    },
    {
      id: "fp_b4",
      tier: "beginner",
      eco: "F07",
      title: {
        en: "Protect Loose Pieces",
        fr: "Protéger les pièces en l'air",
        ar: "حماية القطع المكشوفة",
      },
      subtitle: {
        en: "Spot undefended pieces before forks and double attacks strike",
        fr: "Repérez les pièces non protégées avant les fourchettes",
        ar: "تعرّف على القطع غير المحمية قبل وقوع الشوكات والهجوم المزدوج",
      },
      setupFen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "f7",
          expectedSan: "d3",
          conceptLine: {
            en: "Spot the weak square guarded only by Black's king: f7!",
            fr: "Repérez la case faible défendue seulement par le roi : f7 !",
            ar: "حدد المربع الأضعف في معسكر الأسود المحمي بالملك فقط: f7!",
          },
          conceptArrow: { from: "c4", to: "f7" },
          spotPrompt: {
            en: "Tap Black's weakest opening square guarded only by the king",
            fr: "Touchez la case noire la plus vulnérable",
            ar: "اضغط على أضعف مربع في افتتاح الأسود",
          },
          explanation: {
            en: "Knowing which squares and pieces are loosely defended drives every tactic.",
            fr: "Repérer les cibles vulnérables est la base de toute tactique.",
            ar: "معرفة المربعات المكشوفة هي مفتاح كل تكتيك ناجح.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "d3",
          opponentReplySan: "Be7",
          explanation: {
            en: "Reinforce e4 solidly so no center piece hangs loosely.",
            fr: "Consolidez e4 pour qu'aucune pièce ne reste en l'air.",
            ar: "حصّن e4 حتى لا تبقى أي قطعة عرضة للخطر.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "O-O",
          explanation: {
            en: "Solid, defended, and castled — textbook beginner mastery!",
            fr: "Solide, protégé et roqué — un jeu exemplaire !",
            ar: "بناء متين، قطع محمية، وملك آمن!",
          },
        },
      ],
    },

    // ======================= AMATEUR (4 lessons) =======================
    {
      id: "fp_a1",
      tier: "amateur",
      eco: "F08",
      title: {
        en: "Outposts & Weak Squares",
        fr: "Avant-postes et cases faibles",
        ar: "المربعات الضعيفة والقواعد المتقدمة",
      },
      subtitle: {
        en: "Plant a knight on a permanent hole no enemy pawn can kick",
        fr: "Installez un cavalier sur une case imprenable",
        ar: "ازرع حصانك في مربع قوي لا تستطيع بيادق الخصم طرده منه",
      },
      setupFen: "r2q1rk1/pp2bppp/2npbn2/4p3/4P3/2NP1N2/PPPBQPPP/R4RK1 w - - 2 10",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "d5",
          expectedSan: "Nd5",
          conceptLine: {
            en: "Look right in front of Black's d7-less center — d5 is a dream outpost!",
            fr: "Regardez d5 : un avant-poste de rêve pour votre cavalier !",
            ar: "انظر إلى المربع d5 — نقطة ارتكاز مثالية لحصانك!",
          },
          conceptArrow: { from: "c3", to: "d5" },
          spotPrompt: {
            en: "Tap the dominant central outpost square for your c3 knight",
            fr: "Touchez la case d'avant-poste idéale pour le cavalier c3",
            ar: "اضغط على المربع الأمامي المثالي لحصان c3",
          },
          explanation: {
            en: "An active central knight radiates power across eight squares!",
            fr: "Un cavalier central domine huit cases vitales !",
            ar: "الحصان في الوسط يهيمن على 8 مربعات حيوية!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nd5",
          opponentReplySan: "Bxd5",
          explanation: {
            en: "Even if Black trades off the outpost knight, you gain a crushing pawn wedge!",
            fr: "Même si les Noirs échangent, vous gagnez un pion d5 écrasant !",
            ar: "حتى لو بدّل الأسود الحصان، تحصل على بيدق ساحق في d5!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "exd5",
          explanation: {
            en: "exd5 kicks Black's c6 knight and wins permanent central space!",
            fr: "exd5 chasse le cavalier c6 et gagne un espace durable !",
            ar: "exd5 تطرد حصان c6 وتمنحك تفوقًا مكانيًا دائمًا!",
          },
        },
      ],
    },
    {
      id: "fp_a2",
      tier: "amateur",
      eco: "F09",
      title: {
        en: "Open Files & Rooks",
        fr: "Colonnes ouvertes et tours",
        ar: "الأعمدة المفتوحة وسيطرة الأرخاخ",
      },
      subtitle: {
        en: "Double or claim open files to invade the enemy 7th rank",
        fr: "Contrôlez les colonnes ouvertes pour envahir la 7e rangée",
        ar: "استحوذ على العمود المفتوح للتسلل إلى الصف السابع",
      },
      setupFen: "r4rk1/pp3ppp/2n1pn2/8/3P4/4PN2/PP3PPP/R3R1K1 w - - 0 14",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "c1",
          expectedSan: "Rac1",
          conceptLine: {
            en: "Claim the completely open c-file right away with your rook!",
            fr: "Emparez-vous immédiatement de la colonne c ouverte !",
            ar: "استحوذ على عمود c المفتوح فورًا برخك!",
          },
          conceptArrow: { from: "a1", to: "c1" },
          spotPrompt: {
            en: "Tap the open file square where your a1 rook belongs",
            fr: "Touchez la case de la colonne ouverte pour la tour a1",
            ar: "اضغط على مربع العمود المفتوح الأنسب لرخك",
          },
          explanation: {
            en: "Rooks belong on open and half-open files where they slice deep.",
            fr: "Les tours règnent sur les colonnes ouvertes.",
            ar: "مكان الأرخاخ الطبيعي هو الأعمدة المفتوحة وشبه المفتوحة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Rac1",
          opponentReplySan: "Rac8",
          explanation: {
            en: "Now contest control firmly without retreating.",
            fr: "Maintenez la pression sur la colonne c.",
            ar: "حافظ على ضغطك القوي على عمود c.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Ne5",
          explanation: {
            en: "Ne5 combines open-file pressure with a brutal outpost attacking c6!",
            fr: "Ce5 associe la colonne ouverte à la pression sur c6 !",
            ar: "Ne5 تجمع بين ضغط العمود المفتوح والهجوم على حصان c6!",
          },
        },
      ],
    },
    {
      id: "fp_a3",
      tier: "amateur",
      eco: "F10",
      title: {
        en: "Basic Pawn Breaks",
        fr: "Ruptures de pions",
        ar: "كسر سلاسل البيادق",
      },
      subtitle: {
        en: "Unlock locked positions with timely central pawn levers",
        fr: "Débloquez les positions fermées par des leviers centraux",
        ar: "افتح المراكز المغلقة بنقلات كسر بيادق في الوقت المناسب",
      },
      setupFen: "rnbqkb1r/pp3ppp/4pn2/2ppP3/3P4/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 5",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "dxc5",
          opponentReplySan: "Bxc5",
          conceptLine: {
            en: "Break the tension cleanly when it opens lines for your pieces.",
            fr: "Ouvrez le jeu quand vos pièces sont prêtes à bondir.",
            ar: "افتح الخطوط عندما تكون قطعك جاهزة للانقضاض.",
          },
          explanation: {
            en: "Releasing the tension with dxc5 opens the d-file for rapid piece play.",
            fr: "Vous ouvrez la colonne d et libérez le jeu actif.",
            ar: "أخذ c5 يفتح عمود d ويمنحك حرية حركة كاملة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Nf3",
          explanation: {
            en: "Develop rapidly right into the freshly opened center!",
            fr: "Développez rapidement dans le centre ouvert !",
            ar: "تطوّر بسرعة للسيطرة على الوسط المفتوح حديثًا!",
          },
        },
      ],
    },
    {
      id: "fp_a4",
      tier: "amateur",
      eco: "F11",
      title: {
        en: "Trading When Ahead",
        fr: "Échanger avec l'avantage",
        ar: "التبديل عند التفوق المادي",
      },
      subtitle: {
        en: "Simplify pieces (not pawns!) when you're up material",
        fr: "Simplifiez les pièces lorsque vous avez un avantage matériel",
        ar: "بدّل القطع وتجنّب تبديل البيادق عندما تكون متقدمًا في الماديّات",
      },
      setupFen: "4r1k1/pp3ppp/3p4/8/3P4/2N5/PP3PPP/4R1K1 w - - 0 20",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Kf1",
          conceptLine: {
            en: "When up a piece, ALWAYS eliminate back-rank tricks before trading rooks!",
            fr: "Avec une pièce de plus, éliminez le mat du couloir avant d'échanger !",
            ar: "عندما تتفوق بقطعة، أمّن الصف الأخير قبل تبديل الأرخاخ!",
          },
          planQuiz: {
            prompt: {
              en: "White is up a full knight. What is the safest way to convert?",
              fr: "Les Blancs ont un cavalier de plus. Quel est le coup le plus sûr ?",
              ar: "الأبيض متفوق بحصان كامل. ما أفضل نقلة آمنة لحسم الدور؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "Play Kf1 to connect with the center and stop back-rank mates",
                  fr: "Jouer Rf1 pour stopper tout mat du couloir et activer le roi",
                  ar: "لعب Kf1 لمنع مات الصف الأخير وإدخال الملك إلى اللعب",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Leave the king trapped on g1 forever",
                  fr: "Laisser le roi enfermé en g1",
                  ar: "ترك الملك محصورًا في g1 للأبد",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Preventing counterplay is the #1 secret to converting extra material cleanly.",
            fr: "Supprimer le contre-jeu est le secret pour convertir son avance.",
            ar: "قتل لعب الخصم المضاد هو السر الأول لحسم التفوق المادي بسهولة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf1",
          opponentReplySan: "Rxe1+",
          explanation: {
            en: "Kf1 activates the king and completely kills back-rank mate threats.",
            fr: "Rf1 active le roi et annule le mat du couloir.",
            ar: "Kf1 تنشّط الملك وتنهي خطر مات الصف الأخير تمامًا.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kxe1",
          explanation: {
            en: "Effortless conversion: up a full knight with a centralized king!",
            fr: "Conversion facile : un cavalier de plus avec un roi actif !",
            ar: "تحويل سلس للفوز: حصان زيادة مع ملك نشط في الوسط!",
          },
        },
      ],
    },

    // ======================= CLUB (3 lessons) =======================
    {
      id: "fp_c1",
      tier: "club",
      eco: "F12",
      title: {
        en: "Coordination & Initiative",
        fr: "Coordination et initiative",
        ar: "تنسيق القطع والمبادرة",
      },
      subtitle: {
        en: "Bring your last sleeping piece into the attack with tempo",
        fr: "Amenez votre dernière pièce au repos dans l'attaque",
        ar: "أشرك آخر قطعة نائمة في الهجوم مع كسب الوقت",
      },
      setupFen: "r2q1rk1/ppp1bppp/2npbn2/4p3/4P3/2N2N2/PPPBBPPP/R2Q1RK1 w - - 6 8",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          opponentReplySan: "a6",
          conceptLine: {
            en: "Centralize your rook onto the e-file supporting e4 and connecting pieces.",
            fr: "Placez la tour sur la colonne e pour soutenir e4.",
            ar: "ضع رخك على عمود e لدعم e4 وتنسيق كامل القطع.",
          },
          explanation: {
            en: "Re1 prepares flexible central expansion while keeping every piece coordinated.",
            fr: "Te1 prépare l'expansion centrale avec une parfaite harmonie.",
            ar: "Re1 تجهّز للتمدد في الوسط بتنسيق مثالي بين القطع.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "h3",
          opponentReplySan: "h6",
          explanation: {
            en: "A calm club-level move preventing ...Bg4 harassment.",
            fr: "Un coup précis qui empêche ...Fg4.",
            ar: "نقلة هادئة بمستوى الأندية تمنع إزعاج ...Bg4.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bf1",
          explanation: {
            en: "Classic Ruy-Lopez-style regrouping preparing g3-Bg2 or d4!",
            fr: "Regroupement classique préparant g3 ou d4 !",
            ar: "إعادة تموضع كلاسيكية تجهّز لضربة d4!",
          },
        },
      ],
    },
    {
      id: "fp_c2",
      tier: "club",
      eco: "F13",
      title: {
        en: "Prophylaxis Basics",
        fr: "Bases de la prophylaxie",
        ar: "أساسيات التفكير الوقائي",
      },
      subtitle: {
        en: "Ask 'What does my opponent want?' before making your own move",
        fr: "Demandez-vous toujours ce que prépare votre adversaire",
        ar: "اسأل نفسك دائمًا: ماذا يريد خصمي في نقلته القادمة؟",
      },
      setupFen: "r1bq1rk1/pp2bppp/2np1n2/2p1p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 2 7",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "h3",
          conceptLine: {
            en: "Black threatens ...Nd4 or ...Bg4 pinning your knight — stop their plan first!",
            fr: "Les Noirs visent ...Fg4 pour clouer votre cavalier : parez leur idée !",
            ar: "الأسود يخطط لإزعاجك بـ ...Bg4 — أحبط خطته أولًا!",
          },
          planQuiz: {
            prompt: {
              en: "Which prophylactic move calmly stops ...Bg4?",
              fr: "Quel coup prophylactique empêche calmement ...Fg4 ?",
              ar: "أي نقلة وقائية تمنع ...Bg4 بهدوء؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "h3 — taking away the g4 square before Black uses it",
                  fr: "h3 — contrôler g4 avant l'arrivée du fou noir",
                  ar: "h3 — سحب مربع g4 قبل أن يستخدمه فيل الأسود",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "a3 — ignoring the kingside threat completely",
                  fr: "a3 — ignorer la menace à l'aile roi",
                  ar: "a3 — تجاهل تهديد جناح الملك تمامًا",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Small preventive moves frustrate opponents and lock in positional edges.",
            fr: "Les petits coups préventifs neutralisent le plan adverse.",
            ar: "النقلات الوقائية الصغيرة تُحبط خطط الخصم وتحفظ أفضليتك.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "h3",
          opponentReplySan: "Be6",
          explanation: {
            en: "g4 is sealed shut — now your knights control the center effortlessly!",
            fr: "La case g4 est sous contrôle — vos cavaliers dominent !",
            ar: "مربع g4 مغلق الآن تمامًا — واصل السيطرة!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Re1",
          explanation: {
            en: "Textbook prophylactic centralization!",
            fr: "Centralisation prophylactique exemplaire !",
            ar: "مركزة وقائية نموذجية!",
          },
        },
      ],
    },
    {
      id: "fp_c3",
      tier: "club",
      eco: "F14",
      title: {
        en: "Attacking Uncastled Kings",
        fr: "Attaquer un roi non roqué",
        ar: "مهاجمة الملك العالق في الوسط",
      },
      subtitle: {
        en: "Open the center decisively whenever the enemy king stays stuck on e8",
        fr: "Ouvrez le centre tant que le roi adverse reste en e8",
        ar: "افتح الوسط فورًا ما دام ملك الخصم عالقًا في e8",
      },
      setupFen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4",
      setupMovesSan: ["d6", "c3", "Nf6"],
      steps: [],
    },
  ],
  criticalTraps: [
    {
      id: "fp_trap_1",
      eco: "F06",
      title: {
        en: "Don't Hang the e4 Rook with 2.g3??",
        fr: "Ne perdez pas la tour avec 2.g3??",
        ar: "لا تخسر الرخ بنقلة 2.g3?? المبكرة!",
      },
      setupFen: "rnb1kbnr/pppp1ppp/8/4p3/4P2q/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2",
      setupMovesSan: [],
      blunderSan: "g3",
      bestSan: "Nc3",
      explanation: {
        en: "After 2.g3?? Black plays 2...Qxe4+ forking your king and h1 rook!",
        fr: "Après 2.g3?? les Noirs jouent 2...Dxe4+ avec fourchette roi-tour !",
        ar: "بعد 2.g3?? يلعب الأسود 2...Qxe4+ بشوكة قاتلة على الملك والرخ!",
      },
    },
  ],
  lines: [
    {
      id: "fp_line_1",
      eco: "F01",
      name: {
        en: "Golden Rules Model Start",
        fr: "Début modèle selon les règles d'or",
        ar: "الافتتاح المثالي بالقواعد الذهبية",
      },
      lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O"],
      masterStats: { whitePct: 41, drawPct: 35, blackPct: 24 },
    },
  ],
};

// Populate fp_c3 cleanly with verified legal uncastled-king attack position
FUNDAMENTALS_PATH_COURSE.nodes[FUNDAMENTALS_PATH_COURSE.nodes.length - 1] = {
  id: "fp_c3",
  tier: "club",
  eco: "F14",
  title: {
    en: "Attacking Uncastled Kings",
    fr: "Attaquer un roi non roqué",
    ar: "مهاجمة الملك العالق في الوسط",
  },
  subtitle: {
    en: "Open the center decisively whenever the enemy king stays stuck on e8",
    fr: "Ouvrez le centre tant que le roi adverse reste en e8",
    ar: "افتح الوسط فورًا ما دام ملك الخصم عالقًا في e8",
  },
  setupFen: "r1bqk2r/ppp2ppp/2np1n2/2b1p3/4P3/2N2N2/PPPP1PPP/R1BQR1K1 w kq - 2 7",
  setupMovesSan: [],
  steps: [
    {
      challengeType: "play_move",
      expectedSan: "d4",
      opponentReplySan: "exd4",
      conceptLine: {
        en: "Your king is castled with a rook on e1 — blast open the center RIGHT NOW!",
        fr: "Votre roi est roqué et votre tour est en e1 : ouvrez le centre !",
        ar: "ملكك مبيّت ورخك على e1 — فجّر الوسط فورًا!",
      },
      conceptArrow: { from: "d2", to: "d4" },
      explanation: {
        en: "Opening the e-file while Black's king sits on e8 creates crushing threats!",
        fr: "Ouvrir la colonne e contre le roi en e8 est dévastateur !",
        ar: "فتح عمود e ضد ملك عالق في e8 يخلق تهديدات ساحقة!",
      },
    },
    {
      challengeType: "play_move",
      expectedSan: "Nd5",
      opponentReplySan: "O-O",
      explanation: {
        en: "Nd5 leaps forward with tempo targeting f6 right in front of the king!",
        fr: "Cd5 bondit en attaquant f6 devant le roi noir !",
        ar: "الحصان يقفز نحو d5 ضاغطًا على f6 أمام ملك الخصم!",
      },
    },
    {
      challengeType: "play_move",
      expectedSan: "Bg5",
      explanation: {
        en: "Bg5 pins the knight mercilessly — total attacking domination!",
        fr: "Fg5 cloue le cavalier : attaque imparable !",
        ar: "Bg5 تربط الحصان بقسوة وتمنحك سيطرة هجومية كاملة!",
      },
    },
  ],
};

/**
 * Single unified Lotus-style progressive Endgames path:
 * Start -> Beginner -> Amateur -> Club -> Master (17 lessons, starting cleanly at 0%).
 */
export const ENDGAMES_PATH_COURSE: OpeningCourseDefinition = {
  id: "endgames_path",
  eco: "E00",
  playerColor: "w",
  category: "endgames",
  pathTiers: ENDGAMES_PATH_TIERS,
  previewFen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
  previewMovesSan: [],
  previewArrow: { from: "e6", to: "d6" },
  title: {
    en: "Endgames Mastery Path",
    fr: "Parcours de maîtrise des finales",
    ar: "مسار إتقان النهايات",
  },
  subtitle: {
    en: "From basic checkmates to Lucena, Philidor, Vancura, and minor-piece theory",
    fr: "Des mats de base à Lucena, Philidor, Vancura et les finales théoriques",
    ar: "من الكش مات الأساسي حتى لوسينا وفيليدور وفانكورا ونهايات الأساتذة",
  },
  tierBanners: {
    start: {
      en: "Start, Section 1 — Checkmate Basics",
      fr: "Départ, Section 1 — Mats de base",
      ar: "البداية، القسم 1 — كش مات القطع الأساسية",
    },
    beginner: {
      en: "Beginner, Section 2 — Essential Pawn Endings",
      fr: "Débutant, Section 2 — Finales de pions essentielles",
      ar: "مبتدئ، القسم 2 — نهايات البيادق الجوهرية",
    },
    amateur: {
      en: "Amateur, Section 3 — Lucena, Philidor & Triangulation",
      fr: "Amateur, Section 3 — Lucena, Philidor et triangulation",
      ar: "هاوٍ، القسم 3 — لوسينا، فيليدور والمثلثة",
    },
    club: {
      en: "Club, Section 4 — Bishops, Active Rooks & Knights",
      fr: "Club, Section 4 — Fous, tours actives et cavaliers",
      ar: "متقدم، القسم 4 — الأفيال، الرخ النشط والأحصنة",
    },
    master: {
      en: "Master, Section 5 — Vancura, B+N Mate & Q vs Pawn",
      fr: "Maître, Section 5 — Vancura, mat F+C et Dame contre pion",
      ar: "أستاذ، القسم 5 — دفاع فانكورا، مات الفيل والحصان، الوزير ضد البيدق",
    },
  },
  nodes: [
    // ======================= START (3 lessons) =======================
    {
      id: "ep_s1",
      tier: "start",
      eco: "E01",
      title: {
        en: "Checkmate with Queen & Rook",
        fr: "Mat avec dame et tour",
        ar: "كش مات بالرخ والوزير",
      },
      subtitle: {
        en: "Roll the ladder cleanly along consecutive ranks",
        fr: "Utilisez la technique de l'escalier rangée par rangée",
        ar: "طبّق تقنية السلم لإبعاد الملك إلى الصف الأخير",
      },
      setupFen: "4k3/8/8/8/8/8/R6Q/4K3 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Ra8+",
          opponentReplySan: "Kd7",
          conceptLine: {
            en: "Push Black's king toward the edge rank by rank with Queen + Rook teamwork!",
            fr: "Repoussez le roi noir rangée par rangée grâce à la tour et la dame !",
            ar: "ادفع الملك الأسود صفًا تلو الآخر بتعاون الرخ والوزير!",
          },
          conceptArrow: { from: "a2", to: "a8" },
          explanation: {
            en: "Ra8+ drives the king down while your queen waits to slice across the 7th rank.",
            fr: "Ta8+ force le roi noir à bouger vers la 7e rangée.",
            ar: "Ra8+ تجبر الملك الأسود على النزول بينما يحاصر الوزير الرقعة!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Qh7+",
          opponentReplySan: "Kc6",
          explanation: {
            en: "Now Qh7+ takes away the entire 7th rank cleanly!",
            fr: "Dh7+ contrôle toute la 7e rangée !",
            ar: "Qh7+ تحاصر الصف السابع بالكامل!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Ra6+",
          explanation: {
            en: "Keep climbing rank by rank until checkmate arrives!",
            fr: "Continuez l'escalier jusqu'au mat imparable !",
            ar: "استمر بتكنيك السلم حتى الكش مات الحتمي!",
          },
        },
      ],
    },
    {
      id: "ep_s2",
      tier: "start",
      eco: "E02",
      title: {
        en: "Checkmate with Queen",
        fr: "Mat avec dame et roi",
        ar: "كش مات بالوزير والملك",
      },
      subtitle: {
        en: "Box the enemy king into a shrinking rectangle — avoid stalemate!",
        fr: "Réduisez la cage du roi sans jamais faire pat !",
        ar: "حاصر ملك الخصم في مربع يصغر تدريجيًا واحذر التعادل بالخنق!",
      },
      setupFen: "4k3/8/4K3/8/8/8/8/3Q4 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "d7",
          expectedSan: "Qd7+",
          conceptLine: {
            en: "With your king already guarding d7, bring your queen up for a swift mate!",
            fr: "Rapprochez la dame avec le soutien du roi pour mater vite !",
            ar: "اقترب بالوزير محميًا بالملك لإتمام الكش مات في أقل نقلات!",
          },
          conceptArrow: { from: "d1", to: "d7" },
          spotPrompt: {
            en: "Tap the square that checks the king right beside your supporting king",
            fr: "Touchez la case d'échec protégée par votre roi",
            ar: "اضغط على مربع الكش المحمي بملكك",
          },
          explanation: {
            en: "Qd7+ forces ...Kf8 and Qf7# next!",
            fr: "Dd7+ force ...Rf8 puis Df7# !",
            ar: "Qd7+ تجبر ...Kf8 ثم كش مات في f7!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Qd7+",
          opponentReplySan: "Kf8",
          explanation: {
            en: "Black's only legal square is f8!",
            fr: "f8 est la seule case légale !",
            ar: "المربع الوحيد المتاح للملك الأسود هو f8!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Qf7#",
          explanation: {
            en: "Checkmate! Queen + King teamwork at its crispest.",
            fr: "Échec et mat ! Travail d'équipe parfait.",
            ar: "كش مات! تعاون مثالي بين الوزير والملك.",
          },
        },
      ],
    },
    {
      id: "ep_s3",
      tier: "start",
      eco: "E03",
      title: {
        en: "Checkmate with Rook",
        fr: "Mat avec tour et roi",
        ar: "كش مات بالرخ والملك",
      },
      subtitle: {
        en: "Trap the king on the back rank with direct opposition and Ra8#",
        fr: "Emprisonnez le roi au bord puis matez sur la 8e rangée",
        ar: "احصر الملك على الحافة ثم أتمّ الكش مات بالتقابل المباشر",
      },
      setupFen: "4k3/8/4K3/8/8/8/8/R7 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Ra8#",
          conceptLine: {
            en: "When the kings face each other on the edge, a back-rank rook delivers instant mate!",
            fr: "Quand les rois se font face au bord, la tour mate sur la 8e !",
            ar: "عندما يتقابل الملكان على الحافة، يكفي الرخ لتنفيذ كش مات فوري!",
          },
          conceptArrow: { from: "a1", to: "a8" },
          explanation: {
            en: "Checkmate! That's the exact final picture of every K+R vs K endgame.",
            fr: "Échec et mat ! La position finale classique Tour+Roi contre Roi.",
            ar: "كش مات! هذه هي الصورة النهائية الذهبية لنهاية رخ وملك ضد ملك.",
          },
        },
      ],
    },

    // ======================= BEGINNER (4 lessons) =======================
    {
      id: "ep_b1",
      tier: "beginner",
      eco: "E04",
      title: {
        en: "Rule of the Square",
        fr: "Règle du carré",
        ar: "قاعدة المربع للبيدق السالك",
      },
      subtitle: {
        en: "Know instantly if the enemy king can catch your passed pawn",
        fr: "Calculez instantanément si le roi adverse rattrape votre pion",
        ar: "اعرف بنظرة واحدة إن كان ملك الخصم يلحق ببيدقك أم لا",
      },
      setupFen: "8/8/8/7k/P7/8/8/4K3 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "a5",
          conceptLine: {
            en: "Draw a square from a5 to a8-d8-d5: Black's king on h5 is way outside!",
            fr: "Le roi noir en h5 est hors du carré du pion a5 : poussez !",
            ar: "ارسم مربعًا من a5 إلى d8: الملك الأسود خارج المربع تمامًا!",
          },
          planQuiz: {
            prompt: {
              en: "Can Black's king catch the a-pawn if White pushes 1.a5?",
              fr: "Le roi noir peut-il rattraper le pion après 1.a5 ?",
              ar: "هل يستطيع ملك الأسود اللحاق بالبيدق بعد 1.a5؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "NO — run straight to promotion with 1.a5!",
                  fr: "NON — foncez à dame avec 1.a5 !",
                  ar: "لا — انطلق للترقية فورًا بـ 1.a5!",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "YES — Black catches it easily",
                  fr: "OUI — les Noirs le rattrapent",
                  ar: "نعم — سيلحق به بسهولة",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Checking the square takes 2 seconds and saves tons of calculation!",
            fr: "La règle du carré évite des calculs inutiles !",
            ar: "قاعدة المربع تختصر عليك حسابًا طويلًا في ثانيتين!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "a5",
          opponentReplySan: "Kg5",
          explanation: {
            en: "Out of reach — nothing stops a6-a7-a8=Q!",
            fr: "Hors de portée — rien n'arrête la promotion !",
            ar: "خارج نطاق اللحاق — البيدق في طريقه إلى الترقية!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "a6",
          explanation: {
            en: "Unstoppable promotion secured!",
            fr: "Promotion imparable assurée !",
            ar: "ترقية مضمونة لا يمكن إيقافها!",
          },
        },
      ],
    },
    {
      id: "ep_b2",
      tier: "beginner",
      eco: "E05",
      title: {
        en: "Direct Opposition",
        fr: "Opposition directe",
        ar: "التقابل المباشر",
      },
      subtitle: {
        en: "Step straight in front of the defending king to force it aside",
        fr: "Placez-vous face au roi adverse pour le repousser",
        ar: "قف أمام الملك المدافع لتجبره على إخلاء الطريق لبيدقك",
      },
      setupFen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Kd6",
          opponentReplySan: "Kd8",
          conceptLine: {
            en: "A king on the 6th rank ahead of its pawn wins against ANY defense!",
            fr: "Un roi sur la 6e rangée devant son pion gagne toujours !",
            ar: "وجود ملكك في الصف السادس أمام بيدقك يضمن الفوز دائمًا!",
          },
          explanation: {
            en: "Kd6 clears e6 for the pawn while staying firmly in front.",
            fr: "Rd6 libère e6 tout en gardant l'avance.",
            ar: "Kd6 تخلي e6 للبيدق مع بقاء الملك متقدمًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "e6",
          opponentReplySan: "Ke8",
          explanation: {
            en: "e6 pushes Black's king back to the final rank!",
            fr: "e6 repousse le roi noir sur la 8e rangée !",
            ar: "e6 تجبر الملك الأسود على التراجع إلى الصف الأخير!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "e7",
          explanation: {
            en: "Now ...Kf7 Kd7 promotes cleanly next move!",
            fr: "Maintenant ...Rf7 Rd7 assure la promotion !",
            ar: "الآن ...Kf7 ثم Kd7 وترقية لا مفر منها!",
          },
        },
      ],
    },
    {
      id: "ep_b3",
      tier: "beginner",
      eco: "E06",
      title: {
        en: "King & Pawn Key Squares",
        fr: "Cases clés roi et pion",
        ar: "المربعات المفتاحية لترقية البيدق",
      },
      subtitle: {
        en: "Reach d6, e6, or f6 ahead of your e-pawn to guarantee promotion",
        fr: "Atteignez d6, e6 ou f6 devant votre pion e",
        ar: "احتل أحد المربعات d6 أو e6 أو f6 أمام بيدقك لضمان الفوز",
      },
      setupFen: "8/3k4/8/4K3/4P3/8/8/8 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "spot_square",
          targetSquare: "f6",
          expectedSan: "Kf6",
          conceptLine: {
            en: "For an e4 pawn, key squares are d6, e6, and f6 — jump right in!",
            fr: "Pour un pion en e4, les cases clés sont d6, e6 et f6.",
            ar: "لبيدق على e4 تكون المربعات المفتاحية هي d6 وe6 وf6!",
          },
          conceptArrow: { from: "e5", to: "f6" },
          spotPrompt: {
            en: "Tap the reachable key square on the 6th rank",
            fr: "Touchez la case clé accessible sur la 6e rangée",
            ar: "اضغط على المربع المفتاحي المتاح في الصف السادس",
          },
          explanation: {
            en: "Once your king stands on a key square, the win is automatic!",
            fr: "Une fois sur une case clé, le gain est automatique !",
            ar: "بمجرد وصول ملكك إلى مربع مفتاحي يصبح الفوز تلقائيًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf6",
          opponentReplySan: "Ke8",
          explanation: {
            en: "Outflanking to f6 leaves Black helpless.",
            fr: "Le débordement en f6 laisse les Noirs sans parade.",
            ar: "الالتفاف إلى f6 يترك الأسود بلا حيلة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Ke6",
          explanation: {
            en: "Classic winning opposition secured!",
            fr: "Opposition gagnante assurée !",
            ar: "تقابل فائز مثالي!",
          },
        },
      ],
    },
    {
      id: "ep_b4",
      tier: "beginner",
      eco: "E07",
      title: {
        en: "Passed Pawn Races",
        fr: "Courses de pions passés",
        ar: "سباق البيادق السالكة",
      },
      subtitle: {
        en: "Promote first — and ideally with check!",
        fr: "Promouvez en premier, idéalement avec échec !",
        ar: "سابق خصمك إلى الترقية — واحسب من يرقي أولًا وبكش!",
      },
      setupFen: "8/1P6/8/8/8/4k3/6p1/3K4 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "b8=Q",
          opponentReplySan: "g1=Q+",
          conceptLine: {
            en: "Promote immediately with b8=Q and step safely out of Black's promotion check!",
            fr: "Promouvez en b8=D puis parez l'échec proprement !",
            ar: "رقِّ بيدقك فورًا ثم احمِ ملكك بدقة من كش الخصم!",
          },
          explanation: {
            en: "First queen lands! Now step cleanly out of Black's promotion check.",
            fr: "Votre dame arrive en premier !",
            ar: "وصل وزيرك أولًا إلى الرقعة!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kc2",
          explanation: {
            en: "Safe king position in a sharp queen ending!",
            fr: "Roi à l'abri dans la finale de dames !",
            ar: "موقع ملك آمن في نهاية الوزراء الحادة!",
          },
        },
      ],
    },

    // ======================= AMATEUR (3 lessons) =======================
    {
      id: "ep_a1",
      tier: "amateur",
      eco: "E08",
      title: {
        en: "Lucena Position (The Bridge)",
        fr: "Position de Lucena (Le Pont)",
        ar: "موقف لوسينا (بناء الجسر)",
      },
      subtitle: {
        en: "Lift the rook to the 4th rank to shield your king from checks",
        fr: "Montez la tour en 4e rangée pour bloquer les échecs",
        ar: "ارفع الرخ إلى الصف الرابع لصناعة درع يحمي ملكك من الكشات",
      },
      setupFen: "4K3/2k1P3/8/8/8/8/r7/5R2 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Rf4",
          opponentReplySan: "Ra8+",
          conceptLine: {
            en: "Build the legendary Lucena Bridge on the 4th rank!",
            fr: "Construisez le célèbre pont de Lucena sur la 4e rangée !",
            ar: "ابنِ جسر لوسينا الشهير على الصف الرابع!",
          },
          conceptArrow: { from: "f1", to: "f4" },
          explanation: {
            en: "Rf4 prepares the decisive shield blocking rear checks.",
            fr: "Tf4 prépare le bouclier contre les échecs.",
            ar: "Rf4 تجهّز الدرع الحاسم لصد الكشات الخلفية.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf7",
          opponentReplySan: "Kd7",
          explanation: {
            en: "King steps aside clearing the promotion square e8!",
            fr: "Le roi libère la case de promotion e8 !",
            ar: "يخرج الملك لإفساح مربع الترقية e8!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Rd4+",
          explanation: {
            en: "Rd4+ forces Black's king away — promotion is unstoppable!",
            fr: "Td4+ chasse le roi noir : promotion imparable !",
            ar: "Rd4+ تبعد ملك الأسود وتحسم الترقية!",
          },
        },
      ],
    },
    {
      id: "ep_a2",
      tier: "amateur",
      eco: "E09",
      title: {
        en: "Philidor Defense (6th/3rd Rank)",
        fr: "Défense de Philidor",
        ar: "دفاع فيليدور (الصف السادس/الثالث)",
      },
      subtitle: {
        en: "Hold the active 6th rank to stop the invading king cold",
        fr: "Tenez la 6e rangée activement pour bloquer le roi adverse",
        ar: "تمسّك بالصف السادس النشط لمنع اجتياح الملك الخصم",
      },
      setupFen: "4k3/r7/8/4PK2/8/8/8/7R b - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Ra6",
          opponentReplySan: "Rh8+",
          conceptLine: {
            en: "Build Philidor's impenetrable barrier along the 6th rank!",
            fr: "Dressez la barrière impénétrable de Philidor sur la 6e rangée !",
            ar: "ارسم حاجز فيليدور المنيع على الصف السادس!",
          },
          conceptArrow: { from: "a7", to: "a6" },
          explanation: {
            en: "Ra6 denies Kf6/Kd6 and saves countless rook endings.",
            fr: "Ta6 empêche Rf6 et assure la nulle théorique.",
            ar: "Ra6 تمنع Kf6 وتنقذ مئات النهايات الصعبة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Ke7",
          explanation: {
            en: "Fortress locked! Once the pawn pushes e6, drop back to the 1st rank for checks.",
            fr: "Forteresse verrouillée ! Après e6, passez derrière pour les échecs.",
            ar: "الحصن مكتمل! وعندما يتقدم البيدق انزل للخلف وأمطر الملك بالكشات.",
          },
        },
      ],
    },
    {
      id: "ep_a3",
      tier: "amateur",
      eco: "E10",
      title: {
        en: "Triangulation",
        fr: "Triangulation",
        ar: "المثلثة (خسارة النقلة)",
      },
      subtitle: {
        en: "Lose a tempo with a king triangle to hand zugzwang to Black",
        fr: "Perdez un tempo en triangle pour mettre l'adversaire en zugzwang",
        ar: "اخسر نقلة بمناورة مثلثة بالملك لإيقاع خصمك في الزوغزوانغ",
      },
      setupFen: "3k4/8/2K1P3/8/8/8/8/8 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Kd6",
          opponentReplySan: "Ke8",
          conceptLine: {
            en: "Stay disciplined around the pawn — never allow stalemate!",
            fr: "Restez précis autour du pion pour forcer le zugzwang !",
            ar: "تحرّك بدقة حول البيدق لفرض الزوغزوانغ وإجبار الخصم على التراجع!",
          },
          explanation: {
            en: "Kd6 keeps direct opposition and prepares the final squeeze.",
            fr: "Rd6 conserve l'opposition et prépare le coup de grâce.",
            ar: "Kd6 تحافظ على التقابل وتحضّر للضربة الحاسمة.",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "e7",
          opponentReplySan: "Kf7",
          explanation: {
            en: "e7 drives Black off e8 right away!",
            fr: "e7 force le roi noir à quitter e8 !",
            ar: "e7 تبعد الملك الأسود عن e8 فورًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kd7",
          explanation: {
            en: "Kd7 seals promotion on the very next move!",
            fr: "Rd7 garantit la promotion au prochain coup !",
            ar: "Kd7 تحسم الترقية في النقلة التالية!",
          },
        },
      ],
    },

    // ======================= CLUB (4 lessons) =======================
    {
      id: "ep_c1",
      tier: "club",
      eco: "E11",
      title: {
        en: "Wrong-Color Rook Pawn & Bishop",
        fr: "Fou de mauvaise couleur",
        ar: "بيدق الطرف مع فيل مخالف للزاوية",
      },
      subtitle: {
        en: "Spot the fortress draw when the bishop doesn't match the corner square",
        fr: "Reconnaissez la nulle quand le fou ne contrôle pas le coin",
        ar: "تعرّف على التعادل النظري حين لا يطابق الفيل لون زاوية الترقية",
      },
      setupFen: "7k/8/5K2/7P/8/8/8/3B4 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Bc2",
          conceptLine: {
            en: "Promotion square h8 is DARK — White's bishop runs on LIGHT squares!",
            fr: "La case h8 est NOIRE, le fou blanc est de cases BLANCHES !",
            ar: "مربع الترقية h8 داكن بينما الفيل الأبيض فاتح!",
          },
          planQuiz: {
            prompt: {
              en: "If Black's king stays on h8/g8, what is the theoretical result?",
              fr: "Quel est le résultat théorique avec le roi noir en h8/g8 ?",
              ar: "مع وجود ملك الأسود على h8/g8، ما النتيجة النظرية؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "DRAW — wrong-color bishop cannot force Black out of h8",
                  fr: "NULLE — le fou ne peut jamais chasser le roi de h8",
                  ar: "تعادل — الفيل المخالف لا يستطيع طرد الملك من h8",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Easy win by pushing h6-h7",
                  fr: "Gain facile en poussant h6-h7",
                  ar: "فوز سهل بمجرد دفع h6 ثم h7",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Memorizing this rule saves you countless lost-looking games as a defender!",
            fr: "Connaître cette règle sauve de nombreuses parties !",
            ar: "حفظ هذه القاعدة ينقذ لك العديد من الأدوار الصعبة!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bc2",
          opponentReplySan: "Kg8",
          explanation: {
            en: "Black simply shuffles calmly between g8 and h8 for an automatic draw.",
            fr: "Les Noirs oscillent entre g8 et h8 pour la nulle.",
            ar: "يتنقل الأسود بهدوء بين g8 وh8 لتحقيق التعادل.",
          },
        },
      ],
    },
    {
      id: "ep_c2",
      tier: "club",
      eco: "E12",
      title: {
        en: "Same vs Opposite Bishops",
        fr: "Fous de même couleur vs opposés",
        ar: "الأفيال المتماثلة مقابل المتخالفة",
      },
      subtitle: {
        en: "Create two distant fronts to overload opposite-color bishops",
        fr: "Créez deux fronts éloignés contre le fou opposé",
        ar: "افتح جبهتين متباعدتين لإرباك الفيل المخالف",
      },
      setupFen: "8/3b1k2/4p3/4P3/2P5/4B3/5K2/8 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Kf3",
          opponentReplySan: "Kg6",
          conceptLine: {
            en: "Activate your king energetically to help push both distant passed pawns!",
            fr: "Activez le roi pour soutenir vos deux pions éloignés !",
            ar: "فعّل الملك بنشاط لمساندة البيدقين المتباعدين!",
          },
          explanation: {
            en: "In opposite-color endings, king activity decides everything!",
            fr: "Aux fous opposés, l'activité du roi est décisive !",
            ar: "في نهايات الفيلين المتخالفين، نشاط الملك يصنع الفارق!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Ke4",
          opponentReplySan: "Kf7",
          explanation: {
            en: "Your king supports BOTH the c-file and e-file pawns effortlessly.",
            fr: "Le roi soutient les deux ailes simultanément !",
            ar: "ملكك الآن يدعم البيدقين c وe معًا بسهولة!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "c5",
          explanation: {
            en: "Stretch Black's defenders apart to break through!",
            fr: "Étirez la défense adverse pour percer !",
            ar: "شتّت مدافعي الأسود لاختراق الحصن!",
          },
        },
      ],
    },
    {
      id: "ep_c3",
      tier: "club",
      eco: "E13",
      title: {
        en: "Rook Behind Passed Pawn",
        fr: "Tour derrière le pion passé",
        ar: "الرخ النشط خلف البيدق السالك",
      },
      subtitle: {
        en: "Follow Tarrasch's rule: put your rook BEHIND passed pawns always",
        fr: "Règle de Tarrasch : placez la tour DERRIÈRE le pion passé",
        ar: "قاعدة تاراش الذهبية: ضع رخك دائمًا خلف البيدق السالك",
      },
      setupFen: "6k1/8/8/r7/8/4P3/5K2/7R b - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Re5",
          opponentReplySan: "Kf3",
          conceptLine: {
            en: "Paralyze White's passed e3 pawn immediately with active rook placement!",
            fr: "Paralysez le pion e3 immédiatement avec votre tour active !",
            ar: "جمّد بيدق e3 الأبيض فورًا برخك النشط!",
          },
          explanation: {
            en: "...Re5 keeps the rook active while halting White's pawn advance.",
            fr: "...Te5 immobilise le pion tout en gardant la tour active.",
            ar: "...Re5 توقف تقدم البيدق مع بقاء الرخ نشطًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Kf7",
          explanation: {
            en: "Bring the king forward into the heart of the endgame.",
            fr: "Rapprochez le roi vers le centre de la finale.",
            ar: "أدخل ملكك نحو قلب النهاية لتأمين النتيجة.",
          },
        },
      ],
    },
    {
      id: "ep_c4",
      tier: "club",
      eco: "E14",
      title: {
        en: "Knight vs Pawns",
        fr: "Cavalier contre pions",
        ar: "الحصان في مواجهة البيادق",
      },
      subtitle: {
        en: "Stop dangerous rook pawns and jump in front of central runners",
        fr: "Blockadez les pions passés avec un cavalier centralisé",
        ar: "أوقف البيادق المتقدمة بوضع الحصان أمام مسارها مباشرة",
      },
      setupFen: "8/8/8/3k4/8/2p5/4N3/4K3 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "play_move",
          expectedSan: "Nxc3+",
          conceptLine: {
            en: "Look for a knight fork grabbing the passed pawn with tempo!",
            fr: "Repérez la fourchette gagnant le pion passé avec échec !",
            ar: "لاحظ الشوكة التي تلتقط البيدق السالك مع كش!",
          },
          conceptArrow: { from: "e2", to: "c3" },
          explanation: {
            en: "Nxc3+ forks the king and captures the dangerous passed pawn instantly!",
            fr: "Cxc3+ prend le pion passé avec échec !",
            ar: "Nxc3+ تأخذ البيدق الخطير مع كش وتنهي خطورته فورًا!",
          },
        },
      ],
    },

    // ======================= MASTER (3 lessons) =======================
    {
      id: "ep_m1",
      tier: "master",
      eco: "E15",
      title: {
        en: "Vancura Defense",
        fr: "Défense de Vancura",
        ar: "دفاع فانكورا الأسطوري",
      },
      subtitle: {
        en: "Defend rook + a-pawn with active side checks from the 6th rank",
        fr: "Tenez la nulle contre un pion a avec des échecs latéraux",
        ar: "دافع ضد بيدق الطرف والرخ عبر كشات جانبية ذكية من الصف السادس",
      },
      setupFen: "R7/8/P4r2/1K6/8/8/8/k7 b - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Rf6",
          conceptLine: {
            en: "Instead of staying stuck passively on a8, attack the a6 pawn horizontally!",
            fr: "Attaquez le pion a6 latéralement depuis la 6e rangée !",
            ar: "بدل الاختباء السلبي، اضغط على بيدق a6 أفقيًا من الصف السادس!",
          },
          planQuiz: {
            prompt: {
              en: "What defines the classic Vancura drawing setup against a rook pawn?",
              fr: "Quelle est la clé de la défense de Vancura ?",
              ar: "ما السر الجوهري في دفاع فانكورا ضد بيدق الطرف؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "Keep the rook active on the 6th rank attacking the pawn sideways",
                  fr: "Garder la tour active sur la 6e rangée pour attaquer le pion",
                  ar: "إبقاء الرخ نشطًا على الصف السادس يهاجم البيدق جانبيًا",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Tuck the rook passively on the back rank behind the king",
                  fr: "Cacher la tour passivement sur la 1re rangée",
                  ar: "إخفاء الرخ بسلبية في الصف الأخير",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Lateral pressure stops the White king from sheltering on b6/a7!",
            fr: "La pression latérale empêche le roi blanc de s'abriter !",
            ar: "الضغط الجانبي يمنع الملك الأبيض من إيجاد أي مخبأ آمن!",
          },
        },
      ],
    },
    {
      id: "ep_m2",
      tier: "master",
      eco: "E16",
      title: {
        en: "Bishop & Knight Mate Basics",
        fr: "Bases du mat fou et cavalier",
        ar: "أساسيات مات الفيل والحصان",
      },
      subtitle: {
        en: "Drive the lone king to the corner MATCHING your bishop's color",
        fr: "Conduisez le roi vers le coin de la couleur de votre fou",
        ar: "سُق الملك الوحيد نحو الزاوية المطابقة للون فيلك",
      },
      setupFen: "k7/8/1KN5/8/8/8/8/3B4 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Bf3",
          conceptLine: {
            en: "White's bishop travels on LIGHT squares — a8 is a LIGHT corner!",
            fr: "a8 est une case CLAIRE — exactement la couleur de votre fou !",
            ar: "زاوية a8 فاتحة اللون — مطابقة تمامًا للون فيلك!",
          },
          planQuiz: {
            prompt: {
              en: "Which corner square can Bishop + Knight force checkmate in?",
              fr: "Dans quel coin peut-on mater avec fou et cavalier ?",
              ar: "في أي زاوية يمكن إتمام مات الفيل والحصان؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "A corner matching the bishop's color (a8 / h1)",
                  fr: "Un coin de la même couleur que le fou (a8 / h1)",
                  ar: "زاوية تطابق لون مربعات الفيل (a8 أو h1)",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Any corner works equally fast",
                  fr: "N'importe quel coin fonctionne",
                  ar: "أي زاوية تعطي نفس النتيجة",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Knowing the right corner is 80% of mastering the Bishop & Knight mate!",
            fr: "Choisir le bon coin est la clé du mat fou + cavalier !",
            ar: "اختيار الزاوية الصحيحة هو 80% من إتقان هذا المات الأسطوري!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Bf3",
          explanation: {
            en: "Bf3 slams the door shut with a deadly discovered check waiting next!",
            fr: "Ff3 verrouille le coin avec un échec à la découverte fatal !",
            ar: "Bf3 تغلق الباب تمامًا وتجهّز لكش كشف قاتل!",
          },
        },
      ],
    },
    {
      id: "ep_m3",
      tier: "master",
      eco: "E17",
      title: {
        en: "Queen vs Pawn on 7th",
        fr: "Dame contre pion sur la 7e",
        ar: "الوزير ضد بيدق على الصف السابع",
      },
      subtitle: {
        en: "Force the king in front of its own pawn to gain a winning king tempo",
        fr: "Forcez le roi devant son pion pour rapprocher le vôtre",
        ar: "أجبر الملك على الوقوف أمام بيدقه لتكسب نقلة تقترب بها بملكك",
      },
      setupFen: "8/8/8/8/8/3Q4/4pk2/3K4 w - - 0 1",
      setupMovesSan: [],
      steps: [
        {
          challengeType: "plan_quiz",
          expectedSan: "Qxe2+",
          conceptLine: {
            en: "Against a central pawn (c/d/e/f), drive the enemy king onto the promotion square — or grab the pawn when your king covers it!",
            fr: "Contre un pion central, bloquez le roi devant son pion pour approcher le vôtre !",
            ar: "أمام بيدق وسطي، أجبر الملك على عرقلة بيدقه لتقرّب ملكك خطوة خطوة!",
          },
          planQuiz: {
            prompt: {
              en: "What is the winning plan against a central pawn on the 7th rank?",
              fr: "Quel est le plan gagnant contre un pion sur la 7e (b/d/e/g) ?",
              ar: "ما القاعدة الذهبية للفوز بالوزير ضد بيدق وسطي على الصف السابع؟",
            },
            options: [
              {
                id: "a",
                label: {
                  en: "Force the enemy king in front of the pawn, then march your king closer",
                  fr: "Forcer le roi devant le pion puis rapprocher votre roi",
                  ar: "إجبار الملك على الوقوف أمام بيدقه ثم تقريب ملكك خطوة بخطوة",
                },
                isCorrect: true,
              },
              {
                id: "b",
                label: {
                  en: "Give perpetual checks far away from the pawn",
                  fr: "Donner des échecs loin du pion",
                  ar: "توجيه كشات بعيدة عن البيدق دون تقريب الملك",
                },
                isCorrect: false,
              },
            ],
          },
          explanation: {
            en: "Here White's king already covers e2 directly so Qxe2+ wins cleanly on the spot!",
            fr: "Ici le roi blanc protège e2 : Dxe2+ gagne immédiatement !",
            ar: "هنا ملكك يدعم e2 مباشرة لذلك Qxe2+ تفوز فورًا!",
          },
        },
        {
          challengeType: "play_move",
          expectedSan: "Qxe2+",
          explanation: {
            en: "Qxe2+ removes the pawn cleanly and converts straight into an easy Q+K mate!",
            fr: "Dxe2+ capture le pion et mène à un mat facile !",
            ar: "Qxe2+ تزيل البيدق وتقودك مباشرة إلى مات سهل بالوزير والملك!",
          },
        },
      ],
    },
  ],
  criticalTraps: [
    {
      id: "ep_trap_1",
      eco: "E05",
      title: {
        en: "Don't Rush e6 Too Soon",
        fr: "Ne poussez pas e6 trop vite",
        ar: "لا تتسرع بدفع البيدق مبكرًا!",
      },
      setupFen: "4k3/8/8/3PK3/8/8/8/8 w - - 0 1",
      setupMovesSan: [],
      blunderSan: "d6",
      bestSan: "Kd6",
      explanation: {
        en: "Lead with your king! Pushing 1.d6?? allows 1...Kd7 drawing by opposition.",
        fr: "Avancez d'abord le roi ! 1.d6?? permet 1...Rd7 et la nulle.",
        ar: "تقدّم بملكك أولًا! لأن 1.d6?? تسمح لـ 1...Kd7 بفرض التعادل.",
      },
    },
  ],
  lines: [
    {
      id: "ep_line_1",
      eco: "E08",
      name: {
        en: "Winning Lucena Bridge",
        fr: "Pont de Lucena gagnant",
        ar: "جسر لوسينا الفائز",
      },
      setupFen: "4K3/2k1P3/8/8/8/8/r7/5R2 w - - 0 1",
      lineMovesSan: ["Rf4", "Ra8+", "Kf7", "Kd7", "Rd4+"],
      masterStats: { whitePct: 95, drawPct: 5, blackPct: 0 },
    },
  ],
};

// Fix Vancura Defense node (ep_m1) so setupFen has legal Rf6->Rf5/Ra6 play without non-existent move
ENDGAMES_PATH_COURSE.nodes[ENDGAMES_PATH_COURSE.nodes.length - 3] = {
  id: "ep_m1",
  tier: "master",
  eco: "E15",
  title: {
    en: "Vancura Defense",
    fr: "Défense de Vancura",
    ar: "دفاع فانكورا الأسطوري",
  },
  subtitle: {
    en: "Defend rook + a-pawn with active side checks from the 6th rank",
    fr: "Tenez la nulle contre un pion a avec des échecs latéraux",
    ar: "دافع ضد بيدق الطرف والرخ عبر كشات جانبية ذكية من الصف السادس",
  },
  setupFen: "R7/6k1/P7/1K6/8/8/8/5r2 b - - 0 1",
  setupMovesSan: [],
  steps: [
    {
      challengeType: "plan_quiz",
      expectedSan: "Rf6",
      conceptLine: {
        en: "Swing up to the 6th rank to attack a6 sideways — the classic Vancura fortress!",
        fr: "Montez sur la 6e rangée pour attaquer a6 latéralement !",
        ar: "اصعد إلى الصف السادس لمهاجمة بيدق a6 جانبيًا — حصن فانكورا!",
      },
      planQuiz: {
        prompt: {
          en: "What defines the classic Vancura drawing setup against a rook pawn?",
          fr: "Quelle est la clé de la défense de Vancura ?",
          ar: "ما السر الجوهري في دفاع فانكورا ضد بيدق الطرف؟",
        },
        options: [
          {
            id: "a",
            label: {
              en: "Keep the rook active on the 6th rank attacking the pawn sideways",
              fr: "Garder la tour active sur la 6e rangée pour attaquer le pion",
              ar: "إبقاء الرخ نشطًا على الصف السادس يهاجم البيدق جانبيًا",
            },
            isCorrect: true,
          },
          {
            id: "b",
            label: {
              en: "Tuck the rook passively on the back rank behind the king",
              fr: "Cacher la tour passivement sur la 1re rangée",
              ar: "إخفاء الرخ بسلبية في الصف الأخير",
            },
            isCorrect: false,
          },
        ],
      },
      explanation: {
        en: "Lateral pressure stops the White king from sheltering on b6/a7!",
        fr: "La pression latérale empêche le roi blanc de s'abriter !",
        ar: "الضغط الجانبي يمنع الملك الأبيض من إيجاد أي مخبأ آمن!",
      },
    },
    {
      challengeType: "play_move",
      expectedSan: "Rf6",
      explanation: {
        en: "Rf6 pins the pawn down laterally — textbook grandmaster defense!",
        fr: "Tf6 bloque le pion latéralement : défense de grand maître !",
        ar: "Rf6 تثبّت البيدق جانبيًا — دفاع أساتذة كبار نموذجي!",
      },
    },
  ],
};
