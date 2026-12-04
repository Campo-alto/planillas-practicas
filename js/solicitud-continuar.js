/* Botón «↩ Ya está al día: continuar» en una solicitud DEVUELTA (administrador). Va en js/ DESPUÉS de solicitudes-practica.js.
   Requiere continuar-solicitud-devuelta-etapa106.sql. SEGURIDAD: la base de datos valida permiso, estado y documentos; deja auditoría. */
(function(){
  if(typeof spaPintarDetalle !== 'function') return;
  const _p = spaPintarDetalle;
  spaPintarDetalle = function(){
    const r = _p.apply(this, arguments);
    try{
      const s = spaDet && spaDet.solicitud, el = document.getElementById('screen-admin-solprac-det');
      if(!s || !el || s.estado !== 'devuelta' || /contrato.*aprendizaje/i.test(s.modalidad || '') || el.querySelector('#spaContinuar')) return r;
      if(typeof puede === 'function' && !puede('est_verif_fin')) return r;
      const d = document.createElement('div'); d.className = 'card'; d.id = 'spaContinuar'; d.style.border = '2px solid #E0B84A';
      d.innerHTML = '<div class="section-bar deep">¿El estudiante ya se puso al día?</div><p class="helptext" style="text-align:justify;">Si ya resolvió lo pendiente (pagos o notas) y sus documentos están aprobados, no necesita reenviar la solicitud: pásala a la <b>verificación financiera y académica</b> y allí confirma que está al día.</p>' +
        '<div class="field"><label>Nota (opcional)</label><textarea id="spaContObs" class="ca-obs" rows="2" maxlength="300" placeholder="Ej.: pagó la cuota de octubre"></textarea></div>' +
        '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" type="button" onclick="spaContinuar()">↩ Ya está al día: continuar</button></div>';
      el.appendChild(d);
    }catch(err){ console.error(err); }
    return r;
  };
  window.spaContinuar = async function(){
    const s = spaDet.solicitud;
    if(!confirm('¿Pasar la solicitud a la verificación financiera y académica?\n\nEl estudiante no tendrá que reenviarla; se le avisa. Luego confirmas allí que está al día.')) return;
    const { error } = await sb.rpc('admin_sol_pr_continuar', { p_id: s.id, p_obs: (document.getElementById('spaContObs').value || '').trim() });
    if(error){ if(typeof toast === 'function') toast(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste continuar-solicitud-devuelta-etapa106.sql?)' : ''), true); return; }
    if(typeof toast === 'function') toast('Listo: ahora confirma que está al día');
    if(typeof spaDetalle === 'function') spaDetalle(s.id);
  };
})();
