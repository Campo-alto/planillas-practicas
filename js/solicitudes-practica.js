function spaPuede(m){ return typeof puede !== 'function' || puede(m); }
/* ============================= SOLICITUDES DE PRÁCTICA (encargado) + DOCUMENTOS POR MODALIDAD =============================
   1) Bandeja: las solicitudes que envían los estudiantes (modalidad + datos + documentos en PDF). Se revisa cada documento
      (✔ aprobado / ✖ devuelto con motivo) y se APRUEBA (la modalidad y los datos pasan al estudiante), se DEVUELVE para que
      corrija o se RECHAZA. En cada caso el estudiante recibe un correo.
   2) Documentos por modalidad: la lista de documentos que debe subir el estudiante en cada modalidad, si es obligatorio
      y el peso máximo de cada PDF.
   Requiere solicitud-practica-etapa24.sql. Para los correos: correos-etapa21.sql y la función «enviar-correo». */

let spaEstado = 'enviada', spaFilas = [], spaDet = null, spaPref = null;

function spaPantalla(id){
  let el = document.getElementById(id);
  if(!el){
    const ref = document.getElementById('screen-admin-hub') || document.querySelector('.screen'); if(!ref) return null;
    el = document.createElement('div'); el.className = 'screen'; el.id = id; ref.parentNode.appendChild(el);
  }
  return el;
}
const spaF = iso => iso ? new Date(iso).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false }) : '—';
const spaTam = b => b >= 1048576 ? (b/1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b/1024)) + ' KB';
function spaChip(e){
  const m = { ok:['cor-enviado','Aprobado'], rechazado:['cor-error','Devuelto'], pendiente:['cor-pendiente','Por revisar'],
              borrador:['cor-pendiente','Borrador'], enviada:['cor-pendiente','En revisión'], devuelta:['cor-error','Devuelta'],
              aprobada:['cor-enviado','Aprobada'], rechazada:['cor-error','Rechazada'], revision_fin:['cor-pendiente','Verificación financiera y académica'] }[e] || ['cor-pendiente', e];
  return `<span class="cor-est ${m[0]}">${m[1]}</span>`;
}
const SPA_ETQ = { programa:'Programa', sede:'Sede', semestre:'Semestre', periodo:'Periodo', jornada:'Jornada', telefono:'Teléfono',
  lugar_nombre:'Lugar de prácticas', lugar_direccion:'Dirección', lugar_ciudad:'Ciudad', lugar_contacto:'Contacto', lugar_telefono:'Tel. contacto', lugar_correo:'Correo contacto',
  exp_entidad:'Empresa / entidad', exp_cargo:'Cargo', exp_tiempo:'Tiempo de experiencia', exp_contacto:'Jefe / contacto', exp_telefono:'Tel. contacto', exp_correo:'Correo contacto' };

/* ---------------------------------------------------------------- BANDEJA */
async function abrirSolicitudesPractica(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-solprac'); if(!el) return;
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Solicitudes de práctica</h2>
    <p class="helptext" style="text-align:justify;">Aquí llegan las solicitudes de los estudiantes con su modalidad, sus datos y sus documentos en PDF. Revisa cada documento y luego <b>aprueba</b> (el estudiante queda con su modalidad y sigue con su planilla), <b>devuelve</b> para que corrija o <b>rechaza</b>.</p>
    <div class="card">
      <div class="aud-filtros">
        <div class="field"><label>Estado</label><select id="spaEstado" onchange="spaConsultar()"><option value="enviada">En revisión</option><option value="devuelta">Devueltas</option><option value="revision_fin">Verificación financiera y académica</option><option value="borrador">En borrador</option><option value="aprobada">Aprobadas</option><option value="rechazada">Rechazadas</option><option value="">Todas</option></select></div>
        <div class="field"><label>Modalidad</label><select id="spaModal" onchange="spaConsultar()"><option value="">Todas las modalidades</option></select></div>
        <div class="field aud-ancho"><label>Buscar (documento, nombre o modalidad)</label><input type="search" id="spaTexto" maxlength="80" onkeydown="if(event.key==='Enter')spaConsultar()"></div>
      </div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="spaConsultar()">Consultar</button></div>
      <div id="spaResumen" class="lista-cuenta" style="margin-top:10px;"></div>
      <div id="spaTabla"><p style="color:var(--muted)">Cargando…</p></div>
    </div>`;
  showScreen('screen-admin-solprac');
  const _pref = spaPref || ((typeof puede === 'function' && !puede('ing_sol_ver') && !puede('ing_sol_revisar') && !puede('ing_sol_resolver') && (puede('est_verif_fin') || puede('ing_ver_decidir'))) ? 'revision_fin' : null); spaPref = null;
  if(_pref){ const q = document.getElementById('spaEstado'); if(q) q.value = _pref; }
  spaCargarModalidades();
  spaConsultar();
}
async function spaCargarModalidades(){
  const sel = document.getElementById('spaModal'); if(!sel) return;
  try{ const r = await sb.from('modalidades').select('nombre').order('nombre'); (r.data || []).forEach(x=>{ const o = document.createElement('option'); o.value = x.nombre; o.textContent = x.nombre; sel.appendChild(o); }); }catch(_){}
}
async function spaConsultar(){
  const t = document.getElementById('spaTabla'); if(!t) return;
  spaEstado = document.getElementById('spaEstado').value; const q = document.getElementById('spaTexto').value.trim();
  const mod = (document.getElementById('spaModal') || {}).value || '';
  const { data, error } = await sb.rpc('admin_sol_pr_lista', { p_estado: spaEstado || null, p_texto: (q || mod) || null, p_limite: 200, p_offset: 0 });
  if(error){ t.innerHTML = '<p style="color:var(--danger)">' + esc(error.message) + ' (¿ejecutaste solicitud-practica-etapa24.sql?)</p>'; return; }
  spaFilas = (data.filas || []).filter(f=>!mod || f.modalidad === mod); const r = data.resumen || {};
  document.getElementById('spaResumen').textContent = (r.enviada||0) + ' en revisión · ' + (r.revision_fin||0) + ' en verificación financiera/académica · ' + (r.devuelta||0) + ' devueltas · ' + (r.aprobada||0) + ' aprobadas · ' + (r.rechazada||0) + ' rechazadas · ' + (r.borrador||0) + ' en borrador' + (mod ? ' · mostrando ' + spaFilas.length + ' de «' + mod + '»' : '');
  if(!spaFilas.length){ t.innerHTML = '<p style="color:var(--muted);font-size:13.5px;">No hay solicitudes con estos filtros.</p>'; return; }
  t.innerHTML = '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Enviada</th><th>Estudiante</th><th>Modalidad</th><th>Documentos</th><th>Estado</th><th></th></tr></thead><tbody>' +
    spaFilas.map(s=>`<tr><td class="aud-nw">${spaF(s.enviada_en || s.creado)}</td>
      <td><b>${esc(s.nombre || '')}</b><br><span class="aud-ref">Doc. ${esc(s.documento)}</span></td>
      <td>${esc(s.modalidad)}</td>
      <td class="aud-nw">${s.subidos} subidos · ${s.requeridos} obligatorios</td>
      <td>${spaChip(s.estado)}${s.resuelta_por ? '<div class="aud-ref">' + esc(s.resuelta_por) + ' · ' + spaF(s.resuelta_en) + '</div>' : ''}</td>
      <td class="aud-nw"><button class="primary" style="padding:5px 10px;font-size:12px;" onclick="spaDetalle('${esc(s.id)}')">${s.estado === 'enviada' || s.estado === 'revision_fin' ? 'Revisar' : 'Ver'}</button></td></tr>`).join('') + '</tbody></table></div>';
}

/* ---------------------------------------------------------------- DETALLE / REVISIÓN */
async function spaDetalle(id){
  const el = spaPantalla('screen-admin-solprac-det'); if(!el) return;
  el.innerHTML = '<p class="helptext">Cargando…</p>'; showScreen('screen-admin-solprac-det');
  const { data, error } = await sb.rpc('admin_sol_pr_detalle', { p_id: id });
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="abrirSolicitudesPractica()">← Volver</button><p style="color:var(--danger)">' + esc(error.message) + '</p>'; return; }
  spaDet = data; spaPintarDetalle();
}
function spaPintarDetalle(){
  const el = document.getElementById('screen-admin-solprac-det'), d = spaDet; if(!el || !d) return;
  const s = d.solicitud, e = d.estudiante, rev = s.estado === 'enviada', revDoc = ['enviada', 'revision_fin', 'devuelta'].includes(s.estado) && spaPuede('ing_sol_revisar'), ver = s.estado === 'revision_fin' && spaPuede('ing_ver_decidir'), pRes = spaPuede('ing_sol_resolver');
  const datos = Object.keys(s.datos || {}).map(k=>`<tr><td><b>${esc(SPA_ETQ[k] || k)}</b></td><td>${esc(s.datos[k])}</td></tr>`).join('');
  const docs = d.requisitos.map(r=>{
    const x = r.doc;
    return `<tr><td><b>${esc(r.nombre)}</b><div class="aud-ref">${r.obligatorio ? 'Obligatorio' : 'Opcional'} · máx. ${esc(r.max_mb)} MB</div></td>
      <td>${x ? esc(x.nombre_archivo) + '<div class="aud-ref">' + spaTam(x.tamano) + ' · ' + spaF(x.subido_en) + '</div>' : '<span style="color:var(--danger)">' + (r.obligatorio ? 'Falta' : 'No subido') + '</span>'}</td>
      <td>${x ? spaChip(x.estado) + (x.observacion ? '<div class="aud-ref">' + esc(x.observacion) + '</div>' : '') : ''}</td>
      <td class="aud-nw">${x ? `<button class="ghost" style="padding:5px 10px;font-size:12px;" onclick="spaVerDoc('${esc(s.id)}','${esc(r.id)}')">👁 Vista previa</button>
        ${revDoc ? `<button class="primary" style="padding:5px 10px;font-size:12px;" title="Aprobar documento" onclick="spaMarcar('${esc(r.id)}','ok')">✔</button>
        <button class="danger" style="padding:5px 10px;font-size:12px;" title="Devolver documento" onclick="spaMarcar('${esc(r.id)}','rechazado')">✖</button>` : ''}` : ''}</td></tr>`;
  }).join('');
  el.innerHTML = `<button class="linkbtn" onclick="abrirSolicitudesPractica()">← Volver a la bandeja</button>
    <h2 style="margin:12px 0 4px;">${esc(e.nombre || s.documento)} · ${spaChip(s.estado)}</h2>
    <p class="helptext">Documento ${esc(s.documento)} · ${esc(e.correo || 'sin correo')} · Modalidad solicitada: <b>${esc(s.modalidad)}</b>${s.enviada_en ? ' · Enviada ' + spaF(s.enviada_en) : ''}</p>
    ${s.observacion ? `<div class="note-box"><b>Observación:</b> ${esc(s.observacion)}</div>` : ''}
    <div class="card"><div class="section-bar deep">Datos del estudiante</div>${datos ? '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Dato</th><th>Valor</th></tr></thead><tbody>' + datos + '</tbody></table></div>' : '<p class="helptext">Sin datos.</p>'}</div>
    <div class="card"><div class="section-bar deep">Documentos</div>
      <div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Documento</th><th>Archivo</th><th>Revisión</th><th></th></tr></thead><tbody>${docs || '<tr><td colspan="4">Esta modalidad no tiene documentos.</td></tr>'}</tbody></table></div>
      ${revDoc ? '<p class="helptext" style="margin-top:8px;">Marca ✔ (aprobado) o ✖ (devuelto, con motivo) en cada documento. Luego resuelve la solicitud.</p>' : ''}</div>
    ${s.estado === 'revision_fin' ? `<div class="card" style="border:2px solid #E0B84A;"><div class="section-bar deep">Segunda revisión · Verificación financiera y académica</div>
      <p class="helptext" style="text-align:justify;">Los documentos ya fueron aprobados${s.docs_por ? ' por <b>' + esc(s.docs_por) + '</b>' : ''}${s.docs_en ? ' el ' + spaF(s.docs_en) : ''}. Antes de que el estudiante pueda asignarse, confirma que está <b>al día en lo financiero (pagos) y en lo académico (notas)</b>.</p>
      ${s.verif_obs ? `<div class="note-box"><b>Última nota:</b> ${esc(s.verif_obs)}${s.verif_por ? ' · ' + esc(s.verif_por) : ''}</div>` : ''}
      ${ver ? `<label class="lista-chk"><input type="checkbox" id="spaVFin" ${s.verif_financiera ? 'checked' : ''}> <b>Financiero:</b> el estudiante está al día en sus pagos</label>
      <label class="lista-chk"><input type="checkbox" id="spaVAca" ${s.verif_academica ? 'checked' : ''}> <b>Académico:</b> el estudiante está al día en sus notas / procesos académicos</label>
      <div class="field" style="margin-top:8px;"><label>Observación (obligatoria si lo dejas pendiente o lo rechazas)</label><textarea id="spaVObs" class="ca-obs" rows="3" maxlength="300" placeholder="Ej.: debe ponerse al día con la cuota de octubre"></textarea></div>
      <div class="actions-row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;">
        <button class="primary" onclick="spaVerificar('aprobar')">✔ Está al día: aprobar</button>
        <button class="ghost" onclick="spaVerificar('pendiente')">⏸ Dejar pendiente</button>
        <button class="danger" onclick="spaVerificar('rechazar')">✖ Rechazar (cierra el proceso)</button></div>`
      : '<p class="helptext"><b>Tu rol no tiene habilitada la verificación financiera y académica.</b> Esta solicitud la confirma otra persona.</p>'}</div>` : ''}
    ${rev && s.modalidad && !/contrato.*aprendizaje/i.test(s.modalidad) ? spaPanelParalelo(s) : ''}
    ${rev && pRes ? `<div class="actions-row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;">
      <button class="primary" onclick="spaResolver('aprobar')">Aprobar solicitud</button>
      <button class="ghost" onclick="spaResolver('devolver')">Devolver para corregir</button></div>` : ''}
    ${s.estado === 'rechazada' && spaPuede('ing_sol_reabrir') ? `<div class="card" style="border:2px solid #0E7C86;"><div class="section-bar deep">↩ Reabrir y restablecer el proceso</div>
      <p class="helptext" style="text-align:justify;">Una solicitud rechazada no tiene por qué quedar cerrada. Reábrela para que el estudiante <b>continúe</b>: conserva sus datos y sus documentos. Al reabrirla se le avisa y queda registrado en la auditoría.</p>
      <div class="field"><label>¿A dónde vuelve la solicitud?</label><select id="spaReDest"><option value="revision_fin">Verificación financiera y académica (documentos ya aprobados)</option><option value="enviada">En revisión de documentos</option><option value="devuelta">Devuelta al estudiante para que corrija y continúe</option></select></div>
      <div class="field"><label>Indicación para el estudiante (obligatoria)</label><textarea id="spaReObs" class="ca-obs" rows="3" maxlength="300" placeholder="Ej.: ya radicaste la mensualidad; tu solicitud sigue su proceso"></textarea></div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="primary" onclick="spaReabrir()">↩ Reabrir solicitud</button></div></div>` : ''}`;
}
async function spaReabrir(){
  const s = spaDet.solicitud, nombre = spaDet.estudiante.nombre || s.documento;
  const dest = document.getElementById('spaReDest').value, obs = ((document.getElementById('spaReObs') || {}).value || '').trim();
  if(!obs){ toast('Escribe la indicación para el estudiante', true); return; }
  if(!confirm('¿Reabrir la solicitud de ' + nombre + '? El estudiante recibirá un aviso y podrá continuar.')) return;
  const { error } = await sb.rpc('admin_sol_pr_reabrir', { p_id: s.id, p_destino: dest, p_obs: obs });
  if(error){ toast(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste reabrir-solicitud-practica-etapa140.sql?)' : ''), true); return; }
  toast('Solicitud reabierta: el estudiante ya puede continuar.'); spaDetalle(s.id);
}
/* Vista previa dentro de la plataforma (se dibuja en pantalla; sin botón de descargar ni imprimir) */
async function spaVerDoc(id, req){
  const nombre = (spaDet.requisitos.find(r=>r.id === req) || {}).nombre || 'Documento';
  return spaVisorPdf(nombre, ()=>sb.rpc('admin_sol_pr_doc', { p_id: id, p_requisito: req }));
}
async function spaMarcar(req, estado){
  let obs = '';
  if(estado === 'rechazado'){ obs = prompt('¿Por qué devuelves este documento? (el estudiante lo verá)', ''); if(obs === null) return; if(!obs.trim()){ toast('Escribe el motivo', true); return; } }
  const { error } = await sb.rpc('admin_sol_pr_revisar', { p_id: spaDet.solicitud.id, p_requisito: req, p_estado: estado, p_obs: obs });
  if(error){ toast(error.message, true); return; }
  await spaDetalle(spaDet.solicitud.id);
}
async function spaEnviarCorreo(to, asunto, texto){
  if(!to) return 'El estudiante no tiene correo registrado.';
  if(typeof correoEnviarItems !== 'function') return 'El envío de correos no está instalado (falta correos.js).';
  try{ const r = await correoEnviarItems('solicitud', [{ to, asunto, texto }]); return r.errores.length ? r.errores[0].error : null; }
  catch(e){ return e.message; }
}
/* Verificación financiera/académica en paralelo (mientras se revisan los documentos) */
function spaOpcVer(v, sel){ return '<option value=""' + (sel === null || sel === undefined ? ' selected' : '') + '>Sin revisar</option><option value="si"' + (sel === true ? ' selected' : '') + '>✔ Al día</option><option value="no"' + (sel === false ? ' selected' : '') + '>✖ NO está al día</option>'; }
function spaPanelParalelo(s){
  const ok = typeof puede === 'function' && (puede('est_verif_fin') || puede('ing_ver_decidir'));
  const nota = s.verif_en ? `<div class="note-box"><b>Ya registrado${s.verif_por ? ' por ' + esc(s.verif_por) : ''} el ${spaF(s.verif_en)}.</b>${s.verif_obs ? ' ' + esc(s.verif_obs) : ''}</div>` : '';
  return `<div class="card" style="border:2px solid #E0B84A;"><div class="section-bar deep">Verificación financiera y académica (puedes hacerla ahora)</div>
    <p class="helptext" style="text-align:justify;">Puedes dejar registrado <b>desde ya</b> si el estudiante está al día en pagos y notas, sin esperar a aprobar los documentos. Si devuelves la solicitud para corregir, el estudiante recibe <b>todo lo pendiente en un solo mensaje</b>. Si queda «al día» en ambos, al aprobar los documentos la solicitud se aprueba completa.</p>
    ${nota}
    ${ok ? `<div class="field"><label>Financiero (pagos)</label><select id="spaPFin" class="cp-in">${spaOpcVer('', s.verif_financiera)}</select></div>
      <div class="field"><label>Académico (notas / procesos)</label><select id="spaPAca" class="cp-in">${spaOpcVer('', s.verif_academica)}</select></div>
      <div class="field"><label>Observación (obligatoria si no está al día)</label><textarea id="spaPObs" class="ca-obs" rows="3" maxlength="300" placeholder="Ej.: debe ponerse al día con la cuota de octubre">${esc(s.verif_obs || '')}</textarea></div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="spaPreverGuardar()">💾 Guardar verificación</button></div>`
    : '<p class="helptext"><b>Tu rol no tiene habilitada la verificación financiera y académica.</b> Pídele al administrador que active el permiso «Verificación financiera y académica» en Roles y permisos.</p>'}</div>`;
}
/* Lee el panel. Devuelve null si no hay nada que guardar, false si falló, o {fin,aca,obs} si se guardó */
async function spaPrever(){
  const f = document.getElementById('spaPFin'), a = document.getElementById('spaPAca'), o = document.getElementById('spaPObs');
  if(!f || !a || !o) return null;
  const cv = v => v === 'si' ? true : v === 'no' ? false : null;
  const fin = cv(f.value), aca = cv(a.value), obs = (o.value || '').trim();
  if(fin === null && aca === null && !obs) return null;
  const { error } = await sb.rpc('admin_sol_pr_prever', { p_id: spaDet.solicitud.id, p_fin: fin, p_aca: aca, p_obs: obs });
  if(error){ toast(error.message, true); return false; }
  return { fin, aca, obs };
}
async function spaPreverGuardar(){
  const r = await spaPrever();
  if(r === false) return;
  if(r === null){ toast('Elige al menos una opción (al día / no está al día) o escribe una observación', true); return; }
  toast('Verificación guardada. Ahora puedes aprobar o devolver los documentos.');
  await spaDetalle(spaDet.solicitud.id);
}
async function spaResolver(accion){
  const s = spaDet.solicitud, nombre = spaDet.estudiante.nombre || s.documento;
  let obs = '';
  const dosPasos = !/contrato.*aprendizaje/i.test(s.modalidad);
  const _f = document.getElementById('spaPFin'), _a = document.getElementById('spaPAca');
  const _cv = v => v === 'si' ? true : v === 'no' ? false : null;
  const fin0 = _f ? _cv(_f.value) : s.verif_financiera, aca0 = _a ? _cv(_a.value) : s.verif_academica;
  const puedeVer = typeof puede === 'function' && (puede('est_verif_fin') || puede('ing_ver_decidir'));
  const auto = accion === 'aprobar' && dosPasos && puedeVer && fin0 === true && aca0 === true;
  if(accion === 'aprobar'){
    const mal = (fin0 === false || aca0 === false) ? '\n\n⚠ OJO: registraste que NO está al día. Si apruebas los documentos pasará a la segunda revisión, donde podrás rechazarla.' : '';
    if(auto){ if(!confirm('¿Aprobar la solicitud COMPLETA de ' + nombre + '?\n\nLos documentos se aprueban y, como ya registraste que está AL DÍA en lo financiero y académico, la solicitud queda aprobada de una vez (modalidad «' + s.modalidad + '») y se le avisa por correo.')) return; }
    else if(!confirm(dosPasos ? '¿Aprobar los DOCUMENTOS de ' + nombre + '?\n\nLa solicitud pasará a la verificación financiera y académica. El estudiante NO podrá asignarse hasta que esa segunda revisión confirme que está al día.\n\nLa segunda revisión se hace en: Panel → Estudiantes → «Verificación financiera y académica». Al aceptar te ofreceré abrirla de una vez.' + mal : '¿Aprobar la solicitud de ' + nombre + '?\nEl estudiante quedará con la modalidad «' + s.modalidad + '» y se le avisará por correo.')) return; }
  if(accion === 'devolver'){ obs = prompt('¿Qué debe corregir el estudiante? (se le enviará por correo)', ''); if(obs === null) return; }
  if(accion === 'rechazar'){ obs = prompt('Motivo del rechazo (se le enviará por correo):', ''); if(obs === null) return; if(!obs.trim()){ toast('Escribe el motivo', true); return; } }
  // Guarda la verificación financiera/académica que esté en pantalla
  let pv = null;
  if(accion !== 'rechazar'){ pv = await spaPrever(); if(pv === false) return; }
  if(accion === 'devolver' && pv && (pv.fin === false || pv.aca === false)){
    const p = [pv.fin === false ? 'financiero' : '', pv.aca === false ? 'académico' : ''].filter(Boolean).join(' y ');
    obs = (obs.trim() ? obs.trim() + '\n' : '') + 'Además, NO estás al día en lo ' + p + ': ' + pv.obs;
  }
  const { data, error } = await sb.rpc('admin_sol_pr_resolver', { p_id: s.id, p_accion: accion, p_obs: obs });
  if(error){ toast(error.message, true); return; }
  if(auto && data.siguiente === 'verificacion'){
    const r2 = await sb.rpc('admin_sol_pr_verificar', { p_id: s.id, p_accion: 'aprobar', p_fin: true, p_aca: true, p_obs: 'Verificado junto con la revisión de documentos' });
    if(!r2.error){ await spaPostVerificar('aprobar', r2.data); return; }
    toast('Documentos aprobados, pero no se pudo cerrar la verificación: ' + r2.error.message + '. Quedó en «Verificación financiera y académica».', true);
  }
  let asunto, texto;
  const firma = '\n\nPolitécnico Campoalto';
  if(accion === 'aprobar' && data.siguiente === 'verificacion'){
    asunto = 'Tus documentos fueron aprobados';
    texto = 'Hola ' + data.nombre + ',\n\nTus documentos de la solicitud de práctica (' + data.modalidad + ') fueron aprobados.\n\nFalta una última revisión: verificar que estés al día en lo financiero (pagos) y en lo académico (notas). Cuando termine te avisaremos; hasta entonces aún no puedes asignarte.' + firma;
  } else if(accion === 'aprobar'){
    asunto = 'Tu solicitud de práctica fue aprobada';
    texto = 'Hola ' + data.nombre + ',\n\nTu solicitud de práctica fue APROBADA. Modalidad: ' + data.modalidad + '.\n\n' +
      (/rap|aprendizajes previos|homologaci/i.test(data.modalidad) ? 'Se te enviará tu planilla y se coordinará la reunión con el supervisor y la empresa para calificar tu experiencia.' :
       /rlp|lugar de pr|validaci/i.test(data.modalidad) ? 'Tu planilla quedó asociada al lugar de prácticas que indicaste; continúa con ella en la plataforma.' : 'Ingresa a la plataforma para continuar con tu práctica.') + firma;
  } else if(accion === 'devolver'){
    asunto = 'Tu solicitud de práctica necesita correcciones';
    texto = 'Hola ' + data.nombre + ',\n\nRevisamos tu solicitud de práctica (' + data.modalidad + ') y necesita correcciones.' +
      (data.observacion ? '\n\nIndicaciones: ' + data.observacion : '') + (data.devueltos && data.devueltos.length ? '\n\nDocumentos devueltos:\n- ' + data.devueltos.join('\n- ') : '') +
      '\n\nIngresa a la plataforma, corrige y envíala de nuevo.' + firma;
  } else {
    asunto = 'Respuesta a tu solicitud de práctica';
    texto = 'Hola ' + data.nombre + ',\n\nTu solicitud de práctica (' + data.modalidad + ') no pudo ser aprobada.\n\nMotivo: ' + data.observacion + '\n\nPuedes enviar una nueva solicitud desde la plataforma o comunicarte con la institución.' + firma;
  }
  const fallo = await spaEnviarCorreo(data.correo, asunto, texto);
  // RAP y RLP: además se avisa al supervisor general para que asigne la visita
  let falloSG = null;
  if(accion === 'aprobar' && data.siguiente !== 'verificacion' && /rap|aprendizajes previos|homologaci|rlp|lugar de pr|validaci/i.test(data.modalidad) && typeof vaAvisarSupervisorGeneral === 'function'){
    falloSG = await vaAvisarSupervisorGeneral({ nombre: data.nombre, documento: data.documento, modalidad: data.modalidad });
    if(falloSG) toast('Aprobada, pero no se avisó al supervisor general: ' + falloSG, true);
  }
  if(falloSG) { abrirSolicitudesPractica(); return; }
  toast(fallo ? 'Listo, pero no se pudo enviar el correo al estudiante: ' + fallo : (accion === 'aprobar' ? (data.siguiente === 'verificacion' ? 'Documentos aprobados: pasa a la verificación financiera y académica' : 'Solicitud aprobada y estudiante notificado') : accion === 'devolver' ? 'Solicitud devuelta y estudiante notificado' : 'Solicitud rechazada y estudiante notificado'), !!fallo);
  if(accion === 'aprobar' && data.siguiente === 'verificacion'){
    if(typeof puede === 'function' && (puede('est_verif_fin') || puede('ing_ver_decidir'))){
      if(confirm('Documentos aprobados.\n\n¿Quieres hacer AHORA la segunda revisión (financiera y académica) de ' + nombre + '?\n\nAceptar = abrirla ahora.\nCancelar = queda en «Verificación financiera y académica» para después (Panel → Estudiantes).')){ spaDetalle(s.id); return; }
    } else {
      alert('Documentos aprobados.\n\nLa solicitud de ' + nombre + ' quedó en «Verificación financiera y académica». Esa segunda revisión la hace la persona con ese permiso (Panel → Estudiantes → Verificación financiera y académica).');
    }
  }
  abrirSolicitudesPractica();
}

/* Segunda revisión: ¿está al día en lo financiero y académico? */
function abrirVerifFin(){ spaPref = 'revision_fin'; abrirSolicitudesPractica(); }
async function spaVerificar(accion){
  const s = spaDet.solicitud, nombre = spaDet.estudiante.nombre || s.documento;
  const fin = !!(document.getElementById('spaVFin') || {}).checked, aca = !!(document.getElementById('spaVAca') || {}).checked;
  const obs = ((document.getElementById('spaVObs') || {}).value || '').trim();
  if(accion === 'aprobar'){
    if(!fin || !aca){ toast('Para aprobar marca las dos casillas: financiero y académico', true); return; }
    if(!confirm('¿Confirmas que ' + nombre + ' está AL DÍA en lo financiero y en lo académico?\nQuedará con la modalidad «' + s.modalidad + '» y podrá continuar con su asignación.')) return;
  } else if(!obs){ toast('Escribe la observación: qué debe resolver el estudiante', true); return; }
  else if(accion === 'rechazar' && !confirm('⚠ ¿Rechazar la solicitud de ' + nombre + '?\n\nRechazar CIERRA su proceso. Si solo le falta ponerse al día (pago, notas), usa «⏸ Dejar pendiente»: así la solicitud sigue abierta y no pierde su lugar.\n\n(Si te equivocas, luego puedes reabrirla desde la solicitud rechazada.)')) return;
  const { data, error } = await sb.rpc('admin_sol_pr_verificar', { p_id: s.id, p_accion: accion, p_fin: fin, p_aca: aca, p_obs: obs });
  if(error){ toast(error.message, true); return; }
  await spaPostVerificar(accion, data);
}
/* Mes de la ventana «10 al 18»: el actual si aún no pasó el 18; si ya pasó, el siguiente (igual que el aviso de la plataforma) */
function spaMesAsignacion(){
  const M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const b = new Date(new Date().toLocaleString('en-US', { timeZone:'America/Bogota' })); if(b.getDate() > 18) b.setMonth(b.getMonth() + 1, 1);
  return M[b.getMonth()];
}
async function spaPostVerificar(accion, data){
  const firma = '\n\nPolitécnico Campoalto';
  let asunto, texto;
  if(accion === 'aprobar'){
    asunto = 'Tu solicitud de práctica fue aprobada';
    texto = 'Hola ' + data.nombre + ',\n\nVerificamos que estás al día en lo financiero y en lo académico. Tu solicitud de práctica (' + data.modalidad + ') fue APROBADA.\n\n' +
      (/rap|aprendizajes previos|homologaci/i.test(data.modalidad) ? 'Se te enviará tu planilla y se coordinará la reunión con el supervisor y la empresa para calificar tu experiencia.' :
       /rlp|lugar de pr|validaci/i.test(data.modalidad) ? 'Tu planilla quedó asociada al lugar de prácticas que indicaste; continúa con ella en la plataforma.' : 'Ingresa a la plataforma para continuar con tu asignación del 10 al 18 de ' + spaMesAsignacion() + '.') + firma;
  } else if(accion === 'pendiente'){
    asunto = 'Tu solicitud de práctica sigue en verificación';
    texto = 'Hola ' + data.nombre + ',\n\nTus documentos están aprobados, pero tu solicitud (' + data.modalidad + ') sigue en espera.\n\nPendiente por resolver: ' + data.observacion + '\n\nCuando lo resuelvas, comunícate con la institución.' + firma;
  } else {
    asunto = 'Tu solicitud de práctica no pudo continuar';
    texto = 'Hola ' + data.nombre + ',\n\nTu solicitud de práctica (' + data.modalidad + ') no pudo continuar porque no estás al día.\n\nMotivo: ' + data.observacion + '\n\nCuando lo resuelvas, entra a la plataforma, corrige tu solicitud y envíala de nuevo.' + firma;
  }
  const fallo = await spaEnviarCorreo(data.correo, asunto, texto);
  let falloSG = null;
  if(accion === 'aprobar' && /rap|aprendizajes previos|homologaci|rlp|lugar de pr|validaci/i.test(data.modalidad) && typeof vaAvisarSupervisorGeneral === 'function'){
    falloSG = await vaAvisarSupervisorGeneral({ nombre: data.nombre, documento: data.documento, modalidad: data.modalidad });
    if(falloSG) toast('Aprobada, pero no se avisó al supervisor general: ' + falloSG, true);
  }
  if(!falloSG) toast(fallo ? 'Listo, pero no se pudo enviar el correo al estudiante: ' + fallo : (accion === 'aprobar' ? 'Verificado: el estudiante quedó aprobado y fue notificado' : accion === 'pendiente' ? 'Quedó pendiente y el estudiante fue notificado' : 'Rechazada y estudiante notificado'), !!fallo);
  abrirSolicitudesPractica();
}

/* Marca en el panel cuántas solicitudes de práctica esperan revisión */
(function(){
  if(typeof showScreen !== 'function') return;
  const _show = showScreen;
  showScreen = function(id){
    _show(id);
    if(id === 'screen-admin-hub' && typeof sb !== 'undefined' && sb) setTimeout(spaMarcarPendientes, 500);
  };
})();
async function spaMarcarPendientes(){
  try{
    const { data, error } = await sb.rpc('admin_sol_pr_pendientes');
    if(error || !data) return;
    const b = [...document.querySelectorAll('.fn-card')].find(c=>c.getAttribute('data-fn') === 'Solicitudes de práctica');
    const sl = b && b.querySelector('.fn-badge');
    if(sl) sl.innerHTML = '<span class="sa-badge" title="Pendientes por revisar">' + data + '</span>';
  }catch(_){}
  try{
    const { data } = await sb.rpc('admin_sol_pr_verif_pendientes');
    const b2 = [...document.querySelectorAll('.fn-card')].find(c=>c.getAttribute('data-fn') === 'Verificación financiera y académica');
    const s2 = b2 && b2.querySelector('.fn-badge');
    if(s2 && data) s2.innerHTML = '<span class="sa-badge" title="Esperan la verificación">' + data + '</span>';
  }catch(_){}
}

/* ---------------------------------------------------------------- DOCUMENTOS POR MODALIDAD */
let dmDatos = [];
async function abrirDocsModalidad(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-docmod'); if(!el) return;
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:12px 0 4px;">Documentos por modalidad</h2><p class="helptext">Cargando…</p>';
  showScreen('screen-admin-docmod');
  await dmPintar();
}
async function dmPintar(){
  const el = document.getElementById('screen-admin-docmod'); if(!el) return;
  const { data, error } = await sb.rpc('admin_modalidades_docs');
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">' + esc(error.message) + ' (¿ejecutaste solicitud-practica-etapa24.sql?)</p>'; return; }
  dmDatos = data || [];
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Documentos por modalidad</h2>
    <p class="helptext" style="text-align:justify;">Define qué documentos (todos en PDF, cada uno por separado) debe subir el estudiante en cada modalidad, si es <b>obligatorio</b> y el <b>peso máximo</b> de cada archivo (0,1 a 5 MB). Si quitas un documento que ya tiene archivos subidos, solo se desactiva (no se pierde nada). Contrato de aprendizaje no pide documentos: solo el formulario. Desmarca «Disponible» para ocultar una modalidad a los estudiantes (por ejemplo, las de Enfermería, que asigna la institución).</p>` +
    dmDatos.map((m, mi)=>`<div class="card"><div class="section-bar deep">${esc(m.nombre)}</div>
      <label style="display:block;margin:4px 0 10px;font-size:13.5px;"><input type="checkbox" ${m.solicitable ? 'checked' : ''} onchange="dmSolicitable('${esc(m.id)}', this.checked)"> Disponible para que el estudiante la elija</label>
      ${m.tipo === 'contrato' ? '<p class="helptext">Esta modalidad solo pide el formulario de solicitud; no requiere documentos.</p>' : ''}
      <div class="cupos-wrap"><table class="cupos-table" style="min-width:760px"><thead><tr><th>Documento</th><th>Indicación para el estudiante</th><th>Obligatorio</th><th>Peso máx. (MB)</th><th>Orden</th><th>Activo</th><th></th></tr></thead><tbody>` +
      m.requisitos.map(r=>`<tr>
        <td><input id="dm-${esc(r.id)}-n" maxlength="120" value="${escapeAttr(r.nombre)}" style="min-width:180px;"></td>
        <td><input id="dm-${esc(r.id)}-d" maxlength="300" value="${escapeAttr(r.descripcion)}" style="min-width:200px;"></td>
        <td style="text-align:center;"><input type="checkbox" id="dm-${esc(r.id)}-o" ${r.obligatorio ? 'checked' : ''}></td>
        <td><input type="number" id="dm-${esc(r.id)}-m" min="0.1" max="5" step="0.1" value="${esc(r.max_mb)}" style="width:80px;"></td>
        <td><input type="number" id="dm-${esc(r.id)}-r" min="0" max="99" value="${esc(r.orden)}" style="width:60px;"></td>
        <td style="text-align:center;"><input type="checkbox" id="dm-${esc(r.id)}-a" ${r.activo ? 'checked' : ''}></td>
        <td class="aud-nw"><button class="primary" style="padding:5px 10px;font-size:12px;" onclick="dmGuardar('${esc(r.id)}','${esc(m.id)}')">Guardar</button>
          <button class="danger" style="padding:5px 10px;font-size:12px;" onclick="dmEliminar('${esc(r.id)}')">Quitar</button></td></tr>`).join('') +
      `<tr style="background:var(--bg-soft,#f6f5ef);"><td><input id="dmN-${mi}-n" maxlength="120" placeholder="Nuevo documento…" style="min-width:180px;"></td>
        <td><input id="dmN-${mi}-d" maxlength="300" placeholder="Indicación (opcional)" style="min-width:200px;"></td>
        <td style="text-align:center;"><input type="checkbox" id="dmN-${mi}-o" checked></td>
        <td><input type="number" id="dmN-${mi}-m" min="0.1" max="5" step="0.1" value="2" style="width:80px;"></td>
        <td></td><td></td>
        <td><button class="primary" style="padding:5px 10px;font-size:12px;" onclick="dmAgregar(${mi})">Agregar</button></td></tr>` +
      '</tbody></table></div></div>').join('');
}
async function dmSolicitable(id, v){
  const { error } = await sb.rpc('admin_modalidad_solicitable', { p_id: id, p_valor: !!v });
  toast(error ? error.message : (v ? 'Modalidad disponible para los estudiantes' : 'Modalidad oculta para los estudiantes'), !!error);
  if(error) dmPintar();
}
async function dmGuardar(rid, mid){
  const g = s => document.getElementById('dm-' + rid + '-' + s);
  const mb = parseFloat(String(g('m').value).replace(',', '.'));
  if(isNaN(mb) || mb < 0.1 || mb > 5){ toast('El peso máximo debe estar entre 0,1 y 5 MB', true); return; }
  const { error } = await sb.rpc('admin_requisito_guardar', { p_id: rid, p_modalidad_id: mid, p_nombre: g('n').value, p_descripcion: g('d').value,
    p_obligatorio: g('o').checked, p_max_mb: mb, p_orden: parseInt(g('r').value || '0', 10), p_activo: g('a').checked });
  toast(error ? error.message : 'Documento guardado', !!error);
}
async function dmAgregar(mi){
  const m = dmDatos[mi]; const g = s => document.getElementById('dmN-' + mi + '-' + s);
  const mb = parseFloat(String(g('m').value).replace(',', '.'));
  if(isNaN(mb) || mb < 0.1 || mb > 5){ toast('El peso máximo debe estar entre 0,1 y 5 MB', true); return; }
  const { error } = await sb.rpc('admin_requisito_guardar', { p_id: null, p_modalidad_id: m.id, p_nombre: g('n').value, p_descripcion: g('d').value,
    p_obligatorio: g('o').checked, p_max_mb: mb, p_orden: null, p_activo: true });
  if(error){ toast(error.message, true); return; }
  toast('Documento agregado'); dmPintar();
}
async function dmEliminar(rid){
  if(!confirm('¿Quitar este documento de la lista? Si ya hay archivos subidos solo se desactivará.')) return;
  const { data, error } = await sb.rpc('admin_requisito_eliminar', { p_id: rid });
  if(error){ toast(error.message, true); return; }
  toast(data && data.desactivado ? 'Ya tenía archivos: se desactivó (no se perdió nada)' : 'Documento eliminado'); dmPintar();
}
