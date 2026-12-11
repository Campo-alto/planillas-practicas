/* ===== VISTA PREVIA DE LA PLANILLA (SOLO LECTURA) =====
   Requiere planilla-vista-etapa129.sql. Va en js/ y se carga en administrador.html (después de actividad-personal.js).
   Muestra la planilla de un estudiante sin ningún campo editable y marca en rojo lo que falta: datos, meses (sitio, fechas, 4 notas, firmas) y visitas.
   No se envían las imágenes de las firmas, solo si existen. Todo se valida en el servidor (permiso «Estudiantes registrados») y cada consulta queda en auditoría. */
let plvDatos = null;
const plvE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PLV_COMP = [['ser', 'Evaluación del ser'], ['desempeno', 'Evaluación de desempeño'], ['producto', 'Evidencia de producto'], ['conocimiento', 'Evaluación de conocimientos']];
const PLV_NIVEL = { 5: 'Excelente', 4: 'Bueno', 3: 'Aceptable', 2: 'En desarrollo', 1: 'Por desarrollar' };
function plvFecha(d){ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }

async function abrirPlanillaVista(doc){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-planilla-vista'); if(!el) return;
  showScreen('screen-admin-planilla-vista');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">👁 Vista previa de la planilla (solo lectura)</h2>' +
    '<p class="helptext">Mira la planilla de un estudiante tal como está hoy y qué le falta. Desde aquí no se puede cambiar nada.</p>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:flex-end;gap:8px;flex-wrap:wrap;"><div class="field" style="min-width:260px;"><label>Buscar por documento o nombre</label><input id="plvQ" placeholder="Escribe al menos 3 caracteres"></div><button class="primary" onclick="plvBuscar()">Buscar</button></div>' +
    '<div id="plvLista" style="margin:8px 0;"></div><div id="plvPlanilla"></div>';
  document.getElementById('plvQ').addEventListener('keydown', e=>{ if(e.key === 'Enter') plvBuscar(); });
  if(doc) plvVer(doc);
}
async function plvBuscar(){
  const q = document.getElementById('plvQ').value.trim(), l = document.getElementById('plvLista');
  if(q.length < 3){ l.innerHTML = '<span class="helptext">Escribe al menos 3 caracteres.</span>'; return; }
  const { data, error } = await sb.rpc('admin_planilla_buscar', { p_texto: q });
  if(error){ l.innerHTML = '<span style="color:var(--danger)">' + plvE(error.message) + ' (¿ejecutaste planilla-vista-etapa129.sql?)</span>'; return; }
  l.innerHTML = data.length ? data.map(s=>'<button class="ghost" style="margin:3px;" data-d="' + plvE(s.documento) + '" onclick="plvVer(this.dataset.d)">' + plvE(s.nombre) + ' · ' + plvE(s.documento) + ' <span class="aud-ref">' + plvE(s.modalidad || 'sin modalidad') + (s.sede ? ' · ' + plvE(s.sede) : '') + '</span></button>').join('') : '<span class="helptext">No se encontró ningún estudiante.</span>';
}
async function plvVer(doc){
  const { data, error } = await sb.rpc('admin_planilla_vista', { p_documento: doc }); if(error){ toast(error.message, true); return; }
  plvDatos = data; plvPintar();
  const t = document.getElementById('plvPlanilla'); if(t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const plvOk = (v, txt)=>v ? '<span style="color:#0f766e;font-weight:600;">✔ ' + (txt || plvE(v)) + '</span>' : '<span style="color:#dc2626;font-weight:700;background:#fee2e2;padding:1px 7px;border-radius:6px;">Falta</span>';
const plvFirma = v=>v ? '<span style="color:#0f766e;font-weight:600;">✔ Firmado</span>' : '<span style="color:#dc2626;font-weight:700;background:#fee2e2;padding:1px 7px;border-radius:6px;">Sin firmar</span>';
function plvPintar(){
  const d = plvDatos, e = d.estudiante, faltan = [], faltanV = []; let total = 0, hechos = 0;
  const chk = (cond, lista, txt)=>{ total++; if(cond) hechos++; else lista.push(txt); };
  const campos = [['sede', 'Sede'], ['semestre', 'Semestre'], ['modalidad', 'Modalidad'], ['periodo', 'Periodo académico'], ['programa', 'Programa'], ['correo', 'Correo']];
  const datosHtml = '<table class="resumen-table"><tbody>' + '<tr><th>Estudiante</th><td colspan="3"><b>' + plvE(e.nombre) + '</b> · ' + plvE(e.documento) + '</td></tr>' +
    [0, 2, 4].map(i=>'<tr>' + [i, i + 1].map(k=>'<th>' + campos[k][1] + '</th><td>' + plvOk(e[campos[k][0]]) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  campos.forEach(c=>chk(e[c[0]], faltan, 'Datos: ' + c[1]));
  const meses = d.meses.map(m=>{
    const i = m.n - 1, notas = PLV_COMP.map(c=>(d.competencias[c[0]] || [])[i]);
    const etq = d.num_meses === 1 ? 'Nota' : 'Mes ' + m.n, completo = notas.every(x=>x != null);
    chk(m.sitio, faltan, etq + ': sitio de prácticas'); chk(m.inicio, faltan, etq + ': fecha de inicio'); chk(m.fin, faltan, etq + ': fecha final');
    PLV_COMP.forEach((c, k)=>chk(notas[k] != null, faltan, etq + ': ' + c[1] + ' (nota de la empresa)'));
    chk(m.firma_empresa, faltan, etq + ': firma de la empresa'); chk(m.firma_estudiante, faltan, etq + ': firma del estudiante');
    return '<div class="card" style="margin:8px 0;"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;"><b>' + etq + '</b><span class="aud-ref">' + (m.bloqueado ? '🔒 Bloqueado · ' : '') + (completo ? (m.subido ? '✅ Nota subida a la plataforma' : '⬜ Nota sin subir a la plataforma') : 'Sin calificar') + '</span></div>' +
      '<table class="resumen-table"><tbody><tr><th>Sitio</th><td>' + plvOk(m.sitio) + '</td><th>Inicio</th><td>' + plvOk(m.inicio, plvFecha(m.inicio)) + '</td><th>Final</th><td>' + plvOk(m.fin, plvFecha(m.fin)) + '</td></tr>' +
      PLV_COMP.map((c, k)=>'<tr><th colspan="2">' + c[1] + '</th><td colspan="4">' + (notas[k] != null ? '<b>' + notas[k] + '</b> · ' + (PLV_NIVEL[notas[k]] || '') : plvOk(false)) + '</td></tr>').join('') +
      '<tr><th>Firma empresa</th><td>' + plvFirma(m.firma_empresa) + '</td><th>Firma estudiante</th><td>' + plvFirma(m.firma_estudiante) + '</td><th>Observaciones</th><td>' + (m.observaciones ? plvE(m.observaciones) : '<span class="aud-ref">—</span>') + '</td></tr></tbody></table></div>';
  }).join('');
  const v = d.visita, s = d.supervision;
  let totalV = 0, hechosV = 0; const chk2 = (c, t)=>{ totalV++; if(c) hechosV++; else faltanV.push(t); };
  chk2(v.fecha, 'Visita 1: fecha'); chk2(v.supervisor, 'Visita 1: supervisor'); chk2(v.sitio, 'Visita 1: sitio'); chk2(v.firma_jefe, 'Visita 1: firma del jefe'); chk2(v.firma_estudiante, 'Visita 1: firma del estudiante'); chk2(v.firma_supervisor, 'Visita 1: firma del supervisor');
  chk2(s.fecha, 'Visita 2: fecha'); chk2(s.est_p1 && s.est_p2, 'Visita 2: respuestas del estudiante'); chk2(s.jefe_p1 && s.jefe_p2, 'Visita 2: respuestas del jefe'); chk2(s.est_firma, 'Visita 2: firma del estudiante'); chk2(s.jefe_firma, 'Visita 2: firma del jefe'); chk2(s.sup_firma, 'Visita 2: firma del supervisor');
  const visHtml = '<div class="card" style="margin:8px 0;"><b>Visitas de supervisión</b><table class="resumen-table"><tbody>' +
    '<tr><th>Visita 1 · fecha</th><td>' + plvOk(v.fecha, plvFecha(v.fecha)) + '</td><th>Supervisor</th><td>' + plvOk(v.supervisor) + '</td><th>Sitio</th><td>' + plvOk(v.sitio) + '</td></tr>' +
    '<tr><th>Firma jefe</th><td>' + plvFirma(v.firma_jefe) + '</td><th>Firma estudiante</th><td>' + plvFirma(v.firma_estudiante) + '</td><th>Firma supervisor</th><td>' + plvFirma(v.firma_supervisor) + '</td></tr>' +
    '<tr><th>Visita 2 · fecha</th><td>' + plvOk(s.fecha, plvFecha(s.fecha)) + '</td><th>Respuestas estudiante</th><td>' + plvOk(s.est_p1 && s.est_p2, 'Completas') + '</td><th>Respuestas jefe</th><td>' + plvOk(s.jefe_p1 && s.jefe_p2, 'Completas') + '</td></tr>' +
    '<tr><th>Firma estudiante</th><td>' + plvFirma(s.est_firma) + '</td><th>Firma jefe</th><td>' + plvFirma(s.jefe_firma) + '</td><th>Firma supervisor</th><td>' + plvFirma(s.sup_firma) + '</td></tr></tbody></table></div>';
  const pct = total ? Math.round(hechos * 100 / total) : 0, pctV = totalV ? Math.round(hechosV * 100 / totalV) : 0, col = p=>p === 100 ? '#0f766e' : p >= 50 ? '#d97706' : '#dc2626';
  const barra = (p, t)=>'<div style="margin:4px 0;"><div style="font-size:12.5px;">' + t + ' <b>' + p + '%</b></div><div style="background:#eef2f2;border-radius:6px;height:14px;"><div style="width:' + Math.max(2, p) + '%;background:' + col(p) + ';height:14px;border-radius:6px;"></div></div></div>';
  document.getElementById('plvPlanilla').innerHTML = '<div class="note-box" style="margin:8px 0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><span>🔒 <b>Vista de solo lectura.</b> ' + plvE(e.nombre) + ' · ' + plvE(e.modalidad || 'sin modalidad') + ' · ' + plvE(e.sede || 'sin sede') + '</span><button class="primary" onclick="plvPdf()">📄 Vista previa en PDF</button></div>' +
    '<div class="card" style="margin:8px 0;">' + barra(pct, 'Planilla (datos, meses, notas y firmas)') + barra(pctV, 'Visitas de supervisión (no todas las modalidades las requieren)') +
    '<b style="display:block;margin-top:8px;">Qué falta (' + faltan.length + ')</b>' + (faltan.length ? '<ul style="margin:4px 0 0 18px;columns:2;font-size:13px;">' + faltan.map(x=>'<li>' + plvE(x) + '</li>').join('') + '</ul>' : '<p class="helptext">✅ Nada pendiente en la planilla.</p>') +
    (faltanV.length ? '<b style="display:block;margin-top:8px;">Pendiente en visitas (' + faltanV.length + ')</b><ul style="margin:4px 0 0 18px;columns:2;font-size:13px;">' + faltanV.map(x=>'<li>' + plvE(x) + '</li>').join('') + '</ul>' : '') + '</div>' +
    '<h4 style="margin:10px 0 4px;">Datos del estudiante</h4>' + datosHtml + '<h4 style="margin:12px 0 4px;">Meses y calificaciones</h4>' + meses + visHtml +
    '<div class="actions-row" style="justify-content:flex-end;gap:8px;"><button class="primary" onclick="plvPdf()">📄 Vista previa en PDF</button><button class="primary" onclick="plvComoEmpresa(0)">🏢 Ver como la empresa</button><button class="ghost" onclick="window.print()">🖨 Imprimir esta vista</button></div>';
}

/* ---------- Ver como la empresa (solo lectura) ---------- */
let plvEmp = null;
async function plvComoEmpresa(mes){
  if(!plvEmp || plvEmp.doc !== plvDatos.estudiante.documento){
    const { data, error } = await sb.rpc('admin_empresa_vista', { p_documento: plvDatos.estudiante.documento });
    if(error){ toast(error.message + ' (¿ejecutaste empresa-vista-etapa130.sql?)', true); return; }
    plvEmp = { doc: plvDatos.estudiante.documento, data };
  }
  const d = plvDatos, x = plvEmp.data, e = d.estudiante, i = Math.min(mes || 0, d.meses.length - 1), m = d.meses[i] || {};
  const crit = (typeof CRITERIOS_PDF !== 'undefined') ? CRITERIOS_PDF : {};
  const pills = d.meses.map((mm, k)=>{ const n = PLV_COMP.filter(c=>(d.competencias[c[0]] || [])[k] != null).length; const icon = mm.bloqueado ? '🔒' : n === 4 ? '✅' : n > 0 ? '◐' : '○';
    return '<button class="' + (k === i ? 'primary' : 'ghost') + '" style="margin:2px;" onclick="plvComoEmpresa(' + k + ')">' + (d.num_meses === 1 ? 'Nota' : 'Mes ' + mm.n) + ' ' + icon + ' <span class="aud-ref">' + n + '/4</span></button>'; }).join('');
  const calif = PLV_COMP.map(c=>{
    const v = (d.competencias[c[0]] || [])[i], niv = (crit[c[0]] || {}).niveles || {};
    return '<div style="border:1px solid #ddd;border-radius:10px;padding:8px 12px;margin:8px 0;"><b>' + (crit[c[0]] ? plvE(crit[c[0]].titulo) : plvE(c[1])) + '</b>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;">' + [5, 4, 3, 2, 1].map(n=>'<span style="padding:3px 10px;border-radius:14px;font-size:12.5px;border:1px solid ' + (v === n ? '#0f766e' : '#ccc') + ';background:' + (v === n ? '#0f766e' : '#fff') + ';color:' + (v === n ? '#fff' : '#555') + ';">' + n + ' · ' + PLV_NIVEL[n] + '</span>').join('') + '</div>' +
      (v != null ? '<div style="font-size:12.5px;color:#444;">' + plvE(niv[v] || '') + '</div>' : '<span style="color:#dc2626;font-weight:700;background:#fee2e2;padding:1px 7px;border-radius:6px;">La empresa aún no ha calificado esta competencia</span>') + '</div>'; }).join('');
  const asig = (x.asignaciones || []).map(a=>'<tr><td>' + plvE(a.empresa) + '<br><span class="aud-ref">NIT ' + plvE(a.nit || '—') + '</span></td><td>' + plvE(a.contacto || '—') + '<br><span class="aud-ref">' + plvE(a.correo || '') + '</span></td><td>' + plvE(a.programa) + ' · ' + plvE(a.jornada) + '</td><td>' + (a.estado === 'activa' ? '✔ Activa' : 'Liberada') + '</td><td class="aud-nw">' + plvFecha(a.desde) + (a.hasta ? ' → ' + plvFecha(a.hasta) : '') + '</td></tr>').join('');
  const mov = (x.movimientos || []).map(r=>'<tr><td class="aud-nw">' + plvE(String(r.fecha || '').replace('T', ' ').slice(0, 16)) + '</td><td>' + plvE(r.usuario) + ' <span class="aud-ref">(' + plvE(r.rol) + ')</span></td><td>' + plvE(r.actividad) + '</td><td>' + plvE(r.objeto) + '</td></tr>').join('');
  const prev = document.getElementById('plvEmpModal'); if(prev) prev.remove();
  const mo = document.createElement('div'); mo.id = 'plvEmpModal'; mo.className = 'cor-modal';
  mo.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:980px;max-height:92vh;overflow:auto;"><h3 style="margin:0;">🏢 Así lo ve la empresa · ' + plvE(e.nombre) + '</h3>' +
    '<div class="note-box" style="margin:6px 0;">🔒 Vista de solo lectura: no se puede calificar ni firmar desde aquí.</div>' +
    '<b>Empresa(s) con este estudiante</b>' + (asig ? '<table class="cupos-table"><thead><tr><th>Empresa</th><th>Contacto</th><th>Cupo</th><th>Estado</th><th>Fechas</th></tr></thead><tbody>' + asig + '</tbody></table>' : '<p class="helptext">Sin empresa asignada en cupos. (Si es contrato de aprendizaje, la empresa se ve en ese módulo.)</p>') +
    '<div style="margin:10px 0 2px;">' + pills + '</div>' +
    '<table class="resumen-table"><tbody><tr><th>Sitio de prácticas</th><td>' + plvOk(m.sitio) + '</td><th>Inicio</th><td>' + plvOk(m.inicio, plvFecha(m.inicio)) + '</td><th>Final</th><td>' + plvOk(m.fin, plvFecha(m.fin)) + '</td></tr>' +
    '<tr><th>Firma empresa</th><td>' + plvFirma(m.firma_empresa) + '</td><th>Firma estudiante</th><td>' + plvFirma(m.firma_estudiante) + '</td><th>Estado</th><td>' + (m.bloqueado ? '🔒 Bloqueado' : 'Editable por la empresa') + '</td></tr></tbody></table>' + calif +
    '<b>Lo que han hecho empresas y supervisores sobre este estudiante</b>' + (mov ? '<div class="cupos-wrap" style="max-height:260px;overflow:auto;"><table class="cupos-table"><thead><tr><th>Fecha y hora</th><th>Quién</th><th>Qué hizo</th><th>Sobre qué</th></tr></thead><tbody>' + mov + '</tbody></table></div>' :
      '<p style="color:#dc2626;font-weight:600;">Ninguna empresa ni supervisor ha registrado movimientos sobre este estudiante.</p>') +
    '<div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" onclick="document.getElementById(\'plvEmpModal\').remove()">Cerrar</button></div></div>';
  document.body.appendChild(mo);
}

/* ---------- Vista previa en PDF: la planilla oficial tal como se ve como documento (solo lectura, sin descarga) ---------- */
let plvPdfOcupado = false;
async function plvPdf(){
  if(!plvDatos || !plvDatos.estudiante) return;
  if(plvPdfOcupado) return;
  if(typeof downloadPdf !== 'function' || typeof rowToRecord !== 'function'){ toast('No cargó el generador de PDF. Recarga la página (Cmd+Shift+R).', true); return; }
  plvPdfOcupado = true;
  try{ if(typeof cargarLibs === 'function') await cargarLibs('pdflib'); }catch(_){}
  if(typeof PDFLib === 'undefined'){ plvPdfOcupado = false; toast('No cargó la librería de PDF. Revisa tu conexión y recarga la página.', true); return; }
  const e = plvDatos.estudiante;
  try{
    await spaVisorPdf('Planilla · ' + (e.nombre || e.documento), async ()=>{
      // La ficha se pide por una función protegida por permiso (admin_planilla_registro), no directo a la tabla
      const { data: fila, error: errF } = await sb.rpc('admin_planilla_registro', { p_documento: e.documento });
      if(errF) return { error: { message: errF.message + ' (¿ejecutaste planilla-pdf-registro-etapa144.sql?)' } };
      if(!fila) return { error: { message: 'No se encontró la ficha de este estudiante.' } };
      const previo = state.record; state.record = rowToRecord(fila); let bytes = null;
      try{ bytes = await new Promise(ok=>{ window._pdfCapturar = ok; Promise.resolve(downloadPdf()).then(()=>{ if(window._pdfCapturar){ window._pdfCapturar = null; ok(null); } }); }); }
      finally{ state.record = previo; }
      if(!bytes) return { error: { message: 'No se pudo armar la planilla de este estudiante.' } };
      let bin = ''; const u = new Uint8Array(bytes);
      for(let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return { data: { base64: btoa(bin), nombre_archivo: 'Planilla ' + (e.documento || '') } };
    });
  }catch(err){ toast(err.message || 'No se pudo generar la vista previa en PDF', true); }
  finally{ plvPdfOcupado = false; }
}
