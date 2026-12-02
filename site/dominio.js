// Lleva a todos al dominio propio, https://hoyhaymisa.es, conservando la ruta y el #.
// - www.hoyhaymisa.es -> siempre.
// - Las direcciones de emergencia (campana-bii.pages.dev y juanarenduelesb-byte.github.io/campana) -> solo si
//   hoyhaymisa.es responde desde la conexión de quien visita. Los días de fútbol, algunos operadores españoles
//   bloquean IP compartidas de Cloudflare por orden de LaLiga; mientras dure, esas direcciones no redirigen.
// Las vistas previas (rama.campana-bii.pages.dev) no se tocan.
(function(){
  var h=location.hostname, ruta=location.pathname.replace(/^\/campana(\/|$)/,'/');
  var qs=location.search.replace(/([?&])desde=sw(&|$)/,'$1').replace(/[?&]$/,'');
  var dest='https://hoyhaymisa.es'+ruta+qs+location.hash;
  if(h==='www.hoyhaymisa.es'){location.replace(dest);return}
  if((h!=='campana-bii.pages.dev'&&h!=='juanarenduelesb-byte.github.io')||!window.fetch)return;
  // Si venimos del plan B automático (sw.js), no volver a hoyhaymisa.es en esta pestaña: acaba de fallar.
  try{if(/[?&]desde=sw/.test(location.search))sessionStorage.setItem('hhm.sw','1');if(sessionStorage.getItem('hhm.sw'))return}catch(e){}
  var hecho=false, ctl=window.AbortController?new AbortController():null;
  var t=setTimeout(function(){hecho=true;if(ctl)ctl.abort()},2500);
  fetch('https://hoyhaymisa.es/dominio.js?ping='+Date.now(),{mode:'no-cors',cache:'no-store',signal:ctl?ctl.signal:undefined})
    .then(function(){clearTimeout(t);if(!hecho)location.replace(dest)})
    .catch(function(){clearTimeout(t)});
})();
