// Lleva a todos al dominio propio, https://hoyhaymisa.es, conservando la ruta (el #… lo conserva el navegador).
// - www.hoyhaymisa.es → siempre.
// - campana-bii.pages.dev (la dirección antigua) → solo cuando ACTIVO sea true, es decir, cuando hoyhaymisa.es ya responda;
//   antes rompería los enlaces que ya circulan. Las vistas previas (xxx.campana-bii.pages.dev) no se tocan.
// Solo se aplica a páginas (ver site/_routes.json): los archivos estáticos no pasan por aquí y la API nunca se redirige.
const ACTIVO = false; // desactivado unas horas: algunos proveedores aún guardan en caché que el dominio no existía
const DOMINIO = 'https://hoyhaymisa.es';

export async function onRequest(ctx) {
  const u = new URL(ctx.request.url), m = ctx.request.method;
  const host = u.hostname;
  if ((m === 'GET' || m === 'HEAD') && !u.pathname.startsWith('/api/') &&
      (host === 'www.hoyhaymisa.es' || (ACTIVO && host === 'campana-bii.pages.dev'))) {
    return new Response(null, { status: 301, headers: { location: DOMINIO + u.pathname + u.search, 'cache-control': 'public, max-age=3600' } });
  }
  return ctx.next();
}
