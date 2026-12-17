import express from "express";
import fs from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { nanoid } from "nanoid";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type AppLanguage,
  type CoachChatMessage,
  type CoachCourseFilter,
  type CoachExplainResponse,
  type CoachPlayerProfile,
  type EvalScore,
  type ExplorerMove,
  type ExplorerResponse,
  type GameReviewResult,
  type MoveClassification,
  type PlayerProfileInfo,
  type TablebaseMove,
  type TablebaseResponse,
  type TacticalMotifSummary,
} from "../../shared/chess";
import { extractTacticalMotifs } from "../../shared/tacticalMotifs";
import {
  buildCoachChatSystemInstruction,
  buildCoachInteractionInput,
  extractUrlCitationsFromSteps,
} from "../coachChatHelper";
import {
  fetchChessComPlayerProfile,
  fetchChessComUserGames,
  importGameFromUrl,
  ImportError,
  normalizePlayerLookupName,
  sanitizeExternalHttpsUrl,
} from "../importService";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..", "..");

// In-memory LRU-bounded caches
const sharedReviews = new Map<string, GameReviewResult>();
const coachCache = new Map<string, CoachExplainResponse>();
const explorerCache = new Map<string, ExplorerResponse>();
const tablebaseCache = new Map<string, TablebaseResponse>();
const playerProfileCache = new Map<string, PlayerProfileInfo>();

function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V, limit: number) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

function normalizeCoachLanguage(raw: unknown): AppLanguage {
  return raw === "fr" || raw === "ar" || raw === "en" ? raw : "en";
}

function formatScoreForPrompt(score: EvalScore | undefined, lang: AppLanguage): string {
  if (!score) {
    return lang === "ar" ? "غير متاح" : lang === "fr" ? "N/A" : "N/A";
  }
  if (score.mate !== null) {
    return score.mate > 0 ? `+M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function buildDeterministicCoachSummary(params: {
  moveSan: string;
  bestMoveSan?: string | null;
  classification?: MoveClassification;
  motifs: TacticalMotifSummary;
  lang: AppLanguage;
}): string {
  const { moveSan, bestMoveSan, classification, motifs, lang } = params;
  const clsLabel = classification
    ? getClassificationLabel(classification, lang)
    : lang === "ar"
      ? "نقلة"
      : lang === "fr"
        ? "Coup"
        : "Move";
  const facts = motifs.facts ?? motifs.factsAr;

  if (lang === "fr") {
    if (facts.length > 0) {
      return `Le coup ${moveSan} est classé « ${clsLabel} ». ${facts.slice(0, 2).join(" ")}`;
    }
    if (bestMoveSan && bestMoveSan !== moveSan) {
      return `Le coup ${moveSan} est classé « ${clsLabel} » ; le meilleur coup selon Stockfish était ${bestMoveSan} pour conserver l'initiative.`;
    }
    return `Le coup ${moveSan} (${clsLabel}) répond bien aux exigences de la position.`;
  }

  if (lang === "en") {
    if (facts.length > 0) {
      return `${moveSan} is classified as ${clsLabel}. ${facts.slice(0, 2).join(" ")}`;
    }
    if (bestMoveSan && bestMoveSan !== moveSan) {
      return `${moveSan} is classified as ${clsLabel}; Stockfish preferred ${bestMoveSan} to keep the initiative and piece coordination.`;
    }
    return `${moveSan} (${clsLabel}) fits the demands of the current position.`;
  }

  if (facts.length > 0) {
    return `تُصنَّف النقلة ${moveSan} (${clsLabel}). ${facts.slice(0, 2).join(" ")}`;
  }
  if (bestMoveSan && bestMoveSan !== moveSan) {
    return `تُصنَّف النقلة ${moveSan} (${clsLabel})؛ كانت النقلة الأفضل وفق المحرك هي ${bestMoveSan} للحفاظ على المبادرة وتماسك القطع.`;
  }
  return `النقلة ${moveSan} (${clsLabel}) تنسجم مع متطلبات الموقف الحالي.`;
}

function countBoardPieces(board: Chess): number {
  let count = 0;
  for (const row of board.board()) {
    for (const sq of row) {
      if (sq) count++;
    }
  }
  return count;
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Serve Stockfish 18 WASM & JS directly from node_modules on same-origin
  const stockfishBinDir = path.resolve(
    projectRoot,
    "node_modules",
    "stockfish",
    "bin"
  );
  if (fs.existsSync(stockfishBinDir)) {
    app.use(
      "/stockfish",
      express.static(stockfishBinDir, {
        maxAge: "7d",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".wasm")) {
            res.setHeader("Content-Type", "application/wasm");
          } else if (filePath.endsWith(".js")) {
            res.setHeader(
              "Content-Type",
              "application/javascript; charset=utf-8"
            );
          }
        },
      })
    );
  }

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      engine: "stockfish-18",
      aiCoachConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post("/api/import/url", async (req, res) => {
    try {
      const url = typeof req.body?.url === "string" ? req.body.url : "";
      const result = await importGameFromUrl(url);
      res.json(result);
    } catch (error) {
      if (error instanceof ImportError) {
        return res.status(error.status).json({ error: error.message });
      }
      return res
        .status(500)
        .json({ error: "حدث خطأ غير متوقع أثناء استيراد المباراة." });
    }
  });

  app.get("/api/import/chesscom-user/:username", async (req, res) => {
    try {
      const data = await fetchChessComUserGames(req.params.username || "");
      res.json(data);
    } catch (error) {
      if (error instanceof ImportError) {
        return res.status(error.status).json({ error: error.message });
      }
      return res
        .status(500)
        .json({ error: "تعذّر جلب مباريات الحساب من Chess.com." });
    }
  });

  // Cached Player Avatar & Title Lookup (Chess.com, Lichess, Wikipedia historical portraits)
  app.get("/api/player-profile", async (req, res) => {
    const rawName =
      typeof req.query.name === "string"
        ? req.query.name.replace(/[\r\n\t]+/g, " ").trim().slice(0, 120)
        : "";
    const rawSource =
      typeof req.query.source === "string"
        ? req.query.source.trim().toLowerCase()
        : "auto";

    if (!rawName) {
      return res.json({
        name: "",
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }

    const source =
      rawSource === "chesscom" ||
      rawSource === "lichess" ||
      rawSource === "wikipedia" ||
      rawSource === "pgn"
        ? rawSource
        : "auto";

    const normalizedName = normalizePlayerLookupName(rawName);
    const cacheKey = `${source}:${(normalizedName || rawName).toLowerCase()}`;
    const cached = playerProfileCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const genericNames = new Set([
      "white",
      "black",
      "الأبيض",
      "الأسود",
      "player",
      "unknown",
      "anonymous",
      "anon",
    ]);

    if (
      !normalizedName ||
      genericNames.has(normalizedName.toLowerCase()) ||
      genericNames.has(rawName.toLowerCase())
    ) {
      return res.json({
        name: rawName,
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }

    try {
      if (source === "chesscom") {
        const cc = await fetchChessComPlayerProfile(rawName);
        const payload: PlayerProfileInfo = {
          name: rawName,
          avatarUrl: cc.avatar,
          title: cc.title,
          source: "chesscom",
        };
        setBoundedCache(playerProfileCache, cacheKey, payload, 300);
        return res.json(payload);
      }

      if (source === "lichess") {
        let title: string | null = null;
        if (/^[a-z0-9_-]{2,32}$/i.test(rawName)) {
          const lichessRes = await fetch(
            `https://lichess.org/api/user/${encodeURIComponent(rawName)}`,
            {
              headers: {
                Accept: "application/json",
                "User-Agent": "MirqabChessAnalyzer/1.0",
              },
              signal: AbortSignal.timeout(4000),
            }
          );
          if (lichessRes.ok) {
            const userJson = (await lichessRes.json()) as { title?: unknown };
            if (typeof userJson.title === "string" && userJson.title.trim()) {
              title = userJson.title.trim().toUpperCase();
            }
          }
        }
        const payload: PlayerProfileInfo = {
          name: rawName,
          avatarUrl: null,
          title,
          source: "lichess",
        };
        setBoundedCache(playerProfileCache, cacheKey, payload, 300);
        return res.json(payload);
      }

      // Wikipedia historical / famous player portrait lookup
      let avatarUrl: string | null = null;
      const slug = normalizedName.replace(/\s+/g, "_");
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "MirqabChessAnalyzer/1.0 (+https://chess-analyzer.local)",
          },
          signal: AbortSignal.timeout(4500),
        }
      );

      if (wikiRes.ok) {
        const wikiJson = (await wikiRes.json()) as {
          type?: string;
          thumbnail?: { source?: string };
        };
        if (wikiJson.type === "standard") {
          const thumb = sanitizeExternalHttpsUrl(wikiJson.thumbnail?.source);
          if (thumb && !/\.svg(?:\?|$)/i.test(thumb)) {
            avatarUrl = thumb;
          }
        }
      }

      const payload: PlayerProfileInfo = {
        name: rawName,
        avatarUrl,
        title: null,
        source: "wikipedia",
      };
      setBoundedCache(playerProfileCache, cacheKey, payload, 300);
      return res.json(payload);
    } catch {
      return res.json({
        name: rawName,
        avatarUrl: null,
        title: null,
      } satisfies PlayerProfileInfo);
    }
  });

  app.post("/api/reviews/share", (req, res) => {
    const review = req.body?.review as GameReviewResult | undefined;
    if (!review || !review.pgn || !Array.isArray(review.moves)) {
      return res.status(400).json({ error: "بيانات المراجعة غير مكتملة." });
    }
    const shareId = review.id || nanoid(10);
    const saved: GameReviewResult = { ...review, id: shareId };
    setBoundedCache(sharedReviews, shareId, saved, 100);
    res.json({ shareId });
  });

  app.get("/api/reviews/share/:id", (req, res) => {
    const item = sharedReviews.get(req.params.id);
    if (!item) {
      return res
        .status(404)
        .json({ error: "رابط المراجعة غير موجود أو انتهت الجلسة." });
    }
    res.json({ review: item });
  });

  // Hybrid Multi-Language AI Coach Endpoint (Deterministic Chess.js Motifs + Gemini 4 Hydrogen)
  app.post("/api/coach/explain", async (req, res) => {
    const {
      fenBefore,
      moveSan,
      bestMoveUci,
      bestMoveSan,
      pvSan,
      classification,
      evalBefore,
      evalAfter,
      cpLoss,
      language: rawLanguage,
    } = req.body as {
      fenBefore?: string;
      moveSan?: string;
      bestMoveUci?: string | null;
      bestMoveSan?: string | null;
      pvSan?: string[];
      classification?: MoveClassification;
      evalBefore?: EvalScore;
      evalAfter?: EvalScore;
      cpLoss?: number;
      language?: AppLanguage;
    };

    const lang = normalizeCoachLanguage(rawLanguage);

    if (!fenBefore || !moveSan) {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "بيانات الموضع والنقلة مطلوبة للشرح."
            : lang === "fr"
              ? "La position et le coup sont requis."
              : "Position and move are required.",
      });
    }

    try {
      new Chess(fenBefore);
    } catch {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "صيغة FEN غير صالحة."
            : lang === "fr"
              ? "Format FEN invalide."
              : "Invalid FEN string.",
      });
    }

    const cacheKey = `${fenBefore}_${moveSan}_${lang}`;
    const cachedHit = coachCache.get(cacheKey);
    if (cachedHit) {
      return res.json({ ...cachedHit, cached: true });
    }

    const motifs = extractTacticalMotifs({
      fenBefore,
      moveSan,
      bestMoveUci,
      bestMoveSan,
      language: lang,
    });

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      const summary = buildDeterministicCoachSummary({
        moveSan,
        bestMoveSan,
        classification,
        motifs,
        lang,
      });
      const payload: CoachExplainResponse = {
        configured: false,
        source: "tactical-engine",
        language: lang,
        explanation: summary,
        explanationAr: summary,
        motifs,
      };
      return res.json(payload);
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const clsLabel = classification
        ? getClassificationLabel(classification, lang)
        : lang === "ar"
          ? "نقلة"
          : lang === "fr"
            ? "Coup"
            : "Move";
      const facts = motifs.facts ?? motifs.factsAr;

      const prompt =
        lang === "fr"
          ? [
              `Position (FEN avant le coup) : ${fenBefore}`,
              `Coup joué : ${moveSan} (Classification : ${clsLabel})`,
              `Évaluation avant : ${formatScoreForPrompt(evalBefore, lang)} | après : ${formatScoreForPrompt(evalAfter, lang)} | Perte en centipions : ${Math.round(cpLoss ?? 0)}`,
              bestMoveSan ? `Meilleur coup selon Stockfish : ${bestMoveSan}` : "",
              Array.isArray(pvSan) && pvSan.length > 0
                ? `Meilleure suite (PV) : ${pvSan.slice(0, 5).join(" ")}`
                : "",
              facts.length > 0
                ? `Faits tactiques extraits de l'échiquier :\n- ${facts.join("\n- ")}`
                : "Faits tactiques : aucune menace tactique immédiate.",
              "Expliquez clairement en français en 2 à 3 phrases maximum pourquoi le coup joué a réussi ou échoué, et ce que la meilleure suite accomplit.",
            ]
              .filter(Boolean)
              .join("\n")
          : lang === "en"
            ? [
                `Position (FEN before move): ${fenBefore}`,
                `Played move: ${moveSan} (Classification: ${clsLabel})`,
                `Evaluation before: ${formatScoreForPrompt(evalBefore, lang)} | after: ${formatScoreForPrompt(evalAfter, lang)} | Centipawn loss: ${Math.round(cpLoss ?? 0)}`,
                bestMoveSan ? `Stockfish best move: ${bestMoveSan}` : "",
                Array.isArray(pvSan) && pvSan.length > 0
                  ? `Expected principal variation (PV): ${pvSan.slice(0, 5).join(" ")}`
                  : "",
                facts.length > 0
                  ? `Extracted tactical facts from the board:\n- ${facts.join("\n- ")}`
                  : "Tactical facts: no immediate tactical threats detected.",
                "Explain clearly in English in 2 to 3 concise sentences why the played move succeeded or failed, and what the strongest continuation achieves.",
              ]
                .filter(Boolean)
                .join("\n")
            : [
                `الموضع (FEN قبل النقلة): ${fenBefore}`,
                `النقلة الملعوبة: ${moveSan} (التصنيف: ${clsLabel})`,
                `التقييم قبل النقلة: ${formatScoreForPrompt(evalBefore, lang)} | بعد النقلة: ${formatScoreForPrompt(evalAfter, lang)} | الخسارة بالسنتي-بيدق: ${Math.round(cpLoss ?? 0)}`,
                bestMoveSan ? `أفضل نقلة حسب Stockfish: ${bestMoveSan}` : "",
                Array.isArray(pvSan) && pvSan.length > 0
                  ? `أفضل تسلسل متوقع (PV): ${pvSan.slice(0, 5).join(" ")}`
                  : "",
                facts.length > 0
                  ? `حقائق تكتيكية مستخلصة من الرقعة:\n- ${facts.join("\n- ")}`
                  : "حقائق تكتيكية: لا توجد تهديدات فورية ظاهرة على القطع.",
                "اشرح باللغة العربية الفصحى الواضحة في جملتين إلى 3 جمل كحد أقصى لماذا نجحت النقلة الملعوبة أو فشلت، وما الذي يحققه التفريع الأفضل.",
              ]
                .filter(Boolean)
                .join("\n");

      const systemInstruction =
        lang === "fr"
          ? "Vous êtes un entraîneur d'échecs expert qui explique en français clair et direct. Basez-vous uniquement sur les faits extraits de l'échiquier et les lignes de Stockfish sans inventer de coups. Répondez en 2 à 3 phrases concises et utiles sans formule d'introduction."
          : lang === "en"
            ? "You are an expert chess coach explaining in clear, direct English. Stick strictly to the extracted board facts and Stockfish lines without inventing moves. Answer in 2 to 3 focused, helpful sentences with no filler preamble."
            : "أنت مدرب شطرنج خبير يشرح باللغة العربية الفصحى السلسة والمباشرة. التزم بالحقائق المستخلصة من الرقعة وخطوط Stockfish فقط دون اختراع نقلات. أجب في جملتين إلى ثلاث جمل مركّزة ومفيدة للاعب دون مقدمات إنشائية.";

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction,
        },
      });

      const text = (response.text || "").trim();
      if (!text) {
        throw new Error("Empty response from AI coach service.");
      }

      const payload: CoachExplainResponse = {
        configured: true,
        source: "gemini",
        cached: false,
        language: lang,
        explanation: text,
        explanationAr: text,
        motifs,
      };
      setBoundedCache(coachCache, cacheKey, payload, 250);
      return res.json(payload);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : lang === "ar"
            ? "تعذّر الحصول على شرح المدرب الذكي حاليًا."
            : lang === "fr"
              ? "Impossible d'obtenir l'explication du coach IA."
              : "Could not fetch AI coach explanation.";
      const fallbackText = buildDeterministicCoachSummary({
        moveSan,
        bestMoveSan,
        classification,
        motifs,
        lang,
      });
      const fallbackPayload: CoachExplainResponse = {
        configured: true,
        source: "tactical-engine",
        language: lang,
        explanation: fallbackText,
        explanationAr: fallbackText,
        motifs,
        error: msg,
      };
      return res.json(fallbackPayload);
    }
  });

  // Phase 2: Interactive Gemini AI Chess Coach Chat with Profile Context & Google Search Grounding
  app.post("/api/coach/chat", async (req, res) => {
    const body = (req.body || {}) as {
      message?: unknown;
      profile?: unknown;
      history?: unknown;
      language?: unknown;
      courseFilters?: unknown;
    };

    const lang = normalizeCoachLanguage(body.language);
    const message =
      typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";

    if (!message) {
      return res.status(400).json({
        error:
          lang === "ar"
            ? "يرجى كتابة سؤال أو اختيار أحد المقترحات السريعة."
            : lang === "fr"
              ? "Veuillez saisir une question ou choisir une suggestion."
              : "Please enter a question or pick a quick action prompt.",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        configured: false,
        error:
          lang === "ar"
            ? "مفتاح Gemini API غير مهيأ على الخادم (Settings > Secrets)."
            : lang === "fr"
              ? "La clé API Gemini n'est pas configurée sur le serveur (Settings > Secrets)."
              : "Gemini API key is not configured on the server (Settings > Secrets).",
      });
    }

    const profile =
      body.profile &&
      typeof body.profile === "object" &&
      (body.profile as CoachPlayerProfile).id === "latest"
        ? (body.profile as CoachPlayerProfile)
        : null;

    const history = Array.isArray(body.history)
      ? (body.history as CoachChatMessage[])
      : [];

    const courseFilters =
      body.courseFilters && typeof body.courseFilters === "object"
        ? (body.courseFilters as CoachCourseFilter)
        : undefined;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const systemInstruction = buildCoachChatSystemInstruction({
        profile,
        language: lang,
        courseFilters,
      });

      const input = buildCoachInteractionInput(history, message);

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input,
        system_instruction: systemInstruction,
        tools: [{ type: "google_search" }],
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const reply = (interaction.output_text || "").trim();
      if (!reply) {
        throw new Error("Empty response from Gemini AI Coach.");
      }

      const citations = extractUrlCitationsFromSteps(interaction.steps);

      return res.json({
        configured: true,
        source: "gemini",
        language: lang,
        reply,
        citations,
      });
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      const isAuthErr =
        /PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(rawMessage);
      return res.status(isAuthErr ? 403 : 502).json({
        configured: true,
        error: isAuthErr
          ? lang === "ar"
            ? "تعذّر التحقق من مفتاح Gemini API في Settings > Secrets."
            : lang === "fr"
              ? "Échec de validation de la clé API Gemini (Settings > Secrets)."
              : "Gemini API key validation failed. Check Settings > Secrets."
          : lang === "ar"
            ? "تعذّر الاتصال بخدمة المدرب الذكي Gemini حاليًا. أعد المحاولة."
            : lang === "fr"
              ? "Impossible de joindre le coach Gemini actuellement. Réessayez."
              : "Could not reach Gemini AI Coach right now. Please try again.",
      });
    }
  });

  // Lichess Masters & Opening Explorer Proxy
  app.get("/api/explorer", async (req, res) => {
    const fen = typeof req.query.fen === "string" ? req.query.fen.trim() : "";
    if (!fen) {
      return res.status(400).json({ error: "معامل fen مطلوب." });
    }
    try {
      new Chess(fen);
    } catch {
      return res.status(400).json({ error: "صيغة FEN غير صالحة." });
    }

    const cached = explorerCache.get(fen);
    if (cached) {
      return res.json(cached);
    }

    try {
      const headers = {
        Accept: "application/json",
        "User-Agent": "MirqabChessAnalyzer/1.0",
      };

      const parseExplorerJson = (
        data: {
          white?: number;
          draws?: number;
          black?: number;
          opening?: { eco: string; name: string } | null;
          moves?: Array<{
            san: string;
            uci: string;
            white: number;
            draws: number;
            black: number;
          }>;
        },
        source: "masters" | "lichess"
      ): ExplorerResponse => {
        const moves: ExplorerMove[] = (data.moves || [])
          .slice(0, 3)
          .map((m) => {
            const total = m.white + m.draws + m.black;
            const denom = total || 1;
            return {
              san: m.san,
              uci: m.uci,
              whitePct: Math.round((m.white / denom) * 100),
              drawsPct: Math.round((m.draws / denom) * 100),
              blackPct: Math.round((m.black / denom) * 100),
              totalGames: total,
            };
          });
        const totalGames =
          (data.white || 0) + (data.draws || 0) + (data.black || 0);
        return {
          source,
          opening: data.opening ?? null,
          totalGames,
          moves,
        };
      };

      const mastersRes = await fetch(
        `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&topGames=0&moves=5`,
        { headers, signal: AbortSignal.timeout(5000) }
      );

      let result: ExplorerResponse = {
        source: "none",
        opening: null,
        totalGames: 0,
        moves: [],
      };

      if (mastersRes.ok) {
        const mastersJson = await mastersRes.json();
        const parsedMasters = parseExplorerJson(mastersJson, "masters");
        if (parsedMasters.moves.length > 0) {
          result = parsedMasters;
        }
      }

      if (result.moves.length === 0) {
        const lichessRes = await fetch(
          `https://explorer.lichess.ovh/lichess?fen=${encodeURIComponent(fen)}&speeds=blitz,rapid,classical&ratings=2000,2200,2500&topGames=0&moves=5`,
          { headers, signal: AbortSignal.timeout(5000) }
        );
        if (lichessRes.ok) {
          const lichessJson = await lichessRes.json();
          const parsedLichess = parseExplorerJson(lichessJson, "lichess");
          if (parsedLichess.moves.length > 0) {
            result = parsedLichess;
          }
        }
      }

      setBoundedCache(explorerCache, fen, result, 200);
      return res.json(result);
    } catch {
      return res.json({
        source: "none",
        opening: null,
        totalGames: 0,
        moves: [],
      } satisfies ExplorerResponse);
    }
  });

  // Lichess Syzygy 7-Piece Endgame Tablebase Proxy
  app.get("/api/tablebase", async (req, res) => {
    const fen = typeof req.query.fen === "string" ? req.query.fen.trim() : "";
    if (!fen) {
      return res.status(400).json({ error: "معامل fen مطلوب." });
    }

    let pieceCount = 32;
    try {
      const board = new Chess(fen);
      pieceCount = countBoardPieces(board);
    } catch {
      return res.status(400).json({ error: "صيغة FEN غير صالحة." });
    }

    if (pieceCount > 7) {
      return res.json({
        eligible: false,
        pieceCount,
        moves: [],
      } satisfies TablebaseResponse);
    }

    const cached = tablebaseCache.get(fen);
    if (cached) {
      return res.json(cached);
    }

    try {
      const tbRes = await fetch(
        `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "MirqabChessAnalyzer/1.0",
          },
          signal: AbortSignal.timeout(5000),
        }
      );

      if (!tbRes.ok) {
        return res.json({
          eligible: true,
          pieceCount,
          moves: [],
        } satisfies TablebaseResponse);
      }

      const data = (await tbRes.json()) as {
        category?: string;
        dtz?: number | null;
        dtm?: number | null;
        moves?: Array<{
          san: string;
          uci: string;
          category: string;
          dtz: number | null;
          dtm: number | null;
        }>;
      };

      const moves: TablebaseMove[] = (data.moves || [])
        .slice(0, 3)
        .map((m) => ({
          san: m.san,
          uci: m.uci,
          category: m.category,
          dtz: m.dtz ?? null,
          dtm: m.dtm ?? null,
        }));

      const payload: TablebaseResponse = {
        eligible: true,
        pieceCount,
        category: data.category,
        dtz: data.dtz ?? null,
        dtm: data.dtm ?? null,
        moves,
      };
      setBoundedCache(tablebaseCache, fen, payload, 200);
      return res.json(payload);
    } catch {
      return res.json({
        eligible: true,
        pieceCount,
        moves: [],
      } satisfies TablebaseResponse);
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const server = createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      configFile: path.resolve(projectRoot, "vite.config.ts"),
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPublic = path.resolve(projectRoot, "dist", "public");
    app.use(express.static(distPublic));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPublic, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}/`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
