const CACHE_NAME = 'celik-kodu-cache-v378';
const MEDIA_CACHE_NAME = 'celik-kodu-media-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/exercises-db.js',
  './js/chiefs/shared-core.js',
  './js/chiefs/bridge-customs.js',
  './js/chiefs/liaison-subchiefs.js',
  './js/chiefs/profile-chief.js',
  './js/chiefs/library-chief.js',
  './js/chiefs/history-chief.js',
  './js/chiefs/analytics-chief.js',
  './js/chiefs/generator-chief.js',
  './js/chiefs/workout-chief.js',
  './js/app.js',
  './js/garmin-tredict-bridge.js'
];

function fetchWithSwTimeout(request, fetchOpts = {}, timeoutMs = 4500) {
  const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const opts = Object.assign({}, fetchOpts);
  if (controller) opts.signal = controller.signal;
  const timer = (controller && timeoutMs > 0)
    ? setTimeout(() => { try { controller.abort(); } catch (_) {} }, timeoutMs)
    : null;
  return fetch(request, opts).finally(() => {
    if (timer !== null) clearTimeout(timer);
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS).catch((err) => {
        console.warn('Cache pre-fill warning:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key !== MEDIA_CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // POST istekleri, uzantı (chrome-extension://) istekleri, yerel köprü ve harici API çağrılarını doğrudan ağa yönlendir
  if (event.request.method !== 'GET' ||
      !/^https?:\/\//i.test(event.request.url) ||
      event.request.url.includes('127.0.0.1') ||
      event.request.url.includes('localhost') ||
      event.request.url.includes('garmin.kantarci.io') ||
      event.request.url.includes('intervals.icu') ||
      event.request.url.includes('/api/') ||
      event.request.url.includes('googleapis.com') ||
      event.request.url.includes('firebaseio.com') ||
      event.request.url.includes('identitytoolkit') ||
      event.request.url.includes('securetoken') ||
      event.request.url.includes('jsdelivr') ||
      event.request.url.includes('tesseract') ||
      event.request.url.includes('tessdata')) {
    return;
  }

  // Sayfa gezintileri (HTML) ve kod dosyaları (JS/CSS) için 4.5sn zaman aşımlı Network-First stratejisi
  if (event.request.mode === 'navigate' ||
      event.request.destination === 'document' ||
      event.request.destination === 'script' ||
      event.request.destination === 'style' ||
      event.request.url.includes('.js') ||
      event.request.url.includes('.css') ||
      event.request.url.includes('index.html')) {
    event.respondWith(
      fetchWithSwTimeout(event.request, { cache: 'no-cache' }, 4500)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(event.request).then((exact) => {
            if (exact) return exact;
            return caches.match(event.request, { ignoreSearch: true }).then((noSearch) => {
              if (noSearch) return noSearch;
              if (event.request.mode === 'navigate' || event.request.destination === 'document') {
                return caches.match('./index.html');
              }
              return undefined;
            });
          });
        })
    );
    return;
  }

  // Statik medya ve varlıklar için kalıcı MEDIA_CACHE_NAME üzerinde Cache-First stratejisi
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        return response;
      }
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200) {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(MEDIA_CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        return caches.match(event.request);
      });
    })
  );
});
