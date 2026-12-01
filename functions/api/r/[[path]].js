// API de Retiros: cuentas con varios perfiles, retiros con ficha de inscripción y lista de espera,
// sacerdotes con agenda, espacios con reservas, mensajes privados, denuncias y calendarios .ics.
// Todo bajo /api/r/… Sesión por cookie HttpOnly. Las fotos se guardan en D1.
import { json, sha256, esAdmin } from '../../../lib/util.js';

const PERFILES = ['asistente', 'organizador', 'cura', 'espacio'];
const VERIFICAR = ['cura', 'espacio'];          // perfiles que aprueba el administrador
const FH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;   // fecha y hora local (España)
const FD = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i;
const TEL = /^[+\d][\d\s().-]{6,20}$/;
const COOKIE = 'hhm_s';
const ITER = 100000;
const DIAS_SALUD = 30;                           // los datos sensibles de inscripción se borran 30 días después del retiro

class E extends Error { constructor(st, m) { super(m); this.st = st; } }
const fail = (st, m) => { throw new E(st, m); };
const txt = (v, max, min = 0, campo = 'Un campo') => {
  const s = typeof v === 'string' ? v.replace(/\r/g, '').trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, max) : '';
  if (s.length < min) fail(400, min > 1 ? `${campo} es demasiado corto.` : `${campo} es obligatorio.`);
  return s;
};
const int = (v, min, max, campo) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) fail(400, `${campo} no es válido.`); return n; };
const intOpt = (v, min, max, campo) => (v === '' || v === null || v === undefined) ? null : int(v, min, max, campo);
const tel = (v, campo) => { const s = txt(v, 30); if (!TEL.test(s)) fail(400, `${campo}: escribe un teléfono válido.`); return s; };
const ahoraLocal = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 16).replace(' ', 'T');
const hoy = () => ahoraLocal().slice(0, 10);
const nowIso = () => new Date().toISOString().slice(0, 19) + 'Z';
const rnd = (n = 32) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]); };
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const diaMas = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const lista = s => String(s || '').split(',').filter(x => x && x !== 'asistente');
const tiene = (u, p) => p === 'asistente' || lista(u.roles).includes(p);
const pide = (u, p) => lista(u.solicita).includes(p);
function edadEn(nac, fecha) { const [y, m, d] = nac.split('-').map(Number), [Y, M, D] = fecha.slice(0, 10).split('-').map(Number); return Y - y - ((M < m || (M === m && D < d)) ? 1 : 0); }

async function pbkdf2(pass, sal, iter = ITER) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: iter }, k, 256));
}
async function hashPass(p) { const s = rnd(16); return `pbkdf2$${ITER}$${s}$${await pbkdf2(p, s)}`; }
async function okPass(p, h) {
  const [, it, s, x] = String(h).split('$'); if (!x) { await pbkdf2(p, 'x'); return false; }
  const y = await pbkdf2(p, s, +it); let d = x.length ^ y.length; for (let i = 0; i < x.length && i < y.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0;
}

// ---------- contexto ----------
async function ctxDe(request, env) {
  const ck = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  let yo = null, tok = null;
  if (ck) {
    tok = await sha256(ck.slice(COOKIE.length + 1));
    yo = await env.DB.prepare(`SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.expira > ? AND u.bloqueado = 0`).bind(tok, nowIso()).first();
  }
  const ip = (await sha256('hhm:' + (request.headers.get('cf-connecting-ip') || '') + ':' + (env.ADMIN_HASH || ''))).slice(0, 24);
  return { yo, tok, ip, DB: env.DB };
}
const NOMBRE = { organizador: 'organizador', cura: 'sacerdote', espacio: 'espacio' };
function need(c, perfil) {
  if (!c.yo) fail(401, 'Inicia sesión para continuar.');
  if (perfil && !tiene(c.yo, perfil)) {
    if (pide(c.yo, perfil)) fail(403, `Tu perfil de ${NOMBRE[perfil]} está pendiente de verificación. Te avisaremos por mensaje en cuanto esté aprobado.`);
    fail(403, `Necesitas activar el perfil de ${NOMBRE[perfil]} en «Mi panel».`);
  }
  return c.yo;
}
const noDemo = x => { if (x && x.demo) fail(400, 'Esto es un ejemplo para que veas cómo funciona: no admite inscripciones, reservas ni mensajes.'); };
const publicoU = u => u && { id: u.id, nombre: u.nombre, rol: u.rol, roles: ['asistente', ...lista(u.roles)], ciudad: u.ciudad, diocesis: u.diocesis, bio: u.bio, demo: !!u.demo };
async function limite(c, clave, max, minutos) {
  const desde = new Date(Date.now() - minutos * 60000).toISOString().slice(0, 19) + 'Z';
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM intentos WHERE ip = ? AND creado > ?').bind(clave, desde).first();
  if (n >= max) fail(429, 'Demasiados intentos. Espera un rato y vuelve a probar.');
  await c.DB.prepare('INSERT INTO intentos (ip, creado) VALUES (?, ?)').bind(clave, nowIso()).run();
  if (Math.random() < 0.02) await c.DB.batch([   // limpieza ocasional
    c.DB.prepare('DELETE FROM intentos WHERE creado < ?').bind(new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 19) + 'Z'),
    c.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(nowIso()),
  ]);
}
async function sesion(c, uid) {
  const t = rnd(32), exp = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 19) + 'Z';
  await c.DB.prepare('INSERT INTO sesiones (token, usuario, expira) VALUES (?,?,?)').bind(await sha256(t), uid, exp).run();
  return `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`;
}
const salir = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
// Minimización: borra salud, contacto y tutor de las inscripciones de retiros que terminaron hace más de 30 días.
async function limpiaSensibles(c) {
  if (Math.random() > 0.1) return;
  await c.DB.prepare(`UPDATE inscripciones SET salud = '', emergencia = '', tutor = '', telefono = '', dieta = '' WHERE (salud != '' OR emergencia != '' OR tutor != '' OR telefono != '' OR dieta != '') AND retiro IN (SELECT id FROM retiros WHERE fin < ?)`).bind(diaMas(hoy(), -DIAS_SALUD)).run();
  await c.DB.prepare('DELETE FROM cartas WHERE retiro IN (SELECT id FROM retiros WHERE fin < ?)').bind(diaMas(hoy(), -365)).run();
  await c.DB.prepare(`UPDATE equipo SET dieta = '' WHERE dieta != '' AND retiro IN (SELECT id FROM retiros WHERE fin < ?)`).bind(diaMas(hoy(), -DIAS_SALUD)).run();
}

// ---------- mensajes internos ----------
async function conv(c, x, y) {
  const [a, b] = x < y ? [x, y] : [y, x];
  await c.DB.prepare('INSERT OR IGNORE INTO conversaciones (a, b) VALUES (?, ?)').bind(a, b).run();
  return (await c.DB.prepare('SELECT id FROM conversaciones WHERE a = ? AND b = ?').bind(a, b).first()).id;
}
async function enviar(c, de, para, texto) {
  if (de === para) return;
  const id = await conv(c, de, para);
  await c.DB.batch([
    c.DB.prepare('INSERT INTO mensajes (conv, autor, texto) VALUES (?,?,?)').bind(id, de, texto),
    c.DB.prepare(`UPDATE conversaciones SET actualizado = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?`).bind(id),
  ]);
}
const fechaTxt = s => { const [d, h] = s.split('T'); const [Y, M, D] = d.split('-'); return `${+D}/${+M}/${Y}${h ? ' a las ' + h : ''}`; };

// ---------- retiros ----------
const SEL_RETIRO = `SELECT r.*, o.nombre AS org_nombre, cu.nombre AS cura_nombre, e.nombre AS espacio_nombre,
  (SELECT COUNT(*) FROM inscripciones i WHERE i.retiro = r.id AND i.estado = 'inscrito') AS inscritos,
  (SELECT COUNT(*) FROM inscripciones i WHERE i.retiro = r.id AND i.estado = 'espera') AS en_espera
  FROM retiros r JOIN usuarios o ON o.id = r.organizador LEFT JOIN usuarios cu ON cu.id = r.cura LEFT JOIN espacios e ON e.id = r.espacio`;
const retiroPub = r => ({
  id: r.id, titulo: r.titulo, descripcion: r.descripcion, publico: r.publico, inicio: r.inicio, fin: r.fin, lugar: r.lugar, ciudad: r.ciudad,
  plazas: r.plazas, inscritos: r.inscritos, libres: Math.max(0, r.plazas - r.inscritos), enEspera: r.en_espera, precio: r.precio, estado: r.estado,
  edadMin: r.edad_min, edadMax: r.edad_max, limite: r.limite, programa: r.programa, llevar: r.llevar, encuentro: r.encuentro,
  cancelacion: r.cancelacion, normas: r.normas, espera: !!r.espera, demo: !!r.demo, oculto: !!r.oculto, grupo: !!r.grupo,
  abierto: r.estado === 'publicado' && r.inicio > ahoraLocal() && (!r.limite || r.limite >= hoy()),
  organizador: { id: r.organizador, nombre: r.org_nombre }, cura: r.cura ? { id: r.cura, nombre: r.cura_nombre } : null,
  espacio: r.espacio ? { id: r.espacio, nombre: r.espacio_nombre } : null,
});
async function getRetiro(c, id) { const r = await c.DB.prepare(SEL_RETIRO + ' WHERE r.id = ?').bind(id).first(); if (!r) fail(404, 'Ese retiro no existe.'); return r; }
function leeRetiro(b) {
  const r = {
    titulo: txt(b.titulo, 120, 4, 'El título'), descripcion: txt(b.descripcion, 4000), publico: txt(b.publico, 120),
    inicio: String(b.inicio || ''), fin: String(b.fin || ''), lugar: txt(b.lugar, 200), ciudad: txt(b.ciudad, 80, 2, 'La ciudad'),
    plazas: int(b.plazas, 1, 5000, 'El número de plazas'), precio: txt(b.precio, 120), espacio: b.espacio ? int(b.espacio, 1, 1e9, 'El espacio') : null,
    edad_min: intOpt(b.edadMin, 0, 120, 'La edad mínima'), edad_max: intOpt(b.edadMax, 0, 120, 'La edad máxima'),
    limite: String(b.limite || ''), programa: txt(b.programa, 4000), llevar: txt(b.llevar, 2000), encuentro: txt(b.encuentro, 1000),
    cancelacion: txt(b.cancelacion, 1500), normas: txt(b.normas, 2000), espera: b.espera === false || b.espera === 'no' ? 0 : 1, oculto: b.oculto === true ? 1 : 0,
  };
  if (!FH.test(r.inicio) || !FH.test(r.fin)) fail(400, 'Indica la fecha y hora de inicio y de fin.');
  if (r.fin <= r.inicio) fail(400, 'El fin tiene que ser posterior al inicio.');
  if (r.inicio < ahoraLocal()) fail(400, 'El retiro no puede empezar en el pasado.');
  if (r.limite && (!FD.test(r.limite) || r.limite > r.inicio.slice(0, 10))) fail(400, 'La fecha límite de inscripción tiene que ser anterior al retiro.');
  if (r.edad_min !== null && r.edad_max !== null && r.edad_min > r.edad_max) fail(400, 'La edad mínima no puede ser mayor que la máxima.');
  return r;
}
async function conflictosCura(c, cura, ini, fin, excepto = 0) {
  const r = await c.DB.prepare(`SELECT titulo, inicio FROM retiros WHERE cura = ? AND estado = 'publicado' AND id != ? AND inicio < ? AND ? < fin`).bind(cura, excepto, fin, ini).first();
  if (r) return `ya tiene otro retiro esas fechas («${r.titulo}», ${fechaTxt(r.inicio)})`;
  const d = await c.DB.prepare(`SELECT 1 FROM disponibilidad WHERE cura = ? AND tipo = 'ocupado' AND inicio < ? AND ? < fin`).bind(cura, fin, ini).first();
  return d ? 'ha marcado esas fechas como no disponibles' : '';
}
// Equipo: el organizador principal («dueno»), coordinadores (gestionan casi todo) y servidores (día del retiro).
const NIV = { servidor: 1, coordinador: 2, dueno: 3 };
async function nivelEn(c, r, uid) {
  if (!uid) return null;
  if (r.organizador === uid) return { nivel: 'dueno', salud: true };
  const m = await c.DB.prepare('SELECT rol, salud FROM equipo WHERE retiro = ? AND usuario = ?').bind(r.id, uid).first();
  return m ? { nivel: m.rol, salud: m.rol === 'coordinador' || !!m.salud } : null;
}
async function puede(c, r, min) {
  const y = need(c), a = await nivelEn(c, r, y.id);
  if (!a || NIV[a.nivel] < NIV[min]) fail(403, min === 'dueno' ? 'Solo el organizador principal puede hacer esto.' : 'No tienes permiso para esto en este retiro.');
  return { y, ...a };
}
// Pasa a «inscrito» a quien lleve más tiempo en lista de espera mientras queden plazas.
async function promueve(c, r) {
  for (let i = 0; i < 50; i++) {
    const x = await c.DB.prepare(`UPDATE inscripciones SET estado = 'inscrito' WHERE id = (SELECT id FROM inscripciones WHERE retiro = ? AND estado = 'espera' ORDER BY id LIMIT 1)
      AND (SELECT COUNT(*) FROM inscripciones WHERE retiro = ? AND estado = 'inscrito') < (SELECT plazas FROM retiros WHERE id = ?) RETURNING usuario, asistente`).bind(r.id, r.id, r.id).first();
    if (!x) return;
    await enviar(c, r.organizador, x.usuario, `¡Buenas noticias! Se ha liberado una plaza en «${r.titulo}» (${fechaTxt(r.inicio)}) y ${x.asistente} ha pasado de la lista de espera a estar inscrito. Si ya no podéis ir, cancela la plaza para que la aproveche otra persona.`);
  }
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
const calendario = (nombre, evs) => new Response(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Hoy hay misa//Retiros//ES\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:${icsEsc(nombre)}\r\nX-WR-TIMEZONE:Europe/Madrid\r\nREFRESH-INTERVAL;VALUE=DURATION:PT6H\r\n${VTZ}${evs.join('')}END:VCALENDAR\r\n`,
  { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline; filename="hoyhaymisa.ics"' } });
const descRetiro = r => [r.descripcion, r.encuentro ? 'Punto de encuentro: ' + r.encuentro : '', r.llevar ? 'Qué llevar: ' + r.llevar : '', r.cura_nombre ? 'Sacerdote: ' + r.cura_nombre : '', 'Organiza: ' + r.org_nombre].filter(Boolean).join('\n\n');

// ---------- rutas ----------
const R = [];
const ruta = (m, p, f) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), f]);

// Cuentas
ruta('POST', 'auth/registro', async (c, b) => {
  await limite(c, 'reg:' + c.ip, 8, 60);
  const email = txt(b.email, 160).toLowerCase(), nombre = txt(b.nombre, 80, 3, 'El nombre');
  const rol = PERFILES.includes(b.rol) ? b.rol : fail(400, 'Elige un tipo de cuenta.');
  if (!EMAIL.test(email)) fail(400, 'El email no parece válido.');
  if (typeof b.pass !== 'string' || b.pass.length < 8 || b.pass.length > 200) fail(400, 'La contraseña debe tener al menos 8 caracteres.');
  if (/^(.)\1+$|^(12345678|password|contraseña|qwertyui)/i.test(b.pass)) fail(400, 'Esa contraseña es demasiado fácil. Elige otra.');
  const nac = String(b.nacimiento || ''); if (!FD.test(nac) || nac < '1900-01-01') fail(400, 'Indica tu fecha de nacimiento.');
  const ed = edadEn(nac, hoy());
  if (ed < 14) fail(400, 'Para crear una cuenta tienes que tener al menos 14 años. Pide a tu padre, madre o tutor que te inscriba desde su cuenta.');
  if (rol !== 'asistente' && ed < 18) fail(400, 'Las cuentas de organizador, sacerdote y espacio son solo para mayores de edad.');
  if (b.acepto !== true) fail(400, 'Tienes que aceptar las condiciones y la política de privacidad.');
  if (await c.DB.prepare('SELECT 1 FROM usuarios WHERE email = ?').bind(email).first()) fail(409, 'Ya hay una cuenta con ese email. Inicia sesión.');
  const v = VERIFICAR.includes(rol);
  const r = await c.DB.prepare(`INSERT INTO usuarios (email, nombre, pass, rol, roles, solicita, nacimiento, ciudad, diocesis, bio, verificado, ics) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(email, nombre, await hashPass(b.pass), rol, v || rol === 'asistente' ? '' : rol, v ? rol : '', nac, txt(b.ciudad, 80), txt(b.diocesis, 120), txt(b.bio, 1500), v ? 0 : 1, rnd(24)).first();
  return [{ ok: true }, 201, { 'set-cookie': await sesion(c, r.id) }];
});
ruta('POST', 'auth/login', async (c, b) => {
  const email = txt(b.email, 160).toLowerCase();
  await limite(c, 'log:' + c.ip, 10, 15);
  await limite(c, 'loge:' + (await sha256(email)).slice(0, 20), 12, 60);
  const u = await c.DB.prepare('SELECT * FROM usuarios WHERE email = ?').bind(email).first();
  const ok = await okPass(String(b.pass || ''), u ? u.pass : '');
  if (!u || !ok) fail(401, 'Email o contraseña incorrectos.');
  if (u.bloqueado) fail(403, 'Esta cuenta está bloqueada. Escríbenos si crees que es un error.');
  return [{ ok: true }, 200, { 'set-cookie': await sesion(c, u.id) }];
});
ruta('POST', 'auth/salir', async (c) => {
  if (c.tok) await c.DB.prepare('DELETE FROM sesiones WHERE token = ?').bind(c.tok).run();
  return [{ ok: true }, 200, { 'set-cookie': salir }];
});
ruta('POST', 'auth/salir-todo', async (c) => {
  const y = need(c); await c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(y.id).run();
  return [{ ok: true }, 200, { 'set-cookie': salir }];
});
ruta('GET', 'auth/yo', async (c) => {
  if (!c.yo) return { yo: null };
  const y = c.yo;
  const { n } = await c.DB.prepare(`SELECT COUNT(*) n FROM mensajes m JOIN conversaciones v ON v.id = m.conv
    LEFT JOIN leidos l ON l.conv = m.conv AND l.usuario = ? WHERE (v.a = ? OR v.b = ?) AND m.autor != ? AND m.id > COALESCE(l.ultimo, 0)`).bind(y.id, y.id, y.id, y.id).first();
  return { yo: { ...publicoU(y), email: y.email, ics: y.ics, solicita: lista(y.solicita), nacimiento: y.nacimiento, coordina: await coordinaAlgo(c, y.id) }, noLeidos: n };
});
ruta('PUT', 'auth/perfil', async (c, b) => {
  const y = need(c);
  await c.DB.prepare('UPDATE usuarios SET nombre = ?, ciudad = ?, diocesis = ?, bio = ? WHERE id = ?')
    .bind(txt(b.nombre, 80, 3, 'El nombre'), txt(b.ciudad, 80), txt(b.diocesis, 120), txt(b.bio, 1500), y.id).run();
  if (b.pass) {
    if (!(await okPass(String(b.actual || ''), y.pass))) fail(400, 'La contraseña actual no es correcta.');
    if (String(b.pass).length < 8) fail(400, 'La nueva contraseña debe tener al menos 8 caracteres.');
    await c.DB.batch([c.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await hashPass(b.pass), y.id),
      c.DB.prepare('DELETE FROM sesiones WHERE usuario = ? AND token != ?').bind(y.id, c.tok || '')]);
  }
  return { ok: true };
});
ruta('POST', 'auth/perfiles', async (c, b) => {     // activar otro perfil en la misma cuenta
  const y = need(c), p = b.perfil;
  if (!['organizador', 'cura', 'espacio'].includes(p)) fail(400, 'Perfil no válido.');
  if (edadEn(y.nacimiento, hoy()) < 18) fail(400, 'Este perfil es solo para mayores de edad.');
  if (tiene(y, p) || pide(y, p)) return { ok: true };
  if (VERIFICAR.includes(p)) {
    const dio = txt(b.diocesis, 120);
    if (p === 'cura' && dio.length < 2 && !y.diocesis) fail(400, 'Indica tu diócesis o comunidad.');
    await c.DB.prepare(`UPDATE usuarios SET solicita = ?, diocesis = CASE WHEN ? != '' THEN ? ELSE diocesis END WHERE id = ?`).bind([...lista(y.solicita), p].join(','), dio, dio, y.id).run();
    return { ok: true, pendiente: true };
  }
  await c.DB.prepare('UPDATE usuarios SET roles = ? WHERE id = ?').bind([...lista(y.roles), p].join(','), y.id).run();
  return { ok: true };
});
ruta('POST', 'auth/borrar', async (c, b) => {
  const y = need(c);
  if (!(await okPass(String(b.pass || ''), y.pass))) fail(400, 'La contraseña no es correcta.');
  for (const r of (await c.DB.prepare(SEL_RETIRO + ` WHERE r.organizador = ? AND r.estado = 'publicado' AND r.fin >= ?`).bind(y.id, hoy()).all()).results)
    for (const i of (await c.DB.prepare(`SELECT DISTINCT usuario FROM inscripciones WHERE retiro = ?`).bind(r.id).all()).results)
      await enviar(c, y.id, i.usuario, `El retiro «${r.titulo}» (${fechaTxt(r.inicio)}) se ha cancelado porque el organizador ha cerrado su cuenta.`);
  await c.DB.batch([
    c.DB.prepare('DELETE FROM cartas WHERE insc IN (SELECT id FROM inscripciones WHERE usuario = ?)').bind(y.id),
    c.DB.prepare('DELETE FROM equipo WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM grupo_miembros WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM grupo_mensajes WHERE autor = ?').bind(y.id),
    c.DB.prepare('DELETE FROM valoraciones WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM inscripciones WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(y.id),
    c.DB.prepare('DELETE FROM disponibilidad WHERE cura = ?').bind(y.id),
    c.DB.prepare(`UPDATE retiros SET cura = NULL WHERE cura = ?`).bind(y.id),
    c.DB.prepare(`UPDATE retiros SET estado = 'cancelado' WHERE organizador = ?`).bind(y.id),
    c.DB.prepare(`DELETE FROM fotos WHERE espacio IN (SELECT id FROM espacios WHERE propietario = ?)`).bind(y.id),
    c.DB.prepare(`UPDATE espacios SET activo = 0 WHERE propietario = ?`).bind(y.id),
    c.DB.prepare(`UPDATE reservas SET estado = 'cancelada' WHERE (usuario = ? OR espacio IN (SELECT id FROM espacios WHERE propietario = ?)) AND estado IN ('pendiente','confirmada','bloqueo')`).bind(y.id, y.id),
    c.DB.prepare(`UPDATE usuarios SET email = ?, nombre = 'Cuenta eliminada', pass = '', bio = '', ciudad = '', diocesis = '', nacimiento = '1900-01-01', roles = '', solicita = '', bloqueado = 1, ics = ? WHERE id = ?`).bind('borrado-' + y.id + '@hoyhaymisa.invalid', rnd(24), y.id),
  ]);
  return [{ ok: true }, 200, { 'set-cookie': salir }];
});
ruta('GET', 'auth/mis-datos', async (c) => {     // derecho de acceso y portabilidad
  const y = need(c);
  const q = async (sql, ...a) => (await c.DB.prepare(sql).bind(...a).all()).results;
  const out = {
    cuenta: { ...publicoU(y), email: y.email, nacimiento: y.nacimiento, creado: y.creado, solicita: lista(y.solicita) },
    inscripciones: await q('SELECT i.asistente, i.estado, i.nacimiento, i.telefono, i.emergencia, i.salud, i.dieta, i.invita, i.tutor, i.imagen, i.pagado, i.creado, r.titulo, r.inicio FROM inscripciones i JOIN retiros r ON r.id = i.retiro WHERE i.usuario = ?', y.id),
    retirosOrganizados: await q('SELECT * FROM retiros WHERE organizador = ?', y.id),
    disponibilidad: await q('SELECT inicio, fin, tipo, nota FROM disponibilidad WHERE cura = ?', y.id),
    espacios: await q('SELECT id, nombre, descripcion, ciudad, direccion, capacidad, precio, servicios FROM espacios WHERE propietario = ?', y.id),
    reservas: await q('SELECT espacio, inicio, fin, estado, personas, mensaje, creado FROM reservas WHERE usuario = ?', y.id),
    mensajesEnviados: await q('SELECT texto, creado FROM mensajes WHERE autor = ?', y.id),
    equipo: await q('SELECT r.titulo, e.rol, e.ministerio, e.dieta, e.creado FROM equipo e JOIN retiros r ON r.id = e.retiro WHERE e.usuario = ?', y.id),
    valoraciones: await q('SELECT r.titulo, v.nota, v.texto, v.esp_nota, v.esp_texto, v.esp_publica, v.creado FROM valoraciones v JOIN retiros r ON r.id = v.retiro WHERE v.usuario = ?', y.id),
    mensajesEnGrupos: await q('SELECT r.titulo, g.texto, g.creado FROM grupo_mensajes g JOIN retiros r ON r.id = g.retiro WHERE g.autor = ?', y.id),
    cartasRecibidas: await q('SELECT i.asistente AS para, r.titulo, ca.nombre AS de, ca.texto, ca.archivo_nombre, ca.creado FROM cartas ca JOIN inscripciones i ON i.id = ca.insc JOIN retiros r ON r.id = ca.retiro WHERE i.usuario = ? AND (r.cartas_abiertas = 1 OR r.fin <= ?) AND ca.oculta = 0', y.id, ahoraLocal()),
  };
  return new Response(JSON.stringify(out, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="mis-datos-hoyhaymisa.json"', 'cache-control': 'no-store' } });
});

// Retiros
ruta('GET', 'retiros', async (c, b, q) => {
  await limpiaSensibles(c);
  const desde = FD.test(q.get('desde') || '') ? q.get('desde') : hoy();
  const hasta = FD.test(q.get('hasta') || '') ? q.get('hasta') + 'T23:59' : '9999';
  const { results } = await c.DB.prepare(SEL_RETIRO + ` WHERE r.estado = 'publicado' AND r.oculto = 0 AND r.fin >= ? AND r.inicio <= ? ORDER BY r.demo, r.inicio LIMIT 300`).bind(desde, hasta).all();
  return results.map(retiroPub);
});
ruta('GET', 'retiros/:id', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), out = retiroPub(r), y = c.yo, a = y ? await nivelEn(c, r, y.id) : null;
  if (r.oculto) {
    const ok = (q.get('inv') && q.get('inv') === r.invitacion) || a || (y && (r.cura === y.id || await c.DB.prepare('SELECT 1 FROM inscripciones WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first()));
    if (!ok) fail(404, 'Este retiro es privado. Para verlo necesitas el enlace de invitación de quien te invita.');
    out.inv = r.invitacion;
  }
  if (y) {
    out.misInscripciones = (await c.DB.prepare('SELECT id, asistente, estado, pagado FROM inscripciones WHERE retiro = ? AND usuario = ? ORDER BY id').bind(r.id, y.id).all()).results;
    out.soyOrganizador = r.organizador === y.id; out.soyCura = r.cura === y.id; out.miNivel = a ? a.nivel : null; out.veoSalud = !!(a && a.salud);
    if (a && NIV[a.nivel] >= 2) {
      out.inscritosLista = (await c.DB.prepare(`SELECT i.*, u.nombre AS cuenta FROM inscripciones i JOIN usuarios u ON u.id = i.usuario WHERE i.retiro = ? ORDER BY i.estado DESC, i.id`).bind(r.id).all()).results
        .map(i => ({ ...i, cartas_token: undefined, edad: i.nacimiento ? edadEn(i.nacimiento, r.inicio) : null }));
      out.peticiones = (await c.DB.prepare(`SELECT p.id, p.origen, p.estado, p.creado, u.id AS cura, u.nombre FROM peticiones p JOIN usuarios u ON u.id = p.cura WHERE p.retiro = ? ORDER BY p.id DESC`).bind(r.id).all()).results;
      out.invitacion = r.invitacion; out.equipoToken = r.equipo_token;
    } else if (a) {
      out.inscritosLista = (await c.DB.prepare(`SELECT id, asistente, estado, nacimiento, invita, dieta, salud, habitacion, llegada FROM inscripciones WHERE retiro = ? ORDER BY estado DESC, asistente`).bind(r.id).all()).results
        .map(i => ({ id: i.id, asistente: i.asistente, estado: i.estado, invita: i.invita, habitacion: i.habitacion, llegada: i.llegada, edad: i.nacimiento ? edadEn(i.nacimiento, r.inicio) : null, ...(a.salud ? { dieta: i.dieta, salud: i.salud } : {}) }));
    }
    if (out.misInscripciones.length || a) out.miGrupo = !!(await c.DB.prepare('SELECT 1 FROM grupo_miembros WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first());
    if (tiene(y, 'cura')) out.miPeticion = await c.DB.prepare(`SELECT id, origen, estado FROM peticiones WHERE retiro = ? AND cura = ? ORDER BY id DESC LIMIT 1`).bind(r.id, y.id).first();
  }
  return out;
});
ruta('GET', 'invitacion/:token', async (c, b, q, p) => {   // enlace de invitación de un retiro privado
  const r = /^[\w-]{20,64}$/.test(p.token) ? await c.DB.prepare('SELECT id FROM retiros WHERE invitacion = ?').bind(p.token).first() : null;
  if (!r) fail(404, 'Este enlace de invitación no es válido o ha caducado. Pide uno nuevo a quien te invitó.');
  return { id: r.id };
});
ruta('POST', 'retiros', async (c, b) => {
  const y = need(c, 'organizador'), r = leeRetiro(b);
  await limite(c, 'ret:' + y.id, 20, 60 * 24);
  const x = await c.DB.prepare(`INSERT INTO retiros (organizador, titulo, descripcion, publico, inicio, fin, lugar, ciudad, espacio, plazas, precio, edad_min, edad_max, limite, programa, llevar, encuentro, cancelacion, normas, espera, oculto, invitacion, equipo_token)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(y.id, r.titulo, r.descripcion, r.publico, r.inicio, r.fin, r.lugar, r.ciudad, r.espacio, r.plazas, r.precio, r.edad_min, r.edad_max, r.limite, r.programa, r.llevar, r.encuentro, r.cancelacion, r.normas, r.espera, r.oculto, rnd(18), rnd(18)).first();
  return [{ ok: true, id: x.id }, 201];
});
ruta('PUT', 'retiros/:id', async (c, b, q, p) => {
  const old = await getRetiro(c, +p.id), { y } = await puede(c, old, 'coordinador');
  if (old.estado !== 'publicado') fail(400, 'Este retiro está cancelado.');
  const r = leeRetiro(b);
  if (r.plazas < old.inscritos) fail(400, `Ya hay ${old.inscritos} inscritos: no puedes dejar menos plazas.`);
  const cambianFechas = r.inicio !== old.inicio || r.fin !== old.fin;
  if (old.cura && cambianFechas) { const cf = await conflictosCura(c, old.cura, r.inicio, r.fin, old.id); if (cf) fail(409, `El sacerdote confirmado ${cf}. Habla con él antes de cambiar las fechas.`); }
  await c.DB.prepare(`UPDATE retiros SET titulo=?, descripcion=?, publico=?, inicio=?, fin=?, lugar=?, ciudad=?, espacio=?, plazas=?, precio=?, edad_min=?, edad_max=?, limite=?, programa=?, llevar=?, encuentro=?, cancelacion=?, normas=?, espera=?, oculto=?, invitacion = COALESCE(invitacion, ?), equipo_token = COALESCE(equipo_token, ?) WHERE id = ?`)
    .bind(r.titulo, r.descripcion, r.publico, r.inicio, r.fin, r.lugar, r.ciudad, r.espacio || old.espacio, r.plazas, r.precio, r.edad_min, r.edad_max, r.limite, r.programa, r.llevar, r.encuentro, r.cancelacion, r.normas, r.espera, r.oculto, rnd(18), rnd(18), old.id).run();
  if (r.plazas > old.plazas) await promueve(c, { ...old, plazas: r.plazas });
  if (cambianFechas) {
    const aviso = `Cambio de fechas en «${r.titulo}»: ahora es del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}. Si estás suscrito a tu calendario de Hoy hay misa, se actualizará solo.`;
    if (old.cura) await enviar(c, y.id, old.cura, aviso);
    for (const i of (await c.DB.prepare('SELECT DISTINCT usuario FROM inscripciones WHERE retiro = ?').bind(old.id).all()).results) await enviar(c, y.id, i.usuario, aviso);
  }
  return { ok: true };
});
ruta('POST', 'retiros/:id/cancelar', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), { y } = await puede(c, r, 'dueno');
  await c.DB.batch([
    c.DB.prepare(`UPDATE retiros SET estado = 'cancelado' WHERE id = ?`).bind(r.id),
    c.DB.prepare(`UPDATE peticiones SET estado = 'cancelada' WHERE retiro = ? AND estado = 'pendiente'`).bind(r.id),
  ]);
  const motivo = txt(b.motivo, 500);
  if (r.cura) await enviar(c, y.id, r.cura, `He cancelado el retiro «${r.titulo}» (${fechaTxt(r.inicio)}). Esas fechas vuelven a quedar libres en tu agenda.${motivo ? ' ' + motivo : ''}`);
  for (const i of (await c.DB.prepare('SELECT DISTINCT usuario FROM inscripciones WHERE retiro = ?').bind(r.id).all()).results)
    await enviar(c, y.id, i.usuario, `Lo siento: el retiro «${r.titulo}» del ${fechaTxt(r.inicio)} se ha cancelado.${motivo ? ' ' + motivo : ''}`);
  return { ok: true };
});
ruta('POST', 'retiros/:id/inscribir', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id); noDemo(r);
  if (r.estado !== 'publicado') fail(400, 'Este retiro está cancelado.');
  if (r.inicio <= ahoraLocal()) fail(400, 'Este retiro ya ha empezado.');
  if (r.limite && r.limite < hoy()) fail(400, 'El plazo de inscripción ya ha terminado.');
  const propio = b.propio !== false;
  const asis = propio ? y.nombre : txt(b.asistente, 80, 3, 'El nombre de la persona');
  const nac = propio ? y.nacimiento : String(b.nacimiento || '');
  if (!FD.test(nac)) fail(400, 'Indica la fecha de nacimiento de quien va al retiro.');
  const ed = edadEn(nac, r.inicio.slice(0, 10)), edCuenta = edadEn(y.nacimiento, hoy());
  if (r.edad_min !== null && ed < r.edad_min) fail(400, `Este retiro es a partir de ${r.edad_min} años.`);
  if (r.edad_max !== null && ed > r.edad_max) fail(400, `Este retiro es hasta los ${r.edad_max} años.`);
  if (!propio && edCuenta < 18) fail(400, 'Solo un adulto puede inscribir a otra persona.');
  const telefono = tel(b.telefono, 'Teléfono de contacto');
  const emergencia = `${txt(b.emergenciaNombre, 80, 3, 'El contacto de emergencia')} · ${tel(b.emergenciaTel, 'Teléfono de emergencia')}`;
  let tutor = '';
  if (edadEn(nac, hoy()) < 18) {
    if (b.tutorOk !== true) fail(400, 'Para un menor hace falta la autorización del padre, madre o tutor.');
    tutor = propio ? `${txt(b.tutorNombre, 80, 3, 'El nombre del padre, madre o tutor')} · ${tel(b.tutorTel, 'Teléfono del padre, madre o tutor')}` : `${y.nombre} (titular de la cuenta) · ${telefono}`;
  }
  if (r.oculto && String(b.inv || '') !== r.invitacion && !(await nivelEn(c, r, y.id))) fail(403, 'Este retiro es privado: para apuntarte necesitas el enlace de invitación.');
  const salud = txt(b.salud, 800), dieta = txt(b.dieta, 400), invita = txt(b.invita, 100);
  if ((salud || dieta) && b.saludOk !== true) fail(400, 'Para guardar alergias, dieta o medicación necesitamos tu consentimiento expreso.');
  if (r.normas && b.normasOk !== true) fail(400, 'Tienes que aceptar las normas del retiro.');
  const n = (await c.DB.prepare('SELECT COUNT(*) n FROM inscripciones WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first()).n;
  if (n >= 8) fail(400, 'Puedes inscribir como máximo a 8 personas desde una cuenta.');
  if (await c.DB.prepare('SELECT 1 FROM inscripciones WHERE retiro = ? AND usuario = ? AND asistente = ?').bind(r.id, y.id, asis).first()) fail(409, `${asis} ya está inscrito en este retiro.`);
  const cols = '(retiro, usuario, asistente, estado, nacimiento, telefono, emergencia, salud, tutor, imagen, dieta, invita)';
  const vals = [r.id, y.id, asis, nac, telefono, emergencia, salud, tutor, b.imagenOk === true ? 1 : 0, dieta, invita];
  let x = await c.DB.prepare(`INSERT INTO inscripciones ${cols} SELECT ?, ?, ?, 'inscrito', ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM inscripciones WHERE retiro = ? AND estado = 'inscrito') < (SELECT plazas FROM retiros WHERE id = ?) RETURNING id`).bind(...vals, r.id, r.id).first();
  if (x) return [{ ok: true, libres: r.plazas - r.inscritos - 1 }, 201];
  if (!r.espera) fail(409, 'Lo siento, no quedan plazas.');
  x = await c.DB.prepare(`INSERT INTO inscripciones ${cols} VALUES (?, ?, ?, 'espera', ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`).bind(...vals).first();
  const pos = (await c.DB.prepare(`SELECT COUNT(*) n FROM inscripciones WHERE retiro = ? AND estado = 'espera' AND id <= ?`).bind(r.id, x.id).first()).n;
  return [{ ok: true, espera: true, posicion: pos }, 201];
});
ruta('POST', 'retiros/:id/desinscribir', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id), id = int(b.inscripcion, 1, 1e12, 'La inscripción');
  const i = await c.DB.prepare('SELECT * FROM inscripciones WHERE id = ? AND retiro = ?').bind(id, r.id).first();
  const ga = await nivelEn(c, r, y.id), gestor = !!ga && NIV[ga.nivel] >= 2;
  if (!i || (i.usuario !== y.id && !gestor)) fail(404, 'No he encontrado esa inscripción.');
  await c.DB.batch([c.DB.prepare('DELETE FROM cartas WHERE insc = ?').bind(id), c.DB.prepare('DELETE FROM inscripciones WHERE id = ?').bind(id)]);
  if (gestor && i.usuario !== y.id) await enviar(c, y.id, i.usuario, `He anulado la inscripción de ${i.asistente} en «${r.titulo}».${b.motivo ? ' ' + txt(b.motivo, 400) : ''}`);
  if (i.estado === 'inscrito') await promueve(c, r);
  return { ok: true };
});
ruta('POST', 'inscripciones/:id', async (c, b, q, p) => {     // el organizador marca pago o nota
  const i = await c.DB.prepare('SELECT * FROM inscripciones WHERE id = ?').bind(+p.id).first(); if (!i) fail(404, 'No he encontrado esa inscripción.');
  await puede(c, await getRetiro(c, i.retiro), 'coordinador');
  await c.DB.prepare('UPDATE inscripciones SET pagado = ?, nota = ? WHERE id = ?').bind(b.pagado === undefined ? i.pagado : (b.pagado ? 1 : 0), b.nota === undefined ? i.nota : txt(b.nota, 300), i.id).run();
  return { ok: true };
});
ruta('POST', 'retiros/:id/mensaje', async (c, b, q, p) => {     // mensaje a los inscritos
  const r = await getRetiro(c, +p.id), { y } = await puede(c, r, 'coordinador');
  const texto = txt(b.texto, 2000, 2, 'El mensaje'), quien = b.a === 'espera' ? 'espera' : b.a === 'todos' ? null : 'inscrito';
  await limite(c, 'bcast:' + y.id, 10, 60);
  const { results } = b.a === 'equipo'
    ? await c.DB.prepare('SELECT usuario FROM equipo WHERE retiro = ? UNION SELECT ? AS usuario').bind(r.id, r.organizador).all()
    : await c.DB.prepare(`SELECT DISTINCT usuario FROM inscripciones WHERE retiro = ?${quien ? ' AND estado = ?' : ''}`).bind(...(quien ? [r.id, quien] : [r.id])).all();
  for (const i of results) await enviar(c, y.id, i.usuario, `[${r.titulo}] ${texto}`);
  return { ok: true, enviados: results.length };
});

// Sacerdotes
ruta('GET', 'curas', async (c) => {
  const { results } = await c.DB.prepare(`SELECT u.id, u.nombre, u.ciudad, u.diocesis, u.bio, u.demo,
      (SELECT COUNT(*) FROM disponibilidad d WHERE d.cura = u.id AND d.tipo = 'libre' AND d.fin >= ?) AS huecos,
      (SELECT MIN(d.inicio) FROM disponibilidad d WHERE d.cura = u.id AND d.tipo = 'libre' AND d.fin >= ?) AS proximo
    FROM usuarios u WHERE (',' || u.roles || ',') LIKE '%,cura,%' AND u.bloqueado = 0 ORDER BY u.demo, huecos DESC, u.nombre`).bind(ahoraLocal(), ahoraLocal()).all();
  return results.map(x => ({ ...x, demo: !!x.demo }));
});
ruta('GET', 'curas/:id', async (c, b, q, p) => {
  const u = await c.DB.prepare(`SELECT * FROM usuarios WHERE id = ? AND (',' || roles || ',') LIKE '%,cura,%' AND bloqueado = 0`).bind(+p.id).first();
  if (!u) fail(404, 'No he encontrado a ese sacerdote.');
  const desde = ahoraLocal();
  const disp = (await c.DB.prepare(`SELECT id, inicio, fin, tipo, CASE WHEN tipo = 'libre' THEN nota ELSE '' END AS nota FROM disponibilidad WHERE cura = ? AND fin >= ? ORDER BY inicio`).bind(u.id, desde).all()).results;
  const ret = (await c.DB.prepare(`SELECT CASE WHEN oculto = 1 THEN NULL ELSE id END AS id, CASE WHEN oculto = 1 THEN 'Retiro privado' ELSE titulo END AS titulo, inicio, fin, ciudad FROM retiros WHERE cura = ? AND estado = 'publicado' AND fin >= ? ORDER BY inicio`).bind(u.id, desde).all()).results;
  return { ...publicoU(u), disponibilidad: disp, retiros: ret };
});
ruta('POST', 'disponibilidad', async (c, b) => {
  const y = need(c, 'cura'), ini = String(b.inicio || ''), fin = String(b.fin || ''), tipo = b.tipo === 'ocupado' ? 'ocupado' : 'libre';
  if (!FH.test(ini) || !FH.test(fin) || fin <= ini) fail(400, 'Revisa las fechas: el fin tiene que ser posterior al inicio.');
  if (fin < ahoraLocal()) fail(400, 'Esas fechas ya han pasado.');
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM disponibilidad WHERE cura = ? AND fin >= ?').bind(y.id, ahoraLocal()).first();
  if (n >= 200) fail(400, 'Tienes demasiados tramos en la agenda. Borra alguno.');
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
  const u = await c.DB.prepare(`SELECT id, nombre, demo FROM usuarios WHERE id = ? AND (',' || roles || ',') LIKE '%,cura,%' AND bloqueado = 0`).bind(cura).first();
  if (!u) fail(404, 'No he encontrado a ese sacerdote.'); noDemo(u);
  const cf = await conflictosCura(c, cura, r.inicio, r.fin); if (cf) fail(409, `${u.nombre} ${cf}.`);
  if (await c.DB.prepare(`SELECT 1 FROM peticiones WHERE retiro = ? AND cura = ? AND estado = 'pendiente'`).bind(r.id, cura).first()) fail(409, 'Ya le has invitado. Espera su respuesta.');
  await limite(c, 'inv:' + y.id, 30, 60 * 24);
  await c.DB.prepare(`INSERT INTO peticiones (retiro, cura, origen) VALUES (?,?,'organizador')`).bind(r.id, cura).run();
  await enviar(c, y.id, cura, `Le invito a acompañar el retiro «${r.titulo}» en ${r.ciudad}, del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${b.mensaje ? '\n\n' + txt(b.mensaje, 1000) : ''}\n\nPuede aceptarlo o rechazarlo desde «Mi panel».`);
  return [{ ok: true }, 201];
});
ruta('POST', 'retiros/:id/ofrecer', async (c, b, q, p) => {
  const y = need(c, 'cura'), r = await getRetiro(c, +p.id); noDemo(r);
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
    await enviar(c, y.id, otro, `${y.id === pe.cura ? 'No puedo acompañar' : 'Gracias, pero esta vez no podemos contar contigo para'} el retiro «${r.titulo}» (${fechaTxt(r.inicio)}).${b.mensaje ? ' ' + txt(b.mensaje, 500) : ''}`);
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
const SEL_ESP = `SELECT e.*, u.nombre AS prop_nombre, (SELECT id FROM fotos f WHERE f.espacio = e.id ORDER BY f.orden, f.id LIMIT 1) AS portada,
  (SELECT COUNT(*) FROM fotos f WHERE f.espacio = e.id) AS nfotos,
  (SELECT ROUND(AVG(v.esp_nota), 1) FROM valoraciones v JOIN retiros t ON t.id = v.retiro WHERE t.espacio = e.id AND v.esp_nota IS NOT NULL) AS nota,
  (SELECT COUNT(v.esp_nota) FROM valoraciones v JOIN retiros t ON t.id = v.retiro WHERE t.espacio = e.id) AS nnotas FROM espacios e JOIN usuarios u ON u.id = e.propietario`;
const espPub = e => ({ id: e.id, nombre: e.nombre, descripcion: e.descripcion, ciudad: e.ciudad, direccion: e.direccion, capacidad: e.capacidad, precio: e.precio, servicios: e.servicios,
  precioNoche: e.precio_noche, precioPersona: e.precio_persona, habitaciones: e.habitaciones, camas: e.camas, entrada: e.entrada, salida: e.salida, normas: e.normas,
  activo: !!e.activo, demo: !!e.demo, portada: e.portada, nfotos: e.nfotos, nota: e.nota, nnotas: e.nnotas, propietario: { id: e.propietario, nombre: e.prop_nombre } });
function leeEspacio(b) {
  const hh = v => { const s = String(v || ''); if (s && !/^\d{2}:\d{2}$/.test(s)) fail(400, 'Revisa las horas de entrada y salida.'); return s; };
  return { nombre: txt(b.nombre, 120, 3, 'El nombre'), descripcion: txt(b.descripcion, 4000), ciudad: txt(b.ciudad, 80, 2, 'La ciudad'), direccion: txt(b.direccion, 200),
    capacidad: int(b.capacidad, 1, 5000, 'La capacidad'), precio: txt(b.precio, 160), servicios: txt(b.servicios, 600), activo: b.activo === false ? 0 : 1,
    precio_noche: intOpt(b.precioNoche, 0, 1e6, 'El precio por noche'), precio_persona: intOpt(b.precioPersona, 0, 1e4, 'El precio por persona'),
    habitaciones: intOpt(b.habitaciones, 0, 5000, 'Las habitaciones'), camas: intOpt(b.camas, 0, 10000, 'Las camas'),
    entrada: hh(b.entrada), salida: hh(b.salida), normas: txt(b.normas, 2000) };
}
async function miEspacio(c, id) {
  const y = c.yo; if (!y) fail(401, 'Inicia sesión para continuar.');
  const e = await c.DB.prepare('SELECT * FROM espacios WHERE id = ?').bind(id).first();
  if (!e || e.propietario !== y.id) fail(403, 'Este espacio no es tuyo.');
  if (!tiene(y, 'espacio') && !pide(y, 'espacio')) fail(403, 'Necesitas el perfil de espacio.');
  return [y, e];
}
const pnomInicial = n => { const w = String(n || '').replace(/^(P\.|Padre|D\.|Dña\.)\s+/i, '').split(/\s+/); return w[0] + (w[1] ? ' ' + w[1][0] + '.' : ''); };
const caducaPend = () => new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19) + 'Z';
ruta('GET', 'espacios', async (c) => (await c.DB.prepare(SEL_ESP + ` WHERE e.activo = 1 AND (',' || u.roles || ',') LIKE '%,espacio,%' AND u.bloqueado = 0 ORDER BY e.demo, e.id DESC`).all()).results.map(espPub));
ruta('GET', 'espacios/:id', async (c, b, q, p) => {
  const e = await c.DB.prepare(SEL_ESP + ' WHERE e.id = ?').bind(+p.id).first(); if (!e) fail(404, 'Ese espacio no existe.');
  const out = espPub(e), mio = !!(c.yo && c.yo.id === e.propietario);
  if (!e.activo && !mio) fail(404, 'Este espacio no está disponible.');
  out.fotos = (await c.DB.prepare('SELECT id FROM fotos WHERE espacio = ? ORDER BY orden, id').bind(e.id).all()).results.map(f => f.id);
  out.ocupado = (await c.DB.prepare(`SELECT inicio, fin, estado FROM reservas WHERE espacio = ? AND fin >= ? AND (estado IN ('confirmada','bloqueo') OR (estado = 'pendiente' AND creado > ?)) ORDER BY inicio`).bind(e.id, hoy(), caducaPend()).all()).results;
  out.mio = mio;
  out.resenas = (await c.DB.prepare(`SELECT v.esp_nota AS nota, v.esp_texto AS texto, v.creado, u.nombre FROM valoraciones v JOIN retiros t ON t.id = v.retiro JOIN usuarios u ON u.id = v.usuario
    WHERE t.espacio = ? AND v.esp_publica = 1 AND v.esp_texto != '' AND u.bloqueado = 0 ORDER BY v.id DESC LIMIT 30`).bind(e.id).all()).results
    .map(x => ({ nota: x.nota, texto: x.texto, mes: x.creado.slice(0, 7) }));
  if (mio) out.reservas = (await c.DB.prepare(`SELECT r.*, u.nombre AS quien, t.titulo AS retiro_titulo FROM reservas r JOIN usuarios u ON u.id = r.usuario LEFT JOIN retiros t ON t.id = r.retiro WHERE r.espacio = ? AND r.fin >= ? ORDER BY r.inicio`).bind(e.id, hoy()).all()).results;
  if (c.yo && !mio) out.misReservas = (await c.DB.prepare(`SELECT id, inicio, fin, estado, personas FROM reservas WHERE espacio = ? AND usuario = ? AND fin >= ? ORDER BY inicio`).bind(e.id, c.yo.id, hoy()).all()).results;
  return out;
});
ruta('POST', 'espacios', async (c, b) => {
  const y = c.yo; if (!y) fail(401, 'Inicia sesión para continuar.');
  if (!tiene(y, 'espacio') && !pide(y, 'espacio')) fail(403, 'Activa el perfil de espacio en «Mi panel».');
  const e = leeEspacio(b);
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM espacios WHERE propietario = ?').bind(y.id).first(); if (n >= 30) fail(400, 'Has alcanzado el máximo de espacios.');
  const x = await c.DB.prepare(`INSERT INTO espacios (propietario, nombre, descripcion, ciudad, direccion, capacidad, precio, servicios, activo, precio_noche, precio_persona, habitaciones, camas, entrada, salida, normas) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(y.id, e.nombre, e.descripcion, e.ciudad, e.direccion, e.capacidad, e.precio, e.servicios, e.activo, e.precio_noche, e.precio_persona, e.habitaciones, e.camas, e.entrada, e.salida, e.normas).first();
  return [{ ok: true, id: x.id }, 201];
});
ruta('PUT', 'espacios/:id', async (c, b, q, p) => {
  const [, old] = await miEspacio(c, +p.id), e = leeEspacio(b);
  await c.DB.prepare(`UPDATE espacios SET nombre=?, descripcion=?, ciudad=?, direccion=?, capacidad=?, precio=?, servicios=?, activo=?, precio_noche=?, precio_persona=?, habitaciones=?, camas=?, entrada=?, salida=?, normas=? WHERE id = ?`)
    .bind(e.nombre, e.descripcion, e.ciudad, e.direccion, e.capacidad, e.precio, e.servicios, e.activo, e.precio_noche, e.precio_persona, e.habitaciones, e.camas, e.entrada, e.salida, e.normas, old.id).run();
  return { ok: true };
});
ruta('DELETE', 'espacios/:id/fotos/:foto', async (c, b, q, p) => {
  const [, e] = await miEspacio(c, +p.id);
  await c.DB.prepare('DELETE FROM fotos WHERE id = ? AND espacio = ?').bind(+p.foto, e.id).run();
  return { ok: true };
});
ruta('POST', 'espacios/:id/portada/:foto', async (c, b, q, p) => {
  const [, e] = await miEspacio(c, +p.id);
  await c.DB.batch([c.DB.prepare('UPDATE fotos SET orden = orden + 1 WHERE espacio = ?').bind(e.id), c.DB.prepare('UPDATE fotos SET orden = 0 WHERE id = ? AND espacio = ?').bind(+p.foto, e.id)]);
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
  if (!e) fail(404, 'Este espacio no está disponible.'); noDemo(e);
  if (e.propietario === y.id) fail(400, 'No puedes reservar tu propio espacio: usa «Bloquear fechas».');
  const ini = String(b.inicio || ''), fin = String(b.fin || '');
  if (!FD.test(ini) || !FD.test(fin) || fin < ini) fail(400, 'Elige el día de llegada y el de salida.');
  if (ini < hoy()) fail(400, 'No puedes reservar días pasados.');
  if (fin > diaMas(hoy(), 730)) fail(400, 'Solo se puede reservar con dos años de antelación como máximo.');
  const personas = intOpt(b.personas, 1, 5000, 'El número de personas');
  if (personas && personas > e.capacidad) fail(400, `Este espacio admite hasta ${e.capacidad} personas.`);
  const retiro = b.retiro ? int(b.retiro, 1, 1e12, 'El retiro') : null;
  if (retiro && !(await c.DB.prepare('SELECT 1 FROM retiros WHERE id = ? AND organizador = ?').bind(retiro, y.id).first())) fail(403, 'Ese retiro no es tuyo.');
  await limite(c, 'res:' + y.id, 20, 60 * 24);
  const x = await c.DB.prepare(`INSERT INTO reservas (espacio, usuario, retiro, inicio, fin, estado, mensaje, personas) SELECT ?,?,?,?,?,'pendiente',?,?
    WHERE NOT EXISTS (SELECT 1 FROM reservas WHERE espacio = ? AND inicio <= ? AND ? <= fin AND (estado IN ('confirmada','bloqueo') OR (estado = 'pendiente' AND creado > ?))) RETURNING id`)
    .bind(e.id, y.id, retiro, ini, fin, txt(b.mensaje, 1000), personas, e.id, fin, ini, caducaPend()).first();
  if (!x) fail(409, 'Esas fechas ya están reservadas o pendientes de confirmar. Elige otras.');
  await enviar(c, y.id, e.propietario, `Solicitud de reserva de «${e.nombre}» del ${fechaTxt(ini)} al ${fechaTxt(fin)}${personas ? ` para ${personas} personas` : ''}.${b.mensaje ? '\n\n' + txt(b.mensaje, 1000) : ''}\n\nPuedes confirmarla o rechazarla desde la ficha del espacio o desde «Mi panel». Las fechas quedan apartadas 7 días mientras decides.`);
  return [{ ok: true, id: x.id }, 201];
});
ruta('POST', 'reservas/:id/:accion', async (c, b, q, p) => {
  const y = need(c), r = await c.DB.prepare('SELECT r.*, e.propietario, e.nombre FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE r.id = ?').bind(+p.id).first();
  if (!r) fail(404, 'No he encontrado esa reserva.');
  const prop = y.id === r.propietario, msg = b.mensaje ? ' ' + txt(b.mensaje, 500) : '';
  if (p.accion === 'cancelar') {
    if (y.id !== r.usuario && !prop) fail(403, 'Esta reserva no es tuya.');
    if (!['pendiente', 'confirmada', 'bloqueo'].includes(r.estado)) fail(400, 'Esta reserva ya no está activa.');
    await c.DB.prepare(`UPDATE reservas SET estado = 'cancelada' WHERE id = ?`).bind(r.id).run();
    if (r.estado !== 'bloqueo') await enviar(c, y.id, prop ? r.usuario : r.propietario, `Se ha cancelado la reserva de «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${msg}`);
    if (r.retiro && r.estado === 'confirmada') await c.DB.prepare('UPDATE retiros SET espacio = NULL WHERE id = ? AND espacio = ?').bind(r.retiro, r.espacio).run();
    return { ok: true };
  }
  if (!prop) fail(403, 'Solo el responsable del espacio puede responder.');
  if (r.estado !== 'pendiente') fail(400, 'Esta reserva ya no está pendiente.');
  if (p.accion === 'confirmar') {
    const choque = await c.DB.prepare(`SELECT 1 FROM reservas WHERE espacio = ? AND id != ? AND estado IN ('confirmada','bloqueo') AND inicio <= ? AND ? <= fin`).bind(r.espacio, r.id, r.fin, r.inicio).first();
    if (choque) fail(409, 'Ya tienes otra reserva confirmada esas fechas.');
    await c.DB.prepare(`UPDATE reservas SET estado = 'confirmada' WHERE id = ?`).bind(r.id).run();
    if (r.retiro) await c.DB.prepare('UPDATE retiros SET espacio = ? WHERE id = ? AND espacio IS NULL').bind(r.espacio, r.retiro).run();
    await enviar(c, y.id, r.usuario, `Reserva confirmada: «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}. Ya está en tu calendario.${msg}`);
  } else if (p.accion === 'rechazar') {
    await c.DB.prepare(`UPDATE reservas SET estado = 'rechazada' WHERE id = ?`).bind(r.id).run();
    await enviar(c, y.id, r.usuario, `No puedo confirmar la reserva de «${r.nombre}» del ${fechaTxt(r.inicio)} al ${fechaTxt(r.fin)}.${msg}`);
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
const coordinaAlgo = async (c, uid) => !!(await c.DB.prepare(`SELECT 1 FROM equipo q JOIN retiros r ON r.id = q.retiro WHERE q.usuario = ? AND q.rol = 'coordinador' AND r.estado = 'publicado' AND r.fin >= ? LIMIT 1`).bind(uid, diaMas(hoy(), -60)).first());
async function motivoNoEscribir(c, y, o) {
  if (o.bloqueado) return 'Esta cuenta ya no está activa.';
  if (o.demo) return 'Es una cuenta de ejemplo: no recibe mensajes.';
  // A los sacerdotes les escriben primero quienes organizan: organizadores, coordinación de un retiro y otros sacerdotes.
  if (tiene(o, 'cura') && !tiene(y, 'organizador') && !tiene(y, 'cura') && !(await coordinaAlgo(c, y.id)))
    return 'Solo pueden escribir primero a los sacerdotes los organizadores, la coordinación de un retiro y otros sacerdotes. Si necesitas algo del sacerdote de tu retiro, díselo al organizador.';
  if (!lista(o.roles).length) {   // protege a los asistentes (pueden ser menores): solo les escribe primero el organizador de un retiro en el que estén
    const gest = `(r.organizador = ? OR EXISTS (SELECT 1 FROM equipo q WHERE q.retiro = r.id AND q.usuario = ? AND q.rol = 'coordinador'))`;
    const ok = await c.DB.prepare(`SELECT 1 FROM inscripciones i JOIN retiros r ON r.id = i.retiro WHERE i.usuario = ? AND ${gest} LIMIT 1`).bind(o.id, y.id, y.id).first()
      || await c.DB.prepare(`SELECT 1 FROM equipo e JOIN retiros r ON r.id = e.retiro WHERE e.usuario = ? AND ${gest} LIMIT 1`).bind(o.id, y.id, y.id).first();
    if (!ok) return 'Solo puedes escribir primero a esta persona si está inscrita en uno de tus retiros o es de tu equipo.';
  }
  return '';
}
ruta('GET', 'mensajes/:otro', async (c, b, q, p) => {
  const y = need(c), o = await c.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(+p.otro).first();
  if (!o) fail(404, 'No he encontrado a esa persona.');
  const [a, bb] = y.id < o.id ? [y.id, o.id] : [o.id, y.id];
  const v = await c.DB.prepare('SELECT id FROM conversaciones WHERE a = ? AND b = ?').bind(a, bb).first();
  const msgs = v ? (await c.DB.prepare('SELECT id, autor, texto, creado FROM mensajes WHERE conv = ? ORDER BY id DESC LIMIT 300').bind(v.id).all()).results.reverse() : [];
  if (v && msgs.length) await c.DB.prepare('INSERT INTO leidos (conv, usuario, ultimo) VALUES (?,?,?) ON CONFLICT(conv, usuario) DO UPDATE SET ultimo = MAX(ultimo, excluded.ultimo)').bind(v.id, y.id, msgs[msgs.length - 1].id).run();
  const motivo = o.bloqueado || o.demo ? await motivoNoEscribir(c, y, o) : v ? '' : await motivoNoEscribir(c, y, o);
  return { otro: { id: o.id, nombre: o.nombre, rol: o.rol, roles: ['asistente', ...lista(o.roles)], bloqueado: !!o.bloqueado, demo: !!o.demo }, mensajes: msgs, noPuede: motivo };
});
ruta('POST', 'mensajes', async (c, b) => {
  const y = need(c), para = int(b.para, 1, 1e12, 'El destinatario'), texto = txt(b.texto, 2000, 1, 'El mensaje');
  if (para === y.id) fail(400, 'No puedes escribirte a ti mismo.');
  const o = await c.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(para).first();
  if (!o) fail(404, 'No he encontrado a esa persona.');
  const [a, bb] = y.id < o.id ? [y.id, o.id] : [o.id, y.id];
  const existe = await c.DB.prepare('SELECT 1 FROM conversaciones WHERE a = ? AND b = ?').bind(a, bb).first();
  const m = o.bloqueado || o.demo ? await motivoNoEscribir(c, y, o) : existe ? '' : await motivoNoEscribir(c, y, o);
  if (m) fail(403, m);
  await limite(c, 'msg:' + y.id, 40, 60);
  await enviar(c, y.id, o.id, texto);
  return [{ ok: true }, 201];
});
ruta('POST', 'reportes', async (c, b) => {
  const y = need(c), sobre = int(b.sobre, 1, 1e12, 'La persona');
  await limite(c, 'rep:' + y.id, 10, 60 * 24);
  await c.DB.prepare('INSERT INTO reportes (autor, sobre, motivo, contexto) VALUES (?,?,?,?)').bind(y.id, sobre, txt(b.motivo, 1000, 5, 'El motivo'), txt(b.contexto, 200)).run();
  return [{ ok: true }, 201];
});

// Panel privado
ruta('GET', 'panel', async (c) => {
  const y = need(c), d = hoy(), out = { perfiles: ['asistente', ...lista(y.roles)], solicita: lista(y.solicita) };
  await limpiaSensibles(c);
  out.inscripciones = (await c.DB.prepare(SEL_RETIRO.replace('FROM retiros r', ', i.id AS insc, i.asistente, i.estado AS insc_estado FROM inscripciones i JOIN retiros r ON r.id = i.retiro') + ' WHERE i.usuario = ? AND r.fin >= ? ORDER BY r.inicio').bind(y.id, d).all()).results
    .map(r => ({ ...retiroPub(r), insc: r.insc, asistente: r.asistente, inscEstado: r.insc_estado }));
  out.cartas = (await c.DB.prepare(`SELECT i.id AS insc, i.asistente, r.id AS retiro, r.titulo, r.inicio, r.fin, r.cartas_abiertas,
    CASE WHEN r.cartas_abiertas = 1 OR r.fin <= ? THEN (SELECT COUNT(*) FROM cartas ca WHERE ca.insc = i.id AND ca.oculta = 0) END AS n
    FROM inscripciones i JOIN retiros r ON r.id = i.retiro WHERE i.usuario = ? AND i.estado = 'inscrito' AND r.estado = 'publicado' AND r.demo = 0 AND r.fin >= ? ORDER BY r.inicio DESC`).bind(ahoraLocal(), y.id, diaMas(d, -365)).all()).results
    .map(x => ({ insc: x.insc, asistente: x.asistente, retiro: { id: x.retiro, titulo: x.titulo, inicio: x.inicio, fin: x.fin }, abiertas: x.n !== null, n: x.n }));
  out.equipo = (await c.DB.prepare(SEL_RETIRO.replace('FROM retiros r', ', q.rol AS eq_rol, q.ministerio AS eq_min FROM equipo q JOIN retiros r ON r.id = q.retiro') + ' WHERE q.usuario = ? AND r.fin >= ? ORDER BY r.inicio').bind(y.id, diaMas(d, -30)).all()).results
    .map(r => ({ ...retiroPub(r), rol: r.eq_rol, ministerio: r.eq_min }));
  out.grupos = (await c.DB.prepare(`SELECT r.id, r.titulo, r.inicio, r.fin, (SELECT COUNT(*) FROM grupo_mensajes g WHERE g.retiro = r.id) AS n FROM grupo_miembros m JOIN retiros r ON r.id = m.retiro WHERE m.usuario = ? AND r.grupo = 1 ORDER BY r.fin DESC`).bind(y.id).all()).results;
  out.valorar = (await c.DB.prepare(`SELECT r.id, r.titulo, r.inicio, r.fin, r.espacio, e.nombre AS espacio_nombre FROM retiros r LEFT JOIN espacios e ON e.id = r.espacio
    WHERE r.estado = 'publicado' AND r.demo = 0 AND r.fin <= ? AND r.fin >= ? AND r.organizador != ?
      AND (r.id IN (SELECT retiro FROM inscripciones WHERE usuario = ? AND estado = 'inscrito') OR r.id IN (SELECT retiro FROM equipo WHERE usuario = ?))
      AND r.id NOT IN (SELECT retiro FROM valoraciones WHERE usuario = ?) ORDER BY r.fin DESC`).bind(ahoraLocal(), diaMas(d, -60), y.id, y.id, y.id, y.id).all()).results;
  if (tiene(y, 'organizador')) {
    out.retiros = (await c.DB.prepare(SEL_RETIRO + ` WHERE r.organizador = ? AND r.fin >= ? ORDER BY r.estado DESC, r.inicio`).bind(y.id, d).all()).results.map(retiroPub);
    out.pasados = (await c.DB.prepare(SEL_RETIRO + ` WHERE r.organizador = ? AND r.fin < ? ORDER BY r.inicio DESC LIMIT 20`).bind(y.id, d).all()).results.map(retiroPub);
    const ids = out.retiros.filter(r => r.estado === 'publicado').map(r => r.id);
    out.stats = ids.length ? await c.DB.prepare(`SELECT COALESCE(SUM(estado = 'inscrito'),0) inscritos, COALESCE(SUM(estado = 'espera'),0) espera, COALESCE(SUM(estado = 'inscrito' AND pagado = 0),0) sinPagar,
      COALESCE(SUM(estado = 'inscrito' AND salud != ''),0) conSalud, COALESCE(SUM(estado = 'inscrito' AND tutor != ''),0) menores FROM inscripciones WHERE retiro IN (${ids.map(() => '?').join(',')})`).bind(...ids).first() : { inscritos: 0, espera: 0, sinPagar: 0, conSalud: 0, menores: 0 };
    out.ofrecimientos = (await c.DB.prepare(`SELECT p.id, p.creado, r.id AS retiro, r.titulo, r.inicio, u.id AS cura, u.nombre FROM peticiones p JOIN retiros r ON r.id = p.retiro JOIN usuarios u ON u.id = p.cura
      WHERE r.organizador = ? AND p.origen = 'cura' AND p.estado = 'pendiente' ORDER BY p.id DESC`).bind(y.id).all()).results;
    out.invitacionesEnviadas = (await c.DB.prepare(`SELECT p.id, p.creado, r.id AS retiro, r.titulo, u.id AS cura, u.nombre FROM peticiones p JOIN retiros r ON r.id = p.retiro JOIN usuarios u ON u.id = p.cura
      WHERE r.organizador = ? AND p.origen = 'organizador' AND p.estado = 'pendiente' ORDER BY p.id DESC`).bind(y.id).all()).results;
    out.reservas = (await c.DB.prepare(`SELECT r.*, e.nombre FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE r.usuario = ? AND r.fin >= ? AND r.estado != 'bloqueo' ORDER BY r.inicio`).bind(y.id, d).all()).results;
  }
  if (tiene(y, 'cura') || pide(y, 'cura')) {
    out.invitaciones = (await c.DB.prepare(`SELECT p.id, p.creado, r.id AS retiro, r.titulo, r.inicio, r.fin, r.ciudad, u.id AS org, u.nombre AS organizador FROM peticiones p JOIN retiros r ON r.id = p.retiro JOIN usuarios u ON u.id = r.organizador
      WHERE p.cura = ? AND p.origen = 'organizador' AND p.estado = 'pendiente' AND r.estado = 'publicado' ORDER BY r.inicio`).bind(y.id).all()).results;
    out.confirmados = (await c.DB.prepare(SEL_RETIRO + ` WHERE r.cura = ? AND r.estado = 'publicado' AND r.fin >= ? ORDER BY r.inicio`).bind(y.id, d).all()).results.map(retiroPub);
    out.disponibilidad = (await c.DB.prepare('SELECT * FROM disponibilidad WHERE cura = ? AND fin >= ? ORDER BY inicio').bind(y.id, ahoraLocal()).all()).results;
  }
  if (tiene(y, 'espacio') || pide(y, 'espacio')) {
    out.espacios = (await c.DB.prepare(SEL_ESP + ' WHERE e.propietario = ? ORDER BY e.id').bind(y.id).all()).results.map(espPub);
    out.reservasEspacios = (await c.DB.prepare(`SELECT r.*, e.nombre, u.nombre AS quien, u.id AS quien_id FROM reservas r JOIN espacios e ON e.id = r.espacio JOIN usuarios u ON u.id = r.usuario
      WHERE e.propietario = ? AND r.fin >= ? AND (r.estado IN ('confirmada','bloqueo') OR (r.estado = 'pendiente' AND r.creado > ?)) ORDER BY r.inicio`).bind(y.id, d, caducaPend()).all()).results;
  }
  return out;
});

// ---------- cartas (palanca) ----------
// Cada inscripción tiene un enlace para escribirle cartas que circula entre familia y amigos.
// El organizador ve quién ha escrito, nunca el contenido. Se abren cuando él las entrega o, como tarde, al terminar el retiro;
// solo las lee la cuenta que hizo la inscripción.
const MAX_ADJ = 1_500_000;
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xEDB88320 ^ (x >>> 1) : x >>> 1; t[n] = x >>> 0; } return t; })();
const crc32 = u => { let x = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) x = CRC[(x ^ u[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
const nomArchivo = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'carta';
function tipoAdjunto(u, nombre) {
  const h = u.subarray(0, 12), ext = (String(nombre).match(/\.(\w{1,5})$/) || [])[1]?.toLowerCase();
  if (h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46) return ['application/pdf', 'pdf'];
  if (h[0] === 0xFF && h[1] === 0xD8 && h[2] === 0xFF) return ['image/jpeg', 'jpg'];
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4E && h[3] === 0x47) return ['image/png', 'png'];
  if (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46 && h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50) return ['image/webp', 'webp'];
  if (h[0] === 0x50 && h[1] === 0x4B && h[2] === 0x03 && h[3] === 0x04 && ext === 'docx') return ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'];
  fail(400, 'El archivo tiene que ser PDF, Word (.docx) o una foto (JPG, PNG o WebP).');
}
// ZIP sin compresión, generado en streaming (un archivo en memoria cada vez).
function zipRespuesta(nombre, items) {
  const enc = new TextEncoder(), d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const fecha = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  let i = 0, off = 0; const cd = [];
  const stream = new ReadableStream({
    async pull(ctl) {
      if (i < items.length) {
        const it = items[i++], nm = enc.encode(it.nombre), data = await it.datos(), crc = crc32(data);
        const h = new DataView(new ArrayBuffer(30));
        [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, hora, 2], [12, fecha, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, nm.length, 2], [28, 0, 2]]
          .forEach(([o, v, n]) => n === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
        ctl.enqueue(new Uint8Array(h.buffer)); ctl.enqueue(nm); ctl.enqueue(data);
        cd.push({ nm, crc, n: data.length, off }); off += 30 + nm.length + data.length;
        return;
      }
      let tam = 0;
      for (const x of cd) {
        const c = new DataView(new ArrayBuffer(46));
        [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, hora, 2], [14, fecha, 2], [16, x.crc, 4], [20, x.n, 4], [24, x.n, 4], [28, x.nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, x.off, 4]]
          .forEach(([o, v, n]) => n === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true));
        ctl.enqueue(new Uint8Array(c.buffer)); ctl.enqueue(x.nm); tam += 46 + x.nm.length;
      }
      const f = new DataView(new ArrayBuffer(22));
      [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, cd.length, 2], [10, cd.length, 2], [12, tam, 4], [16, off, 4], [20, 0, 2]].forEach(([o, v, n]) => n === 4 ? f.setUint32(o, v, true) : f.setUint16(o, v, true));
      ctl.enqueue(new Uint8Array(f.buffer)); ctl.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="cartas.zip"; filename*=UTF-8''${encodeURIComponent(nombre)}`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}
const SEL_CARTA_INSC = `SELECT i.id, i.usuario, i.asistente, i.estado, i.cartas_token, r.id AS retiro, r.titulo, r.inicio, r.fin, r.ciudad, r.estado AS r_estado, r.demo, r.cartas_abiertas, r.organizador, o.nombre AS org_nombre
  FROM inscripciones i JOIN retiros r ON r.id = i.retiro JOIN usuarios o ON o.id = r.organizador`;
const cerradoCartas = i => i.demo ? 'Esto es un retiro de ejemplo: no admite cartas.' : i.r_estado !== 'publicado' ? 'Este retiro se ha cancelado.'
  : i.cartas_abiertas ? 'El organizador ya ha entregado las cartas: no se pueden enviar más.' : i.fin < ahoraLocal() ? 'Este retiro ya ha terminado.' : null;
async function inscCartaPorToken(c, t) {
  if (!/^[\w-]{20,64}$/.test(String(t))) fail(404, 'Este enlace no es válido o ya no existe.');
  const i = await c.DB.prepare(SEL_CARTA_INSC + ' WHERE i.cartas_token = ?').bind(String(t)).first();
  if (!i) fail(404, 'Este enlace no es válido o ya no existe. Pide uno nuevo a quien te lo envió.');
  return i;
}
// Enlace público para escribir (sin cuenta).
ruta('GET', 'carta/:token', async (c, b, q, p) => {
  const i = await inscCartaPorToken(c, p.token);
  return { para: i.asistente, retiro: { titulo: i.titulo, inicio: i.inicio, fin: i.fin, ciudad: i.ciudad, organizador: i.org_nombre }, cerrado: cerradoCartas(i) };
});
ruta('POST', 'carta/:token', async (c, b, q, p) => {
  const i = await inscCartaPorToken(c, p.token), cer = cerradoCartas(i); if (cer) fail(400, cer);
  const nombre = txt(b.nombre, 80, 3, 'Tu nombre');
  if (!/\S+\s+\S+/.test(nombre)) fail(400, 'Escribe tu nombre y tus apellidos, para que sepa de quién es la carta.');
  const texto = txt(b.texto, 20000);
  let adj = null;
  if (b.archivo && b.archivo.datos) {
    let u; try { u = Uint8Array.from(atob(String(b.archivo.datos)), ch => ch.charCodeAt(0)); } catch { fail(400, 'No he podido leer el archivo.'); }
    if (u.length > MAX_ADJ) fail(413, 'El archivo pesa demasiado: el máximo es 1,5 MB. Si es un Word con fotos, guárdalo como PDF o escribe la carta aquí.');
    if (u.length < 20) fail(400, 'El archivo está vacío.');
    const [tipo, ext] = tipoAdjunto(u, b.archivo.nombre);
    adj = { u, tipo, nombre: nomArchivo(String(b.archivo.nombre || '').replace(/\.\w{1,5}$/, '')) + '.' + ext };
  }
  if (!adj && texto.length < 10) fail(400, 'Escribe la carta (al menos unas palabras) o adjunta un archivo.');
  if (b.aviso !== true) fail(400, 'Marca la casilla para confirmar que lo has leído.');
  await limite(c, 'carta:' + c.ip, 15, 60);
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM cartas WHERE insc = ?').bind(i.id).first(); if (n >= 400) fail(400, 'Esta persona ya ha recibido el máximo de cartas.');
  await c.DB.prepare('INSERT INTO cartas (insc, retiro, nombre, texto, archivo, archivo_nombre, archivo_tipo, archivo_bytes, ip) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(i.id, i.retiro, nombre, texto, adj ? adj.u.buffer : null, adj ? adj.nombre : null, adj ? adj.tipo : null, adj ? adj.u.length : 0, c.ip).run();
  return [{ ok: true }, 201];
});
// Organizador: enlaces y quién ha escrito (sin contenido).
async function miRetiroOrg(c, id) { const r = await getRetiro(c, id), a = await puede(c, r, 'coordinador'); return [a.y, r]; }
ruta('GET', 'retiros/:id/cartas', async (c, b, q, p) => {
  const [, r] = await miRetiroOrg(c, +p.id);
  const sin = (await c.DB.prepare('SELECT id FROM inscripciones WHERE retiro = ? AND cartas_token IS NULL').bind(r.id).all()).results;
  if (sin.length) await c.DB.batch(sin.map(x => c.DB.prepare('UPDATE inscripciones SET cartas_token = ? WHERE id = ? AND cartas_token IS NULL').bind(rnd(18), x.id)));
  const L = (await c.DB.prepare(`SELECT i.id, i.asistente, i.estado, i.cartas_token AS token, u.nombre AS cuenta FROM inscripciones i JOIN usuarios u ON u.id = i.usuario WHERE i.retiro = ? ORDER BY i.estado DESC, i.asistente`).bind(r.id).all()).results;
  const C = (await c.DB.prepare('SELECT id, insc, nombre, creado, archivo_nombre IS NOT NULL AS adj, oculta FROM cartas WHERE retiro = ? ORDER BY id').bind(r.id).all()).results;
  return { abiertas: !!r.cartas_abiertas || r.fin <= ahoraLocal(), terminado: r.fin <= ahoraLocal(), demo: !!r.demo, lista: L.map(i => ({ ...i, cartas: C.filter(x => x.insc === i.id).map(x => ({ id: x.id, nombre: x.nombre, creado: x.creado, adjunto: !!x.adj, oculta: !!x.oculta })) })) };
});
ruta('POST', 'retiros/:id/cartas', async (c, b, q, p) => {
  const [y, r] = await miRetiroOrg(c, +p.id); noDemo(r);
  const abrir = b.abrir === true;
  await c.DB.prepare('UPDATE retiros SET cartas_abiertas = ? WHERE id = ?').bind(abrir ? 1 : 0, r.id).run();
  let avisados = 0;
  if (abrir && !r.cartas_abiertas) {
    const D = (await c.DB.prepare(`SELECT i.usuario, GROUP_CONCAT(i.asistente, ', ') AS quien, COUNT(ca.id) AS n FROM inscripciones i JOIN cartas ca ON ca.insc = i.id AND ca.oculta = 0 WHERE i.retiro = ? GROUP BY i.usuario`).bind(r.id).all()).results;
    for (const d of D) { await enviar(c, y.id, d.usuario, `¡Ya se pueden leer las cartas del retiro «${r.titulo}»! Están en Mi panel → Cartas.`); avisados++; }
  }
  return { ok: true, avisados };
});
ruta('POST', 'cartas/:id/ocultar', async (c, b, q, p) => {
  const x = await c.DB.prepare('SELECT id, retiro FROM cartas WHERE id = ?').bind(+p.id).first(); if (!x) fail(404, 'No he encontrado esa carta.');
  await miRetiroOrg(c, x.retiro);
  await c.DB.prepare('UPDATE cartas SET oculta = ? WHERE id = ?').bind(b.oculta === true ? 1 : 0, x.id).run();
  return { ok: true };
});
ruta('POST', 'inscripciones/:id/nuevo-enlace', async (c, b, q, p) => {   // si el enlace ha llegado a quien no debía
  const i = await c.DB.prepare('SELECT id, retiro FROM inscripciones WHERE id = ?').bind(+p.id).first(); if (!i) fail(404, 'No he encontrado esa inscripción.');
  await miRetiroOrg(c, i.retiro);
  const t = rnd(18); await c.DB.prepare('UPDATE inscripciones SET cartas_token = ? WHERE id = ?').bind(t, i.id).run();
  return { ok: true, token: t };
});
// Quien recibe: la cuenta que hizo la inscripción, solo cuando el organizador las ha abierto.
async function cartasDe(c, id) {
  const y = need(c);
  const i = await c.DB.prepare(SEL_CARTA_INSC + ' WHERE i.id = ? AND i.usuario = ?').bind(+id, y.id).first(); if (!i) fail(404, 'No he encontrado esas cartas.');
  if (!i.cartas_abiertas && i.fin > ahoraLocal()) fail(403, 'Las cartas todavía están cerradas. Se abrirán cuando el organizador las entregue o, como tarde, al terminar el retiro.');
  return i;
}
ruta('GET', 'cartas/leer/:insc', async (c, b, q, p) => {
  const i = await cartasDe(c, p.insc);
  const C = (await c.DB.prepare('SELECT id, nombre, texto, archivo_nombre, archivo_tipo, archivo_bytes, creado FROM cartas WHERE insc = ? AND oculta = 0 ORDER BY id').bind(i.id).all()).results;
  return { para: i.asistente, retiro: { id: i.retiro, titulo: i.titulo, inicio: i.inicio, fin: i.fin }, cartas: C.map(x => ({ id: x.id, nombre: x.nombre, texto: x.texto, creado: x.creado, adjunto: x.archivo_nombre ? { nombre: x.archivo_nombre, tipo: x.archivo_tipo, bytes: x.archivo_bytes } : null })) };
});
ruta('GET', 'cartas/leer/:insc/archivo/:id', async (c, b, q, p) => {
  const i = await cartasDe(c, p.insc);
  const x = await c.DB.prepare('SELECT archivo, archivo_nombre, archivo_tipo FROM cartas WHERE id = ? AND insc = ? AND oculta = 0 AND archivo IS NOT NULL').bind(+p.id, i.id).first(); if (!x) fail(404, 'No he encontrado ese archivo.');
  const ver = q.get('ver') === '1' && x.archivo_tipo.startsWith('image/');
  return new Response(new Uint8Array(x.archivo), { headers: { 'content-type': x.archivo_tipo, 'content-disposition': `${ver ? 'inline' : 'attachment'}; filename="archivo"; filename*=UTF-8''${encodeURIComponent(x.archivo_nombre)}`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
});
ruta('GET', 'cartas/leer/:insc/zip', async (c, b, q, p) => {
  const i = await cartasDe(c, p.insc), enc = new TextEncoder();
  const C = (await c.DB.prepare('SELECT id, nombre, texto, archivo_nombre, creado FROM cartas WHERE insc = ? AND oculta = 0 ORDER BY id').bind(i.id).all()).results;
  if (!C.length) fail(404, 'No hay cartas que descargar.');
  const items = [], vistos = new Set();
  C.forEach((x, k) => {
    let base = `${String(k + 1).padStart(2, '0')} - ${nomArchivo(x.nombre)}`; while (vistos.has(base)) base += '_'; vistos.add(base);
    if (x.texto) items.push({ nombre: base + '.txt', datos: async () => enc.encode(`﻿Carta de ${x.nombre}\r\nPara ${i.asistente} · ${i.titulo}\r\n${fechaTxt(new Date(x.creado).toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 16).replace(' ', 'T'))}\r\n\r\n${x.texto.replace(/\n/g, '\r\n')}\r\n`) });
    if (x.archivo_nombre) items.push({ nombre: `${base} - ${x.archivo_nombre}`, datos: async () => new Uint8Array((await c.DB.prepare('SELECT archivo FROM cartas WHERE id = ?').bind(x.id).first()).archivo) });
  });
  return zipRespuesta(`Cartas para ${nomArchivo(i.asistente)}.zip`, items);
});

// ---------- equipo (servidores) ----------
const MINISTERIOS = ['Coordinación', 'Acogida', 'Cocina', 'Logística', 'Transporte', 'Palancas y cartas', 'Intercesión', 'Música', 'Limpieza', 'Testimonios', 'Otro'];
ruta('GET', 'equipo/unirse/:token', async (c, b, q, p) => {
  const r = /^[\w-]{20,64}$/.test(p.token) ? await c.DB.prepare(SEL_RETIRO + ' WHERE r.equipo_token = ?').bind(p.token).first() : null;
  if (!r) fail(404, 'Este enlace de equipo no es válido o ha caducado. Pide uno nuevo al organizador.');
  const a = c.yo ? await nivelEn(c, r, c.yo.id) : null;
  return { retiro: retiroPub(r), yaEstoy: !!a, ministerios: MINISTERIOS };
});
ruta('POST', 'equipo/unirse/:token', async (c, b, q, p) => {
  const y = need(c);
  const r = /^[\w-]{20,64}$/.test(p.token) ? await c.DB.prepare(SEL_RETIRO + ' WHERE r.equipo_token = ?').bind(p.token).first() : null;
  if (!r) fail(404, 'Este enlace de equipo no es válido o ha caducado.');
  noDemo(r); if (r.estado !== 'publicado' || r.fin < ahoraLocal()) fail(400, 'Este retiro ya no admite cambios.');
  if (edadEn(y.nacimiento, hoy()) < 18) fail(403, 'Para formar parte del equipo hay que ser mayor de edad.');
  if (await nivelEn(c, r, y.id)) return { ok: true, id: r.id };
  const min = MINISTERIOS.includes(b.ministerio) ? b.ministerio : '';
  await c.DB.prepare(`INSERT OR IGNORE INTO equipo (retiro, usuario, ministerio, dieta) VALUES (?,?,?,?)`).bind(r.id, y.id, min, txt(b.dieta, 400)).run();
  await enviar(c, y.id, r.organizador, `Me he unido al equipo de «${r.titulo}»${min ? ' (' + min + ')' : ''}.`);
  return [{ ok: true, id: r.id }, 201];
});
ruta('GET', 'retiros/:id/equipo', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), a = await puede(c, r, 'servidor');
  const L = (await c.DB.prepare(`SELECT e.id, e.usuario, e.rol, e.ministerio, e.salud, e.dieta, e.habitacion, u.nombre FROM equipo e JOIN usuarios u ON u.id = e.usuario WHERE e.retiro = ? ORDER BY e.rol, e.ministerio, u.nombre`).bind(r.id).all()).results;
  return { nivel: a.nivel, ministerios: MINISTERIOS, token: NIV[a.nivel] >= 2 ? r.equipo_token : null,
    organizador: { id: r.organizador, nombre: r.org_nombre },
    lista: L.map(e => ({ id: e.id, usuario: e.usuario, nombre: e.nombre, rol: e.rol, ministerio: e.ministerio, salud: !!e.salud, yo: e.usuario === a.y.id, ...(a.salud || e.usuario === a.y.id ? { dieta: e.dieta } : {}) })) };
});
ruta('POST', 'equipo/:id', async (c, b, q, p) => {   // el dueño cambia rol, ministerio o permiso de salud; cada uno cambia su dieta
  const e = await c.DB.prepare('SELECT * FROM equipo WHERE id = ?').bind(+p.id).first(); if (!e) fail(404, 'No he encontrado a esa persona del equipo.');
  const r = await getRetiro(c, e.retiro), y = need(c);
  if (e.usuario === y.id && b.dieta !== undefined && b.rol === undefined) { await c.DB.prepare('UPDATE equipo SET dieta = ? WHERE id = ?').bind(txt(b.dieta, 400), e.id).run(); return { ok: true }; }
  await puede(c, r, 'dueno');
  const rol = b.rol === 'coordinador' ? 'coordinador' : 'servidor', min = MINISTERIOS.includes(b.ministerio) ? b.ministerio : e.ministerio;
  await c.DB.prepare('UPDATE equipo SET rol = ?, ministerio = ?, salud = ? WHERE id = ?').bind(rol, min, b.salud === true ? 1 : 0, e.id).run();
  return { ok: true };
});
ruta('DELETE', 'equipo/:id', async (c, b, q, p) => {   // el dueño saca a alguien, o uno mismo se va
  const e = await c.DB.prepare('SELECT * FROM equipo WHERE id = ?').bind(+p.id).first(); if (!e) fail(404, 'No he encontrado a esa persona del equipo.');
  const y = need(c), r = await getRetiro(c, e.retiro);
  if (e.usuario !== y.id) await puede(c, r, 'dueno');
  await c.DB.prepare('DELETE FROM equipo WHERE id = ?').bind(e.id).run();
  return { ok: true };
});
ruta('POST', 'retiros/:id/nuevo-enlace', async (c, b, q, p) => {   // invitación al retiro o al equipo
  const r = await getRetiro(c, +p.id); await puede(c, r, 'dueno');
  const col = b.tipo === 'equipo' ? 'equipo_token' : 'invitacion', t = rnd(18);
  await c.DB.prepare(`UPDATE retiros SET ${col} = ? WHERE id = ?`).bind(t, r.id).run();
  return { ok: true, token: t };
});

// ---------- el día del retiro: habitaciones, cocina y llegadas ----------
const COMIDAS = [['Desayuno', '09:00'], ['Comida', '14:00'], ['Cena', '21:00']];
function comidasDe(r) {
  const out = []; let d = r.inicio.slice(0, 10);
  for (let k = 0; k < 40 && d <= r.fin.slice(0, 10); k++, d = diaMas(d, 1))
    for (const [n, h] of COMIDAS) { const t = d + 'T' + h; if (t >= r.inicio && t <= r.fin) out.push({ dia: d, comida: n }); }
  return out;
}
async function datosDia(c, r, conSalud) {
  const I = (await c.DB.prepare(`SELECT id, asistente, nacimiento, dieta, salud, habitacion, llegada, invita FROM inscripciones WHERE retiro = ? AND estado = 'inscrito' ORDER BY asistente`).bind(r.id).all()).results;
  const E = (await c.DB.prepare(`SELECT e.id, e.usuario, e.rol, e.ministerio, e.dieta, e.habitacion, u.nombre FROM equipo e JOIN usuarios u ON u.id = e.usuario WHERE e.retiro = ? ORDER BY u.nombre`).bind(r.id).all()).results;
  const H = (await c.DB.prepare('SELECT id, nombre, camas FROM habitaciones WHERE retiro = ? ORDER BY id').bind(r.id).all()).results;
  const personas = [
    ...I.map(i => ({ tipo: 'i', id: i.id, nombre: i.asistente, edad: i.nacimiento ? edadEn(i.nacimiento, r.inicio) : null, habitacion: i.habitacion, llegada: i.llegada, invita: i.invita, ...(conSalud ? { dieta: i.dieta, salud: i.salud } : {}) })),
    ...E.map(e => ({ tipo: 'e', id: e.id, nombre: e.nombre, equipo: e.rol === 'coordinador' ? 'Coordinación' : (e.ministerio || 'Equipo'), habitacion: e.habitacion, ...(conSalud ? { dieta: e.dieta } : {}) })),
    { tipo: 'o', id: r.organizador, nombre: r.org_nombre, equipo: 'Organizador' },
  ];
  if (r.cura) personas.push({ tipo: 'c', id: r.cura, nombre: r.cura_nombre, equipo: 'Sacerdote' });
  return { habitaciones: H, personas, comidas: comidasDe(r), total: personas.length };
}
ruta('GET', 'retiros/:id/dia', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), a = await puede(c, r, 'servidor');
  return { retiro: retiroPub(r), nivel: a.nivel, veoSalud: a.salud, cocinaToken: NIV[a.nivel] >= 2 ? r.cocina_token : null, ...(await datosDia(c, r, a.salud)) };
});
ruta('POST', 'retiros/:id/habitaciones', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id); await puede(c, r, 'coordinador');
  const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM habitaciones WHERE retiro = ?').bind(r.id).first(); if (n >= 300) fail(400, 'Demasiadas habitaciones.');
  const nombres = String(b.nombre || '').split(/\n|,/).map(x => txt(x, 60)).filter(Boolean).slice(0, 100);
  if (!nombres.length) fail(400, 'Escribe el nombre de la habitación.');
  const camas = int(b.camas || 1, 1, 200, 'El número de camas');
  await c.DB.batch(nombres.map(x => c.DB.prepare('INSERT INTO habitaciones (retiro, nombre, camas) VALUES (?,?,?)').bind(r.id, x, camas)));
  return [{ ok: true }, 201];
});
ruta('POST', 'habitaciones/:id', async (c, b, q, p) => {
  const h = await c.DB.prepare('SELECT * FROM habitaciones WHERE id = ?').bind(+p.id).first(); if (!h) fail(404, 'No he encontrado esa habitación.');
  await puede(c, await getRetiro(c, h.retiro), 'coordinador');
  await c.DB.prepare('UPDATE habitaciones SET nombre = ?, camas = ? WHERE id = ?').bind(txt(b.nombre, 60, 1, 'El nombre'), int(b.camas, 1, 200, 'El número de camas'), h.id).run();
  return { ok: true };
});
ruta('DELETE', 'habitaciones/:id', async (c, b, q, p) => {
  const h = await c.DB.prepare('SELECT * FROM habitaciones WHERE id = ?').bind(+p.id).first(); if (!h) fail(404, 'No he encontrado esa habitación.');
  await puede(c, await getRetiro(c, h.retiro), 'coordinador');
  await c.DB.batch([c.DB.prepare('UPDATE inscripciones SET habitacion = NULL WHERE habitacion = ?').bind(h.id), c.DB.prepare('UPDATE equipo SET habitacion = NULL WHERE habitacion = ?').bind(h.id), c.DB.prepare('DELETE FROM habitaciones WHERE id = ?').bind(h.id)]);
  return { ok: true };
});
ruta('POST', 'retiros/:id/asignar', async (c, b, q, p) => {   // { tipo: 'i'|'e', id, habitacion|null }
  const r = await getRetiro(c, +p.id); await puede(c, r, 'coordinador');
  const tabla = b.tipo === 'e' ? 'equipo' : b.tipo === 'i' ? 'inscripciones' : fail(400, 'Persona no válida.');
  let hab = null;
  if (b.habitacion) {
    const h = await c.DB.prepare('SELECT id, camas FROM habitaciones WHERE id = ? AND retiro = ?').bind(+b.habitacion, r.id).first(); if (!h) fail(404, 'No he encontrado esa habitación.');
    const { n } = await c.DB.prepare(`SELECT (SELECT COUNT(*) FROM inscripciones WHERE habitacion = ? AND estado = 'inscrito') + (SELECT COUNT(*) FROM equipo WHERE habitacion = ?) n`).bind(h.id, h.id).first();
    if (n >= h.camas) fail(409, 'Esa habitación ya está completa.');
    hab = h.id;
  }
  const x = await c.DB.prepare(`UPDATE ${tabla} SET habitacion = ? WHERE id = ? AND retiro = ? RETURNING id`).bind(hab, +b.id, r.id).first(); if (!x) fail(404, 'No he encontrado a esa persona.');
  return { ok: true };
});
ruta('POST', 'retiros/:id/llegada', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id); await puede(c, r, 'servidor');
  const x = await c.DB.prepare(`UPDATE inscripciones SET llegada = ? WHERE id = ? AND retiro = ? RETURNING id`).bind(b.llegado === true ? ahoraLocal() : '', +b.id, r.id).first();
  if (!x) fail(404, 'No he encontrado esa inscripción.');
  return { ok: true };
});
ruta('POST', 'retiros/:id/cocina', async (c, b, q, p) => {   // crea o quita el enlace del informe de cocina para la casa
  const r = await getRetiro(c, +p.id); await puede(c, r, 'coordinador');
  const t = b.activar === false ? null : rnd(18);
  await c.DB.prepare('UPDATE retiros SET cocina_token = ? WHERE id = ?').bind(t, r.id).run();
  return { ok: true, token: t };
});
ruta('GET', 'cocina/:token', async (c, b, q, p) => {   // informe de cocina compartido con la casa: sin apellidos ni datos de salud que no sean de comida
  const r = /^[\w-]{20,64}$/.test(p.token) ? await c.DB.prepare(SEL_RETIRO + ' WHERE r.cocina_token = ?').bind(p.token).first() : null;
  if (!r || r.fin < diaMas(hoy(), -2)) fail(404, 'Este informe ya no está disponible. Pide uno nuevo al organizador.');
  const d = await datosDia(c, r, true);
  return { retiro: { titulo: r.titulo, inicio: r.inicio, fin: r.fin, lugar: r.lugar, ciudad: r.ciudad }, comidas: d.comidas, total: d.total,
    dietas: d.personas.filter(x => x.dieta).map(x => ({ nombre: pnomInicial(x.nombre), dieta: x.dieta })) };
});

// ---------- después del retiro: valoraciones ----------
async function participo(c, r, uid) {
  return !!(await c.DB.prepare(`SELECT 1 FROM inscripciones WHERE retiro = ? AND usuario = ? AND estado = 'inscrito' UNION SELECT 1 FROM equipo WHERE retiro = ? AND usuario = ?`).bind(r.id, uid, r.id, uid).first());
}
ruta('POST', 'retiros/:id/valorar', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id); noDemo(r);
  if (r.inicio > ahoraLocal()) fail(400, 'Podrás valorarlo cuando haya empezado.');
  if (!(await participo(c, r, y.id))) fail(403, 'Solo pueden valorar quienes han ido al retiro.');
  const nota = int(b.nota, 1, 5, 'La valoración'), esp = r.espacio && b.espNota ? int(b.espNota, 1, 5, 'La valoración del espacio') : null;
  await c.DB.prepare(`INSERT INTO valoraciones (retiro, usuario, nota, texto, esp_nota, esp_texto, esp_publica) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT (retiro, usuario) DO UPDATE SET nota = excluded.nota, texto = excluded.texto, esp_nota = excluded.esp_nota, esp_texto = excluded.esp_texto, esp_publica = excluded.esp_publica`)
    .bind(r.id, y.id, nota, txt(b.texto, 2000), esp, esp ? txt(b.espTexto, 1000) : '', esp && b.espPublica === true ? 1 : 0).run();
  return { ok: true };
});
ruta('GET', 'retiros/:id/valoraciones', async (c, b, q, p) => {   // anónimas para el organizador
  const r = await getRetiro(c, +p.id); await puede(c, r, 'coordinador');
  const V = (await c.DB.prepare('SELECT nota, texto, esp_nota, esp_texto FROM valoraciones WHERE retiro = ? ORDER BY RANDOM()').bind(r.id).all()).results;
  const media = k => { const x = V.filter(v => v[k]); return x.length ? Math.round(x.reduce((s, v) => s + v[k], 0) / x.length * 10) / 10 : null; };
  return { n: V.length, media: media('nota'), mediaEspacio: media('esp_nota'), comentarios: V.filter(v => v.texto).map(v => ({ nota: v.nota, texto: v.texto })), espacio: V.filter(v => v.esp_texto).map(v => ({ nota: v.esp_nota, texto: v.esp_texto })) };
});

// ---------- grupo del retiro (para seguir en contacto) ----------
async function puedeGrupo(c, r, y) { return r.organizador === y.id || r.cura === y.id || await participo(c, r, y.id); }
ruta('POST', 'retiros/:id/grupo/abrir', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id), { y } = await puede(c, r, 'coordinador'); noDemo(r);
  await c.DB.prepare('UPDATE retiros SET grupo = ? WHERE id = ?').bind(b.abrir === false ? 0 : 1, r.id).run();
  if (b.abrir !== false) await c.DB.prepare('INSERT OR IGNORE INTO grupo_miembros (retiro, usuario) VALUES (?, ?)').bind(r.id, y.id).run();
  return { ok: true };
});
ruta('POST', 'retiros/:id/grupo/unirme', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id);
  if (!r.grupo) fail(400, 'El organizador todavía no ha abierto el grupo.');
  if (!(await puedeGrupo(c, r, y))) fail(403, 'Este grupo es solo para quienes han participado en el retiro.');
  if (b.salir === true) await c.DB.prepare('DELETE FROM grupo_miembros WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).run();
  else await c.DB.prepare('INSERT OR IGNORE INTO grupo_miembros (retiro, usuario) VALUES (?, ?)').bind(r.id, y.id).run();
  return { ok: true };
});
ruta('GET', 'retiros/:id/grupo', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id);
  const miembro = !!(await c.DB.prepare('SELECT 1 FROM grupo_miembros WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first());
  const a = await nivelEn(c, r, y.id), gestor = !!a && NIV[a.nivel] >= 2, apto = miembro || await puedeGrupo(c, r, y);
  if (!apto) fail(404, 'Este grupo es solo para quienes han participado en el retiro.');
  const out = { retiro: retiroPub(r), abierto: !!r.grupo, miembro, gestor, puedeUnirse: !miembro && !!r.grupo };
  if (!miembro) return out;
  const desde = Number(q.get('desde')) || 0;
  out.miembros = (await c.DB.prepare('SELECT u.id, u.nombre FROM grupo_miembros m JOIN usuarios u ON u.id = m.usuario WHERE m.retiro = ? AND u.bloqueado = 0 ORDER BY u.nombre').bind(r.id).all()).results;
  out.mensajes = (await c.DB.prepare(`SELECT g.id, g.autor, g.texto, g.creado, u.nombre FROM grupo_mensajes g JOIN usuarios u ON u.id = g.autor WHERE g.retiro = ? AND g.id > ? ORDER BY g.id DESC LIMIT 200`).bind(r.id, desde).all()).results.reverse();
  out.yo = y.id;
  return out;
});
ruta('POST', 'retiros/:id/grupo', async (c, b, q, p) => {
  const y = need(c), r = await getRetiro(c, +p.id);
  if (!r.grupo) fail(400, 'El grupo está cerrado.');
  if (!(await c.DB.prepare('SELECT 1 FROM grupo_miembros WHERE retiro = ? AND usuario = ?').bind(r.id, y.id).first())) fail(403, 'Únete al grupo para escribir.');
  await limite(c, 'grupo:' + y.id, 60, 10);
  await c.DB.prepare('INSERT INTO grupo_mensajes (retiro, autor, texto) VALUES (?,?,?)').bind(r.id, y.id, txt(b.texto, 2000, 1, 'El mensaje')).run();
  return [{ ok: true }, 201];
});
ruta('DELETE', 'grupo/mensajes/:id', async (c, b, q, p) => {
  const y = need(c), m = await c.DB.prepare('SELECT * FROM grupo_mensajes WHERE id = ?').bind(+p.id).first(); if (!m) fail(404, 'No he encontrado ese mensaje.');
  if (m.autor !== y.id) await puede(c, await getRetiro(c, m.retiro), 'coordinador');
  await c.DB.prepare('DELETE FROM grupo_mensajes WHERE id = ?').bind(m.id).run();
  return { ok: true };
});
ruta('POST', 'retiros/:id/grupo/sacar', async (c, b, q, p) => {
  const r = await getRetiro(c, +p.id); await puede(c, r, 'coordinador');
  await c.DB.prepare('DELETE FROM grupo_miembros WHERE retiro = ? AND usuario = ?').bind(r.id, int(b.usuario, 1, 1e12, 'La persona')).run();
  return { ok: true };
});

// Calendarios
ruta('GET', 'ics/retiro/:id', async (c, b, q, p, url) => {
  const r = await getRetiro(c, +String(p.id).replace(/\.ics$/, ''));
  if (r.oculto && q.get('inv') !== r.invitacion) fail(404, 'Calendario no encontrado.');
  return calendario(r.titulo, [evento('retiro-' + r.id, r.inicio, r.fin, (r.estado === 'cancelado' ? 'CANCELADO · ' : '') + 'Retiro: ' + r.titulo,
    [r.lugar, r.ciudad].filter(Boolean).join(', '), descRetiro(r), `${url.origin}/#retiros/r/${r.id}`)]);
});
ruta('GET', 'ics/u/:token', async (c, b, q, p, url) => {
  const u = await c.DB.prepare('SELECT * FROM usuarios WHERE ics = ? AND bloqueado = 0').bind(String(p.token).replace(/\.ics$/, '')).first();
  if (!u) fail(404, 'Calendario no encontrado.');
  const desde = diaMas(hoy(), -60), evs = [], vistos = new Set();
  const add = (r, pre) => { if (vistos.has(r.id)) return; vistos.add(r.id); evs.push(evento('retiro-' + r.id, r.inicio, r.fin, pre + r.titulo, [r.lugar, r.ciudad].filter(Boolean).join(', '), descRetiro(r), `${url.origin}/#retiros/r/${r.id}`)); };
  for (const r of (await c.DB.prepare(SEL_RETIRO + ` WHERE r.estado = 'publicado' AND r.fin >= ? AND (r.organizador = ? OR r.cura = ?)`).bind(desde, u.id, u.id).all()).results) add(r, r.cura === u.id ? 'Acompaño retiro: ' : 'Organizo: ');
  for (const r of (await c.DB.prepare(SEL_RETIRO + ` WHERE r.estado = 'publicado' AND r.fin >= ? AND r.id IN (SELECT retiro FROM inscripciones WHERE usuario = ? AND estado = 'inscrito')`).bind(desde, u.id).all()).results) add(r, 'Retiro: ');
  for (const r of (await c.DB.prepare(`SELECT r.*, e.nombre, e.ciudad, e.direccion FROM reservas r JOIN espacios e ON e.id = r.espacio WHERE (r.usuario = ? OR e.propietario = ?) AND r.estado IN ('confirmada','bloqueo') AND r.fin >= ?`).bind(u.id, u.id, desde).all()).results)
    evs.push(evento('reserva-' + r.id, r.inicio, diaMas(r.fin, 1), (r.estado === 'bloqueo' ? 'Bloqueado: ' : 'Reserva: ') + r.nombre, [r.direccion, r.ciudad].filter(Boolean).join(', '), r.mensaje, '', true));
  for (const d of (await c.DB.prepare(`SELECT * FROM disponibilidad WHERE cura = ? AND tipo = 'ocupado' AND fin >= ?`).bind(u.id, desde).all()).results)
    evs.push(evento('ocupado-' + d.id, d.inicio, d.fin, 'No disponible' + (d.nota ? ': ' + d.nota : ''), '', '', ''));
  return calendario('Hoy hay misa · ' + u.nombre, evs);
});

// Fotos
ruta('GET', 'foto/:id', async (c, b, q, p) => {
  const f = await c.DB.prepare('SELECT tipo, datos FROM fotos WHERE id = ?').bind(+p.id).first(); if (!f) fail(404, 'Foto no encontrada.');
  return new Response(new Uint8Array(f.datos), { headers: { 'content-type': f.tipo, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
});

// Administración (con la clave de admin)
const admin = async (req, env) => { if (!(await esAdmin(req, env))) fail(401, 'Clave incorrecta.'); };
ruta('GET', 'admin/usuarios', async (c, b, q, p, url, req, env) => {
  await admin(req, env);
  return (await c.DB.prepare(`SELECT id, email, nombre, rol, roles, solicita, nacimiento, ciudad, diocesis, bio, bloqueado, demo, creado FROM usuarios WHERE demo = 0 ORDER BY (solicita != '') DESC, id DESC LIMIT 3000`).all()).results;
});
ruta('POST', 'admin/usuarios/:id', async (c, b, q, p, url, req, env) => {
  await admin(req, env);
  const u = await c.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(+p.id).first(); if (!u) fail(404, 'No existe.');
  if (b.aprobar && VERIFICAR.includes(b.aprobar))
    await c.DB.prepare('UPDATE usuarios SET roles = ?, solicita = ?, verificado = 1 WHERE id = ?').bind([...new Set([...lista(u.roles), b.aprobar])].join(','), lista(u.solicita).filter(x => x !== b.aprobar).join(','), u.id).run();
  if (b.quitar && VERIFICAR.includes(b.quitar)) await c.DB.prepare('UPDATE usuarios SET roles = ?, solicita = ? WHERE id = ?').bind(lista(u.roles).filter(x => x !== b.quitar).join(','), lista(u.solicita).filter(x => x !== b.quitar).join(','), u.id).run();
  if (b.bloqueado !== undefined) {
    await c.DB.prepare('UPDATE usuarios SET bloqueado = ? WHERE id = ?').bind(b.bloqueado ? 1 : 0, u.id).run();
    if (b.bloqueado) await c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(u.id).run();
  }
  let nueva;
  if (b.resetPass) { nueva = rnd(9); await c.DB.batch([c.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await hashPass(nueva), u.id), c.DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(u.id)]); }
  return { ok: true, nueva };
});
ruta('GET', 'admin/reportes', async (c, b, q, p, url, req, env) => {
  await admin(req, env);
  return (await c.DB.prepare(`SELECT r.*, a.nombre AS autor_nombre, a.email AS autor_email, s.nombre AS sobre_nombre, s.email AS sobre_email FROM reportes r JOIN usuarios a ON a.id = r.autor JOIN usuarios s ON s.id = r.sobre ORDER BY r.estado, r.id DESC LIMIT 500`).all()).results;
});
ruta('POST', 'admin/reportes/:id', async (c, b, q, p, url, req, env) => {
  await admin(req, env); await c.DB.prepare(`UPDATE reportes SET estado = ? WHERE id = ?`).bind(b.estado === 'abierto' ? 'abierto' : 'cerrado', +p.id).run(); return { ok: true };
});
ruta('GET', 'admin/conversacion/:a/:b', async (c, b, q, p, url, req, env) => {   // solo para revisar una denuncia
  await admin(req, env);
  const [x, y] = +p.a < +p.b ? [+p.a, +p.b] : [+p.b, +p.a];
  const v = await c.DB.prepare('SELECT id FROM conversaciones WHERE a = ? AND b = ?').bind(x, y).first();
  return v ? (await c.DB.prepare('SELECT autor, texto, creado FROM mensajes WHERE conv = ? ORDER BY id DESC LIMIT 100').bind(v.id).all()).results.reverse() : [];
});
ruta('POST', 'admin/demo', async (c, b, q, p, url, req, env) => {   // crea (o borra) los ejemplos
  await admin(req, env);
  const demos = (await c.DB.prepare('SELECT id FROM usuarios WHERE demo = 1').all()).results.map(x => x.id);
  if (demos.length) {
    const ph = demos.map(() => '?').join(',');
    await c.DB.batch([
      c.DB.prepare(`DELETE FROM fotos WHERE espacio IN (SELECT id FROM espacios WHERE propietario IN (${ph}))`).bind(...demos),
      c.DB.prepare(`DELETE FROM reservas WHERE espacio IN (SELECT id FROM espacios WHERE propietario IN (${ph}))`).bind(...demos),
      c.DB.prepare(`DELETE FROM espacios WHERE propietario IN (${ph})`).bind(...demos),
      c.DB.prepare(`DELETE FROM inscripciones WHERE retiro IN (SELECT id FROM retiros WHERE organizador IN (${ph}))`).bind(...demos),
      c.DB.prepare(`DELETE FROM peticiones WHERE retiro IN (SELECT id FROM retiros WHERE organizador IN (${ph}))`).bind(...demos),
      c.DB.prepare(`DELETE FROM retiros WHERE organizador IN (${ph})`).bind(...demos),
      c.DB.prepare(`DELETE FROM disponibilidad WHERE cura IN (${ph})`).bind(...demos),
      c.DB.prepare(`DELETE FROM usuarios WHERE id IN (${ph})`).bind(...demos),
    ]);
  }
  if (b.borrar) return { ok: true, borrados: demos.length };
  const U = {}, S = {};
  for (const u of b.usuarios || []) {
    const x = await c.DB.prepare(`INSERT INTO usuarios (email, nombre, pass, rol, roles, solicita, nacimiento, ciudad, diocesis, bio, verificado, demo, ics) VALUES (?,?,'',?,?,'','1970-01-01',?,?,?,1,1,?) RETURNING id`)
      .bind(`demo-${u.k}@hoyhaymisa.invalid`, u.nombre, u.rol, u.rol === 'asistente' ? '' : u.rol, u.ciudad || '', u.diocesis || '', u.bio || '', rnd(24)).first();
    U[u.k] = x.id;
  }
  for (const e of b.espacios || []) {
    const x = await c.DB.prepare(`INSERT INTO espacios (propietario, nombre, descripcion, ciudad, direccion, capacidad, precio, servicios, precio_noche, precio_persona, habitaciones, camas, entrada, salida, normas, demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1) RETURNING id`)
      .bind(U[e.prop], e.nombre, e.descripcion, e.ciudad, e.direccion || '', e.capacidad, e.precio || '', e.servicios || '', e.precioNoche ?? null, e.precioPersona ?? null, e.habitaciones ?? null, e.camas ?? null, e.entrada || '', e.salida || '', e.normas || '').first();
    S[e.k] = x.id;
    let o = 0;
    for (const f of e.fotos || []) { const bin = Uint8Array.from(atob(f), ch => ch.charCodeAt(0)); await c.DB.prepare('INSERT INTO fotos (espacio, tipo, datos, orden) VALUES (?,?,?,?)').bind(x.id, 'image/webp', bin.buffer, o++).run(); }
    for (const r of e.ocupado || []) await c.DB.prepare(`INSERT INTO reservas (espacio, usuario, inicio, fin, estado) VALUES (?,?,?,?,'bloqueo')`).bind(x.id, U[e.prop], diaMas(hoy(), r[0]), diaMas(hoy(), r[1])).run();
  }
  for (const d of b.disponibilidad || []) await c.DB.prepare('INSERT INTO disponibilidad (cura, inicio, fin, tipo, nota) VALUES (?,?,?,?,?)').bind(U[d.cura], diaMas(hoy(), d.de) + 'T00:00', diaMas(hoy(), d.a) + 'T23:59', d.tipo, d.nota || '').run();
  for (const r of b.retiros || []) {
    const x = await c.DB.prepare(`INSERT INTO retiros (organizador, titulo, descripcion, publico, inicio, fin, lugar, ciudad, espacio, plazas, precio, cura, edad_min, edad_max, limite, programa, llevar, encuentro, cancelacion, normas, demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1) RETURNING id`)
      .bind(U[r.org], r.titulo, r.descripcion, r.publico, diaMas(hoy(), r.de) + 'T' + r.hIni, diaMas(hoy(), r.a) + 'T' + r.hFin, r.lugar || '', r.ciudad, r.espacio ? S[r.espacio] : null, r.plazas, r.precio || '', r.cura ? U[r.cura] : null,
        r.edadMin ?? null, r.edadMax ?? null, r.limiteDias ? diaMas(hoy(), r.limiteDias) : '', r.programa || '', r.llevar || '', r.encuentro || '', r.cancelacion || '', r.normas || '').first();
    for (let i = 0; i < (r.inscritosFicticios || 0); i++) await c.DB.prepare(`INSERT INTO inscripciones (retiro, usuario, asistente, estado) VALUES (?,?,?,'inscrito')`).bind(x.id, U[r.org], 'Plaza de ejemplo ' + (i + 1)).run();
  }
  return { ok: true, usuarios: Object.keys(U).length, espacios: Object.keys(S).length };
});

// ---------- entrada ----------
export async function onRequest({ request, env, params }) {
  const url = new URL(request.url), path = [].concat(params.path || []).join('/');
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      // Retiros está en revisión: nadie puede crear cuentas ni datos salvo con la clave de vista previa (la de administración).
      if (env.RETIROS_ABIERTO !== '1' && !path.startsWith('admin/')) {
        const pv = request.headers.get('x-vista-previa') || '';
        if (!pv || (await sha256(pv)) !== env.ADMIN_HASH) fail(503, 'Retiros todavía está en revisión. Muy pronto estará disponible.');
      }
      const o = request.headers.get('origin');
      if (o && new URL(o).host !== url.host) fail(403, 'Origen no permitido.');
      const ct = request.headers.get('content-type') || '';
      if (request.method !== 'DELETE' && !/^application\/json/.test(ct) && !/\/fotos$/.test(path)) fail(415, 'Formato no admitido.');
    }
    const c = await ctxDe(request, env);
    const m = path.match(/^espacios\/(\d+)\/fotos$/);
    if (m && request.method === 'POST') {
      const [, e] = await miEspacio(c, +m[1]);
      const tipo = (request.headers.get('content-type') || '').split(';')[0];
      if (!['image/webp', 'image/jpeg', 'image/png'].includes(tipo)) fail(400, 'Sube la foto en JPG, PNG o WebP.');
      const buf = await request.arrayBuffer(); if (buf.byteLength > 1_500_000) fail(413, 'La foto es demasiado grande.');
      const h = new Uint8Array(buf.slice(0, 12));
      const okMagic = (h[0] === 0xFF && h[1] === 0xD8) || (h[0] === 0x89 && h[1] === 0x50) || (h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50);
      if (!okMagic) fail(400, 'Ese archivo no es una imagen válida.');
      const { n } = await c.DB.prepare('SELECT COUNT(*) n FROM fotos WHERE espacio = ?').bind(e.id).first(); if (n >= 12) fail(400, 'Máximo 12 fotos por espacio.');
      const x = await c.DB.prepare('INSERT INTO fotos (espacio, tipo, datos, orden) VALUES (?,?,?,?) RETURNING id').bind(e.id, tipo, buf, n + 1).first();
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
