/* ===== CAMBIAR EL PROGRAMA DE ESTUDIANTES (administrador) =====
   Requiere cambio-programa-etapa137.sql. Va en js/ y se carga en administrador.html (después de cambio-modalidad.js).
   Lista: Estudiante · Programa principal · Programa de cambio · Guardar. Los cambios se acumulan y se guardan juntos. Todo se valida en el servidor y queda en auditoría. */
const cpgE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cpgCatalogo = [], cpgPend = {}, cpgFilas = [];

async function abrirCambioPrograma(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-cambio-programa'); if(!el) return;
  showScreen('screen-admin-cambio-programa'); cpgPend = {};
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🎓 Cambiar programa de estudiantes</h2>' +
    '<p class="helptext">Para estudiantes que se inscribieron en un programa y son de otro. Elige el «Programa de cambio» de cada uno y pulsa <b>Guardar cambios</b>. Se actualizan también su solicitud de práctica y su preinscripción.</p>' +
    '<div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;"><div class="field" style="min-width:240px;"><label>Buscar (nombre o documento)</label><input id="cpgQ" placeholder="Opcional"></div>' +
    '<div class="field" style="min-width:280px;"><label>Filtrar por programa actual</label><select id="cpgF"><option value="">Todos los programas</option></select></div>' +
    '<div class="field"><button class="primary" onclick="cpgCargar()">Buscar</button></div></div>' +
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
    '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Programa principal</th><th>Programa de cambio</th></tr></thead><tbody>' +
    cpgFilas.map((r, i)=>'<tr id="cpgR' + i + '"><td><b>' + cpgE(r.nombre) + '</b><br><span class="aud-ref">' + cpgE(r.documento) + (r.sede ? ' · ' + cpgE(r.sede) : '') + (r.semestre ? ' · ' + cpgE(r.semestre) : '') + '</span></td><td>' + cpgE(r.programa || '—') +
      '</td><td><select data-i="' + i + '" onchange="cpgElegir(this)">' + cpgOpciones(cpgPend[r.documento] || '') + '</select></td></tr>').join('') + '</tbody></table></div>'
    : '<p class="helptext">No se encontraron estudiantes.</p>';
  cpgBarra();
}
function cpgElegir(sel){
  const r = cpgFilas[+sel.dataset.i]; if(!r) return;
  if(sel.value && sel.value !== r.programa) cpgPend[r.documento] = sel.value; else delete cpgPend[r.documento];
  const tr = document.getElementById('cpgR' + sel.dataset.i); if(tr) tr.style.background = cpgPend[r.documento] ? '#FEF3C7' : '';
  cpgBarra();
}
function cpgBarra(){
  const n = Object.keys(cpgPend).length;
  document.getElementById('cpgBarra').innerHTML = '<div class="actions-row" style="position:sticky;bottom:0;background:var(--bg,#fff);padding:10px 0;"><span class="helptext" style="margin-right:12px;">' + n + ' cambio(s) pendiente(s)</span>' +
    '<button class="primary"' + (n ? '' : ' disabled') + ' onclick="cpgGuardar()">💾 Guardar cambios</button> <button class="ghost"' + (n ? '' : ' disabled') + ' onclick="cpgDescartar()">Descartar</button></div>';
}
function cpgDescartar(){ cpgPend = {}; cpgCargar(); }
async function cpgGuardar(){
  const cambios = Object.keys(cpgPend).map(d=>({ documento: d, programa: cpgPend[d] })); if(!cambios.length) return;
  if(!confirm('Se cambiará el programa de ' + cambios.length + ' estudiante(s). También se actualizan su solicitud de práctica y su preinscripción. ¿Continuar?')) return;
  const { data, error } = await sb.rpc('admin_prog_cambiar', { p_cambios: cambios });
  if(error){ toast(error.message, true); return; }
  toast('Listo: ' + (data && data.cambiados != null ? data.cambiados : cambios.length) + ' estudiante(s) con programa actualizado.');
  cpgPend = {}; cpgCargar();
}
