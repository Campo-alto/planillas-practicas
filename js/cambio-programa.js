function cpgPuede(){ return typeof puede !== 'function' || puede('ing_prog_cambiar'); }
function cpgSoloVer(){
  if(cpgPuede()) return;
  document.querySelectorAll('#cpgLista input[type=checkbox], #cpgLista select').forEach(x=>{ x.style.display = 'none'; });
  const t = document.getElementById('cpgLista'); if(t && !document.getElementById('cpgAviso')) t.insertAdjacentHTML('afterbegin', '<p class="helptext" id="cpgAviso"><b>Tu rol solo puede ver esta lista.</b> Para cambiar programas pide el permiso «Cambiar programa · cambiarlo».</p>');
  const ex = document.getElementById('cpgArch'); if(ex && ex.closest('.card')) ex.closest('.card').style.display = 'none';
}
/* ===== CAMBIAR EL PROGRAMA DE ESTUDIANTES (administrador) =====
   Requiere cambio-programa-etapa137.sql. Va en js/ y se carga en administrador.html (después de cambio-modalidad.js).
   Lista: Estudiante · Programa principal · Programa de cambio · Guardar. Los cambios se acumulan y se guardan juntos. Todo se valida en el servidor y queda en auditoría. */
const cpgE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cpgCatalogo = [], cpgPend = {}, cpgFilas = [], cpgSel = {};

async function abrirCambioPrograma(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-cambio-programa'); if(!el) return;
  showScreen('screen-admin-cambio-programa'); cpgPend = {}; cpgSel = {};
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🎓 Cambiar programa de estudiantes</h2>' +
    '<p class="helptext">Para estudiantes que se inscribieron en un programa y son de otro. Elige el «Programa de cambio» de cada uno, o marca varios con la casilla y usa <b>Cambio en grupo</b>; luego pulsa <b>Guardar cambios</b>. Se actualizan también su solicitud de práctica y su preinscripción.</p>' +
    '<div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;"><div class="field" style="min-width:240px;"><label>Buscar (nombre o documento)</label><input id="cpgQ" placeholder="Opcional"></div>' +
    '<div class="field" style="min-width:280px;"><label>Filtrar por programa actual</label><select id="cpgF"><option value="">Todos los programas</option></select></div>' +
    '<div class="field"><button class="primary" onclick="cpgCargar()">Buscar</button></div></div>' +
    '<div class="card" style="margin:8px 0;"><b>Con Excel</b> <span class="helptext">Descarga la lista, escribe en «Programa nuevo» el programa correcto de cada estudiante y vuelve a subir el archivo. Solo se actualiza el programa de los estudiantes.</span>' +
    '<div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;margin-top:6px;"><button class="ghost" onclick="cpgExcel()">⬇ Descargar Excel (lista actual)</button><input type="file" id="cpgArch" accept=".xlsx,.xls,.csv" onchange="cpgLeerExcel(this)"></div><div id="cpgImp"></div></div>' +
    '<div id="cpgLista"></div><div id="cpgBarra"></div>';
  document.getElementById('cpgQ').addEventListener('keydown', e=>{ if(e.key === 'Enter') cpgCargar(); });
  const { data, error } = await sb.rpc('admin_prog_catalogo');
  if(error){ document.getElementById('cpgLista').innerHTML = '<p style="color:var(--danger)">' + cpgE(error.message) + ' (¿ejecutaste cambio-programa-etapa137.sql?)</p>'; return; }
  cpgCatalogo = data || [];
  document.getElementById('cpgF').innerHTML = '<option value="">Todos los programas</option>' + cpgCatalogo.map(p=>'<option value="' + cpgE(p.nombre) + '">' + cpgE(p.nombre) + ' (' + p.estudiantes + ')</option>').join('');
  cpgCargar();
}
function cpgOpciones(sel){
  const areas = {}; cpgCatalogo.forEach(p=>{ (areas[p.area || 'Otros'] = areas[p.area || 'Otros'] || []).push(p.nombre); });
  return '<option value="">— sin cambio —</option>' + Object.keys(areas).sort().map(a=>'<optgroup label="' + cpgE(a) + '">' + areas[a].map(n=>'<option value="' + cpgE(n) + '"' + (n === sel ? ' selected' : '') + '>' + cpgE(n) + '</option>').join('') + '</optgroup>').join('');
}
async function cpgCargar(){
  const l = document.getElementById('cpgLista'); l.innerHTML = '<p class="helptext">Cargando…</p>';
  const { data, error } = await sb.rpc('admin_prog_lista', { p_texto: document.getElementById('cpgQ').value, p_programa: document.getElementById('cpgF').value, p_limite: 300 });
  if(error){ l.innerHTML = '<p style="color:var(--danger)">' + cpgE(error.message) + '</p>'; return; }
  cpgFilas = data || [];
  l.innerHTML = cpgFilas.length ? '<p class="helptext">' + cpgFilas.length + ' estudiante(s)' + (cpgFilas.length >= 300 ? ' (se muestran los primeros 300: afina la búsqueda)' : '') + '.</p>' +
    '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th style="width:36px;"><input type="checkbox" id="cpgTodos" title="Seleccionar todos los de la lista" onchange="cpgSelTodos(this.checked)"></th><th>Estudiante</th><th>Programa principal</th><th>Programa de cambio</th></tr></thead><tbody>' +
    cpgFilas.map((r, i)=>'<tr id="cpgR' + i + '"' + (cpgPend[r.documento] ? ' style="background:#FEF3C7;"' : '') + '><td><input type="checkbox" data-i="' + i + '" onchange="cpgMarcar(this)"' + (cpgSel[r.documento] ? ' checked' : '') + '></td><td><b>' + cpgE(r.nombre) + '</b><br><span class="aud-ref">' + cpgE(r.documento) + (r.sede ? ' · ' + cpgE(r.sede) : '') + (r.semestre ? ' · ' + cpgE(r.semestre) : '') + '</span></td><td>' + cpgE(r.programa || '—') +
      '</td><td><select data-i="' + i + '" onchange="cpgElegir(this)">' + cpgOpciones(cpgPend[r.documento] || '') + '</select></td></tr>').join('') + '</tbody></table></div>'
    : '<p class="helptext">No se encontraron estudiantes.</p>';
  cpgBarra(); cpgSoloVer();
}
function cpgElegir(sel){
  const r = cpgFilas[+sel.dataset.i]; if(!r) return;
  if(sel.value && sel.value !== r.programa) cpgPend[r.documento] = sel.value; else delete cpgPend[r.documento];
  const tr = document.getElementById('cpgR' + sel.dataset.i); if(tr) tr.style.background = cpgPend[r.documento] ? '#FEF3C7' : '';
  cpgBarra();
}
function cpgMarcar(cb){ const r = cpgFilas[+cb.dataset.i]; if(!r) return; if(cb.checked) cpgSel[r.documento] = true; else delete cpgSel[r.documento]; cpgBarra(); }
function cpgSelTodos(v){ cpgFilas.forEach(r=>{ if(v) cpgSel[r.documento] = true; else delete cpgSel[r.documento]; }); document.querySelectorAll('#cpgLista input[type=checkbox][data-i]').forEach(c=>{ c.checked = v; }); cpgBarra(); }
function cpgAplicar(){
  const prog = document.getElementById('cpgMasivo').value, docs = Object.keys(cpgSel);
  if(!docs.length){ toast('Marca primero los estudiantes', true); return; }
  if(!prog){ toast('Elige el programa que se aplicará a los marcados', true); return; }
  const porDoc = {}; cpgFilas.forEach(r=>{ porDoc[r.documento] = r; });
  docs.forEach(d=>{ if(porDoc[d] && porDoc[d].programa === prog) delete cpgPend[d]; else cpgPend[d] = prog; });
  cpgFilas.forEach((r, i)=>{
    const sel = document.querySelector('#cpgR' + i + ' select'), tr = document.getElementById('cpgR' + i);
    if(sel) sel.value = cpgPend[r.documento] || ''; if(tr) tr.style.background = cpgPend[r.documento] ? '#FEF3C7' : '';
  });
  cpgBarra();
}
function cpgBarra(){
  if(!cpgPuede()) return;
  const n = Object.keys(cpgPend).length, m = Object.keys(cpgSel).length, prev = (document.getElementById('cpgMasivo') || {}).value || '';
  document.getElementById('cpgBarra').innerHTML =
    '<div class="card" style="margin:10px 0;"><b>Cambio en grupo</b> <span class="helptext">Marca estudiantes con la casilla, elige un programa y aplícalo a todos los marcados (' + m + ' marcado(s)).</span>' +
    '<div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:6px;"><div class="field" style="min-width:300px;"><label>Programa para los marcados</label><select id="cpgMasivo">' + cpgOpciones(prev).replace('— sin cambio —', 'Elige un programa…') + '</select></div>' +
    '<button class="ghost"' + (m ? '' : ' disabled') + ' onclick="cpgAplicar()">Aplicar a los marcados</button></div></div>' +
    '<div class="actions-row" style="position:sticky;bottom:0;background:var(--bg,#fff);padding:10px 0;"><span class="helptext" style="margin-right:12px;">' + n + ' cambio(s) pendiente(s)</span>' +
    '<button class="primary"' + (n ? '' : ' disabled') + ' onclick="cpgGuardar()">💾 Guardar cambios</button> <button class="ghost"' + (n ? '' : ' disabled') + ' onclick="cpgDescartar()">Descartar</button></div>';
}
function cpgDescartar(){ cpgPend = {}; cpgSel = {}; cpgCargar(); }
async function cpgGuardar(){
  const cambios = Object.keys(cpgPend).map(d=>({ documento: d, programa: cpgPend[d] })); if(!cambios.length) return;
  if(!confirm('Se cambiará el programa de ' + cambios.length + ' estudiante(s). También se actualizan su solicitud de práctica y su preinscripción. ¿Continuar?')) return;
  const { data, error } = await sb.rpc('admin_prog_cambiar', { p_cambios: cambios });
  if(error){ toast(error.message, true); return; }
  toast('Listo: ' + (data && data.cambiados != null ? data.cambiados : cambios.length) + ' estudiante(s) con programa actualizado.');
  cpgPend = {}; cpgSel = {}; cpgCargar();
}

/* ---------- Excel: descargar y subir ---------- */
const cpgKey = t=>{
  let k = String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  k = k.replace(/^TECNICO LABORAL POR COMPETENCIAS EN /, '').replace(/^TECNICO LABORAL POR COMPETENCIAS /, '').replace(/^TECNICO LABORAL /, '');
  return ({ 'AUXILIAR ADMINISTRATIVO EN SALUD': 'AUXILIAR EN ADMINISTRACION EN SALUD', 'AUXILIAR DE ENFERMERIA': 'AUXILIAR EN ENFERMERIA', 'AUXILIAR DE SERVICIOS FARMACEUTICOS': 'AUXILIAR EN SERVICIOS FARMACEUTICOS', 'AUXILIAR DE SALUD ORAL': 'AUXILIAR EN SALUD ORAL' })[k] || k;
};
async function cpgExcel(){
  try{ await cargarLibs('xlsx'); }catch(_){ toast('No se pudo cargar el generador de Excel', true); return; }
  if(!cpgFilas.length){ toast('Primero busca: la lista está vacía', true); return; }
  const f = [['Documento', 'Estudiante', 'Programa actual', 'Sede', 'Semestre', 'Programa nuevo']].concat(cpgFilas.map(r=>[r.documento, r.nombre, r.programa, r.sede, r.semestre, '']));
  const ws = XLSX.utils.aoa_to_sheet(f); ws['!cols'] = [{ wch: 14 }, { wch: 34 }, { wch: 60 }, { wch: 14 }, { wch: 10 }, { wch: 60 }];
  const v = [['Área', 'Programas válidos (copia y pega el nombre exacto en «Programa nuevo»)']].concat(cpgCatalogo.map(p=>[p.area, p.nombre]));
  const wv = XLSX.utils.aoa_to_sheet(v); wv['!cols'] = [{ wch: 28 }, { wch: 90 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Estudiantes'); XLSX.utils.book_append_sheet(wb, wv, 'Programas válidos');
  XLSX.writeFile(wb, 'cambio-de-programa-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}
let cpgImpFilas = [];
async function cpgLeerExcel(inp){
  const file = inp.files && inp.files[0], r = document.getElementById('cpgImp'); if(!file) return;
  if(file.size > 5 * 1024 * 1024){ r.innerHTML = '<span style="color:var(--danger)">El archivo es muy grande (máximo 5 MB).</span>'; inp.value = ''; return; }
  r.innerHTML = '<span class="helptext">Leyendo…</span>';
  try{
    await cargarLibs('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
    const hk = o=>{ const m = {}; Object.keys(o).forEach(k=>{ m[cpgKey(k)] = k; }); return m; };
    if(!rows.length){ r.innerHTML = '<span style="color:var(--danger)">El archivo no tiene filas.</span>'; return; }
    const h = hk(rows[0]), cDoc = h['DOCUMENTO'], cNew = h['PROGRAMA NUEVO'] || h['PROGRAMA DE CAMBIO'] || h['NUEVO PROGRAMA'] || h['PROGRAMA CAMBIO'];
    if(!cDoc || !cNew){ r.innerHTML = '<span style="color:var(--danger)">Faltan las columnas «Documento» y «Programa nuevo». Descarga el Excel de esta pantalla y úsalo como plantilla.</span>'; return; }
    const mapa = {}; cpgCatalogo.forEach(p=>{ mapa[cpgKey(p.nombre)] = p.nombre; });
    const pedidas = []; rows.forEach(x=>{ const d = String(x[cDoc] == null ? '' : x[cDoc]).trim(), n = String(x[cNew] == null ? '' : x[cNew]).trim(); if(d && n) pedidas.push({ documento: d, nuevo: n }); });
    if(!pedidas.length){ r.innerHTML = '<span class="helptext">No hay filas con «Programa nuevo» escrito: no hay nada que cambiar.</span>'; return; }
    const { data, error } = await sb.rpc('admin_prog_actuales', { p_docs: pedidas.map(x=>x.documento) });
    if(error){ r.innerHTML = '<span style="color:var(--danger)">' + cpgE(error.message) + ' (¿ejecutaste de nuevo cambio-programa-etapa137.sql?)</span>'; return; }
    const act = {}; (data || []).forEach(x=>{ act[x.documento] = x; });
    const vistos = {};
    cpgImpFilas = pedidas.map(x=>{
      const a = act[x.documento], oficial = mapa[cpgKey(x.nuevo)]; let estado, ok = false;
      if(vistos[x.documento]) estado = 'Repetido en el archivo (se omite)'; else if(!a) estado = 'No existe ese documento'; else if(!oficial) estado = 'Programa no reconocido'; else if(oficial === a.programa) estado = 'Ya tiene ese programa'; else { estado = 'Se cambiará'; ok = true; }
      vistos[x.documento] = true;
      return { documento: x.documento, nombre: a ? a.nombre : '—', actual: a ? a.programa : '—', nuevo: oficial || x.nuevo, estado, ok };
    });
    cpgImpPintar();
  }catch(e){ r.innerHTML = '<span style="color:var(--danger)">No se pudo leer el archivo: ' + cpgE(e.message) + '</span>'; }
}
function cpgImpPintar(){
  const r = document.getElementById('cpgImp'), n = cpgImpFilas.filter(x=>x.ok).length, malos = cpgImpFilas.length - n;
  r.innerHTML = '<div style="margin-top:8px;"><b>' + n + '</b> estudiante(s) se cambiarán' + (malos ? ' · <span style="color:#b45309;">' + malos + ' fila(s) no se aplicarán</span>' : '') + '.</div>' +
    '<div class="cupos-wrap" style="max-height:340px;overflow:auto;"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Programa actual</th><th>Programa nuevo</th><th>Resultado</th></tr></thead><tbody>' +
    cpgImpFilas.map(x=>'<tr' + (x.ok ? ' style="background:#FEF3C7;"' : '') + '><td><b>' + cpgE(x.nombre) + '</b><br><span class="aud-ref">' + cpgE(x.documento) + '</span></td><td>' + cpgE(x.actual) + '</td><td>' + cpgE(x.nuevo) + '</td><td>' + (x.ok ? '✔ ' : '⚠ ') + cpgE(x.estado) + '</td></tr>').join('') + '</tbody></table></div>' +
    '<div class="actions-row" style="justify-content:flex-start;"><button class="primary"' + (n ? '' : ' disabled') + ' onclick="cpgImpAplicar()">💾 Aplicar ' + n + ' cambio(s)</button> <button class="ghost" onclick="cpgImpCancelar()">Cancelar</button></div>';
}
function cpgImpCancelar(){ cpgImpFilas = []; document.getElementById('cpgImp').innerHTML = ''; const a = document.getElementById('cpgArch'); if(a) a.value = ''; }
async function cpgImpAplicar(){
  const lista = cpgImpFilas.filter(x=>x.ok).map(x=>({ documento: x.documento, programa: x.nuevo })); if(!lista.length) return;
  if(!confirm('Se cambiará el programa de ' + lista.length + ' estudiante(s) según el Excel. También se actualizan su solicitud de práctica y su preinscripción. ¿Continuar?')) return;
  let hechos = 0;
  try{
    for(let i = 0; i < lista.length; i += 200){
      const { data, error } = await sb.rpc('admin_prog_cambiar', { p_cambios: lista.slice(i, i + 200) });
      if(error) throw new Error(error.message);
      hechos += (data && data.cambiados) || 0;
    }
  }catch(e){ toast('Se detuvo: ' + e.message + (hechos ? ' (ya se habían cambiado ' + hechos + ')' : ''), true); return; }
  toast('Listo: ' + hechos + ' estudiante(s) con programa actualizado.'); cpgImpCancelar(); cpgCargar();
}
