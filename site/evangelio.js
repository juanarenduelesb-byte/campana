// Evangelio del día: calendario litúrgico de España (tiempo, color, celebración) y las lecturas de cada día.
// Solo mostramos la cita y su título; el texto oficial (CEE) se lee en dominicos.org, que lo publica cada día.
// Los datos salen de pipeline/liturgia.mjs → data/liturgia/AAAA.json.
const EV = (function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const MIN = '2026-11-29', MAX = '2030-12-31';
const hoyISO = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Madrid'}).format(new Date());
const aFecha = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
const aISO = dt => dt.toISOString().slice(0, 10);
const mas = (iso, n) => { const d = aFecha(iso); d.setUTCDate(d.getUTCDate() + n); return aISO(d); };
const fmt = (iso, o) => new Intl.DateTimeFormat('es-ES', {timeZone: 'UTC', ...o}).format(aFecha(iso));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const COLOR = {PURPLE:['Morado','#6d3b8c'], WHITE:['Blanco','#d9cfb8'], GREEN:['Verde','#2f7a4f'], RED:['Rojo','#b02a2a'], ROSE:['Rosa','#d68aa0'], BLACK:['Negro','#222'], GOLD:['Dorado','#c9a227']};
const TIEMPO = {ADVENT:'Adviento', CHRISTMAS_TIME:'Navidad', LENT:'Cuaresma', PASCHAL_TRIDUUM:'Triduo Pascual', EASTER_TIME:'Pascua', ORDINARY_TIME:'Tiempo Ordinario'};
const RANGO = {SOLEMNITY:'Solemnidad', FEAST:'Fiesta', MEMORIAL:'Memoria', OPTIONAL_MEMORIAL:'Memoria libre', SUNDAY:'Domingo', WEEKDAY:'Feria'};
const LIBRO = {Mt:'san Mateo', Mc:'san Marcos', Lc:'san Lucas', Jn:'san Juan'};

const clave = t => { let h = 0x811c9dc5; for (const ch of t.trim()) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const TXT = {};
const texto = ref => TXT[ref] || (TXT[ref] = fetch('data/ev/' + clave(ref) + '.json').then(r => r.ok ? r.json() : null).catch(() => { delete TXT[ref]; return null; }));
// Párrafos: se corta tras un versículo que acaba en punto si el párrafo ya es largo.
function parrafos(v) {
 const P = []; let cur = [], len = 0, cap = null;
 for (const [c, n, t] of v) {
  if (cap !== null && c !== cap && cur.length) { P.push(cur); cur = []; len = 0; }
  cur.push([c, n, t]); len += t.length; cap = c;
  if (len > 420 && /[.?!»]$/.test(t)) { P.push(cur); cur = []; len = 0; }
 }
 if (cur.length) P.push(cur);
 return P;
}
const fmtT = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let AU = null;
function para() { if (AU) { AU.pause(); AU = null; } }

const CACHE = {};
function año(y) {
 if (!CACHE[y]) CACHE[y] = fetch('data/liturgia/' + y + '.json').then(r => r.ok ? r.json() : {}).catch(() => { delete CACHE[y]; return {}; });
 return CACHE[y];
}
async function dia(iso) { return (await año(iso.slice(0, 4)))[iso] || null; }

const libroDe = ref => LIBRO[(ref || '').split(' ')[0]] || '';
const otraLabel = x => {
 if (/Ramos/.test(x.n)) return 'En la procesión de ramos';
 if (/Jueves de Semana Santa/.test(x.n)) return 'En la Misa crismal';
 if (/^Navidad$/.test(x.n)) return 'En la Misa de medianoche';
 if (/Domingo de Pascua/.test(x.n)) return 'En la Vigilia pascual';
 if (/Pentecost/.test(x.n)) return 'En la Misa de la víspera';
 if (x.r === 'MEMORIAL' || x.r === 'OPTIONAL_MEMORIAL') return 'Propio de la memoria del santo';
 if (x.r === 'SOLEMNITY') return 'En la Misa de la víspera';
 return 'También puede leerse';
};
const dominicos = iso => { const [y, m, d] = iso.split('-').map(Number); return `https://www.dominicos.org/predicacion/evangelio-del-dia/${d}-${m}-${y}/`; };

const I = {
 izq:'<svg class="ic" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
 der:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
 libro:'<svg class="ic" viewBox="0 0 24 24"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/></svg>',
 ext:'<svg class="ic" viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-8 8M18 14v5H5V6h5"/></svg>',
 comp:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 4v11M8 8l4-4 4 4M5 13v6h14v-6"/></svg>',
 misa:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>',
 oir:'<svg class="ic" viewBox="0 0 24 24"><path d="M5 9v6h4l5 4V5L9 9z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>',
 pausa:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>',
 play:'<svg class="ic" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
 cal:'<svg class="ic" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
 ros:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2.5v4.5M9.8 4.7h4.4"/><circle cx="12" cy="11" r="1.5"/><circle cx="7.6" cy="13.2" r="1.5"/><circle cx="16.4" cy="13.2" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>',
};

let ISO = null, TOK = 0;
async function render(iso) {
 const tok = ++TOK, el = $('#ev');
 const hoy = hoyISO();
 if (!iso || iso < MIN || iso > MAX) iso = hoy < MIN ? MIN : hoy > MAX ? MAX : hoy;
 ISO = iso;
 const x = await dia(iso);
 if (tok !== TOK) return;
 if (!x || !x.ev) { el.innerHTML = `<p class="eyebrow">Evangelio del día</p><h1>Sin datos para esta fecha</h1><p class="lead">Elige otro día.</p><p><a class="btn" href="#evangelio">Volver a hoy</a></p>`; return; }
 const semana = await Promise.all([0,1,2,3,4,5,6].map(i => mas(iso, i)).map(async d => [d, await dia(d)]));
 if (tok !== TOK) return;
 const [ref, tit] = x.ev, col = COLOR[x.co], esHoy = iso === hoy;
 const quando = esHoy ? 'Hoy' : iso === mas(hoy, 1) ? 'Mañana' : iso === mas(hoy, -1) ? 'Ayer' : '';
 const fecha = cap(fmt(iso, {weekday:'long', day:'numeric', month:'long'})) + (iso.slice(0, 4) !== hoy.slice(0, 4) ? ' de ' + iso.slice(0, 4) : '');
 const lect = [['Primera lectura', x.l1], ['Salmo responsorial', x.sal], ['Segunda lectura', x.l2]].filter(z => z[1] && z[1][0]);
 const sabSanto = /Sábado Santo/.test(x.n);
 el.style.setProperty('--lc', col ? col[1] : '#9b7428');
 el.innerHTML = `
  <div class="ev-top">
   <div><p class="eyebrow">Evangelio del día${quando ? ' · ' + quando : ''}</p><h1>${esc(fecha)}</h1></div>
   <nav class="ev-nav" aria-label="Cambiar de día">
    <a class="ev-r" href="#evangelio/${mas(iso, -1)}" aria-label="Día anterior">${I.izq}</a>
    ${esHoy ? '' : '<a class="ev-hoy" href="#evangelio">Hoy</a>'}
    <label class="ev-r ev-cal" aria-label="Elegir fecha">${I.cal}<input type="date" id="ev-fecha" min="${MIN}" max="${MAX}" value="${iso}"></label>
    <a class="ev-r" href="#evangelio/${mas(iso, 1)}" aria-label="Día siguiente">${I.der}</a>
   </nav>
  </div>
  <div class="ev-lit">
   <span class="ev-chip"><i class="ev-dot"></i>${col ? 'Color ' + col[0].toLowerCase() : 'Sin misa durante el día'}</span>
   ${x.t ? `<span class="ev-chip">${esc(TIEMPO[x.t] || x.t)}</span>` : ''}
   ${x.r && RANGO[x.r] ? `<span class="ev-chip">${RANGO[x.r]}</span>` : ''}
   ${x.ci ? `<span class="ev-chip">Ciclo ${esc(x.ci.slice(-1))}</span>` : ''}
  </div>
  <p class="ev-cel">${esc(x.n)}</p>

  <article class="ev-card">
   <p class="ev-lab">${sabSanto ? 'Evangelio de la Vigilia pascual, por la noche' : (libroDe(ref) ? 'Lectura del santo Evangelio según ' + libroDe(ref) : 'Evangelio')}</p>
   <h2 class="ev-tit">«${esc(tit.replace(/[.]$/, ''))}»</h2>
   <p class="ev-ref">${esc(ref)}</p>
   <div class="ev-acts">
    <button class="btn pri" type="button" id="ev-oir" hidden>${I.oir}Escuchar</button>
    <button class="btn" type="button" id="ev-comp">${I.comp}Compartir</button>
   </div>
   <div class="ev-player" id="ev-player" hidden>
    <button type="button" class="ev-pp" id="ev-pp" aria-label="Pausa">${I.pausa}</button>
    <input type="range" id="ev-pos" min="0" max="1000" value="0" aria-label="Posición">
    <span class="ev-tm" id="ev-tm">0:00</span>
   </div>
   <div class="ev-texto" id="ev-texto"><p class="ev-cargando">Cargando el Evangelio…</p></div>
  </article>

  ${x.alt ? `<details class="ev-altd"><summary><b>${otraLabel(x)}:</b> ${esc(x.alt[0])} — «${esc(x.alt[1].replace(/[.]$/, ''))}»</summary><div class="ev-texto" id="ev-alttexto"></div></details>` : ''}
  ${x.op ? `<p class="ev-alt"><b>Hoy también se puede celebrar:</b> ${x.op.map(esc).join(' · ')}</p>` : ''}

  ${lect.length ? `<section class="ev-sec"><h3>Lecturas del día</h3><ol class="ev-lects">${lect.map(([k, v]) => `<li><span>${k}</span><b>${esc(v[0])}</b>${v[1] ? `<em>${esc(v[1])}</em>` : ''}</li>`).join('')}<li class="ev-is"><span>Evangelio</span><b>${esc(ref)}</b><em>${esc(tit)}</em></li></ol></section>` : ''}

  <div class="ev-cta">
   <a class="ev-box" href="#cerca">${I.misa}<span><b>${esHoy ? '¿Dónde hay misa hoy?' : '¿Dónde hay misa ese día?'}</b><small>Las misas más cercanas, con su hora.</small></span></a>
   <a class="ev-box" href="#oraciones/rosario">${I.ros}<span><b>Rezar el rosario</b><small>Guiado, con los misterios del día.</small></span></a>
  </div>

  <section class="ev-sec"><h3>Próximos días</h3><ol class="ev-sem">${semana.map(([d, z]) => z && z.ev ? `<li><a href="#evangelio/${d}"${d === iso ? ' aria-current="date"' : ''}><i style="background:${(COLOR[z.co] || [0, '#bbb'])[1]}"></i><span class="ev-sd">${cap(fmt(d, {weekday:'short'}).replace('.', ''))} ${fmt(d, {day:'numeric'})}</span><span class="ev-sn">${esc(z.n)}</span><b>${esc(z.ev[0])}</b></a></li>` : '').join('')}</ol></section>`;
 document.title = (esHoy ? 'Evangelio de hoy' : 'Evangelio del ' + fmt(iso, {day:'numeric', month:'long'})) + ' · ' + ref + ' · Hoy hay misa';
 para();
 const pinta = (d, el) => { el.innerHTML = d ? parrafos(d.v).map(p => '<p>' + p.map(([c, n, t], i) => `<sup>${i === 0 && n === 1 || (i > 0 && p[i - 1][0] !== c) ? c + ',' : ''}${n}</sup>${esc(t)}`).join(' ') + '</p>').join('') + '<p class="ev-pal">Palabra del Señor.</p>' : '<p class="ev-cargando">No he podido cargar el texto. Prueba a recargar la página.</p>'; };
 texto(ref).then(d => {
  if (tok !== TOK) return;
  pinta(d, $('#ev-texto'));
  if (d && d.a) {
   const b = $('#ev-oir'); b.hidden = false;
   b.onclick = () => {
    if (!AU) {
     AU = new Audio('audio/ev/' + clave(ref) + '.mp3');
     const pp = $('#ev-pp'), pos = $('#ev-pos'), tm = $('#ev-tm');
     $('#ev-player').hidden = false; b.hidden = true;
     const icono = () => { pp.innerHTML = AU && !AU.paused ? I.pausa : I.play; pp.setAttribute('aria-label', AU && !AU.paused ? 'Pausa' : 'Seguir'); };
     AU.ontimeupdate = () => { if (!AU) return; if (AU.duration) pos.value = Math.round(AU.currentTime / AU.duration * 1000); tm.textContent = fmtT(AU.currentTime) + ' / ' + fmtT(AU.duration); };
     AU.onplay = AU.onpause = icono; AU.onended = () => { pos.value = 0; icono(); };
     pp.onclick = () => { if (!AU) return; AU.paused ? AU.play() : AU.pause(); };
     pos.oninput = () => { if (AU && AU.duration) AU.currentTime = pos.value / 1000 * AU.duration; };
    }
    AU.play().catch(() => {});
   };
  }
 });
 const det = document.querySelector('.ev-altd');
 if (det) det.addEventListener('toggle', () => { if (det.open && !det.dataset.ok) { det.dataset.ok = 1; texto(x.alt[0]).then(d => pinta(d, $('#ev-alttexto'))); } });
 $('#ev-fecha').onchange = e => { if (e.target.value) location.hash = 'evangelio/' + e.target.value; };
 $('#ev-comp').onclick = async () => {
  const url = 'https://hoyhaymisa.es/#evangelio' + (esHoy ? '' : '/' + iso);
  const text = `Evangelio ${esHoy ? 'de hoy' : 'del ' + fmt(iso, {day:'numeric', month:'long'})}: ${ref} — «${tit.replace(/[.]$/, '')}»`;
  try { if (navigator.share) { await navigator.share({title: 'Evangelio del día', text, url}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); $('#ev-comp').lastChild.textContent = 'Enlace copiado'; } catch (e) {}
 };
}

// Tarjeta de la portada
async function tarjeta() {
 const el = document.getElementById('ev-home'); if (!el) return;
 const iso = hoyISO(), x = await dia(iso);
 if (!x || !x.ev) return;
 el.querySelector('[data-ev=ref]').textContent = x.ev[0];
 el.querySelector('[data-ev=tit]').textContent = '«' + x.ev[1].replace(/[.]$/, '') + '»';
 el.querySelector('[data-ev=cel]').textContent = x.n;
 el.style.setProperty('--lc', (COLOR[x.co] || [0, '#9b7428'])[1]);
 el.hidden = false;
 const d = await texto(x.ev[0]), b = el.querySelector('.evh-play');
 if (d && d.a && b) {
  b.hidden = false;
  b.onclick = () => {
   if (!AU) { AU = new Audio('audio/ev/' + clave(x.ev[0]) + '.mp3'); AU.onplay = AU.onpause = AU.onended = () => { b.innerHTML = (AU && !AU.paused ? I.pausa + 'Pausa' : I.play + 'Escuchar'); }; }
   AU.paused ? AU.play().catch(() => {}) : AU.pause();
  };
 }
}
// El tiempo litúrgico en la portada: una escena distinta para cada tiempo y fiesta (img/temporada).
const ORD_ES = ['', 'primera', 'segunda', 'tercera', 'cuarta'];
async function temporada() {
 const el = document.getElementById('lx-season'); if (!el) return;
 const x = await dia(hoyISO()); if (!x) return;
 const n = x.n || '';
 let k = 'ordinario', t1 = TIEMPO[x.t] || 'Hoy', t2 = n, velas = 0;
 const adv = n.match(/(\d)\S*\s+(semana|domingo) de Adviento/i);
 if (x.t === 'ADVENT' && adv) { k = 'adviento'; velas = +adv[1]; t1 = velas + '.ª semana de Adviento'; t2 = velas === 1 ? 'Encendemos la primera vela de la corona' : 'Ya arden ' + velas + ' velas de la corona'; }
 else if (x.t === 'ADVENT') {
  // Días entre semana (o fiestas de santos): la semana de Adviento se calcula por la fecha.
  // El Adviento empieza el cuarto domingo antes de Navidad; cada domingo se enciende una vela más.
  const [y, m, d] = hoyISO().split('-').map(Number), hoy = Date.UTC(y, m - 1, d), nav = new Date(Date.UTC(y, 11, 25));
  const ini = Date.UTC(y, 11, 25 - (nav.getUTCDay() || 7) - 21);
  k = 'adviento'; velas = Math.min(4, Math.max(1, Math.floor((hoy - ini) / 6048e5) + 1));
  t1 = velas + '.ª semana de Adviento';
  t2 = n || (velas === 1 ? 'Encendemos la primera vela de la corona' : 'Ya arden ' + velas + ' velas de la corona');
 }
 else if (x.t === 'CHRISTMAS_TIME') { k = 'navidad'; t1 = /Natividad|^Navidad/i.test(n) ? 'Hoy nace el Salvador' : 'Tiempo de Navidad'; }
 else if (/Ramos/i.test(n)) { k = 'ramos'; t1 = 'Domingo de Ramos'; t2 = 'Comienza la Semana Santa'; }
 else if (/Jueves Santo|Jueves de Semana Santa|Cena del Señor/i.test(n)) { k = 'jueves'; t1 = 'Jueves Santo'; t2 = 'La Cena del Señor'; }
 else if (/Viernes Santo|Pasión del Señor|Sábado Santo/i.test(n)) { k = 'viernes'; t1 = /Sábado/i.test(n) ? 'Sábado Santo' : 'Viernes Santo'; t2 = /Sábado/i.test(n) ? 'Esta noche, la Vigilia pascual' : 'La Pasión del Señor'; }
 else if (x.t === 'LENT' || x.t === 'PASCHAL_TRIDUUM') { k = 'cuaresma'; }
 else if (/Pentecost/i.test(n)) { k = 'pentecostes'; t1 = 'Pentecostés'; t2 = 'Ven, Espíritu Santo'; }
 else if (/Domingo de Pascua|Resurrección/i.test(n)) { k = 'pascua'; t1 = '¡Ha resucitado!'; t2 = 'Domingo de Pascua'; }
 else if (x.t === 'EASTER_TIME') { k = 'pascua'; }
 else if (/Cuerpo y Sangre|Corpus/i.test(n)) { k = 'jueves'; t1 = 'Corpus Christi'; }
 // Vista previa de otra escena: ?escena=navidad (o adviento&velas=3, ramos, jueves, viernes, pascua, pentecostes, cuaresma, ordinario)
 const qs = new URLSearchParams(location.search), fz = qs.get('escena');
 if (fz && /^(adviento|navidad|cuaresma|ramos|jueves|viernes|pascua|pentecostes|ordinario)$/.test(fz)) {
  k = fz; velas = fz === 'adviento' ? Math.min(4, Math.max(1, +qs.get('velas') || 1)) : 0;
  const T = {adviento: [velas + '.ª semana de Adviento', velas === 1 ? 'Encendemos la primera vela de la corona' : 'Ya arden ' + velas + ' velas de la corona'], navidad: ['Hoy nace el Salvador', 'Natividad del Señor'], cuaresma: ['Cuaresma', 'Tiempo de conversión'], ramos: ['Domingo de Ramos', 'Comienza la Semana Santa'], jueves: ['Jueves Santo', 'La Cena del Señor'], viernes: ['Viernes Santo', 'La Pasión del Señor'], pascua: ['¡Ha resucitado!', 'Domingo de Pascua'], pentecostes: ['Pentecostés', 'Ven, Espíritu Santo'], ordinario: ['Tiempo Ordinario', 'Domingo XX del Tiempo Ordinario']}[k];
  t1 = T[0]; t2 = T[1];
 }
 const svg = await fetch('img/temporada/' + k + '.svg').then(r => r.ok ? r.text() : '').catch(() => ''); if (!svg) return;
 el.dataset.n = velas;
 el.innerHTML = `<span class="lx-med">${svg}</span><span><b>${esc(t1)}</b><span>${esc(t2)}</span></span>`;
 el.hidden = false;
}
const arranca = () => { tarjeta(); temporada(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arranca); else arranca();

function route(sub) {
 const m = (sub || '').match(/^\d{4}-\d{2}-\d{2}$/);
 render(m ? sub : null);
 window.scrollTo(0, 0);
}
return { route, hoy: hoyISO, stop: para };
})();
