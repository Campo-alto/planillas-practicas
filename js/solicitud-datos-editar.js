/* Botón «✏ Editar datos» en el detalle de la solicitud de práctica (administrador): corrige los datos del lugar (RLP) o de la experiencia (RAP).
   Va en js/ DESPUÉS de solicitudes-practica.js. Requiere editar-datos-solicitud-etapa104.sql.
   SEGURIDAD: la base de datos valida permiso, llaves, largos y correo; solo cambia datos del lugar/experiencia y deja auditoría. */
(function(){
  if(typeof spaPintarDetalle !== 'function') return;
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LUGAR = [['lugar_nombre','Nombre de la empresa o lugar'],['lugar_direccion','Dirección'],['lugar_ciudad','Ciudad'],['lugar_contacto','Persona de contacto'],['lugar_telefono','Teléfono del contacto'],['lugar_correo','Correo del contacto']];
  const EXP = [['exp_entidad','Empresa o entidad'],['exp_cargo','Cargo'],['exp_tiempo','Tiempo de experiencia'],['exp_contacto','Jefe o contacto'],['exp_telefono','Teléfono del contacto'],['exp_correo','Correo del contacto']];
  /* Mismo criterio que usa la base de datos (_mod_tipo): RLP = lugar de práctica / validación; RAP = aprendizajes previos / homologación / experiencia. */
  function campos(s){
    const d = s.datos || {}, m = s.modalidad || '';
    if(/contrato.*aprendizaje/i.test(m)) return null;
    if(/\(rlp\)|\brlp\b|lugar de pr|validaci/i.test(m) || Object.keys(d).some(k=>/^lugar_/.test(k))) return LUGAR;
    if(/\(rap\)|\brap\b|aprendizajes previos|homologaci|experiencia/i.test(m) || Object.keys(d).some(k=>/^exp_/.test(k))) return EXP;
    return null;
  }
  const _p = spaPintarDetalle;
  spaPintarDetalle = function(){
    const r = _p.apply(this, arguments);
    try{
      const s = spaDet && spaDet.solicitud, el = document.getElementById('screen-admin-solprac-det');
      if(!s || !el || s.estado === 'rechazada' || !campos(s) || el.querySelector('#spaEditDatos')) return r;
      const barra = [...el.querySelectorAll('.section-bar')].find(b=>/Datos del estudiante/i.test(b.textContent)) || el.querySelector('.section-bar') || el.querySelector('.helptext');
      const b = document.createElement('div'); b.style.margin = '8px 0';
      const d = s.datos || {}, vacio = !campos(s).some(c=>String(d[c[0]] || '').trim());
      b.innerHTML = '<button class="ghost" id="spaEditDatos" type="button" onclick="spaEditarDatos()">✏ ' + (vacio ? 'Registrar' : 'Editar') + ' datos de la empresa</button>' +
        (vacio ? ' <span class="helptext">Esta solicitud no tiene empresa registrada; puedes escribirla aquí.</span>' : '');
      if(barra) barra.parentNode.insertBefore(b, barra.nextSibling); else el.insertBefore(b, el.firstChild);
    }catch(err){ console.error(err); }
    return r;
  };
  window.spaEditarDatos = function(){
    const s = spaDet.solicitud, cs = campos(s), d = s.datos || {};
    const prev = document.getElementById('spaEdModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'spaEdModal'; m.className = 'cor-modal';
    m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;"><h3 style="margin:0 0 4px;">Editar datos de la empresa</h3>' +
      '<p class="helptext" style="margin:0 0 8px;">Corrige lo que escribió el estudiante. Queda registrado en la auditoría con tu nombre. No cambia el estado de la solicitud.</p><div class="field-row">' +
      cs.map(c=>'<div class="field"><label>' + E(c[1]) + '</label><input id="spaEd-' + c[0] + '" maxlength="150" value="' + E(d[c[0]] || '') + '"' + (/correo/.test(c[0]) ? ' type="email"' : '') + '></div>').join('') +
      '</div><div id="spaEdMsg" style="font-size:13px;margin-top:6px;"></div><div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" type="button" onclick="document.getElementById(\'spaEdModal\').remove()">Cancelar</button><button class="primary" id="spaEdOk" type="button" onclick="spaGuardarDatos()">Guardar cambios</button></div></div>';
    document.body.appendChild(m);
  };
  window.spaGuardarDatos = async function(){
    const s = spaDet.solicitud, cs = campos(s), p = {}, msg = document.getElementById('spaEdMsg'), ok = document.getElementById('spaEdOk');
    cs.forEach(c=>{ p[c[0]] = (document.getElementById('spaEd-' + c[0]).value || '').trim(); });
    ok.disabled = true; msg.innerHTML = '<span style="color:var(--muted)">Guardando…</span>';
    const { error } = await sb.rpc('admin_sol_pr_datos_editar', { p_id: s.id, p_datos: p });
    if(error){ ok.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + E(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste editar-datos-solicitud-etapa104.sql?)' : '') + '</span>'; return; }
    document.getElementById('spaEdModal').remove();
    if(typeof toast === 'function') toast('Datos actualizados');
    if(typeof spaDetalle === 'function') spaDetalle(s.id);
  };
})();
