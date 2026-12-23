/* ===== HOJA DE VIDA 360° DEL ESTUDIANTE (expediente completo + reporte por fechas) =====
   Requiere expediente-estudiante-etapa177.sql. Va en js/ y se carga en administrador.html después de comunicados-empresas.js.
   · Busca al estudiante y muestra TODO en una pantalla: datos personales y de contacto, programa, empresa o lugar de prácticas, planilla mes a mes,
     contrato de aprendizaje, documentos entregados, inasistencias, suspensiones, cambios, prácticas anteriores, observaciones y línea de tiempo.
   · Reporte por fechas: la línea de tiempo se filtra por rango. Se imprime o guarda como PDF y la línea de tiempo se baja en CSV (Excel).
   Seguridad: datos personales y de salud → permiso propio «exp_estudiante» (lo exige la base de datos) y cada consulta queda en auditoría.
   Todo texto se muestra escapado; nunca se traen archivos, claves ni imágenes de firmas. Prefijo exe* para no chocar con otros archivos. */
let exeDoc = '', exeDatos = null, exeBusc = [];
const exeE = s=>String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const exeCss = '.exe-head{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,#2f6f73,#4a9096);color:#fff;border-radius:14px;padding:18px 20px;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
  '.exe-av{width:68px;height:68px;border-radius:50%;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.65);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;flex:none;}' +
  '.exe-head h2{margin:0;font-size:22px;color:#fff;}.exe-sub{opacity:.92;font-size:13px;margin-top:2px;}.exe-badges{margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;}' +
  '.exe-b{display:inline-block;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(255,255,255,.22);color:#fff;border:1px solid rgba(255,255,255,.5);}' +
  '.exe-b.ok{background:#d9f2e3;color:#14633a;border-color:#a8dcbc;}.exe-b.warn{background:#fff1cf;color:#8a5a00;border-color:#ecd28d;}.exe-b.bad{background:#fde0e0;color:#9b1c1c;border-color:#f1b0b0;}' +
  '.exe-contact{margin-left:auto;font-size:13px;text-align:right;line-height:1.6;overflow-wrap:anywhere;}' +
  '.exe-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:12px 0;}' +
  '.exe-kpi{background:#fff;border:1px solid #e3e8ea;border-radius:12px;padding:10px 12px;text-align:center;}.exe-kpi b{display:block;font-size:22px;color:#2f6f73;}.exe-kpi span{font-size:11px;color:#667;text-transform:uppercase;letter-spacing:.3px;}' +
  '.exe-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}' +
  '.exe-sec{background:#fff;border:1px solid #e3e8ea;border-radius:12px;overflow:hidden;grid-column:1/-1;}.exe-sec.half{grid-column:auto;}' +
  '.exe-sec>summary{cursor:pointer;font-weight:700;padding:10px 14px;background:#f2f7f7;color:#2f6f73;}.exe-body{padding:12px 14px;}' +
  '.exe-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 16px;}.exe-kv>div{min-width:0;overflow-wrap:anywhere;}.exe-kv small{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.3px;color:#778;}' +
  '.exe-tl{list-style:none;margin:6px 0 0 6px;padding:0 0 0 14px;border-left:2px solid #cfe0e1;}.exe-tl li{position:relative;padding:0 0 10px 14px;}.exe-tl li:before{content:"";position:absolute;left:-22px;top:4px;width:10px;height:10px;border-radius:50%;background:#2f6f73;}' +
  '.exe-tl .f{font-size:11px;color:#667;}.exe-tl .t{font-weight:700;}' +
  '@media(max-width:760px){.exe-grid{grid-template-columns:1fr;}.exe-sec.half{grid-column:1/-1;}.exe-contact{margin-left:0;text-align:left;}}';
function exeEstilos(){ if(document.getElementById('exeCssTag')) return; const st = document.createElement('style'); st.id = 'exeCssTag'; st.textContent = exeCss; document.head.appendChild(st); }
const exeVolver = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button>';
function exeF(v){
  if(!v) return '—'; const t = String(v), m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(t);
  if(!m) return exeE(t);
  if(/[T ]\d{2}:\d{2}.*(Z|[+-]\d{2}(:?\d{2})?)$/.test(t)) return exeE(new Date(t).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false }));
  return m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '');
}
const exeV = v=>(v === null || v === undefined || v === '') ? '<span style="color:var(--muted)">—</span>' : (v === true ? 'Sí' : v === false ? 'No' : exeE(v));
const exeNo = d=>d && d.no_disponible ? '<p class="helptext">No disponible en este momento.</p>' : '';

async function abrirExpediente(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-expediente'); if(!el) return;
  showScreen('screen-admin-expediente'); exeDoc = ''; exeDatos = null; exeBusc = [];
  exePintarBusqueda();
}
function exePintarBusqueda(msg){
  exeEstilos(); const el = document.getElementById('screen-admin-expediente'); if(!el) return;
  el.innerHTML = exeVolver + '<h2 style="margin:8px 0 4px;">🗂 Hoja de vida 360° del estudiante</h2>' +
    '<p class="helptext" style="margin:0 0 10px;">Todo el expediente de un estudiante en una sola pantalla: datos, empresa, planilla, procesos, documentos y un reporte por fechas. Son datos personales: solo los ve el personal con permiso y cada consulta queda registrada.</p>' +
    '<div class="card"><div class="field"><label>Buscar estudiante (documento, nombre o correo)</label><div style="display:flex;gap:8px;flex-wrap:wrap;">' +
    '<input id="exeQ" placeholder="Ej.: 1033816461 o Machuca" style="flex:1;min-width:200px;" onkeydown="if(event.key===\'Enter\')exeBuscar()"><button class="primary" type="button" onclick="exeBuscar()">🔎 Buscar</button></div></div>' +
    '<div id="exeRes">' + (msg ? '<p style="color:var(--danger)">' + exeE(msg) + '</p>' : exeResHtml()) + '</div></div>';
}
function exeResHtml(){
  if(!exeBusc.length) return '';
  return '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Programa / modalidad</th><th>Sede</th><th></th></tr></thead><tbody>' +
    exeBusc.map(s=>'<tr><td><b>' + exeE(s.nombre) + '</b><br><span class="aud-ref">' + exeE(s.documento) + '</span></td><td>' + exeE(s.programa) + '<br><span class="aud-ref">' + exeE(s.modalidad) + '</span></td><td>' + exeE(s.sede) +
      '</td><td><button class="primary" type="button" onclick="exeAbrirDoc(\'' + exeE(s.documento) + '\')">Abrir hoja de vida</button></td></tr>').join('') + '</tbody></table></div>';
}
async function exeBuscar(){
  const q = (document.getElementById('exeQ') || {}).value || '', r = document.getElementById('exeRes');
  if(q.trim().length < 3){ if(r) r.innerHTML = '<p style="color:var(--danger)">Escribe al menos 3 letras o números.</p>'; return; }
  if(r) r.innerHTML = '<p style="color:var(--muted)">Buscando…</p>';
  const { data, error } = await sb.rpc('admin_expediente_buscar', { p_texto: q });
  if(error){ if(r) r.innerHTML = '<p style="color:var(--danger)">' + exeE(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste expediente-estudiante-etapa177.sql?)' : '') + '</p>'; return; }
  exeBusc = data || []; if(r) r.innerHTML = exeBusc.length ? exeResHtml() : '<p style="color:var(--muted)">No se encontró ningún estudiante con ese dato.</p>';
}
async function exeAbrirDoc(doc){ exeDoc = doc; await exeCargar(); }
async function exeCargar(){
  const el = document.getElementById('screen-admin-expediente'); if(!el) return;
  const d1 = (document.getElementById('exeDesde') || {}).value || null, h1 = (document.getElementById('exeHasta') || {}).value || null;
  el.innerHTML = exeVolver + '<p style="color:var(--muted)">Cargando la hoja de vida…</p>';
  const { data, error } = await sb.rpc('admin_expediente', { p_documento: exeDoc, p_desde: d1, p_hasta: h1 });
  if(error){ exePintarBusqueda(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste expediente-estudiante-etapa177.sql?)' : '')); return; }
  exeDatos = data; exePintarFicha(d1, h1);
}
function exeKV(pares){
  return '<div class="exe-kv">' + pares.map(p=>'<div><small>' + exeE(p[0]) + '</small>' + (p[2] ? p[1] : exeV(p[1])) + '</div>').join('') + '</div>';
}
function exeTabla(cab, filas){
  if(!filas.length) return '<p class="helptext">Sin registros.</p>';
  return '<div class="cupos-wrap"><table class="cupos-table"><thead><tr>' + cab.map(c=>'<th>' + exeE(c) + '</th>').join('') + '</tr></thead><tbody>' +
    filas.map(f=>'<tr>' + f.map(c=>'<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
function exeObj(o, nivel){      // muestra un JSON de datos (p. ej. la hoja de vida) como lista etiquetada, escapado y con tope de profundidad
  nivel = nivel || 0; if(o === null || o === undefined || o === '') return '<span style="color:var(--muted)">—</span>';
  if(typeof o !== 'object') return exeE(String(o).slice(0, 600));
  if(nivel >= 3) return '…';
  if(Array.isArray(o)) return o.length ? '<ul style="margin:2px 0 2px 16px;padding:0;">' + o.slice(0, 40).map(x=>'<li>' + exeObj(x, nivel + 1) + '</li>').join('') + '</ul>' : '<span style="color:var(--muted)">—</span>';
  const ks = Object.keys(o).filter(k=>!/firma|password|clave|token/i.test(k)); if(!ks.length) return '<span style="color:var(--muted)">—</span>';
  return '<div style="display:grid;grid-template-columns:minmax(120px,200px) 1fr;gap:2px 12px;">' + ks.slice(0, 60).map(k=>'<div style="color:var(--muted);">' + exeE(k.replace(/_/g, ' ')) + '</div><div style="min-width:0;overflow-wrap:anywhere;">' + exeObj(o[k], nivel + 1) + '</div>').join('') + '</div>';
}
function exeSec(titulo, cuerpo, half){ return '<details class="exe-sec' + (half ? ' half' : '') + '" open><summary>' + exeE(titulo) + '</summary><div class="exe-body">' + cuerpo + '</div></details>'; }
function exeBadge(txt, tipo){ return txt ? '<span class="exe-b ' + (tipo || '') + '">' + exeE(txt) + '</span>' : ''; }
function exeCabecera(D){
  const p = D.persona || {}, ca = D.contrato_aprendizaje || {}, pr = D.practica || {}, ini = String(p.nombre || '?').trim().split(/\s+/).slice(0, 2).map(w=>w.charAt(0).toUpperCase()).join('');
  const est = String(p.estado_practica || ''), insc = ca.inscripcion && ca.inscripcion.estado;
  const tipoEst = /final|aprob|activa|curso/i.test(est) ? 'ok' : /suspend|cancel|retir|inhab/i.test(est) ? 'bad' : 'warn';
  const emp = pr.asignacion && pr.asignacion.empresa || pr.lugar && pr.lugar.nombre || ((ca.procesos || []).find(x=>/contratado/i.test(x.estado)) || {}).empresa || '';
  return '<div class="exe-head"><div class="exe-av">' + exeE(ini) + '</div><div style="min-width:0;"><h2>' + exeE(p.nombre) + '</h2>' +
    '<div class="exe-sub">' + exeE([(p.tipo_documento || 'Doc.') + ' ' + p.documento, p.programa, p.modalidad, p.sede].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="exe-badges">' + exeBadge(est ? 'Práctica: ' + est : '', tipoEst) + exeBadge(insc ? 'Contrato de aprendizaje: ' + insc : '', /contratado/i.test(insc || '') ? 'ok' : 'warn') +
    exeBadge(emp ? '🏢 ' + emp : '') + exeBadge(p.semestre ? 'Semestre ' + p.semestre : '') + exeBadge(p.cuenta_inhabilitada ? 'Cuenta inhabilitada' : '', 'bad') + '</div></div>' +
    '<div class="exe-contact">' + (p.telefono ? '📞 ' + exeE(p.telefono) + '<br>' : '') + (p.correo ? '✉ ' + exeE(p.correo) + '<br>' : '') + (p.direccion ? '📍 ' + exeE(p.direccion) : '') + '</div></div>';
}
function exeKpis(D){
  const pl = Array.isArray(D.planilla) ? D.planilla : [], num = pl.map(m=>Number(m.promedio)).filter(n=>isFinite(n) && n > 0), prom = num.length ? (num.reduce((a, b)=>a + b, 0) / num.length).toFixed(2) : '—';
  const nd = Array.isArray(D.solicitudes) ? D.solicitudes.reduce((a, x)=>a + (x.documentos || []).length, 0) : '—', vis = ((D.practica || {}).visitas_fechas || []).length;
  const k = (v, t)=>'<div class="exe-kpi"><b>' + exeE(v) + '</b><span>' + exeE(t) + '</span></div>';
  return '<div class="exe-kpis">' + k(prom, 'Promedio planilla') + k(num.length + '/' + pl.length, 'Meses calificados') + k(pl.filter(m=>m.firma_empresa).length + '/' + pl.length, 'Firmas empresa') +
    k(Array.isArray(D.inasistencias) ? D.inasistencias.length : '—', 'Inasistencias') + k(vis, 'Visitas') + k(nd, 'Documentos') + k((D.linea_tiempo || []).length, 'Eventos') + '</div>';
}
function exeTieneDatos(o){ if(o === null || o === undefined || o === '' || o === false) return false; if(typeof o !== 'object') return true; return Object.keys(o).some(k=>exeTieneDatos(o[k])); }
function exeTexto(t, v){ return v ? '<div style="margin:4px 0;"><small style="display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.3px;color:#778;">' + exeE(t) + '</small><div style="white-space:pre-wrap;overflow-wrap:anywhere;">' + exeE(v) + '</div></div>' : ''; }
function exeEval(ev){
  if(!ev || ev.no_disponible) return '<p class="helptext">No disponible en este momento.</p>';
  const r = ev.revision || {}, sv = ev.supervision || {}, es = sv.estudiante || {}, je = sv.jefe || {}, os = sv.obs_supervisor || {};
  if(!exeTieneDatos(ev)) return '<p class="helptext">Aún no hay datos registrados en las visitas de supervisión ni en la revisión de funciones.</p>';
  const si = b=>b ? '✔ firmada' : '— sin firma';
  let h = '';
  if(exeTieneDatos(r)) h += '<h4 style="margin:4px 0;">Revisión de funciones</h4>' + exeKV([['Fecha', r.fecha ? exeF(r.fecha) : ''], ['Modalidad de la visita', r.modalidad_visita], ['Sitio', r.sitio], ['Área', r.area], ['Jefe inmediato', r.jefe_inmediato], ['Supervisor', r.supervisor], ['Tutor', r.tutor],
    ['Firma del jefe', si(r.firma_jefe)], ['Firma del estudiante', si(r.firma_estudiante)], ['Firma del supervisor', si(r.firma_supervisor)]]) +
    exeTexto('Funciones asignadas', r.funciones_asignadas) + exeTexto('Aceptación de funciones', r.aceptacion_funciones) + exeTexto('Observaciones de mejora', r.observaciones_mejora) + exeTexto('Compromisos', r.compromisos);
  if(exeTieneDatos(sv)) h += '<h4 style="margin:12px 0 4px;">Visita de supervisión (evaluación del jefe inmediato y observaciones)</h4>' + exeKV([['Fecha', sv.fecha ? exeF(sv.fecha) : ''], ['Modalidad de la visita', sv.modalidad_visita], ['Sitio', sv.sitio], ['Área', sv.area], ['Jefe inmediato', sv.jefe_inmediato], ['Supervisor', sv.supervisor]]) +
    '<div style="margin-top:8px;"><b>Jefe inmediato</b> · ' + si(je.firma) + '</div>' + exeTexto('Pregunta 1', je.p1) + exeTexto('Pregunta 2', je.p2) + exeTexto('Comentarios del jefe', je.comentarios) +
    '<div style="margin-top:8px;"><b>Estudiante</b> · ' + si(es.firma) + '</div>' + exeTexto('Pregunta 1', es.p1) + exeTexto('Pregunta 2', es.p2) + exeTexto('Comentarios del estudiante', es.comentarios) +
    '<div style="margin-top:8px;"><b>Supervisor</b> · ' + si(os.firma) + '</div>' + exeTexto('Comentarios del supervisor', os.comentarios);
  return h;
}
function exePrevia(x){
  const pl = x.planilla || [], num = pl.map(m=>Number(m.promedio)).filter(n=>isFinite(n) && n > 0), prom = num.length ? (num.reduce((a, b)=>a + b, 0) / num.length).toFixed(2) : '—';
  return '<div class="note-box" style="margin:8px 0;"><b>Práctica ' + exeE(x.numero) + ' · ' + exeE(x.modalidad) + '</b> ' + exeBadge(x.finalizada ? 'Finalizada' : 'No finalizada', x.finalizada ? 'ok' : 'warn') +
    '<div style="margin:6px 0;">' + exeKV([['Programa', x.programa], ['Semestre', x.semestre], ['Periodo', x.periodo], ['Sede', x.sede], ['Rotación', x.rotacion], ['Archivada', exeF(x.archivada)], ['Autorizó', x.autorizado_por], ['Motivo', x.motivo], ['Promedio de la planilla', prom]]) + '</div>' +
    ((x.empresas || []).length ? '<h4 style="margin:8px 0 4px;">Empresa / lugar</h4>' + exeTabla(['Empresa', 'Dirección', 'Ciudad', 'Teléfono', 'Estado'], x.empresas.map(e=>[exeV(e.empresa), exeV(e.direccion), exeV(e.ciudad), exeV(e.telefono), exeV(e.estado)])) : '') +
    '<h4 style="margin:8px 0 4px;">Planilla y notas</h4>' + exeTabla(['Mes', 'Sitio', 'Inicio', 'Fin', 'Ser', 'Desempeño', 'Producto', 'Conocimiento', 'Promedio', 'Firma empresa', 'Firma estudiante'],
      pl.map(m=>[exeE(m.mes), exeV(m.sitio), exeF(m.inicio), exeF(m.fin), exeV(m.ser), exeV(m.desempeno), exeV(m.producto), exeV(m.conocimiento), '<b>' + exeV(m.promedio) + '</b>', m.firma_empresa ? '✔' : '—', m.firma_estudiante ? '✔' : '—'])) +
    '<h4 style="margin:10px 0 4px;">Evaluación de las visitas y revisión de funciones</h4>' + exeEval(x.evaluacion) +
    ((x.visitas || []).length ? '<h4 style="margin:8px 0 4px;">Visitas de supervisión</h4>' + exeTabla(['Supervisor', 'Estado', 'Asignada'], x.visitas.map(v=>[exeV(v.supervisor), exeV(v.estado), exeF(v.asignada)])) : '') +
    ((x.inasistencias || []).length ? '<h4 style="margin:8px 0 4px;">Inasistencias</h4>' + exeTabla(['Desde', 'Hasta', 'Tipo', 'Estado', 'Motivo'], x.inasistencias.map(i=>[exeF(i.desde), exeF(i.hasta), exeV(i.tipo), exeV(i.estado), exeV(i.motivo)])) : '') +
    ((x.cambios_empresa || []).length ? '<h4 style="margin:8px 0 4px;">Cambios de empresa</h4>' + exeTabla(['Fecha', 'Empresa', 'Estado', 'Motivo'], x.cambios_empresa.map(i=>[exeF(i.fecha), exeV(i.empresa), exeV(i.estado), exeV(i.motivo)])) : '') + '</div>';
}
function exeCuerpo(D){
  const p = D.persona || {}, pr = D.practica || {}, ca = D.contrato_aprendizaje || {}, h = [];
  h.push(exeSec('👤 Datos personales y de contacto', exeKV([['Nombre', p.nombre], ['Documento', (p.tipo_documento ? p.tipo_documento + ' ' : '') + p.documento], ['Correo', p.correo], ['Teléfono', p.telefono],
    ['Dirección', p.direccion], ['Fecha de nacimiento', p.fecha_nacimiento ? exeF(p.fecha_nacimiento) : ''], ['EPS', p.eps], ['Contacto de emergencia', p.contacto_emergencia], ['Teléfono de emergencia', p.telefono_emergencia]]), true));
  h.push(exeSec('🎓 Programa y práctica', exeKV([['Programa', p.programa], ['Modalidad', p.modalidad], ['Sede', p.sede], ['Semestre', p.semestre], ['Periodo', p.periodo], ['Jornada', p.jornada],
    ['Rotación', p.rotacion], ['Estado de la práctica', p.estado_practica], ['Motivo', p.estado_practica_motivo], ['Último ingreso', p.ultimo_acceso ? exeF(p.ultimo_acceso) : ''], ['Cuenta inhabilitada', p.cuenta_inhabilitada]]), true));
  let lug = exeNo(pr);
  if(!pr.no_disponible){
    const a = pr.asignacion, l = pr.lugar, j = pr.jefe;
    lug += (a ? '<h4 style="margin:6px 0 4px;">Empresa asignada (prácticas)</h4>' + exeKV([['Empresa', a.empresa], ['Dirección', a.direccion], ['Ciudad', a.ciudad], ['Teléfono', a.telefono], ['Contacto', a.contacto], ['Correo', a.correo], ['Jornada', a.jornada], ['Asignada', a.asignada ? exeF(a.asignada) : '']]) : '') +
      (l ? '<h4 style="margin:10px 0 4px;">Lugar de prácticas (' + exeE(l.estado) + ')</h4>' + exeKV([['Lugar', l.nombre], ['Dirección', l.direccion], ['Ciudad', l.ciudad], ['Contacto', l.contacto], ['Teléfono', l.telefono], ['Correo', l.correo]]) : '') +
      (j ? '<h4 style="margin:10px 0 4px;">Jefe inmediato</h4>' + exeKV([['Nombre', j.nombre], ['Cargo', j.cargo], ['Teléfono', j.telefono], ['Correo', j.correo]]) : '') +
      ((pr.empresas_planilla || []).length ? '<h4 style="margin:10px 0 4px;">Empresas con acceso a su planilla</h4>' + exeTabla(['Empresa', 'Correo'], pr.empresas_planilla.map(e=>[exeE(e.nombre), exeE(e.correo)])) : '') +
      ((pr.visitas_asignadas || []).length || (pr.visitas_fechas || []).length ? '<h4 style="margin:10px 0 4px;">Supervisor y visitas</h4>' +
        exeTabla(['Supervisor', 'Correo', 'Estado', 'Asignada'], (pr.visitas_asignadas || []).map(v=>[exeV(v.supervisor), exeV(v.correo), exeE(v.estado), exeF(v.asignada)])) +
        exeTabla(['Visita', 'Fecha', 'Hora'], (pr.visitas_fechas || []).map(v=>[exeE(v.visita), exeF(v.fecha), exeV(v.hora)])) : '');
    if(!a && !l && !j) lug += '<p class="helptext">Aún no tiene empresa o lugar de prácticas registrado.</p>';
  }
  h.push(exeSec('🏢 Empresa, lugar y supervisión', lug));
  const pl = Array.isArray(D.planilla) ? D.planilla : [];
  h.push(exeSec('📋 Planilla mes a mes', exeNo(D.planilla) + (Array.isArray(D.planilla) && !pl.some(m=>m.sitio || m.inicio || m.fin || m.ser != null || m.desempeno != null || m.producto != null || m.conocimiento != null || m.observaciones) ? '<p class="helptext">La planilla mensual aún no tiene sitio, fechas ni notas diligenciados' + (pl.some(m=>m.firma_estudiante) ? ' (solo hay firmas del estudiante)' : '') + '. En RAP y RLP la evaluación del jefe inmediato se registra en las visitas: mírala en «Visitas de supervisión y evaluación».</p>' : '') + (Array.isArray(D.planilla) ? exeTabla(['Mes', 'Sitio', 'Inicio', 'Fin', 'Ser', 'Desempeño', 'Producto', 'Conocimiento', 'Promedio', 'Firma empresa', 'Firma estudiante'],
    pl.map(m=>[exeE(m.mes), exeV(m.sitio), exeF(m.inicio), exeF(m.fin), exeV(m.ser), exeV(m.desempeno), exeV(m.producto), exeV(m.conocimiento), '<b>' + exeV(m.promedio) + '</b>', m.firma_empresa ? '✔' : '—', m.firma_estudiante ? '✔' : '—'])) : '')));
  h.push(exeSec('🧾 Visitas de supervisión y evaluación del jefe inmediato', exeEval(D.evaluacion_visitas)));
  if(ca.no_disponible) h.push(exeSec('📑 Contrato de aprendizaje', exeNo(ca)));
  else if(ca.inscripcion || (ca.procesos || []).length)
    h.push(exeSec('📑 Contrato de aprendizaje', (ca.inscripcion ? exeKV([['Estado de la inscripción', ca.inscripcion.estado], ['Pagos verificados', ca.inscripcion.pagos_verificados], ['Hoja de vida completa', ca.inscripcion.hv_completa],
        ['Inscrita', ca.inscripcion.inscrita ? exeF(ca.inscripcion.inscrita) : ''], ['Verificada', ca.inscripcion.verificado_at ? exeF(ca.inscripcion.verificado_at) : ''], ['Observación', ca.inscripcion.observacion]]) : '') +
      '<h4 style="margin:10px 0 4px;">Procesos y contratos</h4>' + exeTabla(['Empresa', 'Estado', 'Contrato', 'Práctica productiva', 'Contacto'],
        (ca.procesos || []).map(x=>['<b>' + exeE(x.empresa) + '</b>' + (x.etapa === 2 ? ' <span class="aud-ref">(2.º contrato)</span>' : '') + '<br><span class="aud-ref">' + exeE([x.direccion, x.ciudad].filter(Boolean).join(', ')) + '</span>',
          exeE(x.estado) + '<br><span class="aud-ref">' + exeF(x.desde) + '</span>', x.contrato ? exeE(x.contrato.estado) + (x.contrato.previo ? ' (contrato previo)' : '') + '<br><span class="aud-ref">' + exeF(x.contrato.subido_en) + '</span>' : '—',
          x.prod_ini || x.prod_fin ? exeF(x.prod_ini) + ' a ' + exeF(x.prod_fin) : '—', exeV(x.contacto) + '<br><span class="aud-ref">' + exeV(x.telefono) + '</span>'])) +
      (ca.hoja_de_vida && Object.keys(ca.hoja_de_vida).length ? '<h4 style="margin:10px 0 4px;">Hoja de vida registrada</h4>' + exeObj(ca.hoja_de_vida) : '')));
  if(D.preinscripcion && Object.keys(D.preinscripcion).length) h.push(exeSec('📝 Datos de preinscripción', exeObj(D.preinscripcion)));
  const so = D.solicitudes;
  h.push(exeSec('📂 Solicitudes de práctica y documentos entregados', exeNo(so) + (Array.isArray(so) ? (so.length ? so.map(x=>'<div class="note-box" style="margin:6px 0;"><b>' + exeE(x.modalidad) + '</b> · ' + exeE(x.estado) +
      ' <span class="aud-ref">creada ' + exeF(x.creada) + (x.resuelta ? ' · resuelta ' + exeF(x.resuelta) + ' por ' + exeE(x.resuelta_por || '—') : '') + '</span>' + (x.observacion ? '<br>' + exeE(x.observacion) : '') +
      (x.datos && Object.keys(x.datos).length ? '<details style="margin:6px 0;"><summary style="cursor:pointer;font-weight:700;">Datos del formulario de la solicitud</summary>' + exeObj(x.datos) + '</details>' : '') +
      exeTabla(['Documento requerido', 'Archivo', 'Estado', 'Subido'], (x.documentos || []).map(dc=>[exeE(dc.requisito), exeE(dc.archivo), exeE(dc.estado) + (dc.observacion ? '<br><span class="aud-ref">' + exeE(dc.observacion) + '</span>' : ''), exeF(dc.subido)])) + '</div>').join('') : '<p class="helptext">Sin solicitudes.</p>') : '')));
  const ina = D.inasistencias, su = D.suspensiones, cb = D.cambios || {}, an = D.practicas_anteriores;
  h.push(exeSec('🩺 Inasistencias y suspensiones', exeNo(ina) + (Array.isArray(ina) ? '<h4 style="margin:4px 0;">Inasistencias</h4>' + exeTabla(['Desde', 'Hasta', 'Tipo', 'Estado', 'Reportó', 'Motivo'], ina.map(i=>[exeF(i.desde), exeF(i.hasta), exeE(i.tipo), exeE(i.estado), exeE(i.reportado_por), exeV(i.motivo)])) : '') +
    exeNo(su) + (Array.isArray(su) ? '<h4 style="margin:10px 0 4px;">Suspensiones de la práctica</h4>' + exeTabla(['Tipo', 'Inicio', 'Fecha prevista', 'Reintegro', 'Estado'], su.map(i=>[exeE(i.tipo), exeF(i.inicio), exeF(i.prevista), exeF(i.reintegro), exeE(i.estado)])) : '')));
  h.push(exeSec('🔁 Cambios de empresa y de modalidad', exeNo(cb) + (cb.empresa ? '<h4 style="margin:4px 0;">Cambios de empresa</h4>' + exeTabla(['Fecha', 'Empresa', 'Estado', 'Motivo'], cb.empresa.map(i=>[exeF(i.fecha), exeV(i.empresa), exeE(i.estado), exeV(i.motivo)])) +
      '<h4 style="margin:10px 0 4px;">Cambios de modalidad</h4>' + exeTabla(['Fecha', 'De', 'A', 'Estado'], (cb.modalidad || []).map(i=>[exeF(i.fecha), exeE(i.de), exeE(i.a), exeE(i.estado)])) : '') +
    ''));
  h.push(exeSec('🗃 Prácticas anteriores archivadas (con sus notas y su historia)', exeNo(an) + (Array.isArray(an) ? (an.length ? an.map(exePrevia).join('') : '<p class="helptext">Sin prácticas anteriores archivadas.</p>') : '')));
  const ob = D.observaciones;
  if(ob && ob.sin_permiso) h.push(exeSec('📝 Observaciones de seguimiento', '<p class="helptext">Tu rol no tiene habilitado «Seguimiento de estudiantes», por eso no se muestran.</p>'));
  else h.push(exeSec('📝 Observaciones de seguimiento', exeNo(ob) + (Array.isArray(ob) ? exeTabla(['Fecha', 'Tipo', 'Estado', 'Observación', 'Autor'], ob.map(i=>[exeF(i.fecha), exeE(i.tipo), exeE(i.estado), exeE(i.texto), exeV(i.autor)])) : '')));
  const tl = D.linea_tiempo || [];
  h.push(exeSec('🕑 Reporte por fechas · línea de tiempo' + (D.desde || D.hasta ? ' (' + (D.desde ? exeF(D.desde) : '…') + ' a ' + (D.hasta ? exeF(D.hasta) : '…') + ')' : ''),
    tl.length ? '<ul class="exe-tl">' + tl.map(e=>'<li><div class="f">' + exeF(e.fecha) + '</div><div class="t">' + exeE(e.tipo) + '</div><div>' + exeE(e.detalle) + '</div></li>').join('') + '</ul>' : '<p class="helptext">Sin eventos en este rango.</p>'));
  return '<div class="exe-grid">' + h.join('') + '</div>';
}
function exePintarFicha(d1, h1){
  exeEstilos(); const el = document.getElementById('screen-admin-expediente'); if(!el || !exeDatos) return;
  const p = exeDatos.persona || {};
  el.innerHTML = '<div class="no-print">' + exeVolver + ' <button class="linkbtn" onclick="exePintarBusqueda()">🔎 Buscar otro estudiante</button></div>' +
    '<p class="helptext" style="margin:4px 0 8px;">Hoja de vida 360° · generada el ' + exeF(exeDatos.generado) + '</p>' + exeCabecera(exeDatos) + exeKpis(exeDatos) +
    '<div class="card no-print"><div class="actions-row" style="justify-content:flex-start;gap:10px;flex-wrap:wrap;align-items:flex-end;">' +
    '<div class="field" style="margin:0;"><label>Reporte desde</label><input type="date" id="exeDesde" value="' + exeE(d1 || '') + '"></div>' +
    '<div class="field" style="margin:0;"><label>Hasta</label><input type="date" id="exeHasta" value="' + exeE(h1 || '') + '"></div>' +
    '<button class="primary" type="button" onclick="exeCargar()">Aplicar fechas</button><button class="ghost" type="button" onclick="document.getElementById(\'exeDesde\').value=\'\';document.getElementById(\'exeHasta\').value=\'\';exeCargar()">Quitar fechas</button>' +
    '<button class="primary" type="button" onclick="exeImprimir()">🖨 Imprimir / guardar PDF</button><button class="ghost" type="button" onclick="exeCsv()">⬇ Línea de tiempo (Excel/CSV)</button></div>' +
    '<p class="helptext" style="margin:6px 0 0;">Las fechas filtran la línea de tiempo y el reporte impreso. Para guardar en PDF, elige «Guardar como PDF» en la ventana de impresión. Datos personales: no los compartas fuera de la institución.</p></div>' + exeCuerpo(exeDatos);
}
function exeImprimir(){
  if(!exeDatos) return;
  const css = 'body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#111;margin:18px;} h1{font-size:18px;margin:0 0 2px;} .sub{color:#555;margin:0 0 10px;} .section-bar{background:#2f6f73;color:#fff;padding:4px 8px;font-weight:bold;margin:12px 0 6px;font-size:12px;} ' +
    'table{border-collapse:collapse;width:100%;margin:4px 0;} th,td{border:1px solid #bbb;padding:3px 5px;text-align:left;vertical-align:top;} th{background:#eee;} .aud-ref{color:#555;font-size:10px;} h4{margin:8px 0 3px;font-size:12px;} .note-box{border:1px solid #ccc;padding:6px;margin:6px 0;} ' +
    'tr{page-break-inside:avoid;} .exe-sec{page-break-inside:auto;} .cupos-wrap{overflow:visible;} .helptext{color:#555;} .exe-grid{gap:8px;} .exe-sec>summary{background:#eef5f5 !important;-webkit-print-color-adjust:exact;print-color-adjust:exact;} ' + exeCss;
  const p = exeDatos.persona || {};
  const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Hoja de vida 360° · ' + exeE(p.documento) + '</title><style>' + css + '</style></head><body>' +
    '<p class="sub">Hoja de vida 360° del estudiante · Generada el ' + exeF(exeDatos.generado) + ' · Documento confidencial: contiene datos personales.</p>' + exeCabecera(exeDatos) + exeKpis(exeDatos) + exeCuerpo(exeDatos) + '</body></html>';
  const old = document.getElementById('exeFrame'); if(old) old.remove();
  const f = document.createElement('iframe'); f.id = 'exeFrame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(f);
  const w = f.contentWindow, d = w.document; d.open(); d.write(html); d.close();
  setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){ toast('No se pudo abrir la impresión: ' + e.message, true); } }, 400);
}
function exeCsv(){
  if(!exeDatos) return;
  const cel = v=>{ let t = String(v == null ? '' : v).replace(/\r?\n/g, ' '); if(/^[=+\-@\t]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  const filas = [['Fecha', 'Qué', 'Detalle']].concat((exeDatos.linea_tiempo || []).map(e=>[e.fecha, e.tipo, e.detalle]));
  const blob = new Blob(['\ufeff' + filas.map(r=>r.map(cel).join(';')).join('\r\n')], { type:'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'linea-de-tiempo-' + String((exeDatos.persona || {}).documento || 'estudiante').replace(/[^0-9A-Za-z]/g, '') + '.csv';
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
