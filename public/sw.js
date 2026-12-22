// Stores the whole app for offline use. scripts/stamp.mjs fills in the two
// lines below; run "npm run stamp" after changing anything in public/.
const VERSION = "74069fb36367";
const FILES = ["fonts/barlow-400.woff2","fonts/barlow-500.woff2","fonts/barlow-600.woff2","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","./","js/app.js","js/core/backup.js","js/core/dates.js","js/core/format.js","js/core/model.js","js/core/progress.js","js/core/sports.js","js/core/stats.js","js/html.js","js/icons.js","js/main.js","js/store.js","js/ui.js","js/views/bests.js","js/views/day.js","js/views/form.js","js/views/home.js","js/views/setup.js","js/views/stats.js","js/views/weight.js","manifest.webmanifest","style.css"];

const CACHE = `sport-tracker-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sport-tracker-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const wanted = request.mode === "navigate" ? "./" : request;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(wanted, { ignoreSearch: true }))
    .then((hit) => hit ?? fetch(request)));
});
