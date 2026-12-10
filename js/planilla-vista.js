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
  document.getElementById('plvPlanilla').innerHTML = '<div class="note-box" style="margin:8px 0;">🔒 <b>Vista de solo lectura.</b> ' + plvE(e.nombre) + ' · ' + plvE(e.modalidad || 'sin modalidad') + ' · ' + plvE(e.sede || 'sin sede') + '</div>' +
    '<div class="card" style="margin:8px 0;">' + barra(pct, 'Planilla (datos, meses, notas y firmas)') + barra(pctV, 'Visitas de supervisión (no todas las modalidades las requieren)') +
    '<b style="display:block;margin-top:8px;">Qué falta (' + faltan.length + ')</b>' + (faltan.length ? '<ul style="margin:4px 0 0 18px;columns:2;font-size:13px;">' + faltan.map(x=>'<li>' + plvE(x) + '</li>').join('') + '</ul>' : '<p class="helptext">✅ Nada pendiente en la planilla.</p>') +
    (faltanV.length ? '<b style="display:block;margin-top:8px;">Pendiente en visitas (' + faltanV.length + ')</b><ul style="margin:4px 0 0 18px;columns:2;font-size:13px;">' + faltanV.map(x=>'<li>' + plvE(x) + '</li>').join('') + '</ul>' : '') + '</div>' +
    '<h4 style="margin:10px 0 4px;">Datos del estudiante</h4>' + datosHtml + '<h4 style="margin:12px 0 4px;">Meses y calificaciones</h4>' + meses + visHtml +
    '<div class="actions-row" style="justify-content:flex-end;"><button class="ghost" onclick="window.print()">🖨 Imprimir esta vista</button></div>';
}
