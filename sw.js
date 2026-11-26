// Guarda la app en el celular para que abra sin señal.
// Al cambiar cualquier archivo de la app, subí el número de versión para que los celulares se actualicen.
const CACHE = 'obs-pr-v2';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './logo.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function conTope(promesa, ms) {
  return Promise.race([promesa, new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), ms))]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // el servidor de Google va directo por la red

  // Páginas: intenta la red (máx. 3 s, por si la señal es débil) y si no, la copia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      conTope(fetch(req), 3000)
        .then(res => { const copia = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copia)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Resto de archivos: responde con la copia guardada y la actualiza en segundo plano.
  e.respondWith(
    caches.match(req).then(guardado => {
      const red = fetch(req).then(res => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return res;
      }).catch(() => guardado);
      return guardado || red;
    })
  );
});
