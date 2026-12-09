/* ===== SEGUIMIENTO DE ESTUDIANTES + OBSERVACIONES (rol «Servicio al estudiante») =====
   Requiere seguimiento-estudiantes-etapa120.sql. Solo lectura de la tabla; las observaciones se escriben con permiso aparte.
   Va en js/ y se carga en administrador.html después de informes.js. La base de datos valida los permisos aunque alguien llame la función a mano. */
let sgmRows = [], sgmSel = { texto: '', modalidad: '', programa: '', sede: '', estado: '', alerta: '', obs: '' }, sgmPerm = { escribir: false };
const SGM_COLS = [['documento','Documento'],['nombre','Estudiante'],['correo','Correo'],['telefono','Teléfono'],['programa','Programa'],['area','Área'],['sede','Sede'],['semestre','Semestre'],
  ['periodo','Periodo'],['modalidad','Modalidad'],['jornada_solicitada','Jornada solicitada'],['rotacion','Rotación'],['inscripcion','Inscripción'],['pagos','Pagos verificados'],
  ['contrato_firmado','Contrato firmado'],['solicitud_estado','Solicitud de práctica'],['novedad','Novedad pendiente'],['solicitud_fecha','Fecha solicitud'],['empresa','Empresa / sitio'],
  ['tipo_empresa','Origen'],['jornada_empresa','Horario'],['estado_practica','Estado de la práctica'],['practica_inicio','Inicio de la práctica'],['practica_fin','Fin de la práctica'],['fechas_fuente','Fuente de las fechas'],['supervisor','Supervisor'],['proxima_visita','Próxima visita'],['proxima_visita_hora','Hora'],
  ['visitas_programadas','Visitas programadas'],['notas_calificadas','Notas calificadas'],['notas_subidas','Notas subidas'],['notas_estado','Entrega de notas'],['promedio','Promedio'],
  ['alertas','Alertas'],['obs_abiertas','Obs. abiertas'],['obs_total','Obs. total'],['obs_ultima','Última observación'],['obs_autor','Registrada por'],['obs_fecha','Fecha obs.']];
const SGM_VISTA = ['documento','nombre','programa','sede','modalidad','solicitud_estado','empresa','practica_inicio','practica_fin','supervisor','proxima_visita','notas_estado','alertas','obs_abiertas'];
const sgmE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SGM_TIPOS = { llamada:'📞 Llamada', correo:'✉ Correo', academica:'🎓 Académica', pago:'💳 Pago', visita:'🧭 Visita', otro:'📝 Otro' };

async function abrirSeguimiento(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-seguimiento'); if(!el) return;
  showScreen('screen-admin-seguimiento');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--muted)">Cargando…</p>';
  const { data, error } = await sb.rpc('admin_seg_estudiantes');
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">No se pudo cargar: ' + sgmE(error.message) + ' (¿ejecutaste seguimiento-estudiantes-etapa120.sql?)</p>'; return; }
  sgmRows = data || [];
  sgmPerm.escribir = typeof puede === 'function' && puede('est_obs_escribir');
  sgmDibujar();
}
function sgmFiltradas(){
  const q = sgmSel.texto.toLowerCase().trim();
  return sgmRows.filter(r=>(!sgmSel.modalidad || r.modalidad === sgmSel.modalidad) && (!sgmSel.programa || r.programa === sgmSel.programa) && (!sgmSel.sede || (r.sede || '') === sgmSel.sede) && (!sgmSel.estado || r.estado_practica === sgmSel.estado)
    && (!sgmSel.alerta || (sgmSel.alerta === 'si' ? !!r.alertas : !r.alertas)) && (!sgmSel.obs || (sgmSel.obs === 'abiertas' ? r.obs_abiertas > 0 : r.obs_total === 0))
    && (!q || SGM_COLS.some(c=>String(r[c[0]] == null ? '' : r[c[0]]).toLowerCase().includes(q))));
}
function sgmOpts(k, sel){ const v = [...new Set(sgmRows.map(r=>r[k]).filter(Boolean))].sort((a, b)=>String(a).localeCompare(String(b), 'es')); return '<option value="">Todos</option>' + v.map(x=>'<option value="' + sgmE(x) + '"' + (x === sel ? ' selected' : '') + '>' + sgmE(x) + '</option>').join(''); }
function sgmDibujar(){
  const el = document.getElementById('screen-admin-seguimiento'); if(!el) return;
  const f = sgmFiltradas(), T = sgmRows.length, c = fn=>sgmRows.filter(fn).length;
  const tarj = (n, t)=>'<div class="card" style="flex:1;min-width:130px;padding:10px;text-align:center;"><div style="font-size:24px;font-weight:700;">' + n + '</div><div style="font-size:12px;color:var(--muted);">' + t + '</div></div>';
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">👥 Seguimiento de estudiantes</h2>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' + tarj(T, 'Estudiantes') + tarj(c(r=>r.solicitud_estado === 'devuelta'), 'Con novedad (solicitud devuelta)') + tarj(c(r=>r.estado_practica === 'Sin empresa'), 'Sin empresa') +
      tarj(c(r=>r.pagos === 'No'), 'Pagos sin verificar') + tarj(c(r=>r.notas_estado === 'Falta entregar notas'), 'Notas por entregar') + tarj(c(r=>r.obs_abiertas > 0), 'Con observaciones abiertas') + '</div>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:flex-end;flex-wrap:wrap;gap:8px;">' +
    '<div class="field" style="min-width:200px;"><label>Buscar</label><input id="sgmQ" value="' + sgmE(sgmSel.texto) + '" placeholder="Nombre, documento, empresa…"></div>' +
    '<div class="field"><label>Modalidad</label><select id="sgmMod">' + sgmOpts('modalidad', sgmSel.modalidad) + '</select></div>' +
    '<div class="field"><label>Programa</label><select id="sgmProg">' + sgmOpts('programa', sgmSel.programa) + '</select></div>' +
    '<div class="field"><label>Sede</label><select id="sgmSede">' + sgmOpts('sede', sgmSel.sede) + '</select></div>' +
    '<div class="field"><label>Práctica</label><select id="sgmEst">' + sgmOpts('estado_practica', sgmSel.estado) + '</select></div>' +
    '<div class="field"><label>Alertas</label><select id="sgmAl"><option value="">Todos</option><option value="si"' + (sgmSel.alerta === 'si' ? ' selected' : '') + '>Con alertas</option><option value="no"' + (sgmSel.alerta === 'no' ? ' selected' : '') + '>Sin alertas</option></select></div>' +
    '<div class="field"><label>Observaciones</label><select id="sgmObs"><option value="">Todos</option><option value="abiertas"' + (sgmSel.obs === 'abiertas' ? ' selected' : '') + '>Con abiertas</option><option value="ninguna"' + (sgmSel.obs === 'ninguna' ? ' selected' : '') + '>Sin observaciones</option></select></div>' +
    '<button class="primary" onclick="sgmExcel()">⬇ Descargar Excel</button></div>' +
    '<p class="helptext">' + f.length + ' de ' + T + ' estudiantes. Haz clic en «💬» para ver o escribir observaciones.</p>' +
    '<div class="cupos-wrap"><table class="cupos-table" style="min-width:1100px"><thead><tr>' + SGM_VISTA.map(k=>'<th>' + sgmE(SGM_COLS.find(x=>x[0] === k)[1]) + '</th>').join('') + '<th></th></tr></thead><tbody>' +
    (f.slice(0, 500).map(r=>'<tr>' + SGM_VISTA.map(k=>{
      let v = r[k]; if(k === 'proxima_visita' && v) v = v + (r.proxima_visita_hora ? ' · ' + r.proxima_visita_hora : '');
      if(k === 'solicitud_estado' && r.novedad) return '<td>' + sgmE(v) + '<br><span class="aud-ref">' + sgmE(r.novedad) + '</span></td>';
      if(k === 'alertas') return '<td>' + (v ? '<span style="color:var(--danger);font-size:12px;">' + sgmE(v) + '</span>' : '<span class="aud-ref">—</span>') + '</td>';
      if(k === 'obs_abiertas') return '<td class="cp-c">' + (v > 0 ? '<b style="color:var(--danger)">' + v + '</b>' : r.obs_total || '—') + '</td>';
      if(k === 'nombre') return '<td><b>' + sgmE(v) + '</b></td>';
      return '<td>' + (v === '' || v == null ? '<span class="aud-ref">—</span>' : sgmE(v)) + '</td>'; }).join('') +
      '<td><button class="ghost cp-del" onclick="sgmObservaciones(\'' + sgmE(r.documento) + '\')">💬</button></td></tr>').join('') || '<tr><td colspan="' + (SGM_VISTA.length + 1) + '" class="aud-ref">No hay estudiantes con esos filtros.</td></tr>') +
    '</tbody></table></div>' + (f.length > 500 ? '<p class="helptext">Se muestran los primeros 500: afina los filtros o descarga el Excel completo.</p>' : '');
  const q = document.getElementById('sgmQ'); let t;
  q.oninput = ()=>{ clearTimeout(t); t = setTimeout(()=>{ sgmSel.texto = q.value; sgmDibujar(); const n = document.getElementById('sgmQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  [['sgmMod','modalidad'],['sgmProg','programa'],['sgmSede','sede'],['sgmEst','estado'],['sgmAl','alerta'],['sgmObs','obs']].forEach(([id, k])=>{ document.getElementById(id).onchange = function(){ sgmSel[k] = this.value; sgmDibujar(); }; });
}
function sgmExcel(){
  if(typeof XLSX === 'undefined'){ toast('No cargó la librería de Excel (revisa tu conexión).', true); return; }
  const f = sgmFiltradas(); if(!f.length){ toast('No hay filas para descargar.', true); return; }
  const data = f.map(r=>{ const o = {}; SGM_COLS.forEach(c=>{ o[c[1]] = r[c[0]] == null ? '' : r[c[0]]; }); return o; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Seguimiento');
  XLSX.writeFile(wb, 'seguimiento-estudiantes-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}
async function sgmObservaciones(doc){
  const r = sgmRows.find(x=>x.documento === doc); if(!r) return;
  const prev = document.getElementById('sgmObsModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'sgmObsModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:720px;max-height:92vh;overflow:auto;"><div id="sgmObsCont"><p style="color:var(--muted)">Cargando…</p></div></div>';
  document.body.appendChild(m); m.addEventListener('click', e=>{ if(e.target === m) m.remove(); });
  await sgmObsPintar(doc);
}
async function sgmObsPintar(doc){
  const c = document.getElementById('sgmObsCont'); if(!c) return;
  const r = sgmRows.find(x=>x.documento === doc) || {};
  const { data, error } = await sb.rpc('admin_obs_lista', { p_documento: doc });
  if(error){ c.innerHTML = '<p style="color:var(--danger)">' + sgmE(error.message) + '</p><button class="ghost" onclick="document.getElementById(\'sgmObsModal\').remove()">Cerrar</button>'; return; }
  const l = data || [];
  c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;"><h3 style="margin:0;">💬 Observaciones · ' + sgmE(r.nombre || doc) + '</h3><button class="ghost" onclick="document.getElementById(\'sgmObsModal\').remove()">Cerrar ✕</button></div>' +
    '<p class="helptext">Doc. ' + sgmE(doc) + (r.programa ? ' · ' + sgmE(r.programa) : '') + (r.modalidad ? ' · ' + sgmE(r.modalidad) : '') + '. Estas observaciones son internas: el estudiante no las ve y no se pueden borrar (solo cerrar).</p>' +
    (sgmPerm.escribir ? '<div class="field-row"><div class="field" style="max-width:180px;"><label>Tipo</label><select id="sgmOT">' + Object.keys(SGM_TIPOS).map(k=>'<option value="' + k + '">' + SGM_TIPOS[k] + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Observación *</label><textarea id="sgmOX" rows="3" maxlength="2000" placeholder="Qué se habló o qué se acordó con el estudiante…"></textarea></div></div><div id="sgmOM" style="font-size:13px;margin:4px 0;"></div>' +
      '<div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="sgmOK" type="button">➕ Agregar observación</button></div>' : '<p class="helptext">Tu rol puede ver las observaciones, pero no escribirlas.</p>') +
    '<div style="margin-top:10px;">' + (l.length ? l.map(o=>'<div style="border-left:3px solid ' + (o.estado === 'abierta' ? 'var(--danger,#c33)' : '#bbb') + ';padding:4px 8px;margin:6px 0;background:#fafafa;">' +
      '<div style="font-size:12px;color:var(--muted);">' + sgmE(SGM_TIPOS[o.tipo] || o.tipo) + ' · ' + sgmE(o.autor || '—') + ' · ' + new Date(o.creado).toLocaleString('es-CO', { timeZone:'America/Bogota' }) + ' · <b>' + (o.estado === 'abierta' ? 'Abierta' : 'Cerrada') + '</b>' +
      (o.estado === 'cerrada' ? ' (por ' + sgmE(o.cerrada_por || '—') + ')' : '') + '</div><div style="white-space:pre-wrap;">' + sgmE(o.texto) + '</div>' +
      (o.estado === 'abierta' && sgmPerm.escribir ? '<button class="ghost cp-del" type="button" onclick="sgmObsCerrar(\'' + sgmE(o.id) + '\',\'' + sgmE(doc) + '\')">✔ Marcar como gestionada</button>' : '') + '</div>').join('') : '<p class="helptext">Aún no hay observaciones de este estudiante.</p>') + '</div>';
  const ok = document.getElementById('sgmOK');
  if(ok) ok.onclick = async ()=>{
    const tx = document.getElementById('sgmOX').value.trim(), msg = document.getElementById('sgmOM');
    if(tx.length < 3){ msg.innerHTML = '<span style="color:var(--danger)">Escribe la observación.</span>'; return; }
    ok.disabled = true;
    const { error: e2 } = await sb.rpc('admin_obs_crear', { p_documento: doc, p_tipo: document.getElementById('sgmOT').value, p_texto: tx });
    if(e2){ ok.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + sgmE(e2.message) + '</span>'; return; }
    toast('Observación agregada'); await sgmRecargar(doc);
  };
}
async function sgmObsCerrar(id, doc){
  const { error } = await sb.rpc('admin_obs_cerrar', { p_id: id }); if(error){ toast(error.message, true); return; }
  toast('Observación marcada como gestionada'); await sgmRecargar(doc);
}
async function sgmRecargar(doc){
  const { data } = await sb.rpc('admin_seg_estudiantes'); if(data) sgmRows = data;
  await sgmObsPintar(doc); sgmDibujar();
}
