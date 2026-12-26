// Versioning note: Bump CACHE_NAME (e.g. mirqab-stockfish-v3) whenever
// upgrading the `stockfish` package or changing PRECACHE_ASSETS so clients
// purge old WASM/JS files on activate and never stay pinned to a stale engine.
const CACHE_NAME = "mirqab-stockfish-v2";
const PRECACHE_ASSETS = [
  "/stockfish/stockfish-18-lite-single.js",
  "/stockfish/stockfish-18-lite-single.wasm",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            fetch(url, { cache: "default" }).then((res) => {
              if (res && res.ok) {
                return cache.put(url, res.clone());
              }
              return undefined;
            })
          )
        )
      )
      .catch(() => undefined)
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("mirqab-stockfish-") && k !== CACHE_NAME)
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
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/stockfish/")) return;

  // Stale-while-revalidate: serve cached engine immediately while checking for
  // updated bytes in the background so future Stockfish upgrades never get stuck.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      const networkFetch = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            cache
              .put(event.request, networkResponse.clone())
              .catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() => undefined);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      const fresh = await networkFetch;
      if (fresh) return fresh;
      return new Response("Offline", { status: 503, statusText: "Offline" });
    })
  );
});
