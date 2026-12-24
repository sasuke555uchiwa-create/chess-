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
            expectedSan: "d4",
            opponentReplySan: "h6",
            explanation: {
              en: "2. d4 grabs both central squares and frees both bishops instantly.",
              fr: "2. d4 contrôle tout le centre et ouvre les deux fous.",
              ar: "النقلة 2. d4 تسيطر على الوسط وتفتح مسار الفيلين فورًا.",
            },
          },
          {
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
            expectedSan: "d4",
            opponentReplySan: "exd4",
            explanation: {
              en: "3. d4 creates immediate central tension and activates your queen and bishop.",
              fr: "3. d4 crée une tension immédiate et libère vos pièces.",
              ar: "النقلة 3. d4 تولّد ضغطًا مباشرًا وتفعّل قطعك بسرعة.",
            },
          },
          {
            expectedSan: "Nxd4",
            explanation: {
              en: "4. Nxd4 places a powerful knight right in the heart of the board.",
              fr: "4. Cxd4 installe un cavalier très actif au cœur de l'échiquier.",
              ar: "الأخذ 4. Nxd4 يضع حصانك في قلب الرقعة.",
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
            expectedSan: "g6",
            opponentReplySan: "Qf3",
            explanation: {
              en: "3...g6 kicks the queen while keeping the e5 pawn defended by the knight on c6.",
              fr: "3...g6 chasse la dame tout en gardant e5 protégé.",
              ar: "النقلة 3...g6 تطرد الوزير مع بقاء بيدق e5 محميًا بالحصان.",
            },
          },
          {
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
            expectedSan: "b5",
            opponentReplySan: "Bb3",
            explanation: {
              en: "Push ...b5 with tempo before tucking your king safely away.",
              fr: "Repoussez le fou avec tempo avant de roquer.",
              ar: "أبعد الفيل بنقلة ...b5 قبل تأمين الملك بالتبييت.",
            },
          },
          {
            expectedSan: "O-O",
            explanation: {
              en: "Castling immediately takes the king out of the rook's x-ray on the e-file.",
              fr: "Le petit roque soustrait le roi à la colonne e.",
              ar: "التبييت يخرج الملك فورًا من مرمى رخ عمود e.",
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
            expectedSan: "Nd5",
            explanation: {
              en: "Nd5! cannot be kicked by any Black pawn (since c- and e-pawns moved/traded) and dominates the board.",
              fr: "Cd5 ! s'ancre durablement sans qu'aucun pion noir ne puisse le chasser.",
              ar: "النقلة Nd5! تضع الحصان في مربع مثالي لا يمكن لأي بيدق أسود طرده منه.",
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
          en: "Support the outpost with f4/d4 structure",
          fr: "Soutenir l'avant-poste e5",
          ar: "تثبيت الحصان على المربع المحوري e5",
        },
        setupFen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P1B2/2NBPN2/PP3PPP/R2Q1RK1 w - - 4 10",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "Ne5",
            explanation: {
              en: "Ne5 dominates f7, c6, and g6 while preparing a kingside attack or rook lift.",
              fr: "Ce5 contrôle les cases vitales et lance la pression sur l'aile roi.",
              ar: "الحصان في e5 يسيطر على أهم مربعات معسكر الأسود ويمهّد للهجوم.",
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
        en: "Amateur, Section 1 — Minority & c5 Breaks",
        fr: "Amateur, Section 1 — Ruptures ...c5",
        ar: "هاوٍ، القسم 1 — اختراق السلاسل بنقلة ...c5",
      },
      club: {
        en: "Club, Section 1 — Seventh Rank Infiltration",
        fr: "Club, Section 1 — Infiltration sur la 7e",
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
            expectedSan: "Rc8",
            explanation: {
              en: "11...Rc8 places the rook on the open c-file eyeing c3 and c2 immediately.",
              fr: "11...Tc8 place la tour sur la colonne ouverte vers c3 et c2.",
              ar: "النقلة 11...Rc8 تضع الرخ على العمود المفتوح ضاغطًا على c3 وc2.",
            },
          },
        ],
      },
      {
        id: "ff_a1",
        tier: "amateur",
        eco: "F08",
        title: {
          en: "Double Rooks on the Open File",
          fr: "Doubler les tours",
          ar: "مضاعفة الرخاخ على العمود",
        },
        subtitle: {
          en: "Create decisive pressure by stacking rooks",
          fr: "Créer une pression décisive en doublant",
          ar: "ضاعف قوة الرخين على نفس العمود",
        },
        setupFen: "3r1rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/2RR2K1 b - - 0 18",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "Rc8",
            explanation: {
              en: "Contesting the open c-file right away stops White from seizing c7!",
              fr: "Contester la colonne c empêche l'infiltration blanche en c7 !",
              ar: "منافسة الأبيض على عمود c تمنع توغله الخطير إلى الصف السابع.",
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
        en: "Amateur, Section 1 — Key Squares Rule",
        fr: "Amateur, Section 1 — Règle des cases clés",
        ar: "هاوٍ، القسم 1 — قاعدة المربعات المفتاحية",
      },
      club: {
        en: "Club, Section 1 — Outflanking",
        fr: "Club, Section 1 — Débordement",
        ar: "متقدم، القسم 1 — الالتفاف بالملك",
      },
      master: {
        en: "Master, Section 1 — Distant Opposition",
        fr: "Maître, Section 1 — Opposition à distance",
        ar: "أستاذ، القسم 1 — التقابل عن بُعد",
      },
    },
    nodes: [
      {
        id: "eo_b1",
        tier: "beginner",
        eco: "E01",
        title: {
          en: "Step Ahead of Your Pawn",
          fr: "Placer le roi devant le pion",
          ar: "تقدّم بالملك أمام البيدق",
        },
        subtitle: {
          en: "Take the critical square d6/e6/f6",
          fr: "Gagner les cases clés devant le pion",
          ar: "احتل المربعات المفتاحية قبل دفع البيدق",
        },
        setupFen: "8/4k3/8/4P3/4K3/8/8/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "Kd5",
            opponentReplySan: "Kd7",
            explanation: {
              en: "Wait—Kd5 keeps opposition alive! Advancing the pawn too early throws the win away.",
              fr: "Rd5 conserve le gain en gardant le roi actif devant le pion.",
              ar: "التقدم بالملك يحفظ الفوز بينما دفع البيدق مبكرًا يضيع المكسب.",
            },
          },
          {
            expectedSan: "e6+",
            explanation: {
              en: "Now e6+ forces Black's king back cleanly toward promotion!",
              fr: "e6+ repousse maintenant le roi adverse proprement !",
              ar: "الآن فقط تدفع e6+ لإجبار الملك الأسود على التراجع!",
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
            expectedSan: "Kd6",
            opponentReplySan: "Kd8",
            explanation: {
              en: "Kd6 keeps the king right in front of the d-pawn, securing key squares.",
              fr: "Rd6 place le roi devant le pion pour contrôler la case de promotion.",
              ar: "النقلة Kd6 تضع الملك أمام البيدق وتسيطر على مسار الترقية.",
            },
          },
          {
            expectedSan: "Kc6",
            explanation: {
              en: "Kc6 prepares to step onto c7 or outflank if Black retreats.",
              fr: "Rc6 prépare l'infiltration en c7 ou le débordement.",
              ar: "النقلة Kc6 تمهّد للالتفاف وحجز مربع الترقية.",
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
        en: "Master, Section 1 — Lucena & Checks From Behind",
        fr: "Maître, Section 1 — Lucena et échecs par derrière",
        ar: "أستاذ، القسم 1 — جسر لوسينا والكش من الخلف",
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
            expectedSan: "Re5",
            explanation: {
              en: "Actually putting pressure right behind the e-pawn via ...Re5 (or dropping to ...Ra3/e-file) stops White's pawn smoothly!",
              fr: "...Te5 bloque immédiatement le pion et garde la tour active.",
              ar: "النقلة ...Re5 تشل تقدم البيدق وتبقي الرخ نشطًا جدًا.",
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
          en: "Hold the 3rd/6th rank to stop the enemy king",
          fr: "Tenir la 6e rangée contre le roi adverse",
          ar: "احمِ الصف السادس لإيقاف ملك الخصم",
        },
        setupFen: "3k4/r7/8/4PK2/8/8/8/4R3 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "Ra6",
            explanation: {
              en: "1...Ra6 sets up the classic Philidor barrier preventing Kf6 and preparing checks from behind if White pushes e6.",
              fr: "1...Ta6 dresse la barrière classique de Philidor empêchant Rf6.",
              ar: "النقلة 1...Ra6 تبني حاجز فيليدور وتمنع دخول الملك الأبيض إلى f6!",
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
        setupFen: "3k4/r7/8/4PK2/8/8/8/4R3 b - - 0 1",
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
        setupFen: "3k4/r7/8/4PK2/8/8/8/4R3 b - - 0 1",
        lineMovesSan: ["Ra6", "Rg1", "Ke7"],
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
        en: "Master, Section 1 — Zugzwang Precision",
        fr: "Maître, Section 1 — Zugzwang précis",
        ar: "أستاذ، القسم 1 — دقة الـ Zugzwang",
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
            expectedSan: "Bxf6",
            explanation: {
              en: "Picking up the undefended dark-squared pawn maximizes your active bishop and creates a passed f-pawn!",
              fr: "Prendre f6 élimine une faiblesse et crée un pion passé décisif !",
              ar: "التقاط بيدق f6 يصنع لك بيدقًا متقدمًا فائزًا على الفور!",
            },
          },
        ],
      },
      {
        id: "eb_a1",
        tier: "amateur",
        eco: "E06",
        title: {
          en: "Activate the Bishop Diagonal",
          fr: "Activer la grande diagonale",
          ar: "تفعيل الوتر الطويل للفيل",
        },
        subtitle: {
          en: "Tie down the enemy king from afar",
          fr: "Contrôler les deux ailes à distance",
          ar: "شل حركة ملك الخصم عن بُعد",
        },
        setupFen: "8/2k5/1p3p2/p2b4/P4B2/2K5/1P6/8 w - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "Kd4",
            explanation: {
              en: "Kd4 attacks the Black bishop while centralizing the king aggressively toward the queenside.",
              fr: "Rd4 attaque le fou et centralise le roi.",
              ar: "النقلة Kd4 تهاجم الفيل وتمركز ملكك بقوة في وسط الرقعة.",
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
        en: "Beginner, Section 1 — Push Passed Pawns",
        fr: "Débutant, Section 1 — Pousser les pions passés",
        ar: "مبتدئ، القسم 1 — مبدأ دفع البيدق المتقدم",
      },
      amateur: {
        en: "Amateur, Section 1 — Outside Passed Pawn",
        fr: "Amateur, Section 1 — Pion passé éloigné",
        ar: "هاوٍ، القسم 1 — البيدق المتقدم البعيد",
      },
      club: {
        en: "Club, Section 1 — Pawn Breakthroughs",
        fr: "Club, Section 1 — Percées de pions",
        ar: "متقدم، القسم 1 — اختراقات البيادق",
      },
      master: {
        en: "Master, Section 1 — Queen Promotion Tactics",
        fr: "Maître, Section 1 — Tactiques de promotion",
        ar: "أستاذ، القسم 1 — تكتيكات الترقية الحاسمة",
      },
    },
    nodes: [
      {
        id: "ep_b1",
        tier: "beginner",
        eco: "E07",
        title: {
          en: "Escort the Passed Pawn",
          fr: "Escorter le pion passé",
          ar: "حراسة البيدق المتقدم",
        },
        subtitle: {
          en: "Push forward while White's king is far away",
          fr: "Avancer quand le roi adverse est loin",
          ar: "ادفع البيدق عندما يكون ملك الخصم بعيدًا",
        },
        setupFen: "8/8/5k2/8/p7/8/7K/8 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "a3",
            explanation: {
              en: "1...a3 creates an unstoppable runner outside the square of White's king!",
              fr: "1...a3 sort du carré du roi blanc et assure la promotion !",
              ar: "النقلة 1...a3 تضع البيدق خارج مربع ملك الأبيض وتضمن الترقية!",
            },
          },
        ],
      },
      {
        id: "ep_a1",
        tier: "amateur",
        eco: "E08",
        title: {
          en: "Pawn Breakthrough",
          fr: "Percée de pions",
          ar: "اختراق البيادق الساحق",
        },
        subtitle: {
          en: "Sacrifice one pawn so its neighbor queens",
          fr: "Sacrifier un pion pour que l'autre aille à dame",
          ar: "ضحِّ ببيدق ليترقى الآخر إلى وزير",
        },
        setupFen: "8/5k2/8/5ppp/8/5PPP/8/6K1 b - - 0 1",
        setupMovesSan: [],
        steps: [
          {
            expectedSan: "g4",
            explanation: {
              en: "The classic 3-vs-3 pawn break idea: create concrete threats to force a breakthrough!",
              fr: "La percée ...g4 crée une tension immédiate pour ouvrir le chemin.",
              ar: "النقلة ...g4 تضغط مباشرة لفتح طريق لبيدق سالك.",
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
