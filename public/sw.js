// Offline support: pages, the app's code and data are cached, so places, heritage stories and the
// phone voice keep working without internet after the first visit.
const CACHE = "dhr-voices-v2";
/** How long a page may wait for the network before the saved copy is shown. */
const SLOW_NETWORK_MS = 3000;
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/data/heritage-translations.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/** Pages are cached by path: /place?id=a and /place?id=b are the same page. */
const pageKey = (url) => url.origin + url.pathname;

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never cache Firebase or Google APIs: Firestore keeps its own offline copy.
  if (url.origin !== location.origin) return;

  if (request.mode === "navigate") {
    // Network first for pages; offline, the saved copy of that page (or the home page).
    // On weak Wi-Fi that neither answers nor fails, the saved copy is used after a few seconds
    // (the network copy still arrives and is saved for next time).
    event.respondWith(
      (async () => {
        const saved = await caches.match(pageKey(url));
        const network = fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(pageKey(url), copy));
          }
          return response;
        });
        if (!saved)
          return network.catch(
            async () => (await caches.match("/")) || Response.error()
          );
        const slow = new Promise((resolve) =>
          setTimeout(() => resolve(saved), SLOW_NETWORK_MS)
        );
        return Promise.race([network.catch(() => saved), slow]);
      })()
    );
    return;
  }

  // Built files never change (their names carry a hash): cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Everything else (data, icons, page data for client navigation): stale-while-revalidate.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
