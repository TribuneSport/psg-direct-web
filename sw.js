// Réseau d'abord ; la copie enregistrée ne sert que hors connexion.
const CACHE = "psg-v2";
const DATA = ["/api/live-score", "/api/match-center", "/api/calendar", "/api/standings", "/api/articles", "/api/scorers"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      const page = await fetch("/", { cache: "no-store" });
      const html = await page.clone().text();
      await cache.put("/", page);
      const scripts = [...html.matchAll(/src="(\/_expo\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll(scripts);
    })
  );
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.search.includes("secret=")) return;
  if (url.pathname.startsWith("/api/") && !DATA.some((p) => url.pathname.startsWith(p))) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return res;
      })
      .catch(async () => (await caches.match(e.request)) || Response.error())
  );
});

self.addEventListener("push", (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || "PSG Direct", {
      body: data.body || "",
      icon: "/icon-192.png",
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow("/")))
  );
});
