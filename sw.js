/* ============ sw.js — para poder instalar el juego como app ============
 * - Código del juego (html, js, css): primero la red, así cada actualización
 *   llega al momento; si no hay conexión, la última copia guardada.
 * - Sprites Pokémon: primero la red (cambian con shinies y skins); la caché
 *   sólo para jugar sin conexión. Iconos y fuente: caché primero.
 * - Firebase y demás servicios de fuera no se tocan.
 */
const CODE = 'ps-code-v3', ART = 'ps-art-v3';
// Tope de espera a la red antes de tirar de la copia guardada (conexión móvil colgada).
const NET_MS = 4000;
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
// Guarda sin crecer sin límite: la clave es la URL SIN ?v= / ?r= (cada despliegue pisaba la copia anterior
// en vez de acumular una nueva) y los fallos de cuota se ignoran.
const pathOf = req => { const u = new URL(req.url); u.search = ''; return u.href; };
// Clave = ruta + ?v= (sin ?r= ni ?t=): una versión nueva NO reutiliza la copia vieja.
const keyOf = req => { const u = new URL(req.url); const v = u.searchParams.get('v'); u.search = v ? '?v=' + v : ''; return u.href; };
// Al guardar se borran las demás versiones de la misma ruta: la caché no crece con cada despliegue.
// Sólo respuestas completas (200) y no pedidas por rango: Cache.put lanza con 206 (parcial) y con Range
// (audio/vídeo del navegador), y ese rechazo salía como "Uncaught (in promise)" en la consola.
const cacheable = (req, res) => res.status === 200 && !req.headers.has('range');
const put = (cache, req, res) => !cacheable(req, res) ? Promise.resolve() : cache.then(async c => { await c.delete(pathOf(req), { ignoreSearch: true }); await c.put(keyOf(req), res); }).catch(() => {});

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CODE).then(c => c.addAll(['./', './index.html', './css/style.css', './manifest.webmanifest'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CODE && k !== ART).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\/assets\/pokemon\//.test(url.pathname)) {
    // Las hojas llevan ?v=<huella>: la versión exacta no cambia, así que primero la copia (rápido y sin red).
    // Los reintentos (?r=n) siempre van a la red y no se guardan.
    const retry = url.searchParams.has('r');
    e.respondWith((async () => {
      const c = await caches.open(ART).catch(() => null);
      if (!retry && url.searchParams.has('v') && c) { const hit = await c.match(keyOf(req)); if (hit) return hit; }
      try {
        const res = await withTimeout(fetch(req), 15000);
        if (cacheable(req, res) && !retry) e.waitUntil(put(Promise.resolve(c), req, res.clone()));
        return res;
      } catch (err) {
        const hit = c && (await c.match(keyOf(req)) || await c.match(pathOf(req), { ignoreSearch: true }));
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }
  const art = /\/assets\/(icons|fonts)\//.test(url.pathname);
  if (art) {
    e.respondWith(caches.open(ART).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (cacheable(req, res)) c.put(req, res.clone()).catch(() => {});
      return res;
    }));
    return;
  }
  // version.json se pide con ?t=Date.now() cada 5 min: no se guarda (llenaba la caché de entradas únicas).
  const noStore = /\/version\.json$/.test(url.pathname);
  e.respondWith(withTimeout(fetch(req), NET_MS * 2).then(res => {
    if (cacheable(req, res) && !noStore) e.waitUntil(put(caches.open(CODE), req, res.clone()));
    return res;
  }).catch(async () => {
    // Sin red: la copia guardada. La página de inicio sólo sirve de respaldo
    // al abrir la web (nunca en lugar de un script o una imagen).
    const hit = await caches.match(keyOf(req)) || await caches.match(pathOf(req), { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
    return Response.error();
  }));
});
