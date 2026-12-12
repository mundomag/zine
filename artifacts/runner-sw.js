const CACHE = 'runner-v1';
const SHELL = [
  '/artifacts/runner.html',
  '/artifacts/runner.webmanifest',
  '/artifacts/icons/icon-192.png',
  '/artifacts/icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Solo tu propio dominio. Las APIs externas (clima, ADS-B, sismos, radar) van directo a la red.
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('/artifacts/runner.html')))
  );
});
