import { Chess } from "chess.js";
import type {
  CoachMistakePatternKey,
  CoachPlayerProfile,
  DailyPuzzleStatus,
  PuzzleActivityState,
  PuzzleApiResponse,
  PuzzleBatchRequest,
  PuzzleBatchResponse,
  PuzzleDifficulty,
  UnifiedPuzzle,
} from "@shared/chess";
import { SEED_PUZZLES } from "@/data/seedPuzzles";
import type { LocalizedCopy } from "./openingCourses";
import {
  getCachedExtraSeedPuzzles,
  getCachedShardPuzzles,
  mergePuzzlePools,
  mergeSeenPuzzleIds,
  sanitizeSeenPuzzleIds,
} from "./puzzleDeck";

export {
  ALL_PUZZLE_SHARDS,
  MAX_SEEN_PUZZLE_IDS,
  SEEN_PUZZLES_STORAGE_KEY,
  THEME_DECK_STORAGE_KEY,
  drawNextFromThemeDeck,
  getCachedExtraSeedPuzzles,
  getCachedShardPuzzles,
  getShardForTheme,
  loadAllPuzzleShards,
  loadExtraSeedPuzzles,
  loadLocalSeenPuzzleIds,
  loadLocalThemeDecks,
  loadPuzzleShard,
  mergePuzzlePools,
  mergeSeenPuzzleIds,
  sanitizeSeenPuzzleIds,
  saveLocalSeenPuzzleIds,
  saveLocalThemeDecks,
  shuffleArray,
} from "./puzzleDeck";
export type { DrawFromDeckResult, PuzzleShardName, ThemeDeckMap } from "./puzzleDeck";

export type UnifiedPuzzleThemeId =
  | "fork"
  | "pin"
  | "skewer"
  | "discoveredAttack"
  | "doubleCheck"
  | "deflection"
  | "attraction"
  | "clearance"
  | "sacrifice"
  | "removingDefender"
  | "intermezzo"
  | "zugzwang"
  | "quietMove"
  | "defensiveMove"
  | "trappedPiece"
  | "exposedKing"
  | "attackingF2F7"
  | "smotheredMate"
  | "backRankMate"
  | "advantage"
  | "passedPawn"
  | "bishopEndgame"
  | "rookEndgame"
  | "mateIn1"
  | "mateIn2"
  | "mateIn3";

export interface UnifiedPuzzleThemeMeta {
  id: UnifiedPuzzleThemeId;
  lichessAngle: string;
  title: LocalizedCopy;
  subtitle: LocalizedCopy;
  coachPatternTags: CoachMistakePatternKey[];
}

export const PUZZLE_THEME_CATALOG: readonly UnifiedPuzzleThemeMeta[] = [
  {
    id: "doubleCheck",
    lichessAngle: "doubleCheck",
    title: { en: "Double Check", fr: "Échec double", ar: "كش مزدوج" },
    subtitle: {
      en: "Two pieces check the king at once",
      fr: "Deux pièces donnent échec ensemble",
      ar: "قطعتان تكشّان الملك معًا",
    },
    coachPatternTags: ["king_safety", "tactical_oversight"],
  },
  {
    id: "fork",
    lichessAngle: "fork",
    title: { en: "Fork", fr: "Fourchette", ar: "شوكة" },
    subtitle: {
      en: "Attack two targets with one piece",
      fr: "Attaquez deux cibles d'un seul coup",
      ar: "هاجم هدفين بقطعة واحدة",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
  },
  {
    id: "pin",
    lichessAngle: "pin",
    title: { en: "Pin", fr: "Clouage", ar: "تثبيت" },
    subtitle: {
      en: "Freeze a piece against a bigger target",
      fr: "Immobilisez une pièce devant une cible",
      ar: "قيّد قطعة أمام هدف أثمن",
    },
    coachPatternTags: ["tactical_oversight", "opening_collapse"],
  },
  {
    id: "skewer",
    lichessAngle: "skewer",
    title: { en: "Skewer", fr: "Enfilade", ar: "سيخ" },
    subtitle: {
      en: "Force the front piece away to win behind",
      fr: "Forcez la première pièce à bouger",
      ar: "أجبر القطعة الأمامية على الفرار",
    },
    coachPatternTags: ["tactical_oversight", "endgame_conversion"],
  },
  {
    id: "discoveredAttack",
    lichessAngle: "discoveredAttack",
    title: {
      en: "Discovered Attack",
      fr: "Attaque à la découverte",
      ar: "هجوم مكتشف",
    },
    subtitle: {
      en: "Unleash a hidden attacker behind a moving piece",
      fr: "Libérez une attaque cachée derrière une pièce",
      ar: "اكشف هجومًا مختبئًا بتحريك قطعة أمامية",
    },
    coachPatternTags: ["tactical_oversight", "king_safety"],
  },
  {
    id: "deflection",
    lichessAngle: "deflection",
    title: { en: "Deflection", fr: "Déviation", ar: "تشتيت" },
    subtitle: {
      en: "Lure an overloaded defender away",
      fr: "Éloignez un défenseur surchargé",
      ar: "اسحب المدافع عن واجبه الحاسم",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
  },
  {
    id: "attraction",
    lichessAngle: "attraction",
    title: { en: "Attraction", fr: "Attraction", ar: "استدراج" },
    subtitle: {
      en: "Pull the king or queen onto a fatal square",
      fr: "Attirez le roi ou la dame sur une case fatale",
      ar: "استدرج الملك أو الوزير إلى مربع قاتل",
    },
    coachPatternTags: ["king_safety", "tactical_oversight"],
  },
  {
    id: "clearance",
    lichessAngle: "clearance",
    title: { en: "Clearance", fr: "Dégagement", ar: "إخلاء" },
    subtitle: {
      en: "Vacate a crucial square or diagonal",
      fr: "Libérez une case ou une ligne clé",
      ar: "افتح مربعًا أو وترًا للضربة القاضية",
    },
    coachPatternTags: ["tactical_oversight", "king_safety"],
  },
  {
    id: "sacrifice",
    lichessAngle: "sacrifice",
    title: { en: "Sacrifice", fr: "Sacrifice", ar: "تضحية" },
    subtitle: {
      en: "Give material for a decisive attack",
      fr: "Offrez du matériel pour l'attaque",
      ar: "ضحِّ بمادة لفتح طريق الفوز",
    },
    coachPatternTags: ["king_safety", "opening_collapse"],
  },
  {
    id: "removingDefender",
    lichessAngle: "hangingPiece",
    title: {
      en: "Removing the Defender",
      fr: "Élimination du défenseur",
      ar: "أسر المدافع",
    },
    subtitle: {
      en: "Eliminate the piece guarding a key target",
      fr: "Capturez le protecteur d'une pièce",
      ar: "تخلّص من القطعة التي تحمي الهدف",
    },
    coachPatternTags: ["hanging_pieces", "tactical_oversight"],
  },
  {
    id: "passedPawn",
    lichessAngle: "advancedPawn",
    title: { en: "Passed Pawn", fr: "Pion passé", ar: "بيدق متقدم" },
    subtitle: {
      en: "Push runners toward promotion",
      fr: "Faites courir le pion jusqu'à dame",
      ar: "ادفع البيدق السالك نحو الترقية",
    },
    coachPatternTags: ["endgame_conversion"],
  },
  {
    id: "bishopEndgame",
    lichessAngle: "bishopEndgame",
    title: { en: "Bishop Endgame", fr: "Finale de fous", ar: "نهاية فيل" },
    subtitle: {
      en: "Outplay your rival on diagonals",
      fr: "Dominez les diagonales décisives",
      ar: "حسم النهاية بذكاء الأوتار",
    },
    coachPatternTags: ["endgame_conversion"],
  },
  {
    id: "rookEndgame",
    lichessAngle: "rookEndgame",
    title: { en: "Rook Endgame", fr: "Finale de tours", ar: "نهاية رخ" },
    subtitle: {
      en: "Convert with active rook placement",
      fr: "Convertissez grâce à la tour active",
      ar: "حوّل النهاية بنشاط الرخ",
    },
    coachPatternTags: ["endgame_conversion", "time_trouble"],
  },
  {
    id: "mateIn1",
    lichessAngle: "mateIn1",
    title: { en: "Mate in 1", fr: "Mat en 1", ar: "مات في 1" },
    subtitle: {
      en: "Find the instant checkmating blow",
      fr: "Trouvez le coup de mat immédiat",
      ar: "اعثر على نقلة الكش مات الفوري",
    },
    coachPatternTags: ["king_safety", "time_trouble"],
  },
  {
    id: "mateIn2",
    lichessAngle: "mateIn2",
    title: { en: "Mate in 2", fr: "Mat en 2", ar: "مات في 2" },
    subtitle: {
      en: "Force checkmate in two crisp moves",
      fr: "Forcez le mat en deux coups précis",
      ar: "افرض الكش مات في نقلتين حاسمتين",
    },
    coachPatternTags: ["king_safety", "opening_collapse"],
  },
  {
    id: "mateIn3",
    lichessAngle: "mateIn3",
    title: { en: "Mate in 3", fr: "Mat en 3", ar: "مات في 3" },
    subtitle: {
      en: "Calculate a decisive three-move mating net",
      fr: "Calculez un réseau de mat en trois coups",
      ar: "احسب شبكة كش مات في ثلاث نقلات",
    },
    coachPatternTags: ["king_safety", "tactical_oversight"],
  },
  {
    id: "intermezzo",
    lichessAngle: "intermezzo",
    title: { en: "Intermezzo", fr: "Coup intermédiaire", ar: "نقلة بينية" },
    subtitle: {
      en: "Insert a forcing threat before recapturing",
      fr: "Intercalez une menace avant de reprendre",
      ar: "أدخل تهديدًا إجباريًا قبل إعادة الأخذ",
    },
    coachPatternTags: ["tactical_oversight", "hanging_pieces"],
  },
  {
    id: "zugzwang",
    lichessAngle: "zugzwang",
    title: { en: "Zugzwang", fr: "Zugzwang", ar: "تزوغزفانغ" },
    subtitle: {
      en: "Force the opponent into a fatal move",
      fr: "Forcer l'adversaire à jouer un coup perdant",
      ar: "أجبر الخصم على نقلة تضر بوضعه",
    },
    coachPatternTags: ["endgame_conversion"],
  },
  {
    id: "quietMove",
    lichessAngle: "quietMove",
    title: { en: "Quiet Move", fr: "Coup silencieux", ar: "نقلة هادئة" },
    subtitle: {
      en: "Create an unstoppable non-forcing threat",
      fr: "Créez une menace imparable sans échec",
      ar: "اصنع تهديدًا قاتلًا بهدوء ودون كش",
    },
    coachPatternTags: ["tactical_oversight", "endgame_conversion"],
  },
  {
    id: "defensiveMove",
    lichessAngle: "defensiveMove",
    title: { en: "Defensive Move", fr: "Coup défensif", ar: "دفاع دقيق" },
    subtitle: {
      en: "Find the only resource that holds the position",
      fr: "Trouvez l'unique ressource qui sauve",
      ar: "اعثر على النقلة الوحيدة التي تنقذ الموقف",
    },
    coachPatternTags: ["king_safety", "time_trouble"],
  },
  {
    id: "trappedPiece",
    lichessAngle: "trappedPiece",
    title: { en: "Trapped Piece", fr: "Pièce enfermée", ar: "قطعة محاصرة" },
    subtitle: {
      en: "Cut off every escape square and win the piece",
      fr: "Coupez toutes les cases de fuite",
      ar: "أغلق كل مخارج القطعة واكسبها",
    },
    coachPatternTags: ["tactical_oversight", "hanging_pieces"],
  },
  {
    id: "exposedKing",
    lichessAngle: "exposedKing",
    title: { en: "Exposed King", fr: "Roi exposé", ar: "ملك مكشوف" },
    subtitle: {
      en: "Hunt down an unshielded king in the open",
      fr: "Traquez un roi sans protection",
      ar: "طارد ملكًا مكشوفًا بلا غطاء من البيادق",
    },
    coachPatternTags: ["king_safety", "opening_collapse"],
  },
  {
    id: "attackingF2F7",
    lichessAngle: "attackingF2F7",
    title: {
      en: "Attacking f2/f7",
      fr: "Attaque sur f2/f7",
      ar: "الهجوم على f2/f7",
    },
    subtitle: {
      en: "Strike the weakest square by the king",
      fr: "Frappez la case la plus faible du roi",
      ar: "اضرب أضعف مربع بجوار الملك في الافتتاح",
    },
    coachPatternTags: ["opening_collapse", "king_safety"],
  },
  {
    id: "smotheredMate",
    lichessAngle: "smotheredMate",
    title: { en: "Smothered Mate", fr: "Mat à l'étouffée", ar: "مات الخنق" },
    subtitle: {
      en: "Deliver knight mate against a boxed-in king",
      fr: "Mattez au cavalier un roi enfermé",
      ar: "كش مات بالحصان ضد ملك محصور بقطعه",
    },
    coachPatternTags: ["king_safety", "tactical_oversight"],
  },
  {
    id: "backRankMate",
    lichessAngle: "backRankMate",
    title: {
      en: "Back Rank Mate",
      fr: "Mat du couloir",
      ar: "مات الصف الأخير",
    },
    subtitle: {
      en: "Exploit a king trapped behind its pawns",
      fr: "Punissez un roi bloqué par ses pions",
      ar: "استغل انحصار الملك خلف بيادقه",
    },
    coachPatternTags: ["king_safety", "time_trouble"],
  },
  {
    id: "advantage",
    lichessAngle: "advantage",
    title: { en: "Convert Advantage", fr: "Convertir l'avantage", ar: "تحويل الأفضلية" },
    subtitle: {
      en: "Turn a tactical edge into a winning position",
      fr: "Transformez l'avantage en gain concret",
      ar: "حوّل التفوق إلى فوز حاسم ومضمون",
    },
    coachPatternTags: ["endgame_conversion", "tactical_oversight"],
  },
];

export interface OpeningFilterOption {
  tag: string;
  ecoPrefix: string;
  label: LocalizedCopy;
}

export const OPENING_FILTER_CATALOG: readonly OpeningFilterOption[] = [
  {
    tag: "Kings_Gambit",
    ecoPrefix: "C3",
    label: { en: "King's Gambit", fr: "Gambit du roi", ar: "مناورة الملك" },
  },
  {
    tag: "Sicilian_Defense",
    ecoPrefix: "B2",
    label: { en: "Sicilian Defense", fr: "Défense sicilienne", ar: "الدفاع الصقلي" },
  },
  {
    tag: "Italian_Game",
    ecoPrefix: "C5",
    label: { en: "Italian Game", fr: "Partie italienne", ar: "الافتتاح الإيطالي" },
  },
  {
    tag: "Queens_Gambit",
    ecoPrefix: "D0",
    label: { en: "Queen's Gambit", fr: "Gambit dame", ar: "مناورة الملكة" },
  },
  {
    tag: "Caro_Kann_Defense",
    ecoPrefix: "B1",
    label: { en: "Caro-Kann", fr: "Caro-Kann", ar: "كارو-كان" },
  },
  {
    tag: "French_Defense",
    ecoPrefix: "C0",
    label: { en: "French Defense", fr: "Défense française", ar: "الدفاع الفرنسي" },
  },
  {
    tag: "London_System",
    ecoPrefix: "D02",
    label: { en: "London System", fr: "Système de Londres", ar: "نظام لندن" },
  },
  {
    tag: "Ruy_Lopez",
    ecoPrefix: "C6",
    label: { en: "Ruy Lopez", fr: "Partie espagnole", ar: "الإسباني (روي لوبيز)" },
  },
  {
    tag: "Three_Knights",
    ecoPrefix: "C46",
    label: { en: "Three Knights", fr: "Trois cavaliers", ar: "الأحصنة الثلاثة" },
  },
  {
    tag: "Scotch_Game",
    ecoPrefix: "C45",
    label: { en: "Scotch Game", fr: "Partie écossaise", ar: "الإسكتلندي" },
  },
  {
    tag: "Philidor_Defense",
    ecoPrefix: "C41",
    label: { en: "Philidor Defense", fr: "Défense Philidor", ar: "دفاع فيليدور" },
  },
];

export const PUZZLE_ACTIVITY_STORAGE_KEY = "mirqab_puzzle_activity_v2";
const DAILY_PUZZLE_CACHE_PREFIX = "mirqab_daily_puzzle_cache_";

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getDifficultyFromRating(rating: number): PuzzleDifficulty {
  if (rating < 1250) return "easier";
  if (rating > 1650) return "harder";
  return "normal";
}

export function getRecommendedUnifiedThemes(
  coachProfile: CoachPlayerProfile | null | undefined
): Set<UnifiedPuzzleThemeId> {
  const recommended = new Set<UnifiedPuzzleThemeId>();
  if (!coachProfile || !Array.isArray(coachProfile.topMistakePatterns)) {
    return recommended;
  }
  const topKeys = new Set(
    coachProfile.topMistakePatterns.slice(0, 3).map((p) => p.patternKey)
  );
  for (const theme of PUZZLE_THEME_CATALOG) {
    if (theme.coachPatternTags.some((tag) => topKeys.has(tag))) {
      recommended.add(theme.id);
    }
  }
  return recommended;
}

export function getRecommendedOpeningTagsFromProfile(
  coachProfile: CoachPlayerProfile | null | undefined
): Set<string> {
  const tags = new Set<string>();
  if (!coachProfile || !Array.isArray(coachProfile.weakestOpenings)) {
    return tags;
  }
  for (const op of coachProfile.weakestOpenings.slice(0, 4)) {
    const nameLower = `${op.openingName} ${op.eco}`.toLowerCase();
    if (nameLower.includes("sicilian")) tags.add("Sicilian_Defense");
    if (nameLower.includes("italian") || nameLower.includes("giuoco")) {
      tags.add("Italian_Game");
    }
    if (nameLower.includes("king's gambit") || nameLower.includes("kings gambit")) {
      tags.add("Kings_Gambit");
    }
    if (nameLower.includes("queen's gambit") || nameLower.includes("queens gambit")) {
      tags.add("Queens_Gambit");
    }
    if (nameLower.includes("caro-kann") || nameLower.includes("caro kann")) {
      tags.add("Caro_Kann_Defense");
    }
    if (nameLower.includes("french")) tags.add("French_Defense");
    if (nameLower.includes("london")) tags.add("London_System");
    if (nameLower.includes("ruy lopez") || nameLower.includes("spanish")) {
      tags.add("Ruy_Lopez");
    }
    if (nameLower.includes("three knights") || nameLower.includes("four knights")) {
      tags.add("Three_Knights");
    }
    if (nameLower.includes("scotch")) tags.add("Scotch_Game");
    if (nameLower.includes("philidor")) tags.add("Philidor_Defense");
  }
  return tags;
}

export interface PuzzleSetupResult {
  startFen: string;
  setupMove: { from: string; to: string; san: string } | null;
  playerColor: "w" | "b";
  solutionMoves: string[];
}

/**
 * Applies `moves[0]` (opponent's setup move) onto `puzzle.fen`.
 * Handles the empty-string sentinel (`""`) used by Chess.com daily/random payloads
 * where `puzzle.fen` is already on the player's turn.
 */
export function applyPuzzleSetupMove(puzzle: UnifiedPuzzle): PuzzleSetupResult {
  const first = puzzle.moves[0] ?? "";
  if (first === "") {
    const chess = new Chess(puzzle.fen);
    return {
      startFen: chess.fen(),
      setupMove: null,
      playerColor: chess.turn(),
      solutionMoves: puzzle.moves.slice(1).filter(Boolean),
    };
  }

  const chess = new Chess(puzzle.fen);
  const mv = chess.move({
    from: first.slice(0, 2).toLowerCase(),
    to: first.slice(2, 4).toLowerCase(),
    promotion: first.length > 4 ? first[4].toLowerCase() : undefined,
  });

  if (!mv) {
    return {
      startFen: chess.fen(),
      setupMove: null,
      playerColor: chess.turn(),
      solutionMoves: puzzle.moves.filter(Boolean),
    };
  }

  return {
    startFen: chess.fen(),
    setupMove: { from: mv.from, to: mv.to, san: mv.san },
    playerColor: chess.turn(),
    solutionMoves: puzzle.moves.slice(1).filter(Boolean),
  };
}

export function getCombinedSeedPuzzles(
  extraPool?: readonly UnifiedPuzzle[]
): UnifiedPuzzle[] {
  const basePlusExtra = mergePuzzlePools(
    SEED_PUZZLES,
    extraPool ?? getCachedExtraSeedPuzzles()
  );
  if (extraPool) return basePlusExtra;
  return mergePuzzlePools(basePlusExtra, getCachedShardPuzzles());
}

export function selectLocalSeedPuzzles(options: {
  theme?: UnifiedPuzzleThemeId | null;
  openingTag?: string | null;
  excludeIds?: Set<string>;
  targetRating?: number;
  limit?: number;
  poolOverride?: readonly UnifiedPuzzle[];
}): UnifiedPuzzle[] {
  const {
    theme = null,
    openingTag = null,
    excludeIds,
    targetRating = 1240,
    limit = 20,
    poolOverride,
  } = options;

  let pool = [...(poolOverride ?? getCombinedSeedPuzzles())];
  if (theme) {
    pool = pool.filter((p) => p.themes.includes(theme));
  }
  if (openingTag) {
    pool = pool.filter((p) =>
      p.openingTags.some(
        (tag) => tag.toLowerCase() === openingTag.toLowerCase()
      )
    );
  }

  const unseen = excludeIds
    ? pool.filter((p) => !excludeIds.has(p.id))
    : pool;
  const active = unseen.length > 0 ? unseen : pool;

  active.sort((a, b) => {
    const aReal = a.sourceTag === "lichess" || a.sourceTag === "chesscom" || a.source?.startsWith("lichess") || a.source?.startsWith("chesscom") ? 0 : 1;
    const bReal = b.sourceTag === "lichess" || b.sourceTag === "chesscom" || b.source?.startsWith("lichess") || b.source?.startsWith("chesscom") ? 0 : 1;
    if (aReal !== bReal) return aReal - bReal;
    const da = Math.abs(a.rating - targetRating);
    const db = Math.abs(b.rating - targetRating);
    if (da !== db) return da - db;
    return a.id.localeCompare(b.id);
  });

  return active.slice(0, Math.max(1, limit));
}

export function getSeedPuzzleById(id: string): UnifiedPuzzle | null {
  return (
    SEED_PUZZLES.find((p) => p.id === id) ??
    getCachedExtraSeedPuzzles().find((p) => p.id === id) ??
    getCachedShardPuzzles().find((p) => p.id === id) ??
    null
  );
}

export function getDailyFallbackPuzzle(dateKey = getUtcDateKey()): UnifiedPuzzle {
  const pool = getCombinedSeedPuzzles();
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

export const PUZZLE_FETCH_TIMEOUT_MS = 4000;
export const MAX_PREFETCH_PER_THEME = 6;

export function getPrefetchQueueKey(
  themeId: UnifiedPuzzleThemeId | null | undefined
): string {
  return themeId ?? "__all__";
}

export function enqueuePrefetchPuzzle(
  queues: Map<string, UnifiedPuzzle[]>,
  key: string,
  puzzle: UnifiedPuzzle,
  maxItems = MAX_PREFETCH_PER_THEME
): boolean {
  const existing = queues.get(key) ?? [];
  if (existing.some((p) => p.id === puzzle.id)) {
    return false;
  }
  if (existing.length >= maxItems) {
    return false;
  }
  queues.set(key, [...existing, puzzle]);
  return true;
}

export function dequeuePrefetchPuzzle(
  queues: Map<string, UnifiedPuzzle[]>,
  key: string,
  excludeIds?: Set<string>
): UnifiedPuzzle | null {
  const existing = queues.get(key);
  if (!existing || existing.length === 0) return null;
  const idx = excludeIds
    ? existing.findIndex((p) => !excludeIds.has(p.id))
    : 0;
  if (idx === -1) return null;
  const [picked] = existing.splice(idx, 1);
  queues.set(key, existing);
  return picked ?? null;
}

function createCombinedTimeoutSignal(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Puzzle fetch timeout"));
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

export async function fetchDailyPuzzle(
  signal?: AbortSignal,
  timeoutMs = PUZZLE_FETCH_TIMEOUT_MS
): Promise<{ puzzle: UnifiedPuzzle; live: boolean; rateLimited?: boolean }> {
  const dateKey = getUtcDateKey();
  const cacheKey = `${DAILY_PUZZLE_CACHE_PREFIX}${dateKey}`;

  if (typeof localStorage !== "undefined") {
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as UnifiedPuzzle;
        if (cached?.id && cached?.fen && Array.isArray(cached?.moves)) {
          return { puzzle: cached, live: cached.source !== "seed" };
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }

  const combined = createCombinedTimeoutSignal(signal, timeoutMs);
  try {
    const res = await fetch("/api/puzzles/daily", { signal: combined.signal });
    if (res.ok) {
      const json = (await res.json()) as PuzzleApiResponse;
      if (json.puzzle && json.puzzle.fen && json.puzzle.moves.length >= 2) {
        if (typeof localStorage !== "undefined") {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(json.puzzle));
          } catch {
            // ignore quota errors
          }
        }
        return {
          puzzle: json.puzzle,
          live: true,
          rateLimited: json.rateLimited,
        };
      }
      return {
        puzzle: getDailyFallbackPuzzle(dateKey),
        live: false,
        rateLimited: json.rateLimited,
      };
    }
  } catch (err) {
    if (
      !combined.didTimeout() &&
      signal?.aborted &&
      err instanceof Error &&
      err.name === "AbortError"
    ) {
      throw err;
    }
  } finally {
    combined.cleanup();
  }

  return { puzzle: getDailyFallbackPuzzle(dateKey), live: false };
}

export async function fetchNextRatedPuzzle(options: {
  theme?: UnifiedPuzzleThemeId | null;
  rating: number;
  excludeIds?: Set<string>;
  openingTag?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<{ puzzle: UnifiedPuzzle; live: boolean; rateLimited?: boolean }> {
  const {
    theme,
    rating,
    excludeIds,
    openingTag,
    signal,
    timeoutMs = PUZZLE_FETCH_TIMEOUT_MS,
  } = options;
  const difficulty = getDifficultyFromRating(rating);
  const themeMeta = theme
    ? PUZZLE_THEME_CATALOG.find((t) => t.id === theme)
    : undefined;

  // If filtering specifically by opening, prefer opening-tagged local seed puzzles
  if (!openingTag) {
    const params = new URLSearchParams();
    if (themeMeta?.lichessAngle) params.set("theme", themeMeta.lichessAngle);
    params.set("difficulty", difficulty);

    const combined = createCombinedTimeoutSignal(signal, timeoutMs);
    try {
      const res = await fetch(`/api/puzzles/next?${params.toString()}`, {
        signal: combined.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as PuzzleApiResponse;
        if (
          json.puzzle &&
          json.puzzle.fen &&
          json.puzzle.moves.length >= 2 &&
          !excludeIds?.has(json.puzzle.id)
        ) {
          return {
            puzzle: json.puzzle,
            live: true,
            rateLimited: json.rateLimited,
          };
        }
      }
    } catch (err) {
      if (
        !combined.didTimeout() &&
        signal?.aborted &&
        err instanceof Error &&
        err.name === "AbortError"
      ) {
        throw err;
      }
    } finally {
      combined.cleanup();
    }
  }

  const fallback = selectLocalSeedPuzzles({
    theme: theme ?? null,
    openingTag: openingTag ?? null,
    excludeIds,
    targetRating: rating,
    limit: 1,
  })[0];

  return {
    puzzle: fallback ?? SEED_PUZZLES[0],
    live: false,
  };
}

/**
 * Fetch a batch of up to 25 fresh, unseen puzzles from `POST /api/puzzles/batch`.
 * Uses a strict 4s timeout budget and returns an empty array gracefully on failure.
 */
export async function fetchPuzzleBatch(options: {
  theme?: UnifiedPuzzleThemeId | "mix" | string | null;
  minRating?: number;
  maxRating?: number;
  count?: number;
  excludeIds?: readonly string[];
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<PuzzleBatchResponse> {
  const {
    theme = "mix",
    minRating = 600,
    maxRating = 3200,
    count = 20,
    excludeIds = [],
    signal,
    timeoutMs = PUZZLE_FETCH_TIMEOUT_MS,
  } = options;

  const themeMeta =
    theme && theme !== "mix"
      ? PUZZLE_THEME_CATALOG.find((t) => t.id === theme)
      : undefined;
  const payload: PuzzleBatchRequest = {
    theme: theme ?? themeMeta?.id ?? "mix",
    minRating: Math.max(600, Math.min(3200, Math.round(minRating))),
    maxRating: Math.max(600, Math.min(3200, Math.round(maxRating))),
    count: Math.max(1, Math.min(25, Math.round(count))),
    excludeIds: excludeIds.slice(-1500),
  };

  const combined = createCombinedTimeoutSignal(signal, timeoutMs);
  try {
    const res = await fetch("/api/puzzles/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: combined.signal,
    });
    if (res.ok) {
      const json = (await res.json()) as Partial<PuzzleBatchResponse>;
      const puzzles = Array.isArray(json.puzzles)
        ? json.puzzles.filter(
            (p): p is UnifiedPuzzle =>
              Boolean(p && typeof p.id === "string" && p.fen && Array.isArray(p.moves) && p.moves.length >= 2)
          )
        : [];
      return {
        puzzles,
        theme: typeof json.theme === "string" ? json.theme : payload.theme ?? "mix",
        mixFallback: Boolean(json.mixFallback),
        poolSize: typeof json.poolSize === "number" ? json.poolSize : puzzles.length,
        rateLimited: Boolean(json.rateLimited),
        sources: json.sources ?? {},
      };
    }
  } catch (err) {
    if (
      !combined.didTimeout() &&
      signal?.aborted &&
      err instanceof Error &&
      err.name === "AbortError"
    ) {
      throw err;
    }
  } finally {
    combined.cleanup();
  }

  return {
    puzzles: [],
    theme: payload.theme ?? "mix",
    mixFallback: false,
    poolSize: 0,
    sources: {},
  };
}

export function createDefaultPuzzleActivity(
  rating = 1240,
  solvedIds: string[] = []
): PuzzleActivityState {
  const cleanSolved = solvedIds.slice(-500);
  return {
    id: "progress",
    rating: Math.max(600, Math.min(3200, Math.round(rating))),
    solvedIds: cleanSolved,
    attemptedIds: cleanSolved,
    seenPuzzleIds: sanitizeSeenPuzzleIds(cleanSolved),
    dailyStatus: null,
    updatedAt: new Date().toISOString(),
  };
}

export function sanitizePuzzleActivity(
  raw: Partial<PuzzleActivityState> | null | undefined
): PuzzleActivityState {
  if (!raw) return createDefaultPuzzleActivity();
  const rating =
    typeof raw.rating === "number" && Number.isFinite(raw.rating)
      ? Math.max(600, Math.min(3200, Math.round(raw.rating)))
      : 1240;

  const solvedIds = Array.isArray(raw.solvedIds)
    ? Array.from(
        new Set(raw.solvedIds.filter((s): s is string => typeof s === "string" && s.length > 0))
      ).slice(-500)
    : [];

  const attemptedIds = Array.isArray(raw.attemptedIds)
    ? Array.from(
        new Set(raw.attemptedIds.filter((s): s is string => typeof s === "string" && s.length > 0))
      ).slice(-500)
    : [...solvedIds];

  const seenPuzzleIds = sanitizeSeenPuzzleIds(
    Array.isArray(raw.seenPuzzleIds) ? raw.seenPuzzleIds : attemptedIds
  );

  let dailyStatus: DailyPuzzleStatus | null = null;
  if (
    raw.dailyStatus &&
    typeof raw.dailyStatus === "object" &&
    typeof raw.dailyStatus.date === "string" &&
    typeof raw.dailyStatus.puzzleId === "string"
  ) {
    dailyStatus = {
      date: raw.dailyStatus.date.slice(0, 16),
      puzzleId: raw.dailyStatus.puzzleId.slice(0, 80),
      solved: Boolean(raw.dailyStatus.solved),
      attempts:
        typeof raw.dailyStatus.attempts === "number" &&
        Number.isFinite(raw.dailyStatus.attempts)
          ? Math.max(0, Math.min(999, Math.round(raw.dailyStatus.attempts)))
          : 0,
      updatedAt:
        typeof raw.dailyStatus.updatedAt === "string"
          ? raw.dailyStatus.updatedAt
          : new Date().toISOString(),
    };
  }

  return {
    id: "progress",
    rating,
    solvedIds,
    attemptedIds,
    seenPuzzleIds,
    dailyStatus,
    updatedAt:
      typeof raw.updatedAt === "string"
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

export function loadLocalPuzzleActivity(): PuzzleActivityState {
  if (typeof localStorage === "undefined") return createDefaultPuzzleActivity();
  try {
    const rawV2 = localStorage.getItem(PUZZLE_ACTIVITY_STORAGE_KEY);
    if (rawV2) {
      return sanitizePuzzleActivity(JSON.parse(rawV2) as PuzzleActivityState);
    }
    // Migrate legacy rating + solved IDs smoothly
    const legacyRating = Number(localStorage.getItem("mirqab_puzzle_rating_v1"));
    const legacySolvedRaw = localStorage.getItem("mirqab_solved_curated_puzzles_v1");
    const legacySolved = legacySolvedRaw ? (JSON.parse(legacySolvedRaw) as string[]) : [];
    return createDefaultPuzzleActivity(
      Number.isFinite(legacyRating) && legacyRating >= 600 ? legacyRating : 1240,
      Array.isArray(legacySolved) ? legacySolved : []
    );
  } catch {
    return createDefaultPuzzleActivity();
  }
}

export function saveLocalPuzzleActivity(state: PuzzleActivityState): PuzzleActivityState {
  const clean = sanitizePuzzleActivity(state);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(PUZZLE_ACTIVITY_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore quota errors
    }
  }
  return clean;
}

export function mergePuzzleActivityStates(
  local: PuzzleActivityState,
  cloud: PuzzleActivityState | null
): PuzzleActivityState {
  if (!cloud) return sanitizePuzzleActivity(local);
  const a = sanitizePuzzleActivity(local);
  const b = sanitizePuzzleActivity(cloud);

  const solvedIds = Array.from(new Set([...a.solvedIds, ...b.solvedIds])).slice(-500);
  const attemptedIds = Array.from(
    new Set([...a.attemptedIds, ...b.attemptedIds, ...solvedIds])
  ).slice(-500);

  const aTime = Date.parse(a.updatedAt) || 0;
  const bTime = Date.parse(b.updatedAt) || 0;
  const newer = bTime >= aTime ? b : a;

  let dailyStatus: DailyPuzzleStatus | null;
  if (a.dailyStatus && b.dailyStatus) {
    if (a.dailyStatus.date > b.dailyStatus.date) {
      dailyStatus = a.dailyStatus;
    } else if (b.dailyStatus.date > a.dailyStatus.date) {
      dailyStatus = b.dailyStatus;
    } else {
      dailyStatus = {
        date: a.dailyStatus.date,
        puzzleId: b.dailyStatus.puzzleId || a.dailyStatus.puzzleId,
        solved: a.dailyStatus.solved || b.dailyStatus.solved,
        attempts: Math.max(a.dailyStatus.attempts, b.dailyStatus.attempts),
        updatedAt:
          (Date.parse(b.dailyStatus.updatedAt) || 0) >=
          (Date.parse(a.dailyStatus.updatedAt) || 0)
            ? b.dailyStatus.updatedAt
            : a.dailyStatus.updatedAt,
      };
    }
  } else {
    dailyStatus = a.dailyStatus ?? b.dailyStatus;
  }

  return {
    id: "progress",
    rating: newer.rating,
    solvedIds,
    attemptedIds,
    seenPuzzleIds: mergeSeenPuzzleIds(
      a.seenPuzzleIds ?? a.attemptedIds,
      b.seenPuzzleIds ?? b.attemptedIds
    ),
    dailyStatus,
    updatedAt: new Date(Math.max(aTime, bTime, Date.now())).toISOString(),
  };
}

export function validateUserSolutionMove(
  currentFen: string,
  from: string,
  to: string,
  expectedUci: string,
  promotion = "q"
): {
  legal: boolean;
  isCorrect: boolean;
  isImmediateMate: boolean;
  san: string | null;
  uci: string | null;
  fenAfter: string | null;
} {
  try {
    const chess = new Chess(currentFen);
    const mv = chess.move({
      from: from.toLowerCase(),
      to: to.toLowerCase(),
      promotion: promotion.toLowerCase(),
    });
    if (!mv) {
      return {
        legal: false,
        isCorrect: false,
        isImmediateMate: false,
        san: null,
        uci: null,
        fenAfter: null,
      };
    }
    const playedUci = `${mv.from}${mv.to}${mv.promotion ?? ""}`.toLowerCase();
    const expectedNorm = expectedUci.toLowerCase();
    const isImmediateMate = chess.isCheckmate();
    const isCorrect =
      playedUci === expectedNorm ||
      playedUci.slice(0, 4) === expectedNorm.slice(0, 4) &&
        (expectedNorm.length <= 4 || playedUci === expectedNorm) ||
      isImmediateMate;

    return {
      legal: true,
      isCorrect,
      isImmediateMate,
      san: mv.san,
      uci: playedUci,
      fenAfter: chess.fen(),
    };
  } catch {
    return {
      legal: false,
      isCorrect: false,
      isImmediateMate: false,
      san: null,
      uci: null,
      fenAfter: null,
    };
  }
}
