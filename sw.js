// Service worker: guarda la app para que abra sin conexión.
// La versión y la lista las escribe tools/bump-sw.mjs (no editar a mano).
const VERSION = 'v-2929b393fd';
const FILES = ["./","index.html","styles.css","manifest.webmanifest","icons/icon.svg","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/apple-touch-icon.png","js/app.js","js/backup.js","js/dates.js","js/db.js","js/ics.js","js/phrases.js","js/plan-data.js","js/rules.js","js/songs.js","js/state.js","js/ui/charts.js","js/ui/confetti.js","js/ui/html.js","js/ui/medal.js","js/ui/onboarding.js","js/ui/photo-util.js","js/ui/plan.js","js/ui/progress.js","js/ui/run-timer.js","js/ui/settings.js","js/ui/sheet.js","js/ui/shopping.js","js/ui/summary.js","js/ui/today.js","js/ui/welcome.js"];
const CACHE = `plan-100kg-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true }) ?? (req.mode === 'navigate' ? await cache.match('./') : undefined);
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch {
      return new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
