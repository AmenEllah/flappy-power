// Served only by GitHub Pages, which publishes this repository unbuilt. It removes the version 1
// offline copy there, so returning players reach index.html and are sent on to the built game.
// The real service worker is generated from src/service-worker.js by vite.config.ts.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('flappy-power-')) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});
