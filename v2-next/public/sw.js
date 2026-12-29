const CACHE_NAME = 'celik-kodu-v2-shell-v1';
const LEGACY_CACHE_PREFIX = 'celik-kodu-cache-v';
const V2_CACHE_PREFIX = 'celik-kodu-v2-';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(LEGACY_CACHE_PREFIX) ||
                (key.startsWith(V2_CACHE_PREFIX) && key !== CACHE_NAME)
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Strictly network-first for HTML navigations so rollback to v1 is never trapped.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => networkResponse)
        .catch(() =>
          caches.match(event.request).then(
            (cached) =>
              cached ||
              new Response('Çevrimdışı bağlantı. Lütfen internet bağlantınızı kontrol edin.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              })
          )
        )
    );
  }
});
