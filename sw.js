const CACHE_NAME = "kaiwo-estimate-v99";
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=19-estimate-audit",
  "/contract-preview.jsx?v=6-whole-quote",
  "/app.jsx?v=98-estimate-audit",
  "/note-utils.js?v=15",
  "/editable-text-utils.js?v=2",
  "/unit-utils.js?v=5",
  "/item-enabled-utils.js?v=4",
  "/flooring-rows-utils.js?v=1",
  "/area-utils.js?v=4",
  "/estimate-display-utils.js?v=34-contiguous-space",
  "/estimate-audit.js?v=1",
  "/profit-utils.js?v=3",
  "/pdf-export-utils.js?v=9-totals",
  "/manifest.webmanifest",
  "/icons/app-icon.svg",
  "/vendor/jszip.min.js",
  "/vendor/html2canvas.min.js",
  "/vendor/jspdf.umd.min.js",
  "/assets/estimate-template.ods"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/index.html")))
  );
});
