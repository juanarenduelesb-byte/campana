// Aprender: la fe contada paso a paso, para niños y para cualquiera. Historias de la Biblia con escenas,
// los Mandamientos, los Sacramentos, la Misa paso a paso y lo que creemos, con pequeños retos y estrellas.
const AP = (function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- progreso (solo se guarda si se aceptan las preferencias) ----------
const KEY = 'campana.ap';
const puedo = () => { try { const c = JSON.parse(localStorage.getItem('campana.consent')); return !!(c && c.pref && Date.now() - c.t < 365 * 864e5); } catch (e) { return false; } };
let P = {}; try { P = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
P.e = P.e || {};
const guarda = () => { if (!puedo()) return; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
const tiene = k => !!P.e[k];
const gana = k => { if (P.e[k]) return false; P.e[k] = 1; guarda(); return true; };

// ---------- contenido ----------
const H = [
 {id:'creacion', t:'La Creación', ref:'Génesis 1–2', img:'creacion', s:[
  'Al principio no había nada. Solo estaba Dios, que es amor.',
  'Dios dijo: «Que exista la luz». Y hubo luz. Después hizo el cielo, el mar y la tierra, las plantas, el sol, la luna y las estrellas.',
  'Llenó el mundo de peces, de aves y de animales de todas las formas y colores. Y vio que todo era bueno.',
  'Por último creó al hombre y a la mujer a su imagen, para que fueran amigos suyos y cuidaran de todo. Y vio que era muy bueno. El séptimo día, descansó.'],
  ens:'Todo lo que existe es un regalo de Dios, y nos lo confía para que lo cuidemos.',
  q:[['¿Qué hizo Dios el séptimo día?',['Creó a los peces','Descansó','Hizo la luna'],1],['¿A imagen de quién creó Dios al hombre y a la mujer?',['A su propia imagen','A imagen de los ángeles','A imagen de las estrellas'],0]]},
 {id:'noe', t:'El arca de Noé', ref:'Génesis 6–9', img:'noe', s:[
  'La gente se había olvidado de Dios y hacía mucho mal. Pero Noé era un hombre bueno y escuchaba a Dios.',
  'Dios le pidió que construyera un arca enorme y que entrara en ella con su familia y una pareja de cada animal.',
  'Llovió durante cuarenta días y cuarenta noches. El agua lo cubrió todo, pero el arca flotaba a salvo.',
  'Cuando las aguas bajaron, una paloma volvió con una rama de olivo. Dios puso un arcoíris en el cielo como señal de su alianza: nunca dejaría solos a los hombres.'],
  ens:'Dios cuida de quienes confían en Él, y siempre cumple sus promesas.',
  q:[['¿Qué trajo la paloma a Noé?',['Una piedra','Una rama de olivo','Una flor'],1],['¿Qué señal puso Dios en el cielo?',['Una estrella','Un arcoíris','Una nube'],1]]},
 {id:'moises', t:'Moisés y el mar Rojo', ref:'Éxodo 14', img:'moises', s:[
  'El pueblo de Israel vivía como esclavo en Egipto. Dios escogió a Moisés para liberarlo.',
  'Salieron de noche, pero el faraón los persiguió con sus carros. Delante tenían el mar. ¡No había salida!',
  'Moisés extendió la mano sobre el mar y Dios abrió un camino entre las aguas. El pueblo pasó por tierra seca.',
  'Al otro lado, el pueblo cantó de alegría: Dios los había salvado y los llevaba a una tierra nueva.'],
  ens:'Dios nos libera de lo que nos esclaviza y abre caminos donde no los vemos.',
  q:[['¿Dónde vivía el pueblo de Israel como esclavo?',['En Egipto','En Roma','En Belén'],0],['¿Qué hizo Dios con el mar?',['Lo secó para siempre','Abrió un camino entre las aguas','Lo convirtió en hielo'],1]]},
 {id:'david', t:'David y Goliat', ref:'1 Samuel 17', img:'david', s:[
  'Un gigante llamado Goliat desafiaba al ejército de Israel. Nadie se atrevía a luchar contra él.',
  'David era solo un pastor joven, pero confiaba en Dios: «El Señor, que me libró del león y del oso, me librará también de él».',
  'No quiso armadura. Cogió cinco piedras lisas del río y su honda.',
  'Lanzó una piedra, que dio en la frente del gigante, y Goliat cayó. Con Dios, el pequeño venció al fuerte.'],
  ens:'Lo que importa no es ser grande o fuerte, sino confiar en Dios.',
  q:[['¿Qué era David antes de enfrentarse a Goliat?',['Un rey','Un pastor','Un soldado'],1],['¿Con qué venció David a Goliat?',['Con una espada','Con una honda y una piedra','Con un escudo'],1]]},
 {id:'navidad', t:'Nace Jesús', ref:'Lucas 2', img:'navidad', s:[
  'María y José viajaron a Belén. No encontraron sitio en la posada y se refugiaron en un establo.',
  'Allí nació Jesús, el Hijo de Dios. María lo envolvió en pañales y lo acostó en un pesebre.',
  'Unos ángeles anunciaron a los pastores: «Os ha nacido un Salvador». Los pastores corrieron a verlo.',
  'Una estrella guio después a unos Magos de Oriente, que le adoraron y le ofrecieron oro, incienso y mirra.'],
  ens:'Dios se hizo niño para estar cerca de nosotros. Por eso celebramos la Navidad.',
  q:[['¿Dónde nació Jesús?',['En Nazaret','En Belén','En Jerusalén'],1],['¿Qué regalaron los Magos a Jesús?',['Oro, incienso y mirra','Pan, vino y aceite','Una estrella'],0]]},
 {id:'panes', t:'Los panes y los peces', ref:'Juan 6', img:'panes', s:[
  'Una gran multitud seguía a Jesús para escucharle. Se hizo tarde y no tenían nada que comer.',
  'Un muchacho tenía cinco panes y dos peces. «¿Qué es esto para tanta gente?», dijeron los discípulos.',
  'Jesús tomó los panes, dio gracias a Dios y los repartió. Comieron más de cinco mil hombres, y todos quedaron saciados.',
  'Con lo que sobró llenaron doce cestos. Lo poco que el muchacho compartió, en manos de Jesús, fue suficiente para todos.'],
  ens:'Cuando compartimos lo que tenemos, aunque sea poco, Jesús lo multiplica.',
  q:[['¿Cuántos panes tenía el muchacho?',['Dos','Cinco','Doce'],1],['¿Cuántos cestos sobraron?',['Doce','Tres','Ninguno'],0]]},
 {id:'prodigo', t:'El hijo pródigo', ref:'Lucas 15', img:'prodigo', s:[
  'Un hijo pidió a su padre su parte de la herencia y se fue lejos. Allí lo gastó todo.',
  'Se quedó sin nada y tuvo que cuidar cerdos. Tenía tanta hambre que pensó: «Volveré a mi padre y le pediré perdón».',
  'Cuando aún estaba lejos, su padre lo vio, corrió hacia él, lo abrazó y lo besó.',
  'El padre hizo una gran fiesta: «Este hijo mío estaba perdido y lo hemos encontrado».'],
  ens:'Dios es como ese padre: siempre nos espera y nos perdona cuando volvemos a Él.',
  q:[['¿Qué hizo el padre al ver volver a su hijo?',['Se enfadó','Corrió a abrazarlo','Le cerró la puerta'],1],['¿A quién se parece el padre de la parábola?',['A Dios, que perdona','A un rey enfadado','A un vecino'],0]]},
 {id:'jueves', t:'La Última Cena', ref:'Lucas 22 · Juan 13', img:'jueves', s:[
  'La noche antes de morir, Jesús cenó con sus amigos, los apóstoles.',
  'Se arrodilló y les lavó los pies, como un servidor: «Os he dado ejemplo para que hagáis lo mismo».',
  'Tomó pan, dio gracias y dijo: «Esto es mi Cuerpo». Después tomó el cáliz: «Esta es mi Sangre».',
  '«Haced esto en memoria mía». Así nació la Eucaristía, que celebramos en cada Misa.'],
  ens:'En cada Misa Jesús se nos da de verdad en el pan y el vino consagrados.',
  q:[['¿Qué hizo Jesús antes de la cena?',['Lavó los pies a sus amigos','Se fue a dormir','Cantó'],0],['¿Qué sacramento nació en la Última Cena?',['El Bautismo','La Eucaristía','El Matrimonio'],1]]},
 {id:'pascua', t:'¡Jesús ha resucitado!', ref:'Mateo 28 · Juan 20', img:'pascua', s:[
  'Jesús murió en la cruz el Viernes Santo y lo pusieron en un sepulcro cerrado con una gran piedra.',
  'El domingo, muy temprano, unas mujeres fueron al sepulcro. ¡La piedra estaba quitada!',
  'Un ángel les dijo: «No está aquí. Ha resucitado, como había dicho».',
  'Jesús se apareció a sus amigos, vivo y lleno de alegría. La muerte no tiene la última palabra.'],
  ens:'Jesús vive. Por eso el domingo es el día más importante de la semana para los cristianos.',
  q:[['¿Qué día resucitó Jesús?',['El viernes','El domingo','El lunes'],1],['¿Qué encontraron las mujeres en el sepulcro?',['La piedra quitada y el sepulcro vacío','A unos soldados dormidos','Un tesoro'],0]]},
 {id:'pentecostes', t:'Pentecostés', ref:'Hechos 2', img:'pentecostes', s:[
  'Después de volver al cielo, Jesús prometió enviar a sus amigos el Espíritu Santo.',
  'Los apóstoles estaban reunidos con María. De repente se oyó un ruido como de viento fuerte.',
  'Sobre cada uno se posó como una lengua de fuego, y quedaron llenos del Espíritu Santo.',
  'Salieron sin miedo a anunciar a Jesús, y gente de muchos países les entendía en su propia lengua. Así empezó la Iglesia.'],
  ens:'El Espíritu Santo nos da fuerza y valentía para vivir como cristianos.',
  q:[['¿Cómo se posó el Espíritu Santo sobre los apóstoles?',['Como lenguas de fuego','Como una nube','Como una estrella'],0],['¿Quién estaba con los apóstoles?',['María, la madre de Jesús','El faraón','Goliat'],0]]},
];

const MAND = [
 ['Amarás a Dios sobre todas las cosas.','Dios es lo primero en tu vida: le hablas, le das gracias y confías en Él.','Empezar el día diciéndole «gracias» a Dios.'],
 ['No tomarás el nombre de Dios en vano.','El nombre de Dios, de la Virgen y de los santos se dice con respeto y cariño.','No usar el nombre de Dios para enfadarte ni para jurar.'],
 ['Santificarás las fiestas.','Los domingos y las fiestas son para Dios y para la familia: vamos a Misa y descansamos.','Ir a Misa el domingo con tu familia.'],
 ['Honrarás a tu padre y a tu madre.','Quieres, obedeces y ayudas a tus padres y a quienes te cuidan.','Ayudar en casa sin que te lo pidan.'],
 ['No matarás.','La vida es un regalo de Dios: cuidas la tuya y la de los demás, y no haces daño a nadie.','No pegar ni insultar, y defender al que lo pasa mal.'],
 ['No cometerás actos impuros.','Tu cuerpo es un regalo y se cuida y se respeta, igual que el de los demás.','Respetar tu cuerpo y el de los demás.'],
 ['No robarás.','Respetas lo que es de otros y compartes lo tuyo.','Devolver lo que encuentras y no quedarte lo que no es tuyo.'],
 ['No dirás falso testimonio ni mentirás.','Dices siempre la verdad, aunque cueste.','Decir la verdad aunque te vayan a reñir.'],
 ['No consentirás pensamientos ni deseos impuros.','Cuidas también lo que piensas y lo que miras.','Apartar la vista de lo que no te hace bien.'],
 ['No codiciarás los bienes ajenos.','Estás contento con lo que tienes y te alegras de lo bueno de los demás.','Alegrarte cuando a un amigo le regalan algo.'],
];
const MANDQ = [['Le dices a tu madre que has hecho los deberes, pero no es verdad.',7],['Te encuentras una cartera en el parque y la entregas.',6],['El domingo vas a Misa con tu familia.',2],['Ayudas a tu padre a poner la mesa.',3],['Defiendes a un compañero al que insultan.',4]];

const SAC = [
 {g:'Iniciación', n:'Bautismo', i:'agua', sig:'El agua', d:'Nos hace hijos de Dios y miembros de la Iglesia, y borra el pecado original. Es la puerta de los demás sacramentos.', q:'Normalmente, de bebés. Lo celebra el sacerdote o el diácono.'},
 {g:'Iniciación', n:'Confirmación', i:'aceite', sig:'El santo crisma y la imposición de manos', d:'El Espíritu Santo nos llena con sus dones para vivir como cristianos valientes.', q:'Al crecer. Normalmente lo celebra el obispo.'},
 {g:'Iniciación', n:'Eucaristía', i:'pan', sig:'El pan y el vino', d:'Jesús se nos da de verdad: el pan y el vino se convierten en su Cuerpo y su Sangre.', q:'En cada Misa. La primera vez es la Primera Comunión.'},
 {g:'Curación', n:'Penitencia', i:'abrazo', sig:'La absolución del sacerdote', d:'Dios nos perdona los pecados cuando nos arrepentimos y nos confesamos. ¡Como el padre del hijo pródigo!', q:'Siempre que lo necesites, con un sacerdote.'},
 {g:'Curación', n:'Unción de enfermos', i:'aceite', sig:'El óleo de los enfermos', d:'Da fuerza, paz y consuelo a quien está enfermo o es muy mayor.', q:'Cuando alguien está grave o muy mayor. Lo celebra el sacerdote.'},
 {g:'Servicio', n:'Orden sacerdotal', i:'estola', sig:'La imposición de manos del obispo', d:'Consagra a diáconos, sacerdotes y obispos para servir a la Iglesia y celebrar los sacramentos.', q:'A quien Dios llama a ser sacerdote.'},
 {g:'Servicio', n:'Matrimonio', i:'anillos', sig:'El «sí, quiero» de los novios ante Dios', d:'Une a un hombre y una mujer para quererse toda la vida y formar una familia.', q:'Los novios se lo dan el uno al otro, ante el sacerdote.'},
];
const SACQ = [['¿Cuál es el signo del Bautismo?',['El agua','El pan','Los anillos'],0],['¿Qué sacramento nos perdona los pecados?',['La Confirmación','La Penitencia','El Orden sacerdotal'],1],['¿Cuántos sacramentos hay?',['Tres','Diez','Siete'],2]];

// La Misa: posturas: p = de pie, s = sentados, r = de rodillas
const MISA = [
 {t:'Ritos iniciales', d:'Nos reunimos como familia de Dios.', x:[['Entrada','Se canta mientras el sacerdote entra.','p'],['Saludo','«En el nombre del Padre, y del Hijo, y del Espíritu Santo». Respondemos: «Amén».','p'],['Acto penitencial','Pedimos perdón: «Señor, ten piedad».','p'],['Gloria','Alabamos a Dios. Los domingos y fiestas, menos en Adviento y Cuaresma.','p']]},
 {t:'Liturgia de la Palabra', d:'Dios nos habla.', x:[['Lecturas','Escuchamos la Biblia. Al final: «Palabra de Dios» — «Te alabamos, Señor».','s'],['Salmo','Respondemos cantando o rezando.','s'],['Evangelio','Nos ponemos en pie y hacemos tres cruces: en la frente, la boca y el pecho.','p'],['Homilía','El sacerdote nos explica la Palabra de Dios.','s'],['Credo y peticiones','Decimos lo que creemos y rezamos por todos.','p']]},
 {t:'Liturgia eucarística', d:'Jesús se hace presente.', x:[['Ofrendas','Se llevan al altar el pan y el vino.','s'],['Santo','«Santo, Santo, Santo es el Señor…».','p'],['Consagración','El pan y el vino se convierten en el Cuerpo y la Sangre de Jesús. Es el momento más importante.','r'],['Padrenuestro y paz','Rezamos la oración de Jesús y nos damos la paz.','p'],['Comunión','«El Cuerpo de Cristo» — «Amén». Recibimos a Jesús.','p']]},
 {t:'Ritos de conclusión', d:'Salimos a vivirlo.', x:[['Bendición','El sacerdote nos bendice y hacemos la señal de la cruz.','p'],['Despedida','«Podéis ir en paz» — «Demos gracias a Dios».','p']]},
];
const MISAQ = [['¿Cuál es el momento más importante de la Misa?',['La homilía','La consagración','La entrada'],1],['¿Cómo escuchamos el Evangelio?',['Sentados','De rodillas','De pie'],2],['¿Qué respondemos al recibir la Comunión?',['Amén','Gracias','Aleluya'],0]];

const CRE = [
 ['Dios Padre','Creó el cielo y la tierra, y todo lo que existe. Nos quiere como el mejor de los padres.','sol'],
 ['Jesucristo','El Hijo de Dios se hizo hombre, nació de María, murió en la cruz por nosotros y resucitó.','cruz'],
 ['El Espíritu Santo','Es el amor de Dios que vive en nosotros y nos da fuerza para hacer el bien.','paloma'],
 ['La Santísima Trinidad','Un solo Dios en tres personas: Padre, Hijo y Espíritu Santo.','tri'],
 ['La Virgen María','La Madre de Jesús y Madre nuestra. Dijo «sí» a Dios.','estrella'],
 ['La Iglesia','La gran familia de los hijos de Dios, que sigue a Jesús en todo el mundo.','iglesia'],
 ['La vida eterna','Jesús nos promete resucitar y vivir para siempre con Dios en el cielo.','luz'],
];
const CREQ = [['¿Cuántas personas hay en la Santísima Trinidad?',['Una','Tres','Siete'],1],['¿Quién es la Madre de Jesús?',['Santa Ana','La Virgen María','Santa Isabel'],1]];

const TOTAL = H.length + 4;

// ---------- iconos ----------
const I = (d, w = 1.8) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:${w}">${d}</svg>`;
const IC = {
 libro: I('<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>'),
 tablas: I('<path d="M4 20V8a4 4 0 0 1 7 0v12z"/><path d="M13 20V8a4 4 0 0 1 7 0v12z"/><path d="M6 11h3M6 14h3M15 11h3M15 14h3"/>'),
 siete: I('<circle cx="12" cy="12" r="2"/><circle cx="12" cy="4.5" r="1.6"/><circle cx="18.5" cy="8" r="1.6"/><circle cx="18.5" cy="16" r="1.6"/><circle cx="12" cy="19.5" r="1.6"/><circle cx="5.5" cy="16" r="1.6"/><circle cx="5.5" cy="8" r="1.6"/>'),
 misa: I('<path d="M7 9h10l-1.5 6a3.5 3.5 0 0 1-7 0z"/><path d="M12 18v3M9 21h6"/><circle cx="12" cy="5" r="2"/>'),
 credo: I('<path d="M12 3v18M6 9h12"/>'),
 rezar: I('<path d="M12 2.5v4.5M9.8 4.7h4.4"/><circle cx="12" cy="11" r="1.5"/><circle cx="7.6" cy="13.2" r="1.5"/><circle cx="16.4" cy="13.2" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>'),
 star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>',
 der: I('<path d="M9 6l6 6-6 6"/>', 2.2), izq: I('<path d="M15 6l-6 6 6 6"/>', 2.2), x: I('<path d="M6 6l12 12M18 6L6 18"/>', 2.2),
 p: I('<circle cx="12" cy="4.5" r="2"/><path d="M12 7v8M8 10h8M10 21l2-6 2 6"/>'),
 s: I('<circle cx="10" cy="4.5" r="2"/><path d="M10 7v6h6v7M10 13H6v7"/>'),
 r: I('<circle cx="11" cy="4.5" r="2"/><path d="M11 7v6l5 3v4M11 13l-4 7h4"/>'),
 agua: I('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'), aceite: I('<path d="M9 3h6M10 3v3l-4 5v9h12v-9l-4-5V3"/>'), pan: I('<ellipse cx="12" cy="13" rx="8" ry="5"/><path d="M8 11q4-3 8 0"/>'),
 abrazo: I('<circle cx="9" cy="6" r="2.4"/><circle cx="15" cy="7" r="2.2"/><path d="M5 20v-6a4 4 0 0 1 8 0M11 20v-5a4 4 0 0 1 8 0v5M8 14q4 4 8 0"/>'), estola: I('<path d="M8 3v18M16 3v18M8 3q4 4 8 0M6 21h4M14 21h4"/>'), anillos: I('<circle cx="9" cy="14" r="5"/><circle cx="15" cy="12" r="5"/>'),
 sol: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'), cruz: I('<path d="M12 3v18M7 8h10"/>'), paloma: I('<path d="M3 12q5-6 11-3l4-3 1 4q-3 7-11 7z"/><path d="M8 17l-2 4"/>'),
 tri: I('<path d="M12 4l8 14H4z"/><circle cx="12" cy="12.5" r="2"/>'), estrella: I('<path d="M12 3l2.3 5.6 6 .5-4.6 3.9 1.4 5.9L12 15.8l-5.1 3.1 1.4-5.9-4.6-3.9 6-.5z"/>'), iglesia: I('<path d="M4 21V11l8-6 8 6v10z"/><path d="M12 2v5M10 3.5h4M10 21v-5h4v5"/>'), luz: I('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="2 3"/>'),
};
const POS = {p:'De pie', s:'Sentados', r:'De rodillas'};

// ---------- confeti ----------
function confeti(x, y) {
 if (reduce()) return;
 const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
 c.className = 'ap-conf'; c.width = innerWidth * dpr; c.height = innerHeight * dpr; document.body.appendChild(c);
 const g = c.getContext('2d'); g.scale(dpr, dpr);
 const col = ['#E5B84B', '#6B1426', '#F3CF72', '#d68aa0', '#2F8A57', '#FAF6F2'];
 const N = Array.from({length: 90}, () => ({x: x ?? innerWidth / 2, y: y ?? innerHeight / 2, vx: (Math.random() - .5) * 13, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - .5) * .4, c: col[Math.random() * col.length | 0], s: Math.random() < .3}));
 let t = 0;
 (function f() {
  g.clearRect(0, 0, innerWidth, innerHeight); t++;
  N.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; if (p.s) { g.beginPath(); g.arc(0, 0, p.r / 2, 0, 7); g.fill(); } else g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); });
  if (t < 110) requestAnimationFrame(f); else c.remove();
 })();
}
function estrellaVuela(from) {
 const st = $('#ap-stars'); if (!st || reduce()) return;
 const a = from.getBoundingClientRect(), b = st.getBoundingClientRect();
 const e = document.createElement('div'); e.className = 'ap-fly'; e.innerHTML = IC.star; document.body.appendChild(e);
 e.style.left = a.left + a.width / 2 - 18 + 'px'; e.style.top = a.top + a.height / 2 - 18 + 'px';
 requestAnimationFrame(() => { e.style.transform = `translate(${b.left - a.left - a.width / 2 + 30}px,${b.top - a.top - a.height / 2 + 12}px) scale(.6)`; e.style.opacity = '.2'; });
 setTimeout(() => { e.remove(); st.classList.add('pop'); setTimeout(() => st.classList.remove('pop'), 500); }, 750);
}

// ---------- piezas comunes ----------
const nE = () => Object.keys(P.e).length;
const barra = (volver = '#aprender') => `<div class="ap-bar"><a class="ap-back" href="${volver}">${IC.izq}<span>Aprender</span></a><span class="ap-stars" id="ap-stars">${IC.star}<b>${nE()}</b><small>/ ${TOTAL}</small></span></div>`;
const svgCache = {};
const escena = k => svgCache[k] || (svgCache[k] = fetch('img/aprender/' + k + '.svg').then(r => r.ok ? r.text() : '').catch(() => ''));

// Reto: preguntas una a una; al acertar todas, estrella
function reto(el, qs, clave, alFinal) {
 let i = 0, fallos = 0;
 const pinta = () => {
  const [p, ops, ok] = qs[i];
  el.innerHTML = `<div class="ap-quiz"><p class="ap-qn">Reto · ${i + 1} de ${qs.length}</p><h3>${esc(p)}</h3><div class="ap-ops">${ops.map((o, j) => `<button type="button" class="ap-op" data-j="${j}" style="--d:${j * 70}ms"><span>${'ABC'[j]}</span>${esc(o)}</button>`).join('')}</div></div>`;
  el.querySelectorAll('.ap-op').forEach(b => b.onclick = () => {
   const j = +b.dataset.j;
   if (j === ok) {
    b.classList.add('ok'); el.querySelectorAll('.ap-op').forEach(x => x.disabled = true);
    const r = b.getBoundingClientRect(); confeti(r.left + r.width / 2, r.top);
    setTimeout(() => { i++; i < qs.length ? pinta() : fin(); }, 900);
   } else { fallos++; b.classList.add('no'); b.disabled = true; if (navigator.vibrate) navigator.vibrate(40); }
  });
 };
 const fin = () => {
  const nueva = gana(clave);
  el.innerHTML = `<div class="ap-win"><div class="ap-medal">${IC.star}</div><h3>${nueva ? '¡Has ganado una estrella!' : '¡Reto superado otra vez!'}</h3><p>${fallos ? 'Lo has conseguido. ¡Así se aprende!' : '¡Sin un solo fallo! Eres un crack.'}</p><div class="ap-acts">${alFinal || '<a class="btn pri" href="#aprender">Seguir aprendiendo</a>'}</div></div>`;
  confeti(); if (nueva) estrellaVuela(el.querySelector('.ap-medal'));
  const sb = $('#ap-stars b'); if (sb) sb.textContent = nE();
 };
 pinta();
}

// ---------- portada de Aprender ----------
function home() {
 const hechas = H.filter(h => tiene('h:' + h.id)).length, sig = H.find(h => !tiene('h:' + h.id));
 const pct = nE() / TOTAL, R = 46, L = 2 * Math.PI * R;
 const ruta = (href, ic, t, d, k, n, cls) => `<a class="ap-path ${cls}" href="${href}"><span class="ap-pi">${ic}</span><span class="ap-pt"><b>${t}</b><small>${d}</small></span><span class="ap-pk">${k ? '<span class="ap-ok">' + IC.star + '</span>' : n}</span></a>`;
 $('#ap').innerHTML = `
  <section class="ap-hero">
   <div class="ap-hl">
    <p class="eyebrow">Aprender</p>
    <h1>La fe, contada paso a paso.</h1>
    <p class="lead">Historias de la Biblia, los Mandamientos, los Sacramentos y la Misa, explicados de forma sencilla. Para niños, para catequesis y para cualquiera que quiera aprender.</p>
    ${sig ? `<a class="btn pri ap-go" href="#aprender/historia/${sig.id}">${IC.libro}${hechas ? 'Continúa' : 'Empieza'}: ${esc(sig.t)}</a>` : '<a class="btn pri ap-go" href="#aprender/misa">Repasa la Misa</a>'}
   </div>
   <div class="ap-ring" aria-label="${nE()} de ${TOTAL} estrellas">
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="bg"/><circle cx="60" cy="60" r="${R}" class="fg" style="stroke-dasharray:${L};stroke-dashoffset:${L * (1 - pct)}"/></svg>
    <div><span class="ap-ri">${IC.star}</span><b>${nE()}</b><small>de ${TOTAL} estrellas</small></div>
   </div>
  </section>

  <h2 class="ap-h2">Historias de la Biblia <small>${hechas}/${H.length}</small></h2>
  <div class="ap-shelf" id="ap-shelf">${H.map((h, i) => `<a class="ap-story${tiene('h:' + h.id) ? ' done' : ''}" href="#aprender/historia/${h.id}" style="--d:${i * 50}ms"><span class="ap-sm" data-img="${h.img}"></span><b>${esc(h.t)}</b><small>${esc(h.ref)}</small>${tiene('h:' + h.id) ? '<span class="ap-ok">' + IC.star + '</span>' : ''}</a>`).join('')}</div>

  <h2 class="ap-h2">Lo esencial</h2>
  <div class="ap-paths">
   ${ruta('#aprender/mandamientos', IC.tablas, 'Los 10 Mandamientos', 'El camino para vivir con Dios y con los demás', tiene('mand'), '10', 'c1')}
   ${ruta('#aprender/sacramentos', IC.siete, 'Los 7 Sacramentos', 'Los regalos de Dios en cada etapa de la vida', tiene('sac'), '7', 'c2')}
   ${ruta('#aprender/misa', IC.misa, 'La Misa, paso a paso', 'Qué pasa en cada momento y qué hacemos', tiene('misa'), '4', 'c3')}
   ${ruta('#aprender/creemos', IC.credo, 'Lo que creemos', 'Lo más importante de nuestra fe, en 7 claves', tiene('cre'), '7', 'c4')}
   ${ruta('#oraciones', IC.rezar, 'Aprende a rezar', 'Las oraciones de siempre y el rosario guiado', false, '→', 'c5')}
  </div>
  ${puedo() ? '' : '<p class="ap-note">Tus estrellas se guardan en este dispositivo si aceptas las preferencias en «Configurar cookies».</p>'}`;
 $('#ap-shelf').querySelectorAll('[data-img]').forEach(e => escena(e.dataset.img).then(s => { e.innerHTML = s; }));
}

// ---------- una historia ----------
function historia(id) {
 const h = H.find(x => x.id === id); if (!h) return home();
 const pasos = h.s.length + 1; let i = 0;
 $('#ap').innerHTML = barra() + `<article class="ap-tale">
   <div class="ap-stage"><div class="ap-scene" id="ap-scene"></div></div>
   <div class="ap-tx"><p class="ap-ref">${esc(h.ref)}</p><h1>${esc(h.t)}</h1><div class="ap-dots" id="ap-dots">${Array.from({length: pasos}, (_, k) => `<i data-k="${k}"></i>`).join('')}</div><div class="ap-says" id="ap-says" aria-live="polite"></div>
   <div class="ap-nav"><button type="button" class="ap-rb" id="ap-prev" aria-label="Anterior">${IC.izq}</button><button type="button" class="btn pri ap-next" id="ap-next">Siguiente${IC.der}</button></div></div>
  </article><div id="ap-q"></div>`;
 escena(h.img).then(s => { const e = $('#ap-scene'); if (e) e.innerHTML = s; });
 const pinta = () => {
  const says = $('#ap-says'), last = i === h.s.length;
  const txt = last ? `<p class="ap-lesson"><span>Lo que nos enseña</span>${esc(h.ens)}</p>` : `<p>${h.s[i].split(' ').map((w, k) => `<span class="w" style="--k:${k}">${esc(w)} </span>`).join('')}</p>`;
  says.classList.remove('in'); void says.offsetWidth; says.innerHTML = txt; says.classList.add('in');
  $('#ap-scene').style.setProperty('--z', 1 + i * .06); $('#ap-scene').style.setProperty('--x', ((i % 2 ? -1 : 1) * i * 1.6) + '%');
  $('#ap-dots').querySelectorAll('i').forEach((d, k) => d.className = k < i ? 'v' : k === i ? 'on' : '');
  $('#ap-prev').disabled = i === 0;
  $('#ap-next').innerHTML = last ? 'Hacer el reto' + IC.star : 'Siguiente' + IC.der;
 };
 const sigue = () => {
  if (i < h.s.length) { i++; pinta(); return; }
  const idx = H.indexOf(h), prox = H[idx + 1];
  const q = $('#ap-q'); $('.ap-tale').classList.add('quiz');
  reto(q, h.q, 'h:' + h.id, (prox ? `<a class="btn pri" href="#aprender/historia/${prox.id}">Siguiente historia: ${esc(prox.t)}</a>` : '') + '<a class="btn" href="#aprender">Volver a Aprender</a>');
  q.scrollIntoView({behavior: reduce() ? 'auto' : 'smooth', block: 'start'});
 };
 $('#ap-next').onclick = sigue;
 $('#ap-prev').onclick = () => { if (i > 0) { i--; pinta(); } };
 $('.ap-stage').onclick = sigue;
 pinta();
}

// ---------- mandamientos ----------
function mandamientos() {
 const vistos = new Set();
 const rom = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Los 10 Mandamientos</h1><p class="lead">Dios se los dio a Moisés en dos tablas de piedra. No son prohibiciones sin más: son el camino para ser felices y querer de verdad. Toca cada número.</p></header>
  <div class="ap-tabs"><div class="ap-tab">${rom.slice(0, 3).map((r, k) => `<button type="button" data-k="${k}">${r}</button>`).join('')}<small>Amar a Dios</small></div><div class="ap-tab">${rom.slice(3).map((r, k) => `<button type="button" data-k="${k + 3}">${r}</button>`).join('')}<small>Amar a los demás</small></div></div>
  <div class="ap-card" id="ap-mc"><p class="ap-hint">Toca un mandamiento para descubrirlo</p></div>
  <p class="ap-prog" id="ap-mp">0 de 10 descubiertos</p><div id="ap-q"></div>`;
 const ver = k => {
  vistos.add(k);
  document.querySelectorAll('.ap-tab button').forEach(b => { b.classList.toggle('on', +b.dataset.k === k); if (vistos.has(+b.dataset.k)) b.classList.add('v'); });
  const [f, m, e] = MAND[k], c = $('#ap-mc');
  c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip');
  c.innerHTML = `<p class="ap-num">${k + 1}.º mandamiento</p><h2>${esc(f)}</h2><p><b>Qué significa.</b> ${esc(m)}</p><p class="ap-eg"><b>Por ejemplo:</b> ${esc(e)}</p>`;
  $('#ap-mp').textContent = vistos.size + ' de 10 descubiertos';
  if (innerWidth < 760) c.scrollIntoView({behavior: reduce() ? 'auto' : 'smooth', block: 'center'});
  if (vistos.size === 10 && !$('#ap-q').innerHTML) {
   $('#ap-q').innerHTML = `<div class="ap-ready"><h3>¡Los has descubierto todos!</h3><p>¿Sabrías decir qué mandamiento se cumple en cada situación?</p><button type="button" class="btn pri" id="ap-go">Hacer el reto${IC.star}</button></div>`;
   $('#ap-go').onclick = () => reto($('#ap-q'), MANDQ.map(([s, k]) => { const ops = [k, (k + 3) % 10, (k + 7) % 10].sort(() => Math.random() - .5); return [s, ops.map(o => (o + 1) + '.º ' + MAND[o][0]), ops.indexOf(k)]; }), 'mand');
  }
 };
 document.querySelectorAll('.ap-tab button').forEach(b => b.onclick = () => ver(+b.dataset.k));
}

// ---------- sacramentos ----------
function sacramentos() {
 const vistos = new Set();
 const grupos = ['Iniciación', 'Curación', 'Servicio'], sub = {Iniciación:'Para empezar la vida cristiana', Curación:'Para sanar el alma y el cuerpo', Servicio:'Para servir a los demás'};
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Los 7 Sacramentos</h1><p class="lead">Son signos visibles que Jesús nos dejó para darnos su gracia, su vida. Dale la vuelta a cada carta.</p></header>
  ${grupos.map(g => `<h2 class="ap-h2">${g} <small>${sub[g]}</small></h2><div class="ap-flips">${SAC.map((s, k) => s.g !== g ? '' : `<button type="button" class="ap-flip" data-k="${k}"><span class="f"><span class="ap-fi">${IC[s.i]}</span><b>${esc(s.n)}</b><small>Toca para ver</small></span><span class="b"><b>${esc(s.n)}</b><span>${esc(s.d)}</span><em><b>Signo:</b> ${esc(s.sig)}</em><em><b>Cuándo:</b> ${esc(s.q)}</em></span></button>`).join('')}</div>`).join('')}
  <p class="ap-prog" id="ap-sp">0 de 7 descubiertos</p><div id="ap-q"></div>`;
 document.querySelectorAll('.ap-flip').forEach(b => b.onclick = () => {
  b.classList.toggle('on'); vistos.add(+b.dataset.k); $('#ap-sp').textContent = vistos.size + ' de 7 descubiertos';
  if (vistos.size === 7 && !$('#ap-q').innerHTML) { $('#ap-q').innerHTML = `<div class="ap-ready"><h3>¡Ya conoces los siete!</h3><button type="button" class="btn pri" id="ap-go">Hacer el reto${IC.star}</button></div>`; $('#ap-go').onclick = () => reto($('#ap-q'), SACQ, 'sac'); }
 });
}

// ---------- la Misa ----------
function misa() {
 const pasos = MISA.flatMap((p, a) => p.x.map((x, b) => ({a, b, x})));
 let i = -1;
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>La Misa, paso a paso</h1><p class="lead">La Misa es el encuentro más importante con Jesús. Recórrela momento a momento: qué pasa, qué decimos y si estamos de pie, sentados o de rodillas.</p></header>
  <ol class="ap-road" id="ap-road">${MISA.map((p, a) => `<li class="ap-part" data-a="${a}"><h2><span>${a + 1}</span>${esc(p.t)}</h2><p class="ap-pd">${esc(p.d)}</p><ol>${p.x.map(([t, d, ps], b) => `<li class="ap-step" data-a="${a}" data-b="${b}"><div class="ap-sh"><b>${esc(t)}</b><span class="ap-pos ${ps}">${IC[ps]}${POS[ps]}</span></div><p>${esc(d)}</p></li>`).join('')}</ol></li>`).join('')}</ol>
  <div class="ap-float"><button type="button" class="btn pri" id="ap-mn">Empezar la Misa${IC.der}</button></div><div id="ap-q"></div>`;
 const pinta = () => {
  document.querySelectorAll('.ap-step').forEach(e => { const k = pasos.findIndex(p => p.a == e.dataset.a && p.b == e.dataset.b); e.classList.toggle('on', k === i); e.classList.toggle('v', k < i); });
  document.querySelectorAll('.ap-part').forEach(e => e.classList.toggle('on', i >= 0 && pasos[i].a == e.dataset.a));
  const cur = document.querySelector('.ap-step.on'); if (cur) cur.scrollIntoView({behavior: reduce() ? 'auto' : 'smooth', block: 'center'});
  const b = $('#ap-mn');
  if (i >= pasos.length - 1) { b.innerHTML = 'Hacer el reto' + IC.star; } else b.innerHTML = (i < 0 ? 'Empezar la Misa' : 'Siguiente momento') + IC.der;
 };
 $('#ap-mn').onclick = () => {
  if (i >= pasos.length - 1) { $('.ap-float').remove(); reto($('#ap-q'), MISAQ, 'misa'); $('#ap-q').scrollIntoView({behavior: 'smooth'}); return; }
  i++; pinta();
 };
}

// ---------- lo que creemos ----------
function creemos() {
 let i = 0;
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Lo que creemos</h1><p class="lead">Lo más importante de nuestra fe, en siete claves. Es lo que decimos cada domingo en el Credo.</p></header>
  <div class="ap-deck" id="ap-deck">${CRE.map(([t, d, ic], k) => `<article class="ap-cc" data-k="${k}"><span class="ap-ci">${IC[ic]}</span><p class="ap-num">${k + 1} de ${CRE.length}</p><h2>${esc(t)}</h2><p>${esc(d)}</p></article>`).join('')}</div>
  <div class="ap-nav ap-navc"><button type="button" class="ap-rb" id="ap-cp" aria-label="Anterior">${IC.izq}</button><button type="button" class="btn pri" id="ap-cn">Siguiente${IC.der}</button></div><div id="ap-q"></div>`;
 const pinta = () => {
  document.querySelectorAll('.ap-cc').forEach(c => { const k = +c.dataset.k, d = k - i; c.style.setProperty('--o', d); c.className = 'ap-cc' + (d < 0 ? ' gone' : d === 0 ? ' top' : ''); });
  $('#ap-cp').disabled = i === 0; $('#ap-cn').innerHTML = i === CRE.length - 1 ? 'Hacer el reto' + IC.star : 'Siguiente' + IC.der;
 };
 $('#ap-cn').onclick = () => { if (i < CRE.length - 1) { i++; pinta(); } else { $('.ap-navc').remove(); reto($('#ap-q'), CREQ, 'cre'); } };
 $('#ap-cp').onclick = () => { if (i > 0) { i--; pinta(); } };
 $('#ap-deck').onclick = () => $('#ap-cn') && $('#ap-cn').click();
 pinta();
}

function route(sub) {
 const [a, b] = (sub || '').split('/');
 document.title = 'Aprender · Hoy hay misa';
 if (a === 'historia') historia(b);
 else if (a === 'mandamientos') mandamientos();
 else if (a === 'sacramentos') sacramentos();
 else if (a === 'misa') misa();
 else if (a === 'creemos') creemos();
 else home();
 window.scrollTo(0, 0);
}
return { route };
})();
