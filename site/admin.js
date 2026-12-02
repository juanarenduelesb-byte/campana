// Registro de cambios de horario aportados por usuarios (solo administración).
(function(){
  const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const DN=['L','M','X','J','V'];
  let TOK='', DATA=[];
  try{TOK=sessionStorage.getItem('hhm.admin')||''}catch(e){}
  const api=(m,b)=>fetch('/api/admin',{method:m,headers:{authorization:'Bearer '+TOK,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});
  const fecha=s=>new Date(s).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'});
  function horas(h){
    const t=s=>[...s.lab.map((l,i)=>l.length?DN[i]+' '+l.join(' '):''),s.visp.length?'S '+s.visp.join(' '):'',s.fest.length?'D '+s.fest.join(' '):''].filter(Boolean).join(' · ')||'—';
    const i=t(h.inv), v=t(h.ver); return i===v?esc(i):'Invierno: '+esc(i)+'<br>Verano: '+esc(v);
  }
  function pinta(){
    const q=$('#q').value.toLowerCase(), e=$('#est').value;
    const L=DATA.filter(r=>(!e||r.estado===e)&&(!q||[r.nombre_iglesia,r.autor,r.email,r.iglesia,r.motivo,r._t||''].join(' ').toLowerCase().includes(q)));
    $('#msg').textContent=L.length+' cambios y alabanzas'+(L.length!==DATA.length?' de '+DATA.length:'');
    const DIA=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'], FR={semanal:'Todas las semanas','1':'1.º del mes','2':'2.º del mes','3':'3.º del mes','4':'4.º del mes',ultimo:'Último del mes',varia:'Variable'};
    $('#lista').innerHTML=L.map(r=>{if(r._t==='alabanza')return `<article class="c ${r.estado}"><h2><span>Alabanza · ${esc(r.nombre_iglesia)}</span><span class="tag ${r.estado}">${r.estado}</span></h2>
      <dl><dt>Fecha</dt><dd>${fecha(r.creado)}</dd><dt>Qué</dt><dd>${r.estado==='baja'?'Aviso de que ya no se celebra':r.sustituye?'Corrección de la entrada '+r.sustituye:'Entrada nueva'}: ${esc(r.tipo)}, ${DIA[r.dia]} ${esc(FR[r.frec]||r.frec)} a las ${esc(r.hora)}</dd>
      <dt>Autor</dt><dd>${esc(r.autor)} · ${esc(r.rol)} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd><dt>Motivo</dt><dd>${esc(r.motivo)}</dd>${r.nota?`<dt>Nota</dt><dd>${esc(r.nota)}</dd>`:''}
      <dt>Huella IP</dt><dd>${esc(r.ip)}</dd>${r.nota_admin?`<dt>Registro</dt><dd>${esc(r.nota_admin)}</dd>`:''}</dl>
      ${r.estado==='activo'||r.estado==='revertido'||r.estado==='retirado'?`<button type="button" class="${r.estado==='activo'?'sec':''}" data-id="${r.id}" data-tabla="alabanza" data-a="${r.estado==='activo'?'revertido':'activo'}">${r.estado==='activo'?'Retirar':'Volver a activar'}</button>`:''}</article>`;
      const h=JSON.parse(r.h);return `<article class="c ${r.estado}"><h2><span>${esc(r.nombre_iglesia)}</span><span class="tag ${r.estado}">${r.estado}</span></h2>
      <dl><dt>Fecha</dt><dd>${fecha(r.creado)}</dd><dt>Tipo</dt><dd>${r.tipo==='correccion'?'Corrección de un horario existente':'Horario nuevo'}</dd>
      <dt>Autor</dt><dd>${esc(r.autor)} · ${esc(r.rol)} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd>
      <dt>Motivo</dt><dd>${esc(r.motivo)}</dd><dt>Horario</dt><dd>${horas(h)}</dd>${r.obs?`<dt>Observaciones</dt><dd>${esc(r.obs)}</dd>`:''}
      <dt>Huella IP</dt><dd>${esc(r.ip)}</dd><dt>Id iglesia</dt><dd>${esc(r.iglesia)}</dd>${r.nota_admin?`<dt>Nota</dt><dd>${esc(r.nota_admin)}</dd>`:''}</dl>
      <button type="button" class="${r.estado==='activo'?'sec':''}" data-id="${r.id}" data-a="${r.estado==='activo'?'revertido':'activo'}">${r.estado==='activo'?'Revertir':'Volver a activar'}</button></article>`}).join('');
  }
  let carga=async function(){
    $('#msg').textContent='Cargando…';
    const r=await api('GET');
    if(r.status===401){$('#msg').innerHTML='<span class="err">Clave incorrecta.</span>';$('#login').hidden=false;$('#filtros').hidden=true;return}
    DATA=await r.json(); $('#login').hidden=true; $('#filtros').hidden=false; pinta();
  };
  $('#login').onsubmit=e=>{e.preventDefault();TOK=$('#tok').value.trim();try{sessionStorage.setItem('hhm.admin',TOK)}catch(x){}carga()};
  $('#q').oninput=pinta; $('#est').onchange=pinta; $('#recargar').onclick=carga;
  $('#lista').onclick=async e=>{
    const b=e.target.closest('[data-id]'); if(!b)return;
    const nota=b.dataset.a==='revertido'?prompt('Motivo de la reversión (queda en el registro):',''):'';
    if(nota===null)return;
    b.disabled=true; const r=await api('POST',{id:+b.dataset.id,estado:b.dataset.a,nota,tabla:b.dataset.tabla}); if(r.ok)carga(); else{b.disabled=false;alert('No se ha podido guardar.')}
  };
  // ---------- cuentas de retiros ----------
  let U=[], REP=[];
  const ROL={asistente:'Asistente',organizador:'Organizador',cura:'Sacerdote',espacio:'Espacio'};
  const L=s=>String(s||'').split(',').filter(Boolean);
  const apiU=(m,p,b)=>fetch('/api/r/admin/'+p,{method:m,headers:{authorization:'Bearer '+TOK,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});
  function pintaU(){
    const q=$('#uq').value.toLowerCase(), r=$('#urol').value;
    const F=U.filter(u=>(!q||(u.nombre+' '+u.email).toLowerCase().includes(q))&&(!r||(r==='pend'?L(u.solicita).length:L(u.roles).includes(r)||(r==='asistente'&&!L(u.roles).length))));
    const pend=U.filter(u=>L(u.solicita).length&&!u.bloqueado).length;
    $('#umsg').textContent=F.length+' cuentas'+(pend?' · '+pend+' con perfiles pendientes de verificar':'');
    $('#ulista').innerHTML=F.map(u=>`<article class="c${u.bloqueado?' revertido':''}"><h2><span>${esc(u.nombre)}</span><span class="tag">${['Asistente'].concat(L(u.roles).map(x=>ROL[x])).join(' · ')}${L(u.solicita).length?' · PIDE: '+L(u.solicita).map(x=>ROL[x]).join(', '):''}${u.bloqueado?' · bloqueada':''}</span></h2>
      <dl><dt>Email</dt><dd><a href="mailto:${esc(u.email)}">${esc(u.email)}</a></dd><dt>Alta</dt><dd>${fecha(u.creado)}</dd><dt>Nacimiento</dt><dd>${esc(u.nacimiento)}</dd>${u.ciudad?`<dt>Ciudad</dt><dd>${esc(u.ciudad)}</dd>`:''}${u.diocesis?`<dt>Diócesis</dt><dd>${esc(u.diocesis)}</dd>`:''}${u.bio?`<dt>Presentación</dt><dd>${esc(u.bio)}</dd>`:''}</dl>
      <div class="acts">${L(u.solicita).map(p=>`<button type="button" data-u="${u.id}" data-k="aprobar" data-v="${p}">Verificar ${ROL[p].toLowerCase()}</button><button type="button" class="sec" data-u="${u.id}" data-k="quitar" data-v="${p}">Rechazar ${ROL[p].toLowerCase()}</button>`).join('')}
      ${L(u.roles).filter(p=>p==='cura'||p==='espacio').map(p=>`<button type="button" class="sec" data-u="${u.id}" data-k="quitar" data-v="${p}">Quitar ${ROL[p].toLowerCase()}</button>`).join('')}
      <button type="button" class="sec" data-u="${u.id}" data-k="bloqueado" data-v="${u.bloqueado?0:1}">${u.bloqueado?'Desbloquear':'Bloquear'}</button>
      <button type="button" class="sec" data-u="${u.id}" data-k="resetPass" data-v="1">Nueva contraseña</button></div><div id="np-${u.id}"></div></article>`).join('');
  }
  async function cargaU(){
    const r=await apiU('GET','usuarios'); if(r.status===401){$('#msg').innerHTML='<span class="err">Clave incorrecta.</span>';return}
    U=await r.json(); pintaU();
    const r2=await apiU('GET','reportes'); REP=r2.ok?await r2.json():[]; pintaR();
  }
  function pintaR(){
    const ab=REP.filter(x=>x.estado==='abierto').length;
    $('#rtab').textContent='Denuncias'+(ab?' ('+ab+')':'');
    $('#rlista').innerHTML=REP.length?REP.map(x=>`<article class="c${x.estado==='cerrado'?' revertido':''}"><h2><span>${esc(x.autor_nombre)} denuncia a ${esc(x.sobre_nombre)}</span><span class="tag">${x.estado}</span></h2>
      <dl><dt>Fecha</dt><dd>${fecha(x.creado)}</dd><dt>Motivo</dt><dd>${esc(x.motivo)}</dd><dt>Denunciante</dt><dd>${esc(x.autor_email)}</dd><dt>Denunciado</dt><dd>${esc(x.sobre_email)}</dd></dl>
      <div class="acts"><button type="button" class="sec" data-ver="${x.autor}-${x.sobre}">Ver conversación</button><button type="button" ${x.estado==='abierto'?'':'class="sec"'} data-rep="${x.id}" data-e="${x.estado==='abierto'?'cerrado':'abierto'}">${x.estado==='abierto'?'Marcar como resuelta':'Reabrir'}</button></div><div id="cv-${x.id}"></div></article>`).join(''):'<p>No hay denuncias.</p>';
  }
  $('#uq').oninput=pintaU; $('#urol').onchange=pintaU;
  $('#ulista').onclick=async e=>{
    const b=e.target.closest('[data-u]'); if(!b)return;
    const k=b.dataset.k, v=b.dataset.v;
    if(k==='bloqueado'&&v==='1'&&!confirm('¿Bloquear esta cuenta? Se cerrará su sesión y desaparecerá de los listados.'))return;
    if(k==='resetPass'&&!confirm('¿Generar una contraseña nueva? Tendrás que dársela tú a esta persona.'))return;
    if(k==='quitar'&&!confirm('¿Quitar o rechazar este perfil?'))return;
    b.disabled=true; const body=k==='aprobar'||k==='quitar'?{[k]:v}:{[k]:v==='1'};
    const r=await apiU('POST','usuarios/'+b.dataset.u,body); const d=await r.json().catch(()=>({}));
    if(d.nueva){await cargaU();$('#np-'+b.dataset.u).innerHTML='<p>Nueva contraseña (cópiala ahora, no se vuelve a mostrar):</p><p class="nueva">'+esc(d.nueva)+'</p>';return}
    cargaU();
  };
  $('#rlista').onclick=async e=>{
    const v=e.target.closest('[data-ver]'); if(v){const [a,b]=v.dataset.ver.split('-');const r=await apiU('GET','conversacion/'+a+'/'+b);const m=await r.json();v.closest('article').querySelector('[id^=cv-]').innerHTML=m.length?'<dl>'+m.map(x=>`<dt>${fecha(x.creado)}</dt><dd><b>${x.autor==a?'Denunciante':'Denunciado'}:</b> ${esc(x.texto)}</dd>`).join('')+'</dl>':'<p>No hay mensajes entre ellos.</p>';return}
    const b=e.target.closest('[data-rep]'); if(!b)return; await apiU('POST','reportes/'+b.dataset.rep,{estado:b.dataset.e}); cargaU();
  };
  $('#demoBorrar').onclick=async()=>{if(!confirm('¿Borrar todos los contenidos de ejemplo de Retiros?'))return;const r=await apiU('POST','demo',{borrar:true});const d=await r.json();$('#demoMsg').textContent=d.ok?'Borrados ('+d.borrados+' cuentas de ejemplo).':'Error';};
  // ---------- comentarios del pie de la web ----------
  let CM=[];
  async function cargaC(){const r=await fetch('/api/admin?t=comentarios',{headers:{authorization:'Bearer '+TOK}});if(!r.ok)return;CM=await r.json();pintaC()}
  function pintaC(){
    const nl=CM.filter(c=>!c.leido).length; $('#ctab').textContent='Comentarios'+(nl?' ('+nl+')':'');
    $('#cmsg').textContent=CM.length?CM.length+' comentarios, '+nl+' sin leer':'Aún no hay comentarios.';
    $('#clista').innerHTML=CM.map(c=>`<article class="c ${c.leido?'revertido':'activo'}"><h2><span>${esc(c.tipo)}</span><span class="tag ${c.leido?'revertido':'activo'}">${c.leido?'leído':'nuevo'}</span></h2>
      <p style="white-space:pre-wrap;margin:0 0 10px">${esc(c.mensaje)}</p>
      <dl><dt>Fecha</dt><dd>${fecha(c.creado)}</dd><dt>De</dt><dd>${esc(c.nombre||'Sin nombre')}${c.email?` · <a href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Re: tu comentario en Hoy hay misa')}">${esc(c.email)}</a>`:' · sin email'}</dd>${c.pagina?`<dt>Página</dt><dd>${esc(c.pagina)}</dd>`:''}<dt>Por correo</dt><dd>${c.enviado?'Sí':'No'}</dd></dl>
      <button type="button" class="${c.leido?'':'sec'}" data-cm="${c.id}" data-l="${c.leido?0:1}">${c.leido?'Marcar como nuevo':'Marcar como leído'}</button></article>`).join('');
  }
  $('#clista').onclick=async e=>{const b=e.target.closest('[data-cm]');if(!b)return;b.disabled=true;await api('POST',{tabla:'comentarios',id:+b.dataset.cm,leido:b.dataset.l==='1'});cargaC()};
  function tab(t){document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#t-cuentas').hidden=t!=='cuentas';$('#t-cambios').hidden=t!=='cambios';$('#t-reportes').hidden=t!=='reportes';$('#t-comentarios').hidden=t!=='comentarios'}
  $('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)tab(b.dataset.tab)};
  const carga0=carga;
  carga=async function(){await carga0(); if(!$('#login').hidden)return; $('#tabs').hidden=false; tab(new URLSearchParams(location.search).get('t')||'cuentas'); cargaU(); cargaC()};
  if(TOK)carga();
})();
