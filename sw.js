// Cambia VERSION a ogni modifica dell'app per aggiornare la copia offline.
const VERSION = 'v20';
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

// Manichino 3D: se non si scarica subito, l'app funziona lo stesso con le figure semplici.
const FILES3D = ['corpo3d.js', 'esercizi3d.js', 'corpo.bin'].map(f => f + '?v=' + VERSION.slice(1));

// Scarica solo quello che manca, cosi' una copia offline incompleta si ripara da sola.
const mancanti = async (c, l) => (await Promise.all(l.map(async f => (await c.match(f)) ? null : f))).filter(Boolean);
async function fill() {
  const c = await caches.open(CACHE);
  await c.addAll((await mancanti(c, FILES)).map(f => new Request(f, { cache: 'no-cache' })));
  await Promise.allSettled((await mancanti(c, FILES3D)).map(f => c.add(f)));
}
// Le copie delle versioni vecchie si buttano solo quando quella nuova e' completa.
async function pulisci() {
  if ((await mancanti(await caches.open(CACHE), FILES)).length) return;
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('allenamento-') && k !== CACHE).map(k => caches.delete(k)));
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(fill());
});

self.addEventListener('activate', e => {
  e.waitUntil(pulisci().catch(() => {}).then(() => self.clients.claim()));
});

// 'riempi': la pagina, appena aperta, fa completare la copia offline (una versione vecchia puo' averla svuotata).
self.addEventListener('message', e => {
  if (e.data === 'attiva') self.skipWaiting();
  if (e.data === 'riempi') e.waitUntil(fill().then(() => pulisci()).catch(() => {}));
});

// Pagina: prima la rete (così prendi sempre l'ultima versione), offline la copia salvata.
// Altri file: prima la copia salvata.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    const net = fetch(req, { cache: 'no-cache' });
    e.waitUntil(net.then(() => fill()).then(() => pulisci()).catch(() => {}));
    e.respondWith(
      net
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); } return res; })
        .catch(() => caches.open(CACHE).then(c => c.match('./')).then(hit => hit || caches.match('./')))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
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

// Tocco sulla notifica: apre l'app sull'umore di oggi.
// Lascia anche un segnale nella cache 'vai', che l'app controlla quando torna in primo piano:
// così funziona anche se iOS riprende l'app sospesa senza consegnare il messaggio.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./?vai=umore', self.registration.scope).href;
  e.waitUntil((async () => {
    try { const c = await caches.open('vai'); await c.put('vai', new Response(String(Date.now()))); } catch (_) {}
    const cs = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of cs) {
      w.postMessage({ vai: 'umore' });
      try { return await w.focus(); } catch (_) {}
    }
    return clients.openWindow(url);
  })());
});
