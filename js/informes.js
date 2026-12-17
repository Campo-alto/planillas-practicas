/* ===== INFORMES Y REPORTES CRUZADOS · estudiantes, empresas, cupos y supervisores =====
   La base entrega los datos ya cruzados (informes-etapa53.sql). Aquí se filtra, agrupa, ordena y se presenta como PDF o Excel.
   Solo lectura. Requiere el permiso «Informes y reportes». */
const INF_T = {
  estudiantes: { t: 'Estudiantes · cruce general', rpc: 'admin_inf_estudiantes',
    cols: [['documento','Documento',9],['nombre','Estudiante',19],['programa','Programa',19],['sede','Sede',8],['semestre','Sem.',4],['periodo','Periodo',7],['modalidad','Modalidad',14],
           ['tipo_empresa','Origen de la empresa',13],['empresa','Empresa',19],['jornada','Jornada',7],['estado_practica','Estado de la práctica',11],['formalizacion','Formalización',15],
           ['convenio','Convenio',12],['supervisor','Supervisor',14],['visita_estado','Visita',7],['solicitud_estado','Solicitud',8],['notas_cal','Notas calificadas',9],
           ['notas_sub','Notas subidas',8],['notas_estado','Entrega de notas',11],['promedio','Promedio',7,'p']],
    def: ['documento','nombre','modalidad','empresa','estado_practica','formalizacion','supervisor','notas_cal','notas_estado'],
    filtros: ['modalidad','programa','sede','periodo','tipo_empresa','empresa','estado_practica','formalizacion','convenio','supervisor','notas_estado','solicitud_estado'],
    agrupar: ['modalidad','programa','sede','periodo','tipo_empresa','empresa','estado_practica','formalizacion','convenio','supervisor','notas_estado'] },
  empresas: { t: 'Empresas · cupos y estudiantes', rpc: 'admin_inf_empresas',
    cols: [['tipo','Tipo',16],['nombre','Empresa',24],['nit','NIT',9],['ciudad','Ciudad',9],['convenio','Convenio',14],['cupos_total','Cupos',6,'n'],['cupos_ocupados','Ocupados',7,'n'],
           ['cupos_libres','Libres',6,'n'],['estudiantes_activos','Estudiantes activos',9,'n'],['retirados','Retirados',7,'n'],['estado','Estado',10]],
    def: ['tipo','nombre','ciudad','cupos_total','cupos_ocupados','cupos_libres','estudiantes_activos','retirados','estado'],
    filtros: ['tipo','ciudad','convenio','estado'], agrupar: ['tipo','ciudad','convenio','estado'] },
  cupos: { t: 'Cupos por empresa, programa y jornada', rpc: 'admin_inf_cupos',
    cols: [['empresa','Empresa',24],['ciudad','Ciudad',9],['programa','Programa',24],['jornada','Jornada',8],['cupos_total','Cupos',7,'n'],['cupos_ocupados','Ocupados',8,'n'],
           ['cupos_libres','Libres',7,'n'],['ocupacion','Ocupación %',8,'p']],
    def: ['empresa','programa','jornada','cupos_total','cupos_ocupados','cupos_libres','ocupacion'],
    filtros: ['empresa','ciudad','programa','jornada'], agrupar: ['empresa','ciudad','programa','jornada'] },
  supervisores: { t: 'Supervisores y visitas', rpc: 'admin_inf_supervisores',
    cols: [['supervisor','Supervisor',22],['correo','Correo',24],['visitas_activas','Activas',8,'n'],['visitas_finalizadas','Finalizadas',9,'n'],['visitas_canceladas','Canceladas',9,'n'],
           ['visitas_total','Total',7,'n'],['estudiantes','Estudiantes',9,'n']],
    def: ['supervisor','visitas_activas','visitas_finalizadas','visitas_canceladas','visitas_total','estudiantes'], filtros: [], agrupar: [] },
  gestion: { t: 'Gestión empresarial · datos de los estudiantes', rpc: 'admin_inf_gestion', perm: 'inf_gestion',
    cols: [['tipo_documento','Tipo de documento',9],['documento','Documento',9],['nombres','Nombres',16],['apellidos','Apellidos',16],['fecha_inicio','Inicio de la práctica',9],['fecha_fin','Fin de la práctica',9],
           ['telefono','Teléfono',9],['correo','Correo',20],['direccion','Dirección de residencia',20],['fecha_nacimiento','Fecha de nacimiento',9],['eps','EPS',12],
           ['contacto_emergencia','Contacto de emergencia',16],['tel_emergencia','Teléfono del contacto',10],['programa','Programa',18],['sede','Sede',8],['periodo','Periodo',7],
           ['modalidad','Modalidad',13],['empresa','Empresa',18],['estado_practica','Estado de la práctica',10],
           ['doc_identidad','Doc. de identidad',9],['doc_eps','Certificado EPS',9],['doc_vacunas','Carné de vacunas',9],['doc_hv','Hoja de vida',9]],
    def: ['tipo_documento','documento','nombres','apellidos','fecha_inicio','fecha_fin','telefono','correo','direccion','fecha_nacimiento','eps','contacto_emergencia','tel_emergencia','doc_identidad','doc_eps','doc_vacunas','doc_hv'],
    filtros: ['programa','sede','periodo','modalidad','empresa','estado_practica','eps','tipo_documento','doc_identidad','doc_eps','doc_vacunas','doc_hv'],
    agrupar: ['empresa','programa','sede','periodo','modalidad','estado_practica','eps'],
    fechas: [['vig','Práctica vigente entre (cruza con el rango)','fecha_inicio','fecha_fin'],['ini','Inicio de la práctica','fecha_inicio'],['fin','Fin de la práctica','fecha_fin'],['nac','Fecha de nacimiento','fecha_nacimiento']] },
  datos: { t: 'Aceptación de tratamiento de datos (estudiantes y empresas)', rpc: 'admin_inf_datos_personales',
    cols: [['tipo','Tipo',10],['nombre','Nombre',24],['identificador','Documento / correo',18],['programa','Programa',18],['sede','Sede',8],['modalidad','Modalidad',14],
           ['estado','Estado',9],['fecha','Fecha y hora de aceptación',16],['fuente','Origen de la aceptación',16]],
    def: ['tipo','nombre','identificador','programa','estado','fecha','fuente'], fdef: { estado: 'Aceptó' },
    filtros: ['tipo','estado','programa','sede','modalidad','fuente'], agrupar: ['tipo','estado','programa','sede','modalidad','fuente'] }
};
let infTipo = 'estudiantes', infRows = [], infSel = null;
let infPag = 0, infTam = 20, infPagFirma = '';   // paginación de la vista previa (el PDF y el Excel siempre llevan todo)
const infE = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const infCol = k => INF_T[infTipo].cols.find(c => c[0] === k);
const infVal = (r, k) => { const v = r[k]; return (v === null || v === undefined || v === '') ? '' : v; };
const infTxt = (r, k) => { const v = infVal(r, k); return v === '' ? '' : String(v); };

function infNuevoSel(){ return { cols: INF_T[infTipo].def.slice(), f: Object.assign({}, INF_T[infTipo].fdef || {}), fd: {}, texto: '', grupo: '', orden: '', dir: 'asc', titulo: INF_T[infTipo].t, nota: '', resumen: true, grafico: true, horizontal: true }; }

function infPrep(rows){
  if(infTipo !== 'estudiantes') return rows;
  return rows.map(r => Object.assign({}, r, {
    notas_cal: r.notas_calificadas + ' de ' + r.meses_total, notas_sub: r.notas_subidas + ' de ' + r.notas_calificadas,
    notas_estado: r.notas_calificadas === 0 ? 'Sin calificar' : (r.notas_subidas < r.notas_calificadas ? 'Por subir al sistema' : 'Al día') }));
}
async function infPantalla(){
  let el = document.getElementById('screen-admin-informes');
  if(!el){ const hub = document.getElementById('screen-admin-hub'); if(!hub) return null; el = document.createElement('div'); el.className = 'screen'; el.id = 'screen-admin-informes'; hub.parentNode.appendChild(el); }
  return el;
}
async function abrirInformes(){
  if(!requireSupabase()) return;
  const el = await infPantalla(); if(!el) return;
  infSel = infSel || infNuevoSel();
  showScreen('screen-admin-informes');
  await infCargar(infTipo, true);
}
async function infCargar(tipo, mantener){
  const el = document.getElementById('screen-admin-informes');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--muted)">Cargando datos…</p>';
  const { data, error } = await sb.rpc(INF_T[tipo].rpc);
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">No se pudo cargar: ' + infE(error.message) + ' (¿ejecutaste informes-etapa53.sql y tienes el permiso?)</p>'; return; }
  infTipo = tipo; infRows = infPrep(data || []);
  if(!mantener || !infSel) infSel = infNuevoSel();
  infDibujar();
}

/* ---------- datos filtrados, agrupados y ordenados ---------- */
function infFiltradas(){
  const T = INF_T[infTipo], q = (infSel.texto || '').toLowerCase().trim();
  let rows = infRows.filter(r => T.filtros.every(k => { const v = infSel.f[k]; return !v || (v === '(vacío)' ? infTxt(r, k) === '' : infTxt(r, k) === v); }));
  if(T.fechas){ const fd = infSel.fd || {}, d10 = v => String(v || '').slice(0, 10);
    T.fechas.forEach(([id, , c1, c2]) => { const d = fd[id + '_d'] || '', h = fd[id + '_h'] || ''; if(!d && !h) return;
      if(c2){ rows = rows.filter(r => { const a = d10(r[c1]), b = d10(r[c2]); return a && b && (!h || a <= h) && (!d || b >= d); }); }
      else { rows = rows.filter(r => { const a = d10(r[c1]); return a && (!d || a >= d) && (!h || a <= h); }); } }); }
  if(q) rows = rows.filter(r => T.cols.some(c => infTxt(r, c[0]).toLowerCase().includes(q)));
  const k = infSel.orden || infSel.grupo;
  if(k){ const num = ['n', 'p'].includes((infCol(k) || [])[3]); const d = infSel.dir === 'desc' ? -1 : 1;
    rows = rows.slice().sort((a, b) => num ? ((Number(a[k]) || 0) - (Number(b[k]) || 0)) * d : infTxt(a, k).localeCompare(infTxt(b, k), 'es') * d); }
  return rows;
}
function infGrupos(rows){
  const g = infSel.grupo; if(!g) return null;
  const m = new Map(); rows.forEach(r => { const c = infTxt(r, g) || '(sin dato)'; if(!m.has(c)) m.set(c, []); m.get(c).push(r); });
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([clave, filas]) => ({ clave, filas }));
}
function infSuma(filas, k){ return filas.reduce((a, r) => a + (Number(r[k]) || 0), 0); }
function infKpis(rows){
  const n = rows.length, c = (f) => rows.filter(f).length;
  if(infTipo === 'estudiantes') return [['Estudiantes', n], ['En práctica', c(r => r.estado_practica === 'En práctica')], ['Sin empresa', c(r => r.estado_practica === 'Sin empresa')],
    ['Retirados', c(r => r.estado_practica === 'Retirado (inactiva)')], ['Formalizados', c(r => /Formalizado|Contratado/.test(r.formalizacion))], ['Notas por subir', c(r => r.notas_estado === 'Por subir al sistema')]];
  if(infTipo === 'empresas') return [['Registros', n], ['Cupos', infSuma(rows, 'cupos_total')], ['Ocupados', infSuma(rows, 'cupos_ocupados')], ['Libres', infSuma(rows, 'cupos_libres')],
    ['Estudiantes activos', infSuma(rows, 'estudiantes_activos')], ['Retirados', infSuma(rows, 'retirados')]];
  if(infTipo === 'cupos'){ const t = infSuma(rows, 'cupos_total'), o = infSuma(rows, 'cupos_ocupados'); return [['Líneas de cupo', n], ['Cupos', t], ['Ocupados', o], ['Libres', infSuma(rows, 'cupos_libres')], ['Ocupación', (t ? Math.round(100 * o / t) : 0) + '%']]; }
  if(infTipo === 'gestion') return [['Estudiantes', n], ['Con empresa', c(r => r.empresa)], ['Con fechas de práctica', c(r => r.fecha_inicio && r.fecha_fin)], ['Con EPS', c(r => r.eps)],
    ['Con contacto de emergencia', c(r => r.contacto_emergencia && r.tel_emergencia)], ['Con dirección', c(r => r.direccion)],
    ['Con los 4 documentos', c(r => r.doc_identidad && r.doc_identidad !== 'Falta' && r.doc_eps !== 'Falta' && r.doc_vacunas !== 'Falta' && r.doc_hv !== 'Falta')]];
  if(infTipo === 'datos') return [['Registros', n], ['Estudiantes', c(r => r.tipo === 'Estudiante')], ['Empresas', c(r => r.tipo === 'Empresa')], ['Aceptaron', c(r => r.estado === 'Aceptó')], ['Pendientes', c(r => r.estado === 'Pendiente')]];
  return [['Supervisores', n], ['Visitas activas', infSuma(rows, 'visitas_activas')], ['Finalizadas', infSuma(rows, 'visitas_finalizadas')], ['Canceladas', infSuma(rows, 'visitas_canceladas')], ['Estudiantes', infSuma(rows, 'estudiantes')]];
}
function infFiltrosTexto(){
  const T = INF_T[infTipo], out = []; T.filtros.forEach(k => { if(infSel.f[k]) out.push(infCol(k)[1] + ': ' + infSel.f[k]); });
  if(T.fechas){ const fd = infSel.fd || {}, fm = v => String(v).split('-').reverse().join('/'); T.fechas.forEach(([id, et]) => { const d = fd[id + '_d'], h = fd[id + '_h']; if(d || h) out.push(et + ': ' + (d ? 'desde ' + fm(d) : '') + (d && h ? ' ' : '') + (h ? 'hasta ' + fm(h) : '')); }); }
  if(infSel.texto) out.push('Texto: «' + infSel.texto + '»'); if(infSel.grupo) out.push('Agrupado por ' + infCol(infSel.grupo)[1]);
  return out.length ? out.join(' · ') : 'Sin filtros (todos los registros)';
}

/* ---------- pantalla ---------- */
function infPresets(){ try{ return JSON.parse(localStorage.getItem('infPresets') || '{}'); }catch(_){ return {}; } }
function infGuardarPreset(){
  const n = prompt('Nombre para guardar este informe (así lo vuelves a abrir con un clic):', infSel.titulo || ''); if(!n || !n.trim()) return;
  try{ const p = infPresets(); p[n.trim().slice(0, 60)] = { tipo: infTipo, sel: infSel }; localStorage.setItem('infPresets', JSON.stringify(p)); toast('Informe guardado en este navegador'); infDibujar(); }catch(_){ toast('No se pudo guardar en este navegador', true); }
}
async function infAbrirPreset(nombre){
  const p = infPresets()[nombre]; if(!p) return;
  if(p.tipo !== infTipo){ infTipo = p.tipo; await infCargar(p.tipo, true); }
  infSel = Object.assign(infNuevoSel(), p.sel); infDibujar();
}
function infBorrarPreset(){
  const s = document.getElementById('infPre'); if(!s || !s.value) return; if(!confirm('¿Borrar el informe guardado «' + s.value + '»?')) return;
  try{ const p = infPresets(); delete p[s.value]; localStorage.setItem('infPresets', JSON.stringify(p)); infDibujar(); }catch(_){}
}
function infSetTam(v){ infTam = Number(v) || 0; infPag = 0; infDibujar(true); }
function infIrPag(n){ infPag = Math.max(0, n); infDibujar(true); const b = document.querySelector('#screen-admin-informes .section-bar.teal'); if(b && b.scrollIntoView) b.scrollIntoView({ block: 'start' }); }
function infSet(k, v){ infSel[k] = v; infDibujar(true); }
function infSetFd(k, v){ infSel.fd = infSel.fd || {}; infSel.fd[k] = v; infDibujar(true); }
function infSetF(k, v){ infSel.f[k] = v; infDibujar(true); }
function infToggleCol(k, on){ const a = infSel.cols; const i = a.indexOf(k); if(on && i < 0){ const ord = INF_T[infTipo].cols.map(c => c[0]); a.push(k); a.sort((x, y) => ord.indexOf(x) - ord.indexOf(y)); } if(!on && i >= 0) a.splice(i, 1); infDibujar(true); }

function infDibujar(sinEnfoque){
  const el = document.getElementById('screen-admin-informes'); if(!el) return;
  const T = INF_T[infTipo], rows = infFiltradas(), grupos = infGrupos(rows), pre = infPresets();
  const opts = k => { const vs = [...new Set(infRows.map(r => infTxt(r, k)))].sort((a, b) => a.localeCompare(b, 'es')); return vs.map(v => v === '' ? '(vacío)' : v); };
  const sel = (id, k, lista, actual, fn, vacio) => '<select id="' + id + '" onchange="' + fn + '">' + '<option value="">' + vacio + '</option>' + lista.map(v => '<option value="' + infE(v) + '"' + (v === actual ? ' selected' : '') + '>' + infE(v) + '</option>').join('') + '</select>';
  const kp = infKpis(rows);
  const hdr = infSel.cols.map(k => '<th style="position:sticky;top:0;z-index:2;">' + infE(infCol(k)[1]) + '</th>').join('');
  const fila = r => '<tr>' + infSel.cols.map(k => { const c = infCol(k); return '<td' + (['n', 'p'].includes(c[3]) ? ' style="text-align:right"' : '') + '>' + infE(infTxt(r, k)) + '</td>'; }).join('') + '</tr>';
  /* paginación: se cuenta por registros (los encabezados de grupo no cuentan y se repiten al comenzar cada página) */
  const items = grupos ? grupos.flatMap(g => g.filas.map(r => ({ r, g }))) : rows.map(r => ({ r, g: null }));
  const firma = infTipo + '|' + items.length + '|' + JSON.stringify([infSel.f, infSel.fd, infSel.texto, infSel.grupo, infSel.orden, infSel.dir]);
  if(firma !== infPagFirma){ infPagFirma = firma; infPag = 0; }
  const tam = infTam === 0 ? Math.max(items.length, 1) : infTam, paginas = Math.max(1, Math.ceil(items.length / tam)); if(infPag >= paginas) infPag = paginas - 1;
  const ini = infPag * tam, fin = Math.min(items.length, ini + tam);
  let cuerpo = '', gPrev = null;
  items.slice(ini, fin).forEach(it => {
    if(it.g && it.g !== gPrev){ gPrev = it.g; cuerpo += '<tr><td colspan="' + infSel.cols.length + '" style="background:#E6F1F0;font-weight:700;">' + infE(infCol(infSel.grupo)[1]) + ': ' + infE(it.g.clave) + ' — ' + it.g.filas.length + ' registro(s)</td></tr>'; }
    cuerpo += fila(it.r); });
  const pagBar = items.length <= 20 && infTam !== 0 ? '' : '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0;font-size:13px;">' +
    '<label>Mostrar <select onchange="infSetTam(this.value)">' + [20, 40, 60, 100, 0].map(n => '<option value="' + n + '"' + (infTam === n ? ' selected' : '') + '>' + (n ? n + ' por página' : 'Todos') + '</option>').join('') + '</select></label>' +
    '<button class="ghost" type="button" ' + (infPag <= 0 ? 'disabled' : '') + ' onclick="infIrPag(' + (infPag - 1) + ')">◀ Anterior</button>' +
    '<b>' + (items.length ? (ini + 1) + '–' + fin : '0') + '</b> de ' + items.length + (paginas > 1 ? ' · página ' + (infPag + 1) + ' de ' + paginas : '') +
    '<button class="ghost" type="button" ' + (infPag >= paginas - 1 ? 'disabled' : '') + ' onclick="infIrPag(' + (infPag + 1) + ')">Siguiente ▶</button></div>';
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Informes y reportes</h2>
    <p class="helptext" style="text-align:justify;">Arma un informe cruzando la información: elige <b>qué informe</b>, aplica <b>filtros</b>, escoge las <b>columnas</b>, <b>agrupa y ordena</b>, ponle título y descárgalo en <b>PDF</b> o <b>Excel</b>. Lo que ves abajo es la vista previa.</p>
    <div class="card"><div class="section-bar deep">1 · ¿Qué informe quieres?</div>
      <div class="field-row"><div class="field"><label>Tipo de informe</label><select onchange="infCargar(this.value,false)">${Object.keys(INF_T).filter(k => !INF_T[k].perm || typeof puede !== 'function' || puede(INF_T[k].perm)).map(k => '<option value="' + k + '"' + (k === infTipo ? ' selected' : '') + '>' + infE(INF_T[k].t) + '</option>').join('')}</select></div>
        <div class="field"><label>Mis informes guardados</label><div style="display:flex;gap:6px;"><select id="infPre" onchange="if(this.value)infAbrirPreset(this.value)"><option value="">— abrir uno guardado —</option>${Object.keys(pre).map(n => '<option>' + infE(n) + '</option>').join('')}</select>
          <button class="ghost" type="button" onclick="infGuardarPreset()">Guardar este</button><button class="ghost" type="button" onclick="infBorrarPreset()">Borrar</button></div></div></div></div>
    <div class="card"><div class="section-bar deep">2 · Filtros</div>
      <div class="field-row">${T.filtros.map(k => '<div class="field"><label>' + infE(infCol(k)[1]) + '</label>' + sel('', k, opts(k), infSel.f[k] || '', "infSetF('" + k + "',this.value)", 'Todos') + '</div>').join('')}
        <div class="field"><label>Buscar texto</label><input value="${infE(infSel.texto)}" onchange="infSet('texto',this.value)" placeholder="nombre, documento, empresa…"></div></div>
      ${T.fechas ? '<div class="field-row" style="margin-top:6px;">' + T.fechas.map(([id, et]) => '<div class="field" style="min-width:250px;"><label>' + infE(et) + '</label><div style="display:flex;gap:6px;align-items:center;"><span class="aud-ref">desde</span><input type="date" value="' + infE((infSel.fd || {})[id + '_d'] || '') + '" onchange="infSetFd(\'' + id + '_d\',this.value)"><span class="aud-ref">hasta</span><input type="date" value="' + infE((infSel.fd || {})[id + '_h'] || '') + '" onchange="infSetFd(\'' + id + '_h\',this.value)"></div></div>').join('') + '</div>' : ''}
      <button class="ghost" type="button" onclick="infSel.f={};infSel.fd={};infSel.texto='';infDibujar()">Limpiar filtros</button></div>
    <div class="card"><div class="section-bar deep">3 · Columnas, orden y agrupación</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-bottom:10px;">${T.cols.map(c => '<label style="font-size:13px;"><input type="checkbox" ' + (infSel.cols.includes(c[0]) ? 'checked' : '') + ' onchange="infToggleCol(\'' + c[0] + '\',this.checked)"> ' + infE(c[1]) + '</label>').join('')}</div>
      <div class="field-row"><div class="field"><label>Agrupar por</label><select onchange="infSet('grupo',this.value)"><option value="">Sin agrupar</option>${T.agrupar.map(k => '<option value="' + k + '"' + (infSel.grupo === k ? ' selected' : '') + '>' + infE(infCol(k)[1]) + '</option>').join('')}</select></div>
        <div class="field"><label>Ordenar por</label><select onchange="infSet('orden',this.value)"><option value="">Orden natural</option>${T.cols.map(c => '<option value="' + c[0] + '"' + (infSel.orden === c[0] ? ' selected' : '') + '>' + infE(c[1]) + '</option>').join('')}</select></div>
        <div class="field"><label>Sentido</label><select onchange="infSet('dir',this.value)"><option value="asc"${infSel.dir === 'asc' ? ' selected' : ''}>Ascendente</option><option value="desc"${infSel.dir === 'desc' ? ' selected' : ''}>Descendente</option></select></div></div></div>
    <div class="card"><div class="section-bar deep">4 · Presentación (PDF)</div>
      <div class="field"><label>Título del informe</label><input value="${infE(infSel.titulo)}" maxlength="120" onchange="infSet('titulo',this.value)"></div>
      <div class="field"><label>Notas o conclusiones (salen en la primera página)</label><textarea rows="3" maxlength="1500" onchange="infSet('nota',this.value)">${infE(infSel.nota)}</textarea></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:6px;">
        <label style="font-size:13px;"><input type="checkbox" ${infSel.resumen ? 'checked' : ''} onchange="infSet('resumen',this.checked)"> Incluir resumen (cifras)</label>
        <label style="font-size:13px;"><input type="checkbox" ${infSel.grafico ? 'checked' : ''} onchange="infSet('grafico',this.checked)"> Incluir gráfico por grupo</label>
        <label style="font-size:13px;"><input type="checkbox" ${infSel.horizontal ? 'checked' : ''} onchange="infSet('horizontal',this.checked)"> Hoja horizontal</label></div></div>
    <div class="card"><div class="section-bar teal">Vista previa · ${rows.length} registro(s)</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;">${kp.map(x => '<div style="border:1px solid var(--line,#ddd);border-radius:8px;padding:6px 12px;min-width:90px;"><div style="font-size:20px;font-weight:700;">' + infE(x[1]) + '</div><div style="font-size:12px;color:var(--muted)">' + infE(x[0]) + '</div></div>').join('')}</div>
      <div class="actions-row" style="justify-content:flex-start;gap:8px;"><button class="primary" onclick="infPdf()">📄 Descargar PDF</button><button class="ghost" onclick="infExcel()">📊 Descargar Excel</button>${infTipo === 'gestion' ? '<button class="ghost" onclick="infPaquetes()">📦 Descargar documentos por empresa (ZIP)</button>' : ''}</div>
      ${infSel.cols.length ? pagBar + '<div class="cupos-wrap" style="max-height:68vh;overflow:auto;"><table class="cupos-table aud-tabla" style="overflow:visible!important;"><thead><tr>' + hdr + '</tr></thead><tbody>' + (cuerpo || '<tr><td colspan="' + infSel.cols.length + '">Sin registros con estos filtros.</td></tr>') + '</tbody></table></div>' + pagBar : '<p style="color:var(--danger)">Marca al menos una columna.</p>'}
      <p class="helptext">La vista previa se muestra por páginas; el PDF y el Excel llevan todos los registros.</p></div>`;
}

/* ---------- Excel ---------- */
const infSafe = v => (typeof v === 'string' && /^[=+\-@]/.test(v)) ? "'" + v : v;
function infExcel(){
  if(typeof XLSX === 'undefined'){ toast('No cargó la librería de Excel (revisa tu conexión).', true); return; }
  if(!infSel.cols.length){ toast('Marca al menos una columna.', true); return; }
  const rows = infFiltradas(), grupos = infGrupos(rows), T = INF_T[infTipo];
  const lista = grupos ? grupos.flatMap(g => g.filas) : rows;
  const data = lista.map(r => { const o = {}; infSel.cols.forEach(k => { const c = infCol(k); o[c[1]] = ['n', 'p'].includes(c[3]) ? (r[k] == null ? '' : Number(r[k])) : infSafe(infTxt(r, k)); }); return o; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Informe');
  const res = [[infSafe(infSel.titulo)], ['Generado', new Date().toLocaleString('es-CO')], ['Filtros', infFiltrosTexto()], []].concat(infKpis(rows).map(x => [x[0], x[1]]));
  if(grupos){ res.push([], [infCol(infSel.grupo)[1], 'Registros']); grupos.forEach(g => res.push([infSafe(g.clave), g.filas.length])); }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(res), 'Resumen');
  XLSX.writeFile(wb, 'informe-' + infTipo + '-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}

/* ---------- PDF ---------- */
async function infPdf(){
  if(typeof PDFLib === 'undefined'){ toast('No cargó la librería de PDF (revisa tu conexión).', true); return; }
  if(!infSel.cols.length){ toast('Marca al menos una columna.', true); return; }
  try{
    const { PDFDocument, StandardFonts, rgb } = PDFLib, doc = await PDFDocument.create();
    const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
    const PW = infSel.horizontal ? 792 : 612, PH = infSel.horizontal ? 612 : 792, M = 36, AW = PW - 2 * M;
    const teal = rgb(0.06, 0.3, 0.29), claro = rgb(0.9, 0.95, 0.94), gris = rgb(0.45, 0.45, 0.45), negro = rgb(0.1, 0.1, 0.1);
    const L = t => String(t == null ? '' : t).replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
    const ajusta = (t, w, f, sz) => { t = L(t); if(f.widthOfTextAtSize(t, sz) <= w) return t; while(t.length > 1 && f.widthOfTextAtSize(t + '...', sz) > w) t = t.slice(0, -1); return t + '...'; };
    const lineas = (t, w, f, sz) => { const out = []; let cur = ''; L(t).split(/\s+/).forEach(p => { const x = cur ? cur + ' ' + p : p; if(f.widthOfTextAtSize(x, sz) <= w) cur = x; else { if(cur) out.push(cur); cur = p; } }); if(cur) out.push(cur); return out; };
    const rows = infFiltradas(), grupos = infGrupos(rows), T = INF_T[infTipo];
    let page = null, y = 0;
    const nueva = () => { page = doc.addPage([PW, PH]); y = PH - M; };
    const txt = (t, x, yy, sz, f, col) => page.drawText(L(t), { x, y: yy, size: sz, font: f || F, color: col || negro });

    // ---- portada / resumen
    nueva();
    page.drawRectangle({ x: 0, y: PH - 70, width: PW, height: 70, color: teal });
    txt('Politécnico Campoalto · Prácticas', M, PH - 28, 10, F, rgb(1, 1, 1));
    txt(ajusta(infSel.titulo || T.t, AW, FB, 18), M, PH - 52, 18, FB, rgb(1, 1, 1)); y = PH - 92;
    txt('Generado el ' + new Date().toLocaleString('es-CO') + ' · ' + rows.length + ' registro(s)', M, y, 9, F, gris); y -= 16;
    lineas('Filtros: ' + infFiltrosTexto(), AW, F, 9).forEach(l => { txt(l, M, y, 9, F, gris); y -= 12; }); y -= 6;
    if(infSel.nota && infSel.nota.trim()){ txt('Notas', M, y, 11, FB, teal); y -= 14; lineas(infSel.nota, AW, F, 10).slice(0, 14).forEach(l => { txt(l, M, y, 10); y -= 13; }); y -= 8; }
    if(infSel.resumen){
      const kp = infKpis(rows), bw = Math.min(120, (AW - 8 * (kp.length - 1)) / kp.length);
      kp.forEach((x, i) => { const bx = M + i * (bw + 8); page.drawRectangle({ x: bx, y: y - 40, width: bw, height: 40, color: claro });
        txt(String(x[1]), bx + 8, y - 20, 16, FB, teal); txt(ajusta(x[0], bw - 12, F, 8), bx + 8, y - 34, 8, F, gris); });
      y -= 56;
    }
    if(grupos && grupos.length){
      txt('Resumen por ' + infCol(infSel.grupo)[1].toLowerCase(), M, y, 11, FB, teal); y -= 16;
      const max = Math.max(...grupos.map(g => g.filas.length)), lw = 190, bwmax = AW - lw - 50;
      const lista = infSel.grafico ? grupos.slice().sort((a, b) => b.filas.length - a.filas.length).slice(0, 14) : grupos.slice(0, 40);
      lista.forEach(g => { if(y < M + 30){ nueva(); }
        txt(ajusta(g.clave, lw - 6, F, 8.5), M, y, 8.5);
        if(infSel.grafico) page.drawRectangle({ x: M + lw, y: y - 2, width: Math.max(2, bwmax * g.filas.length / max), height: 9, color: teal });
        txt(String(g.filas.length), M + lw + (infSel.grafico ? Math.max(2, bwmax * g.filas.length / max) + 4 : 0), y, 8.5, FB); y -= 14; });
      if(infSel.grafico && grupos.length > 14){ txt('… y ' + (grupos.length - 14) + ' grupo(s) más (ver detalle).', M, y, 8, F, gris); y -= 12; }
    }

    // ---- tabla de detalle
    nueva(); txt('Detalle', M, y, 12, FB, teal); y -= 16;
    const cols = infSel.cols.map(infCol), tw = cols.reduce((a, c) => a + c[2], 0), ws = cols.map(c => c[2] / tw * AW), SZ = 7.2, RH = 13;
    const cabecera = () => { page.drawRectangle({ x: M, y: y - 3, width: AW, height: RH, color: teal }); let x = M; cols.forEach((c, i) => { txt(ajusta(c[1], ws[i] - 6, FB, SZ), x + 3, y + 1, SZ, FB, rgb(1, 1, 1)); x += ws[i]; }); y -= RH; };
    const asegura = h => { if(y - h < M + 18){ nueva(); cabecera(); } };
    cabecera(); let par = false;
    const pintaFila = r => { asegura(RH); if(par) page.drawRectangle({ x: M, y: y - 3, width: AW, height: RH, color: rgb(0.965, 0.975, 0.975) }); par = !par;
      let x = M; cols.forEach((c, i) => { const t = ajusta(infTxt(r, c[0]), ws[i] - 6, F, SZ); const num = ['n', 'p'].includes(c[3]);
        txt(t, num ? x + ws[i] - 3 - F.widthOfTextAtSize(L(t), SZ) : x + 3, y + 1, SZ); x += ws[i]; }); y -= RH; };
    if(grupos){ grupos.forEach(g => { asegura(RH * 2); page.drawRectangle({ x: M, y: y - 3, width: AW, height: RH, color: claro }); txt(ajusta(infCol(infSel.grupo)[1] + ': ' + g.clave + ' — ' + g.filas.length + ' registro(s)', AW - 8, FB, SZ + 0.6), M + 3, y + 1, SZ + 0.6, FB, teal); y -= RH; par = false; g.filas.forEach(pintaFila); }); }
    else rows.forEach(pintaFila);
    if(!rows.length){ txt('Sin registros con estos filtros.', M, y - 4, 9, F, gris); }
    // totales de columnas numéricas
    const sumables = cols.filter(c => c[3] === 'n');
    if(sumables.length && rows.length){ asegura(RH + 4); y -= 4; page.drawRectangle({ x: M, y: y - 3, width: AW, height: RH, color: claro }); let x = M;
      cols.forEach((c, i) => { if(i === 0) txt('TOTAL', x + 3, y + 1, SZ, FB, teal); if(c[3] === 'n'){ const t = String(infSuma(rows, c[0])); txt(t, x + ws[i] - 3 - FB.widthOfTextAtSize(t, SZ), y + 1, SZ, FB, teal); } x += ws[i]; }); y -= RH; }

    // pie de página
    const pgs = doc.getPages(); pgs.forEach((p, i) => { p.drawLine({ start: { x: M, y: M - 6 }, end: { x: PW - M, y: M - 6 }, thickness: 0.5, color: gris });
      p.drawText(L('Politécnico Campoalto · ' + (infSel.titulo || T.t)).slice(0, 110), { x: M, y: M - 18, size: 7.5, font: F, color: gris });
      const pg = 'Página ' + (i + 1) + ' de ' + pgs.length; p.drawText(pg, { x: PW - M - F.widthOfTextAtSize(pg, 7.5), y: M - 18, size: 7.5, font: F, color: gris }); });
    doc.setTitle(L(infSel.titulo || T.t)); doc.setAuthor('Politécnico Campoalto');
    const bytes = await doc.save(), url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = 'informe-' + infTipo + '-' + new Date().toISOString().slice(0, 10) + '.pdf';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }catch(e){ console.error(e); toast('No se pudo generar el PDF: ' + e.message, true); }
}


/* ---------- Paquetes de documentos (identidad, EPS, vacunas, hoja de vida) para entregar a los lugares de práctica ----------
   Descarga un ZIP con una carpeta por EMPRESA y, dentro, una carpeta por estudiante con sus 4 archivos SEPARADOS y sin modificar (nada se une en un solo PDF).
   Pide los archivos de a un estudiante; cada consulta queda en la auditoría. Máximo 60 estudiantes por vez: filtra por empresa para armar la solicitud de cada lugar. */
const INF_PAQ_MAX = 60, INF_PAQ_TIPOS = [['identidad', '1-Documento de identidad'], ['eps', '2-Certificado EPS'], ['vacunas', '3-Carne de vacunas'], ['hv', '4-Hoja de vida']];
let infPaqOcupado = false;
const infCrcT = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const infCrc = b => { let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = infCrcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
/* ZIP sin compresión (los PDF ya vienen comprimidos); nombres en UTF-8 */
function infZip(archivos){
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0; const d = new Date();
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), fecha = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  archivos.forEach(a => {
    const nom = enc.encode(a.nombre), crc = infCrc(a.datos), n = a.datos.length;
    const cab = new Uint8Array([0x50, 0x4B, 3, 4, 20, 0, 0, 8, 0, 0, ...u16(hora), ...u16(fecha), ...u32(crc), ...u32(n), ...u32(n), ...u16(nom.length), 0, 0]);
    partes.push(cab, nom, a.datos);
    central.push(new Uint8Array([0x50, 0x4B, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, ...u16(hora), ...u16(fecha), ...u32(crc), ...u32(n), ...u32(n), ...u16(nom.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(pos)]), nom);
    pos += cab.length + nom.length + n;
  });
  const tam = central.reduce((a, b) => a + b.length, 0);
  return new Blob([...partes, ...central, new Uint8Array([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(archivos.length), ...u16(archivos.length), ...u32(tam), ...u32(pos), 0, 0])], { type: 'application/zip' });
}
const infNomArch = (t, max) => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._()-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 60) || 'sin-nombre';
async function infPaquetes(){
  if(infTipo !== 'gestion' || infPaqOcupado) return;
  const rows = infFiltradas(), lista = (infGrupos(rows) ? infGrupos(rows).flatMap(g => g.filas) : rows);
  if(!lista.length){ toast('No hay estudiantes con estos filtros.', true); return; }
  if(lista.length > INF_PAQ_MAX){ toast('Son ' + lista.length + ' estudiantes: filtra (por ejemplo por empresa) para descargar máximo ' + INF_PAQ_MAX + ' por vez.', true); return; }
  const completos = lista.filter(r => ['doc_identidad', 'doc_eps', 'doc_vacunas', 'doc_hv'].every(k => r[k] && r[k] !== 'Falta')).length;
  if(!confirm('Se descargará un ZIP con los documentos de ' + lista.length + ' estudiante(s) (' + completos + ' con los 4 documentos), en una carpeta por empresa y los archivos separados. Son datos personales: úsalos solo para entregarlos al lugar de práctica. Cada consulta queda en la auditoría. ¿Continuar?')) return;
  infPaqOcupado = true;
  try{
    const archivos = [], faltan = [], usados = new Set(); let sinDocs = 0;
    for(let i = 0; i < lista.length; i++){
      const r = lista[i]; toast('Reuniendo documentos… ' + (i + 1) + ' de ' + lista.length);
      const { data, error } = await sb.rpc('admin_inf_gestion_docs', { p_documento: r.documento });
      if(error) throw new Error(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste informe-gestion-documentos-etapa158.sql?)' : ''));
      const por = {}; (data.docs || []).forEach(d => { por[d.tipo] = d; });
      const nombre = infNomArch(((r.apellidos || '') + ' ' + (r.nombres || '')).trim() || data.nombre, 50) + ' - ' + infNomArch(r.documento, 20);
      let base = infNomArch(r.empresa || 'Sin empresa', 50) + '/' + nombre; while(usados.has(base)) base += '_'; usados.add(base);
      const falta = []; let n = 0;
      INF_PAQ_TIPOS.forEach(([t, et]) => {
        const d = por[t]; if(!d){ falta.push(et.slice(2)); return; }
        const bin = atob(d.base64), by = new Uint8Array(bin.length); for(let k = 0; k < bin.length; k++) by[k] = bin.charCodeAt(k);
        archivos.push({ nombre: base + '/' + et + '.pdf', datos: by }); n++;
      });
      if(!n) sinDocs++;
      if(falta.length) faltan.push((r.empresa || 'Sin empresa') + ' · ' + nombre + ' · le falta: ' + falta.join(', '));
    }
    if(!archivos.length) throw new Error('Ninguno de los estudiantes tiene documentos subidos.');
    if(faltan.length) archivos.push({ nombre: 'FALTANTES.txt', datos: new TextEncoder().encode('Estudiantes con documentos pendientes (' + new Date().toLocaleString('es-CO') + ')\r\n\r\n' + faltan.join('\r\n') + '\r\n') });
    const a = document.createElement('a'); a.href = URL.createObjectURL(infZip(archivos));
    const emp = infSel.f && infSel.f.empresa ? '-' + infNomArch(infSel.f.empresa, 30).replace(/ /g, '-') : '';
    a.download = 'documentos-por-empresa' + emp + '-' + new Date().toISOString().slice(0, 10) + '.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('ZIP listo: ' + lista.length + ' estudiante(s)' + (faltan.length ? ' · ' + faltan.length + ' con documentos pendientes (ver FALTANTES.txt)' : ''));
  }catch(e){ toast(e.message || 'No se pudieron reunir los documentos', true); }
  finally{ infPaqOcupado = false; }
}
