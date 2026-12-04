/* «👁 Ver como estudiante» en «Buscar o registrar estudiante» para TODOS los estudiantes y todas las modalidades de práctica.
   Muestra, de solo lectura: datos, modalidad, solicitudes con sus documentos y revisión, lugar de práctica, meses y, si aplica, contrato de aprendizaje.
   Requiere ver-como-estudiante-todos-etapa110.sql. Va en js/ DESPUÉS de estudiantes-gestion.js y estudiantes-reenviar.js.
   SEGURIDAD: la base exige el permiso «Estudiantes registrados», no devuelve contraseñas, firmas ni archivos, y audita cada consulta. */
(function(){
  if(typeof egDecorar !== 'function') return;
  const orig = egDecorar;
  window.egDecorar = egDecorar = function(){
    orig.apply(this, arguments);
    document.querySelectorAll('#lookupAdminList td.eg-acc').forEach(td=>{
      if(td.querySelector('.vce-btn')) return;
      const tr = td.closest('tr'), doc = (typeof egDocDeFila === 'function') ? egDocDeFila(tr) : null; if(!doc) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost eg-btn vce-btn';
      b.title = 'Ver como estudiante (solo lectura)'; b.textContent = '👁';
      b.onclick = e=>{ e.stopPropagation(); vceAbrir(doc); };
      td.insertBefore(b, td.querySelector('button'));
    });
  };
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const F = t => { if(!t) return '—'; const d = new Date(t); return isNaN(d) ? E(t) : d.toLocaleDateString('es-CO'); };
  const ESTS = { borrador:'Borrador', enviada:'Enviada', devuelta:'Devuelta', revision_fin:'Verificación financiera y académica', aprobada:'Aprobada', rechazada:'Rechazada', ok:'Aprobado', pendiente:'Por revisar', rechazado:'Rechazado' };
  const fila = (a, b) => '<tr><td style="font-weight:700;width:34%;">' + a + '</td><td>' + (b || '—') + '</td></tr>';
  window.vceAbrir = async function(doc){
    const { data, error } = await sb.rpc('admin_vista_estudiante_general', { p_documento: doc });
    if(error){ toast(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste ver-como-estudiante-todos-etapa110.sql?)' : ''), true); return; }
    const e = data.estudiante || {}, S = data.solicitudes || [], L = data.lugares || [], M = (data.meses || []).filter(x=>x.sitio || x.inicio || x.fin);
    let h = '<div class="note-box" style="background:#EEF3FB;border-color:#C9D8F0;color:#24478F;">👁 <b>Vista de solo lectura.</b> Así está el proceso de <b>' + E(e.nombre || doc) + '</b> (' + E(doc) + '). No puedes hacer cambios desde aquí.</div>' +
      '<div class="subhead" style="margin-top:12px;">Datos del estudiante</div><div class="cupos-wrap"><table class="cupos-table" style="min-width:420px"><tbody>' +
      fila('Programa', E(e.programa)) + fila('Modalidad', '<b>' + E(e.modalidad || 'Sin modalidad asignada') + '</b>') + fila('Sede', E(e.sede)) + fila('Semestre', E(e.semestre)) + fila('Periodo', E(e.periodo)) +
      fila('Correo', E(e.correo)) + fila('Teléfono', E(e.telefono)) +
      fila('Planillas', data.planillas_habilitadas ? '✅ Habilitadas' : '⏳ Aún no habilitadas') + (data.inhabilitado ? fila('Estado', '<b style="color:var(--danger)">Inhabilitado</b>') : '') + '</tbody></table></div>';
    if(data.contrato) h += '<div class="subhead" style="margin-top:12px;">Contrato de aprendizaje</div><p class="helptext">Inscripción: <b>' + E(data.contrato.estado) + '</b> · Pagos verificados: <b>' + (data.contrato.pagos ? 'sí' : 'no') + '</b> · Hoja de vida completa: <b>' + (data.contrato.hv ? 'sí' : 'no') + '</b>' +
      (typeof caAdmVerComoEst === 'function' ? ' <button class="ghost" type="button" onclick="document.getElementById(\'vceModal\').remove();caAdmVerComoEst(\'' + E(doc) + '\')">Ver el proceso completo de contrato</button>' : '') + '</p>';
    h += '<div class="subhead" style="margin-top:12px;">Solicitudes de práctica</div>' + (S.length ? S.map(s=>'<div class="note-box" style="margin-bottom:8px;"><b>' + E(s.modalidad) + '</b> · ' + E(ESTS[s.estado] || s.estado) + ' <span class="helptext">(enviada ' + F(s.enviada) + (s.resuelta ? ' · resuelta ' + F(s.resuelta) : '') + ')</span>' +
      (s.observacion ? '<br><b>Observación:</b> <span style="white-space:pre-line;">' + E(s.observacion) + '</span>' : '') +
      (s.fin != null || s.aca != null ? '<br>Verificación: financiero ' + (s.fin ? '✔' : '✖') + ' · académico ' + (s.aca ? '✔' : '✖') + (s.verif_obs ? ' — ' + E(s.verif_obs) : '') : '') +
      ((s.docs || []).length ? '<ul style="margin:6px 0 0 18px;">' + s.docs.map(d=>'<li>' + E(d.nombre) + ': <b>' + E(ESTS[d.estado] || d.estado) + '</b>' + (d.observacion ? ' — ' + E(d.observacion) : '') + '</li>').join('') + '</ul>' : '') + '</div>').join('') : '<p class="helptext">No tiene solicitudes de práctica.</p>');
    if(L.length) h += '<div class="subhead" style="margin-top:12px;">Lugar de práctica</div><div class="cupos-wrap"><table class="cupos-table" style="min-width:520px"><thead><tr><th>Empresa</th><th>Contacto</th><th>Correo / teléfono</th><th>Dirección</th><th>Estado</th></tr></thead><tbody>' +
      L.map(l=>'<tr><td><b>' + E(l.nombre) + '</b></td><td>' + E(l.contacto || '—') + '</td><td>' + E(l.correo || '—') + '<br>' + E(l.telefono || '') + '</td><td>' + E((l.direccion || '—') + (l.ciudad ? ', ' + l.ciudad : '')) + '</td><td>' + E(l.estado) + '</td></tr>').join('') + '</tbody></table></div>';
    if(M.length) h += '<div class="subhead" style="margin-top:12px;">Meses de práctica</div><div class="cupos-wrap"><table class="cupos-table" style="min-width:420px"><thead><tr><th>Mes</th><th>Sitio</th><th>Inicio</th><th>Fin</th></tr></thead><tbody>' +
      M.map(m=>'<tr><td>' + m.n + '</td><td>' + E(m.sitio || '—') + '</td><td>' + E(m.inicio || '—') + '</td><td>' + E(m.fin || '—') + '</td></tr>').join('') + '</tbody></table></div>';
    const prev = document.getElementById('vceModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.className = 'cor-modal'; m.id = 'vceModal';
    m.innerHTML = '<div class="cor-caja" style="max-width:860px;max-height:90vh;overflow:auto;">' + h + '<div class="actions-row"><button class="primary" type="button" onclick="document.getElementById(\'vceModal\').remove()">Cerrar vista</button></div></div>';
    document.body.appendChild(m);
  };
})();
