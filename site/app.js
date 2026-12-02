(function(){
'use strict';
// En la copia de emergencia de GitHub Pages la API sigue en Cloudflare (pages.dev)
const API=location.hostname.endsWith('github.io')?'https://campana-bii.pages.dev':'';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const nf=new Intl.NumberFormat('es-ES');
let USR=null, EDIT=null; // horarios aportados por usuarios (/api/cambios) y ficha en edición
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const pad=n=>String(n).padStart(2,'0');

// ---------- almacenamiento (solo con consentimiento) ----------
const PFX='campana.', PREFS=['theme','fav','rad','filt','ord','or'];   // el prefijo se mantiene para no perder lo ya guardado
const store=k=>(k==='theme'||k==='fav')?localStorage:sessionStorage;
function CONSENT(){try{const c=JSON.parse(localStorage.getItem(PFX+'consent'));if(c&&Date.now()-c.t<365*864e5)return c}catch(e){}return null}
function setConsent(pref){try{localStorage.setItem(PFX+'consent',JSON.stringify({pref:!!pref,t:Date.now(),v:1}))}catch(e){}
  if(!pref)PREFS.forEach(k=>{try{localStorage.removeItem(PFX+k);sessionStorage.removeItem(PFX+k)}catch(e){}})}
const canSave=()=>{const c=CONSENT();return !!(c&&c.pref)};
const LS={get(k){try{return JSON.parse(store(k).getItem(PFX+k))}catch(e){return null}},set(k,v){if(!canSave())return;try{store(k).setItem(PFX+k,JSON.stringify(v))}catch(e){}}};

// ---------- datos (un archivo por diócesis, se cargan según dónde estés) ----------
const IDX=window.CAMPANA_IDX, META={built:IDX.built,fallos:IDX.dioc.filter(d=>d.estado!=='ok')};
const C=[], PLACES=[], LOADED=new Set(); let LOADING=0;
const DEFLOC={lat:40.4168,lon:-3.7038,label:'Madrid',def:true};
const MAIN=['Madrid','Barcelona','Valencia','Sevilla','Zaragoza','Málaga','Bilbao','Granada'];
let NEAR=null; // última posición GPS: los atajos muestran sitios cercanos a ella
const BASEPL=[['Sotogrande',36.2825,-5.2945],['Gibraltar',36.1408,-5.3536],['Algeciras',36.1408,-5.4562],['La Línea de la Concepción',36.1681,-5.3478],['San Roque',36.2103,-5.3844],['Estepona',36.4276,-5.1459],['Manilva',36.3777,-5.2506],['Casares',36.4459,-5.2736],['Marbella',36.5100,-4.8825],['Tarifa',36.0143,-5.6044],['Los Barrios',36.1856,-5.4912],['Jimena de la Frontera',36.4343,-5.4531],['Castellar de la Frontera',36.2886,-5.4533],['Gaucín',36.5170,-5.3189],
 ['Sevilla',37.3891,-5.9845],['Málaga',36.7213,-4.4214],['Cádiz',36.5271,-6.2886],['Jerez de la Frontera',36.6850,-6.1261],['Córdoba',37.8882,-4.7794],['Granada',37.1773,-3.5986],['Almería',36.8340,-2.4637],['Huelva',37.2614,-6.9447],['Jaén',37.7796,-3.7849],['Madrid',40.4168,-3.7038],['Barcelona',41.3874,2.1686],['Valencia',39.4699,-0.3763],['Zaragoza',41.6488,-0.8891],['Bilbao',43.2630,-2.9350],['Alicante',38.3452,-0.4810],['Murcia',37.9922,-1.1307],['Palma de Mallorca',39.5696,2.6502],['Las Palmas de Gran Canaria',28.1235,-15.4363],['Santa Cruz de Tenerife',28.4636,-16.2518],['Valladolid',41.6523,-4.7245],['Vigo',42.2406,-8.7207],['A Coruña',43.3623,-8.4115],['Santander',43.4623,-3.8100],['Pamplona',42.8125,-1.6458],['San Sebastián',43.3183,-1.9812],['Oviedo',43.3614,-5.8593],['Toledo',39.8628,-4.0273],['Salamanca',40.9701,-5.6635],['Burgos',42.3439,-3.6969],['Logroño',42.4627,-2.4450],['Badajoz',38.8794,-6.9707],['Santiago de Compostela',42.8782,-8.5448]];
function enrich(c){
  const addr=[c.calle&&(c.calle+(c.num?', '+c.num:'')),c.cp,c.localidad].filter(Boolean).join(', ');
  return applyUsr({...c,i:C.length,addr,en:(c.idiomas||[]).includes('en'),k:norm(c.nombre+' '+c.localidad)});
}
function rebuildPlaces(){
  const PL={};
  C.forEach(c=>{if(!c.localidad)return;const k=norm(c.localidad);const p=PL[k]||(PL[k]={n:c.localidad,lat:0,lon:0,c:0});p.lat+=c.lat;p.lon+=c.lon;p.c++});
  PLACES.length=0;
  Object.values(PL).forEach(p=>PLACES.push({n:p.n,lat:p.lat/p.c,lon:p.lon/p.c,c:p.c,k:norm(p.n)}));
  BASEPL.forEach(([n,lat,lon])=>{const k=norm(n);if(!PLACES.some(p=>p.k===k||p.k.startsWith(k)||k.startsWith(p.k)))PLACES.push({n,lat,lon,c:0,k})});
}
function bboxKm(lat,lon,b){return distKm(lat,lon,Math.min(Math.max(lat,b[0]),b[2]),Math.min(Math.max(lon,b[1]),b[3]))}
function loadDioc(id){
  return new Promise(res=>{
    if(LOADED.has(id))return res(false);
    LOADED.add(id); LOADING++;
    const s=document.createElement('script'); s.src='data/'+id+'.js?v='+IDX.built.replace(/\D/g,'');
    const fin=ok=>{LOADING--;if(ok){(window.CAMPANA_DATA[id]||[]).forEach(c=>C.push(enrich(c)));rebuildPlaces()}else LOADED.delete(id);res(ok)};
    s.onload=()=>fin(true); s.onerror=()=>fin(false); document.head.appendChild(s);
  });
}
// carga las diócesis cuyo territorio está a menos de r km del punto; devuelve true si ha cargado algo
function ensureNear(lat,lon,r){
  const capas=IDX.dioc.concat(IDX.osm?IDX.osm.capas:[]);
  const need=capas.filter(d=>!LOADED.has(d.id)&&bboxKm(lat,lon,d.bbox)<=(r||60));
  return Promise.all(need.map(d=>loadDioc(d.id))).then(a=>a.some(Boolean));
}
rebuildPlaces();

// ---------- hora de Madrid ----------
const fm=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function nowMad(){const o={};fm.formatToParts(new Date()).forEach(p=>o[p.type]=p.value);return {date:`${o.year}-${o.month}-${o.day}`,min:(+o.hour)*60+(+o.minute)}}
let NOW=nowMad();
const addDays=(ds,k)=>{const d=new Date(ds+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+k);return d.toISOString().slice(0,10)};
const dowOf=ds=>(new Date(ds+'T12:00:00Z').getUTCDay()+6)%7; // 0 = lunes
const DOWS=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
const DOW3=['lun','mar','mié','jue','vie','sáb','dom'];
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const dnum=ds=>+ds.slice(8,10), mnum=ds=>+ds.slice(5,7);
const dur=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+(m%60)+' min':'');
const tmin=t=>+t.slice(0,2)*60+ +t.slice(3,5);

// ---------- horarios: temporada, tipo de día y próximas misas ----------
function lastSun(y,m){const d=new Date(Date.UTC(y,m,0,12));while(d.getUTCDay()!==0)d.setUTCDate(d.getUTCDate()-1);return d.getUTCDate()}
function isSummer(c,ds){
  const y=+ds.slice(0,4),m=mnum(ds),d=dnum(ds),v=m*100+d,r=c.verano;
  if(r==='dst'){return v>=300+lastSun(y,3)&&v<1000+lastSun(y,10)}
  if(Array.isArray(r)){const s=r[0]*100+r[1],e=r[2]*100+r[3];return s<=e?(v>=s&&v<=e):(v>=s||v<=e)}
  return m>=6&&m<=9;
}
const HOL=new Set(['01-01','01-06','05-01','08-15','10-12','11-01','12-06','12-08','12-25']);
function kindOf(ds){const w=dowOf(ds);if(w===6||HOL.has(ds.slice(5)))return 'fest';if(w===5)return 'visp';return 'lab'}
const emptySeason=s=>!s||!(s.lab.some(l=>l.length)||s.visp.length||s.fest.length);
function seasonOf(c,ds){
  const k=isSummer(c,ds)?'ver':'inv', o=k==='ver'?'inv':'ver';
  if(emptySeason(c.h[k])&&!emptySeason(c.h[o]))return {s:o,fb:true,h:c.h[o]};
  return {s:k,fb:false,h:c.h[k]};
}
function timesOn(c,ds){
  const {h,fb,s}=seasonOf(c,ds), k=kindOf(ds);
  const t=k==='lab'?(h.lab[dowOf(ds)]||[]):(h[k]||[]);
  return {t:[...new Set(t)].sort(),fb,s,k};
}
const DUR=50; // una misa se considera "en curso" hasta 50 min después de empezar
function upcoming(c,now,maxDays,limit){
  const out=[];
  for(let k=0;k<=maxDays&&out.length<limit;k++){
    const ds=addDays(now.date,k), {t,fb}=timesOn(c,ds);
    for(const x of t){const abs=k*1440+tmin(x);if(abs>=now.min-DUR)out.push({ds,t:x,abs,k,fb})}
  }
  return out;
}
const whenLabel=(m,short)=>m.k===0?(short?'':'hoy '):m.k===1?'mañana ':DOW3[dowOf(m.ds)]+' '+dnum(m.ds)+' ';
function status(c){
  const u=upcoming(c,NOW,8,5); c._u=u;
  if(!u.length)return {k:'nd',t:'Sin horario',d:c.interpretado?'sin misas en 8 días':'no disponible'};
  const f=u[0], dl=f.abs-NOW.min;
  if(dl<=0)return {k:'curso',t:'En curso',d:'empezó a las '+f.t};
  if(dl<=60)return {k:'pronto',t:'En '+dur(dl),d:'a las '+f.t};
  if(f.k===0)return {k:'hoy',t:'Hoy '+f.t,d:'en '+dur(dl)};
  if(f.k===1)return {k:'luego',t:'Mañana '+f.t,d:''};
  return {k:'luego',t:cap(DOW3[dowOf(f.ds)])+' '+f.t,d:dnum(f.ds)+' '+MES[mnum(f.ds)-1]};
}

// ---------- geografía ----------
function distKm(a,b,c,d){const R=6371,r=Math.PI/180,dp=(c-a)*r,dl=(d-b)*r;const h=Math.sin(dp/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dl/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
const fmtKm=k=>k<0.95?Math.round(k*100)*10+' m':(k<9.95?k.toFixed(1).replace('.',','):Math.round(k))+' km';
const eta=k=>Math.max(3,Math.round(k*1.35/(k<4?30:50)*60)); // minutos en coche, estimación por distancia en línea recta
const route=c=>`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`;
const telFmt=t=>(t||'').replace(/\D/g,'').replace(/^34/,'').replace(/(\d{3})(\d{3})(\d{3})/,'$1 $2 $3');

// ---------- estado ----------
let LOC=Object.assign({},DEFLOC), RAD=+(LS.get('rad')||25), FILT=LS.get('filt')||'todas', ORD=LS.get('ord')||'cerca'; if(!['cerca','antes','llego','nombre'].includes(ORD))ORD='cerca';
let SEL=null, VIEW='cerca', WDAY=null, WFILT='todas', SEAS=null, GPSOK=false;
let FAV=new Set(LS.get('fav')||[]);
const isFav=c=>FAV.has(c.id);
$('#rad').value=String(RAD);
const ROWS=[]; // iglesias visibles, ordenadas

// ---------- iconos ----------
const ICON={
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  bell:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6a1.4 1.4 0 0 1 1.4 1.4v.45A6.2 6.2 0 0 1 18.2 10.5v3.2l1.75 2.5a1 1 0 0 1-.82 1.58H4.87a1 1 0 0 1-.82-1.58l1.75-2.5v-3.2a6.2 6.2 0 0 1 4.8-6.05V4A1.4 1.4 0 0 1 12 2.6z"/><path d="M9.4 19h5.2a2.6 2.6 0 0 1-5.2 0z"/></svg>',
  go:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg>',
  tel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>',
  ext:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="M12 3.4l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.8 6.8 19.6l1-5.9L3.5 9.6l5.9-.8z"/></svg>'
};
const starBtn=c=>`<button type="button" class="stbtn" data-fav="${c.i}" aria-pressed="${isFav(c)}" aria-label="${isFav(c)?'Quitar de favoritas':'Añadir a favoritas'}: ${esc(c.nombre)}" title="${isFav(c)?'Quitar de favoritas':'Añadir a favoritas'}">${ICON.star}</button>`;
const langBadge=c=>(c.en?'<span class="badge">EN</span>':'')+(c.res?'<span class="badge warn">Residencia</span>':'');

// ---------- toast ----------
let toastT=0;
function toast(html,ms){const t=$('#toast');t.innerHTML=html;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true},ms||5000)}

// ---------- favoritas ----------
function toggleFav(i){
  const c=C[i]; if(!c)return;
  if(FAV.has(c.id))FAV.delete(c.id);else FAV.add(c.id);
  if(canSave())LS.set('fav',[...FAV]);
  else if(FAV.has(c.id))toast('Favorita añadida. Se perderá al cerrar la web. <button type="button" class="btn ck" id="tSave" style="height:30px;margin-left:8px">Guardar en este dispositivo</button>',9000);
  render();
}
document.addEventListener('click',e=>{if(e.target.id==='tSave'){setConsent(true);LS.set('fav',[...FAV]);LS.set('rad',RAD);LS.set('filt',FILT);LS.set('ord',ORD);toast('Guardado en este dispositivo.',3000)}});

// ---------- buscador ----------
const q=$('#q'), sug=$('#sug'); let hits=[],hl=-1;
function search(s){
  const k=norm(s); if(!k)return [];
  const out=[];
  PLACES.forEach(p=>{if(p.k.startsWith(k)||p.k.includes(' '+k))out.push({t:'p',n:p.n,sub:p.c?p.c+(p.c>1?' iglesias':' iglesia'):'Lugar',lat:p.lat,lon:p.lon,r:p.k===k?0:p.k.startsWith(k)?1:2})});
  C.forEach(c=>{if(c.k.includes(k))out.push({t:'c',n:c.nombre,sub:c.localidad,i:c.i,r:3})});
  out.sort((a,b)=>a.r-b.r);
  return out.slice(0,8);
}
function showSug(){
  hits=search(q.value); hl=-1;
  if(!q.value.trim()){sug.hidden=true;return}
  sug.innerHTML=hits.length?hits.map((h,i)=>`<button type="button" data-i="${i}">${esc(h.n)}<span>${esc(h.t==='c'?'Iglesia · '+h.sub:h.sub)}</span></button>`).join(''):'<div class="none">No encuentro ese lugar. Prueba con el municipio o el nombre de la iglesia.</div>';
  sug.hidden=false;
}
q.addEventListener('input',showSug);
q.addEventListener('focus',()=>{if(q.value.trim())showSug()});
q.addEventListener('keydown',e=>{
  if(sug.hidden)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hl=(hl+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;[...sug.querySelectorAll('button')].forEach((b,i)=>b.classList.toggle('hl',i===hl))}
  if(e.key==='Escape')sug.hidden=true;
});
sug.addEventListener('mousedown',e=>{const b=e.target.closest('button');if(b){e.preventDefault();pick(hits[+b.dataset.i])}});
document.addEventListener('click',e=>{if(!e.target.closest('#tool'))sug.hidden=true});
$('#tool').addEventListener('submit',e=>{e.preventDefault();if(!hits.length)hits=search(q.value);if(hits.length)pick(hits[Math.max(0,hl)])});
function pick(h){
  if(!h)return; sug.hidden=true;
  if(h.t==='c'){q.value='';select(h.i,true);return}
  setLoc({lat:h.lat,lon:h.lon,label:h.n});
}
$('#rad').addEventListener('change',e=>{RAD=+e.target.value;LS.set('rad',RAD);MAP.center(LOC.lat,LOC.lon,RAD);render()});

let kickT=0;function kick(){document.body.classList.add('anim');clearTimeout(kickT);kickT=setTimeout(()=>document.body.classList.remove('anim'),1100)}
// ---------- ubicación ----------
function nearestPlace(lat,lon){let b=null,bd=1e9;PLACES.forEach(p=>{const d=distKm(lat,lon,p.lat,p.lon);if(d<bd){bd=d;b=p}});return {p:b,d:bd}}
function setLoc(l){kick();$('#gmsg').hidden=true;LOC=l; SEL=null; q.value=l.def?'':l.label; MAP.center(l.lat,l.lon,RAD); render(); if(VIEW!=='cerca'&&VIEW!=='semana')location.hash='cerca';
  ensureNear(l.lat,l.lon,Math.max(RAD,25)+25).then(ch=>{if(ch&&LOC===l){SEL=null;render()}})}
function gps(auto){
  const m=$('#gmsg');
  const fail=why=>{
    if(auto){m.hidden=false;m.textContent='No he podido leer tu ubicación'+(why?' ('+why+')':'')+'. Muestro '+DEFLOC.label+'; escribe un lugar o márcalo en el mapa.';}
    else{m.hidden=false;m.textContent='No he podido leer tu ubicación (permiso denegado o no disponible). Escribe tu municipio o toca el botón del mapa para marcar dónde estás.'}
  };
  if(!navigator.geolocation)return fail('no disponible en este navegador');
  if(!auto){m.hidden=false;m.textContent='Pidiendo tu ubicación…'}
  try{
    navigator.geolocation.getCurrentPosition(p=>{
      m.hidden=true; GPSOK=true; NEAR={lat:p.coords.latitude,lon:p.coords.longitude};
      const {p:pl,d}=nearestPlace(p.coords.latitude,p.coords.longitude);
      setLoc({lat:p.coords.latitude,lon:p.coords.longitude,label:d<12&&pl?'Tu ubicación · cerca de '+pl.n:'Tu ubicación',gps:true});
    },err=>fail(err&&err.code===1?'permiso denegado':''),{timeout:9000,maximumAge:60000,enableHighAccuracy:false});
  }catch(e){fail('')}
}
$('#gps').addEventListener('click',()=>gps(false));
const QMAX=()=>innerWidth<600?5:8;
function renderQuick(){
  let arr;
  if(NEAR){ // cerca de tu ubicación: localidades reales (con varias iglesias), sin repetir sitios casi iguales
    const BAD=/^(pp\.|pp |parroquia|centro|hermanas|carmelitas|iglesia|capilla|convento|monasterio|ermita|santuario|bas[ií]lica|colegio|residencia|hospital|real |nuestra|ntra|templo|padres)|[()]/i;
    const dist=p=>distKm(NEAR.lat,NEAR.lon,p.lat,p.lon);
    const pick=(list,max)=>{for(const p of list.sort((a,b)=>dist(a)-dist(b))){if(arr.length>=QMAX())break;if(dist(p)>max)break;if(arr.some(q=>distKm(q.lat,q.lon,p.lat,p.lon)<2.5||q.k.split('/')[0].trim()===p.k.split('/')[0].trim()))continue;arr.push(p)}};
    arr=[]; pick(PLACES.filter(p=>p.c>=2&&!BAD.test(p.n)),50);
    if(arr.length<5)pick(PLACES.filter(p=>!BAD.test(p.n)),150);
  }else arr=MAIN.map(n=>PLACES.find(p=>p.k===norm(n))).filter(Boolean).slice(0,QMAX()+1);
  $('#quick').innerHTML=(NEAR?'<span class="qlab">Cerca de ti:</span>':'')+arr.map(p=>{
    const on=Math.abs(LOC.lat-p.lat)<2e-3&&Math.abs(LOC.lon-p.lon)<2e-3;
    return `<button type="button" class="qchip" data-p="${esc(p.k)}" aria-pressed="${on}">${p.c?'<i class="dot"></i>':''}${esc(p.n.replace(' de la Concepción',''))}</button>`}).join('');
}
$('#quick').addEventListener('click',e=>{const b=e.target.closest('.qchip');if(!b)return;const p=PLACES.find(x=>x.k===b.dataset.p);if(p)setLoc({lat:p.lat,lon:p.lon,label:p.n.replace(' de la Concepción','')})});

// ---------- cálculo ----------
function compute(){
  NOW=nowMad();
  ROWS.length=0;
  for(const c of C){
    const d=distKm(LOC.lat,LOC.lon,c.lat,c.lon); c._d=d; c._s=status(c);
    if(d<=RAD)ROWS.push(c);
  }
}
function passes(c){
  if(FILT==='hoy')return c._u&&c._u[0]&&c._u[0].k===0;
  if(FILT==='en')return c.en;
  if(FILT==='fav')return isFav(c);
  return true;
}
function sorted(){
  const a=ROWS.filter(passes);
  const llego=c=>{const e=eta(c._d),m=(c._u||[]).find(x=>x.abs-NOW.min>=e-5);return m?m.abs:1e9};
  if(ORD==='antes')a.sort((x,y)=>((x._u[0]?x._u[0].abs:1e9)-(y._u[0]?y._u[0].abs:1e9))||x._d-y._d);
  else if(ORD==='llego')a.sort((x,y)=>(llego(x)-llego(y))||x._d-y._d);
  else if(ORD==='nombre')a.sort((x,y)=>x.nombre.localeCompare(y.nombre,'es'));
  else a.sort((x,y)=>x._d-y._d);
  return a;
}
// las dos tarjetas de arriba: la más cercana y la primera que puedes alcanzar
function heroes(){
  const arr=ROWS.filter(c=>!c.res).map(c=>{const e=eta(c._d);const m=(c._u||[]).find(x=>x.abs-NOW.min>=e-5);return {c,d:c._d,e,m}}).filter(x=>x.m);
  if(!arr.length)return null;
  // la más cercana: entre las que tienen misa que aún puedes alcanzar hoy; si hoy ya no queda ninguna, entre todas
  const hoy=arr.filter(x=>x.m.k===0), pool=hoy.length?hoy:arr;
  const near=pool.reduce((a,b)=>b.d<a.d?b:a);
  const first=arr.reduce((a,b)=>(b.m.abs<a.m.abs||(b.m.abs===a.m.abs&&b.d<a.d))?b:a);
  return {near,first,sinHoy:!hoy.length};
}
const whenTxt=(m)=>{const dl=m.abs-NOW.min;const w=m.k===0?'Hoy':m.k===1?'Mañana':cap(DOWS[dowOf(m.ds)])+' '+dnum(m.ds);return {a:w+' a las '+m.t,b:dl>0?'en '+dur(dl):'en curso'}};
function heroCard(x,kind,merged,sinHoy){
  const {c,d,e,m}=x, dl=m.abs-NOW.min;
  const day=m.k===0?'hoy':m.k===1?'mañana':DOWS[dowOf(m.ds)]+' '+dnum(m.ds);
  const rel=dl>0?'empieza en '+dur(dl):'en curso';
  const next=c._u.filter(y=>y!==m&&y.abs>m.abs).slice(0,3).map(y=>whenLabel(y,true)+y.t).join(' · ');
  const k=merged?'La más cercana y la primera en empezar':kind==='near'?(sinHoy?'La más cercana · hoy ya no hay más':'La más cercana con misa hoy'):'La primera que puedes alcanzar';
  return `<article class="best${kind==='first'?' first':''}${merged?' only':''}"><p class="k"><i class="pulse"></i>${k}</p>
  <div class="when"><span class="hh num">${m.t}</span><span class="day">${esc(day)}</span></div><span class="rel">${esc(rel)}</span>
  <h2>${esc(c.nombre)} ${langBadge(c)}</h2><p class="where">${esc(c.localidad)} · ${fmtKm(d)} · ~${e} min en coche</p>
  ${next?`<p class="after">Después: ${esc(next)}</p>`:''}${m.fb?'<p class="after">Horario de la otra temporada (la parroquia no publica el actual).</p>':''}
  <div class="acts"><a class="btn guard" href="${route(c)}" target="_blank" rel="noopener">${ICON.go}Cómo llegar</a><button class="btn ghost" type="button" data-open="${c.i}">Ver ficha</button>${starBtn(c)}</div></article>`;
}
function renderBest(){
  const el=$('#best'); const h=heroes();
  let pre='';
  const OF=C.filter(c=>!c.osm), far=OF.length?Math.min(...OF.map(c=>c._d)):1e9, hayOsm=C.some(c=>c.osm&&c._d<30);
  if(LOADING)pre=`<div class="info" style="grid-column:1/-1;margin:0"><b>Cargando las iglesias de tu zona…</b></div>`;
  else if(far>30&&hayOsm)pre=`<div class="info warn" style="grid-column:1/-1;margin:0"><b>Aquí aún no tengo horarios</b>Te enseño las iglesias cercanas y, cuando su ficha colaborativa lo incluye, su horario. Si sabes el de alguna, puedes añadirlo.</div>`;
  else if(far>30){pre=`<div class="info warn" style="grid-column:1/-1;margin:0"><b>Aún no tengo horarios de esta zona</b>Voy añadiendo más zonas poco a poco.</div>`}
  if(far>80&&!LOADING&&!C.some(c=>c.osm&&c.interpretado&&c._d<30)){el.innerHTML=pre;return}
  if(!h){el.innerHTML=pre+`<div class="best glass"><div class="ic mut">${ICON.bell}</div><div><p class="k mut">Sin misas próximas</p><h2>No encuentro misas en los próximos 8 días</h2><p>Puede que las parroquias no publiquen horario. Mira la lista y llama antes de ir.</p></div></div>`;return}
  const same=h.near.c===h.first.c&&h.near.m===h.first.m;
  el.innerHTML=pre+(same?heroCard(h.near,'near',true,h.sinHoy):heroCard(h.near,'near',false,h.sinHoy)+heroCard(h.first,'first'));
}

// ---------- lista ----------
const FL=[['todas','Todas'],['hoy','Hoy'],['en','En inglés'],['fav','Favoritas']];
const ordSel=id=>`<label class="ordsel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg><span>Ordenar por</span><select id="${id}" aria-label="Ordenar la lista">${OPTS_ORD.map(([k,t])=>`<option value="${k}"${ORD===k?' selected':''}>${t}</option>`).join('')}</select></label>`;
const OPTS_ORD=[['cerca','Más cerca de mí'],['antes','La que antes empieza'],['llego','La primera a la que llego'],['nombre','Nombre (A–Z)']];
function renderList(){
  const st=$('#status'), li=$('#list');
  const all=sorted();
  const hoy=ROWS.filter(c=>c._u&&c._u[0]&&c._u[0].k===0).length;
  st.innerHTML=`<span><span class="count num">${nf.format(ROWS.length)}</span> iglesias a menos de ${RAD} km${LOC.def?' de '+DEFLOC.label:''}</span>`+
    FL.map(([k,t])=>`<button type="button" class="qchip" data-f="${k}" aria-pressed="${FILT===k}">${t}${k==='hoy'?` <span class="n">${hoy}</span>`:''}${k==='fav'?` <span class="n">${ROWS.filter(isFav).length}</span>`:''}</button>`).join('')+
    `<span class="ordrow">${ordSel('ordsel')}</span>`;
  const ob=$('#ordbox'); if(ob)ob.innerHTML=ordSel('ordsel2');
  if(!all.length){li.innerHTML=`<div class="empty"><b>Nada con este filtro</b>${FILT==='fav'?'Marca iglesias con la estrella para verlas aquí.':'Prueba a ampliar el radio o quitar el filtro.'}</div>`;return}
  li.innerHTML=all.map(c=>{const s=c._s;return `<div class="row${s.k==='pronto'||s.k==='curso'?' g':''}" role="button" tabindex="0" data-sel="${c.i}" aria-selected="${SEL===c.i}"><i class="dot s-${s.k}"></i><span class="t"><b>${esc(c.nombre)} ${langBadge(c)}</b><span>${esc(c.localidad)}${c.aprox?' · ubicación aproximada':''}</span></span><span class="km num">${fmtKm(c._d)}</span><span class="st s-${s.k}">${esc(s.t)}<small>${esc(s.d)}</small></span>${starBtn(c)}</div>`}).join('');
}
$('#status').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){kick();FILT=b.dataset.f;LS.set('filt',FILT);renderList();MAP.draw();return}});
document.addEventListener('change',e=>{if(e.target.id==='ordsel'||e.target.id==='ordsel2'){kick();ORD=e.target.value;LS.set('ord',ORD);renderList();const l=$('#list');if(l)l.scrollTop=0}});
$('#list').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.row')){e.preventDefault();select(+e.target.dataset.sel,true)}});

document.addEventListener('click',e=>{
  const f=e.target.closest('[data-fav]'); if(f){e.preventDefault();toggleFav(+f.dataset.fav);return}
  const o=e.target.closest('[data-open],[data-sel]'); if(o&&!e.target.closest('a')){select(+(o.dataset.open??o.dataset.sel),true)}
  if(e.target.id==='cx'){SEL=null;render()}
  const sb=e.target.closest('[data-seas]'); if(sb){SEAS=sb.dataset.seas;renderCard()}
  if(e.target.closest('#cedit')&&SEL!==null){EDIT=SEL;renderEdit(C[SEL])}
});
function select(i,pan){
  SEL=i; const c=C[i]; SEAS=null; if(VIEW!=='cerca'){location.hash='cerca'}
  render(); if(pan)MAP.focus(c.lat,c.lon);
}

// ---------- horarios aportados por usuarios ----------
// Se superponen a los de la fuente. Si la fuente oficial cambia después del aporte, manda la fuente.
function applyUsr(c){
  const u=USR&&USR[c.id]; if(!u)return c;
  const orig=c._orig||{h:c.h,obs:c.obs,interpretado:c.interpretado};
  if(u.base&&u.base!==JSON.stringify(orig.h))return c;
  c._orig=orig; c.h=u.h; c.obs=u.obs; c.interpretado=true; c.usr=u; delete c._s; delete c._u; return c;
}
fetch(API+'/api/cambios').then(r=>r.ok?r.json():{}).then(d=>{USR=d||{};C.forEach(applyUsr);render()}).catch(()=>{USR={}});
const EDN=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo y festivos'];
const EROL=['Párroco o sacerdote','Secretaría parroquial','Miembro de la comunidad','Feligrés','Otro'];
function parseHoras(v){
  const out=[];
  for(const t of v.split(/[,;\/]|\s+y\s+|\s+/).map(x=>x.trim()).filter(Boolean)){
    const m=t.match(/^(\d{1,2})(?:[:.h']?(\d{2}))?h?$/i);
    if(!m||+m[1]>23||(m[2]&&+m[2]>59))throw t;
    out.push(String(+m[1]).padStart(2,'0')+':'+(m[2]||'00'));
  }
  return [...new Set(out)].sort();
}
const seasVals=t=>[...t.lab,t.visp,t.fest].map(a=>a.join(', '));
function renderEdit(c){
  const el=$('#card'), base=c._orig||c, corr=!!(c.usr||base.interpretado);
  const cur=seasonOf(c,NOW.date).s, a=seasVals(c.h[emptySeason(c.h[cur])?(cur==='ver'?'inv':'ver'):cur]);
  const distinto=!emptySeason(c.h.inv)&&!emptySeason(c.h.ver)&&JSON.stringify(c.h.inv)!==JSON.stringify(c.h.ver);
  const rows=(p,v)=>EDN.map((d,i)=>`<label class="erow"><span>${d}</span><input type="text" inputmode="text" id="${p}${i}" value="${esc(v[i]||'')}" placeholder="p. ej. 10:00, 19:30" autocomplete="off"></label>`).join('');
  el.innerHTML=`<button class="x" type="button" id="ecx" aria-label="Cancelar">×</button><h3>${corr?'Corregir':'Añadir'} horario</h3><p class="sub">${esc(c.nombre)}${c.localidad?' · '+esc(c.localidad):''}</p>
  <form id="eform" class="eform" novalidate>
   ${corr?'<p class="note"><b>Vas a cambiar un horario que ya está publicado.</b> Explica bien por qué está mal y de dónde sacas el nuevo: tu cambio se publica al momento con tu nombre.</p>':'<p class="note">Escribe las horas de misa de cada día separadas por comas. Deja vacío el día que no haya misa.</p>'}
   <fieldset><legend>${distinto?'Horario de invierno':'Horario'}</legend>${rows('ei',a)}</fieldset>
   <label class="echk"><input type="checkbox" id="eseas" ${distinto?'checked':''}><span>En verano el horario es distinto</span></label>
   <fieldset id="ever" ${distinto?'':'hidden'}><legend>Horario de verano</legend>${rows('ev',seasVals(c.h.ver))}</fieldset>
   <label class="efld"><span>Observaciones (opcional)</span><textarea id="eobs" maxlength="500" rows="2" placeholder="p. ej. Los días 18 de cada mes, misa a las 20:00">${esc(c.obs||'')}</textarea></label>
   <fieldset><legend>Quién lo envía</legend>
    <label class="efld"><span>Nombre y apellidos</span><input type="text" id="eaut" maxlength="80" autocomplete="name" required></label>
    <label class="efld"><span>Email (no se publica)</span><input type="email" id="eema" maxlength="160" autocomplete="email" required></label>
    <label class="efld"><span>Relación con la iglesia</span><select id="erol" required><option value="">Elige una opción</option>${EROL.map(r=>`<option>${r}</option>`).join('')}</select></label>
    <label class="efld"><span>${corr?'¿Por qué está mal el horario anterior y de dónde sacas el nuevo?':'¿De dónde sacas el horario?'}</span><textarea id="emot" maxlength="600" rows="3" required placeholder="${corr?'p. ej. Soy de la secretaría; desde octubre la misa de 12 pasó a las 12:30 (está en el tablón de la entrada)':'p. ej. Lo pone en el tablón de la entrada / en la web de la parroquia'}"></textarea></label>
    <input type="text" id="eweb" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp">
   </fieldset>
   <label class="echk decl"><input type="checkbox" id="eacc" required><span>Declaro que este horario es cierto según mi conocimiento y acepto que se publiquen mi nombre, mi relación con la iglesia, el motivo y la fecha, y que se guarde un registro del cambio con mi email (ver <a href="legal.html#privacidad" target="_blank" rel="noopener">privacidad</a>).</span></label>
   <p class="eerr" id="eerr" role="alert" hidden></p>
   <div class="cacts"><button class="btn guard" type="submit" id="esend">Publicar horario</button><button class="btn ghost" type="button" id="ecan">Cancelar</button></div>
  </form>`;
  el.scrollTop=0;
  $('#eseas').onchange=e=>{$('#ever').hidden=!e.target.checked};
  const fin=()=>{EDIT=null;renderCard()};
  $('#ecx').onclick=fin; $('#ecan').onclick=fin;
  $('#eform').onsubmit=async e=>{
    e.preventDefault(); const err=$('#eerr'); err.hidden=true; const bad=m=>{err.textContent=m;err.hidden=false;err.scrollIntoView({block:'nearest'})};
    let h;
    try{
      const read=p=>{const v=EDN.map((_,i)=>parseHoras($('#'+p+i).value));return {lab:v.slice(0,5),visp:v[5],fest:v[6]}};
      const inv=read('ei'); h={inv,ver:$('#eseas').checked?read('ev'):inv};
    }catch(t){return bad('No entiendo la hora «'+t+'». Escríbela así: 09:30, 19:00')}
    const body={iglesia:c.id,nombre_iglesia:c.nombre+(c.localidad?' ('+c.localidad+')':''),tipo:corr?'correccion':'nuevo',h,obs:$('#eobs').value,
      base:JSON.stringify(base.h),autor:$('#eaut').value,email:$('#eema').value,rol:$('#erol').value,motivo:$('#emot').value,acepto:$('#eacc').checked,web:$('#eweb').value};
    if(body.autor.trim().length<3)return bad('Escribe tu nombre y apellidos.');
    if(!/^\S+@\S+\.\S+$/.test(body.email.trim()))return bad('Escribe un email válido.');
    if(!body.rol)return bad('Indica tu relación con la iglesia.');
    if(body.motivo.trim().length<(corr?20:10))return bad(corr?'Explica con más detalle por qué el horario anterior está mal y de dónde sacas el nuevo.':'Cuenta de dónde sacas el horario.');
    if(!body.acepto)return bad('Marca la declaración para poder publicarlo.');
    const btn=$('#esend'); btn.disabled=true; btn.textContent='Publicando…';
    try{
      const r=await fetch(API+'/api/cambios',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}), d=await r.json().catch(()=>({}));
      if(!r.ok||!d.ok)throw new Error(d.error||'No se ha podido guardar. Inténtalo de nuevo.');
      if(d.cambio){USR=USR||{};USR[c.id]=d.cambio;if(c._orig){Object.assign(c,c._orig);delete c._orig;delete c.usr}applyUsr(c)}
      EDIT=null; render(); toast('<b>¡Gracias!</b> El horario ya está publicado.');
    }catch(x){btn.disabled=false;btn.textContent='Publicar horario';bad(x.message)}
  };
}

// ---------- ficha ----------
function weekTable(c,sk){
  const h=c.h[sk]; if(emptySeason(h))return '<p class="note">Sin horario publicado para esta temporada.</p>';
  const today=dowOf(NOW.date), kind=kindOf(NOW.date), curS=seasonOf(c,NOW.date).s;
  const cell=a=>a&&a.length?a.map(t=>`<span>${t}</span>`).join(''):'<span>—</span>';
  const lab=h.lab; const same=lab.every(l=>l.join()===lab[0].join());
  const rows=[];
  const on=(w)=>sk===curS&&kind==='lab'&&today===w;
  if(same)rows.push(['Lunes a viernes',lab[0],sk===curS&&kind==='lab']);
  else lab.forEach((l,w)=>rows.push([cap(DOWS[w]),l,on(w)]));
  rows.push(['Sábado (víspera)',h.visp,sk===curS&&kind==='visp']);
  rows.push(['Domingo y festivos',h.fest,sk===curS&&kind==='fest']);
  return `<table class="wtab">${rows.map(([n,a,hoy])=>`<tr class="${hoy?'hoy':''}"><th>${n}</th><td>${cell(a)}</td></tr>`).join('')}</table>`;
}
function renderCard(){
  const el=$('#card'); if(SEL===null){EDIT=null;el.hidden=true;return}
  if(EDIT!==null){if(EDIT===SEL&&$('#eform'))return; EDIT=null}
  const c=C[SEL], s=c._s||status(c), d=distKm(LOC.lat,LOC.lon,c.lat,c.lon);
  const cur=seasonOf(c,NOW.date).s, sk=SEAS||cur;
  const up=(c._u||[]).slice(0,4).map(m=>esc(cap((m.k===0?'hoy':m.k===1?'mañana':DOWS[dowOf(m.ds)]+' '+dnum(m.ds))+' '+m.t))).join('<br>');
  const hasBoth=!emptySeason(c.h.inv)&&!emptySeason(c.h.ver)&&JSON.stringify(c.h.inv)!==JSON.stringify(c.h.ver);
  el.hidden=false;
  el.innerHTML=`<button class="x" type="button" id="cx" aria-label="Cerrar">×</button><h3>${esc(c.nombre)} ${langBadge(c)}</h3><p class="sub">${esc([c.addr,c.diocesis].filter(Boolean).join(" · "))}</p>
  <div class="facts"><div class="fact ${s.k==='pronto'||s.k==='curso'?'g':''}"><span>Próxima misa</span><b class="s-${s.k}">${esc(s.t)}${s.d?' · '+esc(s.d):''}</b></div><div class="fact"><span>Distancia</span><b class="num">${fmtKm(d)} · ~${eta(d)} min</b></div>
  ${up?`<div class="fact wide"><span>Siguientes misas</span><b>${up}</b></div>`:''}
  ${c.tel?`<div class="fact"><span>Teléfono</span><b class="num">${esc(telFmt(c.tel))}</b></div>`:''}${c.parroco?`<div class="fact"><span>${esc(c.rol||'Párroco')}</span><b>${esc(c.parroco)}</b></div>`:''}</div>
  <div class="cacts"><a class="btn guard" href="${route(c)}" target="_blank" rel="noopener">${ICON.go}Cómo llegar</a>${c.tel?`<a class="btn ghost" href="tel:${esc(c.tel.replace(/\D/g,''))}">${ICON.tel}Llamar</a>`:''}${c.web&&!/misas\.org|horariosmisa|misacerca/i.test(c.web)?`<a class="btn ghost" href="${esc(c.web)}" target="_blank" rel="noopener">${ICON.ext}Web</a>`:''}<button class="btn edit" type="button" id="cedit">${ICON.edit}${c.usr||(c._orig||c).interpretado?'Editar horario':'Añadir horario'}</button>${starBtn(c)}</div>
  <h3 class="sub2" style="margin:16px 0 4px;font-size:15px">Horario semanal</h3>
  ${hasBoth?`<div class="seas"><button type="button" data-seas="inv" aria-pressed="${sk==='inv'}">Invierno${cur==='inv'?' · ahora':''}</button><button type="button" data-seas="ver" aria-pressed="${sk==='ver'}">Verano${cur==='ver'?' · ahora':''}</button></div>`:''}
  ${weekTable(c,hasBoth?sk:(emptySeason(c.h.inv)?'ver':'inv'))}
  ${c.obs?`<p class="note"><b>Observaciones${c.usr?'':' de la parroquia'}:</b> ${esc(c.obs)}</p>`:''}
  ${c.usr?`<p class="note usr"><b>Horario ${c.usr.tipo==='nuevo'?'añadido':'corregido'} por ${esc(c.usr.autor)}</b> (${esc(c.usr.rol.toLowerCase())}) el ${esc(c.usr.creado.slice(0,10).split('-').reverse().join('/'))}. Motivo: «${esc(c.usr.motivo)}». No lo ha comprobado Hoy hay misa.</p>${c._orig&&!emptySeason(c._orig.h.inv)?`<details class="note"><summary>Ver el horario anterior</summary>${weekTable({...c,h:c._orig.h},'inv')}</details>`:''}`:''}
  ${(()=>{const L=AL.filter(a=>a.iglesia===c.id);return `<div class="al-fi"><h3 class="sub2" style="margin:16px 0 6px;font-size:15px">Misas y oraciones de alabanza</h3>${L.map(a=>alItem(a,true)).join('')||'<p class="note">No hay ninguna apuntada en esta iglesia.</p>'}<button class="btn ghost" type="button" id="caddal">${ICON.edit}Añadir alabanza en esta iglesia</button></div>`})()}
  ${c.texto?`<details class="note"><summary>Texto original publicado</summary><p>${esc(c.texto)}</p></details>`:''}
  ${c.osm&&!c.interpretado?'<p class="note"><b>Aún no tengo el horario de esta iglesia.</b> Si lo conoces, pulsa «Añadir horario»; si no, llama a la parroquia.</p>':''}
  ${c.manual&&!c.usr?`<p class="note"><b>Horario actualizado el ${esc(c.manual.split('-').reverse().join('/'))}.</b> Puede cambiar en festivos: compruébalo si vas un día especial.</p>`:''}
  ${c.osm&&c.interpretado&&!c.manual&&!c.usr?'<p class="note"><b>Horario sin confirmar:</b> compruébalo antes de ir.</p>':''}
  ${!c.osm&&!c.interpretado?'<p class="note"><b>No he podido interpretar el horario.</b> Llama a la parroquia o consulta su web.</p>':''}
  ${c.id.startsWith('m')&&c.interpretado&&!c.usr?'<p class="note">Horario interpretado automáticamente desde un texto. Si algo no cuadra, manda el texto original que aparece arriba.</p>':''}
  ${c.res?'<p class="note"><b>Capilla de una residencia de mayores.</b> Confirma con la parroquia si se puede asistir sin ser residente.</p>':''}
  ${c.aprox?'<p class="note">La ubicación en el mapa es aproximada (se ha situado por la localidad o la calle).</p>':''}
  ${s.k!=='nd'&&c._u&&c._u[0]&&c._u[0].fb?'<p class="note">La parroquia no publica horario de esta temporada: se muestra el de la otra.</p>':''}
  <p class="note">${c.actualizado?'Actualizado el '+esc(c.actualizado.slice(0,10).split('-').reverse().join('/'))+'. ':''}Los festivos y vísperas de festivo pueden tener horarios distintos.</p>`;
}

// ---------- mapa (Leaflet + teselas; si no cargan, siluetas propias) ----------
let PICK=false;
const MAP=(function(){
  const box=$('#map'), el=$('#lmap');
  const m=L.map(el,{zoomControl:false,attributionControl:true,zoomSnap:.25,wheelPxPerZoomLevel:90,scrollWheelZoom:false,fadeAnimation:true,zoomAnimation:true,markerZoomAnimation:true}).setView([DEFLOC.lat,DEFLOC.lon],11);
  m.attributionControl.setPrefix(false);
  m.on('click focus',()=>m.scrollWheelZoom.enable());m.on('mouseout blur',()=>m.scrollWheelZoom.disable());
  L.control.scale({imperial:false,position:'bottomright'}).addTo(m);
  m.createPane('landPane').style.zIndex=150;
  const land=L.layerGroup().addTo(m);
  GEO.forEach(g=>g.r.forEach(r=>L.polygon(r.split(' ').map(p=>{const[x,y]=p.split(',').map(Number);return [y,x]}),{pane:'landPane',className:'land',interactive:false,smoothFactor:1.5}).addTo(land)));
  const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
  let tiles=null;
  function setTiles(){
    if(tiles)m.removeLayer(tiles);
    tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m);
  }
  // las teselas del mapa solo se piden cuando el mapa se ve (no al abrir Inicio, Evangelio…)
  new MutationObserver(()=>{if(tiles)setTiles()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(tiles)setTiles()});
  const layer=L.layerGroup().addTo(m);
  function heroSet(){const h=heroes();const s=new Set();if(h){s.add(h.near.c.i);s.add(h.first.c.i)}return s}
  function draw(){
    if(!tiles&&VIEW==='cerca'){m.invalidateSize();setTiles()}
    layer.clearLayers();
    const b=m.getBounds().pad(.25), hs=heroSet(), z=m.getZoom();
    if(z<8.5){ // vista de España: una burbuja por diócesis cubierta
      IDX.dioc.forEach(d=>{
        const la=(d.bbox[0]+d.bbox[2])/2, lo=(d.bbox[1]+d.bbox[3])/2;
        const mk=L.marker([la,lo],{icon:L.divIcon({className:'',html:`<div class="dioc"><b>${esc(d.nombre)}</b> <span>${nf.format(d.n)}</span></div>`,iconSize:[0,0]}),zIndexOffset:d.n,title:d.nombre+': '+d.n+' iglesias',keyboard:true});
        mk.on('click',()=>m.flyToBounds([[d.bbox[0],d.bbox[1]],[d.bbox[2],d.bbox[3]]],{duration:.9,padding:[20,20]}));
        mk.addTo(layer);
      });
      if(LOC)L.marker([LOC.lat,LOC.lon],{icon:L.divIcon({className:'',html:'<div class="me"><i></i></div>',iconSize:[22,22],iconAnchor:[11,11]}),interactive:false,zIndexOffset:9e4}).addTo(layer);
      return;
    }
    if(LOC)L.circle([LOC.lat,LOC.lon],{radius:RAD*1000,className:'ring',interactive:false}).addTo(layer);
    const items=C.filter(c=>c._s&&b.contains([c.lat,c.lon])&&(FILT==='todas'||passes(c)||c.i===SEL)).map(c=>[{curso:5,pronto:5,hoy:3,luego:2,nd:1}[c._s.k]+(c.i===SEL?10:0)+(hs.has(c.i)?6:0),c]);
    items.sort((a,b)=>a[0]-b[0]);
    for(const [w,c] of items){
      const hero=hs.has(c.i), sel=c.i===SEL;
      const mk=L.marker([c.lat,c.lon],{icon:L.divIcon({className:'',html:`<div class="pin s-${c._s.k}${hero?' hero':''}${sel?' sel':''}${isFav(c)?' fav':''}"><i></i></div>`,iconSize:[24,24],iconAnchor:[12,12]}),zIndexOffset:w*100,keyboard:true,title:c.nombre+' · '+c._s.t,riseOnHover:true});
      mk.on('click',()=>{if(PICK)return;select(c.i,false)});
      if((hero||sel)&&z>=10)mk.bindTooltip(esc(c.nombre.replace(/^(Parroquia|Iglesia|Capilla|Santuario)( de| del)?\s*/i,'').slice(0,34))+(c._s.k!=='nd'?` · <span style="color:var(--wine)">${esc(c._s.t)}</span>`:''),{permanent:true,direction:'right',offset:[12,0],className:'tag'});
      mk.addTo(layer);
    }
    if(LOC)L.marker([LOC.lat,LOC.lon],{icon:L.divIcon({className:'',html:'<div class="me"><i></i></div>',iconSize:[22,22],iconAnchor:[11,11]}),interactive:false,zIndexOffset:9e4}).addTo(layer);
  }
  let drawT=0; m.on('moveend zoomend',()=>{clearTimeout(drawT);drawT=setTimeout(()=>{draw();
    if(m.getZoom()>=8.5){const c=m.getCenter(),r=m.getBounds().getNorthEast().distanceTo(c)/1000;ensureNear(c.lat,c.lng,Math.min(r,120)).then(ch=>{if(ch)render()})}},60)});
  $('#zes')&&$('#zes').addEventListener('click',()=>m.flyToBounds([[35.8,-9.4],[43.9,3.4]],{duration:.9}));
  m.on('click',e=>{if(!PICK)return;setPick(false);const {p:pl,d}=nearestPlace(e.latlng.lat,e.latlng.lng);setLoc({lat:e.latlng.lat,lon:e.latlng.lng,label:d<12&&pl?'Punto elegido · cerca de '+pl.n:'Punto elegido en el mapa',pin:true})});
  function center(lat,lon,radKm){m.invalidateSize();m.flyToBounds(L.latLng(lat,lon).toBounds(radKm*2100),{duration:.9,easeLinearity:.2,padding:[20,20]});draw()}
  function focus(lat,lon){m.flyTo([lat,lon],Math.max(m.getZoom(),14),{duration:.9})}
  $('#zin').addEventListener('click',()=>m.zoomIn());$('#zout').addEventListener('click',()=>m.zoomOut());
  $('#zme').addEventListener('click',()=>center(LOC.lat,LOC.lon,RAD));
  new ResizeObserver(()=>m.invalidateSize()).observe(box);
  return {draw,center,focus};
})();
function setPick(on){PICK=on;$('#zpick').setAttribute('aria-pressed',on);$('#map').classList.toggle('picking',on);const h=$('#mhint');h.hidden=!on;if(on)h.textContent='Toca el mapa donde estás'}
$('#zpick').addEventListener('click',()=>setPick(!PICK));

// ---------- semana ----------
function renderWeek(){
  const body=$('#wbody');
  $('#wtitle').textContent='Misas de esta semana cerca de '+(LOC.def?DEFLOC.label:LOC.label.replace(/^Tu ubicación · cerca de /,'').split(',')[0]);
  const days=[...Array(7)].map((_,k)=>addDays(NOW.date,k));
  if(!days.includes(WDAY))WDAY=days[0];
  const pool=ROWS.filter(c=>WFILT==='todas'||(WFILT==='en'&&c.en)||(WFILT==='fav'&&isFav(c)));
  const chips=days.map((ds,k)=>{
    const cnt=pool.reduce((a,c)=>a+timesOn(c,ds).t.filter(t=>k>0||tmin(t)>=NOW.min-DUR).length,0);
    return `<button type="button" class="dchip" data-day="${ds}" aria-pressed="${ds===WDAY}"><span>${k===0?'Hoy':k===1?'Mañana':DOWS[dowOf(ds)]}</span><b>${dnum(ds)} ${MES[mnum(ds)-1]}</b><i>${cnt} misa${cnt===1?'':'s'}</i></button>`}).join('');
  const k0=days.indexOf(WDAY);
  const items=[];
  pool.forEach(c=>timesOn(c,WDAY).t.forEach(t=>{if(k0>0||tmin(t)>=NOW.min-DUR)items.push({c,t})}));
  items.sort((a,b)=>a.t.localeCompare(b.t)||a.c._d-b.c._d);
  const wf=[['todas','Todas'],['en','En inglés'],['fav','Favoritas']].map(([k,t])=>`<button type="button" class="qchip" data-wf="${k}" aria-pressed="${WFILT===k}">${t}</button>`).join('');
  const list=items.length?items.map(({c,t})=>{const past=k0===0&&tmin(t)<NOW.min;return `<div class="wrow"><div class="t"><b>${esc(c.nombre)} ${langBadge(c)}</b><span>${esc(c.localidad)} · ${fmtKm(c._d)}${c.tel?' · '+esc(telFmt(c.tel)):''}</span></div><span class="pill${past?' loc':''}">${t}<small>${past?'en curso':kindOf(WDAY)==='fest'?'festivo/domingo':kindOf(WDAY)==='visp'?'víspera':'laborable'}</small></span><span class="km num">${fmtKm(c._d)}</span><span class="acts"><a class="btn guard" href="${route(c)}" target="_blank" rel="noopener">${ICON.go}Ir</a><button class="btn ghost" type="button" data-sel="${c.i}">Ficha</button>${starBtn(c)}</span></div>`}).join('')
    :`<div class="empty"><b>Sin misas este día</b>No hay misas publicadas a menos de ${RAD} km${WFILT!=='todas'?' con este filtro':''}.</div>`;
  body.innerHTML=`<div class="info"><b>Radio de ${RAD} km</b>Todas las misas de las iglesias a menos de ${RAD} km de tu ubicación, ordenadas por hora. Cambia el radio arriba.</div><div class="days">${chips}</div><div class="status" style="margin:8px 0">${wf}</div><div class="wlist glass">${list}</div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('.dchip');if(b){WDAY=b.dataset.day;renderWeek();return}const f=e.target.closest('[data-wf]');if(f){WFILT=f.dataset.wf;renderWeek()}});

// ---------- favoritas ----------
function renderFavs(){
  const body=$('#fbody'), arr=C.filter(isFav).sort((a,b)=>a._d-b._d);
  const warn=!canSave()&&arr.length?`<div class="info warn"><b>Solo en esta sesión</b>No has aceptado guardar preferencias, así que las favoritas se perderán al cerrar la web. <a href="#" data-cookies>Cambiar</a></div>`:'';
  if(!arr.length){body.innerHTML=`<div class="info"><b>Aún no tienes favoritas</b>Pulsa la estrella de cualquier iglesia para tenerla aquí con su horario de toda la semana.</div>`;return}
  body.innerHTML=warn+arr.map(c=>{const s=c._s,cur=seasonOf(c,NOW.date).s;return `<div class="fav-card glass"><h3><span>${esc(c.nombre)} ${langBadge(c)}</span>${starBtn(c)}</h3><p class="sub">${esc(c.addr)} · ${fmtKm(c._d)} · ~${eta(c._d)} min</p><p><b class="s-${s.k}">${esc(s.t)}${s.d?' · '+esc(s.d):''}</b></p>${weekTable(c,emptySeason(c.h[cur])?(cur==='ver'?'inv':'ver'):cur)}<div class="cacts"><a class="btn guard" href="${route(c)}" target="_blank" rel="noopener">${ICON.go}Cómo llegar</a>${c.tel?`<a class="btn ghost" href="tel:${esc(c.tel.replace(/\D/g,''))}">${ICON.tel}Llamar</a>`:''}<button class="btn ghost" type="button" data-sel="${c.i}">Ver en el mapa</button></div></div>`}).join('');
}

// ---------- cabecera y pie ----------
function renderKpis(){
  if(!$('#kpis'))return;
  const hoy=C.reduce((a,c)=>a+timesOn(c,NOW.date).t.filter(t=>tmin(t)>=NOW.min-DUR).length,0);
  $('#kpis').innerHTML=`<div class="kpi glass"><b class="num">${nf.format(IDX.dioc.reduce((a,d)=>a+d.n,0)+(IDX.osm?IDX.osm.n:0))}</b><span>iglesias en el mapa</span></div><div class="kpi glass g"><b class="num">${nf.format(hoy)}</b><span>misas que quedan hoy en tu zona</span></div>`;
  const b=META.built;
  $('#foot').innerHTML=`Hoy hay misa · Mapa: © colaboradores de OpenStreetMap. Actualizado el ${esc(b.slice(8,10)+'/'+b.slice(5,7)+'/'+b.slice(0,4)+' '+b.slice(11))}.${META.fallos&&META.fallos.length?` <b>Aviso:</b> no se pudo actualizar alguna zona; se muestran los últimos datos válidos.`:''}<nav class="legal"><a href="legal.html#aviso-legal">Aviso legal</a><a href="legal.html#privacidad">Privacidad</a><a href="legal.html#cookies">Cookies</a><a href="legal.html#terminos">Términos de uso</a><a href="legal.html#fuentes">Licencias</a><a href="#" data-cookies>Configurar cookies</a></nav><div class="by esc"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="a" d="M3 7c3 0 3 3 6 3s3-3 6-3 3 3 6 3" fill="none" stroke-width="2.4" stroke-linecap="round"/><path class="b" d="M3 14c3 0 3 3 6 3s3-3 6-3 3 3 6 3" fill="none" stroke-width="2.4" stroke-linecap="round"/></svg><span>Un proyecto de <a href="https://esclusa.eu" target="_blank" rel="noopener"><b>esclusa</b></a></span></div>`;
}

// ---------- misas y oraciones de alabanza (las aporta y corrige la gente: /api/alabanza) ----------
let AL=[], ALF=null; // entradas activas y formulario abierto {modo:'nueva'|'corregir'|'baja', it, c}
const ADIA=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'], AORD={'1':'primer','2':'segundo','3':'tercer','4':'cuarto',ultimo:'último'};
const ATIPO={misa:'Misa con alabanza',oracion:'Oración de alabanza',otra:'Alabanza'};
const AFREC=[['semanal','Todas las semanas'],['1','El 1.º del mes'],['2','El 2.º del mes'],['3','El 3.º del mes'],['4','El 4.º del mes'],['ultimo','El último del mes'],['varia','Fechas variables']];
fetch(API+'/api/alabanza').then(r=>r.ok?r.json():[]).then(d=>{AL=Array.isArray(d)?d:[];if(VIEW==='alabanza'||SEL!==null)render()}).catch(()=>{});
function alCuando(a){
  const d=ADIA[a.dia], pl=a.dia===5||a.dia===6?d+'s':d;
  return (a.frec==='semanal'?`Todos los ${pl}`:a.frec==='varia'?`Algunos ${pl} (fechas variables)`:`El ${AORD[a.frec]} ${d} de cada mes`)+' a las '+a.hora;
}
function alProx(a){ // próxima fecha (YYYY-MM-DD) según la hora de Madrid
  if(a.frec==='varia')return null;
  const [y,m,dd]=NOW.date.split('-').map(Number), base=new Date(Date.UTC(y,m-1,dd)), hm=a.hora.split(':').map(Number), mins=hm[0]*60+hm[1];
  for(let i=0;i<70;i++){
    const t=new Date(base.getTime()+i*864e5), wd=(t.getUTCDay()+6)%7; if(wd!==a.dia)continue;
    if(i===0&&mins<NOW.min)continue;
    const n=Math.ceil(t.getUTCDate()/7), last=t.getUTCDate()+7>new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
    if(a.frec==='semanal'||(a.frec==='ultimo'&&last)||String(n)===a.frec)return t.toISOString().slice(0,10);
  }
  return null;
}
function alProxTxt(a){
  const f=alProx(a); if(!f)return 'Pregunta en la parroquia la próxima fecha';
  if(f===NOW.date)return 'Hoy a las '+a.hora;
  const t=new Date(f+'T12:00:00Z'); return 'Próxima: '+t.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
}
function alItem(a,ficha){
  const d=distKm(LOC.lat,LOC.lon,a.lat,a.lon), c=C.find(x=>x.id===a.iglesia);
  return `<article class="al-it glass"><div class="al-h"><span class="al-tag ${a.tipo}">${ATIPO[a.tipo]||'Alabanza'}</span>${ficha?'':`<span class="al-km">${fmtKm(d)}</span>`}</div>
   ${ficha?'':`<h3>${esc(a.nombre_iglesia)}</h3><p class="sub">${esc(a.localidad)}</p>`}
   <p class="al-w"><b>${esc(alCuando(a))}</b><span>${esc(alProxTxt(a))}</span></p>
   ${a.nota?`<p class="al-n">${esc(a.nota)}</p>`:''}
   <p class="al-by">${a.autor==='Hoy hay misa'?'Comprobado en la web de la parroquia':`Añadido por ${esc(a.autor)} (${esc((a.rol||'').toLowerCase())})`} el ${esc(a.creado.slice(0,10).split('-').reverse().join('/'))}. Fuente: ${esc(a.motivo)}</p>
   <div class="cacts">${ficha?'':`<a class="btn guard" href="${route(a)}" target="_blank" rel="noopener">${ICON.go}Cómo llegar</a>${c?`<button class="btn ghost" type="button" data-alver="${esc(a.iglesia)}">Ver iglesia</button>`:''}`}<button class="btn ghost" type="button" data-aled="${a.id}">${ICON.edit}Corregir</button><button class="btn ghost" type="button" data-albaja="${a.id}">Ya no se celebra</button></div></article>`;
}
function renderAl(){
  const body=$('#abody'); if(!body)return;
  if(ALF){alForm(body);return}
  const L=AL.map(a=>({a,d:distKm(LOC.lat,LOC.lon,a.lat,a.lon)})).sort((x,y)=>x.d-y.d);
  const cerca=L.filter(x=>x.d<=Math.max(RAD,25)), lejos=L.filter(x=>x.d>Math.max(RAD,25));
  body.innerHTML=`<div class="al-hero"><p class="eyebrow">Horarios de misa</p><h2 class="title">Misas y oraciones de alabanza</h2>
   <p>Misas con música de alabanza y ratos de oración cantada ante el Santísimo. <b>Esta lista la hacemos entre todos:</b> si conoces una que no está, añádela; si algo ha cambiado, corrígelo. Se publica al momento con tu nombre.</p>
   <button class="btn guard" type="button" id="aladd">${ICON.edit}Añadir una misa o alabanza</button></div>
   ${cerca.length?`<h3 class="al-sec">Cerca de ${esc(LOC.def?'Madrid':LOC.label||'ti')} <small>a menos de ${Math.max(RAD,25)} km</small></h3><div class="al-list">${cerca.map(x=>alItem(x.a)).join('')}</div>`:`<div class="info"><b>Aún no hay ninguna cerca de ${esc(LOC.def?'Madrid':LOC.label||'ti')}</b>¿Conoces alguna? Añádela y la verán todos.</div>`}
   ${lejos.length?`<h3 class="al-sec">En otros sitios</h3><div class="al-list">${lejos.map(x=>alItem(x.a)).join('')}</div>`:''}`;
}
function alPick(q){
  const n=norm(q||''); if(n.length<2)return [];
  return C.filter(c=>c.k.includes(n)).map(c=>({c,d:distKm(LOC.lat,LOC.lon,c.lat,c.lon)})).sort((a,b)=>a.d-b.d).slice(0,8);
}
function alForm(body){
  const F=ALF, it=F.it||{}, baja=F.modo==='baja', c=F.c;
  const quien=`<fieldset><legend>Quién lo envía</legend>
    <label class="efld"><span>Nombre y apellidos</span><input type="text" id="aaut" maxlength="80" autocomplete="name" required></label>
    <label class="efld"><span>Email (no se publica)</span><input type="email" id="aema" maxlength="160" autocomplete="email" required></label>
    <label class="efld"><span>Relación con la iglesia</span><select id="arol" required><option value="">Elige una opción</option>${EROL.map(r=>`<option>${r}</option>`).join('')}</select></label>
    <label class="efld"><span>${baja?'¿Cómo sabes que ya no se celebra?':'¿De dónde sacas el dato?'}</span><textarea id="amot" maxlength="600" rows="2" required placeholder="${baja?'p. ej. Lo anunciaron en misa el domingo pasado':'p. ej. Voy todos los meses / lo pone la web de la parroquia'}"></textarea></label>
    <input type="text" id="aweb" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp"></fieldset>
   <label class="echk decl"><input type="checkbox" id="aacc" required><span>Declaro que es cierto según mi conocimiento y acepto que se publiquen mi nombre, mi relación con la iglesia, la fuente y la fecha, y que se guarde un registro con mi email (ver <a href="legal.html#privacidad" target="_blank">privacidad</a>).</span></label>`;
  body.innerHTML=`<div class="al-form glass"><button class="x" type="button" id="alx" aria-label="Cancelar">×</button>
   <h2 class="title" style="margin-top:0">${baja?'Avisar de que ya no se celebra':F.modo==='corregir'?'Corregir esta alabanza':'Añadir una misa o alabanza'}</h2>
   ${F.modo!=='nueva'?`<p class="sub">${esc(it.nombre_iglesia)} · ${esc(alCuando(it))}</p>`:''}
   <form id="aform" class="eform" novalidate>
   ${baja?'<p class="note">Se quitará de la lista al momento. Queda registrado quién lo pidió, por si hubiera un error.</p>':`
    ${F.modo==='nueva'?`<label class="efld"><span>Iglesia</span>${c?`<b class="al-sel">${esc(c.nombre)}${c.localidad?' · '+esc(c.localidad):''} <button type="button" class="lnk" id="alcam">Cambiar</button></b>`:`<input type="search" id="alq" placeholder="Escribe el nombre de la iglesia o del pueblo" autocomplete="off"><span class="al-hint">Busca entre las iglesias de tu zona. Si no sale, ve antes a «Cerca de mí» y busca su pueblo.</span><div class="al-opts" id="alopts"></div>`}</label>`:''}
    <label class="efld"><span>¿Qué es?</span><select id="atip">${Object.entries(ATIPO).map(([k,v])=>`<option value="${k}"${(it.tipo||'misa')===k?' selected':''}>${v==='Alabanza'?'Otra (explícalo en la nota)':v}</option>`).join('')}</select></label>
    <div class="al-2"><label class="efld"><span>Día</span><select id="adia">${ADIA.map((d,i)=>`<option value="${i}"${(it.dia??6)===i?' selected':''}>${cap(d)}</option>`).join('')}</select></label>
    <label class="efld"><span>Hora</span><input type="text" id="ahora" inputmode="numeric" maxlength="5" placeholder="20:30" value="${esc(it.hora||'')}"></label></div>
    <label class="efld"><span>¿Cada cuánto?</span><select id="afrec">${AFREC.map(([k,v])=>`<option value="${k}"${(it.frec||'semanal')===k?' selected':''}>${v}</option>`).join('')}</select></label>
    <label class="efld"><span>Nota (opcional)</span><textarea id="anota" maxlength="400" rows="2" placeholder="p. ej. Solo en invierno; con grupo de música joven">${esc(it.nota||'')}</textarea></label>`}
   ${quien}
   <p class="eerr" id="aerr" role="alert" hidden></p>
   <div class="cacts"><button class="btn guard" type="submit" id="asend">${baja?'Quitar de la lista':'Publicar'}</button><button class="btn ghost" type="button" id="alcan">Cancelar</button></div>
   </form></div>`;
  scrollTo({top:0,behavior:'smooth'});
  const fin=()=>{ALF=null;renderAl()}; $('#alx').onclick=fin; $('#alcan').onclick=fin;
  if($('#alcam'))$('#alcam').onclick=()=>{ALF.c=null;renderAl()};
  if($('#alq')){const q=$('#alq');q.oninput=()=>{$('#alopts').innerHTML=alPick(q.value).map(({c,d})=>`<button type="button" data-alpk="${esc(c.id)}"><b>${esc(c.nombre)}</b><span>${esc(c.localidad||'')} · ${fmtKm(d)}</span></button>`).join('')||(q.value.length>1?'<p class="al-hint">No la encuentro entre las iglesias cargadas.</p>':'')};q.focus()}
  $('#aform').onsubmit=async e=>{
    e.preventDefault(); const err=$('#aerr'); err.hidden=true; const bad=m=>{err.textContent=m;err.hidden=false;err.scrollIntoView({block:'nearest'})};
    const b={autor:$('#aaut').value,email:$('#aema').value,rol:$('#arol').value,motivo:$('#amot').value,acepto:$('#aacc').checked,web:$('#aweb').value};
    if(F.it)b.sustituye=F.it.id;
    if(baja)b.baja=true; else{
      if(F.modo==='nueva'){const c=ALF.c;if(!c)return bad('Elige la iglesia.');Object.assign(b,{iglesia:c.id,nombre_iglesia:c.nombre,localidad:c.localidad||'',lat:c.lat,lon:c.lon})}
      let h=$('#ahora').value.trim().replace(/[.,h]/g,':'); if(/^\d{1,2}$/.test(h))h+=':00'; if(/^\d:/.test(h))h='0'+h;
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(h))return bad('Escribe la hora así: 20:30.');
      Object.assign(b,{tipo:$('#atip').value,dia:+$('#adia').value,hora:h,frec:$('#afrec').value,nota:$('#anota').value});
    }
    if(b.autor.trim().length<3)return bad('Escribe tu nombre y apellidos.');
    if(!/^\S+@\S+\.\S+$/.test(b.email.trim()))return bad('Escribe un email válido.');
    if(!b.rol)return bad('Indica tu relación con la iglesia.');
    if(b.motivo.trim().length<10)return bad('Cuenta un poco más de dónde sacas el dato.');
    if(!b.acepto)return bad('Marca la declaración para poder publicarlo.');
    const btn=$('#asend'); btn.disabled=true; btn.textContent='Publicando…';
    try{
      const r=await fetch(API+'/api/alabanza',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}), d=await r.json().catch(()=>({}));
      if(!r.ok||!d.ok)throw new Error(d.error||'No se ha podido guardar. Inténtalo de nuevo.');
      if(b.sustituye)AL=AL.filter(x=>x.id!==b.sustituye); if(d.item)AL.push(d.item);
      ALF=null; renderAl(); toast(baja?'<b>Gracias.</b> Ya no aparece en la lista.':'<b>¡Gracias!</b> Ya está publicado.');
    }catch(x){btn.disabled=false;btn.textContent=baja?'Quitar de la lista':'Publicar';bad(x.message)}
  };
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-aled],[data-albaja],[data-alpk],[data-alver],#aladd,#caddal'); if(!t)return;
  if(t.id==='aladd'){ALF={modo:'nueva',c:null};renderAl();return}
  if(t.id==='caddal'){ALF={modo:'nueva',c:C[SEL]};location.hash='alabanza';return}
  if(t.dataset.alpk){ALF.c=C.find(c=>c.id===t.dataset.alpk);renderAl();return}
  if(t.dataset.alver){const i=C.findIndex(c=>c.id===t.dataset.alver);if(i>=0){SEL=i;location.hash='cerca'}return}
  const id=+(t.dataset.aled||t.dataset.albaja), it=AL.find(a=>a.id===id); if(!it)return;
  ALF={modo:t.dataset.aled?'corregir':'baja',it,c:C.find(c=>c.id===it.iglesia)};
  if(VIEW!=='alabanza')location.hash='alabanza';else renderAl();
});

// Capturas de la portada: si alguna no carga (red lenta, caché rota), se reintenta una vez
document.querySelectorAll('.lx-ph img').forEach(i=>{const re=()=>{if(i.dataset.re)return;i.dataset.re=1;setTimeout(()=>{i.src=i.src.split('?')[0]+'?v=3&r='+Date.now()},1500)};i.addEventListener('error',re);if(i.complete&&!i.naturalWidth)re()});

// Plan B automático: si algún día hoyhaymisa.es no carga, sw.js lleva a una dirección de emergencia
if('serviceWorker' in navigator&&location.hostname==='hoyhaymisa.es')navigator.serviceWorker.register('/sw.js').catch(()=>{});

// ---------- comentarios del pie ----------
(()=>{const f=$('#cform');if(!f)return;
  f.onsubmit=async e=>{e.preventDefault();const err=$('#cerr'),bad=m=>{err.textContent=m;err.hidden=false};err.hidden=true;
    const b={nombre:$('#cnom').value,email:$('#cema').value.trim(),tipo:$('#ctip').value,mensaje:$('#cmen').value,acepto:$('#cacc').checked,web:$('#cweb').value,pagina:location.hash||'#inicio'};
    if(b.mensaje.trim().length<5)return bad('Escribe tu comentario.');
    if(b.email&&!/^\S+@\S+\.\S+$/.test(b.email))return bad('Revisa el email, o déjalo vacío.');
    if(!b.acepto)return bad('Marca la casilla de privacidad para poder enviarlo.');
    const btn=$('#csend');btn.disabled=true;btn.textContent='Enviando…';
    try{const r=await fetch(API+'/api/comentarios',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}),d=await r.json().catch(()=>({}));
      if(!r.ok||!d.ok)throw new Error(d.error||'No se ha podido enviar. Inténtalo de nuevo o escríbeme al correo.');
      f.reset();$('#cok').hidden=false;btn.textContent='Enviar otro comentario';btn.disabled=false;
    }catch(x){btn.disabled=false;btn.textContent='Enviar comentario';bad(x.message)}};
  f.oninput=()=>{$('#cok').hidden=true};
})();

// ---------- render general ----------
function render(){
  compute(); renderQuick();
  if(VIEW==='cerca'){renderBest();renderList();renderCard();MAP.draw()}
  if(VIEW==='semana')renderWeek();
  if(VIEW==='favoritas')renderFavs();
  if(VIEW==='alabanza')renderAl();
  renderKpis();
}
const MISAS=['cerca','semana','favoritas','alabanza'], VIEWS=['inicio'].concat(MISAS,['evangelio','oraciones','aprender','retiros']); let GPSTRY=false;
function route_(){
  const full=decodeURI((location.hash||'#inicio').slice(1)), h=full.split(/[?\/#]/)[0]; VIEW=VIEWS.includes(h)?h:(h?'cerca':'inicio');
  const grp=VIEW==='retiros'||VIEW==='inicio'||VIEW==='oraciones'||VIEW==='evangelio'||VIEW==='aprender'?VIEW:'misas'; document.body.dataset.grp=grp;document.body.dataset.view=VIEW;
  VIEWS.forEach(v=>$('#v-'+v).hidden=v!==VIEW);
  document.querySelectorAll('.tabs a').forEach(a=>{const on=a.dataset.grp?a.dataset.grp===grp:a.getAttribute('href')==='#'+VIEW;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  const tool=VIEW==='cerca'||VIEW==='semana'; $('#tool').hidden=!tool; $('#quick').hidden=!tool;
  if(VIEW==='inicio'){scrollTo(0,0);inicioKpis()}
  if(tool&&!GPSTRY){GPSTRY=true;gps(true)} // la ubicación se pide al entrar en Horarios, no en Inicio
  document.title=VIEW==='inicio'?'Hoy hay misa · ¿Dónde hay misa hoy?':VIEW==='retiros'?'Retiros · Hoy hay misa':'Hoy hay misa · Horarios de misa cerca de ti';
  if(VIEW==='retiros'){scrollTo(0,0);RT.route(full.slice(8).replace(/^\//,''))}
  if(VIEW==='evangelio')EV.route(full.slice(10).replace(/^\//,''));else if(window.EV)EV.stop();
  if(VIEW==='aprender')AP.route(full.slice(9).replace(/^\//,''));
  if(VIEW==='oraciones')OR.route(full.slice(10).replace(/^\//,''));else if(window.OR)OR.stop();
  kick();render();moveInd();
}

function inicioKpis(){
  const f=n=>nf.format(n), ok=IDX.dioc.filter(d=>d.n>0), hor=ok.reduce((a,d)=>a+(d.n||0),0), osm=(IDX.osm&&IDX.osm.n)||0;
  const set=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
  set('k-hor',f(hor)); if(hor+osm)set('k-igl',f(Math.floor((hor+osm)/100)*100)+'+');
}

window.toast=toast; window.esc=esc; window.moveInd=moveInd; // para retiros.js
addEventListener('hashchange',()=>{ // transición suave entre secciones, donde el navegador la admite
  if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(route_);else route_();
});
function moveInd(){document.querySelectorAll('.tabs').forEach(t=>{const a=t.querySelector('a.on'),i=t.querySelector('.pill-ind');if(!a||!i||!a.offsetWidth)return;i.style.width=a.offsetWidth+'px';i.style.transform=`translateX(${a.offsetLeft}px)`})}
addEventListener('resize',moveInd);
if(document.fonts)document.fonts.ready.then(moveInd);
addEventListener('scroll',()=>$('#topnav').classList.toggle('scrolled',scrollY>8),{passive:true});

// tema
const root=document.documentElement; const th=LS.get('theme'); if(th)root.dataset.theme=th;
$('#theme').addEventListener('click',()=>{const dark=root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;root.dataset.theme=dark?'light':'dark';LS.set('theme',root.dataset.theme)});
// fondo topográfico
(function(){let d='';for(let k=0;k<14;k++){const y=80+k*64;d+=`<path d="M-20 ${y} C 300 ${y-40-k*3} 520 ${y+50} 820 ${y} S 1300 ${y-60} 1620 ${y+10}"/>`}const bt=$('#bgTopo');if(bt)bt.innerHTML=d})();

// ---------- aviso de cookies ----------
const ck=$('#cookies');
function showCookies(cfg){const c=CONSENT();ck.hidden=false;ck.classList.toggle('cfg',!!cfg);$('#ckPref').checked=c?!!c.pref:false}
function closeCookies(){ck.hidden=true}
$('#ckOk').addEventListener('click',()=>{setConsent(true);LS.set('fav',[...FAV]);closeCookies()});
$('#ckNo').addEventListener('click',()=>{setConsent(false);closeCookies()});
$('#ckCfg').addEventListener('click',()=>showCookies(true));
$('#ckSave').addEventListener('click',()=>{const p=$('#ckPref').checked;setConsent(p);if(p)LS.set('fav',[...FAV]);closeCookies()});
document.addEventListener('click',e=>{if(e.target.closest('[data-cookies]')){e.preventDefault();showCookies(true)}});
if(!CONSENT())showCookies(false);

route_();
ensureNear(DEFLOC.lat,DEFLOC.lon,60).then(ch=>{if(ch)render()});
setInterval(()=>{render()},30000);
// ---------- portada viva: las próximas misas a tu alrededor, con cuenta atrás ----------
(function(){
  const box=document.getElementById('lx-lbody'), clock=document.getElementById('lx-clock'); if(!box)return;
  const hm=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'});
  const tick=()=>{clock.textContent=hm.format(new Date())}; tick(); setInterval(tick,15000);
  let LIST=[], T=0;
  const andando=k=>Math.max(1,Math.round(k*1.3/4.8*60));
  const falta=s=>{if(s<=0)return 'empezando';const m=Math.floor(s/60),x=s%60;if(m>=60){const h=Math.floor(m/60);return 'en '+h+' h '+(m%60?m%60+' min':'')}return 'en '+(m?m+' min ':'')+String(x).padStart(2,'0')+' s'};
  function pinta(){
    const n=nowMad(), sec=n.min*60+new Date().getSeconds();
    box.querySelectorAll('[data-abs]').forEach(e=>{const s=e.dataset.abs*60-sec;e.textContent=falta(s);e.closest('.lx-m').classList.toggle('soon',s>0&&s<=1800)});
  }
  function muestra(lat,lon,label){
    box.innerHTML='<p class="lx-ldim">Buscando misas cerca de ti…</p>';
    const espera=()=>new Promise(r=>{const t=()=>LOADING?setTimeout(t,250):r();t()}); // por si otra carga sigue en marcha
    ensureNear(lat,lon,20).then(espera).then(()=>{
      const n=nowMad(), out=[];
      for(const c of C){
        if(c.res)continue;
        const d=distKm(lat,lon,c.lat,c.lon); if(d>8)continue;
        const u=upcoming(c,n,1,4), w=d<2.2?andando(d):eta(d);
        const m=u.find(x=>x.abs-n.min>=w-3); if(m)out.push({c,d,m,w,pie:d<2.2});
      }
      out.sort((a,b)=>a.m.abs-b.m.abs||a.d-b.d);
      LIST=out.slice(0,3);
      if(!LIST.length){box.innerHTML='<p class="lx-ldim">No encuentro misas en las próximas horas a menos de 8 km. <a href="#cerca">Busca más lejos</a>.</p>';return}
      box.innerHTML=LIST.map(({c,d,m,w,pie})=>`<a class="lx-m" href="#cerca" data-id="${esc(c.id)}"><span class="lx-mt">${m.k?'<small style="font-size:15px;letter-spacing:0;display:block;color:var(--muted)">mañana</small>':''}${m.t}</span><span class="lx-mn">${esc(c.nombre)}</span><span class="lx-md"><b data-abs="${m.abs}"></b> · ${fmtKm(d)} · ${w} min ${pie?'andando':'en coche'}</span></a>`).join('')+`<div class="lx-lfoot"><span class="lx-ldim" style="margin:0">${esc(label||'Cerca de ti')}</span><a href="#cerca">Ver todas →</a></div>`;
      pinta(); clearInterval(T); T=setInterval(pinta,1000);
    });
  }
  function pide(){
    if(!navigator.geolocation){box.innerHTML='<p class="lx-ldim">Tu navegador no da la ubicación. <a href="#cerca">Busca tu pueblo</a>.</p>';return}
    box.innerHTML='<p class="lx-ldim">Pidiendo tu ubicación…</p>';
    navigator.geolocation.getCurrentPosition(p=>{
      const la=p.coords.latitude, lo=p.coords.longitude; NEAR={lat:la,lon:lo};
      const {p:pl,d}=nearestPlace(la,lo); muestra(la,lo,d<12&&pl?'Cerca de '+pl.n:'Cerca de ti');
    },()=>{box.innerHTML='<p class="lx-ldim">No he podido leer tu ubicación. <a href="#cerca">Escribe tu pueblo o tu barrio</a>.</p>'},{timeout:9000,maximumAge:120000});
  }
  document.getElementById('lx-gps').addEventListener('click',pide);
  // si ya diste permiso otra vez, se muestran solas
  try{navigator.permissions&&navigator.permissions.query({name:'geolocation'}).then(r=>{if(r.state==='granted')pide()}).catch(()=>{})}catch(e){}
})();
})();

