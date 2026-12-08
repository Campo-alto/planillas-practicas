/* Contrato de aprendizaje · estudiantes que YA firmaron su contrato (antes del módulo).
   Tarjeta en la pestaña «Contrato de aprendizaje» del estudiante: indica que ya firmó, sube DOS PDF:
   la carta de fechas y el contrato firmado. No necesita hoja de vida ni postularse. La asistente los revisa y, al aceptarlos, se habilitan las planillas.
   Requiere contrato-previo-carta-etapa108.sql. Va en js/ después de contratacion.js. */
const CP_SIN = 'EMPRESA POR REGISTRAR';   // empresa interna mientras la institución no asigna la real (etapa 117)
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
    if(caEst && caEst.__soloVer){ c.innerHTML = '<p class="helptext" style="margin:0;">Vista previa: aquí el estudiante indica que ya firmó y sube la <b>carta de fechas</b> y el <b>contrato firmado</b> (2 PDF). No necesita hoja de vida ni postularse. Tú los revisas en Contrato de aprendizaje → Procesos.</p>'; return; }
    let est;
    try{ est = await caRpc('est_ca_previo_estado', { p_token: state.token }); }
    catch(e){ c.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + falta(e) + '</span>'; return; }
    if(est.estado === 'otro' || est.estado === 'aceptado'){ box.remove(); return; }
    if(est.estado === 'pendiente'){
      c.innerHTML = '<p class="helptext" style="margin:0;">✅ Enviaste tu contrato firmado y tu carta de fechas' + (est.empresa && est.empresa !== CP_SIN ? ' (' + esc(est.empresa) + ')' : '') + '. La asistente los está revisando; cuando los acepte se habilitarán tus planillas y te avisaremos por correo y en la plataforma.</p>'; return;
    }
    const devuelto = est.estado === 'rechazado';
    c.innerHTML = '<p class="helptext" style="margin:0 0 8px;">Si firmaste tu contrato con la empresa antes de que existiera este módulo, <b>no necesitas hacer la hoja de vida ni postularte</b>: sube tu <b>carta de fechas</b> y tu <b>contrato firmado</b> por ti y por la empresa (dos PDF, máximo 3 MB cada uno). Verificamos tus pagos y la asistente los aprueba.</p>' +
      (devuelto ? '<div class="note-box" style="margin-bottom:8px;"><b>↩ La institución los devolvió:</b> ' + esc(est.observacion || '') + '<br>Corrige y vuelve a enviarlos' + (est.empresa && est.empresa !== CP_SIN ? ' (' + esc(est.empresa) + ')' : '') + '.</div>'
        : '<p class="helptext" style="margin:0 0 8px;">No necesitas indicar la empresa: la institución la registra al revisar tus documentos.</p>') +
      '<div class="field-row"><div class="field"><label>Carta de fechas (PDF) *</label><input type="file" id="cpCarta" accept="application/pdf,.pdf"></div>' +
      '<div class="field"><label>Contrato firmado (PDF) *</label><input type="file" id="cpArch" accept="application/pdf,.pdf"></div></div>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="cpOk" style="margin-top:3px;"> <span>Declaro que el contrato que adjunto está firmado por mí y por la empresa.</span></label>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" id="cpEnviar" type="button" onclick="cpSubir(' + (devuelto ? 'true' : 'false') + ')">⬆ Enviar carta y contrato</button></div>';
  }
  window.cpSubir = async function(devuelto){
    const m = document.getElementById('cpMsg'), ok = document.getElementById('cpOk'), btn = document.getElementById('cpEnviar');
    const a = document.getElementById('cpArch').files[0], k = document.getElementById('cpCarta').files[0];
    const fallo = t=>{ m.innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
    if(!k) return fallo('Falta la carta de fechas (PDF).');
    if(!a) return fallo('Falta el contrato firmado (PDF).');
    if(!ok.checked) return fallo('Marca la declaración de que el contrato está firmado por ambas partes.');
    for(const f of [k, a]){ if(!/\.pdf$/i.test(f.name)) return fallo('Los dos archivos deben ser PDF.'); if(f.size > 3 * 1048576) return fallo('«' + f.name + '» pesa más de 3 MB. Comprímelo e inténtalo de nuevo.'); }
    btn.disabled = true; m.innerHTML = '<span style="color:var(--muted)">Subiendo…</span>';
    try{
      await caRpc('est_ca_previo_subir', { p_token: state.token, p_empresa: null, p_nombre: a.name, p_base64: await caLeerB64(a), p_carta_nombre: k.name, p_carta_base64: await caLeerB64(k) });
      try{ sb.functions.invoke('enviar-correo', { body:{ action:'notificar_solicitud' } }).then(()=>{}, ()=>{}); }catch(_){}
      toast('Carta y contrato enviados a la institución'); await caCargarEstudiante();
    }catch(e){ btn.disabled = false; fallo(e.message + falta(e)); }
  };

  /* ---------- Institución: botón «📌 Ya firmó contrato» en Inscripciones (para quien se inscribió mal) ---------- */
  if(typeof caAdmIns === 'function'){
    const _ai = caAdmIns;
    caAdmIns = function(){
      const r = _ai.apply(this, arguments);
      try{
        document.querySelectorAll('#caAdmBody button[onclick^="caAdmVerComoEst("]').forEach(b=>{
          const m = /caAdmVerComoEst\('([^']+)'\)/.exec(b.getAttribute('onclick') || ''); if(!m) return;
          const x = ((caAdmData && caAdmData.ins) || []).find(i=>i.documento === m[1]);
          if(!x || x.estado === 'contratado' || b.parentNode.querySelector('.cp-adm-firmo')) return;
          const n = document.createElement('button'); n.className = 'ghost cp-del cp-adm-firmo'; n.type = 'button'; n.textContent = '📌 Ya firmó contrato';
          n.title = 'Registrar su contrato ya firmado (carta de fechas + contrato) sin hoja de vida ni postulación';
          n.onclick = ()=>cpAdmAbrir(m[1]); b.insertAdjacentElement('afterend', n);
        });
      }catch(_){}
      return r;
    };
  }
  window.cpAdmAbrir = async function(doc){
    const x = ((caAdmData && caAdmData.ins) || []).find(i=>i.documento === doc) || { documento: doc, nombre: doc };
    let emp = [];
    try{ emp = (await caRpc('admin_ca_empresas')).filter(e=>e.estado === 'aprobada'); }catch(err){ toast(err.message, true); return; }
    const prev = document.getElementById('cpAdmModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'cpAdmModal'; m.className = 'cor-modal';
    m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:560px;">
      <h3 style="margin:0 0 6px;">📌 Contrato ya firmado</h3>
      <p class="helptext" style="margin:0 0 10px;"><b>${esc(x.nombre)}</b> (${esc(x.documento)}) ya firmó su contrato de aprendizaje fuera del módulo. Sube su <b>carta de fechas</b> y el <b>contrato firmado</b> (2 PDF): no hará hoja de vida ni postulación. Quedará por revisar en Contrato de aprendizaje → Procesos; allí lo aceptas (con pagos al día) y se habilitan sus planillas.</p>
      <div class="field"><label>Empresa con la que firmó *</label><select id="cpaEmp"><option value="">— Elige la empresa —</option>${emp.map(e=>'<option value="' + esc(e.id) + '">' + esc(e.razon_social) + (e.ciudad ? ' · ' + esc(e.ciudad) : '') + '</option>').join('')}</select>
        <p class="helptext" style="margin-top:4px;">Solo salen empresas aprobadas. Si no está, apruébala o créala en la pestaña Empresas.</p></div>
      <div class="field-row"><div class="field"><label>Carta de fechas (PDF) *</label><input type="file" id="cpaCarta" accept="application/pdf,.pdf"></div>
        <div class="field"><label>Contrato firmado (PDF) *</label><input type="file" id="cpaArch" accept="application/pdf,.pdf"></div></div>
      <label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="cpaOk" style="margin-top:3px;"> <span>Confirmo que el contrato está firmado por el estudiante y la empresa.</span></label>
      <div id="cpaMsg" style="font-size:13px;margin-bottom:6px;"></div>
      <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" id="cpaX" type="button">Cancelar</button><button class="primary" id="cpaOkBtn" type="button">Registrar contrato</button></div></div>`;
    document.body.appendChild(m);
    const fallo = t=>{ document.getElementById('cpaMsg').innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
    document.getElementById('cpaX').onclick = ()=>m.remove();
    document.getElementById('cpaOkBtn').onclick = async ()=>{
      const e = document.getElementById('cpaEmp').value, a = document.getElementById('cpaArch').files[0], k = document.getElementById('cpaCarta').files[0], btn = document.getElementById('cpaOkBtn');
      if(!e) return fallo('Elige la empresa.');
      if(!k) return fallo('Falta la carta de fechas (PDF).');
      if(!a) return fallo('Falta el contrato firmado (PDF).');
      if(!document.getElementById('cpaOk').checked) return fallo('Marca la confirmación de que el contrato está firmado por ambas partes.');
      for(const f of [k, a]){ if(!/\.pdf$/i.test(f.name)) return fallo('Los dos archivos deben ser PDF.'); if(f.size > 3 * 1048576) return fallo('«' + f.name + '» pesa más de 3 MB. Comprímelo e inténtalo de nuevo.'); }
      btn.disabled = true; document.getElementById('cpaMsg').innerHTML = '<span style="color:var(--muted)">Subiendo…</span>';
      try{
        const r = await caRpc('admin_ca_previo_subir', { p_documento: doc, p_empresa: e, p_nombre: a.name, p_base64: await caLeerB64(a), p_carta_nombre: k.name, p_carta_base64: await caLeerB64(k) });
        m.remove(); toast('Contrato registrado' + (r && r.empresa ? ' (' + r.empresa + ')' : '') + '. Revísalo y acéptalo en Procesos.');
        if(typeof caAdmPintar === 'function') caAdmPintar();
      }catch(err){ btn.disabled = false; fallo(err.message + (/does not exist|Could not find/i.test(err.message) ? ' (¿ejecutaste contrato-previo-por-institucion-etapa114.sql?)' : '')); }
    };
  };
})();

/* ---------- Institución: asignar o registrar la empresa de un contrato «ya firmado» (etapa 117) ----------
   El estudiante ya no elige empresa. La asistente, al revisar en Procesos, la elige de la lista (sin duplicar) o la registra con todos sus datos.
   Requiere contrato-previo-empresa-institucion-etapa117.sql. */
(function(){
  if(typeof caContratoAdmHtml !== 'function') return;
  const _h = caContratoAdmHtml;
  const norm = t=>String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(s\.?a\.?s?|ltda|s\.?a\.?)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  caContratoAdmHtml = function(x){
    let h = _h.apply(this, arguments);
    try{
      const c = (typeof caContratosAdm !== 'undefined') ? caContratosAdm[x.id] : null;
      if(!c || !c.previo || c.estado === 'aceptado') return h;
      const sin = x.empresa === CP_SIN;
      const btn = `<button class="${sin ? 'primary' : 'ghost'}" type="button" onclick="cpEmpAbrir('${esc(x.id)}')">🏢 ${sin ? 'Asignar / registrar empresa' : 'Cambiar empresa'}</button> `;
      if(sin){
        // Sin empresa no se puede aceptar: se oculta el botón de aceptar hasta asignarla
        h = h.replace(/<button class="primary" onclick="caAdmContratoDecidir\('[^']+', true\)">[^<]*<\/button>/, '');
        return '<span class="helptext" style="display:block;margin:4px 0;color:var(--danger);">⚠ Falta la empresa: elígela de la lista o regístrala para poder aceptar.</span>' + btn + h;
      }
      return btn + h;
    }catch(_){ return h; }
  };
  window.cpEmpAbrir = async function(post){
    let emp = [];
    try{ emp = (await caRpc('admin_ca_empresas')).filter(e=>e.estado === 'aprobada' && e.razon_social !== CP_SIN); }catch(err){ toast(err.message, true); return; }
    emp.sort((a, b)=>String(a.razon_social).localeCompare(String(b.razon_social), 'es'));
    const prev = document.getElementById('cpEmpModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'cpEmpModal'; m.className = 'cor-modal';
    const f = (id, et, extra)=>`<div class="field"><label>${et}</label><input id="cpe${id}" maxlength="160" ${extra || ''}></div>`;
    m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;max-height:92vh;overflow:auto;">
      <h3 style="margin:0 0 6px;">🏢 Empresa del contrato</h3>
      <p class="helptext" style="margin:0 0 10px;">Mira en el contrato quién es la empresa. Si ya está registrada, elígela; si no, regístrala con sus datos.</p>
      <div class="field"><label>Empresa registrada</label><select id="cpeSel"><option value="">— Elige la empresa —</option>${emp.map(e=>'<option value="' + esc(e.id) + '">' + esc(e.razon_social) + (e.ciudad ? ' · ' + esc(e.ciudad) : '') + '</option>').join('')}<option value="__nueva">➕ La empresa no está en la lista: registrarla</option></select></div>
      <div id="cpeNueva" style="display:none;border-top:1px solid #ddd;margin-top:8px;padding-top:8px;">
        <div class="field-row">${f('Razon', 'Razón social *')}${f('Nit', 'NIT *', 'placeholder="900123456-7"')}</div>
        <div class="field-row">${f('Email', 'Correo electrónico de la empresa *', 'type="email"')}${f('Contacto', 'Persona de contacto')}</div>
        <div class="field-row">${f('Tel', 'Teléfono')}${f('Ciudad', 'Ciudad')}</div>
        <div class="field-row">${f('Dir', 'Dirección')}${f('Sitio', 'Sitio web')}</div>
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:6px 0;"><input type="checkbox" id="cpeSena" style="margin-top:3px;"> <span>Verificada en el SENA</span></label>
        <p class="helptext">Si el NIT o el correo ya existen, se usa la empresa existente (no se duplica). La empresa queda sin contraseña: puedes enviarle su acceso luego desde la pestaña Empresas.</p>
      </div>
      <div id="cpeMsg" style="font-size:13px;margin:6px 0;"></div>
      <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" id="cpeX" type="button">Cancelar</button><button class="primary" id="cpeOk" type="button">Guardar empresa</button></div></div>`;
    document.body.appendChild(m);
    const fallo = t=>{ document.getElementById('cpeMsg').innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
    const v = id=>document.getElementById('cpe' + id).value.trim();
    document.getElementById('cpeSel').onchange = function(){ document.getElementById('cpeNueva').style.display = this.value === '__nueva' ? 'block' : 'none'; };
    document.getElementById('cpeX').onclick = ()=>m.remove();
    document.getElementById('cpeOk').onclick = async ()=>{
      const sel = document.getElementById('cpeSel').value, btn = document.getElementById('cpeOk');
      if(!sel) return fallo('Elige la empresa o registra una nueva.');
      try{
        let r;
        if(sel === '__nueva'){
          if(v('Razon').length < 3) return fallo('Escribe la razón social.');
          if(v('Nit').length < 5) return fallo('Escribe el NIT.');
          if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('Email'))) return fallo('Escribe un correo electrónico válido.');
          const igual = emp.find(e=>norm(e.razon_social) && norm(e.razon_social) === norm(v('Razon')));
          if(igual && !confirm('Ya existe una empresa llamada «' + igual.razon_social + '». ¿Usar esa en lugar de crear otra?\n\nAceptar = usar la existente · Cancelar = seguir creando la nueva')){ /* sigue creando */ }
          else if(igual){ btn.disabled = true; r = await caRpc('admin_ca_previo_empresa', { p_post: post, p_empresa: igual.id }); m.remove(); toast('Empresa asignada: ' + r.empresa); caAdmPintar(); return; }
          btn.disabled = true;
          r = await caRpc('admin_ca_previo_crear_empresa', { p_post: post, p_razon: v('Razon'), p_nit: v('Nit'), p_email: v('Email'), p_contacto: v('Contacto'), p_telefono: v('Tel'), p_direccion: v('Dir'), p_ciudad: v('Ciudad'), p_sitio: v('Sitio'), p_sena: document.getElementById('cpeSena').checked });
          m.remove(); toast(r.nueva ? 'Empresa registrada y asignada: ' + r.empresa : 'Ya existía: se asignó ' + r.empresa);
        }else{
          btn.disabled = true; r = await caRpc('admin_ca_previo_empresa', { p_post: post, p_empresa: sel }); m.remove(); toast('Empresa asignada: ' + r.empresa);
        }
        caAdmPintar();
      }catch(err){ btn.disabled = false; fallo(err.message + (/does not exist|Could not find/i.test(err.message) ? ' (¿ejecutaste contrato-previo-empresa-institucion-etapa117.sql?)' : '')); }
    };
  };
})();
