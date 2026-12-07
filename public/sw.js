// Guarda solo la aplicación (HTML, JS, CSS, fuentes) para que abra sin internet.
// Nunca toca las peticiones a GitHub: los datos no pasan por esta caché.
const CACHE = 'bs-app-v2'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return

  // Páginas: primero la red, para recibir versiones nuevas.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put('./', c)); return r })
        .catch(() => caches.match('./')),
    )
    return
  }
  // Recursos con nombre versionado: primero la caché.
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)) }
      return r
    })),
  )
})
