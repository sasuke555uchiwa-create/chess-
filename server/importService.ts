import axios from "axios";
import type {
  AppLanguage,
  ChessComUserGame,
  ChessComUserGamesResponse,
  ImportedGameResponse,
} from "../shared/chess";

const HTTP_TIMEOUT_MS = 12000;
const PROFILE_TIMEOUT_MS = 3500;
const USER_AGENT = "MirqabChessAnalyzer/1.0 (+https://chess-analyzer.local)";

export type ImportErrorCode =
  | "EMPTY_URL"
  | "INVALID_URL"
  | "LICHESS_ID_INVALID"
  | "CHESSCOM_URL_UNSUPPORTED"
  | "HOST_UNSUPPORTED"
  | "LICHESS_INVALID_PGN"
  | "LICHESS_NOT_FOUND"
  | "LICHESS_TIMEOUT"
  | "LICHESS_FETCH_FAILED"
  | "CHESSCOM_NO_PGN"
  | "CHESSCOM_NOT_FOUND"
  | "CHESSCOM_FORBIDDEN"
  | "CHESSCOM_TIMEOUT"
  | "CHESSCOM_FETCH_FAILED"
  | "CHESSCOM_INVALID_USERNAME"
  | "CHESSCOM_NO_ARCHIVES"
  | "CHESSCOM_NO_PGN_GAMES"
  | "CHESSCOM_USER_NOT_FOUND"
  | "CHESSCOM_RATE_LIMITED"
  | "LICHESS_RATE_LIMITED";

function getImportMessage(
  code: ImportErrorCode,
  lang: AppLanguage,
  username?: string
): string {
  const safeUser = username || "";
  switch (code) {
    case "EMPTY_URL":
      return lang === "ar"
        ? "الرجاء إدخال رابط مباراة صالح من Lichess أو Chess.com."
        : lang === "fr"
          ? "Veuillez saisir un lien de partie Lichess ou Chess.com valide."
          : "Please enter a valid Lichess or Chess.com game URL.";
    case "INVALID_URL":
      return lang === "ar"
        ? "صيغة الرابط غير صالحة. تأكد من نسخ الرابط كاملًا."
        : lang === "fr"
          ? "Format d'URL invalide. Vérifiez d'avoir copié le lien complet."
          : "Invalid URL format. Please make sure you copied the full link.";
    case "LICHESS_ID_INVALID":
      return lang === "ar"
        ? "تعذّر استخراج معرّف المباراة من رابط Lichess. مثال صالح: https://lichess.org/abcdef12"
        : lang === "fr"
          ? "Impossible d'extraire l'identifiant Lichess. Exemple valide : https://lichess.org/abcdef12"
          : "Could not extract the Lichess game ID. Valid example: https://lichess.org/abcdef12";
    case "CHESSCOM_URL_UNSUPPORTED":
      return lang === "ar"
        ? "رابط Chess.com غير مدعوم. تأكد أنه رابط مباراة عامة مثل chess.com/game/live/123456"
        : lang === "fr"
          ? "Lien Chess.com non pris en charge. Utilisez un lien de partie publique comme chess.com/game/live/123456"
          : "Unsupported Chess.com URL. Use a public game link such as chess.com/game/live/123456";
    case "HOST_UNSUPPORTED":
      return lang === "ar"
        ? "الرابط يجب أن يكون من موقع lichess.org أو chess.com فقط."
        : lang === "fr"
          ? "Le lien doit provenir de lichess.org ou chess.com uniquement."
          : "The URL must be from lichess.org or chess.com only.";
    case "LICHESS_INVALID_PGN":
      return lang === "ar"
        ? "لم تُرجع Lichess بيانات PGN صالحة لهذه المباراة."
        : lang === "fr"
          ? "Lichess n'a pas renvoyé de données PGN valides pour cette partie."
          : "Lichess did not return valid PGN data for this game.";
    case "LICHESS_NOT_FOUND":
      return lang === "ar"
        ? "المباراة غير موجودة على Lichess أو أنها خاصة."
        : lang === "fr"
          ? "La partie est introuvable sur Lichess ou privée."
          : "Game not found on Lichess or it is private.";
    case "LICHESS_TIMEOUT":
      return lang === "ar"
        ? "انتهت مهلة الاتصال بخادم Lichess. حاول مرة أخرى."
        : lang === "fr"
          ? "Délai d'attente dépassé lors de la connexion à Lichess."
          : "Connection to Lichess timed out. Please try again.";
    case "LICHESS_RATE_LIMITED":
      return lang === "ar"
        ? "حدّ طلبات Lichess ممتلئ حاليًا. حاول بعد قليل."
        : lang === "fr"
          ? "Limite de requêtes Lichess atteinte. Réessayez bientôt."
          : "Lichess rate limit reached. Please wait a moment and retry.";
    case "LICHESS_FETCH_FAILED":
      return lang === "ar"
        ? "تعذّر استيراد المباراة من Lichess في الوقت الحالي."
        : lang === "fr"
          ? "Impossible d'importer la partie depuis Lichess pour le moment."
          : "Could not import the game from Lichess right now.";
    case "CHESSCOM_NO_PGN":
      return lang === "ar"
        ? "تعذّر استخراج PGN من رابط Chess.com. تأكد أن المباراة عامة أو استوردها عبر اسم المستخدم."
        : lang === "fr"
          ? "Impossible d'extraire le PGN de ce lien Chess.com. Vérifiez que la partie est publique ou importez via le nom d'utilisateur."
          : "Could not extract PGN from this Chess.com URL. Ensure the game is public or import by username.";
    case "CHESSCOM_NOT_FOUND":
      return lang === "ar"
        ? "المباراة غير موجودة على Chess.com."
        : lang === "fr"
          ? "Partie introuvable sur Chess.com."
          : "Game not found on Chess.com.";
    case "CHESSCOM_FORBIDDEN":
      return lang === "ar"
        ? "حجب Chess.com الوصول المباشر لصفحة المباراة. يمكنك جلبها عبر البحث باسم المستخدم."
        : lang === "fr"
          ? "Chess.com a bloqué l'accès direct à cette page. Essayez d'importer via votre nom d'utilisateur."
          : "Chess.com blocked direct access to the game page. Try importing by username instead.";
    case "CHESSCOM_TIMEOUT":
      return lang === "ar"
        ? "انتهت مهلة الاتصال بخادم Chess.com. حاول مجددًا."
        : lang === "fr"
          ? "Délai d'attente dépassé lors de la connexion à Chess.com."
          : "Connection to Chess.com timed out. Please try again.";
    case "CHESSCOM_RATE_LIMITED":
      return lang === "ar"
        ? "تجاوز حدّ طلبات Chess.com مؤقتًا. حاول بعد بضع ثوانٍ."
        : lang === "fr"
          ? "Limite de requêtes Chess.com atteinte temporairement. Réessayez dans quelques secondes."
          : "Chess.com rate limit reached temporarily. Please retry in a few seconds.";
    case "CHESSCOM_FETCH_FAILED":
      return lang === "ar"
        ? "تعذّر استيراد المباراة من Chess.com حاليًا."
        : lang === "fr"
          ? "Impossible d'importer la partie depuis Chess.com actuellement."
          : "Could not import the game from Chess.com right now.";
    case "CHESSCOM_INVALID_USERNAME":
      return lang === "ar"
        ? "اسم مستخدم Chess.com غير صالح. استخدم حروفًا وأرقامًا فقط."
        : lang === "fr"
          ? "Nom d'utilisateur Chess.com invalide. Utilisez uniquement lettres, chiffres, _ ou -."
          : "Invalid Chess.com username. Use 2–32 letters, numbers, underscores, or hyphens.";
    case "CHESSCOM_NO_ARCHIVES":
      return lang === "ar"
        ? `لا توجد مباريات عامة متاحة للحساب "${safeUser}".`
        : lang === "fr"
          ? `Aucune partie publique disponible pour "${safeUser}".`
          : `No public games found for account "${safeUser}".`;
    case "CHESSCOM_NO_PGN_GAMES":
      return lang === "ar"
        ? `لم يتم العثور على مباريات بصيغة PGN للحساب "${safeUser}".`
        : lang === "fr"
          ? `Aucune partie PGN trouvée pour "${safeUser}".`
          : `No PGN games found for account "${safeUser}".`;
    case "CHESSCOM_USER_NOT_FOUND":
      return lang === "ar"
        ? `لم يتم العثور على حساب Chess.com باسم "${safeUser}".`
        : lang === "fr"
          ? `Compte Chess.com "${safeUser}" introuvable.`
          : `Chess.com account "${safeUser}" was not found.`;
  }
}

export interface ChessComPlayerProfile {
  avatar: string | null;
  title: string | null;
}

const chessComProfileCache = new Map<string, ChessComPlayerProfile>();

function setBoundedProfileCache<K, V>(
  map: Map<K, V>,
  key: K,
  val: V,
  limit = 300
) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

export function sanitizeExternalHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

const KNOWN_ARABIC_PLAYER_MAP: Record<string, string> = {
  "بول مورفي": "Paul Morphy",
  "غاري كاسباروف": "Garry Kasparov",
  "جاري كاسباروف": "Garry Kasparov",
  "ماغنوس كارلسن": "Magnus Carlsen",
  "ماجنوس كارلسن": "Magnus Carlsen",
  "بوبي فيشر": "Bobby Fischer",
  "ميخائيل تال": "Mikhail Tal",
  "أناتولي كاربوف": "Anatoly Karpov",
  "خوسيه راؤول كابابلانكا": "José Raúl Capablanca",
  "ألكسندر أليخين": "Alexander Alekhine",
  "فيسواناثان أناند": "Viswanathan Anand",
  "فلاديمير كرامنيك": "Vladimir Kramnik",
  "هيكارو ناكامورا": "Hikaru Nakamura",
  "فابيانو كاروانا": "Fabiano Caruana",
  "إيان نيبومنياشتشي": "Ian Nepomniachtchi",
  "غوكيش دوماراجو": "Gukesh Dommaraju",
  "الدوق كارل والكونت إيسوار": "Karl II, Duke of Brunswick",
};

export function normalizePlayerLookupName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned === "?" || cleaned === "-") return "";

  if (KNOWN_ARABIC_PLAYER_MAP[cleaned]) {
    return KNOWN_ARABIC_PLAYER_MAP[cleaned];
  }

  // Normalize "Last, First" (e.g. "Morphy, Paul" -> "Paul Morphy")
  const commaParts = cleaned.split(",");
  if (commaParts.length === 2) {
    const last = commaParts[0].trim();
    const first = commaParts[1].trim();
    if (first && last) {
      return `${first} ${last}`;
    }
  }

  return cleaned;
}

function extractPgnHeaderValue(pgn: string, headerName: string): string | null {
  const escaped = headerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = pgn.match(new RegExp(`\\[${escaped}\\s+"([^"]*)"\\]`, "i"));
  return match?.[1]?.trim() || null;
}

export async function fetchChessComPlayerProfile(
  rawUsername: string
): Promise<ChessComPlayerProfile> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !/^[a-z0-9_-]{2,32}$/i.test(username)) {
    return { avatar: null, title: null };
  }

  const cached = chessComProfileCache.get(username);
  if (cached) return cached;

  try {
    const res = await axios.get<{ avatar?: string; title?: string }>(
      `https://api.chess.com/pub/player/${encodeURIComponent(username)}`,
      {
        timeout: PROFILE_TIMEOUT_MS,
        headers: {
          Accept: "application/json",
          "User-Agent": USER_AGENT,
        },
      }
    );
    const profile: ChessComPlayerProfile = {
      avatar: sanitizeExternalHttpsUrl(res.data?.avatar),
      title:
        typeof res.data?.title === "string" && res.data.title.trim()
          ? res.data.title.trim().toUpperCase()
          : null,
    };
    setBoundedProfileCache(chessComProfileCache, username, profile);
    return profile;
  } catch {
    return { avatar: null, title: null };
  }
}

async function enrichChessComResponseWithProfiles(
  pgn: string,
  sourceUrl: string
): Promise<ImportedGameResponse> {
  const whiteUser = extractPgnHeaderValue(pgn, "White");
  const blackUser = extractPgnHeaderValue(pgn, "Black");
  const headerWhiteTitle = extractPgnHeaderValue(pgn, "WhiteTitle");
  const headerBlackTitle = extractPgnHeaderValue(pgn, "BlackTitle");

  const [whiteProfile, blackProfile] = await Promise.all([
    whiteUser
      ? fetchChessComPlayerProfile(whiteUser)
      : Promise.resolve<ChessComPlayerProfile>({ avatar: null, title: null }),
    blackUser
      ? fetchChessComPlayerProfile(blackUser)
      : Promise.resolve<ChessComPlayerProfile>({ avatar: null, title: null }),
  ]);

  return {
    pgn,
    source: "chesscom",
    sourceUrl,
    whiteAvatar: whiteProfile.avatar,
    blackAvatar: blackProfile.avatar,
    whiteTitle: whiteProfile.title ?? headerWhiteTitle ?? null,
    blackTitle: blackProfile.title ?? headerBlackTitle ?? null,
  };
}

export class ImportError extends Error {
  status: number;
  code?: ImportErrorCode;
  constructor(message: string, status = 400, code?: ImportErrorCode) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type ParsedGameSource =
  | { source: "lichess"; gameId: string; canonicalUrl: string }
  | {
      source: "chesscom";
      gameType: "live" | "daily";
      gameId: string;
      canonicalUrl: string;
    };

export function parseGameUrl(
  rawUrl: string,
  language: AppLanguage = "en"
): ParsedGameSource {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ImportError(
      getImportMessage("EMPTY_URL", language),
      400,
      "EMPTY_URL"
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    throw new ImportError(
      getImportMessage("INVALID_URL", language),
      400,
      "INVALID_URL"
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "lichess.org" || host.endsWith(".lichess.org")) {
    const segments = parsed.pathname.split("/").filter(Boolean);
    let gameId = "";
    if (segments[0] === "game" && segments[1] === "export" && segments[2]) {
      gameId = segments[2];
    } else if (segments[0] && /^[a-zA-Z0-9]{8,12}$/.test(segments[0])) {
      gameId = segments[0].slice(0, 8);
    }

    if (!gameId || !/^[a-zA-Z0-9]{8}$/.test(gameId)) {
      throw new ImportError(
        getImportMessage("LICHESS_ID_INVALID", language),
        400,
        "LICHESS_ID_INVALID"
      );
    }

    return {
      source: "lichess",
      gameId,
      canonicalUrl: `https://lichess.org/${gameId}`,
    };
  }

  if (host === "chess.com" || host.endsWith(".chess.com")) {
    const p = parsed.pathname;
    const match =
      p.match(/\/(?:analysis\/)?game\/(live|daily)\/([a-zA-Z0-9_-]+)/i) ||
      p.match(/\/(live|daily)\/game\/([a-zA-Z0-9_-]+)/i);

    if (!match) {
      throw new ImportError(
        getImportMessage("CHESSCOM_URL_UNSUPPORTED", language),
        400,
        "CHESSCOM_URL_UNSUPPORTED"
      );
    }

    const gameType = match[1].toLowerCase() === "daily" ? "daily" : "live";
    const gameId = match[2];

    return {
      source: "chesscom",
      gameType,
      gameId,
      canonicalUrl: `https://www.chess.com/game/${gameType}/${gameId}`,
    };
  }

  throw new ImportError(
    getImportMessage("HOST_UNSUPPORTED", language),
    400,
    "HOST_UNSUPPORTED"
  );
}

export async function importGameFromUrl(
  rawUrl: string,
  language: AppLanguage = "en"
): Promise<ImportedGameResponse> {
  const sourceInfo = parseGameUrl(rawUrl, language);

  if (sourceInfo.source === "lichess") {
    try {
      const exportUrl = `https://lichess.org/game/export/${sourceInfo.gameId}?clocks=0&evals=0&opening=1`;
      const response = await axios.get<string>(exportUrl, {
        timeout: HTTP_TIMEOUT_MS,
        headers: {
          Accept: "application/x-chess-pgn, text/plain",
          "User-Agent": USER_AGENT,
        },
        responseType: "text",
      });

      const pgn = typeof response.data === "string" ? response.data.trim() : "";
      if (!pgn || !pgn.includes("[")) {
        throw new ImportError(
          getImportMessage("LICHESS_INVALID_PGN", language),
          502,
          "LICHESS_INVALID_PGN"
        );
      }

      return {
        pgn,
        source: "lichess",
        sourceUrl: sourceInfo.canonicalUrl,
        whiteTitle: extractPgnHeaderValue(pgn, "WhiteTitle"),
        blackTitle: extractPgnHeaderValue(pgn, "BlackTitle"),
      };
    } catch (error: unknown) {
      if (error instanceof ImportError) throw error;
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          throw new ImportError(
            getImportMessage("LICHESS_NOT_FOUND", language),
            404,
            "LICHESS_NOT_FOUND"
          );
        }
        if (error.response?.status === 429) {
          throw new ImportError(
            getImportMessage("LICHESS_RATE_LIMITED", language),
            429,
            "LICHESS_RATE_LIMITED"
          );
        }
        if (error.code === "ECONNABORTED") {
          throw new ImportError(
            getImportMessage("LICHESS_TIMEOUT", language),
            504,
            "LICHESS_TIMEOUT"
          );
        }
      }
      throw new ImportError(
        getImportMessage("LICHESS_FETCH_FAILED", language),
        502,
        "LICHESS_FETCH_FAILED"
      );
    }
  }

  // Chess.com game import
  try {
    const callbackUrl = `https://www.chess.com/callback/${sourceInfo.gameType}/game/${sourceInfo.gameId}`;
    const cbRes = await axios.get<{
      game?: { pgnHeaders?: Record<string, string>; moveList?: string };
      pgn?: string;
    }>(callbackUrl, {
      timeout: HTTP_TIMEOUT_MS,
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
    });

    if (typeof cbRes.data?.pgn === "string" && cbRes.data.pgn.trim()) {
      return await enrichChessComResponseWithProfiles(
        cbRes.data.pgn.trim(),
        sourceInfo.canonicalUrl
      );
    }
  } catch {
    // Fallback to HTML page scrape for embedded PGN
  }

  try {
    const pageRes = await axios.get<string>(sourceInfo.canonicalUrl, {
      timeout: HTTP_TIMEOUT_MS,
      headers: {
        Accept: "text/html",
        "User-Agent": USER_AGENT,
      },
      responseType: "text",
    });

    const html = typeof pageRes.data === "string" ? pageRes.data : "";
    const pgnMatch = html.match(/"pgn"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (pgnMatch?.[1]) {
      const decoded = JSON.parse(`"${pgnMatch[1]}"`) as string;
      if (decoded.trim()) {
        return await enrichChessComResponseWithProfiles(
          decoded.trim(),
          sourceInfo.canonicalUrl
        );
      }
    }

    throw new ImportError(
      getImportMessage("CHESSCOM_NO_PGN", language),
      404,
      "CHESSCOM_NO_PGN"
    );
  } catch (error: unknown) {
    if (error instanceof ImportError) throw error;
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new ImportError(
          getImportMessage("CHESSCOM_NOT_FOUND", language),
          404,
          "CHESSCOM_NOT_FOUND"
        );
      }
      if (error.response?.status === 403) {
        throw new ImportError(
          getImportMessage("CHESSCOM_FORBIDDEN", language),
          403,
          "CHESSCOM_FORBIDDEN"
        );
      }
      if (error.response?.status === 429) {
        throw new ImportError(
          getImportMessage("CHESSCOM_RATE_LIMITED", language),
          429,
          "CHESSCOM_RATE_LIMITED"
        );
      }
      if (error.code === "ECONNABORTED") {
        throw new ImportError(
          getImportMessage("CHESSCOM_TIMEOUT", language),
          504,
          "CHESSCOM_TIMEOUT"
        );
      }
    }
    throw new ImportError(
      getImportMessage("CHESSCOM_FETCH_FAILED", language),
      502,
      "CHESSCOM_FETCH_FAILED"
    );
  }
}

interface ChessComArchiveGame {
  url?: string;
  pgn?: string;
  time_class?: string;
  end_time?: number;
  rated?: boolean;
  white?: { username?: string; rating?: number; result?: string };
  black?: { username?: string; rating?: number; result?: string };
}

export async function fetchChessComUserGames(
  rawUsername: string,
  language: AppLanguage = "en"
): Promise<ChessComUserGamesResponse> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !/^[a-z0-9_-]{2,32}$/i.test(username)) {
    throw new ImportError(
      getImportMessage("CHESSCOM_INVALID_USERNAME", language),
      400,
      "CHESSCOM_INVALID_USERNAME"
    );
  }

  try {
    const [archivesRes] = await Promise.all([
      axios.get<{ archives?: string[] }>(
        `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`,
        {
          timeout: HTTP_TIMEOUT_MS,
          headers: { "User-Agent": USER_AGENT },
        }
      ),
      fetchChessComPlayerProfile(username),
    ]);

    const archives = archivesRes.data?.archives ?? [];
    if (archives.length === 0) {
      throw new ImportError(
        getImportMessage("CHESSCOM_NO_ARCHIVES", language, username),
        404,
        "CHESSCOM_NO_ARCHIVES"
      );
    }

    const collected: ChessComUserGame[] = [];
    for (
      let i = archives.length - 1;
      i >= Math.max(0, archives.length - 2);
      i--
    ) {
      if (collected.length >= 20) break;
      const monthRes = await axios.get<{ games?: ChessComArchiveGame[] }>(
        archives[i],
        {
          timeout: HTTP_TIMEOUT_MS,
          headers: { "User-Agent": USER_AGENT },
        }
      );

      const monthGames = (monthRes.data?.games ?? []).slice().reverse();
      for (const g of monthGames) {
        if (!g.pgn || !g.url) continue;
        const idMatch = g.url.match(/\/(\d+)(?:\?.*)?$/);
        collected.push({
          id: idMatch?.[1] ?? String(g.end_time ?? Math.random()),
          url: g.url,
          pgn: g.pgn,
          timeClass: g.time_class ?? "rapid",
          endTime: g.end_time ?? 0,
          rated: Boolean(g.rated),
          white: {
            username: g.white?.username ?? "White",
            rating: g.white?.rating ?? 0,
            result: g.white?.result ?? "",
          },
          black: {
            username: g.black?.username ?? "Black",
            rating: g.black?.rating ?? 0,
            result: g.black?.result ?? "",
          },
        });
        if (collected.length >= 20) break;
      }
    }

    if (collected.length === 0) {
      throw new ImportError(
        getImportMessage("CHESSCOM_NO_PGN_GAMES", language, username),
        404,
        "CHESSCOM_NO_PGN_GAMES"
      );
    }

    const uniquePlayers = Array.from(
      new Set(
        collected
          .flatMap((g) => [g.white.username, g.black.username])
          .map((n) => n.trim().toLowerCase())
          .filter((n) => /^[a-z0-9_-]{2,32}$/i.test(n))
      )
    );
    const profilesByUser = new Map<string, ChessComPlayerProfile>();
    await Promise.all(
      uniquePlayers.map(async (u) => {
        profilesByUser.set(u, await fetchChessComPlayerProfile(u));
      })
    );

    const enriched = collected.map((g) => {
      const wp = profilesByUser.get(g.white.username.toLowerCase());
      const bp = profilesByUser.get(g.black.username.toLowerCase());
      return {
        ...g,
        white: {
          ...g.white,
          avatar: wp?.avatar ?? null,
          title: wp?.title ?? null,
        },
        black: {
          ...g.black,
          avatar: bp?.avatar ?? null,
          title: bp?.title ?? null,
        },
        whiteAvatar: wp?.avatar ?? null,
        blackAvatar: bp?.avatar ?? null,
        whiteTitle: wp?.title ?? null,
        blackTitle: bp?.title ?? null,
      };
    });

    return { username, games: enriched };
  } catch (error: unknown) {
    if (error instanceof ImportError) throw error;
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new ImportError(
          getImportMessage("CHESSCOM_USER_NOT_FOUND", language, username),
          404,
          "CHESSCOM_USER_NOT_FOUND"
        );
      }
      if (error.response?.status === 429) {
        throw new ImportError(
          getImportMessage("CHESSCOM_RATE_LIMITED", language),
          429,
          "CHESSCOM_RATE_LIMITED"
        );
      }
      if (error.code === "ECONNABORTED") {
        throw new ImportError(
          getImportMessage("CHESSCOM_TIMEOUT", language),
          504,
          "CHESSCOM_TIMEOUT"
        );
      }
    }
    throw new ImportError(
      getImportMessage("CHESSCOM_FETCH_FAILED", language),
      502,
      "CHESSCOM_FETCH_FAILED"
    );
  }
}
