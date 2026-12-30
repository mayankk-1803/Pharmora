const prefix = "pharmora-shell-",
  version = prefix + "v4";
const files = [
  "/offline.html",
  "/favicon.ico",
  "/pharmora-192.png",
  "/pharmora-512.png",
  "/pharmora-maskable.png",
  "/apple-touch-icon.png",
  "/manifest.webmanifest",
  "/pharmora-192.png?v=plum",
  "/pharmora-512.png?v=plum",
  "/pharmora-maskable.png?v=plum",
  "/apple-touch-icon.png?v=plum",
  "/favicon.ico?v=plum",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        files.map(
          (path) =>
            new Request(path, {
              credentials: "omit",
              cache: "reload",
              redirect: "error",
            }),
        ),
      );
    })(),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "activate-update") e.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    url = new URL(r.url);
  if (
    r.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (files.includes(url.pathname + url.search)) {
    e.respondWith(
      caches.open(version).then(async (c) => (await c.match(r)) || fetch(r)),
    );
    return;
  }
  if (r.mode === "navigate")
    e.respondWith(
      fetch(r, { cache: "no-store" }).catch(
        async () =>
          (await (await caches.open(version)).match("/offline.html")) ||
          Response.error(),
      ),
    );
});
