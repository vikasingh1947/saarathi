// Saarathi AI — Network-First Smart Service Worker (v2.2.0)
const CACHE_NAME = "saarathi-pwa-v2.2.0";
const APP_SHELL = ["./", "./index.html"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = APP_SHELL.map((p) => new URL(p, self.registration.scope).href);
    await cache.addAll(urls).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;

  const isFreshAsset =
    req.mode === "navigate" ||
    ["script", "style"].includes(req.destination) ||
    url.pathname.endsWith(".webmanifest") ||
    url.pathname.endsWith(".json");

  if (isFreshAsset) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(new Request(req, { cache: "no-store" }));
        if (fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch (_) {
        return (
          (await caches.match(req)) ||
          (req.mode === "navigate"
            ? await caches.match(new URL("./index.html", self.registration.scope).href)
            : Response.error())
        );
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE_NAME)).put(req, res.clone());
    return res;
  })());
});
