/* دومينو وطاولة — service worker: التطبيق يفتح من غير نت ويلعب لوحده */
const BUILD = '__BUILD__';
const V = 'domino-' + BUILD;
const Q = '?v=' + BUILD;
const SHELL = [
  '/',
  '/index.html',
  '/styles.css' + Q,
  '/game.js' + Q,
  '/tawla.js' + Q,
  '/skru.js' + Q,
  '/konkan.js' + Q,
  '/app.js' + Q,
  '/tawla-ui.js' + Q,
  '/skru-ui.js' + Q,
  '/konkan-ui.js' + Q,
  '/cards/back.webp',
  '/cards/joker.webp',
  '/fonts/plex-arabic-400.woff2',
  '/fonts/plex-arabic-600.woff2',
  '/fonts/plex-arabic-700.woff2',
  '/fonts/plex-latin-400.woff2',
  '/fonts/plex-latin-700.woff2',
  '/manifest.webmanifest',
  '/ice.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-180.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api') === 0 || url.pathname.indexOf('/ws') === 0) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((r) => {
        const cp = r.clone();
        caches.open(V).then((c) => c.put('/index.html', cp)).catch(() => {});
        return r;
      }).catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((r) => {
        if (r && r.ok && r.type === 'basic') {
          const cp = r.clone();
          caches.open(V).then((c) => c.put(req, cp)).catch(() => {});
        }
        return r;
      });
    })
  );
});
