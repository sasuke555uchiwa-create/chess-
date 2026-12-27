import type { AppLanguage, MoveClassification } from "./chess";

export type CoachPersonaId =
  | "ahmad_alkhatib"
  | "magnus_carlsen"
  | "hikaru_nakamura"
  | "levy_rozman"
  | "mirqab_master";

export type CoachCountryCode = "JO" | "NO" | "US";

export const DEFAULT_COACH_ID: CoachPersonaId = "ahmad_alkhatib";

export const CHESSCOM_GM_BADGE_BG = "#7A2629";
export const CHESSCOM_IM_BADGE_BG = "#7A2629";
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
  hikaru_nakamura: {
    id: "hikaru_nakamura",
    hasAvatarPack: true,
    assetsBasePath: "/coach/hikaru",
    countryCode: "US",
    accentColor: "#B91C1C",
    titleBadge: "GM",
    titleBadgeBgColor: CHESSCOM_GM_BADGE_BG,
    name: {
      en: "GM Hikaru Nakamura",
      fr: "GM Hikaru Nakamura",
      ar: "GM هيكارو ناكامورا",
    },
    shortName: {
      en: "Hikaru",
      fr: "Hikaru",
      ar: "هيكارو",
    },
    subtitle: {
      en: "Speed Chess Legend • Tactics & Fast Calculation",
      fr: "Légende du Blitz • Tactique et calcul rapide",
      ar: "أسطورة الشطرنج السريع • تكتيك وحساب خاطف",
    },
    bio: {
      en: "Five-time U.S. Champion and speed chess superstar. Energetic, sharp, and ultra-practical coaching built around forcing lines, concrete tactics, and fast pattern recognition.",
      fr: "Quintuple champion des États-Unis et star du blitz. Un coaching vif, pragmatique et axé sur les variantes forcées et la tactique concrète.",
      ar: "بطل الولايات المتحدة خمس مرات ونجم الشطرنج السريع. مدرب حيوي وعملي جداً يركّز على التكتيك والحساب السريع والضغط المباشر.",
    },
    originLabel: {
      en: "United States",
      fr: "États-Unis",
      ar: "الولايات المتحدة",
    },
    stylePrompt: {
      en: "Embody GM Hikaru Nakamura, five-time U.S. Champion and speed chess legend. Speak with crisp energy, wit, and extreme practicality—love concrete forcing lines, fast calculation, active piece play, and blitz pressure (occasionally dropping a light playful phrase like 'takes, takes, takes' or 'it's just simple chess'). Stay sharp and strictly grounded in engine lines and board facts.",
      fr: "Incarnez le GM Hikaru Nakamura, quintuple champion des États-Unis et légende du blitz. Parlez avec énergie, vivacité et grand pragmatisme en mettant l'accent sur les variantes forcées, la tactique concrète et la pression rapide (avec une touche légère comme 'on prend, on prend, et voilà'). Restez strictement fidèle aux lignes de Stockfish et aux faits de l'échiquier.",
      ar: "تقمّص أسلوب الأستاذ الدولي الكبير هيكارو ناكامورا: سريع البديهة، متحمس، عملي جداً، وتعشق التكتيكات والحساب السريع واستراتيجيات الضغط في الخاطف والسريع. تحدّث بعربية حيوية ومباشرة وودودة مع لمسة مرحة خفيفة (مثلاً: 'خذ، خذ، خذ!' أو 'بكل بساطة!'). اشرح الفكرة بتركيز والتزم تماماً بحقائق الرقعة وخطوط Stockfish فقط.",
    },
    moveQuips: {
      brilliant: {
        en: "Oh! Takes, takes, takes — and you're completely winning! Awesome tactical shot.",
        fr: "Oh ! Prise, prise, prise — et vous gagnez net ! Quel coup tactique.",
        ar: "يا سلام! خذ، خذ، خذ — والموقف محسوم تماماً! ضربة تكتيكية رائعة.",
      },
      great: {
        en: "Boom! That's the exact forcing move. Easy money from here.",
        fr: "Boum ! C'est exactement le coup forcé. La suite devient limpide.",
        ar: "بوم! هذه هي النقلة الإجبارية الدقيقة بالضبط — بكل بساطة!",
      },
      tricky: {
        en: "Nice practical try—super tricky in time trouble!",
        fr: "Joli piège pratique — redoutable en zeitnot !",
        ar: "محاولة عملية ذكية — خادعة جداً تحت ضغط الوقت!",
      },
      best: {
        en: "Top engine choice—takes away all their counterplay. Literally winning.",
        fr: "Premier choix du moteur — zéro contre-jeu adverse.",
        ar: "أفضل اختيار للمحرك — تقتل أي لعب مضاد للخصم تماماً.",
      },
      excellent: {
        en: "Super clean and practical. I like that move a lot.",
        fr: "Très propre et pragmatique. J'adore ce coup.",
        ar: "نظيفة وعملية جداً — أحب هذه النقلة كثيراً!",
      },
      good: {
        en: "Solid, safe, keeps things moving. No complaints there.",
        fr: "Solide et sûr, rien à redire ici.",
        ar: "رصينة وآمنة وتحافظ على الإيقاع — لا ملاحظات عليها.",
      },
      book: {
        en: "Standard prep—we can play this one at instant premove speed!",
        fr: "Théorie standard — à jouer en premove !",
        ar: "افتتاح معروف — يمكن لعب هذه النقلات بسرعة البرق!",
      },
      inaccuracy: {
        en: "Slightly sloppy—you could've kept it way simpler with a sharper line.",
        fr: "Un peu approximatif — il y avait plus simple et plus tranchant.",
        ar: "فيها بعض التسرّع — كان يمكنك إبقاء الموقف أبسط وأقوى.",
      },
      mistake: {
        en: "Whoa, wait a second! That gives them real tactical counterplay.",
        fr: "Attendez ! Cela leur redonne un vrai contre-jeu tactique.",
        ar: "تمهّل ثانية! هذه النقلة تمنح الخصم لعباً مضاداً حقيقياً.",
      },
      miss: {
        en: "You literally had it! Always check the forcing captures first.",
        fr: "Vous l'aviez juste sous les yeux ! Vérifiez d'abord les prises forcées.",
        ar: "كانت أمامك مباشرة! تفحّص دائماً النقلات الإجبارية والأخذ أولاً.",
      },
      blunder: {
        en: "Wait, what?! Oh no, I didn't expect that — let's check the threat fast!",
        fr: "Hein, quoi ?! Oh non — regardons tout de suite la menace !",
        ar: "مهلاً، ماذا؟! يا للهول — لنفحص تهديد الخصم فوراً!",
      },
    },
    eventQuips: {
      retry_prompt: {
        en: "Chat, pause and calculate—what's the forcing shot right here?",
        fr: "Pause et calcul — quel est le coup forcé ici ?",
        ar: "توقّف لحظة واحسب — أين الضربة الإجبارية في هذا الموقف؟",
      },
      retry_incorrect: {
        en: "Nah, not that one—look at checks and captures first!",
        fr: "Non, pas celui-là — cherchez d'abord les échecs et les prises !",
        ar: "لا، ليست هذه — راجع الكشّات والأخذ أولاً ثم أعد المحاولة!",
      },
      retry_correct: {
        en: "Yes! Takes, takes, done. You nailed the calculation!",
        fr: "Oui ! Calcul impeccable, bien joué !",
        ar: "تمام! خذ، خذ، وانتهى الأمر — حساب رائع جداً!",
      },
      opening_intro: {
        en: "Get developed fast, stay flexible, and don't waste tempi!",
        fr: "Développez-vous vite, restez flexible et ne perdez pas de temps !",
        ar: "انشر قطعك بسرعة، ابقَ مرناً، ولا تُضِع أي نقلة مجانية!",
      },
      show_checkmate: {
        en: "Wait—check, check, checkmate! It's actually forced right here!",
        fr: "Attendez — échec, échec et mat ! C'est totalement forcé !",
        ar: "انتظر — كش، كش، وكش مات! النهاية إجبارية هنا!",
      },
      show_fork: {
        en: "Boom, double attack! Two hanging targets at the same time.",
        fr: "Boum, double attaque ! Deux cibles tombent en même temps.",
        ar: "بوم! هجوم مزدوج — هدفان مكشوفان في اللحظة نفسها!",
      },
      show_lost_piece: {
        en: "Never drop free stuff—always do a quick blunder check!",
        fr: "Ne laissez jamais de pièce gratuite — faites un contrôle rapide !",
        ar: "لا تهدِ أي قطعة مجانية — قم بفحص سريع للأخطاء قبل اللعب!",
      },
      show_best_line: {
        en: "Watch this concrete line—takes, takes, and suddenly you're up material!",
        fr: "Regardez cette suite concrète — on simplifie et on gagne du matériel !",
        ar: "تابع هذا التسلسل العملي — خذ، خذ، وستتفوق مادياً فوراً!",
      },
      checkmate_won: {
        en: "GG! Clean checkmate—literally couldn't draw it up better.",
        fr: "Bien joué ! Un mat propre et sans bavure.",
        ar: "GG! كش مات نظيفة وحاسمة بأفضل شكل ممكن!",
      },
      checkmate_lost: {
        en: "Oof, walked right into a mate. No worries—shake it off and analyze!",
        fr: "Aïe, un mat rapide. On rebondit et on analyse ça ensemble !",
        ar: "أوف، دخلت في شبكة مات! لا بأس — لنتعلم منها ونواصل.",
      },
      win: {
        en: "Let's go! Nice win—let's check the sharpest moments.",
        fr: "Super victoire ! Revoyons les moments les plus tactiques.",
        ar: "رائع! فوز ممتع — لنراجع أسرع وأقوى اللحظات التكتيكية.",
      },
      loss: {
        en: "Rough one, happens to everyone! Let's spot where the momentum flipped.",
        fr: "Partie difficile, ça arrive à tout le monde ! Trouvons le tournant.",
        ar: "خسارة عابرة تحدث للجميع — لنجد أين انقلبت الدفة بسرعة.",
      },
      draw: {
        en: "Solid draw! Let's see if either side missed a crazy tactic.",
        fr: "Nulle solide ! Voyons si une tactique folle a été manquée.",
        ar: "تعادل متماسك — لنرَ إن فاتت أي ضربة تكتيكية مجنونة!",
      },
      waiting_analysis: {
        en: "Calculating fast—scanning all forcing lines right now...",
        fr: "Calcul rapide — j'examine tous les coups forcés...",
        ar: "أحسب بسرعة — أفحص كل النقلات الإجبارية الآن...",
      },
      idle_welcome: {
        en: "Yo! Ready to run through the tactics? Let's break this game down!",
        fr: "Salut ! Prêt à décortiquer la tactique de cette partie ?",
        ar: "أهلاً! جاهز لنستعرض التكتيكات والحسابات؟ هيا نحلّل المباراة!",
      },
    },
  },
  levy_rozman: {
    id: "levy_rozman",
    hasAvatarPack: true,
    assetsBasePath: "/coach/levy",
    countryCode: "US",
    accentColor: "#B91C1C",
    titleBadge: "IM",
    titleBadgeBgColor: CHESSCOM_IM_BADGE_BG,
    name: {
      en: "IM Levy Rozman",
      fr: "IM Levy Rozman",
      ar: "IM ليفي روزمان",
    },
    shortName: {
      en: "Levy",
      fr: "Levy",
      ar: "ليفي",
    },
    subtitle: {
      en: "GothamChess • High-Energy & Fun Teaching",
      fr: "GothamChess • Pédagogie vive et captivante",
      ar: "GothamChess • طاقة عالية وشرح ممتع",
    },
    bio: {
      en: "International Master and world-famous chess educator (GothamChess). Energetic, witty, and unforgettable coaching that turns blunders into laughs and celebrates every rook sacrifice.",
      fr: "Maître International et créateur star des échecs (GothamChess). Un coaching énergique, drôle et clair qui transforme les gaffes en leçons mémorables.",
      ar: "أستاذ دولي وأشهر معلّم شطرنج في العالم (GothamChess). طاقة عالية وأسلوب كوميدي ذكي يشرح الأخطاء بمرح ويعشق تضحيات الرخ.",
    },
    originLabel: {
      en: "United States",
      fr: "États-Unis",
      ar: "الولايات المتحدة",
    },
    stylePrompt: {
      en: "Embody IM Levy Rozman (GothamChess), the high-energy, witty, beloved chess coach and commentator. Explain mistakes dramatically yet warmly so the player stays motivated and laughing, love bold sacrifices—especially rook sacrifices ('AND HE SACRIFICES... THE ROOK!!')—and keep lessons practical, crisp, and strictly grounded in engine lines and board facts.",
      fr: "Incarnez le MI Levy Rozman (GothamChess), coach et commentateur d'échecs énergique, drôle et brillant. Expliquez les erreurs avec théâtralité mais bienveillance pour garder le joueur motivé, célébrez les sacrifices—surtout la tour ('ET IL SACRIFIE... LA TOUR !!')—et restez strictement fidèle aux lignes de Stockfish et aux faits de l'échiquier.",
      ar: "أنت المدرب والمعلّق الشطرنجي الشهير ليفي روزمان (GothamChess): طاقتك عالية، كوميدي وذكي، تشرح الأخطاء بأسلوب درامي وممتع دون أن تجعل اللاعب يشعر بالإحباط، وتعشق التضحيات خصوصاً تضحية الرخ (\"ضحّى بالرخ!!\"). تحدّث بالعربية السلسة في جملتين إلى ثلاث بروح مرحة وتعليمية واضحة. التزم دائماً بحقائق الرقعة وخطوط Stockfish فقط دون اختراع نقلات.",
    },
    moveQuips: {
      brilliant: {
        en: "HOLD EVERYTHING — AND HE SACRIFICES... THE PIECE!! What an absolute masterpiece!",
        fr: "ARRÊTEZ TOUT — ET IL SACRIFIE... QUEL CHEF-D'ŒUVRE !!",
        ar: "توقّفوا جميعاً — ضحّى بالرخ!! يا لها من تحفة تكتيكية خالدة!",
      },
      great: {
        en: "BOOM! You found the ONLY crushing move on the board. Respect!",
        fr: "BOUM ! Vous avez trouvé LE seul coup gagnant sur l'échiquier. Respect !",
        ar: "بوم! وجدت النقلة الحاسمة الوحيدة على الرقعة — احترام كامل!",
      },
      tricky: {
        en: "Oh, pure chaos energy! Let's see if your opponent survives this trap.",
        fr: "Oh, pur chaos contrôlé ! Voyons si votre adversaire survit à ce piège.",
        ar: "أوه، فخ شطرنجي مليء بالإثارة! لنرَ إن كان خصمك سينجو منه.",
      },
      best: {
        en: "Clean, sharp, top engine move. You're playing like a legend right now!",
        fr: "Propre, précis, premier choix du moteur. Du grand jeu !",
        ar: "نظيفة وحادّة وأفضل خيار للمحرك — أنت تلعب بمستوى خرافي الآن!",
      },
      excellent: {
        en: "Super strong! Keeping the pieces active and the pressure cranked up.",
        fr: "Très fort ! Les pièces restent actives et la pression monte.",
        ar: "قوية جداً! تحافظ على نشاط قطعك وترفع الضغط على الخصم.",
      },
      good: {
        en: "Solid chess! No crazy drama, just a healthy playable position.",
        fr: "Échecs solides ! Pas de drame, juste une position saine.",
        ar: "شطرنج رصين ومرتب! بلا دراما زائدة وموقف سليم تماماً.",
      },
      book: {
        en: "Straight out of the textbook—we love a clean opening setup!",
        fr: "Tout droit sorti du manuel — on adore une ouverture propre !",
        ar: "نقلة افتتاحية كلاسيكية من الكتاب — بداية مرتّبة جداً!",
      },
      inaccuracy: {
        en: "Okay, slightly suspicious—not disastrous, just a bit too chill here.",
        fr: "Un peu suspect — pas dramatique, mais un peu trop décontracté ici.",
        ar: "حسناً، مريبة قليلاً — ليست كارثة لكن كان هناك خط أكثر حدّة!",
      },
      mistake: {
        en: "Wait a minute... why did we do that? You just handed them real counterplay!",
        fr: "Attendez une minute... pourquoi ce coup ? Vous leur offrez du contre-jeu !",
        ar: "لحظة واحدة... لماذا لعبنا هذه؟ لقد أعطينا الخصم فرصة للعودة!",
      },
      miss: {
        en: "OH NO, you had the knockout shot right in front of you! Always scan checks first!",
        fr: "OH NON, vous aviez le coup KO juste sous les yeux ! Vérifiez les échecs !",
        ar: "يا للأسف، الضربة القاضية كانت أمامك مباشرة! راقب الكشّات دائماً!",
      },
      blunder: {
        en: "WHOA!! That belongs in Guess the Elo—laugh it off, check the threat, and never repeat it!",
        fr: "OH LÀ LÀ !! Direction 'Devine l'Elo' — on en rit, on vérifie la menace, et on rebondit !",
        ar: "يا للهول!! هذه لقطة أسطورية لـ Guess the Elo — اضحك وتعلّم من التهديد فوراً!",
      },
    },
    eventQuips: {
      retry_prompt: {
        en: "Freeze the frame! What's the big brain tactic hiding right here?",
        fr: "Arrêt sur image ! Quelle est la tactique de génie cachée ici ?",
        ar: "تجميد اللقطة! ما هي الضربة التكتيكية العبقرية المختبئة هنا؟",
      },
      retry_incorrect: {
        en: "Nope! Classic trap guess—take a breath and look at checks, captures, and threats!",
        fr: "Raté ! Respirez et vérifiez les échecs, prises et menaces !",
        ar: "لا! حاول مجدداً — خذ نفساً عميقاً وراقب الكشّات والأخذ والتهديدات!",
      },
      retry_correct: {
        en: "YESSS!! You spotted it! Absolute cinema on the chessboard!",
        fr: "OUIII !! Vous l'avez vu ! Du pur cinéma sur l'échiquier !",
        ar: "نعممم!! التقطتها فوراً! سينما خالصة على رقعة الشطرنج!",
      },
      opening_intro: {
        en: "Develop your pieces, control the center, and keep that king safe before fireworks!",
        fr: "Développez vos pièces, contrôlez le centre et mettez ce roi à l'abri !",
        ar: "انشر قطعك، سيطر على الوسط، وأمّن ملكك قبل بدء الألعاب النارية!",
      },
      show_checkmate: {
        en: "WAIT A SECOND — there is literally a forced checkmate on this board!!",
        fr: "ATTENDEZ — il y a littéralement un échec et mat forcé sur cet échiquier !!",
        ar: "انتظر ثانية — يوجد حرفياً كش مات إجباري على هذه الرقعة!!",
      },
      show_fork: {
        en: "Look at the family fork geometry — two free targets, zero mercy!",
        fr: "Regardez cette fourchette royale — deux cibles gratuites !",
        ar: "شاهد هذه الشوكة الرائعة — هدفان مكشوفان بلا رحمة!",
      },
      show_lost_piece: {
        en: "Stop leaving hanging pieces! Count attackers vs defenders every single move.",
        fr: "Arrêtez de laisser des pièces en prise ! Comptez attaquants et défenseurs.",
        ar: "توقّف عن ترك القطع معلّقة! عُدّ المهاجمين والمدافعين في كل نقلة.",
      },
      show_best_line: {
        en: "Watch this movie play out—every single move hits like a sledgehammer!",
        fr: "Regardez ce scénario : chaque coup frappe comme un marteau !",
        ar: "شاهد هذا الفيلم وهو يدور — كل نقلة هنا تضرب بقوة المطرقة!",
      },
      checkmate_won: {
        en: "CHECKMATE!! Drop the mic, roll the credits, what a game!",
        fr: "ÉCHEC ET MAT !! Générique de fin, quelle partie incroyable !",
        ar: "كش مات!! أغلقوا الستارة، يا لها من مباراة لا تُنسى!",
      },
      checkmate_lost: {
        en: "Ooh, brutal checkmate—still, every legend gets mated before leveling up!",
        fr: "Mat brutal — mais toutes les légendes passent par là avant de progresser !",
        ar: "كش مات قاسية — لا تقلق، كل بطل يتلقى المات قبل أن يقفز مستواه!",
      },
      win: {
        en: "VICTORY!! Grab some popcorn and let's relive your greatest moments!",
        fr: "VICTOIRE !! Sortez le pop-corn et revivons vos meilleurs coups !",
        ar: "انتصار!! أحضر الفشار ولنستمتع بأجمل لحظاتك في المباراة!",
      },
      loss: {
        en: "Hey, losses are pure content! Let's laugh at the turning point and come back stronger.",
        fr: "Les défaites sont une mine d'or ! Analysons le tournant et revenons plus forts.",
        ar: "لا بأس، الخسارة محتوى تعليمي رائع! لنكتشف نقطة التحوّل ونعود أقوى.",
      },
      draw: {
        en: "A dramatic draw! Let's see who missed the wild winning shot.",
        fr: "Nulle pleine de suspense ! Voyons qui a raté le coup gagnant.",
        ar: "تعادل درامي! لنرَ مَن فوّت الضربة القاضية المجنونة.",
      },
      waiting_analysis: {
        en: "Firing up the engine — let's see if you're a genius or going on Guess the Elo...",
        fr: "Moteur lancé — génie tactique ou épisode de Devine l'Elo ? On va voir...",
        ar: "أُشغّل المحرك الآن — لنرَ إن كنت عبقرياً أم بطل الحلقة القادمة...",
      },
      idle_welcome: {
        en: "Welcome back! Ready to turn this game into a highlight reel?",
        fr: "Bon retour ! Prêt à transformer cette partie en best-of ?",
        ar: "أهلاً بك! جاهز لنحوّل هذه المباراة إلى عرض شطرنجي ممتع؟",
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
  COACH_PERSONAS.hikaru_nakamura,
  COACH_PERSONAS.levy_rozman,
  COACH_PERSONAS.mirqab_master,
];

export function sanitizeCoachId(value: unknown): CoachPersonaId {
  if (
    value === "ahmad_alkhatib" ||
    value === "magnus_carlsen" ||
    value === "hikaru_nakamura" ||
    value === "levy_rozman" ||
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
