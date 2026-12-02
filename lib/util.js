export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', ...extra } });

export async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

export async function esAdmin(request, env) {
  const t = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return !!t && !!env.ADMIN_HASH && (await sha256(t)) === env.ADMIN_HASH;
}

// Caché de 60 s en el centro de datos de Cloudflare para las lecturas públicas (/api/cambios, /api/alabanza):
// con mucho tráfico, la base de datos se consulta como mucho una vez por minuto y centro de datos.
const CACHE_S = 60;
const claveCache = url => new Request(new URL(url).origin + new URL(url).pathname, { method: 'GET' });
export async function cacheado(request, ctx, crear) {
  const c = caches.default, k = claveCache(request.url);
  const hit = await c.match(k);
  if (hit) return hit;
  const r = await crear();
  if (r.ok) {
    const guardar = new Response(r.clone().body, r);
    guardar.headers.set('cache-control', `public, max-age=${CACHE_S}`);
    ctx.waitUntil(c.put(k, guardar));
  }
  return r;
}
export const borraCache = (url, ctx) => ctx.waitUntil(caches.default.delete(claveCache(url)));
