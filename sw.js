/* MockData · service worker: la web funciona sin conexión y se puede instalar como aplicación.
   Solo guarda en caché ficheros de este mismo sitio; nunca habla con otros servidores.
   Al publicar, scripts/build-sw.js rellena VERSION y PRECACHE con todos los ficheros del sitio (ver .github/workflows/pages.yml);
   en local se queda con esta lista mínima y el resto se guarda la primera vez que se pide. */
const VERSION = 'dev';
const PRECACHE = ['./', './index.html', './manifest.webmanifest'];
const CACHE = 'mockdata-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mockdata-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // La página: primero la red (así se ve la última versión), y la copia guardada si no hay conexión.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('./', copy))); }
          return res;
        })
        .catch(() => caches.match('./').then((hit) => hit || Response.error())),
    );
    return;
  }
  // El resto (CSS, JS, iconos): la copia guardada; si no está, la red, y se guarda para la próxima vez.
  // ignoreSearch: los ?v= de index.html no cambian el fichero; cada publicación trae una caché nueva.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.status !== 206) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); }
      return res;
    })),
  );
});
