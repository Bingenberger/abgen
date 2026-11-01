/*
 * Service Worker für das digitale Arbeitsblatt (Phase 7.1).
 *
 * Er legt die Programmdateien und die geladenen Blätter in einen Cache, damit
 * ein Blatt auch ohne Netz weitergelöst werden kann. Gespeichert wird nur,
 * was ohnehin im Browser liegt – keine Konten, keine Namen.
 */
const CACHE = 'abgen-v2';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Nach einem Deployment die neue HTML-Datei mit ihren aktuellen Chunk-Namen laden.
  // Offline bleibt der zuletzt geladene Programmeinstieg verfügbar.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((hit) => hit ?? Response.error())),
    );
    return;
  }

  // Blätter, Schriften und Bilder: erst Netz, dann Cache.
  const cacheable =
    url.pathname.startsWith('/api/play/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/api/assets/') ||
    url.pathname.startsWith('/assets/');

  if (cacheable) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit ?? Response.error())),
    );
    return;
  }

  // Programmdateien: erst Cache, dann Netz.
  event.respondWith(
    caches
      .match(request)
      .then(
        (hit) =>
          hit ??
          fetch(request).catch(() =>
            request.mode === 'navigate' ? caches.match('/index.html') : Response.error(),
          ),
      ),
  );
});
