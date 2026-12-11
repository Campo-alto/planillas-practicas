/* ===== DATOS GENERALES DEL ESTUDIANTE · configurar los campos (administrador) =====
   Requiere datos-generales-config-etapa146.sql. Va en js/ y se carga en administrador.html (después de preinscripcion-campos.js).
   Permiso: «Datos generales del estudiante · configurar» (cfg_datos_generales). Todo se valida en el servidor y queda en auditoría.
   Los campos de siempre se renombran, ordenan y ocultan (nombre, modalidad, área y programa son fijos). Los propios se agregan, modifican y quitan. */
let dgcLista = [], dgcEdit = null;
const DGC_TIPOS = { texto:'Texto corto', parrafo:'Texto largo', numero:'Número', fecha:'Fecha', correo:'Correo electrónico', telefono:'Teléfono', lista:'Lista de opciones', si_no:'Sí / No' };
const dgcE = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dgcPantalla(){
  let el = document.getElementById('screen-admin-dg-campos');
  if(!el){ const ref = document.getElementById('screen-admin-hub') || document.querySelector('.screen'); if(!ref) return null;
    el = document.createElement('div'); el.className = 'screen'; el.id = 'screen-admin-dg-campos'; ref.parentNode.appendChild(el); }
  return el;
}
async function abrirDatosGeneralesConfig(){
  if(!requireSupabase()) return;
  const el = dgcPantalla(); if(!el) return;
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Datos generales del estudiante</h2>
    <p class="helptext" style="text-align:justify;">Aquí defines qué datos aparecen en <b>«Datos generales del estudiante»</b> de cada ficha. Puedes <b>agregar</b> datos propios (por ejemplo la EPS), <b>cambiarles el nombre</b>, <b>ordenarlos</b> y <b>ocultar o quitar</b> los que no necesites. Nombre, modalidad, área y programa son fijos porque el sistema los necesita. Ocultar un dato no borra lo ya guardado.</p>
    <div class="note-box">🔒 Cada dato propio dice <b>quién lo ve</b>: <b>todos</b> (estudiante, empresa y supervisor lo ven en la ficha) o <b>solo administración</b>. Para datos personales o de salud (EPS, dirección, contacto de emergencia) deja «solo administración».</div>
    <div class="card"><div id="dgcTabla"><p style="color:var(--muted)">Cargando…</p></div>
      <div class="actions-row" style="justify-content:flex-start;margin-top:10px;"><button class="primary" onclick="dgcNuevo()">+ Agregar un dato</button></div></div>
    <div class="card" id="dgcForm" style="display:none;"></div>`;
  showScreen('screen-admin-dg-campos');
  dgcCargar();
}
async function dgcCargar(){
  const t = document.getElementById('dgcTabla'); if(!t) return;
  const { data, error } = await sb.rpc('admin_dg_campos');
  if(error){ t.innerHTML = '<p style="color:var(--danger)">' + dgcE(error.message) + ' (¿ejecutaste datos-generales-config-etapa146.sql?)</p>'; return; }
  dgcLista = data || [];
  t.innerHTML = '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Orden</th><th>Dato</th><th>Tipo</th><th>Quién lo ve</th><th>Estado</th><th></th></tr></thead><tbody>' +
    dgcLista.map((c, i)=>`<tr${c.activo ? '' : ' style="opacity:.55"'}>
      <td class="aud-nw"><button class="ghost" style="padding:2px 8px;" aria-label="Subir" ${i === 0 ? 'disabled' : ''} onclick="dgcMover('${dgcE(c.clave)}',-1)">▲</button>
        <button class="ghost" style="padding:2px 8px;" aria-label="Bajar" ${i === dgcLista.length - 1 ? 'disabled' : ''} onclick="dgcMover('${dgcE(c.clave)}',1)">▼</button></td>
      <td><b>${dgcE(c.etiqueta)}</b>${c.fijo ? ' <span class="aud-ref">(fijo)</span>' : c.base ? ' <span class="aud-ref">(de siempre)</span>' : ''}${c.obligatorio ? ' <span class="aud-ref">· obligatorio</span>' : ''}${c.tipo === 'lista' && !c.base ? '<div class="aud-ref">Opciones: ' + (c.opciones || []).map(dgcE).join(', ') + '</div>' : ''}</td>
      <td>${c.base ? '—' : dgcE(DGC_TIPOS[c.tipo] || c.tipo)}</td>
      <td>${c.base ? 'Todos' : (c.visible === 'admin' ? 'Solo administración' : 'Todos')}</td>
      <td>${c.activo ? '<span class="cor-est cor-enviado">Visible</span>' : '<span class="cor-est cor-pendiente">Oculto</span>'}</td>
      <td class="aud-nw"><button class="ghost" style="padding:5px 10px;font-size:12px;" onclick="dgcEditar('${dgcE(c.clave)}')">Modificar</button>
        ${c.base ? (c.fijo ? '' : `<button class="ghost" style="padding:5px 10px;font-size:12px;" onclick="dgcAlternar('${dgcE(c.clave)}')">${c.activo ? 'Ocultar' : 'Mostrar'}</button>`)
                 : `<button class="danger" style="padding:5px 10px;font-size:12px;" onclick="dgcQuitar('${dgcE(c.clave)}')">Quitar</button>`}</td></tr>`).join('') + '</tbody></table></div>';
}
function dgcFormHtml(c){
  const base = !!(c && c.base), nuevo = !c;
  const tipoSel = Object.keys(DGC_TIPOS).map(k=>`<option value="${k}"${c && c.tipo === k ? ' selected' : ''}>${dgcE(DGC_TIPOS[k])}</option>`).join('');
  return `<div class="section-bar teal" style="margin-bottom:8px;">${nuevo ? 'Agregar un dato' : 'Modificar «' + dgcE(c.etiqueta) + '»'}</div>
    <div class="field-row">
      <div class="field"><label for="dgcEtq">Nombre del dato *</label><input id="dgcEtq" maxlength="80" value="${dgcE(c ? c.etiqueta : '')}" placeholder="Ej.: EPS"></div>
      ${base ? '' : `<div class="field"><label for="dgcTipo">Tipo de dato</label><select id="dgcTipo" onchange="dgcTipoCambio()">${tipoSel}</select></div>
      <div class="field"><label for="dgcVis">¿Quién lo ve?</label><select id="dgcVis"><option value="admin"${c && c.visible === 'admin' ? ' selected' : ''}>Solo administración</option><option value="todos"${!c || c.visible !== 'admin' ? ' selected' : ''}>Todos (estudiante, empresa y supervisor)</option></select></div>
      <div class="field" style="grid-column:1/-1;"><label for="dgcAyuda">Ayuda (opcional)</label><input id="dgcAyuda" maxlength="150" value="${dgcE(c ? c.ayuda : '')}" placeholder="Ej.: Nombre de la EPS o régimen subsidiado"></div>
      <div class="field" id="dgcOpcBox" style="grid-column:1/-1;${c && c.tipo === 'lista' ? '' : 'display:none;'}"><label for="dgcOpc">Opciones de la lista (una por línea, mínimo 2)</label><textarea id="dgcOpc" rows="5" maxlength="2400">${dgcE(c && c.tipo === 'lista' ? (c.opciones || []).join('\n') : '')}</textarea></div>`}
    </div>
    ${base ? '' : `<label style="display:block;margin:8px 0;font-size:13.5px;"><input type="checkbox" id="dgcObl" ${c && c.obligatorio ? 'checked' : ''}> Es obligatorio al guardar los datos generales</label>`}
    <label style="display:block;margin:8px 0;font-size:13.5px;"><input type="checkbox" id="dgcAct" ${!c || c.activo ? 'checked' : ''} ${c && c.fijo ? 'disabled' : ''}> Se muestra en los datos generales</label>
    <div id="dgcMsg" style="margin:6px 0;font-size:13.5px;"></div>
    <div class="actions-row" style="justify-content:flex-start;"><button class="primary" id="dgcGuardar" onclick="dgcGuardar()">Guardar</button> <button class="ghost" onclick="dgcCerrar()">Cancelar</button></div>`;
}
function dgcAbrirForm(c){ const f = document.getElementById('dgcForm'); if(!f) return; f.innerHTML = dgcFormHtml(c); f.style.display = ''; f.scrollIntoView({ behavior:'smooth', block:'center' }); const i = document.getElementById('dgcEtq'); if(i) i.focus(); }
function dgcCerrar(){ dgcEdit = null; const f = document.getElementById('dgcForm'); if(f){ f.style.display = 'none'; f.innerHTML = ''; } }
function dgcNuevo(){ dgcEdit = null; dgcAbrirForm(null); }
function dgcEditar(k){ const c = dgcLista.find(x=>x.clave === k); if(!c) return; dgcEdit = k; dgcAbrirForm(c); }
function dgcTipoCambio(){ const t = document.getElementById('dgcTipo').value; document.getElementById('dgcOpcBox').style.display = t === 'lista' ? '' : 'none'; }
async function dgcGuardar(){
  const msg = document.getElementById('dgcMsg'), b = document.getElementById('dgcGuardar'), err = t=>{ msg.innerHTML = '<span style="color:var(--danger)">' + dgcE(t) + '</span>'; };
  const c = dgcEdit ? dgcLista.find(x=>x.clave === dgcEdit) : null, base = !!(c && c.base);
  const et = document.getElementById('dgcEtq').value.trim(); if(et.length < 2) return err('Escribe el nombre del dato.');
  const tipo = base ? c.tipo : document.getElementById('dgcTipo').value;
  const opc = (!base && tipo === 'lista') ? document.getElementById('dgcOpc').value.split('\n').map(x=>x.trim()).filter(Boolean) : [];
  if(!base && tipo === 'lista' && new Set(opc).size < 2) return err('La lista necesita al menos 2 opciones distintas.');
  b.disabled = true; msg.innerHTML = '<span style="color:var(--muted)">Guardando…</span>';
  const { error } = await sb.rpc('admin_dg_guardar', { p_clave: dgcEdit, p_etiqueta: et, p_tipo: tipo,
    p_obligatorio: base ? false : document.getElementById('dgcObl').checked, p_activo: document.getElementById('dgcAct').checked,
    p_ayuda: base ? '' : document.getElementById('dgcAyuda').value.trim(), p_opciones: opc, p_visible: base ? 'todos' : document.getElementById('dgcVis').value });
  b.disabled = false; if(error) return err(error.message);
  toast(dgcEdit ? 'Dato modificado' : 'Dato agregado'); dgcCerrar(); dgcCargar(); if(typeof dgInvalidar === 'function') dgInvalidar();
}
async function dgcAlternar(k){
  const c = dgcLista.find(x=>x.clave === k); if(!c) return;
  const { error } = await sb.rpc('admin_dg_guardar', { p_clave: k, p_etiqueta: c.etiqueta, p_tipo: c.tipo, p_obligatorio: false, p_activo: !c.activo, p_ayuda: '', p_opciones: [], p_visible: 'todos' });
  if(error){ toast(error.message, true); return; } toast(c.activo ? 'Dato oculto' : 'Dato visible'); dgcCargar(); if(typeof dgInvalidar === 'function') dgInvalidar();
}
async function dgcMover(k, dir){
  const { error } = await sb.rpc('admin_dg_mover', { p_clave: k, p_dir: dir }); if(error){ toast(error.message, true); return; }
  dgcCargar(); if(typeof dgInvalidar === 'function') dgInvalidar();
}
async function dgcQuitar(k){
  const c = dgcLista.find(x=>x.clave === k); if(!c) return;
  if(!confirm('¿Quitar el dato «' + c.etiqueta + '»?\n\nYa no aparecerá en los datos generales. Lo que ya se guardó de cada estudiante se conserva.')) return;
  const { error } = await sb.rpc('admin_dg_eliminar', { p_clave: k }); if(error){ toast(error.message, true); return; }
  toast('Dato quitado'); dgcCargar(); if(typeof dgInvalidar === 'function') dgInvalidar();
}
