// Retiros: retiros, calendario, sacerdotes, espacios, mensajes y áreas privadas.
// Todo se guarda en el servidor: la misma cuenta ve lo mismo en el móvil y en el ordenador.
// Usa utilidades de app.js (toast, esc, moveInd) que se exponen en window.
const RT = (function () {
  'use strict';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESC = MES.map(m => m.slice(0, 3));
  const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const ROL = { asistente: 'Asistente', organizador: 'Organizador', cura: 'Sacerdote', espacio: 'Espacio' };
  const ROLX = {
    asistente: ['Voy a retiros', 'Apúntate a retiros, y a los de tus hijos menores. Desde 14 años.'],
    organizador: ['Organizo retiros', 'Publica retiros, lleva las inscripciones, invita a un sacerdote y reserva una casa.'],
    cura: ['Soy sacerdote', 'Publica tu disponibilidad y recibe invitaciones. Tu email y tu teléfono nunca se muestran.'],
    espacio: ['Tengo un espacio', 'Publica tu casa o centro con fotos, precios y calendario de reservas.'],
  };
  let PREV = '', RID = 0, ME = null, MEP = null, SUB = '', CALM = null, POLL = null, CACHE = {}, SEL = null;
  const el = () => document.getElementById('rt');
  const e = s => (typeof window.esc === 'function' ? window.esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const nl = s => e(s).replace(/\n/g, '<br>');
  const T = (h, ms) => (typeof window.toast === 'function' ? window.toast(h, ms) : alert(h.replace(/<[^>]+>/g, '')));
  const go = h => { if (location.hash === '#' + h) route(h.replace(/^retiros\/?/, '')); else location.hash = h; };
  const has = p => !!ME && (p === 'asistente' || (ME.roles || []).includes(p));
  const pend = p => !!ME && (ME.solicita || []).includes(p);
  const invDe = id => { try { return sessionStorage.getItem('rt-inv-' + id) || ''; } catch { return ''; } };
  const guardaInv = (id, t) => { try { sessionStorage.setItem('rt-inv-' + id, t); } catch {} };
  const GEST = n => n === 'dueno' || n === 'coordinador';
  const fmtE = n => (n == null || n === '') ? '' : new Intl.NumberFormat('es-ES').format(n) + ' €';

  // ---------- API ----------
  async function api(m, p, b, raw) {
    const o = { method: m, headers: {}, credentials: 'same-origin' };
    if (PREVIA) o.headers['x-vista-previa'] = PREVIA;
    if (raw) { o.body = raw; o.headers['content-type'] = raw.type; } else if (b !== undefined) { o.body = JSON.stringify(b); o.headers['content-type'] = 'application/json'; }
    let r;
    try { r = await fetch('/api/r/' + p, o); } catch (x) { throw new Error('Sin conexión. Revisa tu internet y vuelve a intentarlo.'); }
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
  const loginPara = sig => go('retiros/entrar?sig=' + encodeURIComponent(sig || ('retiros/' + SUB)));
  const errBox = (f, m) => { const x = f.querySelector('.eerr'); if (x) { x.textContent = m; x.hidden = false; x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else T(e(m)); };
  function form(f, fn) {
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); const bt = f.querySelector('[type=submit]'), x = f.querySelector('.eerr'); if (x) x.hidden = true;
      const t = bt && bt.textContent; if (bt) { bt.disabled = true; bt.textContent = 'Un momento…'; }
      const d = {}; new FormData(f).forEach((v, k) => { d[k] = v; }); f.querySelectorAll('input[type=checkbox][name]').forEach(c => { d[c.name] = c.checked; });
      try { await fn(d); } catch (er) { if (er.st === 401) { loginPara(); return; } errBox(f, er.message); }
      finally { if (bt && document.body.contains(bt)) { bt.disabled = false; bt.textContent = t; } }
    });
  }
  const act = async (fn, ok) => { try { await fn(); if (ok) T(ok); return true; } catch (x) { if (x.st === 401) loginPara(); else T(e(x.message)); return false; } };

  // ---------- fechas ----------
  const pd = s => { const [d, h = '00:00'] = s.split('T'); const [Y, M, D] = d.split('-').map(Number); const [hh, mm] = h.split(':').map(Number); return new Date(Y, M - 1, D, hh, mm); };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoyS = () => ymd(new Date());
  const ahoraS = () => { const d = new Date(); return ymd(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const hora = s => s.slice(11, 16);
  const fDia = s => { const d = pd(s); return `${DS[d.getDay()]} ${d.getDate()} ${MESC[d.getMonth()]}`; };
  const fLarga = s => { const d = pd(s); return `${d.getDate()} de ${MES[d.getMonth()]}`; };
  function rango(a, b) {
    if (a.slice(0, 10) === b.slice(0, 10)) return `${fDia(a)}${a.length > 10 ? ' · ' + hora(a) + '–' + hora(b) : ''}`;
    const h = s => s.length > 10 && hora(s) !== '00:00' && hora(s) !== '23:59' ? ' ' + hora(s) : '';
    return `${fDia(a)}${h(a)} → ${fDia(b)}${h(b)}`;
  }
  const noches = (a, b) => Math.max(0, Math.round((pd(b) - pd(a)) / 864e5));
  const diaNum = s => pd(s).getDate(), mesC = s => MESC[pd(s).getMonth()];
  const quedan = r => { const d = Math.round((pd(r.inicio.slice(0, 10)) - pd(hoyS())) / 864e5); return d < 0 ? 'En curso' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d < 15 ? `Dentro de ${d} días` : d < 60 ? `Dentro de ${Math.round(d / 7)} semanas` : `En ${MES[pd(r.inicio).getMonth()]}`; };
  const edadDe = (nac, en) => { if (!nac) return null; const [y, m, d] = nac.split('-').map(Number), [Y, M, D] = (en || hoyS()).slice(0, 10).split('-').map(Number); return Y - y - ((M < m || (M === m && D < d)) ? 1 : 0); };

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
    reloj: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    cama: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-8M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="11.5" r="1.6"/></svg>',
    bolsa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    euro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6.5A6.5 6.5 0 1 0 17 17.5M5 10.5h8M5 13.5h8"/></svg>',
    escudo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg>',
    bandera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>',
    estrella: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>',
    llave: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/></svg>',
    carta: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/></svg>',
    candado: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  };
  const volver = (h, t) => `<a class="rt-back" href="#${h}">${I.flecha}${e(t)}</a>`;
  const vacio = (t, cta) => `<div class="rt-empty glass"><p>${t}</p>${cta || ''}</div>`;
  const demoTag = x => x && x.demo ? '<em class="tag demo" title="Contenido de ejemplo para ver cómo funciona">Ejemplo</em>' : '';
  function plazasBar(r) {
    const p = r.plazas ? Math.min(100, Math.round(r.inscritos / r.plazas * 100)) : 0;
    const txtL = r.libres === 0 ? 'Completo' : r.libres + (r.libres === 1 ? ' plaza libre' : ' plazas libres');
    return `<div class="rt-plazas${r.libres === 0 ? ' full' : r.libres <= Math.max(3, r.plazas * .1) ? ' few' : ''}"><div class="bar"><i style="width:${p}%"></i></div><span><b>${txtL}</b> de ${r.plazas}${r.enEspera ? ` · ${r.enEspera} en lista de espera` : ''}</span></div>`;
  }
  function tarjetaRetiro(r, extra, href) {
    return `<a class="rt-card glass${r.estado === 'cancelado' ? ' off' : ''}" href="#${href || 'retiros/r/' + r.id}">
      <div class="rt-date"><b>${diaNum(r.inicio)}</b><span>${mesC(r.inicio)}</span></div>
      <div class="rt-body"><p class="rt-when">${r.estado === 'cancelado' ? 'Cancelado' : e(quedan(r))} · ${e(rango(r.inicio, r.fin))} ${demoTag(r)}</p><h3>${e(r.titulo)}</h3>${extra || ''}
        <p class="rt-meta"><span>${I.pin}${e(r.espacio ? r.espacio.nombre + ', ' + r.ciudad : [r.lugar, r.ciudad].filter(Boolean).join(', '))}</span>
        <span class="${r.cura ? '' : 'warn'}">${I.cura}${r.cura ? e(r.cura.nombre) : 'Busca sacerdote'}</span>${r.publico ? `<span>${I.gente}${e(r.publico)}</span>` : ''}${r.precio ? `<span>${I.euro}${e(r.precio)}</span>` : ''}</p>
        ${plazasBar(r)}</div></a>`;
  }
  const fotoUrl = id => '/api/r/foto/' + id;
  let FID = 0;
  function campo(n, l, o = {}) {
    const id = 'f' + (++FID) + '-' + n;
    const req = o.req ? ' required' : '', v = o.v != null && o.v !== '' ? ` value="${e(o.v)}"` : '';
    const sinMax = ['number', 'date', 'datetime-local', 'time'].includes(o.type);
    let inp;
    if (o.area) inp = `<textarea id="${id}" name="${n}" rows="${o.rows || 3}" maxlength="${o.max || 2000}"${req} placeholder="${e(o.ph || '')}">${e(o.v || '')}</textarea>`;
    else if (o.sel) inp = `<select id="${id}" name="${n}"${req}>${o.sel.map(([k, t]) => `<option value="${e(k)}"${String(o.v ?? '') === String(k) ? ' selected' : ''}>${e(t)}</option>`).join('')}</select>`;
    else inp = `<input id="${id}" name="${n}" type="${o.type || 'text'}"${v}${req}${o.min != null ? ` min="${o.min}"` : ''}${o.maxv != null ? ` max="${o.maxv}"` : ''}${sinMax ? '' : ` maxlength="${o.max || 200}"`} placeholder="${e(o.ph || '')}"${o.ac ? ` autocomplete="${o.ac}"` : ''}${o.im ? ` inputmode="${o.im}"` : ''}>`;
    return `<label class="efld${o.half ? ' half' : ''}" for="${id}"><span>${e(l)}${o.opt ? ' <i>(opcional)</i>' : ''}</span>${inp}${o.help ? `<small>${o.help}</small>` : ''}</label>`;
  }
  const chk = (n, html, o = {}) => `<label class="echk${o.cls ? ' ' + o.cls : ''}"><input type="checkbox" name="${n}"${o.req ? ' required' : ''}${o.v ? ' checked' : ''}><span>${html}</span></label>`;
  const gcal = r => 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=Europe/Madrid&text=' + encodeURIComponent('Retiro: ' + r.titulo) +
    '&dates=' + r.inicio.replace(/[-:]/g, '') + '00/' + r.fin.replace(/[-:]/g, '') + '00&location=' + encodeURIComponent([r.lugar, r.ciudad].filter(Boolean).join(', ')) +
    '&details=' + encodeURIComponent(location.origin + '/#retiros/r/' + r.id);
  const calBtns = r => `<div class="rt-calbtns"><a class="btn ghost sm" href="/api/r/ics/retiro/${r.id}.ics${r.inv ? '?inv=' + encodeURIComponent(r.inv) : ''}" download="retiro-${r.id}.ics">${I.cal}Añadir al calendario</a><a class="btn ghost sm" href="${gcal(r)}" target="_blank" rel="noopener">Google Calendar</a></div>`;
  const ini = n => String(n).replace(/^(P\.|Padre|D\.|Don|Dña\.|Fr\.|Mons\.|Hna\.)\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
  const pnom = n => String(n).replace(/^(P\.|Padre|D\.|Don|Dña\.|Fr\.|Mons\.|Hna\.)\s+/i, '').split(/\s+/)[0];
  const norm2 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const csv = (rows, nombre) => {
    const blob = new Blob(['﻿' + rows.map(x => x.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  // ---------- calendario mensual ----------
  function mesGrid(y, m, marcas, opts = {}) {
    const p = new Date(y, m, 1), off = (p.getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate(), hoy = hoyS();
    let h = `<div class="rt-cal${opts.mini ? ' mini' : ''}"><div class="rt-calh"><button type="button" class="ib" data-cal="-1" aria-label="Mes anterior">${I.flecha}</button><b>${MES[m]} ${y}</b><button type="button" class="ib" data-cal="1" aria-label="Mes siguiente">${I.sig}</button></div><div class="rt-calg">`;
    h += ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span class="dn" aria-hidden="true">${d}</span>`).join('');
    for (let i = 0; i < off; i++) h += '<span></span>';
    for (let d = 1; d <= dias; d++) {
      const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, mk = marcas(k) || {};
      h += `<button type="button" class="dd${k === hoy ? ' hoy' : ''}${k < hoy ? ' pas' : ''}${mk.cls ? ' ' + mk.cls : ''}${opts.sel && opts.sel(k) ? ' sel' : ''}" data-dia="${k}" aria-label="${d} de ${MES[m]}${mk.t ? ', ' + e(mk.t) : ''}"${mk.dis ? ' disabled' : ''}><span>${d}</span>${mk.n ? `<i>${mk.n > 1 ? mk.n : ''}</i>` : ''}</button>`;
    }
    return h + '</div></div>';
  }
  const bindCal = (cb, root) => (root || el()).querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { CALM = new Date(CALM.getFullYear(), CALM.getMonth() + +b.dataset.cal, 1); cb(); });

  // ---------- inicio ----------
  async function vInicio() {
    const g = RID;
    const [L, C, E] = await Promise.all([api('GET', 'retiros'), api('GET', 'curas').catch(() => []), api('GET', 'espacios').catch(() => [])]);
    CACHE.retiros = L;
    const cta = !ME ? `<a class="btn guard" href="#retiros/entrar?alta=1">Crear cuenta gratis</a><a class="btn ghost" href="#retiros/calendario">${I.cal}Ver calendario</a>`
      : [has('organizador') ? `<a class="btn guard" href="#retiros/nuevo">${I.mas}Crear retiro</a>` : '', has('cura') ? `<a class="btn ghost" href="#retiros/panel/cura">${I.cal}Mi disponibilidad</a>` : '',
        has('espacio') ? `<a class="btn ghost" href="#retiros/panel/espacio">${I.casa}Mis espacios</a>` : '', `<a class="btn ghost" href="#retiros/calendario">${I.cal}Calendario</a>`].join('');
    if (g !== RID) return;
    el().innerHTML = `<div class="rhero"><p class="eyebrow">Retiros y encuentros</p><h1 class="rh1">Encuentra tu próximo <em>retiro</em>.</h1>
      <p class="rlead">Retiros con plazas en tiempo real, sacerdotes que acompañan y casas donde celebrarlos. Inscríbete en un minuto y llévalo a tu calendario.</p>
      <div class="rt-ctas">${cta}</div></div>
      <div class="rt-filter glass"><label class="sr" for="rt-q">Buscar retiros</label><input id="rt-q" type="search" placeholder="Busca por ciudad, título o público (jóvenes, matrimonios…)" autocomplete="off">
        <select id="rt-qf" aria-label="Filtrar retiros"><option value="">Todos</option><option value="libres">Con plazas libres</option><option value="cura">Buscan sacerdote</option><option value="semana">Próximos 7 días</option></select></div>
      <div class="rt-sec"><h2>Próximos retiros</h2><span id="rt-n" class="rt-count"></span></div><div id="rt-list" class="rt-list"></div>
      ${C.length ? `<div class="rt-sec"><h2>Sacerdotes con huecos</h2><a href="#retiros/curas">Ver todos</a></div><div class="rt-grid">${C.slice(0, 4).map(tarjetaCura).join('')}</div>` : ''}
      ${E.length ? `<div class="rt-sec"><h2>Espacios para retiros</h2><a href="#retiros/espacios">Ver todos</a></div><div class="rt-grid e">${E.slice(0, 3).map(tarjetaEspacio).join('')}</div>` : ''}
      <div class="rt-how"><div><b>1</b><h3>Crea tu cuenta</h3><p>Una sola cuenta sirve en el móvil y en el ordenador. Puedes ser asistente, organizador, sacerdote o tener un espacio, o varias cosas a la vez.</p></div>
        <div><b>2</b><h3>Inscríbete u organiza</h3><p>Apúntate con tu ficha, o publica tu retiro, invita a un sacerdote y reserva la casa sin perderte en grupos de WhatsApp.</p></div>
        <div><b>3</b><h3>Todo en tu calendario</h3><p>Suscríbete a tu calendario personal y cada retiro, cambio o reserva aparecerá solo en tu móvil.</p></div></div>`;
    const pinta = () => {
      const t = norm2(document.getElementById('rt-q').value), f = document.getElementById('rt-qf').value, sem = ymd(new Date(Date.now() + 7 * 864e5));
      const F = L.filter(r => (!t || norm2([r.titulo, r.ciudad, r.lugar, r.publico, r.espacio && r.espacio.nombre, r.cura && r.cura.nombre].join(' ')).includes(t))
        && (f !== 'libres' || r.libres > 0) && (f !== 'cura' || !r.cura) && (f !== 'semana' || r.inicio.slice(0, 10) <= sem));
      document.getElementById('rt-n').textContent = F.length ? F.length + (F.length === 1 ? ' retiro' : ' retiros') : '';
      document.getElementById('rt-list').innerHTML = F.length ? F.map(r => tarjetaRetiro(r)).join('') : vacio(L.length ? 'No hay retiros que coincidan con tu búsqueda.' : 'Todavía no hay retiros publicados.', has('organizador') ? `<a class="btn guard sm" href="#retiros/nuevo">${I.mas}Publica el primero</a>` : !ME ? '<a class="btn ghost sm" href="#retiros/entrar?alta=organizador">¿Organizas retiros? Crea tu cuenta</a>' : '');
    };
    document.getElementById('rt-q').addEventListener('input', pinta); document.getElementById('rt-qf').onchange = pinta; pinta();
  }

  // ---------- ficha de retiro ----------
  async function vRetiro(id) {
    const g = RID;
    const iv = invDe(id), r = await api('GET', 'retiros/' + id + (iv ? '?inv=' + encodeURIComponent(iv) : ''));
    if (r.inv) guardaInv(id, r.inv);
    const cancel = r.estado === 'cancelado', mis = r.misInscripciones || [], acabado = r.fin <= ahoraS();
    const participa = mis.some(i => i.estado === 'inscrito') || !!r.miNivel;
    let ins = '';
    if (cancel) ins = '<p class="rt-alert">Este retiro se ha cancelado.</p>';
    else if (r.demo) ins = '<p class="rt-alert">Esto es un <b>ejemplo</b> para que veas cómo funciona. Los retiros reales admiten inscripción aquí mismo.</p>';
    else {
      if (mis.length) ins += `<div class="rt-ok">${I.ok}<div><b>Tus inscripciones</b><ul>${mis.map(i => `<li>${e(i.asistente)} ${i.estado === 'espera' ? '<em class="tag">En lista de espera</em>' : '<em class="tag ok">Plaza confirmada</em>'}${i.pagado ? ' <em class="tag ok">Pagado</em>' : ''} <button type="button" class="lnk" data-baja="${i.id}">Cancelar</button></li>`).join('')}</ul></div></div>`;
      if (!r.abierto) ins += `<p class="rt-alert">${r.limite && r.limite < hoyS() ? 'El plazo de inscripción terminó el ' + e(fLarga(r.limite)) + '.' : 'Las inscripciones están cerradas.'}</p>`;
      else if (!ME) ins += `<button type="button" class="btn guard wide" id="rt-ins">${r.libres > 0 ? 'Inscribirme' : 'Apuntarme a la lista de espera'}</button><p class="rt-small">Necesitas una cuenta para inscribirte. Tardas un minuto y sirve en todos tus dispositivos.</p>`;
      else if ((r.libres > 0 || r.espera) && !(mis.length && edadDe(ME.nacimiento) < 18)) ins += `<button type="button" class="btn ${mis.length ? 'ghost' : 'guard'} wide" id="rt-abre">${mis.length ? 'Inscribir a otra persona' : r.libres > 0 ? 'Inscribirme' : 'Apuntarme a la lista de espera'}</button>`;
      else ins += '<p class="rt-alert">No quedan plazas.</p>';
      if (r.abierto && r.limite) ins += `<p class="rt-small">${I.reloj} Inscripción hasta el ${e(fLarga(r.limite))}.</p>`;
    }
    let cura = r.cura ? `<a class="rt-person" href="#retiros/cura/${r.cura.id}">${I.cura}<span><b>${e(r.cura.nombre)}</b><small>Sacerdote confirmado</small></span></a>`
      : `<div class="rt-person warn">${I.cura}<span><b>Sin sacerdote todavía</b><small>El organizador está buscando quién acompañe el retiro.</small></span></div>`;
    if (!r.cura && has('cura') && !cancel && r.abierto && !r.demo) {
      const p = r.miPeticion;
      cura += p && p.estado === 'pendiente' ? `<p class="rt-small">${p.origen === 'cura' ? 'Te has ofrecido. El organizador te responderá por mensaje.' : 'El organizador te ha invitado: respóndele desde «Mi panel».'}</p>`
        : `<form id="rt-ofrecer" class="rt-stack">${campo('mensaje', 'Mensaje para el organizador', { area: 1, rows: 2, opt: 1, max: 1000 })}<button class="btn guard sm" type="submit">Ofrecerme para acompañar</button><p class="eerr" hidden></p></form>`;
    }
    if (r.cura && (r.soyOrganizador || r.soyCura) && !cancel) cura += `<button type="button" class="lnk" id="rt-quitar">${r.soyCura ? 'Ya no puedo acompañarlo' : 'Quitar sacerdote'}</button>`;
    const info = (ic, t, v) => v ? `<section class="rt-info"><h3 class="rt-h3">${ic}${t}</h3><div>${nl(v)}</div></section>` : '';
    const edad = r.edadMin != null || r.edadMax != null ? (r.edadMin != null && r.edadMax != null ? `De ${r.edadMin} a ${r.edadMax} años` : r.edadMin != null ? `Desde ${r.edadMin} años` : `Hasta ${r.edadMax} años`) : '';
    if (g !== RID) return;
    el().innerHTML = `${volver('retiros', 'Retiros')}<article class="rt-det">
      <div class="rt-dhead"><p class="rt-when">${cancel ? 'Cancelado' : acabado ? 'Terminado' : e(quedan(r))} ${demoTag(r)}${r.oculto ? ' <em class="tag">Privado · solo con invitación</em>' : ''}</p><h1 class="rt-h1">${e(r.titulo)}</h1>${r.publico || edad ? `<p class="rt-pub">${I.gente}${e([r.publico, edad].filter(Boolean).join(' · '))}</p>` : ''}</div>
      ${r.miNivel ? `<div class="rt-orgbar glass"><span>${r.soyOrganizador ? 'Eres el organizador.' : r.miNivel === 'coordinador' ? 'Eres del equipo (coordinación).' : 'Eres del equipo.'}</span>${GEST(r.miNivel) ? `<a class="btn guard sm" href="#retiros/gestion/${r.id}">Gestionar</a><a class="btn ghost sm" href="#retiros/editar/${r.id}">Editar</a>` : ''}<a class="btn ghost sm" href="#retiros/dia/${r.id}">Día del retiro</a></div>` : ''}
      ${participa && (r.grupo || (acabado && !r.soyOrganizador)) && !r.demo ? `<div class="rt-orgbar glass">${r.grupo ? `<a class="btn ghost sm" href="#retiros/grupo/${r.id}">${I.chat}Grupo del retiro</a>` : ''}${acabado && !r.soyOrganizador ? `<a class="btn ghost sm" href="#retiros/valorar/${r.id}">${I.estrella}Valorar el retiro</a>` : ''}</div>` : ''}
      <div class="rt-cols"><div class="rt-main">
        <div class="rt-facts"><div>${I.cal}<span><b>${e(rango(r.inicio, r.fin))}</b><small>Hora de España</small></span></div>
        <div>${I.pin}<span><b>${e(r.espacio ? r.espacio.nombre : r.lugar || r.ciudad)}</b><small>${e(r.ciudad)}${r.espacio ? ` · <a href="#retiros/espacio/${r.espacio.id}">ver espacio</a>` : ''}</small></span></div>
        ${r.precio ? `<div>${I.euro}<span><b>${e(r.precio)}</b><small>Precio</small></span></div>` : ''}</div>
        ${r.descripcion ? `<div class="rt-desc">${nl(r.descripcion)}</div>` : ''}
        ${info(I.reloj, 'Programa', r.programa)}${info(I.pin, 'Punto de encuentro y cómo llegar', r.encuentro)}${info(I.bolsa, 'Qué llevar', r.llevar)}
        <h3 class="rt-h3">${I.cura}Quién acompaña</h3>${cura}
        <h3 class="rt-h3">${I.gente}Organiza</h3><div class="rt-person">${I.gente}<span><b>${e(r.organizador.nombre)}</b>${ME && !r.soyOrganizador && !r.demo ? `<small><a href="#retiros/mensajes/${r.organizador.id}">Escribir al organizador</a></small>` : ''}</span></div>
        ${info(I.escudo, 'Normas del retiro', r.normas)}${info(I.euro, 'Cancelación y devoluciones', r.cancelacion)}
      </div><aside class="rt-side glass">${plazasBar(r)}${ins}<div id="rt-fins"></div>${!cancel ? calBtns(r) : ''}<button type="button" class="lnk" id="rt-share">${r.oculto ? 'Invitar a alguien' : 'Compartir retiro'}</button>${r.oculto ? '<p class="rt-small">Es un retiro privado: no aparece en la web. Solo puede verlo quien tenga el enlace de invitación.</p>' : ''}</aside></div></article>`;
    const bI = document.getElementById('rt-ins'); if (bI) bI.onclick = () => loginPara('retiros/r/' + r.id);
    const bA = document.getElementById('rt-abre'); if (bA) bA.onclick = () => { bA.hidden = true; fichaInscripcion(r, mis.length > 0); };
    el().querySelectorAll('[data-baja]').forEach(b => b.onclick = async () => { if (!confirm('¿Cancelar esta inscripción? Si hay lista de espera, la plaza pasará a la siguiente persona.')) return; await act(() => api('POST', `retiros/${r.id}/desinscribir`, { inscripcion: +b.dataset.baja }), 'Inscripción cancelada.'); vRetiro(r.id); });
    const fOf = document.getElementById('rt-ofrecer'); if (fOf) form(fOf, async d => { await api('POST', `retiros/${r.id}/ofrecer`, d); T('Te has ofrecido. El organizador ha recibido un mensaje.'); vRetiro(r.id); });
    const bq = document.getElementById('rt-quitar'); if (bq) bq.onclick = async () => { const m = prompt('¿Quieres explicar el motivo? (se enviará por mensaje)', ''); if (m === null) return; await act(() => api('POST', `retiros/${r.id}/quitar-cura`, { mensaje: m })); vRetiro(r.id); };
    document.getElementById('rt-share').onclick = async () => { const u = r.inv ? location.origin + '/#retiros/i/' + r.inv : location.origin + '/#retiros/r/' + r.id; try { if (navigator.share) await navigator.share({ title: r.titulo, url: u }); else { await navigator.clipboard.writeText(u); T('Enlace copiado.'); } } catch (x) {} };
  }

  function fichaInscripcion(r, otro) {
    const box = document.getElementById('rt-fins'), mayor = edadDe(ME.nacimiento) >= 18;
    const yaYo = (r.misInscripciones || []).some(i => i.asistente === ME.nombre);
    const puedeYo = !yaYo, puedeOtro = mayor;
    if (!puedeYo && !puedeOtro) { box.innerHTML = '<p class="rt-alert">Ya estás inscrito. Solo un adulto puede inscribir a otras personas.</p>'; return; }
    let quien = puedeYo ? 'yo' : 'otro';
    box.innerHTML = `<form id="rt-insf" class="eform rt-ficha"><h3>Ficha de inscripción</h3>
      ${puedeYo && puedeOtro ? `<div class="rt-seg sm"><button type="button" data-quien="yo" aria-pressed="true">Voy yo</button><button type="button" data-quien="otro" aria-pressed="false">Inscribo a otra persona</button></div>` : ''}
      <div id="rt-otro" ${quien === 'yo' ? 'hidden' : ''}>${campo('asistente', 'Nombre y apellidos de quien va', { max: 80, ph: 'p. ej. tu hijo o tu hija' })}${campo('nacimiento', 'Su fecha de nacimiento', { type: 'date', maxv: hoyS() })}</div>
      ${campo('telefono', 'Teléfono de contacto', { type: 'tel', req: 1, max: 30, ac: 'tel', im: 'tel' })}
      <fieldset><legend>Contacto de emergencia</legend><div class="rt-two">${campo('emergenciaNombre', 'Nombre', { req: 1, max: 80, half: 1 })}${campo('emergenciaTel', 'Teléfono', { type: 'tel', req: 1, max: 30, half: 1, im: 'tel' })}</div></fieldset>
      <fieldset id="rt-tutor" hidden><legend>Menor de edad: autorización</legend><div id="rt-tutorc"></div>
        ${chk('tutorOk', 'Como padre, madre o tutor, <b>autorizo</b> su participación en el retiro y que, en caso de urgencia, los responsables actúen y busquen atención médica.')}</fieldset>
      ${campo('invita', '¿Quién te ha invitado?', { max: 100, opt: 1, ph: 'Nombre de quien te habló del retiro' })}
      <fieldset><legend>Salud y alimentación</legend>${campo('dieta', 'Alergias o intolerancias alimentarias y dieta', { area: 1, rows: 2, max: 400, opt: 1, ph: 'p. ej. celiaquía, alergia a frutos secos, vegetariano' })}
        ${campo('salud', 'Otra información de salud', { area: 1, rows: 2, max: 800, opt: 1, ph: 'p. ej. toma insulina, asma, movilidad reducida' })}
        ${chk('saludOk', 'Consiento expresamente que el organizador y su equipo usen estos datos solo para cuidar de quien va al retiro, y que la cocina de la casa conozca las alergias y la dieta (con el nombre y la inicial del apellido). Se borran 30 días después.', { cls: 'small' })}</fieldset>
      ${chk('imagenOk', 'Acepto salir en fotos o vídeos del retiro que el organizador pueda compartir (opcional).', { cls: 'small' })}
      ${r.normas ? chk('normasOk', 'He leído y acepto las normas del retiro.', { req: 1 }) : ''}
      <p class="rt-small">${I.escudo} Solo verán esta ficha el organizador y quienes él autorice de su equipo.</p>
      <p class="eerr" hidden></p><button class="btn guard wide" type="submit">${r.libres > 0 ? 'Confirmar inscripción' : 'Apuntarme a la lista de espera'}</button></form>`;
    const f = document.getElementById('rt-insf');
    const tutor = () => {
      const nac = quien === 'yo' ? ME.nacimiento : f.nacimiento.value, menor = !!nac && edadDe(nac) < 18;
      document.getElementById('rt-tutor').hidden = !menor; f.tutorOk.required = menor;
      document.getElementById('rt-tutorc').innerHTML = menor && quien === 'yo' ? campo('tutorNombre', 'Nombre del padre, madre o tutor', { req: 1, max: 80 }) + campo('tutorTel', 'Su teléfono', { type: 'tel', req: 1, max: 30, im: 'tel' }) : menor ? '<p class="rt-small">Como titular de la cuenta, constas como responsable.</p>' : '';
    };
    const setQuien = q => { quien = q; f.querySelectorAll('[data-quien]').forEach(x => x.setAttribute('aria-pressed', x.dataset.quien === q)); document.getElementById('rt-otro').hidden = q === 'yo'; f.asistente.required = f.nacimiento.required = q === 'otro'; tutor(); };
    f.querySelectorAll('[data-quien]').forEach(b => b.onclick = () => setQuien(b.dataset.quien));
    f.nacimiento.onchange = tutor; setQuien(quien);
    form(f, async d => {
      if ((d.salud || d.dieta) && !d.saludOk) throw new Error('Marca el consentimiento de salud o deja vacíos esos campos.');
      d.propio = quien === 'yo'; d.inv = r.inv || invDe(r.id);
      const x = await api('POST', `retiros/${r.id}/inscribir`, d);
      T(x.espera ? `<b>Estás en la lista de espera</b> (puesto ${x.posicion}). Si se libera una plaza, te avisamos por mensaje.` : `<b>¡Inscrito!</b> Quedan ${x.libres} plazas. Añádelo a tu calendario.`, 7000);
      vRetiro(r.id);
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- gestión del organizador ----------
  async function vGestion(id) {
    const g = RID;
    if (!ME) return loginPara();
    const r = await api('GET', 'retiros/' + id);
    if (!GEST(r.miNivel)) { if (g !== RID) return; if (r.miNivel) return go('retiros/dia/' + id); el().innerHTML = vacio('Solo el organizador y su equipo de coordinación pueden gestionar este retiro.'); return; }
    const dueno = r.miNivel === 'dueno', empezado = r.inicio <= ahoraS();
    const L = r.inscritosLista || [], ins = L.filter(i => i.estado === 'inscrito'), esp = L.filter(i => i.estado === 'espera');
    const pagados = ins.filter(i => i.pagado).length, salud = ins.filter(i => i.salud || i.dieta).length, menores = ins.filter(i => i.tutor).length;
    const pendCura = (r.peticiones || []).filter(p => p.estado === 'pendiente');
    const fila = (i, n) => `<tr><td>${n}</td><td><b>${e(i.asistente)}</b>${i.asistente !== i.cuenta ? `<br><small>por ${e(i.cuenta)}</small>` : ''}</td><td>${i.edad ?? '—'}</td>
      <td>${i.telefono ? `<a href="tel:${e(i.telefono.replace(/[^\d+]/g, ''))}">${e(i.telefono)}</a>` : '—'}</td><td><small>${e(i.emergencia || '—')}</small></td>
      <td>${i.dieta || i.salud ? [i.dieta, i.salud].filter(Boolean).map(x => `<span class="tag warn">${e(x)}</span>`).join(' ') : '—'}</td><td><small>${e(i.invita || '—')}</small></td><td>${i.tutor ? `<small>${e(i.tutor)}</small>` : '—'}</td><td>${i.imagen ? 'Sí' : 'No'}</td>
      <td>${i.estado === 'inscrito' ? `<label class="tgl"><input type="checkbox" data-pago="${i.id}" ${i.pagado ? 'checked' : ''}><span>${i.pagado ? 'Pagado' : 'Pendiente'}</span></label>` : '<em class="tag">Espera</em>'}</td>
      <td><button type="button" class="lnk" data-quita="${i.id}">Anular</button></td></tr>`;
    const thead = '<thead><tr><th>#</th><th>Asistente</th><th>Edad</th><th>Teléfono</th><th>Emergencia</th><th>Salud y dieta</th><th>Invita</th><th>Tutor</th><th>Fotos</th><th>Pago</th><th></th></tr></thead>';
    if (g !== RID) return;
    el().innerHTML = `${volver('retiros/r/' + r.id, 'Ver ficha pública')}<h1 class="rt-h1">${e(r.titulo)}</h1><p class="rt-pub">${I.cal}${e(rango(r.inicio, r.fin))} · ${e(r.ciudad)} ${demoTag(r)}${r.estado === 'cancelado' ? ' <em class="tag">Cancelado</em>' : ''}</p>
      <div class="rt-stats"><div><b>${ins.length}<small>/${r.plazas}</small></b><span>Inscritos</span></div><div><b>${esp.length}</b><span>Lista de espera</span></div>
        <div><b>${ins.length - pagados}</b><span>Pagos pendientes</span></div><div><b>${salud}</b><span>Alergias o dieta</span></div><div><b>${menores}</b><span>Menores</span></div>
        <div class="${r.cura ? 'ok' : 'warn'}"><b>${r.cura ? I.ok : '!'}</b><span>${r.cura ? e(r.cura.nombre) : 'Sin sacerdote'}</span></div></div>
      <div class="rt-acts"><a class="btn guard sm" href="#retiros/dia/${r.id}">${I.llave}Día del retiro</a><a class="btn ghost sm" href="#retiros/editar/${r.id}">Editar retiro</a><button type="button" class="btn ghost sm" id="rt-csv">Descargar lista (CSV)</button>${!r.espacio && dueno ? '<a class="btn ghost sm" href="#retiros/espacios">Reservar espacio</a>' : ''}${r.estado !== 'cancelado' && dueno ? '<button type="button" class="btn ghost sm" id="rt-cancel">Cancelar retiro</button>' : ''}</div>
      ${r.oculto && r.estado !== 'cancelado' ? `<section class="rt-box glass"><h3>Invitación ${'<em class="tag">Retiro privado</em>'}</h3><p class="rt-small">No aparece en la web. Comparte este enlace solo con quien quieras invitar; quien lo tenga puede verlo y apuntarse.</p>
        <div class="rt-acts"><a class="btn guard sm" href="https://wa.me/?text=${encodeURIComponent(`Te invito al retiro «${r.titulo}» (${rango(r.inicio, r.fin)}). Toda la información y la inscripción, aquí: ${location.origin}/#retiros/i/${r.invitacion}`)}" target="_blank" rel="noopener">${I.chat}Invitar por WhatsApp</a><button type="button" class="btn ghost sm" data-cpl="${e(location.origin + '/#retiros/i/' + r.invitacion)}">Copiar enlace</button>${dueno ? '<button type="button" class="lnk" data-nuevoinv="retiro">Crear enlace nuevo</button>' : ''}</div></section>` : ''}
      <section class="rt-box glass" id="rt-equipo"><h3>Equipo</h3><p class="rt-small">Cargando…</p></section>
      ${!r.cura && r.estado !== 'cancelado' && dueno ? `<section class="rt-box glass"><h3>Sacerdote</h3>${pendCura.length ? `<ul class="rt-rows">${pendCura.map(p => `<li><span><b>${e(p.nombre)}</b> · ${p.origen === 'cura' ? 'se ha ofrecido' : 'invitado, esperando respuesta'}</span>${p.origen === 'cura' ? `<span><button class="btn guard sm" data-pet="${p.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${p.id}" data-ac="0">No, gracias</button></span>` : `<a class="btn ghost sm" href="#retiros/mensajes/${p.cura}">Escribir</a>`}</li>`).join('')}</ul>` : ''}
        <p class="rt-small">Sacerdotes sin compromisos esas fechas. Si acepta tu invitación, queda confirmado y bloqueado en su agenda.</p><div id="rt-curasdisp"><p class="rt-small">Buscando…</p></div></section>` : ''}
      ${r.estado !== 'cancelado' && L.length ? '<section class="rt-box glass" id="rt-cartasg"><h3>Cartas</h3><p class="rt-small">Cargando…</p></section>' : ''}
      <section class="rt-box glass"><h3>Escribir a los inscritos</h3><form id="rt-bc" class="eform">${campo('texto', 'Mensaje', { area: 1, rows: 3, max: 2000, req: 1, ph: 'p. ej. Recordad traer saco de dormir. Salimos a las 18:00 desde la parroquia.' })}
        <div class="rt-two">${campo('a', 'Para', { sel: [['inscritos', 'Inscritos'], ['espera', 'Lista de espera'], ['todos', 'Todos los inscritos'], ['equipo', 'El equipo']], half: 1 })}<div class="efld half"><span>&nbsp;</span><button class="btn guard" type="submit">Enviar a cada uno</button></div></div><p class="eerr" hidden></p></form></section>
      <section class="rt-box glass"><h3>Inscritos (${ins.length})</h3>${ins.length ? `<div class="rt-tablew"><table class="rt-tabla">${thead}<tbody>${ins.map((i, n) => fila(i, n + 1)).join('')}</tbody></table></div>` : '<p class="rt-small">Todavía no hay inscritos. Comparte el enlace del retiro.</p>'}
        <p class="rt-small">${I.escudo} Los datos de salud, contacto y tutores se borran solos 30 días después del retiro. Úsalos solo para este retiro.</p></section>
      ${r.estado !== 'cancelado' && !r.demo ? `<section class="rt-box glass"><h3>Después del retiro</h3>
        <ul class="rt-rows"><li><span><b>Grupo del retiro</b><br><small>Un chat para seguir en contacto. Cada participante decide si se une; todos los mensajes los ve el grupo y se pueden denunciar.</small></span><span>${r.grupo ? `<a class="btn ghost sm" href="#retiros/grupo/${r.id}">Abrir el grupo</a><button type="button" class="lnk" data-grupo="0">Cerrarlo</button>` : '<button type="button" class="btn guard sm" data-grupo="1">Abrir el grupo</button>'}</span></li></ul>
        <div id="rt-vals">${empezado ? '<p class="rt-small">Cargando valoraciones…</p>' : '<p class="rt-small">Cuando empiece el retiro, los participantes podrán valorarlo (de forma anónima para ti) y opinar sobre la casa.</p>'}</div></section>` : ''}
      ${esp.length ? `<section class="rt-box glass"><h3>Lista de espera (${esp.length})</h3><p class="rt-small">Cuando alguien cancela, la primera persona de la lista pasa a inscrita y recibe un mensaje. Para dar más plazas, sube el número de plazas en «Editar retiro».</p><div class="rt-tablew"><table class="rt-tabla">${thead}<tbody>${esp.map((i, n) => fila(i, n + 1)).join('')}</tbody></table></div></section>` : ''}`;
    document.getElementById('rt-csv').onclick = () => csv([['Nº', 'Estado', 'Asistente', 'Edad', 'Teléfono', 'Emergencia', 'Salud/dieta', 'Tutor', 'Fotos', 'Pagado', 'Inscrito por', 'Fecha', 'Le invita']]
      .concat(L.map((i, n) => [n + 1, i.estado, i.asistente, i.edad ?? '', i.telefono, i.emergencia, [i.dieta, i.salud].filter(Boolean).join(' · '), i.tutor, i.imagen ? 'Sí' : 'No', i.pagado ? 'Sí' : 'No', i.cuenta, i.creado.slice(0, 10), i.invita || ''])), `inscritos-${r.id}.csv`);
    const bc = document.getElementById('rt-cancel'); if (bc) bc.onclick = async () => { const m = prompt('¿Cancelar el retiro? Se avisará por mensaje a todos los inscritos y al sacerdote. Puedes escribir un motivo:', ''); if (m === null) return; await act(() => api('POST', `retiros/${r.id}/cancelar`, { motivo: m }), 'Retiro cancelado.'); vGestion(id); };
    el().querySelectorAll('[data-pago]').forEach(c => c.onchange = async () => { if (await act(() => api('POST', 'inscripciones/' + c.dataset.pago, { pagado: c.checked }))) c.nextElementSibling.textContent = c.checked ? 'Pagado' : 'Pendiente'; });
    el().querySelectorAll('[data-quita]').forEach(b => b.onclick = async () => { const m = prompt('¿Anular esta inscripción? Se avisará por mensaje. Motivo (opcional):', ''); if (m === null) return; await act(() => api('POST', `retiros/${r.id}/desinscribir`, { inscripcion: +b.dataset.quita, motivo: m }), 'Inscripción anulada.'); vGestion(id); });
    el().querySelectorAll('[data-pet]').forEach(b => b.onclick = async () => { await act(() => api('POST', `peticiones/${b.dataset.pet}/responder`, { acepta: b.dataset.ac === '1' }), b.dataset.ac === '1' ? 'Sacerdote confirmado.' : 'Respuesta enviada.'); vGestion(id); });
    form(document.getElementById('rt-bc'), async d => { const x = await api('POST', `retiros/${r.id}/mensaje`, d); T(`Mensaje enviado a ${x.enviados} ${x.enviados === 1 ? 'persona' : 'personas'}.`); document.getElementById('rt-bc').reset(); });
    const cg = document.getElementById('rt-cartasg'); if (cg) cartasGestion(r, cg).catch(x => { cg.innerHTML = vacio(e(x.message)); });
    el().querySelectorAll('[data-cpl]').forEach(b => b.onclick = () => copiar(b.dataset.cpl));
    el().querySelectorAll('[data-nuevoinv]').forEach(b => b.onclick = async () => { if (!confirm('¿Crear un enlace nuevo? El anterior dejará de funcionar.')) return; if (await act(() => api('POST', `retiros/${r.id}/nuevo-enlace`, { tipo: b.dataset.nuevoinv }), 'Enlace nuevo creado.')) vGestion(id); });
    el().querySelectorAll('[data-grupo]').forEach(b => b.onclick = async () => { const ab = b.dataset.grupo === '1'; if (!ab && !confirm('¿Cerrar el grupo? Nadie podrá escribir hasta que lo vuelvas a abrir.')) return; if (await act(() => api('POST', `retiros/${r.id}/grupo/abrir`, { abrir: ab }), ab ? 'Grupo abierto. Los participantes lo verán en la ficha del retiro y en su panel.' : 'Grupo cerrado.')) vGestion(id); });
    equipoGestion(r, document.getElementById('rt-equipo')).catch(x => { const q = document.getElementById('rt-equipo'); if (q) q.innerHTML = vacio(e(x.message)); });
    const vb = document.getElementById('rt-vals');
    if (vb && empezado) api('GET', `retiros/${r.id}/valoraciones`).then(v => { if (g !== RID) return; const est = n => n == null ? '—' : `${String(n).replace('.', ',')} / 5`;
      vb.innerHTML = v.n ? `<div class="rt-stats"><div><b>${est(v.media)}</b><span>Valoración media (${v.n})</span></div>${r.espacio ? `<div><b>${est(v.mediaEspacio)}</b><span>La casa</span></div>` : ''}</div>
        ${v.comentarios.length ? `<h4>Lo que dicen (anónimo)</h4><ul class="rt-quien">${v.comentarios.map(x => `<li>${'★'.repeat(x.nota)} ${e(x.texto)}</li>`).join('')}</ul>` : ''}${v.espacio.length ? `<h4>Sobre la casa</h4><ul class="rt-quien">${v.espacio.map(x => `<li>${'★'.repeat(x.nota)} ${e(x.texto)}</li>`).join('')}</ul>` : ''}`
        : '<p class="rt-small">Todavía no hay valoraciones. Los participantes ven el botón «Valorar el retiro» en su panel cuando termina.</p>'; }).catch(() => {});
    const cd = document.getElementById('rt-curasdisp');
    if (cd) {
      const C = (await api('GET', 'curas')).filter(c => !c.demo);
      const L2 = await Promise.all(C.slice(0, 40).map(c => api('GET', 'curas/' + c.id).catch(() => null)));
      const pendIds = new Set(pendCura.map(p => p.cura));
      const ok = L2.filter(Boolean).map(c => ({ c, libre: c.disponibilidad.some(d => d.tipo === 'libre' && d.inicio <= r.inicio && d.fin >= r.fin), choca: c.disponibilidad.some(d => d.tipo === 'ocupado' && d.inicio < r.fin && r.inicio < d.fin) || c.retiros.some(x => x.inicio < r.fin && r.inicio < x.fin) }))
        .filter(x => !x.choca).sort((a, b) => b.libre - a.libre);
      if (g !== RID) return;
      cd.innerHTML = ok.length ? '<ul class="rt-rows">' + ok.map(({ c, libre }) => `<li><span><a href="#retiros/cura/${c.id}"><b>${e(c.nombre)}</b></a><br><small>${e([c.ciudad, c.diocesis].filter(Boolean).join(' · '))}</small> ${libre ? '<em class="tag ok">Disponible esas fechas</em>' : '<em class="tag">Sin confirmar</em>'}</span>${pendIds.has(c.id) ? '<small>Invitado</small>' : `<button class="btn ghost sm" data-inv="${c.id}">Invitar</button>`}</li>`).join('') + '</ul>' : '<p class="rt-small">Ahora mismo no hay sacerdotes registrados libres en esas fechas.</p>';
      cd.querySelectorAll('[data-inv]').forEach(b => b.onclick = async () => { const m = prompt('Mensaje para el sacerdote (opcional):', ''); if (m === null) return; await act(() => api('POST', `retiros/${r.id}/invitar`, { cura: +b.dataset.inv, mensaje: m }), 'Invitación enviada por mensaje.'); vGestion(id); });
    }
  }

  async function vFormRetiro(id) {
    const g = RID;
    if (!ME) return loginPara();
    if (!id && !has('organizador')) { if (g === RID) el().innerHTML = vacio('Para publicar retiros activa el perfil de organizador.', '<a class="btn guard sm" href="#retiros/panel/cuenta">Activar en Mi panel</a>'); return; }
    const r = id ? await api('GET', 'retiros/' + id) : { plazas: 40, espera: true };
    if (id && !GEST(r.miNivel)) { if (g === RID) el().innerHTML = vacio('Solo el organizador y la coordinación pueden editar este retiro.'); return; }
    if (g !== RID) return;
    el().innerHTML = `${volver(id ? 'retiros/gestion/' + id : 'retiros/panel/organizador', id ? 'Volver a la gestión' : 'Mi panel')}<h1 class="rt-h1">${id ? 'Editar retiro' : 'Nuevo retiro'}</h1>
    <form id="rt-fr" class="eform rt-form glass">
      <h3>Lo básico</h3>
      ${campo('titulo', 'Título', { req: 1, max: 120, v: r.titulo, ph: 'Retiro de Adviento para jóvenes' })}
      ${campo('publico', 'Para quién', { max: 120, v: r.publico, opt: 1, ph: 'Jóvenes, universitarios, matrimonios, familias…' })}
      <div class="rt-two">${campo('inicio', 'Empieza', { type: 'datetime-local', req: 1, v: r.inicio, half: 1 })}${campo('fin', 'Termina', { type: 'datetime-local', req: 1, v: r.fin, half: 1 })}</div>
      <div class="rt-two">${campo('lugar', 'Lugar', { max: 200, v: r.lugar, ph: 'Casa de ejercicios…', half: 1, opt: 1 })}${campo('ciudad', 'Ciudad', { req: 1, max: 80, v: r.ciudad, half: 1 })}</div>
      ${campo('descripcion', 'Descripción', { area: 1, rows: 4, max: 4000, v: r.descripcion, opt: 1, ph: 'Qué es este retiro y a quién va dirigido' })}
      ${chk('oculto', '<b>Retiro privado, solo con invitación.</b> No aparece en la lista ni en el calendario de la web: solo puede verlo y apuntarse quien reciba el enlace de invitación (como Emaús o Effetá).', { v: r.oculto })}
      <h3>Plazas e inscripción</h3>
      <div class="rt-two">${campo('plazas', 'Plazas', { type: 'number', req: 1, min: 1, maxv: 5000, v: r.plazas, half: 1 })}${campo('precio', 'Precio', { max: 120, v: r.precio, opt: 1, ph: '60 € (alojamiento y comidas)', half: 1 })}</div>
      <div class="rt-two">${campo('edadMin', 'Edad mínima', { type: 'number', min: 0, maxv: 120, v: r.edadMin, half: 1, opt: 1 })}${campo('edadMax', 'Edad máxima', { type: 'number', min: 0, maxv: 120, v: r.edadMax, half: 1, opt: 1 })}</div>
      <div class="rt-two">${campo('limite', 'Fecha límite de inscripción', { type: 'date', v: r.limite, half: 1, opt: 1 })}${campo('espera', 'Si se llena', { sel: [['si', 'Abrir lista de espera'], ['no', 'Cerrar inscripciones']], v: r.espera === false ? 'no' : 'si', half: 1 })}</div>
      <h3>Lo práctico</h3>
      ${campo('programa', 'Programa u horario', { area: 1, rows: 5, max: 4000, v: r.programa, opt: 1, ph: 'Viernes 18:00 llegada y cena · 21:30 adoración\nSábado 9:00 laudes…' })}
      ${campo('encuentro', 'Punto de encuentro y cómo llegar', { area: 1, rows: 2, max: 1000, v: r.encuentro, opt: 1, ph: 'Salida en autobús desde la parroquia a las 17:30. Si vas en coche…' })}
      ${campo('llevar', 'Qué llevar', { area: 1, rows: 2, max: 2000, v: r.llevar, opt: 1, ph: 'Saco de dormir, toalla, Biblia, libreta, ropa de abrigo, DNI y tarjeta sanitaria' })}
      ${campo('normas', 'Normas del retiro', { area: 1, rows: 2, max: 2000, v: r.normas, opt: 1, ph: 'Móviles apagados durante las charlas, respetar el silencio…', help: 'Si las pones, quien se inscriba tendrá que aceptarlas.' })}
      ${campo('cancelacion', 'Cancelación y devoluciones', { area: 1, rows: 2, max: 1500, v: r.cancelacion, opt: 1, ph: 'Se devuelve el importe si se cancela antes del…' })}
      <p class="rt-small">${I.escudo} La ficha de inscripción ya pide teléfono, contacto de emergencia, alergias y dieta (con consentimiento) y autorización de padres para menores.</p>
      <p class="eerr" hidden></p><div class="cacts"><button class="btn guard" type="submit">${id ? 'Guardar cambios' : 'Publicar retiro'}</button></div></form>`;
    form(document.getElementById('rt-fr'), async d => {
      d.plazas = +d.plazas; if (r.espacio) d.espacio = r.espacio.id; d.espera = d.espera !== 'no';
      if (id) { await api('PUT', 'retiros/' + id, d); T('Cambios guardados. Si cambiaste las fechas, se ha avisado a los inscritos.'); go('retiros/gestion/' + id); }
      else { const x = await api('POST', 'retiros', d); T('<b>Retiro publicado.</b> Ahora busca sacerdote y espacio.'); go('retiros/gestion/' + x.id); }
    });
  }

  async function vCalendario() {
    const g = RID;
    const L = CACHE.retiros || await api('GET', 'retiros');
    if (!CALM) { const p = L[0] && L[0].inicio > hoyS() ? pd(L[0].inicio) : new Date(); CALM = new Date(p.getFullYear(), p.getMonth(), 1); }
    const porDia = k => L.filter(r => r.inicio.slice(0, 10) <= k && r.fin.slice(0, 10) >= k);
    const pinta = (selK) => {
      const y = CALM.getFullYear(), m = CALM.getMonth(), mk = `${y}-${String(m + 1).padStart(2, '0')}`;
      const lista = selK ? porDia(selK) : L.filter(r => r.inicio.slice(0, 7) <= mk && r.fin.slice(0, 7) >= mk);
      if (g !== RID) return;
      el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Calendario</p><h1 class="rh1">Retiros de <em>${MES[m]}</em></h1></div>
        <div class="rt-cols"><div class="rt-calw glass">${mesGrid(y, m, k => { const n = porDia(k).length; return n ? { n, cls: 'has', t: n + (n > 1 ? ' retiros' : ' retiro') } : null; }, { sel: k => k === selK })}
        <p class="rt-small">${ME ? `<a href="#retiros/panel">${I.cal} Sincroniza tus retiros con el calendario de tu móvil</a>` : '<a href="#retiros/entrar">Inicia sesión</a> para llevar tus retiros a tu calendario.'}</p></div>
        <div class="rt-main"><div class="rt-sec"><h2>${selK ? e(fDia(selK)) : 'Este mes'}</h2>${selK ? '<button type="button" class="lnk" id="rt-todo">Ver todo el mes</button>' : ''}</div>
        <div class="rt-list">${lista.length ? lista.map(r => tarjetaRetiro(r)).join('') : vacio(selK ? 'No hay retiros ese día.' : 'No hay retiros este mes.')}</div></div></div>`;
      bindCal(() => pinta());
      el().querySelectorAll('[data-dia]').forEach(b => b.onclick = () => pinta(b.dataset.dia === selK ? null : b.dataset.dia));
      const t = document.getElementById('rt-todo'); if (t) t.onclick = () => pinta();
    };
    pinta();
  }

  // ---------- sacerdotes ----------
  function tarjetaCura(c) {
    return `<a class="rt-pc glass" href="#retiros/cura/${c.id}"><span class="av">${e(ini(c.nombre))}</span><b>${e(c.nombre)} ${demoTag(c)}</b><small>${e([c.ciudad, c.diocesis].filter(Boolean).join(' · ') || 'Sacerdote')}</small>
      ${c.huecos ? `<em class="tag ok">Con huecos${c.proximo ? ' desde el ' + e(fDia(c.proximo)) : ''}</em>` : '<em class="tag">Sin huecos publicados</em>'}</a>`;
  }
  async function vCuras() {
    const g = RID;
    const L = await api('GET', 'curas');
    if (g !== RID) return;
    el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Sacerdotes</p><h1 class="rh1">Quién puede <em>acompañar</em> tu retiro.</h1>
      <p class="rlead">Mira cuándo tienen huecos y escríbeles desde aquí. Sus datos de contacto no se muestran: todo va por el chat de la web.</p></div>
      <div class="rt-filter glass"><input id="rt-qc" type="search" placeholder="Busca por nombre, ciudad o diócesis" aria-label="Buscar sacerdote"><select id="rt-qh" aria-label="Filtrar sacerdotes"><option value="">Todos</option><option value="h">Con huecos publicados</option></select></div>
      <div id="rt-cl" class="rt-grid"></div>
      ${!has('cura') ? '<p class="rt-small center">¿Eres sacerdote? <a href="#retiros/entrar?alta=cura">Crea tu perfil</a> para recibir invitaciones sin dar tu teléfono.</p>' : ''}`;
    const pinta = () => { const t = norm2(document.getElementById('rt-qc').value), h = document.getElementById('rt-qh').value; const F = L.filter(c => (!t || norm2([c.nombre, c.ciudad, c.diocesis].join(' ')).includes(t)) && (!h || c.huecos)); document.getElementById('rt-cl').innerHTML = F.length ? F.map(tarjetaCura).join('') : vacio('No hay sacerdotes que coincidan.'); };
    document.getElementById('rt-qc').oninput = pinta; document.getElementById('rt-qh').onchange = pinta; pinta();
  }
  async function vCura(id) {
    const g = RID;
    const c = await api('GET', 'curas/' + id);
    const libres = c.disponibilidad.filter(d => d.tipo === 'libre'), ocup = c.disponibilidad.filter(d => d.tipo === 'ocupado');
    const marca = k => {
      if (c.retiros.some(r => r.inicio.slice(0, 10) <= k && r.fin.slice(0, 10) >= k) || ocup.some(d => d.inicio.slice(0, 10) <= k && d.fin.slice(0, 10) >= k)) return { cls: 'busy', t: 'Ocupado' };
      if (libres.some(d => d.inicio.slice(0, 10) <= k && d.fin.slice(0, 10) >= k)) return { cls: 'free', t: 'Disponible' };
      return null;
    };
    let mios = [];
    if (has('organizador') && !c.demo) mios = ((await api('GET', 'panel')).retiros || []).filter(r => !r.cura && r.estado === 'publicado' && r.abierto);
    if (!CALM) { const prim = [...c.disponibilidad.map(x => x.inicio), ...c.retiros.map(x => x.inicio)].sort()[0]; const d = prim && prim > hoyS() ? pd(prim) : new Date(); CALM = new Date(d.getFullYear(), d.getMonth(), 1); }
    const pinta = () => {
      if (g !== RID) return;
      el().innerHTML = `${volver('retiros/curas', 'Sacerdotes')}<div class="rt-cols"><div class="rt-main">
        <div class="rt-prof"><span class="av lg">${e(ini(c.nombre))}</span><div><h1 class="rt-h1">${e(c.nombre)} ${demoTag(c)}</h1><p class="rt-pub">${e([c.ciudad, c.diocesis].filter(Boolean).join(' · '))}</p></div></div>
        ${c.bio ? `<div class="rt-desc">${nl(c.bio)}</div>` : ''}
        <h3 class="rt-h3">${I.cal}Huecos publicados</h3>${libres.length ? `<ul class="rt-rows">${libres.map(x => `<li><span><b>${e(rango(x.inicio, x.fin))}</b>${x.nota ? ' · ' + e(x.nota) : ''}</span></li>`).join('')}</ul>` : '<p class="rt-small">No ha publicado huecos. Puedes escribirle igualmente.</p>'}
        ${c.retiros.length ? `<h3 class="rt-h3">${I.cura}Retiros confirmados</h3><div class="rt-list">${c.retiros.map(r => `<a class="rt-row" href="#retiros/r/${r.id}">${I.cal}<span><b>${e(r.titulo)}</b><small>${e(rango(r.inicio, r.fin))} · ${e(r.ciudad)}</small></span></a>`).join('')}</div>` : ''}
        ${has('organizador') && !c.demo ? `<section class="rt-box glass"><h3>Invitar a un retiro</h3>${mios.length ? `<form id="rt-invf" class="eform">${campo('retiro', 'Tu retiro', { sel: mios.map(r => [r.id, r.titulo + ' · ' + fDia(r.inicio)]) })}${campo('mensaje', 'Mensaje', { area: 1, rows: 3, opt: 1, max: 1000, ph: 'Hola, he visto que tiene un hueco…' })}<p class="eerr" hidden></p><button class="btn guard" type="submit">Enviar invitación</button></form><p class="rt-small">Si acepta, queda confirmado en el retiro y esas fechas se bloquean en su agenda.</p>` : '<p class="rt-small">No tienes retiros abiertos sin sacerdote. <a href="#retiros/nuevo">Crea uno</a>.</p>'}</section>` : ''}
      </div><aside class="rt-side glass">${mesGrid(CALM.getFullYear(), CALM.getMonth(), marca, { mini: 1 })}<p class="rt-leg"><span><i class="free"></i>Disponible</span> <span><i class="busy"></i>Ocupado</span></p>
        ${c.demo ? '<p class="rt-small">Perfil de ejemplo: no recibe mensajes.</p>' : ME ? (ME.id === c.id ? '' : has('organizador') || has('cura') || ME.coordina ? `<a class="btn guard wide" href="#retiros/mensajes/${c.id}">${I.chat}Escribir</a>` : '<p class="rt-small">A los sacerdotes les escriben los organizadores, la coordinación de los retiros y otros sacerdotes, para no llenarles de mensajes. Si organizas retiros, activa el perfil de organizador en «Mi panel»; si necesitas algo del sacerdote de tu retiro, díselo al organizador.</p>') : `<a class="btn guard wide" href="#retiros/entrar?sig=${encodeURIComponent('retiros/cura/' + c.id)}">Inicia sesión para escribir</a>`}
        <p class="rt-small">${I.escudo} Su email y su teléfono no se muestran.</p></aside></div>`;
      bindCal(pinta); el().querySelectorAll('[data-dia]').forEach(b => { b.tabIndex = -1; b.style.cursor = 'default'; });
      const f = document.getElementById('rt-invf'); if (f) form(f, async dd => { await api('POST', `retiros/${dd.retiro}/invitar`, { cura: c.id, mensaje: dd.mensaje }); T('Invitación enviada.'); go('retiros/mensajes/' + c.id); });
    };
    pinta();
  }

  // ---------- espacios ----------
  function precioCab(s) { return s.precioPersona ? `<b>${fmtE(s.precioPersona)}</b> persona/noche` : s.precioNoche ? `<b>${fmtE(s.precioNoche)}</b> noche` : s.precio ? e(s.precio) : 'Precio a consultar'; }
  function tarjetaEspacio(s) {
    return `<a class="rt-ec glass" href="#retiros/espacio/${s.id}"><div class="ph">${s.portada ? `<img src="${fotoUrl(s.portada)}" alt="" loading="lazy">` : I.casa}${s.demo ? '<em class="tag demo">Ejemplo</em>' : ''}</div>
      <div class="bd"><b>${e(s.nombre)}</b>${s.nnotas ? `<small class="rt-nota">★ ${String(s.nota).replace('.', ',')} · ${s.nnotas} ${s.nnotas === 1 ? 'valoración' : 'valoraciones'}</small>` : ''}<small>${I.pin}${e(s.ciudad)}</small><small>${I.gente}Hasta ${s.capacidad} personas${s.habitaciones ? ` · ${s.habitaciones} habitaciones` : ''}</small><span class="pr">${precioCab(s)}</span></div></a>`;
  }
  async function vEspacios() {
    const g = RID;
    const L = await api('GET', 'espacios');
    if (g !== RID) return;
    el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Espacios</p><h1 class="rh1">Casas y centros para <em>retiros</em>.</h1>
      <p class="rlead">Mira fotos, capacidad y precio, elige fechas libres en el calendario y pide la reserva. El responsable te la confirma por aquí.</p></div>
      <div class="rt-filter glass"><input id="rt-qe" type="search" placeholder="Busca por ciudad o nombre" aria-label="Buscar espacio"><input id="rt-cap" type="number" min="1" placeholder="Nº de personas" aria-label="Número de personas"></div>
      <div id="rt-el" class="rt-grid e"></div>
      ${has('espacio') || pend('espacio') ? `<p class="center"><a class="btn guard" href="#retiros/espacio-nuevo">${I.mas}Publicar espacio</a></p>` : '<p class="rt-small center">¿Tienes una casa o un centro? <a href="#retiros/entrar?alta=espacio">Publica tu espacio</a>.</p>'}`;
    const pinta = () => { const t = norm2(document.getElementById('rt-qe').value), n = +document.getElementById('rt-cap').value || 0; const F = L.filter(s => (!t || norm2(s.nombre + ' ' + s.ciudad).includes(t)) && s.capacidad >= n); document.getElementById('rt-el').innerHTML = F.length ? F.map(tarjetaEspacio).join('') : vacio('No hay espacios que coincidan.'); };
    document.getElementById('rt-qe').oninput = pinta; document.getElementById('rt-cap').oninput = pinta; pinta();
  }
  async function vEspacio(id) {
    const g = RID;
    const s = await api('GET', 'espacios/' + id);
    let mios = [];
    if (has('organizador') && !s.mio && !s.demo) mios = ((await api('GET', 'panel')).retiros || []).filter(r => !r.espacio && r.estado === 'publicado');
    if (!CALM) CALM = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    let A = null, B = null, pers = '';
    const ocupado = k => s.ocupado.find(o => o.inicio <= k && o.fin >= k);
    const est = { pendiente: 'Pendiente', confirmada: 'Confirmada', bloqueo: 'Bloqueado', rechazada: 'Rechazada', cancelada: 'Cancelada' };
    const estima = () => {
      if (!A || !B) return ''; const n = noches(A, B) || 1, p = +pers || 0;
      if (s.precioPersona && p) return `<div class="rt-est"><span>${fmtE(s.precioPersona)} × ${p} personas × ${n} ${n === 1 ? 'noche' : 'noches'}</span><b>${fmtE(s.precioPersona * p * n)}</b></div><p class="rt-small">Estimación orientativa. El precio final lo confirma el responsable.</p>`;
      if (s.precioNoche) return `<div class="rt-est"><span>${fmtE(s.precioNoche)} × ${n} ${n === 1 ? 'noche' : 'noches'}</span><b>${fmtE(s.precioNoche * n)}</b></div><p class="rt-small">Estimación orientativa. El precio final lo confirma el responsable.</p>`;
      return '';
    };
    const pinta = () => {
      const marca = k => { const o = ocupado(k); if (o) return { cls: o.estado === 'pendiente' ? 'pend' : 'busy', t: o.estado === 'pendiente' ? 'Pendiente de confirmar' : 'Reservado', dis: !s.mio }; if (k < hoyS()) return { dis: true }; return null; };
      const sel = k => A && (k === A || (B && k >= A && k <= B));
      const reservasMias = (s.reservas || []).filter(x => ['pendiente', 'confirmada', 'bloqueo'].includes(x.estado));
      const det = [s.habitaciones ? [I.casa, s.habitaciones + ' habitaciones'] : null, s.camas ? [I.cama, s.camas + ' camas'] : null, [I.gente, 'Hasta ' + s.capacidad + ' personas'],
        s.entrada ? [I.reloj, 'Entrada desde las ' + s.entrada] : null, s.salida ? [I.reloj, 'Salida hasta las ' + s.salida] : null].filter(Boolean);
      if (g !== RID) return;
      el().innerHTML = `${volver('retiros/espacios', 'Espacios')}<h1 class="rt-h1">${e(s.nombre)} ${demoTag(s)}</h1><p class="rt-pub">${I.pin}${e([s.direccion, s.ciudad].filter(Boolean).join(', '))}</p>
        ${s.fotos.length ? `<div class="rt-gal n${Math.min(s.fotos.length, 5)}">${s.fotos.slice(0, 5).map((f, i) => `<button type="button" class="g${i === 0 ? ' big' : ''}" data-foto="${i}"><img src="${fotoUrl(f)}" alt="Foto ${i + 1} de ${e(s.nombre)}" loading="${i ? 'lazy' : 'eager'}"></button>`).join('')}${s.fotos.length > 1 ? `<button type="button" class="rt-galmas" data-foto="0">Ver las ${s.fotos.length} fotos</button>` : ''}</div>` : `<div class="rt-nofoto">${I.casa}<span>Sin fotos todavía</span></div>`}
        <div class="rt-cols"><div class="rt-main">
          <div class="rt-host"><span class="av">${e(ini(s.propietario.nombre))}</span><div><b>Responsable: ${e(s.propietario.nombre)}</b><small>Contacto a través de la web, sin compartir teléfonos.</small></div></div>
          <ul class="rt-feats">${det.map(([ic, t]) => `<li>${ic}${e(t)}</li>`).join('')}</ul>
          ${s.descripcion ? `<div class="rt-desc">${nl(s.descripcion)}</div>` : ''}
          ${s.servicios ? `<h3 class="rt-h3">Qué ofrece</h3><ul class="rt-chips">${s.servicios.split(/[,\n]/).map(x => x.trim()).filter(Boolean).map(x => `<li>${I.ok}${e(x)}</li>`).join('')}</ul>` : ''}
          ${s.normas ? `<h3 class="rt-h3">${I.escudo}Normas de la casa</h3><div class="rt-desc sm">${nl(s.normas)}</div>` : ''}
          ${s.precio ? `<h3 class="rt-h3">${I.euro}Precios</h3><p>${e(s.precio)}</p>` : ''}
          ${s.nnotas ? `<h3 class="rt-h3">${I.estrella}★ ${String(s.nota).replace('.', ',')} · ${s.nnotas} ${s.nnotas === 1 ? 'valoración' : 'valoraciones'} de organizadores y participantes</h3>${(s.resenas || []).length ? `<div class="rt-resenas">${s.resenas.map(x => `<blockquote><span>${'★'.repeat(x.nota)}</span>${nl(x.texto)}<small>Participante de un retiro · ${e(MES[+x.mes.slice(5, 7) - 1])} ${x.mes.slice(0, 4)}</small></blockquote>`).join('')}</div>` : ''}` : ''}
          ${s.mio ? `<section class="rt-box glass"><h3>Tu espacio</h3><div class="rt-acts"><a class="btn guard sm" href="#retiros/espacio-editar/${s.id}">Editar datos, precios y fotos</a><a class="btn ghost sm" href="#retiros/panel/espacio">Mi panel</a></div>
            <h4>Reservas y bloqueos</h4>${reservasMias.length ? `<ul class="rt-rows">${reservasMias.map(x => `<li><span><b>${e(rango(x.inicio, x.fin))}</b> · ${x.estado === 'bloqueo' ? 'Bloqueado por ti' + (x.mensaje ? ': ' + e(x.mensaje) : '') : e(x.quien) + (x.personas ? ` · ${x.personas} personas` : '') + (x.retiro_titulo ? ` · «${e(x.retiro_titulo)}»` : '')} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado]}</em>${x.mensaje && x.estado !== 'bloqueo' ? `<br><small>${e(x.mensaje)}</small>` : ''}</span><span>${x.estado === 'pendiente' ? `<button class="btn guard sm" data-res="${x.id}" data-a="confirmar">Confirmar</button><button class="btn ghost sm" data-res="${x.id}" data-a="rechazar">Rechazar</button>` : `<button class="btn ghost sm" data-res="${x.id}" data-a="cancelar">${x.estado === 'bloqueo' ? 'Desbloquear' : 'Cancelar'}</button>`}${x.estado !== 'bloqueo' ? `<a class="btn ghost sm" href="#retiros/mensajes/${x.usuario}">Escribir</a>` : ''}</span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes reservas próximas.</p>'}</section>` : ''}
        </div><aside class="rt-side glass book"><p class="rt-price">${precioCab(s)}</p>${mesGrid(CALM.getFullYear(), CALM.getMonth(), marca, { mini: 1, sel })}
          <p class="rt-leg"><span><i class="busy"></i>Reservado</span> <span><i class="pend"></i>Pendiente</span> <span><i class="sel"></i>Tu selección</span></p>
          <div class="rt-pick">${A ? `<div><small>Llegada</small><b>${e(fDia(A))}</b></div><div><small>Salida</small><b>${B ? e(fDia(B)) : '—'}</b></div>` : '<p>Toca el día de llegada y luego el de salida.</p>'}</div>
          ${s.mio ? `<form id="rt-blk" class="eform">${campo('mensaje', 'Motivo (solo lo ves tú)', { opt: 1, max: 200, ph: 'Obras, uso propio…' })}<p class="eerr" hidden></p><button class="btn ghost wide" type="submit">Bloquear estas fechas</button></form>`
          : s.demo ? '<p class="rt-small">Espacio de ejemplo: no admite reservas.</p>'
          : !ME ? `<a class="btn guard wide" href="#retiros/entrar?sig=${encodeURIComponent('retiros/espacio/' + s.id)}">Inicia sesión para reservar</a>`
          : !has('organizador') ? '<p class="rt-small">Las reservas las hacen los organizadores. Activa ese perfil en «Mi panel».</p>'
          : `<form id="rt-resf" class="eform">${campo('personas', 'Personas', { type: 'number', min: 1, maxv: s.capacidad, v: pers, req: 1 })}${mios.length ? campo('retiro', 'Para el retiro', { sel: [['', 'Sin vincular']].concat(mios.map(r => [r.id, r.titulo])), opt: 1 }) : ''}${campo('mensaje', 'Mensaje al responsable', { area: 1, rows: 3, max: 1000, ph: 'Necesitamos capilla, comidas y una sala grande…' })}<div id="rt-esti">${estima()}</div><p class="eerr" hidden></p><button class="btn guard wide" type="submit">Solicitar reserva</button></form><p class="rt-small">No se cobra nada aquí. Las fechas quedan apartadas 7 días mientras el responsable confirma.</p>`}
          ${(s.misReservas || []).length ? `<h4>Tus solicitudes</h4><ul class="rt-rows">${s.misReservas.map(x => `<li><span>${e(rango(x.inicio, x.fin))} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado]}</em></span>${['pendiente', 'confirmada'].includes(x.estado) ? `<button class="lnk" data-res="${x.id}" data-a="cancelar">Cancelar</button>` : ''}</li>`).join('')}</ul>` : ''}
          ${ME && !s.mio && !s.demo ? `<a class="btn ghost wide" href="#retiros/mensajes/${s.propietario.id}">${I.chat}Preguntar al responsable</a>` : ''}
        </aside></div>`;
      bindCal(pinta);
      el().querySelectorAll('[data-dia]').forEach(b => b.onclick = () => {
        const k = b.dataset.dia; if (k < hoyS()) return;
        if (!A || B || k < A) { A = k; B = null; } else { B = k; }
        if (A && B && !s.mio && s.ocupado.some(o => o.inicio <= B && A <= o.fin)) { T('En medio hay fechas ya reservadas. Elige otras.'); A = k; B = null; }
        const p = document.querySelector('#rt-resf [name=personas]'); if (p) pers = p.value;
        pinta();
      });
      el().querySelectorAll('[data-foto]').forEach(b => b.onclick = () => galeria(s.fotos, +b.dataset.foto, s.nombre));
      el().querySelectorAll('[data-res]').forEach(b => b.onclick = async () => {
        const a = b.dataset.a; let m = '';
        if (a !== 'confirmar') { m = prompt(a === 'rechazar' ? 'Motivo (se enviará por mensaje):' : '¿Seguro? Motivo (opcional):', ''); if (m === null) return; }
        await act(() => api('POST', `reservas/${b.dataset.res}/${a}`, { mensaje: m }), a === 'confirmar' ? 'Reserva confirmada.' : 'Hecho.');
        vEspacio(id);
      });
      const fr = document.getElementById('rt-resf');
      if (fr) {
        fr.personas.oninput = () => { pers = fr.personas.value; document.getElementById('rt-esti').innerHTML = estima(); };
        form(fr, async dd => { if (!A || !B) throw new Error('Elige en el calendario el día de llegada y el de salida.'); await api('POST', `espacios/${s.id}/reservar`, { inicio: A, fin: B, personas: +dd.personas, retiro: dd.retiro ? +dd.retiro : null, mensaje: dd.mensaje }); T('<b>Solicitud enviada.</b> Te avisamos por mensaje cuando la confirme.', 6000); A = B = null; vEspacio(id); });
      }
      const fb = document.getElementById('rt-blk');
      if (fb) form(fb, async dd => { if (!A) throw new Error('Elige las fechas en el calendario.'); await api('POST', `espacios/${s.id}/bloquear`, { inicio: A, fin: B || A, mensaje: dd.mensaje }); T('Fechas bloqueadas.'); A = B = null; vEspacio(id); });
    };
    pinta();
  }
  function galeria(fotos, i, nombre) {
    const v = document.createElement('dialog'); v.className = 'rt-lb';
    const pinta = () => { v.innerHTML = `<img src="${fotoUrl(fotos[i])}" alt="Foto ${i + 1} de ${e(nombre)}"><div class="rt-lbn"><button type="button" class="ib" data-d="-1" aria-label="Foto anterior">${I.flecha}</button><span>${i + 1} / ${fotos.length}</span><button type="button" class="ib" data-d="1" aria-label="Foto siguiente">${I.sig}</button><button type="button" class="btn ghost sm" data-x>Cerrar</button></div>`; };
    pinta(); document.body.appendChild(v); v.showModal();
    v.addEventListener('click', ev => { const d = ev.target.closest('[data-d]'); if (d) { i = (i + +d.dataset.d + fotos.length) % fotos.length; pinta(); return; } if (ev.target === v || ev.target.closest('[data-x]')) v.close(); });
    v.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { i = (i + (ev.key === 'ArrowRight' ? 1 : -1) + fotos.length) % fotos.length; pinta(); } });
    v.addEventListener('close', () => v.remove());
  }
  async function vFormEspacio(id) {
    const g = RID;
    if (!ME) return loginPara();
    if (!has('espacio') && !pend('espacio')) { if (g === RID) el().innerHTML = vacio('Para publicar un espacio activa el perfil de espacio.', '<a class="btn guard sm" href="#retiros/panel/cuenta">Activar en Mi panel</a>'); return; }
    const s = id ? await api('GET', 'espacios/' + id) : { capacidad: 50, fotos: [], activo: true };
    if (id && !s.mio) { if (g === RID) el().innerHTML = vacio('Este espacio no es tuyo.'); return; }
    if (g !== RID) return;
    el().innerHTML = `${volver(id ? 'retiros/espacio/' + id : 'retiros/panel/espacio', id ? 'Ver ficha pública' : 'Mi panel')}<h1 class="rt-h1">${id ? 'Editar espacio' : 'Publicar espacio'}</h1>
      ${pend('espacio') ? '<p class="rt-alert">Tu perfil de espacio está pendiente de verificación. Puedes prepararlo todo; se mostrará cuando lo aprobemos.</p>' : ''}
      ${id ? `<section class="rt-box glass"><h3>Fotos (${s.fotos.length}/12)</h3><div class="rt-fotos">${s.fotos.map((f, i) => `<div class="ft${i === 0 ? ' cover' : ''}"><img src="${fotoUrl(f)}" alt="">${i === 0 ? '<em>Portada</em>' : `<button type="button" class="ftp" data-cov="${f}">Hacer portada</button>`}<button type="button" class="ib" data-del="${f}" aria-label="Borrar foto">×</button></div>`).join('')}
        ${s.fotos.length < 12 ? `<label class="ft add">${I.mas}<span>Añadir fotos</span><input type="file" accept="image/*" multiple id="rt-up" hidden></label>` : ''}</div><p class="rt-small" id="rt-upst">Fotos horizontales y con luz natural quedan mejor. Se reducen automáticamente antes de subirse.</p></section>` : ''}
      <form id="rt-fe" class="eform rt-form glass">
        <h3>Datos del espacio</h3>
        ${campo('nombre', 'Nombre', { req: 1, max: 120, v: s.nombre, ph: 'Casa de Espiritualidad San José' })}
        <div class="rt-two">${campo('ciudad', 'Ciudad', { req: 1, max: 80, v: s.ciudad, half: 1 })}${campo('direccion', 'Dirección', { max: 200, v: s.direccion, half: 1, opt: 1 })}</div>
        ${campo('descripcion', 'Descripción', { area: 1, rows: 5, max: 4000, v: s.descripcion, opt: 1, ph: 'Cómo es la casa, el entorno, cómo llegar…' })}
        <h3>Capacidad</h3>
        <div class="rt-two">${campo('capacidad', 'Personas', { type: 'number', req: 1, min: 1, maxv: 5000, v: s.capacidad, half: 1 })}${campo('habitaciones', 'Habitaciones', { type: 'number', min: 0, maxv: 5000, v: s.habitaciones, half: 1, opt: 1 })}</div>
        <div class="rt-two">${campo('camas', 'Camas', { type: 'number', min: 0, maxv: 10000, v: s.camas, half: 1, opt: 1 })}<div class="half"></div></div>
        <h3>Precio</h3>
        <div class="rt-two">${campo('precioPersona', 'Por persona y noche (€)', { type: 'number', min: 0, maxv: 10000, v: s.precioPersona, half: 1, opt: 1 })}${campo('precioNoche', 'O por noche la casa entera (€)', { type: 'number', min: 0, maxv: 1000000, v: s.precioNoche, half: 1, opt: 1 })}</div>
        ${campo('precio', 'Detalle de precios', { max: 160, v: s.precio, opt: 1, ph: 'Pensión completa incluida. Fianza de 200 €.', help: 'Con el precio por persona o por noche, el organizador verá una estimación al elegir fechas.' })}
        <h3>Servicios y normas</h3>
        ${campo('servicios', 'Servicios (separados por comas)', { max: 600, v: s.servicios, opt: 1, ph: 'Capilla, comedor, cocina, salas, wifi, jardín, aparcamiento, accesible' })}
        <div class="rt-two">${campo('entrada', 'Hora de entrada', { type: 'time', v: s.entrada, half: 1, opt: 1 })}${campo('salida', 'Hora de salida', { type: 'time', v: s.salida, half: 1, opt: 1 })}</div>
        ${campo('normas', 'Normas de la casa', { area: 1, rows: 3, max: 2000, v: s.normas, opt: 1, ph: 'Silencio desde las 23:00, no se permite fumar…' })}
        ${chk('activo', 'Visible en el listado de espacios', { v: s.activo !== false })}
        <p class="eerr" hidden></p><div class="cacts"><button class="btn guard" type="submit">${id ? 'Guardar cambios' : 'Crear y añadir fotos'}</button></div></form>`;
    form(document.getElementById('rt-fe'), async d => {
      d.capacidad = +d.capacidad;
      if (id) { await api('PUT', 'espacios/' + id, d); T('Guardado.'); go('retiros/espacio/' + id); }
      else { const x = await api('POST', 'espacios', d); T('Espacio creado. Ahora añade fotos.'); go('retiros/espacio-editar/' + x.id); }
    });
    el().querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('¿Borrar esta foto?')) return; await act(() => api('DELETE', `espacios/${id}/fotos/${b.dataset.del}`)); vFormEspacio(id); });
    el().querySelectorAll('[data-cov]').forEach(b => b.onclick = async () => { await act(() => api('POST', `espacios/${id}/portada/${b.dataset.cov}`, {}), 'Portada cambiada.'); vFormEspacio(id); });
    const up = document.getElementById('rt-up');
    if (up) up.onchange = async () => {
      const st = document.getElementById('rt-upst'); const fs = [...up.files].slice(0, 12 - s.fotos.length); let n = 0;
      for (const f of fs) { st.textContent = `Subiendo ${++n} de ${fs.length}…`; try { await api('POST', `espacios/${id}/fotos`, undefined, await reduce(f)); } catch (x) { T(e(f.name + ': ' + x.message)); } }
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

  // ---------- mensajes ----------
  async function vMensajes(otro) {
    const g = RID;
    if (!ME) return loginPara();
    const L = await api('GET', 'mensajes');
    const lista = cls => `<div class="rt-convs glass ${cls || ''}">${L.length ? L.map(c => `<a class="rt-conv${String(c.otro) === String(otro) ? ' on' : ''}" href="#retiros/mensajes/${c.otro}"><span class="av">${e(ini(c.nombre))}</span><span class="tx"><b>${e(c.nombre)}</b><small>${e((c.ultimo || '').slice(0, 80))}</small></span>${c.nuevos ? `<i class="nb">${c.nuevos}</i>` : ''}</a>`).join('') : '<p class="rt-small pad">Aún no tienes conversaciones. Escribe a un sacerdote, a un organizador o al responsable de un espacio desde su ficha.</p>'}</div>`;
    if (g !== RID) return;
    if (!otro) { el().innerHTML = `<div class="rhero sm"><p class="eyebrow">Mensajes</p><h1 class="rh1">Tus <em>conversaciones</em></h1><p class="rlead">Sin compartir teléfonos ni emails. Las ves igual en el móvil y en el ordenador.</p></div><div class="rt-chat">${lista()}</div>`; yo(true); return; }
    let ultimo = -1, info = null;
    const denunciar = async () => {
      const m = prompt(`¿Quieres denunciar a ${info ? info.otro.nombre : 'esta persona'}? Cuéntanos qué ha pasado (acoso, spam, suplantación, contenido inapropiado…). Lo revisaremos y podremos leer esta conversación.`, '');
      if (!m) return; await act(() => api('POST', 'reportes', { sobre: +otro, motivo: m, contexto: 'chat' }), 'Gracias. Lo revisaremos lo antes posible.');
    };
    const pinta = async (scroll) => {
      const t = await api('GET', 'mensajes/' + otro); info = t;
      const box = document.getElementById('rt-msgs'); if (!box || g !== RID) return;
      const last = t.mensajes.length ? t.mensajes[t.mensajes.length - 1].id : 0;
      if (last !== ultimo || scroll) {
        ultimo = last;
        const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        box.innerHTML = t.mensajes.length ? t.mensajes.map((m, i) => { const d = new Date(m.creado), p = t.mensajes[i - 1], nd = !p || new Date(p.creado).toDateString() !== d.toDateString(); return `${nd ? `<p class="dsep">${DS[d.getDay()]} ${d.getDate()} ${MESC[d.getMonth()]}</p>` : ''}<div class="msg${m.autor === ME.id ? ' me' : ''}"><p>${nl(m.texto)}</p><small>${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</small></div>`; }).join('') : `<p class="rt-small pad">Escribe el primer mensaje a ${e(t.otro.nombre)}.</p>`;
        if (scroll || abajo) box.scrollTop = box.scrollHeight;
      }
      const h = document.getElementById('rt-th');
      if (h && !h.dataset.ok) {
        h.dataset.ok = 1;
        h.innerHTML = `<a class="ib mob" href="#retiros/mensajes" aria-label="Volver a mensajes">${I.flecha}</a><span class="av">${e(ini(t.otro.nombre))}</span><span class="who"><b>${e(t.otro.nombre)}</b><small>${e(t.otro.roles.filter(r => r !== 'asistente').map(r => ROL[r]).join(' · ') || 'Asistente')}</small></span>${t.otro.roles.includes('cura') ? `<a href="#retiros/cura/${t.otro.id}">Ver agenda</a>` : ''}<button type="button" class="ib" id="rt-rep" aria-label="Denunciar a esta persona" title="Denunciar">${I.bandera}</button>`;
        document.getElementById('rt-rep').onclick = denunciar;
      }
      const f = document.getElementById('rt-send'), np = document.getElementById('rt-np');
      if (f) { f.hidden = !!t.noPuede; np.hidden = !t.noPuede; np.textContent = t.noPuede || ''; }
    };
    el().innerHTML = `<div class="rt-chat two">${lista('side')}<div class="rt-thread glass"><div class="rt-th" id="rt-th"></div><div class="rt-msgs" id="rt-msgs" aria-live="polite"></div>
      <p class="rt-alert sm" id="rt-np" hidden></p>
      <form id="rt-send" class="rt-send"><label class="sr" for="rt-txt">Mensaje</label><textarea id="rt-txt" name="texto" rows="1" maxlength="2000" placeholder="Escribe un mensaje…" required></textarea><button class="btn guard" type="submit">Enviar</button></form></div></div>`;
    await pinta(true); yo(true);
    const ta = document.getElementById('rt-txt');
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !matchMedia('(pointer:coarse)').matches) { ev.preventDefault(); ta.form.requestSubmit(); } });
    form(document.getElementById('rt-send'), async d => { await api('POST', 'mensajes', { para: +otro, texto: d.texto }); ta.value = ''; ta.style.height = ''; await pinta(true); });
    POLL = setInterval(() => { if (!document.getElementById('rt-msgs') || document.hidden) return; pinta(false).catch(() => {}); }, 8000);
  }

  // ---------- panel privado ----------
  // ---------- cartas ----------
  const enlaceCarta = t => location.origin + '/#retiros/carta/' + t;
  const textoWa = (para, titulo, url) => `Hola. ${para} va al retiro «${titulo}» y estamos reuniendo cartas por sorpresa para que las lea allí. Escríbele la tuya en este enlace y pásaselo a quien quieras (¡sin que se entere!): ${url}`;
  const copiar = async (t, ok) => { try { await navigator.clipboard.writeText(t); T(ok || 'Enlace copiado.'); } catch { prompt('Copia el enlace:', t); } };
  const leeArchivo = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('No he podido leer el archivo.')); r.readAsDataURL(f); });
  const fC = s => { const d = new Date(s); return `${d.getDate()} ${MESC[d.getMonth()]} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const kb = n => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

  async function vCarta(token) {     // página pública para escribir (sin cuenta)
    const g = RID, d = await api('GET', 'carta/' + encodeURIComponent(token)), url = enlaceCarta(token), pn = pnom(d.para);
    if (g !== RID) return;
    const compartir = `<div class="rt-acts"><a class="btn guard sm" href="https://wa.me/?text=${encodeURIComponent(textoWa(d.para, d.retiro.titulo, url))}" target="_blank" rel="noopener">${I.chat}Pasar por WhatsApp</a><button type="button" class="btn ghost sm" data-cp>Copiar enlace</button>${navigator.share ? '<button type="button" class="btn ghost sm" data-sh>Compartir…</button>' : ''}</div>`;
    el().innerHTML = `<div class="rt-carta">
      <p class="rt-eyebrow">${I.carta}Una carta para</p><h1 class="rt-h1">${e(d.para)}</h1>
      <p class="rt-pub">${I.cal}${e(d.retiro.titulo)} · ${e(rango(d.retiro.inicio, d.retiro.fin))}${d.retiro.ciudad ? ' · ' + e(d.retiro.ciudad) : ''}</p>
      ${d.cerrado ? vacio(e(d.cerrado)) : `
      <p class="rt-lead">${e(pn)} va a vivir este retiro y allí, por sorpresa, recibirá las cartas de quienes le quieren. Escríbele la tuya: la leerá durante el retiro.</p>
      <p class="rt-alert">🤫 <b>Es una sorpresa.</b> No se lo cuentes a ${e(pn)}.</p>
      <section class="rt-box glass" id="rt-cw"><form id="rt-cf" class="eform">
        ${campo('nombre', 'Tu nombre y apellidos', { req: 1, max: 80, ac: 'name', help: 'Así sabrá de quién es la carta.' })}
        ${campo('texto', 'Tu carta', { area: 1, rows: 12, max: 20000, ph: `Querido/a ${pn}…` })}
        <label class="efld"><span>¿La tienes ya escrita en Word, PDF o en papel? <i>(opcional)</i></span><input type="file" name="archivo" accept=".pdf,.docx,image/jpeg,image/png,image/webp"><small>PDF, Word (.docx) o una foto de la carta. Máximo 1,5 MB.</small></label>
        ${chk('aviso', `Entiendo que ${e(pn)} leerá esta carta cuando el organizador las entregue o al terminar el retiro. El organizador solo ve mi nombre, no lo que escribo. Se guarda hasta 12 meses después del retiro. <a href="legal.html#privacidad" target="_blank">Privacidad</a>`, { req: 1 })}
        <p class="eerr" hidden></p><button class="btn guard" type="submit">${I.carta}Enviar carta</button></form></section>`}
      <section class="rt-box glass"><h3>¿Alguien más quiere escribirle?</h3><p class="rt-small">Pásale este mismo enlace. Cada persona escribe su propia carta.</p>${compartir}</section></div>`;
    const bind = root => { root.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copiar(url)); root.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => navigator.share({ title: 'Una carta para ' + d.para, text: textoWa(d.para, d.retiro.titulo, ''), url }).catch(() => {})); };
    bind(el());
    const f = document.getElementById('rt-cf'); if (!f) return;
    f.querySelector('input[type=file]').onchange = ev => { const x = ev.target.files[0]; if (x && x.size > 1.5e6) { errBox(f, `El archivo pesa ${kb(x.size)} y el máximo es 1,5 MB. Si es un Word con fotos, guárdalo como PDF o escribe la carta aquí.`); ev.target.value = ''; } };
    form(f, async v => {
      const fi = f.querySelector('input[type=file]').files[0], body = { nombre: v.nombre, texto: v.texto, aviso: v.aviso };
      if (fi) body.archivo = { nombre: fi.name, datos: await leeArchivo(fi) };
      await api('POST', 'carta/' + encodeURIComponent(token), body);
      const w = document.getElementById('rt-cw');
      w.innerHTML = `<div class="rt-sent">${I.carta}<h3>Carta enviada</h3><p>${e(pn)} la leerá durante el retiro. Gracias por escribirle.</p><p class="rt-small">¿Conoces a alguien más que quiera escribirle? Pásale el enlace.</p>${compartir}<button type="button" class="lnk" id="rt-otra">Escribir otra carta</button></div>`;
      bind(w); w.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('rt-otra').onclick = () => vCarta(token);
    });
  }

  async function vCartas(insc) {     // lectura, para la cuenta que hizo la inscripción
    const g = RID;
    if (!ME) return loginPara('retiros/cartas/' + insc);
    const d = await api('GET', 'cartas/leer/' + insc), C = d.cartas, base = `/api/r/cartas/leer/${insc}`;
    if (g !== RID) return;
    el().innerHTML = `${volver('retiros/panel', 'Mi panel')}<p class="rt-eyebrow">${I.carta}${C.length} ${C.length === 1 ? 'carta' : 'cartas'}</p><h1 class="rt-h1">Cartas para ${e(d.para)}</h1>
      <p class="rt-pub">${I.cal}${e(d.retiro.titulo)} · ${e(rango(d.retiro.inicio, d.retiro.fin))}</p>
      ${C.length ? `<div class="rt-acts"><a class="btn guard sm" href="${base}/zip" download>${I.bolsa}Descargar todas (zip)</a></div>
      <div class="rt-cartas">${C.map(x => `<article class="rt-cl"><header><b>${e(x.nombre)}</b><small>${e(fC(x.creado))}</small></header>
        ${x.texto ? `<div class="rt-cl-t">${nl(x.texto)}</div>` : ''}
        ${x.adjunto ? (x.adjunto.tipo.startsWith('image/') ? `<a href="${base}/archivo/${x.id}?ver=1" target="_blank" rel="noopener"><img src="${base}/archivo/${x.id}?ver=1" alt="Carta de ${e(x.nombre)}" loading="lazy"></a>` : '') + `<a class="btn ghost sm" href="${base}/archivo/${x.id}" download>${I.bolsa}${e(x.adjunto.nombre)} · ${kb(x.adjunto.bytes)}</a>` : ''}
      </article>`).join('')}</div>
      <p class="rt-small">${I.escudo} Las cartas se guardan aquí hasta 12 meses después del retiro. Descárgalas si quieres conservarlas.</p>` : vacio('Esta vez no ha llegado ninguna carta.')}`;
  }

  async function cartasGestion(r, box) {     // sección del organizador dentro de «Gestionar»
    const g = RID, d = await api('GET', `retiros/${r.id}/cartas`);
    if (g !== RID || !document.body.contains(box)) return;
    const L = d.lista, tot = L.reduce((s, i) => s + i.cartas.filter(x => !x.oculta).length, 0), sin = L.filter(i => i.estado === 'inscrito' && !i.cartas.some(x => !x.oculta)).length;
    box.innerHTML = `<h3>Cartas ${d.abiertas ? '<em class="tag ok">Entregadas</em>' : '<em class="tag">Cerradas</em>'}</h3>
      <p class="rt-small">Cada asistente tiene su enlace. Envíaselo a alguien cercano (padres, pareja, amigos) y que lo vaya pasando: cualquiera con el enlace puede escribirle sin registrarse. Tú ves quién ha escrito, nunca lo que pone. Mientras estén cerradas, el asistente solo ve un candado. Si no las entregas tú, se abren solas al terminar el retiro.</p>
      <div class="rt-stats"><div><b>${tot}</b><span>Cartas recibidas</span></div><div class="${sin ? 'warn' : 'ok'}"><b>${sin}</b><span>Asistentes sin cartas</span></div></div>
      <div class="rt-acts">${d.demo || d.terminado ? '' : d.abiertas ? '<button type="button" class="btn ghost sm" data-abrir="0">Volver a cerrarlas</button>' : `<button type="button" class="btn guard sm" data-abrir="1">${I.carta}Entregar las cartas</button>`}<button type="button" class="btn ghost sm" id="rt-cptodos">Copiar todos los enlaces</button></div>
      ${L.length ? `<ul class="rt-rows">${L.map(i => { const v = i.cartas.filter(x => !x.oculta).length, url = enlaceCarta(i.token); return `<li><span><b>${e(i.asistente)}</b>${i.estado === 'espera' ? ' <em class="tag">Espera</em>' : ''} <em class="tag${v ? ' ok' : ' warn'}">${v} ${v === 1 ? 'carta' : 'cartas'}</em>
        ${i.cartas.length ? `<details><summary>Quién ha escrito</summary><ul class="rt-quien">${i.cartas.map(x => `<li${x.oculta ? ' class="off"' : ''}>${e(x.nombre)}${x.adjunto ? ' · con archivo' : ''} <small>${e(fC(x.creado))}</small> <button type="button" class="lnk" data-oc="${x.id}" data-v="${x.oculta ? 0 : 1}">${x.oculta ? 'Mostrar' : 'Ocultar'}</button></li>`).join('')}</ul></details>` : ''}</span>
        <span><a class="btn ghost sm" href="https://wa.me/?text=${encodeURIComponent(textoWa(i.asistente, r.titulo, url))}" target="_blank" rel="noopener">WhatsApp</a><button type="button" class="btn ghost sm" data-cpl="${e(url)}">Copiar enlace</button><button type="button" class="lnk" data-nuevo="${i.id}">Nuevo enlace</button></span></li>`; }).join('')}</ul>` : '<p class="rt-small">Cuando haya inscritos aparecerán aquí sus enlaces.</p>'}
      <p class="rt-small">${I.escudo} «Ocultar» retira una carta sin leerla (por ejemplo, si no reconoces a quien la firma). «Nuevo enlace» invalida el anterior si ha llegado a quien no debía; las cartas ya escritas se conservan.</p>`;
    const re = () => cartasGestion(r, box);
    box.querySelectorAll('[data-cpl]').forEach(b => b.onclick = () => copiar(b.dataset.cpl));
    document.getElementById('rt-cptodos').onclick = () => copiar(L.map(i => `${i.asistente}: ${enlaceCarta(i.token)}`).join('\n'), 'Enlaces copiados.');
    box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = async () => {
      const abrir = b.dataset.abrir === '1';
      if (abrir && !confirm(`¿Entregar las cartas? Cada asistente podrá leer las suyas en su panel y recibirá un aviso.${sin ? `\n\nOjo: ${sin} ${sin === 1 ? 'asistente no tiene' : 'asistentes no tienen'} ninguna carta todavía.` : ''}`)) return;
      let x; if (await act(async () => { x = await api('POST', `retiros/${r.id}/cartas`, { abrir }); })) { T(abrir ? `Cartas entregadas. Avisados: ${x.avisados}.` : 'Cartas cerradas de nuevo.'); re(); }
    });
    box.querySelectorAll('[data-oc]').forEach(b => b.onclick = async () => { if (await act(() => api('POST', `cartas/${b.dataset.oc}/ocultar`, { oculta: b.dataset.v === '1' }))) re(); });
    box.querySelectorAll('[data-nuevo]').forEach(b => b.onclick = async () => { if (!confirm('¿Crear un enlace nuevo? El anterior dejará de funcionar y tendrás que enviar el nuevo.')) return; if (await act(() => api('POST', `inscripciones/${b.dataset.nuevo}/nuevo-enlace`, {}), 'Enlace nuevo creado.')) re(); });
  }

  // ---------- equipo ----------
  const MINI = m => m || 'Sin ministerio';
  async function equipoGestion(r, box) {
    const g = RID, d = await api('GET', `retiros/${r.id}/equipo`);
    if (g !== RID || !box || !document.body.contains(box)) return;
    const dueno = d.nivel === 'dueno', url = d.token ? location.origin + '/#retiros/equipo/' + d.token : '';
    const grupos = {}; d.lista.forEach(m => { const k = m.rol === 'coordinador' ? 'Coordinación' : MINI(m.ministerio); (grupos[k] = grupos[k] || []).push(m); });
    box.innerHTML = `<h3>Equipo <em class="tag">${d.lista.length + 1} ${d.lista.length ? 'personas' : 'persona'}</em></h3>
      <p class="rt-small">Los servidores se unen con este enlace (hace falta cuenta y ser mayor de edad). <b>Coordinación</b> gestiona el retiro contigo: inscritos, fichas, cartas y habitaciones. <b>Servidores</b> solo ven el día del retiro (llegadas y habitaciones) y, si les das permiso, las alergias y la dieta.</p>
      ${url ? `<div class="rt-acts"><a class="btn guard sm" href="https://wa.me/?text=${encodeURIComponent(`Únete al equipo del retiro «${r.titulo}» en Hoy hay misa: ${url}`)}" target="_blank" rel="noopener">${I.chat}Invitar al equipo</a><button type="button" class="btn ghost sm" data-cpe="${e(url)}">Copiar enlace</button>${dueno ? '<button type="button" class="lnk" data-nuevoeq>Crear enlace nuevo</button>' : ''}</div>` : ''}
      <ul class="rt-rows"><li><span><b>${e(d.organizador.nombre)}</b> <em class="tag ok">Organizador</em></span></li>
      ${Object.keys(grupos).sort().map(k => grupos[k].map(m => `<li><span><b>${e(m.nombre)}</b> <em class="tag${m.rol === 'coordinador' ? ' ok' : ''}">${e(k)}</em>${m.salud && m.rol !== 'coordinador' ? ' <em class="tag warn">Ve alergias</em>' : ''}${m.dieta ? `<br><small>Dieta: ${e(m.dieta)}</small>` : ''}</span>
        <span>${dueno ? `<select data-min="${m.id}" aria-label="Ministerio">${['', ...d.ministerios].map(x => `<option value="${e(x)}"${x === m.ministerio ? ' selected' : ''}>${e(x || 'Ministerio…')}</option>`).join('')}</select>
          <select data-rol="${m.id}" aria-label="Permisos"><option value="servidor"${m.rol === 'servidor' && !m.salud ? ' selected' : ''}>Servidor</option><option value="servidor+salud"${m.rol === 'servidor' && m.salud ? ' selected' : ''}>Servidor + alergias</option><option value="coordinador"${m.rol === 'coordinador' ? ' selected' : ''}>Coordinación</option></select>
          <button type="button" class="lnk" data-saca="${m.id}">Quitar</button>` : ''}${m.yo && !dueno ? `<button type="button" class="lnk" data-saca="${m.id}" data-yo="1">Salir del equipo</button>` : ''}${!m.yo ? `<a class="btn ghost sm" href="#retiros/mensajes/${m.usuario}">Escribir</a>` : ''}</span></li>`).join('')).join('')}</ul>`;
    const re = () => equipoGestion(r, box);
    box.querySelectorAll('[data-cpe]').forEach(b => b.onclick = () => copiar(b.dataset.cpe));
    box.querySelectorAll('[data-nuevoeq]').forEach(b => b.onclick = async () => { if (!confirm('¿Crear un enlace nuevo para el equipo? El anterior dejará de funcionar.')) return; if (await act(() => api('POST', `retiros/${r.id}/nuevo-enlace`, { tipo: 'equipo' }), 'Enlace nuevo creado.')) re(); });
    const guarda = async id => { const m = d.lista.find(x => x.id === +id), rol = box.querySelector(`[data-rol="${id}"]`).value, min = box.querySelector(`[data-min="${id}"]`).value;
      if (await act(() => api('POST', 'equipo/' + id, { rol: rol === 'coordinador' ? 'coordinador' : 'servidor', salud: rol === 'servidor+salud', ministerio: min }), 'Guardado.')) re(); };
    box.querySelectorAll('[data-rol],[data-min]').forEach(x => x.onchange = () => guarda(x.dataset.rol || x.dataset.min));
    box.querySelectorAll('[data-saca]').forEach(b => b.onclick = async () => { if (!confirm(b.dataset.yo ? '¿Salir del equipo de este retiro?' : '¿Quitar a esta persona del equipo?')) return; if (await act(() => api('DELETE', 'equipo/' + b.dataset.saca))) { if (b.dataset.yo) go('retiros/panel'); else re(); } });
  }
  async function vEquipoUnirse(token) {
    const g = RID, d = await api('GET', 'equipo/unirse/' + encodeURIComponent(token)), r = d.retiro;
    if (g !== RID) return;
    if (d.yaEstoy) return go('retiros/dia/' + r.id);
    el().innerHTML = `<div class="rt-carta"><p class="rt-eyebrow">${I.gente}Equipo del retiro</p><h1 class="rt-h1">${e(r.titulo)}</h1><p class="rt-pub">${I.cal}${e(rango(r.inicio, r.fin))} · ${e(r.ciudad)} · organiza ${e(r.organizador.nombre)}</p>
      <p class="rt-lead">Te han invitado a servir en este retiro. Al unirte verás el día del retiro (llegadas, habitaciones) y podrás hablar con el organizador. Él decide tu ministerio y tus permisos.</p>
      ${!ME ? `<section class="rt-box glass"><p>Para unirte necesitas una cuenta (gratis, un minuto).</p><a class="btn guard" href="#retiros/entrar?sig=${encodeURIComponent('retiros/equipo/' + token)}">Entrar o crear cuenta</a></section>`
        : edadDe(ME.nacimiento) < 18 ? vacio('Para formar parte del equipo hay que ser mayor de edad.')
        : `<section class="rt-box glass"><form id="rt-eqf" class="eform">${campo('ministerio', '¿En qué vas a ayudar?', { sel: [['', 'Aún no lo sé'], ...d.ministerios.map(x => [x, x])] })}
          ${campo('dieta', 'Alergias o dieta (para la cocina)', { opt: 1, max: 400, ph: 'p. ej. sin gluten, vegetariano' })}
          ${chk('ok', 'Consiento que el organizador, su equipo y la cocina de la casa conozcan mi dieta o alergias para este retiro. Se borran 30 días después.', { cls: 'small' })}
          <p class="eerr" hidden></p><button class="btn guard" type="submit">Unirme al equipo</button></form></section>`}</div>`;
    const f = document.getElementById('rt-eqf');
    if (f) form(f, async v => { if (v.dieta && !v.ok) throw new Error('Marca el consentimiento o deja vacía la dieta.'); await api('POST', 'equipo/unirse/' + encodeURIComponent(token), v); T('<b>¡Ya eres del equipo!</b>'); go('retiros/dia/' + r.id); });
  }

  // ---------- día del retiro ----------
  const COMIDA_ORDEN = { Desayuno: 0, Comida: 1, Cena: 2 };
  function tablaComidas(cs, total) {
    const dias = {}; cs.forEach(x => { (dias[x.dia] = dias[x.dia] || []).push(x.comida); });
    return `<div class="rt-tablew"><table class="rt-tabla rt-comidas"><thead><tr><th>Día</th><th>Desayuno</th><th>Comida</th><th>Cena</th></tr></thead><tbody>${Object.keys(dias).map(d => `<tr><td><b>${e(fDia(d + 'T12:00'))}</b></td>${['Desayuno', 'Comida', 'Cena'].map(c => `<td>${dias[d].includes(c) ? `<b>${total}</b>` : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  async function vDia(id, tab) {
    const g = RID;
    if (!ME) return loginPara('retiros/dia/' + id);
    const d = await api('GET', `retiros/${id}/dia`), r = d.retiro, gest = GEST(d.nivel);
    if (g !== RID) return;
    tab = ['llegadas', 'habitaciones', 'cocina'].includes(tab) ? tab : 'llegadas';
    const P = d.personas, I_ = P.filter(x => x.tipo === 'i'), H = d.habitaciones;
    const enHab = h => P.filter(x => x.habitacion === h);
    const llegados = I_.filter(x => x.llegada).length;
    let h = `${volver(gest ? 'retiros/gestion/' + id : 'retiros/r/' + id, gest ? 'Gestión del retiro' : 'Ficha del retiro')}<p class="rt-eyebrow">${I.llave}Día del retiro</p><h1 class="rt-h1">${e(r.titulo)}</h1><p class="rt-pub">${I.cal}${e(rango(r.inicio, r.fin))}</p>
      <div class="rt-seg rt-tabs">${[['llegadas', `Llegadas ${llegados}/${I_.length}`], ['habitaciones', 'Habitaciones'], ['cocina', 'Cocina']].map(([k, t]) => `<a href="#retiros/dia/${id}/${k}" aria-pressed="${k === tab}">${t}</a>`).join('')}</div>`;
    if (tab === 'llegadas') {
      h += `<section class="rt-box glass"><div class="rt-prog"><b>${llegados}</b> de ${I_.length} han llegado<div class="bar"><i style="width:${I_.length ? Math.round(llegados / I_.length * 100) : 0}%"></i></div></div>
        <input type="search" id="rt-busca" class="rt-search" placeholder="Buscar por nombre…" autocomplete="off">
        <ul class="rt-rows rt-llegadas">${I_.map(x => `<li data-n="${e(norm2(x.nombre))}" class="${x.llegada ? 'ok' : ''}"><label><input type="checkbox" data-lleg="${x.id}" ${x.llegada ? 'checked' : ''}><span><b>${e(x.nombre)}</b>${x.edad != null ? ` · ${x.edad} años` : ''}${x.habitacion ? ` · ${e((H.find(z => z.id === x.habitacion) || {}).nombre || '')}` : ''}${x.dieta ? `<br><small class="warn">${e(x.dieta)}</small>` : ''}</span></label>${x.llegada ? `<small>${e(x.llegada.slice(11, 16))}</small>` : ''}</li>`).join('') || '<li>No hay inscritos.</li>'}</ul>
        <p class="rt-small">Se actualiza solo cada pocos segundos: podéis marcar llegadas desde varios móviles a la vez.</p></section>`;
    }
    if (tab === 'habitaciones') {
      const sin = P.filter(x => !x.habitacion && (x.tipo === 'i' || x.tipo === 'e'));
      const chip = x => `<button type="button" class="rt-chip${SEL && SEL.tipo === x.tipo && SEL.id === x.id ? ' sel' : ''}" draggable="${gest}" data-p="${x.tipo}:${x.id}">${e(x.nombre)}${x.equipo ? ` <small>${e(x.equipo)}</small>` : x.edad != null ? ` <small>${x.edad}</small>` : ''}</button>`;
      h += `${gest ? `<section class="rt-box glass"><form id="rt-habf" class="eform"><div class="rt-two">${campo('nombre', 'Añadir habitaciones', { req: 1, max: 600, half: 1, ph: 'Hab. 1, Hab. 2, Hab. 3…', help: 'Separa varias con comas.' })}${campo('camas', 'Camas en cada una', { type: 'number', min: 1, maxv: 200, v: 2, half: 1 })}</div><p class="eerr" hidden></p><button class="btn guard sm" type="submit">${I.mas}Añadir</button></form>
        <p class="rt-small">Arrastra cada nombre a su habitación. En el móvil: toca un nombre y luego la habitación.</p></section>` : ''}
        <section class="rt-box glass rt-drop" data-hab="0"><h3>Sin habitación <em class="tag">${sin.length}</em></h3><div class="rt-chips2">${sin.map(chip).join('') || '<small>Todos tienen habitación.</small>'}</div></section>
        <div class="rt-habs">${H.map(x => { const L = enHab(x.id); return `<section class="rt-box glass rt-drop${L.length >= x.camas ? ' full' : ''}" data-hab="${x.id}"><h3>${e(x.nombre)} <em class="tag${L.length >= x.camas ? ' ok' : ''}">${L.length}/${x.camas}</em>${gest ? ` <button type="button" class="lnk" data-borrah="${x.id}">Borrar</button>` : ''}</h3><div class="rt-chips2">${L.map(chip).join('') || '<small>Vacía</small>'}</div></section>`; }).join('') || (gest ? '' : vacio('Todavía no se han repartido habitaciones.'))}</div>`;
    }
    if (tab === 'cocina') {
      const D = P.filter(x => x.dieta);
      h += `<section class="rt-box glass rt-print"><h3>Para la cocina</h3><div class="rt-stats"><div><b>${d.total}</b><span>Personas en total</span></div><div><b>${I_.length}</b><span>Asistentes</span></div><div><b>${d.total - I_.length}</b><span>Equipo, organizador y sacerdote</span></div><div class="${D.length ? 'warn' : ''}"><b>${d.veoSalud ? D.length : '—'}</b><span>Dietas o alergias</span></div></div>
        ${d.comidas.length ? tablaComidas(d.comidas, d.total) : ''}
        <p class="rt-small">Comidas calculadas con el horario del retiro (desayuno 9:00, comida 14:00, cena 21:00). Ajusta con la casa si vuestro horario es distinto.</p>
        <h4>Dietas y alergias</h4>${d.veoSalud ? (D.length ? `<ul class="rt-quien">${D.map(x => `<li><b>${e(x.nombre)}</b>: ${e(x.dieta)}</li>`).join('')}</ul>` : '<p class="rt-small">Nadie ha indicado alergias ni dieta.</p>') : '<p class="rt-small">No tienes permiso para ver alergias. Pídeselo al organizador.</p>'}
        <div class="rt-acts"><button type="button" class="btn ghost sm" onclick="window.print()">Imprimir</button>${gest ? (d.cocinaToken ? `<button type="button" class="btn guard sm" data-cpl="${e(location.origin + '/#retiros/cocina/' + d.cocinaToken)}">Copiar enlace para la casa</button><button type="button" class="lnk" data-coc="0">Dejar de compartir</button>` : '<button type="button" class="btn guard sm" data-coc="1">Compartir con la casa</button>') : ''}</div>
        ${gest ? '<p class="rt-small">El enlace para la casa muestra los números y las dietas con el nombre y la inicial del apellido, sin el resto de la ficha. Deja de funcionar dos días después del retiro.</p>' : ''}</section>`;
    }
    el().innerHTML = h;
    const re = () => { if (g === RID) vDia(id, tab); };
    el().querySelectorAll('[data-cpl]').forEach(b => b.onclick = () => copiar(b.dataset.cpl));
    el().querySelectorAll('[data-coc]').forEach(b => b.onclick = async () => { let x; if (await act(async () => { x = await api('POST', `retiros/${id}/cocina`, { activar: b.dataset.coc === '1' }); })) { if (x.token) copiar(location.origin + '/#retiros/cocina/' + x.token, 'Enlace copiado: envíaselo a la casa.'); re(); } });
    if (tab === 'llegadas') {
      const bs = document.getElementById('rt-busca'); bs.oninput = () => { const q = norm2(bs.value); el().querySelectorAll('.rt-llegadas li[data-n]').forEach(li => li.hidden = q && !li.dataset.n.includes(q)); };
      el().querySelectorAll('[data-lleg]').forEach(c => c.onchange = async () => { if (await act(() => api('POST', `retiros/${id}/llegada`, { id: +c.dataset.lleg, llegado: c.checked }))) { const q = bs.value; await vDia(id, tab); const b2 = document.getElementById('rt-busca'); if (b2 && q) { b2.value = q; b2.oninput(); } } else c.checked = !c.checked; });
      POLL = setInterval(() => { if (!document.hidden && !document.activeElement?.matches('#rt-busca')) re(); }, 10000);
    }
    if (tab === 'habitaciones' && gest) {
      const f = document.getElementById('rt-habf'); form(f, async v => { await api('POST', `retiros/${id}/habitaciones`, v); re(); });
      el().querySelectorAll('[data-borrah]').forEach(b => b.onclick = async () => { if (!confirm('¿Borrar esta habitación? Quienes estén en ella quedarán sin habitación.')) return; if (await act(() => api('DELETE', 'habitaciones/' + b.dataset.borrah))) re(); });
      const asigna = async (p, hab) => { const [tipo, pid] = p.split(':'); SEL = null; if (await act(() => api('POST', `retiros/${id}/asignar`, { tipo, id: +pid, habitacion: +hab || null }))) re(); };
      el().querySelectorAll('[data-p]').forEach(c => {
        c.ondragstart = ev => { ev.dataTransfer.setData('text/plain', c.dataset.p); c.classList.add('drag'); };
        c.onclick = ev => { ev.stopPropagation(); const [tipo, pid] = c.dataset.p.split(':'); SEL = SEL && SEL.tipo === tipo && SEL.id === +pid ? null : { tipo, id: +pid }; el().querySelectorAll('[data-p]').forEach(x => x.classList.toggle('sel', !!SEL && x.dataset.p === `${SEL.tipo}:${SEL.id}`)); el().classList.toggle('rt-eligiendo', !!SEL); };
      });
      el().querySelectorAll('.rt-drop').forEach(z => {
        z.ondragover = ev => { ev.preventDefault(); z.classList.add('over'); }; z.ondragleave = () => z.classList.remove('over');
        z.ondrop = ev => { ev.preventDefault(); z.classList.remove('over'); const p = ev.dataTransfer.getData('text/plain'); if (p) asigna(p, z.dataset.hab); };
        z.onclick = () => { if (SEL) asigna(`${SEL.tipo}:${SEL.id}`, z.dataset.hab); };
      });
    }
  }
  async function vCocina(token) {     // informe público para la casa
    const g = RID, d = await api('GET', 'cocina/' + encodeURIComponent(token));
    if (g !== RID) return;
    el().innerHTML = `<div class="rt-print"><p class="rt-eyebrow">${I.casa}Informe para la cocina</p><h1 class="rt-h1">${e(d.retiro.titulo)}</h1><p class="rt-pub">${I.cal}${e(rango(d.retiro.inicio, d.retiro.fin))}${d.retiro.lugar ? ' · ' + e(d.retiro.lugar) : ''}</p>
      <section class="rt-box glass"><div class="rt-stats"><div><b>${d.total}</b><span>Personas</span></div><div class="${d.dietas.length ? 'warn' : ''}"><b>${d.dietas.length}</b><span>Dietas o alergias</span></div></div>
      ${tablaComidas(d.comidas, d.total)}<h4>Dietas y alergias</h4>${d.dietas.length ? `<ul class="rt-quien">${d.dietas.map(x => `<li><b>${e(x.nombre)}</b>: ${e(x.dieta)}</li>`).join('')}</ul>` : '<p class="rt-small">Nadie ha indicado alergias ni dieta.</p>'}
      <div class="rt-acts"><button type="button" class="btn ghost sm" onclick="window.print()">Imprimir</button></div>
      <p class="rt-small">${I.escudo} Datos de salud: úsalos solo para preparar las comidas de este retiro y no los guardes después.</p></section></div>`;
  }

  // ---------- después del retiro ----------
  const estrellas = (n, campo) => `<div class="rt-stars" role="radiogroup">${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="${campo}" value="${i}"${i === n ? ' checked' : ''}><span aria-label="${i} de 5">★</span></label>`).join('')}</div>`;
  async function vValorar(id) {
    const g = RID;
    if (!ME) return loginPara('retiros/valorar/' + id);
    const r = await api('GET', 'retiros/' + id + (invDe(id) ? '?inv=' + encodeURIComponent(invDe(id)) : ''));
    if (g !== RID) return;
    el().innerHTML = `${volver('retiros/panel', 'Mi panel')}<div class="rt-carta"><p class="rt-eyebrow">${I.estrella}Valorar</p><h1 class="rt-h1">${e(r.titulo)}</h1><p class="rt-pub">${I.cal}${e(rango(r.inicio, r.fin))}</p>
      <section class="rt-box glass"><form id="rt-valf" class="eform">
        <fieldset><legend>¿Qué tal el retiro?</legend>${estrellas(0, 'nota')}${campo('texto', 'Cuéntale al organizador', { area: 1, rows: 4, max: 2000, opt: 1, ph: 'Lo que más te ha ayudado, lo que mejorarías…', help: 'El organizador lo lee de forma anónima: no ve quién lo ha escrito.' })}</fieldset>
        ${r.espacio ? `<fieldset><legend>La casa: ${e(r.espacio.nombre)}</legend>${estrellas(0, 'espNota')}${campo('espTexto', 'Tu opinión sobre la casa', { area: 1, rows: 3, max: 1000, opt: 1, ph: 'Habitaciones, comida, capilla, limpieza…' })}
          ${chk('espPublica', 'Publicar mi opinión sobre la casa en su página (sin mi nombre), para ayudar a otros organizadores.', { cls: 'small' })}</fieldset>` : ''}
        <p class="eerr" hidden></p><button class="btn guard" type="submit">Enviar valoración</button></form></section></div>`;
    form(document.getElementById('rt-valf'), async v => { if (!v.nota) throw new Error('Elige de 1 a 5 estrellas.'); await api('POST', `retiros/${id}/valorar`, v); T('<b>¡Gracias!</b> Tu valoración ayuda a mejorar los próximos retiros.'); go('retiros/panel'); });
  }
  async function vGrupo(id) {
    const g = RID;
    if (!ME) return loginPara('retiros/grupo/' + id);
    const d = await api('GET', `retiros/${id}/grupo`), r = d.retiro;
    if (g !== RID) return;
    const cab = `${volver('retiros/r/' + id, 'Ficha del retiro')}<p class="rt-eyebrow">${I.chat}Grupo del retiro</p><h1 class="rt-h1">${e(r.titulo)}</h1>`;
    if (!d.abierto) { el().innerHTML = cab + vacio('El organizador todavía no ha abierto el grupo de este retiro.'); return; }
    if (!d.miembro) {
      el().innerHTML = cab + `<section class="rt-box glass"><p>Un chat para seguir en contacto con quienes vivisteis el retiro.</p><p class="rt-small">${I.escudo} Si te unes, los demás miembros verán tu nombre y tus mensajes. El organizador puede borrar mensajes y cualquiera puede denunciar uno. Puedes salir cuando quieras.</p><button type="button" class="btn guard" id="rt-unir">Unirme al grupo</button></section>`;
      document.getElementById('rt-unir').onclick = async () => { if (await act(() => api('POST', `retiros/${id}/grupo/unirme`, {}))) vGrupo(id); };
      return;
    }
    let M = d.mensajes, ult = M.length ? M[M.length - 1].id : 0;
    const msg = m => `<div class="rt-msg${m.autor === d.yo ? ' yo' : ''}" data-mid="${m.id}">${m.autor !== d.yo ? `<b>${e(m.nombre)}</b>` : ''}<p>${nl(m.texto)}</p><small>${e(fC(m.creado))}${m.autor === d.yo || d.gestor ? ` · <button type="button" class="lnk" data-borra="${m.id}">Borrar</button>` : ''}${m.autor !== d.yo ? ` · <button type="button" class="lnk" data-denuncia="${m.id}">Denunciar</button>` : ''}</small></div>`;
    el().innerHTML = cab + `<p class="rt-pub">${I.gente}${d.miembros.length} ${d.miembros.length === 1 ? 'miembro' : 'miembros'}: ${e(d.miembros.map(m => pnom(m.nombre)).join(', '))}</p>
      <section class="rt-box glass rt-grupo"><div class="rt-hilo" id="rt-hilo">${M.map(msg).join('') || '<p class="rt-small" id="rt-vacio">Todavía no hay mensajes. ¡Rompe el hielo!</p>'}</div>
      <form id="rt-gf" class="rt-escribe"><textarea name="texto" rows="2" maxlength="2000" required placeholder="Escribe al grupo…"></textarea><button class="btn guard" type="submit">Enviar</button></form></section>
      <button type="button" class="lnk" id="rt-salir">Salir del grupo</button>`;
    const hilo = document.getElementById('rt-hilo'); hilo.scrollTop = hilo.scrollHeight;
    const bind = () => {
      hilo.querySelectorAll('[data-borra]').forEach(b => b.onclick = async () => { if (!confirm('¿Borrar este mensaje?')) return; if (await act(() => api('DELETE', 'grupo/mensajes/' + b.dataset.borra))) b.closest('.rt-msg').remove(); });
      hilo.querySelectorAll('[data-denuncia]').forEach(b => b.onclick = async () => { const m = M.find(x => x.id === +b.dataset.denuncia); const mo = prompt('¿Por qué denuncias este mensaje? Lo revisaremos.', ''); if (!mo) return; await act(() => api('POST', 'reportes', { sobre: m.autor, motivo: mo, contexto: `Grupo del retiro «${r.titulo}» (#${id}): ${m.texto}` }), 'Denuncia enviada. Gracias.'); });
    };
    bind();
    const tira = async () => { const x = await api('GET', `retiros/${id}/grupo?desde=${ult}`).catch(() => null); if (!x || g !== RID || !x.mensajes || !x.mensajes.length) return; const v = document.getElementById('rt-vacio'); if (v) v.remove(); M = M.concat(x.mensajes); ult = M[M.length - 1].id; const abajo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80; hilo.insertAdjacentHTML('beforeend', x.mensajes.map(msg).join('')); bind(); if (abajo) hilo.scrollTop = hilo.scrollHeight; };
    const f = document.getElementById('rt-gf');
    f.texto.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey && window.matchMedia('(pointer:fine)').matches) { ev.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async ev => { ev.preventDefault(); const t = f.texto.value.trim(); if (!t) return; f.texto.value = ''; if (!(await act(() => api('POST', `retiros/${id}/grupo`, { texto: t })))) f.texto.value = t; await tira(); hilo.scrollTop = hilo.scrollHeight; };
    document.getElementById('rt-salir').onclick = async () => { if (!confirm('¿Salir del grupo? Podrás volver a unirte.')) return; if (await act(() => api('POST', `retiros/${id}/grupo/unirme`, { salir: true }))) go('retiros/r/' + id); };
    POLL = setInterval(() => { if (!document.hidden) tira(); }, 8000);
  }

  async function vPanel(tab) {
    const g = RID;
    if (!ME) return loginPara('retiros/panel');
    await yo(true);
    const P = await api('GET', 'panel'), ics = location.origin + '/api/r/ics/u/' + ME.ics + '.ics';
    const tabs = [['inicio', 'Resumen']].concat(has('organizador') ? [['organizador', 'Organizador']] : [], has('cura') || pend('cura') ? [['cura', 'Sacerdote']] : [], has('espacio') || pend('espacio') ? [['espacio', 'Espacios']] : [], [['cuenta', 'Cuenta']]);
    if (!tabs.some(t => t[0] === tab)) tab = 'inicio';
    const sec = (t, h, id) => `<section class="rt-box glass"${id ? ` id="${id}"` : ''}>${t ? `<h3>${t}</h3>` : ''}${h}</section>`;
    const lst = (L, f, v) => L && L.length ? `<div class="rt-list">${L.map(f).join('')}</div>` : `<p class="rt-small">${v}</p>`;
    const pendTxt = p => `<p class="rt-alert">Tu perfil de ${p === 'cura' ? 'sacerdote' : 'espacio'} está <b>pendiente de verificación</b>. Lo revisamos en uno o dos días y te avisamos. Mientras tanto puedes completar tu perfil.</p>`;
    let h = '';
    if (tab === 'inicio') {
      const avisos = [];
      if ((P.invitaciones || []).length) avisos.push(`<a href="#retiros/panel/cura">${P.invitaciones.length} ${P.invitaciones.length > 1 ? 'invitaciones' : 'invitación'} a retiros esperan tu respuesta</a>`);
      if ((P.ofrecimientos || []).length) avisos.push(`<a href="#retiros/panel/organizador">${P.ofrecimientos.length} ${P.ofrecimientos.length > 1 ? 'sacerdotes se ofrecen' : 'sacerdote se ofrece'} para tus retiros</a>`);
      const rp = (P.reservasEspacios || []).filter(x => x.estado === 'pendiente').length; if (rp) avisos.push(`<a href="#retiros/panel/espacio">${rp} ${rp > 1 ? 'solicitudes' : 'solicitud'} de reserva por responder</a>`);
      h += avisos.length ? `<div class="rt-avisos">${avisos.map(a => `<p>${I.reloj}${a}</p>`).join('')}</div>` : '';
      h += sec('Mis inscripciones', lst(P.inscripciones, r => tarjetaRetiro(r, `<p class="rt-small">Plaza de ${e(r.asistente)} ${r.inscEstado === 'espera' ? '<em class="tag">Lista de espera</em>' : '<em class="tag ok">Confirmada</em>'}</p>`), 'No estás inscrito en ningún retiro. <a href="#retiros">Busca uno</a>.'));
      if ((P.valorar || []).length) h += sec('¿Qué tal fue?', `<ul class="rt-rows">${P.valorar.map(x => `<li><span>${I.estrella}<b>${e(x.titulo)}</b><br><small>${e(rango(x.inicio, x.fin))}</small></span><a class="btn guard sm" href="#retiros/valorar/${x.id}">Valorar</a></li>`).join('')}</ul>`);
      if ((P.equipo || []).length) h += sec('Equipos en los que sirves', `<ul class="rt-rows">${P.equipo.map(x => `<li><span><b>${e(x.titulo)}</b> <em class="tag${x.rol === 'coordinador' ? ' ok' : ''}">${x.rol === 'coordinador' ? 'Coordinación' : e(x.ministerio || 'Servidor')}</em><br><small>${e(rango(x.inicio, x.fin))} · organiza ${e(x.organizador.nombre)}</small></span><span>${GEST(x.rol) ? `<a class="btn guard sm" href="#retiros/gestion/${x.id}">Gestionar</a>` : ''}<a class="btn ghost sm" href="#retiros/dia/${x.id}">Día del retiro</a></span></li>`).join('')}</ul>`);
      if ((P.grupos || []).length) h += sec('Grupos', `<ul class="rt-rows">${P.grupos.map(x => `<li><span>${I.chat}<b>${e(x.titulo)}</b><br><small>${x.n} ${x.n === 1 ? 'mensaje' : 'mensajes'}</small></span><a class="btn ghost sm" href="#retiros/grupo/${x.id}">Abrir</a></li>`).join('')}</ul>`);
      if ((P.cartas || []).length) h += sec('Cartas', `<ul class="rt-rows">${P.cartas.map(x => x.abiertas
        ? `<li><span>${I.carta}<b>${x.n} ${x.n === 1 ? 'carta' : 'cartas'}</b> para ${e(x.asistente)}<br><small>${e(x.retiro.titulo)}</small></span>${x.n ? `<span><a class="btn guard sm" href="#retiros/cartas/${x.insc}">Leer</a><a class="btn ghost sm" href="/api/r/cartas/leer/${x.insc}/zip" download>Descargar (zip)</a></span>` : ''}</li>`
        : `<li class="rt-lock"><span>${I.candado}<b>Cartas para ${e(x.asistente)}</b><br><small>${e(x.retiro.titulo)} · se abrirán cuando el organizador las entregue o al terminar el retiro</small></span></li>`).join('')}</ul>`);
      h += sec('Lleva tus retiros a tu calendario', `<p class="rt-small">Suscríbete una vez y tus inscripciones, los retiros que organizas o acompañas y tus reservas aparecerán solos en el calendario de tu móvil. Si algo cambia, se actualiza.</p>
        <div class="rt-acts"><a class="btn guard sm" href="${ics.replace(/^https?:/, 'webcal:')}">${I.cal}iPhone, Mac u Outlook</a><a class="btn ghost sm" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(ics.replace(/^https?:/, 'webcal:'))}" target="_blank" rel="noopener">Google Calendar</a><button type="button" class="btn ghost sm" id="rt-cpics">Copiar enlace</button></div>
        <p class="rt-small">${I.escudo} Este enlace es personal: no lo compartas.</p>`);
      const faltan = ['organizador', 'cura', 'espacio'].filter(p => !has(p) && !pend(p));
      if (faltan.length && edadDe(ME.nacimiento) >= 18) h += sec('¿También organizas, eres sacerdote o tienes un espacio?', `<p class="rt-small">Con la misma cuenta puedes tener varios perfiles.</p><div class="rt-acts">${faltan.map(p => `<a class="btn ghost sm" href="#retiros/panel/cuenta">${I.mas}${ROLX[p][0]}</a>`).join('')}</div>`);
    }
    if (tab === 'organizador') {
      const s = P.stats || {}, act2 = (P.retiros || []).filter(r => r.estado === 'publicado');
      h += `<div class="rt-stats"><div><b>${act2.length}</b><span>Retiros activos</span></div><div><b>${s.inscritos || 0}</b><span>Inscritos</span></div><div><b>${s.espera || 0}</b><span>En espera</span></div><div><b>${s.sinPagar || 0}</b><span>Pagos pendientes</span></div><div class="${act2.some(r => !r.cura) ? 'warn' : ''}"><b>${act2.filter(r => !r.cura).length}</b><span>Sin sacerdote</span></div><div><b>${s.menores || 0}</b><span>Menores</span></div></div>`;
      if ((P.ofrecimientos || []).length) h += sec('Sacerdotes que se ofrecen', `<ul class="rt-rows">${P.ofrecimientos.map(o => `<li><span><a href="#retiros/cura/${o.cura}"><b>${e(o.nombre)}</b></a> para <a href="#retiros/gestion/${o.retiro}">${e(o.titulo)}</a></span><span><button class="btn guard sm" data-pet="${o.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${o.id}" data-ac="0">No, gracias</button></span></li>`).join('')}</ul>`);
      h += sec('Mis retiros', `<a class="btn guard sm" href="#retiros/nuevo">${I.mas}Crear retiro</a>` + lst(P.retiros, r => tarjetaRetiro(r, '', 'retiros/gestion/' + r.id), 'Todavía no has publicado retiros.'));
      if ((P.invitacionesEnviadas || []).length) h += sec('Invitaciones enviadas', `<ul class="rt-rows">${P.invitacionesEnviadas.map(o => `<li><span><b>${e(o.nombre)}</b> · ${e(o.titulo)} <em class="tag">Esperando respuesta</em></span><a class="btn ghost sm" href="#retiros/mensajes/${o.cura}">Escribir</a></li>`).join('')}</ul>`);
      const est = { pendiente: 'Pendiente', confirmada: 'Confirmada', rechazada: 'Rechazada', cancelada: 'Cancelada' };
      h += sec('Reservas de espacios', (P.reservas || []).length ? `<ul class="rt-rows">${P.reservas.map(x => `<li><span><a href="#retiros/espacio/${x.espacio}"><b>${e(x.nombre)}</b></a> · ${e(rango(x.inicio, x.fin))} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${est[x.estado] || x.estado}</em></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes reservas. <a href="#retiros/espacios">Busca un espacio</a>.</p>');
      if ((P.pasados || []).length) h += sec('Retiros pasados', lst(P.pasados, r => tarjetaRetiro(r, '', 'retiros/gestion/' + r.id), ''));
    }
    if (tab === 'cura') {
      if (pend('cura')) h += pendTxt('cura');
      const L = P.disponibilidad || [], C = P.confirmados || [];
      if (!CALM) CALM = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      h += sec('Invitaciones pendientes', (P.invitaciones || []).length ? `<ul class="rt-rows">${P.invitaciones.map(i => `<li><span><a href="#retiros/r/${i.retiro}"><b>${e(i.titulo)}</b></a><br><small>${e(rango(i.inicio, i.fin))} · ${e(i.ciudad)} · de ${e(i.organizador)}</small></span><span><button class="btn guard sm" data-pet="${i.id}" data-ac="1">Aceptar</button><button class="btn ghost sm" data-pet="${i.id}" data-ac="0">No puedo</button><a class="btn ghost sm" href="#retiros/mensajes/${i.org}">Hablar</a></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes invitaciones pendientes.</p>');
      h += `<div class="rt-cols"><div class="rt-main">${sec('Mi agenda', `<p class="rt-small">Marca cuándo puedes acompañar retiros (verde) y cuándo no (rojo). Los retiros que aceptas se bloquean solos. Los organizadores ven tus huecos, nunca tu email ni tu teléfono.</p>
        <form id="rt-disp" class="eform"><div class="rt-seg sm"><button type="button" data-tipo="libre" aria-pressed="true">Disponible</button><button type="button" data-tipo="ocupado" aria-pressed="false">No disponible</button></div><input type="hidden" name="tipo" value="libre">
        <div class="rt-two">${campo('desde', 'Desde el día', { type: 'date', req: 1, min: hoyS(), half: 1 })}${campo('hasta', 'Hasta el día', { type: 'date', req: 1, min: hoyS(), half: 1 })}</div>
        <details><summary>Solo unas horas</summary><div class="rt-two">${campo('hIni', 'Desde las', { type: 'time', half: 1 })}${campo('hFin', 'Hasta las', { type: 'time', half: 1 })}</div></details>
        ${campo('nota', 'Nota', { opt: 1, max: 200, ph: 'Solo fines de semana, zona Madrid…' })}<p class="eerr" hidden></p><button class="btn guard" type="submit">Añadir a mi agenda</button></form>
        ${L.length ? `<ul class="rt-rows">${L.map(d => `<li><span><em class="tag${d.tipo === 'libre' ? ' ok' : ' no'}">${d.tipo === 'libre' ? 'Disponible' : 'No disponible'}</em> <b>${e(rango(d.inicio, d.fin))}</b>${d.nota ? ' · ' + e(d.nota) : ''}</span><button class="lnk" data-disp="${d.id}">Borrar</button></li>`).join('')}</ul>` : ''}`, 'disp')}
        ${sec('Retiros que acompañas', lst(C, r => tarjetaRetiro(r), 'Todavía no tienes retiros confirmados.'))}</div>
        <aside class="rt-side glass" id="rt-agcal"></aside></div>`;
      if (has('cura')) h += sec('', `<p class="rt-small">Tu perfil público: <a href="#retiros/cura/${ME.id}">ver cómo te ven los organizadores</a>. Para editar tu presentación y tu diócesis, ve a <a href="#retiros/panel/cuenta">Cuenta</a>.</p>`);
    }
    if (tab === 'espacio') {
      if (pend('espacio')) h += pendTxt('espacio');
      const R = P.reservasEspacios || [], pendR = R.filter(x => x.estado === 'pendiente'), conf = R.filter(x => x.estado !== 'pendiente');
      h += `<div class="rt-stats"><div><b>${(P.espacios || []).length}</b><span>Espacios</span></div><div class="${pendR.length ? 'warn' : ''}"><b>${pendR.length}</b><span>Solicitudes</span></div><div><b>${conf.filter(x => x.estado === 'confirmada').length}</b><span>Reservas confirmadas</span></div></div>`;
      h += sec(`Solicitudes de reserva${pendR.length ? ` (${pendR.length})` : ''}`, pendR.length ? `<ul class="rt-rows">${pendR.map(x => `<li><span><b>${e(x.nombre)}</b> · ${e(rango(x.inicio, x.fin))} · ${e(x.quien)}${x.personas ? ` · ${x.personas} personas` : ''}${x.mensaje ? `<br><small>${e(x.mensaje)}</small>` : ''}</span><span><button class="btn guard sm" data-res="${x.id}" data-a="confirmar">Confirmar</button><button class="btn ghost sm" data-res="${x.id}" data-a="rechazar">Rechazar</button><a class="btn ghost sm" href="#retiros/mensajes/${x.quien_id}">Escribir</a></span></li>`).join('')}</ul>` : '<p class="rt-small">No tienes solicitudes pendientes.</p>');
      h += sec('Mis espacios', `<a class="btn guard sm" href="#retiros/espacio-nuevo">${I.mas}Publicar espacio</a>${(P.espacios || []).length ? `<div class="rt-mysp">${P.espacios.map(s => `<div class="rt-myrow"><div class="ph">${s.portada ? `<img src="${fotoUrl(s.portada)}" alt="">` : I.casa}</div><div class="bd"><b>${e(s.nombre)}</b><small>${e(s.ciudad)} · ${s.capacidad} personas · ${s.nfotos} fotos ${s.activo ? '' : '<em class="tag">Oculto</em>'}</small><small>${precioCab(s)}</small></div><div class="ac"><a class="btn ghost sm" href="#retiros/espacio/${s.id}">Calendario y reservas</a><a class="btn ghost sm" href="#retiros/espacio-editar/${s.id}">Editar, precios y fotos</a></div></div>`).join('')}</div>` : '<p class="rt-small">Todavía no has publicado ningún espacio.</p>'}`);
      h += sec('Próximas reservas', conf.length ? `<ul class="rt-rows">${conf.map(x => `<li><span><b>${e(x.nombre)}</b> · ${e(rango(x.inicio, x.fin))} · ${x.estado === 'bloqueo' ? 'Bloqueado' : e(x.quien)} <em class="tag${x.estado === 'confirmada' ? ' ok' : ''}">${x.estado === 'bloqueo' ? 'Bloqueo' : 'Confirmada'}</em></span><a class="btn ghost sm" href="#retiros/espacio/${x.espacio}">Ver</a></li>`).join('')}</ul>` : '<p class="rt-small">No hay reservas próximas.</p>');
    }
    if (tab === 'cuenta') {
      const mayor = edadDe(ME.nacimiento) >= 18;
      h += sec('Mis perfiles', `<ul class="rt-perfiles">${['asistente', 'organizador', 'cura', 'espacio'].map(p => `<li class="${has(p) ? 'on' : pend(p) ? 'pend' : ''}"><div><b>${ROLX[p][0]}</b><small>${ROLX[p][1]}</small></div>${has(p) ? '<em class="tag ok">Activo</em>' : pend(p) ? '<em class="tag">Pendiente de verificar</em>' : mayor ? `<button type="button" class="btn ghost sm" data-perfil="${p}">Activar</button>` : '<em class="tag">Solo mayores de edad</em>'}</li>`).join('')}</ul>
        ${!has('cura') && !pend('cura') && mayor ? `<div id="rt-curadio" hidden>${campo('diocesis', 'Tu diócesis o comunidad', { max: 120, v: ME.diocesis })}</div>` : ''}
        <p class="rt-small">Los perfiles de sacerdote y de espacio los revisamos antes de mostrarlos, para que nadie se haga pasar por otro.</p>`);
      h += sec('Mi perfil', `<form id="rt-perf" class="eform">${campo('nombre', 'Nombre', { req: 1, max: 80, v: ME.nombre, ac: 'name' })}<div class="rt-two">${campo('ciudad', 'Ciudad', { max: 80, v: ME.ciudad, half: 1 })}${has('cura') || pend('cura') ? campo('diocesis', 'Diócesis o comunidad', { max: 120, v: ME.diocesis, half: 1 }) : ''}</div>
        ${has('cura') || pend('cura') || has('organizador') || has('espacio') || pend('espacio') ? campo('bio', has('cura') || pend('cura') ? 'Presentación (qué retiros acompañas, idiomas, zona…)' : 'Presentación', { area: 1, rows: 3, max: 1500, v: ME.bio, opt: 1 }) : ''}
        <details><summary>Cambiar contraseña</summary>${campo('actual', 'Contraseña actual', { type: 'password', ac: 'current-password' })}${campo('pass', 'Nueva contraseña', { type: 'password', ac: 'new-password', ph: 'Mínimo 8 caracteres' })}<p class="rt-small">Al cambiarla, se cerrará la sesión en tus otros dispositivos.</p></details>
        <p class="eerr" hidden></p><div class="cacts"><button class="btn guard sm" type="submit">Guardar</button></div></form>`);
      h += sec('Sesión y dispositivos', `<p class="rt-small">${I.ok} Tu cuenta está guardada en nuestro servidor: entra con el mismo email y contraseña en el móvil, la tablet o el ordenador y verás lo mismo (mensajes, inscripciones, reservas). La sesión dura 30 días en cada dispositivo.</p>
        <div class="rt-acts"><button class="btn ghost sm" type="button" id="rt-salir">Cerrar sesión aquí</button><button class="btn ghost sm" type="button" id="rt-salirt">Cerrar sesión en todos los dispositivos</button></div>`);
      h += sec('Privacidad', `<p class="rt-small">Tu email, tu fecha de nacimiento y tu contraseña nunca se muestran. <a href="legal.html#privacidad" target="_blank" rel="noopener">Política de privacidad</a>.</p>
        <div class="rt-acts"><a class="btn ghost sm" href="/api/r/auth/mis-datos" download>Descargar mis datos</a></div>
        <details class="rt-danger"><summary>Borrar mi cuenta</summary><form id="rt-borrar" class="eform"><p class="rt-small">Se borran tu perfil, tus inscripciones y tu agenda. Si organizas retiros, se cancelarán y se avisará a los inscritos. No se puede deshacer.</p>${campo('pass', 'Tu contraseña', { type: 'password', req: 1, ac: 'current-password' })}<p class="eerr" hidden></p><button class="btn ghost sm" type="submit">Borrar definitivamente</button></form></details>`);
    }
    if (g !== RID) return;
    el().innerHTML = `<div class="rt-prof top"><span class="av lg">${e(ini(ME.nombre))}</span><div><p class="eyebrow">${e(ME.roles.filter(r => r !== 'asistente').map(r => ROL[r]).join(' · ') || 'Asistente')}</p><h1 class="rt-h1">Hola, ${e(pnom(ME.nombre))}</h1><p class="rt-pub">${e(ME.email)}</p></div></div>
      <nav class="rt-ptabs" aria-label="Secciones del panel">${tabs.map(([k, t]) => `<a href="#retiros/panel/${k}" class="${k === tab ? 'on' : ''}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>${h}`;
    el().querySelectorAll('[data-pet]').forEach(b => b.onclick = async () => { await act(() => api('POST', `peticiones/${b.dataset.pet}/responder`, { acepta: b.dataset.ac === '1' }), b.dataset.ac === '1' ? '<b>Confirmado.</b> Ya está en vuestros calendarios.' : 'Respuesta enviada.'); vPanel(tab); });
    el().querySelectorAll('[data-res]').forEach(b => b.onclick = async () => { const a = b.dataset.a; let m = ''; if (a !== 'confirmar') { m = prompt('Motivo (se enviará por mensaje):', ''); if (m === null) return; } await act(() => api('POST', `reservas/${b.dataset.res}/${a}`, { mensaje: m }), a === 'confirmar' ? 'Reserva confirmada.' : 'Hecho.'); vPanel(tab); });
    el().querySelectorAll('[data-disp]').forEach(b => b.onclick = async () => { await act(() => api('DELETE', 'disponibilidad/' + b.dataset.disp)); vPanel(tab); });
    el().querySelectorAll('[data-perfil]').forEach(b => b.onclick = async () => {
      const p = b.dataset.perfil, dio = document.getElementById('rt-curadio');
      if (p === 'cura' && dio && dio.hidden) { dio.hidden = false; b.textContent = 'Confirmar'; dio.querySelector('input').focus(); return; }
      const d = { perfil: p }; if (p === 'cura' && dio) d.diocesis = dio.querySelector('input').value;
      if (await act(() => api('POST', 'auth/perfiles', d), p === 'organizador' ? 'Perfil de organizador activado.' : 'Solicitud enviada. Te avisaremos cuando esté verificado.')) { await yo(true); vPanel(p === 'organizador' ? 'organizador' : p === 'cura' ? 'cura' : p === 'espacio' ? 'espacio' : tab); }
    });
    const cp = document.getElementById('rt-cpics'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(ics); T('Enlace copiado.'); } catch (x) { prompt('Copia este enlace:', ics); } };
    const fd = document.getElementById('rt-disp');
    if (fd) {
      fd.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => { fd.tipo.value = b.dataset.tipo; fd.querySelectorAll('[data-tipo]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
      fd.desde.onchange = () => { if (!fd.hasta.value || fd.hasta.value < fd.desde.value) fd.hasta.value = fd.desde.value; };
      form(fd, async d => { await api('POST', 'disponibilidad', { tipo: d.tipo, inicio: d.desde + 'T' + (d.hIni || '00:00'), fin: d.hasta + 'T' + (d.hFin || '23:59'), nota: d.nota }); T('Añadido a tu agenda.'); vPanel('cura'); });
      const ag = document.getElementById('rt-agcal'), L = P.disponibilidad || [], C = P.confirmados || [];
      const pc = () => {
        ag.innerHTML = '<h3>Vista del mes</h3>' + mesGrid(CALM.getFullYear(), CALM.getMonth(), k => {
          if (C.some(r => r.inicio.slice(0, 10) <= k && r.fin.slice(0, 10) >= k)) return { cls: 'busy', t: 'Retiro confirmado' };
          if (L.some(d => d.tipo === 'ocupado' && d.inicio.slice(0, 10) <= k && d.fin.slice(0, 10) >= k)) return { cls: 'busy', t: 'No disponible' };
          if (L.some(d => d.tipo === 'libre' && d.inicio.slice(0, 10) <= k && d.fin.slice(0, 10) >= k)) return { cls: 'free', t: 'Disponible' };
          return null;
        }, { mini: 1 }) + '<p class="rt-leg"><span><i class="free"></i>Disponible</span> <span><i class="busy"></i>Ocupado</span></p><p class="rt-small">Toca un día para rellenar las fechas.</p>';
        bindCal(pc, ag);
        ag.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { const k = b.dataset.dia; if (k < hoyS()) return; if (!fd.desde.value || (fd.hasta.value && fd.hasta.value !== fd.desde.value) || k < fd.desde.value) { fd.desde.value = fd.hasta.value = k; } else fd.hasta.value = k; fd.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      };
      pc();
    }
    const fp = document.getElementById('rt-perf'); if (fp) form(fp, async d => { await api('PUT', 'auth/perfil', d); await yo(true); T('Perfil guardado.'); vPanel('cuenta'); });
    const fbo = document.getElementById('rt-borrar'); if (fbo) form(fbo, async d => { await api('POST', 'auth/borrar', d); ME = null; MEP = null; badge(0); T('Cuenta borrada.'); go('retiros'); });
    const bs = document.getElementById('rt-salir'); if (bs) bs.onclick = async () => { await api('POST', 'auth/salir', {}).catch(() => {}); ME = null; MEP = null; badge(0); T('Has cerrado sesión.'); go('retiros'); };
    const bst = document.getElementById('rt-salirt'); if (bst) bst.onclick = async () => { if (!confirm('¿Cerrar la sesión en todos tus dispositivos?')) return; await api('POST', 'auth/salir-todo', {}).catch(() => {}); ME = null; MEP = null; badge(0); T('Sesión cerrada en todos los dispositivos.'); go('retiros'); };
  }

  function vEntrar(qs) {
    const g = RID;
    const p = new URLSearchParams(qs), sig = p.get('sig') || 'retiros', alta = p.get('alta');
    let modo = alta ? 'alta' : 'login', rol = ROLX[alta] ? alta : 'asistente';
    const maxNac = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 14); return ymd(d); })();
    const pinta = () => {
      if (g !== RID) return;
      el().innerHTML = `<div class="rt-auth glass"><div class="rt-seg" role="tablist"><button type="button" role="tab" aria-selected="${modo === 'login'}" data-m="login">Iniciar sesión</button><button type="button" role="tab" aria-selected="${modo === 'alta'}" data-m="alta">Crear cuenta</button></div>
      ${modo === 'login' ? `<h1 class="rt-h1">Bienvenido de nuevo</h1><form id="rt-log" class="eform">${campo('email', 'Email', { type: 'email', req: 1, max: 160, ac: 'email' })}${campo('pass', 'Contraseña', { type: 'password', req: 1, ac: 'current-password' })}<p class="eerr" hidden></p><button class="btn guard wide" type="submit">Entrar</button></form>
        <p class="rt-small">Una sola cuenta para el móvil y el ordenador. ¿Has olvidado la contraseña? Escríbenos a <a href="mailto:juanarenduelesb@gmail.com?subject=Hoy%20hay%20misa%3A%20contrase%C3%B1a">juanarenduelesb@gmail.com</a> desde el email de tu cuenta y te damos una nueva.</p>`
      : `<h1 class="rt-h1">Crea tu cuenta</h1><p class="rt-small">Elige cómo vas a usar la web. Después puedes añadir más perfiles a la misma cuenta.</p><div class="rt-roles">${Object.entries(ROLX).map(([k, [t, d]]) => `<button type="button" class="rt-role${k === rol ? ' on' : ''}" data-rol="${k}" aria-pressed="${k === rol}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        <form id="rt-alta" class="eform">${campo('nombre', rol === 'espacio' ? 'Nombre del responsable o de la entidad' : rol === 'cura' ? 'Nombre como quieres que aparezca (p. ej. «P. Juan García»)' : 'Nombre y apellidos', { req: 1, max: 80, ac: 'name' })}
          ${campo('email', 'Email (no se muestra a nadie)', { type: 'email', req: 1, max: 160, ac: 'email' })}${campo('pass', 'Contraseña', { type: 'password', req: 1, ac: 'new-password', ph: 'Mínimo 8 caracteres' })}
          <div class="rt-two">${campo('nacimiento', 'Fecha de nacimiento', { type: 'date', req: 1, maxv: maxNac, half: 1, help: rol === 'asistente' ? 'Desde 14 años. A los menores de 14 los inscribe su padre, madre o tutor.' : 'Solo mayores de edad.' })}${campo('ciudad', 'Ciudad', { max: 80, half: 1, opt: 1 })}</div>
          ${rol === 'cura' ? campo('diocesis', 'Diócesis o comunidad', { max: 120, req: 1 }) + campo('bio', 'Presentación', { area: 1, rows: 3, max: 1500, opt: 1, ph: 'Qué tipo de retiros acompañas, zona, idiomas…' }) : ''}
          ${rol === 'cura' || rol === 'espacio' ? '<p class="rt-small">Revisaremos tu perfil antes de que aparezca en la web, para que nadie se haga pasar por otro.</p>' : ''}
          ${chk('acepto', 'He leído y acepto las <a href="legal.html#terminos" target="_blank" rel="noopener">condiciones de uso</a> y la <a href="legal.html#privacidad" target="_blank" rel="noopener">política de privacidad</a>. Si tengo entre 14 y 17 años, mis padres o tutores saben que uso la web.', { req: 1, cls: 'decl' })}
          <p class="eerr" hidden></p><button class="btn guard wide" type="submit">Crear cuenta</button></form>`}</div>`;
      el().querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modo = b.dataset.m; pinta(); });
      el().querySelectorAll('[data-rol]').forEach(b => b.onclick = () => { rol = b.dataset.rol; pinta(); });
      const fin = async () => { await yo(true); T(`<b>¡Hola, ${e(pnom(ME.nombre))}!</b>`); go(sig.startsWith('retiros') ? sig : 'retiros'); };
      const fl = document.getElementById('rt-log'); if (fl) form(fl, async d => { await api('POST', 'auth/login', d); await fin(); });
      const fa = document.getElementById('rt-alta'); if (fa) form(fa, async d => { d.rol = rol; await api('POST', 'auth/registro', d); await fin(); });
    };
    pinta();
  }

  // ---------- enrutado ----------
  // ---------- en revisión: la sección se ve pero no se puede usar ----------
  let PREVIA = ''; try { PREVIA = localStorage.getItem('rt-previa') || ''; } catch {}
  {
    const m = location.hash.match(/[?&]previa=([^&]+)/);
    if (m) { PREVIA = decodeURIComponent(m[1]); try { localStorage.setItem('rt-previa', PREVIA); } catch {} history.replaceState(null, '', location.hash.replace(/[?&]previa=[^&]+/, '')); }
  }
  function candado() {
    const v = document.getElementById('v-retiros'); if (!v) return;
    v.classList.toggle('rt-cerrado', !PREVIA);
    let c = document.getElementById('rt-candado');
    if (PREVIA) { if (c) c.remove(); document.getElementById('rt')?.removeAttribute('inert'); return; }
    document.getElementById('rt')?.setAttribute('inert', '');
    if (c) return;
    c = document.createElement('div'); c.id = 'rt-candado'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'false'); c.setAttribute('aria-labelledby', 'rt-cand-h');
    c.innerHTML = `<div class="rt-cand glass"><div class="rt-cand-ic">${I.candado}</div><p class="rt-eyebrow">Muy pronto</p><h2 id="rt-cand-h">Retiros está en revisión</h2>
      <p>Estamos preparando un lugar para <b>encontrar retiros espirituales</b> cerca de ti e inscribirte en un minuto, y para que <b>organizadores, sacerdotes y casas de retiro</b> lo coordinen todo en un solo sitio: plazas, fichas, calendario, equipo, habitaciones y hasta las cartas por sorpresa.</p>
      <p>Lo estamos probando antes de abrirlo. Mientras tanto, lo que ves detrás es solo una muestra: todavía no se puede usar.</p>
      <div class="rt-acts"><a class="btn guard" href="#misas">Ver horarios de misa</a></div></div>`;
    document.getElementById('v-retiros').appendChild(c);
  }
  async function route(sub) {
    candado();
    SUB = sub || ''; clearInterval(POLL); const g = ++RID; FID = 0;
    const [path, qs = ''] = SUB.split('?'), seg = path.split('#')[0].split('/').filter(Boolean);
    if ((seg[0] || '') + '/' + (seg[1] || '') !== PREV) CALM = null; PREV = (seg[0] || '') + '/' + (seg[1] || '');
    const tab = { '': 'retiros', r: 'retiros', nuevo: 'panel', editar: 'panel', gestion: 'panel', calendario: 'calendario', curas: 'curas', cura: 'curas', espacios: 'espacios', espacio: 'espacios', 'espacio-nuevo': 'panel', 'espacio-editar': 'panel', mensajes: 'mensajes', panel: 'panel', entrar: 'panel', carta: 'retiros', cartas: 'panel', i: 'retiros', equipo: 'panel', dia: 'panel', cocina: 'retiros', valorar: 'panel', grupo: 'panel' }[seg[0] || ''] || 'retiros';
    document.querySelectorAll('#subnav-ret a').forEach(a => { const on = a.dataset.t === tab; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (typeof window.moveInd === 'function') requestAnimationFrame(window.moveInd);
    if (!el()) return;
    el().innerHTML = '<div class="rt-load" role="status">Cargando…</div>';
    try {
      await yo();
      const [a, b] = seg;
      if (!a) await vInicio();
      else if (a === 'r' && b) await vRetiro(+b);
      else if (a === 'gestion' && b) await vGestion(+b);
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
      else if (a === 'carta' && b) await vCarta(b);
      else if (a === 'i' && b) { const x = await api('GET', 'invitacion/' + encodeURIComponent(b)); guardaInv(x.id, b); if (g === RID) { history.replaceState(null, '', '#retiros/r/' + x.id); await vRetiro(x.id); } }
      else if (a === 'equipo' && b) await vEquipoUnirse(b);
      else if (a === 'dia' && b) await vDia(+b, seg[2]);
      else if (a === 'cocina' && b) await vCocina(b);
      else if (a === 'valorar' && b) await vValorar(+b);
      else if (a === 'grupo' && b) await vGrupo(+b);
      else if (a === 'cartas' && b) await vCartas(+b);
      else if (a === 'panel') await vPanel(b);
      else if (a === 'entrar') { if (ME) go('retiros/panel'); else vEntrar(qs); }
      else await vInicio();
      if (g === RID) { const h1 = document.querySelector('#rt h1'); document.title = (h1 ? h1.textContent.replace(/\s*Ejemplo\s*$/, '').trim() + ' · ' : '') + 'Retiros · Hoy hay misa'; }
    } catch (x) {
      if (g !== RID) return;
      if (x.st === 401) return loginPara();
      el().innerHTML = vacio(e(x.message || 'No he podido cargar esta página.'), '<a class="btn ghost sm" href="#retiros">Volver a retiros</a>');
    }
  }
  // Mantiene la sesión y el contador de mensajes al día (por ejemplo, si escribes desde otro dispositivo).
  setInterval(() => { if (ME && !document.hidden) yo(true); }, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ME) yo(true); });
  return { route };
})();
