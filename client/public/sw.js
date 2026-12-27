// Mirqab Chess Analyzer Service Worker
// Bump APP_CACHE / STOCKFISH_CACHE / DATA_CACHE versions when changing precached shell or engine binaries.
const APP_CACHE = "mirqab-app-v3";
const STOCKFISH_CACHE = "mirqab-stockfish-v3";
const DATA_CACHE = "mirqab-data-v3";
const ACTIVE_CACHES = new Set([APP_CACHE, STOCKFISH_CACHE, DATA_CACHE]);

const PRECACHE_APP_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const PRECACHE_STOCKFISH_ASSETS = [
  "/stockfish/stockfish-18-lite-single.js",
  "/stockfish/stockfish-18-lite-single.wasm",
];

async function safePrecache(cacheName, urls) {
  try {
    const cache = await caches.open(cacheName);
    await Promise.allSettled(
      urls.map(async (url) => {
        try {
          const response = await fetch(url, { cache: "default" });
          if (response && response.ok) {
            await cache.put(url, response.clone());
          }
        } catch {
          // Ignore individual offline precache misses so install succeeds cleanly
        }
      })
    );
  } catch {
    // Ignore CacheStorage restrictions
  }
}

async function cacheFirst(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const putPromise = cache.put(request, response.clone()).catch(() => undefined);
      if (event) event.waitUntil(putPromise);
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    if (event) event.waitUntil(networkPromise);
    return cached;
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response("Offline", { status: 503, statusText: "Offline" });
}

async function networkFirstNavigation(request, event) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(request);
    const contentType = response.headers.get("content-type") || "";
    if (response && response.ok && contentType.includes("text/html")) {
      const putPromise = cache.put("/", response.clone()).catch(() => undefined);
      if (event) event.waitUntil(putPromise);
    }
    return response;
  } catch {
    const fallback = (await cache.match(request)) || (await cache.match("/"));
    if (fallback) return fallback;
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

function isDevViteRequest(pathname) {
  return (
    pathname.startsWith("/@") ||
    pathname.startsWith("/src/") ||
    pathname.startsWith("/node_modules/") ||
    pathname.startsWith("/__vite")
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    Promise.all([
      safePrecache(APP_CACHE, PRECACHE_APP_ASSETS),
      safePrecache(STOCKFISH_CACHE, PRECACHE_STOCKFISH_ASSETS),
    ])
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("mirqab-") && !ACTIVE_CACHES.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
      .catch(() => undefined)
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Cache Google Fonts if requested on the client while offline
  if (
    url.origin === "https://fonts.googleapis.com" ||
    url.origin === "https://fonts.gstatic.com"
  ) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const response = await fetch(event.request);
          if (response && (response.ok || response.type === "opaque")) {
            cache.put(event.request, response.clone()).catch(() => undefined);
          }
          return response;
        } catch {
          return new Response("", { status: 504, statusText: "Offline" });
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Never intercept API calls — allow client offline fallbacks to handle failures cleanly
  if (url.pathname.startsWith("/api/")) return;

  // Do not interfere with Vite dev transforms
  if (isDevViteRequest(url.pathname)) return;

  // 1. Stockfish WASM / JS engine: CacheFirst
  if (url.pathname.startsWith("/stockfish/")) {
    event.respondWith(cacheFirst(event.request, STOCKFISH_CACHE, event));
    return;
  }

  // 2. Lazy Puzzle Seed Shards & extra puzzle JSON: StaleWhileRevalidate
  if (
    url.pathname.startsWith("/data/puzzles/") ||
    url.pathname === "/data/puzzles-extra.json"
  ) {
    event.respondWith(staleWhileRevalidate(event.request, DATA_CACHE, event));
    return;
  }

  // 3. App Shell Navigation: NetworkFirst with cached '/' fallback when offline
  if (event.request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(event.request, event));
    return;
  }

  // 4. Immutable hashed bundles & brand icons/pieces/avatars: CacheFirst
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/pieces/") ||
    url.pathname.startsWith("/coach/") ||
    url.pathname === "/favicon.ico"
  ) {
    event.respondWith(cacheFirst(event.request, APP_CACHE, event));
    return;
  }

  // 5. Remaining static JS/CSS/fonts/webmanifest: StaleWhileRevalidate
  if (
    url.pathname === "/manifest.webmanifest" ||
    /\.(?:js|css|woff2?|png|svg|ico|webp)$/i.test(url.pathname)
  ) {
    event.respondWith(staleWhileRevalidate(event.request, APP_CACHE, event));
  }
});
