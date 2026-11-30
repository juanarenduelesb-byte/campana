// Retiros: retiros, calendario, sacerdotes, espacios, mensajes y cuentas.
// Usa utilidades globales de app.js ($, esc, toast) en tiempo de ejecución.
const RT = (function () {
  'use strict';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESC = MES.map(m => m.slice(0, 3));
  const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const ROL = { asistente: 'Asistente', organizador: 'Organizador', cura: 'Sacerdote', espacio: 'Espacio' };
  const ROLX = {
    asistente: ['Voy a retiros', 'Para apuntarte a retiros y a los de tus hijos menores. A partir de 14 años.'],
    organizador: ['Organizo retiros', 'Publica retiros, gestiona plazas, invita a un sacerdote y reserva un espacio.'],
    cura: ['Soy sacerdote', 'Marca tu disponibilidad y recibe invitaciones. Tu email y tu teléfono nunca se muestran.'],
    espacio: ['Tengo un espacio', 'Publica tu casa o centro con fotos, precio y calendario de reservas.'],
  };
  let PREV = '', RID = 0, ME = null, MEP = null, SUB = '', CALM = null, POLL = null, CACHE = {};
  const el = () => document.getElementById('rt');
  const e = s => (typeof esc === 'function' ? esc(s) : String(s ?? ''));
  const nl = s => e(s).replace(/\n/g, '<br>');
  const go = h => { if (location.hash === '#' + h) route(h.replace(/^retiros\/?/, '')); else location.hash = h; };

  // ---------- API ----------
  async function api(m, p, b, raw) {
    const o = { method: m, headers: {}, credentials: 'same-origin' };
    if (raw) { o.body = raw; o.headers['content-type'] = raw.type; } else if (b !== undefined) { o.body = JSON.stringify(b); o.headers['content-type'] = 'application/json'; }
    let r;
    try { r = await fetch('/api/r/' + p, o); } catch (x) { throw new Error('Sin conexión. Revisa tu internet.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const er = new Error(d.error || 'Algo ha fallado.'); er.st = r.status; throw er; }
    return d;
  }
  async function yo(force) {
    if (!force && MEP) return MEP;
    MEP = api('GET', 'auth/yo').then(d => { ME = d.yo; badge(d.noLeidos || 0); return ME; }).catch(() => { ME = null; return null; });
    return MEP;
  }
  function badge(n) {
    const b = document.getElementById('rt-badge'); if (b) { b.textContent = n > 99 ? '99+' : n; b.hidden = !n; }
    const a = document.getElementById('rt-cuenta'); if (a) a.textContent = ME ? 'Mi panel' : 'Entrar';
  }
  const loginPara = sig => go('retiros/entrar?sig=' + encodeURIComponent(sig || SUB));
  const errBox = (f, m) => { const x = f.querySelector('.eerr'); if (x) { x.textContent = m; x.hidden = false; x.scrollIntoView({ block: 'nearest' }); } else toast(e(m)); };
  function form(f, fn) {
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); const bt = f.querySelector('[type=submit]'), x = f.querySelector('.eerr'); if (x) x.hidden = true;
      const t = bt && bt.textContent; if (bt) { bt.disabled = true; bt.textContent = 'Un momento…'; }
      try { await fn(Object.fromEntries(new FormData(f))); } catch (er) { if (er.st === 401) { loginPara(); return; } errBox(f, er.message); }
      finally { if (bt && document.body.contains(bt)) { bt.disabled = false; bt.textContent = t; } }
    });
  }

  // ---------- fechas ----------
  const pd = s => { const [d, h = '00:00'] = s.split('T'); const [Y, M, D] = d.split('-').map(Number); const [hh, mm] = h.split(':').map(Number); return new Date(Y, M - 1, D, hh, mm); };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoyS = () => ymd(new Date());
  const hora = s => s.slice(11, 16);
  const fDia = s => { const d = pd(s); return `${DS[d.getDay()]} ${d.getDate()} ${MESC[d.getMonth()]}`; };
  function rango(a, b) {
    const A = pd(a), B = pd(b), mismo = a.slice(0, 10) === b.slice(0, 10);
    if (mismo) return `${fDia(a)} · ${hora(a)}–${hora(b)}`;
    return `${fDia(a)} ${a.length > 10 ? hora(a) : ''} → ${fDia(b)} ${b.length > 10 ? hora(b) : ''}`.replace(/\s+/g, ' ').trim();
  }
  const diaNum = s => pd(s).getDate(), mesC = s => MESC[pd(s).getMonth()];
  const quedan = r => { const d = Math.round((pd(r.inicio.slice(0, 10)) - pd(hoyS())) / 864e5); return d <= 0 ? 'Empieza hoy' : d === 1 ? 'Mañana' : d < 15 ? `Dentro de ${d} días` : d < 60 ? `Dentro de ${Math.round(d / 7)} semanas` : `En ${MES[pd(r.inicio).getMonth()]}`; };

  // ---------- piezas ----------
  const I = {
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    cura: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c.8-4 3.5-6 7-6s6.2 2 7 6"/><path d="M11 13.5h2v3h-2z"/></svg>',
    casa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
    gente: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5M14.5 14.6c2.6-.6 5 .9 5.8 4.4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    sig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };
  const volver = (h, t) => `<a class="rt-back" href="#${h}">${I.flecha}${e(t)}</a>`;
  const vacio = (t, cta) => `<div class="rt-empty glass"><p>${t}</p>${cta || ''}</div>`;
  function plazasBar(r) {
    const p = r.plazas ? Math.min(100, Math.round(r.inscritos / r.plazas * 100)) : 0;
    return `<div class="rt-plazas${r.libres === 0 ? ' full' : r.libres <= Math.max(3, r.plazas * .1) ? ' few' : ''}"><div class="bar"><i style="width:${p}%"></i></div><span><b>${r.libres === 0 ? 'Completo' : r.libres + (r.libres === 1 ? ' plaza libre' : ' plazas libres')}</b> de ${r.plazas}</span></div>`;
  }
  function tarjetaRetiro(r) {
    return `<a class="rt-card glass" href="#retiros/r/${r.id}">
      <div class="rt-date"><b>${diaNum(r.inicio)}</b><span>${mesC(r.inicio)}</span></div>
      <div class="rt-body"><p class="rt-when">${e(quedan(r))} · ${e(rango(r.inicio, r.fin))}</p><h3>${e(r.titulo)}</h3>
        <p class="rt-meta"><span>${I.pin}${e(r.espacio ? r.espacio.nombre + ', ' + r.ciudad : [r.lugar, r.ciudad].filter(Boolean).join(', '))}</span>
        <span class="${r.cura ? '' : 'warn'}">${I.cura}${r.cura ? e(r.cura.nombre) : 'Busca sacerdote'}</span>${r.publico ? `<span>${I.gente}${e(r.publico)}</span>` : ''}</p>
        ${plazasBar(r)}</div></a>`;
  }
  const fotoUrl = id => '/api/r/foto/' + id;
  function campo(n, l, o = {}) {
    const id = 'f-' + n + (o.sfx || '');
    const req = o.req ? ' required' : '', v = o.v != null ? ` value="${e(o.v)}"` : '';
    let inp;
    if (o.area) inp = `<textarea id="${id}" name="${n}" rows="${o.rows || 3}" maxlength="${o.max || 2000}"${req} placeholder="${e(o.ph || '')}">${e(o.v || '')}</textarea>`;
    else if (o.sel) inp = `<select id="${id}" name="${n}"${req}>${o.sel.map(([k, t]) => `<option value="${e(k)}"${String(o.v) === String(k) ? ' selected' : ''}>${e(t)}</option>`).join('')}</select>`;
    else inp = `<input id="${id}" name="${n}" type="${o.type || 'text'}"${v}${req}${o.min != null ? ` min="${o.min}"` : ''}${o.maxv != null ? ` max="${o.maxv}"` : ''} maxlength="${o.max || 200}" placeholder="${e(o.ph || '')}"${o.ac ? ` autocomplete="${o.ac}"` : ''}>`;
    return `<label class="efld${o.half ? ' half' : ''}" for="${id}"><span>${e(l)}${o.opt ? ' <i>(opcional)</i>' : ''}</span>${inp}${o.help ? `<small>${o.help}</small>` : ''}</label>`;
  }
  const gcal = r => 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=Europe/Madrid&text=' + encodeURIComponent('Retiro: ' + r.titulo) +
    '&dates=' + r.inicio.replace(/[-:]/g, '') + '00/' + r.fin.replace(/[-:]/g, '') + '00&location=' + encodeURIComponent([r.lugar, r.ciudad].filter(Boolean).join(', ')) +
    '&details=' + encodeURIComponent(location.origin + '/#retiros/r/' + r.id);
  const calBtns = r => `<div class="rt-calbtns"><a class="btn ghost sm" href="/api/r/ics/retiro/${r.id}.ics" download="retiro-${r.id}.ics">${I.cal}Añadir al calendario</a><a class="btn ghost sm" href="${gcal(r)}" target="_blank" rel="noopener">Google Calendar</a></div>`;

  // ---------- calendario mensual ----------
  function mesGrid(y, m, marcas, opts = {}) {
    const p = new Date(y, m, 1), off = (p.getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate(), hoy = hoyS();
    let h = `<div class="rt-cal${opts.mini ? ' mini' : ''}"><div class="rt-calh"><button type="button" class="ib" data-cal="-1" aria-label="Mes anterior">${I.flecha}</button><b>${MES[m]} ${y}</b><button type="button" class="ib" data-cal="1" aria-label="Mes siguiente">${I.sig}</button></div><div class="rt-calg">`;
    h += ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span class="dn">${d}</span>`).join('');
    for (let i = 0; i < off; i++) h += '<span></span>';
    for (let d = 1; d <= dias; d++) {
      const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, mk = marcas(k) || {};
      h += `<button type="button" class="dd${k === hoy ? ' hoy' : ''}${k < hoy ? ' pas' : ''}${mk.cls ? ' ' + mk.cls : ''}${opts.sel && opts.sel(k) ? ' sel' : ''}" data-dia="${k}"${mk.t ? ` title="${e(mk.t)}"` : ''}${mk.dis ? ' disabled' : ''}><span>${d}</span>${mk.n ? `<i>${mk.n > 1 ? mk.n : ''}</i>` : ''}</button>`;
    }
    return h + '</div></div>';
  }

  // ---------- vistas ----------
  async function vInicio() {
    const g = RID;
    const [L, C, E] = await Promise.all([api('GET', 'retiros'), api('GET', 'curas').catch(() => []), api('GET', 'espacios').catch(() => [])]);
    CACHE.retiros = L;
    const q = (new URLSearchParams(SUB.split('?')[1] || '')).get('q') || '';
    const cta = !ME ? `<a class="btn guard" href="#retiros/entrar?alta=1">Crear cuenta</a><a class="btn ghost" href="#retiros/calendario">${I.cal}Ver calendario</a>`
      : ME.rol === 'organizador' ? `<a class="btn guard" href="#retiros/nuevo">${I.mas}Crear retiro</a><a class="btn ghost" href="#retiros/curas">Buscar sacerdote</a><a class="btn ghost" href="#retiros/espacios">Buscar espacio</a>`
      : ME.rol === 'cura' ? `<a class="btn guard" href="#retiros/panel#disp">${I.cal}Mi disponibilidad</a>`
      : ME.rol === 'espacio' ? `<a class="btn guard" href="#retiros/espacio-nuevo">${I.mas}Publicar espacio</a>` : `<a class="btn ghost" href="#retiros/calendario">${I.cal}Ver calendario</a>`;
    if (g !== RID) return; el().innerHTML = `<div class="rhero"><p class="eyebrow">Retiros y encuentros</p><h1 class="rh1">Encuentra tu próximo <em>retiro</em>.</h1>
      <p class="rlead">Retiros con plazas en tiempo real, sacerdotes que acompañan y casas donde celebrarlos. Inscríbete en un minuto y llévalo a tu calendario.</p>
      <div class="rt-ctas">${cta}</div></div>
      <div class="rt-filter glass"><label class="sr" for="rt-q">Buscar retiros</label><input id="rt-q" type="search" placeholder="Busca por ciudad, título o público (jóvenes, matrimonios…)" value="${e(q)}" autocomplete="off"></div>
      <div class="rt-sec"><h2>Próximos retiros</h2><span id="rt-n" class="rt-count"></span></div><div id="rt-list" class="rt-list"></div>
      ${C.length ? `<div class="rt-sec"><h2>Sacerdotes con huecos</h2><a href="#retiros/curas">Ver todos</a></div><div class="rt-grid">${C.slice(0, 4).map(tarjetaCura).join('')}</div>` : ''}
      ${E.length ? `<div class="rt-sec"><h2>Espacios para retiros</h2><a href="#retiros/espacios">Ver todos</a></div><div class="rt-grid">${E.slice(0, 3).map(tarjetaEspacio).join('')}</div>` : ''}`;
    const pinta = () => {
      const t = norm2(document.getElementById('rt-q').value);
      const F = L.filter(r => !t || norm2([r.titulo, r.ciudad, r.lugar, r.publico, r.espacio && r.espacio.nombre, r.cura && r.cura.nombre].join(' ')).includes(t));
      document.getElementById('rt-n').textContent = F.length ? F.length + (F.length === 1 ? ' retiro' : ' retiros') : '';
      document.getElementById('rt-list').innerHTML = F.length ? F.map(tarjetaRetiro).join('') : vacio(L.length ? 'No hay retiros que coincidan con tu búsqueda.' : 'Todavía no hay retiros publicados.', ME && ME.rol === 'organizador' ? `<a class="btn guard sm" href="#retiros/nuevo">${I.mas}Publica el primero</a>` : !ME ? '<a class="btn ghost sm" href="#retiros/entrar?alta=1">¿Organizas retiros? Crea tu cuenta</a>' : '');
    };
    document.getElementById('rt-q').addEventListener('input', pinta); pinta();
  }
  const norm2 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  async function vRetiro(id) {
    const g = RID;
    const r = await api('GET', 'retiros/' + id);
    const pasado = r.inicio <= ymd(new Date()) + 'T' + new Date().toTimeString().slice(0, 5), cancel = r.estado === 'cancelado';
    const mis = r.misInscripciones || [];
    let ins = '';
    if (cancel) ins = '<p class="rt-alert">Este retiro se ha cancelado.</p>';
    else if (!ME) ins = `<button type="button" class="btn guard wide" id="rt-ins">Inscribirme</button><p class="rt-small">Necesitas una cuenta para inscribirte. Tardas un minuto.</p>`;
    else {
      ins = mis.length ? `<div class="rt-ok">${I.ok}<div><b>Estás inscrito${mis.length > 1 ? 's' : ''}</b><ul>${mis.map(i => `<li>${e(i.asistente)} <button type="button" class="lnk" data-baja="${i.id}">Cancelar plaza</button></li>`).join('')}</ul></div></div>` : '';
      if (!pasado && r.libres > 0) ins += mis.length ? `<form id="rt-otro" class="rt-inline"><input name="asistente" maxlength="80" placeholder="Nombre de otra persona (p. ej. un hijo menor)" required><button class="btn ghost sm" type="submit">Inscribir</button></form>`
        : `<form id="rt-insf"><label class="echk"><input type="checkbox" name="otro" id="rt-otrochk"><span>Inscribo a otra persona (por ejemplo, un hijo menor)</span></label><input name="asistente" id="rt-asis" maxlength="80" placeholder="Nombre y apellidos" hidden><button class="btn guard wide" type="submit">Inscribirme</button><p class="eerr" hidden></p></form>`;
      else if (r.libres <= 0 && !mis.length) ins += '<p class="rt-alert">No quedan plazas.</p>';
    }
    let cura = r.cura ? `<a class="rt-person" href="#retiros/cura/${r.cura.id}">${I.cura}<span><b>${e(r.cura.nombre)}</b><small>Sacerdote confirmado</small></span></a>`
      : `<div class="rt-person warn">${I.cura}<span><b>Sin sacerdote todavía</b><small>El organizador está buscando quién acompañe el retiro.</small></span></div>`;
    if (!r.cura && ME && ME.rol === 'cura' && !cancel && !pasado) {
      const p = r.miPeticion;
      cura += p && p.estado === 'pendiente' ? `<p class="rt-small">${p.origen === 'cura' ? 'Te has ofrecido. El organizador te responderá por mensaje.' : 'El organizador te ha invitado: respóndele desde «Mi panel».'}</p>`
        : `<form id="rt-ofrecer" class="rt-stack">${campo('mensaje', 'Mensaje para el organizador', { area: 1, rows: 2, opt: 1, max: 1000 })}<button class="btn guard sm" type="submit">Ofrecerme para acompañar</button><p class="eerr" hidden></p></form>`;
    }
    if (r.cura && (r.soyOrganizador || r.soyCura) && !cancel) cura += `<button type="button" class="lnk" id="rt-quitar">${r.soyCura ? 'Ya no puedo acompañarlo' : 'Quitar sacerdote'}</button>`;
    let org = '';
    if (r.soyOrganizador) {
      const pend = (r.peticiones || []).filter(p => p.estado === 'pendiente');
      org = `<section class="rt-box glass"><h3>Gestión del retiro</h3><div class="rt-acts"><a class="btn ghost sm" href="#retiros/editar/${r.id}">Editar</a>${cancel ? '' : '<button type="button" class="btn ghost sm" id="rt-cancel">Cancelar retiro</button>'}${!r.espacio ? '<a class="btn ghost sm" href="#retiros/espacios">Reservar espacio</a>' : ''}</div>
        ${!r.cura && !cancel ? `<h4>Sacerdote</h4>${pend.length ? `<ul class="rt-rows">${pend.map(p => `<li><span><b>${e(p.nombre)}</b> · ${p.origen === 'cura' ? 'se ha ofrecido' : 'invitado, esperando respuesta'}</span>${p.origen === 'cura' ? `<span><button class="btn guard sm" data-pet="${p.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${p.id}" data-ac="0">No, gracias</button></span>` : ''}</li>`).join('')}</ul>` : ''}
          <p class="rt-small">Busca a alguien con hueco en esas fechas e invítale: si acepta, queda confirmado y bloqueado en su agenda.</p><div id="rt-curasdisp" class="rt-rows"></div>` : ''}
        <h4>Inscritos (${r.inscritos} de ${r.plazas})</h4>${(r.inscritosLista || []).length ? `<ol class="rt-ins">${r.inscritosLista.map(i => `<li>${e(i.asistente)}${i.asistente !== i.cuenta ? ` <small>(inscrito por ${e(i.cuenta)})</small>` : ''}</li>`).join('')}</ol><button type="button" class="btn ghost sm" id="rt-csv">Descargar lista (CSV)</button>` : '<p class="rt-small">Todavía no hay inscritos.</p>'}</section>`;
    }
    if (g !== RID) return; el().innerHTML = `${volver('retiros', 'Retiros')}<article class="rt-det">
      <div class="rt-dhead"><p class="rt-when">${cancel ? 'Cancelado' : e(quedan(r))}</p><h1 class="rt-h1">${e(r.titulo)}</h1>${r.publico ? `<p class="rt-pub">${I.gente}${e(r.publico)}</p>` : ''}</div>
      <div class="rt-cols"><div class="rt-main">
        <div class="rt-facts"><div>${I.cal}<span><b>${e(rango(r.inicio, r.fin))}</b><small>Hora de España</small></span></div>
        <div>${I.pin}<span><b>${e(r.espacio ? r.espacio.nombre : r.lugar || r.ciudad)}</b><small>${e(r.ciudad)}${r.espacio ? ` · <a href="#retiros/espacio/${r.espacio.id}">ver espacio</a>` : ''}</small></span></div>
        ${r.precio ? `<div>€<span><b>${e(r.precio)}</b><small>Precio</small></span></div>` : ''}</div>
        ${r.descripcion ? `<div class="rt-desc">${nl(r.descripcion)}</div>` : ''}
        <h3 class="rt-h3">Quién acompaña</h3>${cura}
        <h3 class="rt-h3">Organiza</h3><div class="rt-person">${I.gente}<span><b>${e(r.organizador.nombre)}</b>${ME && !r.soyOrganizador ? `<small><a href="#retiros/mensajes/${r.organizador.id}">Escribir al organizador</a></small>` : ''}</span></div>
        ${org}
      </div><aside class="rt-side glass">${plazasBar(r)}${ins}${!cancel ? calBtns(r) : ''}<button type="button" class="lnk" id="rt-share">Compartir retiro</button></aside></div></article>`;
    const sch = document.getElementById('rt-otrochk'); if (sch) sch.onchange = () => { const a = document.getElementById('rt-asis'); a.hidden = !sch.checked; a.required = sch.checked; };
    const bI = document.getElementById('rt-ins'); if (bI) bI.onclick = () => loginPara('retiros/r/' + r.id);
    const inscribe = async d => { const x = await api('POST', `retiros/${r.id}/inscribir`, { asistente: d.otro ? d.asistente : d.asistente || '' }); toast(`<b>¡Inscrito!</b> Quedan ${x.libres} plazas. Añádelo a tu calendario.`); vRetiro(r.id); };
    const fI = document.getElementById('rt-insf'); if (fI) form(fI, inscribe);
    const fO = document.getElementById('rt-otro'); if (fO) form(fO, d => inscribe({ otro: 1, asistente: d.asistente }));
    el().querySelectorAll('[data-baja]').forEach(b => b.onclick = async () => { if (!confirm('¿Cancelar esta plaza?')) return; await api('POST', `retiros/${r.id}/desinscribir`, { inscripcion: +b.dataset.baja }).catch(x => toast(e(x.message))); vRetiro(r.id); });
    const fOf = document.getElementById('rt-ofrecer'); if (fOf) form(fOf, async d => { await api('POST', `retiros/${r.id}/ofrecer`, d); toast('Te has ofrecido. El organizador ha recibido un mensaje.'); vRetiro(r.id); });
    const bq = document.getElementById('rt-quitar'); if (bq) bq.onclick = async () => { const m = prompt('¿Quieres explicar el motivo? (se enviará por mensaje)', ''); if (m === null) return; await api('POST', `retiros/${r.id}/quitar-cura`, { mensaje: m }).catch(x => toast(e(x.message))); vRetiro(r.id); };
    const bc = document.getElementById('rt-cancel'); if (bc) bc.onclick = async () => { if (!confirm('¿Cancelar el retiro? Se avisará por mensaje a los inscritos y al sacerdote.')) return; await api('POST', `retiros/${r.id}/cancelar`, {}); toast('Retiro cancelado.'); vRetiro(r.id); };
    el().querySelectorAll('[data-pet]').forEach(b => b.onclick = async () => { try { await api('POST', `peticiones/${b.dataset.pet}/responder`, { acepta: b.dataset.ac === '1' }); toast(b.dataset.ac === '1' ? 'Sacerdote confirmado.' : 'Respuesta enviada.'); } catch (x) { toast(e(x.message)); } vRetiro(r.id); });
    const csv = document.getElementById('rt-csv'); if (csv) csv.onclick = () => {
      const rows = [['Nº', 'Asistente', 'Inscrito por', 'Fecha']].concat(r.inscritosLista.map((i, n) => [n + 1, i.asistente, i.cuenta, i.creado.slice(0, 10)]));
      const blob = new Blob(['﻿' + rows.map(x => x.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `inscritos-${r.id}.csv`; a.click();
    };
    const sh = document.getElementById('rt-share'); sh.onclick = async () => { const u = location.origin + '/#retiros/r/' + r.id; try { if (navigator.share) await navigator.share({ title: r.titulo, url: u }); else { await navigator.clipboard.writeText(u); toast('Enlace copiado.'); } } catch (x) {} };
    const cd = document.getElementById('rt-curasdisp');
    if (cd) {
      const C = await api('GET', 'curas'); const L = await Promise.all(C.slice(0, 30).map(c => api('GET', 'curas/' + c.id).catch(() => null)));
      const pend = new Set((r.peticiones || []).filter(p => p.estado === 'pendiente').map(p => p.cura));
      const ok = L.filter(Boolean).map(c => {
        const libre = c.disponibilidad.some(d => d.tipo === 'libre' && d.inicio <= r.inicio && d.fin >= r.fin);
        const choca = c.disponibilidad.some(d => d.tipo === 'ocupado' && d.inicio < r.fin && r.inicio < d.fin) || c.retiros.some(x => x.inicio < r.fin && r.inicio < x.fin);
        return { c, libre, choca };
      }).filter(x => !x.choca).sort((a, b) => b.libre - a.libre);
      cd.innerHTML = ok.length ? '<ul class="rt-rows">' + ok.map(({ c, libre }) => `<li><span><a href="#retiros/cura/${c.id}"><b>${e(c.nombre)}</b></a> · ${e([c.ciudad, c.diocesis].filter(Boolean).join(', '))} ${libre ? '<em class="tag ok">Disponible esas fechas</em>' : '<em class="tag">Sin confirmar disponibilidad</em>'}</span>${pend.has(c.id) ? '<small>Invitado</small>' : `<button class="btn ghost sm" data-inv="${c.id}">Invitar</button>`}</li>`).join('') + '</ul>' : '<p class="rt-small">Ahora mismo no hay sacerdotes libres en esas fechas.</p>';
      cd.querySelectorAll('[data-inv]').forEach(b => b.onclick = async () => { const m = prompt('Mensaje para el sacerdote (opcional):', ''); if (m === null) return; try { await api('POST', `retiros/${r.id}/invitar`, { cura: +b.dataset.inv, mensaje: m }); toast('Invitación enviada por mensaje.'); } catch (x) { toast(e(x.message)); } vRetiro(r.id); });
    }
  }

  async function vFormRetiro(id) {
    const g = RID;
    if (!ME) return loginPara(); if (ME.rol !== 'organizador') { if (g !== RID) return; el().innerHTML = vacio('Para publicar retiros necesitas una cuenta de organizador.'); return; }
    const r = id ? await api('GET', 'retiros/' + id) : { plazas: 40 };
    if (id && !r.soyOrganizador) { if (g !== RID) return; el().innerHTML = vacio('Solo el organizador puede editar este retiro.'); return; }
    if (g !== RID) return; el().innerHTML = `${volver(id ? 'retiros/r/' + id : 'retiros', id ? 'Volver al retiro' : 'Retiros')}<h1 class="rt-h1">${id ? 'Editar retiro' : 'Nuevo retiro'}</h1>
    <form id="rt-fr" class="eform rt-form glass">
      ${campo('titulo', 'Título', { req: 1, max: 120, v: r.titulo, ph: 'Retiro de Adviento para jóvenes' })}
      ${campo('publico', 'Para quién', { max: 120, v: r.publico, opt: 1, ph: 'Jóvenes de 18 a 30, matrimonios, familias…' })}
      <div class="rt-two">${campo('inicio', 'Empieza', { type: 'datetime-local', req: 1, v: r.inicio, half: 1 })}${campo('fin', 'Termina', { type: 'datetime-local', req: 1, v: r.fin, half: 1 })}</div>
      <div class="rt-two">${campo('lugar', 'Lugar', { max: 200, v: r.lugar, ph: 'Casa de ejercicios…', half: 1 })}${campo('ciudad', 'Ciudad', { req: 1, max: 80, v: r.ciudad, half: 1 })}</div>
      <div class="rt-two">${campo('plazas', 'Plazas', { type: 'number', req: 1, min: 1, maxv: 5000, v: r.plazas, half: 1 })}${campo('precio', 'Precio', { max: 120, v: r.precio, opt: 1, ph: '60 € (alojamiento y comidas)', half: 1 })}</div>
      ${campo('descripcion', 'Descripción y programa', { area: 1, rows: 6, max: 4000, v: r.descripcion, opt: 1, ph: 'Qué vais a hacer, qué hay que llevar, horarios…' })}
      <p class="eerr" hidden></p><div class="cacts"><button class="btn guard" type="submit">${id ? 'Guardar cambios' : 'Publicar retiro'}</button></div></form>`;
    form(document.getElementById('rt-fr'), async d => {
      d.plazas = +d.plazas; if (r.espacio) d.espacio = r.espacio.id;
      if (id) { await api('PUT', 'retiros/' + id, d); toast('Cambios guardados.'); go('retiros/r/' + id); }
      else { const x = await api('POST', 'retiros', d); toast('<b>Retiro publicado.</b> Ahora busca sacerdote y espacio.'); go('retiros/r/' + x.id); }
    });
  }

  async function vCalendario() {
    const g = RID;
    const L = CACHE.retiros || await api('GET', 'retiros');
    const d = CALM || new Date(); CALM = new Date(d.getFullYear(), d.getMonth(), 1);
    const porDia = k => L.filter(r => r.inicio.slice(0, 10) <= k && r.fin.slice(0, 10) >= k);
    const pinta = (selK) => {
      const y = CALM.getFullYear(), m = CALM.getMonth(), mk = `${y}-${String(m + 1).padStart(2, '0')}`;
      const delMes = L.filter(r => r.inicio.slice(0, 7) <= mk && r.fin.slice(0, 7) >= mk);
      const lista = selK ? porDia(selK) : delMes;
      if (g !== RID) return; el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Calendario</p><h1 class="rh1">Retiros de <em>${MES[m]}</em></h1></div>
        <div class="rt-cols"><div class="rt-calw glass">${mesGrid(y, m, k => { const n = porDia(k).length; return n ? { n, cls: 'has', t: n + ' retiro(s)' } : null; }, { sel: k => k === selK })}
        <p class="rt-small"><a href="${ME ? '/api/r/ics/u/' + ME.ics + '.ics' : '#retiros/entrar'}" ${ME ? '' : ''}>${ME ? 'Suscribirme a mi calendario personal' : 'Inicia sesión para sincronizar tus retiros con tu calendario'}</a></p></div>
        <div class="rt-main"><div class="rt-sec"><h2>${selK ? e(fDia(selK)) : 'Este mes'}</h2>${selK ? '<button type="button" class="lnk" id="rt-todo">Ver todo el mes</button>' : ''}</div>
        <div class="rt-list">${lista.length ? lista.map(tarjetaRetiro).join('') : vacio(selK ? 'No hay retiros ese día.' : 'No hay retiros este mes.')}</div></div></div>`;
      el().querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { CALM = new Date(y, m + +b.dataset.cal, 1); pinta(); });
      el().querySelectorAll('[data-dia]').forEach(b => b.onclick = () => pinta(b.dataset.dia === selK ? null : b.dataset.dia));
      const t = document.getElementById('rt-todo'); if (t) t.onclick = () => pinta();
    };
    pinta();
  }

  function tarjetaCura(c) {
    return `<a class="rt-pc glass" href="#retiros/cura/${c.id}"><span class="av">${e(ini(c.nombre))}</span><b>${e(c.nombre)}</b><small>${e([c.ciudad, c.diocesis].filter(Boolean).join(' · ') || 'Sacerdote')}</small>
      ${c.huecos ? `<em class="tag ok">Con huecos${c.proximo ? ' desde el ' + e(fDia(c.proximo)) : ''}</em>` : '<em class="tag">Sin huecos publicados</em>'}</a>`;
  }
  const ini = n => String(n).replace(/^(P\.|Padre|D\.|Don|Fr\.|Mons\.)\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();

  async function vCuras() {
    const g = RID;
    const L = await api('GET', 'curas');
    if (g !== RID) return; el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Sacerdotes</p><h1 class="rh1">Quién puede <em>acompañar</em> tu retiro.</h1>
      <p class="rlead">Mira cuándo tienen huecos y escríbeles desde aquí. Sus datos de contacto no se muestran: todo va por el chat de la web.</p></div>
      <div class="rt-filter glass"><input id="rt-qc" type="search" placeholder="Busca por nombre, ciudad o diócesis" aria-label="Buscar sacerdote"></div>
      <div id="rt-cl" class="rt-grid"></div>
      ${!ME || ME.rol !== 'cura' ? '<p class="rt-small center">¿Eres sacerdote? <a href="#retiros/entrar?alta=cura">Crea tu perfil</a> para recibir invitaciones sin dar tu teléfono.</p>' : ''}`;
    const pinta = () => { const t = norm2(document.getElementById('rt-qc').value); const F = L.filter(c => !t || norm2([c.nombre, c.ciudad, c.diocesis].join(' ')).includes(t)); document.getElementById('rt-cl').innerHTML = F.length ? F.map(tarjetaCura).join('') : vacio('No hay sacerdotes que coincidan.'); };
    document.getElementById('rt-qc').oninput = pinta; pinta();
  }

  async function vCura(id) {
    const g = RID;
    const c = await api('GET', 'curas/' + id);
    const libres = c.disponibilidad.filter(d => d.tipo === 'libre'), ocup = c.disponibilidad.filter(d => d.tipo === 'ocupado');
    const marca = k => {
      const dk = k + 'T12:00';
      if (c.retiros.some(r => r.inicio.slice(0, 10) <= k && r.fin.slice(0, 10) >= k) || ocup.some(d => d.inicio <= dk && d.fin >= k)) return { cls: 'busy', t: 'Ocupado' };
      if (libres.some(d => d.inicio.slice(0, 10) <= k && d.fin.slice(0, 10) >= k)) return { cls: 'free', t: 'Disponible' };
      return null;
    };
    let mios = [];
    if (ME && ME.rol === 'organizador') mios = ((await api('GET', 'panel')).retiros || []).filter(r => !r.cura && r.estado === 'publicado');
    const prim = [...c.disponibilidad.map(x => x.inicio), ...c.retiros.map(x => x.inicio)].sort()[0];
    const d = CALM || (prim && prim > hoyS() ? pd(prim) : new Date()); CALM = new Date(d.getFullYear(), d.getMonth(), 1);
    const pinta = () => {
      if (g !== RID) return; el().innerHTML = `${volver('retiros/curas', 'Sacerdotes')}<div class="rt-cols"><div class="rt-main">
        <div class="rt-prof"><span class="av lg">${e(ini(c.nombre))}</span><div><h1 class="rt-h1">${e(c.nombre)}</h1><p class="rt-pub">${e([c.ciudad, c.diocesis].filter(Boolean).join(' · '))}</p></div></div>
        ${c.bio ? `<div class="rt-desc">${nl(c.bio)}</div>` : ''}
        <h3 class="rt-h3">Huecos publicados</h3>${libres.length ? `<ul class="rt-rows">${libres.map(x => `<li><span>${I.cal}<b>${e(rango(x.inicio, x.fin))}</b>${x.nota ? ' · ' + e(x.nota) : ''}</span></li>`).join('')}</ul>` : '<p class="rt-small">No ha publicado huecos. Puedes escribirle igualmente.</p>'}
        ${c.retiros.length ? `<h3 class="rt-h3">Retiros confirmados</h3><div class="rt-list">${c.retiros.map(r => `<a class="rt-row" href="#retiros/r/${r.id}">${I.cal}<span><b>${e(r.titulo)}</b><small>${e(rango(r.inicio, r.fin))} · ${e(r.ciudad)}</small></span></a>`).join('')}</div>` : ''}
        ${ME && ME.rol === 'organizador' ? `<section class="rt-box glass"><h3>Invitar a un retiro</h3>${mios.length ? `<form id="rt-invf" class="eform">${campo('retiro', 'Tu retiro', { sel: mios.map(r => [r.id, r.titulo + ' · ' + fDia(r.inicio)]) })}${campo('mensaje', 'Mensaje', { area: 1, rows: 3, opt: 1, max: 1000, ph: 'Hola, he visto que tiene un hueco…' })}<p class="eerr" hidden></p><button class="btn guard" type="submit">Enviar invitación</button></form><p class="rt-small">Si acepta, queda confirmado en el retiro y esas fechas se bloquean en su agenda.</p>` : '<p class="rt-small">No tienes retiros sin sacerdote. <a href="#retiros/nuevo">Crea uno</a>.</p>'}</section>` : ''}
      </div><aside class="rt-side glass">${mesGrid(CALM.getFullYear(), CALM.getMonth(), marca, { mini: 1 })}<p class="rt-leg"><i class="free"></i>Disponible <i class="busy"></i>Ocupado</p>
        ${ME ? (ME.rol === 'organizador' || ME.rol === 'cura' ? `<a class="btn guard wide" href="#retiros/mensajes/${c.id}">${I.chat}Escribir</a>` : '<p class="rt-small">Solo los organizadores pueden escribir a los sacerdotes.</p>') : `<a class="btn guard wide" href="#retiros/entrar?sig=${encodeURIComponent('retiros/cura/' + c.id)}">Inicia sesión para escribir</a>`}
        <p class="rt-small">Su email y su teléfono no se muestran.</p></aside></div>`;
      el().querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { CALM = new Date(CALM.getFullYear(), CALM.getMonth() + +b.dataset.cal, 1); pinta(); });
      const f = document.getElementById('rt-invf'); if (f) form(f, async dd => { await api('POST', `retiros/${dd.retiro}/invitar`, { cura: c.id, mensaje: dd.mensaje }); toast('Invitación enviada.'); go('retiros/mensajes/' + c.id); });
    };
    pinta();
  }

  function tarjetaEspacio(s) {
    return `<a class="rt-ec glass" href="#retiros/espacio/${s.id}"><div class="ph">${s.portada ? `<img src="${fotoUrl(s.portada)}" alt="" loading="lazy">` : I.casa}</div>
      <div class="bd"><b>${e(s.nombre)}</b><small>${I.pin}${e(s.ciudad)} · ${I.gente}${s.capacidad} personas</small>${s.precio ? `<span class="pr">${e(s.precio)}</span>` : ''}</div></a>`;
  }
  async function vEspacios() {
    const g = RID;
    const L = await api('GET', 'espacios');
    if (g !== RID) return; el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Espacios</p><h1 class="rh1">Casas y centros para <em>retiros</em>.</h1>
      <p class="rlead">Mira fotos, capacidad, precio y qué fechas están libres. Pide la reserva y el responsable te la confirma.</p></div>
      <div class="rt-filter glass"><input id="rt-qe" type="search" placeholder="Busca por ciudad o nombre" aria-label="Buscar espacio"><input id="rt-cap" type="number" min="1" placeholder="Nº de personas" aria-label="Número de personas"></div>
      <div id="rt-el" class="rt-grid e"></div>
      ${!ME || ME.rol !== 'espacio' ? '<p class="rt-small center">¿Tienes una casa o un centro? <a href="#retiros/entrar?alta=espacio">Publica tu espacio</a>.</p>' : '<p class="center"><a class="btn guard" href="#retiros/espacio-nuevo">' + I.mas + 'Publicar espacio</a></p>'}`;
    const pinta = () => { const t = norm2(document.getElementById('rt-qe').value), n = +document.getElementById('rt-cap').value || 0; const F = L.filter(s => (!t || norm2(s.nombre + ' ' + s.ciudad).includes(t)) && s.capacidad >= n); document.getElementById('rt-el').innerHTML = F.length ? F.map(tarjetaEspacio).join('') : vacio('No hay espacios que coincidan.'); };
    document.getElementById('rt-qe').oninput = pinta; document.getElementById('rt-cap').oninput = pinta; pinta();
  }

  async function vEspacio(id) {
    const g = RID;
    const s = await api('GET', 'espacios/' + id);
    let mios = [];
    if (ME && ME.rol === 'organizador') mios = ((await api('GET', 'panel')).retiros || []).filter(r => !r.espacio && r.estado === 'publicado');
    const d = CALM || new Date(); CALM = new Date(d.getFullYear(), d.getMonth(), 1);
    let A = null, B = null;
    const ocupado = k => s.ocupado.find(o => o.inicio <= k && o.fin >= k);
    const pinta = () => {
      const marca = k => { const o = ocupado(k); if (o) return { cls: o.estado === 'pendiente' ? 'pend' : 'busy', t: o.estado === 'pendiente' ? 'Pendiente de confirmar' : 'Reservado', dis: !s.mio }; if (k < hoyS()) return { dis: true }; return null; };
      const sel = k => A && (k === A || (B && k >= A && k <= B));
      const est = { pendiente: 'Pendiente', confirmada: 'Confirmada', bloqueo: 'Bloqueado por ti', rechazada: 'Rechazada', cancelada: 'Cancelada' };
      if (g !== RID) return; el().innerHTML = `${volver('retiros/espacios', 'Espacios')}<h1 class="rt-h1">${e(s.nombre)}</h1><p class="rt-pub">${I.pin}${e([s.direccion, s.ciudad].filter(Boolean).join(', '))}</p>
        ${s.fotos.length ? `<div class="rt-gal n${Math.min(s.fotos.length, 5)}">${s.fotos.map((f, i) => `<button type="button" class="g${i === 0 ? ' big' : ''}" data-foto="${f}"><img src="${fotoUrl(f)}" alt="Foto ${i + 1} de ${e(s.nombre)}" loading="lazy"></button>`).join('')}</div>` : ''}
        <div class="rt-cols"><div class="rt-main">
          <div class="rt-facts"><div>${I.gente}<span><b>Hasta ${s.capacidad} personas</b><small>Capacidad</small></span></div>${s.precio ? `<div>€<span><b>${e(s.precio)}</b><small>Precio orientativo</small></span></div>` : ''}<div>${I.casa}<span><b>${e(s.propietario.nombre)}</b><small>Responsable</small></span></div></div>
          ${s.descripcion ? `<div class="rt-desc">${nl(s.descripcion)}</div>` : ''}
          ${s.servicios ? `<h3 class="rt-h3">Qué ofrece</h3><ul class="rt-chips">${s.servicios.split(/[,\n]/).map(x => x.trim()).filter(Boolean).map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
          ${s.mio ? `<section class="rt-box glass"><h3>Tu espacio</h3><div class="rt-acts"><a class="btn ghost sm" href="#retiros/espacio-editar/${s.id}">Editar y fotos</a></div>
            <h4>Reservas</h4>${(s.reservas || []).filter(x => ['pendiente', 'confirmada', 'bloqueo'].includes(x.estado)).length ? `<ul class="rt-rows">${s.reservas.filter(x => ['pendiente', 'confirmada', 'bloqueo'].includes(x.estado)).map(x => `<li><span><b>${e(rango(x.inicio, x.fin))}</b> · ${x.estado === 'bloqueo' ? 'Bloqueado' : e(x.quien)} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado]}</em>${x.mensaje ? `<br><small>${e(x.mensaje)}</small>` : ''}</span><span>${x.estado === 'pendiente' ? `<button class="btn guard sm" data-res="${x.id}" data-a="confirmar">Confirmar</button><button class="btn ghost sm" data-res="${x.id}" data-a="rechazar">Rechazar</button>` : `<button class="btn ghost sm" data-res="${x.id}" data-a="cancelar">${x.estado === 'bloqueo' ? 'Desbloquear' : 'Cancelar'}</button>`}${x.estado !== 'bloqueo' ? `<a class="btn ghost sm" href="#retiros/mensajes/${x.usuario}">Escribir</a>` : ''}</span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes reservas próximas.</p>'}</section>` : ''}
        </div><aside class="rt-side glass"><h3>${s.mio ? 'Bloquear fechas' : 'Disponibilidad'}</h3>${mesGrid(CALM.getFullYear(), CALM.getMonth(), marca, { mini: 1, sel })}
          <p class="rt-leg"><i class="busy"></i>Reservado <i class="pend"></i>Pendiente <i class="sel"></i>Tu selección</p>
          <p class="rt-pick" id="rt-pick">${A ? `Del <b>${e(fDia(A))}</b> al <b>${e(fDia(B || A))}</b>` : 'Toca el día de llegada y luego el de salida.'}</p>
          ${s.mio ? `<form id="rt-blk" class="eform">${campo('mensaje', 'Motivo (solo lo ves tú)', { opt: 1, max: 200 })}<p class="eerr" hidden></p><button class="btn ghost wide" type="submit">Bloquear estas fechas</button></form>`
          : !ME ? `<a class="btn guard wide" href="#retiros/entrar?sig=${encodeURIComponent('retiros/espacio/' + s.id)}">Inicia sesión para reservar</a>`
          : ME.rol !== 'organizador' ? '<p class="rt-small">Las reservas las hacen las cuentas de organizador.</p>'
          : `<form id="rt-resf" class="eform">${mios.length ? campo('retiro', 'Para el retiro', { sel: [['', 'Sin vincular']].concat(mios.map(r => [r.id, r.titulo])), opt: 1 }) : ''}${campo('mensaje', 'Mensaje al responsable', { area: 1, rows: 3, max: 1000, ph: 'Somos unas 60 personas, necesitamos capilla y comidas…' })}<p class="eerr" hidden></p><button class="btn guard wide" type="submit">Solicitar reserva</button></form><p class="rt-small">Las fechas quedan apartadas 7 días mientras el responsable confirma.</p>`}
          ${(s.misReservas || []).length && !s.mio ? `<h4>Tus solicitudes</h4><ul class="rt-rows">${s.misReservas.map(x => `<li><span>${e(rango(x.inicio, x.fin))} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado]}</em></span>${['pendiente', 'confirmada'].includes(x.estado) ? `<button class="lnk" data-res="${x.id}" data-a="cancelar">Cancelar</button>` : ''}</li>`).join('')}</ul>` : ''}
          ${ME && !s.mio ? `<a class="btn ghost wide" href="#retiros/mensajes/${s.propietario.id}">${I.chat}Preguntar al responsable</a>` : ''}
        </aside></div>`;
      el().querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { CALM = new Date(CALM.getFullYear(), CALM.getMonth() + +b.dataset.cal, 1); pinta(); });
      el().querySelectorAll('[data-dia]').forEach(b => b.onclick = () => {
        const k = b.dataset.dia; if (k < hoyS()) return;
        if (!A || B || k < A) { A = k; B = null; } else { B = k; }
        if (A && B && s.ocupado.some(o => o.inicio <= B && A <= o.fin && !s.mio)) { toast('En medio hay fechas ya reservadas. Elige otras.'); A = k; B = null; }
        pinta();
      });
      el().querySelectorAll('[data-foto]').forEach(b => b.onclick = () => { const v = document.createElement('dialog'); v.className = 'rt-lb'; v.innerHTML = `<img src="${fotoUrl(b.dataset.foto)}" alt=""><button type="button" class="btn ghost sm">Cerrar</button>`; document.body.appendChild(v); v.showModal(); v.onclick = () => { v.close(); v.remove(); }; });
      el().querySelectorAll('[data-res]').forEach(b => b.onclick = async () => {
        const a = b.dataset.a; let m = '';
        if (a !== 'confirmar') { m = prompt(a === 'rechazar' ? 'Motivo (se enviará por mensaje):' : '¿Seguro? Escribe un motivo si quieres (opcional):', ''); if (m === null) return; }
        try { await api('POST', `reservas/${b.dataset.res}/${a}`, { mensaje: m }); toast(a === 'confirmar' ? 'Reserva confirmada.' : 'Hecho.'); } catch (x) { toast(e(x.message)); }
        vEspacio(id);
      });
      const fr = document.getElementById('rt-resf');
      if (fr) form(fr, async dd => { if (!A) throw new Error('Elige en el calendario el día de llegada y el de salida.'); await api('POST', `espacios/${s.id}/reservar`, { inicio: A, fin: B || A, retiro: dd.retiro ? +dd.retiro : null, mensaje: dd.mensaje }); toast('<b>Solicitud enviada.</b> Te avisamos por mensaje cuando la confirme.'); A = B = null; vEspacio(id); });
      const fb = document.getElementById('rt-blk');
      if (fb) form(fb, async dd => { if (!A) throw new Error('Elige las fechas en el calendario.'); await api('POST', `espacios/${s.id}/bloquear`, { inicio: A, fin: B || A, mensaje: dd.mensaje }); toast('Fechas bloqueadas.'); A = B = null; vEspacio(id); });
    };
    pinta();
  }

  async function vFormEspacio(id) {
    const g = RID;
    if (!ME) return loginPara(); if (ME.rol !== 'espacio') { if (g !== RID) return; el().innerHTML = vacio('Para publicar un espacio necesitas una cuenta de espacio.'); return; }
    const s = id ? await api('GET', 'espacios/' + id) : { capacidad: 50, fotos: [] };
    if (id && !s.mio) { if (g !== RID) return; el().innerHTML = vacio('Este espacio no es tuyo.'); return; }
    if (g !== RID) return; el().innerHTML = `${volver(id ? 'retiros/espacio/' + id : 'retiros/panel', id ? 'Volver al espacio' : 'Mi panel')}<h1 class="rt-h1">${id ? 'Editar espacio' : 'Publicar espacio'}</h1>
      ${!ME.verificado ? '<p class="rt-alert">Tu cuenta está pendiente de verificación. Puedes prepararlo todo, pero no se mostrará hasta que la aprobemos.</p>' : ''}
      <form id="rt-fe" class="eform rt-form glass">
        ${campo('nombre', 'Nombre del espacio', { req: 1, max: 120, v: s.nombre, ph: 'Casa de Espiritualidad San José' })}
        <div class="rt-two">${campo('ciudad', 'Ciudad', { req: 1, max: 80, v: s.ciudad, half: 1 })}${campo('direccion', 'Dirección', { max: 200, v: s.direccion, half: 1, opt: 1 })}</div>
        <div class="rt-two">${campo('capacidad', 'Capacidad (personas)', { type: 'number', req: 1, min: 1, maxv: 5000, v: s.capacidad, half: 1 })}${campo('precio', 'Precio', { max: 160, v: s.precio, half: 1, ph: '30 €/persona y noche, pensión completa' })}</div>
        ${campo('servicios', 'Servicios (separados por comas)', { max: 600, v: s.servicios, opt: 1, ph: 'Capilla, comedor, habitaciones dobles, wifi, jardín, aparcamiento' })}
        ${campo('descripcion', 'Descripción', { area: 1, rows: 6, max: 4000, v: s.descripcion, opt: 1, ph: 'Cómo es la casa, normas, cómo llegar…' })}
        ${id ? `<label class="echk"><input type="checkbox" name="activo" ${s.activo ? 'checked' : ''}><span>Visible en el listado de espacios</span></label>` : ''}
        <p class="eerr" hidden></p><div class="cacts"><button class="btn guard" type="submit">${id ? 'Guardar' : 'Crear y añadir fotos'}</button></div></form>
      ${id ? `<section class="rt-box glass"><h3>Fotos (${s.fotos.length}/12)</h3><div class="rt-fotos">${s.fotos.map(f => `<div class="ft"><img src="${fotoUrl(f)}" alt=""><button type="button" class="ib" data-del="${f}" aria-label="Borrar foto">×</button></div>`).join('')}
        ${s.fotos.length < 12 ? `<label class="ft add">${I.mas}<span>Añadir fotos</span><input type="file" accept="image/*" multiple id="rt-up" hidden></label>` : ''}</div><p class="rt-small" id="rt-upst">La primera foto es la portada. Se reducen automáticamente antes de subirse.</p></section>` : ''}`;
    form(document.getElementById('rt-fe'), async d => {
      d.capacidad = +d.capacidad; if (id) { d.activo = !!d.activo; await api('PUT', 'espacios/' + id, d); toast('Guardado.'); go('retiros/espacio/' + id); }
      else { const x = await api('POST', 'espacios', d); toast('Espacio creado. Añade fotos.'); go('retiros/espacio-editar/' + x.id); }
    });
    el().querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('¿Borrar esta foto?')) return; await api('DELETE', `espacios/${id}/fotos/${b.dataset.del}`); vFormEspacio(id); });
    const up = document.getElementById('rt-up');
    if (up) up.onchange = async () => {
      const st = document.getElementById('rt-upst'); const fs = [...up.files].slice(0, 12 - s.fotos.length); let n = 0;
      for (const f of fs) { st.textContent = `Subiendo ${++n} de ${fs.length}…`; try { await api('POST', `espacios/${id}/fotos`, undefined, await reduce(f)); } catch (x) { toast(e(f.name + ': ' + x.message)); } }
      vFormEspacio(id);
    };
  }
  async function reduce(file) {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('No puedo leer esa imagen.')); i.src = URL.createObjectURL(file); });
    let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 1600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
    for (const q of [0.82, 0.7, 0.55]) {
      let b = await new Promise(r => cv.toBlob(r, 'image/webp', q));
      if (!b || b.type !== 'image/webp') b = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
      if (b && b.size < 1_400_000) return b;
    }
    throw new Error('La foto es demasiado grande.');
  }

  async function vMensajes(otro) {
    const g = RID;
    if (!ME) return loginPara();
    clearInterval(POLL);
    const L = await api('GET', 'mensajes');
    const lista = `<div class="rt-convs glass">${L.length ? L.map(c => `<a class="rt-conv${String(c.otro) === String(otro) ? ' on' : ''}" href="#retiros/mensajes/${c.otro}"><span class="av">${e(ini(c.nombre))}</span><span class="tx"><b>${e(c.nombre)} <small>${e(ROL[c.rol] || '')}</small></b><small>${e((c.ultimo || '').slice(0, 80))}</small></span>${c.nuevos ? `<i class="nb">${c.nuevos}</i>` : ''}</a>`).join('') : '<p class="rt-small pad">Aún no tienes conversaciones. Escribe a un sacerdote, a un organizador o al responsable de un espacio desde su ficha.</p>'}</div>`;
    if (!otro) { if (g !== RID) return; el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Mensajes</p><h1 class="rh1">Tus <em>conversaciones</em></h1><p class="rlead">Sin compartir teléfonos ni emails.</p></div><div class="rt-chat">${lista}</div>`; yo(true); return; }
    const pinta = async (scroll) => {
      const t = await api('GET', 'mensajes/' + otro);
      const box = document.getElementById('rt-msgs'); if (!box) return;
      const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
      box.innerHTML = t.mensajes.length ? t.mensajes.map((m, i) => { const d = new Date(m.creado), p = t.mensajes[i - 1], nd = !p || new Date(p.creado).toDateString() !== d.toDateString(); return `${nd ? `<p class="dsep">${DS[d.getDay()]} ${d.getDate()} ${MESC[d.getMonth()]}</p>` : ''}<div class="msg${m.autor === ME.id ? ' me' : ''}"><p>${nl(m.texto)}</p><small>${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</small></div>`; }).join('') : `<p class="rt-small pad">Escribe el primer mensaje a ${e(t.otro.nombre)}.</p>`;
      if (scroll || abajo) box.scrollTop = box.scrollHeight;
      const h = document.getElementById('rt-th'); if (h) h.innerHTML = `<a class="ib mob" href="#retiros/mensajes" aria-label="Volver a mensajes">${I.flecha}</a><span class="av">${e(ini(t.otro.nombre))}</span><b>${e(t.otro.nombre)}</b><small>${e(ROL[t.otro.rol] || '')}</small>${t.otro.rol === 'cura' ? `<a href="#retiros/cura/${t.otro.id}">Ver agenda</a>` : ''}`;
    };
    if (g !== RID) return; el().innerHTML = `<div class="rt-chat two">${lista.replace('rt-convs glass', 'rt-convs glass side')}<div class="rt-thread glass"><div class="rt-th" id="rt-th">${volver('retiros/mensajes', 'Mensajes')}</div><div class="rt-msgs" id="rt-msgs"></div>
      <form id="rt-send" class="rt-send"><label class="sr" for="rt-txt">Mensaje</label><textarea id="rt-txt" name="texto" rows="1" maxlength="2000" placeholder="Escribe un mensaje…" required></textarea><button class="btn guard" type="submit" aria-label="Enviar">Enviar</button></form>
      <p class="rt-small pad">No compartas datos personales si no quieres: la conversación es privada entre vosotros.</p></div></div>`;
    await pinta(true); yo(true);
    const ta = document.getElementById('rt-txt');
    ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !matchMedia('(pointer:coarse)').matches) { ev.preventDefault(); ta.form.requestSubmit(); } });
    form(document.getElementById('rt-send'), async d => { await api('POST', 'mensajes', { para: +otro, texto: d.texto }); ta.value = ''; await pinta(true); });
    POLL = setInterval(() => { if (!document.getElementById('rt-msgs') || document.hidden) return; pinta(false).catch(() => {}); }, 12000);
  }

  async function vPanel() {
    const g = RID;
    if (!ME) return loginPara('retiros/panel');
    const P = await api('GET', 'panel'), ics = location.origin + '/api/r/ics/u/' + ME.ics + '.ics';
    const sec = (t, h, id) => `<section class="rt-box glass"${id ? ` id="${id}"` : ''}><h3>${t}</h3>${h}</section>`;
    const lst = (L, f, v) => L && L.length ? `<div class="rt-list">${L.map(f).join('')}</div>` : `<p class="rt-small">${v}</p>`;
    let h = '';
    if (!ME.verificado) h += `<p class="rt-alert">Tu cuenta de ${ROL[ME.rol].toLowerCase()} está pendiente de verificación. La revisamos en uno o dos días; mientras tanto no apareces en los listados.</p>`;
    if (ME.rol === 'cura') {
      h += sec('Invitaciones pendientes', (P.invitaciones || []).length ? `<ul class="rt-rows">${P.invitaciones.map(i => `<li><span><a href="#retiros/r/${i.retiro}"><b>${e(i.titulo)}</b></a><br><small>${e(rango(i.inicio, i.fin))} · ${e(i.ciudad)} · de ${e(i.organizador)}</small></span><span><button class="btn guard sm" data-pet="${i.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${i.id}" data-ac="0">No puedo</button><a class="btn ghost sm" href="#retiros/mensajes/${i.org}">Hablar</a></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes invitaciones pendientes.</p>');
      h += sec('Retiros que acompañas', lst(P.confirmados, tarjetaRetiro, 'Todavía no tienes retiros confirmados.'));
      h += sec('Mi disponibilidad', `<p class="rt-small">Marca cuándo puedes acompañar retiros y cuándo no. Los organizadores ven tus huecos, pero nunca tu email ni tu teléfono. Los retiros que aceptas se bloquean solos.</p>
        <form id="rt-disp" class="eform"><div class="rt-two">${campo('inicio', 'Desde', { type: 'datetime-local', req: 1, half: 1 })}${campo('fin', 'Hasta', { type: 'datetime-local', req: 1, half: 1 })}</div>
        <div class="rt-two">${campo('tipo', 'Tipo', { sel: [['libre', 'Disponible para retiros'], ['ocupado', 'No disponible']], half: 1 })}${campo('nota', 'Nota', { opt: 1, max: 200, half: 1, ph: 'Solo fines de semana, zona Madrid…' })}</div><p class="eerr" hidden></p><button class="btn guard" type="submit">Añadir</button></form>
        ${(P.disponibilidad || []).length ? `<ul class="rt-rows">${P.disponibilidad.map(d => `<li><span><em class="tag${d.tipo === 'libre' ? ' ok' : ''}">${d.tipo === 'libre' ? 'Disponible' : 'No disponible'}</em> <b>${e(rango(d.inicio, d.fin))}</b>${d.nota ? ' · ' + e(d.nota) : ''}</span><button class="lnk" data-disp="${d.id}">Borrar</button></li>`).join('')}</ul>` : ''}`, 'disp');
    }
    if (ME.rol === 'organizador') {
      h += sec('Mis retiros', `<a class="btn guard sm" href="#retiros/nuevo">${I.mas}Crear retiro</a>` + lst(P.retiros, tarjetaRetiro, 'Todavía no has publicado retiros.'));
      if ((P.ofrecimientos || []).length) h += sec('Sacerdotes que se ofrecen', `<ul class="rt-rows">${P.ofrecimientos.map(o => `<li><span><b>${e(o.nombre)}</b> para <a href="#retiros/r/${o.retiro}">${e(o.titulo)}</a></span><span><button class="btn guard sm" data-pet="${o.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${o.id}" data-ac="0">No, gracias</button></span></li>`).join('')}</ul>`);
      const est = { pendiente: 'Pendiente', confirmada: 'Confirmada', rechazada: 'Rechazada', cancelada: 'Cancelada' };
      h += sec('Reservas de espacios', (P.reservas || []).length ? `<ul class="rt-rows">${P.reservas.map(x => `<li><span><a href="#retiros/espacio/${x.espacio}"><b>${e(x.nombre)}</b></a> · ${e(rango(x.inicio, x.fin))} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado] || x.estado}</em></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes reservas. <a href="#retiros/espacios">Busca un espacio</a>.</p>');
    }
    if (ME.rol === 'espacio') {
      h += sec('Mis espacios', `<a class="btn guard sm" href="#retiros/espacio-nuevo">${I.mas}Publicar espacio</a><div class="rt-grid e">${(P.espacios || []).map(tarjetaEspacio).join('')}</div>`);
      const pend = (P.reservasEspacios || []).filter(x => x.estado === 'pendiente');
      h += sec(`Solicitudes de reserva${pend.length ? ` (${pend.length})` : ''}`, pend.length ? `<ul class="rt-rows">${pend.map(x => `<li><span><b>${e(x.nombre)}</b> · ${e(rango(x.inicio, x.fin))} · ${e(x.quien)}${x.mensaje ? `<br><small>${e(x.mensaje)}</small>` : ''}</span><span><a class="btn ghost sm" href="#retiros/espacio/${x.espacio}">Ver</a></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes solicitudes pendientes.</p>');
    }
    h += sec('Retiros en los que estoy inscrito', lst(P.inscripciones, r => tarjetaRetiro(r).replace('</h3>', `</h3><p class="rt-small">Plaza de ${e(r.asistente)}</p>`), 'No estás inscrito en ningún retiro. <a href="#retiros">Busca uno</a>.'));
    h += sec('Mi calendario', `<p class="rt-small">Suscríbete una vez y tus retiros, inscripciones y reservas aparecerán solos en el calendario de tu móvil, y se actualizarán si algo cambia.</p>
      <div class="rt-acts"><a class="btn guard sm" href="${ics.replace(/^https?:/, 'webcal:')}">${I.cal}Suscribirme (iPhone, Outlook)</a><a class="btn ghost sm" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(ics.replace(/^https?:/, 'webcal:'))}" target="_blank" rel="noopener">Google Calendar</a><button type="button" class="btn ghost sm" id="rt-cpics">Copiar enlace</button></div>
      <p class="rt-small">Este enlace es personal: no lo compartas.</p>`);
    h += sec('Mi perfil', `<form id="rt-perf" class="eform">${campo('nombre', 'Nombre', { req: 1, max: 80, v: ME.nombre, ac: 'name' })}<div class="rt-two">${campo('ciudad', 'Ciudad', { max: 80, v: ME.ciudad, half: 1 })}${ME.rol === 'cura' ? campo('diocesis', 'Diócesis o comunidad', { max: 120, v: ME.diocesis, half: 1 }) : ''}</div>
      ${ME.rol === 'cura' || ME.rol === 'organizador' || ME.rol === 'espacio' ? campo('bio', ME.rol === 'cura' ? 'Presentación (qué tipo de retiros acompañas, idiomas…)' : 'Presentación', { area: 1, rows: 3, max: 1500, v: ME.bio, opt: 1 }) : ''}
      <details><summary>Cambiar contraseña</summary>${campo('actual', 'Contraseña actual', { type: 'password', ac: 'current-password' })}${campo('pass', 'Nueva contraseña', { type: 'password', ac: 'new-password', ph: 'Mínimo 8 caracteres' })}</details>
      <p class="eerr" hidden></p><div class="cacts"><button class="btn guard sm" type="submit">Guardar</button><button class="btn ghost sm" type="button" id="rt-salir">Cerrar sesión</button></div></form>
      <details class="rt-danger"><summary>Borrar mi cuenta</summary><form id="rt-borrar" class="eform"><p class="rt-small">Se borran tus inscripciones y tu perfil. Si organizas retiros, se cancelarán. No se puede deshacer.</p>${campo('pass', 'Tu contraseña', { type: 'password', req: 1, sfx: 'b', ac: 'current-password' })}<p class="eerr" hidden></p><button class="btn ghost sm" type="submit">Borrar definitivamente</button></form></details>`);
    if (g !== RID) return; el().innerHTML = `<div class="rt-prof top"><span class="av lg">${e(ini(ME.nombre))}</span><div><p class="eyebrow">${e(ROL[ME.rol])}${ME.verificado ? '' : ' · pendiente de verificar'}</p><h1 class="rt-h1">Hola, ${e(ME.nombre.split(' ')[0])}</h1><p class="rt-pub">${e(ME.email)}</p></div></div>${h}`;
    el().querySelectorAll('[data-pet]').forEach(b => b.onclick = async () => { try { await api('POST', `peticiones/${b.dataset.pet}/responder`, { acepta: b.dataset.ac === '1' }); toast(b.dataset.ac === '1' ? '<b>Confirmado.</b> Ya está en tu calendario.' : 'Respuesta enviada.'); } catch (x) { toast(e(x.message)); } vPanel(); });
    el().querySelectorAll('[data-disp]').forEach(b => b.onclick = async () => { await api('DELETE', 'disponibilidad/' + b.dataset.disp); vPanel(); });
    const fd = document.getElementById('rt-disp'); if (fd) form(fd, async d => { await api('POST', 'disponibilidad', d); toast('Añadido a tu agenda.'); vPanel(); });
    form(document.getElementById('rt-perf'), async d => { await api('PUT', 'auth/perfil', d); await yo(true); toast('Perfil guardado.'); vPanel(); });
    form(document.getElementById('rt-borrar'), async d => { await api('POST', 'auth/borrar', d); ME = null; MEP = null; badge(0); toast('Cuenta borrada.'); go('retiros'); });
    document.getElementById('rt-salir').onclick = async () => { await api('POST', 'auth/salir', {}); ME = null; MEP = null; badge(0); toast('Has cerrado sesión.'); go('retiros'); };
    document.getElementById('rt-cpics').onclick = async () => { try { await navigator.clipboard.writeText(ics); toast('Enlace copiado.'); } catch (x) { prompt('Copia este enlace:', ics); } };
    if (location.hash.includes('#disp')) setTimeout(() => { const d = document.getElementById('disp'); if (d) d.scrollIntoView(); }, 50);
  }

  function vEntrar(qs) {
    const g = RID;
    const p = new URLSearchParams(qs), sig = p.get('sig') || 'retiros', alta = p.get('alta');
    let modo = alta ? 'alta' : 'login', rol = ROLX[alta] ? alta : 'asistente';
    const maxNac = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 14); return ymd(d); })();
    const pinta = () => {
      if (g !== RID) return; el().innerHTML = `<div class="rt-auth glass"><div class="rt-seg" role="tablist"><button type="button" role="tab" aria-selected="${modo === 'login'}" data-m="login">Iniciar sesión</button><button type="button" role="tab" aria-selected="${modo === 'alta'}" data-m="alta">Crear cuenta</button></div>
      ${modo === 'login' ? `<h1 class="rt-h1">Bienvenido de nuevo</h1><form id="rt-log" class="eform">${campo('email', 'Email', { type: 'email', req: 1, max: 160, ac: 'email' })}${campo('pass', 'Contraseña', { type: 'password', req: 1, ac: 'current-password' })}<p class="eerr" hidden></p><button class="btn guard wide" type="submit">Entrar</button></form>
        <p class="rt-small">¿Has olvidado la contraseña? Escríbenos a <a href="mailto:juanarenduelesb@gmail.com?subject=Hoy%20hay%20misa%3A%20contrase%C3%B1a">juanarenduelesb@gmail.com</a> desde el email de tu cuenta y te damos una nueva.</p>`
      : `<h1 class="rt-h1">Crea tu cuenta</h1><div class="rt-roles">${Object.entries(ROLX).map(([k, [t, d]]) => `<button type="button" class="rt-role${k === rol ? ' on' : ''}" data-rol="${k}" aria-pressed="${k === rol}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        <form id="rt-alta" class="eform">${campo('nombre', rol === 'espacio' ? 'Nombre del responsable o de la entidad' : rol === 'cura' ? 'Nombre (como quieres que aparezca, p. ej. «P. Juan García»)' : 'Nombre y apellidos', { req: 1, max: 80, ac: 'name' })}
          ${campo('email', 'Email (no se muestra a nadie)', { type: 'email', req: 1, max: 160, ac: 'email' })}${campo('pass', 'Contraseña', { type: 'password', req: 1, ac: 'new-password', ph: 'Mínimo 8 caracteres' })}
          <div class="rt-two">${campo('nacimiento', 'Fecha de nacimiento', { type: 'date', req: 1, maxv: maxNac, half: 1, help: rol === 'asistente' ? 'Desde 14 años. A los menores de 14 los inscribe su padre, madre o tutor.' : 'Solo mayores de edad.' })}${campo('ciudad', 'Ciudad', { max: 80, half: 1 })}</div>
          ${rol === 'cura' ? campo('diocesis', 'Diócesis o comunidad', { max: 120, req: 1 }) + campo('bio', 'Presentación', { area: 1, rows: 3, max: 1500, opt: 1, ph: 'Qué tipo de retiros acompañas, zona, idiomas…' }) : ''}
          ${rol === 'cura' || rol === 'espacio' ? '<p class="rt-small">Revisaremos tu cuenta antes de que aparezca en la web, para que nadie se haga pasar por otro.</p>' : ''}
          <label class="echk decl"><input type="checkbox" name="acepto" required><span>He leído y acepto las <a href="legal.html#terminos" target="_blank" rel="noopener">condiciones</a> y la <a href="legal.html#privacidad" target="_blank" rel="noopener">política de privacidad</a>. Si tengo entre 14 y 17 años, mis padres o tutores conocen y aceptan que use la web.</span></label>
          <p class="eerr" hidden></p><button class="btn guard wide" type="submit">Crear cuenta</button></form>`}</div>`;
      el().querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modo = b.dataset.m; pinta(); });
      el().querySelectorAll('[data-rol]').forEach(b => b.onclick = () => { rol = b.dataset.rol; pinta(); });
      const fin = async () => { await yo(true); toast(`<b>¡Hola, ${e(ME.nombre.split(' ')[0])}!</b>`); go(sig.startsWith('retiros') ? sig : 'retiros'); };
      const fl = document.getElementById('rt-log'); if (fl) form(fl, async d => { await api('POST', 'auth/login', d); await fin(); });
      const fa = document.getElementById('rt-alta'); if (fa) form(fa, async d => { d.rol = rol; d.acepto = !!d.acepto; await api('POST', 'auth/registro', d); await fin(); });
    };
    pinta();
  }

  // ---------- enrutado ----------
  async function route(sub) {
    SUB = sub || ''; clearInterval(POLL); const g = ++RID;
    const [path, qs = ''] = SUB.split('?'), seg = path.split('#')[0].split('/').filter(Boolean);
    if ((seg[0] || '') + '/' + (seg[1] || '') !== PREV) CALM = null; PREV = (seg[0] || '') + '/' + (seg[1] || '');
    const tab = { '': 'retiros', r: 'retiros', nuevo: 'retiros', editar: 'retiros', calendario: 'calendario', curas: 'curas', cura: 'curas', espacios: 'espacios', espacio: 'espacios', 'espacio-nuevo': 'espacios', 'espacio-editar': 'espacios', mensajes: 'mensajes', panel: 'panel', entrar: 'panel' }[seg[0] || ''] || 'retiros';
    document.querySelectorAll('#subnav-ret a').forEach(a => { const on = a.dataset.t === tab; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (typeof moveInd === 'function') requestAnimationFrame(moveInd);
    if (!el()) return;
    if (g !== RID) return; el().innerHTML = '<div class="rt-load" role="status">Cargando…</div>';
    try {
      await yo();
      const [a, b] = seg;
      if (!a) await vInicio();
      else if (a === 'r' && b) await vRetiro(+b);
      else if (a === 'nuevo') await vFormRetiro();
      else if (a === 'editar' && b) await vFormRetiro(+b);
      else if (a === 'calendario') await vCalendario();
      else if (a === 'curas') await vCuras();
      else if (a === 'cura' && b) await vCura(+b);
      else if (a === 'espacios') await vEspacios();
      else if (a === 'espacio' && b) await vEspacio(+b);
      else if (a === 'espacio-nuevo') await vFormEspacio();
      else if (a === 'espacio-editar' && b) await vFormEspacio(+b);
      else if (a === 'mensajes') await vMensajes(b);
      else if (a === 'panel') await vPanel();
      else if (a === 'entrar') { if (ME) go('retiros/panel'); else vEntrar(qs); }
      else await vInicio();
      document.title = (document.querySelector('#rt h1') ? document.querySelector('#rt h1').textContent + ' · ' : '') + 'Retiros · Hoy hay misa';
    } catch (x) {
      if (x.st === 401) return loginPara();
      if (g !== RID) return; el().innerHTML = vacio(e(x.message || 'No he podido cargar esta página.'), '<a class="btn ghost sm" href="#retiros">Volver a retiros</a>');
    }
  }
  setInterval(() => { if (ME && !document.hidden) yo(true); }, 60000);
  return { route };
})();
