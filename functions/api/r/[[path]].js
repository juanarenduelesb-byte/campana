// API de Retiros: cuentas, retiros, inscripciones, curas, espacios, reservas, mensajes y calendarios.
// Todo bajo /api/r/… Sesión por cookie HttpOnly. Las fotos se guardan en D1.
import { json, sha256, esAdmin } from '../../../lib/util.js';

const ROLES = ['asistente', 'organizador', 'cura', 'espacio'];
const ROL_TXT = { asistente: 'Asistente', organizador: 'Organizador', cura: 'Sacerdote', espacio: 'Espacio' };
const FH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;   // fecha y hora local
const FD = /^\d{4}-\d{2}-\d{2}$/;               // día
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i;
const COOKIE = 'hhm_s';
const ITER = 100000;

class E extends Error { constructor(st, m) { super(m); this.st = st; } }
const fail = (st, m) => { throw new E(st, m); };
const txt = (v, max, min = 0, campo = 'Un campo') => {
  const s = typeof v === 'string' ? v.trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, max) : '';
  if (s.length < min) fail(400, min > 1 ? `${campo} es demasiado corto.` : `${campo} es obligatorio.`);
  return s;
};
const int = (v, min, max, campo) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) fail(400, `${campo} no es válido.`); return n; };
const ahoraLocal = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 16).replace(' ', 'T');
const hoy = () => ahoraLocal().slice(0, 10);
const nowIso = () => new Date().toISOString().slice(0, 19) + 'Z';
const solapa = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
const rnd = (n = 32) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]); };
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));

async function pbkdf2(pass, sal, iter = ITER) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: iter }, k, 256));
}
async function hashPass(p) { const s = rnd(16); return `pbkdf2$${ITER}$${s}$${await pbkdf2(p, s)}`; }
async function okPass(p, h) {
  const [, it, s, x] = String(h).split('$'); if (!x) return false;
  const y = await pbkdf2(p, s, +it); let d = x.length ^ y.length; for (let i = 0; i < x.length && i < y.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0;
}
function edad(n) { const [y, m, d] = n.split('-').map(Number), [Y, M, D] = hoy().split('-').map(Number); return Y - y - ((M < m || (M === m && D < d)) ? 1 : 0); }

// ---------- contexto ----------
async function ctxDe(request, env) {
  const ck = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  let yo = null;
  if (ck) {
    const t = await sha256(ck.slice(COOKIE.length + 1));
    yo = await env.DB.prepare(`SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.expira > ? AND u.bloqueado = 0`).bind(t, nowIso()).first();
  }
  const ip = (await sha256('hhm:' + (request.headers.get('cf-connecting-ip') || '') + ':' + (env.ADMIN_HASH || ''))).slice(0, 24);
  return { yo, ip, DB: env.DB };
}
const need = (c, ...roles) => {
  if (!c.yo) fail(401, 'Inicia sesión para continuar.');
  if (roles.length && !roles.includes(c.yo.rol)) fail(403, 'Tu tipo de cuenta no permite hacer esto.');
  if ((c.yo.rol === 'cura' || c.yo.rol === 'espacio') && roles.length && !c.yo.verificado) fail(403, 'Tu cuenta está pendiente de verificación. Te avisaremos en cuanto esté aprobada.');
  return c.yo;
};
const publicoU = u => u && { id: u.id, nombre: u.nombre, rol: u.rol, ciudad: u.ciudad, diocesis: u.diocesis, bio: u.bio, verificado: !!u.verificado };
async function limite(c, clave, max, minutos) {
  const desde = new Date(Date.now() - minutos * 60000).toISOString().slice(0, 19) + 'Z';
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM intentos WHERE ip = ? AND creado > ?').bind(clave, desde).first();
  if (n >= max) fail(429, 'Demasiados intentos. Espera un rato y vuelve a probar.');
  await c.DB.prepare('INSERT INTO intentos (ip, creado) VALUES (?, ?)').bind(clave, nowIso()).run();
}
async function sesion(c, uid) {
  const t = rnd(32), exp = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 19) + 'Z';
  await c.DB.prepare('INSERT INTO sesiones (token, usuario, expira) VALUES (?,?,?)').bind(await sha256(t), uid, exp).run();
  return `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`;
}

// ---------- mensajes internos ----------
async function conv(c, x, y) {
  const [a, b] = x < y ? [x, y] : [y, x];
  await c.DB.prepare('INSERT OR IGNORE INTO conversaciones (a, b) VALUES (?, ?)').bind(a, b).run();
  return (await c.DB.prepare('SELECT id FROM conversaciones WHERE a = ? AND b = ?').bind(a, b).first()).id;
}
async function enviar(c, de, para, texto) {
  const id = await conv(c, de, para);
  await c.DB.batch([
    c.DB.prepare('INSERT INTO mensajes (conv, autor, texto) VALUES (?,?,?)').bind(id, de, texto),
    c.DB.prepare(`UPDATE conversaciones SET actualizado = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?`).bind(id),
  ]);
  return id;
}
const fechaTxt = (s) => { const [d, h] = s.split('T'); const [Y, M, D] = d.split('-'); return `${+D}/${+M}/${Y}${h ? ' ' + h : ''}`; };

// ---------- retiros ----------
const SEL_RETIRO = `SELECT r.*, o.nombre AS org_nombre, cu.nombre AS cura_nombre, e.nombre AS espacio_nombre,
  (SELECT COUNT(*) FROM inscripciones i WHERE i.retiro = r.id) AS inscritos
  FROM retiros r JOIN usuarios o ON o.id = r.organizador LEFT JOIN usuarios cu ON cu.id = r.cura LEFT JOIN espacios e ON e.id = r.espacio`;
const retiroPub = r => ({
  id: r.id, titulo: r.titulo, descripcion: r.descripcion, publico: r.publico, inicio: r.inicio, fin: r.fin, lugar: r.lugar, ciudad: r.ciudad,
  plazas: r.plazas, inscritos: r.inscritos, libres: Math.max(0, r.plazas - r.inscritos), precio: r.precio, estado: r.estado,
  organizador: { id: r.organizador, nombre: r.org_nombre }, cura: r.cura ? { id: r.cura, nombre: r.cura_nombre } : null,
  espacio: r.espacio ? { id: r.espacio, nombre: r.espacio_nombre } : null,
});
async function getRetiro(c, id) { const r = await c.DB.prepare(SEL_RETIRO + ' WHERE r.id = ?').bind(id).first(); if (!r) fail(404, 'Ese retiro no existe.'); return r; }
function leeRetiro(b) {
  const r = {
    titulo: txt(b.titulo, 120, 4, 'El título'), descripcion: txt(b.descripcion, 4000), publico: txt(b.publico, 120),
    inicio: String(b.inicio || ''), fin: String(b.fin || ''), lugar: txt(b.lugar, 200), ciudad: txt(b.ciudad, 80, 2, 'La ciudad'),
    plazas: int(b.plazas, 1, 5000, 'El número de plazas'), precio: txt(b.precio, 120), espacio: b.espacio ? int(b.espacio, 1, 1e9, 'El espacio') : null,
  };
  if (!FH.test(r.inicio) || !FH.test(r.fin)) fail(400, 'Indica la fecha y hora de inicio y de fin.');
  if (r.fin <= r.inicio) fail(400, 'El fin tiene que ser posterior al inicio.');
  if (r.inicio < ahoraLocal()) fail(400, 'El retiro no puede empezar en el pasado.');
  return r;
}
async function conflictosCura(c, cura, ini, fin, excepto = 0) {
  const r = await c.DB.prepare(`SELECT titulo, inicio, fin FROM retiros WHERE cura = ? AND estado = 'publicado' AND id != ? AND inicio < ? AND ? < fin`).bind(cura, excepto, fin, ini).first();
  if (r) return `ya tiene otro retiro esas fechas («${r.titulo}», ${fechaTxt(r.inicio)})`;
  const d = await c.DB.prepare(`SELECT inicio FROM disponibilidad WHERE cura = ? AND tipo = 'ocupado' AND inicio < ? AND ? < fin`).bind(cura, fin, ini).first();
  if (d) return 'ha marcado esas fechas como no disponibles';
  return '';
}

// ---------- calendario (.ics) ----------
const VTZ = 'BEGIN:VTIMEZONE\r\nTZID:Europe/Madrid\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nTZNAME:CEST\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nTZNAME:CET\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n';
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsDt = s => s.replace(/[-:]/g, '') + (s.length === 16 ? '00' : '');
function fold(l) { const o = []; while (l.length > 74) { o.push(l.slice(0, 74)); l = ' ' + l.slice(74); } o.push(l); return o.join('\r\n'); }
function evento(uid, ini, fin, titulo, lugar, desc, url, dia) {
  const L = ['BEGIN:VEVENT', `UID:${uid}@hoyhaymisa`, `DTSTAMP:${nowIso().replace(/[-:]/g, '')}`,
    dia ? `DTSTART;VALUE=DATE:${ini.replace(/-/g, '')}` : `DTSTART;TZID=Europe/Madrid:${icsDt(ini)}`,
    dia ? `DTEND;VALUE=DATE:${fin.replace(/-/g, '')}` : `DTEND;TZID=Europe/Madrid:${icsDt(fin)}`,
    `SUMMARY:${icsEsc(titulo)}`, lugar ? `LOCATION:${icsEsc(lugar)}` : '', desc ? `DESCRIPTION:${icsEsc(desc)}` : '', url ? `URL:${url}` : '', 'END:VEVENT'];
  return L.filter(Boolean).map(fold).join('\r\n') + '\r\n';
}
const calendario = (nombre, evs) => new Response(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Hoy hay misa//Retiros//ES\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:${icsEsc(nombre)}\r\nX-WR-TIMEZONE:Europe/Madrid\r\n${VTZ}${evs.join('')}END:VCALENDAR\r\n`,
  { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="hoyhaymisa.ics"' } });
const diaMas = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

// ---------- rutas ----------
const R = [];
const ruta = (m, p, f) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), f]);

// Cuentas
ruta('POST', 'auth/registro', async (c, b) => {
  await limite(c, 'reg:' + c.ip, 8, 60);
  const email = txt(b.email, 160).toLowerCase(), nombre = txt(b.nombre, 80, 3, 'El nombre'), rol = ROLES.includes(b.rol) ? b.rol : fail(400, 'Elige un tipo de cuenta.');
  if (!EMAIL.test(email)) fail(400, 'El email no parece válido.');
  if (typeof b.pass !== 'string' || b.pass.length < 8 || b.pass.length > 200) fail(400, 'La contraseña debe tener al menos 8 caracteres.');
  const nac = String(b.nacimiento || ''); if (!FD.test(nac) || nac < '1900-01-01') fail(400, 'Indica tu fecha de nacimiento.');
  const ed = edad(nac); if (ed < 14) fail(400, 'Para crear una cuenta tienes que tener al menos 14 años. Pide a tu padre, madre o tutor que te inscriba desde su cuenta.');
  if ((rol === 'organizador' || rol === 'cura' || rol === 'espacio') && ed < 18) fail(400, 'Las cuentas de organizador, sacerdote y espacio son solo para mayores de edad.');
  if (b.acepto !== true) fail(400, 'Tienes que aceptar las condiciones.');
  if (await c.DB.prepare('SELECT 1 FROM usuarios WHERE email = ?').bind(email).first()) fail(409, 'Ya hay una cuenta con ese email. Inicia sesión.');
  const r = await c.DB.prepare(`INSERT INTO usuarios (email, nombre, pass, rol, nacimiento, ciudad, diocesis, bio, verificado, ics) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(email, nombre, await hashPass(b.pass), rol, nac, txt(b.ciudad, 80), txt(b.diocesis, 120), txt(b.bio, 1500), rol === 'cura' || rol === 'espacio' ? 0 : 1, rnd(24)).first();
  return [{ ok: true }, 201, { 'set-cookie': await sesion(c, r.id) }];
});
ruta('POST', 'auth/login', async (c, b) => {
  await limite(c, 'log:' + c.ip, 10, 15);
  const u = await c.DB.prepare('SELECT * FROM usuarios WHERE email = ?').bind(txt(b.email, 160).toLowerCase()).first();
  if (!u || !(await okPass(String(b.pass || ''), u.pass))) fail(401, 'Email o contraseña incorrectos.');
  if (u.bloqueado) fail(403, 'Esta cuenta está bloqueada. Escríbenos si crees que es un error.');
  return [{ ok: true }, 200, { 'set-cookie': await sesion(c, u.id) }];
});
ruta('POST', 'auth/salir', async (c) => [{ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }]);
ruta('GET', 'auth/yo', async (c) => {
  if (!c.yo) return { yo: null };
  const y = c.yo;
  const { n } = await c.DB.prepare(`SELECT COUNT(*) n FROM mensajes m JOIN conversaciones v ON v.id = m.conv
    LEFT JOIN leidos l ON l.conv = m.conv AND l.usuario = ? WHERE (v.a = ? OR v.b = ?) AND m.autor != ? AND m.id > COALESCE(l.ultimo, 0)`).bind(y.id, y.id, y.id, y.id).first();
  return { yo: { ...publicoU(y), email: y.email, ics: y.ics }, noLeidos: n };
});
ruta('PUT', 'auth/perfil', async (c, b) => {
  const y = need(c);
  await c.DB.prepare('UPDATE usuarios SET nombre = ?, ciudad = ?, diocesis = ?, bio = ? WHERE id = ?')
    .bind(txt(b.nombre, 80, 3, 'El nombre'), txt(b.ciudad, 80), txt(b.diocesis, 120), txt(b.bio, 1500), y.id).run();
  if (b.pass) {
    if (!(await okPass(String(b.actual || ''), y.pass))) fail(400, 'La contraseña actual no es correcta.');
    if (String(b.pass).length < 8) fail(400, 'La nueva contraseña debe tener al menos 8 caracteres.');
    await c.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await hashPass(b.pass), y.id).run();
  }
  return { ok: true };
});
ruta('POST', 'auth/borrar', async (c, b) => {
  const y = need(c);
  if (!(await okPass(String(b.pass || ''), y.pass))) fail(400, 'La contraseña no es correcta.');
  await c.DB.batch([
    c.DB.prepare('DELETE FROM inscripciones WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM disponibilidad WHERE cura = ?').bind(y.id),
    c.DB.prepare(`UPDATE retiros SET cura = NULL WHERE cura = ?`).bind(y.id),
    c.DB.prepare(`UPDATE retiros SET estado = 'cancelado' WHERE organizador = ?`).bind(y.id),
    c.DB.prepare(`UPDATE espacios SET activo = 0 WHERE propietario = ?`).bind(y.id),
    c.DB.prepare(`UPDATE reservas SET estado = 'cancelada' WHERE usuario = ? AND estado IN ('pendiente','confirmada')`).bind(y.id),
    c.DB.prepare(`UPDATE usuarios SET email = ?, nombre = 'Cuenta eliminada', pass = '', bio = '', ciudad = '', diocesis = '', nacimiento = '1900-01-01', bloqueado = 1, ics = ? WHERE id = ?`).bind('borrado-' + y.id + '@hoyhaymisa.invalid', rnd(24), y.id),
  ]);
  return [{ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }];
});

// Retiros
ruta('GET', 'retiros', async (c, b, q) => {
  const desde = FD.test(q.get('desde') || '') ? q.get('desde') : hoy();
  const hasta = FD.test(q.get('hasta') || '') ? q.get('hasta') + 'T23:59' : '9999';
  const { results } = await c.DB.prepare(SEL_RETIRO + ` WHERE r.estado = 'publicado' AND r.fin >= ? AND r.inicio <= ? ORDER BY r.inicio LIMIT 300`).bind(desde, hasta).all();
  return results.map(retiroPub);
});
ruta('GET', 'retiros/:id', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), out = retiroPub(r), y = c.yo;
  if (y) {
    out.misInscripciones = (await c.DB.prepare('SELECT id, asistente FROM inscripciones WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).all()).results;
    out.soyOrganizador = r.organizador === y.id; out.soyCura = r.cura === y.id;
    if (out.soyOrganizador) {
      out.inscritosLista = (await c.DB.prepare('SELECT i.id, i.asistente, i.creado, u.nombre AS cuenta FROM inscripciones i JOIN usuarios u ON u.id = i.usuario WHERE i.retiro = ? ORDER BY i.id').bind(r.id).all()).results;
      out.peticiones = (await c.DB.prepare(`SELECT p.id, p.origen, p.estado, p.creado, u.id AS cura, u.nombre FROM peticiones p JOIN usuarios u ON u.id = p.cura WHERE p.retiro = ? ORDER BY p.id DESC`).bind(r.id).all()).results;
    }
    if (y.rol === 'cura') out.miPeticion = await c.DB.prepare(`SELECT id, origen, estado FROM peticiones WHERE retiro = ? AND cura = ? ORDER BY id DESC LIMIT 1`).bind(r.id, y.id).first();
  }
  return out;
});
ruta('POST', 'retiros', async (c, b) => {
  const y = need(c, 'organizador'), r = leeRetiro(b);
  const x = await c.DB.prepare(`INSERT INTO retiros (organizador, titulo, descripcion, publico, inicio, fin, lugar, ciudad, espacio, plazas, precio) VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(y.id, r.titulo, r.descripcion, r.publico, r.inicio, r.fin, r.lugar, r.ciudad, r.espacio, r.plazas, r.precio).first();
  return [{ ok: true, id: x.id }, 201];
});
ruta('PUT', 'retiros/:id', async (c, b, q, p) => {
  const y = need(c, 'organizador'), old = await getRetiro(c, +p.id);
  if (old.organizador !== y.id) fail(403, 'Solo el organizador puede editar este retiro.');
  const r = leeRetiro(b);
  if (r.plazas < old.inscritos) fail(400, `Ya hay ${old.inscritos} inscritos: no puedes dejar menos plazas.`);
  if (old.cura && (r.inicio !== old.inicio || r.fin !== old.fin)) {
    const cf = await conflictosCura(c, old.cura, r.inicio, r.fin, old.id);
    if (cf) fail(409, `El sacerdote confirmado ${cf}. Habla con él antes de cambiar las fechas.`);
  }
  await c.DB.prepare(`UPDATE retiros SET titulo=?, descripcion=?, publico=?, inicio=?, fin=?, lugar=?, ciudad=?, espacio=?, plazas=?, precio=? WHERE id = ?`)
    .bind(r.titulo, r.descripcion, r.publico, r.inicio, r.fin, r.lugar, r.ciudad, r.espacio, r.plazas, r.precio, old.id).run();
  if (old.cura && (r.inicio !== old.inicio || r.fin !== old.fin)) await enviar(c, y.id, old.cura, `He cambiado las fechas del retiro «${r.titulo}»: ahora es del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.`);
  return { ok: true };
});
ruta('POST', 'retiros/:id/cancelar', async (c, b, q, p) => {
  const y = need(c, 'organizador'), r = await getRetiro(c, +p.id);
  if (r.organizador !== y.id) fail(403, 'Solo el organizador puede cancelar este retiro.');
  await c.DB.batch([
    c.DB.prepare(`UPDATE retiros SET estado = 'cancelado' WHERE id = ?`).bind(r.id),
    c.DB.prepare(`UPDATE peticiones SET estado = 'cancelada' WHERE retiro = ? AND estado = 'pendiente'`).bind(r.id),
  ]);
  if (r.cura) await enviar(c, y.id, r.cura, `He cancelado el retiro «${r.titulo}» (${fechaTxt(r.inicio)}). Esas fechas vuelven a quedar libres en tu agenda.`);
  const { results } = await c.DB.prepare('SELECT DISTINCT usuario FROM inscripciones WHERE retiro = ?').bind(r.id).all();
  for (const i of results) if (i.usuario !== y.id) await enviar(c, y.id, i.usuario, `Lo siento: el retiro «${r.titulo}» del ${fechaTxt(r.inicio)} se ha cancelado.`);
  return { ok: true };
});
ruta('POST', 'retiros/:id/inscribir', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id);
  if (r.estado !== 'publicado') fail(400, 'Este retiro está cancelado.');
  if (r.inicio <= ahoraLocal()) fail(400, 'Este retiro ya ha empezado.');
  const asis = txt(b.asistente, 80) || y.nombre;
  const n = (await c.DB.prepare('SELECT COUNT(*) n FROM inscripciones WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first()).n;
  if (n >= 6) fail(400, 'Puedes inscribir como máximo a 6 personas desde una cuenta.');
  let x;
  try {
    x = await c.DB.prepare(`INSERT INTO inscripciones (retiro, usuario, asistente) SELECT ?, ?, ?
      WHERE (SELECT COUNT(*) FROM inscripciones WHERE retiro = ?) < (SELECT plazas FROM retiros WHERE id = ? AND estado = 'publicado') RETURNING id`)
      .bind(r.id, y.id, asis, r.id, r.id).first();
  } catch (e) { fail(409, `${asis} ya está inscrito en este retiro.`); }
  if (!x) fail(409, 'Lo siento, no quedan plazas.');
  return [{ ok: true, libres: r.plazas - r.inscritos - 1 }, 201];
});
ruta('POST', 'retiros/:id/desinscribir', async (c, b, q, p) => {
  const y = need(c), id = int(b.inscripcion, 1, 1e12, 'La inscripción');
  const r = await c.DB.prepare('DELETE FROM inscripciones WHERE id = ? AND retiro = ? AND (usuario = ? OR ? = (SELECT organizador FROM retiros WHERE id = ?))').bind(id, +p.id, y.id, y.id, +p.id).run();
  if (!r.meta.changes) fail(404, 'No he encontrado esa inscripción.');
  return { ok: true };
});

// Sacerdotes
ruta('GET', 'curas', async (c) => {
  const { results } = await c.DB.prepare(`SELECT u.id, u.nombre, u.ciudad, u.diocesis, u.bio,
      (SELECT COUNT(*) FROM disponibilidad d WHERE d.cura = u.id AND d.tipo = 'libre' AND d.fin >= ?) AS huecos,
      (SELECT MIN(d.inicio) FROM disponibilidad d WHERE d.cura = u.id AND d.tipo = 'libre' AND d.fin >= ?) AS proximo
    FROM usuarios u WHERE u.rol = 'cura' AND u.verificado = 1 AND u.bloqueado = 0 ORDER BY huecos DESC, u.nombre`).bind(ahoraLocal(), ahoraLocal()).all();
  return results;
});
ruta('GET', 'curas/:id', async (c, b, q, p) => {
  const u = await c.DB.prepare(`SELECT * FROM usuarios WHERE id = ? AND rol = 'cura' AND verificado = 1 AND bloqueado = 0`).bind(+p.id).first();
  if (!u) fail(404, 'No he encontrado a ese sacerdote.');
  const desde = ahoraLocal();
  const disp = (await c.DB.prepare(`SELECT id, inicio, fin, tipo, nota FROM disponibilidad WHERE cura = ? AND fin >= ? ORDER BY inicio`).bind(u.id, desde).all()).results;
  const ret = (await c.DB.prepare(`SELECT id, titulo, inicio, fin, ciudad FROM retiros WHERE cura = ? AND estado = 'publicado' AND fin >= ? ORDER BY inicio`).bind(u.id, desde).all()).results;
  return { ...publicoU(u), disponibilidad: disp, retiros: ret };
});
ruta('POST', 'disponibilidad', async (c, b) => {
  const y = need(c, 'cura'), ini = String(b.inicio || ''), fin = String(b.fin || ''), tipo = b.tipo === 'ocupado' ? 'ocupado' : 'libre';
  if (!FH.test(ini) || !FH.test(fin) || fin <= ini) fail(400, 'Revisa las fechas: el fin tiene que ser posterior al inicio.');
  if (fin < ahoraLocal()) fail(400, 'Esas fechas ya han pasado.');
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM disponibilidad WHERE cura = ? AND fin >= ?').bind(y.id, ahoraLocal()).first();
  if (n >= 200) fail(400, 'Tienes demasiados tramos en la agenda. Borra alguno antiguo.');
  await c.DB.prepare('INSERT INTO disponibilidad (cura, inicio, fin, tipo, nota) VALUES (?,?,?,?,?)').bind(y.id, ini, fin, tipo, txt(b.nota, 200)).run();
  return [{ ok: true }, 201];
});
ruta('DELETE', 'disponibilidad/:id', async (c, b, q, p) => {
  const y = need(c, 'cura');
  await c.DB.prepare('DELETE FROM disponibilidad WHERE id = ? AND cura = ?').bind(+p.id, y.id).run();
  return { ok: true };
});
ruta('POST', 'retiros/:id/invitar', async (c, b, q, p) => {
  const y = need(c, 'organizador'), r = await getRetiro(c, +p.id), cura = int(b.cura, 1, 1e12, 'El sacerdote');
  if (r.organizador !== y.id) fail(403, 'Solo el organizador puede invitar a un sacerdote.');
  if (r.cura) fail(409, 'Este retiro ya tiene sacerdote confirmado.');
  if (r.estado !== 'publicado') fail(400, 'Este retiro está cancelado.');
  const u = await c.DB.prepare(`SELECT id, nombre FROM usuarios WHERE id = ? AND rol = 'cura' AND verificado = 1 AND bloqueado = 0`).bind(cura).first();
  if (!u) fail(404, 'No he encontrado a ese sacerdote.');
  const cf = await conflictosCura(c, cura, r.inicio, r.fin); if (cf) fail(409, `${u.nombre} ${cf}.`);
  if (await c.DB.prepare(`SELECT 1 FROM peticiones WHERE retiro = ? AND cura = ? AND estado = 'pendiente'`).bind(r.id, cura).first()) fail(409, 'Ya le has invitado. Espera su respuesta.');
  await c.DB.prepare(`INSERT INTO peticiones (retiro, cura, origen) VALUES (?,?,'organizador')`).bind(r.id, cura).run();
  await enviar(c, y.id, cura, `Le invito a acompañar el retiro «${r.titulo}» en ${r.ciudad}, del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${b.mensaje ? '\n\n' + txt(b.mensaje, 1000) : ''}\n\nPuede aceptarlo o rechazarlo desde «Mi panel».`);
  return [{ ok: true }, 201];
});
ruta('POST', 'retiros/:id/ofrecer', async (c, b, q, p) => {
  const y = need(c, 'cura'), r = await getRetiro(c, +p.id);
  if (r.cura) fail(409, 'Este retiro ya tiene sacerdote.');
  if (r.estado !== 'publicado' || r.inicio <= ahoraLocal()) fail(400, 'Este retiro ya no admite cambios.');
  const cf = await conflictosCura(c, y.id, r.inicio, r.fin); if (cf) fail(409, `Tu agenda: ${cf}.`);
  if (await c.DB.prepare(`SELECT 1 FROM peticiones WHERE retiro = ? AND cura = ? AND estado = 'pendiente'`).bind(r.id, y.id).first()) fail(409, 'Ya te has ofrecido. El organizador te responderá.');
  await c.DB.prepare(`INSERT INTO peticiones (retiro, cura, origen) VALUES (?,?,'cura')`).bind(r.id, y.id).run();
  await enviar(c, y.id, r.organizador, `Me ofrezco para acompañar el retiro «${r.titulo}» (${fechaTxt(r.inicio)}).${b.mensaje ? '\n\n' + txt(b.mensaje, 1000) : ''}\n\nPuedes aceptarlo desde la ficha del retiro.`);
  return [{ ok: true }, 201];
});
ruta('POST', 'peticiones/:id/responder', async (c, b, q, p) => {
  const y = need(c);
  const pe = await c.DB.prepare('SELECT * FROM peticiones WHERE id = ?').bind(+p.id).first();
  if (!pe || pe.estado !== 'pendiente') fail(404, 'Esa petición ya no está pendiente.');
  const r = await getRetiro(c, pe.retiro);
  const responde = pe.origen === 'organizador' ? pe.cura : r.organizador;
  if (y.id !== responde) fail(403, 'Esta petición no te corresponde.');
  const otro = y.id === pe.cura ? r.organizador : pe.cura;
  if (b.acepta !== true) {
    await c.DB.prepare(`UPDATE peticiones SET estado = 'rechazada' WHERE id = ?`).bind(pe.id).run();
    await enviar(c, y.id, otro, `No puedo en el retiro «${r.titulo}» (${fechaTxt(r.inicio)}).${b.mensaje ? ' ' + txt(b.mensaje, 500) : ''}`);
    return { ok: true };
  }
  if (r.cura) fail(409, 'Este retiro ya tiene sacerdote confirmado.');
  const cf = await conflictosCura(c, pe.cura, r.inicio, r.fin, r.id); if (cf) fail(409, `No se puede confirmar: el sacerdote ${cf}.`);
  const up = await c.DB.prepare('UPDATE retiros SET cura = ? WHERE id = ? AND cura IS NULL').bind(pe.cura, r.id).run();
  if (!up.meta.changes) fail(409, 'Este retiro ya tiene sacerdote confirmado.');
  await c.DB.batch([
    c.DB.prepare(`UPDATE peticiones SET estado = 'aceptada' WHERE id = ?`).bind(pe.id),
    c.DB.prepare(`UPDATE peticiones SET estado = 'cancelada' WHERE retiro = ? AND estado = 'pendiente'`).bind(r.id),
  ]);
  await enviar(c, y.id, otro, `Confirmado: el sacerdote acompañará el retiro «${r.titulo}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}. Las fechas quedan bloqueadas en su agenda y añadidas a vuestros calendarios.`);
  return { ok: true };
});
ruta('POST', 'retiros/:id/quitar-cura', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id);
  if (!r.cura || (y.id !== r.organizador && y.id !== r.cura)) fail(403, 'No puedes hacer este cambio.');
  await c.DB.prepare('UPDATE retiros SET cura = NULL WHERE id = ?').bind(r.id).run();
  await enviar(c, y.id, y.id === r.cura ? r.organizador : r.cura, `Se ha retirado la confirmación del sacerdote para «${r.titulo}» (${fechaTxt(r.inicio)}).${b.mensaje ? ' ' + txt(b.mensaje, 500) : ''}`);
  return { ok: true };
});

// Espacios
const SEL_ESP = `SELECT e.*, u.nombre AS prop_nombre, (SELECT MIN(id) FROM fotos f WHERE f.espacio = e.id) AS portada,
  (SELECT COUNT(*) FROM fotos f WHERE f.espacio = e.id) AS nfotos FROM espacios e JOIN usuarios u ON u.id = e.propietario`;
const espPub = e => ({ id: e.id, nombre: e.nombre, descripcion: e.descripcion, ciudad: e.ciudad, direccion: e.direccion, capacidad: e.capacidad, precio: e.precio, servicios: e.servicios, activo: !!e.activo, portada: e.portada, nfotos: e.nfotos, propietario: { id: e.propietario, nombre: e.prop_nombre } });
function leeEspacio(b) {
  return { nombre: txt(b.nombre, 120, 3, 'El nombre'), descripcion: txt(b.descripcion, 4000), ciudad: txt(b.ciudad, 80, 2, 'La ciudad'), direccion: txt(b.direccion, 200),
    capacidad: int(b.capacidad, 1, 5000, 'La capacidad'), precio: txt(b.precio, 160), servicios: txt(b.servicios, 600), activo: b.activo === false ? 0 : 1 };
}
async function miEspacio(c, id) {
  const y = need(c, 'espacio'); const e = await c.DB.prepare('SELECT * FROM espacios WHERE id = ?').bind(id).first();
  if (!e || e.propietario !== y.id) fail(403, 'Este espacio no es tuyo.'); return [y, e];
}
ruta('GET', 'espacios', async (c) => (await c.DB.prepare(SEL_ESP + ` WHERE e.activo = 1 AND u.verificado = 1 AND u.bloqueado = 0 ORDER BY e.id DESC`).all()).results.map(espPub));
ruta('GET', 'espacios/:id', async (c, b, q, p) => {
  const e = await c.DB.prepare(SEL_ESP + ' WHERE e.id = ?').bind(+p.id).first(); if (!e) fail(404, 'Ese espacio no existe.');
  const out = espPub(e), mio = c.yo && c.yo.id === e.propietario;
  if (!e.activo && !mio) fail(404, 'Este espacio no está disponible.');
  out.fotos = (await c.DB.prepare('SELECT id FROM fotos WHERE espacio = ? ORDER BY orden, id').bind(e.id).all()).results.map(f => f.id);
  const caduca = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19) + 'Z';
  out.ocupado = (await c.DB.prepare(`SELECT inicio, fin, estado FROM reservas WHERE espacio = ? AND fin >= ? AND (estado IN ('confirmada','bloqueo') OR (estado = 'pendiente' AND creado > ?)) ORDER BY inicio`).bind(e.id, hoy(), caduca).all()).results;
  out.mio = !!mio;
  if (mio) out.reservas = (await c.DB.prepare(`SELECT r.*, u.nombre AS quien FROM reservas r JOIN usuarios u ON u.id = r.usuario WHERE r.espacio = ? AND r.fin >= ? ORDER BY r.inicio`).bind(e.id, hoy()).all()).results;
  if (c.yo) out.misReservas = (await c.DB.prepare(`SELECT id, inicio, fin, estado FROM reservas WHERE espacio = ? AND usuario = ? AND fin >= ? ORDER BY inicio`).bind(e.id, c.yo.id, hoy()).all()).results;
  return out;
});
ruta('POST', 'espacios', async (c, b) => {
  const y = need(c, 'espacio'), e = leeEspacio(b);
  const x = await c.DB.prepare(`INSERT INTO espacios (propietario, nombre, descripcion, ciudad, direccion, capacidad, precio, servicios, activo) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(y.id, e.nombre, e.descripcion, e.ciudad, e.direccion, e.capacidad, e.precio, e.servicios, e.activo).first();
  return [{ ok: true, id: x.id }, 201];
});
ruta('PUT', 'espacios/:id', async (c, b, q, p) => {
  const [, old] = await miEspacio(c, +p.id), e = leeEspacio(b);
  await c.DB.prepare(`UPDATE espacios SET nombre=?, descripcion=?, ciudad=?, direccion=?, capacidad=?, precio=?, servicios=?, activo=? WHERE id = ?`)
    .bind(e.nombre, e.descripcion, e.ciudad, e.direccion, e.capacidad, e.precio, e.servicios, e.activo, old.id).run();
  return { ok: true };
});
ruta('DELETE', 'espacios/:id/fotos/:foto', async (c, b, q, p) => {
  const [, e] = await miEspacio(c, +p.id);
  await c.DB.prepare('DELETE FROM fotos WHERE id = ? AND espacio = ?').bind(+p.foto, e.id).run();
  return { ok: true };
});
ruta('POST', 'espacios/:id/bloquear', async (c, b, q, p) => {
  const [y, e] = await miEspacio(c, +p.id), ini = String(b.inicio || ''), fin = String(b.fin || '');
  if (!FD.test(ini) || !FD.test(fin) || fin < ini) fail(400, 'Revisa las fechas.');
  const x = await c.DB.prepare(`INSERT INTO reservas (espacio, usuario, inicio, fin, estado, mensaje) SELECT ?,?,?,?,'bloqueo',?
    WHERE NOT EXISTS (SELECT 1 FROM reservas WHERE espacio = ? AND estado IN ('confirmada','bloqueo') AND inicio <= ? AND ? <= fin) RETURNING id`)
    .bind(e.id, y.id, ini, fin, txt(b.mensaje, 200), e.id, fin, ini).first();
  if (!x) fail(409, 'Esas fechas ya tienen una reserva confirmada.');
  return [{ ok: true }, 201];
});
ruta('POST', 'espacios/:id/reservar', async (c, b, q, p) => {
  const y = need(c, 'organizador'), e = await c.DB.prepare('SELECT * FROM espacios WHERE id = ? AND activo = 1').bind(+p.id).first();
  if (!e) fail(404, 'Este espacio no está disponible.');
  const ini = String(b.inicio || ''), fin = String(b.fin || '');
  if (!FD.test(ini) || !FD.test(fin) || fin < ini) fail(400, 'Elige el día de llegada y el de salida.');
  if (ini < hoy()) fail(400, 'No puedes reservar días pasados.');
  const retiro = b.retiro ? int(b.retiro, 1, 1e12, 'El retiro') : null;
  if (retiro && !(await c.DB.prepare('SELECT 1 FROM retiros WHERE id = ? AND organizador = ?').bind(retiro, y.id).first())) fail(403, 'Ese retiro no es tuyo.');
  const caduca = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19) + 'Z';
  const x = await c.DB.prepare(`INSERT INTO reservas (espacio, usuario, retiro, inicio, fin, estado, mensaje) SELECT ?,?,?,?,?,'pendiente',?
    WHERE NOT EXISTS (SELECT 1 FROM reservas WHERE espacio = ? AND inicio <= ? AND ? <= fin AND (estado IN ('confirmada','bloqueo') OR (estado = 'pendiente' AND creado > ?))) RETURNING id`)
    .bind(e.id, y.id, retiro, ini, fin, txt(b.mensaje, 1000), e.id, fin, ini, caduca).first();
  if (!x) fail(409, 'Esas fechas ya están reservadas o pendientes de confirmar. Elige otras.');
  await enviar(c, y.id, e.propietario, `Solicitud de reserva de «${e.nombre}» del ${fechaTxt(ini)} al ${fechaTxt(fin)}.${b.mensaje ? '\n\n' + txt(b.mensaje, 1000) : ''}\n\nPuedes confirmarla o rechazarla desde «Mi panel». Las fechas quedan apartadas 7 días mientras decides.`);
  return [{ ok: true, id: x.id }, 201];
});
ruta('POST', 'reservas/:id/:accion', async (c, b, q, p) => {
  const y = need(c), r = await c.DB.prepare('SELECT r.*, e.propietario, e.nombre FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE r.id = ?').bind(+p.id).first();
  if (!r) fail(404, 'No he encontrado esa reserva.');
  const prop = y.id === r.propietario;
  if (p.accion === 'cancelar') {
    if (y.id !== r.usuario && !prop) fail(403, 'Esta reserva no es tuya.');
    if (!['pendiente', 'confirmada', 'bloqueo'].includes(r.estado)) fail(400, 'Esta reserva ya no está activa.');
    await c.DB.prepare(`UPDATE reservas SET estado = 'cancelada' WHERE id = ?`).bind(r.id).run();
    if (r.estado !== 'bloqueo') await enviar(c, y.id, prop ? r.usuario : r.propietario, `Se ha cancelado la reserva de «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${b.mensaje ? ' ' + txt(b.mensaje, 500) : ''}`);
    return { ok: true };
  }
  if (!prop) fail(403, 'Solo el responsable del espacio puede responder.');
  if (r.estado !== 'pendiente') fail(400, 'Esta reserva ya no está pendiente.');
  if (p.accion === 'confirmar') {
    const choque = await c.DB.prepare(`SELECT 1 FROM reservas WHERE espacio = ? AND id != ? AND estado IN ('confirmada','bloqueo') AND inicio <= ? AND ? <= fin`).bind(r.espacio, r.id, r.fin, r.inicio).first();
    if (choque) fail(409, 'Ya tienes otra reserva confirmada esas fechas.');
    await c.DB.prepare(`UPDATE reservas SET estado = 'confirmada' WHERE id = ?`).bind(r.id).run();
    if (r.retiro) await c.DB.prepare('UPDATE retiros SET espacio = ? WHERE id = ? AND espacio IS NULL').bind(r.espacio, r.retiro).run();
    await enviar(c, y.id, r.usuario, `Reserva confirmada: «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}. Ya está en tu calendario.`);
  } else if (p.accion === 'rechazar') {
    await c.DB.prepare(`UPDATE reservas SET estado = 'rechazada' WHERE id = ?`).bind(r.id).run();
    await enviar(c, y.id, r.usuario, `No puedo confirmar la reserva de «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${b.mensaje ? ' ' + txt(b.mensaje, 500) : ''}`);
  } else fail(404, 'Acción desconocida.');
  return { ok: true };
});

// Mensajes
ruta('GET', 'mensajes', async (c) => {
  const y = need(c);
  const { results } = await c.DB.prepare(`SELECT v.id, v.actualizado, CASE WHEN v.a = ? THEN v.b ELSE v.a END AS otro, u.nombre, u.rol,
      (SELECT texto FROM mensajes m WHERE m.conv = v.id ORDER BY m.id DESC LIMIT 1) AS ultimo,
      (SELECT COUNT(*) FROM mensajes m WHERE m.conv = v.id AND m.autor != ? AND m.id > COALESCE((SELECT ultimo FROM leidos l WHERE l.conv = v.id AND l.usuario = ?), 0)) AS nuevos
    FROM conversaciones v JOIN usuarios u ON u.id = CASE WHEN v.a = ? THEN v.b ELSE v.a END
    WHERE v.a = ? OR v.b = ? ORDER BY v.actualizado DESC LIMIT 200`).bind(y.id, y.id, y.id, y.id, y.id, y.id).all();
  return results;
});
ruta('GET', 'mensajes/:otro', async (c, b, q, p) => {
  const y = need(c), o = await c.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(+p.otro).first();
  if (!o) fail(404, 'No he encontrado a esa persona.');
  const [a, bb] = y.id < o.id ? [y.id, o.id] : [o.id, y.id];
  const v = await c.DB.prepare('SELECT id FROM conversaciones WHERE a = ? AND b = ?').bind(a, bb).first();
  const msgs = v ? (await c.DB.prepare('SELECT id, autor, texto, creado FROM mensajes WHERE conv = ? ORDER BY id DESC LIMIT 300').bind(v.id).all()).results.reverse() : [];
  if (v && msgs.length) await c.DB.prepare('INSERT INTO leidos (conv, usuario, ultimo) VALUES (?,?,?) ON CONFLICT(conv, usuario) DO UPDATE SET ultimo = excluded.ultimo').bind(v.id, y.id, msgs[msgs.length - 1].id).run();
  return { otro: { id: o.id, nombre: o.nombre, rol: o.rol, bloqueado: !!o.bloqueado }, mensajes: msgs };
});
ruta('POST', 'mensajes', async (c, b) => {
  const y = need(c), para = int(b.para, 1, 1e12, 'El destinatario'), texto = txt(b.texto, 2000, 1, 'El mensaje');
  if (para === y.id) fail(400, 'No puedes escribirte a ti mismo.');
  const o = await c.DB.prepare('SELECT * FROM usuarios WHERE id = ? AND bloqueado = 0').bind(para).first();
  if (!o) fail(404, 'No he encontrado a esa persona.');
  const [a, bb] = y.id < o.id ? [y.id, o.id] : [o.id, y.id];
  const existe = await c.DB.prepare('SELECT 1 FROM conversaciones WHERE a = ? AND b = ?').bind(a, bb).first();
  if (!existe) {
    if (o.rol === 'cura' && y.rol !== 'organizador') fail(403, 'Solo los organizadores de retiros pueden escribir a los sacerdotes.');
    if (o.rol === 'asistente' && y.rol !== 'organizador') fail(403, 'No puedes iniciar una conversación con esta persona.');
  }
  await limite(c, 'msg:' + y.id, 40, 60);
  await enviar(c, y.id, o.id, texto);
  return [{ ok: true }, 201];
});

// Panel
ruta('GET', 'panel', async (c) => {
  const y = need(c), d = hoy(), out = {};
  out.inscripciones = (await c.DB.prepare(SEL_RETIRO.replace('FROM retiros r', ', i.id AS insc, i.asistente FROM inscripciones i JOIN retiros r ON r.id = i.retiro') + ' WHERE i.usuario = ? AND r.fin >= ? ORDER BY r.inicio').bind(y.id, d).all()).results
    .map(r => ({ ...retiroPub(r), insc: r.insc, asistente: r.asistente }));
  if (y.rol === 'organizador') {
    out.retiros = (await c.DB.prepare(SEL_RETIRO + ' WHERE r.organizador = ? AND r.fin >= ? ORDER BY r.inicio').bind(y.id, d).all()).results.map(retiroPub);
    out.ofrecimientos = (await c.DB.prepare(`SELECT p.id, p.creado, r.id AS retiro, r.titulo, r.inicio, u.id AS cura, u.nombre FROM peticiones p JOIN retiros r ON r.id = p.retiro JOIN usuarios u ON u.id = p.cura
      WHERE r.organizador = ? AND p.origen = 'cura' AND p.estado = 'pendiente' ORDER BY p.id DESC`).bind(y.id).all()).results;
    out.reservas = (await c.DB.prepare(`SELECT r.*, e.nombre FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE r.usuario = ? AND r.fin >= ? AND r.estado != 'bloqueo' ORDER BY r.inicio`).bind(y.id, d).all()).results;
  }
  if (y.rol === 'cura') {
    out.invitaciones = (await c.DB.prepare(`SELECT p.id, p.creado, r.id AS retiro, r.titulo, r.inicio, r.fin, r.ciudad, u.id AS org, u.nombre AS organizador FROM peticiones p JOIN retiros r ON r.id = p.retiro JOIN usuarios u ON u.id = r.organizador
      WHERE p.cura = ? AND p.origen = 'organizador' AND p.estado = 'pendiente' AND r.estado = 'publicado' ORDER BY r.inicio`).bind(y.id).all()).results;
    out.confirmados = (await c.DB.prepare(SEL_RETIRO + ` WHERE r.cura = ? AND r.estado = 'publicado' AND r.fin >= ? ORDER BY r.inicio`).bind(y.id, d).all()).results.map(retiroPub);
    out.disponibilidad = (await c.DB.prepare('SELECT * FROM disponibilidad WHERE cura = ? AND fin >= ? ORDER BY inicio').bind(y.id, ahoraLocal()).all()).results;
  }
  if (y.rol === 'espacio') {
    out.espacios = (await c.DB.prepare(SEL_ESP + ' WHERE e.propietario = ? ORDER BY e.id').bind(y.id).all()).results.map(espPub);
    out.reservasEspacios = (await c.DB.prepare(`SELECT r.*, e.nombre, u.nombre AS quien, u.id AS quien_id FROM reservas r JOIN espacios e ON e.id = r.espacio JOIN usuarios u ON u.id = r.usuario
      WHERE e.propietario = ? AND r.fin >= ? AND r.estado IN ('pendiente','confirmada','bloqueo') ORDER BY r.inicio`).bind(y.id, d).all()).results;
  }
  return out;
});

// Calendarios
ruta('GET', 'ics/retiro/:id', async (c, b, q, p, url) => {
  const r = await getRetiro(c, +String(p.id).replace(/\.ics$/, ''));
  return calendario(r.titulo, [evento('retiro-' + r.id, r.inicio, r.fin, (r.estado === 'cancelado' ? 'CANCELADO · ' : '') + 'Retiro: ' + r.titulo,
    [r.lugar, r.ciudad].filter(Boolean).join(', '), [r.descripcion, r.cura_nombre ? 'Sacerdote: ' + r.cura_nombre : '', 'Organiza: ' + r.org_nombre].filter(Boolean).join('\n\n'), `${url.origin}/#retiros/r/${r.id}`)]);
});
ruta('GET', 'ics/u/:token', async (c, b, q, p, url) => {
  const u = await c.DB.prepare('SELECT * FROM usuarios WHERE ics = ? AND bloqueado = 0').bind(String(p.token).replace(/\.ics$/, '')).first();
  if (!u) fail(404, 'Calendario no encontrado.');
  const desde = diaMas(hoy(), -60), evs = [], vistos = new Set();
  const add = (r, pre) => { if (vistos.has(r.id)) return; vistos.add(r.id); evs.push(evento('retiro-' + r.id, r.inicio, r.fin, pre + r.titulo, [r.lugar, r.ciudad].filter(Boolean).join(', '), r.descripcion, `${url.origin}/#retiros/r/${r.id}`)); };
  for (const r of (await c.DB.prepare(`SELECT DISTINCT r.* FROM retiros r JOIN inscripciones i ON i.retiro = r.id WHERE i.usuario = ? AND r.estado = 'publicado' AND r.fin >= ?`).bind(u.id, desde).all()).results) add(r, 'Retiro: ');
  for (const r of (await c.DB.prepare(`SELECT * FROM retiros WHERE (organizador = ? OR cura = ?) AND estado = 'publicado' AND fin >= ?`).bind(u.id, u.id, desde).all()).results) add(r, u.rol === 'cura' ? 'Acompaño retiro: ' : 'Organizo: ');
  for (const r of (await c.DB.prepare(`SELECT r.*, e.nombre, e.ciudad, e.direccion FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE (r.usuario = ? OR e.propietario = ?) AND r.estado IN ('confirmada','bloqueo') AND r.fin >= ?`).bind(u.id, u.id, desde).all()).results)
    evs.push(evento('reserva-' + r.id, r.inicio, diaMas(r.fin, 1), (r.estado === 'bloqueo' ? 'Bloqueado: ' : 'Reserva: ') + r.nombre, [r.direccion, r.ciudad].filter(Boolean).join(', '), r.mensaje, '', true));
  if (u.rol === 'cura') for (const d of (await c.DB.prepare(`SELECT * FROM disponibilidad WHERE cura = ? AND tipo = 'ocupado' AND fin >= ?`).bind(u.id, desde).all()).results)
    evs.push(evento('ocupado-' + d.id, d.inicio, d.fin, 'No disponible' + (d.nota ? ': ' + d.nota : ''), '', '', ''));
  return calendario('Hoy hay misa · ' + u.nombre, evs);
});

// Fotos (se guardan en D1, ya reducidas en el navegador)
ruta('GET', 'foto/:id', async (c, b, q, p) => {
  const f = await c.DB.prepare('SELECT tipo, datos FROM fotos WHERE id = ?').bind(+p.id).first(); if (!f) fail(404, 'Foto no encontrada.');
  return new Response(new Uint8Array(f.datos), { headers: { 'content-type': f.tipo, 'cache-control': 'public, max-age=31536000, immutable' } });
});

// Administración (con la clave de admin)
ruta('GET', 'admin/usuarios', async (c, b, q, p, url, req, env) => {
  if (!(await esAdmin(req, env))) fail(401, 'Clave incorrecta.');
  return (await c.DB.prepare(`SELECT id, email, nombre, rol, nacimiento, ciudad, diocesis, bio, verificado, bloqueado, creado FROM usuarios ORDER BY verificado, id DESC LIMIT 2000`).all()).results;
});
ruta('POST', 'admin/usuarios/:id', async (c, b, q, p, url, req, env) => {
  if (!(await esAdmin(req, env))) fail(401, 'Clave incorrecta.');
  const id = +p.id;
  if (b.verificado !== undefined) await c.DB.prepare('UPDATE usuarios SET verificado = ? WHERE id = ?').bind(b.verificado ? 1 : 0, id).run();
  if (b.bloqueado !== undefined) {
    await c.DB.prepare('UPDATE usuarios SET bloqueado = ? WHERE id = ?').bind(b.bloqueado ? 1 : 0, id).run();
    if (b.bloqueado) await c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(id).run();
  }
  let nueva;
  if (b.resetPass) {
    nueva = rnd(9);
    await c.DB.batch([c.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await hashPass(nueva), id), c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(id)]);
  }
  return { ok: true, nueva };
});

// ---------- entrada ----------
export async function onRequest({ request, env, params }) {
  const url = new URL(request.url), path = [].concat(params.path || []).join('/');
  try {
    if (request.method !== 'GET') {
      const o = request.headers.get('origin');
      if (o && new URL(o).host !== url.host) fail(403, 'Origen no permitido.');
    }
    const c = await ctxDe(request, env);
    // subida de fotos: cuerpo binario
    let m = path.match(/^espacios\/(\d+)\/fotos$/);
    if (m && request.method === 'POST') {
      const [, e] = await miEspacio(c, +m[1]);
      const tipo = (request.headers.get('content-type') || '').split(';')[0];
      if (!['image/webp', 'image/jpeg', 'image/png'].includes(tipo)) fail(400, 'Sube la foto en JPG, PNG o WebP.');
      const buf = await request.arrayBuffer(); if (buf.byteLength > 1_500_000) fail(413, 'La foto es demasiado grande.');
      const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM fotos WHERE espacio = ?').bind(e.id).first(); if (n >= 12) fail(400, 'Máximo 12 fotos por espacio.');
      const x = await c.DB.prepare('INSERT INTO fotos (espacio, tipo, datos, orden) VALUES (?,?,?,?) RETURNING id').bind(e.id, tipo, buf, n).first();
      return json({ ok: true, id: x.id }, 201);
    }
    for (const [met, re, f] of R) {
      if (met !== request.method) continue;
      const mm = path.match(re); if (!mm) continue;
      let b = {};
      if (request.method !== 'GET' && request.method !== 'DELETE') { try { b = await request.json(); } catch { b = {}; } }
      const out = await f(c, b || {}, url.searchParams, mm.groups || {}, url, request, env);
      if (out instanceof Response) return out;
      if (Array.isArray(out) && out.length <= 3 && typeof out[1] === 'number') return json(out[0], out[1], out[2] || {});
      return json(out);
    }
    fail(404, 'No encontrado.');
  } catch (e) {
    if (e instanceof E) return json({ error: e.message }, e.st);
    console.error(e);
    return json({ error: 'Algo ha fallado. Inténtalo de nuevo.' }, 500);
  }
}
