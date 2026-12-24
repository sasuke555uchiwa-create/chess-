import type { OpeningCourseDefinition } from "./openingCourses";

export const EXTRA_OPENING_COURSES: OpeningCourseDefinition[] = [
  {
    id: "three_knights",
    eco: "C46",
    playerColor: "w",
    category: "openings",
    previewMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3"],
    title: {
      en: "Three Knights",
      fr: "Trois Cavaliers",
      ar: "الأحصنة الثلاثة",
    },
    subtitle: {
      en: "Solid classical development with 1. e4 e5 2. Nf3 Nc6 3. Nc3",
      fr: "Développement classique et solide : 1. e4 e5 2. Cf3 Cc6 3. Cc3",
      ar: "انتشار كلاسيكي متين يبدأ بـ 1. e4 e5 2. Nf3 Nc6 3. Nc3",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Classical Harmony",
        fr: "Débutant, Section 1 — Harmonie classique",
        ar: "مبتدئ، القسم 1 — تناغم الانتشار الكلاسيكي",
      },
      amateur: {
        en: "Amateur, Section 1 — Four Knights Transitions",
        fr: "Amateur, Section 1 — Transitions vers les Quatre Cavaliers",
        ar: "هاوٍ، القسم 1 — الانتقال للأحصنة الأربعة",
      },
      club: {
        en: "Club, Section 1 — Scotch Four Knights Strike",
        fr: "Club, Section 1 — Percée écossaise des Quatre Cavaliers",
        ar: "متقدم، القسم 1 — اختراق الوسط بالنظام الأسكتلندي",
      },
      master: {
        en: "Master, Section 1 — Belgrade & Active Centers",
        fr: "Maître, Section 1 — Belgrade et centres actifs",
        ar: "أستاذ، القسم 1 — بلغراد والسيطرة الدقيقة",
      },
    },
    nodes: [
      {
        id: "tk_b1",
        tier: "beginner",
        eco: "C46",
        title: {
          en: "Bring the Third Knight",
          fr: "Sortir le troisième cavalier",
          ar: "نشر الحصان الثالث",
        },
        subtitle: {
          en: "Overprotect e4 with Nc3",
          fr: "Protéger e4 avec Cc3",
          ar: "حماية بيدق e4 بالحصان Nc3",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6"],
        steps: [
          {
            expectedSan: "Nc3",
            opponentReplySan: "g6",
            explanation: {
              en: "3. Nc3 develops harmoniously, keeps the tension on e5, and prepares a timely d4 push.",
              fr: "3. Cc3 développe harmonieusement et prépare la poussée centrale d4.",
              ar: "النقلة 3. Nc3 تنشر الحصان بانسجام وتحمي e4 وتمهد لضربة d4.",
            },
          },
          {
            expectedSan: "d4",
            explanation: {
              en: "Against 3...g6, strike immediately with 4. d4 to claim the open center.",
              fr: "Contre 3...g6, frappez immédiatement au centre avec 4. d4.",
              ar: "ضد 3...g6، اضرب الوسط فورًا بنقلة 4. d4.",
            },
          },
        ],
      },
      {
        id: "tk_b2",
        tier: "beginner",
        eco: "C46",
        title: {
          en: "Punish 3...Bc5",
          fr: "Répondre à 3...Fc5",
          ar: "استغلال 3...Bc5",
        },
        subtitle: {
          en: "Use the classic center fork trick",
          fr: "Utiliser le thème tactique de la fourchette centrale",
          ar: "تكتيك التضحية الوهمية في الوسط",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Bc5"],
        steps: [
          {
            expectedSan: "Nxe5",
            opponentReplySan: "Nxe5",
            explanation: {
              en: "4. Nxe5! temporarily sacrifices the knight to smash Black's central pawn.",
              fr: "4. Cxe5 ! détruit le pion central e5 avec une reprise tactique.",
              ar: "النقلة 4. Nxe5! تلتقط بيدق e5 تمهيدًا لاستعادة القطعة بشوكة.",
            },
          },
          {
            expectedSan: "d4",
            explanation: {
              en: "5. d4! forks the bishop on c5 and the knight on e5, seizing a huge center.",
              fr: "5. d4 ! fait une fourchette entre le fou c5 et le cavalier e5.",
              ar: "النقلة 5. d4! تنفذ شوكة مزدوجة بين الفيل والحصان مع وسط مثالي.",
            },
          },
        ],
      },
      {
        id: "tk_a1",
        tier: "amateur",
        eco: "C47",
        title: {
          en: "Scotch Four Knights",
          fr: "Quatre Cavaliers écossaise",
          ar: "الأحصنة الأربعة الأسكتلندية",
        },
        subtitle: {
          en: "Open the center on move 4",
          fr: "Ouvrir le centre dès le 4e coup",
          ar: "فتح الوسط في النقلة الرابعة",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"],
        steps: [
          {
            expectedSan: "d4",
            opponentReplySan: "exd4",
            explanation: {
              en: "4. d4 challenges e5 directly and leads to dynamic piece play.",
              fr: "4. d4 attaque e5 directement et ouvre des lignes dynamiques.",
              ar: "النقلة 4. d4 تتحدى وسط الأسود مباشرة وتفتح خطوط القطع.",
            },
          },
          {
            expectedSan: "Nxd4",
            explanation: {
              en: "5. Nxd4 centralizes the knight with clear space and smooth development.",
              fr: "5. Cxd4 centralise le cavalier et assure un développement fluide.",
              ar: "الأخذ 5. Nxd4 يمركز الحصان ويمنح الأبيض أفضلية في المساحة.",
            },
          },
        ],
      },
      {
        id: "tk_a2",
        tier: "amateur",
        eco: "C48",
        title: {
          en: "Spanish Four Knights",
          fr: "Quatre Cavaliers espagnole",
          ar: "الأحصنة الأربعة الإسبانية",
        },
        subtitle: {
          en: "Pin Black's queenside knight early",
          fr: "Clouer le cavalier dame des Noirs",
          ar: "تثبيت حصان جناح الوزير مبكرًا",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"],
        steps: [
          {
            expectedSan: "Bb5",
            opponentReplySan: "Bb4",
            explanation: {
              en: "4. Bb5 mirrors the Ruy Lopez pressure against e5.",
              fr: "4. Fb5 exerce une pression sur e5 façon Partie Espagnole.",
              ar: "النقلة 4. Bb5 تضع ضغطًا على الحصان وبيدق e5.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "5. O-O secures the king immediately before addressing the center.",
              fr: "5. O-O met le roi à l'abri avant d'ouvrir le centre.",
              ar: "التبييت 5. O-O يؤمّن الملك أولًا قبل الصراع المركزي.",
            },
          },
        ],
      },
      {
        id: "tk_c1",
        tier: "club",
        eco: "C46",
        title: {
          en: "Steinitz 3...g6 Rebuttal",
          fr: "Contre 3...g6 (Steinitz)",
          ar: "الرد الدقيق على 3...g6",
        },
        subtitle: {
          en: "Grab space with d4 and Nxd4",
          fr: "Prendre de l'espace avec d4 puis Cxd4",
          ar: "استغلال تأخر انتشار الأسود",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "g6", "d4", "exd4"],
        steps: [
          {
            expectedSan: "Nd5",
            opponentReplySan: "Bg7",
            explanation: {
              en: "5. Nd5! leaps into a dominating central outpost targeting d4 and f6.",
              fr: "5. Cd5 ! occupe un avant-poste puissant tout en visant d4.",
              ar: "النقلة 5. Nd5! تقفز بالحصان إلى موقع مركزي مزعج للغاية.",
            },
          },
          {
            expectedSan: "Bg5",
            explanation: {
              en: "6. Bg5 forces awkward concessions like ...f6 or ...Nce7.",
              fr: "6. Fg5 provoque des affaiblissements comme ...f6 ou ...Cce7.",
              ar: "النقلة 6. Bg5 تضغط على الوزير وتجبر الأسود على تنازلات.",
            },
          },
        ],
      },
      {
        id: "tk_m1",
        tier: "master",
        eco: "C47",
        title: {
          en: "Belgrade Gambit",
          fr: "Gambit de Belgrade",
          ar: "غامبت بلغراد",
        },
        subtitle: {
          en: "Sacrifice d4 for fierce initiative",
          fr: "Sacrifier d4 pour une forte initiative",
          ar: "التضحية ببيدق لفتح أوتار الهجوم",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "d4", "exd4"],
        steps: [
          {
            expectedSan: "Nd5",
            opponentReplySan: "Nxd5",
            explanation: {
              en: "5. Nd5 initiates the sharp Belgrade setup challenging Black's coordination.",
              fr: "5. Cd5 lance le gambit de Belgrade pour perturber la coordination noire.",
              ar: "النقلة 5. Nd5 تبدأ خطة بلغراد الهجومية المربكة.",
            },
          },
          {
            expectedSan: "exd5",
            explanation: {
              en: "6. exd5 attacks the c6 knight and opens the e-file directly at Black's king.",
              fr: "6. exd5 chasse le cavalier et ouvre la colonne e vers le roi noir.",
              ar: "الأخذ 6. exd5 يطرد الحصان ويفتح عمود e مباشرة ضد الملك.",
            },
          },
        ],
      },
      {
        id: "tk_c2",
        tier: "club",
        eco: "C48",
        title: {
          en: "Rubinstein Four Knights Break",
          fr: "Rupture contre la Rubinstein",
          ar: "اختراق ضد روبنشتاين",
        },
        subtitle: {
          en: "Answer 4...Nd4 smoothly with Nxd4",
          fr: "Répondre à 4...Cd4 par Cxd4",
          ar: "الرد المرن على 4...Nd4 بالتبادل",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Nd4"],
        steps: [
          {
            expectedSan: "Nxd4",
            opponentReplySan: "exd4",
            explanation: {
              en: "5. Nxd4 forces Black's pawn off e5 and kicks open the center.",
              fr: "5. Cxd4 chasse le pion e5 et ouvre le centre.",
              ar: "الأخذ 5. Nxd4 يفتح الوسط ويخلق فرصًا تكتيكية سريعة.",
            },
          },
          {
            expectedSan: "e5",
            explanation: {
              en: "6. e5! counterattacks the f6 knight immediately, keeping a lively initiative.",
              fr: "6. e5 ! contre-attaque aussitôt le cavalier f6.",
              ar: "النقلة 6. e5! تهاجم الحصان مباشرة وتبقي المبادرة للأبيض.",
            },
          },
        ],
      },
      {
        id: "tk_m2",
        tier: "master",
        eco: "C49",
        title: {
          en: "Symmetrical Spanish Maneuver",
          fr: "Manœuvre symétrique espagnole",
          ar: "مناورة الإسبانية المتماثلة",
        },
        subtitle: {
          en: "Coordinate Bg5 and Re1 for steady pressure",
          fr: "Coordonner Fg5 et Te1 pour une pression durable",
          ar: "تنسيق الفيل والرخ للضغط طويل المدى",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Bb4", "O-O", "O-O", "d3", "d6"],
        steps: [
          {
            expectedSan: "Bg5",
            opponentReplySan: "Bxc3",
            explanation: {
              en: "7. Bg5 threatens Nd5 piling onto the pinned f6 knight!",
              fr: "7. Fg5 menace Cd5 sur le cavalier cloué f6 !",
              ar: "النقلة 7. Bg5 تهدد بالقفز بـ Nd5 لمضاعفة الضغط على f6.",
            },
          },
          {
            expectedSan: "bxc3",
            explanation: {
              en: "8. bxc3 keeps the bishop pair and reinforces the d4 center square.",
              fr: "8. bxc3 conserve la paire de fous et consolide le centre d4.",
              ar: "الأخذ 8. bxc3 يحتفظ بزوج الفيلة ويعزز السيطرة على المربع d4.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "tk_trap_1",
        eco: "C46",
        title: {
          en: "Don't Miss the Fork Trick!",
          fr: "Ne ratez pas la fourchette centrale !",
          ar: "لا تفوّت شوكة الوسط!",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Bc5"],
        blunderSan: "Bc4",
        bestSan: "Nxe5",
        opponentReplySan: "Nxe5",
        explanation: {
          en: "After 3...Bc5, passive 4. Bc4 misses 4. Nxe5! Nxe5 5. d4! winning back the piece with center domination.",
          fr: "Après 3...Fc5, jouez 4. Cxe5 ! Cxe5 5. d4 ! pour dominer le centre.",
          ar: "بعد 3...Bc5، النقلة 4. Nxe5! ثم 5. d4! تمنح الأبيض سيطرة ساحقة على الوسط.",
        },
      },
      {
        id: "tk_trap_2",
        eco: "C47",
        title: {
          en: "Respect the Pin After Bb4",
          fr: "Respecter le clouage après Fb4",
          ar: "احترم ربط الفيل بعد Bb4",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "d4", "exd4", "Nxd4", "Bb4"],
        blunderSan: "Bc4",
        bestSan: "Nxc6",
        opponentReplySan: "bxc6",
        explanation: {
          en: "6. Bc4?? drops the e4 pawn to ...Nxe4. Resolve tension cleanly with 6. Nxc6 bxc6 7. Bd3.",
          fr: "6. Fc4?? perd le pion e4 après ...Cxe4. Jouez d'abord 6. Cxc6 !",
          ar: "النقلة 6. Bc4?? تخسر بيدق e4! تخلّص من الضغط بـ 6. Nxc6 أولًا.",
        },
      },
      {
        id: "tk_trap_3",
        eco: "C48",
        title: {
          en: "Protect e4 Before Grabbing e5",
          fr: "Protéger e4 avant de prendre e5",
          ar: "أمّن e4 قبل أخذ e5",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Bb4", "O-O", "O-O"],
        blunderSan: "Bxc6",
        bestSan: "d3",
        opponentReplySan: "d6",
        explanation: {
          en: "6. d3 solidifies e4 and prepares Bg5, keeping full classical balance.",
          fr: "6. d3 consolide e4 et prépare Fg5 en conservant l'harmonie.",
          ar: "النقلة 6. d3 تحصّن بيدق e4 وتمهّد لانتشار الفيل بـ Bg5.",
        },
      },
    ],
    lines: [
      {
        id: "tk_line_1",
        eco: "C46",
        name: {
          en: "Center Fork Trick",
          fr: "Fourchette centrale",
          ar: "خدعة شوكة الوسط",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Bc5", "Nxe5", "Nxe5", "d4", "Bd6", "dxe5", "Bxe5", "Bd3", "d6", "O-O", "Nf6"],
        masterStats: { whitePct: 47, drawPct: 28, blackPct: 25 },
      },
      {
        id: "tk_line_2",
        eco: "C47",
        name: {
          en: "Scotch Four Knights",
          fr: "Quatre Cavaliers écossaise",
          ar: "الأحصنة الأربعة الأسكتلندية",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "d4", "exd4", "Nxd4", "Bb4", "Nxc6", "bxc6", "Bd3", "d5", "exd5", "cxd5"],
        masterStats: { whitePct: 34, drawPct: 40, blackPct: 26 },
      },
      {
        id: "tk_line_3",
        eco: "C48",
        name: {
          en: "Spanish Four Knights",
          fr: "Quatre Cavaliers espagnole",
          ar: "الأحصنة الأربعة الإسبانية",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Bb4", "O-O", "O-O", "d3", "d6", "Bg5", "Bxc3", "bxc3", "Qe7"],
        masterStats: { whitePct: 32, drawPct: 46, blackPct: 22 },
      },
      {
        id: "tk_line_4",
        eco: "C46",
        name: {
          en: "Three Knights vs ...g6",
          fr: "Trois Cavaliers contre ...g6",
          ar: "الأحصنة الثلاثة ضد ...g6",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "g6", "d4", "exd4", "Nd5", "Bg7", "Bg5", "f6", "Bf4", "d6", "Nxd4", "Nge7"],
        masterStats: { whitePct: 43, drawPct: 31, blackPct: 26 },
      },
      {
        id: "tk_line_5",
        eco: "C47",
        name: {
          en: "Center Fork Gambit Trick",
          fr: "Piège central des Quatre Cavaliers",
          ar: "خدعة الشوكة المركزية",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Nxe5", "Nxe5", "d4", "Ng6", "e5", "Ng8", "Bc4", "d5", "Bxd5", "c6", "Bb3", "Be6"],
        masterStats: { whitePct: 39, drawPct: 28, blackPct: 33 },
      },
    ],
  },
  {
    id: "french_defense",
    eco: "C00",
    playerColor: "b",
    category: "openings",
    previewMovesSan: ["e4", "e6", "d4", "d5"],
    title: {
      en: "French Defense",
      fr: "Défense Française",
      ar: "الدفاع الفرنسي",
    },
    subtitle: {
      en: "Resilient counterattacking structure via 1. e4 e6 2. d4 d5",
      fr: "Structure solide et contre-attaque sur d4 après 1. e4 e6",
      ar: "هيكل متين وهجوم مضاد على d4 يبدأ بـ 1. e4 e6 2. d4 d5",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Solid Pawn Chain",
        fr: "Débutant, Section 1 — Chaîne de pions solide",
        ar: "مبتدئ، القسم 1 — بناء السلسلة الفرنسية",
      },
      amateur: {
        en: "Amateur, Section 1 — Strike the d4 Base",
        fr: "Amateur, Section 1 — Attaquer la base d4",
        ar: "هاوٍ، القسم 1 — ضرب قاعدة سلسلة الأبيض",
      },
      club: {
        en: "Club, Section 1 — Winawer & Tarrasch Counterplay",
        fr: "Club, Section 1 — Contre-jeu Winawer et Tarrasch",
        ar: "متقدم، القسم 1 — الهجوم المضاد في فيناور وتاراش",
      },
      master: {
        en: "Master, Section 1 — Classical Precision",
        fr: "Maître, Section 1 — Précision classique",
        ar: "أستاذ، القسم 1 — دقة الدفاع الفرنسي الكلاسيكي",
      },
    },
    nodes: [
      {
        id: "fr_b1",
        tier: "beginner",
        eco: "C00",
        title: {
          en: "Build the French Wall",
          fr: "Ériger le mur français",
          ar: "بناء السور الفرنسي",
        },
        subtitle: {
          en: "Prepare ...d5 safely with e6",
          fr: "Préparer ...d5 solidement avec e6",
          ar: "تهيئة ...d5 بنقلة e6",
        },
        setupMovesSan: ["e4"],
        steps: [
          {
            expectedSan: "e6",
            opponentReplySan: "d4",
            explanation: {
              en: "1...e6 prepares to challenge White's center immediately with ...d5.",
              fr: "1...e6 prépare la contestation immédiate du centre avec ...d5.",
              ar: "النقلة 1...e6 تحضّر لضرب مركز الأبيض مباشرة بـ ...d5.",
            },
          },
          {
            expectedSan: "d5",
            explanation: {
              en: "2...d5 hits e4 right away and forces White to make a structural decision.",
              fr: "2...d5 attaque e4 et oblige les Blancs à définir le centre.",
              ar: "النقلة 2...d5 تهاجم e4 فورًا وتجبر الأبيض على تحديد شكل الوسط.",
            },
          },
        ],
      },
      {
        id: "fr_b2",
        tier: "beginner",
        eco: "C02",
        title: {
          en: "Attack the Advance Center",
          fr: "Attaquer la variante d'Avance",
          ar: "مهاجمة تفريع التقدم",
        },
        subtitle: {
          en: "Always undermine d4 with ...c5",
          fr: "Saper la base d4 avec ...c5",
          ar: "تقويض بيدق d4 عبر ...c5",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "e5"],
        steps: [
          {
            expectedSan: "c5",
            opponentReplySan: "c3",
            explanation: {
              en: "3...c5 is the soul of the French Defense, immediately pressuring d4.",
              fr: "3...c5 est l'âme de la Française et met aussitôt d4 sous pression.",
              ar: "النقلة 3...c5 هي روح الدفاع الفرنسي لأنها تضغط فورًا على قاعدة d4.",
            },
          },
          {
            expectedSan: "Nc6",
            explanation: {
              en: "4...Nc6 adds a second attacker to d4 before bringing the queen to b6.",
              fr: "4...Cc6 ajoute une deuxième attaque sur d4 avant ...Db6.",
              ar: "النقلة 4...Nc6 تزيد الضغط على d4 تمهيدًا لـ ...Qb6.",
            },
          },
        ],
      },
      {
        id: "fr_a1",
        tier: "amateur",
        eco: "C02",
        title: {
          en: "Triple Pressure on d4",
          fr: "Triple pression sur d4",
          ar: "الضغط الثلاثي على d4",
        },
        subtitle: {
          en: "Bring the queen to b6 to hit d4 and b2",
          fr: "Activer la dame en b6 pour viser d4 et b2",
          ar: "دفع الوزير إلى b6 للهجوم المزدوج",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "e5", "c5", "c3", "Nc6", "Nf3"],
        steps: [
          {
            expectedSan: "Qb6",
            opponentReplySan: "a3",
            explanation: {
              en: "5...Qb6 attacks d4 three times and ties down White's dark-squared bishop to b2.",
              fr: "5...Db6 cible d4 et empêche le développement libre du fou c1.",
              ar: "النقلة 5...Qb6 تضغط على d4 وتقيد فيل الأبيض بحماية b2.",
            },
          },
          {
            expectedSan: "Nh6",
            explanation: {
              en: "6...Nh6 prepares the dynamic maneuver ...Nf5 putting maximum heat on d4.",
              fr: "6...Ch6 prépare la manœuvre ...Cf5 pour augmenter la pression sur d4.",
              ar: "النقلة 6...Nh6 تهيئ انتقال الحصان إلى f5 لمضاعفة الضغط على d4.",
            },
          },
        ],
      },
      {
        id: "fr_a2",
        tier: "amateur",
        eco: "C01",
        title: {
          en: "Equalize the Exchange",
          fr: "Égaliser dans la variante d'Échange",
          ar: "التوازن ضد تفريع التبادل",
        },
        subtitle: {
          en: "Mirror quickly with Nf6 and Bd6",
          fr: "Développer vite Cf6 et Fd6",
          ar: "الانتشار السريع بـ Nf6 وBd6",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "exd5", "exd5", "Nf3"],
        steps: [
          {
            expectedSan: "Bd6",
            opponentReplySan: "Bd3",
            explanation: {
              en: "4...Bd6 claims the best diagonal right away without blocking the c8 bishop.",
              fr: "4...Fd6 active immédiatement le fou sans gêner celui de c8.",
              ar: "النقلة 4...Bd6 تفعّل الفيل على وتر ممتاز وتبقي مسار فيل c8 مفتوحًا.",
            },
          },
          {
            expectedSan: "Nf6",
            explanation: {
              en: "5...Nf6 prepares quick castling and easy equality.",
              fr: "5...Cf6 prépare le petit roque et une égalité confortable.",
              ar: "النقلة 5...Nf6 تحضّر للتبييت السريع وتحقق تعادلًا مريحًا.",
            },
          },
        ],
      },
      {
        id: "fr_c1",
        tier: "club",
        eco: "C15",
        title: {
          en: "Pin the Knight (Winawer)",
          fr: "Clouer le cavalier (Winawer)",
          ar: "ربط الحصان في تفريع فيناور",
        },
        subtitle: {
          en: "Counter 3. Nc3 sharply with ...Bb4",
          fr: "Répondre à 3. Cc3 par le clouage ...Fb4",
          ar: "مواجهة 3. Nc3 بربط حاد ...Bb4",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "Nc3"],
        steps: [
          {
            expectedSan: "Bb4",
            opponentReplySan: "e5",
            explanation: {
              en: "3...Bb4 pins c3 and threatens to capture White's key e4 pawn.",
              fr: "3...Fb4 cloue c3 et menace directement le pion e4.",
              ar: "النقلة 3...Bb4 تربط الحصان وتهدد بيدق e4 مباشرة.",
            },
          },
          {
            expectedSan: "c5",
            explanation: {
              en: "4...c5 immediately undermines d4 while White's knight remains pinned.",
              fr: "4...c5 attaque d4 pendant que le cavalier c3 reste cloué.",
              ar: "النقلة 4...c5 تضرب قاعدة d4 فورًا بينما الحصان مربوط.",
            },
          },
        ],
      },
      {
        id: "fr_m1",
        tier: "master",
        eco: "C06",
        title: {
          en: "Meet the Tarrasch",
          fr: "Contrer la Tarrasch",
          ar: "مواجهة تفريع تاراش",
        },
        subtitle: {
          en: "Open the center against 3. Nd2 with ...Nf6",
          fr: "Jouer ...Cf6 contre 3. Cd2",
          ar: "الرد المرن ...Nf6 ضد 3. Nd2",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "Nd2"],
        steps: [
          {
            expectedSan: "Nf6",
            opponentReplySan: "e5",
            explanation: {
              en: "3...Nf6 provokes e5 before maneuvering the knight cleanly to d7.",
              fr: "3...Cf6 provoque e5 avant de replacer le cavalier en d7.",
              ar: "النقلة 3...Nf6 تستدرج e5 قبل التراجع بالحصان إلى d7.",
            },
          },
          {
            expectedSan: "Nfd7",
            explanation: {
              en: "4...Nfd7 prepares ...c5 right away to break apart White's center.",
              fr: "4...Cfd7 prépare immédiatement ...c5 pour attaquer le centre.",
              ar: "النقلة 4...Nfd7 تمهّد لضربة ...c5 وتفكيك سلسلة الأبيض.",
            },
          },
        ],
      },
      {
        id: "fr_c2",
        tier: "club",
        eco: "C18",
        title: {
          en: "Winawer Poisoned Pawn Strike",
          fr: "Frappe dans la Winawer",
          ar: "هجوم فيناور المضاد",
        },
        subtitle: {
          en: "Put immediate heat on g2 and d4 after Bxc3+",
          fr: "Mettre la pression sur g2 et d4 après Fxc3+",
          ar: "مضاعفة الضغط على g2 وd4 بعد أسر الحصان",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "Nc3", "Bb4", "e5", "c5", "a3", "Bxc3+", "bxc3", "Ne7", "Qg4"],
        steps: [
          {
            expectedSan: "Qc7",
            opponentReplySan: "Qxg7",
            explanation: {
              en: "7...Qc7 fights for c3 and prepares ...Rg8 with ferocious counterplay along the open files.",
              fr: "7...Dc7 vise c3 et prépare ...Tg8 pour un contre-jeu redoutable.",
              ar: "النقلة 7...Qc7 تهدد c3 وتهيئ ...Rg8 بهجوم مضاد خطير.",
            },
          },
          {
            expectedSan: "Rg8",
            explanation: {
              en: "8...Rg8 traps White's queen temporarily and unleashes Black's rooks!",
              fr: "8...Tg8 repousse la dame et active la tour sur la colonne g.",
              ar: "النقلة 8...Rg8 تطرد الوزير وتفتح هجومًا كاسحًا على عمود g.",
            },
          },
        ],
      },
      {
        id: "fr_m2",
        tier: "master",
        eco: "C11",
        title: {
          en: "Classical Steinitz Counterattack",
          fr: "Contre-attaque Steinitz classique",
          ar: "الهجوم المضاد في شتاينتس",
        },
        subtitle: {
          en: "Use ...a6 and ...c5 to unravel White's center",
          fr: "Jouer ...c5 pour démanteler le centre blanc",
          ar: "الاعتماد على ...c5 لتفكيك مركز الأبيض",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "Nc3", "Nf6", "e5", "Nfd7", "f4"],
        steps: [
          {
            expectedSan: "c5",
            opponentReplySan: "Nf3",
            explanation: {
              en: "5...c5 is mandatory before White cements the center completely.",
              fr: "5...c5 est indispensable avant que les Blancs ne verrouillent tout.",
              ar: "النقلة 5...c5 ضرورية فورًا لضرب قاعدة d4 قبل إحكامها.",
            },
          },
          {
            expectedSan: "Nc6",
            explanation: {
              en: "6...Nc6 increases pressure on d4 and prepares ...cxd4 and ...Qb6.",
              fr: "6...Cc6 accroît la pression sur d4 et prépare ...Db6.",
              ar: "النقلة 6...Nc6 تضاعف الضغط على d4 وتمهّد لـ ...Qb6.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "fr_trap_1",
        eco: "C02",
        title: {
          en: "Milner-Barry Poisoned Pawn",
          fr: "Piège du pion d4 (Milner-Barry)",
          ar: "فخ البيدق المسموم على d4",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "e5", "c5", "c3", "Nc6", "Nf3", "Qb6", "Bd3"],
        blunderSan: "Bd7",
        bestSan: "cxd4",
        opponentReplySan: "cxd4",
        explanation: {
          en: "Against 6. Bd3, trade on d4 immediately! If White recaptures passively you win the d4 pawn after ...Bd7 and ...Nxd4.",
          fr: "Contre 6. Fd3, échangez vite en d4 pour exploiter le fou non protégé.",
          ar: "ضد 6. Bd3، بدّل على d4 فورًا لكشف ضعف حماية الوسط.",
        },
      },
      {
        id: "fr_trap_2",
        eco: "C00",
        title: {
          en: "Don't Block Your Own c5 Break",
          fr: "Ne bloquez pas votre rupture ...c5",
          ar: "لا تعيق نقلة ...c5 بـ ...Nc6",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "e5"],
        blunderSan: "Nc6",
        bestSan: "c5",
        opponentReplySan: "c3",
        explanation: {
          en: "3...Nc6 blocks the c-pawn! Always play 3...c5 before developing the knight behind it.",
          fr: "3...Cc6 bloque le pion c ! Jouez toujours 3...c5 avant de sortir le cavalier.",
          ar: "النقلة 3...Nc6 تغلق طريق بيدق c! العب 3...c5 دائمًا قبل الحصان.",
        },
      },
      {
        id: "fr_trap_3",
        eco: "C11",
        title: {
          en: "Save the Center After 3. Nc3",
          fr: "Trouver la bonne pression après 3. Cc3",
          ar: "الرد الصحيح ضد 3. Nc3",
        },
        setupMovesSan: ["e4", "e6", "d4", "d5", "Nc3", "Nf6", "Bg5"],
        blunderSan: "h6",
        bestSan: "Be7",
        opponentReplySan: "e5",
        explanation: {
          en: "4...Be7 smoothly breaks the pin against the queen without creating kingside weaknesses.",
          fr: "4...Fe7 brise proprement le clouage sans affaiblir le roque.",
          ar: "النقلة 4...Be7 تفك الربط بهدوء دون إضعاف جناح الملك.",
        },
      },
    ],
    lines: [
      {
        id: "fr_line_1",
        eco: "C02",
        name: {
          en: "Advance Variation",
          fr: "Variante d'Avance",
          ar: "تفريع التقدم",
        },
        lineMovesSan: ["e4", "e6", "d4", "d5", "e5", "c5", "c3", "Nc6", "Nf3", "Qb6", "a3", "Nh6", "b4", "cxd4", "cxd4", "Nf5"],
        masterStats: { whitePct: 37, drawPct: 33, blackPct: 30 },
      },
      {
        id: "fr_line_2",
        eco: "C15",
        name: {
          en: "Winawer Variation",
          fr: "Variante Winawer",
          ar: "تفريع فيناور",
        },
        lineMovesSan: ["e4", "e6", "d4", "d5", "Nc3", "Bb4", "e5", "c5", "a3", "Bxc3+", "bxc3", "Ne7", "Qg4", "Qc7", "Qxg7", "Rg8"],
        masterStats: { whitePct: 38, drawPct: 32, blackPct: 30 },
      },
      {
        id: "fr_line_3",
        eco: "C06",
        name: {
          en: "Tarrasch Variation",
          fr: "Variante Tarrasch",
          ar: "تفريع تاراش",
        },
        lineMovesSan: ["e4", "e6", "d4", "d5", "Nd2", "Nf6", "e5", "Nfd7", "Bd3", "c5", "c3", "Nc6", "Ne2", "cxd4", "cxd4", "f6"],
        masterStats: { whitePct: 36, drawPct: 38, blackPct: 26 },
      },
      {
        id: "fr_line_4",
        eco: "C01",
        name: {
          en: "Exchange Variation",
          fr: "Variante d'Échange",
          ar: "تفريع التبادل",
        },
        lineMovesSan: ["e4", "e6", "d4", "d5", "exd5", "exd5", "Nf3", "Bd6", "Bd3", "Nf6", "O-O", "O-O", "Bg5", "Bg4", "Nbd2", "Nbd7"],
        masterStats: { whitePct: 33, drawPct: 45, blackPct: 22 },
      },
      {
        id: "fr_line_5",
        eco: "C13",
        name: {
          en: "Classical Burn / 4. Bg5",
          fr: "Classique 4. Fg5",
          ar: "التفريع الكلاسيكي 4. Bg5",
        },
        lineMovesSan: ["e4", "e6", "d4", "d5", "Nc3", "Nf6", "Bg5", "Be7", "e5", "Nfd7", "Bxe7", "Qxe7", "f4", "O-O", "Nf3", "c5", "Qd2", "Nc6"],
        masterStats: { whitePct: 38, drawPct: 34, blackPct: 28 },
      },
    ],
  },
  {
    id: "london_system",
    eco: "D02",
    playerColor: "w",
    category: "openings",
    previewMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3"],
    title: {
      en: "London System",
      fr: "Système de Londres",
      ar: "نظام لندن",
    },
    subtitle: {
      en: "Universal, rock-solid pyramid built around 1. d4, 2. Bf4, and e3",
      fr: "Pyramide universelle et solide autour de d4, Ff4 et e3",
      ar: "هرم بيادق صلب وشامل يبدأ بـ 1. d4 ثم 2. Bf4 وe3",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — The London Pyramid",
        fr: "Débutant, Section 1 — La pyramide de Londres",
        ar: "مبتدئ، القسم 1 — بناء هرم لندن",
      },
      amateur: {
        en: "Amateur, Section 1 — Claim the e5 Outpost",
        fr: "Amateur, Section 1 — L'avant-poste e5",
        ar: "هاوٍ، القسم 1 — تثبيت مربع e5",
      },
      club: {
        en: "Club, Section 1 — Meeting ...c5 & ...Qb6",
        fr: "Club, Section 1 — Répondre à ...c5 et ...Db6",
        ar: "متقدم، القسم 1 — التصدي لـ ...c5 و...Qb6",
      },
      master: {
        en: "Master, Section 1 — Flexible Attacking Plans",
        fr: "Maître, Section 1 — Plans d'attaque flexibles",
        ar: "أستاذ، القسم 1 — خطط الهجوم المرنة",
      },
    },
    nodes: [
      {
        id: "ld_b1",
        tier: "beginner",
        eco: "D02",
        title: {
          en: "Bring the Bishop Outside",
          fr: "Sortir le fou de cases noires",
          ar: "إخراج الفيل خارج السلسلة",
        },
        subtitle: {
          en: "Play Bf4 before locking e3",
          fr: "Jouer Ff4 avant de fermer avec e3",
          ar: "نشر الفيل Bf4 قبل إغلاق e3",
        },
        setupMovesSan: ["d4", "d5"],
        steps: [
          {
            expectedSan: "Bf4",
            opponentReplySan: "Nf6",
            explanation: {
              en: "2. Bf4 puts the dark-squared bishop outside the pawn chain right away.",
              fr: "2. Ff4 active le fou de cases noires à l'extérieur de la chaîne.",
              ar: "النقلة 2. Bf4 تخرج الفيل الداكن خارج سلسلة البيادق فورًا.",
            },
          },
          {
            expectedSan: "e3",
            explanation: {
              en: "3. e3 reinforces d4 and opens the light-squared bishop's diagonal.",
              fr: "3. e3 consolide d4 et libère le fou de cases blanches.",
              ar: "النقلة 3. e3 تحصّن d4 وتفتح مسار الفيل الفاتح.",
            },
          },
        ],
      },
      {
        id: "ld_b2",
        tier: "beginner",
        eco: "D02",
        title: {
          en: "Complete the Pyramid",
          fr: "Compléter la pyramide",
          ar: "إكمال الهرم الدفاعي",
        },
        subtitle: {
          en: "Fortify d4 with c3 and develop Nf3",
          fr: "Renforcer d4 avec c3 et Cf3",
          ar: "تدعيم d4 بنقلتي Nf3 وc3",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "e6"],
        steps: [
          {
            expectedSan: "Nf3",
            opponentReplySan: "Bd6",
            explanation: {
              en: "4. Nf3 controls e5 and prepares kingside castling.",
              fr: "4. Cf3 contrôle e5 et prépare le petit roque.",
              ar: "النقلة 4. Nf3 تسيطر على e5 وتحضّر للتبييت.",
            },
          },
          {
            expectedSan: "Bg3",
            explanation: {
              en: "5. Bg3 keeps the bishop pair pressure; if ...Bxg3 hxg3 opens the h-file for the rook!",
              fr: "5. Fg3 offre la colonne h à la tour en cas d'échange en g3.",
              ar: "النقلة 5. Bg3 تمنحك عمود h مفتوحًا للهجوم إذا تبادل الخصم في g3.",
            },
          },
        ],
      },
      {
        id: "ld_a1",
        tier: "amateur",
        eco: "D02",
        title: {
          en: "Plant the Knight on e5",
          fr: "Installer le cavalier en e5",
          ar: "تثبيت الحصان في e5",
        },
        subtitle: {
          en: "Seize the classic London attacking square",
          fr: "Occuper la case d'attaque clé e5",
          ar: "احتلال مربع الهجوم الكلاسيكي e5",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3", "Nc6", "Nd2", "e6", "Ngf3", "Bd6", "Bg3", "O-O"],
        steps: [
          {
            expectedSan: "Bd3",
            explanation: {
              en: "Active placement on d3 targets h7 and guards e4.",
              fr: "Le fou en d3 vise h7 et contrôle e4.",
              ar: "الفيل في d3 يصوّب على h7 ويؤمّن e4.",
            },
          },
        ],
      },
      {
        id: "ld_a2",
        tier: "amateur",
        eco: "D02",
        title: {
          en: "Solid c3 Against ...c5",
          fr: "Solide c3 contre ...c5",
          ar: "صلابة c3 ضد ...c5",
        },
        subtitle: {
          en: "Keep d4 rock-solid",
          fr: "Maintenir d4 inébranlable",
          ar: "إبقاء مربع d4 صلبًا للغاية",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "c5"],
        steps: [
          {
            expectedSan: "c3",
            opponentReplySan: "Nc6",
            explanation: {
              en: "4. c3 ensures d4 can always be recaptured by a pawn.",
              fr: "4. c3 assure une reprise par un pion sur d4.",
              ar: "النقلة 4. c3 تضمن بقاء سلسلة البيادق متماسكة عند أي تبادل.",
            },
          },
          {
            expectedSan: "Nd2",
            explanation: {
              en: "5. Nd2 prepares Ngf3 without blocking c3 or losing control over e4.",
              fr: "5. Cd2 coordonne parfaitement les cavaliers pour contrôler e4.",
              ar: "النقلة 5. Nd2 تنسّق عمل الحصانين لدعم مربعي e4 وc4.",
            },
          },
        ],
      },
      {
        id: "ld_c1",
        tier: "club",
        eco: "D02",
        title: {
          en: "Defuse ...Qb6 Pressure",
          fr: "Neutraliser la pression ...Db6",
          ar: "تفكيك ضغط ...Qb6",
        },
        subtitle: {
          en: "Protect b2 without retreating passively",
          fr: "Défendre b2 de façon active",
          ar: "حماية b2 دون تراجع سلبي",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3", "Qb6"],
        steps: [
          {
            expectedSan: "Qb3",
            opponentReplySan: "c4",
            explanation: {
              en: "5. Qb3 challenges the queen directly; if Black trades on b3, axb3 opens the a-file!",
              fr: "5. Db3 propose l'échange : après ...Dxb3 axb3, la colonne a s'ouvre.",
              ar: "النقلة 5. Qb3 تتحدى الوزير وتفتح عمود a لرخ الأبيض إذا تم التبادل.",
            },
          },
          {
            expectedSan: "Qc2",
            explanation: {
              en: "6. Qc2 steps aside cleanly while maintaining eyes on h7 and the e4 break.",
              fr: "6. Dc2 conserve l'activité de la dame et surveille e4.",
              ar: "النقلة 6. Qc2 تحفظ الوزير نشطًا مع مراقبة e4 وh7.",
            },
          },
        ],
      },
      {
        id: "ld_m1",
        tier: "master",
        eco: "D02",
        title: {
          en: "The e5 Outpost Launch",
          fr: "Déploiement en e5",
          ar: "إطلاق الحصان نحو e5",
        },
        subtitle: {
          en: "Establish the classic London knight outpost",
          fr: "Ancrer le cavalier dans l'avant-poste e5",
          ar: "تثبيت الحصان المركزي لدعم الهجوم",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nf3", "Bd6", "Bg3", "O-O", "Nbd2", "c5", "c3", "Nc6", "Bd3", "Re8"],
        steps: [
          {
            expectedSan: "Ne5",
            explanation: {
              en: "Planting the knight on e5 locks the center and launches a kingside initiative.",
              fr: "Installer le cavalier en e5 verrouille le centre et prépare l'attaque.",
              ar: "تثبيت الحصان في e5 يقفل الوسط ويطلق هجومًا قويًا على جناح الملك.",
            },
          },
        ],
      },
      {
        id: "ld_c2",
        tier: "club",
        eco: "D02",
        title: {
          en: "Meet ...Bd6 Without Losing Tempo",
          fr: "Contrer ...Fd6 avec précision",
          ar: "الرد المرن على ...Bd6",
        },
        subtitle: {
          en: "Keep bishop harmony and open the h-file",
          fr: "Préserver le fou et ouvrir la colonne h",
          ar: "حفظ الفيل وفتح عمود h للهجوم",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nd2", "Bd6"],
        steps: [
          {
            expectedSan: "Bg3",
            opponentReplySan: "O-O",
            explanation: {
              en: "5. Bg3 keeps the bishop pair and invites ...Bxg3 hxg3 to unleash the h1 rook!",
              fr: "5. Fg3 offre la colonne h si les Noirs prennent en g3.",
              ar: "النقلة 5. Bg3 تفعّل عمود h لرخ الأبيض إذا بادل الأسود الفيل.",
            },
          },
          {
            expectedSan: "Ngf3",
            explanation: {
              en: "6. Ngf3 controls e5 and completes the solid London triangle.",
              fr: "6. Cgf3 contrôle e5 et achève la formation solide.",
              ar: "النقلة 6. Ngf3 تضبط مربع e5 وتكمل تشكيل لندن المتماسك.",
            },
          },
        ],
      },
      {
        id: "ld_m2",
        tier: "master",
        eco: "A48",
        title: {
          en: "London vs King's Indian Precision",
          fr: "Précision contre l'Est-Indienne",
          ar: "الدقة ضد الدفاع الهندي للملك",
        },
        subtitle: {
          en: "Build h3 + Bh2 before pushing c3",
          fr: "Créer le refuge h2 avant de consolider c3",
          ar: "تأمين ملاذ الفيل بـ h3 قبل الهجوم",
        },
        setupMovesSan: ["d4", "Nf6", "Bf4", "g6", "e3", "Bg7", "Nf3", "O-O", "h3", "d6"],
        steps: [
          {
            expectedSan: "Be2",
            opponentReplySan: "Nbd7",
            explanation: {
              en: "6. Be2 develops flexibly and prepares quick castling before challenging the center.",
              fr: "6. Fe2 développe avec souplesse avant le petit roque.",
              ar: "النقلة 6. Be2 تحافظ على مرونة خطتك وتهيئ التبييت الآمن.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "7. O-O keeps the king safe before launching c4 or Bh2-Nbd2 maneuvers.",
              fr: "7. O-O met le roi à l'abri avant d'ouvrir le jeu.",
              ar: "التبييت 7. O-O يؤمّن الملك قبل التحول لخطط c4 أو المناورة في الوسط.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "ld_trap_1",
        eco: "D02",
        title: {
          en: "Remember the h3 Retreat Square",
          fr: "Ménager la case h2/h3 au fou",
          ar: "تأمين مربع التراجع للفيل",
        },
        setupMovesSan: ["d4", "Nf6", "Bf4", "e6", "e3", "d5", "Nf3", "Bd6"],
        blunderSan: "Nc3",
        bestSan: "Bg3",
        opponentReplySan: "O-O",
        explanation: {
          en: "Pull back 5. Bg3 so ...Bxg3 hxg3 opens the h-file for your rook rather than letting Black double awkward pawns on f4.",
          fr: "Repliez en 5. Fg3 pour activer la colonne h après ...Fxg3 hxg3.",
          ar: "التراجع 5. Bg3 يفتح عمود h لرخك إذا أخذ الخصم الفيل!",
        },
      },
      {
        id: "ld_trap_2",
        eco: "D02",
        title: {
          en: "Answer ...Qb6 With Qb3!",
          fr: "Répondre à ...Db6 par Db3 !",
          ar: "واجه ...Qb6 بنقلة Qb3!",
        },
        setupMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3", "Qb6"],
        blunderSan: "Nd2",
        bestSan: "Qb3",
        opponentReplySan: "c4",
        explanation: {
          en: "5. Nd2?? blunders the b2 pawn to ...Qxb2! Meet ...Qb6 confidently with 5. Qb3.",
          fr: "5. Cd2?? perd le pion b2 après ...Dxb2 ! Jouez 5. Db3.",
          ar: "النقلة 5. Nd2?? تترك بيدق b2 معلقًا! واجهها بـ 5. Qb3.",
        },
      },
      {
        id: "ld_trap_3",
        eco: "D02",
        title: {
          en: "Stop ...Nh5 From Ruining Bf4",
          fr: "Conserver le fou de cases noires",
          ar: "احمِ فيل لندن من ...Nh5",
        },
        setupMovesSan: ["d4", "Nf6", "Bf4", "g6", "e3", "Bg7", "Nf3", "O-O"],
        blunderSan: "Bd3",
        bestSan: "h3",
        opponentReplySan: "d6",
        explanation: {
          en: "5. h3 carves out h2 so Black cannot easily trade off your prized London bishop with ...Nh5.",
          fr: "5. h3 crée une case de retraite en h2 contre ...Ch5.",
          ar: "النقلة 5. h3 تمنح الفيل ملاذًا في h2 ضد تهديد ...Nh5.",
        },
      },
    ],
    lines: [
      {
        id: "ld_line_1",
        eco: "D02",
        name: {
          en: "Classical London Pyramid",
          fr: "Pyramide classique",
          ar: "هرم لندن الكلاسيكي",
        },
        lineMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nf3", "Bd6", "Bg3", "O-O", "Bd3", "c5", "c3", "Nc6", "Nbd2", "Re8", "Ne5"],
        masterStats: { whitePct: 38, drawPct: 36, blackPct: 26 },
      },
      {
        id: "ld_line_2",
        eco: "D02",
        name: {
          en: "London vs ...c5 & ...Qb6",
          fr: "Londres contre ...c5 et ...Db6",
          ar: "لندن ضد ...c5 و...Qb6",
        },
        lineMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3", "Qb6", "Qb3", "c4", "Qc2", "g6", "Nbd2", "Bf5", "Qc1", "Nc6"],
        masterStats: { whitePct: 36, drawPct: 35, blackPct: 29 },
      },
      {
        id: "ld_line_3",
        eco: "D02",
        name: {
          en: "London vs King's Indian",
          fr: "Londres contre Est-Indienne",
          ar: "لندن ضد الهندي للملك",
        },
        lineMovesSan: ["d4", "Nf6", "Bf4", "g6", "e3", "Bg7", "Nf3", "O-O", "h3", "d6", "Be2", "Nbd7", "O-O", "b6", "c3", "Bb7"],
        masterStats: { whitePct: 40, drawPct: 34, blackPct: 26 },
      },
      {
        id: "ld_line_4",
        eco: "D02",
        name: {
          en: "Jobava Setup Variation",
          fr: "Variante Jobava",
          ar: "تفريع جوبافا",
        },
        lineMovesSan: ["d4", "d5", "Bf4", "Nf6", "Nc3", "e6", "e3", "Bd6", "Bg3", "O-O", "Nf3", "b6", "Bd3", "Bb7", "Ne5", "c5"],
        masterStats: { whitePct: 39, drawPct: 31, blackPct: 30 },
      },
      {
        id: "ld_line_5",
        eco: "D02",
        name: {
          en: "London Classical ...b6 Counter",
          fr: "Londres classique contre ...b6",
          ar: "لندن الكلاسيكي ضد ...b6",
        },
        lineMovesSan: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nf3", "c5", "c3", "Nc6", "Nbd2", "Bd6", "Bg3", "O-O", "Bd3", "b6", "Ne5", "Bb7"],
        masterStats: { whitePct: 36, drawPct: 37, blackPct: 27 },
      },
    ],
  },
];

export const FUNDAMENTALS_COURSES: OpeningCourseDefinition[] = [
  {
    id: "fund_center",
    eco: "F01",
    playerColor: "w",
    category: "fundamentals",
    previewMovesSan: ["e4", "e5", "Nf3", "Nc6", "d4"],
    title: {
      en: "Center Control",
      fr: "Contrôle du centre",
      ar: "السيطرة على الوسط",
    },
    subtitle: {
      en: "Master occupying and attacking the four central squares e4, d4, e5, d5",
      fr: "Occuper et contrôler les 4 cases centrales e4, d4, e5, d5",
      ar: "أتقن احتلال وضرب المربعات المركزية الأربعة e4 وd4 وe5 وd5",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Two-Pawn Dream Center",
        fr: "Débutant, Section 1 — Centre idéal à deux pions",
        ar: "مبتدئ، القسم 1 — بناء الوسط المثالي",
      },
      amateur: {
        en: "Amateur, Section 1 — Develop With Tempo",
        fr: "Amateur, Section 1 — Développer avec tempo",
        ar: "هاوٍ، القسم 1 — الانتشار مع كسب الوقت",
      },
      club: {
        en: "Club, Section 1 — Central Tension & Breaks",
        fr: "Club, Section 1 — Tension centrale",
        ar: "متقدم، القسم 1 — الحفاظ على التوتر المركزي",
      },
      master: {
        en: "Master, Section 1 — Opening the Center Against Uncastled Kings",
        fr: "Maître, Section 1 — Ouvrir le centre contre un roi au milieu",
        ar: "أستاذ، القسم 1 — فتح الوسط ضد الملك غير المبيّت",
      },
    },
    nodes: [
      {
        id: "fc_b1",
        tier: "beginner",
        eco: "F01",
        title: {
          en: "Claim e4 & d4",
          fr: "Prendre e4 et d4",
          ar: "احتلال e4 وd4",
        },
        subtitle: {
          en: "When Black plays passively, take the full center",
          fr: "Face à un coup passif, occupez tout le centre",
          ar: "عند تباطؤ الخصم، سيطر على كامل الوسط",
        },
        setupMovesSan: ["e4", "a6"],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d4",
            expectedSan: "d4",
            conceptLine: {
              en: "Claim the second central square right next to e4.",
              fr: "Occupez la deuxième case centrale à côté de e4.",
              ar: "احتل المربع المركزي الثاني بجوار e4.",
            },
            conceptArrow: { from: "d2", to: "d4" },
            spotPrompt: {
              en: "Tap the central square that builds the dream two-pawn center",
              fr: "Touchez la case centrale du duo de pions idéal",
              ar: "اضغط على المربع المركزي لبناء ثنائي البيادق المثالي",
            },
            explanation: {
              en: "d4 seizes the full center and unleashes both bishops at once.",
              fr: "d4 occupe tout le centre et ouvre les deux fous.",
              ar: "مربع d4 يمنحك سيطرة كاملة على الوسط ويفتح مسار الفيلين.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d4",
            opponentReplySan: "h6",
            explanation: {
              en: "2. d4 grabs both central squares and frees both bishops instantly.",
              fr: "2. d4 contrôle tout le centre et ouvre les deux fous.",
              ar: "النقلة 2. d4 تسيطر على الوسط وتفتح مسار الفيلين فورًا.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nf3",
            explanation: {
              en: "3. Nf3 develops a knight toward the center while supporting d4 and e5.",
              fr: "3. Cf3 développe le cavalier vers le centre en soutenant d4.",
              ar: "النقلة 3. Nf3 تنشر الحصان نحو الوسط وتدعم البيادق.",
            },
          },
        ],
      },
      {
        id: "fc_a1",
        tier: "amateur",
        eco: "F02",
        title: {
          en: "Break the Center Open",
          fr: "Ouvrir le centre",
          ar: "ضرب الوسط وفتحه",
        },
        subtitle: {
          en: "Strike with d4 when your opponent lags in development",
          fr: "Frapper par d4 face au retard adverse",
          ar: "اضرب الوسط عندما يتأخر الخصم في الانتشار",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "d6"],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "d4",
            opponentReplySan: "exd4",
            explanation: {
              en: "3. d4 creates immediate central tension and activates your queen and bishop.",
              fr: "3. d4 crée une tension immédiate et libère vos pièces.",
              ar: "النقلة 3. d4 تولّد ضغطًا مباشرًا وتفعّل قطعك بسرعة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nxd4",
            opponentReplySan: "Nf6",
            explanation: {
              en: "4. Nxd4 places a powerful knight right in the heart of the board.",
              fr: "4. Cxd4 installe un cavalier très actif au cœur de l'échiquier.",
              ar: "الأخذ 4. Nxd4 يضع حصانك في قلب الرقعة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nc3",
            explanation: {
              en: "5. Nc3 defends e4 smoothly while finishing minor-piece development toward the center.",
              fr: "5. Cc3 protège e4 en complétant le développement.",
              ar: "النقلة 5. Nc3 تحمي بيدق e4 وتكمل انتشار قطعك نحو الوسط.",
            },
          },
        ],
      },
      {
        id: "fc_c1",
        tier: "club",
        eco: "F02",
        title: {
          en: "Strike the Italian Center",
          fr: "Frapper le centre italien",
          ar: "ضرب الوسط في الإيطالي",
        },
        subtitle: {
          en: "Use c3 + d4 to seize tempo and open lines smoothly",
          fr: "Utiliser c3 + d4 pour prendre l'initiative",
          ar: "استخدم c3 وd4 لاقتناص المبادرة وفتح خطوط الرقعة",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "d4",
            conceptLine: {
              en: "You prepared c3—now choose the most energetic central move.",
              fr: "Vous avez préparé c3 : choisissez le coup central le plus actif.",
              ar: "لقد مهّدت بـ c3 — اختر الآن النقلة المركزية الأقوى.",
            },
            planQuiz: {
              prompt: {
                en: "Why play 5. d4 now instead of a slow pawn move?",
                fr: "Pourquoi jouer 5. d4 plutôt qu'un coup lent ?",
                ar: "لماذا نلعب 5. d4 الآن بدلًا من نقلة هادئة؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "It attacks e5 & Bc5 with tempo and builds a mobile center",
                    fr: "Il attaque e5 et Fc5 avec tempo",
                    ar: "تهاجم e5 والفيل c5 مع كسب الوقت وبناء وسط قوي",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "It locks the center permanently for a quiet draw",
                    fr: "Il ferme le centre pour une nulle",
                    ar: "تغلق الوسط تمامًا للوصول إلى تعادل هادئ",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "d4 immediately challenges Black's bishop and central pawn simultaneously.",
              fr: "d4 défie simultanément le fou et le pion e5.",
              ar: "النقلة d4 تضرب الفيل وبيدق e5 معًا وتفرض المبادرة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d4",
            opponentReplySan: "exd4",
            explanation: {
              en: "5. d4 opens the center with tempo against Black's bishop on c5.",
              fr: "5. d4 ouvre le centre avec tempo sur Fc5.",
              ar: "النقلة 5. d4 تفتح الوسط وتهدد الفيل على c5.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "cxd4",
            opponentReplySan: "Bb4+",
            explanation: {
              en: "6. cxd4 recaptures into the dream e4+d4 duo while kicking the bishop!",
              fr: "6. cxd4 rétablit le centre idéal e4+d4 !",
              ar: "الأخذ 6. cxd4 يمنحك ثنائي e4+d4 القوي ويطرد الفيل!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bd2",
            explanation: {
              en: "7. Bd2 develops calmly, breaks the check, and keeps your central duo intact.",
              fr: "7. Fd2 pare l'échec et consolide le centre.",
              ar: "النقلة 7. Bd2 ترد على الكش بانتشار سليم وتبقي الوسط متماسكًا.",
            },
          },
        ],
      },
      {
        id: "fc_m1",
        tier: "master",
        eco: "F02",
        title: {
          en: "Manage Central Tension",
          fr: "Gérer la tension centrale",
          ar: "إدارة التوتر المركزي",
        },
        subtitle: {
          en: "Open the e-file cleanly and keep pressure with active pieces",
          fr: "Ouvrir la colonne e et activer vos pièces",
          ar: "افتح عمود e بدقة وواصل الضغط بالقطع النشطة",
        },
        setupMovesSan: [
          "e4",
          "e5",
          "Nf3",
          "Nc6",
          "d4",
          "exd4",
          "Nxd4",
          "Nf6",
          "Nc3",
          "Bb4",
          "Nxc6",
          "bxc6",
          "Bd3",
          "d5",
        ],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d5",
            expectedSan: "exd5",
            conceptLine: {
              en: "Black challenged your e4 pawn with ...d5 — capture to clarify the e-file.",
              fr: "Les Noirs défient e4 par ...d5 : ouvrez la colonne e.",
              ar: "الأسود تحدّى بيدق e4 عبر ...d5 — اكسر الآن لفتح عمود e.",
            },
            conceptArrow: { from: "e4", to: "d5" },
            spotPrompt: {
              en: "Tap the central square where White captures to open the e-file",
              fr: "Touchez la case de prise pour ouvrir la colonne e",
              ar: "اضغط على المربع المركزي الذي نأخذ عليه لفتح عمود e",
            },
            explanation: {
              en: "exd5 opens the e-file and leaves Black with structural pawn islands.",
              fr: "exd5 ouvre la colonne e et isole les pions noirs.",
              ar: "الأخذ exd5 يفتح عمود e ويُضعف هيكل بيادق الأسود.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "exd5",
            opponentReplySan: "cxd5",
            explanation: {
              en: "8. exd5 forces Black to accept an isolated d5/a7/c7 structure.",
              fr: "8. exd5 crée une structure noire fragile.",
              ar: "النقلة 8. exd5 تترك للأسود بيادق معزولة يسهل الضغط عليها.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "O-O",
            opponentReplySan: "O-O",
            explanation: {
              en: "9. O-O secures your king and prepares Re1 down the open e-file.",
              fr: "9. O-O met le roi à l'abri et prépare Te1.",
              ar: "التبييت يحمي ملكك ويمهّد لدخول الرخ إلى عمود e المفتوح.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bg5",
            explanation: {
              en: "10. Bg5 pins the f6 knight and indirectly piles pressure on the d5 pawn.",
              fr: "10. Fg5 cloue Cf6 et augmente la pression sur d5.",
              ar: "النقلة 10. Bg5 تربط الحصان وتضاعف الضغط على بيدق d5.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "fc_trap_1",
        eco: "F01",
        title: {
          en: "Don't Move the Same Piece Twice",
          fr: "Ne bougez pas deux fois la même pièce",
          ar: "لا تحرك نفس القطعة مرتين بلا سبب",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"],
        blunderSan: "h3",
        bestSan: "d3",
        opponentReplySan: "Bc5",
        explanation: {
          en: "Develop harmoniously with 4. d3 (or 4. Nc3/4. O-O) instead of wasting tempo on passive edge pawn pushes.",
          fr: "Développez harmonieusement avec 4. d3 au lieu de perdre un temps avec 4. h3.",
          ar: "انشر قطعك بنقلة 4. d3 أو التبييت بدلًا من إضاعة الوقت في الأطراف.",
        },
      },
    ],
    lines: [
      {
        id: "fc_line_1",
        eco: "F01",
        name: {
          en: "Classical Center Development",
          fr: "Développement central classique",
          ar: "الانتشار المركزي الكلاسيكي",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4"],
        masterStats: { whitePct: 41, drawPct: 33, blackPct: 26 },
      },
    ],
  },
  {
    id: "fund_king_safety",
    eco: "F03",
    playerColor: "b",
    category: "fundamentals",
    previewMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6", "d3", "O-O"],
    title: {
      en: "King Safety",
      fr: "Sécurité du roi",
      ar: "أمان الملك والتبييت",
    },
    subtitle: {
      en: "Castle on time, keep pawn shields intact, and avoid premature wing raids",
      fr: "Roquer à temps et préserver son bouclier de pions",
      ar: "التبييت في الوقت المناسب وحماية درع البيادق حول الملك",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Castle Early",
        fr: "Débutant, Section 1 — Roquer tôt",
        ar: "مبتدئ، القسم 1 — أولوية التبييت المبكر",
      },
      amateur: {
        en: "Amateur, Section 1 — Neutralize Early Attacks",
        fr: "Amateur, Section 1 — Neutraliser les attaques précoces",
        ar: "هاوٍ، القسم 1 — صد الهجمات المبكرة",
      },
      club: {
        en: "Club, Section 1 — Shield Preservation",
        fr: "Club, Section 1 — Préserver le bouclier",
        ar: "متقدم، القسم 1 — الحفاظ على درع البيادق",
      },
      master: {
        en: "Master, Section 1 — Defensive Prophylaxis",
        fr: "Maître, Section 1 — Prophylaxie défensive",
        ar: "أستاذ، القسم 1 — الوقاية الدفاعية",
      },
    },
    nodes: [
      {
        id: "fk_b1",
        tier: "beginner",
        eco: "F03",
        title: {
          en: "Stop Scholar's Mate Cleanly",
          fr: "Parer le coup du berger",
          ar: "صد خطة مات المبتدئين",
        },
        subtitle: {
          en: "Defend f7 and kick the queen with tempo",
          fr: "Défendre f7 et développer",
          ar: "احمِ f7 وانشر قطعك بهدوء",
        },
        setupMovesSan: ["e4", "e5", "Qh5", "Nc6", "Bc4"],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "g6",
            expectedSan: "g6",
            conceptLine: {
              en: "White threatens Qxf7#. Kick the queen with a pawn while keeping e5 defended.",
              fr: "Les Blancs menacent Dxf7#. Repoussez la dame sans perdre e5.",
              ar: "الأبيض يهدد Qxf7# — اطرد الوزير ببيدق مع بقاء e5 محميًا.",
            },
            conceptArrow: { from: "g7", to: "g6" },
            spotPrompt: {
              en: "Tap the pawn square that stops mate and attacks White's queen",
              fr: "Touchez la case qui pare le mat et chasse la dame",
              ar: "اضغط على المربع الذي يوقف المات ويطرد الوزير",
            },
            explanation: {
              en: "g6 shields f7 and gains a free tempo against the over-early queen.",
              fr: "g6 couvre f7 et gagne un temps sur la dame.",
              ar: "النقلة g6 تغلق طريق المات وتكسب وقتًا ضد الوزير المبكر.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "g6",
            opponentReplySan: "Qf3",
            explanation: {
              en: "3...g6 kicks the queen while keeping the e5 pawn defended by the knight on c6.",
              fr: "3...g6 chasse la dame tout en gardant e5 protégé.",
              ar: "النقلة 3...g6 تطرد الوزير مع بقاء بيدق e5 محميًا بالحصان.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nf6",
            explanation: {
              en: "4...Nf6 blocks the mate on f7 with natural development!",
              fr: "4...Cf6 pare le mat sur f7 en développant le cavalier !",
              ar: "النقلة 4...Nf6 توقف تهديد المات على f7 بنشر طبيعي وممتاز.",
            },
          },
        ],
      },
      {
        id: "fk_a1",
        tier: "amateur",
        eco: "F04",
        title: {
          en: "Castle Before Attacking",
          fr: "Roquer avant d'attaquer",
          ar: "بيّت ملكك قبل الهجوم",
        },
        subtitle: {
          en: "Get the king off the open e-file immediately",
          fr: "Mettre le roi à l'abri avant d'ouvrir le jeu",
          ar: "أبعد ملكك عن عمود e قبل فتح اللعب",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1"],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "b5",
            opponentReplySan: "Bb3",
            explanation: {
              en: "Push ...b5 with tempo before tucking your king safely away.",
              fr: "Repoussez le fou avec tempo avant de roquer.",
              ar: "أبعد الفيل بنقلة ...b5 قبل تأمين الملك بالتبييت.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "O-O",
            opponentReplySan: "d3",
            explanation: {
              en: "Castling immediately takes the king out of the rook's x-ray on the e-file.",
              fr: "Le petit roque soustrait le roi à la colonne e.",
              ar: "التبييت يخرج الملك فورًا من مرمى رخ عمود e.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d6",
            explanation: {
              en: "Solid ...d6 defends e5 cleanly so White's rook hits a concrete wall.",
              fr: "...d6 blinde e5 proprement.",
              ar: "النقلة ...d6 تحمي e5 بإحكام وتُبطل ضغط عمود e.",
            },
          },
        ],
      },
      {
        id: "fk_c1",
        tier: "club",
        eco: "F04",
        title: {
          en: "Keep the Pawn Shield Intact",
          fr: "Préserver le bouclier de pions",
          ar: "حماية درع البيادق حول الملك",
        },
        subtitle: {
          en: "Break pins cleanly without shredding your kingside pawns",
          fr: "Briser le clouage sans affaiblir le roque",
          ar: "فُكّ الربط بهدوء دون تمزيق بيادق ملكك",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6", "d3", "O-O", "Bg5"],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "h6",
            conceptLine: {
              en: "Ask the bishop its intentions calmly — avoid needless kingside weakening.",
              fr: "Interrogez calmement le fou g5 sans vous affaiblir.",
              ar: "اسأل الفيل عن نيته بهدوء دون إضعاف بيادق ملكك بلا داعٍ.",
            },
            planQuiz: {
              prompt: {
                en: "Which response calmly tests White's pin on f6?",
                fr: "Quelle réponse teste calmement le clouage en f6 ?",
                ar: "أي رد يختبر ربط الأبيض على الحصان f6 بأمان؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Ask the question with ...h6 and develop ...d6 / ...Be6",
                    fr: "Poser la question avec ...h6 puis ...d6",
                    ar: "دفع ...h6 ثم إكمال الانتشار بـ ...d6 و...Be6",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Throw ...h6 and ...g5 immediately opening the king",
                    fr: "Ouvrir tout avec ...h6 et ...g5",
                    ar: "الاندفاع فورًا بـ ...h6 ثم ...g5 وكشف الملك",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "A single ...h6 creates luft and asks the bishop without blowing open g7.",
              fr: "...h6 donne une case de fuite au roi sans affaiblir g7.",
              ar: "نقلة ...h6 وحدها تمنح الملك متنفسًا دون كشف جناحه.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "h6",
            opponentReplySan: "Bh4",
            explanation: {
              en: "6...h6 keeps the shield sturdy and forces the bishop to decide.",
              fr: "6...h6 garde le bouclier solide.",
              ar: "النقلة 6...h6 تحافظ على تماسك الدرع أمام الملك.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d6",
            opponentReplySan: "Nc3",
            explanation: {
              en: "7...d6 finishes development so your light-squared bishop joins the defense.",
              fr: "7...d6 libère le fou c8 pour consolider la défense.",
              ar: "النقلة 7...d6 تفتح طريق الفيل لدعم الدفاع عن الملك.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Be6",
            explanation: {
              en: "8...Be6 neutralizes White's strongest attacking bishop on c4!",
              fr: "8...Fe6 neutralise le dangereux fou blanc c4 !",
              ar: "النقلة 8...Be6 تحيّد أخطر فيل هجومي لدى الأبيض على c4!",
            },
          },
        ],
      },
      {
        id: "fk_m1",
        tier: "master",
        eco: "F04",
        title: {
          en: "Neutralize Opposite-Castling Storms",
          fr: "Neutraliser l'assaut aux roques opposés",
          ar: "صد عاصفة البيادق في التبييت العكسي",
        },
        subtitle: {
          en: "Meet pawn storms with fast counterplay instead of panic",
          fr: "Répondre par un contre-jeu actif sans paniquer",
          ar: "واجه عاصفة البيادق بانتشار وتدخل مضاد محسوب",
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
          "b5",
          "Qd2",
          "Nbd7",
          "O-O-O",
        ],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Bb7",
            opponentReplySan: "g4",
            explanation: {
              en: "Complete queenside development immediately while keeping your king flexible.",
              fr: "Terminez le développement en gardant le roi flexible.",
              ar: "أكمل انتشار جناح الوزير مع إبقاء وضع ملكك مرنًا.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nb6",
            opponentReplySan: "g5",
            explanation: {
              en: "10...Nb6 prepares counterplay on c4 against White's castled king!",
              fr: "10...Cb6 prépare le contre-jeu sur c4 !",
              ar: "النقلة 10...Nb6 تفتح جبهة مضادة على c4 نحو ملك الأبيض!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nfd7",
            opponentReplySan: "h4",
            explanation: {
              en: "Calmly reroute the attacked knight so it defends e5 and supports ...Ne5-c4.",
              fr: "Repliez le cavalier vers d7 pour viser e5 et c4.",
              ar: "أعد تموضع الحصان إلى d7 لحماية الوسط والهجوم عبر c4.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rc8",
            explanation: {
              en: "12...Rc8 puts the rook right opposite White's king on the c-file!",
              fr: "12...Tc8 aligne la tour en face du roi blanc !",
              ar: "النقلة 12...Rc8 تضع الرخ مباشرة في مواجهة ملك الأبيض!",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "fk_trap_1",
        eco: "F03",
        title: {
          en: "Never Push ...f6 Carelessly",
          fr: "Attention à l'affaiblissement ...f6",
          ar: "احذر دفع البيدق ...f6 بلا داعٍ",
        },
        setupMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "d3"],
        blunderSan: "f6",
        bestSan: "Nf6",
        explanation: {
          en: "4...f6 weakens the e8-h5 diagonal terribly and takes the knight's best square. Develop with 4...Nf6!",
          fr: "4...f6 affaiblit gravement le roi. Développez simplement 4...Cf6 !",
          ar: "النقلة 4...f6 تضعف وتر الملك وتغلق مربع الحصان! العب 4...Nf6.",
        },
      },
    ],
    lines: [
      {
        id: "fk_line_1",
        eco: "F03",
        name: {
          en: "Safe Italian Castling",
          fr: "Roque sûr dans l'Italienne",
          ar: "تبييت آمن في الإيطالي",
        },
        lineMovesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6", "d3", "O-O"],
        masterStats: { whitePct: 35, drawPct: 40, blackPct: 25 },
      },
    ],
  },
  {
    id: "fund_outposts",
    eco: "F05",
    playerColor: "w",
    category: "fundamentals",
    previewMovesSan: ["d4", "d5", "c4", "e6", "Nf3", "Nf6", "e3", "Be7", "Nc3", "O-O"],
    title: {
      en: "Outposts & Activity",
      fr: "Avant-postes et activité",
      ar: "المربعات المتقدمة ونشاط القطع",
    },
    subtitle: {
      en: "Place knights where enemy pawns can never chase them away",
      fr: "Ancrer vos cavaliers sur des cases imprenables",
      ar: "ثبّت أحصنتك في مربعات لا تستطيع بيادق الخصم طردها منها",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Active Knights",
        fr: "Débutant, Section 1 — Cavaliers actifs",
        ar: "مبتدئ، القسم 1 — تنشيط الأحصنة نحو الوسط",
      },
      amateur: {
        en: "Amateur, Section 1 — Central Outposts",
        fr: "Amateur, Section 1 — Avant-postes centraux",
        ar: "هاوٍ، القسم 1 — احتلال المربعات الميتة",
      },
      club: {
        en: "Club, Section 1 — Dominating Weak Squares",
        fr: "Club, Section 1 — Exploiter les cases faibles",
        ar: "متقدم، القسم 1 — استغلال نقاط الضعف",
      },
      master: {
        en: "Master, Section 1 — Positional Squeezes",
        fr: "Maître, Section 1 — Étau positionnel",
        ar: "أستاذ، القسم 1 — الضغط الموقفي الطويل",
      },
    },
    nodes: [
      {
        id: "fo_b1",
        tier: "beginner",
        eco: "F05",
        title: {
          en: "Claim the d5 Hole",
          fr: "Occuper le trou d5",
          ar: "احتلال مربع d5 الضعيف",
        },
        subtitle: {
          en: "Jump the knight into an eternal outpost",
          fr: "Installer le cavalier sur une case forte",
          ar: "ادفع حصانك إلى مربع لا يمكن طرده منه",
        },
        setupFen: "r1bq1rk1/pp3pbp/2np2p1/4p3/2P1P3/2N2N2/PP3PPP/R2QKB1R w KQ - 0 10",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d5",
            expectedSan: "Nd5",
            conceptLine: {
              en: "Neither c- nor e-pawns can ever chase a knight off d5.",
              fr: "Aucun pion noir ne peut chasser un cavalier de d5.",
              ar: "لا يوجد بيدق أسود قادر على طرد حصانك من d5.",
            },
            conceptArrow: { from: "c3", to: "d5" },
            spotPrompt: {
              en: "Tap the eternal knight outpost in the heart of the board",
              fr: "Touchez l'avant-poste éternel du cavalier",
              ar: "اضغط على نقطة الارتكاز الدائمة للحصان",
            },
            explanation: {
              en: "d5 cannot be challenged by Black pawns and radiates pressure everywhere.",
              fr: "d5 est inattaquable par les pions noirs.",
              ar: "مربع d5 حصين ضد البيادق ويضغط على كامل معسكر الأسود.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nd5",
            opponentReplySan: "Be6",
            explanation: {
              en: "Nd5! anchors a monster knight directly inside Black's camp.",
              fr: "Cd5 ! installe un cavalier dominant durablement.",
              ar: "النقلة Nd5! تزرع حصانًا هائلًا لا يزول بسهولة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Be2",
            explanation: {
              en: "Be2 prepares castling while keeping the d5 knight firmly supported.",
              fr: "Fe2 prépare le roque en conservant l'avantage positionnel.",
              ar: "النقلة Be2 تمهّد للتبييت وتبقي التفوق الموضعي ثابتًا.",
            },
          },
        ],
      },
      {
        id: "fo_a1",
        tier: "amateur",
        eco: "F06",
        title: {
          en: "Centralize the Knight on e5",
          fr: "Centraliser le cavalier en e5",
          ar: "السيطرة عبر e5",
        },
        subtitle: {
          en: "Support the outpost with the d4/f4 structure",
          fr: "Soutenir l'avant-poste e5",
          ar: "تثبيت الحصان على المربع المحوري e5",
        },
        setupFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P1B2/2NBPN2/PP3PPP/R2Q1RK1 w - - 4 10",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Ne5",
            opponentReplySan: "Nxe5",
            explanation: {
              en: "Ne5 dominates f7, c6, and g6 while preparing a kingside attack.",
              fr: "Ce5 contrôle les cases vitales et lance la pression.",
              ar: "الحصان في e5 يسيطر على أهم مربعات معسكر الأسود.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxe5",
            opponentReplySan: "Nd7",
            explanation: {
              en: "Recapturing with the bishop keeps the e5 square locked under White's thumb!",
              fr: "Reprendre du fou conserve la maîtrise de e5 !",
              ar: "إعادة الأخذ بالفيل تحفظ السيطرة المطلقة على e5!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bg3",
            explanation: {
              en: "Drop the prized bishop back safely while maintaining kingside control.",
              fr: "Repliez le fou en sécurité vers g3.",
              ar: "أرجِع الفيل الثمين بأمان مع بقاء الضغط قائمًا.",
            },
          },
        ],
      },
      {
        id: "fo_c1",
        tier: "club",
        eco: "F06",
        title: {
          en: "Remove the Outpost Defender",
          fr: "Éliminer le défenseur de l'avant-poste",
          ar: "أزل المدافع عن مربع الارتكاز",
        },
        subtitle: {
          en: "Eliminate the f6 knight first so d5 becomes yours forever",
          fr: "Échanger Cf6 pour dominer d5",
          ar: "تخلص من الحصان f6 لتستحوذ على مربع d5 للأبد",
        },
        setupFen: "r2q1rk1/pp3pbp/2np1np1/4p3/4P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 11",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Bg5",
            conceptLine: {
              en: "Black's knight on f6 still contests d5 — how do you claim d5 permanently?",
              fr: "Cf6 contrôle encore d5 : comment conquérir d5 ?",
              ar: "حصان الأسود في f6 ما زال يراقب d5 — كيف تمتلكه نهائيًا؟",
            },
            planQuiz: {
              prompt: {
                en: "Best strategic plan to conquer the d5 square?",
                fr: "Meilleur plan pour conquérir d5 ?",
                ar: "ما أفضل خطة استراتيجية للسيطرة الدائمة على d5؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Pin and trade the f6 knight with Bg5–Bxf6, then plant Nd5",
                    fr: "Éliminer Cf6 par Fg5-Fxf6 puis jouer Cd5",
                    ar: "ربط الحصان بـ Bg5 ومبادلته ثم احتلال d5",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Push a3 and h3 passively on the flanks",
                    fr: "Jouer a3 et h3 passivement sur les ailes",
                    ar: "دفع a3 وh3 ببطء على الأطراف",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "Trading the knight guarding d5 guarantees a permanent positional grip.",
              fr: "Éliminer le défenseur offre une domination durable sur d5.",
              ar: "إزالة المدافع تضمن سيطرة موضعية طويلة الأمد على d5.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bg5",
            opponentReplySan: "h6",
            explanation: {
              en: "Bg5 targets the key defender of the d5 outpost.",
              fr: "Fg5 vise le défenseur clé de d5.",
              ar: "النقلة Bg5 تستهدف الحارس الرئيسي لمربع d5.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxf6",
            opponentReplySan: "Bxf6",
            explanation: {
              en: "Bxf6 removes the last knight able to contest d5.",
              fr: "Fxf6 retire le dernier contrôleur de d5.",
              ar: "التبادل Bxf6 يزيل آخر حصان يراقب d5.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nd5",
            explanation: {
              en: "Nd5 lands on a dream permanent outpost dominating the board!",
              fr: "Cd5 occupe l'avant-poste de rêve !",
              ar: "النقلة Nd5 تستقر في مربع ارتكاز مثالي لا يُقهر!",
            },
          },
        ],
      },
      {
        id: "fo_m1",
        tier: "master",
        eco: "F06",
        title: {
          en: "Classic Boleslavsky Squeeze",
          fr: "Étau classique de Boleslavski",
          ar: "حصار بوليسلافسكي الموقفي",
        },
        subtitle: {
          en: "Trade the right defender and paralyze the backward d6 pawn",
          fr: "Éliminer le bon défenseur et fixer d6",
          ar: "بادل المدافع وشل بيدق d6 المتأخر بالكامل",
        },
        setupFen: "r1bq1rk1/pp2bppp/3p1n2/4p3/4P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 10",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Bg5",
            opponentReplySan: "h6",
            explanation: {
              en: "Apply positional pressure onto the knight controlling d5.",
              fr: "Pressez le cavalier qui contrôle d5.",
              ar: "اضغط مباشرة على الحصان الذي يراقب d5.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxf6",
            opponentReplySan: "Bxf6",
            explanation: {
              en: "Give up the bishop gladly when it buys an eternal knight outpost!",
              fr: "Cédez volontiers le fou pour un avant-poste éternel !",
              ar: "مبادلة الفيل رابحة تمامًا مقابل مربع ارتكاز أبدي للحصان!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Nd5",
            explanation: {
              en: "From d5, your knight locks down the entire center and watches d6 forever.",
              fr: "De d5, votre cavalier paralyse tout le centre.",
              ar: "من d5 يقيّد حصانك الوسط كاملًا ويحاصر بيدق d6.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "fo_trap_1",
        eco: "F05",
        title: {
          en: "Never Trade Your Best Knight Passively",
          fr: "Conserver votre cavalier d'avant-poste",
          ar: "لا تتبادل حصانك المتقدم مجانًا",
        },
        setupFen: "r1bq1rk1/pp3pbp/2np2p1/4p3/2P1P3/2N2N2/PP3PPP/R2QKB1R w KQ - 0 10",
        setupMovesSan: [],
        blunderSan: "Bd3",
        bestSan: "Nd5",
        explanation: {
          en: "When Black grants a permanent hole on d5, jump in immediately before ...Be6 or ...Ne7 contests it.",
          fr: "Profitez immédiatement du trou d5 avant que l'adversaire ne le conteste.",
          ar: "عندما يُترك لك مربع d5 فارغًا، احتلّه فورًا قبل أن يغطيه الخصم.",
        },
      },
    ],
    lines: [
      {
        id: "fo_line_1",
        eco: "F05",
        name: {
          en: "Anchor Knight on d5",
          fr: "Cavalier ancré en d5",
          ar: "تثبيت الحصان على d5",
        },
        setupFen: "r1bq1rk1/pp3pbp/2np2p1/4p3/2P1P3/2N2N2/PP3PPP/R2QKB1R w KQ - 0 10",
        lineMovesSan: ["Nd5", "Bg4", "Be2"],
        masterStats: { whitePct: 48, drawPct: 30, blackPct: 22 },
      },
    ],
  },
  {
    id: "fund_open_files",
    eco: "F07",
    playerColor: "b",
    category: "fundamentals",
    previewFen: "r4rk1/pp3ppp/2n1p3/3p4/3P4/2N1P3/PP3PPP/R4RK1 b - - 0 14",
    previewMovesSan: [],
    title: {
      en: "Open Files & Breaks",
      fr: "Colonnes ouvertes et ruptures",
      ar: "الأعمدة المفتوحة واختراق البيادق",
    },
    subtitle: {
      en: "Activate rooks onto open files and strike fixed pawn chains",
      fr: "Activer vos tours sur les colonnes ouvertes",
      ar: "تفعيل الرخاخ على الأعمدة المفتوحة وكسر السلاسل المغلقة",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Seize Open Files",
        fr: "Débutant, Section 1 — Prendre les colonnes ouvertes",
        ar: "مبتدئ، القسم 1 — السيطرة على الأعمدة المفتوحة",
      },
      amateur: {
        en: "Amateur, Section 1 — Contest & Double Rooks",
        fr: "Amateur, Section 1 — Doubler les tours",
        ar: "هاوٍ، القسم 1 — مضاعفة الرخاخ على العمود",
      },
      club: {
        en: "Club, Section 1 — Seventh Rank Infiltration",
        fr: "Club, Section 1 — Infiltration sur la 2e/7e",
        ar: "متقدم، القسم 1 — التوغل إلى الصف السابع",
      },
      master: {
        en: "Master, Section 1 — File Control Transitions",
        fr: "Maître, Section 1 — Maîtrise des colonnes",
        ar: "أستاذ، القسم 1 — استثمار تفوق الأعمدة",
      },
    },
    nodes: [
      {
        id: "ff_b1",
        tier: "beginner",
        eco: "F07",
        title: {
          en: "Put the Rook on the Open c-File",
          fr: "Placer la tour sur la colonne c",
          ar: "احتلال عمود c المفتوح",
        },
        subtitle: {
          en: "Challenge the open file before your opponent does",
          fr: "Prendre le contrôle de la colonne ouverte",
          ar: "سيطر على العمود المفتوح قبل منافسك",
        },
        setupFen: "r2q1rk1/pp2bppp/4pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 b - - 2 11",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "c8",
            expectedSan: "Rc8",
            conceptLine: {
              en: "Rooks belong on open files — spot the square on the c-file.",
              fr: "Les tours dominent les colonnes ouvertes.",
              ar: "الرخاخ مكانها الأعمدة المفتوحة — حدّد المربع على عمود c.",
            },
            conceptArrow: { from: "a8", to: "c8" },
            spotPrompt: {
              en: "Tap the open c-file square for Black's queenside rook",
              fr: "Touchez la case de la colonne ouverte c",
              ar: "اضغط على مربع عمود c المفتوح لتفعيل الرخ",
            },
            explanation: {
              en: "c8 puts your rook straight onto the sole open highway on the board.",
              fr: "c8 active immédiatement la tour sur la colonne ouverte.",
              ar: "مربع c8 يضع رخك على الطريق المفتوح الوحيد في الرقعة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rc8",
            opponentReplySan: "Rc1",
            explanation: {
              en: "11...Rc8 places the rook on the open c-file eyeing c3 and c2 immediately.",
              fr: "11...Tc8 place la tour sur la colonne ouverte vers c3 et c2.",
              ar: "النقلة 11...Rc8 تضع الرخ على العمود المفتوح ضاغطًا على c3 وc2.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a6",
            explanation: {
              en: "12...a6 stops Nb5/Bb5 tricks and consolidates your queenside solidly.",
              fr: "12...a6 empêche Cb5/Fb5 et consolide l'aile dame.",
              ar: "النقلة 12...a6 تمنع قفزات الحصان وتثبت جناح الوزير.",
            },
          },
        ],
      },
      {
        id: "ff_a1",
        tier: "amateur",
        eco: "F08",
        title: {
          en: "Contest the Open File",
          fr: "Disputer la colonne ouverte",
          ar: "منافسة الخصم على العمود",
        },
        subtitle: {
          en: "Neutralize enemy rooks before they infiltrate the 7th rank",
          fr: "Empêcher l'infiltration adverse sur la 7e",
          ar: "امنع الخصم من السيطرة والتوغل في الصف السابع",
        },
        setupFen: "3r1rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 b - - 0 18",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Rc8",
            opponentReplySan: "Rxc8",
            explanation: {
              en: "Contesting the open c-file right away stops White from seizing c7!",
              fr: "Contester la colonne c empêche l'infiltration blanche en c7 !",
              ar: "منافسة الأبيض على عمود c تمنع توغله الخطير إلى الصف السابع.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rxc8",
            opponentReplySan: "Rd2",
            explanation: {
              en: "Recapturing keeps the sole active rook firmly on the open file!",
              fr: "La reprise maintient votre tour active sur la colonne !",
              ar: "استعادة الرخ تبقيك مسيطرًا على العمود المفتوح!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf8",
            explanation: {
              en: "Centralize your king safely now that the back-rank threats are gone.",
              fr: "Centralisez votre roi sereinement pour la finale.",
              ar: "ابدأ بتفعيل ملكك نحو الوسط في النهاية.",
            },
          },
        ],
      },
      {
        id: "ff_c1",
        tier: "club",
        eco: "F08",
        title: {
          en: "Infiltrate the 2nd Rank",
          fr: "Infiltrer la 2e rangée",
          ar: "التوغل إلى الصف الثاني",
        },
        subtitle: {
          en: "Turn open-file control into a devastating horizontal invasion",
          fr: "Transformer la colonne ouverte en invasion sur la 2e",
          ar: "حوّل سيطرة العمود إلى هجوم كاسح في الصف الثاني",
        },
        setupFen: "2r3k1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/5RK1 b - - 0 22",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "c2",
            expectedSan: "Rc2",
            conceptLine: {
              en: "The c-file is yours — invade White's pawn base immediately.",
              fr: "La colonne c est à vous : envahissez la base des pions.",
              ar: "العمود لك — توغل فورًا لضرب قاعدة بيادق الأبيض.",
            },
            conceptArrow: { from: "c8", to: "c2" },
            spotPrompt: {
              en: "Tap the devastating 2nd-rank invasion square",
              fr: "Touchez la case d'invasion sur la 2e rangée",
              ar: "اضغط على مربع التوغل المدمر في الصف الثاني",
            },
            explanation: {
              en: "c2 hits b2 and ties White's rook down to miserable passive defense.",
              fr: "c2 cible b2 et force une défense passive.",
              ar: "مربع c2 يضرب b2 ويشل رخ الأبيض تمامًا.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rc2",
            opponentReplySan: "Rb1",
            explanation: {
              en: "22...Rc2 forces White's rook into passive misery on b1.",
              fr: "22...Tc2 condamne la tour blanche à la passivité.",
              ar: "النقلة 22...Rc2 تجبر رخ الأبيض على دفاع سلبي في b1.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf8",
            explanation: {
              en: "Bring your king toward the center while White stays paralyzed!",
              fr: "Approchez le roi pendant que l'adversaire est figé.",
              ar: "تقدّم بملكك نحو الوسط بينما يعجز الخصم عن التحرك!",
            },
          },
        ],
      },
      {
        id: "ff_m1",
        tier: "master",
        eco: "F08",
        title: {
          en: "Double Rooks with Tempo",
          fr: "Doubler les tours avec maîtrise",
          ar: "مضاعفة الرخاخ بانتظام",
        },
        subtitle: {
          en: "Lift the front rook to create Alekhine's gun on the open file",
          fr: "Préparer le doublement sur la colonne c",
          ar: "ارفع الرخ الأول ليمهّد لمضاعفة ساحقة على العمود",
        },
        setupFen: "2rr2k1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 b - - 0 20",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Rc6",
            conceptLine: {
              en: "Both sides contest the c-file — how do you prepare decisive doubling?",
              fr: "Comment doubler vos tours proprement ?",
              ar: "كيف تحضّر لمضاعفة الرخين على عمود c بفعالية؟",
            },
            planQuiz: {
              prompt: {
                en: "Which move smoothly prepares doubling rooks on the c-file?",
                fr: "Quel coup prépare le doublement sur la colonne c ?",
                ar: "أي نقلة تمهّد لمضاعفة الرخين على عمود c؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Lift Rc6 (or Rc7) so the d8 rook slides to c8",
                    fr: "Jouer Tc6 pour glisser ensuite Tdc8",
                    ar: "رفع الرخ إلى c6 ليدخل الرخ الآخر إلى c8",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Retreat the rook to a8 abandoning the c-file",
                    fr: "Reculer la tour en a8 en abandonnant la colonne",
                    ar: "التراجع إلى a8 والتخلي عن العمود المفتوح",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "A rook lift keeps control while creating space for the twin rook behind it.",
              fr: "Libérer c8 permet de doubler les tours avec force.",
              ar: "رفع الرخ يمنح المساحة للرخ الثاني لتشكيل بطارية قاتلة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rc6",
            opponentReplySan: "Kf1",
            explanation: {
              en: "20...Rc6 prepares Rdc8 AND eyes the 6th rank flexibly.",
              fr: "20...Tc6 prépare Tdc8 tout en restant flexible.",
              ar: "النقلة 20...Rc6 تمهّد لدخول الرخ الثاني وتضغط بمرونة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rdc8",
            explanation: {
              en: "Doubled rooks on the open c-file threaten total takeover!",
              fr: "Les tours doublées dominent la colonne ouverte !",
              ar: "مضاعفة الرخاخ تفرض السيطرة المطلقة على عمود c!",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "ff_trap_1",
        eco: "F07",
        title: {
          en: "Don't Surrender the Open File",
          fr: "Ne cédez jamais la colonne ouverte",
          ar: "لا تتخلَّ عن العمود المفتوح",
        },
        setupFen: "3r1rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 b - - 0 18",
        setupMovesSan: [],
        blunderSan: "h6",
        bestSan: "Rc8",
        explanation: {
          en: "18...h6 allows 19. Rc7 dominating the 7th rank. Contest the c-file immediately with 18...Rc8!",
          fr: "18...h6 laisse les Blancs entrer en 7e par Tc7. Jouez 18...Tc8 !",
          ar: "ترك العمود يسمح بدخول 19. Rc7! نافسه فورًا بـ 18...Rc8.",
        },
      },
    ],
    lines: [
      {
        id: "ff_line_1",
        eco: "F07",
        name: {
          en: "Contest the c-File",
          fr: "Disputer la colonne c",
          ar: "الصراع على عمود c",
        },
        setupFen: "3r1rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 b - - 0 18",
        lineMovesSan: ["Rc8", "Rxc8", "Rxc8"],
        masterStats: { whitePct: 33, drawPct: 44, blackPct: 23 },
      },
    ],
  },
];

export const ENDGAME_COURSES: OpeningCourseDefinition[] = [
  {
    id: "end_opposition",
    eco: "E01",
    playerColor: "w",
    category: "endgames",
    endgameGroup: "pawn_endgames",
    previewFen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
    previewMovesSan: [],
    title: {
      en: "King & Pawn Opposition",
      fr: "Opposition roi et pion",
      ar: "التقابل ونهايات البيادق",
    },
    subtitle: {
      en: "Use key squares and direct opposition to escort pawns to promotion",
      fr: "Utiliser l'opposition et les cases clés pour promouvoir",
      ar: "استخدم المربعات المفتاحية والتقابل لترقية بيدقك",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Direct Opposition",
        fr: "Débutant, Section 1 — Opposition directe",
        ar: "مبتدئ، القسم 1 — التقابل المباشر",
      },
      amateur: {
        en: "Amateur, Section 1 — Seize the Opposition",
        fr: "Amateur, Section 1 — Prendre l'opposition",
        ar: "هاوٍ، القسم 1 — كسب التقابل",
      },
      club: {
        en: "Club, Section 1 — Key Squares & Outflanking",
        fr: "Club, Section 1 — Cases clés et débordement",
        ar: "متقدم، القسم 1 — المربعات المفتاحية والالتفاف",
      },
      master: {
        en: "Master, Section 1 — Key Squares Race",
        fr: "Maître, Section 1 — Course aux cases clés",
        ar: "أستاذ، القسم 1 — التقابل عن بُعد",
      },
    },
    nodes: [
      {
        id: "eo_b1",
        tier: "beginner",
        eco: "E01",
        title: {
          en: "6th-Rank King Wins",
          fr: "Le roi sur la 6e gagne",
          ar: "الملك في الصف السادس يحسم الفوز",
        },
        subtitle: {
          en: "A king on the 6th rank ahead of its pawn guarantees promotion",
          fr: "Placer le roi sur la 6e rangée assure la promotion",
          ar: "وجود ملكك في الصف السادس أمام البيدق يضمن الترقية دائمًا",
        },
        setupFen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d6",
            expectedSan: "Kd6",
            conceptLine: {
              en: "Step aside to the 6th rank so your pawn advances with unstoppable support.",
              fr: "Glissez sur la 6e rangée pour escorter le pion.",
              ar: "تحرّك جانبًا على الصف السادس لفتح الطريق أمام بيدقك.",
            },
            conceptArrow: { from: "e6", to: "d6" },
            spotPrompt: {
              en: "Tap the 6th-rank square that steps aside and wins the e5 pawn ending",
              fr: "Touchez la case de la 6e qui gagne la finale",
              ar: "اضغط على مربع الصف السادس الذي يحسم النهاية لصالحك",
            },
            explanation: {
              en: "Kd6 clears e6 for the pawn while staying firmly ahead of it.",
              fr: "Rd6 libère e6 pour le pion tout en gardant le contrôle.",
              ar: "النقلة Kd6 تخلي مربع e6 للبيدق مع بقاء الملك مسيطرًا.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kd6",
            opponentReplySan: "Kd8",
            explanation: {
              en: "Kd6 clears the way cleanly—Black cannot stop e6–e7!",
              fr: "Rd6 prépare e6–e7 sans parade !",
              ar: "الآن لا يستطيع الأسود إيقاف دفع e6 ثم e7!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "e6",
            opponentReplySan: "Ke8",
            explanation: {
              en: "Now e6 drives Black back to the back rank decisively!",
              fr: "e6 force le roi noir à reculer.",
              ar: "دفع e6 يجبر الملك الأسود على التراجع الحاسم.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "e7",
            explanation: {
              en: "e7 forces ...Kf7 Kd7 and unstoppable promotion next!",
              fr: "e7 assure la promotion après ...Rf7 Rd7 !",
              ar: "النقلة e7 تجلب ...Kf7 ثم Kd7 وترقية لا يمكن إيقافها!",
            },
          },
        ],
      },
      {
        id: "eo_a1",
        tier: "amateur",
        eco: "E02",
        title: {
          en: "Seize the Opposition",
          fr: "Prendre l'opposition",
          ar: "كسب التقابل الحاسم",
        },
        subtitle: {
          en: "Force the defending king off the promotion path",
          fr: "Repousser le roi défenseur",
          ar: "أجبر الملك المدافع على التنازل عن المسار",
        },
        setupFen: "4k3/8/8/3PK3/8/8/8/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Kd6",
            opponentReplySan: "Kd8",
            explanation: {
              en: "Kd6 keeps the king right in front of the d-pawn, securing key squares.",
              fr: "Rd6 place le roi devant le pion pour contrôler la case de promotion.",
              ar: "النقلة Kd6 تضع الملك أمام البيدق وتسيطر على مسار الترقية.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kc6",
            opponentReplySan: "Kc8",
            explanation: {
              en: "Kc6 outflanks calmly while keeping d6 ready.",
              fr: "Rc6 prépare le débordement décisif.",
              ar: "النقلة Kc6 تلتف بالملك مع إبقاء بيدق d محميًا.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d6",
            opponentReplySan: "Kd8",
            explanation: {
              en: "Now d6 pushes Black's king away without allowing stalemate!",
              fr: "d6 repousse définitivement le roi noir !",
              ar: "الآن فقط ندفع d6 لإبعاد الملك الأسود دون أي تعادل!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "d7",
            explanation: {
              en: "d7 forces ...Ke7 Kc7 and a brand-new queen!",
              fr: "d7 force ...Re7 Rc7 et la promotion !",
              ar: "النقلة d7 تحسم الترقية بعد ...Ke7 ثم Kc7!",
            },
          },
        ],
      },
      {
        id: "eo_c1",
        tier: "club",
        eco: "E02",
        title: {
          en: "Key Squares & Outflanking",
          fr: "Cases clés et débordement",
          ar: "المربعات المفتاحية والالتفاف",
        },
        subtitle: {
          en: "Jump straight onto the key squares d6 / e6 / f6",
          fr: "Atteindre les cases clés d6 / e6 / f6",
          ar: "احتل أحد المربعات المفتاحية d6 أو e6 أو f6 فورًا",
        },
        setupFen: "8/3k4/8/4K3/4P3/8/8/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Kf6",
            conceptLine: {
              en: "For a pawn on e4, the winning key squares are d6, e6, and f6.",
              fr: "Pour un pion en e4, les cases clés sont d6, e6 et f6.",
              ar: "لبيدق على e4 تكون المربعات المفتاحية هي d6 وe6 وf6.",
            },
            planQuiz: {
              prompt: {
                en: "Which king move immediately guarantees a win?",
                fr: "Quel coup de roi assure le gain immédiatement ?",
                ar: "أي نقلة ملك تضمن الفوز فورًا؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Step onto the key square f6 (Kf6) outflanking Black's king",
                    fr: "Entrer sur la case clé f6 (Rf6)",
                    ar: "الصعود إلى المربع المفتاحي f6 للالتفاف حول الملك",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Push e5 immediately allowing ...Ke7",
                    fr: "Pousser e5 en laissant ...Re7",
                    ar: "دفع e5 فورًا والسماح لـ ...Ke7",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "Reaching ANY key square ahead of your pawn wins regardless of opposition!",
              fr: "Atteindre une case clé gagne à coup sûr !",
              ar: "الوصول إلى أي مربع مفتاحي يحسم الفوز تمامًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf6",
            opponentReplySan: "Ke8",
            explanation: {
              en: "Kf6 steps right onto the winning key square!",
              fr: "Rf6 occupe la case clé gagnante !",
              ar: "النقلة Kf6 تضع ملكك على المربع المفتاحي الفائز!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke6",
            opponentReplySan: "Kd8",
            explanation: {
              en: "Ke6 seizes the decisive 6th-rank opposition!",
              fr: "Re6 prend l'opposition décisive sur la 6e !",
              ar: "النقلة Ke6 تكسب التقابل الحاسم على الصف السادس!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "e5",
            explanation: {
              en: "Only now do you advance e5 — easy win ahead!",
              fr: "Maintenant e5 avance vers la victoire !",
              ar: "الآن فقط يتقدم البيدق بأمان نحو الترقية!",
            },
          },
        ],
      },
      {
        id: "eo_m1",
        tier: "master",
        eco: "E02",
        title: {
          en: "Keep Opposition With Your King",
          fr: "Gagner par l'opposition de loin",
          ar: "قيادة الملك من الصف الرابع",
        },
        subtitle: {
          en: "Keep the pawn back on e2 so it can provide a winning reserve tempo",
          fr: "Garder le pion en réserve pour le tempo gagnant",
          ar: "أبقِ البيدق في الخلف لتحتفظ بنقلة احتياطية حاسمة",
        },
        setupFen: "8/8/3k4/8/8/3K4/4P3/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d4",
            expectedSan: "Kd4",
            conceptLine: {
              en: "Take direct opposition right in front of Black's king!",
              fr: "Prenez l'opposition directe face au roi noir !",
              ar: "اكسب التقابل المباشر أمام ملك الخصم الآن!",
            },
            conceptArrow: { from: "d3", to: "d4" },
            spotPrompt: {
              en: "Tap the square that claims direct opposition on the d-file",
              fr: "Touchez la case d'opposition directe",
              ar: "اضغط على المربع الذي يمنحك التقابل المباشر",
            },
            explanation: {
              en: "d4 keeps Black's king pushed back while e2 waits as a reserve tempo.",
              fr: "d4 refoule le roi noir tandis que e2 reste en réserve.",
              ar: "مربع d4 يردع الملك الأسود مع بقاء البيدق e2 كورقة رابحة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kd4",
            opponentReplySan: "Ke6",
            explanation: {
              en: "1. Kd4 forces Black to yield either the e-file or c-file.",
              fr: "1. Rd4 oblige le roi noir à céder le passage.",
              ar: "النقلة Kd4 تجبر ملك الأسود على التنازل عن إحدى الجبهتين.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke4",
            opponentReplySan: "Kf6",
            explanation: {
              en: "2. Ke4 mirrors Black and marches toward the key squares.",
              fr: "2. Re4 contrôle la traversée centrale.",
              ar: "النقلة Ke4 تواصل حصد المربعات المفتاحية بثبات.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kd5",
            explanation: {
              en: "3. Kd5 outflanks toward the 6th rank — textbook king leadership!",
              fr: "3. Rd5 déborde vers la 6e rangée !",
              ar: "النقلة Kd5 تلتف نحو الصف السادس بأسلوب الأساتذة!",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "eo_trap_1",
        eco: "E01",
        title: {
          en: "Don't Rush the Pawn!",
          fr: "Ne poussez pas le pion trop tôt !",
          ar: "لا تتسرع بدفع البيدق!",
        },
        setupFen: "4k3/8/8/3PK3/8/8/8/8 w - - 0 1",
        setupMovesSan: [],
        blunderSan: "d6",
        bestSan: "Kd6",
        explanation: {
          en: "Lead with your king first! Advancing 1. d6?? lets Black seize opposition with 1...Kd7 and hold the draw.",
          fr: "Avancez d'abord le roi ! 1. d6?? permet 1...Rd7 et la nulle.",
          ar: "تقدّم بملكك أولًا! لأن 1. d6?? تسمح لـ 1...Kd7 بفرض التعادل.",
        },
      },
    ],
    lines: [
      {
        id: "eo_line_1",
        eco: "E01",
        name: {
          en: "Winning King March",
          fr: "Marche gagnante du roi",
          ar: "مسيرة الملك الفائزة",
        },
        setupFen: "4k3/8/8/3PK3/8/8/8/8 w - - 0 1",
        lineMovesSan: ["Kd6", "Kd8", "Kc6", "Kc8", "d6"],
        masterStats: { whitePct: 80, drawPct: 20, blackPct: 0 },
      },
    ],
  },
  {
    id: "end_rook",
    eco: "E03",
    playerColor: "b",
    category: "endgames",
    endgameGroup: "piece_endgames",
    previewFen: "8/8/8/3k4/8/2K5/r3P3/3R4 b - - 0 1",
    previewMovesSan: [],
    title: {
      en: "Rook Endgames",
      fr: "Finales de tours",
      ar: "نهايات الرخ",
    },
    subtitle: {
      en: "Keep your rook active behind passed pawns and cut off the enemy king",
      fr: "Activer la tour derrière le pion passé et couper le roi adverse",
      ar: "أبقِ رخك نشطًا خلف البيدق المتقدم واقطع طريق ملك الخصم",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Rook Behind Passed Pawn",
        fr: "Débutant, Section 1 — Tour derrière le pion passé",
        ar: "مبتدئ، القسم 1 — الرخ خلف البيدق",
      },
      amateur: {
        en: "Amateur, Section 1 — Philidor 6th Rank Defense",
        fr: "Amateur, Section 1 — Défense de Philidor",
        ar: "هاوٍ، القسم 1 — دفاع فيليدور في الصف السادس",
      },
      club: {
        en: "Club, Section 1 — Cutting Off the King",
        fr: "Club, Section 1 — Couper le roi adverse",
        ar: "متقدم، القسم 1 — قطع الملك",
      },
      master: {
        en: "Master, Section 1 — Lucena Bridge Technique",
        fr: "Maître, Section 1 — Technique du pont de Lucena",
        ar: "أستاذ، القسم 1 — جسر لوسينا الفائز",
      },
    },
    nodes: [
      {
        id: "er_b1",
        tier: "beginner",
        eco: "E03",
        title: {
          en: "Rook Behind the Pawn",
          fr: "La tour derrière le pion",
          ar: "ضع رخك خلف البيدق",
        },
        subtitle: {
          en: "Follow Tarrasch's golden rook rule",
          fr: "Appliquez la règle d'or de Tarrasch",
          ar: "طبّق قاعدة تاراش الذهبية",
        },
        setupFen: "6k1/8/8/r7/8/4P3/5K2/7R b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "e5",
            expectedSan: "Re5",
            conceptLine: {
              en: "Active rooks paralyze enemy passed pawns immediately.",
              fr: "Une tour active bloque le pion passé immédiatement.",
              ar: "الرخ النشط يشل حركة بيدق الخصم فورًا.",
            },
            conceptArrow: { from: "a5", to: "e5" },
            spotPrompt: {
              en: "Tap the e-file square that blocks and attacks White's e3 pawn",
              fr: "Touchez la case qui bloque le pion e3",
              ar: "اضغط على المربع الذي يوقف ويهاجم بيدق e3",
            },
            explanation: {
              en: "e5 clamps down on the e-pawn while keeping the rook maximally active.",
              fr: "e5 immobilise le pion et garde la tour active.",
              ar: "مربع e5 يجمد البيدق ويبقي الرخ في قمة نشاطه.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Re5",
            opponentReplySan: "Kf3",
            explanation: {
              en: "...Re5 freezes the passed pawn directly on its track!",
              fr: "...Te5 bloque immédiatement le pion passé !",
              ar: "النقلة ...Re5 توقف تقدم البيدق تمامًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf7",
            explanation: {
              en: "Bring your king toward the center right behind your active rook.",
              fr: "Rapprochez le roi vers le centre pour assurer la nulle.",
              ar: "أدخل ملكك نحو الوسط خلف رخك النشط لتأمين التعادل.",
            },
          },
        ],
      },
      {
        id: "er_a1",
        tier: "amateur",
        eco: "E04",
        title: {
          en: "Philidor Barrier",
          fr: "Barrière de Philidor",
          ar: "حاجز فيليدور الدفاعي",
        },
        subtitle: {
          en: "Hold the 6th rank to stop the enemy king from invading",
          fr: "Tenir la 6e rangée contre le roi adverse",
          ar: "احمِ الصف السادس لإيقاف ملك الخصم",
        },
        setupFen: "4k3/r7/8/4PK2/8/8/8/7R b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Ra6",
            conceptLine: {
              en: "Build Philidor's fortress before the White king crosses the 6th rank.",
              fr: "Dressez le mur de Philidor avant que le roi n'avance.",
              ar: "ابنِ حاجز فيليدور قبل أن يعبر الملك الأبيض الصف السادس.",
            },
            planQuiz: {
              prompt: {
                en: "Which defensive rank holds the classic Philidor draw?",
                fr: "Quelle rangée assure la nulle de Philidor ?",
                ar: "أي صف يحقق تعادل فيليدور الشهير؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Hold the active 6th rank (Ra6) keeping the king out",
                    fr: "Tenir activement la 6e rangée (Ta6)",
                    ar: "حماية الصف السادس بنشاط عبر Ra6 لمنع دخول الملك",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Hide passively on the 8th rank (Ra8)",
                    fr: "Reculer passivement sur la 8e rangée (Ta8)",
                    ar: "الاختباء السلبي على الصف الثامن (Ra8)",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "Cutting the king off along the 6th rank denies Kf6/Kd6 and saves countless games.",
              fr: "La 6e rangée empêche Rf6 et sauve énormément de parties.",
              ar: "حجز الملك خلف الصف السادس يمنع الاجتياح وينقذ مئات النهايات.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ra6",
            opponentReplySan: "Rh8+",
            explanation: {
              en: "1...Ra6 sets up the classic Philidor barrier preventing Kf6.",
              fr: "1...Ta6 dresse la barrière classique de Philidor.",
              ar: "النقلة 1...Ra6 تبني حاجز فيليدور وتمنع دخول الملك إلى f6!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke7",
            explanation: {
              en: "Calmly tuck your king right in front of the pawn — fortress complete!",
              fr: "Placez le roi devant le pion : la forteresse est imprenable !",
              ar: "ثبّت ملكك أمام البيدق — الحصن الدفاعي مكتمل تمامًا!",
            },
          },
        ],
      },
      {
        id: "er_c1",
        tier: "club",
        eco: "E04",
        title: {
          en: "Cutting Off the King",
          fr: "Couper le roi adverse",
          ar: "قطع طريق ملك الخصم",
        },
        subtitle: {
          en: "Use your rook as a wall separating the king from your passed pawn",
          fr: "Utiliser la tour comme un mur sur la colonne d",
          ar: "استخدم رخك كجدار يفصل الملك المدافع عن البيدق",
        },
        setupFen: "8/r7/8/2k5/4P3/8/4K3/5R2 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "d1",
            expectedSan: "Rd1",
            conceptLine: {
              en: "Put your rook on the d-file to cut Black's king off from the e-pawn!",
              fr: "Coupez le roi noir sur la colonne d !",
              ar: "ضع رخك على عمود d لتفصل الملك الأسود عن بيدقك!",
            },
            conceptArrow: { from: "f1", to: "d1" },
            spotPrompt: {
              en: "Tap the file square that cuts Black's king off from the passed e-pawn",
              fr: "Touchez la case qui coupe le roi noir",
              ar: "اضغط على المربع الذي يقطع طريق الملك الأسود",
            },
            explanation: {
              en: "Rd1 traps Black's king on the queenside while your own king supports e4-e5!",
              fr: "Td1 isole le roi noir à l'aile dame !",
              ar: "النقلة Rd1 تحبس الملك الأسود بعيدًا عن مسار البيدق!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rd1",
            opponentReplySan: "Re7",
            explanation: {
              en: "1. Rd1 builds an invisible vertical wall along the d-file.",
              fr: "1. Td1 dresse un mur vertical infranchissable.",
              ar: "النقلة 1. Rd1 تصنع جدارًا عموديًا لا يعبره الملك الأسود.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf3",
            opponentReplySan: "Rf7+",
            explanation: {
              en: "2. Kf3 defends e4 smoothly while keeping the d-file sealed!",
              fr: "2. Rf3 défend e4 tout en gardant la coupure !",
              ar: "النقلة 2. Kf3 تحمي e4 وتبقي الجدار قائمًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke3",
            explanation: {
              en: "Ke3 steps smoothly off check while guarding e4 and keeping Black's king cut off!",
              fr: "Re3 pare l'échec tout en protégeant e4 !",
              ar: "النقلة Ke3 تفك الكش وتحمي e4 وتبقي ملك الخصم مقطوعًا!",
            },
          },
        ],
      },
      {
        id: "er_m1",
        tier: "master",
        eco: "E04",
        title: {
          en: "Lucena Bridge Technique",
          fr: "Technique du pont de Lucena",
          ar: "جسر لوسينا الفائز",
        },
        subtitle: {
          en: "Raise the rook to the 4th rank to shield your king from endless checks",
          fr: "Monter la tour en 4e rangée pour bloquer les échecs",
          ar: "ارفع الرخ إلى الصف الرابع لتصنع درعًا يحمي ملكك من الكشات",
        },
        setupFen: "4K3/2k1P3/8/8/8/8/r7/5R2 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Rf4",
            conceptLine: {
              en: "Your king needs shelter from checks on e8 — build the famous Lucena Bridge!",
              fr: "Votre roi doit sortir de e8 : construisez le pont de Lucena !",
              ar: "ملكك يحتاج درعًا ليخرج من e8 — ابنِ جسر لوسينا الشهير!",
            },
            planQuiz: {
              prompt: {
                en: "Which rank does the rook lift to in the winning Lucena Bridge?",
                fr: "À quelle rangée monte la tour dans le pont de Lucena ?",
                ar: "إلى أي صف نرفع الرخ في تقنية جسر لوسينا؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "The 4th rank (Rf4) to block checks after emerging",
                    fr: "La 4e rangée (Tf4) pour couvrir les échecs",
                    ar: "الصف الرابع (Rf4) لصد الكشات بعد خروج الملك",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Stay on the 1st rank hoping Black stops checking",
                    fr: "Rester sur la 1re rangée passivement",
                    ar: "البقاء في الصف الأول بانتظار خطأ الخصم",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "Lifting to the 4th rank lets the rook step across to e4/d4 blocking checks!",
              fr: "La 4e rangée permet de s'interposer sur e4 ou d4 !",
              ar: "الصف الرابع يسمح للرخ بالتدخل وقطع الكشات لضمان الترقية!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rf4",
            opponentReplySan: "Ra8+",
            explanation: {
              en: "1. Rf4 prepares the shelter on the 4th rank!",
              fr: "1. Tf4 prépare l'abri sur la 4e rangée !",
              ar: "النقلة 1. Rf4 تجهّز الدرع الدفاعي على الصف الرابع!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf7",
            opponentReplySan: "Kd7",
            explanation: {
              en: "2. Kf7 steps out clearing e8 for promotion!",
              fr: "2. Rf7 libère la case de promotion e8 !",
              ar: "النقلة 2. Kf7 تخرج الملك وتفتح e8 للترقية!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Rd4+",
            explanation: {
              en: "3. Rd4+ drives Black away — promotion is unstoppable!",
              fr: "3. Td4+ repousse les Noirs : la promotion est assurée !",
              ar: "النقلة 3. Rd4+ تبعد الملك الأسود وتحسم الترقية!",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "er_trap_1",
        eco: "E04",
        title: {
          en: "Don't Retreat Passively to the Back Rank",
          fr: "Évitez la défense passive sur la 8e rangée",
          ar: "تجنب التراجع السلبي للصف الأخير",
        },
        setupFen: "4k3/r7/8/4PK2/8/8/8/7R b - - 0 1",
        setupMovesSan: [],
        blunderSan: "Ra8",
        bestSan: "Ra6",
        explanation: {
          en: "Passive 1...Ra8?? gives White a free Kf6 invasion. Hold the active 6th rank with 1...Ra6!",
          fr: "1...Ta8?? laisse entrer Rf6. Tenez activement la 6e avec 1...Ta6 !",
          ar: "التراجع 1...Ra8?? يسمح باجتياح Kf6! ابقَ نشطًا على الصف السادس بـ 1...Ra6.",
        },
      },
    ],
    lines: [
      {
        id: "er_line_1",
        eco: "E04",
        name: {
          en: "Philidor Drawing Setup",
          fr: "Défense de Philidor",
          ar: "خطة تعادل فيليدور",
        },
        setupFen: "4k3/r7/8/4PK2/8/8/8/7R b - - 0 1",
        lineMovesSan: ["Ra6", "Rh8+", "Ke7"],
        masterStats: { whitePct: 10, drawPct: 88, blackPct: 2 },
      },
    ],
  },
  {
    id: "end_bishop",
    eco: "E05",
    playerColor: "w",
    category: "endgames",
    endgameGroup: "piece_endgames",
    previewFen: "8/3k4/1p6/8/1P2B3/4K3/8/2b5 w - - 0 1",
    previewMovesSan: [],
    title: {
      en: "Bishop Endgames",
      fr: "Finales de fous",
      ar: "نهايات الفيل",
    },
    subtitle: {
      en: "Place pawns off your bishop's color and dominate both wings",
      fr: "Placer ses pions sur la couleur opposée au fou",
      ar: "ضع بيادقك على لون مخالف للون فيلك لتحرير حركته",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Good vs Bad Bishop",
        fr: "Débutant, Section 1 — Bon et mauvais fou",
        ar: "مبتدئ، القسم 1 — الفيل الجيد مقابل السيئ",
      },
      amateur: {
        en: "Amateur, Section 1 — Active King Invasion",
        fr: "Amateur, Section 1 — Invasion du roi",
        ar: "هاوٍ، القسم 1 — اجتياح الملك",
      },
      club: {
        en: "Club, Section 1 — Opposite-Color Threats",
        fr: "Club, Section 1 — Fous de couleurs opposées",
        ar: "متقدم، القسم 1 — تهديدات الألوان المتخالفة",
      },
      master: {
        en: "Master, Section 1 — Wrong-Color Bishop Rule",
        fr: "Maître, Section 1 — Fou de mauvaise couleur",
        ar: "أستاذ، القسم 1 — قاعدة الفيل المخالف لزاوية الترقية",
      },
    },
    nodes: [
      {
        id: "eb_b1",
        tier: "beginner",
        eco: "E05",
        title: {
          en: "Free the Bishop & Fix Pawns",
          fr: "Libérer le fou et fixer les pions",
          ar: "تحرير الفيل وتثبيت بيادق الخصم",
        },
        subtitle: {
          en: "Attack weaknesses sitting on your bishop's color",
          fr: "Cibler les pions sur la couleur de votre fou",
          ar: "استهدف البيادق الواقعة على لون فيلك",
        },
        setupFen: "8/2bk4/1p3p2/p7/P2B4/4K3/5P2/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "f6",
            expectedSan: "Bxf6",
            conceptLine: {
              en: "Enemy pawns stuck on your bishop's color become easy prey!",
              fr: "Les pions adverses sur la couleur de votre fou sont des cibles !",
              ar: "البيادق العالقة على لون فيلك تصبح أهدافًا سهلة!",
            },
            conceptArrow: { from: "d4", to: "f6" },
            spotPrompt: {
              en: "Tap the undefended pawn sitting on your bishop's diagonal",
              fr: "Touchez le pion vulnérable sur la diagonale du fou",
              ar: "اضغط على البيدق المكشوف الواقع على وتر فيلك",
            },
            explanation: {
              en: "Capturing f6 clears a winning passed f-pawn instantly.",
              fr: "Prendre f6 crée un pion passé décisif.",
              ar: "أخذ f6 يمنحك بيدقًا متقدمًا فائزًا على الفور.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bxf6",
            opponentReplySan: "Kd6",
            explanation: {
              en: "Picking up f6 maximizes your active bishop and creates a passed pawn!",
              fr: "Fxf6 élimine la faiblesse et ouvre la route au pion f !",
              ar: "التقاط بيدق f6 يصنع لك بيدقًا متقدمًا فائزًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kd4",
            explanation: {
              en: "Centralize your king decisively to support both wings.",
              fr: "Centralisez le roi pour dominer les deux ailes.",
              ar: "مركز ملكك الآن للهيمنة على الجناحين معًا.",
            },
          },
        ],
      },
      {
        id: "eb_a1",
        tier: "amateur",
        eco: "E06",
        title: {
          en: "Open Lines for Your Bishop",
          fr: "Ouvrir les lignes pour le fou",
          ar: "افتح الأوتار لصالح فيلك",
        },
        subtitle: {
          en: "Eliminate fixed pawns and march your king into the center",
          fr: "Éliminer les pions fixés et activer le roi",
          ar: "افتح الرقعة وتقدّم بملكك نحو قلب النهاية",
        },
        setupFen: "8/3k4/1p3p2/p2b4/P4B2/2K5/1P6/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "b4",
            opponentReplySan: "axb4+",
            explanation: {
              en: "1. b4 creates immediate play on the queenside while keeping your king ready.",
              fr: "1. b4 ouvre le jeu à l'aile dame.",
              ar: "النقلة 1. b4 تفتح اللعب على جناح الوزير وتفعّل الملك.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kxb4",
            opponentReplySan: "Kc6",
            explanation: {
              en: "Recapturing activates the king aggressively past the 4th rank!",
              fr: "Rxb4 active le roi agressivement !",
              ar: "الأخذ بالملك ينشّطه هجوميًا نحو معسكر الخصم!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Be3",
            explanation: {
              en: "Be3 eyes b6 and freezes Black's bishop in defense.",
              fr: "Fe3 vise b6 et paralyse la défense noire.",
              ar: "النقلة Be3 تضغط على b6 وتجمّد فيل الأسود في الدفاع.",
            },
          },
        ],
      },
      {
        id: "eb_c1",
        tier: "club",
        eco: "E06",
        title: {
          en: "Opposite-Color Bishops Plan",
          fr: "Plan aux fous de couleurs opposées",
          ar: "خطة الفيلين المتخالفين",
        },
        subtitle: {
          en: "Create threats on two fronts to overload the lone defender",
          fr: "Créer deux fronts pour surcharger le fou adverse",
          ar: "اصنع تهديدات على جبهتين لإرباك الفيل المدافع",
        },
        setupFen: "8/3b1k2/4p3/4P3/2P5/4B3/5K2/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Kf3",
            conceptLine: {
              en: "With opposite-color bishops, material alone isn't enough — activate your king & create spread passers!",
              fr: "Aux fous opposés, activez le roi et créez deux menaces éloignées !",
              ar: "في نهاية الفيلين المتخالفين، فعّل الملك واصنع تهديدات متباعدة!",
            },
            planQuiz: {
              prompt: {
                en: "How do you fight for a win in opposite-color bishop endings?",
                fr: "Comment jouer le gain aux fous opposés ?",
                ar: "كيف تضغط لتحقيق الفوز مع فيلين من لونين مختلفين؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Activate your king & push spread passed pawns on both wings",
                    fr: "Activer le roi et pousser deux pions passés éloignés",
                    ar: "تفعيل الملك ودفع بيادق سالكة متباعدة على الجناحين",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Trade every pawn down to a single central runner",
                    fr: "Échanger tous les pions pour n'en garder qu'un",
                    ar: "تبديل كل البيادق لإبقاء بيدق واحد فقط",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "The defending king and bishop cannot blockade two distant passed pawns at once!",
              fr: "La défense ne peut pas bloquer deux pions éloignés !",
              ar: "الخصم لا يستطيع صد بيدقين متباعدين معًا بنفس الوقت!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Kf3",
            opponentReplySan: "Kg6",
            explanation: {
              en: "March your king energetically toward the center.",
              fr: "Avancez votre roi avec énergie vers le centre.",
              ar: "تقدّم بملكك بنشاط نحو قلب الرقعة.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke4",
            opponentReplySan: "Kf7",
            explanation: {
              en: "Your king supports both the c-pawn and the e-pawn at once!",
              fr: "Votre roi soutient les deux pions en même temps !",
              ar: "ملكك الآن يدعم البيدقين c وe في آنٍ واحد!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "c5",
            explanation: {
              en: "Advance c5 to stretch Black's pieces across the whole board!",
              fr: "Avancez c5 pour étirer la défense adverse !",
              ar: "دفع c5 يجبر قطع الأسود على التشتت عبر كامل الرقعة!",
            },
          },
        ],
      },
      {
        id: "eb_m1",
        tier: "master",
        eco: "E06",
        title: {
          en: "Wrong-Color Rook Pawn Rule",
          fr: "Règle du fou de mauvaise couleur",
          ar: "قاعدة الفيل المخالف لزاوية الترقية",
        },
        subtitle: {
          en: "Know when a rook pawn + bishop is an unavoidable stalemate draw",
          fr: "Reconnaître la nulle théorique dans le coin",
          ar: "تعرّف على نهاية التعادل الحتمي عندما لا يطابق الفيل مربع الترقية",
        },
        setupFen: "7k/8/5K2/7P/8/8/8/3B4 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "Bc2",
            conceptLine: {
              en: "White's h-pawn promotes on h8 (a DARK square), while Bd1 travels only on LIGHT squares!",
              fr: "h8 est une case NOIRE alors que Fd1 est un fou de cases BLANCHES !",
              ar: "مربع الترقية h8 داكن بينما الفيل الأبيض يسير على المربعات الفاتحة!",
            },
            planQuiz: {
              prompt: {
                en: "With Black's king parked on h8/g8, what is the result?",
                fr: "Quel est le résultat théorique avec le roi noir en h8/g8 ?",
                ar: "مع وجود الملك الأسود على h8 أو g8، ما نتيجة هذه النهاية؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Theoretical DRAW — the light-squared bishop can never control h8",
                    fr: "NULLE théorique : le fou ne contrôle jamais h8",
                    ar: "تعادل نظري — الفيل الفاتح لا يسيطر أبدًا على مربع h8 الداكن",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "Easy win by pushing h6–h7–h8",
                    fr: "Gain facile en poussant simplement h6-h7-h8",
                    ar: "فوز سهل بمجرد دفع البيدق h6–h7–h8",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "Remember: rook pawn + wrong-color bishop is always a draw if the enemy king reaches the corner!",
              fr: "Pion tour + fou de mauvaise couleur = nulle si le roi atteint le coin !",
              ar: "بيدق الطرف مع فيل مخالف للون زاوية الترقية ينتهي بالتعادل دائمًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Bc2",
            opponentReplySan: "Kg8",
            explanation: {
              en: "Even with the bishop fully active, Black simply waits on g8/h8.",
              fr: "Même avec un fou actif, les Noirs tiennent g8/h8.",
              ar: "حتى مع نشاط الفيل، يكتفي الأسود بالتنقل بين g8 وh8.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "h6",
            opponentReplySan: "Kh8",
            explanation: {
              en: "Black anchors the corner — a classic endgame motif to recognize and defend for a draw!",
              fr: "Le roi tient le coin : un classique à connaître en défense !",
              ar: "ثبات الملك في الزاوية يحسم التعادل — قاعدة ذهبية في الدفاع!",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "eb_trap_1",
        eco: "E05",
        title: {
          en: "Never Lock Your Bishop Behind Pawns",
          fr: "Ne bloquez pas votre propre fou",
          ar: "لا تحبس فيلك خلف بيادقك",
        },
        setupFen: "8/2bk4/1p3p2/p7/P2B4/4K3/5P2/8 w - - 0 1",
        setupMovesSan: [],
        blunderSan: "Ke4",
        bestSan: "Bxf6",
        explanation: {
          en: "Grab the hanging weakness on f6 right away before ...Bd8 defends it!",
          fr: "Prenez f6 tout de suite avant que ...Fd8 ne le défende !",
          ar: "التقط f6 فورًا قبل أن يدافع عنه الأسود بنقلة ...Bd8!",
        },
      },
    ],
    lines: [
      {
        id: "eb_line_1",
        eco: "E05",
        name: {
          en: "Centralized Bishop Win",
          fr: "Gain par le fou actif",
          ar: "فوز الفيل المركزي النشط",
        },
        setupFen: "8/2bk4/1p3p2/p7/P2B4/4K3/5P2/8 w - - 0 1",
        lineMovesSan: ["Bxf6", "Kd6", "Kd4"],
        masterStats: { whitePct: 86, drawPct: 12, blackPct: 2 },
      },
    ],
  },
  {
    id: "end_passed_pawn",
    eco: "E07",
    playerColor: "b",
    category: "endgames",
    endgameGroup: "pawn_endgames",
    previewFen: "8/8/8/8/2k5/1p6/R7/4K3 b - - 0 1",
    previewMovesSan: [],
    title: {
      en: "Passed Pawns",
      fr: "Pions passés",
      ar: "البيادق المتقدمة والترقية",
    },
    subtitle: {
      en: "Create, escort, and sacrifice distractors to promote passed pawns",
      fr: "Créer et accompagner vos pions passés jusqu'à la promotion",
      ar: "اصنع البيادق السالكة وارفقها بملكك حتى خط الترقية",
    },
    tierBanners: {
      beginner: {
        en: "Beginner, Section 1 — Rule of the Square",
        fr: "Débutant, Section 1 — Règle du carré",
        ar: "مبتدئ، القسم 1 — قاعدة المربع",
      },
      amateur: {
        en: "Amateur, Section 1 — Pawn Breakthrough",
        fr: "Amateur, Section 1 — Percée de pions",
        ar: "هاوٍ، القسم 1 — اختراق البيادق",
      },
      club: {
        en: "Club, Section 1 — Outside Passed Pawn Decoy",
        fr: "Club, Section 1 — Pion passé éloigné",
        ar: "متقدم، القسم 1 — البيدق السالك البعيد",
      },
      master: {
        en: "Master, Section 1 — Passed Pawn Race",
        fr: "Maître, Section 1 — Course à la promotion",
        ar: "أستاذ، القسم 1 — سباق الترقية الحاسم",
      },
    },
    nodes: [
      {
        id: "ep_b1",
        tier: "beginner",
        eco: "E07",
        title: {
          en: "Escort Outside the Square",
          fr: "Sortir du carré du roi",
          ar: "الهروب خارج مربع الملك",
        },
        subtitle: {
          en: "Push forward while White's king is too far away",
          fr: "Avancer quand le roi adverse ne peut plus rattraper le pion",
          ar: "ادفع البيدق عندما يعجز ملك الخصم عن اللحاق به",
        },
        setupFen: "8/8/5k2/8/p7/8/7K/8 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "a3",
            expectedSan: "a3",
            conceptLine: {
              en: "Step outside the square of White's king to guarantee promotion!",
              fr: "Sortez du carré du roi blanc pour assurer la dame !",
              ar: "اخرج من مربع ملك الأبيض لتضمن الترقية فورًا!",
            },
            conceptArrow: { from: "a4", to: "a3" },
            spotPrompt: {
              en: "Tap the square that puts Black's pawn outside White's king square",
              fr: "Touchez la case hors du carré du roi blanc",
              ar: "اضغط على المربع الذي يُخرج البيدق من مربع ملك الأبيض",
            },
            explanation: {
              en: "a3 leaves White's king one square too slow to catch the pawn!",
              fr: "a3 laisse le roi blanc trop court d'un temps !",
              ar: "نقلة a3 تترك الملك الأبيض متأخرًا بنقلة كاملة!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a3",
            opponentReplySan: "Kg2",
            explanation: {
              en: "1...a3 creates an unstoppable runner outside the square of White's king!",
              fr: "1...a3 sort du carré du roi blanc et assure la promotion !",
              ar: "النقلة 1...a3 تضع البيدق خارج مربع ملك الأبيض وتضمن الترقية!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a2",
            opponentReplySan: "Kf2",
            explanation: {
              en: "2...a2 — one step away from coronation!",
              fr: "2...a2 — plus qu'un pas avant la dame !",
              ar: "النقلة 2...a2 — خطوة واحدة تفصلك عن الوزير!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a1=Q",
            explanation: {
              en: "Promotion! Knowing the Rule of the Square saves crucial tempos.",
              fr: "Promotion ! La règle du carré est votre meilleure alliée.",
              ar: "ترقية إلى وزير! قاعدة المربع تحسم الكثير من النهايات.",
            },
          },
        ],
      },
      {
        id: "ep_a1",
        tier: "amateur",
        eco: "E08",
        title: {
          en: "Classic 3-vs-3 Breakthrough",
          fr: "Percée classique 3 contre 3",
          ar: "اختراق 3 ضد 3 الشهير",
        },
        subtitle: {
          en: "Sacrifice one pawn boldly so its neighbor races to a queen",
          fr: "Sacrifier un pion pour libérer le coureur décisif",
          ar: "ضحِّ ببيدق واحد بجرأة لينطلق جاره إلى الترقية",
        },
        setupFen: "7k/8/8/8/ppp5/8/PPP5/7K b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "spot_square",
            targetSquare: "b3",
            expectedSan: "b3",
            conceptLine: {
              en: "The middle pawn sacrifices itself to break White's chain wide open!",
              fr: "Le pion central se sacrifie pour ouvrir la brèche !",
              ar: "بيدق الوسط يضحي بنفسه لفتح ثغرة لا يمكن سدها!",
            },
            conceptArrow: { from: "b4", to: "b3" },
            spotPrompt: {
              en: "Tap the sacrifice square that triggers the classic 3-vs-3 breakthrough",
              fr: "Touchez la case de percée classique 3 contre 3",
              ar: "اضغط على مربع التضحية الذي يفجّر اختراق 3 ضد 3",
            },
            explanation: {
              en: "b3! rips open the promotion lane whether White takes with a2 or c2.",
              fr: "b3 ! libère la route de promotion sur a2 comme sur c2.",
              ar: "النقلة b3! تفتح طريق الترقية أيًا كان رد الأبيض!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "b3",
            opponentReplySan: "cxb3",
            explanation: {
              en: "1...b3! sacrifices the middle pawn to split White's defenders.",
              fr: "1...b3 ! sacrifie le pion central pour briser la chaîne.",
              ar: "التضحية 1...b3! تمزّق جدار بيادق الأبيض فورًا!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a3",
            opponentReplySan: "bxa3",
            explanation: {
              en: "2...a3! guarantees that the c-pawn races cleanly to c1=Q!",
              fr: "2...a3 ! assure que le pion c va à dame !",
              ar: "النقلة 2...a3! تضمن وصول بيدق c إلى الترقية!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "c3",
            explanation: {
              en: "3...c3 and White cannot stop c2–c1=Q — pure endgame magic!",
              fr: "3...c3 et plus rien n'arrête c2–c1=D !",
              ar: "النقلة 3...c3 تحسم الترقية — سحر نهايات البيادق الخالص!",
            },
          },
        ],
      },
      {
        id: "ep_c1",
        tier: "club",
        eco: "E08",
        title: {
          en: "Outside Passed Pawn Decoy",
          fr: "Leurre du pion passé éloigné",
          ar: "البيدق السالك البعيد كطُعم",
        },
        subtitle: {
          en: "Distract White's king to the queenside while yours feasts on the kingside",
          fr: "Attirer le roi blanc loin de son pion g3",
          ar: "اشغل ملك الأبيض في جناح الوزير بينما يلتهم ملكك بيادق جناح الملك",
        },
        setupFen: "8/8/6k1/p7/6p1/6P1/6K1/8 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "play_move",
            expectedSan: "Kf5",
            opponentReplySan: "Kf2",
            explanation: {
              en: "Activate your king toward the center first — stay patient!",
              fr: "Activez d'abord le roi vers le centre.",
              ar: "فعّل ملكك نحو الوسط أولًا بكل هدوء.",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "Ke4",
            opponentReplySan: "Ke2",
            explanation: {
              en: "Ke4 dominates the central battleground!",
              fr: "Re4 domine les cases centrales !",
              ar: "النقلة Ke4 تفرض السيطرة التامة على الوسط!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a4",
            explanation: {
              en: "Push the decoy a4! As soon as White runs left, your king takes g3 and queens!",
              fr: "Poussez l'appât a4 ! Quand le roi blanc part à gauche, vous gagnez g3 !",
              ar: "ادفع الطُعم a4! فور اتجاه ملك الأبيض يسارًا يلتهم ملكك بيدق g3!",
            },
          },
        ],
      },
      {
        id: "ep_m1",
        tier: "master",
        eco: "E08",
        title: {
          en: "Passed Pawn Race",
          fr: "Course de pions passés",
          ar: "سباق الترقية الحاسم",
        },
        subtitle: {
          en: "Count every single tempo accurately before pushing your runner",
          fr: "Compter chaque tempo avec précision avant de courir",
          ar: "احسب كل نقلة بدقة قبل إطلاق بيدقك في السباق",
        },
        setupFen: "8/8/8/6k1/p7/7P/8/4K3 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            challengeType: "plan_quiz",
            expectedSan: "a3",
            conceptLine: {
              en: "Count carefully: can White's king on e1 catch a4–a3–a2–a1?",
              fr: "Comptez bien : le roi blanc en e1 peut-il rattraper a3–a2–a1 ?",
              ar: "احسب بدقة: هل يلحق ملك الأبيض على e1 بسباق a3–a2–a1؟",
            },
            planQuiz: {
              prompt: {
                en: "Who wins this passed pawn race if Black pushes 1...a3?",
                fr: "Qui gagne la course si les Noirs jouent 1...a3 ?",
                ar: "من يكسب سباق الترقية إذا دفع الأسود 1...a3؟",
              },
              options: [
                {
                  id: "a",
                  label: {
                    en: "Black wins cleanly — White's king arrives one tempo too late",
                    fr: "Les Noirs gagnent d'un tempo net",
                    ar: "الأسود يفوز بنقلة كاملة — ملك الأبيض متأخر دائمًا",
                  },
                  isCorrect: true,
                },
                {
                  id: "b",
                  label: {
                    en: "White easily catches the pawn on a1",
                    fr: "Les Blancs rattrapent le pion en a1",
                    ar: "الأبيض يلحق بالبيدق بسهولة على a1",
                  },
                  isCorrect: false,
                },
              ],
            },
            explanation: {
              en: "After 1...a3 2. Kd2 a2 3. Kc2, Black promotes instantly with 3...a1=Q!",
              fr: "Après 1...a3 2. Rd2 a2 3. Rc2, les Noirs font dame avec 3...a1=D !",
              ar: "بعد 1...a3 2. Kd2 a2 3. Kc2 يترقى البيدق فورًا بـ 3...a1=Q!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a3",
            opponentReplySan: "Kd2",
            explanation: {
              en: "1...a3 sprints past White's defensive reach!",
              fr: "1...a3 file hors de portée du roi blanc !",
              ar: "النقلة 1...a3 تهرب بعيدًا عن متناول ملك الأبيض!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a2",
            opponentReplySan: "Kc2",
            explanation: {
              en: "2...a2 beats the king by one golden tempo!",
              fr: "2...a2 bat le roi d'un tempo précieux !",
              ar: "النقلة 2...a2 تسبق الملك بنقلة ذهبية!",
            },
          },
          {
            challengeType: "play_move",
            expectedSan: "a1=Q",
            explanation: {
              en: "3...a1=Q! Accurate tempo counting wins races cleanly.",
              fr: "3...a1=D ! Compter les tempos remporte la course.",
              ar: "3...a1=Q! الحساب الدقيق للزمن يحسم السباق تمامًا.",
            },
          },
        ],
      },
    ],
    criticalTraps: [
      {
        id: "ep_trap_1",
        eco: "E07",
        title: {
          en: "Check the Rule of the Square",
          fr: "Vérifiez la règle du carré",
          ar: "احسب قاعدة المربع بدقة",
        },
        setupFen: "8/8/5k2/8/p7/8/7K/8 b - - 0 1",
        setupMovesSan: [],
        blunderSan: "Ke5",
        bestSan: "a3",
        explanation: {
          en: "Push 1...a3! immediately so White's king misses the promotion square. Bringing your king wastes a crucial tempo.",
          fr: "Poussez vite 1...a3 ! Sinon le roi blanc se rapproche du carré.",
          ar: "ادفع 1...a3 فورًا! تحريك الملك يسمح لملك الأبيض باللحاق بالبيدق.",
        },
      },
    ],
    lines: [
      {
        id: "ep_line_1",
        eco: "E07",
        name: {
          en: "Outside Runner",
          fr: "Pion passé éloigné",
          ar: "البيدق السالك البعيد",
        },
        setupFen: "8/8/5k2/8/p7/8/7K/8 b - - 0 1",
        lineMovesSan: ["a3", "Kg2", "a2"],
        masterStats: { whitePct: 0, drawPct: 5, blackPct: 95 },
      },
    ],
  },
];
