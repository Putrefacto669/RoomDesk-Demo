// ==========================================================================
// MODO SIN CONEXIÓN DE LA DEMO
// Después de abrir la demo una vez con internet, sus archivos quedan guardados
// en el navegador y la demo sigue funcionando sin conexión. Los datos ya se
// guardan en el navegador (localStorage), así que no hace falta nada más.
// ==========================================================================
const CACHE = 'roomdesk-demo-v1';
const PAGES = ['./', './index.html', './panel.html'];

// Archivos que usan las páginas: se sacan del HTML para no mantener una lista a mano.
async function assetsOf(html, base) {
  const urls = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const u = new URL(m[1], base);
    // Se saltan enlaces externos y las "preconexiones" a servidores (https://fonts.gstatic.com, sin archivo).
    const external = u.origin !== new URL(base).origin;
    if (/^https?:$/.test(u.protocol) && !/wa\.me|mailto:|roomdesk\.lat|osk-tech/.test(u.href) && !(external && (u.pathname === '/' || u.pathname === ''))) urls.add(u.href);
  }
  return [...urls];
}

// Guarda una dirección; las fotos y fuentes de otros sitios se piden sin CORS si hace falta.
async function store(cache, url) {
  try {
    let res = await fetch(url, { cache: 'reload' });
    if (!res.ok) throw new Error(res.status);
    await cache.put(url, res);
    await prune(cache, url);
  } catch (e) {
    try { const res = await fetch(url, { mode: 'no-cors' }); await cache.put(url, res); } catch (err) { /* sin conexión: se intenta la próxima vez */ }
  }
}

// Al guardar "script.js?v=36" se borra "script.js?v=35": solo queda la versión nueva.
async function prune(cache, url) {
  const u = new URL(url);
  if (u.origin !== self.location.origin || !u.search) return;
  for (const req of await cache.keys()) {
    const k = new URL(req.url);
    if (k.origin === u.origin && k.pathname === u.pathname && k.search !== u.search) await cache.delete(req);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const page of PAGES) {
      try {
        const res = await fetch(page, { cache: 'reload' });
        if (!res.ok) continue;
        const html = await res.clone().text();
        await cache.put(new URL(page, self.registration.scope).href, res);
        for (const url of await assetsOf(html, new URL(page, self.registration.scope).href)) await store(cache, url);
      } catch (e) { /* se completa cuando la página avise qué cargó */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key.startsWith('roomdesk-demo')) await caches.delete(key);
    await self.clients.claim();
  })());
});

// La página avisa qué archivos cargó (fotos, fuentes, video) para guardarlos también.
self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'warm') return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of event.data.urls || []) {
      if (!/^https?:/.test(url) || await cache.match(url)) continue;
      await store(cache, url);
    }
  })());
});

const isPage = req => req.mode === 'navigate';
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !/^https?:/.test(req.url) || req.headers.has('range')) return;
  if (isPage(req)) {
    // Páginas: primero internet (para tener la última versión); si no hay, la guardada.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([fetch(req), new Promise((_, ko) => setTimeout(() => ko(new Error('lento')), 4000))]);
        if (res.ok) cache.put(req.url.split('#')[0], res.clone());
        return res;
      } catch (e) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match(new URL('./index.html', self.registration.scope).href)) || Response.error();
      }
    })());
    return;
  }
  // Archivos: lo guardado al instante y, si hay internet, se actualiza por detrás.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const update = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).then(() => prune(cache, req.url));
      return res;
    }).catch(() => null);
    if (hit) { event.waitUntil(update); return hit; }
    return (await update) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
  })());
});
