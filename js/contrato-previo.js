/* Contrato de aprendizaje · estudiantes que ya tienen su contrato firmado (anterior al módulo).
   Añade una tarjeta en la pestaña «Contrato de aprendizaje» del estudiante: elegir la empresa (aprobada) y subir el PDF firmado.
   Requiere contrato-previo-estudiante-etapa101.sql. Va en js/ después de contratacion.js. */
(function(){
  if(typeof caRenderEstudiante !== 'function') return;
  const _r = caRenderEstudiante;
  function puede(d){
    const i = d && d.inscripcion, p = d && d.postulacion;
    return !!(d && d.aplica && !d.__soloVer && i && i.estado === 'apto' && i.hv_completa && !(p && /^(postulado|entrevista|seleccionado|contratado)$/.test(p.estado)));
  }
  caRenderEstudiante = function(){
    const r = _r.apply(this, arguments);
    try{ if(puede(caEst)) cpPintar(); }catch(_){}
    return r;
  };
  async function cpPintar(){
    const el = document.getElementById('estCaCard'); if(!el || document.getElementById('cpCard')) return;
    const box = document.createElement('div'); box.id = 'cpCard'; box.className = 'note-box'; box.style.marginTop = '16px';
    box.innerHTML = '<b>📄 ¿Ya tienes tu contrato de aprendizaje firmado?</b><p class="helptext" style="margin:6px 0 10px;">Si firmaste tu contrato con la empresa antes de que existiera este módulo, no necesitas postularte: elige la empresa y sube aquí el contrato firmado por ti y por la empresa (PDF, máximo 3 MB). La institución lo revisa; cuando lo acepte quedarás contratado y se habilitarán tus planillas.</p><div id="cpCuerpo" class="helptext">Cargando empresas…</div>';
    el.appendChild(box);
    let emp = [];
    try{ emp = await caRpc('est_ca_previo_empresas', { p_token: state.token }); }
    catch(e){ document.getElementById('cpCuerpo').innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-previo-estudiante-etapa101.sql?)' : '') + '</span>'; return; }
    const c = document.getElementById('cpCuerpo'); if(!c) return;
    if(!emp.length){ c.innerHTML = 'Todavía no hay empresas aprobadas en la plataforma. Comunícate con la institución para que registre tu empresa.'; return; }
    c.className = '';
    c.innerHTML = '<div class="field"><label>Empresa con la que firmaste *</label><select id="cpEmp"><option value="">— Elige la empresa —</option>' +
      emp.map(x=>'<option value="' + esc(x.id) + '">' + esc(x.nombre) + (x.ciudad ? ' · ' + esc(x.ciudad) : '') + '</option>').join('') + '</select>' +
      '<p class="helptext" style="margin-top:4px;">¿No aparece tu empresa? Pide a la institución que la registre y la apruebe, y vuelve a intentarlo.</p></div>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="cpOk" style="margin-top:3px;"> <span>Declaro que el contrato que adjunto está firmado por mí y por la empresa.</span></label>' +
      '<div class="actions-row" style="justify-content:flex-start;"><label class="primary" style="cursor:pointer;padding:9px 14px;border-radius:8px;display:inline-block;">⬆ Subir contrato firmado (PDF)<input type="file" id="cpArch" accept="application/pdf,.pdf" style="display:none" onchange="cpSubir(this)"></label></div><div id="cpMsg" style="font-size:13px;"></div>';
  }
  window.cpSubir = async function(inp){
    const f = inp.files && inp.files[0]; if(!f) return;
    const m = document.getElementById('cpMsg'), emp = document.getElementById('cpEmp'), ok = document.getElementById('cpOk');
    const fallo = t=>{ m.innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; inp.value = ''; };
    if(!emp.value) return fallo('Elige primero la empresa.');
    if(!ok.checked) return fallo('Marca la declaración de que el contrato está firmado por ambas partes.');
    if(!/\.pdf$/i.test(f.name)) return fallo('El archivo debe ser un PDF.');
    if(f.size > 3 * 1048576) return fallo('El archivo pesa más de 3 MB. Comprímelo e inténtalo de nuevo.');
    m.innerHTML = '<span style="color:var(--muted)">Subiendo…</span>';
    try{
      await caRpc('est_ca_previo_subir', { p_token: state.token, p_empresa: emp.value, p_nombre: f.name, p_base64: await caLeerB64(f) });
      try{ sb.functions.invoke('enviar-correo', { body:{ action:'notificar_solicitud' } }).then(()=>{}, ()=>{}); }catch(_){}
      toast('Contrato enviado a la institución'); await caCargarEstudiante();
    }catch(e){ fallo(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-previo-estudiante-etapa101.sql?)' : '')); }
  };
})();
