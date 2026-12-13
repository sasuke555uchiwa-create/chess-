import axios from "axios";
import type {
  ChessComUserGame,
  ChessComUserGamesResponse,
  ImportedGameResponse,
} from "../shared/chess";

const HTTP_TIMEOUT_MS = 12000;
const USER_AGENT = "MirqabChessAnalyzer/1.0 (+https://chess-analyzer.local)";

export class ImportError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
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

export function parseGameUrl(rawUrl: string): ParsedGameSource {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ImportError("الرجاء إدخال رابط مباراة صالح من Lichess أو Chess.com.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    throw new ImportError("صيغة الرابط غير صالحة. تأكد من نسخ الرابط كاملًا.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "lichess.org" || host.endsWith(".lichess.org")) {
    const segments = parsed.pathname.split("/").filter(Boolean);
    // Support /gameId, /gameId/black, /game/export/gameId
    let gameId = "";
    if (segments[0] === "game" && segments[1] === "export" && segments[2]) {
      gameId = segments[2];
    } else if (segments[0] && /^[a-zA-Z0-9]{8,12}$/.test(segments[0])) {
      gameId = segments[0].slice(0, 8);
    }

    if (!gameId || !/^[a-zA-Z0-9]{8}$/.test(gameId)) {
      throw new ImportError(
        "تعذّر استخراج معرّف المباراة من رابط Lichess. مثال صالح: https://lichess.org/abcdef12"
      );
    }

    return {
      source: "lichess",
      gameId,
      canonicalUrl: `https://lichess.org/${gameId}`,
    };
  }

  if (host === "chess.com" || host.endsWith(".chess.com")) {
    const path = parsed.pathname;
    const match =
      path.match(/\/(?:analysis\/)?game\/(live|daily)\/([a-zA-Z0-9_-]+)/i) ||
      path.match(/\/(live|daily)\/game\/([a-zA-Z0-9_-]+)/i);

    if (!match) {
      throw new ImportError(
        "رابط Chess.com غير مدعوم. تأكد أنه رابط مباراة عامة مثل chess.com/game/live/123456"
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
    "الرابط يجب أن يكون من موقع lichess.org أو chess.com فقط."
  );
}

export async function importGameFromUrl(
  rawUrl: string
): Promise<ImportedGameResponse> {
  const sourceInfo = parseGameUrl(rawUrl);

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
          "لم تُرجع Lichess بيانات PGN صالحة لهذه المباراة.",
          502
        );
      }

      return {
        pgn,
        source: "lichess",
        sourceUrl: sourceInfo.canonicalUrl,
      };
    } catch (error: unknown) {
      if (error instanceof ImportError) throw error;
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          throw new ImportError(
            "المباراة غير موجودة على Lichess أو أنها خاصة.",
            404
          );
        }
        if (error.code === "ECONNABORTED") {
          throw new ImportError(
            "انتهت مهلة الاتصال بخادم Lichess. حاول مرة أخرى.",
            504
          );
        }
      }
      throw new ImportError(
        "تعذّر استيراد المباراة من Lichess في الوقت الحالي.",
        502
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
      return {
        pgn: cbRes.data.pgn.trim(),
        source: "chesscom",
        sourceUrl: sourceInfo.canonicalUrl,
      };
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
        return {
          pgn: decoded.trim(),
          source: "chesscom",
          sourceUrl: sourceInfo.canonicalUrl,
        };
      }
    }

    throw new ImportError(
      "تعذّر استخراج PGN من رابط Chess.com. تأكد أن المباراة عامة أو استوردها عبر اسم المستخدم.",
      404
    );
  } catch (error: unknown) {
    if (error instanceof ImportError) throw error;
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new ImportError("المباراة غير موجودة على Chess.com.", 404);
      }
      if (error.response?.status === 403) {
        throw new ImportError(
          "حجب Chess.com الوصول المباشر لصفحة المباراة. يمكنك جلبها عبر البحث باسم المستخدم.",
          403
        );
      }
      if (error.code === "ECONNABORTED") {
        throw new ImportError(
          "انتهت مهلة الاتصال بخادم Chess.com. حاول مجددًا.",
          504
        );
      }
    }
    throw new ImportError(
      "تعذّر استيراد المباراة من Chess.com حاليًا.",
      502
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
  rawUsername: string
): Promise<ChessComUserGamesResponse> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !/^[a-z0-9_-]{2,32}$/i.test(username)) {
    throw new ImportError(
      "اسم مستخدم Chess.com غير صالح. استخدم حروفًا وأرقامًا فقط."
    );
  }

  try {
    const archivesRes = await axios.get<{ archives?: string[] }>(
      `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`,
      {
        timeout: HTTP_TIMEOUT_MS,
        headers: { "User-Agent": USER_AGENT },
      }
    );

    const archives = archivesRes.data?.archives ?? [];
    if (archives.length === 0) {
      throw new ImportError(
        `لا توجد مباريات عامة متاحة للحساب "${username}".`,
        404
      );
    }

    const collected: ChessComUserGame[] = [];
    // Read up to last 2 monthly archives to gather at most 20 recent standard games with PGN
    for (let i = archives.length - 1; i >= Math.max(0, archives.length - 2); i--) {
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
        `لم يتم العثور على مباريات بصيغة PGN للحساب "${username}".`,
        404
      );
    }

    return { username, games: collected };
  } catch (error: unknown) {
    if (error instanceof ImportError) throw error;
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new ImportError(
          `لم يتم العثور على حساب Chess.com باسم "${username}".`,
          404
        );
      }
      if (error.code === "ECONNABORTED") {
        throw new ImportError(
          "انتهت مهلة الاتصال بواجهة Chess.com العامة.",
          504
        );
      }
    }
    throw new ImportError(
      "تعذّر جلب مباريات الحساب من Chess.com حاليًا.",
      502
    );
  }
}
