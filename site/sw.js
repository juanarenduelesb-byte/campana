// Plan B automático de hoyhaymisa.es.
// Si al abrir la web hoyhaymisa.es no responde en 4 s (por ejemplo, porque un operador bloquea su IP los días
// de fútbol), este service worker, que ya está instalado en el navegador de quien la visitó antes, lleva a la
// primera dirección de emergencia que responda: campana-bii.pages.dev y, si tampoco, la copia de GitHub Pages.
// No guarda nada en caché: con conexión normal todo va directo a la red, como sin service worker.
const ESPERA = 4000;
const PUERTAS = [
  { prueba: 'https://campana-bii.pages.dev/dominio.js', base: 'https://campana-bii.pages.dev' },
  { prueba: 'https://juanarenduelesb-byte.github.io/campana/dominio.js', base: 'https://juanarenduelesb-byte.github.io/campana' },
];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

function conTiempo(url, opts, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  return fetch(url, { ...opts, signal: c.signal }).finally(() => clearTimeout(t));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.mode !== 'navigate' || new URL(req.url).hostname !== 'hoyhaymisa.es') return;
  e.respondWith((async () => {
    try { return await conTiempo(req, {}, ESPERA); }
    catch (err) {
      const u = new URL(req.url);
      for (const p of PUERTAS) {
        try {
          await conTiempo(p.prueba + '?ping=' + Date.now(), { mode: 'no-cors', cache: 'no-store' }, 3000);
          return Response.redirect(p.base + u.pathname + (u.search ? u.search + '&' : '?') + 'desde=sw', 302);
        } catch (e2) {}
      }
      return fetch(req); // ninguna puerta responde: se deja al navegador mostrar su error
    }
  })());
});
