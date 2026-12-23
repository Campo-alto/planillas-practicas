/* ===== HOJA DE VIDA 360° DEL ESTUDIANTE (expediente completo + reporte por fechas) =====
   Requiere expediente-estudiante-etapa177.sql. Va en js/ y se carga en administrador.html después de comunicados-empresas.js.
   · Busca al estudiante y muestra TODO en una pantalla: datos personales y de contacto, programa, empresa o lugar de prácticas, planilla mes a mes,
     contrato de aprendizaje, documentos entregados, inasistencias, suspensiones, cambios, prácticas anteriores, observaciones y línea de tiempo.
   · Reporte por fechas: la línea de tiempo se filtra por rango. Se imprime o guarda como PDF y la línea de tiempo se baja en CSV (Excel).
   Seguridad: datos personales y de salud → permiso propio «exp_estudiante» (lo exige la base de datos) y cada consulta queda en auditoría.
   Todo texto se muestra escapado; nunca se traen archivos, claves ni imágenes de firmas. Prefijo exe* para no chocar con otros archivos. */
let exeDoc = '', exeDatos = null, exeBusc = [];
const exeE = s=>String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const exeCss = '.exe-head{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,#0B3D3D,#0E7C86);color:#fff;border-radius:12px 12px 0 0;border-bottom:5px solid #E8792D;padding:18px 20px;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
  '.exe-av{width:68px;height:68px;border-radius:50%;background:#E8792D;border:3px solid rgba(255,255,255,.85);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
  '.exe-head h2{margin:0;font-size:22px;color:#fff;}.exe-sub{opacity:.92;font-size:13px;margin-top:2px;}.exe-badges{margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;}' +
  '.exe-b{display:inline-block;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(255,255,255,.18);color:#fff;border:1px solid rgba(255,255,255,.5);}' +
  '.exe-b.ok{background:#d9f2e3;color:#14633a;border-color:#a8dcbc;}.exe-b.warn{background:#FDF0E4;color:#C9611D;border-color:#f3cfa9;}.exe-b.bad{background:#fde0e0;color:#9b1c1c;border-color:#f1b0b0;}' +
  '.exe-contact{margin-left:auto;font-size:13px;text-align:right;line-height:1.6;overflow-wrap:anywhere;}' +
  '.exe-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));margin:0 0 14px;border:1px solid #DFD9C9;border-top:0;border-radius:0 0 12px 12px;overflow:hidden;background:#fff;}' +
  '.exe-kpi{padding:12px 10px 10px;text-align:center;border-right:1px solid #DFD9C9;border-top:4px solid #0E7C86;}.exe-kpi:last-child{border-right:0;}.exe-kpi:nth-child(3n+2){border-top-color:#E8792D;}.exe-kpi:nth-child(3n){border-top-color:#0B3D3D;}' +
  '.exe-kpi b{display:block;font-size:24px;color:#0A5A62;line-height:1.1;}.exe-kpi span{display:block;font-size:10.5px;color:#767066;text-transform:uppercase;letter-spacing:.4px;margin-top:3px;font-weight:700;}.exe-kpi em{display:block;font-style:normal;font-size:10.5px;color:#9a948a;margin-top:2px;}' +
  '.exe-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;}' +
  '.exe-sec{background:#fff;border:1px solid #DFD9C9;border-left:6px solid #0E7C86;border-radius:10px;overflow:hidden;grid-column:1/-1;}.exe-sec.half{grid-column:auto;}' +
  '.exe-sec>summary{cursor:pointer;font-weight:700;padding:10px 14px;background:#EAF4F5;color:#0A5A62;font-size:14px;letter-spacing:.2px;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.exe-body{padding:14px;}' +
  '.exe-sec.c-deep{border-left-color:#0B3D3D;}.exe-sec.c-deep>summary{background:#E4EEEE;color:#0B3D3D;}' +
  '.exe-sec.c-orange{border-left-color:#E8792D;}.exe-sec.c-orange>summary{background:#FDF0E4;color:#C9611D;}' +
  '.exe-sec.c-red{border-left-color:#B23A2E;}.exe-sec.c-red>summary{background:#FBEAE8;color:#8f2d23;}' +
  '.exe-sec.c-sand{border-left-color:#A8935A;}.exe-sec.c-sand>summary{background:#F7F1E1;color:#6d5a25;}' +
  '.exe-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));border-top:1px solid #DFD9C9;border-left:1px solid #DFD9C9;margin:4px 0;}' +
  '.exe-kv>div{min-width:0;overflow-wrap:anywhere;border-right:1px solid #DFD9C9;border-bottom:1px solid #DFD9C9;}' +
  '.exe-kv small{display:block;background:#F2F7F7;color:#0A5A62;padding:4px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.exe-kv .v{padding:6px 10px;min-height:30px;font-size:13px;}' +
  '.exe-body h4{margin:14px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#0A5A62;border-bottom:2px solid #E8792D;padding-bottom:3px;display:block;width:fit-content;}' +
  '.exe-body .cupos-table{min-width:0;}.exe-body .cupos-table th,.exe-body .cupos-table td{border:1px solid #DFD9C9;}.exe-body .cupos-table thead th{border-color:#0B3D3D;}' +
  '.exe-chip{display:inline-block;padding:1px 9px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid;white-space:nowrap;}.exe-chip.ok{background:#d9f2e3;color:#14633a;border-color:#a8dcbc;}.exe-chip.pend{background:#FDF0E4;color:#C9611D;border-color:#f3cfa9;}' +
  '.exe-n{display:inline-block;min-width:38px;text-align:center;padding:1px 8px;border-radius:6px;font-weight:700;}.exe-n.g{background:#d9f2e3;color:#14633a;}.exe-n.a{background:#FDF0E4;color:#C9611D;}.exe-n.r{background:#fde0e0;color:#9b1c1c;}' +
  '.exe-trio{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:8px;}.exe-pan{border:1px solid #DFD9C9;border-radius:8px;overflow:hidden;}' +
  '.exe-pan>.t{padding:7px 12px;font-weight:700;color:#fff;display:flex;justify-content:space-between;gap:8px;align-items:center;background:#0E7C86;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.exe-pan.o>.t{background:#E8792D;}.exe-pan.d>.t{background:#0B3D3D;}.exe-pan>div:last-child{padding:8px 12px;}' +
  '.exe-txt{margin:6px 0;border:1px solid #DFD9C9;border-radius:6px;overflow:hidden;}.exe-txt small{display:block;background:#F2F7F7;color:#0A5A62;padding:3px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.exe-txt div{padding:6px 10px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;}' +
  '.exe-txts{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0 12px;}' +
  '.exe-prev{border:1px solid #DFD9C9;border-left:5px solid #A8935A;border-radius:8px;padding:10px 12px;margin:10px 0;background:#FFFEFB;}' +
  '.exe-tl{list-style:none;margin:6px 0 0 6px;padding:0 0 0 14px;border-left:3px solid #0E7C86;}.exe-tl li{position:relative;padding:0 0 10px 14px;}.exe-tl li:before{content:"";position:absolute;left:-22px;top:4px;width:11px;height:11px;border-radius:50%;background:#E8792D;border:2px solid #fff;box-shadow:0 0 0 1px #0E7C86;}' +
  '.exe-tl .f{font-size:11px;color:#767066;}.exe-tl .t{font-weight:700;color:#0A5A62;}' +
  '@media(max-width:760px){.exe-grid{grid-template-columns:1fr;}.exe-sec.half{grid-column:1/-1;}.exe-contact{margin-left:0;text-align:left;}.exe-kpi{border-bottom:1px solid #DFD9C9;}}';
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
  return '<div class="exe-kv">' + pares.map(p=>'<div><small>' + exeE(p[0]) + '</small><div class="v">' + (p[2] ? p[1] : exeV(p[1])) + '</div></div>').join('') + '</div>';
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
function exeSec(titulo, cuerpo, half){
  const ic = String(titulo).trim().codePointAt(0), mapa = { 0x1F393:'c-deep', 0x1F4D1:'c-deep', 0x1F551:'c-deep', 0x1F3E2:'c-orange', 0x1F9FE:'c-orange', 0x1F4DD:'c-orange', 0x1FA7A:'c-red', 0x1F501:'c-sand', 0x1F5C3:'c-sand' };
  return '<details class="exe-sec ' + (mapa[ic] || '') + (half ? ' half' : '') + '" open><summary>' + exeE(titulo) + '</summary><div class="exe-body">' + cuerpo + '</div></details>';
}
function exeChip(ok, si, no){ return '<span class="exe-chip ' + (ok ? 'ok' : 'pend') + '">' + (ok ? '✔ ' + si : no) + '</span>'; }
function exeNota(v){ if(v === null || v === undefined || v === '') return '<span style="color:#767066">—</span>'; const n = Number(v); return isFinite(n) ? '<span class="exe-n ' + (n >= 4 ? 'g' : n >= 3 ? 'a' : 'r') + '">' + exeE(v) + '</span>' : exeE(v); }
function exePlanTabla(pl){
  return exeTabla(['Mes', 'Sitio', 'Inicio', 'Fin', 'Ser', 'Desempeño', 'Producto', 'Conocimiento', 'Promedio', 'Firma empresa', 'Firma estudiante'],
    pl.map(m=>[exeE(m.mes), exeV(m.sitio), exeF(m.inicio), exeF(m.fin), exeNota(m.ser), exeNota(m.desempeno), exeNota(m.producto), exeNota(m.conocimiento), exeNota(m.promedio), exeChip(m.firma_empresa, 'Firmada', 'Pendiente'), exeChip(m.firma_estudiante, 'Firmada', 'Pendiente')]));
}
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
function exeVisitasFilas(D){
  const filas = [], nom = (t, ev)=>{
    const r = ev && !ev.no_disponible ? (ev.revision || {}) : {}, sv = ev && !ev.no_disponible ? (ev.supervision || {}) : {};
    const f1 = exeTieneDatos(r), f2 = exeTieneDatos(sv);
    filas.push({ pr: t, v: 'Visita 1 · Revisión de funciones', ok: f1, fecha: r.fecha, sup: r.supervisor, mod: r.modalidad_visita, sitio: r.sitio, fi: [r.firma_jefe, r.firma_estudiante, r.firma_supervisor].filter(Boolean).length });
    filas.push({ pr: t, v: 'Visita 2 · Supervisión', ok: f2, fecha: sv.fecha, sup: sv.supervisor, mod: sv.modalidad_visita, sitio: sv.sitio, fi: [(sv.jefe || {}).firma, (sv.estudiante || {}).firma, (sv.obs_supervisor || {}).firma].filter(Boolean).length });
  };
  (Array.isArray(D.practicas_anteriores) ? D.practicas_anteriores : []).slice().sort((a, b)=>a.numero - b.numero).forEach(x=>nom('Práctica ' + x.numero + ' (archivada) · ' + (x.modalidad || ''), x.evaluacion));
  nom('Práctica actual · ' + ((D.persona || {}).modalidad || 'sin modalidad'), D.evaluacion_visitas);
  return filas;
}
function exeVisitasResumen(D){
  const filas = exeVisitasFilas(D), ok = filas.filter(x=>x.ok).length;
  return '<p class="helptext" style="margin:0 0 6px;">Cada práctica tiene 2 visitas: la <b>Visita 1</b> (revisión de funciones) y la <b>Visita 2</b> (supervisión con la evaluación del jefe inmediato). Aquí van todas, también las de prácticas anteriores: <b>' + ok + ' de ' + filas.length + '</b> realizadas.</p>' +
    exeTabla(['Práctica', 'Visita', 'Estado', 'Fecha', 'Supervisor', 'Modalidad', 'Firmas'], filas.map(x=>[exeE(x.pr), exeE(x.v), x.ok ? '<span class="exe-chip ok">✔ Hecha</span>' : '<span class="exe-chip pend">Pendiente</span>', x.fecha ? exeF(x.fecha) : '—', exeV(x.sup), exeV(x.mod), x.ok ? x.fi + ' de 3' : '—']));
}
function exeFirmasCuenta(D){
  const prs = [{ planilla: D.planilla, ev: D.evaluacion_visitas }].concat((Array.isArray(D.practicas_anteriores) ? D.practicas_anteriores : []).map(x=>({ planilla: x.planilla, ev: x.evaluacion })));
  let fp = 0, tp = 0, fv = 0, tv = 0;
  prs.forEach(q=>{
    const pl = Array.isArray(q.planilla) ? q.planilla : [], ev = q.ev, ok = ev && !ev.no_disponible, r = ok && ev.revision || {}, sv = ok && ev.supervision || {};
    fp += pl.filter(m=>m.firma_empresa).length + pl.filter(m=>m.firma_estudiante).length; tp += pl.length * 2;
    if(ok){ fv += [r.firma_jefe, r.firma_estudiante, r.firma_supervisor, (sv.jefe || {}).firma, (sv.estudiante || {}).firma, (sv.obs_supervisor || {}).firma].filter(Boolean).length; tv += 6; }
  });
  return { fp: fp, tp: tp, fv: fv, tv: tv };
}
function exeKpis(D){
  const pl = Array.isArray(D.planilla) ? D.planilla : [], num = pl.map(m=>Number(m.promedio)).filter(n=>isFinite(n) && n > 0), prom = num.length ? (num.reduce((a, b)=>a + b, 0) / num.length).toFixed(2) : '—';
  const nd = Array.isArray(D.solicitudes) ? D.solicitudes.reduce((a, x)=>a + (x.documentos || []).length, 0) : '—';
  const fc = exeFirmasCuenta(D), vf = exeVisitasFilas(D), forms = vf.filter(x=>x.ok).length;
  const k = (v, t, sub)=>'<div class="exe-kpi"><b>' + exeE(v) + '</b><span>' + exeE(t) + '</span>' + (sub ? '<em>' + exeE(sub) + '</em>' : '') + '</div>';
  return '<div class="exe-kpis">' + k(prom, 'Promedio planilla', num.length + ' de ' + pl.length + ' meses con nota') + k((fc.fp + fc.fv) + ' / ' + (fc.tp + fc.tv), 'Firmas registradas', 'planilla ' + fc.fp + '/' + fc.tp + ' · visitas ' + fc.fv + '/' + fc.tv) +
    k(forms + ' / ' + vf.length, 'Visitas realizadas', 'todas las prácticas') + k(Array.isArray(D.inasistencias) ? D.inasistencias.length : '—', 'Inasistencias') + k(nd, 'Documentos entregados') + k((D.linea_tiempo || []).length, 'Eventos') + '</div>';
}
function exeTieneDatos(o){ if(o === null || o === undefined || o === '' || o === false) return false; if(typeof o !== 'object') return true; return Object.keys(o).some(k=>exeTieneDatos(o[k])); }
function exeTexto(t, v){ return v ? '<div class="exe-txt"><small>' + exeE(t) + '</small><div>' + exeE(v) + '</div></div>' : ''; }
function exePanel(cls, titulo, ok, partes){
  return '<div class="exe-pan ' + cls + '"><div class="t"><span>' + exeE(titulo) + '</span>' + exeChip(ok, 'Firmada', 'Sin firma') + '</div><div>' + (partes.join('') || '<span style="color:#767066">Sin respuestas registradas.</span>') + '</div></div>';
}
function exeEval(ev){
  if(!ev || ev.no_disponible) return '<p class="helptext">No disponible en este momento.</p>';
  const r = ev.revision || {}, sv = ev.supervision || {}, es = sv.estudiante || {}, je = sv.jefe || {}, os = sv.obs_supervisor || {};
  if(!exeTieneDatos(ev)) return '<p class="helptext">Aún no hay datos registrados en las visitas de supervisión ni en la revisión de funciones.</p>';
  let h = '';
  if(exeTieneDatos(r)) h += '<h4>Visita 1 · Revisión de funciones</h4>' + exeKV([['Fecha', r.fecha ? exeF(r.fecha) : ''], ['Modalidad de la visita', r.modalidad_visita], ['Sitio', r.sitio], ['Área', r.area], ['Jefe inmediato', r.jefe_inmediato], ['Supervisor', r.supervisor], ['Tutor', r.tutor],
    ['Firma del jefe', exeChip(r.firma_jefe, 'Firmada', 'Pendiente'), true], ['Firma del estudiante', exeChip(r.firma_estudiante, 'Firmada', 'Pendiente'), true], ['Firma del supervisor', exeChip(r.firma_supervisor, 'Firmada', 'Pendiente'), true]]) +
    '<div class="exe-txts">' + exeTexto('Funciones asignadas', r.funciones_asignadas) + exeTexto('Aceptación de funciones', r.aceptacion_funciones) + exeTexto('Observaciones de mejora', r.observaciones_mejora) + exeTexto('Compromisos', r.compromisos) + '</div>';
  if(exeTieneDatos(sv)) h += '<h4>Visita 2 · Supervisión y evaluación del jefe inmediato</h4>' + exeKV([['Fecha', sv.fecha ? exeF(sv.fecha) : ''], ['Modalidad de la visita', sv.modalidad_visita], ['Sitio', sv.sitio], ['Área', sv.area], ['Jefe inmediato', sv.jefe_inmediato], ['Supervisor', sv.supervisor]]) +
    '<div class="exe-trio">' + exePanel('o', 'Jefe inmediato', je.firma, [exeTexto('Pregunta 1', je.p1), exeTexto('Pregunta 2', je.p2), exeTexto('Comentarios', je.comentarios)]) +
    exePanel('', 'Estudiante', es.firma, [exeTexto('Pregunta 1', es.p1), exeTexto('Pregunta 2', es.p2), exeTexto('Comentarios', es.comentarios)]) +
    exePanel('d', 'Supervisor', os.firma, [exeTexto('Comentarios', os.comentarios)]) + '</div>';
  return h;
}
function exePrevia(x){
  const pl = x.planilla || [], num = pl.map(m=>Number(m.promedio)).filter(n=>isFinite(n) && n > 0), prom = num.length ? (num.reduce((a, b)=>a + b, 0) / num.length).toFixed(2) : '—';
  return '<div class="exe-prev"><b>Práctica ' + exeE(x.numero) + ' · ' + exeE(x.modalidad) + '</b> ' + exeBadge(x.finalizada ? 'Finalizada' : 'No finalizada', x.finalizada ? 'ok' : 'warn') +
    '<div style="margin:6px 0;">' + exeKV([['Programa', x.programa], ['Semestre', x.semestre], ['Periodo', x.periodo], ['Sede', x.sede], ['Rotación', x.rotacion], ['Archivada', exeF(x.archivada)], ['Autorizó', x.autorizado_por], ['Motivo', x.motivo], ['Promedio de la planilla', prom]]) + '</div>' +
    ((x.empresas || []).length ? '<h4>Empresa / lugar</h4>' + exeTabla(['Empresa', 'Dirección', 'Ciudad', 'Teléfono', 'Estado'], x.empresas.map(e=>[exeV(e.empresa), exeV(e.direccion), exeV(e.ciudad), exeV(e.telefono), exeV(e.estado)])) : '') +
    '<h4>Planilla y notas</h4>' + exePlanTabla(pl) +
    '<h4>Evaluación de las visitas y revisión de funciones</h4>' + exeEval(x.evaluacion) +
    ((x.visitas || []).length ? '<h4>Visitas de supervisión</h4>' + exeTabla(['Supervisor', 'Estado', 'Asignada'], x.visitas.map(v=>[exeV(v.supervisor), exeV(v.estado), exeF(v.asignada)])) : '') +
    ((x.inasistencias || []).length ? '<h4>Inasistencias</h4>' + exeTabla(['Desde', 'Hasta', 'Tipo', 'Estado', 'Motivo'], x.inasistencias.map(i=>[exeF(i.desde), exeF(i.hasta), exeV(i.tipo), exeV(i.estado), exeV(i.motivo)])) : '') +
    ((x.cambios_empresa || []).length ? '<h4>Cambios de empresa</h4>' + exeTabla(['Fecha', 'Empresa', 'Estado', 'Motivo'], x.cambios_empresa.map(i=>[exeF(i.fecha), exeV(i.empresa), exeV(i.estado), exeV(i.motivo)])) : '') + '</div>';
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
    lug += (a ? '<h4>Empresa asignada (prácticas)</h4>' + exeKV([['Empresa', a.empresa], ['Dirección', a.direccion], ['Ciudad', a.ciudad], ['Teléfono', a.telefono], ['Contacto', a.contacto], ['Correo', a.correo], ['Jornada', a.jornada], ['Asignada', a.asignada ? exeF(a.asignada) : '']]) : '') +
      (l ? '<h4>Lugar de prácticas (' + exeE(l.estado) + ')</h4>' + exeKV([['Lugar', l.nombre], ['Dirección', l.direccion], ['Ciudad', l.ciudad], ['Contacto', l.contacto], ['Teléfono', l.telefono], ['Correo', l.correo]]) : '') +
      (j ? '<h4>Jefe inmediato</h4>' + exeKV([['Nombre', j.nombre], ['Cargo', j.cargo], ['Teléfono', j.telefono], ['Correo', j.correo]]) : '') +
      ((pr.empresas_planilla || []).length ? '<h4>Empresas con acceso a su planilla</h4>' + exeTabla(['Empresa', 'Correo'], pr.empresas_planilla.map(e=>[exeE(e.nombre), exeE(e.correo)])) : '') +
      ((pr.visitas_asignadas || []).length || (pr.visitas_fechas || []).length ? '<h4>Supervisor y fechas programadas de visita (práctica actual)</h4>' +
        exeTabla(['Supervisor', 'Correo', 'Estado', 'Asignada'], (pr.visitas_asignadas || []).map(v=>[exeV(v.supervisor), exeV(v.correo), exeE(v.estado), exeF(v.asignada)])) +
        exeTabla(['Visita', 'Fecha', 'Hora'], (pr.visitas_fechas || []).map(v=>[exeE(v.visita), exeF(v.fecha), exeV(v.hora)])) : '');
    if(!a && !l && !j) lug += '<p class="helptext">Aún no tiene empresa o lugar de prácticas registrado.</p>';
  }
  h.push(exeSec('🏢 Empresa, lugar y supervisión', lug));
  const pl = Array.isArray(D.planilla) ? D.planilla : [];
  h.push(exeSec('📋 Planilla mes a mes', exeNo(D.planilla) + (Array.isArray(D.planilla) && !pl.some(m=>m.sitio || m.inicio || m.fin || m.ser != null || m.desempeno != null || m.producto != null || m.conocimiento != null || m.observaciones) ? '<p class="helptext">La planilla mensual aún no tiene sitio, fechas ni notas diligenciados' + (pl.some(m=>m.firma_estudiante) ? ' (solo hay firmas del estudiante)' : '') + '. En RAP y RLP la evaluación del jefe inmediato se registra en las visitas: mírala en «Visitas de la práctica actual».</p>' : '') + (Array.isArray(D.planilla) ? exePlanTabla(pl) : '')));
  h.push(exeSec('🧾 Resumen de visitas (todas las prácticas)', exeVisitasResumen(D)));
  h.push(exeSec('🧾 Visitas de la práctica actual · evaluación del jefe inmediato', exeEval(D.evaluacion_visitas)));
  if(ca.no_disponible) h.push(exeSec('📑 Contrato de aprendizaje', exeNo(ca)));
  else if(ca.inscripcion || (ca.procesos || []).length)
    h.push(exeSec('📑 Contrato de aprendizaje', (ca.inscripcion ? exeKV([['Estado de la inscripción', ca.inscripcion.estado], ['Pagos verificados', ca.inscripcion.pagos_verificados], ['Hoja de vida completa', ca.inscripcion.hv_completa],
        ['Inscrita', ca.inscripcion.inscrita ? exeF(ca.inscripcion.inscrita) : ''], ['Verificada', ca.inscripcion.verificado_at ? exeF(ca.inscripcion.verificado_at) : ''], ['Observación', ca.inscripcion.observacion]]) : '') +
      '<h4>Procesos y contratos</h4>' + exeTabla(['Empresa', 'Estado', 'Contrato', 'Práctica productiva', 'Contacto'],
        (ca.procesos || []).map(x=>['<b>' + exeE(x.empresa) + '</b>' + (x.etapa === 2 ? ' <span class="aud-ref">(2.º contrato)</span>' : '') + '<br><span class="aud-ref">' + exeE([x.direccion, x.ciudad].filter(Boolean).join(', ')) + '</span>',
          exeE(x.estado) + '<br><span class="aud-ref">' + exeF(x.desde) + '</span>', x.contrato ? exeE(x.contrato.estado) + (x.contrato.previo ? ' (contrato previo)' : '') + '<br><span class="aud-ref">' + exeF(x.contrato.subido_en) + '</span>' : '—',
          x.prod_ini || x.prod_fin ? exeF(x.prod_ini) + ' a ' + exeF(x.prod_fin) : '—', exeV(x.contacto) + '<br><span class="aud-ref">' + exeV(x.telefono) + '</span>'])) +
      (ca.hoja_de_vida && Object.keys(ca.hoja_de_vida).length ? '<h4>Hoja de vida registrada</h4>' + exeObj(ca.hoja_de_vida) : '')));
  if(D.preinscripcion && Object.keys(D.preinscripcion).length) h.push(exeSec('📝 Datos de preinscripción', exeObj(D.preinscripcion)));
  const so = D.solicitudes;
  h.push(exeSec('📂 Solicitudes de práctica y documentos entregados', exeNo(so) + (Array.isArray(so) ? (so.length ? so.map(x=>'<div class="note-box" style="margin:6px 0;"><b>' + exeE(x.modalidad) + '</b> · ' + exeE(x.estado) +
      ' <span class="aud-ref">creada ' + exeF(x.creada) + (x.resuelta ? ' · resuelta ' + exeF(x.resuelta) + ' por ' + exeE(x.resuelta_por || '—') : '') + '</span>' + (x.observacion ? '<br>' + exeE(x.observacion) : '') +
      (x.datos && Object.keys(x.datos).length ? '<details style="margin:6px 0;"><summary style="cursor:pointer;font-weight:700;">Datos del formulario de la solicitud</summary>' + exeObj(x.datos) + '</details>' : '') +
      exeTabla(['Documento requerido', 'Archivo', 'Estado', 'Subido'], (x.documentos || []).map(dc=>[exeE(dc.requisito), exeE(dc.archivo), exeE(dc.estado) + (dc.observacion ? '<br><span class="aud-ref">' + exeE(dc.observacion) + '</span>' : ''), exeF(dc.subido)])) + '</div>').join('') : '<p class="helptext">Sin solicitudes.</p>') : '')));
  const ina = D.inasistencias, su = D.suspensiones, cb = D.cambios || {}, an = D.practicas_anteriores;
  h.push(exeSec('🩺 Inasistencias y suspensiones', exeNo(ina) + (Array.isArray(ina) ? '<h4>Inasistencias</h4>' + exeTabla(['Desde', 'Hasta', 'Tipo', 'Estado', 'Reportó', 'Motivo'], ina.map(i=>[exeF(i.desde), exeF(i.hasta), exeE(i.tipo), exeE(i.estado), exeE(i.reportado_por), exeV(i.motivo)])) : '') +
    exeNo(su) + (Array.isArray(su) ? '<h4>Suspensiones de la práctica</h4>' + exeTabla(['Tipo', 'Inicio', 'Fecha prevista', 'Reintegro', 'Estado'], su.map(i=>[exeE(i.tipo), exeF(i.inicio), exeF(i.prevista), exeF(i.reintegro), exeE(i.estado)])) : '')));
  h.push(exeSec('🔁 Cambios de empresa y de modalidad', exeNo(cb) + (cb.empresa ? '<h4>Cambios de empresa</h4>' + exeTabla(['Fecha', 'Empresa', 'Estado', 'Motivo'], cb.empresa.map(i=>[exeF(i.fecha), exeV(i.empresa), exeE(i.estado), exeV(i.motivo)])) +
      '<h4>Cambios de modalidad</h4>' + exeTabla(['Fecha', 'De', 'A', 'Estado'], (cb.modalidad || []).map(i=>[exeF(i.fecha), exeE(i.de), exeE(i.a), exeE(i.estado)])) : '') +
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
  const css = exeCss.replace(/@media\(max-width:760px\)\{.*\}$/, '') + '@page{size:A4;margin:10mm;} *{box-sizing:border-box;} body{font-family:Arial,Helvetica,sans-serif;font-size:10.5px;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;} .sub{color:#555;margin:0 0 8px;font-size:10px;} ' +
    'table{border-collapse:collapse;width:100%;margin:4px 0;table-layout:auto;} th,td{border:1px solid #bbb;padding:3px 4px;text-align:left;vertical-align:top;word-break:normal;overflow-wrap:break-word;font-size:9px;} ' +
    'th{background:#0B3D3D;color:#fff;font-size:7.5px;letter-spacing:0;text-transform:uppercase;} thead{display:table-header-group;} tr,td,th{break-inside:avoid;page-break-inside:avoid;} .cupos-wrap{overflow:visible;} .helptext{color:#555;} .aud-ref{color:#555;font-size:9px;} ' +
    '.exe-grid{gap:8px;display:block;} .exe-sec,.exe-sec.half{display:block;margin:0 0 8px;} .exe-sec{break-inside:auto;} .exe-sec>summary{list-style:none;break-after:avoid;page-break-after:avoid;} .exe-sec>summary::-webkit-details-marker{display:none;} .exe-body{padding:8px 10px;} ' +
    '.exe-head,.exe-kpis,.exe-kpi,.exe-kv,.exe-kv>div,.exe-trio,.exe-pan,.exe-txt,.exe-prev>b,.exe-tl li,.exe-chip,.exe-contact{break-inside:avoid;page-break-inside:avoid;} .exe-body h4{display:block;width:fit-content;break-after:avoid;page-break-after:avoid;} ' +
    '.exe-kv{grid-template-columns:repeat(4,1fr);} .exe-trio{grid-template-columns:repeat(3,1fr);} .exe-txts{grid-template-columns:repeat(2,1fr);} .exe-kpis{grid-template-columns:repeat(6,1fr);} .exe-kpi b{font-size:17px;} .exe-kpi span{font-size:8.5px;} .exe-kpi em{font-size:8px;} ' +
    '.exe-chip{white-space:nowrap;padding:0 5px;font-size:8px;} .exe-n{min-width:0;padding:0 5px;} .exe-av{width:52px;height:52px;font-size:20px;} .exe-head{padding:12px 14px;} .exe-head h2{font-size:17px;} .exe-contact{font-size:10px;} ' +
    '.exe-prev{border:0;border-top:3px solid #A8935A;border-radius:0;padding:6px 0;background:#fff;} .exe-tl{margin:2px 0 0 4px;} .exe-tl li{padding:0 0 3px 12px;} .exe-tl{border-left:0;padding-left:0;} .exe-tl li{border-bottom:1px dotted #DFD9C9;padding-left:0;} .exe-tl li:before{display:none;} .exe-tl li div{display:inline;} .exe-tl .f{margin-right:8px;} .exe-tl .t{margin-right:8px;}';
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
