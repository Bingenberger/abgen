/*
 * Abschalter für den früheren Service Worker des digitalen Arbeitsblatts.
 *
 * Geräte, die abgen schon einmal geöffnet haben, haben noch den alten Worker mit
 * zwischengespeicherten Programmdateien. Der Browser lädt diese Datei beim
 * nächsten Besuch neu; sie löscht alle Zwischenspeicher, meldet sich ab und lädt
 * offene Fenster neu – danach kommt die App wieder direkt vom Server.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: 'window' });
      for (const client of windows) client.navigate(client.url);
    })(),
  );
});
