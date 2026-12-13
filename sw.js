const CACHE = 'direction-v8';
const ASSETS = ['./', './index.html', './drive-backup.js', './manifest.webmanifest', './icon-192.png?v=4', './icon-512.png?v=4'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(asset => new Request(asset, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('direction-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const navigation = request.mode === 'navigate';
    try {
      const response = await (navigation ? fetch(request, { cache: 'no-cache' }) : fetch(request));
      if (!navigation || response.status < 500) return response;
    } catch {
      // A network failure can still be served from the installed version.
    }
    const cache = await caches.open(CACHE);
    return await cache.match(request) || (navigation && await cache.match('./index.html')) || Response.error();
  })());
});

