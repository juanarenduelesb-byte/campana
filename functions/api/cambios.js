// Horarios aportados por usuarios.
// GET  /api/cambios  -> último cambio activo de cada iglesia (solo datos públicos)
// POST /api/cambios  -> registra un cambio (nombre, email, rol, motivo y declaración obligatorios)
import { json, cacheado, borraCache, sha256 } from '../../lib/util.js';

const ROLES = ['Párroco o sacerdote', 'Secretaría parroquial', 'Miembro de la comunidad', 'Feligrés', 'Otro'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i;

function lista(a) {
  if (!Array.isArray(a) || a.length > 12 || !a.every(t => typeof t === 'string' && HORA.test(t))) throw 0;
  return [...new Set(a)].sort();
}
function temporada(t) {
  if (!t || !Array.isArray(t.lab) || t.lab.length !== 5) throw 0;
  return { lab: t.lab.map(lista), visp: lista(t.visp), fest: lista(t.fest) };
}
const txt = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export async function onRequestGet(ctx) {
  return cacheado(ctx.request, ctx, () => leer(ctx.env));
}
async function leer(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, iglesia, tipo, h, obs, base, autor, rol, motivo, creado FROM cambios
     WHERE id IN (SELECT MAX(id) FROM cambios WHERE estado = 'activo' GROUP BY iglesia)`).all();
  const out = {};
  for (const r of results) out[r.iglesia] = { ...r, h: JSON.parse(r.h) };
  return json(out, 200, { 'cache-control': 'public, max-age=30' });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  borraCache(request.url, ctx);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Datos no válidos.' }, 400); }
  if (b.web) return json({ ok: true }); // campo trampa para bots
  let h;
  try { h = { inv: temporada(b.h && b.h.inv), ver: temporada(b.h && b.h.ver) }; }
  catch { return json({ error: 'Revisa las horas: usa el formato 09:30.' }, 400); }
  const iglesia = txt(b.iglesia, 80), nombre_iglesia = txt(b.nombre_iglesia, 200);
  const tipo = b.tipo === 'correccion' ? 'correccion' : 'nuevo';
  const obs = txt(b.obs, 500), autor = txt(b.autor, 80), email = txt(b.email, 160).toLowerCase();
  const rol = ROLES.includes(b.rol) ? b.rol : '', motivo = txt(b.motivo, 600);
  const base = typeof b.base === 'string' ? b.base.slice(0, 8000) : '';
  const vacio = ['inv', 'ver'].every(s => !h[s].visp.length && !h[s].fest.length && h[s].lab.every(x => !x.length));
  if (!/^[\w.-]{1,80}$/.test(iglesia) || !nombre_iglesia) return json({ error: 'Iglesia no válida.' }, 400);
  if (vacio && !obs) return json({ error: 'Pon al menos una hora de misa o una observación.' }, 400);
  if (autor.length < 3) return json({ error: 'Escribe tu nombre y apellido.' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'El email no parece válido.' }, 400);
  if (!rol) return json({ error: 'Indica tu relación con la iglesia.' }, 400);
  if (motivo.length < (tipo === 'correccion' ? 20 : 10))
    return json({ error: tipo === 'correccion' ? 'Explica con más detalle por qué el horario anterior está mal y de dónde sacas el nuevo.' : 'Cuenta de dónde sacas el horario.' }, 400);
  if (b.acepto !== true) return json({ error: 'Tienes que marcar la declaración.' }, 400);

  const ipRaw = request.headers.get('cf-connecting-ip') || '';
  const ip = (await sha256('hhm:' + ipRaw + ':' + (env.ADMIN_HASH || ''))).slice(0, 24);
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM cambios WHERE ip = ? AND creado > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')`).bind(ip).first();
  if (n >= 15) return json({ error: 'Has enviado muchos cambios hoy. Vuelve a intentarlo mañana.' }, 429);

  const r = await env.DB.prepare(
    `INSERT INTO cambios (iglesia, nombre_iglesia, tipo, h, obs, base, autor, email, rol, motivo, ip, ua)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id, creado`)
    .bind(iglesia, nombre_iglesia, tipo, JSON.stringify(h), obs, base, autor, email, rol, motivo, ip, txt(request.headers.get('user-agent'), 200)).first();
  return json({ ok: true, cambio: { id: r.id, iglesia, tipo, h, obs, base, autor, rol, motivo, creado: r.creado } }, 201);
}
