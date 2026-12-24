const version = "rebirth-shell-BUILD_ID";
const files = [
  "/index.html",
  "/manifest.json",
  "/Rebirth_icon.png",
  "/icon-192.png",
  "/icon-512.png",
  ...["BUILD_ASSETS"],
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        files.map((path) => new Request(path, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("rebirth-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== "GET") return;
  const key = event.request.mode === "navigate" ? "/index.html" : url.pathname;
  if (files.includes(key))
    event.respondWith(
      caches
        .open(version)
        .then(async (cache) => (await cache.match(key)) || fetch(event.request))
        .catch(() => fetch(event.request)),
    );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/?action=checkin"));
});
