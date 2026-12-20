import type { AppLanguage, MoveClassification } from "./chess";

export type CoachPersonaId = "ahmad_alkhatib" | "mirqab_master";

export const DEFAULT_COACH_ID: CoachPersonaId = "ahmad_alkhatib";

export interface CoachPersonaMeta {
  id: CoachPersonaId;
  hasAvatarPack: boolean;
  accentColor: string;
  titleBadge: string;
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
    accentColor: "#26C2A3",
    titleBadge: "GM",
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
      en: "Jordan / Arab GM",
      fr: "Jordanie / GM arabe",
      ar: "الأردن / أستاذ كبير",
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
  mirqab_master: {
    id: "mirqab_master",
    hasAvatarPack: false,
    accentColor: "#81B64C",
    titleBadge: "AI",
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
  COACH_PERSONAS.mirqab_master,
];

export function sanitizeCoachId(value: unknown): CoachPersonaId {
  if (value === "ahmad_alkhatib" || value === "mirqab_master") {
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
