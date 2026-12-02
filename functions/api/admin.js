// Registro completo de cambios para el administrador (requiere la clave).
// GET  /api/admin            -> últimos 1000 cambios con todos los datos
// POST /api/admin {id, estado:'revertido'|'activo', nota, tabla?:'alabanza'}  (también lista las alabanzas)
import { json, esAdmin } from '../../lib/util.js';

export async function onRequestGet({ request, env }) {
  if (!(await esAdmin(request, env))) return json({ error: 'Clave incorrecta.' }, 401);
  const { results } = await env.DB.prepare('SELECT * FROM cambios ORDER BY id DESC LIMIT 1000').all();
  const al = await env.DB.prepare('SELECT * FROM alabanza ORDER BY id DESC LIMIT 1000').all().catch(() => ({ results: [] }));
  return json(results.concat(al.results.map(r => ({ ...r, _t: 'alabanza' }))).sort((a, b) => (b.creado || '').localeCompare(a.creado || '')));
}

export async function onRequestPost({ request, env }) {
  if (!(await esAdmin(request, env))) return json({ error: 'Clave incorrecta.' }, 401);
  let b; try { b = await request.json(); } catch { return json({ error: 'Datos no válidos.' }, 400); }
  const estado = b.estado === 'activo' ? 'activo' : 'revertido';
  const tabla = b.tabla === 'alabanza' ? 'alabanza' : 'cambios';
  const r = await env.DB.prepare('UPDATE ' + tabla + ' SET estado = ?, nota_admin = ? WHERE id = ?')
    .bind(estado, String(b.nota || '').slice(0, 300), Number(b.id) || 0).run();
  return json({ ok: r.meta.changes === 1 });
}
