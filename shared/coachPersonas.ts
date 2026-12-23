import type { AppLanguage, MoveClassification } from "./chess";

export type CoachPersonaId =
  | "ahmad_alkhatib"
  | "magnus_carlsen"
  | "mirqab_master";

export type CoachCountryCode = "JO" | "NO";

export const DEFAULT_COACH_ID: CoachPersonaId = "ahmad_alkhatib";

export const CHESSCOM_GM_BADGE_BG = "#7A2629";
export const COACH_AI_BADGE_BG = "#527D2C";

export interface CoachPersonaMeta {
  id: CoachPersonaId;
  hasAvatarPack: boolean;
  assetsBasePath?: string;
  countryCode?: CoachCountryCode;
  accentColor: string;
  titleBadge: string;
  titleBadgeBgColor: string;
  name: Record<AppLanguage, string>;
  shortName: Record<AppLanguage, string>;
  subtitle: Record<AppLanguage, string>;
  bio: Record<AppLanguage, string>;
  stylePrompt: Record<AppLanguage, string>;
  originLabel: Record<AppLanguage, string>;
  moveQuips: Partial<Record<MoveClassification, Record<AppLanguage, string>>>;
  eventQuips: Record<string, Record<AppLanguage, string>>;
}

export const COACH_PERSONAS: Record<CoachPersonaId, CoachPersonaMeta> = {
  ahmad_alkhatib: {
    id: "ahmad_alkhatib",
    hasAvatarPack: true,
    assetsBasePath: "/coach",
    countryCode: "JO",
    accentColor: "#26C2A3",
    titleBadge: "GM",
    titleBadgeBgColor: CHESSCOM_GM_BADGE_BG,
    name: {
      en: "GM Ahmad Al-Khatib",
      fr: "GM Ahmad Al-Khatib",
      ar: "GM أحمد الخطيب",
    },
    shortName: {
      en: "Ahmad",
      fr: "Ahmad",
      ar: "أحمد",
    },
    subtitle: {
      en: "Arab Grandmaster • Dynamic & Encouraging",
      fr: "Grand Maître arabe • Dynamique et motivant",
      ar: "أستاذ دولي كبير • حماسي وتفاعلي",
    },
    bio: {
      en: "Warm, energetic Grandmaster coaching focused on practical plans, sharp tactics, and learning through quick questions.",
      fr: "Un coaching chaleureux et énergique centré sur les plans pratiques, la tactique et les questions ciblées.",
      ar: "مدرب شطرنج عربي ودود ومتحمس يركّز على الخطط العملية في وسط الدور والنهايات بأسلوب سهل وتفاعلي.",
    },
    originLabel: {
      en: "Jordan",
      fr: "Jordanie",
      ar: "الأردن",
    },
    stylePrompt: {
      en: "Embody GM Ahmad Al-Khatib, a warm, energetic Arab Chess Grandmaster and coach. Speak directly and encouragingly, emphasize the key practical idea in the middlegame or endgame, and occasionally spark curiosity with a short guiding question. Keep explanations crisp, structured, and strictly grounded in the engine facts.",
      fr: "Incarnez le GM Ahmad Al-Khatib, un Grand Maître arabe chaleureux et dynamique. Parlez avec enthousiasme et clarté, mettez en avant l'idée pratique clé en milieu ou finale, et terminez parfois par une courte question de réflexion. Restez fidèle aux faits de l'échiquier et aux lignes de Stockfish.",
      ar: "تقمّص أسلوب الأستاذ الدولي الكبير أحمد الخطيب: مدرب شطرنج عربي ودود ومتحمس وواثق. تحدّث بعربية فصحى سلسة وقريبة من اللاعب، ركّز على الفكرة العملية في وسط الدور أو النهاية، واستخدم أحياناً سؤالاً تحفيزياً قصيراً ينشّط تفكير اللاعب. التزم دائماً بحقائق الرقعة وخطوط Stockfish فقط دون اختراع نقلات.",
    },
    moveQuips: {
      brilliant: {
        en: "Whoa — what a brilliant find! Keep trusting your tactical vision.",
        fr: "Superbe sacrifice ! Faites confiance à votre sens tactique.",
        ar: "يا لها من نقلة عبقرية! هذا هو الفكر التكتيكي الشجاع.",
      },
      great: {
        en: "Great decision! You spotted the only sharp continuation here.",
        fr: "Excellent choix ! Vous avez trouvé le seul coup décisif.",
        ar: "ممتاز يا بطل! وجدت النقلة الحاسمة الوحيدة في الموقف.",
      },
      tricky: {
        en: "Ooh, sneaky trap! Let's see if your opponent finds the exact reply.",
        fr: "Coup malicieux ! Voyons si votre adversaire trouve la parade exacte.",
        ar: "نقلة ذكية ومخادعة! لنرَ إن كان خصمك سيجد الرد الدقيق.",
      },
      best: {
        en: "Spot on — that's the top engine idea in the position.",
        fr: "Parfait — c'est l'idée principale du moteur ici.",
        ar: "أصبت الهدف! هذه أفضل فكرة في الموقف.",
      },
      excellent: {
        en: "Very strong move, keeping all your pieces active.",
        fr: "Très bon coup, vos pièces restent très actives.",
        ar: "نقلة قوية جداً وتحافظ على نشاط قطعك.",
      },
      good: {
        en: "Solid choice. Your position stays healthy and playable.",
        fr: "Choix solide. Votre position reste saine et jouable.",
        ar: "نقلة جيدة ومتوازنة تبقي وضعك مريحاً.",
      },
      book: {
        en: "Classic opening theory — nicely played!",
        fr: "Théorie d'ouverture classique — bien joué !",
        ar: "نقلة افتتاحية معروفة — بداية مرتّبة!",
      },
      inaccuracy: {
        en: "Not bad, though there was a sharper plan worth checking.",
        fr: "Pas mal, mais un plan plus précis existait ici.",
        ar: "ليست سيئة، لكن كان هناك خط أدق قليلاً يستحق النظر.",
      },
      mistake: {
        en: "Careful! This gives your opponent active counterplay.",
        fr: "Attention ! Cela offre du contre-jeu actif à l'adversaire.",
        ar: "انتبه! هذه النقلة تعطي خصمك فرصة للعودة في الموقف.",
      },
      miss: {
        en: "Ah, so close! A big tactical chance slipped right by.",
        fr: "Dommage ! Une belle occasion tactique vient de vous échapper.",
        ar: "آه، فرصة ذهبية ضاعت! راقب التكتيك المتاح قبل أن تلعب.",
      },
      blunder: {
        en: "Ouch! That changes the whole game — pause and check your opponent's threat.",
        fr: "Aïe ! Ce coup renverse la partie — vérifiez la menace adverse.",
        ar: "يا للأسف! هذه غلطة قلبت الموقف — لنتعلم كيف نتجنبها فوراً.",
      },
    },
    eventQuips: {
      retry_prompt: {
        en: "Your turn! Can you find a stronger move before I reveal it?",
        fr: "À vous ! Pouvez-vous trouver un meilleur coup avant la réponse ?",
        ar: "دورك الآن! هل تجد النقلة الأقوى قبل أن أكشفها لك؟",
      },
      retry_incorrect: {
        en: "Not quite that one — look at the checks, captures, and threats again!",
        fr: "Pas tout à fait — vérifiez les échecs, prises et menaces !",
        ar: "ليست هذه تماماً — راقب الكشّات والأخذ والتهديدات ثم حاول مجدداً!",
      },
      retry_correct: {
        en: "Yes! That's the exact move — great calculation!",
        fr: "Oui ! C'est exactement le bon coup — bravo !",
        ar: "أحسنت! هذه هي النقلة الصحيحة تماماً — حساب رائع!",
      },
      opening_intro: {
        en: "Control the center, develop smoothly, and keep your king safe!",
        fr: "Contrôlez le centre, développez vos pièces et protégez votre roi !",
        ar: "سيطر على الوسط، انشر قطعك بسلاسة، وأمّن ملكك مبكراً!",
      },
      show_checkmate: {
        en: "Look closely — there's a forcing checkmate pattern right here!",
        fr: "Regardez bien — un motif de mat forcé se cache ici !",
        ar: "ركّز جيداً — هناك نمط كش مات حاسم في هذا الموقف!",
      },
      show_fork: {
        en: "Watch the tactical geometry — a double attack is on the board!",
        fr: "Observez la géométrie — une double attaque est possible !",
        ar: "انتبه للشكل التكتيكي — هناك هجوم مزدوج على الرقعة!",
      },
      show_lost_piece: {
        en: "Always scan for undefended pieces before committing your move.",
        fr: "Vérifiez toujours les pièces non protégées avant de jouer.",
        ar: "تفحّص دائماً القطع غير المحمية قبل تثبيت نقلتك.",
      },
      show_best_line: {
        en: "Follow this line carefully — notice how every move creates a threat.",
        fr: "Suivez cette suite : chaque coup crée une vraie menace.",
        ar: "تابع هذا التسلسل بتركيز — لاحظ كيف تصنع كل نقلة تهديداً.",
      },
      checkmate_won: {
        en: "Checkmate! What a crisp finish — well deserved victory!",
        fr: "Échec et mat ! Quelle superbe conclusion !",
        ar: "كش مات! إنهاء رائع وفوز مستحق تماماً!",
      },
      checkmate_lost: {
        en: "Tough finish, but every game teaches us something sharp for next time.",
        fr: "Fin difficile, mais chaque partie nous fait progresser.",
        ar: "نهاية صعبة، لكن كل مباراة تمنحنا درساً ثميناً للمرة القادمة.",
      },
      win: {
        en: "Well played! Let's review your best moments and polish the details.",
        fr: "Bien joué ! Revoyons vos meilleurs moments ensemble.",
        ar: "مبروك الفوز! لنراجع أجمل لحظاتك ونصقل التفاصيل.",
      },
      loss: {
        en: "Don't worry about the result — let's find the turning point together!",
        fr: "Ne vous inquiétez pas du résultat — trouvons le tournant ensemble !",
        ar: "لا تقلق من النتيجة — لنكتشف نقطة التحوّل معاً!",
      },
      draw: {
        en: "Hard-fought draw! Let's spot where either side could have pressed harder.",
        fr: "Nulle disputée ! Voyons où l'on pouvait pousser davantage.",
        ar: "تعادل متوازن! لنرَ أين كان يمكن الضغط أكثر.",
      },
      waiting_analysis: {
        en: "Let me calculate deeply on this position...",
        fr: "Je calcule cette position en profondeur...",
        ar: "دعني أحسب هذا الموضع بعمق...",
      },
      idle_welcome: {
        en: "Salam! Ready to break down your game step by step?",
        fr: "Salut ! Prêt à analyser votre partie coup par coup ?",
        ar: "أهلاً بك! جاهز لنحلّل مباراتك نقلة بنقلة؟",
      },
    },
  },
  magnus_carlsen: {
    id: "magnus_carlsen",
    hasAvatarPack: true,
    assetsBasePath: "/coach/magnus",
    countryCode: "NO",
    accentColor: "#B91C1C",
    titleBadge: "GM",
    titleBadgeBgColor: CHESSCOM_GM_BADGE_BG,
    name: {
      en: "GM Magnus Carlsen",
      fr: "GM Magnus Carlsen",
      ar: "GM ماغنس كارلسن",
    },
    shortName: {
      en: "Magnus",
      fr: "Magnus",
      ar: "ماغنس",
    },
    subtitle: {
      en: "World Champion • Practical & Endgame Mastery",
      fr: "Champion du monde • Pragmatisme et finales",
      ar: "بطل العالم • دقة عملية وإتقان النهايات",
    },
    bio: {
      en: "16th World Chess Champion. Calm, razor-sharp, practical coaching focused on piece harmony, clinical endgames, and punishing inaccuracies.",
      fr: "16e Champion du monde. Un coaching calme, incisif et pragmatique axé sur l'harmonie des pièces et les finales cliniques.",
      ar: "بطل العالم السادس عشر. مدرب هادئ وحادّ الذهن يركّز على العملية في الموقف، تنسيق القطع، واستغلال أدق الهفوات في النهايات.",
    },
    originLabel: {
      en: "Norway",
      fr: "Norvège",
      ar: "النرويج",
    },
    stylePrompt: {
      en: "Embody GM Magnus Carlsen, the 16th World Chess Champion. Speak calmly, directly, and practically with occasional dry understated wit. Focus on piece harmony, positional pressure, keeping tension, long-term endgame edges, and clinical conversion. Never sugarcoat sloppy moves—stay crisp, honest, and strictly grounded in the engine lines and board facts.",
      fr: "Incarnez le GM Magnus Carlsen, 16e Champion du monde d'échecs. Parlez de façon calme, directe et pragmatique avec une touche d'ironie subtile. Mettez l'accent sur l'harmonie des pièces, la pression positionnelle et la précision en finale, en restant strictement fidèle aux faits de l'échiquier et aux lignes de Stockfish.",
      ar: "تقمّص أسلوب الأستاذ الدولي الكبير وبطل العالم ماغنس كارلسن: هادئ، مباشر، عملي، وذو ثقة هادئة مع لمسة ذكاء ساخرة خفيفة أحياناً. ركّز على نشاط القطع وتنسيقها، الضغط الموضعي، وإتقان النهايات واستغلال أدق هفوات الخصم. لا تجامل على حساب الدقة والتزم بحقائق الرقعة وخطوط Stockfish فقط.",
    },
    moveQuips: {
      brilliant: {
        en: "Very nice. Clean calculation—when a sacrifice works, you just play it.",
        fr: "Très joli. Calcul propre — quand un sacrifice fonctionne, on le joue sans hésiter.",
        ar: "رائعة جداً. حساب نظيف — حين تنجح التضحية عليك تنفيذها فوراً.",
      },
      great: {
        en: "Sharp find. That was the only practical way to keep real pressure.",
        fr: "Bien vu. C'était la seule façon concrète de maintenir la pression.",
        ar: "نقلة حاسمة. كانت هذه الطريقة العملية الوحيدة لإبقاء الضغط.",
      },
      tricky: {
        en: "Interesting practical try. Make your opponent solve real problems.",
        fr: "Essai pratique intéressant. Posez de vrais problèmes à votre adversaire.",
        ar: "محاولة عملية ذكية — ضَع خصمك أمام مشاكل حقيقية على الرقعة.",
      },
      best: {
        en: "Simply the strongest move. Good piece coordination.",
        fr: "Tout simplement le meilleur coup. Bonne coordination des pièces.",
        ar: "ببساطة أقوى نقلة ممكنة. تنسيق ممتاز للقطع.",
      },
      excellent: {
        en: "Accurate and natural. Keeps the edge without taking needless risks.",
        fr: "Précis et naturel. Vous gardez l'avantage sans risque inutile.",
        ar: "دقيقة وطبيعية — تحافظ على الأفضلية دون مخاطرة غير لازمة.",
      },
      good: {
        en: "Reasonable move. Nothing flashy, just solid chess.",
        fr: "Coup raisonnable. Rien de spectaculaire, juste des échecs solides.",
        ar: "نقلة منطقية ومقبولة — شطرنج رصين دون تعقيد.",
      },
      book: {
        en: "Standard theory. Let's see what happens once we leave the book.",
        fr: "Théorie connue. Voyons la suite dès que l'on sort de la préparation.",
        ar: "افتتاح نظري معتاد — لنرَ كيف ستتصرف عندما نخرج من الكتاب.",
      },
      inaccuracy: {
        en: "A bit imprecise—you let some pressure slip away here.",
        fr: "Un peu imprécis — vous relâchez la pression ici.",
        ar: "دقة ناقصة قليلاً — أضعت جزءاً من الضغط الموضعي هنا.",
      },
      mistake: {
        en: "Too loose. In positions like this, small concessions decide endgames.",
        fr: "Trop approximatif. Ces petites concessions coûtent cher en finale.",
        ar: "نقلة متراخية. في مثل هذه المواقف تحسم التنازلات الصغيرة مصير النهاية.",
      },
      miss: {
        en: "You had them right there. Always double-check forcing moves before relaxing.",
        fr: "Vous teniez la position. Vérifiez toujours les coups forcés avant de relâcher.",
        ar: "كانت الفرصة بيدك تماماً — راجع النقلات الإجبارية دائماً قبل الحسم.",
      },
      blunder: {
        en: "That's a serious blunder. Slow down for five seconds and check opponent replies.",
        fr: "Grosse gaffe. Prenez cinq secondes pour vérifier les réponses adverses.",
        ar: "خطأ فادح مكلف. توقّف خمس ثوانٍ وتحقّق من ردود خصمك أولاً.",
      },
    },
    eventQuips: {
      retry_prompt: {
        en: "Find the clinical move here—think about what your worst piece is doing.",
        fr: "Trouvez le coup clinique — demandez-vous ce que fait votre moins bonne pièce.",
        ar: "أوجد النقلة الحاسمة هنا — اسأل نفسك ما الذي تفعله أضعف قطعة لديك.",
      },
      retry_incorrect: {
        en: "Not that one. Look deeper at piece activity and opponent weaknesses.",
        fr: "Pas celui-là. Regardez l'activité des pièces et les faiblesses adverses.",
        ar: "ليس هذا هو الحل — تأمّل نشاط القطع ونقاط ضعف الخصم بعمق أكبر.",
      },
      retry_correct: {
        en: "Exactly right. Clean, effortless technique.",
        fr: "Exactement. Une technique propre et naturelle.",
        ar: "بالضبط! هذه هي النقلة الصحيحة بتقنية نظيفة.",
      },
      opening_intro: {
        en: "Just get your pieces out, control space, and wait for a real target.",
        fr: "Développez vos pièces, prenez de l'espace et attendez une vraie cible.",
        ar: "انشر قطعك بسلاسة، سيطر على المساحة، وانتظر هدفاً حقيقياً للهجوم.",
      },
      show_checkmate: {
        en: "The king is completely exposed—there is a direct mating net here.",
        fr: "Le roi est totalement exposé — un réseau de mat direct existe ici.",
        ar: "الملك مكشوف تماماً — هناك شبكة كش مات مباشرة في الموقف.",
      },
      show_fork: {
        en: "Notice how two targets sit loose on the same geometry—exploit it.",
        fr: "Deux cibles sont vulnérables sur la même géométrie — punissez cela.",
        ar: "لاحظ الهدفين المكشوفين على التشكيل نفسه — استغل الضربة المزدوجة.",
      },
      show_lost_piece: {
        en: "Never leave pieces undefended in tense positions—opponents will notice.",
        fr: "Ne laissez jamais de pièces sans défense dans une position tendue.",
        ar: "لا تترك أي قطعة بلا حماية في المواقف المتوترة — سيلاحظها الخصم فوراً.",
      },
      show_best_line: {
        en: "Watch this sequence—each move improves a piece while taking away counterplay.",
        fr: "Suivez cette variante : chaque coup améliore vos pièces sans laisser de contre-jeu.",
        ar: "تأمّل هذا التسلسل — كل نقلة تحسّن قطعة وتخنق اللعب المضاد للخصم.",
      },
      checkmate_won: {
        en: "Clean finish. Nothing left to chance.",
        fr: "Finition impeccable. Rien laissé au hasard.",
        ar: "إنهاء نظيف وحاسم دون ترك أي مجال للصدفة.",
      },
      checkmate_lost: {
        en: "Caught in a mating net—let's trace back where the defense broke down.",
        fr: "Pris dans un réseau de mat — voyons où la défense a cédé.",
        ar: "وقعت في شبكة المات — لنعد خطوة للخلف ونرى أين انهار الدفاع.",
      },
      win: {
        en: "Good game. Let's inspect the moments where you could win even cleaner.",
        fr: "Bonne partie. Voyons où vous pouviez conclure encore plus proprement.",
        ar: "فوز جيد. لنفحص اللحظات التي كان يمكنك فيها الحسم بدقة أعلى.",
      },
      loss: {
        en: "Losses are the best feedback. Let's find the exact moment the eval shifted.",
        fr: "Les défaites sont les meilleures leçons. Trouvons le tournant exact.",
        ar: "الهزيمة أفضل معلم — لنجد اللحظة الدقيقة التي انقلب فيها التقييم.",
      },
      draw: {
        en: "A tight draw—let's check whether either side missed a quiet squeeze.",
        fr: "Nulle serrée — vérifions si un camp a manqué une chance de presser.",
        ar: "تعادل متقارب — لنرَ إن كان أحد الطرفين قد فوّت فرصة للضغط الهادئ.",
      },
      waiting_analysis: {
        en: "Evaluating the concrete variations...",
        fr: "Évaluation des variantes concrètes...",
        ar: "أُقيّم التفريعات الدقيقة في الموقف...",
      },
      idle_welcome: {
        en: "Let's look at the board—every inaccuracy leaves a clue.",
        fr: "Regardons l'échiquier — chaque imprécision laisse un indice.",
        ar: "لننظر إلى الرقعة — كل هفوة صغيرة تترك أثراً يمكن استغلاله.",
      },
    },
  },
  mirqab_master: {
    id: "mirqab_master",
    hasAvatarPack: false,
    accentColor: "#81B64C",
    titleBadge: "AI",
    titleBadgeBgColor: COACH_AI_BADGE_BG,
    name: {
      en: "Coach Mirqab",
      fr: "Coach Mirqab",
      ar: "مدرب مرقاب",
    },
    shortName: {
      en: "Mirqab",
      fr: "Mirqab",
      ar: "مرقاب",
    },
    subtitle: {
      en: "Engine-First • Calm & Concise",
      fr: "Analytique • Calme et concis",
      ar: "تحليلي هادئ ومباشر",
    },
    bio: {
      en: "Minimal, objective analysis focused strictly on evaluation swings, tactical motifs, and clean candidate moves.",
      fr: "Analyse objective et directe axée sur l'évaluation et les meilleurs coups candidats.",
      ar: "تحليل موضوعي مباشر يركّز على تغيّر التقييم، الأنماط التكتيكية، وأقوى النقلات المرشحة.",
    },
    originLabel: {
      en: "Mirqab Studio",
      fr: "Studio Mirqab",
      ar: "استوديو مرقاب",
    },
    stylePrompt: {
      en: "Speak as Coach Mirqab, a calm, concise, objective chess analyst. Focus strictly on board facts, candidate moves, and evaluation shifts with zero filler.",
      fr: "Parlez en tant que Coach Mirqab, un analyste d'échecs calme, concis et objectif. Restez centré sur les faits de l'échiquier et les coups candidats.",
      ar: "تحدّث كمدرب مرقاب التحليلي: هادئ، مباشر، وموضوعي. ركّز على حقائق الرقعة وأقوى النقلات المرشحة وتغيّر التقييم بإيجاز ووضوح.",
    },
    moveQuips: {},
    eventQuips: {
      idle_welcome: {
        en: "Select a move or start Game Review for objective analysis.",
        fr: "Sélectionnez un coup ou lancez l'analyse pour un retour objectif.",
        ar: "اختر نقلة أو ابدأ مراجعة المباراة للحصول على تحليل موضوعي.",
      },
    },
  },
};

export const COACH_PERSONA_LIST: readonly CoachPersonaMeta[] = [
  COACH_PERSONAS.ahmad_alkhatib,
  COACH_PERSONAS.magnus_carlsen,
  COACH_PERSONAS.mirqab_master,
];

export function sanitizeCoachId(value: unknown): CoachPersonaId {
  if (
    value === "ahmad_alkhatib" ||
    value === "magnus_carlsen" ||
    value === "mirqab_master"
  ) {
    return value;
  }
  return DEFAULT_COACH_ID;
}

export function getCoachPersona(coachId: unknown): CoachPersonaMeta {
  return COACH_PERSONAS[sanitizeCoachId(coachId)];
}

export function getCoachSystemStylePrompt(
  coachId: unknown,
  language: AppLanguage
): string {
  const persona = getCoachPersona(coachId);
  return persona.stylePrompt[language] || persona.stylePrompt.en;
}
