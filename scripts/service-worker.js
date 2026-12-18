/* global CACHE, ASSETS */
// Updates wait until every old tab closes. Never replace assets underneath an active lesson.
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("squarelark-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data === "CACHE_STATUS" && event.ports[0]) {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const complete = (await Promise.all(ASSETS.map(url => cache.match(url)))).every(Boolean);
      event.ports[0].postMessage({ ready: complete, version: CACHE });
    })());
  }
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request, { ignoreSearch: true });
    // A cached response URL drops the bootstrap fragment read by the dedicated worker.
    if (cached && event.request.destination === "worker") return new Response(cached.body, cached);
    if (cached) return cached;
    if (event.request.mode === "navigate" && url.pathname === "/") return await cache.match("/") || fetch(event.request);
    return fetch(event.request);
  })());
});
