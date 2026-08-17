// Service Worker – Lega Ronchese PWA
const CACHE_VERSION = 'lr-v26';
const SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './formazioni.js',
  './manifest.json',
  './loghi/logo-lega-ronchese-app.png',
  './loghi/logo-lega-ronchese-monogramma.png',
  './loghi/logo-lega-ronchese-orizzontale-sfondo-bianco.png',
  './loghi/logo-lega-ronchese-verticale.png',
  './loghi/logo-lega-ronchese-compatto.png'
];

// =============================================
// INSTALL: mette in cache i file della shell
// =============================================
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(cache => {
      // addAll fallisce se anche un solo file manca — usiamo Promise.allSettled
      return Promise.allSettled(
        SHELL_FILES.map(url =>
          cache.add(url).catch(err => console.warn('[SW] Cache miss:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

// =============================================
// ACTIVATE: rimuove vecchie cache
// =============================================
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_VERSION)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// =============================================
// FETCH: network-first per i dati, cache-first per la shell
// =============================================
self.addEventListener('fetch', event => {
  // Ignora richieste non-GET (Safari può inviare POST per beacon ecc.)
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Dati dinamici (CSV, Excel, font, API esterne): sempre network-first
  const isDynamic =
    url.pathname.endsWith('.csv') ||
    url.pathname.endsWith('.xlsx') ||
    url.hostname !== self.location.hostname;

  if (isDynamic) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
    return;
  }

  // Shell: cache-first con fallback network
  event.respondWith(
    caches.match(event.request).then(cached => {
      return cached || fetch(event.request).then(response => {
        if (response && response.status === 200) {
          caches.open(CACHE_VERSION).then(cache => {
            cache.put(event.request, response.clone());
          });
        }
        return response;
      });
    })
  );
});