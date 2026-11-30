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
  async function carga(){
    $('#msg').textContent='Cargando…';
    const r=await api('GET');
    if(r.status===401){$('#msg').innerHTML='<span class="err">Clave incorrecta.</span>';$('#login').hidden=false;$('#filtros').hidden=true;return}
    DATA=await r.json(); $('#login').hidden=true; $('#filtros').hidden=false; pinta();
  }
  $('#login').onsubmit=e=>{e.preventDefault();TOK=$('#tok').value.trim();try{sessionStorage.setItem('hhm.admin',TOK)}catch(x){}carga()};
  $('#q').oninput=pinta; $('#est').onchange=pinta; $('#recargar').onclick=carga;
  $('#lista').onclick=async e=>{
    const b=e.target.closest('[data-id]'); if(!b)return;
    const nota=b.dataset.a==='revertido'?prompt('Motivo de la reversión (queda en el registro):',''):'';
    if(nota===null)return;
    b.disabled=true; const r=await api('POST',{id:+b.dataset.id,estado:b.dataset.a,nota}); if(r.ok)carga(); else{b.disabled=false;alert('No se ha podido guardar.')}
  };
  if(TOK)carga();
})();
