// Lleva a todos al dominio propio (antes lo hacía una función de Cloudflare en cada visita).
// www.hoyhaymisa.es y campana-bii.pages.dev -> https://hoyhaymisa.es, conservando la ruta y el #.
// Las vistas previas (rama.campana-bii.pages.dev) no se tocan.
(function(){var h=location.hostname;if(h==='www.hoyhaymisa.es'||h==='campana-bii.pages.dev')location.replace('https://hoyhaymisa.es'+location.pathname+location.search+location.hash)})();
