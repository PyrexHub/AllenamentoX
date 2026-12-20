// Cambia VERSION a ogni modifica dell'app per aggiornare la copia offline.
const VERSION = 'v3';
const CACHE = 'allenamento-' + VERSION;
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'fonts/fonts.css',
  'fonts/inter-latin.woff2',
  'fonts/unbounded-latin.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pagina: prima la rete (così prendi sempre l'ultima versione), offline la copia salvata.
// Altri file: prima la copia salvata.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return res; })
        .catch(() => caches.match('./'))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

// Notifica serale: arriva da GitHub Actions (vedi push/invia.js).
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || "Com'è andata oggi?", {
    body: d.body || 'Segna umore e video della giornata.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: 'serale',
    data: { url: d.url || './?vai=prod' }
  }));
});

// Tocco sulla notifica: apre l'app su Produttività.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './?vai=prod', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ vai: 'prod' }); return c.focus(); }
    return clients.openWindow(url);
  }));
});
