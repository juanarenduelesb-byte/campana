// Oraciones: oraciones de siempre con su texto, guía del rosario y rosario guiado con un asistente
// que dirige o responde por turnos (voz del propio dispositivo). Todo funciona sin servidor.
const OR = (function () {
'use strict';
const $ = s => document.querySelector(s);
let BUILT = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
// Preferencias (misterios, modo, tamaño de letra…): solo se guardan si se aceptaron las cookies de preferencias.
const KEY = 'campana.or';
const puedo = () => { try { const c = JSON.parse(localStorage.getItem('campana.consent')); return !!(c && c.pref && Date.now() - c.t < 365 * 864e5); } catch (e) { return false; } };
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
const save = () => { if (!puedo()) return; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

// --- textos ---
const PN1 = 'Padre nuestro, que estás en el cielo, santificado sea tu nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo.';
const PN2 = 'Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación, y líbranos del mal. Amén.';
const AM1 = 'Dios te salve, María, llena eres de gracia, el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús.';
const AM2 = 'Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.';
const GL1 = 'Gloria al Padre, y al Hijo, y al Espíritu Santo.';
const GL2 = 'Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.';
const SENAL = 'Por la señal de la santa cruz, de nuestros enemigos, líbranos, Señor, Dios nuestro. En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.';
const CREDO = 'Creo en Dios, Padre todopoderoso, Creador del cielo y de la tierra. Creo en Jesucristo, su único Hijo, nuestro Señor, que fue concebido por obra y gracia del Espíritu Santo, nació de santa María Virgen, padeció bajo el poder de Poncio Pilato, fue crucificado, muerto y sepultado, descendió a los infiernos, al tercer día resucitó de entre los muertos, subió a los cielos y está sentado a la derecha de Dios, Padre todopoderoso. Desde allí ha de venir a juzgar a vivos y muertos. Creo en el Espíritu Santo, la santa Iglesia católica, la comunión de los santos, el perdón de los pecados, la resurrección de la carne y la vida eterna. Amén.';
const FATIMA = 'Oh Jesús mío, perdona nuestros pecados, líbranos del fuego del infierno, lleva al cielo a todas las almas, especialmente a las más necesitadas de tu misericordia.';
const SALVE = 'Dios te salve, Reina y Madre de misericordia, vida, dulzura y esperanza nuestra; Dios te salve. A ti llamamos los desterrados hijos de Eva; a ti suspiramos, gimiendo y llorando en este valle de lágrimas. Ea, pues, Señora, abogada nuestra, vuelve a nosotros esos tus ojos misericordiosos; y después de este destierro muéstranos a Jesús, fruto bendito de tu vientre. ¡Oh clementísima, oh piadosa, oh dulce Virgen María!';

const MYST = {
 gozosos: {n:'Gozosos', dias:'Lunes y sábado', que:'La infancia de Jesús', m:[['La Encarnación del Hijo de Dios','Lc 1, 26-38'],['La Visitación de Nuestra Señora a su prima Isabel','Lc 1, 39-56'],['El Nacimiento del Hijo de Dios en Belén','Lc 2, 1-20'],['La Presentación de Jesús en el Templo','Lc 2, 22-38'],['El Niño Jesús perdido y hallado en el Templo','Lc 2, 41-52']]},
 luminosos: {n:'Luminosos', dias:'Jueves', que:'La vida pública de Jesús', m:[['El Bautismo de Jesús en el Jordán','Mt 3, 13-17'],['La autorrevelación de Jesús en las bodas de Caná','Jn 2, 1-12'],['El anuncio del Reino de Dios invitando a la conversión','Mc 1, 14-15'],['La Transfiguración del Señor','Lc 9, 28-36'],['La institución de la Eucaristía','Mt 26, 26-29']]},
 dolorosos: {n:'Dolorosos', dias:'Martes y viernes', que:'La pasión y muerte de Jesús', m:[['La Oración de Jesús en el Huerto','Lc 22, 39-46'],['La Flagelación del Señor','Mc 15, 15'],['La Coronación de espinas','Mt 27, 27-31'],['Jesús con la Cruz a cuestas camino del Calvario','Jn 19, 16-17'],['La Crucifixión y Muerte de Jesús','Lc 23, 33-46']]},
 gloriosos: {n:'Gloriosos', dias:'Miércoles y domingo', que:'La resurrección y la gloria', m:[['La Resurrección del Hijo de Dios','Mc 16, 1-7'],['La Ascensión del Señor a los Cielos','Hch 1, 6-11'],['La Venida del Espíritu Santo','Hch 2, 1-4'],['La Asunción de Nuestra Señora a los Cielos',''],['La Coronación de la Santísima Virgen como Reina de cielos y tierra','']]},
};
const DIA = ['gloriosos','gozosos','dolorosos','gloriosos','luminosos','dolorosos','gozosos'];
const DIAN = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const ORD = ['Primer','Segundo','Tercer','Cuarto','Quinto'];
const hoy = new Date().getDay(), hoyM = DIA[hoy];

// Oraciones: p = párrafos; vr = [quien dirige, quien responde] (versículo y respuesta)
const P = [
 {id:'senal', t:'Señal de la cruz', c:'Básicas', p:[SENAL]},
 {id:'padrenuestro', t:'Padrenuestro', c:'Básicas', vr:[[PN1,PN2]]},
 {id:'avemaria', t:'Avemaría', c:'Básicas', vr:[[AM1,AM2]]},
 {id:'gloria', t:'Gloria', c:'Básicas', vr:[[GL1,GL2]]},
 {id:'credo', t:'Credo', c:'Básicas', p:[CREDO], nota:'Símbolo de los Apóstoles, el que se reza en el rosario.'},
 {id:'contricion', t:'Señor mío Jesucristo', c:'Básicas', sub:'Acto de contrición', p:['Señor mío Jesucristo, Dios y hombre verdadero, Creador, Padre y Redentor mío; por ser vos quien sois, bondad infinita, y porque os amo sobre todas las cosas, me pesa de todo corazón haberos ofendido; también me pesa porque podéis castigarme con las penas del infierno. Ayudado de vuestra divina gracia, propongo firmemente nunca más pecar, confesarme y cumplir la penitencia que me fuere impuesta. Amén.']},
 {id:'salve', t:'Salve', c:'A la Virgen', p:[SALVE], vr:[['Ruega por nosotros, santa Madre de Dios.','Para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo. Amén.']]},
 {id:'angelus', t:'Ángelus', c:'A la Virgen', sub:'Al amanecer, a mediodía y al atardecer', vr:[['El ángel del Señor anunció a María.','Y concibió por obra y gracia del Espíritu Santo.'],[AM1,AM2],['He aquí la esclava del Señor.','Hágase en mí según tu palabra.'],[AM1,AM2],['Y el Verbo se hizo carne.','Y habitó entre nosotros.'],[AM1,AM2],['Ruega por nosotros, santa Madre de Dios.','Para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo.']], fin:'Oremos. Derrama, Señor, tu gracia en nuestros corazones, para que, habiendo conocido por el anuncio del ángel la encarnación de tu Hijo Jesucristo, lleguemos por su pasión y su cruz a la gloria de la resurrección. Por Jesucristo, nuestro Señor. Amén.', nota:'En tiempo de Pascua se reza en su lugar el Regina Coeli.'},
 {id:'reginacoeli', t:'Regina Coeli', c:'A la Virgen', sub:'En tiempo de Pascua, en lugar del Ángelus', vr:[['Reina del cielo, alégrate; aleluya.','Porque el que mereciste llevar en tu seno; aleluya.'],['Ha resucitado, según predijo; aleluya.','Ruega por nosotros a Dios; aleluya.'],['Goza y alégrate, Virgen María; aleluya.','Porque en verdad ha resucitado el Señor; aleluya.']], fin:'Oremos. Oh Dios, que por la resurrección de tu Hijo, nuestro Señor Jesucristo, has llenado el mundo de alegría, concédenos, por intercesión de su Madre, la Virgen María, llegar a alcanzar los gozos de la vida eterna. Por Jesucristo, nuestro Señor. Amén.'},
 {id:'acordaos', t:'Acordaos', c:'A la Virgen', sub:'Oración de san Bernardo', p:['Acordaos, oh piadosísima Virgen María, que jamás se ha oído decir que ninguno de los que han acudido a vuestra protección, implorando vuestro auxilio, haya sido abandonado de vos. Animado con esta confianza, a vos también acudo, oh Madre, Virgen de las vírgenes, y aunque gimiendo bajo el peso de mis pecados, me atrevo a comparecer ante vuestra presencia soberana. No desechéis, oh Madre de Dios, mis humildes súplicas, antes bien, escuchadlas y acogedlas benignamente. Amén.']},
 {id:'bajotuamparo', t:'Bajo tu amparo', c:'A la Virgen', p:['Bajo tu amparo nos acogemos, santa Madre de Dios; no deseches las súplicas que te dirigimos en nuestras necesidades, antes bien, líbranos de todo peligro, ¡oh Virgen gloriosa y bendita!']},
 {id:'espiritu', t:'Ven, Espíritu Santo', c:'Espíritu Santo y santos', p:['Ven, Espíritu Santo, llena los corazones de tus fieles y enciende en ellos el fuego de tu amor.'], vr:[['Envía tu Espíritu y serán creadas todas las cosas.','Y renovarás la faz de la tierra.']], fin:'Oremos. Oh Dios, que has iluminado los corazones de tus fieles con la luz del Espíritu Santo, concédenos que, guiados por este mismo Espíritu, obremos rectamente y gocemos siempre de su consuelo. Por Jesucristo, nuestro Señor. Amén.'},
 {id:'almadecristo', t:'Alma de Cristo', c:'Espíritu Santo y santos', sub:'Para después de comulgar', p:['Alma de Cristo, santifícame. Cuerpo de Cristo, sálvame. Sangre de Cristo, embriágame. Agua del costado de Cristo, lávame. Pasión de Cristo, confórtame. ¡Oh buen Jesús, óyeme! Dentro de tus llagas, escóndeme. No permitas que me aparte de ti. Del maligno enemigo, defiéndeme. En la hora de mi muerte, llámame, y mándame ir a ti, para que con tus santos te alabe, por los siglos de los siglos. Amén.']},
 {id:'sanmiguel', t:'San Miguel Arcángel', c:'Espíritu Santo y santos', p:['San Miguel Arcángel, defiéndenos en la lucha; sé nuestro amparo contra la perversidad y asechanzas del demonio. Reprímale Dios, pedimos suplicantes, y tú, príncipe de la milicia celestial, arroja al infierno con el divino poder a Satanás y a los otros espíritus malignos que andan dispersos por el mundo para la perdición de las almas. Amén.']},
 {id:'angel', t:'Ángel de la guarda', c:'Del día', p:['Ángel de Dios, que eres mi custodio, pues la bondad divina me ha encomendado a ti, ilumíname, guárdame, rígeme y gobiérname. Amén.','Ángel de la guarda, dulce compañía, no me desampares ni de noche ni de día.'], nota:'La segunda, más breve, es la que suelen aprender los niños.'},
 {id:'mesa', t:'Bendición de la mesa', c:'Del día', p:['Antes de comer: Bendícenos, Señor, y bendice estos alimentos que por tu bondad vamos a recibir. Por Jesucristo, nuestro Señor. Amén.','Después de comer: Te damos gracias, Señor, por todos tus beneficios, tú que vives y reinas por los siglos de los siglos. Amén.']},
 {id:'difuntos', t:'Por los difuntos', c:'Por otros', vr:[['Dale, Señor, el descanso eterno.','Y brille para él la luz perpetua.'],['Descanse en paz.','Amén.']], nota:'Por una mujer, «brille para ella»; por varios, «denles», «para ellos».'},
 {id:'jaculatorias', t:'Jaculatorias', c:'Del día', sub:'Oraciones muy breves para cualquier momento', p:['Jesús, en ti confío.','Sagrado Corazón de Jesús, en vos confío.',FATIMA,'María, Madre de gracia, Madre de misericordia, en la vida y en la muerte ampáranos, oh gran Señora.']},
];
const CATS = ['Todas', ...new Set(P.map(p => p.c))];

// --- dibujo del rosario (cuentas) ---
function beadsSVG(svg, lit = -1) {
 const cx = 150, cy = 118, R = 96, items = [];
 const total = 55;  // 5 cuentas grandes + 50 pequeñas en el círculo
 for (let i = 0; i < total; i++) {
  const a = Math.PI / 2 + (i + .5) / total * Math.PI * 2;
  const big = i % 11 === 0, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
  const on = lit >= 0 && i <= lit;
  items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 6.5 : 4.2}" fill="${on ? 'var(--wine)' : big ? 'var(--gold)' : 'var(--paper)'}" stroke="${on ? 'var(--wine)' : 'var(--gold)'}" stroke-width="1.2"/>`);
 }
 const tail = [[150, 232, 6.5], [150, 250, 4.2], [150, 264, 4.2], [150, 278, 4.2], [150, 296, 6.5]]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${r > 5 ? 'var(--gold)' : 'var(--paper)'}" stroke="var(--gold)" stroke-width="1.2"/>`).join('');
 svg.innerHTML = `<ellipse cx="${cx}" cy="${cy}" rx="${R}" ry="${R}" fill="none" stroke="var(--line)" stroke-width="1"/><line x1="150" y1="214" x2="150" y2="300" stroke="var(--line)"/>${items.join('')}${tail}
  <path d="M150 306v20M141 314h18" stroke="var(--wine)" stroke-width="3.2" stroke-linecap="round"/>`;
}

// --- inicio ---
function renderHome() {
 const m = MYST[hoyM];
 $('#or-today').textContent = `Hoy, ${DIAN[hoy]}: misterios ${m.n.toLowerCase()}`;
 $('#or-todayList').innerHTML = m.m.map(x => `<li>${esc(x[0])}</li>`).join('');
 beadsSVG($('#or-heroBeads'));
 $('#or-chips').innerHTML = CATS.map(c => `<button type="button" aria-pressed="${(store.cat || 'Todas') === c}">${esc(c)}</button>`).join('');
 renderList();
}
function renderList() {
 const q = $('#or-q').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), cat = store.cat || 'Todas';
 const txt = p => [p.t, p.sub, ...(p.p || []), ...(p.vr || []).flat()].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
 const L = P.filter(p => (cat === 'Todas' || p.c === cat) && (!q || txt(p).includes(q)));
 $('#or-list').innerHTML = L.map(p => `<a class="item" href="#oraciones/o/${p.id}"><b>${esc(p.t)}</b><small>${esc(p.sub || (p.p ? p.p[0] : p.vr[0][0]))}</small>${p.vr ? '<span class="tag">Con respuestas</span>' : ''}</a>`).join('') || `<p class="empty">No hay ninguna oración con «${esc($('#or-q').value)}».</p>`;
}



// --- una oración ---
function renderPrayer(id) {
 const p = P.find(x => x.id === id); if (!p) return go('oraciones');
 const vr = (p.vr || []).map(([a, b]) => `<div class="vr"><span>V.</span><div>${esc(a)}</div><span>R.</span><div class="r">${esc(b)}</div></div>`).join('');
 $('#or-prayer').innerHTML = `<a class="back" href="#oraciones">← Oraciones</a><p class="eyebrow">${esc(p.c)}</p><h1>${esc(p.t)}</h1>${p.sub ? `<p class="lead">${esc(p.sub)}</p>` : ''}
  <div class="pbar"><button class="btn pri" id="or-oyeP"><svg class="ic" viewBox="0 0 24 24"><path d="M5 9v6h4l5 4V5L9 9z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>Escuchar</button>${p.vr ? '<button class="btn" id="or-conP">Rezar con el asistente</button>' : ''}<div class="sz" role="group" aria-label="Tamaño del texto"><button type="button" data-z="-1" aria-label="Letra más pequeña">A−</button><button type="button" data-z="1" aria-label="Letra más grande">A+</button></div></div>
  <div class="ptext">${(p.p || []).map(x => `<p>${esc(x)}</p>`).join('')}${vr}${p.fin ? `<p>${esc(p.fin)}</p>` : ''}</div>
  ${p.vr ? '<p class="note">V. lo dice quien dirige; R., los demás. Si rezas solo, puedes decirlo todo o hacerlo con el asistente.</p>' : ''}${p.nota ? `<p class="note">${esc(p.nota)}</p>` : ''}`;
 $('#or-oyeP').onclick = () => { if (speaking()) { stopVoice(); return; } speak([...(p.p || []), ...(p.vr || []).flat(), p.fin || '']); };
 const con = $('#or-conP'); if (con) con.onclick = () => startSession(prayerSteps(p), p.t);
 $('#or-prayer').querySelectorAll('[data-z]').forEach(b => b.onclick = () => setFs((store.fs || 1) + b.dataset.z * .1));
}
function setFs(v) { store.fs = Math.min(1.5, Math.max(.8, Math.round(v * 10) / 10)); save(); document.documentElement.style.setProperty('--fs', store.fs); }


// --- voz ---
// Voz: primero los audios grabados de antemano (audio/<clave>.mp3, voz natural); si falta alguno,
// la voz del propio dispositivo. La clave es un hash del texto, igual al del generador.
const clave = t => { let h = 0x811c9dc5; for (const ch of t.trim()) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
let AUD = null; // claves con audio
fetch('audio/voz.json').then(r => r.ok ? r.json() : null).then(j => { if (j && j.k) AUD = new Set(j.k); }).catch(() => {});
let VOICE = null;
const pickVoice = () => { const V = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); VOICE = V.find(v => /es-ES/i.test(v.lang) && /(Mónica|Monica|Google|Elvira|Lucía|Marisol)/i.test(v.name)) || V.find(v => /es-ES/i.test(v.lang)) || V[0] || null; };
const hasTTS = 'speechSynthesis' in window;
if (hasTTS) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
const hasVoice = hasTTS || 'Audio' in window;
let TOK = 0, PLAY = null, GUARD = null;
// Un solo reproductor para todo el rezo: en el móvil, una vez que suena tras un toque,
// puede seguir sonando solo (si se crea uno nuevo cada vez, iPhone y algunos Android lo bloquean).
const EL = 'Audio' in window ? new Audio() : null;
if (EL) EL.preload = 'auto';
const speaking = () => !!PLAY || (hasTTS && speechSynthesis.speaking);
function speak(text, onend) {
 const L = (Array.isArray(text) ? text : [text]).filter(Boolean), tok = ++TOK;
 stopVoice(true);
 let i = 0;
 const next = () => {
  clearTimeout(GUARD);
  if (tok !== TOK) return;
  if (i >= L.length) { PLAY = null; onend && onend(); return; }
  const t = L[i++], k = clave(t);
  let done = false;
  const fin = () => { if (done || tok !== TOK) return; done = true; PLAY = null; next(); };
  const mal = () => { if (done || tok !== TOK) return; done = true; PLAY = null; tts(t, next, tok); };
  // Por si el navegador se calla sin avisar (pantalla bloqueada, error de red…): nunca se queda parado.
  GUARD = setTimeout(fin, readTime(t) * 2.2 / ((store.rate || .92) / .92) + 4000);
  if (EL && AUD && AUD.has(k)) {
   PLAY = EL;
   EL.onended = fin; EL.onerror = mal;
   EL.src = 'audio/' + k + '.mp3';
   EL.playbackRate = (store.rate || .92) / .92;
   const pr = EL.play(); if (pr && pr.catch) pr.catch(mal);
   const sig = L[i]; if (sig && AUD.has(clave(sig))) { const pre = new Audio(); pre.preload = 'auto'; pre.src = 'audio/' + clave(sig) + '.mp3'; }
  } else { clearTimeout(GUARD); tts(t, fin, tok); }
 };
 next();
}
function tts(t, then, tok) {
 let done = false; const fin = () => { if (done) return; done = true; clearTimeout(GUARD); if (tok === undefined || tok === TOK) then(); };
 clearTimeout(GUARD); GUARD = setTimeout(fin, readTime(t) * 2.2 + 4000);
 if (!hasTTS) { clearTimeout(GUARD); GUARD = setTimeout(fin, readTime(t)); return; }
 const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; if (VOICE) u.voice = VOICE; u.rate = store.rate || .92; u.pitch = 1;
 u.onend = fin; u.onerror = fin; speechSynthesis.speak(u);
}
const stopVoice = keep => { if (!keep) TOK++; clearTimeout(GUARD); if (EL) { EL.onended = EL.onerror = null; try { EL.pause(); } catch (e) {} } PLAY = null; if (hasTTS) speechSynthesis.cancel(); };
// Pantalla encendida mientras se reza y, si algo se queda parado con "Avanzar solo", se retoma.
let WL = null;
const pantalla = on => { try { if (on && !WL && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { WL = l; l.addEventListener('release', () => { WL = null; }); }).catch(() => {}); if (!on && WL) { WL.release(); WL = null; } } catch (e) {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SES) { pantalla(true); if (SES.auto && !SES.paused && !speaking() && !SES.t) run(); } });
setInterval(() => { if (SES && SES.auto && !SES.paused && !speaking() && !SES.t && document.visibilityState === 'visible') run(); }, 2500);
const readTime = s => Math.max(1800, s.split(/\s+/).length * 400);

// --- pasos del rosario ---
// cada paso: {where, title, ref, a: parte que dirige, b: parte que responde, todos: texto que se dice juntos, dec: misterio 0-4, bead: cuenta 0-10}
function rosarySteps(key, o) {
 const M = MYST[key], S = [];
 S.push({where:'Inicio', title:'Señal de la cruz', todos:SENAL});
 if (o.credo) {
  S.push({where:'Inicio', title:'Credo', todos:CREDO});
  S.push({where:'Inicio', title:'Padrenuestro', a:PN1, b:PN2});
  ['por la fe','por la esperanza','por la caridad'].forEach((x, i) => S.push({where:'Inicio', title:`Avemaría ${x}`, a:AM1, b:AM2, bead:i + 1, ini:true}));
  S.push({where:'Inicio', title:'Gloria', a:GL1, b:GL2});
 }
 M.m.forEach(([t, ref], d) => {
  const where = `${ORD[d]} misterio ${M.n.toLowerCase().replace(/s$/, '')}`;
  S.push({where, title:t, ref, dec:d, anuncio:`${where}: ${t}.`});
  S.push({where, title:'Padrenuestro', a:PN1, b:PN2, dec:d, bead:0});
  for (let i = 1; i <= 10; i++) S.push({where, title:`Avemaría ${i} de 10`, a:AM1, b:AM2, dec:d, bead:i});
  S.push({where, title:'Gloria', a:GL1, b:GL2, dec:d, bead:10});
  S.push({where, title:'Jaculatoria', a:'María, Madre de gracia, Madre de misericordia,', b:'en la vida y en la muerte ampáranos, oh gran Señora.', dec:d, bead:10});
  if (o.fatima) S.push({where, title:'Jaculatoria de Fátima', todos:FATIMA, dec:d, bead:10});
 });
 S.push({where:'Final', title:'Salve', todos:SALVE});
 S.push({where:'Final', title:'Salve', a:'Ruega por nosotros, santa Madre de Dios.', b:'Para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo. Amén.'});
 if (o.papa) {
  S.push({where:'Por las intenciones del Papa', title:'Padrenuestro', a:PN1, b:PN2});
  S.push({where:'Por las intenciones del Papa', title:'Avemaría', a:AM1, b:AM2});
  S.push({where:'Por las intenciones del Papa', title:'Gloria', a:GL1, b:GL2});
 }
 S.push({where:'Final', title:'Señal de la cruz', todos:'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.'});
 return S;
}
function prayerSteps(p) {
 const S = [];
 (p.p || []).forEach(x => S.push({where:p.t, title:p.t, todos:x}));
 (p.vr || []).forEach(([a, b]) => S.push({where:p.t, title:p.t, a, b}));
 if (p.fin) S.push({where:p.t, title:'Oración final', todos:p.fin});
 return S;
}

// --- preparar ---
function renderSetup() {
 const sel = store.myst && MYST[store.myst] ? store.myst : hoyM;
 $('#or-setMyst').innerHTML = Object.entries(MYST).map(([k, m]) => `<label class="opt"><input type="radio" name="myst" value="${k}" ${k === sel ? 'checked' : ''}><span><b>${m.n}${k === hoyM ? ' · hoy' : ''}</b><small>${m.dias}</small></span></label>`).join('');
 const mode = store.mode || 'asist'; document.querySelectorAll('[name=mode]').forEach(r => r.checked = r.value === mode);
 ['oVoz','oCredo','oFatima','oPapa'].forEach(id => { if (store[id] !== undefined) $('#or-' + id).checked = store[id]; });
 if (!hasVoice) { $('#or-oVoz').checked = false; $('#or-oVoz').disabled = true; }
 updDur();
}
function updDur() { $('#or-dur').textContent = `Unos ${$('#or-oCredo').checked ? 22 : 20} minutos`; }



// --- rezando ---
let SES = null;
function startSession(steps, name, rosary = false) {
 stopVoice();
 SES = {steps, name, rosary, i:0, phase:0, mode: rosary ? (store.mode || 'asist') : 'asist', voz: rosary ? store.oVoz !== false : true, auto:false, paused:false, t:null};
 if (location.hash !== '#oraciones/rezar') { history.pushState(null, '', '#oraciones/rezar'); }
 show('rezar'); paint(); run(); pantalla(true);
}
// quién dirige este paso: 'asist' o 'tu'
function lider(s) {
 if (SES.mode === 'tu') return 'tu';
 if (SES.mode === 'turno') return (s.dec ?? 0) % 2 === 0 ? 'asist' : 'tu';
 return 'asist';
}
function paint() {
 const s = SES.steps[SES.i], L = lider(s), leer = SES.mode === 'leer';
 const decs = SES.rosary ? `<div class="decs" aria-label="Misterios">${[0,1,2,3,4].map(d => `<i class="${s.dec === d ? 'now' : (s.dec > d || (s.dec === undefined && SES.i > 5 && s.where !== 'Inicio')) ? 'done' : ''}"></i>`).join('')}</div>` : `<span class="where">${esc(SES.name)}</span>`;
 const part = (cls, who, txt) => `<div class="part ${cls}"><div class="who"><span class="dot"></span>${who}</div>${esc(txt)}</div>`;
 let body = '';
 if (s.anuncio) body = `<p class="mref">${s.ref ? esc(s.ref) + ' · ' : ''}Contempla la escena unos segundos.</p>` + part('live', lider(s) === 'tu' && !leer ? 'Tú anuncias' : 'Se anuncia', s.anuncio);
 else if (s.todos) body = part('live', 'Todos juntos', s.todos);
 else if (leer) body = part('live', 'Dirige', s.a) + part('live', 'Responden', s.b);
 else {
  const quienA = L === 'asist' ? 'Asistente' : 'Tú', quienB = L === 'asist' ? 'Tú' : 'Asistente';
  body = part(SES.phase === 0 ? 'live' : 'done', quienA, s.a) + part(SES.phase === 1 ? 'live' : '', quienB, s.b);
 }
 const ring = SES.rosary && s.dec !== undefined ? `<svg class="or-ring" viewBox="0 0 200 200" role="img" aria-label="Cuenta ${s.bead ?? 0} de 10">${[...Array(11)].map((_, k) => { const a = -Math.PI / 2 + k / 11 * Math.PI * 2, x = 100 + 72 * Math.cos(a), y = 100 + 72 * Math.sin(a), on = s.bead !== undefined && k <= s.bead; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k === 0 ? 11 : 8}" fill="${on ? 'var(--wine)' : 'var(--paper)'}" stroke="${k === 0 ? 'var(--gold)' : 'var(--wine)'}" stroke-width="1.5"/>`; }).join('')}<text x="100" y="96" text-anchor="middle" font-family="Bricolage Grotesque,sans-serif" font-weight="700" font-size="40" fill="var(--ink)">${s.bead ? s.bead : '·'}</text><text x="100" y="122" text-anchor="middle" font-size="12" fill="var(--muted)">${s.bead ? 'de 10' : 'misterio'}</text></svg>` : `<svg class="or-ring" viewBox="0 0 300 330" role="img" aria-label="Rosario" id="or-rb"></svg>`;
 const nextLabel = s.todos || s.anuncio || leer ? 'Siguiente' : (L === 'asist' ? (SES.phase === 1 ? 'He respondido' : 'Escuchando…') : (SES.phase === 0 ? 'Ya lo he dicho' : 'Respondiendo…'));
 $('#or-pray').innerHTML = `<div class="ptop"><button class="x" id="or-salir" aria-label="Salir"><svg class="ic" viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18"/></svg></button>${decs}<span class="lead" style="font-size:14px">${SES.i + 1} / ${SES.steps.length}</span></div>
  <div class="stage">${ring}<div><p class="where">${esc(s.where)}</p><p class="mtitle">${esc(s.title)}</p>${body}</div></div>
  <div class="ctrl"><button class="round" id="or-prev" aria-label="Anterior"><svg class="ic" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><button class="btn pri big" id="or-next">${nextLabel}</button><button class="round" id="or-pausa" aria-label="${SES.paused ? 'Seguir' : 'Pausa'}">${SES.paused ? '<svg class="ic" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>' : '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>'}</button></div>
  <div class="opts2"><label><input type="checkbox" id="or-cVoz" ${SES.voz ? 'checked' : ''} ${hasVoice ? '' : 'disabled'}>Voz</label><label><input type="checkbox" id="or-cAuto" ${SES.auto ? 'checked' : ''}>Avanzar solo</label><label>Velocidad <input type="range" id="or-cRate" min=".7" max="1.2" step=".05" value="${store.rate || .92}" style="width:90px"></label></div>`;
 const rb = document.getElementById('or-rb'); if (rb) beadsSVG(rb, -1);
 $('#or-salir').onclick = () => { stopVoice(); clearTimeout(SES.t); history.back(); };
 $('#or-next').onclick = () => advance(true);
 $('#or-prev').onclick = () => { stopVoice(); clearTimeout(SES.t); if (SES.phase === 1) SES.phase = 0; else if (SES.i > 0) { SES.i--; SES.phase = 0; } paint(); run(); };
 $('#or-pausa').onclick = () => { SES.paused = !SES.paused; stopVoice(); clearTimeout(SES.t); paint(); if (!SES.paused) run(); };
 $('#or-cVoz').onchange = e => { SES.voz = e.target.checked; if (!SES.voz) stopVoice(); };
 $('#or-cAuto').onchange = e => { SES.auto = e.target.checked; if (SES.auto) run(); };
 $('#or-cRate').oninput = e => { store.rate = +e.target.value; save(); };
}
// qué hace el asistente en el momento actual
function run() {
 if (!SES || SES.paused) return;
 clearTimeout(SES.t); SES.t = null;
 const s = SES.steps[SES.i], L = lider(s), leer = SES.mode === 'leer';
 const wait = (ms, fn) => { clearTimeout(SES.t); SES.t = setTimeout(() => { if (SES) SES.t = null; fn(); }, ms); };
 const say = (txt, then) => SES.voz ? speak(txt, () => { if (SES && !SES.paused) then(); }) : wait(readTime(txt), then);
 if (s.anuncio) { if (L === 'asist' || leer) say(s.anuncio, () => wait(2500, () => SES.auto && advance())); else if (SES.auto) wait(readTime(s.anuncio) + 2500, advance); return; }
 if (s.todos || leer) { const t = s.todos || (s.a + ' ' + s.b); if (SES.voz) say(s.todos || [s.a, s.b], () => SES.auto && wait(600, advance)); else if (SES.auto) wait(readTime(t), advance); return; }
 if (L === 'asist') {
  if (SES.phase === 0) say(s.a, () => { SES.phase = 1; paint(); if (SES.auto) wait(readTime(s.b), advance); });
  else if (SES.auto) wait(readTime(s.b), advance);
 } else {
  if (SES.phase === 1) say(s.b, () => wait(500, advance));
  else if (SES.auto) wait(readTime(s.a), () => { SES.phase = 1; paint(); run(); });
 }
}
function advance(manual) {
 if (!SES) return;
 clearTimeout(SES.t); SES.t = null;
 const s = SES.steps[SES.i], L = lider(s), leer = SES.mode === 'leer';
 if (manual && SES.paused) { SES.paused = false; }
 if (!s.todos && !s.anuncio && !leer && L === 'tu' && SES.phase === 0) { SES.phase = 1; paint(); run(); return; }
 if (!s.todos && !s.anuncio && !leer && L === 'asist' && SES.phase === 0 && manual) { stopVoice(); SES.phase = 1; paint(); return; }
 if (manual && L === 'tu' && SES.phase === 1 && speaking()) stopVoice();
 if (SES.i >= SES.steps.length - 1) return finish();
 SES.i++; SES.phase = 0; paint(); run();
}
function finish() {
 stopVoice(); pantalla(false);
 $('#or-pray').innerHTML = `<div class="endcard"><svg class="beads" viewBox="0 0 300 330" id="or-rbEnd" style="max-width:180px"></svg><h1>Amén.</h1><p class="lead" style="margin:0 auto 22px">Has terminado ${SES.rosary ? 'el rosario' : esc(SES.name)}. Que tengas un buen día.</p><a class="btn pri" href="#oraciones">Volver a oraciones</a></div>`;
 beadsSVG($('#or-rbEnd'), 54); SES = null;
}
document.addEventListener('keydown', e => { if (!SES || !$('#or-v-rezar').classList.contains('on')) return; if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); advance(true); } if (e.key === 'ArrowLeft') $('#or-prev').click(); });

// --- guía ---



// --- montaje y rutas (las llama app.js) ---
const HTML = '\n <!-- INICIO DE ORACIONES -->\n <section class="view" id="or-v-oraciones">\n  <p class="eyebrow">Oraciones</p>\n  <h1>Reza hoy, <em>donde estés</em>.</h1>\n  <p class="lead">Las oraciones de siempre, con su texto oficial, y el rosario guiado para rezarlo solo o acompañado.</p>\n  <div class="hero">\n   <div>\n    <span class="today" id="or-today"></span>\n    <h2>Santo Rosario</h2>\n    <p class="lead" style="font-size:16px">El asistente dirige la primera parte de cada oración y tú respondes, como cuando se reza en grupo. También puedes dirigir tú, o turnaros.</p>\n    <ol class="myst" id="or-todayList"></ol>\n    <div class="acts"><a class="btn pri" href="#oraciones/rosario"><svg class="ic" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>Rezar con el asistente</a><a class="btn" href="#oraciones/guia">Cómo se reza</a></div>\n   </div>\n   <svg class="beads" id="or-heroBeads" viewBox="0 0 300 330" role="img" aria-label="Rosario"></svg>\n  </div>\n  <div class="tools"><input class="search" id="or-q" type="search" placeholder="Buscar una oración…" autocomplete="off" aria-label="Buscar una oración"></div>\n  <div class="chips" id="or-chips" role="group" aria-label="Categorías"></div>\n  <div class="list" id="or-list"></div>\n </section>\n\n <!-- UNA ORACIÓN -->\n <section class="view" id="or-v-oracion"><div class="prayer" id="or-prayer"></div></section>\n\n <!-- PREPARAR EL ROSARIO -->\n <section class="view" id="or-v-rosario"><div class="setup">\n  <a class="back" href="#oraciones">← Oraciones</a>\n  <p class="eyebrow">Santo Rosario</p>\n  <h1>Antes de <em>empezar</em></h1>\n  <p class="lead">Busca un sitio tranquilo. Puedes rezar en voz alta con el asistente o seguirlo en silencio.</p>\n  <fieldset><legend>Misterios</legend><div class="opts two" id="or-setMyst"></div></fieldset>\n  <fieldset><legend>¿Cómo queréis rezarlo?</legend><div class="opts" id="or-setMode">\n   <label class="opt"><input type="radio" name="mode" value="asist" checked><span><b>El asistente dirige, tú respondes</b><small>Él dice la primera parte; tú la segunda.</small></span></label>\n   <label class="opt"><input type="radio" name="mode" value="turno"><span><b>Os turnáis cada misterio</b><small>Como en grupo: un misterio dirige él, el siguiente tú.</small></span></label>\n   <label class="opt"><input type="radio" name="mode" value="tu"><span><b>Tú diriges, el asistente responde</b><small>Lee la primera parte y pulsa; él contesta.</small></span></label>\n   <label class="opt"><input type="radio" name="mode" value="leer"><span><b>Solo leer, a mi ritmo</b><small>Sin turnos: ves la oración entera y avanzas tú.</small></span></label>\n  </div></fieldset>\n  <fieldset><legend>Opciones</legend><div class="opts">\n   <label class="opt"><input type="checkbox" id="or-oVoz" checked><span><b>Voz del asistente</b><small>Lee en voz alta su parte. Si estás en un sitio con gente, quítala y síguelo con la vista.</small></span></label>\n   <label class="opt"><input type="checkbox" id="or-oCredo"><span><b>Empezar con el Credo</b><small>Credo, Padrenuestro, tres Avemarías y Gloria antes del primer misterio.</small></span></label>\n   <label class="opt"><input type="checkbox" id="or-oFatima" checked><span><b>Jaculatoria de Fátima</b><small>«Oh Jesús mío…» al acabar cada misterio.</small></span></label>\n   <label class="opt"><input type="checkbox" id="or-oPapa" checked><span><b>Por las intenciones del Papa</b><small>Padrenuestro, Avemaría y Gloria al final.</small></span></label>\n  </div></fieldset>\n  <div class="pbar" style="margin-top:26px"><button class="btn pri" id="or-start"><svg class="ic" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>Empezar el rosario</button><span class="lead" style="font-size:15px" id="or-dur"></span></div>\n </div></section>\n\n <!-- REZANDO -->\n <section class="view" id="or-v-rezar"><div class="pray" id="or-pray"></div></section>\n\n <!-- GUÍA -->\n <section class="view" id="or-v-guia"><div class="guide">\n  <a class="back" href="#oraciones">← Oraciones</a>\n  <p class="eyebrow">Guía</p>\n  <h1>Cómo se reza <em>el rosario</em></h1>\n  <p class="lead">Unos 20 minutos. Cinco misterios de la vida de Jesús y de María; en cada uno, un Padrenuestro, diez Avemarías y un Gloria, mientras se contempla la escena.</p>\n  <ol class="steps">\n   <li><div><h3>Señal de la cruz</h3><p>«Por la señal de la santa cruz…». Se puede añadir un acto de contrición («Señor mío Jesucristo…»).</p></div></li>\n   <li><div><h3>Inicio, si se quiere</h3><p>En la cruz, el Credo; en la cuenta grande, un Padrenuestro; en las tres pequeñas, tres Avemarías (por la fe, la esperanza y la caridad); después, el Gloria.</p></div></li>\n   <li><div><h3>Se anuncia el misterio</h3><p>«Primer misterio gozoso: la Encarnación del Hijo de Dios». Un momento de silencio para imaginar la escena.</p></div></li>\n   <li><div><h3>Padrenuestro, diez Avemarías y Gloria</h3><p>El Padrenuestro en la cuenta grande y un Avemaría en cada una de las diez pequeñas. Al final, el Gloria y las jaculatorias.</p></div></li>\n   <li><div><h3>Así cinco veces</h3><p>Uno por cada misterio del día. Al terminar, la Salve y, si se quiere, un Padrenuestro, Avemaría y Gloria por las intenciones del Papa.</p></div></li>\n  </ol>\n  <h2>Rezarlo en grupo</h2>\n  <p class="lead" style="font-size:16px">Quien dirige dice la primera parte de cada oración y los demás responden con la segunda. Es costumbre turnarse: cada misterio lo dirige una persona distinta.</p>\n  <div class="duo">\n   <div><small class="who" style="display:block">Dirige</small><b>«Dios te salve, María, llena eres de gracia…»</b></div>\n   <div><small class="who" style="display:block">Responden</small><b>«Santa María, Madre de Dios, ruega por nosotros…»</b></div>\n  </div>\n  <h2>Qué misterios tocan cada día</h2>\n  <table><thead><tr><th>Misterios</th><th>Días</th><th>Qué se contempla</th></tr></thead><tbody id="or-gTable"></tbody></table>\n  <a class="btn pri" href="#oraciones/rosario">Rezarlo ahora con el asistente</a>\n </div></section>\n ';
function build() {
 if (BUILT) return; BUILT = true; setFs(store.fs || 1);
 document.getElementById('or').innerHTML = HTML;
 $('#or-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.cat = b.textContent; save(); renderHome(); });
 $('#or-q').addEventListener('input', renderList);
 $('#or-oCredo').addEventListener('change', updDur);
 $('#or-gTable').innerHTML = Object.values(MYST).map(m => `<tr><td><b>${m.n}</b></td><td>${m.dias}</td><td>${m.que}</td></tr>`).join('');
 $('#or-start').onclick = () => {
 store.myst = document.querySelector('[name=myst]:checked').value; store.mode = document.querySelector('[name=mode]:checked').value;
 ['oVoz','oCredo','oFatima','oPapa'].forEach(id => store[id] = $('#or-' + id).checked); save();
 startSession(rosarySteps(store.myst, {credo:store.oCredo, fatima:store.oFatima, papa:store.oPapa}), 'Santo Rosario', true);
};
}
function show(v) { document.querySelectorAll('#or .view').forEach(x => x.classList.toggle('on', x.id === 'or-v-' + v)); document.body.classList.toggle('or-rezando', v === 'rezar'); window.scrollTo(0, 0); }
function go(h) { location.hash = h === 'oraciones' ? 'oraciones' : 'oraciones/' + h; }
function stopAll() { document.body.classList.remove('or-rezando'); pantalla(false); stopVoice(); if (SES) { clearTimeout(SES.t); SES = null; } }
function route(sub) {
 build();
 const h = sub || '';
 if (h !== 'rezar') stopAll();
 if (h.startsWith('o/')) { show('oracion'); renderPrayer(h.slice(2)); document.title = ((P.find(x => x.id === h.slice(2)) || {}).t || 'Oraciones') + ' · Hoy hay misa'; return; }
 document.title = 'Oraciones · Hoy hay misa';
 if (h === 'rosario') { show('rosario'); renderSetup(); document.title = 'Santo Rosario · Hoy hay misa'; }
 else if (h === 'guia') { show('guia'); document.title = 'Cómo rezar el rosario · Hoy hay misa'; }
 else if (h === 'rezar') { if (!SES) return go('rosario'); show('rezar'); }
 else { show('oraciones'); renderHome(); }
}
// Todos los textos que puede decir el asistente (para generar los audios).
function textos() {
 const T = new Set(), add = x => { if (x) T.add(x.trim()); };
 for (const k of Object.keys(MYST)) rosarySteps(k, {credo:true, fatima:true, papa:true}).forEach(s => [s.a, s.b, s.todos, s.anuncio].forEach(add));
 P.forEach(p => prayerSteps(p).forEach(s => [s.a, s.b, s.todos].forEach(add)));
 return [...T];
}
return { route, stop: stopAll, textos, clave };
})();
