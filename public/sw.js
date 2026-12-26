const GAME_CACHE = "nexus-rp-game-assets-v1";
const DOWNLOAD_HEADER = "x-nexus-asset-download";
const GAME_PATHS = ["/assets/", "/cities/", "/data/", "/models/", "/materials/", "/fonts/"];

function cacheKeyFor(requestUrl) {
  const url = new URL(requestUrl);
  if (url.pathname === "/") url.pathname = "/index.html";
  url.hash = "";
  return new Request(url.href, { method: "GET" });
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has(DOWNLOAD_HEADER)) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/realtime" || url.pathname === "/game-assets.json" || url.pathname === "/sw.js") return;
  const isGameAsset = url.pathname === "/" || url.pathname === "/index.html" ||
    url.pathname === "/manifest.webmanifest" || url.pathname === "/nexus-icon.svg" ||
    url.pathname === "/favicon.svg" || GAME_PATHS.some((prefix) => url.pathname.startsWith(prefix));
  if (!isGameAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(GAME_CACHE);
    const key = cacheKeyFor(request.url);
    const isAppShell = url.pathname === "/" || url.pathname === "/index.html" ||
      url.pathname === "/manifest.webmanifest" || url.pathname === "/nexus-icon.svg" || url.pathname === "/favicon.svg";
    if (isAppShell) {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put(key, fresh.clone()).catch(() => {});
        return fresh;
      } catch (error) {
        const offline = await cache.match(key);
        if (offline) return offline;
        throw error;
      }
    }
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone()).catch(() => {});
    return response;
  })());
});
