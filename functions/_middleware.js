// Solo se ejecuta para /api/* (ver site/_routes.json): las páginas son estáticas.
// La redirección de www y de pages.dev la hace site/dominio.js en el navegador.
// Además permite que la copia de emergencia en GitHub Pages (juanarenduelesb-byte.github.io/campana)
// lea y envíe horarios, alabanzas y comentarios a esta API (CORS). Retiros y administración no se abren a otros orígenes.
const ESPEJO = 'https://juanarenduelesb-byte.github.io';
const ABIERTO = /^\/api\/(cambios|alabanza|comentarios)$/;

export async function onRequest(ctx) {
  const req = ctx.request, u = new URL(req.url), origen = req.headers.get('origin');
  const cors = origen === ESPEJO && ABIERTO.test(u.pathname);
  if (cors && req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'access-control-allow-origin': ESPEJO, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
  }
  const res = await ctx.next();
  if (!cors) return res;
  const r = new Response(res.body, res);
  r.headers.set('access-control-allow-origin', ESPEJO);
  r.headers.append('vary', 'origin');
  return r;
}
