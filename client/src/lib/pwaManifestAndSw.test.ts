import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const CLIENT_PUBLIC = path.join(ROOT, "client", "public");

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(buf.subarray(0, 8).equals(pngSig)).toBe(true);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe("PWA Manifest, Icons, Service Worker & Asset Hygiene", () => {
  it("removes duplicate root public/ and keeps client/public/favicon.ico", () => {
    expect(fs.existsSync(path.join(ROOT, "public", "favicon.ico"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "public", "manifest.webmanifest"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "public", "sw.js"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "public", "pieces"))).toBe(false);
    expect(fs.existsSync(path.join(CLIENT_PUBLIC, "favicon.ico"))).toBe(true);
  });

  it("provides a valid manifest.webmanifest with standard and maskable icons plus Apple Touch Icon", () => {
    const manifestPath = path.join(CLIENT_PUBLIC, "manifest.webmanifest");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      id: string;
      name: string;
      short_name: string;
      display: string;
      orientation: string;
      theme_color: string;
      background_color: string;
      start_url: string;
      scope: string;
      lang: string;
      icons: Array<{
        src: string;
        sizes: string;
        type: string;
        purpose: string;
      }>;
    };

    expect(manifest.id).toBe("/");
    expect(manifest.name).toBe("Mirqab Chess Analyzer");
    expect(manifest.short_name).toBe("Mirqab");
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("portrait");
    expect(manifest.theme_color).toBe("#21201d");
    expect(manifest.background_color).toBe("#262522");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.lang).toBe("en");

    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      expect(["any", "maskable"]).toContain(icon.purpose);
      const diskPath = path.join(CLIENT_PUBLIC, icon.src.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      const [expectedW, expectedH] = icon.sizes.split("x").map(Number);
      expect(readPngDimensions(diskPath)).toEqual({
        width: expectedW,
        height: expectedH,
      });
    }

    const appleIconPath = path.join(CLIENT_PUBLIC, "icons", "apple-touch-icon.png");
    expect(fs.existsSync(appleIconPath)).toBe(true);
    expect(readPngDimensions(appleIconPath)).toEqual({ width: 180, height: 180 });
  });

  it("links manifest.webmanifest, theme-color, and apple-touch-icon in client/index.html", () => {
    const html = fs.readFileSync(path.join(ROOT, "client", "index.html"), "utf8");
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<meta name="theme-color" content="#21201d" />');
    expect(html).toContain('href="/icons/apple-touch-icon.png"');
  });

  it("configures sw.js with mirqab-app-v3, Stockfish CacheFirst, puzzle SWR, offline fallback, and API bypass", () => {
    const sw = fs.readFileSync(path.join(CLIENT_PUBLIC, "sw.js"), "utf8");
    expect(sw).toContain('APP_CACHE = "mirqab-app-v3"');
    expect(sw).toContain('STOCKFISH_CACHE = "mirqab-stockfish-v3"');
    expect(sw).toContain('DATA_CACHE = "mirqab-data-v3"');
    expect(sw).toContain('url.pathname.startsWith("/api/")');
    expect(sw).toContain('url.pathname.startsWith("/stockfish/")');
    expect(sw).toContain('url.pathname.startsWith("/data/puzzles/")');
    expect(sw).toContain('event.request.mode === "navigate"');
    expect(sw).toContain('caches.delete');
  });
});
