// Comentarios y sugerencias desde el pie de la web.
// POST /api/comentarios -> se guarda en D1 y, si está configurado el correo (binding CORREO), se manda al responsable.
import { json, sha256 } from '../../lib/util.js';

const TIPOS = ['Sugerencia o idea', 'Un horario está mal', 'Algo para mi parroquia o comunidad', 'Algo no funciona', 'Otro'];
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i;
const txt = (v, max) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '');

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Datos no válidos.' }, 400); }
  if (b.web) return json({ ok: true }); // campo trampa para bots
  const tipo = TIPOS.includes(b.tipo) ? b.tipo : 'Otro';
  const nombre = txt(b.nombre, 80).replace(/\s+/g, ' '), email = txt(b.email, 160).toLowerCase(), mensaje = txt(b.mensaje, 3000);
  const pagina = txt(b.pagina, 200);
  if (mensaje.length < 5) return json({ error: 'Escribe tu comentario.' }, 400);
  if (email && !EMAIL.test(email)) return json({ error: 'El email no parece válido (puedes dejarlo vacío).' }, 400);
  if (b.acepto !== true) return json({ error: 'Marca la casilla de privacidad para poder enviarlo.' }, 400);

  const ip = (await sha256('hhm:' + (request.headers.get('cf-connecting-ip') || '') + ':' + (env.ADMIN_HASH || ''))).slice(0, 24);
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM comentarios WHERE ip = ? AND creado > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')`).bind(ip).first();
  if (n >= 10) return json({ error: 'Has enviado muchos comentarios hoy. Escríbenos por correo, por favor.' }, 429);

  const r = await env.DB.prepare(`INSERT INTO comentarios (tipo, nombre, email, mensaje, pagina, ip, ua) VALUES (?,?,?,?,?,?,?) RETURNING id`)
    .bind(tipo, nombre, email, mensaje, pagina, ip, txt(request.headers.get('user-agent'), 200)).first();

  // Aviso por correo, solo si el correo está configurado en Cloudflare (Email Routing + binding CORREO)
  if (env.CORREO && env.CORREO_DE) {
    try {
      await env.CORREO.send({
        from: { email: env.CORREO_DE, name: 'Hoy hay misa' },
        ...(email ? { replyTo: email } : {}),
        subject: `[Hoy hay misa] ${tipo}${nombre ? ' · ' + nombre : ''}`,
        text: `${mensaje}\n\n— ${nombre || 'Sin nombre'}${email ? ' <' + email + '>' : ' (no ha dejado email)'}\nTipo: ${tipo}\nPágina: ${pagina || '—'}\nComentario n.º ${r.id}`,
      });
      await env.DB.prepare('UPDATE comentarios SET enviado = 1 WHERE id = ?').bind(r.id).run();
    } catch (e) { /* queda guardado en el panel aunque falle el correo */ }
  }
  return json({ ok: true }, 201);
}
