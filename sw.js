// Little Words offline cache. Stores the app files and libraries on this phone.
// The speech model is cached separately by the listening library.
const CACHE = 'little-words-v3';
const SHELL = ['./', 'index.html', 'app.js', 'art.js', 'lexicon.js', 'worker.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('little-words-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const lib = /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!same && !lib) return; // model files are handled by the listening library's own cache
  if (same) {
    // Newest version when online, saved copy when offline.
    e.respondWith(caches.open(CACHE).then(async c => {
      try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) c.put(req, r.clone()); return r; }
      catch (err) { return (await c.match(req)) || (await c.match(req, { ignoreSearch: true })) || Response.error(); }
    }));
  } else {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r;
    }));
  }
});
