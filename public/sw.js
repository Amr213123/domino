/* دومينو أونلاين — service worker: التطبيق يفتح من غير نت ويلعب لوحده */
const V = 'domino-v11';
const SHELL = [
  '/',
  '/index.html',
  '/styles.css?v=11',
  '/game.js?v=11',
  '/tawla.js?v=11',
  '/skru.js?v=11',
  '/app.js?v=11',
  '/tawla-ui.js?v=11',
  '/skru-ui.js?v=11',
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
