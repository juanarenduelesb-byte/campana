// Misas y oraciones de alabanza, aportadas y corregidas por la gente.
// GET  /api/alabanza  -> entradas activas (solo datos públicos)
// POST /api/alabanza  -> nueva entrada, corrección (sustituye: id) o baja (sustituye: id, baja: true)
import { json, cacheado, borraCache, sha256 } from '../../lib/util.js';

const ROLES = ['Párroco o sacerdote', 'Secretaría parroquial', 'Miembro de la comunidad', 'Feligrés', 'Otro'];
const TIPOS = ['misa', 'oracion', 'otra'];
const FREC = ['semanal', '1', '2', '3', '4', 'ultimo', 'varia'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i;
const txt = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const PUB = 'id, iglesia, nombre_iglesia, localidad, lat, lon, tipo, dia, frec, hora, nota, autor, rol, motivo, sustituye, creado';

export async function onRequestGet(ctx) {
  return cacheado(ctx.request, ctx, () => leer(ctx.env));
}
async function leer(env) {
  const { results } = await env.DB.prepare(`SELECT ${PUB} FROM alabanza WHERE estado = 'activo' ORDER BY id`).all();
  return json(results, 200, { 'cache-control': 'public, max-age=30' });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  borraCache(request.url, ctx);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Datos no válidos.' }, 400); }
  if (b.web) return json({ ok: true }); // campo trampa para bots
  const autor = txt(b.autor, 80), email = txt(b.email, 160).toLowerCase(), motivo = txt(b.motivo, 600);
  const rol = ROLES.includes(b.rol) ? b.rol : '';
  if (autor.length < 3) return json({ error: 'Escribe tu nombre y apellido.' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'El email no parece válido.' }, 400);
  if (!rol) return json({ error: 'Indica tu relación con la iglesia.' }, 400);
  if (motivo.length < 10) return json({ error: 'Cuenta un poco más: ¿de dónde sacas el dato?' }, 400);
  if (b.acepto !== true) return json({ error: 'Tienes que marcar la declaración.' }, 400);

  const ip = (await sha256('hhm:' + (request.headers.get('cf-connecting-ip') || '') + ':' + (env.ADMIN_HASH || ''))).slice(0, 24);
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM alabanza WHERE ip = ? AND creado > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')`).bind(ip).first();
  if (n >= 15) return json({ error: 'Has enviado muchos cambios hoy. Vuelve a intentarlo mañana.' }, 429);
  const ua = txt(request.headers.get('user-agent'), 200);

  let prev = null;
  if (b.sustituye != null) {
    prev = await env.DB.prepare(`SELECT * FROM alabanza WHERE id = ? AND estado = 'activo'`).bind(Number(b.sustituye) || 0).first();
    if (!prev) return json({ error: 'Esa entrada ya no existe: recarga la página.' }, 404);
  }

  // Baja: «ya no se celebra»
  if (prev && b.baja === true) {
    await env.DB.prepare(`UPDATE alabanza SET estado = 'retirado', nota_admin = ? WHERE id = ?`)
      .bind(`Retirada por ${autor} (${email}, ${rol}): ${motivo}`.slice(0, 900), prev.id).run();
    await env.DB.prepare(`INSERT INTO alabanza (iglesia, nombre_iglesia, localidad, lat, lon, tipo, dia, frec, hora, nota, autor, email, rol, motivo, sustituye, estado, ip, ua)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'baja', ?, ?)`)
      .bind(prev.iglesia, prev.nombre_iglesia, prev.localidad, prev.lat, prev.lon, prev.tipo, prev.dia, prev.frec, prev.hora, prev.nota, autor, email, rol, motivo, prev.id, ip, ua).run();
    return json({ ok: true, baja: prev.id });
  }

  const iglesia = prev ? prev.iglesia : txt(b.iglesia, 80);
  const nombre = prev ? prev.nombre_iglesia : txt(b.nombre_iglesia, 200);
  const localidad = prev ? prev.localidad : txt(b.localidad, 120);
  const lat = prev ? prev.lat : Number(b.lat), lon = prev ? prev.lon : Number(b.lon);
  const tipo = TIPOS.includes(b.tipo) ? b.tipo : '', frec = FREC.includes(String(b.frec)) ? String(b.frec) : '';
  const dia = Number(b.dia), hora = txt(b.hora, 5), nota = txt(b.nota, 400);
  if (!/^[\w.-]{1,80}$/.test(iglesia) || !nombre || !(lat > 27 && lat < 44.5 && lon > -19 && lon < 5)) return json({ error: 'Elige la iglesia.' }, 400);
  if (!tipo) return json({ error: 'Indica si es misa u oración.' }, 400);
  if (!(Number.isInteger(dia) && dia >= 0 && dia <= 6)) return json({ error: 'Elige el día.' }, 400);
  if (!frec) return json({ error: 'Indica cada cuánto se celebra.' }, 400);
  if (!HORA.test(hora)) return json({ error: 'Escribe la hora así: 20:30.' }, 400);

  const r = await env.DB.prepare(`INSERT INTO alabanza (iglesia, nombre_iglesia, localidad, lat, lon, tipo, dia, frec, hora, nota, autor, email, rol, motivo, sustituye, ip, ua)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING ${PUB}`)
    .bind(iglesia, nombre, localidad, lat, lon, tipo, dia, frec, hora, nota, autor, email, rol, motivo, prev ? prev.id : null, ip, ua).first();
  if (prev) await env.DB.prepare(`UPDATE alabanza SET estado = 'sustituido' WHERE id = ?`).bind(prev.id).run();
  return json({ ok: true, item: r }, 201);
}
