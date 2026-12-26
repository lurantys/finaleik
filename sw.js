// Keeps lid covers on the device: each one is downloaded once, then loads from
// the cache. A changed cover gets a new file name, so entries never go stale.
var CACHE = 'covers-v1';

self.addEventListener('install', function() { self.skipWaiting(); });

self.addEventListener('activate', function(e) {
  e.waitUntil(caches.keys().then(function(keys) {
    return Promise.all(keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); }));
  }).then(function() { return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname !== '/_vercel/image') return;
  e.respondWith(caches.open(CACHE).then(function(cache) {
    return cache.match(e.request, { ignoreVary: true }).then(function(hit) {
      return hit || fetch(e.request).then(function(res) {
        if (res.ok) e.waitUntil(cache.put(e.request, res.clone()).catch(function() {}));
        return res;
      });
    });
  }));
});
