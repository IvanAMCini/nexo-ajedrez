/* Nexo Ajedrez - Service Worker
 * Estrategias:
 *  - Shell de la aplicacion: precache en la instalacion (cache first).
 *  - Navegacion y API: red primero con respaldo en cache (stale-while-error).
 *  - Resto de recursos: cache first con actualizacion en segundo plano.
 */
const VERSION = 'nexo-v1';
const SHELL = VERSION + '-shell';
const DATOS = VERSION + '-datos';

const RECURSOS = [
  './',
  'index.html',
  'css/estilos.css',
  'js/app.js',
  'js/engine.js',
  'js/almacen.js',
  'js/contenido.js',
  'js/api.js',
  'manifest.webmanifest',
  'api/health.json',
  'api/lessons.json',
  'api/puzzles.json',
  'assets/icono-192.png',
  'assets/icono-512.png',
  'assets/icono-180.png',
  'assets/icono-maskable-512.png',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(SHELL)
      .then((c) => c.addAll(RECURSOS.map((r) => new Request(r, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== SHELL && k !== DATOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Copia una respuesta agregando la cabecera de origen, para mostrarla en la interfaz. */
async function marcar(res, origen) {
  const cuerpo = await res.clone().blob();
  const cab = new Headers(res.headers);
  cab.set('X-Origen', origen);
  return new Response(cuerpo, { status: res.status, statusText: res.statusText, headers: cab });
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API propia: red primero, respaldo en cache para funcionar sin conexion
  if (url.pathname.includes('/api/')) {
    ev.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          const c = await caches.open(DATOS);
          c.put(req, res.clone());
          return marcar(res, 'red');
        }
        throw new Error('respuesta no valida');
      } catch {
        const guardada = await caches.match(req, { ignoreSearch: true });
        if (guardada) return marcar(guardada, 'cache');
        return new Response(JSON.stringify({ error: 'sin conexion y sin copia local', ruta: url.pathname }), {
          status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Origen': 'service-worker' },
        });
      }
    })());
    return;
  }

  // Navegacion: red primero, respaldo en el shell guardado
  if (req.mode === 'navigate') {
    ev.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(SHELL);
        c.put('index.html', res.clone());
        return res;
      } catch {
        return (await caches.match('index.html')) || (await caches.match('./')) ||
          new Response('<h1>Sin conexion</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 });
      }
    })());
    return;
  }

  // Resto: cache primero con revalidacion en segundo plano
  ev.respondWith((async () => {
    const guardada = await caches.match(req, { ignoreSearch: true });
    if (guardada) {
      fetch(req).then((res) => { if (res && res.ok) caches.open(SHELL).then((c) => c.put(req, res)); }).catch(() => {});
      return guardada;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const c = await caches.open(SHELL);
        c.put(req, res.clone());
      }
      return res;
    } catch {
      return new Response('', { status: 504 });
    }
  })());
});

/* Notificaciones: al pulsarlas se abre o se enfoca la aplicacion */
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  ev.waitUntil((async () => {
    const lista = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of lista) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  })());
});

self.addEventListener('message', (ev) => {
  if (ev.data === 'omitir-espera') self.skipWaiting();
});
