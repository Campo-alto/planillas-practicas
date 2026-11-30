/* ============================= JORNADAS CONFIGURABLES (Mañana, Tarde, Noche…) =============================
   1) Para todos: reemplaza las listas fijas de jornadas por las que el administrador definió (si falla, quedan las de siempre).
   2) Para el administrador: Panel → Configurar la práctica → Jornadas (agregar, renombrar, desactivar, quitar).
   Requiere jornadas-configurables-etapa89.sql. Todo se valida en el servidor (permiso «Modalidades»). */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // cambia el contenido de una lista fija sin perder la referencia que usan las pantallas
  function aplicar(lista){
    if(!Array.isArray(lista) || !lista.length) return;
    const poner = a=>{ if(Array.isArray(a)) a.splice(0, a.length, ...lista); };
    try{ if(typeof JORNADAS !== 'undefined') poner(JORNADAS); }catch(_){}
    try{ if(typeof SP_JORNADAS !== 'undefined') poner(SP_JORNADAS); }catch(_){}
    try{ if(typeof RT_JORN !== 'undefined') poner(RT_JORN); }catch(_){}
  }
  async function refrescar(){
    try{ if(typeof sb === 'undefined' || !sb) return; const r = await sb.rpc('jornadas_activas'); if(!r.error) aplicar(r.data); }catch(_){}
  }
  window.jornadasRefrescar = refrescar;
  refrescar();

  /* ---------- Pantalla del administrador ---------- */
  let LISTA = [];
  const cerrar = ()=>{ const m = document.getElementById('jorModal'); if(m) m.remove(); };
  const msg = (t, ok)=>{ const m = document.getElementById('jorMsg'); if(m) m.innerHTML = '<span style="color:' + (ok ? '#2E7D4F' : 'var(--danger)') + '">' + E(t) + '</span>'; };
  window.abrirJornadas = async function(){
    let r; try{ r = await sb.rpc('admin_jornadas'); }catch(e){ toast(e.message, true); return; }
    if(r.error){ toast(r.error.message + (/does not exist|Could not find/i.test(r.error.message) ? ' (¿ejecutaste jornadas-configurables-etapa89.sql?)' : ''), true); return; }
    LISTA = r.data || [];
    let m = document.getElementById('jorModal');
    if(!m){ m = document.createElement('div'); m.id = 'jorModal'; m.className = 'cor-modal'; m.innerHTML = '<div class="cor-caja" id="jorCaja" role="dialog" aria-modal="true" style="max-width:760px;max-height:90vh;overflow:auto;"></div>'; m.addEventListener('click', ev=>{ if(ev.target === m) cerrar(); }); document.body.appendChild(m); }
    pintar();
  };
  function pintar(){
    const c = document.getElementById('jorCaja'); if(!c) return;
    c.innerHTML = '<h3 style="margin:0 0 4px;">Jornadas de los estudiantes</h3>' +
      '<p class="helptext" style="margin:0 0 10px;text-align:justify;">Estas son las jornadas que se ofrecen al pedir un cupo (formularios de estudiantes, cupos de empresas y fichas). <b>Renombrar</b> cambia el nombre también en lo ya registrado. <b>Desactivar</b> la deja de ofrecer pero no pierde nada. <b>Quitar</b> solo se puede si nada la usa.</p>' +
      '<div class="cupos-wrap"><table class="cupos-table" style="min-width:620px"><thead><tr><th>Jornada</th><th class="cp-c">Orden</th><th class="cp-c">En uso</th><th>Estado</th><th></th></tr></thead><tbody>' +
      LISTA.map((j, i)=>'<tr><td><input class="cp-in" id="jor-n-' + i + '" maxlength="20" value="' + E(j.nombre) + '"></td>' +
        '<td class="cp-c"><input class="cp-in" type="number" id="jor-o-' + i + '" min="1" max="99" style="width:64px" value="' + j.orden + '"></td>' +
        '<td class="cp-c">' + j.usos + '</td><td>' + (j.activa ? '<span class="chip ok">Activa</span>' : '<span class="chip">Desactivada</span>') + '</td>' +
        '<td><div class="ca-acc-col"><button class="primary cp-del" onclick="jorGuardar(' + i + ')">Guardar</button>' +
        '<button class="ghost cp-del" onclick="jorActiva(' + i + ')">' + (j.activa ? 'Desactivar' : 'Activar') + '</button>' +
        '<button class="ghost cp-del" style="color:var(--danger)" onclick="jorQuitar(' + i + ')">Quitar</button></div></td></tr>').join('') +
      '</tbody></table></div>' +
      '<div class="subhead" style="margin-top:14px;">Agregar una jornada</div><div class="field-row"><div class="field"><label>Nombre (máx. 20 letras)</label><input id="jor-nueva" maxlength="20" placeholder="Ej.: Fin de semana"></div>' +
      '<div class="field" style="align-self:flex-end;"><button class="primary" onclick="jorAgregar()">Agregar</button></div></div>' +
      '<div id="jorMsg" style="min-height:18px;margin:6px 0;"></div><div class="actions-row"><button class="ghost" onclick="document.getElementById(\'jorModal\').remove()">Cerrar</button></div>';
  }
  async function llamar(fn, args, ok){
    const { error } = await sb.rpc(fn, args);
    if(error){ msg(error.message); return; }
    await refrescar(); toast(ok); await window.abrirJornadas();
  }
  window.jorAgregar = ()=>{ const n = (document.getElementById('jor-nueva').value || '').trim(); if(n.length < 2){ msg('Escribe el nombre de la jornada.'); return; } llamar('admin_jornada_guardar', { p_actual: null, p_nombre: n, p_activa: true, p_orden: null }, 'Jornada agregada'); };
  window.jorGuardar = i=>{
    const j = LISTA[i], n = (document.getElementById('jor-n-' + i).value || '').trim(), o = parseInt(document.getElementById('jor-o-' + i).value, 10) || j.orden;
    if(n !== j.nombre && j.usos > 0 && !confirm('«' + j.nombre + '» se usa en ' + j.usos + ' registro(s). Al renombrarla a «' + n + '» el cambio se aplica a todos. ¿Continuar?')) return;
    llamar('admin_jornada_guardar', { p_actual: j.nombre, p_nombre: n, p_activa: j.activa, p_orden: o }, 'Jornada guardada');
  };
  window.jorActiva = i=>{ const j = LISTA[i]; llamar('admin_jornada_guardar', { p_actual: j.nombre, p_nombre: j.nombre, p_activa: !j.activa, p_orden: null }, j.activa ? 'Jornada desactivada' : 'Jornada activada'); };
  window.jorQuitar = i=>{ const j = LISTA[i]; if(!confirm('¿Quitar la jornada «' + j.nombre + '»?\n\nSolo se puede si ningún registro la usa.')) return; llamar('admin_jornada_eliminar', { p_nombre: j.nombre }, 'Jornada quitada'); };
})();
