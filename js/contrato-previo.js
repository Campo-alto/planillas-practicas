/* Contrato de aprendizaje · estudiantes que YA firmaron su contrato (antes del módulo).
   Tarjeta en la pestaña «Contrato de aprendizaje» del estudiante: indica que ya firmó, elige la empresa (aprobada) y sube DOS PDF:
   la carta de fechas y el contrato firmado. No necesita hoja de vida ni postularse. La asistente los revisa y, al aceptarlos, se habilitan las planillas.
   Requiere contrato-previo-carta-etapa108.sql. Va en js/ después de contratacion.js. */
(function(){
  if(typeof caRenderEstudiante !== 'function') return;
  const _r = caRenderEstudiante;
  function puede(d){
    const i = d && d.inscripcion;
    return !!(d && d.aplica && i && (i.estado === 'pendiente' || i.estado === 'apto'));
  }
  caRenderEstudiante = function(){
    const r = _r.apply(this, arguments);
    try{ if(puede(caEst)) cpPintar(); }catch(_){}
    return r;
  };
  const falta = e => /does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-previo-carta-etapa108.sql?)' : '';
  async function cpPintar(){
    const el = document.getElementById('estCaCard'); if(!el || document.getElementById('cpCard')) return;
    const box = document.createElement('div'); box.id = 'cpCard'; box.className = 'note-box'; box.style.marginTop = '16px';
    box.innerHTML = '<b>📄 ¿Ya firmaste tu contrato de aprendizaje?</b><div id="cpCuerpo" style="margin-top:8px;"><span class="helptext">Cargando…</span></div><div id="cpMsg" style="margin-top:6px;font-size:13px;"></div>';
    const sig = el.querySelector('.ca-sig');   // justo debajo del «siguiente paso», antes de la hoja de vida
    if(sig) sig.insertAdjacentElement('afterend', box); else el.appendChild(box);
    const c = document.getElementById('cpCuerpo');
    if(caEst && caEst.__soloVer){ c.innerHTML = '<p class="helptext" style="margin:0;">Vista previa: aquí el estudiante indica que ya firmó, elige la empresa y sube la <b>carta de fechas</b> y el <b>contrato firmado</b> (2 PDF). No necesita hoja de vida ni postularse. Tú los revisas en Contrato de aprendizaje → Procesos.</p>'; return; }
    let est, emp = [];
    try{ est = await caRpc('est_ca_previo_estado', { p_token: state.token }); }
    catch(e){ c.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + falta(e) + '</span>'; return; }
    if(est.estado === 'otro' || est.estado === 'aceptado'){ box.remove(); return; }
    if(est.estado === 'pendiente'){
      c.innerHTML = '<p class="helptext" style="margin:0;">✅ Enviaste tu contrato firmado y tu carta de fechas' + (est.empresa ? ' (' + esc(est.empresa) + ')' : '') + '. La asistente los está revisando; cuando los acepte se habilitarán tus planillas y te avisaremos por correo y en la plataforma.</p>'; return;
    }
    const devuelto = est.estado === 'rechazado';
    if(!devuelto){
      try{ emp = await caRpc('est_ca_previo_empresas', { p_token: state.token }); }
      catch(e){ c.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + ' (¿ejecutaste contrato-previo-estudiante-etapa101.sql?)</span>'; return; }
      if(!emp.length){ c.innerHTML = 'Todavía no hay empresas aprobadas en la plataforma. Comunícate con la institución para que registre tu empresa.'; return; }
    }
    c.innerHTML = '<p class="helptext" style="margin:0 0 8px;">Si firmaste tu contrato con la empresa antes de que existiera este módulo, <b>no necesitas hacer la hoja de vida ni postularte</b>: sube tu <b>carta de fechas</b> y tu <b>contrato firmado</b> por ti y por la empresa (dos PDF, máximo 3 MB cada uno). Verificamos tus pagos y la asistente los aprueba.</p>' +
      (devuelto ? '<div class="note-box" style="margin-bottom:8px;"><b>↩ La institución los devolvió:</b> ' + esc(est.observacion || '') + '<br>Corrige y vuelve a enviarlos (' + esc(est.empresa || '') + ').</div>'
        : '<div class="field"><label>Empresa con la que firmaste *</label><select id="cpEmp"><option value="">— Elige la empresa —</option>' + emp.map(x=>'<option value="' + esc(x.id) + '">' + esc(x.nombre) + (x.ciudad ? ' · ' + esc(x.ciudad) : '') + '</option>').join('') + '</select>' +
          '<p class="helptext" style="margin-top:4px;">¿No aparece tu empresa? Pide a la institución que la registre y la apruebe, y vuelve a intentarlo.</p></div>') +
      '<div class="field-row"><div class="field"><label>Carta de fechas (PDF) *</label><input type="file" id="cpCarta" accept="application/pdf,.pdf"></div>' +
      '<div class="field"><label>Contrato firmado (PDF) *</label><input type="file" id="cpArch" accept="application/pdf,.pdf"></div></div>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="cpOk" style="margin-top:3px;"> <span>Declaro que el contrato que adjunto está firmado por mí y por la empresa.</span></label>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" id="cpEnviar" type="button" onclick="cpSubir(' + (devuelto ? 'true' : 'false') + ')">⬆ Enviar carta y contrato</button></div>';
  }
  window.cpSubir = async function(devuelto){
    const m = document.getElementById('cpMsg'), emp = document.getElementById('cpEmp'), ok = document.getElementById('cpOk'), btn = document.getElementById('cpEnviar');
    const a = document.getElementById('cpArch').files[0], k = document.getElementById('cpCarta').files[0];
    const fallo = t=>{ m.innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
    if(!devuelto && !emp.value) return fallo('Elige primero la empresa.');
    if(!k) return fallo('Falta la carta de fechas (PDF).');
    if(!a) return fallo('Falta el contrato firmado (PDF).');
    if(!ok.checked) return fallo('Marca la declaración de que el contrato está firmado por ambas partes.');
    for(const f of [k, a]){ if(!/\.pdf$/i.test(f.name)) return fallo('Los dos archivos deben ser PDF.'); if(f.size > 3 * 1048576) return fallo('«' + f.name + '» pesa más de 3 MB. Comprímelo e inténtalo de nuevo.'); }
    btn.disabled = true; m.innerHTML = '<span style="color:var(--muted)">Subiendo…</span>';
    try{
      await caRpc('est_ca_previo_subir', { p_token: state.token, p_empresa: devuelto ? null : emp.value, p_nombre: a.name, p_base64: await caLeerB64(a), p_carta_nombre: k.name, p_carta_base64: await caLeerB64(k) });
      try{ sb.functions.invoke('enviar-correo', { body:{ action:'notificar_solicitud' } }).then(()=>{}, ()=>{}); }catch(_){}
      toast('Carta y contrato enviados a la institución'); await caCargarEstudiante();
    }catch(e){ btn.disabled = false; fallo(e.message + falta(e)); }
  };
})();
