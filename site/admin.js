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
    const L=DATA.filter(r=>(!e||r.estado===e)&&(!q||[r.nombre_iglesia,r.autor,r.email,r.iglesia,r.motivo].join(' ').toLowerCase().includes(q)));
    $('#msg').textContent=L.length+' cambios'+(L.length!==DATA.length?' de '+DATA.length:'');
    $('#lista').innerHTML=L.map(r=>{const h=JSON.parse(r.h);return `<article class="c ${r.estado}"><h2><span>${esc(r.nombre_iglesia)}</span><span class="tag ${r.estado}">${r.estado}</span></h2>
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
    b.disabled=true; const r=await api('POST',{id:+b.dataset.id,estado:b.dataset.a,nota}); if(r.ok)carga(); else{b.disabled=false;alert('No se ha podido guardar.')}
  };
  // ---------- cuentas de retiros ----------
  let U=[];
  const ROL={asistente:'Asistente',organizador:'Organizador',cura:'Sacerdote',espacio:'Espacio'};
  const apiU=(m,p,b)=>fetch('/api/r/admin/'+p,{method:m,headers:{authorization:'Bearer '+TOK,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});
  function pintaU(){
    const q=$('#uq').value.toLowerCase(), r=$('#urol').value;
    const L=U.filter(u=>(!q||(u.nombre+' '+u.email).toLowerCase().includes(q))&&(!r||(r==='pend'?(!u.verificado&&(u.rol==='cura'||u.rol==='espacio')):u.rol===r)));
    const pend=U.filter(u=>!u.verificado&&(u.rol==='cura'||u.rol==='espacio')&&!u.bloqueado).length;
    $('#umsg').textContent=L.length+' cuentas'+(pend?' · '+pend+' pendientes de verificar':'');
    $('#ulista').innerHTML=L.map(u=>`<article class="c${u.bloqueado?' revertido':''}"><h2><span>${esc(u.nombre)}</span><span class="tag">${ROL[u.rol]||u.rol}${(u.rol==='cura'||u.rol==='espacio')?(u.verificado?' · verificado':' · PENDIENTE'):''}${u.bloqueado?' · bloqueada':''}</span></h2>
      <dl><dt>Email</dt><dd><a href="mailto:${esc(u.email)}">${esc(u.email)}</a></dd><dt>Alta</dt><dd>${fecha(u.creado)}</dd><dt>Nacimiento</dt><dd>${esc(u.nacimiento)}</dd>${u.ciudad?`<dt>Ciudad</dt><dd>${esc(u.ciudad)}</dd>`:''}${u.diocesis?`<dt>Diócesis</dt><dd>${esc(u.diocesis)}</dd>`:''}${u.bio?`<dt>Presentación</dt><dd>${esc(u.bio)}</dd>`:''}</dl>
      <div class="acts">${(u.rol==='cura'||u.rol==='espacio')?`<button type="button" ${u.verificado?'class="sec"':''} data-u="${u.id}" data-k="verificado" data-v="${u.verificado?0:1}">${u.verificado?'Quitar verificación':'Verificar'}</button>`:''}
      <button type="button" class="sec" data-u="${u.id}" data-k="bloqueado" data-v="${u.bloqueado?0:1}">${u.bloqueado?'Desbloquear':'Bloquear'}</button>
      <button type="button" class="sec" data-u="${u.id}" data-k="resetPass" data-v="1">Nueva contraseña</button></div><div id="np-${u.id}"></div></article>`).join('');
  }
  async function cargaU(){
    const r=await apiU('GET','usuarios'); if(r.status===401){$('#msg').innerHTML='<span class="err">Clave incorrecta.</span>';return}
    U=await r.json(); pintaU();
  }
  $('#uq').oninput=pintaU; $('#urol').onchange=pintaU;
  $('#ulista').onclick=async e=>{
    const b=e.target.closest('[data-u]'); if(!b)return;
    const k=b.dataset.k, v=b.dataset.v==='1';
    if(k==='bloqueado'&&v&&!confirm('¿Bloquear esta cuenta? Se cerrará su sesión y desaparecerá de los listados.'))return;
    if(k==='resetPass'&&!confirm('¿Generar una contraseña nueva? Tendrás que dársela tú a esta persona.'))return;
    b.disabled=true; const r=await apiU('POST','usuarios/'+b.dataset.u,{[k]:v}); const d=await r.json().catch(()=>({}));
    if(d.nueva){await cargaU();$('#np-'+b.dataset.u).innerHTML='<p>Nueva contraseña (cópiala ahora, no se vuelve a mostrar):</p><p class="nueva">'+esc(d.nueva)+'</p>';return}
    cargaU();
  };
  function tab(t){document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#t-cuentas').hidden=t!=='cuentas';$('#t-cambios').hidden=t!=='cambios'}
  $('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)tab(b.dataset.tab)};
  const carga0=carga;
  carga=async function(){await carga0(); if(!$('#login').hidden)return; $('#tabs').hidden=false; tab(new URLSearchParams(location.search).get('t')||'cuentas'); cargaU()};
  if(TOK)carga();
})();
