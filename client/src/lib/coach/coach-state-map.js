// Chess Coach State Selector v2.0 — ES Module (browser, Vite, React, Next.js).
// Usage:
//   import { getCoachPresentation, preloadCoachAssets, CLASSIFICATION_META } from './coach-state-map.js';

export const CLASSIFICATION_META = {
  brilliant:  { ar: 'نقلة عبقرية',   symbol: '!!', color: '#26c2a3', tone: 'positive', state: 'celebrate' },
  great:      { ar: 'نقلة رائعة',    symbol: '!',  color: '#5b8bb4', tone: 'positive', state: 'proud' },
  tricky:     { ar: 'نقلة خادعة',    symbol: '!?', color: '#8b5cf6', tone: 'mixed',    state: 'skeptical' },
  best:       { ar: 'أفضل نقلة',     symbol: '★',  color: '#81b64c', tone: 'positive', state: 'warm_smile' },
  excellent:  { ar: 'ممتازة',        symbol: '👍', color: '#81b64c', tone: 'positive', state: 'happy' },
  good:       { ar: 'جيدة',          symbol: '✓',  color: '#96af8b', tone: 'positive', state: 'smile' },
  book:       { ar: 'نقلة افتتاحية', symbol: '📖', color: '#a88865', tone: 'neutral',  state: 'calm' },
  inaccuracy: { ar: 'غير دقيقة',     symbol: '?!', color: '#f7c631', tone: 'warning',  state: 'confused' },
  mistake:    { ar: 'خطأ',           symbol: '?',  color: '#ffa459', tone: 'negative', state: 'concerned' },
  miss:       { ar: 'فرصة ضائعة',    symbol: '✕',  color: '#ff7769', tone: 'negative', state: 'facepalm' },
  blunder:    { ar: 'خطأ فادح',      symbol: '??', color: '#ca3431', tone: 'negative', state: 'shocked' }
};

export const CLASSIFICATION_TO_STATE = Object.fromEntries(
  Object.entries(CLASSIFICATION_META).map(([k, v]) => [k, v.state])
);

export const EVENT_TO_STATE = {
  // Priority 1: Game End
  checkmate_won: 'celebrate',
  checkmate_lost: 'sad',
  win: 'celebrate',
  loss: 'sad',
  draw: 'calm',
  game_complete: 'warm_smile',
  // Priority 2: User Interaction
  retry_correct: 'happy',
  retry_incorrect: 'disappointed',
  retry_prompt: 'encouraging',
  hint_requested: 'thinking',
  // Priority 3: Tactical / Teaching Events
  opening_intro: 'explaining',
  course_deviation: 'pointing',
  threat_detected: 'concerned',
  opponent_plan: 'thinking',
  show_best_line: 'pointing',
  show_fork: 'open_explanation',
  show_lost_piece: 'concerned',
  show_checkmate: 'surprised',
  puzzle_goal: 'explaining',
  puzzle_mistake: 'facepalm',
  check: 'concerned',
  // Priority 5: Engine / Status
  waiting_analysis: 'deep_thinking',
  analysis_complete: 'acknowledge'
};

export const EVENT_PRIORITY = {
  checkmate_won: 1, checkmate_lost: 1, win: 1, loss: 1, draw: 1, game_complete: 1,
  retry_correct: 2, retry_incorrect: 2, retry_prompt: 2, hint_requested: 2,
  opening_intro: 3, course_deviation: 3, threat_detected: 3, opponent_plan: 3,
  show_best_line: 3, show_fork: 3, show_lost_piece: 3, show_checkmate: 3,
  puzzle_goal: 3, puzzle_mistake: 3, check: 3,
  waiting_analysis: 5, analysis_complete: 5
};

export const STATE_LABELS_AR = {
  idle: 'محايد / انتظار',
  idle_calm: 'هادئ / استرخاء',
  listening: 'ينصت بتركيز',
  blink: 'يرمش',
  look_right: 'ينظر يميناً',
  look_left: 'ينظر يساراً',
  thinking: 'يفكر',
  deep_thinking: 'تفكير عميق',
  talking: 'يتحدث',
  explaining: 'يشرح بفكرة واحدة',
  pointing: 'يشير للأعلى',
  open_explanation: 'شرح باليدين',
  encouraging: 'يشجع اللاعب',
  smile: 'ابتسامة خفيفة',
  soft_smile: 'ابتسامة هادئة',
  warm_smile: 'ابتسامة واثقة',
  acknowledge: 'إقرار إيجابي',
  happy: 'سعيد',
  laugh: 'يضحك',
  wink: 'غمزة ودية',
  skeptical: 'متشكك / نقلة خادعة',
  confused: 'محتار / غير دقيق',
  concerned: 'قلق',
  surprised: 'متفاجئ',
  shocked: 'مصدوم (بلندر)',
  sad: 'حزين',
  disappointed: 'خيبة أمل / حازم',
  stern: 'حازم',
  frustrated: 'محبط',
  angry: 'غاضب / تنبيه شديد',
  facepalm: 'تحسّر (فرصة ضائعة)',
  proud: 'فخور (نقلة رائعة)',
  celebrate: 'يحتفل (عبقرية / فوز)',
  calm: 'هادئ / افتتاح'
};

export const IMAGE = {
  idle: 'animations/posters/idle_calm.png',
  idle_calm: 'animations/posters/idle_calm.png',
  listening: 'animations/posters/idle_calm.png',
  blink: 'animations/posters/idle_blink.png',
  look_right: 'animations/posters/idle_calm.png',
  look_left: 'animations/posters/idle_calm.png',
  calm: 'animations/posters/idle_calm.png',
  thinking: 'animations/posters/thinking.png',
  deep_thinking: 'animations/posters/thinking.png',
  talking: 'animations/posters/talking.png',
  explaining: 'animations/posters/talking.png',
  pointing: 'animations/posters/talking.png',
  open_explanation: 'animations/posters/talking.png',
  encouraging: 'animations/posters/happy.png',
  smile: 'animations/posters/happy.png',
  soft_smile: 'animations/posters/idle_calm.png',
  warm_smile: 'animations/posters/happy.png',
  acknowledge: 'animations/posters/happy.png',
  happy: 'animations/posters/happy.png',
  laugh: 'animations/posters/happy.png',
  wink: 'animations/posters/happy.png',
  skeptical: 'animations/posters/skeptical.png',
  confused: 'animations/posters/skeptical.png',
  concerned: 'animations/posters/concerned.png',
  surprised: 'animations/posters/shocked.png',
  shocked: 'animations/posters/shocked.png',
  sad: 'animations/posters/sad.png',
  disappointed: 'animations/posters/concerned.png',
  stern: 'animations/posters/concerned.png',
  frustrated: 'animations/posters/concerned.png',
  angry: 'animations/posters/concerned.png',
  facepalm: 'animations/posters/facepalm.png',
  proud: 'animations/posters/proud.png',
  celebrate: 'animations/posters/celebrate.png'
};

export const ANIMATION = {
  idle: 'animations/idle_calm.webp',
  idle_calm: 'animations/idle_calm.webp',
  listening: 'animations/idle_calm.webp',
  blink: 'animations/idle_blink.webp',
  look_right: 'animations/idle_calm.webp',
  look_left: 'animations/idle_calm.webp',
  calm: 'animations/idle_calm.webp',
  thinking: 'animations/thinking.webp',
  deep_thinking: 'animations/thinking.webp',
  talking: 'animations/talking.webp',
  explaining: 'animations/talking.webp',
  pointing: 'animations/talking.webp',
  open_explanation: 'animations/talking.webp',
  encouraging: 'animations/happy.webp',
  smile: 'animations/happy.webp',
  soft_smile: 'animations/idle_calm.webp',
  warm_smile: 'animations/happy.webp',
  acknowledge: 'animations/happy.webp',
  happy: 'animations/happy.webp',
  laugh: 'animations/happy.webp',
  wink: 'animations/happy.webp',
  skeptical: 'animations/skeptical.webp',
  confused: 'animations/skeptical.webp',
  concerned: 'animations/concerned.webp',
  surprised: 'animations/shocked.webp',
  shocked: 'animations/shocked.webp',
  sad: 'animations/sad.webp',
  disappointed: 'animations/concerned.webp',
  stern: 'animations/concerned.webp',
  frustrated: 'animations/concerned.webp',
  angry: 'animations/concerned.webp',
  facepalm: 'animations/facepalm.webp',
  proud: 'animations/proud.webp',
  celebrate: 'animations/celebrate.webp'
};

/**
 * Multi-coach registry template — add new coaches using the exact same state keys.
 */
export const COACH_REGISTRY = {
  ahmad_alkhatib: {
    id: 'ahmad_alkhatib',
    name: 'أحمد الخطيب',
    title: 'GM',
    countryCode: 'JO',
    stylePrompt:
      'أنت مدرب شطرنج عربي ودود ومتحمس، تستخدم أسلوب السؤال والجواب لتحفيز اللاعب. ركّز على الفكرة في وسط الدور والنهايات في جملتين واضحتين.',
    basePath: '/coach',
    images: IMAGE,
    animations: ANIMATION
  },
  magnus_carlsen: {
    id: 'magnus_carlsen',
    name: 'ماغنس كارلسن',
    title: 'GM',
    countryCode: 'NO',
    stylePrompt:
      'أنت الأستاذ الدولي الكبير وبطل العالم ماغنس كارلسن. تحدث بهدوء ووضوح وواقعية، وركّز على تنسيق القطع، النهايات، واستغلال أدق أخطاء الخصم في جملتين مركزتين.',
    basePath: '/coach/magnus',
    images: IMAGE,
    animations: ANIMATION
  },
  hikaru_nakamura: {
    id: 'hikaru_nakamura',
    name: 'هيكارو ناكامورا',
    title: 'GM',
    countryCode: 'US',
    stylePrompt:
      'أنت المدرب الشطرنجي هيكارو ناكامورا: سريع البديهة، متحمس، عملي جداً، تعشق التكتيكات والحساب السريع واستراتيجيات الضغط في الخاطف والسريع. تحدّث بالعربية بأسلوب حيوي ومباشر وودود مع لمسة مرحة خفيفة (مثلاً: "خذ، خذ، خذ!" أو "بكل بساطة!") واشرح الفكرة في جملتين إلى ثلاث.',
    basePath: '/coach/hikaru',
    images: IMAGE,
    animations: ANIMATION
  },
  levy_rozman: {
    id: 'levy_rozman',
    name: 'ليفي روزمان',
    title: 'IM',
    countryCode: 'US',
    stylePrompt:
      'أنت المدرب والمعلّق الشطرنجي الشهير ليفي روزمان (GothamChess): طاقتك عالية، كوميدي وذكي، تشرح الأخطاء بأسلوب درامي وممتع دون أن تجعل اللاعب يشعر بالإحباط، وتعشق التضحيات خصوصاً تضحية الرخ ("ضحّى بالرخ!!"). تحدّث بالعربية السلسة في جملتين إلى ثلاث بروح مرحة وتعليمية واضحة.',
    basePath: '/coach/levy',
    images: IMAGE,
    animations: ANIMATION
  }
};

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[ -]+/g, '_');
}

function joinPath(basePath, relPath) {
  if (!relPath) return null;
  const cleanBase = String(basePath || '').replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}/${relPath}` : relPath;
}

function resolveCoachBasePath(coach, explicitBasePath) {
  if (coach && coach.basePath && coach.basePath !== '.' && (!explicitBasePath || explicitBasePath === '/coach')) {
    return coach.basePath;
  }
  return explicitBasePath || (coach && coach.basePath !== '.' ? coach.basePath : '');
}

/**
 * Resolves the coach's visual state following strict priority:
 * 1. Game End event  2. User Interaction event  3. Tactical/Teaching event
 * 4. Move Classification  5. Thinking/Speaking fallback  6. Idle
 */
export function getCoachPresentation({
  classification,
  event,
  speaking = false,
  isThinking = false,
  coachId = 'ahmad_alkhatib',
  basePath = ''
} = {}) {
  const coach = COACH_REGISTRY[coachId] || COACH_REGISTRY.ahmad_alkhatib;
  const cls = normalizeKey(classification);
  const evt = normalizeKey(event);
  const evtPrio = EVENT_PRIORITY[evt] || 99;

  let state = 'idle';
  if (evt && EVENT_TO_STATE[evt] && evtPrio <= 3) {
    state = EVENT_TO_STATE[evt];
  } else if (cls && CLASSIFICATION_TO_STATE[cls]) {
    state = CLASSIFICATION_TO_STATE[cls];
  } else if (evt && EVENT_TO_STATE[evt]) {
    state = EVENT_TO_STATE[evt];
  } else if (isThinking) {
    state = 'thinking';
  } else if (speaking) {
    state = 'talking';
  }

  const imagesMap = coach.images || IMAGE;
  const animsMap = coach.animations || ANIMATION;
  const resolvedBase = resolveCoachBasePath(coach, basePath);

  const imageRel = imagesMap[state] || imagesMap.idle;
  const animRel = animsMap[state] || null;
  const talkAnimRel = speaking ? animsMap.talking || null : null;

  return {
    coachId: coach.id,
    state,
    labelAr: STATE_LABELS_AR[state] || state,
    classificationMeta: CLASSIFICATION_META[cls] || null,
    image: joinPath(resolvedBase, imageRel),
    animation: joinPath(resolvedBase, animRel),
    talkingOverlay: joinPath(resolvedBase, talkAnimRel),
    isSpeaking: Boolean(speaking)
  };
}

const preloadedImageCache = new Map();

/**
 * Preloads frames and animated WebPs into memory with decode() so switching
 * expressions during fast review is instantaneous (0ms network/decode stall).
 */
export function preloadCoachAssets({ basePath = '', includeGifs = true, coachId = 'ahmad_alkhatib' } = {}) {
  if (typeof window === 'undefined') return Promise.resolve([]);
  const coach = COACH_REGISTRY[coachId] || COACH_REGISTRY.ahmad_alkhatib;
  const resolvedBase = resolveCoachBasePath(coach, basePath);
  const urls = new Set(Object.values(coach.images || IMAGE));
  if (includeGifs) {
    Object.values(coach.animations || ANIMATION).forEach((u) => urls.add(u));
  }
  const tasks = [...urls].map((rel) => {
    const src = joinPath(resolvedBase, rel);
    if (!src) return Promise.resolve({ src: '', ok: false });
    if (preloadedImageCache.has(src)) {
      return Promise.resolve({ src, ok: true });
    }
    return new Promise((resolve) => {
      const img = new window.Image();
      img.decoding = 'async';
      const finalize = (ok) => {
        if (ok) {
          preloadedImageCache.set(src, img);
        }
        resolve({ src, ok });
      };
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(() => finalize(true), () => finalize(true));
        } else {
          finalize(true);
        }
      };
      img.onerror = () => finalize(false);
      img.src = src;
    });
  });
  return Promise.all(tasks);
}
