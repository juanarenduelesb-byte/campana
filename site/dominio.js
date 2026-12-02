// Lleva a todos al dominio propio, https://hoyhaymisa.es, conservando la ruta y el #.
// - www.hoyhaymisa.es -> siempre.
// - campana-bii.pages.dev -> solo si hoyhaymisa.es responde desde la conexión de quien visita.
//   Los días de fútbol, algunos operadores españoles bloquean IP compartidas de Cloudflare por orden de LaLiga
//   y hoyhaymisa.es deja de cargar; campana-bii.pages.dev usa otras IP y sigue funcionando, así que esa dirección
//   sirve de «puerta de emergencia» y no se redirige mientras dure el bloqueo.
// Las vistas previas (rama.campana-bii.pages.dev) no se tocan.
(function(){
  var h=location.hostname, dest='https://hoyhaymisa.es'+location.pathname+location.search+location.hash;
  if(h==='www.hoyhaymisa.es'){location.replace(dest);return}
  if(h!=='campana-bii.pages.dev'||!window.fetch)return;
  var hecho=false, ctl=window.AbortController?new AbortController():null;
  var t=setTimeout(function(){hecho=true;if(ctl)ctl.abort()},2500);
  fetch('https://hoyhaymisa.es/dominio.js?ping='+Date.now(),{mode:'no-cors',cache:'no-store',signal:ctl?ctl.signal:undefined})
    .then(function(){clearTimeout(t);if(!hecho)location.replace('https://hoyhaymisa.es'+location.pathname+location.search+location.hash)})
    .catch(function(){clearTimeout(t)});
})();
