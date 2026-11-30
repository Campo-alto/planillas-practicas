/* ============================= ROTACIÓN DEL ESTUDIANTE (registro por el personal) =============================
   En la ficha del estudiante, debajo de sus datos generales, el personal con permiso «Estudiantes registrados» anota en qué rotación va
   (p. ej. 2 de 2 en Enfermería). Solo cambia ese número. Requiere rotacion-estudiante-etapa90.sql. Todo se valida en el servidor. */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let D = null;
  async function pintar(){
    const ref = document.getElementById('admDatosGenerales'); if(!ref || !state || !state.record || !state.documento) return;
    let d = null;
    try{ const r = await sb.rpc('admin_rotacion_estudiante', { p_documento: state.documento }); if(r.error) return; d = r.data; }catch(_){ return; }
    if(!d) return; D = d;
    let w = document.getElementById('rotFicha');
    if(!w){ w = document.createElement('div'); w.id = 'rotFicha'; ref.insertAdjacentElement('afterend', w); }
    const ok = typeof puede !== 'function' || puede('est_registrados');
    let cuerpo;
    if(!d.modalidad){
      cuerpo = '<p class="helptext" style="margin:6px 0;">El estudiante aún no tiene una modalidad asignada.</p>';
    }else if(d.maximo <= 1){
      cuerpo = '<p class="helptext" style="margin:6px 0;">La modalidad <b>' + E(d.modalidad) + '</b> no tiene rotaciones: el estudiante hace una sola práctica (rotación 1). Si necesitas rotaciones, se definen en «Siguientes prácticas».</p>';
    }else{
      const opts = Array.from({ length: d.maximo }, (_, i)=>'<option value="' + (i + 1) + '"' + (i + 1 === d.rotacion ? ' selected' : '') + '>Rotación ' + (i + 1) + ' de ' + d.maximo + '</option>').join('');
      cuerpo = '<p class="helptext" style="margin:6px 0;text-align:justify;">Anota en qué rotación va el estudiante. El sistema usa este número para saber si todavía le toca pedir la <b>siguiente práctica</b>. Solo cambia el número: no mueve notas, cupos ni documentos.</p>' +
        (d.solicitud_abierta ? '<p class="helptext" style="color:var(--danger);">Tiene una solicitud de siguiente práctica abierta: resuélvela antes de cambiar la rotación.</p>' : '') +
        '<div class="field-row"><div class="field" style="max-width:260px"><label>N.º de rotación</label><select id="rot-n"' + (ok && !d.solicitud_abierta ? '' : ' disabled') + '>' + opts + '</select></div>' +
        '<div class="field" style="align-self:flex-end;"><button class="ghost" id="rot-ok" onclick="rotGuardar()"' + (ok && !d.solicitud_abierta ? '' : ' disabled') + '>Guardar rotación</button></div></div><div id="rotMsg" style="min-height:18px;"></div>';
    }
    w.innerHTML = '<div class="card" style="margin:10px 0;"><b>🔄 Rotación del estudiante</b>' + cuerpo + '</div>';
  }
  window.rotGuardar = async function(){
    const n = parseInt(document.getElementById('rot-n').value, 10), m = document.getElementById('rotMsg'), b = document.getElementById('rot-ok');
    if(!D || n === D.rotacion){ if(m) m.innerHTML = '<span style="color:var(--muted)">Ese ya es el número registrado.</span>'; return; }
    if(!confirm('¿Registrar la rotación ' + n + ' de ' + D.maximo + ' para este estudiante?\n\nSolo cambia el número de rotación; no mueve notas ni cupos.')) return;
    b.disabled = true;
    const { error } = await sb.rpc('admin_rotacion_guardar', { p_documento: state.documento, p_n: n });
    if(error){ b.disabled = false; if(m) m.innerHTML = '<span style="color:var(--danger)">' + E(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste rotacion-estudiante-etapa90.sql?)' : '') + '</span>'; return; }
    toast('Rotación registrada'); pintar();
  };
  if(typeof renderAdministrador === 'function'){
    const o = renderAdministrador;
    renderAdministrador = async function(){ const r = await o.apply(this, arguments); pintar(); return r; };
  }
})();
