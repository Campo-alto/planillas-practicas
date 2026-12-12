/* Contrato de aprendizaje · estudiantes que YA firmaron su contrato (antes del módulo).
   Tarjeta en la pestaña «Contrato de aprendizaje» del estudiante: indica que ya firmó, sube DOS PDF:
   la carta de fechas y el contrato firmado. No necesita hoja de vida ni postularse. La asistente los revisa y, al aceptarlos, se habilitan las planillas.
   Requiere contrato-previo-carta-etapa108.sql. Va en js/ después de contratacion.js.
   Etapa 149: la tarjeta pasa a ser «¿Cuál es tu caso?» con DOS opciones grandes (A: todavía no firmé · B: ya firmé), aparece desde el primer
   momento (antes de inscribirse) y quien elige B sube sus 2 PDF sin inscribirse antes (la base lo inscribe sola). */
const CP_SIN = 'EMPRESA POR REGISTRAR';   // empresa interna mientras la institución no asigna la real (etapa 117)
(function(){
  if(typeof caRenderEstudiante !== 'function') return;
  const _r = caRenderEstudiante;
  function puede(d){
    const i = d && d.inscripcion;
    return !!(d && d.aplica && (!i || i.estado === 'pendiente' || i.estado === 'apto'));
  }
  caRenderEstudiante = function(){
    const r = _r.apply(this, arguments);
    try{ if(puede(caEst)) cpPintar(); }catch(_){}
    return r;
  };
  const falta = e => /does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-previo-carta-etapa108.sql?)' : '';
  function cpEstilos(){
    if(document.getElementById('cpCss')) return;
    const st = document.createElement('style'); st.id = 'cpCss';
    st.textContent = '.cp-dos{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:14px;margin:10px 0}' +
      '.cp-op{border:2px solid #d8d3c4;border-radius:14px;padding:16px;background:#fff;display:flex;flex-direction:column;gap:8px}' +
      '.cp-op.cp-a{border-color:#9ccfb6;background:#f3faf6}.cp-op.cp-b{border-color:#9db9d6;background:#f2f7fc}' +
      '.cp-tit{font-size:17px;font-weight:700;line-height:1.25}.cp-sub{font-size:14px}.cp-pasos{font-size:13px;color:#5b5b52}' +
      '.cp-op button{margin-top:auto;font-size:15px;padding:12px 14px}';
    document.head.appendChild(st);
  }
  async function cpPintar(){
    const el = document.getElementById('estCaCard'); if(!el || document.getElementById('cpCard')) return;
    cpEstilos();
    const sinInsc = !(caEst && caEst.inscripcion);
    const box = document.createElement('div'); box.id = 'cpCard'; box.style.margin = '12px 0 18px';
    box.innerHTML = '<div id="cpCuerpo"><span class="helptext">Cargando…</span></div><div id="cpMsg" style="margin-top:6px;font-size:13px;"></div>';
    const barra = el.querySelector('.section-bar');
    if(barra) barra.insertAdjacentElement('afterend', box); else el.prepend(box);
    if(sinInsc){   // el botón «Inscribirme» de siempre se reemplaza por la opción A
      el.querySelectorAll('button[onclick="caInscribirme()"]').forEach(b=>{ const f = b.closest('.actions-row'); const t = f && f.previousElementSibling; if(t && t.matches('p.helptext')) t.remove(); if(f) f.remove(); });
      el.querySelectorAll('.ca-sig, .ca-pasos').forEach(n=>n.remove());   // «pulsa Inscribirme…» ya no aplica: primero elige A o B
    }
    const c = document.getElementById('cpCuerpo');
    if(caEst && caEst.__soloVer){ c.innerHTML = '<p class="helptext" style="margin:0;">Vista previa: el estudiante ve dos opciones grandes: <b>A · todavía no he firmado contrato</b> (hace el proceso completo) y <b>B · ya firmé</b> (sube la carta de fechas y el contrato firmado, sin hoja de vida ni postulación). Tú los revisas en Contrato de aprendizaje → Procesos.</p>'; return; }
    let est;
    try{ est = await caRpc('est_ca_previo_estado', { p_token: state.token }); }
    catch(e){ c.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + falta(e) + '</span>'; return; }
    if(est.estado === 'otro' || est.estado === 'aceptado'){ box.remove(); return; }
    if(est.estado === 'pendiente'){
      Array.from(el.children).forEach(h=>{ if(h !== box && !h.classList.contains('section-bar')) h.style.display = 'none'; });   // ya envió: se oculta el resto del proceso largo
      c.innerHTML = '<div class="note-box" style="background:#EAF6F0;border-color:#BFE3D0;color:#1E6B4A;"><b>✅ Listo: ya enviaste tu carta de fechas y tu contrato firmado</b>' + (est.empresa && est.empresa !== CP_SIN ? ' (' + esc(est.empresa) + ')' : '') + '.<br>No tienes que hacer nada más por ahora. La asistente los está revisando; cuando los acepte se habilitarán tus planillas y te avisaremos por correo y en la plataforma.</div>'; return;
    }
    const devuelto = est.estado === 'rechazado';
    const empezar = sinInsc ? '<button class="primary" type="button" onclick="caInscribirme()">Quiero empezar el proceso</button>'
                            : '<button class="ghost" type="button" onclick="cpSeguir()">Seguir con los pasos de abajo</button>';
    c.innerHTML = (devuelto ? '<div class="note-box" style="margin-bottom:8px;"><b>↩ La institución devolvió tus documentos:</b> ' + esc(est.observacion || '') + '<br>Corrígelos y vuelve a enviarlos abajo' + (est.empresa && est.empresa !== CP_SIN ? ' (' + esc(est.empresa) + ')' : '') + '.</div>' : '') +
      '<h3 style="margin:0 0 2px;">¿Cuál es tu caso?</h3><p class="helptext" style="margin:0;">Elige <b>una</b> opción. Si tienes dudas, pregunta en la institución antes de continuar.</p>' +
      '<div class="cp-dos">' +
        '<div class="cp-op cp-a"><div class="cp-tit">🟢 A · TODAVÍA NO he firmado contrato</div><div class="cp-sub">Aún no tengo empresa. Quiero que me ayuden a conseguirla.</div>' +
          '<div class="cp-pasos"><b>Tendrás que:</b> inscribirte → esperar que verifiquen tus pagos → llenar tu hoja de vida → postularte a ofertas de empresas.</div>' + empezar + '</div>' +
        '<div class="cp-op cp-b"><div class="cp-tit">🔵 B · YA firmé mi contrato con una empresa</div><div class="cp-sub">Ya tengo el contrato firmado por mí y por la empresa.</div>' +
          '<div class="cp-pasos"><b>Solo necesitas 2 archivos PDF:</b> tu carta de fechas y tu contrato firmado. No haces hoja de vida ni postulaciones.</div>' +
          '<button class="primary" type="button" onclick="cpAbrirForm()">Subir mis 2 documentos</button></div>' +
      '</div>' +
      '<div id="cpForm" style="display:' + (devuelto ? 'block' : 'none') + ';border:2px solid #9db9d6;border-radius:14px;padding:14px;background:#f8fbfe;">' +
        '<div class="cp-tit" style="margin-bottom:6px;">🔵 Sube tus 2 documentos</div>' +
        '<p class="helptext" style="margin:0 0 8px;">Cada archivo debe ser PDF y pesar máximo 3 MB. <b>No tienes que escribir el nombre de la empresa</b>: la institución lo registra al revisar.</p>' +
        '<div class="field-row"><div class="field"><label>1) Carta de fechas (PDF) *</label><input type="file" id="cpCarta" accept="application/pdf,.pdf"></div>' +
        '<div class="field"><label>2) Contrato firmado (PDF) *</label><input type="file" id="cpArch" accept="application/pdf,.pdf"></div></div>' +
        '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="cpOk" style="margin-top:3px;"> <span>Declaro que el contrato que adjunto está firmado por mí y por la empresa.</span></label>' +
        '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" id="cpEnviar" type="button" onclick="cpSubir(' + (devuelto ? 'true' : 'false') + ')">⬆ Enviar mis documentos</button></div>' +
        '<p class="helptext" style="margin:8px 0 0;">Después de enviarlos, la institución verifica tus pagos y revisa los documentos. Te avisamos por correo.</p>' +
      '</div>';
  }
  window.cpAbrirForm = function(){ const f = document.getElementById('cpForm'); if(!f) return; f.style.display = 'block'; f.scrollIntoView({ behavior:'smooth', block:'center' }); };
  window.cpSeguir = function(){ const f = document.getElementById('cpForm'); if(f) f.style.display = 'none'; const x = document.getElementById('estCaCard'); const sig = x && x.querySelector('.ca-sig'); (sig || x).scrollIntoView({ behavior:'smooth', block:'start' }); };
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
      return btn + `<button class="ghost" type="button" onclick="cpAcceso('${esc(x.id)}', false)">🔑 Acceso de la empresa</button> ` + h;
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
        <p class="helptext">Si el NIT o el correo ya existen, se usa la empresa existente (no se duplica).</p>
      </div>
      <label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;margin:10px 0 4px;background:#f2f7fc;border:1px solid #9db9d6;border-radius:10px;padding:10px;"><input type="checkbox" id="cpeAcc" checked style="margin-top:3px;"> <span><b>🔑 Crear también el usuario y la contraseña de la empresa y enviarlos por correo</b><br><span class="helptext">El usuario es el correo de la empresa. Si la empresa ya tenía acceso, no se le cambia la contraseña.</span></span></label>
      <div id="cpeMsg" style="font-size:13px;margin:6px 0;"></div>
      <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" id="cpeX" type="button">Cancelar</button><button class="primary" id="cpeOk" type="button">Guardar empresa</button></div></div>`;
    document.body.appendChild(m);
    const fallo = t=>{ document.getElementById('cpeMsg').innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
    const v = id=>document.getElementById('cpe' + id).value.trim();
    document.getElementById('cpeSel').onchange = function(){ document.getElementById('cpeNueva').style.display = this.value === '__nueva' ? 'block' : 'none'; };
    document.getElementById('cpeX').onclick = ()=>m.remove();
    document.getElementById('cpeOk').onclick = async ()=>{
      const sel = document.getElementById('cpeSel').value, btn = document.getElementById('cpeOk'), conAcc = document.getElementById('cpeAcc').checked;
      if(!sel) return fallo('Elige la empresa o registra una nueva.');
      try{
        let r;
        if(sel === '__nueva'){
          if(v('Razon').length < 3) return fallo('Escribe la razón social.');
          if(v('Nit').length < 5) return fallo('Escribe el NIT.');
          if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('Email'))) return fallo('Escribe un correo electrónico válido.');
          const igual = emp.find(e=>norm(e.razon_social) && norm(e.razon_social) === norm(v('Razon')));
          if(igual && !confirm('Ya existe una empresa llamada «' + igual.razon_social + '». ¿Usar esa en lugar de crear otra?\n\nAceptar = usar la existente · Cancelar = seguir creando la nueva')){ /* sigue creando */ }
          else if(igual){ btn.disabled = true; r = await caRpc('admin_ca_previo_empresa', { p_post: post, p_empresa: igual.id }); m.remove(); toast('Empresa asignada: ' + r.empresa); caAdmPintar(); if(conAcc) cpAcceso(post, false); return; }
          btn.disabled = true;
          r = await caRpc('admin_ca_previo_crear_empresa', { p_post: post, p_razon: v('Razon'), p_nit: v('Nit'), p_email: v('Email'), p_contacto: v('Contacto'), p_telefono: v('Tel'), p_direccion: v('Dir'), p_ciudad: v('Ciudad'), p_sitio: v('Sitio'), p_sena: document.getElementById('cpeSena').checked });
          m.remove(); toast(r.nueva ? 'Empresa registrada y asignada: ' + r.empresa : 'Ya existía: se asignó ' + r.empresa); if(conAcc) setTimeout(()=>cpAcceso(post, false), 300);
        }else{
          btn.disabled = true; r = await caRpc('admin_ca_previo_empresa', { p_post: post, p_empresa: sel }); m.remove(); toast('Empresa asignada: ' + r.empresa); if(conAcc) setTimeout(()=>cpAcceso(post, false), 300);
        }
        caAdmPintar();
      }catch(err){ btn.disabled = false; fallo(err.message + (/does not exist|Could not find/i.test(err.message) ? ' (¿ejecutaste contrato-previo-empresa-institucion-etapa117.sql?)' : '')); }
    };
  };
})();

/* ---------- Institución: usuario y contraseña de la empresa en un solo paso (etapa 149) ----------
   Crea el acceso (si no lo tenía), muestra la contraseña UNA vez y la envía por correo. Requiere contrato-dos-caminos-etapa149.sql. */
async function cpAcceso(post, reiniciar){
  let r;
  try{ r = await caRpc('admin_ca_previo_acceso', { p_post: post, p_reiniciar: !!reiniciar }); }
  catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-dos-caminos-etapa149.sql?)' : ''), true); return; }
  if(!r.nueva){
    if(confirm('«' + r.empresa + '» ya tiene acceso (usuario: ' + r.correo + ').\n\n¿Quieres crearle una contraseña NUEVA y enviársela por correo?\nLa contraseña anterior dejará de servir.')) return cpAcceso(post, true);
    return;
  }
  const url = typeof corUrl === 'function' ? corUrl() : location.origin;
  const texto = 'Hola,\n\nEl Politécnico Campoalto registró a ' + r.empresa + ' en la plataforma de prácticas para gestionar el contrato de aprendizaje de un estudiante.\n\n' +
    'Ingresa en: ' + url + '\nElige «Empresa».\nUsuario: ' + r.correo + '\nContraseña temporal: ' + r.clave + '\n\nTe recomendamos cambiarla después de ingresar. No compartas esta información. Si no esperabas este mensaje, ignóralo.\n\nPolitécnico Campoalto';
  let fallo = null;
  try{ const x = await correoEnviarItems('clave', [{ to: r.correo, asunto: 'Acceso a la plataforma de prácticas - Campoalto', texto }]); if(x && x.errores && x.errores.length) fallo = x.errores[0].error || x.errores[0]; }
  catch(e){ fallo = e.message; }
  const prev = document.getElementById('cpAccModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'cpAccModal'; m.className = 'cor-modal';
  m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:560px;">
    <h3 style="margin:0 0 6px;">🔑 Acceso de la empresa</h3>
    <p style="margin:0 0 8px;"><b>${esc(r.empresa)}</b></p>
    <div class="note-box" style="${fallo ? '' : 'background:#EAF6F0;border-color:#BFE3D0;color:#1E6B4A;'}">${fallo ? '⚠ No se pudo enviar el correo (' + esc(String(fallo)) + '). Entrégale estos datos por otro medio.' : '✉ Se envió el correo con el usuario y la contraseña a ' + esc(r.correo) + '.'}</div>
    <div style="margin:10px 0;font-size:14px;">Usuario: <b>${esc(r.correo)}</b><br>Contraseña temporal: <b style="font-family:monospace;font-size:16px;">${esc(r.clave)}</b><br><span class="helptext">La contraseña se muestra solo ahora; no queda guardada en claro.</span></div>
    <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" id="cpAccCopiar" type="button">Copiar mensaje</button><button class="primary" type="button" onclick="document.getElementById('cpAccModal').remove()">Listo</button></div></div>`;
  document.body.appendChild(m);
  document.getElementById('cpAccCopiar').onclick = ()=>{ try{ navigator.clipboard.writeText(texto); toast('Mensaje copiado'); }catch(_){ toast('No se pudo copiar', true); } };
}
