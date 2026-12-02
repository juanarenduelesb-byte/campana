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
 {id:'creacion', at:1, t:'La Creación', ref:'Génesis 1–2', img:'creacion', s:[
  'Al principio no había nada. Solo estaba Dios, que es amor.',
  'Dios dijo: «Que exista la luz». Y hubo luz. Después hizo el cielo, el mar y la tierra, las plantas, el sol, la luna y las estrellas.',
  'Llenó el mundo de peces, de aves y de animales de todas las formas y colores. Y vio que todo era bueno.',
  'Por último creó al hombre y a la mujer a su imagen, para que fueran amigos suyos y cuidaran de todo. Y vio que era muy bueno. El séptimo día, descansó.'],
  ens:'Todo lo que existe es un regalo de Dios, y nos lo confía para que lo cuidemos.',
  q:[['¿Qué hizo Dios el séptimo día?',['Creó a los peces','Descansó','Hizo la luna'],1],['¿A imagen de quién creó Dios al hombre y a la mujer?',['A su propia imagen','A imagen de los ángeles','A imagen de las estrellas'],0]]},
 {id:'noe', at:1, t:'El arca de Noé', ref:'Génesis 6–9', img:'noe', s:[
  'La gente se había olvidado de Dios y hacía mucho mal. Pero Noé era un hombre bueno y escuchaba a Dios.',
  'Dios le pidió que construyera un arca enorme y que entrara en ella con su familia y una pareja de cada animal.',
  'Llovió durante cuarenta días y cuarenta noches. El agua lo cubrió todo, pero el arca flotaba a salvo.',
  'Cuando las aguas bajaron, una paloma volvió con una rama de olivo. Dios puso un arcoíris en el cielo como señal de su alianza: nunca más habría un diluvio que destruyera la tierra.'],
  ens:'Dios cuida de quienes confían en Él, y siempre cumple sus promesas.',
  q:[['¿Qué trajo la paloma a Noé?',['Una piedra','Una rama de olivo','Una flor'],1],['¿Qué señal puso Dios en el cielo?',['Una estrella','Un arcoíris','Una nube'],1]]},
 {id:'abraham', at:1, t:'Abraham y las estrellas', ref:'Génesis 12–21', img:'abraham', s:[
  'Abraham y su mujer, Sara, ya eran mayores y no tenían hijos.',
  'Un día Dios le habló: «Sal de tu tierra y ve al país que yo te mostraré». Abraham se fio de Dios y se puso en camino, sin saber a dónde iba.',
  'Una noche Dios le sacó de su tienda y le dijo: «Mira al cielo y cuenta las estrellas, si puedes. Así de numerosa será tu familia».',
  'Abraham creyó a Dios. Y Dios cumplió: Sara tuvo un hijo, Isaac. Por eso llamamos a Abraham «nuestro padre en la fe».'],
  ens:'Tener fe es fiarse de Dios aunque no lo veamos todo claro.',
  q:[['¿Qué le pidió Dios a Abraham que contara?',['Las ovejas','Las estrellas','Los granos de arena de su tienda'],1],['¿Cómo se llamó el hijo de Abraham y Sara?',['Isaac','José','David'],0]]},
 {id:'jose', at:1, t:'José y sus hermanos', ref:'Génesis 37–50', img:'jose', s:[
  'Jacob tenía doce hijos, y regaló a José una túnica preciosa de muchos colores. Sus hermanos sintieron mucha envidia.',
  'Tanta envidia le tenían que lo vendieron a unos mercaderes, que se lo llevaron a Egipto.',
  'En Egipto, Dios estuvo con José. Explicó los sueños del faraón, que lo nombró el hombre más importante del país después de él.',
  'Años después llegó el hambre y sus hermanos fueron a Egipto a pedir comida. José los reconoció, lloró y los abrazó. Los perdonó y les dijo que Dios había sacado bien del mal que le hicieron.'],
  ens:'El perdón es más fuerte que la envidia. Dios saca bien incluso de lo malo.',
  q:[['¿Qué regaló Jacob a José?',['Un caballo','Una túnica de colores','Una corona'],1],['¿Qué hizo José cuando volvió a ver a sus hermanos?',['Los castigó','Los perdonó y los abrazó','Se escondió'],1]]},
 {id:'moises', at:1, t:'Moisés y el mar Rojo', ref:'Éxodo 14', img:'moises', s:[
  'El pueblo de Israel vivía como esclavo en Egipto. Dios escogió a Moisés para liberarlo.',
  'Salieron de noche, pero el faraón los persiguió con sus carros. Delante tenían el mar. ¡No había salida!',
  'Moisés extendió la mano sobre el mar y Dios abrió un camino entre las aguas. El pueblo pasó por tierra seca.',
  'Al otro lado, el pueblo cantó de alegría: Dios los había salvado y los llevaba a una tierra nueva.'],
  ens:'Dios nos libera de lo que nos esclaviza y abre caminos donde no los vemos.',
  q:[['¿Dónde vivía el pueblo de Israel como esclavo?',['En Egipto','En Roma','En Belén'],0],['¿Qué hizo Dios con el mar?',['Lo secó para siempre','Abrió un camino entre las aguas','Lo convirtió en hielo'],1]]},
 {id:'david', at:1, t:'David y Goliat', ref:'1 Samuel 17', img:'david', s:[
  'Un gigante llamado Goliat desafiaba al ejército de Israel. Nadie se atrevía a luchar contra él.',
  'David era solo un pastor joven, pero confiaba en Dios: «El Señor, que me libró del león y del oso, me librará también de él».',
  'No quiso armadura. Cogió cinco piedras lisas del río y su honda.',
  'Lanzó una piedra, que dio en la frente del gigante, y Goliat cayó. Con Dios, el pequeño venció al fuerte.'],
  ens:'Lo que importa no es ser grande o fuerte, sino confiar en Dios.',
  q:[['¿Qué era David antes de enfrentarse a Goliat?',['Un rey','Un pastor','Un soldado'],1],['¿Con qué venció David a Goliat?',['Con una espada','Con una honda y una piedra','Con un escudo'],1]]},
 {id:'jonas', at:1, t:'Jonás y el gran pez', ref:'Jonás 1–3', img:'jonas', s:[
  'Dios pidió a Jonás que fuera a la ciudad de Nínive a decir a la gente que cambiara de vida. Pero Jonás no quiso y se subió a un barco que iba justo al lado contrario.',
  'En el mar se levantó una gran tormenta. Jonás supo que era por huir de Dios y pidió que lo echaran al agua. Y la tormenta se calmó.',
  'Un pez enorme se tragó a Jonás. Pasó tres días y tres noches dentro, rezando a Dios.',
  'El pez lo dejó en la playa, y esta vez Jonás obedeció. La gente de Nínive le escuchó, cambió de vida y Dios la perdonó.'],
  ens:'No podemos escondernos de Dios, y Él siempre nos da otra oportunidad.',
  q:[['¿A qué ciudad tenía que ir Jonás?',['A Nínive','A Belén','A Roma'],0],['¿Cuántos días pasó Jonás dentro del pez?',['Uno','Tres','Cuarenta'],1]]},
 {id:'anunciacion', t:'El ángel visita a María', ref:'Lucas 1', img:'anunciacion', s:[
  'En un pueblo llamado Nazaret vivía una joven llamada María. Estaba prometida en matrimonio con José, un carpintero.',
  'Un día Dios envió al ángel Gabriel, que la saludó: «Alégrate, llena de gracia, el Señor está contigo».',
  'María se asustó un poco, pero el ángel le dijo: «No temas. Vas a tener un hijo y le pondrás por nombre Jesús. Será el Hijo de Dios».',
  'María respondió: «Aquí está la esclava del Señor. Hágase en mí según tu palabra». Con su «sí», Dios vino al mundo.'],
  ens:'María nos enseña a decirle «sí» a Dios con confianza. Por eso rezamos el Avemaría.',
  q:[['¿Cómo se llamaba el ángel que visitó a María?',['Miguel','Gabriel','Rafael'],1],['¿Qué nombre tenía que ponerle María al niño?',['Juan','Jesús','José'],1]]},
 {id:'navidad', t:'Nace Jesús', ref:'Lucas 2 · Mateo 2', img:'navidad', s:[
  'María y José viajaron a Belén. No encontraron sitio en la posada y se refugiaron en un establo.',
  'Allí nació Jesús, el Hijo de Dios. María lo envolvió en pañales y lo acostó en un pesebre.',
  'Unos ángeles anunciaron a los pastores: «Os ha nacido un Salvador». Los pastores corrieron a verlo.',
  'Una estrella guio después a unos Magos de Oriente, que le adoraron y le ofrecieron oro, incienso y mirra.'],
  ens:'Dios se hizo niño para estar cerca de nosotros. Por eso celebramos la Navidad.',
  q:[['¿Dónde nació Jesús?',['En Nazaret','En Belén','En Jerusalén'],1],['¿Qué regalaron los Magos a Jesús?',['Oro, incienso y mirra','Pan, vino y aceite','Una estrella'],0]]},
 {id:'bautismo', t:'El bautismo de Jesús', ref:'Mateo 3', img:'bautismo', s:[
  'Juan el Bautista bautizaba a la gente en el río Jordán y les pedía que se prepararan, porque iba a llegar el Salvador.',
  'Un día Jesús llegó al río y pidió a Juan que lo bautizara. Juan se sorprendió: «Soy yo quien necesita que tú me bautices».',
  'Cuando Jesús salió del agua, el cielo se abrió y el Espíritu Santo bajó sobre Él como una paloma.',
  'Y se oyó la voz del Padre: «Este es mi Hijo amado, en quien me complazco». Allí estaban el Padre, el Hijo y el Espíritu Santo.'],
  ens:'En nuestro bautismo, Dios también nos dice: «Tú eres mi hijo amado».',
  q:[['¿En qué río fue bautizado Jesús?',['En el Nilo','En el Jordán','En el Ebro'],1],['¿En forma de qué bajó el Espíritu Santo?',['De paloma','De fuego','De nube'],0]]},
 {id:'cana', t:'Las bodas de Caná', ref:'Juan 2', img:'cana', s:[
  'Jesús, su madre María y sus discípulos fueron invitados a una boda en Caná.',
  'En mitad de la fiesta se acabó el vino. María se dio cuenta y le dijo a Jesús: «No tienen vino». Y a los criados: «Haced lo que Él os diga».',
  'Jesús mandó llenar de agua seis tinajas de piedra. Después les dijo: «Sacad ahora y llevádselo al encargado».',
  '¡El agua se había convertido en un vino buenísimo! Fue el primer milagro de Jesús, y sus discípulos creyeron en Él.'],
  ens:'María está atenta a lo que necesitamos y nos lleva a Jesús: «Haced lo que Él os diga».',
  q:[['¿Qué se acabó en la boda?',['El pan','El vino','El agua'],1],['¿Qué dijo María a los criados?',['«Id a comprar más»','«Haced lo que Él os diga»','«Esperad aquí»'],1]]},
 {id:'tempestad', t:'Jesús calma la tempestad', ref:'Marcos 4', img:'tempestad', s:[
  'Al caer la tarde, Jesús y sus discípulos cruzaban el lago en barca. Jesús, cansado, se quedó dormido.',
  'De repente se levantó un viento muy fuerte. Las olas entraban en la barca y los discípulos tenían mucho miedo.',
  'Despertaron a Jesús: «Maestro, ¿no te importa que nos hundamos?». Jesús se levantó y dijo al mar: «¡Calla, cálmate!».',
  'El viento paró y todo quedó en calma. Jesús les preguntó: «¿Por qué tenéis miedo? ¿Aún no tenéis fe?».'],
  ens:'Cuando tengamos miedo, podemos acudir a Jesús. Él está con nosotros en la tormenta.',
  q:[['¿Qué hacía Jesús cuando empezó la tormenta?',['Pescaba','Dormía','Rezaba en el monte'],1],['¿Qué pasó cuando Jesús habló al mar?',['Las olas crecieron','Todo quedó en calma','Empezó a llover'],1]]},
 {id:'panes', t:'Los panes y los peces', ref:'Juan 6', img:'panes', s:[
  'Una gran multitud seguía a Jesús para escucharle. Se hizo tarde y no tenían nada que comer.',
  'Un muchacho tenía cinco panes y dos peces. «¿Qué es esto para tanta gente?», dijeron los discípulos.',
  'Jesús tomó los panes, dio gracias a Dios y los repartió. Comieron unos cinco mil hombres, y todos quedaron saciados.',
  'Con lo que sobró llenaron doce cestos. Lo poco que el muchacho compartió, en manos de Jesús, fue suficiente para todos.'],
  ens:'Cuando compartimos lo que tenemos, aunque sea poco, Jesús lo multiplica.',
  q:[['¿Cuántos panes tenía el muchacho?',['Dos','Cinco','Doce'],1],['¿Cuántos cestos sobraron?',['Doce','Tres','Ninguno'],0]]},
 {id:'samaritano', t:'El buen samaritano', ref:'Lucas 10', img:'samaritano', s:[
  'Un hombre le preguntó a Jesús: «¿Quién es mi prójimo?». Y Jesús le contó esta historia.',
  'Un hombre bajaba por el camino y unos ladrones le robaron, le pegaron y lo dejaron tirado y herido.',
  'Pasó un sacerdote y siguió de largo. Luego pasó otro hombre del templo, y también siguió de largo.',
  'Por fin pasó un samaritano, un extranjero. Se acercó, le curó las heridas, lo subió a su burro y lo cuidó en una posada. Jesús dijo: «Ve y haz tú lo mismo».'],
  ens:'Mi prójimo es cualquiera que me necesite, aunque no lo conozca.',
  q:[['¿Quién ayudó al hombre herido?',['El sacerdote','Un samaritano','Los ladrones'],1],['¿Qué nos pide Jesús al terminar la historia?',['Que tengamos cuidado en el camino','Que hagamos lo mismo','Que no hablemos con extranjeros'],1]]},
 {id:'oveja', t:'La oveja perdida', ref:'Lucas 15', img:'oveja', s:[
  'Un pastor tenía cien ovejas y las cuidaba todas.',
  'Un día se dio cuenta de que faltaba una. ¡Se había perdido!',
  'El pastor dejó a las noventa y nueve y fue a buscar la que se había perdido hasta que la encontró.',
  'Muy contento, se la puso sobre los hombros y la llevó a casa. Llamó a sus amigos y vecinos: «¡Alegraos conmigo, he encontrado la oveja que se me había perdido!».'],
  ens:'Jesús es el Buen Pastor. Cada uno de nosotros le importa muchísimo, y nos busca siempre.',
  q:[['¿Cuántas ovejas tenía el pastor?',['Diez','Cincuenta','Cien'],2],['¿Quién es el Buen Pastor?',['Jesús','El rey David','Moisés'],0]]},
 {id:'prodigo', t:'El hijo pródigo', ref:'Lucas 15', img:'prodigo', s:[
  'Un hijo pidió a su padre su parte de la herencia y se fue lejos. Allí lo gastó todo.',
  'Se quedó sin nada y tuvo que cuidar cerdos. Tenía tanta hambre que pensó: «Volveré a mi padre y le pediré perdón».',
  'Cuando aún estaba lejos, su padre lo vio, corrió hacia él, lo abrazó y lo besó.',
  'El padre hizo una gran fiesta: «Este hijo mío estaba perdido y lo hemos encontrado».'],
  ens:'Dios es como ese padre: siempre nos espera y nos perdona cuando volvemos a Él.',
  q:[['¿Qué hizo el padre al ver volver a su hijo?',['Se enfadó','Corrió a abrazarlo','Le cerró la puerta'],1],['¿A quién se parece el padre de la parábola?',['A Dios, que perdona','A un rey enfadado','A un vecino'],0]]},
 {id:'zaqueo', t:'Zaqueo sube al árbol', ref:'Lucas 19', img:'zaqueo', s:[
  'En Jericó vivía Zaqueo, un recaudador de impuestos muy rico. Cobraba impuestos y la gente lo tenía por un pecador.',
  'Zaqueo quería ver a Jesús, pero era bajito y había mucha gente. Así que corrió y se subió a un árbol, un sicómoro.',
  'Jesús pasó, miró hacia arriba y le dijo: «Zaqueo, baja enseguida, que hoy tengo que quedarme en tu casa».',
  'Zaqueo bajó feliz y cambió de vida: «Daré la mitad de mis bienes a los pobres, y si he engañado a alguien, le devolveré cuatro veces más».'],
  ens:'Jesús nos conoce por nuestro nombre y quiere entrar en nuestra vida para cambiarla.',
  q:[['¿Por qué se subió Zaqueo al árbol?',['Para coger fruta','Porque era bajito y quería ver a Jesús','Para esconderse'],1],['¿Qué hizo Zaqueo después de conocer a Jesús?',['Siguió igual','Compartió con los pobres y devolvió lo robado','Se fue de Jericó'],1]]},
 {id:'jueves', t:'La Última Cena', ref:'Lucas 22 · Juan 13', img:'jueves', s:[
  'La noche antes de morir, Jesús cenó con sus amigos, los apóstoles.',
  'Se arrodilló y les lavó los pies, como un servidor: «Os he dado ejemplo para que hagáis lo mismo».',
  'Tomó pan, dio gracias y dijo: «Esto es mi Cuerpo». Después tomó el cáliz: «Esta es mi Sangre».',
  '«Haced esto en memoria mía». Así nació la Eucaristía, que celebramos en cada Misa.'],
  ens:'En cada Misa Jesús se nos da de verdad en el pan y el vino consagrados.',
  q:[['¿Qué hizo Jesús con sus amigos durante la cena?',['Les lavó los pies','Se fue a dormir','Les dio una corona'],0],['¿Qué sacramento nació en la Última Cena?',['El Bautismo','La Eucaristía','El Matrimonio'],1]]},
 {id:'pascua', t:'¡Jesús ha resucitado!', ref:'Mateo 28 · Juan 20', img:'pascua', s:[
  'Jesús murió en la cruz el Viernes Santo y lo pusieron en un sepulcro cerrado con una gran piedra.',
  'El domingo, muy temprano, unas mujeres fueron al sepulcro. ¡La piedra estaba quitada!',
  'Un ángel les dijo: «No está aquí. Ha resucitado, como había dicho».',
  'Jesús se apareció a sus amigos, vivo y lleno de alegría. La muerte no tiene la última palabra.'],
  ens:'Jesús vive. Por eso el domingo es el día más importante de la semana para los cristianos.',
  q:[['¿Qué día resucitó Jesús?',['El viernes','El domingo','El lunes'],1],['¿Qué encontraron las mujeres en el sepulcro?',['La piedra quitada y el sepulcro vacío','A unos soldados dormidos','Un tesoro'],0]]},
 {id:'pentecostes', t:'Pentecostés', ref:'Hechos 2', img:'pentecostes', s:[
  'Antes de volver al cielo, Jesús prometió enviar a sus amigos el Espíritu Santo.',
  'Los apóstoles estaban reunidos en Jerusalén; María, la madre de Jesús, rezaba con ellos. El día de Pentecostés se oyó de repente un ruido como de viento fuerte.',
  'Sobre cada uno se posó como una lengua de fuego, y quedaron llenos del Espíritu Santo.',
  'Salieron sin miedo a anunciar a Jesús, y gente de muchos países les entendía en su propia lengua. Así empezó la Iglesia.'],
  ens:'El Espíritu Santo nos da fuerza y valentía para vivir como cristianos.',
  q:[['¿Cómo se posó el Espíritu Santo sobre los apóstoles?',['Como lenguas de fuego','Como una nube','Como una estrella'],0],['¿Quién estaba con los apóstoles?',['María, la madre de Jesús','El faraón','Goliat'],0]]},
];

const MAND = [
 ['Amarás a Dios sobre todas las cosas.','Dios es lo primero en tu vida: le hablas, le das gracias y confías en Él.','Empezar el día diciéndole «gracias» a Dios.'],
 ['No tomarás el nombre de Dios en vano.','El nombre de Dios, de la Virgen y de los santos se dice con respeto y cariño.','No usar el nombre de Dios cuando te enfadas, ni jurar por Dios sin necesidad.'],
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
 {g:'Curación', n:'Penitencia', i:'abrazo', sig:'La confesión de los pecados y la absolución del sacerdote', d:'Dios nos perdona los pecados cuando nos arrepentimos y nos confesamos. ¡Como el padre del hijo pródigo!', q:'Siempre que lo necesites, con un sacerdote.'},
 {g:'Curación', n:'Unción de enfermos', i:'aceite', sig:'El óleo de los enfermos', d:'Da fuerza, paz y consuelo a quien está enfermo o es muy mayor.', q:'Cuando alguien está grave o muy mayor. Lo celebra el sacerdote.'},
 {g:'Servicio', n:'Orden sacerdotal', i:'estola', sig:'La imposición de manos del obispo', d:'Consagra a diáconos, sacerdotes y obispos para servir a la Iglesia y celebrar los sacramentos.', q:'A quien Dios llama a ser sacerdote.'},
 {g:'Servicio', n:'Matrimonio', i:'anillos', sig:'El «sí, quiero» de los novios ante Dios', d:'Une a un hombre y una mujer para quererse toda la vida y formar una familia.', q:'Los novios se lo dan el uno al otro, ante el sacerdote.'},
];
const SACQ = [['¿Cuál es el signo del Bautismo?',['El agua','El pan','Los anillos'],0],['¿Qué sacramento nos perdona los pecados?',['La Confirmación','La Penitencia','El Orden sacerdotal'],1],['¿Cuántos sacramentos hay?',['Tres','Diez','Siete'],2]];

// La Misa: posturas: p = de pie, s = sentados, r = de rodillas
const MISA = [
 {t:'Ritos iniciales', d:'Nos reunimos como familia de Dios.', x:[['Entrada','Se canta mientras el sacerdote entra.','p'],['Saludo','«En el nombre del Padre, y del Hijo, y del Espíritu Santo». Respondemos: «Amén».','p'],['Acto penitencial','Pedimos perdón: «Señor, ten piedad».','p'],['Gloria','Alabamos a Dios. Los domingos y fiestas, menos en Adviento y Cuaresma.','p']]},
 {t:'Liturgia de la Palabra', d:'Dios nos habla.', x:[['Lecturas','Escuchamos la Biblia. Al final: «Palabra de Dios» — «Te alabamos, Señor».','s'],['Salmo','Respondemos cantando o rezando.','s'],['Evangelio','Nos ponemos en pie y hacemos tres cruces: en la frente, la boca y el pecho.','p'],['Homilía','El sacerdote nos explica la Palabra de Dios.','s'],['Credo y peticiones','Los domingos y las fiestas decimos juntos lo que creemos. Después rezamos por todos.','p']]},
 {t:'Liturgia eucarística', d:'Jesús se hace presente.', x:[['Ofrendas','Se llevan al altar el pan y el vino.','s'],['Santo','«Santo, Santo, Santo es el Señor…».','p'],['Consagración','El pan y el vino se convierten en el Cuerpo y la Sangre de Jesús. Es el momento más importante.','r'],['Padrenuestro y paz','Rezamos la oración de Jesús y nos damos la paz.','p'],['Comunión','«El Cuerpo de Cristo» — «Amén». Recibimos a Jesús.','p']]},
 {t:'Ritos de conclusión', d:'Salimos a vivirlo.', x:[['Bendición','El sacerdote nos bendice y hacemos la señal de la cruz.','p'],['Despedida','«Podéis ir en paz» — «Demos gracias a Dios».','p']]},
];
const MISAQ = [['¿Cuál es el momento más importante de la Misa?',['La homilía','La consagración','La entrada'],1],['¿Cómo escuchamos el Evangelio?',['Sentados','De rodillas','De pie'],2],['¿Qué respondemos al recibir la Comunión?',['Amén','Gracias','Aleluya'],0]];

const CRE = [
 ['Dios Padre','Creó el cielo y la tierra, y todo lo que existe. Nos quiere como el mejor de los padres.','sol'],
 ['Jesucristo','El Hijo de Dios se hizo hombre, nació de María, murió en la cruz por nosotros y resucitó.','cruz'],
 ['El Espíritu Santo','Es Dios, como el Padre y el Hijo. Vive en nosotros y nos da fuerza para hacer el bien.','paloma'],
 ['La Santísima Trinidad','Un solo Dios en tres personas: Padre, Hijo y Espíritu Santo.','tri'],
 ['La Virgen María','La Madre de Jesús y Madre nuestra. Dijo «sí» a Dios.','estrella'],
 ['La Iglesia','La gran familia de los hijos de Dios, que sigue a Jesús en todo el mundo.','iglesia'],
 ['La vida eterna','Jesús nos promete resucitar y vivir para siempre con Dios en el cielo.','luz'],
];
const CREQ = [['¿Cuántas personas hay en la Santísima Trinidad?',['Una','Tres','Siete'],1],['¿Quién es la Madre de Jesús?',['Santa Ana','La Virgen María','Santa Isabel'],1]];


// El año litúrgico: d = días aproximados (para dibujar la rueda)
const ANO = [
 {k:'adv', n:'Adviento', c:'#6a3a8e', col:'Morado', d:28, q:'Las cuatro semanas antes de Navidad.', t:'Preparamos el corazón para la llegada de Jesús. Encendemos una vela más de la corona cada domingo.'},
 {k:'nav', n:'Navidad', c:'#e9d9a8', col:'Blanco', d:18, q:'Del 25 de diciembre al Bautismo del Señor.', t:'Celebramos que Dios se ha hecho niño en Belén. El blanco es el color de la fiesta y la alegría.'},
 {k:'or1', n:'Tiempo ordinario', c:'#3f8a4f', col:'Verde', d:45, q:'Entre Navidad y Cuaresma.', t:'Acompañamos a Jesús en su vida de cada día: lo que enseñó y lo que hizo. El verde es esperanza que crece.'},
 {k:'cua', n:'Cuaresma', c:'#4e2a6e', col:'Morado', d:40, q:'Cuarenta días, desde el Miércoles de Ceniza.', t:'Tiempo para cambiar lo que no va bien: rezar más, compartir y hacer pequeños sacrificios.'},
 {k:'ssa', n:'Semana Santa', c:'#b0222f', col:'Rojo, blanco y morado', d:7, q:'Del Domingo de Ramos al Sábado Santo.', t:'Recordamos la entrada de Jesús en Jerusalén, la Última Cena, su muerte en la cruz y la espera junto al sepulcro. El Domingo de Ramos y el Viernes Santo se usa el rojo; el Jueves Santo, el blanco; los otros días, el morado.'},
 {k:'pas', n:'Pascua', c:'#f3e6b8', col:'Blanco', d:50, q:'Cincuenta días, hasta Pentecostés.', t:'¡Jesús ha resucitado! Es el tiempo más alegre del año y termina con la venida del Espíritu Santo.'},
 {k:'or2', n:'Tiempo ordinario', c:'#2f7a43', col:'Verde', d:172, q:'De Pentecostés a Adviento.', t:'El tiempo más largo del año. Seguimos creciendo como cristianos, domingo a domingo.'},
];
const ANOQ = [['¿De qué color se viste el sacerdote en Adviento y Cuaresma?',['Verde','Morado','Blanco'],1],['¿Cuántos días dura la Cuaresma?',['Cuarenta','Siete','Cien'],0],['¿Cuál es el tiempo más alegre del año?',['La Pascua','El Tiempo ordinario','La Cuaresma'],0]];

// Dentro de la iglesia: x,y en % sobre la ilustración
const IGL = [
 {n:'El sagrario', x:72, y:47, ic:'sagrario', d:'Una caja preciosa donde se guarda la Eucaristía. ¡Jesús está ahí de verdad!', h:'Al pasar delante, hacemos una genuflexión: doblamos la rodilla derecha hasta el suelo.'},
 {n:'La lámpara del sagrario', x:83, y:33, ic:'lampara', d:'Está siempre encendida junto al sagrario. Suele ser roja.', h:'Si la ves encendida, sabes que Jesús está en el sagrario.'},
 {n:'El altar', x:50, y:62, ic:'altar', d:'La mesa donde se celebra la Eucaristía. Es el centro de la iglesia.', h:'El sacerdote lo besa al empezar y al terminar la Misa.'},
 {n:'El crucifijo', x:50, y:22, ic:'cruz', d:'Nos recuerda que Jesús dio la vida por nosotros por amor.', h:'Lo miramos y le damos gracias.'},
 {n:'El ambón', x:24, y:56, ic:'ambon', d:'El lugar desde donde se lee la Palabra de Dios.', h:'Escuchamos con atención, porque es Dios quien nos habla.'},
 {n:'El cirio pascual', x:13, y:42, ic:'cirio', d:'Una vela grande que representa a Jesús resucitado, la luz del mundo.', h:'Se enciende en el tiempo de Pascua, en los bautizos y en los funerales.'},
 {n:'La pila bautismal', x:16, y:84, ic:'pila', d:'Donde se celebra el Bautismo con agua.', h:'Aquí empezó tu vida de cristiano.'},
 {n:'El agua bendita', x:88, y:84, ic:'agua', d:'Está en la entrada de la iglesia.', h:'Mojamos los dedos y hacemos la señal de la cruz, recordando nuestro bautismo.'},
];
const IGLQ = [['¿Qué nos indica la lámpara encendida junto al sagrario?',['Que la iglesia está abierta','Que Jesús está en el sagrario','Que va a empezar la Misa'],1],['¿Desde dónde se lee la Palabra de Dios?',['Desde el ambón','Desde el sagrario','Desde la pila'],0],['¿Qué hacemos al pasar delante del sagrario?',['Saludamos con la mano','Una genuflexión','Nada'],1]];

// Bienaventuranzas (Mt 5, 3-10), dichas con palabras sencillas
const BIEN = [
 ['Dichosos los pobres de espíritu, porque de ellos es el Reino de los cielos.','Los que saben que lo necesitan todo de Dios y no se creen más que nadie.'],
 ['Dichosos los que lloran, porque serán consolados.','Los que están tristes no están solos: Dios los abraza y los consuela.'],
 ['Dichosos los mansos, porque heredarán la tierra.','Los que no responden con violencia y tratan a todos con suavidad.'],
 ['Dichosos los que tienen hambre y sed de justicia, porque serán saciados.','Los que desean de verdad que las cosas sean justas para todos.'],
 ['Dichosos los misericordiosos, porque alcanzarán misericordia.','Los que perdonan y ayudan a quien lo pasa mal.'],
 ['Dichosos los limpios de corazón, porque verán a Dios.','Los que tienen un corazón sincero, sin trampas ni mentiras.'],
 ['Dichosos los que trabajan por la paz, porque serán llamados hijos de Dios.','Los que ayudan a que la gente se reconcilie y no se peleen.'],
 ['Dichosos los perseguidos por causa de la justicia, porque de ellos es el Reino de los cielos.','Los que siguen haciendo el bien aunque se rían de ellos.'],
];
const BIENQ = [['¿Qué prometió Jesús a los que trabajan por la paz?',['Que serán ricos','Que serán llamados hijos de Dios','Que no tendrán problemas'],1],['¿Qué significa «misericordioso»?',['Que perdona y ayuda al que sufre','Que es muy listo','Que siempre gana'],0],['¿Cuántas Bienaventuranzas hay?',['Tres','Diez','Ocho'],2]];

// Obras de misericordia: c = cuerpo, a = alma
const OBRAS = [
 ['Dar de comer al hambriento','c'],['Enseñar al que no sabe','a'],['Dar de beber al sediento','c'],['Dar buen consejo al que lo necesita','a'],
 ['Vestir al desnudo','c'],['Corregir al que se equivoca','a'],['Acoger al forastero','c'],['Perdonar las ofensas','a'],
 ['Visitar a los enfermos','c'],['Consolar al triste','a'],['Visitar a los presos','c'],['Sufrir con paciencia los defectos de los demás','a'],
 ['Enterrar a los muertos','c'],['Rezar por los vivos y por los difuntos','a'],
];

const TOTAL = H.length + 9;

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
 tri: I('<path d="M12 4l8 14H4z"/><circle cx="12" cy="12.5" r="2"/>'), estrella: I('<path d="M12 3l2.3 5.6 6 .5-4.6 3.9 1.4 5.9L12 15.8l-5.1 3.1 1.4-5.9-4.6-3.9 6-.5z"/>'), iglesia: I('<path d="M4 21V11l8-6 8 6v10z"/><path d="M12 2v5M10 3.5h4M10 21v-5h4v5"/>'), mano: I('<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2.5-4a1.5 1.5 0 0 1 2.5-1.6L7 13"/>'), corazon: I('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'), rueda: I('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5V9M12 15v5.5M3.5 12H9M15 12h5.5"/>'), templo: I('<path d="M4 21V11l8-6 8 6v10z"/><path d="M12 2v5M10 3.5h4M9 21v-4a3 3 0 0 1 6 0v4"/>'), monte: I('<path d="M2 20l7-11 4 6 3-4 6 9z"/><circle cx="17" cy="5" r="2"/>'), trofeo: I('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 17h6"/>'),
 luz: I('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="2 3"/>'),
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
 let i = 0, fallos = 0, racha = 0, mejor = 0, pf = true, prim = 0;
 const pinta = () => {
  const [p, ops, ok] = qs[i];
  el.innerHTML = `<div class="ap-quiz"><p class="ap-qn">Reto · ${i + 1} de ${qs.length}${racha > 1 ? `<span class="ap-racha">${IC.trofeo}Racha de ${racha}</span>` : ''}</p><h3>${esc(p)}</h3><div class="ap-ops">${ops.map((o, j) => `<button type="button" class="ap-op" data-j="${j}" style="--d:${j * 70}ms"><span>${'ABC'[j]}</span>${esc(o)}</button>`).join('')}</div></div>`;
  pf = true;
  el.querySelectorAll('.ap-op').forEach(b => b.onclick = () => {
   const j = +b.dataset.j;
   if (j === ok) {
    if (pf) { racha++; prim++; mejor = Math.max(mejor, racha); }
    b.classList.add('ok'); el.querySelectorAll('.ap-op').forEach(x => x.disabled = true);
    const r = b.getBoundingClientRect(); confeti(r.left + r.width / 2, r.top);
    setTimeout(() => { i++; i < qs.length ? pinta() : fin(); }, 900);
   } else { fallos++; pf = false; racha = 0; b.classList.add('no'); b.disabled = true; if (navigator.vibrate) navigator.vibrate(40); }
  });
 };
 const fin = () => {
  const nueva = gana(clave);
  el.innerHTML = `<div class="ap-win"><div class="ap-medal">${IC.star}</div><h3>${nueva ? '¡Has ganado una estrella!' : '¡Reto superado otra vez!'}</h3><p>${fallos ? `${prim} de ${qs.length} a la primera${mejor > 2 ? ` · mejor racha: ${mejor}` : ''}. ¡Así se aprende!` : '¡Sin un solo fallo! Eres un crack.'}</p><div class="ap-acts">${alFinal || '<a class="btn pri" href="#aprender">Seguir aprendiendo</a>'}</div></div>`;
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
 const estante = (t, sub, L) => `<h2 class="ap-h2">${t} <small>${sub} · ${L.filter(h => tiene('h:' + h.id)).length}/${L.length}</small></h2><div class="ap-shelf">${L.map((h, i) => `<a class="ap-story${tiene('h:' + h.id) ? ' done' : ''}" href="#aprender/historia/${h.id}" style="--d:${i * 50}ms"><span class="ap-sm" data-img="${h.img}"></span><b>${esc(h.t)}</b><small>${esc(h.ref)}</small>${tiene('h:' + h.id) ? '<span class="ap-ok">' + IC.star + '</span>' : ''}</a>`).join('')}</div>`;
 $('#ap').innerHTML = `
  <section class="ap-hero">
   <div class="ap-hl">
    <p class="eyebrow">Aprender</p>
    <h1>La fe, contada paso a paso.</h1>
    <p class="lead">Veinte historias de la Biblia, los Mandamientos, los Sacramentos, la Misa, el año de la Iglesia y mucho más, explicados de forma sencilla. Para niños, para catequesis y para cualquiera que quiera aprender.</p>
    ${sig ? `<a class="btn pri ap-go" href="#aprender/historia/${sig.id}">${IC.libro}${hechas ? 'Continúa' : 'Empieza'}: ${esc(sig.t)}</a>` : '<a class="btn pri ap-go" href="#aprender/misa">Repasa la Misa</a>'}
   </div>
   <div class="ap-ring" aria-label="${nE()} de ${TOTAL} estrellas">
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="bg"/><circle cx="60" cy="60" r="${R}" class="fg" style="stroke-dasharray:${L};stroke-dashoffset:${L * (1 - pct)}"/></svg>
    <div><span class="ap-ri">${IC.star}</span><b>${nE()}</b><small>de ${TOTAL} estrellas</small></div>
   </div>
  </section>

  ${estante('Antiguo Testamento', 'Antes de Jesús', H.filter(h => h.at))}
  ${estante('La vida de Jesús', 'Del ángel a Pentecostés', H.filter(h => !h.at))}

  <h2 class="ap-h2">Lo esencial</h2>
  <div class="ap-paths">
   ${ruta('#aprender/mandamientos', IC.tablas, 'Los 10 Mandamientos', 'El camino para vivir con Dios y con los demás', tiene('mand'), '10', 'c1')}
   ${ruta('#aprender/sacramentos', IC.siete, 'Los 7 Sacramentos', 'Los regalos de Dios en cada etapa de la vida', tiene('sac'), '7', 'c2')}
   ${ruta('#aprender/misa', IC.misa, 'La Misa, paso a paso', 'Qué pasa en cada momento y qué hacemos', tiene('misa'), '4', 'c3')}
   ${ruta('#aprender/creemos', IC.credo, 'Lo que creemos', 'Lo más importante de nuestra fe, en 7 claves', tiene('cre'), '7', 'c4')}
   ${ruta('#aprender/ano', IC.rueda, 'El año de la Iglesia', 'Adviento, Navidad, Cuaresma, Pascua… y sus colores', tiene('ano'), '6', 'c1')}
   ${ruta('#aprender/iglesia', IC.templo, 'Dentro de la iglesia', 'El sagrario, el altar, el ambón… y qué hacemos', tiene('igl'), '8', 'c2')}
   ${ruta('#aprender/bienaventuranzas', IC.monte, 'Las Bienaventuranzas', 'La receta de Jesús para ser feliz', tiene('bien'), '8', 'c3')}
   ${ruta('#aprender/obras', IC.corazon, 'Las obras de misericordia', 'Un juego: ¿ayudan al cuerpo o al alma?', tiene('obras'), '14', 'c4')}
   ${ruta('#oraciones', IC.rezar, 'Aprende a rezar', 'Las oraciones de siempre y el rosario guiado', false, '→', 'c5')}
  </div>
  <a class="ap-final${tiene('final') ? ' done' : ''}" href="#aprender/reto"><span class="ap-pi">${IC.trofeo}</span><span class="ap-pt"><b>El gran reto</b><small>Diez preguntas al azar de todo lo aprendido. ¿Te atreves?</small></span>${IC.der}</a>
  ${puedo() ? '' : '<p class="ap-note">Tus estrellas se guardan en este dispositivo si aceptas las preferencias en «Configurar cookies».</p>'}`;
 document.querySelectorAll('.ap-shelf [data-img]').forEach(e => escena(e.dataset.img).then(s => { e.innerHTML = s; }));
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

// ---------- el año litúrgico ----------
function pascuaDe(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1); }
function tiempoHoy(t = new Date()) {
 t = new Date(t.getFullYear(), t.getMonth(), t.getDate());
 const y = t.getFullYear(), D = 864e5, P = pascuaDe(y), dia = (b, n) => new Date(b.getTime() + n * D);
 const nav = new Date(y, 11, 25), adv = dia(nav, -((nav.getDay() || 7) + 21));
 const ep = new Date(y, 0, 6), bau = dia(ep, 7 - ep.getDay() || 7);
 if (t >= adv && t < nav) return 'adv';
 if (t >= nav || t <= bau) return 'nav';
 if (t >= dia(P, -7) && t < P) return 'ssa';
 if (t >= dia(P, -46) && t < dia(P, -7)) return 'cua';
 if (t >= P && t <= dia(P, 49)) return 'pas';
 return t < P ? 'or1' : 'or2';
}
function ano() {
 const hoy = tiempoHoy(), tot = ANO.reduce((a, x) => a + x.d, 0), R = 80, C = 2 * Math.PI * R; let acc = 0;
 const segs = ANO.map((x, k) => { const l = x.d / tot * C, s = `<circle class="ap-seg${x.k === hoy ? ' hoy' : ''}" data-k="${k}" cx="110" cy="110" r="${R}" stroke="${x.c}" stroke-dasharray="${Math.max(0, l - 2)} ${C}" stroke-dashoffset="${-acc}" style="--d:${k * 90}ms"/>`; acc += l; return s; }).join('');
 const vistos = new Set();
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>El año de la Iglesia</h1><p class="lead">La Iglesia vive el año acompañando a Jesús, desde su nacimiento hasta su resurrección. Cada tiempo tiene su color: fíjate en la ropa del sacerdote. Toca la rueda.</p></header>
  <div class="ap-year"><div class="ap-wheel"><svg viewBox="0 0 220 220" aria-hidden="true">${segs}</svg><div class="ap-wc" id="ap-wc"></div></div><div class="ap-card" id="ap-yc"></div></div>
  <p class="ap-prog" id="ap-yp">0 de 6 tiempos descubiertos</p><div id="ap-q"></div>`;
 const ver = k => {
  const x = ANO[k]; vistos.add(x.n);
  document.querySelectorAll('.ap-seg').forEach(s => s.classList.toggle('on', +s.dataset.k === k));
  $('#ap-wc').innerHTML = `<i style="background:${x.c}"></i><b>${esc(x.col)}</b>`;
  const c = $('#ap-yc'); c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip');
  c.innerHTML = `${x.k === hoy ? '<p class="ap-now">Estamos en este tiempo</p>' : ''}<h2 style="color:inherit">${esc(x.n)}</h2><p class="ap-num">${esc(x.q)}</p><p>${esc(x.t)}</p><p class="ap-eg"><b>Color:</b> <span class="ap-sw" style="background:${x.c}"></span> ${esc(x.col)}</p>`;
  $('#ap-yp').textContent = vistos.size + ' de 6 tiempos descubiertos';
  if (vistos.size === 6 && !$('#ap-q').innerHTML) listo('¡Ya conoces todo el año!', ANOQ, 'ano');
 };
 document.querySelectorAll('.ap-seg').forEach(s => s.onclick = () => ver(+s.dataset.k));
 ver(Math.max(0, ANO.findIndex(x => x.k === hoy)));
}
function listo(t, qs, k) {
 $('#ap-q').innerHTML = `<div class="ap-ready"><h3>${t}</h3><button type="button" class="btn pri" id="ap-go">Hacer el reto${IC.star}</button></div>`;
 $('#ap-go').onclick = () => reto($('#ap-q'), qs, k);
}

// ---------- dentro de la iglesia ----------
const IGLSVG = `<svg viewBox="0 0 360 260" aria-hidden="true" class="ap-igl-svg"><defs><linearGradient id="igW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e9da"/><stop offset="1" stop-color="#e2d3bd"/></linearGradient><linearGradient id="igA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1a22"/><stop offset="1" stop-color="#6B1426"/></linearGradient><radialGradient id="igL" cx="50%" cy="20%" r="70%"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient><linearGradient id="igG" x1="0" x2="1"><stop offset="0" stop-color="#b8892e"/><stop offset=".5" stop-color="#f3d58a"/><stop offset="1" stop-color="#9b7428"/></linearGradient></defs>
<rect width="360" height="260" fill="url(#igW)"/><path d="M0 200h360v60H0z" fill="#cdb898"/><path d="M0 200L120 168h120l120 32" fill="#d8c4a2"/>
<path d="M110 172V70a70 70 0 0 1 140 0v102z" fill="url(#igA)"/><path d="M110 172V70a70 70 0 0 1 140 0v102" fill="none" stroke="url(#igG)" stroke-width="4"/><rect x="110" y="0" width="140" height="200" fill="url(#igL)" class="lx-glow"/>
<g fill="#f3d58a"><rect x="177" y="30" width="6" height="64" rx="1"/><rect x="161" y="44" width="38" height="6" rx="1"/></g><path d="M180 50v34" stroke="#e9d9c0" stroke-width="3" stroke-linecap="round"/>
<path d="M130 150h100v8H130z" fill="#f6efe2"/><path d="M134 158h92l-4 34h-84z" fill="#efe4d0"/><path d="M134 158h92" stroke="url(#igG)" stroke-width="2"/><path d="M174 168h12M180 162v14" stroke="#9b7428" stroke-width="2"/>
<g transform="translate(176 140)"><path d="M-6 0h12l-2 8h-8z" fill="url(#igG)"/><rect x="-1" y="-2" width="2" height="2" fill="#9b7428"/><path d="M-6 0q6-8 12 0z" fill="url(#igG)"/></g>
<g transform="translate(259 108)"><rect x="-12" y="0" width="24" height="24" rx="3" fill="url(#igG)"/><path d="M-12 0l12-10 12 10z" fill="url(#igG)"/><rect x="-6" y="6" width="12" height="12" rx="1" fill="#9b7428"/><rect x="-16" y="24" width="32" height="26" fill="#f6efe2"/></g>
<g transform="translate(298 70)"><path d="M0-30v22" stroke="#9b7428"/><path d="M-6-8h12l-2 12h-8z" fill="#c62a2a"/><circle cx="0" cy="-2" r="9" fill="#ff6b6b" opacity=".35" class="lx-glow"/></g>
<g transform="translate(86 128)"><path d="M-16 0h32l-6 62h-20z" fill="#efe4d0"/><path d="M-20-4h40l-4 8h-32z" fill="url(#igG)"/></g>
<g transform="translate(47 96)"><rect x="-4" y="0" width="8" height="56" rx="2" fill="#fbf6ea"/><path d="M-10 56h20l-4 40h-12z" fill="url(#igG)"/><path d="M0-14q5 8 0 14q-5-6 0-14z" fill="#ffb84a" class="lx-flame"/><path d="M-2 16h4M0 14v6" stroke="#c62a2a" stroke-width="1.5"/></g>
<g transform="translate(58 222)"><ellipse cx="0" cy="0" rx="26" ry="8" fill="#b8a07a"/><path d="M-26 0q0 14 26 14t26-14" fill="#a8906a"/><ellipse cx="0" cy="-1" rx="20" ry="5" fill="#8ac0e0"/><path d="M-8 14l-4 18h24l-4-18" fill="#a8906a"/></g>
<g transform="translate(318 214)"><path d="M-14 0h28q-2 12-14 14q-12-2-14-14z" fill="#b8a07a"/><ellipse cx="0" cy="1" rx="11" ry="3" fill="#8ac0e0"/><rect x="-3" y="14" width="6" height="30" fill="#a8906a"/></g>
<g fill="#b59a74" opacity=".6"><rect x="22" y="236" width="80" height="8" rx="2"/><rect x="258" y="236" width="80" height="8" rx="2"/></g></svg>`;
function iglesia() {
 const vistos = new Set();
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Dentro de la iglesia</h1><p class="lead">Cada cosa que hay en una iglesia tiene un sentido. Explórala: toca los puntos dorados.</p></header>
  <div class="ap-igl">${IGLSVG}${IGL.map((x, k) => `<button type="button" class="ap-hot" data-k="${k}" style="left:${x.x}%;top:${x.y}%;--d:${k * 120}ms" aria-label="${esc(x.n)}"><span>${k + 1}</span></button>`).join('')}</div>
  <div class="ap-card" id="ap-ic"><p class="ap-hint">Toca un punto dorado para descubrir qué es</p></div>
  <p class="ap-prog" id="ap-ip">0 de ${IGL.length} descubiertos</p><div id="ap-q"></div>`;
 document.querySelectorAll('.ap-hot').forEach(b => b.onclick = () => {
  const k = +b.dataset.k, x = IGL[k]; vistos.add(k);
  document.querySelectorAll('.ap-hot').forEach(h => { h.classList.toggle('on', h === b); if (vistos.has(+h.dataset.k)) h.classList.add('v'); });
  const c = $('#ap-ic'); c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip');
  c.innerHTML = `<p class="ap-num">${k + 1} de ${IGL.length}</p><h2>${esc(x.n)}</h2><p>${esc(x.d)}</p><p class="ap-eg"><b>Qué hacemos:</b> ${esc(x.h)}</p>`;
  $('#ap-ip').textContent = vistos.size + ' de ' + IGL.length + ' descubiertos';
  if (innerWidth < 760) c.scrollIntoView({behavior: reduce() ? 'auto' : 'smooth', block: 'nearest'});
  if (vistos.size === IGL.length && !$('#ap-q').innerHTML) listo('¡Has explorado toda la iglesia!', IGLQ, 'igl');
 });
}

// ---------- bienaventuranzas ----------
function bienaventuranzas() {
 const vistos = new Set();
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Las Bienaventuranzas</h1><p class="lead">En lo alto de un monte, Jesús explicó a la gente cuál es el camino para ser feliz de verdad. Abre cada una.</p></header>
  <ol class="ap-bien">${BIEN.map(([f, e], k) => `<li style="--d:${k * 70}ms"><button type="button" data-k="${k}"><span class="ap-bn">${k + 1}</span><span class="ap-bt">${esc(f)}</span><span class="ap-be"><b>Dicho fácil:</b> ${esc(e)}</span></button></li>`).join('')}</ol>
  <p class="ap-prog" id="ap-bp">0 de 8 abiertas</p><div id="ap-q"></div>`;
 document.querySelectorAll('.ap-bien button').forEach(b => b.onclick = () => {
  b.classList.toggle('on'); vistos.add(+b.dataset.k); $('#ap-bp').textContent = vistos.size + ' de 8 abiertas';
  if (vistos.size === 8 && !$('#ap-q').innerHTML) listo('¡Ya conoces la receta de la felicidad!', BIENQ, 'bien');
 });
}

// ---------- obras de misericordia: juego de clasificar ----------
function obras() {
 const orden = OBRAS.map((o, k) => k).sort(() => Math.random() - .5); let i = 0, bien = 0;
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Lo esencial</p><h1>Las obras de misericordia</h1><p class="lead">Son catorce maneras de querer a los demás como Jesús. Siete ayudan al <b>cuerpo</b> y siete ayudan al <b>alma</b>. ¿Sabrías ordenarlas?</p></header>
  <div class="ap-sort"><div class="ap-bins"><div class="ap-bin" id="ap-bc"><b>Para el cuerpo</b><small>0 de 7</small><ul></ul></div><div class="ap-bin a" id="ap-ba"><b>Para el alma</b><small>0 de 7</small><ul></ul></div></div>
  <div class="ap-deal" id="ap-deal"></div></div><div id="ap-q"></div>`;
 const pinta = () => {
  const deal = $('#ap-deal');
  if (i >= orden.length) { deal.remove(); const nueva = gana('obras'); $('#ap-q').innerHTML = `<div class="ap-win"><div class="ap-medal">${IC.star}</div><h3>${nueva ? '¡Has ganado una estrella!' : '¡Ordenadas otra vez!'}</h3><p>Has acertado ${bien} de 14 a la primera.</p><div class="ap-acts"><a class="btn pri" href="#aprender">Seguir aprendiendo</a></div></div>`; confeti(); if (nueva) estrellaVuela($('.ap-medal')); const sb = $('#ap-stars b'); if (sb) sb.textContent = nE(); return; }
  const [t, g] = OBRAS[orden[i]]; let primera = true;
  deal.innerHTML = `<p class="ap-qn">${i + 1} de 14</p><div class="ap-chip">${esc(t)}</div><div class="ap-two"><button type="button" class="btn" data-g="c">${IC.mano}Cuerpo</button><button type="button" class="btn" data-g="a">${IC.corazon}Alma</button></div>`;
  deal.querySelectorAll('button').forEach(b => b.onclick = () => {
   if (b.dataset.g === g) {
    if (primera) bien++;
    const bin = $(g === 'c' ? '#ap-bc' : '#ap-ba'), ul = bin.querySelector('ul');
    ul.insertAdjacentHTML('beforeend', `<li>${esc(t)}</li>`); bin.querySelector('small').textContent = ul.children.length + ' de 7';
    bin.classList.remove('pop'); void bin.offsetWidth; bin.classList.add('pop');
    const r = b.getBoundingClientRect(); confeti(r.left + r.width / 2, r.top);
    i++; setTimeout(pinta, 350);
   } else { primera = false; b.classList.add('no'); b.disabled = true; setTimeout(() => b.classList.remove('no'), 400); if (navigator.vibrate) navigator.vibrate(40); }
  });
 };
 pinta();
}

// ---------- el gran reto: preguntas mezcladas de todo ----------
function granReto() {
 const todas = [].concat(...H.map(h => h.q), SACQ, MISAQ, CREQ, ANOQ, IGLQ, BIENQ).sort(() => Math.random() - .5).slice(0, 10);
 $('#ap').innerHTML = barra() + `<header class="ap-head"><p class="eyebrow">Para valientes</p><h1>El gran reto</h1><p class="lead">Diez preguntas al azar de todo lo que has aprendido: historias, sacramentos, la Misa, el año… Cada vez salen otras. ¿Cuántas aciertas a la primera?</p></header><div id="ap-q"></div>`;
 reto($('#ap-q'), todas.map(([p, ops, ok]) => { const o = ops.map((t, j) => [t, j === ok]).sort(() => Math.random() - .5); return [p, o.map(x => x[0]), o.findIndex(x => x[1])]; }), 'final', '<button type="button" class="btn pri" onclick="AP.route(\'reto\')">Otra ronda</button><a class="btn" href="#aprender">Volver a Aprender</a>');
}

function route(sub) {
 const [a, b] = (sub || '').split('/');
 document.title = 'Aprender · Hoy hay misa';
 if (a === 'historia') historia(b);
 else if (a === 'mandamientos') mandamientos();
 else if (a === 'sacramentos') sacramentos();
 else if (a === 'misa') misa();
 else if (a === 'creemos') creemos();
 else if (a === 'ano') ano();
 else if (a === 'iglesia') iglesia();
 else if (a === 'bienaventuranzas') bienaventuranzas();
 else if (a === 'obras') obras();
 else if (a === 'reto') granReto();
 else home();
 window.scrollTo(0, 0);
}
return { route };
})();
