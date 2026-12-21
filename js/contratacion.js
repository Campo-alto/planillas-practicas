/* ============================= CONTRATO DE APRENDIZAJE =============================
   Fase 1 ESTUDIANTE: inscripción → verificación de pagos (institución) → hoja de vida → postulación.
   Fase 2 EMPRESA:    registro/ingreso → solicitudes (ofertas) → candidatos → entrevistas.
   Fase 3 INSTITUCIÓN: verifica pagos, aprueba empresas (SENA) y ofertas (funciones del programa), confirma contratación.
   Toda la lógica y las reglas de seguridad viven en la base de datos (SQL etapas 9A–9F). */

const CA_DIAS_DECISION = 3;
function caFmt(d){ if(!d) return '—'; const x = new Date(d); return isNaN(x) ? '—' : x.toLocaleDateString('es-CO') + ' ' + x.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}); }
async function caRpc(fn, args){
  if(!requireSupabase()) throw new Error('Sin conexión');
  const { data, error } = await sb.rpc(fn, args||{});
  if(error) throw new Error(error.message);
  // acciones que generan avisos por correo: se envían de inmediato (si falla, la cola los reintenta)
  if(/^(est_ca_contrato_subir|ca_postular|ca_decidir|ca_emp_crear_oferta|ca_emp_tomar|ca_emp_accion|ca_registrar_empresa|admin_ca_(verificar|confirmar|contrato_decidir|empresa_estado|empresa_reenviar|oferta_estado|carta_guardar)|ca_emp_carta_)/.test(fn)){
    try{ sb.functions.invoke('enviar-correo', { body:{ action:'notificar_solicitud' } }).then(()=>{}, ()=>{}); }catch(_){}
  }
  return data;
}
const CA_ESTADO_TXT = { pendiente:'Pendiente', apto:'Apto', no_apto:'No apto', contratado:'Contratado', aprobada:'Aprobada', rechazada:'Rechazada', cerrada:'Cerrada',
  postulado:'Postulado', entrevista:'En entrevista', seleccionado:'Seleccionado (espera confirmación)', rechazada_estudiante:'Rechazada por el estudiante', descartada_empresa:'Descartada por la empresa', liberada:'Liberado por la institución' };
function caChip(e){ const c = {aprobada:'ok',apto:'ok',contratado:'ok',seleccionado:'ok',entrevista:'low',postulado:'low',pendiente:'low',no_apto:'no',rechazada:'no',rechazada_estudiante:'no',descartada_empresa:'no',liberada:'no',cerrada:'low'}[e]||'low';
  return `<span class="ca-chip ca-${c}">${esc(CA_ESTADO_TXT[e]||e)}</span>`; }
function caScreen(id, html){
  let el = document.getElementById(id);
  if(!el){ const any = document.querySelector('.screen'); if(!any) return null; el = document.createElement('div'); el.className = 'screen'; el.id = id; any.parentNode.appendChild(el); }
  el.innerHTML = html; return el;
}
function caMsg(id, txt, ok){ const e = document.getElementById(id); if(e) e.innerHTML = txt ? `<span style="color:var(${ok?'--teal-dark':'--danger'})">${esc(txt)}</span>` : ''; }
function caLista(arr){ return arr || []; }

/* ======================================================================== */
/* FASE 1 · ESTUDIANTE                                                        */
/* ======================================================================== */
let caEst = null, caHv = { formacion:[], experiencia:[] }, caHvEditando = false;

(function(){
  if(typeof organizarPestanasEstudiante !== 'function') return;
  const _cards = cardsEstudiante;
  cardsEstudiante = function(){ const c = _cards(); const e = document.getElementById('estCaCard'); if(e) c.ca = e; return c; };
  const _org = organizarPestanasEstudiante;
  organizarPestanasEstudiante = function(){
    const rec = state.record;
    if(rec && _ca_modalidad(rec.modalidad)){
      if(!document.getElementById('estCaCard')){
        const last = document.getElementById('estMonthTabs'); const host = last ? last.closest('.card') : null;
        if(host){ const d = document.createElement('div'); d.className = 'card'; d.id = 'estCaCard'; host.insertAdjacentElement('afterend', d); }
      }
    }
    _org();
    const bar = document.getElementById('estTabs');
    if(bar && document.getElementById('estCaCard') && !document.getElementById('estTab-ca')){
      const b = document.createElement('button'); b.className = 'tab'; b.id = 'estTab-ca'; b.textContent = 'Contrato de aprendizaje';
      b.onclick = ()=>showEstTab('ca'); bar.appendChild(b);
    }
    // En contrato de aprendizaje, «Mis notas» y «Control y firma» solo existen cuando la institución aceptó el contrato firmado (contratado)
    if(rec && _ca_modalidad(rec.modalidad)){
      if(caGateDoc !== state.documento){ caGateDoc = state.documento; caGateOk = null; }
      if(caGateOk !== true){
        ['notas','control'].forEach(k=>{ const t = document.getElementById('estTab-' + k); if(t) t.remove(); });
        if(estTabActual === 'notas' || estTabActual === 'control') estTabActual = 'ca';
        if(caGateOk === null) caVerGate();
      }
    }
    // "Asignación de práctica no remunerada" solo aplica a Prácticas No Remuneradas: en otras modalidades se oculta
    if(rec && estNoPNR(rec)){ const t = document.getElementById('estTab-asig'); if(t) t.remove(); if(estTabActual==='asig') estTabActual = _ca_modalidad(rec.modalidad) ? 'ca' : 'datos'; }
    showEstTab(estTabActual);
  };
  const _show = showEstTab;
  showEstTab = function(tab){ if((tab === 'notas' || tab === 'control') && state.record && _ca_modalidad(state.record.modalidad) && caGateOk !== true) tab = 'ca'; if(tab === 'asig' && state.record && estNoPNR(state.record)) tab = _ca_modalidad(state.record.modalidad) ? 'ca' : 'datos'; _show(tab); if(tab === 'ca') caCargarEstudiante(); };
})();
var caGateOk = null, caGateDoc = null, caGateBusy = false;
// ¿ya está contratado? (contrato firmado aceptado por la institución, o formalizado en un convenio)
async function caVerGate(){
  if(caGateBusy) return; caGateBusy = true;
  try{ const d = await caRpc('ca_mi_estado', { p_token: state.token }); caEst = d; caGateOk = !!(d && d.aplica && d.inscripcion && d.inscripcion.estado === 'contratado'); }
  catch(_){ caGateOk = false; }
  caGateBusy = false;
  if(caGateOk === true && typeof organizarPestanasEstudiante === 'function') organizarPestanasEstudiante();   // ya puede ver sus notas y firmas
}
function estNoPNR(rec){ return !!(rec && rec.modalidad && typeof esModalidadPNR==='function' && !esModalidadPNR(rec.modalidad)); }
function _ca_modalidad(m){ return /contrato.*aprendizaje/i.test(m||''); }

async function caCargarEstudiante(){
  const el = document.getElementById('estCaCard'); if(!el) return;
  el.innerHTML = '<p class="helptext">Cargando…</p>';
  try{ caEst = await caRpc('ca_mi_estado', { p_token: state.token }); }
  catch(e){ el.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; return; }
  const antes = caGateOk; caGateOk = !!(caEst && caEst.aplica && caEst.inscripcion && caEst.inscripcion.estado === 'contratado');
  if(antes !== true && caGateOk === true && typeof organizarPestanasEstudiante === 'function'){ setTimeout(()=>{ organizarPestanasEstudiante(); showEstTab('ca'); }, 0); }
  caResps = [];
  if(caEst && caEst.aplica && caEst.inscripcion){ try{ caResps = await caRpc('est_ca_respuestas', { p_token: state.token }) || []; }catch(_){ caResps = []; } }
  caContrato = null;
  if(caEst && caEst.postulacion && caEst.postulacion.estado === 'seleccionado'){ try{ caContrato = await caRpc('est_ca_contrato_info', { p_token: state.token }); }catch(_){ caContrato = null; } }
  caRenderEstudiante();
}
var caContrato = null, caResps = [];
function caFechaCorta(t){ try{ return new Date(t).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); }catch(_){ return ''; } }
/* Casilla para que el estudiante responda a la observación de la institución (la respuesta le llega al administrador) */
function caRespHtml(d){
  const i = d && d.inscripcion; if(!i || i.estado === 'contratado') return '';
  const hist = (caResps || []).slice(0, 3).map(r => `<div style="font-size:12.5px;margin-top:4px;white-space:pre-line;"><span class="aud-ref">${esc(caFechaCorta(r.creado))}${r.leida ? ' · ✔ vista por la institución' : ' · enviada'}</span><br>${esc(r.texto)}</div>`).join('');
  return `<div class="note-box" style="margin:10px 0;"><b>💬 Responder a la institución</b>
    <p class="helptext" style="margin:2px 0 6px;">Si ya resolviste la novedad (pagos, notas u otra), escríbelo aquí. Le llega directo a la institución.</p>
    <textarea class="cp-in" id="caRespTxt" rows="3" maxlength="600" placeholder="Ej.: Ya estoy al día con mis pagos y mis notas." style="width:100%;"></textarea>
    <div class="actions-row" style="margin-top:6px;"><button class="primary" onclick="caEnviarResp()">Enviar respuesta</button></div>
    ${hist ? '<div style="margin-top:8px;"><b>Tus últimas respuestas:</b>' + hist + '</div>' : ''}</div>`;
}
async function caEnviarResp(){
  const t = document.getElementById('caRespTxt'); const v = t ? t.value.trim() : '';
  if(v.length < 3) return toast('Escribe tu respuesta antes de enviar.', true);
  try{ await caRpc('est_ca_responder', { p_token: state.token, p_texto: v }); toast('Respuesta enviada a la institución'); caCargarEstudiante(); }
  catch(e){ toast(e.message, true); }
}
function caLeerB64(file){ return new Promise((ok, mal)=>{ const r = new FileReader(); r.onerror = ()=>mal(new Error('No se pudo leer el archivo')); r.onload = ()=>{ const t = String(r.result || ''); ok(t.slice(t.indexOf(',') + 1)); }; r.readAsDataURL(file); }); }
function caContratoEstHtml(){
  const c = caContrato || { estado:'sin_subir' };
  let h = '<div class="note-box" style="margin-top:10px"><b>📄 Contrato firmado</b><br>';
  if(c.estado === 'pendiente') return h + 'Subiste <b>' + esc(c.nombre_archivo || 'el contrato') + '</b>. La institución lo está revisando; cuando lo acepte quedarás contratado y se habilitarán tus planillas.</div>' +
    '<div class="actions-row" style="justify-content:flex-start;"><label class="ghost" style="cursor:pointer;padding:8px 12px;border-radius:8px;">Reemplazar archivo<input type="file" accept="application/pdf,.pdf" style="display:none" onchange="caSubirContrato(this)"></label></div><div id="ctMsg" style="font-size:13px;"></div>';
  h += (c.estado === 'rechazado' ? '<span style="color:var(--danger)"><b>La institución devolvió tu contrato.</b> Motivo: ' + esc(c.observacion || '—') + '</span><br>Corrígelo y súbelo de nuevo (puedes hacerlo aunque el plazo del 1 al 10 ya haya pasado).' :
    'La empresa te seleccionó. Para continuar, sube aquí el <b>contrato firmado por ti y por la empresa</b> (PDF, máximo 3 MB). Cuando la institución lo acepte quedarás contratado y se habilitarán tus planillas de calificaciones.') + '</div>' +
    '<div class="actions-row" style="justify-content:flex-start;"><label class="primary" style="cursor:pointer;padding:9px 14px;border-radius:8px;display:inline-block;">⬆ Subir contrato firmado (PDF)<input type="file" accept="application/pdf,.pdf" style="display:none" onchange="caSubirContrato(this)"></label></div><div id="ctMsg" style="font-size:13px;"></div>';
  return h;
}
async function caSubirContrato(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  const msg = document.getElementById('ctMsg');
  if(!/\.pdf$/i.test(f.name)){ msg.innerHTML = '<span style="color:var(--danger)">El archivo debe ser un PDF.</span>'; inp.value = ''; return; }
  if(f.size > 3 * 1048576){ msg.innerHTML = '<span style="color:var(--danger)">El archivo pesa más de 3 MB. Comprímelo e inténtalo de nuevo.</span>'; inp.value = ''; return; }
  msg.innerHTML = '<span style="color:var(--muted)">Subiendo…</span>';
  try{ await caRpc('est_ca_contrato_subir', { p_token: state.token, p_nombre: f.name, p_base64: await caLeerB64(f) }); toast('Contrato enviado a la institución'); await caCargarEstudiante(); }
  catch(e){ msg.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-firmado-etapa40.sql?)' : '') + '</span>'; inp.value = ''; }
}

/* ---- Lo que ve el estudiante: pasos, «qué sigue» y línea del proceso (también lo usa la vista previa de la institución) ---- */
function caPasosHtml(d){
  const i = d && d.inscripcion;
  const pasos = ['Inscripción','Verificación de pagos','Hoja de vida','Postulación y entrevistas'];
  const paso = !i ? 0 : (i.estado==='pendiente' || i.estado==='no_apto') ? 1 : (!i.hv_completa ? 2 : 3);
  return `<div class="ca-pasos">${pasos.map((p,k)=>`<div class="ca-paso ${k<paso?'hecho':k===paso?'actual':''}"><b>${k+1}</b><span>${p}</span></div>`).join('')}</div>`;
}
function caSiguientePaso(d){
  if(!d || !d.aplica) return null;
  const i = d.inscripcion, p = d.postulacion, nOf = (d.ofertas || []).length;
  if(!i) return { t:'accion', ic:'👉', ti:'Tu siguiente paso: inscribirte', tx:'Pulsa el botón «Inscribirme al proceso». Así la institución verifica tus pagos y te declara apto.' };
  if(i.estado === 'contratado') return { t:'ok', ic:'🎉', ti:'¡Ya estás contratado!', tx:'La institución confirmó tu contrato de aprendizaje. Ya puedes diligenciar tus planillas.' };
  if(i.estado === 'pendiente') return { t:'espera', ic:'⏳', ti:'Debes esperar', tx:'La institución está verificando tus pagos. No tienes que hacer nada por ahora; cuando te declaren apto podrás hacer tu hoja de vida.' };
  if(i.estado === 'no_apto') return { t:'alerta', ic:'⚠️', ti:'Debes comunicarte con la institución', tx:'Por ahora no fuiste declarado apto' + (i.observacion ? ' (' + i.observacion + ')' : '') + '. Comunícate con la institución para resolverlo.' };
  if(!i.hv_completa) return { t:'accion', ic:'👉', ti:'Tu siguiente paso: completar tu hoja de vida', tx:'Llena los campos marcados con * y pulsa «Guardar hoja de vida». Mientras no esté completa, las empresas no te pueden ver y no puedes postularte.' };
  if(p){
    if(p.estado === 'seleccionado') return { t:'accion', ic:'👉', ti:'Tu siguiente paso: subir tu contrato firmado', tx:'La empresa te seleccionó. Sube el PDF del contrato firmado por ti y por la empresa (se recibe del 1 al 10 de cada mes). Cuando la institución lo acepte quedarás contratado.' };
    if(p.estado === 'entrevista') return { t:'espera', ic:'⏳', ti:'Debes esperar: estás en entrevista', tx:'La empresa te llamará o te escribirá. Mantén tu teléfono y correo atentos. No puedes postularte a otra oferta mientras este proceso siga activo.' };
    return { t:'espera', ic:'⏳', ti:'Debes esperar: ya te postulaste', tx:'La empresa está revisando tu hoja de vida. No tienes que hacer nada más. No puedes postularte a otra oferta mientras este proceso siga activo.' };
  }
  if(nOf) return { t:'accion', ic:'👉', ti:'Tu siguiente paso: POSTULARTE a una oferta', tx:'Tu hoja de vida ya está lista, pero todavía NO te has postulado. Elige una de las ofertas de abajo y pulsa el botón «Postularme a esta oferta».' };
  return { t:'espera', ic:'⏳', ti:'Por ahora no hay ofertas para tu programa', tx:'Tu hoja de vida ya está lista. No tienes que hacer nada: cuando una empresa tenga una oferta abierta para tu programa aparecerá aquí con su botón «Postularme». Vuelve a revisar en unos días; las empresas también pueden llamarte a entrevista.' };
}
function caSiguienteHtml(d, vistaAdmin){
  const n = caSiguientePaso(d); if(!n) return '';
  const ob = d.inscripcion && d.inscripcion.estado !== 'no_apto' && d.inscripcion.estado !== 'contratado' ? String(d.inscripcion.observacion || '').trim() : '';
  return `<div class="ca-sig ca-sig-${n.t}"><span class="ca-sig-ic">${n.ic}</span><div><b>${esc(n.ti)}</b><p>${esc(n.tx)}</p>${ob ? `<div class="note-box" style="margin-top:8px;white-space:pre-line;"><b>Observaciones de la institución:</b>\n${esc(ob)}</div>` : ''}</div></div>` + (vistaAdmin ? '' : caRespHtml(d));
}
function caLineaHtml(estado){
  const E = ['postulado','entrevista','seleccionado','contratado'], T = ['Postulado','Entrevista','Seleccionado','Contratado'];
  const k = Math.max(0, E.indexOf(estado));
  return `<div class="ca-linea">${T.map((t,j)=>`<div class="ca-lin ${j<k?'hecho':j===k?'actual':''}"><b>${j<k?'✓':j+1}</b><span>${t}</span></div>`).join('')}</div>`;
}

function caRenderEstudiante(){
  const el = document.getElementById('estCaCard'); const d = caEst;
  let h = '<div class="section-bar teal">Contrato de aprendizaje</div>';
  if(!d || !d.aplica){ el.innerHTML = h + '<p class="helptext">Esta sección es solo para estudiantes de la modalidad contrato de aprendizaje.</p>'; return; }
  const i = d.inscripcion;
  h += caPasosHtml(d) + caSiguienteHtml(d);
  if(!i){
    h += `<p class="helptext">Inscríbete para que la institución verifique que tienes al día los pagos de tu semestre de prácticas y confirme si eres apto para iniciar el proceso de contrato de aprendizaje.</p>
          <div class="actions-row"><button class="primary" onclick="caInscribirme()">Inscribirme al proceso</button></div>`;
  } else if(i.estado==='pendiente'){
    h += `<div class="note-box">⏳ Tu inscripción está en revisión: la institución está verificando tus pagos. Cuando te declaren apto podrás diligenciar tu hoja de vida.</div>`;
  } else if(i.estado==='no_apto'){
    h += `<div class="note-box" style="background:#FBEAE7;border-color:#F0C4BD;color:#8F2A20;">No fuiste declarado apto por ahora.${i.observacion?' <b>Observación:</b> '+esc(i.observacion):''} Comunícate con la institución.</div>`;
  } else if(i.estado==='contratado'){
    h += `<div class="note-box" style="background:#EAF6F0;border-color:#BFE3D0;color:#1E6B4A;">🎉 ¡Tu contrato de aprendizaje fue confirmado por la institución!</div>`;
  } else {
    h += `<div class="note-box" style="background:#EAF6F0;border-color:#BFE3D0;color:#1E6B4A;">✅ La institución te declaró <b>apto</b>${i.pagos?' (pagos verificados)':''}. ${i.hv_completa?'Tu hoja de vida está lista para que las empresas la vean.':'Ahora completa tu hoja de vida para que las empresas puedan tomarte.'}</div>`;
    if(!i.hv_completa || caHvEditando) h += caHvForm(i.hv);
    else h += `<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="caEditarHv()">Editar mi hoja de vida</button></div>` + caProcesoEstudiante(d);
  }
  if(d.historial && d.historial.length){
    h += `<div class="subhead" style="margin-top:18px;">Historial</div><div class="cupos-wrap"><table class="cupos-table" style="min-width:480px"><thead><tr><th>Empresa</th><th>Cargo</th><th>Resultado</th><th>Fecha</th></tr></thead><tbody>${d.historial.map(x=>`<tr><td>${esc(x.empresa)}</td><td>${esc(x.cargo)}</td><td>${caChip(x.estado)}</td><td>${caFmt(x.fecha)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  el.innerHTML = h;
}
async function caInscribirme(){
  try{ await caRpc('ca_inscribirse', { p_token: state.token }); toast('Inscripción enviada'); caCargarEstudiante(); }catch(e){ toast(e.message, true); }
}

/* ---- hoja de vida ---- */
function caEditarHv(){ caHvEditando = true; caRenderEstudiante(); }
function caHvForm(hv){
  hv = hv || {};
  caHv.formacion = (hv.formacion && hv.formacion.length ? hv.formacion : [{titulo:'',institucion:'',anio:''}]).map(x=>({...x}));
  caHv.experiencia = (hv.experiencia||[]).map(x=>({...x}));
  caHv.cursos = (hv.cursos||[]).map(x=>({...x}));
  return `<div class="subhead" style="margin-top:14px;">Mi hoja de vida (la ven las empresas SIN tu nombre, documento ni contacto hasta que te llamen a entrevista)</div>
    <div class="field-row">
      <div class="field"><label>Teléfono *</label><input id="hv-tel" maxlength="30" value="${escapeAttr(hv.telefono||state.record.telefono||'')}"></div>
      <div class="field"><label>Ciudad *</label><input id="hv-ciudad" maxlength="80" value="${escapeAttr(hv.ciudad||'')}"></div>
      <div class="field"><label>Disponibilidad</label><input id="hv-disp" maxlength="200" placeholder="Ej. Inmediata, jornada mañana" value="${escapeAttr(hv.disponibilidad||'')}"></div>
    </div>
    <div class="field"><label>Perfil profesional * (mínimo 30 caracteres)</label><textarea id="hv-perfil" maxlength="1200" rows="3">${esc(hv.perfil||'')}</textarea></div>
    <div class="field"><label>Habilidades y competencias *</label><textarea id="hv-hab" maxlength="600" rows="2">${esc(hv.habilidades||'')}</textarea></div>
    <div class="field-row">
      <div class="field"><label>Idiomas</label><input id="hv-idi" maxlength="200" placeholder="Ej. Inglés básico (A2)" value="${escapeAttr(hv.idiomas||'')}"></div>
      <div class="field"><label>Herramientas y ofimática</label><input id="hv-her" maxlength="300" placeholder="Ej. Excel, Word, software contable" value="${escapeAttr(hv.herramientas||'')}"></div></div>
    <div class="field"><label>Logros o reconocimientos (opcional)</label><textarea id="hv-logros" maxlength="600" rows="2">${esc(hv.logros||'')}</textarea></div>
    <div class="subhead">Formación académica * (mínimo 1)</div><div id="hv-form"></div>
    <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="caHvAgregar('formacion')">+ Agregar formación</button></div>
    <div class="subhead">Cursos y certificaciones (opcional)</div><div id="hv-cur"></div>
    <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="caHvAgregar('cursos')">+ Agregar curso</button></div>
    <div class="subhead">Experiencia (opcional)</div><div id="hv-exp"></div>
    <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="caHvAgregar('experiencia')">+ Agregar experiencia</button></div>
    <div id="hvMsg" style="margin:8px 0;font-size:13px;"></div>
    <div class="actions-row"><button class="primary" onclick="caGuardarHv()">Guardar hoja de vida</button>${caHvEditando?'<button class="ghost" onclick="caHvEditando=false;caRenderEstudiante()">Cancelar</button>':''}</div>`;
}
function caHvPintar(){
  const f = document.getElementById('hv-form'), x = document.getElementById('hv-exp'), cu = document.getElementById('hv-cur'); if(!f||!x) return;
  if(cu) cu.innerHTML = (caHv.cursos||[]).map((r,k)=>`<div class="field-row ca-fila">
    <div class="field"><label>Curso / certificación</label><input maxlength="150" value="${escapeAttr(r.titulo)}" oninput="caHv.cursos[${k}].titulo=this.value"></div>
    <div class="field"><label>Institución</label><input maxlength="150" value="${escapeAttr(r.institucion)}" oninput="caHv.cursos[${k}].institucion=this.value"></div>
    <div class="field" style="max-width:110px"><label>Año</label><input maxlength="10" value="${escapeAttr(r.anio)}" oninput="caHv.cursos[${k}].anio=this.value"></div>
    <button class="danger cp-del" onclick="caHvQuitar('cursos',${k})">Quitar</button></div>`).join('');
  f.innerHTML = caHv.formacion.map((r,k)=>`<div class="field-row ca-fila">
    <div class="field"><label>Título / programa</label><input maxlength="150" value="${escapeAttr(r.titulo)}" oninput="caHv.formacion[${k}].titulo=this.value"></div>
    <div class="field"><label>Institución</label><input maxlength="150" value="${escapeAttr(r.institucion)}" oninput="caHv.formacion[${k}].institucion=this.value"></div>
    <div class="field" style="max-width:110px"><label>Año</label><input maxlength="10" value="${escapeAttr(r.anio)}" oninput="caHv.formacion[${k}].anio=this.value"></div>
    <button class="danger cp-del" onclick="caHvQuitar('formacion',${k})">Quitar</button></div>`).join('');
  x.innerHTML = caHv.experiencia.map((r,k)=>`<div class="field-row ca-fila">
    <div class="field"><label>Cargo</label><input maxlength="150" value="${escapeAttr(r.cargo)}" oninput="caHv.experiencia[${k}].cargo=this.value"></div>
    <div class="field"><label>Empresa</label><input maxlength="150" value="${escapeAttr(r.empresa)}" oninput="caHv.experiencia[${k}].empresa=this.value"></div>
    <div class="field"><label>Periodo</label><input maxlength="60" value="${escapeAttr(r.periodo)}" oninput="caHv.experiencia[${k}].periodo=this.value"></div>
    <div class="field"><label>Descripción</label><input maxlength="400" value="${escapeAttr(r.descripcion)}" oninput="caHv.experiencia[${k}].descripcion=this.value"></div>
    <button class="danger cp-del" onclick="caHvQuitar('experiencia',${k})">Quitar</button></div>`).join('');
}
function caHvAgregar(t){ if(caHv[t].length>=10){ toast('Máximo 10 registros', true); return; } caHv[t].push(t==='experiencia'?{cargo:'',empresa:'',periodo:'',descripcion:''}:{titulo:'',institucion:'',anio:''}); caHvPintar(); }
function caHvQuitar(t,k){ caHv[t].splice(k,1); caHvPintar(); }
async function caGuardarHv(){
  const hv = { telefono: val('hv-tel'), ciudad: val('hv-ciudad'), disponibilidad: val('hv-disp'), perfil: val('hv-perfil'), habilidades: val('hv-hab'), idiomas: val('hv-idi'), herramientas: val('hv-her'), logros: val('hv-logros'),
               cursos: (caHv.cursos||[]).filter(r=>(r.titulo||'').trim()), formacion: caHv.formacion.filter(r=>(r.titulo||'').trim()), experiencia: caHv.experiencia.filter(r=>(r.cargo||'').trim()) };
  try{ const r = await caRpc('ca_guardar_hv', { p_token: state.token, p_hv: hv });
    toast(r && r.completa ? 'Hoja de vida completa: ya puedes postularte' : 'Guardada, pero falta completar los campos obligatorios (*)', !(r&&r.completa));
    caHvEditando = !(r && r.completa); await caCargarEstudiante();
    if(r && r.completa && typeof ntCargar === 'function'){ try{ ntCargar(false); }catch(_){} }   // actualiza la campana con el aviso de postulación
  }catch(e){ caMsg('hvMsg', e.message); }
}
// el <script> dentro de innerHTML no se ejecuta: pintar tras renderizar
(function(){ const _r = caRenderEstudiante; caRenderEstudiante = function(){ _r(); caHvPintar(); }; })();

/* ---- proceso activo / ofertas ---- */
function caProcesoEstudiante(d){
  let h = '';
  const p = d.postulacion;
  if(p){
    h += `<div class="subhead" style="margin-top:14px;">Mi proceso actual</div>${caLineaHtml(p.estado)}
      <div class="ficha-wrap"><table class="ficha-table"><tbody>
        <tr><th>Empresa</th><td>${esc(p.empresa)}</td><th>Cargo</th><td>${esc(p.cargo)}</td></tr>
        <tr><th>Estado</th><td>${caChip(p.estado)}</td><th>Desde</th><td>${caFmt(p.desde)}</td></tr>
        <tr><th>Ciudad / jornada</th><td>${esc(p.ciudad||'—')} · ${esc(p.jornada||'—')}</td><th>Próxima decisión</th><td>${p.estado==='seleccionado'?'—':caFmt(p.proxima_decision)}</td></tr>
        <tr><th>Funciones</th><td colspan="3">${esc(p.funciones)}</td></tr></tbody></table></div>`;
    if(d.__soloVer){ /* vista previa: sin botones */ }
    else if(p.estado==='seleccionado') h += caContratoEstHtml();
    else if(p.puede_decidir) h += `<div class="note-box">Han pasado ${CA_DIAS_DECISION} días hábiles. Puedes <b>seguir esperando</b> a que la empresa avance, o <b>rechazar</b> esta oferta para postularte a otra (no podrás volver a esta empresa).</div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="caDecidir('${p.id}','esperar')">⏳ Seguir esperando ${CA_DIAS_DECISION} días hábiles</button><button class="danger" onclick="caDecidir('${p.id}','rechazar')">✖ Rechazar y buscar otra oferta</button></div>`;
    else h += `<p class="helptext">Podrás decidir si sigues esperando o rechazas esta oferta a partir del <b>${caFmt(p.proxima_decision)}</b>. <span style="color:var(--muted)">(Se cuentan ${CA_DIAS_DECISION} días hábiles: de lunes a viernes, sin festivos, porque las empresas no trabajan esos días.)</span></p>`;
    return h;
  }
  const of = d.ofertas || [];
  h += `<div class="subhead" style="margin-top:14px;">Ofertas disponibles para tu programa</div>`;
  if(!of.length) return h + '<p class="helptext">Por ahora no hay ofertas abiertas para tu programa. Las empresas también pueden llamarte a entrevista.</p>';
  h += `<p class="helptext">Elige UNA oferta y pulsa «Postularme». Solo puedes tener un proceso activo a la vez.</p><div class="ca-ofertas">${of.map(o=>`<div class="ca-oferta">
    <div class="ca-of-top"><b>${esc(o.empresa)}</b><span class="cupo-chip cupo-ok">${o.cupos} ${o.cupos===1?'vacante':'vacantes'}</span></div>
    <div class="ca-of-cargo">${esc(o.cargo)}</div>
    <div class="ca-of-meta">📍 ${esc(o.ciudad||'—')} · 🕒 ${esc(o.jornada||'—')}</div>
    <div class="ca-of-fun">${esc(o.funciones||'')}</div>
    ${d.__soloVer ? '' : `<button class="primary ca-of-btn" onclick="caPostular('${o.id}')">Postularme a esta oferta</button>`}</div>`).join('')}</div>`;
  return h;
}
async function caPostular(id){ if(!confirm('¿Postularte a esta oferta? Solo puedes tener un proceso activo a la vez.')) return;
  try{ await caRpc('ca_postular', { p_token: state.token, p_oferta: id }); toast('Postulación enviada'); caCargarEstudiante(); }catch(e){ toast(e.message, true); } }
async function caDecidir(id, accion){
  if(accion==='rechazar' && !confirm('Si rechazas esta oferta NO podrás volver a postularte a esta empresa. ¿Continuar?')) return;
  try{ await caRpc('ca_decidir', { p_token: state.token, p_post: id, p_accion: accion }); toast(accion==='esperar'?'Seguirás esperando ' + CA_DIAS_DECISION + ' días hábiles más':'Oferta rechazada'); caCargarEstudiante(); }catch(e){ toast(e.message, true); }
}

/* ======================================================================== */
/* FASE 2 · EMPRESA                                                           */
/* ======================================================================== */
function caVolverLoginEmpresa(){ if(typeof goHome==='function') goHome(); else showScreen('screen-role-login'); }

function caGoLogin(){
  caScreen('screen-ca-login', `<button class="linkbtn" onclick="caVolverLoginEmpresa()">← Volver</button>
    <div class="card" style="max-width:460px;margin:14px auto"><div class="section-bar teal">Empresa de contrato de aprendizaje · Ingreso</div>
      <div class="field"><label>Correo</label><input id="caEmail" type="email" autocomplete="username"></div>
      <div class="field"><label>Contraseña</label><input id="caPass" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')caLogin()"></div>
      <div id="caLoginMsg" style="margin:8px 0;font-size:13px;"></div>
      <div class="actions-row"><button class="primary" onclick="caLogin()">Ingresar</button><button class="ghost" onclick="caGoRegistro()">Registrar mi empresa</button></div></div>`);
  if(typeof initPwToggles==='function') initPwToggles();
  showScreen('screen-ca-login');
}
async function caLogin(){ return caLoginCon(val('caEmail'), document.getElementById('caPass').value, 'caLoginMsg', 'caPass'); }
// Ingreso de empresa de contrato de aprendizaje: lleva directo al formulario «Solicitudes de aprendices»
async function caLoginCon(email, pass, msgId, passId){
  if(!email || !pass){ caMsg(msgId,'Escribe correo y contraseña.'); return; }
  try{
    const data = await caRpc('login_role_account', { p_email: email, p_password: pass });
    const limpiar = ()=>{ const el = document.getElementById(passId); if(el) el.value = ''; };
    if(data && data.role === 'empresa' && data.token){   // es una empresa de prácticas (no contrato de aprendizaje): la llevamos a su acceso
      state.token = data.token; state.role = 'empresa'; state.pendingRole = 'empresa';
      state.currentUserNombre = data.nombre || ''; state.currentUserEmail = data.email || email;
      limpiar(); goRole('empresa'); return;
    }
    if(!data || data.role !== 'empresa_ca'){ caMsg(msgId,'Correo o contraseña incorrectos.'); return; }
    state.token = data.token; state.role = 'empresa_ca'; state.pendingRole = 'empresa_ca';
    state.currentUserNombre = data.nombre || ''; state.currentUserEmail = data.email || email;
    limpiar(); caEmpTab = 'ofertas'; caEmpAuto = false;
    await caAbrirPanel(); caIrAlFormulario();
  }catch(e){ caMsg(msgId, e.message); }
}
function caIrAlFormulario(){
  let n = 0; const t = setInterval(()=>{ const f = document.getElementById('ofCargo'); n++;
    if(f){ clearInterval(t); try{ f.scrollIntoView({ behavior:'smooth', block:'center' }); f.focus({ preventScroll:true }); }catch(_){} } else if(n > 20) clearInterval(t); }, 150);
}
function caGoRegistro(){
  caScreen('screen-ca-registro', `<button class="linkbtn" onclick="caVolverLoginEmpresa()">← Volver</button>
    <div class="card" style="max-width:720px;margin:14px auto"><div class="section-bar teal">Registro de empresa · Contrato de aprendizaje</div>
      <p class="helptext">Tu registro quedará <b>pendiente</b> hasta que la institución verifique que la empresa aparece en la plataforma del SENA. Después podrás publicar tus solicitudes de aprendices.</p>
      <div class="field-row">
        <div class="field"><label>Razón social *</label><input id="rgRazon" maxlength="160"></div>
        <div class="field"><label>NIT * (con dígito de verificación)</label><input id="rgNit" maxlength="20" placeholder="900123456-7"></div>
        <div class="field"><label>Persona de contacto</label><input id="rgContacto" maxlength="120"></div>
        <div class="field"><label>Teléfono</label><input id="rgTel" maxlength="40"></div>
        <div class="field"><label>Ciudad</label><input id="rgCiudad" maxlength="80"></div>
        <div class="field"><label>Dirección</label><input id="rgDir" maxlength="160"></div>
        <div class="field"><label>Sitio web</label><input id="rgWeb" maxlength="160"></div>
        <div class="field"><label>Convenio (solo si tu empresa tiene convenio con la institución)</label><input id="rgConvenio" maxlength="160" placeholder="Escribe el nombre del convenio"></div>
        <div class="field"><label>Correo de acceso *</label><input id="rgEmail" type="email" maxlength="120" autocomplete="username"></div>
        <div class="field"><label>Contraseña * (mínimo 8)</label><input id="rgPass" type="password" maxlength="100" autocomplete="new-password"></div>
      </div>
      <label class="lista-chk" style="margin:8px 0"><input type="checkbox" id="rgAcepto"> Autorizo el tratamiento de los datos de la empresa y me comprometo a usar la información de los estudiantes solo para el proceso de selección (Ley 1581 de 2012).</label>
      <div id="rgMsg" style="margin:8px 0;font-size:13px;"></div>
      <div class="actions-row"><button class="primary" onclick="caRegistrar()">Enviar registro</button></div></div>`);
  if(typeof initPwToggles==='function') initPwToggles();
  showScreen('screen-ca-registro');
}
async function caRegistrar(){
  if(!document.getElementById('rgAcepto').checked){ caMsg('rgMsg','Debes aceptar el tratamiento de datos.'); return; }
  try{
    await caRpc('ca_registrar_empresa', { p_email: val('rgEmail'), p_password: document.getElementById('rgPass').value, p_razon: val('rgRazon'), p_nit: val('rgNit'),
      p_contacto: val('rgContacto'), p_telefono: val('rgTel'), p_direccion: val('rgDir'), p_ciudad: val('rgCiudad'), p_sitio: val('rgWeb'), p_convenio: val('rgConvenio') });
    caMsg('rgMsg','Registro enviado. La institución lo revisará; cuando lo apruebe podrás ingresar con tu correo y contraseña.', true);
    document.getElementById('rgPass').value = '';
  }catch(e){ caMsg('rgMsg', e.message); }
}

let caEmpAuto = false;   // true = pestaña elegida automáticamente al ingresar
let caEmp = null, caEmpTab = 'ofertas', caEmpProcesos = [], caEmpCand = null;
async function caAbrirPanel(){
  try{ caEmp = await caRpc('ca_emp_mi', { p_token: state.token }); }
  catch(e){ toast(e.message, true); caSalir(); return; }
  await caCargarConvEmp();
  await caPintarPanel();
}
function caSalir(){ state.caMode = false; if(sb && state.token){ sb.rpc('role_logout', { p_token: state.token }); } if(typeof _ssClear==='function') _ssClear(); state.token = null; state.role = null; state.pendingRole = null; goHome(); }
async function caPintarPanel(){
  const e = caEmp.empresa, aprobada = e.estado === 'aprobada';
  const aviso = aprobada ? '' : `<div class="note-box" style="margin-bottom:12px;">${e.estado==='pendiente'?'⏳ Tu empresa está pendiente de aprobación: la institución verifica que aparezca en la plataforma del SENA.':'✖ Tu empresa no fue aprobada.'}${e.observacion?' <b>Observación:</b> '+esc(e.observacion):''}</div>`;
  caScreen('screen-ca-panel', `<div class="status-strip"><div class="who">Empresa <b>${esc(e.razon_social)}</b> · NIT ${esc(e.nit)} · ${caChip(e.estado)}</div>
      <div class="actions"><button class="danger" onclick="caSalir()">Cerrar sesión</button></div></div>${aviso}
    <div class="tabs"><button class="tab ${caEmpTab==='ofertas'?'active':''}" onclick="caEmpIr('ofertas')">Mis solicitudes</button>
      <button class="tab ${caEmpTab==='cand'?'active':''}" onclick="caEmpIr('cand')">Postulaciones</button>
      <button class="tab ${caEmpTab==='proc'?'active':''}" onclick="caEmpIr('proc')">Procesos</button>
      <button class="tab ${caEmpTab==='plan'?'active':''}" onclick="caEmpIr('plan')">Planillas de calificaciones</button>${caConvVisible() ? `<button class="tab ${caEmpTab==='conv'?'active':''}" onclick="caEmpIr('conv')">Cartas de convenio</button>` : ''}</div>
    <div class="card" id="caEmpBody"></div>`);
  showScreen('screen-ca-panel');
  if(caEmpTab==='ofertas') caPintarOfertas(); else if(caEmpTab==='cand') caPintarCandidatos(); else if(caEmpTab==='plan') await caPintarPlanillas(); else if(caEmpTab==='conv') await caPintarConvenios(); else await caPintarProcesos();
}

/* ---------- Cartas de convenio (empresa) ---------- */
let caEmpConv = null;
async function caCargarConvEmp(){
  caEmpConv = null;
  try{ caEmpConv = await caRpc('ca_emp_convenios', { p_token: state.token }); }catch(_){ caEmpConv = null; }   // si aún no se ejecutó la etapa 43, la pestaña simplemente no aparece
}
function caConvVisible(){ return !!(caEmpConv && caEmp && caEmp.empresa.estado === 'aprobada' && ((caEmpConv.convenios || []).length || caEmpConv.convenio_nombre)); }
function caConvF(d){ if(!d) return '—'; const [y, m, dd] = String(d).slice(0, 10).split('-'); return dd + '/' + m + '/' + y; }
async function caPintarConvenios(){
  await caCargarConvEmp();
  const b = document.getElementById('caEmpBody'); if(!b) return;
  const L = (caEmpConv && caEmpConv.convenios) || [];
  b.innerHTML = '<div class="section-bar teal">Cartas de fechas de tus estudiantes de convenio</div>' +
    (caEmpConv && caEmpConv.convenio_nombre ? '<p class="helptext">Tu convenio: <b>' + esc(caEmpConv.convenio_nombre) + '</b></p>' : '') +
    '<p class="helptext">Aquí aparecen las cartas que la institución dejó disponibles para tu empresa. Descarga la de cada estudiante o todas juntas en un solo PDF.</p>' +
    (L.length ? L.map(c=>{
      const E = c.estudiantes || [];
      return '<div class="subhead" style="margin-top:14px;">' + esc(c.nombre) + (c.ciudad ? ' · ' + esc(c.ciudad) : '') + '</div>' +
        (E.length ? '<div class="actions-row" style="justify-content:flex-start;margin:6px 0;"><button class="primary" onclick="caConvDescargar(\'' + c.id + '\', null)">⬇ Descargar todas (' + E.length + ')</button></div>' +
          '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Documento</th><th>Estudiante</th><th>Programa</th><th>Etapa lectiva</th><th>Etapa productiva</th><th></th></tr></thead><tbody>' +
          E.map(x=>'<tr><td>' + esc(x.documento) + '</td><td>' + esc(x.nombre) + '</td><td>' + esc(x.programa || '') + '</td><td>' + caConvF(x.lectiva_ini) + ' – ' + caConvF(x.lectiva_fin) + '</td><td>' + caConvF(x.prod_ini) + ' – ' + caConvF(x.prod_fin) + '</td><td><button class="ghost" onclick="caConvDescargar(\'' + c.id + '\', \'' + esc(x.documento) + '\')">⬇ Carta</button></td></tr>').join('') + '</tbody></table></div>'
          : '<p class="helptext">Aún no hay cartas disponibles en este convenio. Cuando la institución las deje listas, te avisamos por correo y en la campana.</p>');
    }).join('') : '<p class="helptext">Todavía no hay un convenio asignado a tu empresa. Cuando la institución lo cree y deje disponibles las cartas, aparecerán aquí.</p>');
}
async function caConvDescargar(idConv, doc){
  try{
    if(typeof PDFLib === 'undefined') throw new Error('No cargó la librería de PDF (revisa tu conexión)');
    const c = ((caEmpConv && caEmpConv.convenios) || []).find(x=>x.id === idConv); if(!c) throw new Error('Convenio no encontrado');
    const docs = doc ? [doc] : (c.estudiantes || []).map(x=>x.documento);
    toast('Generando carta(s)…'); const pdfs = [];
    for(const d of docs){
      const r = await caRpc('ca_emp_convenio_carta', { p_token: state.token, p_id: idConv, p_documento: d });
      pdfs.push(await generarCartaFechasPdf(Object.assign({}, r, { fecha: new Date() })));
    }
    let bytes = pdfs[0];
    if(pdfs.length > 1){
      const out = await PDFLib.PDFDocument.create();
      for(const b of pdfs){ const src = await PDFLib.PDFDocument.load(b); (await out.copyPages(src, src.getPageIndices())).forEach(pg=>out.addPage(pg)); }
      bytes = await out.save();
    }
    const nom = String(c.nombre || 'convenio').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'convenio';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    a.download = doc ? 'carta-fechas-' + doc + '.pdf' : 'cartas-fechas-' + nom + '.pdf';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  }catch(e){ toast(e.message, true); }
}
function caEmpIr(t){ caEmpAuto = false; caEmpTab = t; caPintarPanel(); }

async function caPintarOfertas(){
  const body = document.getElementById('caEmpBody'); const aprobada = caEmp.empresa.estado==='aprobada';
  await loadProgramas();
  const progs = (programasCache||[]).map(p=>`<option value="${escapeAttr(p.nombre)}">${esc(p.nombre)}</option>`).join('');
  let h = '<div class="section-bar teal">Solicitudes de aprendices</div>';
  if(aprobada) h += `<div class="subhead">Nueva solicitud</div><div class="field-row">
      <div class="field"><label>Cargo *</label><input id="ofCargo" maxlength="120"></div>
      <div class="field"><label>Programa de formación *</label><select id="ofProg"><option value="">Selecciona…</option>${progs}</select></div>
      <div class="field" style="max-width:110px"><label>Cupos *</label><input id="ofCupos" type="number" min="1" max="200" value="1"></div>
      <div class="field"><label>Ciudad</label><input id="ofCiudad" maxlength="80"></div></div>
    <div class="field"><label>Días de la jornada * (marca los que aplican)</label>
      <div class="ca-dias">${CA_DIAS.map(d=>`<label class="ca-dia"><input type="checkbox" class="ofDia" value="${d}"><span>${d}</span></label>`).join('')}</div>
      <div class="actions-row" style="justify-content:flex-start;margin:4px 0 0"><button type="button" class="ghost cp-del" onclick="caDiasSel('lv')">Lunes a viernes</button><button type="button" class="ghost cp-del" onclick="caDiasSel('ls')">Lunes a sábado</button><button type="button" class="ghost cp-del" onclick="caDiasSel('')">Limpiar</button></div></div>
    <div class="field-row">
      <div class="field" style="max-width:170px"><label>Hora de inicio *</label><input id="ofHi" type="time" value="08:00"></div>
      <div class="field" style="max-width:170px"><label>Hora de fin *</label><input id="ofHf" type="time" value="17:00"></div>
      <div class="field"><label>Nota del horario (opcional)</label><input id="ofNota" maxlength="80" placeholder="Ej. 1 hora de almuerzo"></div></div>
    <div class="field"><label>Funciones que desempeñará el aprendiz * (la institución verificará que correspondan al programa)</label><textarea id="ofFunc" rows="3" maxlength="2000"></textarea></div>
    <div id="ofMsg" style="margin:6px 0;font-size:13px;"></div><div class="actions-row"><button class="primary" onclick="caCrearOferta()">Enviar solicitud a la institución</button></div>`;
  const of = caEmp.ofertas || [];
  h += `<div class="subhead" style="margin-top:16px;">Mis solicitudes</div>` + (of.length ? `<div class="cupos-wrap"><table class="cupos-table" style="min-width:760px"><thead><tr><th>Cargo</th><th>Programa</th><th>Funciones</th><th>Días y horario</th><th class="cp-c">Cupos</th><th class="cp-c">Contratados</th><th>Estado</th><th>Observación</th></tr></thead><tbody>${of.map(o=>`<tr><td><b>${esc(o.cargo)}</b></td><td>${esc(o.programa)}</td><td style="max-width:300px">${esc(o.funciones)}</td><td>${esc(o.jornada||'—')}</td><td class="cp-c">${o.cupos}</td><td class="cp-c">${o.contratados}</td><td>${caChip(o.estado)}</td><td>${esc(o.observacion||'')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="helptext">Aún no has creado solicitudes.</p>');
  body.innerHTML = h;
}
const CA_DIAS = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
function caDiasSel(modo){ document.querySelectorAll('.ofDia').forEach(c=>{ c.checked = modo==='lv' ? CA_DIAS.slice(0,5).includes(c.value) : modo==='ls' ? CA_DIAS.slice(0,6).includes(c.value) : false; }); }
async function caCrearOferta(){
  try{ await caRpc('ca_emp_crear_oferta', { p_token: state.token, p_cargo: val('ofCargo'), p_programa: val('ofProg'), p_funciones: val('ofFunc'), p_cupos: parseInt(val('ofCupos'),10),
      p_dias: [...document.querySelectorAll('.ofDia:checked')].map(x=>x.value).join(','), p_hora_ini: val('ofHi'), p_hora_fin: val('ofHf'), p_nota: val('ofNota'), p_ciudad: val('ofCiudad') });
    toast('Solicitud enviada: queda pendiente de aprobación'); caAbrirPanel();
  }catch(e){ caMsg('ofMsg', e.message); }
}

// Ficha vertical tipo formulario: una fila por dato (etiqueta a la izquierda, valor a la derecha)
function caFila(t, v){ return (v===undefined || v===null || v==='') ? '' : `<div class="ca-f"><dt>${t}</dt><dd>${v}</dd></div>`; }
function caFicha(titulo, chip, filas, acciones){
  return `<div class="ca-form"><div class="ca-form-head"><b>${titulo}</b>${chip||''}</div><dl class="ca-form-body">${filas.join('')}</dl>${acciones?`<div class="ca-acc ca-form-acc">${acciones}</div>`:''}</div>`;
}
function caCandCard(c, acciones, meta){
  meta = meta || {};
  const f = (c.formacion||[]).map(x=>`${esc(x.titulo)}${x.institucion?' · '+esc(x.institucion):''}${x.anio?' ('+esc(x.anio)+')':''}`).join('<br>');
  const x = (c.experiencia||[]).map(y=>`${esc(y.cargo)}${y.empresa?' · '+esc(y.empresa):''}${y.periodo?' ('+esc(y.periodo)+')':''}${y.descripcion?': '+esc(y.descripcion):''}`).join('<br>');
  const cu = (c.cursos||[]).map(y=>esc(y.titulo)+(y.institucion?' · '+esc(y.institucion):'')+(y.anio?' ('+esc(y.anio)+')':'')).join('<br>');
  const contacto = `✉ ${esc(c.correo||'—')}<br>☎ ${esc(c.telefono||'—')}`;
  const filas = [
    caFila('Nombre completo', c.nombre ? '<b>'+esc(c.nombre)+'</b>' : 'Candidato'),
    caFila('Documento', c.documento ? esc(c.documento) : ''),
    caFila('Semestre', esc(c.semestre||'—')), caFila('Ciudad', esc(c.ciudad||'—')),
    caFila('Solicitud', meta.solicitud ? esc(meta.solicitud) : ''), caFila('Origen', meta.origen || ''), caFila('Fecha', meta.fecha || ''),
    caFila('Datos de contacto', contacto), caFila('Carta de fechas', meta.carta || ''),
    caFila('Perfil', esc(c.perfil||'')), caFila('Habilidades', esc(c.habilidades||'—')), caFila('Disponibilidad', esc(c.disponibilidad||'—')),
    caFila('Idiomas', esc(c.idiomas||'')), caFila('Herramientas', esc(c.herramientas||'')),
    caFila('Formación', f||'—'), caFila('Experiencia', x||'—'), caFila('Cursos y certificaciones', cu), caFila('Logros', esc(c.logros||''))];
  return caFicha(c.nombre ? esc(c.nombre) : 'Candidato', meta.chip || `<span class="cupo-jor">Semestre ${esc(c.semestre||'—')}</span>`, filas, acciones);
}
async function caPintarCandidatos(){
  const body = document.getElementById('caEmpBody');
  const aprob = (caEmp.ofertas||[]).filter(o=>o.estado==='aprobada');
  if(caEmp.empresa.estado!=='aprobada' || !aprob.length){ body.innerHTML = '<div class="section-bar teal">Candidatos</div><p class="helptext">Cuando la institución apruebe una de tus solicitudes podrás ver aquí los estudiantes aptos de ese programa y llamarlos a entrevista.</p>'; return; }
  body.innerHTML = `<div class="section-bar teal">Candidatos disponibles</div><div class="field" style="max-width:520px"><label>Solicitud</label><select id="caOfSel" onchange="caCargarCand()">${aprob.map(o=>`<option value="${o.id}">${esc(o.cargo)} — ${esc(o.programa)}</option>`).join('')}</select></div><div id="caCandList"></div>`;
  caCargarCand();
}
async function caCargarCand(){
  const el = document.getElementById('caCandList'); const id = document.getElementById('caOfSel').value; el.innerHTML = '<p class="helptext">Cargando…</p>';
  try{ const list = await caRpc('ca_emp_candidatos', { p_token: state.token, p_oferta: id });
    if(list.length){ el.innerHTML = `<p class="helptext">${list.length} candidato(s) disponible(s). Ves su nombre, correo, teléfono y hoja de vida.</p>` + list.map(c=>caCandCard(c, `<button class="primary" onclick="caTomar('${id}','${c.id}')">Llamar a entrevista</button>`)).join(''); return; }
    let inf = null; try{ inf = await caRpc('ca_emp_candidatos_info', { p_token: state.token, p_oferta: id }); }catch(_){}
    el.innerHTML = `<div class="note-box"><b>Todavía no hay candidatos para esta solicitud.</b> Un estudiante aparece aquí cuando: se inscribió, la institución lo declaró <b>apto</b>, completó su <b>hoja de vida</b>, es del <b>mismo programa</b> de la solicitud y no está en otro proceso.${inf ? `<br><br>Estudiantes del programa — inscritos: <b>${inf.inscritos}</b> · aptos: <b>${inf.aptos}</b> · con hoja de vida completa: <b>${inf.con_hv}</b> · ya en otro proceso: <b>${inf.en_proceso}</b>.` : ''}<br>Los estudiantes también pueden postularse solos a tu solicitud: esos aparecen en la pestaña <b>Procesos</b>.</div>`;
  }catch(e){ el.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; }
}
async function caTomar(of, cand){ try{ await caRpc('ca_emp_tomar', { p_token: state.token, p_oferta: of, p_candidato: cand }); toast('Candidato llamado a entrevista'); caCargarCand(); }catch(e){ toast(e.message, true); caCargarCand(); } }
async function caPintarProcesos(){
  const body = document.getElementById('caEmpBody'); body.innerHTML = '<p class="helptext">Cargando…</p>';
  try{ caEmpProcesos = await caRpc('ca_emp_procesos', { p_token: state.token }); }catch(e){ body.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; return; }
  caCartasEmp = {}; caCartasOk = true;
  try{ (await caRpc('ca_emp_cartas', { p_token: state.token })).forEach(c=>{ caCartasEmp[c.post] = c; }); }catch(e){ caCartasOk = false; }
  const cerrados = ['rechazada_estudiante','descartada_empresa','liberada'];
  const act = caEmpProcesos.filter(p=>!cerrados.includes(p.estado)), cer = caEmpProcesos.filter(p=>cerrados.includes(p.estado));
  const btn = p => {
    const a = [];
    if(p.estado==='postulado') a.push(`<button class="primary" onclick="caAccion('${p.id}','entrevista')">Llamar a entrevista</button>`);
    if(p.estado==='entrevista') a.push(`<button class="primary" onclick="caAccion('${p.id}','seleccionar')">Seleccionar</button>`);
    if(['postulado','entrevista','seleccionado'].includes(p.estado)) a.push(`<button class="danger" onclick="caAccion('${p.id}','descartar')">Descartar</button>`);
    return a.join(' '); };
  const ficha = (p, abiertos)=> caCandCard(p, abiertos ? btn(p) : '', { carta: caCartaEmpHtml(p), solicitud: p.oferta, origen: p.origen==='estudiante'?'Se postuló':'La empresa lo llamó', fecha: caFmt(p.desde), chip: caChip(p.estado) });
  body.innerHTML = '<div class="section-bar teal">Procesos</div>' +
    (act.length ? `<p class="helptext" style="margin:4px 0">${act.length} proceso(s) activo(s)</p><div class="ca-fichas">${act.map(p=>ficha(p,true)).join('')}</div>` : '<p class="helptext">No hay procesos activos.</p>') +
    (cer.length ? `<div class="subhead" style="margin-top:16px;">Cerrados</div><div class="ca-fichas ca-cerrada">${cer.map(p=>ficha(p,false)).join('')}</div>` : '');
}
let caPlanLista = [], caPlanQ = '';
async function caPintarPlanillas(){
  const body = document.getElementById('caEmpBody');
  body.innerHTML = '<p class="helptext">Cargando…</p>';
  try{ caPlanLista = await caRpc('ca_emp_planillas', { p_token: state.token }); }
  catch(e){ body.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; return; }
  if(caEmpAuto){ caEmpAuto = false; if(!(caPlanLista||[]).length){ caEmpTab = 'ofertas'; return caPintarPanel(); } }
  caPlanQ = '';
  body.innerHTML = `<div class="section-bar teal">Planillas de calificaciones de tus aprendices</div><p class="helptext">Se habilitan cuando la institución confirma la contratación del estudiante. Aquí calificas las competencias y diligencias el control mensual, igual que las demás empresas.</p>
    ${caPlanLista.length ? `<div class="field" style="max-width:420px"><label>Buscar por documento, nombre, programa o cargo</label><input id="caPlanBuscar" type="search" placeholder="Escribe para filtrar…" oninput="caPlanFiltrar(this.value)" autocomplete="off"></div>` : ''}
    <div id="caPlanTabla"></div>`;
  caPlanTabla();
}
function caPlanFiltrar(v){ caPlanQ = v; caPlanTabla(); }
function caPlanTabla(){
  const box = document.getElementById('caPlanTabla'); if(!box) return;
  const norm = t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const q = norm(caPlanQ).trim();
  const L = q ? caPlanLista.filter(x=>norm([x.documento,x.nombre,x.programa,x.cargo].join(' ')).includes(q)) : caPlanLista;
  if(!caPlanLista.length){ box.innerHTML = '<p class="helptext">Aún no tienes aprendices contratados. Cuando la institución confirme una contratación, aparecerá aquí con su planilla habilitada.</p>'; return; }
  if(!L.length){ box.innerHTML = '<p class="helptext">Ningún aprendiz coincide con la búsqueda.</p>'; return; }
  box.innerHTML = `<p class="helptext" style="margin:4px 0">${L.length} de ${caPlanLista.length} aprendiz(ces)</p><div class="cupos-wrap"><table class="cupos-table" style="min-width:700px"><thead><tr><th>N.º de documento</th><th>Nombre</th><th>Programa</th><th>Cargo</th><th>Contratado desde</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(x.documento)}</td><td class="cp-prog"><b>${esc(x.nombre)}</b></td><td>${esc(x.programa||'—')}</td><td>${esc(x.cargo||'—')}</td><td>${caFmt(x.desde)}</td><td><button class="primary cp-del" onclick="caAbrirPlanilla('${jsAttr(x.documento)}')">Abrir planilla</button></td></tr>`).join('')}</tbody></table></div>`;
}
// abre la planilla reutilizando la pantalla de empresa (el servidor valida que el estudiante sea de esta empresa)
async function caAbrirPlanilla(doc){
  state.caMode = true; state.role = 'empresa'; state.pendingRole = 'empresa'; state.documento = doc; state.empMonth = state.empMonth||0;
  const rec = await getRecord(doc);
  if(!rec){ state.caMode = false; state.role = 'empresa_ca'; state.pendingRole = 'empresa_ca'; toast('No se pudo abrir la planilla de este estudiante', true); return; }
  state.record = rec; state.isNewRecord = false;
  renderEmpresa();
}
// Empresa que entró con su usuario de planillas y también tiene contrato de aprendizaje (etapa 88): va a su panel de aprendices con la misma sesión
function caIrPanelDesdePlanillas(tab){ state.caHib = true; caVolverPanel(tab); }
function caIrABuscar(){ state.caMode = false; state.role = 'empresa'; state.pendingRole = 'empresa'; state.documento = null; state.record = null; goRole('empresa'); }
function caVolverPanel(tab){ state.caMode = false; state.role = 'empresa_ca'; state.pendingRole = 'empresa_ca'; state.documento = null; state.record = null; caEmpTab = tab || 'plan'; caAbrirPanel(); }
(function(){
  if(typeof switchStudent === 'function'){ const _sw = switchStudent; switchStudent = function(role){ if(state.caMode) return caVolverPanel('plan'); return _sw.apply(this, arguments); }; }
  if(typeof roleLogout === 'function'){ const _rl = roleLogout; roleLogout = function(){ if(state.caMode) return caSalir(); return _rl.apply(this, arguments); }; }
})();
async function caAccion(id, a){
  if(a==='descartar' && !confirm('¿Descartar a este candidato? No podrás volver a tomarlo.')) return;
  try{ await caRpc('ca_emp_accion', { p_token: state.token, p_post: id, p_accion: a }); toast('Listo'); caPintarProcesos(); }catch(e){ toast(e.message, true); }
}
// recargar la sesión de empresa de contrato de aprendizaje tras actualizar la página
window.addEventListener('load', async ()=>{
  try{
    const s = JSON.parse(sessionStorage.getItem('cai_sesion_v1')||'null');
    if(s && s.role==='empresa_ca' && s.token && document.getElementById('screen-role-login') && document.getElementById('screen-empresa') && !state.token){
      state.token = s.token; state.role = 'empresa_ca'; state.pendingRole = 'empresa_ca'; state.currentUserEmail = s.email||'';
      if(s.screen==='screen-empresa' && s.documento && s.ca){ state.empMonth = s.empMonth||0; await caAbrirPlanilla(s.documento); if(!state.caMode){ await caAbrirPanel(); } }
      else await caAbrirPanel();
    }
  }catch(e){}
});

/* ======================================================================== */
/* FASE 3 · INSTITUCIÓN (administrador)                                       */
/* ======================================================================== */
(function(){
  const grid = document.querySelector('#screen-admin-hub .role-grid');
  if(grid && !document.getElementById('caHubCard')){
    const c = document.createElement('div'); c.className = 'role-card empresa'; c.id = 'caHubCard'; c.onclick = caAbrirAdmin;
    c.innerHTML = '<div class="icon">🤝</div><h3>Contrato de aprendizaje</h3><p>Verificar pagos, aprobar empresas y solicitudes, y confirmar contrataciones.</p>';
    grid.appendChild(c);
  }
})();
let caAdmTab = 'ins', caAdmData = {}, caAdmFull = {}, caAdmF = {}, caAdmTimer = null;
// Cada pestaña pertenece a una función con su permiso (roles-permisos-etapa18.sql)
const CA_TAB_PERMISO = { ins:'est_contrato', emp:'emp_ca', ofe:'emp_solicitudes', pro:'est_contrato' };
function caTabPermitida(k){ return typeof puede !== 'function' || puede(CA_TAB_PERMISO[k]); }
async function caAbrirAdmin(){ caAdmTab = ['ins','pro','emp','ofe'].find(caTabPermitida) || 'ins'; await caAdmPintar(); }
async function caAdmPintar(){
  const tabs = [['ins','Inscripciones'],['emp','Empresas'],['ofe','Solicitudes'],['pro','Procesos']].filter(([k])=>caTabPermitida(k));
  if(!caTabPermitida(caAdmTab) && tabs.length) caAdmTab = tabs[0][0];
  caScreen('screen-admin-ca', `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Contrato de aprendizaje</h2><p class="helptext">Tres fases: estudiante → empresa → institución. Aquí validas pagos, empresas (plataforma SENA), funciones del programa y confirmas la contratación.</p>
    <div class="tabs">${tabs.map(([k,t])=>`<button class="tab ${caAdmTab===k?'active':''}" onclick="caAdmTab='${k}';caAdmPintar()">${t}</button>`).join('')}</div><div id="caAdmFiltro"></div><div class="card" id="caAdmBody"><p class="helptext">Cargando…</p></div>`);
  showScreen('screen-admin-ca');
  const fn = { ins:'admin_ca_inscripciones', emp:'admin_ca_empresas', ofe:'admin_ca_ofertas', pro:'admin_ca_postulaciones' }[caAdmTab];
  if(caAdmTab==='pro'){ caCartasAdm = {}; try{ (await caRpc('admin_ca_cartas')).forEach(c=>{ caCartasAdm[c.post] = c; }); }catch(_){} }
  if(caAdmTab==='pro'){ caContratosAdm = {}; try{ (await caRpc('admin_ca_contratos')).forEach(c=>{ caContratosAdm[c.post] = c; }); }catch(_){} try{ (await caRpc('admin_ca_contratos_extra')).forEach(c=>{ if(caContratosAdm[c.post]) Object.assign(caContratosAdm[c.post], { previo:c.previo, carta:c.carta, carta_nombre:c.carta_nombre, carta_tamano:c.carta_tamano, carta_subida:c.carta_subida, carta_por:c.carta_por }); }); }catch(_){} }
  if(caAdmTab==='ins'){ caRespAdm = {}; try{ (await caRpc('admin_ca_respuestas') || []).forEach(r => { (caRespAdm[r.documento] = caRespAdm[r.documento] || []).push(r); }); }catch(_){} }
  try{ caAdmFull[caAdmTab] = await caRpc(fn); }catch(e){ document.getElementById('caAdmBody').innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; return; }
  caAdmFiltroPintar();
  caAdmAplicar();
}

/* ---- Filtro por nombre, número de documento y programa (se aplica a lo que se ve y a lo que se exporta) ---- */
const CA_FILTRO_TXT = {
  ins:{ ph:'Buscar por nombre o número de documento…', campos:x=>[x.nombre, x.documento, x.programa], prog:x=>x.programa },
  emp:{ ph:'Buscar por razón social, NIT, contacto o correo…', campos:x=>[x.razon_social, x.nit, x.contacto, x.email], prog:null },
  ofe:{ ph:'Buscar por empresa o cargo…', campos:x=>[x.empresa, x.cargo, x.programa], prog:x=>x.programa },
  pro:{ ph:'Buscar por nombre, número de documento, empresa o cargo…', campos:x=>[x.nombre, x.documento, x.empresa, x.cargo, x.programa], prog:x=>x.programa } };
function caNorm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function caAdmFiltroPintar(){
  const box = document.getElementById('caAdmFiltro'); if(!box) return;
  const d = CA_FILTRO_TXT[caAdmTab]; if(!d){ box.innerHTML = ''; return; }
  const f = caAdmF[caAdmTab] = caAdmF[caAdmTab] || { q:'', p:'' };
  const progs = d.prog ? [...new Set((caAdmFull[caAdmTab] || []).map(d.prog).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')) : [];
  box.innerHTML = `<div class="ca-filtro"><input type="search" id="caFq" placeholder="${escapeAttr(d.ph)}" value="${escapeAttr(f.q)}" oninput="caAdmFiltrar()" autocomplete="off">
    ${progs.length ? `<select id="caFp" onchange="caAdmFiltrar()"><option value="">Todos los programas</option>${progs.map(x=>`<option value="${escapeAttr(x)}" ${x===f.p?'selected':''}>${esc(x)}</option>`).join('')}</select>` : ''}
    ${caAdmTab === 'ins' ? `<select id="caFr" onchange="caAdmFiltrar()" title="Respuestas de los estudiantes a tus observaciones"><option value="">Respuestas: todas</option><option value="nueva" ${f.r==='nueva'?'selected':''}>💬 Con respuesta nueva (sin leer)</option><option value="leida" ${f.r==='leida'?'selected':''}>✔ Respuesta ya leída</option><option value="sin" ${f.r==='sin'?'selected':''}>Sin respuesta</option></select>` : ''}
    <button class="ghost" type="button" onclick="caAdmLimpiar()">Limpiar</button><span class="ca-filtro-n" id="caFn"></span></div>`;
}
function caAdmFiltrar(){
  const f = caAdmF[caAdmTab] = caAdmF[caAdmTab] || { q:'', p:'' };
  const q = document.getElementById('caFq'), p = document.getElementById('caFp'), r = document.getElementById('caFr');
  f.q = q ? q.value : ''; f.p = p ? p.value : ''; f.r = r ? r.value : '';
  clearTimeout(caAdmTimer); caAdmTimer = setTimeout(caAdmAplicar, 200);
}
function caAdmLimpiar(){ caAdmF[caAdmTab] = { q:'', p:'', r:'' }; caAdmFiltroPintar(); caAdmAplicar(); }
function caAdmAplicar(){
  const tab = caAdmTab, full = caAdmFull[tab] || [], d = CA_FILTRO_TXT[tab], f = caAdmF[tab] || { q:'', p:'' };
  const q = caNorm(f.q).trim();
  const L = full.filter(x => (!q || caNorm(d.campos(x).join(' ')).includes(q)) && (!f.p || !d.prog || d.prog(x) === f.p) && (tab !== 'ins' || !f.r || caRespEstado(x.documento) === f.r));
  caAdmData[tab] = L;
  const n = document.getElementById('caFn'); if(n) n.textContent = (q || f.p || (tab === 'ins' && f.r)) ? L.length + ' de ' + full.length : '';
  if(full.length && !L.length){ const b = caAdmInfo('caAdmBody'); if(b) b.innerHTML = '<p class="helptext">Ningún resultado coincide con el filtro.</p>'; return; }
  ({ ins:caAdmIns, emp:caAdmEmp, ofe:caAdmOfe, pro:caAdmPro })[tab]();
  if(tab === 'emp') caAdmSinAcceso();
}
function caExpBar(){ return `<div class="lista-acc" style="margin:0 0 8px;justify-content:flex-end"><button class="ghost" onclick="caAdmExportar('xlsx')">⬇ Excel</button><button class="ghost" onclick="caAdmExportar('pdf')">⬇ PDF</button></div>`; }
function caAdmExportar(f){
  const L = caAdmData[caAdmTab] || []; if(!L.length){ toast('No hay datos para exportar', true); return; }
  const defs = {
    ins:{ t:'Contrato de aprendizaje - Inscripciones', a:'ca-inscripciones', h:['Documento','Nombre','Programa','Semestre','Estado','Pagos verificados','Hoja de vida','Observación'], r:x=>[x.documento,x.nombre,x.programa,x.semestre,CA_ESTADO_TXT[x.estado],x.pagos?'Sí':'No',x.hv_completa?'Completa':'Pendiente',x.observacion] },
    emp:{ t:'Contrato de aprendizaje - Empresas', a:'ca-empresas', h:['Razón social','NIT','Contacto','Correo','Teléfono','Ciudad','Origen','Estado','SENA','Ficha en Empresas','Contratados'], r:x=>[x.razon_social,x.nit,x.contacto,x.email,x.telefono,x.ciudad,x.origen,CA_ESTADO_TXT[x.estado],x.sena?'Sí':'No',x.ficha||'',x.contratados] },
    ofe:{ t:'Contrato de aprendizaje - Solicitudes', a:'ca-solicitudes', h:['Empresa','Cargo','Programa','Cupos','Ciudad','Jornada','Estado','Funciones'], r:x=>[x.empresa,x.cargo,x.programa,x.cupos,x.ciudad,x.jornada,CA_ESTADO_TXT[x.estado],x.funciones] },
    pro:{ t:'Contrato de aprendizaje - Procesos', a:'ca-procesos', h:['Documento','Estudiante','Programa','Empresa','Cargo','Origen','Estado'], r:x=>[x.documento,x.nombre,x.programa,x.empresa,x.cargo,x.origen,CA_ESTADO_TXT[x.estado]] } }[caAdmTab];
  const rows = L.map(defs.r);
  if(f==='pdf') pdfTablaDescargar({ titulo: defs.t, archivo: defs.a, head: defs.h, rows }); else ieDescargarXlsx(defs.a, defs.h, rows, 'Datos', defs.t);
}
var caRespAdm = {};
function caRespEstado(doc){ const L = caRespAdm[doc]; if(!L || !L.length) return 'sin'; return L.some(r => !r.leida) ? 'nueva' : 'leida'; }
async function caAdmRespTodasLeidas(){
  const docs = (caAdmData.ins || []).map(x => x.documento).filter(d => caRespEstado(d) === 'nueva');
  if(!docs.length){ toast('No hay respuestas nuevas en la lista que se ve'); return; }
  if(!confirm('¿Marcar como leídas las respuestas de ' + docs.length + ' estudiante(s) que se ven en la lista?\n\nHazlo solo si ya las leíste. Cada una queda registrada.')) return;
  let ok = 0; try{ for(const d of docs){ await caRpc('admin_ca_respuesta_leida', { p_documento: d }); ok++; } toast(ok + ' respuesta(s) marcadas como leídas'); }catch(e){ toast('Se marcaron ' + ok + ' de ' + docs.length + '. Error: ' + e.message, true); }
  caAdmPintar();
}
function caRespAdmHtml(doc){
  const L = caRespAdm[doc]; if(!L || !L.length) return '';
  const nueva = L.some(r => !r.leida);
  return `<div class="note-box" style="margin-top:6px;${nueva ? 'background:#FFF6DC;border-color:#F0D98A;' : ''}"><b>💬 Respuesta del estudiante${nueva ? ' · <span style="color:#8A5A00;">Nueva</span>' : ''}</b>` +
    L.slice(0, 3).map(r => `<div style="font-size:12.5px;margin-top:4px;white-space:pre-line;"><span class="aud-ref">${esc(caFechaCorta(r.creado))}${r.leida ? ' · leída' : ''}</span><br>${esc(r.texto)}</div>`).join('') +
    (nueva ? `<div class="actions-row" style="margin-top:6px;"><button class="ghost cp-del" onclick="caAdmRespLeida('${esc(doc)}')">✔ Marcar como leída</button></div>` : '') + '</div>';
}
async function caAdmRespLeida(doc){ try{ await caRpc('admin_ca_respuesta_leida', { p_documento: doc }); caAdmPintar(); }catch(e){ toast(e.message, true); } }
function caAdmInfo(id){ return document.getElementById(id); }

function caAdmIns(){
  const L = caAdmData.ins; const b = caAdmInfo('caAdmBody');
  if(!L.length){ b.innerHTML = '<p class="helptext">Todavía no hay inscripciones.</p>'; return; }
  const nResp = Object.keys(caRespAdm).filter(k => caRespAdm[k].some(r => !r.leida)).length;
  b.innerHTML = caExpBar() + (nResp ? `<div class="note-box" style="margin-bottom:10px;background:#FFF6DC;border-color:#F0D98A;">💬 <b>${nResp}</b> estudiante(s) respondieron a tus observaciones y falta marcarlas como leídas (usa el filtro <b>«Respuestas: con respuesta nueva»</b> de arriba para verlas juntas).<div class="actions-row" style="margin-top:6px;justify-content:flex-start;"><button class="ghost cp-del" onclick="caAdmRespTodasLeidas()">✔ Marcar como leídas las que se ven</button></div></div>` : '') + `<div class="cupos-wrap"><table class="cupos-table ca-tabla" style="min-width:700px"><thead><tr><th>Estudiante</th><th>Programa</th><th class="cp-c">Sem.</th><th>Pagos verificados</th><th>Decisión</th><th>Observación</th><th class="cp-c">Hoja de vida</th><th></th></tr></thead><tbody>${L.map(x=>`<tr>
    <td class="cp-prog"><b>${esc(x.nombre)}</b><br><small>${esc(x.documento)}</small></td><td>${esc(x.programa||'—')}</td><td class="cp-c">${esc(x.semestre||'—')}</td>
    <td><label class="lista-chk"><input type="checkbox" id="ins-p-${x.documento}" ${x.pagos?'checked':''} ${x.estado==='contratado'?'disabled':''}> Pagos al día</label></td>
    <td>${x.estado==='contratado'?caChip('contratado'):`<select class="cp-in ca-dec" id="ins-e-${x.documento}"><option value="pendiente" ${x.estado==='pendiente'?'selected':''}>Pendiente</option><option value="apto" ${x.estado==='apto'?'selected':''}>Apto</option><option value="no_apto" ${x.estado==='no_apto'?'selected':''}>No apto</option></select>`}</td>
    <td class="ca-obs-td"><textarea class="cp-in ca-obs" id="ins-o-${x.documento}" rows="3" maxlength="500" placeholder="• Escribe cada punto en una línea (Enter = nueva viñeta)" oninput="caObsAuto(this)" onfocus="caObsFmt(this,true)" onblur="caObsFmt(this,false)" onkeydown="caObsEnter(event,this)" ${x.estado==='contratado'?'disabled':''}>${esc(x.observacion||'')}</textarea>${caRespAdmHtml(x.documento)}</td>
    <td class="cp-c">${x.hv_completa?'<span class="cupo-chip cupo-ok">Completa</span>':'<span class="cupo-chip cupo-low">Pendiente</span>'}</td>
    <td><div class="ca-acc-col"><button class="ghost cp-del" onclick="caAdmVerComoEst('${x.documento}')">👁 Ver como estudiante</button>${x.estado==='contratado'?'':`<button class="primary cp-del" onclick="caAdmVerificar('${x.documento}')">Guardar</button>`}<button class="ghost cp-del" style="color:var(--danger)" onclick="caAdmEliminar('inscripcion','${x.documento}',${x.estado==='contratado'})">🗑 Eliminar</button></div></td></tr>`).join('')}</tbody></table></div>`;
}
async function caAdmVerificar(doc){
  try{ await caRpc('admin_ca_verificar', { p_documento: doc, p_estado: caAdmInfo('ins-e-'+doc).value, p_pagos: caAdmInfo('ins-p-'+doc).checked, p_obs: caAdmInfo('ins-o-'+doc).value });
    toast('Verificación guardada'); caAdmPintar(); }catch(e){ toast(e.message, true); }
}

function caAdmEmp(){
  const L = caAdmData.emp; const b = caAdmInfo('caAdmBody');
  const form = `<details class="ca-det"><summary>+ Crear empresa con su cuenta de acceso</summary><div class="field-row">
    <div class="field"><label>Razón social *</label><input id="ne-razon" maxlength="160"></div><div class="field"><label>NIT *</label><input id="ne-nit" maxlength="20"></div>
    <div class="field"><label>Correo de acceso *</label><input id="ne-email" type="email"></div><div class="field"><label>Contraseña * (8+)</label><input id="ne-pass" type="password" autocomplete="new-password"></div>
    <div class="field"><label>Contacto</label><input id="ne-cont" maxlength="120"></div><div class="field"><label>Teléfono</label><input id="ne-tel" maxlength="40"></div>
    <div class="field"><label>Ciudad</label><input id="ne-ciu" maxlength="80"></div><div class="field"><label>Dirección</label><input id="ne-dir" maxlength="160"></div></div>
    <label class="lista-chk"><input type="checkbox" id="ne-sena"> Verificada en la plataforma del SENA (queda aprobada)</label>
    <div id="neMsg" style="margin:6px 0;font-size:13px;"></div><div class="actions-row"><button class="primary" onclick="caAdmCrearEmpresa()">Guardar empresa</button></div></details>`;
  const masivo = `<details class="ca-det"><summary>⇪ Importar / exportar empresas en bloque (Excel)</summary>
    <p class="helptext">Descarga la plantilla, llénala con todas las empresas y súbela. Si dejas la contraseña vacía en una empresa nueva, se genera y recibes un Excel con las credenciales. Se enlazan solas con el módulo <b>Empresas</b> por NIT o nombre.</p>
    <div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap"><button class="ghost" onclick="ieDescargarPlantilla('ca_empresas')">📄 Plantilla</button>
      <button class="ghost" onclick="ieExportar('ca_empresas','xlsx')">⬇ Exportar Excel completo</button><button class="ghost" onclick="caAdmPintar()">↻ Actualizar lista</button></div>
    <div style="margin-top:10px"><label style="font-size:13px;font-weight:600">Importar desde Excel (.xlsx):</label><br><input type="file" accept=".xlsx,.xls,.csv" onchange="ieLeerArchivo('ca_empresas', this)" style="margin-top:6px"></div>
    <div id="iePrev-ca_empresas" style="margin-top:10px;font-size:13.5px"></div></details>
    <div id="caSinAcceso"></div>`;
  b.innerHTML = caExpBar() + masivo + form + (L.length ? `<div class="cupos-wrap"><table class="cupos-table ca-tabla" style="min-width:700px"><thead><tr><th>Empresa</th><th>Contacto</th><th>Origen</th><th>Estado</th><th>Plataforma SENA y observación</th><th></th></tr></thead><tbody>${L.map(x=>`<tr>
    <td class="cp-prog"><b>${esc(x.razon_social)}</b><br><small>NIT ${esc(x.nit)} · ${esc(x.ciudad||'')}</small><br><small>${x.ficha?'🔗 Enlazada con Empresas: '+esc(x.ficha):'Sin enlazar a Empresas (se enlaza al aprobarla)'}</small><br><small>${x.ofertas} solicitud(es) · ${x.contratados} contratado(s)</small><br><small>🤝 Convenio: ${x.convenio ? '<b>' + esc(x.convenio) + '</b>' : 'sin convenio'} · <a href="#" onclick="caAdmEmpConvenio('${x.id}', ${JSON.stringify(x.convenio || '').replace(/"/g, '&quot;')});return false;">cambiar</a></small></td><td>${esc(x.contacto||'—')}<br><small>${esc(x.email)} ${esc(x.telefono||'')}</small></td><td>${x.origen==='autoregistro'?'Se registró sola':'Creada por la institución'}</td><td>${caChip(x.estado)}</td>
    <td><label class="lista-chk"><input type="checkbox" id="em-s-${x.id}" ${x.sena?'checked':''}> En plataforma SENA</label><input class="cp-in" style="margin-top:6px" placeholder="Observación" id="em-o-${x.id}" maxlength="500" value="${escapeAttr(x.observacion||'')}"></td>
    <td><div class="ca-acc-col"><button class="ghost cp-del" onclick="caAdmVerComoEmp('${x.id}')">👁 Ver como empresa</button><button class="primary cp-del" onclick="caAdmEmpEstado('${x.id}','aprobada')">Aprobar</button><button class="danger cp-del" onclick="caAdmEmpEstado('${x.id}','rechazada')">Rechazar</button><button class="ghost cp-del" onclick="caAdmEmpEditar('${x.id}')">✏ Editar datos</button><button class="ghost cp-del" style="color:var(--danger)" onclick="caAdmEmpEliminar('${x.id}', ${x.contratados})">🗑 Eliminar</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="helptext">No hay empresas registradas.</p>');
}
async function caAdmEmpConvenio(id, actual){
  const n = prompt('Nombre del convenio de esta empresa (déjalo vacío si no tiene convenio):', actual || ''); if(n === null) return;
  try{ await caRpc('admin_ca_empresa_convenio', { p_id: id, p_nombre: n.trim() }); toast('Convenio actualizado'); caAdmPintar(); }
  catch(e){ toast(e.message, true); }
}
async function caAdmSinAcceso(){
  const box = caAdmInfo('caSinAcceso'); if(!box) return;
  try{
    const L = await caRpc('admin_ca_sin_acceso'); window._caSinAcc = L;
    if(!L.length){ box.innerHTML = ''; return; }
    box.innerHTML = `<div class="note-box" style="margin:10px 0"><b>${L.length} empresa(s) del módulo Empresas con categoría "contrato de aprendizaje" aún no tienen acceso al portal:</b>
      <div class="cupos-wrap"><table class="cupos-table" style="min-width:520px"><tbody>${L.map((x,i)=>`<tr><td class="cp-prog"><b>${esc(x.nombre)}</b><br><small>NIT ${esc(x.nit||'—')} · ${esc(x.ciudad||'')}</small></td><td><button class="primary cp-del" onclick="caAdmPrecargar(${i})">Crear acceso</button></td></tr>`).join('')}</tbody></table></div></div>`;
  }catch(e){ box.innerHTML = ''; }
}
function caAdmPrecargar(i){
  const x = (window._caSinAcc||[])[i]; if(!x) return;
  const set = (id,v)=>{ const el = caAdmInfo(id); if(el) el.value = v||''; };
  set('ne-razon',x.nombre); set('ne-nit',x.nit); set('ne-email',x.correo); set('ne-cont',x.contacto); set('ne-tel',x.telefono); set('ne-ciu',x.ciudad); set('ne-dir',x.direccion);
  set('ne-pass', typeof generarClaveLocal==='function' ? generarClaveLocal() : '');
  const d = caAdmInfo('ne-razon').closest('details'); if(d){ d.open = true; d.scrollIntoView({ behavior:'smooth', block:'center' }); }
  toast('Datos cargados: completa el correo si falta y guarda. Anota la contraseña generada.');
}
async function caAdmEliminar(tipo, id, contratado){
  const d = {
    inscripcion: { rpc:'admin_ca_eliminar_inscripcion', arg:{ p_doc:id }, msg:'¿Eliminar esta inscripción?\n\nSe borran también su hoja de vida y sus postulaciones. El estudiante podrá inscribirse de nuevo.', bloq: contratado ? 'Está contratado: primero quita la contratación en la pestaña Procesos.' : '' },
    oferta:      { rpc:'admin_ca_eliminar_oferta', arg:{ p_id:id }, msg:'¿Eliminar esta solicitud?\n\nSe borran también las postulaciones que tenga en curso.', bloq:'' },
    proceso:     { rpc:'admin_ca_eliminar_postulacion', arg:{ p_id:id }, msg: contratado ? '¿Quitar la contratación de este estudiante?\n\nVuelve a quedar "apto", la solicitud se reabre y la empresa pierde el acceso a su planilla (las notas ya guardadas se conservan).' : '¿Eliminar este proceso?', bloq:'' } }[tipo];
  if(d.bloq){ toast(d.bloq, true); return; }
  if(!confirm(d.msg + '\n\nNo se puede deshacer.')) return;
  try{ await caRpc(d.rpc, d.arg); toast('Eliminado'); caAdmPintar(); }catch(e){ toast(e.message, true); }
}
async function caAdmLiberar(id){
  const m = prompt('¿Liberar a este estudiante de su proceso?\n\nQueda libre ya mismo para postularse a otra empresa, sin esperar los 3 días. El proceso se conserva en el historial y se le avisa al estudiante.\n\nMotivo (opcional):');
  if(m === null) return;
  try{ await caRpc('admin_ca_liberar_postulacion', { p_id: id, p_motivo: m }); toast('Estudiante liberado'); caAdmPintar(); }catch(e){ toast(e.message, true); }
}
async function caAdmEmpEliminar(id, contratados){
  if(contratados > 0){ toast('Tiene estudiantes contratados: no se puede eliminar. Usa Rechazar para bloquear su acceso.', true); return; }
  if(!confirm('¿Eliminar esta empresa del portal de contrato de aprendizaje?\n\nSe borran su acceso, sus solicitudes y los procesos en curso. La ficha en el módulo Empresas se conserva. No se puede deshacer.')) return;
  try{ await caRpc('admin_ca_eliminar_empresa', { p_id: id }); toast('Empresa eliminada'); caAdmPintar(); }catch(e){ toast(e.message, true); }
}
async function caAdmEmpEstado(id, estado){
  const ya = (caAdmData.emp || []).find(e=>e.id === id);
  if(estado === 'aprobada' && ya && ya.estado === 'aprobada'){   // ya estaba aprobada: el estado no cambia, así que se reenvía el aviso
    try{ const r = await caRpc('admin_ca_empresa_reenviar', { p_id: id }); toast('✉ Aviso de aprobación enviado a ' + (r && r.correo || 'la empresa')); }
    catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste reenviar-aviso-empresa-etapa39.sql?)' : ''), true); }
    return;
  }
  try{ await caRpc('admin_ca_empresa_estado', { p_id: id, p_estado: estado, p_sena: caAdmInfo('em-s-'+id).checked, p_obs: caAdmInfo('em-o-'+id).value }); toast('Empresa ' + (estado==='aprobada'?'aprobada':'rechazada')); caAdmPintar(); }catch(e){ toast(e.message, true); }
}
function caAdmEmpEditar(id){
  const x = (caAdmData.emp || []).find(e=>e.id === id); if(!x) return;
  const prev = document.getElementById('ceModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'ceModal'; m.className = 'cor-modal';
  const f = (k, et, v, ml, tipo)=>'<div class="field"><label>' + et + '</label><input id="ce-' + k + '" type="' + (tipo || 'text') + '" maxlength="' + ml + '" value="' + escapeAttr(v || '') + '"></div>';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;"><h3 style="margin:0 0 4px;">Editar datos de la empresa</h3>' +
    '<p class="helptext" style="margin:0 0 10px;">Los cambios también se aplican en el módulo <b>Empresas</b>. El <b>correo</b> es el de ingreso de la empresa: si lo cambia, la empresa debe entrar con el correo nuevo (la contraseña no cambia).</p>' +
    '<div class="field-row">' + f('razon', 'Razón social *', x.razon_social, 160) + f('nit', 'NIT *', x.nit, 30) + f('email', 'Correo de acceso *', x.email, 120, 'email') + f('contacto', 'Persona de contacto', x.contacto, 120) +
    f('tel', 'Teléfono', x.telefono, 40) + f('ciudad', 'Ciudad', x.ciudad, 80) + f('dir', 'Dirección', x.direccion, 200) + '</div>' +
    '<div id="ceMsg" style="margin-top:8px;font-size:13px;"></div>' +
    '<div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="ghost" type="button" onclick="document.getElementById(\'ceModal\').remove()">Cancelar</button><button class="primary" type="button" id="ceGuardar" onclick="caAdmEmpGuardar(\'' + id + '\')">Guardar cambios</button></div></div>';
  document.body.appendChild(m);
}
async function caAdmEmpGuardar(id){
  const g = k=>document.getElementById('ce-' + k).value.trim(), msg = document.getElementById('ceMsg'), btn = document.getElementById('ceGuardar');
  if(g('razon').length < 2 || !g('nit')){ msg.innerHTML = '<span style="color:var(--danger)">Escribe la razón social y el NIT.</span>'; return; }
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g('email'))){ msg.innerHTML = '<span style="color:var(--danger)">Escribe un correo válido.</span>'; return; }
  btn.disabled = true;
  try{
    await caRpc('admin_ca_empresa_editar', { p_id: id, p_datos: { nombre: g('razon'), nit: g('nit'), correo: g('email'), contacto: g('contacto'), telefono: g('tel'), ciudad: g('ciudad'), direccion: g('dir') } });
    document.getElementById('ceModal').remove(); toast('Empresa actualizada'); caAdmPintar();
  }catch(e){ btn.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + esc(e.message) + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste editar-empresa-etapa38.sql?)' : '') + '</span>'; }
}
async function caAdmCrearEmpresa(){
  try{ await caRpc('admin_ca_guardar_empresa', { p_email: val('ne-email'), p_password: caAdmInfo('ne-pass').value, p_razon: val('ne-razon'), p_nit: val('ne-nit'), p_contacto: val('ne-cont'), p_telefono: val('ne-tel'), p_direccion: val('ne-dir'), p_ciudad: val('ne-ciu'), p_sitio: '', p_sena: caAdmInfo('ne-sena').checked });
    toast('Empresa guardada'); caAdmPintar(); }catch(e){ caMsg('neMsg', e.message); }
}

// Funciones de una oferta: lista ordenada con las primeras visibles y el resto plegado
function caFuncHtml(txt){
  const t = String(txt || '').trim();
  if(!t) return '<span class="helptext">Sin funciones</span>';
  let it = t.split(/\s*[•·▪●◦]\s*|\r?\n+/).map(x=>x.trim()).filter(Boolean);
  if(it.length < 2) it = t.split(/(?<=[.;])\s+(?=[A-ZÁÉÍÓÚÑ])/).map(x=>x.trim()).filter(Boolean);
  if(it.length < 2) return '<div class="ca-func-txt">' + esc(t) + '</div>';
  const N = 3, li = a => a.map(x=>'<li>' + esc(x.replace(/[;.]\s*$/, '')) + '</li>').join('');
  return '<ul class="ca-func">' + li(it.slice(0, N)) + '</ul>' +
    (it.length > N ? '<details class="ca-func-mas"><summary>Ver las ' + (it.length - N) + ' restantes</summary><ul class="ca-func">' + li(it.slice(N)) + '</ul></details>' : '') +
    '<span class="ca-func-n">' + it.length + ' funciones</span>';
}

function caAdmOfe(){
  if(!programasCache){ loadProgramas().then(()=>caAdmOfe()); return; }
  const L = caAdmData.ofe; const b = caAdmInfo('caAdmBody');
  const PROGS = (programasCache || []).map(p => p.nombre), progOpts = PROGS.map(n => `<option value="${escapeAttr(n)}">${esc(n)}</option>`).join('');
  if(!L.length){ b.innerHTML = '<p class="helptext">Aún no hay solicitudes de empresas.</p>'; return; }
  b.innerHTML = caExpBar() + `<div class="cupos-wrap"><table class="cupos-table ca-tabla" style="min-width:700px"><thead><tr><th>Empresa</th><th>Cargo / programa</th><th>Funciones</th><th class="cp-c">Cupos</th><th>Estado</th><th>Verificación y observación</th><th></th></tr></thead><tbody>${L.map(x=>`<tr>
    <td class="cp-prog"><b>${esc(x.empresa)}</b><br>${caChip(x.empresa_estado)}</td><td><b>${esc(x.cargo)}</b><br><small>${esc(x.programa)}</small>${PROGS.length && !PROGS.includes(x.programa) ? '<br><span class="aud-ref" style="color:#B24A4A;">⚠ No coincide con ningún programa registrado: los estudiantes no verán esta solicitud. Corrígelo aquí.</span>' : ''}<br><select class="cp-in" id="of-p-${x.id}" style="margin-top:4px;max-width:250px" onchange="caAdmOfPrograma('${x.id}')"><option value="">Cambiar programa…</option>${progOpts}</select></td><td class="ca-func-td">${caFuncHtml(x.funciones)}</td><td class="cp-c">${x.cupos}</td><td>${caChip(x.estado)}</td>
    <td><label class="lista-chk"><input type="checkbox" id="of-f-${x.id}" ${x.funciones_ok?'checked':''}> Funciones corresponden al programa</label><textarea class="cp-in ca-obs" style="margin-top:6px" rows="3" placeholder="• Escribe cada punto en una línea (Enter = nueva viñeta)" id="of-o-${x.id}" maxlength="500" oninput="caObsAuto(this)" onfocus="caObsFmt(this,true)" onblur="caObsFmt(this,false)" onkeydown="caObsEnter(event,this)">${esc(x.observacion||'')}</textarea></td>
    <td><div class="ca-acc-col"><button class="primary cp-del" onclick="caAdmOfEstado('${x.id}','aprobada')">Aprobar</button><button class="danger cp-del" onclick="caAdmOfEstado('${x.id}','rechazada')">Rechazar</button><button class="ghost cp-del" onclick="caAdmOfEstado('${x.id}','cerrada')">Cerrar</button><button class="ghost cp-del" style="color:var(--danger)" onclick="caAdmEliminar('oferta','${x.id}',false)">🗑 Eliminar</button></div></td></tr>`).join('')}</tbody></table></div>`;
}
async function caAdmOfPrograma(id){
  const sel = caAdmInfo('of-p-' + id); const prog = sel.value; if(!prog) return;
  if(!confirm('¿Cambiar el programa de esta solicitud a «' + prog + '»? Los estudiantes de ese programa podrán verla si está aprobada.')){ sel.value = ''; return; }
  try{ await caRpc('admin_ca_oferta_programa', { p_id: id, p_programa: prog }); toast('Programa actualizado'); caAdmPintar(); }catch(e){ sel.value = ''; toast(e.message, true); }
}
async function caAdmOfEstado(id, estado){
  try{ await caRpc('admin_ca_oferta_estado', { p_id: id, p_estado: estado, p_funciones_ok: caAdmInfo('of-f-'+id).checked, p_obs: caAdmInfo('of-o-'+id).value }); toast('Solicitud actualizada'); caAdmPintar(); }catch(e){ toast(e.message, true); }
}

var caAdmVista = 'fichas';
function caAdmSetVista(v){ caAdmVista = v === 'tabla' ? 'tabla' : 'fichas'; try{ localStorage.setItem('caAdmVista', caAdmVista); }catch(_){} caAdmPro(); }
function caAdmVistaBar(){
  return `<div class="lista-acc" style="margin:0 0 8px;justify-content:flex-start;gap:6px;flex-wrap:wrap;"><span class="helptext" style="margin:0 6px 0 0;">Ver como:</span>
    <button class="${caAdmVista==='fichas'?'primary':'ghost'}" onclick="caAdmSetVista('fichas')">🗂 Fichas</button><button class="${caAdmVista==='tabla'?'primary':'ghost'}" onclick="caAdmSetVista('tabla')">▦ Tabla</button>
    <button class="ghost" onclick="if(typeof nrAbrir==='function') nrAbrir(); else toast('Falta subir js/notas-registradas.js', true)">📊 Notas que registraron las empresas</button></div>`;
}
function caAdmAccionesProc(x){
  return (['postulado','entrevista','seleccionado'].includes(x.estado) ? `<button class="primary" onclick="caAdmMarcarContratado('${x.id}')" title="Deja al estudiante como contratado para que se generen sus planillas">✅ Marcar contratado</button> <button class="ghost" onclick="caAdmLiberar('${x.id}')" title="Deja libre al estudiante y conserva el historial">🔓 Liberar</button> ` : '') +
    `<button class="ghost" style="color:var(--danger)" onclick="caAdmEliminar('proceso','${x.id}',${x.estado==='contratado'})">🗑 ${x.estado==='contratado'?'Quitar contratación':'Eliminar'}</button>`;
}
function caAdmProTabla(L){
  const carta = x => { if(!['seleccionado','contratado'].includes(x.estado)) return '—'; const c = caCartasAdm[x.id]; return !c ? 'No solicitada' : (c.lista ? '✅ Lista' : '⏳ Faltan fechas'); };
  const contr = x => { if(x.estado === 'contratado') return '✅ Contratado'; if(x.estado !== 'seleccionado') return '—'; const c = caContratosAdm[x.id]; return !c ? '⏳ Sin contrato' : ({ pendiente:'📄 Por revisar', aceptado:'✅ Aceptado', rechazado:'↩ Devuelto' }[c.estado] || esc(c.estado)); };
  return `<div class="cupos-wrap" style="max-height:70vh;overflow:auto;"><table class="cupos-table" style="overflow:visible!important;"><thead><tr>
    ${['Estudiante','Programa','Empresa','Cargo','Estado','Origen','Fecha','Carta de fechas','Contrato','Acciones'].map(h=>`<th style="position:sticky;top:0;z-index:2;background:var(--teal-50,#E8F0EF);">${h}</th>`).join('')}</tr></thead><tbody>
    ${L.map(x=>`<tr><td><b>${esc(x.nombre)}</b><br><span class="aud-ref">${esc(x.documento)}</span></td><td>${esc(x.programa||'—')}</td><td>${esc(x.empresa)}</td><td>${esc(x.cargo)}</td>
      <td>${caChip(x.estado)}</td><td>${x.origen==='estudiante'?'Se postuló':'La empresa lo llamó'}</td><td class="aud-nw">${caFmt(x.desde)}</td><td>${carta(x)}</td><td>${contr(x)}</td>
      <td><div class="ca-acc-col">${caAdmAccionesProc(x)}${x.estado==='contratado'?'':''}<button class="ghost" onclick="if(typeof nrAbrir==='function') nrAbrir('${x.documento}')">📊 Notas</button>${caContratosAdm[x.id] ? `<button class="ghost" onclick="caAdmVerContrato('${x.id}')">📄 Contrato</button>` : ''}${caContratosAdm[x.id] && caContratosAdm[x.id].carta ? `<button class="ghost" onclick="caAdmVerCarta('${x.id}')">📎 Carta</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;
}
async function caAdmMarcarContratado(id){
  const x = (caAdmData.pro || []).find(y=>y.id === id) || {}; const r = await caFechasModal(id, { titulo:'Marcar como CONTRATADO', motivo:true, nombre:x.nombre,
    texto:'Queda contratado y su empresa ya puede diligenciar la planilla. Se le avisa al estudiante y queda en Auditoría. Si ya había subido el contrato firmado, ese se revisa aparte.', boton:'✅ Marcar contratado' });
  if(!r) return;
  try{
    if(r.ini) await caRpc('admin_ca_fechas_practica', { p_post: id, p_ini: r.ini, p_fin: r.fin });
    await caRpc('admin_ca_marcar_contratado', { p_post: id, p_motivo: r.motivo || '' }); toast('Estudiante marcado como contratado' + (r.ini ? ' · fechas de práctica registradas' : '')); caAdmPintar();
  }catch(e){ toast(e.message, true); }
}
function caAdmPro(){
  try{ const v = localStorage.getItem('caAdmVista'); if(v === 'tabla' || v === 'fichas') caAdmVista = v; }catch(_){}
  const L = caAdmData.pro; const b = caAdmInfo('caAdmBody');
  if(!L.length){ b.innerHTML = '<p class="helptext">Aún no hay postulaciones.</p>'; return; }
  const sel = L.filter(x=>x.estado==='seleccionado').length;
  if(caAdmVista === 'tabla'){
    b.innerHTML = caExpBar() + caAdmVistaBar() + (sel ? `<div class="note-box" style="margin-bottom:10px">📋 <b>${sel}</b> estudiante(s) seleccionado(s). Si la empresa no confirma, usa <b>✅ Marcar contratado</b> para que se generen las planillas.</div>` : '') + caAdmProTabla(L);
    return;
  }
  b.innerHTML = caExpBar() + caAdmVistaBar() + (sel ? `<div class="note-box" style="margin-bottom:10px">📋 <b>${sel}</b> estudiante(s) seleccionado(s) por la empresa. La contratación se confirma al <b>aceptar el contrato firmado</b> que sube cada estudiante, o con <b>✅ Marcar contratado</b> si la empresa no la confirma.</div>` : '') +
    `<div class="ca-fichas">${L.map(x=>caFicha(esc(x.nombre), caChip(x.estado), [
      caFila('Estudiante', '<b>'+esc(x.nombre)+'</b>'), caFila('Documento', esc(x.documento)), caFila('Programa', esc(x.programa||'—')),
      caFila('Empresa', esc(x.empresa)), caFila('Cargo', esc(x.cargo)),
      caFila('Origen', x.origen==='estudiante'?'Se postuló':'La empresa lo llamó'), caFila('Fecha', caFmt(x.desde)), caFila('Carta de fechas', caCartaAdmHtml(x))],
      (['seleccionado','contratado'].includes(x.estado) ? caFechasPracticaHtml(x) + caContratoAdmHtml(x) : '') +
      caGrp('Decisión', caAdmAccionesProc(x) + ` <button class="ghost" onclick="if(typeof nrAbrir==='function') nrAbrir('${x.documento}')">📊 Notas</button>`))).join('')}</div>`;
}
var caContratosAdm = {};
/* ---- Grupos visuales de la ficha y fechas de la práctica ---- */
function caGrp(titulo, cuerpo){ return `<div class="ca-grp"><div class="ca-grp-t">${titulo}</div><div class="ca-grp-b">${cuerpo}</div></div>`; }
function caFechasPracticaHtml(x){
  const c = caCartasAdm[x.id] || {}; const ok = !!(c.prod_ini && c.prod_fin);
  return caGrp('📅 Fechas de la práctica', `<div class="ca-fechas-res ${ok ? 'ok' : 'falta'}">${ok ? `<span><small>Inicio</small><b>${esc(caF(c.prod_ini))}</b></span><span><small>Fin</small><b>${esc(caF(c.prod_fin))}</b></span>` : '<b>Aún sin registrar</b> <small>(inicio y fin de la práctica)</small>'}</div>
    <button class="ghost" onclick="caFechasSolo('${x.id}')">${ok ? '✏ Cambiar fechas' : '📅 Registrar fechas'}</button>`);
}
async function caFechasSolo(id){
  const x = (caAdmData.pro || []).find(y=>y.id === id) || {};
  const r = await caFechasModal(id, { titulo:'Fechas de la práctica', nombre:x.nombre, texto:'Inicio y fin de la etapa productiva. Quedan en la carta de fechas y las ven la empresa y el estudiante.', boton:'Guardar fechas', obligatorias:true });
  if(!r) return;
  try{ await caRpc('admin_ca_fechas_practica', { p_post: id, p_ini: r.ini, p_fin: r.fin }); toast('Fechas de la práctica guardadas'); caAdmPintar(); }catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste fechas-practica-etapa170.sql?)' : ''), true); }
}
/* Cuadro para pedir inicio y fin (y motivo opcional). Devuelve {ini,fin,motivo} o null si cancela */
function caFechasModal(id, o){
  return new Promise(res=>{
    const c = caCartasAdm[id] || {}; const old = document.getElementById('caFmOv'); if(old) old.remove();
    const ov = document.createElement('div'); ov.id = 'caFmOv'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;';
    ov.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:460px;width:100%;padding:18px;box-shadow:0 12px 40px rgba(0,0,0,.3);max-height:92vh;overflow:auto;">
      <h3 style="margin:0 0 4px;">${esc(o.titulo)}</h3>${o.nombre ? `<div class="aud-ref" style="margin-bottom:6px;">${esc(o.nombre)}</div>` : ''}
      <p class="helptext" style="margin:0 0 10px;">${esc(o.texto || '')}</p>
      <div class="ca-carta-fechas" style="margin-bottom:6px;"><label>Inicio de la práctica<input type="date" id="caFmI" value="${esc(c.prod_ini || '')}"></label><label>Fin de la práctica<input type="date" id="caFmF" value="${esc(c.prod_fin || '')}"></label></div>
      <p class="helptext" id="caFmAv" style="margin:0 0 8px;">${o.obligatorias ? 'Las dos fechas son obligatorias.' : 'Si todavía no las tienes, déjalas vacías: podrás registrarlas después en «Fechas de la práctica».'}</p>
      ${o.motivo ? '<label style="display:block;font-size:12.5px;">Motivo / nota (opcional)<input type="text" id="caFmM" maxlength="300" class="cp-in" style="width:100%;"></label>' : ''}
      <div class="actions-row" style="margin-top:12px;justify-content:flex-end;"><button class="ghost" id="caFmNo">Cancelar</button><button class="primary" id="caFmSi">${esc(o.boton || 'Aceptar')}</button></div></div>`;
    document.body.appendChild(ov);
    const fin = v=>{ ov.remove(); res(v); };
    ov.addEventListener('click', e=>{ if(e.target === ov) fin(null); });
    document.getElementById('caFmNo').onclick = ()=>fin(null);
    document.getElementById('caFmSi').onclick = ()=>{
      const i = document.getElementById('caFmI').value, f = document.getElementById('caFmF').value, av = document.getElementById('caFmAv');
      const mal = m=>{ av.textContent = m; av.style.color = 'var(--danger)'; };
      if(o.obligatorias && (!i || !f)) return mal('Escribe las dos fechas.');
      if(!!i !== !!f) return mal('Escribe las dos fechas (inicio y fin) o deja ambas vacías.');
      if(i && f && f < i) return mal('La práctica no puede terminar antes de empezar.');
      const m = document.getElementById('caFmM'); fin({ ini: i || null, fin: f || null, motivo: m ? m.value.trim() : '' });
    };
  });
}
function caContratoAdmHtml(x){
  const c = caContratosAdm[x.id];
  const up = (que, txt) => `<button class="ghost" onclick="caAdmSubir('${x.id}','${que}')">${txt}</button> `;
  const dn = (que, txt) => `<button class="ghost" onclick="caAdmBajar('${x.id}','${que}')">${txt}</button> `;
  if(!c && x.estado === 'contratado') return '<span class="helptext" style="display:block;margin:4px 0;">📄 No hay un contrato firmado registrado en la plataforma (se marcó como contratado sin contrato).</span>';
  if(!c) return '<span class="helptext" style="display:block;margin:4px 0;">⏳ Esperando el contrato firmado del estudiante. También puedes subirlo tú:</span>' + up('contrato', '⬆ Subir contrato');
  const editable = c.estado !== 'aceptado';          // un contrato aceptado no se reemplaza
  const nota = c.previo ? '<span class="helptext" style="display:block;margin:0 0 8px;">📌 Contrato ya firmado antes del módulo (sin hoja de vida ni postulación).' + (c.carta ? '' : ' <b style="color:var(--danger)">Sin carta de fechas.</b>') + '</span>' : '';
  const docC = `<div class="ca-docfila"><span>📄 Contrato</span><div><button class="ghost" onclick="caAdmVerContrato('${x.id}')">Ver</button> ` + dn('contrato', 'Descargar') + (editable ? up('contrato', 'Subir / reemplazar') : '') + '</div></div>';
  const kb = n => n ? (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB') : '';
  const cuando = c.carta_subida ? new Date(c.carta_subida).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
  const detCarta = c.carta ? `<div class="ca-doc-det">✅ <b>${esc(c.carta_nombre || 'carta.pdf')}</b>${c.carta_tamano ? ' · ' + kb(c.carta_tamano) : ''}${cuando ? ' · subida el ' + esc(cuando) : ' · <i>sin fecha registrada (subida antes de este control)</i>'}${c.carta_por ? ' · por ' + (c.carta_por === 'institucion' ? '<b>la institución</b>' : '<b>el estudiante</b>') : ''}</div>` : '<div class="ca-doc-det" style="color:var(--danger);">⚠ Aún no hay carta de fechas cargada.</div>';
  const docL = c.previo ? `<div class="ca-docfila"><span>📎 Carta de fechas</span><div>` + (c.carta ? `<button class="ghost" onclick="caAdmVerCarta('${x.id}')">Ver</button> ` + dn('carta', 'Descargar') : '') + up('carta', c.carta ? 'Reemplazar' : 'Subir carta') + '</div>' + detCarta + '</div>' : '';
  const ver = caGrp('Documentos', nota + docC + docL);
  if(c.estado === 'pendiente') return ver + caGrp('Revisión del contrato', `<button class="primary" onclick="caAdmContratoDecidir('${x.id}', true)">✔ Aceptar y confirmar contratación</button> <button class="danger" onclick="caAdmContratoDecidir('${x.id}', false)">↩ Devolver</button> `);
  if(c.estado === 'rechazado') return ver + caGrp('Revisión del contrato', '<div class="ca-devuelto">↩ <b>Devuelto:</b> ' + esc(c.observacion || '') + '<br><small>Esperando el contrato corregido (o súbelo tú en «Documentos»).</small></div>');
  return ver;
}
/* El administrador sube o descarga el contrato / la carta de fechas del estudiante (PDF, máx. 3 MB; queda en la auditoría) */
function caAdmElegirPdf(){
  return new Promise(res=>{ const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,.pdf'; i.style.display = 'none';
    i.addEventListener('change', ()=>{ res(i.files && i.files[0] || null); i.remove(); }); document.body.appendChild(i); i.click(); });
}
function caAdmPdfOk(f){
  if(!f) return false;
  if(!/\.pdf$/i.test(f.name)){ toast('El archivo debe ser un PDF (.pdf)', true); return false; }
  if(f.size > 3 * 1048576){ toast('El archivo supera el peso máximo de 3 MB', true); return false; }
  if(f.size < 100){ toast('El archivo está vacío o dañado', true); return false; }
  return true;
}
async function caAdmSubir(id, que){
  const f = await caAdmElegirPdf(); if(!caAdmPdfOk(f)) return;
  if(!confirm('¿Subir «' + f.name + '» como ' + (que === 'carta' ? 'carta de fechas' : 'contrato firmado') + ' de este estudiante?' + (que === 'carta' ? ' Reemplaza la carta anterior; el estado del contrato no cambia.' : ' Quedará «por revisar» hasta que lo aceptes.'))) return;
  try{
    const b64 = await caLeerB64(f);
    if(que === 'carta'){
      const { data, error } = await sb.rpc('admin_ca_carta_reemplazar', { p_post: id, p_nombre: f.name, p_base64: b64 });
      if(error) throw new Error(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste carta-fechas-trazabilidad-etapa171.sql?)' : ''));
      alert('✅ Carta de fechas GUARDADA\n\nArchivo: ' + (data && data.nombre || f.name) + '\nTamaño: ' + Math.max(1, Math.round(((data && data.tamano) || f.size) / 1024)) + ' KB\n\nPulsa «Ver» en la carta para comprobarla.');
      caAdmPintar(); return;
    }
    const { error } = await sb.rpc('admin_ca_contrato_subir', { p_post: id, p_nombre: f.name, p_base64: b64 });
    if(error) throw new Error(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste contrato-admin-subir-etapa156.sql?)' : ''));
    toast('Contrato subido'); caAdmPintar();
  }catch(e){ toast(e.message, true); }
}
function caAdmDescargar(data, nombreBase){
  const bin = atob(data.base64), by = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([by], { type: 'application/pdf' })); const a = document.createElement('a');
  a.href = url; a.download = (data.nombre_archivo || nombreBase || 'documento.pdf'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 4000);
}
async function caAdmBajar(id, que){
  try{
    const { data, error } = await sb.rpc(que === 'carta' ? 'admin_ca_contrato_carta_doc' : 'admin_ca_contrato_doc', { p_post: id });
    if(error) throw new Error(error.message); caAdmDescargar(data, que === 'carta' ? 'carta-de-fechas.pdf' : 'contrato.pdf');
  }catch(e){ toast(e.message, true); }
}
function caAdmVerCarta(id){ return spaVisorPdf('Carta de fechas', ()=>sb.rpc('admin_ca_contrato_carta_doc', { p_post: id })); }
function caAdmVerContrato(id){ return spaVisorPdf('Contrato firmado', ()=>sb.rpc('admin_ca_contrato_doc', { p_post: id })); }
async function caAdmContratoDecidir(id, aceptar){
  let obs = '';
  let fechas = null;
  if(aceptar){ const x = (caAdmData.pro || []).find(y=>y.id === id) || {};
    fechas = await caFechasModal(id, { titulo:'Aceptar contrato y confirmar contratación', nombre:x.nombre, texto:'El estudiante quedará contratado y se habilitarán sus planillas de calificaciones.', boton:'✔ Aceptar y confirmar' });
    if(!fechas) return; }
  else { obs = prompt('Motivo para devolver el contrato al estudiante (por ejemplo: falta la firma de la empresa):'); if(obs === null) return; if(obs.trim().length < 5){ toast('Escribe el motivo (mínimo 5 caracteres)', true); return; } }
  try{ if(aceptar && fechas.ini) await caRpc('admin_ca_fechas_practica', { p_post: id, p_ini: fechas.ini, p_fin: fechas.fin });
    await caRpc('admin_ca_contrato_decidir', { p_post: id, p_aceptar: aceptar, p_obs: obs }); toast(aceptar ? 'Contrato aceptado: contratación confirmada y planillas habilitadas' + (fechas.ini ? ' · fechas de práctica registradas' : '') : 'Contrato devuelto al estudiante'); caAdmPintar(); }
  catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste contrato-firmado-etapa40.sql?)' : ''), true); }
}
async function caAdmConfirmar(id){ return caAdmMarcarContratado(id); }

/* ---- Acceso «Empresa»: elegir el tipo de contrato (todas las modalidades) para llevar a cada quien a su lugar ---- */
(function(){
  const LS = 'cai_tipo_empresa';
  const esCA = n => /contrato.*aprendizaje/i.test(String(n || ''));
  const guardado = ()=>{ try{ return localStorage.getItem(LS) || ''; }catch(_){ return ''; } };
  const lista = ()=>{ const l = (typeof MODALIDADES !== 'undefined' && MODALIDADES || []).map(m=>m.nombre).filter(Boolean);
    if(!l.some(esCA)) l.push('Contrato de aprendizaje'); return l; };
  const actualizarLink = ()=>{ const t = document.getElementById('roleTipo'), l = document.getElementById('roleRegLink'); if(t && l) l.style.display = esCA(t.value) ? '' : 'none'; };
  if(typeof goRoleLogin === 'function'){
    const _g = goRoleLogin;
    goRoleLogin = function(role){
      _g.apply(this, arguments);
      let box = document.getElementById('roleTipoBox');
      if(!box){
        const fr = document.querySelector('#screen-role-login .field-row'); if(!fr) return;
        box = document.createElement('div'); box.className = 'field'; box.id = 'roleTipoBox';
        box.innerHTML = '<label>Modalidad de prácticas</label><select id="roleTipo"></select>';
        fr.insertBefore(box, fr.firstChild);
        document.getElementById('roleTipo').addEventListener('change', e=>{ try{ localStorage.setItem(LS, e.target.value); }catch(_){} actualizarLink(); });
        const card = fr.closest('.card');
        const l = document.createElement('div'); l.id = 'roleRegLink'; l.style.cssText = "margin-top:14px;display:none;";
        l.innerHTML = '¿Tu empresa aún no está registrada? <button type="button" class="linkbtn" style="padding:0;" onclick="caGoRegistro()">Registrar mi empresa</button>';
        if(card) card.appendChild(l);
      }
      box.style.display = role === 'empresa' ? '' : 'none';
      if(role === 'empresa'){
        const sel = document.getElementById('roleTipo'), l = lista(), g = guardado();
        sel.innerHTML = l.map(n=>'<option value="' + String(n).replace(/"/g, '&quot;') + '">' + String(n).replace(/</g, '&lt;') + '</option>').join('');
        if(g && l.includes(g)) sel.value = g;
        actualizarLink();
        // vuelve a consultar las modalidades para reflejar al instante lo que el administrador agregó o borró
        if(typeof loadModalidades === 'function') loadModalidades().then(()=>{ const l2 = lista(), cur = sel.value; sel.innerHTML = l2.map(n=>'<option value="' + String(n).replace(/"/g, '&quot;') + '">' + String(n).replace(/</g, '&lt;') + '</option>').join(''); sel.value = l2.includes(cur) ? cur : (l2.includes(guardado()) ? guardado() : l2[0]); actualizarLink(); });
      } else { const rl = document.getElementById('roleRegLink'); if(rl) rl.style.display = 'none'; }
    };
  }
  if(typeof doRoleLogin === 'function'){
    const _d = doRoleLogin;
    doRoleLogin = function(){
      const t = document.getElementById('roleTipo');
      if(state.pendingRole === 'empresa' && t && esCA(t.value)){
        const msg = document.getElementById('roleLoginMsg'); if(msg) msg.innerHTML = '';
        return caLoginCon(document.getElementById('roleEmail').value.trim(), document.getElementById('rolePassword').value, 'roleLoginMsg', 'rolePassword');
      }
      return _d.apply(this, arguments);
    };
  }
})();


/* ---- Institución: ver el proceso tal como lo ve el estudiante (solo lectura) ---- */
async function caAdmVerComoEst(doc){
  let d; try{ d = await caRpc('admin_ca_vista_estudiante', { p_documento: doc }); }catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste ca-vista-estudiante-etapa82.sql?)' : ''), true); return; }
  if(!d || !d.aplica){ toast('Ese estudiante no está en la modalidad contrato de aprendizaje', true); return; }
  d.__soloVer = true;
  const i = d.inscripcion;
  let h = `<div class="note-box" style="background:#EEF3FB;border-color:#C9D8F0;color:#24478F;">👁 <b>Vista de solo lectura.</b> Así ve el estudiante <b>${esc(d.nombre||doc)}</b> (${esc(doc)}) su proceso. Programa: <b>${esc(d.programa||'—')}</b>. No puedes hacer cambios desde aquí.</div>
    <div class="section-bar teal" style="margin-top:12px;">Contrato de aprendizaje</div>` + caPasosHtml(d) + caSiguienteHtml(d, true) +
    (i && (i.estado === 'pendiente' || i.estado === 'apto') ? '<div class="note-box" style="margin-top:12px;"><b>📄 ¿Ya firmaste tu contrato de aprendizaje?</b><p class="helptext" style="margin:6px 0 0;">Esta tarjeta la ve el estudiante aquí, antes de la hoja de vida: si ya firmó antes del módulo, elige la empresa y sube la <b>carta de fechas</b> y el <b>contrato firmado</b> (2 PDF). No necesita hoja de vida ni postularse. Tú los revisas en Contrato de aprendizaje → Procesos.</p></div>' : '');
  if(i && i.estado === 'apto' && i.hv_completa) h += caProcesoEstudiante(d);
  else if(i && i.estado === 'contratado') h += '';
  if(d.ocultas && d.ocultas.length){
    h += `<div class="subhead" style="margin-top:16px;">Solo para la institución: ofertas de su programa que el estudiante NO ve</div>
      <div class="cupos-wrap"><table class="cupos-table" style="min-width:520px"><thead><tr><th>Empresa</th><th>Cargo</th><th>Por qué no la ve</th></tr></thead><tbody>${d.ocultas.map(o=>`<tr><td>${esc(o.empresa)}</td><td>${esc(o.cargo)}</td><td>${esc(o.motivo)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  const m = document.createElement('div'); m.className = 'cor-modal'; m.id = 'caVistaModal';
  m.innerHTML = `<div class="cor-caja" style="max-width:860px;max-height:90vh;overflow:auto;">${h}<div class="actions-row"><button class="primary" onclick="document.getElementById('caVistaModal').remove()">Cerrar vista</button></div></div>`;
  document.body.appendChild(m);
}

/* ---------- «Ver como empresa»: lo que ve la empresa en su panel, solo lectura (requiere ca-vista-empresa-etapa87.sql) ---------- */
let caVE = null, caVETab = 'ofertas';
async function caAdmVerComoEmp(id){
  let d; try{ d = await caRpc('admin_ca_vista_empresa', { p_id: id }); }catch(e){ toast(e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste ca-vista-empresa-etapa87.sql?)' : ''), true); return; }
  caVE = d; caVETab = 'ofertas';
  let m = document.getElementById('caVistaEmpModal'); if(m) m.remove();
  m = document.createElement('div'); m.className = 'cor-modal'; m.id = 'caVistaEmpModal';
  m.innerHTML = '<div class="cor-caja" style="max-width:900px;max-height:90vh;overflow:auto;" id="caVEcaja"></div>';
  m.addEventListener('click', ev=>{ if(ev.target === m) m.remove(); });
  document.body.appendChild(m); caVEPintar();
}
function caVEIr(t){ caVETab = t; caVEPintar(); }
function caVEPintar(){
  const d = caVE, caja = document.getElementById('caVEcaja'); if(!d || !caja) return;
  const e = d.empresa, tabs = [['ofertas','Mis solicitudes'], ['cand','Postulaciones'], ['proc','Procesos'], ['plan','Planillas de calificaciones']];
  if((d.convenios||[]).length || e.convenio_nombre) tabs.push(['conv','Cartas de convenio']);
  let b = '';
  if(caVETab === 'ofertas'){
    const of = d.ofertas || [];
    b = '<div class="section-bar teal">Solicitudes de aprendices</div>' + (of.length ? `<div class="cupos-wrap"><table class="cupos-table" style="min-width:700px"><thead><tr><th>Cargo</th><th>Programa</th><th>Funciones</th><th>Días y horario</th><th class="cp-c">Cupos</th><th class="cp-c">Contratados</th><th>Estado</th></tr></thead><tbody>${of.map(o=>`<tr><td><b>${esc(o.cargo)}</b></td><td>${esc(o.programa)}</td><td>${esc(o.funciones||'')}</td><td>${esc(o.jornada||'')}</td><td class="cp-c">${o.cupos}</td><td class="cp-c">${o.contratados}</td><td>${caChip(o.estado)}${o.observacion?'<br><small>'+esc(o.observacion)+'</small>':''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="helptext">La empresa aún no ha enviado solicitudes.</p>');
  }else if(caVETab === 'cand'){
    const C = d.candidatos || [];
    b = '<div class="section-bar teal">Candidatos disponibles</div>' + (e.estado !== 'aprobada' || !C.length ? '<p class="helptext">La empresa no ve candidatos todavía: necesita estar aprobada y tener al menos una solicitud aprobada por la institución.</p>' :
      C.map(o=>`<div class="subhead" style="margin-top:12px;">${esc(o.cargo)} — ${esc(o.programa)} · ${(o.lista||[]).length} candidato(s) disponible(s)</div>` + ((o.lista||[]).length ? (o.lista).map(c=>caCandCard(c, '')).join('') : '<p class="helptext">Esta solicitud no tiene candidatos disponibles ahora (deben estar aptos, con hoja de vida completa, del mismo programa y sin otro proceso).</p>')).join(''));
  }else if(caVETab === 'proc'){
    const P = d.procesos || [], cer = ['rechazada_estudiante','descartada_empresa','liberada'];
    const act = P.filter(p=>!cer.includes(p.estado)), cerr = P.filter(p=>cer.includes(p.estado));
    const ficha = p => caCandCard(p, '', { solicitud: p.oferta, origen: p.origen==='estudiante'?'Se postuló':'La empresa lo llamó', fecha: caFmt(p.desde), chip: caChip(p.estado) });
    b = '<div class="section-bar teal">Procesos</div>' + (act.length ? `<p class="helptext" style="margin:4px 0">${act.length} proceso(s) activo(s)</p><div class="ca-fichas">${act.map(ficha).join('')}</div>` : '<p class="helptext">No hay procesos activos.</p>') +
      (cerr.length ? `<div class="subhead" style="margin-top:16px;">Cerrados</div><div class="ca-fichas ca-cerrada">${cerr.map(ficha).join('')}</div>` : '');
  }else if(caVETab === 'plan'){
    const L = d.planillas || [];
    b = '<div class="section-bar teal">Planillas de calificaciones de sus aprendices</div>' + (L.length ? `<div class="cupos-wrap"><table class="cupos-table" style="min-width:600px"><thead><tr><th>N.º de documento</th><th>Nombre</th><th>Programa</th><th>Cargo</th><th>Contratado desde</th><th class="cp-c">Meses calificados</th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(x.documento)}</td><td><b>${esc(x.nombre)}</b></td><td>${esc(x.programa||'—')}</td><td>${esc(x.cargo||'—')}</td><td>${caFmt(x.desde)}</td><td class="cp-c">${x.meses_calificados}</td></tr>`).join('')}</tbody></table></div>` : '<p class="helptext">Aún no tiene aprendices contratados.</p>');
  }else{
    const V = d.convenios || [];
    b = '<div class="section-bar teal">Cartas de fechas de sus estudiantes de convenio</div>' + (e.convenio_nombre ? `<p class="helptext">Convenio: <b>${esc(e.convenio_nombre)}</b></p>` : '') +
      (V.length ? V.map(c=>`<div class="subhead" style="margin-top:12px;">${esc(c.nombre)}${c.ciudad?' · '+esc(c.ciudad):''}</div>` + ((c.estudiantes||[]).length ? `<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Documento</th><th>Estudiante</th><th>Programa</th><th>Estado</th></tr></thead><tbody>${c.estudiantes.map(x=>`<tr><td>${esc(x.documento)}</td><td>${esc(x.nombre)}</td><td>${esc(x.programa||'')}</td><td>${esc(x.estado||'')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="helptext">Sin cartas disponibles.</p>')).join('') : '<p class="helptext">Sin convenio asignado.</p>');
  }
  caja.innerHTML = `<div class="note-box" style="background:#EEF3FB;border-color:#C9D8F0;color:#24478F;">👁 <b>Vista de solo lectura.</b> Así ve la empresa <b>${esc(e.razon_social)}</b> (NIT ${esc(e.nit)}) su panel. No se puede hacer ninguna acción desde aquí.</div>
    <div class="status-strip" style="margin-top:10px;"><div class="who">Empresa <b>${esc(e.razon_social)}</b> · NIT ${esc(e.nit)} · ${caChip(e.estado)}</div></div>
    <div class="tabs">${tabs.map(([k,n])=>`<button class="tab ${caVETab===k?'active':''}" onclick="caVEIr('${k}')">${n}</button>`).join('')}</div>
    <div class="card">${b}</div>
    <div class="actions-row"><button class="primary" onclick="document.getElementById('caVistaEmpModal').remove()">Cerrar vista</button></div>`;
}

// el cuadro de observación crece al escribir para que se alcance a leer todo el texto
function caObsAuto(el){ el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 260) + 'px'; }

// Observaciones con viñetas: cada línea empieza con «• » y Enter crea la siguiente viñeta
function caObsFmt(el, enfoque){
  const L = String(el.value || '').split('\n').map(t=>t.replace(/^\s*[•\-\*]\s*/, '').trimEnd());
  let v = L.filter(t=>t.trim()).map(t=>'• ' + t).join('\n');
  if(enfoque){ v = v ? v + '\n• ' : '• '; }
  if(el.value !== v) el.value = v;
  caObsAuto(el);
  if(enfoque){ try{ el.setSelectionRange(el.value.length, el.value.length); }catch(_){} }
}
function caObsEnter(ev, el){
  if(ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  ev.preventDefault();
  const a = el.selectionStart, b = el.selectionEnd, v = el.value;
  const linea = v.slice(v.lastIndexOf('\n', a - 1) + 1, a);
  if(/^\s*•\s*$/.test(linea)){ return; }          // línea de viñeta vacía: no crea otra
  el.value = v.slice(0, a) + '\n• ' + v.slice(b);
  el.selectionStart = el.selectionEnd = a + 3;
  caObsAuto(el);
}

/* ---------- La empresa corrige y reenvía una solicitud RECHAZADA (etapa 119) ----------
   Requiere oferta-corregir-etapa119.sql. Solo aparece en solicitudes con estado «rechazada». La misma solicitud vuelve a «pendiente». */
(function(){
  const _pintar = caPintarOfertas;
  caPintarOfertas = async function(){
    await _pintar.apply(this, arguments);
    try{
      const of = (caEmp && caEmp.ofertas) || [], filas = document.querySelectorAll('#caEmpBody table.cupos-table tbody tr');
      of.forEach((o, i)=>{
        if(o.estado !== 'rechazada' || !filas[i]) return;
        const td = filas[i].lastElementChild; if(!td) return;
        td.insertAdjacentHTML('beforeend', '<div style="margin-top:6px;"><button type="button" class="primary cp-del" onclick="caCorregirOferta(\'' + o.id + '\')">✏ Corregir y reenviar</button></div>');
      });
    }catch(_){}
  };
  window.caCorregirOferta = async function(id){
    const o = ((caEmp && caEmp.ofertas) || []).find(x=>x.id === id); if(!o) return;
    await loadProgramas();
    const progs = (programasCache || []).map(p=>p.nombre); if(o.programa && !progs.includes(o.programa)) progs.unshift(o.programa);
    const dias = String(o.dias || (o.jornada || '').split(' · ')[0] || '').split(',').map(s=>s.trim());
    const nota = String(o.jornada || '').split(' · ').slice(2).join(' · ');
    const prev = document.getElementById('caCorrModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'caCorrModal'; m.className = 'cor-modal';
    m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:720px;max-height:92vh;overflow:auto;">
      <h3 style="margin:0 0 6px;">✏ Corregir solicitud</h3>
      <div class="note-box" style="background:#FBEAE7;border-color:#F0C4BD;color:#8F2A20;margin-bottom:10px;"><b>Motivo del rechazo:</b> ${esc(o.observacion || 'La institución no indicó un motivo.')}</div>
      <div class="field-row"><div class="field"><label>Cargo *</label><input id="coCargo" maxlength="120" value="${escapeAttr(o.cargo || '')}"></div>
        <div class="field"><label>Programa de formación *</label><select id="coProg">${progs.map(p=>`<option value="${escapeAttr(p)}"${p === o.programa ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></div></div>
      <div class="field-row"><div class="field" style="max-width:110px"><label>Cupos *</label><input id="coCupos" type="number" min="1" max="200" value="${Number(o.cupos) || 1}"></div>
        <div class="field"><label>Ciudad</label><input id="coCiudad" maxlength="80" value="${escapeAttr(o.ciudad || '')}"></div></div>
      <div class="field"><label>Días de la jornada *</label><div class="ca-dias">${CA_DIAS.map(d=>`<label class="ca-dia"><input type="checkbox" class="coDia" value="${d}"${dias.includes(d) ? ' checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      <div class="field-row"><div class="field" style="max-width:170px"><label>Hora de inicio *</label><input id="coHi" type="time" value="${escapeAttr(o.hora_inicio || '08:00')}"></div>
        <div class="field" style="max-width:170px"><label>Hora de fin *</label><input id="coHf" type="time" value="${escapeAttr(o.hora_fin || '17:00')}"></div>
        <div class="field"><label>Nota del horario (opcional)</label><input id="coNota" maxlength="80" value="${escapeAttr(nota)}"></div></div>
      <div class="field"><label>Funciones que desempeñará el aprendiz * (corrígelas según el motivo del rechazo)</label><textarea id="coFunc" rows="5" maxlength="2000">${esc(o.funciones || '')}</textarea></div>
      <div id="coMsg" style="margin:6px 0;font-size:13px;"></div>
      <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" type="button" id="coX">Cancelar</button><button class="primary" type="button" id="coOk">Reenviar a la institución</button></div></div>`;
    document.body.appendChild(m);
    document.getElementById('coX').onclick = ()=>m.remove();
    document.getElementById('coOk').onclick = async ()=>{
      const b = document.getElementById('coOk'); b.disabled = true;
      try{
        await caRpc('ca_emp_corregir_oferta', { p_token: state.token, p_oferta: id, p_cargo: val('coCargo'), p_programa: document.getElementById('coProg').value, p_funciones: val('coFunc'), p_cupos: parseInt(val('coCupos'), 10),
          p_dias: [...document.querySelectorAll('.coDia:checked')].map(x=>x.value).join(','), p_hora_ini: val('coHi'), p_hora_fin: val('coHf'), p_nota: val('coNota'), p_ciudad: val('coCiudad') });
        m.remove(); toast('Solicitud corregida y reenviada: queda pendiente de revisión'); caAbrirPanel();
      }catch(e){ b.disabled = false; caMsg('coMsg', e.message + (/does not exist|Could not find/i.test(e.message) ? ' (¿ejecutaste oferta-corregir-etapa119.sql?)' : '')); }
    };
  };
})();
