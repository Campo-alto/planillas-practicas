/* ============================= CAMBIO DE MODALIDAD CON DOCUMENTOS (ficha del estudiante) =============================
   Para el personal con permiso «Estudiantes registrados». Deja al estudiante «sin modalidad» para que en «Solicitud de práctica» elija la nueva,
   llene sus datos y suba sus documentos. No borra notas, planilla ni documentos anteriores. Requiere cambio-modalidad-documentos-etapa93.sql. */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let D = null;
  async function pintar(){
    const ref = document.getElementById('rotFicha') || document.getElementById('admDatosGenerales'); if(!ref || !state || !state.record || !state.documento) return;
    let d = null;
    try{ const r = await sb.rpc('admin_cambio_modalidad_estado', { p_documento: state.documento }); if(r.error) return; d = r.data; }catch(_){ return; }
    if(!d) return; D = d;
    let w = document.getElementById('cmdFicha');
    if(!w){ w = document.createElement('div'); w.id = 'cmdFicha'; ref.insertAdjacentElement('afterend', w); }
    const ok = typeof puede !== 'function' || puede('est_registrados');
    let c;
    if(!d.modalidad) c = '<p class="helptext" style="margin:6px 0;">El estudiante no tiene modalidad: puede elegir la nueva desde «Solicitud de práctica» y subir sus documentos.</p>';
    else if(d.solicitud_abierta) c = '<p class="helptext" style="margin:6px 0;color:var(--danger);">Tiene una solicitud de práctica abierta: resuélvela antes de cambiar de modalidad.</p>';
    else c = '<p class="helptext" style="margin:6px 0;text-align:justify;">Modalidad actual: <b>' + E(d.modalidad) + '</b>. Si el estudiante cambia de modalidad, usa este botón (no cambies la modalidad a mano en «Modificar estudiante»): lo deja sin modalidad para que elija la nueva en «Solicitud de práctica» y suba <b>los documentos de la nueva</b>; luego el equipo los revisa y aprueba. No borra notas, planilla ni documentos anteriores.</p>' +
      (d.asignacion_activa > 0 ? '<label style="font-size:13px;display:block;margin:4px 0;"><input type="checkbox" id="cmd-lib"> Liberar la asignación activa (empresa y cupo). Tiene ' + d.asignacion_activa + ' asignación(es) activa(s).</label>' : '') +
      '<div class="field"><label>Motivo (opcional)</label><input id="cmd-mot" maxlength="200" placeholder="Ej.: el estudiante cambió a Prácticas No Remuneradas"></div>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" id="cmd-ok" onclick="cmdPedir()"' + (ok ? '' : ' disabled') + '>Cambiar de modalidad y pedir documentos</button></div><div id="cmdMsg" style="min-height:18px;"></div>';
    w.innerHTML = '<div class="card" style="margin:10px 0;"><b>🔀 Cambio de modalidad</b>' + c + '</div>';
  }
  window.cmdPedir = async function(){
    const lib = !!(document.getElementById('cmd-lib') || {}).checked, mot = ((document.getElementById('cmd-mot') || {}).value || '').trim(), m = document.getElementById('cmdMsg'), b = document.getElementById('cmd-ok');
    if(D && D.asignacion_activa > 0 && !lib){ if(m) m.innerHTML = '<span style="color:var(--danger)">Tiene una asignación activa: marca «Liberar la asignación» para continuar.</span>'; return; }
    if(!confirm('¿Dejar a este estudiante sin modalidad para que elija la nueva y suba sus documentos?' + (lib ? '\n\nSe liberará su asignación activa (empresa y cupo).' : '') + '\n\nNo se borran notas, planilla ni documentos anteriores.')) return;
    b.disabled = true;
    const { error } = await sb.rpc('admin_cambio_modalidad_pedir', { p_documento: state.documento, p_liberar: lib, p_motivo: mot || null });
    if(error){ b.disabled = false; if(m) m.innerHTML = '<span style="color:var(--danger)">' + E(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste cambio-modalidad-documentos-etapa93.sql?)' : '') + '</span>'; return; }
    toast('Listo: el estudiante ya puede elegir su nueva modalidad y subir los documentos desde «Solicitud de práctica».');
    try{ if(typeof renderAdministrador === 'function') await renderAdministrador(); }catch(_){ pintar(); }
  };
  if(typeof renderAdministrador === 'function'){
    const o = renderAdministrador;
    renderAdministrador = async function(){ const r = await o.apply(this, arguments); pintar(); return r; };
  }
})();
