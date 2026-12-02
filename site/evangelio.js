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
   <p class="ev-lab">${sabSanto ? 'Evangelio de la Vigilia pascual, por la noche' : 'Evangelio' + (libroDe(ref) ? ' según ' + libroDe(ref) : '')}</p>
   <h2 class="ev-tit">«${esc(tit.replace(/[.]$/, ''))}»</h2>
   <p class="ev-ref">${esc(ref)}</p>
   <div class="ev-acts">
    <a class="btn pri" href="${dominicos(iso)}" target="_blank" rel="noopener">${I.libro}Leer el Evangelio completo</a>
    <button class="btn" type="button" id="ev-comp">${I.comp}Compartir</button>
   </div>
   <p class="ev-fuente">El texto oficial de la Conferencia Episcopal Española, con un comentario, lo publican cada día los dominicos en dominicos.org.</p>
  </article>

  ${x.alt ? `<p class="ev-alt"><b>${otraLabel(x)}:</b> ${esc(x.alt[0])} — «${esc(x.alt[1].replace(/[.]$/, ''))}»</p>` : ''}
  ${x.op ? `<p class="ev-alt"><b>Hoy también se puede celebrar:</b> ${x.op.map(esc).join(' · ')}</p>` : ''}

  ${lect.length ? `<section class="ev-sec"><h3>Lecturas del día</h3><ol class="ev-lects">${lect.map(([k, v]) => `<li><span>${k}</span><b>${esc(v[0])}</b>${v[1] ? `<em>${esc(v[1])}</em>` : ''}</li>`).join('')}<li class="ev-is"><span>Evangelio</span><b>${esc(ref)}</b><em>${esc(tit)}</em></li></ol></section>` : ''}

  <div class="ev-cta">
   <a class="ev-box" href="#cerca">${I.misa}<span><b>${esHoy ? '¿Dónde hay misa hoy?' : '¿Dónde hay misa ese día?'}</b><small>Las misas más cercanas, con su hora.</small></span></a>
   <a class="ev-box" href="#oraciones/rosario">${I.ros}<span><b>Rezar el rosario</b><small>Guiado, con los misterios del día.</small></span></a>
  </div>

  <section class="ev-sec"><h3>Próximos días</h3><ol class="ev-sem">${semana.map(([d, z]) => z && z.ev ? `<li><a href="#evangelio/${d}"${d === iso ? ' aria-current="date"' : ''}><i style="background:${(COLOR[z.co] || [0, '#bbb'])[1]}"></i><span class="ev-sd">${cap(fmt(d, {weekday:'short'}).replace('.', ''))} ${fmt(d, {day:'numeric'})}</span><span class="ev-sn">${esc(z.n)}</span><b>${esc(z.ev[0])}</b></a></li>` : '').join('')}</ol></section>`;
 document.title = (esHoy ? 'Evangelio de hoy' : 'Evangelio del ' + fmt(iso, {day:'numeric', month:'long'})) + ' · ' + ref + ' · Hoy hay misa';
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
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tarjeta); else tarjeta();

function route(sub) {
 const m = (sub || '').match(/^\d{4}-\d{2}-\d{2}$/);
 render(m ? sub : null);
 window.scrollTo(0, 0);
}
return { route, hoy: hoyISO };
})();
