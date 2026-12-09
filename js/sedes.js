/* ===== SEDES: lista desplegable única + herramienta para unificar =====
   Requiere sedes-lecturas-etapa124.sql. Convierte automáticamente cada casilla «Sede» de la plataforma en una lista desplegable
   (crear/modificar estudiante, datos generales, solicitud de práctica…) para que todos escriban igual (p. ej. «40 SUR»).
   El servidor además unifica cualquier variante («40sur», «CAMPOALTO 40 SUR») al guardar. */
let sdzLista = null;
function sdzNorm(t){
  const v = String(t == null ? '' : t).trim().replace(/\s+/g, ' ').toUpperCase(); if(!v) return '';
  const a = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if(['CB', 'C.B.'].includes(v.replace(/ /g, ''))) return '40 SUR';
  if(/(40SUR|CUARENTASUR|CALLE40|CAMPO40)/.test(v.replace(/ /g, ''))) return '40 SUR';
  if(/\bTEUSA/.test(a)) return 'TEUSAQUILLO';
  for(const n of ['SUBA', 'BOSA', 'KENNEDY']) if(new RegExp('\\b' + n + '\\b').test(a)) return n;
  return a.replace(/ /g, '').includes('SANCRISTOBAL') ? 'SAN CRISTÓBAL NORTE' : v;
}
const sdzE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function sdzCargar(){
  if(!sdzLista) sdzLista = (async()=>{ try{ const { data, error } = await sb.rpc('sedes_lista'); if(!error && Array.isArray(data) && data.length) return data; }catch(_){} return null; })();
  return sdzLista;
}
async function sdzConvertir(inp){
  if(!inp || inp.dataset.sdz || inp.tagName !== 'INPUT') return;
  inp.dataset.sdz = '1';
  const lista = await sdzCargar(); if(!lista || !inp.isConnected) return;
  const actual = sdzNorm(inp.value), opts = lista.slice();
  if(actual && !opts.includes(actual)) opts.unshift(actual);
  const sel = document.createElement('select'); sel.id = inp.id; if(inp.className) sel.className = inp.className; if(inp.getAttribute('style')) sel.setAttribute('style', inp.getAttribute('style'));
  if(inp.getAttribute('onchange')) sel.setAttribute('onchange', inp.getAttribute('onchange'));
  sel.innerHTML = '<option value="">Selecciona la sede…</option>' + opts.map(o=>'<option value="' + sdzE(o) + '"' + (o === actual ? ' selected' : '') + '>' + sdzE(o) + '</option>').join('');
  inp.replaceWith(sel);
}
function sdzBarrer(){ document.querySelectorAll('input[id$="-sede"]:not([data-sdz])').forEach(sdzConvertir); }
new MutationObserver(()=>{ try{ sdzBarrer(); }catch(_){} }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', ()=>{ try{ sdzBarrer(); }catch(_){} });

/* ---------- Herramienta del personal ---------- */
async function abrirSedes(){
  if(!requireSupabase()) return;
  const { data, error } = await sb.rpc('admin_sedes_estado');
  if(error){ toast(error.message + ' (¿ejecutaste sedes-lecturas-etapa124.sql?)', true); return; }
  const cat = data.catalogo || [], fuera = data.fuera || [];
  const prev = document.getElementById('sdzModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'sdzModal'; m.className = 'cor-modal';
  const opt = cat.filter(c=>c.activa).map(c=>'<option value="' + sdzE(c.nombre) + '">' + sdzE(c.nombre) + '</option>').join('');
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:720px;max-height:88vh;overflow:auto;">' +
    '<h3 style="margin:0 0 4px;">📍 Sedes de los estudiantes</h3><p class="helptext" style="margin:0 0 8px;">Estas son las sedes que aparecen en las listas desplegables. Las variantes como «40sur» o «CAMPOALTO 40 SUR» se convierten solas a «40 SUR».</p>' +
    '<table class="cupos-table"><thead><tr><th>Sede</th><th>Dirección</th><th>Estudiantes</th><th>En la lista</th></tr></thead><tbody>' +
    cat.map(c=>'<tr><td><b>' + sdzE(c.nombre) + '</b></td><td>' + sdzE(c.direccion || '') + '</td><td class="cp-c">' + c.estudiantes + '</td><td><button class="ghost cp-del" data-n="' + sdzE(c.nombre) + '" data-a="' + (!c.activa) + '" onclick="sdzGuardar(this.dataset.n, this.dataset.a===\'true\')">' + (c.activa ? '✔ Activa · ocultar' : '✖ Oculta · activar') + '</button>' + (c.estudiantes === 0 ? ' <button class="ghost cp-del" data-n="' + sdzE(c.nombre) + '" onclick="sdzQuitar(this.dataset.n)">🗑 Quitar</button>' : '') + '</td></tr>').join('') + '</tbody></table>' +
    '<div class="field-row" style="margin-top:8px;"><div class="field"><label>Agregar una sede nueva</label><input id="sdzNueva" maxlength="60" placeholder="Ej. SOACHA"></div><div class="field" style="max-width:140px;"><label>&nbsp;</label><button class="primary" onclick="sdzGuardar(document.getElementById(\'sdzNueva\').value,true)">Agregar</button></div></div>' +
    (fuera.length ? '<h4 style="margin:12px 0 4px;">Estudiantes con una sede que no está en la lista</h4><table class="cupos-table"><thead><tr><th>Escrito actualmente</th><th>Estudiantes</th><th>Pasar a</th></tr></thead><tbody>' +
      fuera.map((f, i)=>'<tr><td>' + (f.sede ? sdzE(f.sede) : '<i>(sin sede)</i>') + '</td><td class="cp-c">' + f.estudiantes + '</td><td><select id="sdzD' + i + '"><option value="">Elige…</option>' + opt + '</select> <button class="primary cp-del" data-o="' + sdzE(f.sede) + '" onclick="sdzUnificar(this.dataset.o,\'sdzD' + i + '\')">Pasar</button></td></tr>').join('') + '</tbody></table>' : '<p class="helptext" style="margin-top:10px;">✅ Todos los estudiantes con sede tienen una sede de la lista.</p>') +
    '<h4 style="margin:14px 0 4px;">Completar sedes con un Excel</h4><p class="helptext" style="margin:0 0 6px;">1) Descarga la lista de estudiantes sin sede. 2) Escribe la sede en la columna «sede» (una de las de la lista). 3) Súbela aquí.</p>' +
    '<div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;"><button class="ghost" onclick="sdzPlantilla()">⬇ Descargar estudiantes sin sede</button><input type="file" id="sdzArch" accept=".xlsx,.xls,.csv">' +
    '<label style="font-size:13px;"><input type="checkbox" id="sdzRepl"> También reemplazar a quienes ya tienen sede</label><button class="primary" onclick="sdzCargarExcel()">⬆ Cargar sedes</button></div><div id="sdzRes" style="font-size:13px;margin-top:8px;"></div>' +
    '<div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="ghost" onclick="document.getElementById(\'sdzModal\').remove()">Cerrar</button></div></div>';
  document.body.appendChild(m);
}
async function sdzGuardar(n, a){
  const { error } = await sb.rpc('admin_sedes_guardar', { p_nombre: n, p_activa: a }); if(error){ toast(error.message, true); return; }
  sdzLista = null; toast('Sede guardada'); abrirSedes();
}
async function sdzUnificar(origen, selId){
  const d = document.getElementById(selId).value; if(!d){ toast('Elige la sede destino', true); return; }
  if(!confirm('Todos los estudiantes con «' + (origen || '(sin sede)') + '» pasarán a «' + d + '». ¿Continuar?')) return;
  const { data, error } = await sb.rpc('admin_sedes_unificar', { p_origen: [origen], p_destino: d }); if(error){ toast(error.message, true); return; }
  toast(data + ' estudiante(s) actualizados'); abrirSedes();
}

async function sdzPlantilla(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel', true); return; }
  const { data, error } = await sb.rpc('admin_sedes_sin_sede'); if(error){ toast(error.message + ' (¿ejecutaste la etapa 125?)', true); return; }
  const f = [['documento', 'nombre', 'programa', 'modalidad', 'periodo', 'sede']].concat((data || []).map(x=>[x.documento, x.nombre, x.programa, x.modalidad, x.periodo, '']));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(f), 'Sin sede'); XLSX.writeFile(wb, 'estudiantes-sin-sede.xlsx');
  toast((data || []).length + ' estudiantes sin sede en el archivo');
}
async function sdzCargarExcel(){
  const r = document.getElementById('sdzRes'), file = (document.getElementById('sdzArch') || {}).files && document.getElementById('sdzArch').files[0];
  if(!file){ r.innerHTML = '<span style="color:var(--danger)">Elige el archivo de Excel.</span>'; return; }
  if(typeof XLSX === 'undefined'){ r.innerHTML = '<span style="color:var(--danger)">No se pudo cargar el lector de Excel.</span>'; return; }
  try{
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const clave = (o, k)=>{ const kk = Object.keys(o).find(x=>String(x).trim().toLowerCase() === k); return kk ? o[kk] : ''; };
    const filas = rows.map(o=>({ documento: String(clave(o, 'documento')).trim(), sede: String(clave(o, 'sede')).trim() })).filter(x=>x.documento && x.sede);
    if(!filas.length){ r.innerHTML = '<span style="color:var(--danger)">No hay filas con «documento» y «sede» llenas.</span>'; return; }
    const repl = document.getElementById('sdzRepl').checked;
    if(!confirm('Se cargarán ' + filas.length + ' filas' + (repl ? ' (reemplazando sedes existentes)' : ' (solo a quienes no tienen sede)') + '. ¿Continuar?')) return;
    r.innerHTML = 'Cargando…';
    const { data, error } = await sb.rpc('admin_sedes_cargar', { p_filas: filas, p_reemplazar: repl });
    if(error){ r.innerHTML = '<span style="color:var(--danger)">' + sdzE(error.message) + '</span>'; return; }
    r.innerHTML = '✅ <b>' + data.actualizados + '</b> actualizados · ' + data.omitidos + ' omitidos (ya tenían sede)' +
      (data.sede_invalida.length ? '<br>⚠ Sede que no está en la lista: ' + sdzE(data.sede_invalida.join('; ')) : '') + (data.no_encontrados.length ? '<br>⚠ Documentos que no existen: ' + sdzE(data.no_encontrados.join(', ')) : '');
    sdzLista = null;
  }catch(e){ r.innerHTML = '<span style="color:var(--danger)">No se pudo leer el archivo: ' + sdzE(e.message) + '</span>'; }
}

async function sdzQuitar(n){
  if(!confirm('¿Quitar la sede «' + n + '» de la lista?')) return;
  const { error } = await sb.rpc('admin_sedes_eliminar', { p_nombre: n }); if(error){ toast(error.message, true); return; }
  sdzLista = null; toast('Sede quitada'); abrirSedes();
}
