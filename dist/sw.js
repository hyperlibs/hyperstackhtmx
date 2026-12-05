// Hyperstack Generalized Offline-First PWA Service Worker v3
const CACHE_NAME = 'hyperstack-app-shell-v3';
const DEFAULT_SHELL_ASSETS = [
  '/',
  '/bio',
  '/manifest.json',
  '/vendor/htmx.min.js',
  '/htmx-bolt.js',
  '/htmx-offline.js',
  '/htmx-vibe.js',
  '/htmx-form.js',
  '/htmx-grid.js',
  '/appz.js',
  '/tiny-llm.js',
  '/styles.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        DEFAULT_SHELL_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'HYPERSTACK_PRECACHE' && Array.isArray(msg.urls)) {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(msg.urls.map((u) => cache.add(u).catch(() => null)))
      )
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Navigation & HTML fragment requests: Network-first with offline cache fallback
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkRes;
        })
        .catch(() => {
          return caches.match(req).then((hit) => hit || caches.match('/') || caches.match('/bio'));
        })
    );
    return;
  }

  // Static engine & asset requests: Stale-while-revalidate from app-shell cache
  event.respondWith(
    caches.match(req).then((cachedRes) => {
      const networkFetch = fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return networkRes;
      }).catch(() => cachedRes);

      return cachedRes || networkFetch;
    })
  );
});
