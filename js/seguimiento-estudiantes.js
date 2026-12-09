/* ===== SEGUIMIENTO DE ESTUDIANTES + OBSERVACIONES (rol «Servicio al estudiante») =====
   Requiere seguimiento-estudiantes-etapa120.sql. Solo lectura de la tabla; las observaciones se escriben con permiso aparte.
   Va en js/ y se carga en administrador.html después de informes.js. La base de datos valida los permisos aunque alguien llame la función a mano. */
let segRows = [], segSel = { texto: '', modalidad: '', programa: '', estado: '', alerta: '', obs: '' }, segPerm = { escribir: false };
const SEG_COLS = [['documento','Documento'],['nombre','Estudiante'],['correo','Correo'],['telefono','Teléfono'],['programa','Programa'],['area','Área'],['sede','Sede'],['semestre','Semestre'],
  ['periodo','Periodo'],['modalidad','Modalidad'],['jornada_solicitada','Jornada solicitada'],['rotacion','Rotación'],['inscripcion','Inscripción'],['pagos','Pagos verificados'],
  ['contrato_firmado','Contrato firmado'],['solicitud_estado','Solicitud de práctica'],['novedad','Novedad pendiente'],['solicitud_fecha','Fecha solicitud'],['empresa','Empresa / sitio'],
  ['tipo_empresa','Origen'],['jornada_empresa','Horario'],['estado_practica','Estado de la práctica'],['supervisor','Supervisor'],['proxima_visita','Próxima visita'],['proxima_visita_hora','Hora'],
  ['visitas_programadas','Visitas programadas'],['notas_calificadas','Notas calificadas'],['notas_subidas','Notas subidas'],['notas_estado','Entrega de notas'],['promedio','Promedio'],
  ['alertas','Alertas'],['obs_abiertas','Obs. abiertas'],['obs_total','Obs. total'],['obs_ultima','Última observación'],['obs_autor','Registrada por'],['obs_fecha','Fecha obs.']];
const SEG_VISTA = ['documento','nombre','programa','modalidad','solicitud_estado','empresa','supervisor','proxima_visita','notas_estado','alertas','obs_abiertas'];
const segE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SEG_TIPOS = { llamada:'📞 Llamada', correo:'✉ Correo', academica:'🎓 Académica', pago:'💳 Pago', visita:'🧭 Visita', otro:'📝 Otro' };

async function abrirSeguimiento(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-seguimiento'); if(!el) return;
  showScreen('screen-admin-seguimiento');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--muted)">Cargando…</p>';
  const { data, error } = await sb.rpc('admin_seg_estudiantes');
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">No se pudo cargar: ' + segE(error.message) + ' (¿ejecutaste seguimiento-estudiantes-etapa120.sql?)</p>'; return; }
  segRows = data || [];
  segPerm.escribir = typeof puede === 'function' && puede('est_obs_escribir');
  segDibujar();
}
function segFiltradas(){
  const q = segSel.texto.toLowerCase().trim();
  return segRows.filter(r=>(!segSel.modalidad || r.modalidad === segSel.modalidad) && (!segSel.programa || r.programa === segSel.programa) && (!segSel.estado || r.estado_practica === segSel.estado)
    && (!segSel.alerta || (segSel.alerta === 'si' ? !!r.alertas : !r.alertas)) && (!segSel.obs || (segSel.obs === 'abiertas' ? r.obs_abiertas > 0 : r.obs_total === 0))
    && (!q || SEG_COLS.some(c=>String(r[c[0]] == null ? '' : r[c[0]]).toLowerCase().includes(q))));
}
function segOpts(k, sel){ const v = [...new Set(segRows.map(r=>r[k]).filter(Boolean))].sort((a, b)=>String(a).localeCompare(String(b), 'es')); return '<option value="">Todos</option>' + v.map(x=>'<option value="' + segE(x) + '"' + (x === sel ? ' selected' : '') + '>' + segE(x) + '</option>').join(''); }
function segDibujar(){
  const el = document.getElementById('screen-admin-seguimiento'); if(!el) return;
  const f = segFiltradas(), T = segRows.length, c = fn=>segRows.filter(fn).length;
  const tarj = (n, t)=>'<div class="card" style="flex:1;min-width:130px;padding:10px;text-align:center;"><div style="font-size:24px;font-weight:700;">' + n + '</div><div style="font-size:12px;color:var(--muted);">' + t + '</div></div>';
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">👥 Seguimiento de estudiantes</h2>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' + tarj(T, 'Estudiantes') + tarj(c(r=>r.solicitud_estado === 'devuelta'), 'Con novedad (solicitud devuelta)') + tarj(c(r=>r.estado_practica === 'Sin empresa'), 'Sin empresa') +
      tarj(c(r=>r.pagos === 'No'), 'Pagos sin verificar') + tarj(c(r=>r.notas_estado === 'Falta entregar notas'), 'Notas por entregar') + tarj(c(r=>r.obs_abiertas > 0), 'Con observaciones abiertas') + '</div>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:flex-end;flex-wrap:wrap;gap:8px;">' +
    '<div class="field" style="min-width:200px;"><label>Buscar</label><input id="segQ" value="' + segE(segSel.texto) + '" placeholder="Nombre, documento, empresa…"></div>' +
    '<div class="field"><label>Modalidad</label><select id="segMod">' + segOpts('modalidad', segSel.modalidad) + '</select></div>' +
    '<div class="field"><label>Programa</label><select id="segProg">' + segOpts('programa', segSel.programa) + '</select></div>' +
    '<div class="field"><label>Práctica</label><select id="segEst">' + segOpts('estado_practica', segSel.estado) + '</select></div>' +
    '<div class="field"><label>Alertas</label><select id="segAl"><option value="">Todos</option><option value="si"' + (segSel.alerta === 'si' ? ' selected' : '') + '>Con alertas</option><option value="no"' + (segSel.alerta === 'no' ? ' selected' : '') + '>Sin alertas</option></select></div>' +
    '<div class="field"><label>Observaciones</label><select id="segObs"><option value="">Todos</option><option value="abiertas"' + (segSel.obs === 'abiertas' ? ' selected' : '') + '>Con abiertas</option><option value="ninguna"' + (segSel.obs === 'ninguna' ? ' selected' : '') + '>Sin observaciones</option></select></div>' +
    '<button class="primary" onclick="segExcel()">⬇ Descargar Excel</button></div>' +
    '<p class="helptext">' + f.length + ' de ' + T + ' estudiantes. Haz clic en «💬» para ver o escribir observaciones.</p>' +
    '<div class="cupos-wrap"><table class="cupos-table" style="min-width:1100px"><thead><tr>' + SEG_VISTA.map(k=>'<th>' + segE(SEG_COLS.find(x=>x[0] === k)[1]) + '</th>').join('') + '<th></th></tr></thead><tbody>' +
    (f.slice(0, 500).map(r=>'<tr>' + SEG_VISTA.map(k=>{
      let v = r[k]; if(k === 'proxima_visita' && v) v = v + (r.proxima_visita_hora ? ' · ' + r.proxima_visita_hora : '');
      if(k === 'solicitud_estado' && r.novedad) return '<td>' + segE(v) + '<br><span class="aud-ref">' + segE(r.novedad) + '</span></td>';
      if(k === 'alertas') return '<td>' + (v ? '<span style="color:var(--danger);font-size:12px;">' + segE(v) + '</span>' : '<span class="aud-ref">—</span>') + '</td>';
      if(k === 'obs_abiertas') return '<td class="cp-c">' + (v > 0 ? '<b style="color:var(--danger)">' + v + '</b>' : r.obs_total || '—') + '</td>';
      if(k === 'nombre') return '<td><b>' + segE(v) + '</b></td>';
      return '<td>' + (v === '' || v == null ? '<span class="aud-ref">—</span>' : segE(v)) + '</td>'; }).join('') +
      '<td><button class="ghost cp-del" onclick="segObservaciones(\'' + segE(r.documento) + '\')">💬</button></td></tr>').join('') || '<tr><td colspan="' + (SEG_VISTA.length + 1) + '" class="aud-ref">No hay estudiantes con esos filtros.</td></tr>') +
    '</tbody></table></div>' + (f.length > 500 ? '<p class="helptext">Se muestran los primeros 500: afina los filtros o descarga el Excel completo.</p>' : '');
  const q = document.getElementById('segQ'); let t;
  q.oninput = ()=>{ clearTimeout(t); t = setTimeout(()=>{ segSel.texto = q.value; segDibujar(); const n = document.getElementById('segQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  [['segMod','modalidad'],['segProg','programa'],['segEst','estado'],['segAl','alerta'],['segObs','obs']].forEach(([id, k])=>{ document.getElementById(id).onchange = function(){ segSel[k] = this.value; segDibujar(); }; });
}
function segExcel(){
  if(typeof XLSX === 'undefined'){ toast('No cargó la librería de Excel (revisa tu conexión).', true); return; }
  const f = segFiltradas(); if(!f.length){ toast('No hay filas para descargar.', true); return; }
  const data = f.map(r=>{ const o = {}; SEG_COLS.forEach(c=>{ o[c[1]] = r[c[0]] == null ? '' : r[c[0]]; }); return o; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Seguimiento');
  XLSX.writeFile(wb, 'seguimiento-estudiantes-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}
async function segObservaciones(doc){
  const r = segRows.find(x=>x.documento === doc); if(!r) return;
  const prev = document.getElementById('segObsModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'segObsModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:720px;max-height:92vh;overflow:auto;"><div id="segObsCont"><p style="color:var(--muted)">Cargando…</p></div></div>';
  document.body.appendChild(m); m.addEventListener('click', e=>{ if(e.target === m) m.remove(); });
  await segObsPintar(doc);
}
async function segObsPintar(doc){
  const c = document.getElementById('segObsCont'); if(!c) return;
  const r = segRows.find(x=>x.documento === doc) || {};
  const { data, error } = await sb.rpc('admin_obs_lista', { p_documento: doc });
  if(error){ c.innerHTML = '<p style="color:var(--danger)">' + segE(error.message) + '</p><button class="ghost" onclick="document.getElementById(\'segObsModal\').remove()">Cerrar</button>'; return; }
  const l = data || [];
  c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;"><h3 style="margin:0;">💬 Observaciones · ' + segE(r.nombre || doc) + '</h3><button class="ghost" onclick="document.getElementById(\'segObsModal\').remove()">Cerrar ✕</button></div>' +
    '<p class="helptext">Doc. ' + segE(doc) + (r.programa ? ' · ' + segE(r.programa) : '') + (r.modalidad ? ' · ' + segE(r.modalidad) : '') + '. Estas observaciones son internas: el estudiante no las ve y no se pueden borrar (solo cerrar).</p>' +
    (segPerm.escribir ? '<div class="field-row"><div class="field" style="max-width:180px;"><label>Tipo</label><select id="segOT">' + Object.keys(SEG_TIPOS).map(k=>'<option value="' + k + '">' + SEG_TIPOS[k] + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Observación *</label><textarea id="segOX" rows="3" maxlength="2000" placeholder="Qué se habló o qué se acordó con el estudiante…"></textarea></div></div><div id="segOM" style="font-size:13px;margin:4px 0;"></div>' +
      '<div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="segOK" type="button">➕ Agregar observación</button></div>' : '<p class="helptext">Tu rol puede ver las observaciones, pero no escribirlas.</p>') +
    '<div style="margin-top:10px;">' + (l.length ? l.map(o=>'<div style="border-left:3px solid ' + (o.estado === 'abierta' ? 'var(--danger,#c33)' : '#bbb') + ';padding:4px 8px;margin:6px 0;background:#fafafa;">' +
      '<div style="font-size:12px;color:var(--muted);">' + segE(SEG_TIPOS[o.tipo] || o.tipo) + ' · ' + segE(o.autor || '—') + ' · ' + new Date(o.creado).toLocaleString('es-CO', { timeZone:'America/Bogota' }) + ' · <b>' + (o.estado === 'abierta' ? 'Abierta' : 'Cerrada') + '</b>' +
      (o.estado === 'cerrada' ? ' (por ' + segE(o.cerrada_por || '—') + ')' : '') + '</div><div style="white-space:pre-wrap;">' + segE(o.texto) + '</div>' +
      (o.estado === 'abierta' && segPerm.escribir ? '<button class="ghost cp-del" type="button" onclick="segObsCerrar(\'' + segE(o.id) + '\',\'' + segE(doc) + '\')">✔ Marcar como gestionada</button>' : '') + '</div>').join('') : '<p class="helptext">Aún no hay observaciones de este estudiante.</p>') + '</div>';
  const ok = document.getElementById('segOK');
  if(ok) ok.onclick = async ()=>{
    const tx = document.getElementById('segOX').value.trim(), msg = document.getElementById('segOM');
    if(tx.length < 3){ msg.innerHTML = '<span style="color:var(--danger)">Escribe la observación.</span>'; return; }
    ok.disabled = true;
    const { error: e2 } = await sb.rpc('admin_obs_crear', { p_documento: doc, p_tipo: document.getElementById('segOT').value, p_texto: tx });
    if(e2){ ok.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + segE(e2.message) + '</span>'; return; }
    toast('Observación agregada'); await segRecargar(doc);
  };
}
async function segObsCerrar(id, doc){
  const { error } = await sb.rpc('admin_obs_cerrar', { p_id: id }); if(error){ toast(error.message, true); return; }
  toast('Observación marcada como gestionada'); await segRecargar(doc);
}
async function segRecargar(doc){
  const { data } = await sb.rpc('admin_seg_estudiantes'); if(data) segRows = data;
  await segObsPintar(doc); segDibujar();
}
