import express from "express";
import fs from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nanoid } from "nanoid";
import type { GameReviewResult } from "../../shared/chess";
import {
  fetchChessComUserGames,
  importGameFromUrl,
  ImportError,
} from "../importService";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..", "..");

// In-memory store for shared reviews (survives during session; client also persists in localStorage)
const sharedReviews = new Map<string, GameReviewResult>();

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
            res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          }
        },
      })
    );
  }

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, engine: "stockfish-18-lite-single" });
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

  app.post("/api/reviews/share", (req, res) => {
    const review = req.body?.review as GameReviewResult | undefined;
    if (!review || !review.pgn || !Array.isArray(review.moves)) {
      return res.status(400).json({ error: "بيانات المراجعة غير مكتملة." });
    }
    const shareId = review.id || nanoid(10);
    const saved: GameReviewResult = { ...review, id: shareId };
    sharedReviews.set(shareId, saved);
    // Keep memory bounded
    if (sharedReviews.size > 100) {
      const oldestKey = sharedReviews.keys().next().value;
      if (oldestKey) sharedReviews.delete(oldestKey);
    }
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
