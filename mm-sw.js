/* Service worker de Mundo Maravilloso (alcance: todo el sitio, salvo /artifacts/, que tiene el suyo). */
const CACHE = 'mm-v1';
const SHELL = [
  '/',
  '/site.webmanifest',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      // si alguna ruta falla, no se cancela la instalación
      Promise.allSettled(SHELL.map(u => c.add(u)))
    )
  );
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
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  // Solo tu dominio (AdSense, Analytics, Substack, fuentes… van directo a la red)
  if (url.origin !== location.origin) return;
  // RUNNER tiene su propio service worker
  if (url.pathname.startsWith('/artifacts/')) return;

  // Red primero (siempre contenido fresco); si no hay internet, la copia guardada
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('/') : Response.error()))
      )
  );
});
