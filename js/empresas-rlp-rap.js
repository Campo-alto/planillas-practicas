/* Botón «✏ Editar» por fila en «Empresas de RLP y RAP» (administrador). Va en js/ DESPUÉS de empresas-rlp-rap.js.
   Requiere editar-empresa-rlp-rap-etapa105.sql. SEGURIDAD: la base valida permiso, largos y correo, y deja auditoría. */
(function(){
  if(typeof erConsultar !== 'function') return;
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CAMPOS = [['nombre','Nombre de la empresa'],['nit','NIT'],['contacto','Persona de contacto'],['correo','Correo'],['telefono','Teléfono'],['direccion','Dirección'],['ciudad','Ciudad']];
  const _c = erConsultar;
  erConsultar = async function(){
    const r = await _c.apply(this, arguments);
    try{
      const tb = document.querySelector('#erLista table'); if(!tb) return r;
      tb.querySelector('thead tr').insertAdjacentHTML('beforeend', '<th></th>');
      [...tb.querySelectorAll('tbody tr')].forEach((tr,i)=>{
        const f = erFilas[i]; if(!f) return;
        tr.insertAdjacentHTML('beforeend', f.estado === 'descartada' ? '<td></td>' : '<td><button class="ghost" type="button" onclick="erEditar(' + i + ')">✏ Editar</button></td>');
      });
    }catch(err){ console.error(err); }
    return r;
  };
  window.erEditar = function(i){
    const f = erFilas[i]; if(!f) return;
    const prev = document.getElementById('erEdModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'erEdModal'; m.className = 'cor-modal'; m.dataset.id = f.id;
    m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;"><h3 style="margin:0 0 4px;">Editar empresa</h3>' +
      '<p class="helptext" style="margin:0 0 8px;">Estudiante: <b>' + E(f.estudiante) + '</b>. Los cambios quedan en la solicitud y en la auditoría. ' +
      (f.tiene_acceso ? '<b>Esta empresa ya tiene acceso creado:</b> cambiar el correo aquí no cambia su usuario de ingreso.' : '') + '</p><div class="field-row">' +
      CAMPOS.map(c=>'<div class="field"><label>' + c[1] + '</label><input id="erEd-' + c[0] + '" maxlength="150" value="' + E(f[c[0]] || '') + '"' + (c[0]==='correo' ? ' type="email"' : '') + '></div>').join('') +
      '</div><div id="erEdMsg" style="font-size:13px;margin-top:6px;"></div><div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" type="button" onclick="document.getElementById(\'erEdModal\').remove()">Cancelar</button><button class="primary" id="erEdOk" type="button" onclick="erGuardar()">Guardar cambios</button></div></div>';
    document.body.appendChild(m);
  };
  window.erGuardar = async function(){
    const m = document.getElementById('erEdModal'), msg = document.getElementById('erEdMsg'), ok = document.getElementById('erEdOk'), p = {};
    CAMPOS.forEach(c=>{ p[c[0]] = (document.getElementById('erEd-' + c[0]).value || '').trim(); });
    ok.disabled = true; msg.innerHTML = '<span style="color:var(--muted)">Guardando…</span>';
    const { error } = await sb.rpc('admin_lugar_datos_editar', { p_lugar: m.dataset.id, p_datos: p });
    if(error){ ok.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + E(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste editar-empresa-rlp-rap-etapa105.sql?)' : '') + '</span>'; return; }
    m.remove(); if(typeof toast === 'function') toast('Empresa actualizada'); erConsultar();
  };
})();
