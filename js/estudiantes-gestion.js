/* ============================= MODIFICAR Y ELIMINAR ESTUDIANTES =============================
   En «Buscar o registrar estudiante» (lista de estudiantes registrados) cada fila tiene una casilla, un botón ✏ para modificar y 🗑 para eliminar.
   Con varias casillas marcadas aparece «Eliminar seleccionados». Eliminar borra TODO lo del estudiante (planilla, acceso, asignaciones,
   solicitud y documentos) y no se puede deshacer; por eso se pide confirmar (para varios, escribir ELIMINAR).
   Requiere estudiantes-gestion-etapa26.sql. La base de datos valida el permiso aunque alguien llame la función a mano. */
const egSel = new Set();

function egDocDeFila(tr){ const m = /jumpToAdmin\('([^']+)'\)/.exec(tr.getAttribute('onclick') || ''); return m ? m[1] : null; }
function egNombre(doc){ const s = (adminStudentsCache || []).find(x=>x.documento === doc); return s ? (s.nombre || doc) : doc; }

/* Se agrega a la tabla ya dibujada: casilla + acciones en cada fila y la barra de selección */
function egDecorar(){
  const el = document.getElementById('lookupAdminList'); if(!el) return;
  const tabla = el.querySelector('table.lista-est'); if(!tabla) return;
  const visibles = [];
  tabla.querySelectorAll('tbody tr').forEach(tr=>{
    const doc = egDocDeFila(tr); if(!doc) return; visibles.push(doc);
    const td = document.createElement('td'); td.className = 'eg-acc'; td.onclick = e=>e.stopPropagation();
    td.innerHTML = `<input type="checkbox" class="eg-chk" aria-label="Seleccionar" ${egSel.has(doc) ? 'checked' : ''} onchange="egMarcar('${doc}', this.checked)">
      <button type="button" class="ghost eg-btn" title="Modificar datos" onclick="egEditar('${doc}')">✏️</button>
      <button type="button" class="ghost eg-btn eg-del" title="Eliminar estudiante" onclick="egEliminar(['${doc}'])">🗑</button>`;
    tr.insertBefore(td, tr.firstChild);
  });
  const th = document.createElement('th'); th.className = 'eg-acc';
  th.innerHTML = `<input type="checkbox" id="egTodos" title="Marcar todos los que se ven" aria-label="Marcar todos" onchange="egMarcarTodos(this.checked)">`;
  tabla.querySelector('thead tr').insertBefore(th, tabla.querySelector('thead tr').firstChild);
  tabla.dataset.visibles = JSON.stringify(visibles);
  let bar = document.getElementById('egBarra');
  if(!bar){ bar = document.createElement('div'); bar.id = 'egBarra'; bar.className = 'eg-barra'; tabla.parentNode.parentNode.insertBefore(bar, tabla.parentNode); }
  egBarra();
}
function egVisibles(){ const t = document.querySelector('#lookupAdminList table.lista-est'); try{ return JSON.parse(t.dataset.visibles || '[]'); }catch(_){ return []; } }
function egBarra(){
  const bar = document.getElementById('egBarra'); if(!bar) return;
  const n = egSel.size, vis = egVisibles();
  bar.innerHTML = n ? `<b>${n}</b> estudiante(s) seleccionado(s) <button class="danger" onclick="egEliminar([...egSel])">🗑 Eliminar seleccionados</button> <button class="ghost" onclick="egLimpiar()">Quitar selección</button>` :
    '<span style="color:var(--muted);font-size:12.5px;">Marca las casillas para eliminar varios a la vez, o usa ✏ / 🗑 en cada fila.</span>';
  const t = document.getElementById('egTodos'); if(t){ t.checked = vis.length > 0 && vis.every(d=>egSel.has(d)); }
}
function egMarcar(doc, on){ if(on) egSel.add(doc); else egSel.delete(doc); egBarra(); }
function egMarcarTodos(on){ egVisibles().forEach(d=>{ if(on) egSel.add(d); else egSel.delete(d); }); document.querySelectorAll('#lookupAdminList .eg-chk').forEach(c=>{ c.checked = on; }); egBarra(); }
function egLimpiar(){ egSel.clear(); document.querySelectorAll('#lookupAdminList .eg-chk').forEach(c=>{ c.checked = false; }); egBarra(); }

/* ---------- Eliminar ---------- */
async function egEliminar(docs){
  docs = (docs || []).slice(); if(!docs.length) return;
  if(docs.length === 1){
    if(!confirm('¿Eliminar a ' + egNombre(docs[0]) + ' (documento ' + docs[0] + ')?\n\nSe borra TODO lo suyo: planilla, acceso, empresa asignada, solicitud y documentos.\nEsto NO se puede deshacer.')) return;
  } else {
    const t = prompt('Vas a eliminar ' + docs.length + ' estudiantes con todo lo suyo (planillas, accesos, asignaciones, solicitudes).\nEsto NO se puede deshacer.\n\nPara confirmar escribe ELIMINAR:', '');
    if(t === null) return;
    if(t.trim().toUpperCase() !== 'ELIMINAR'){ toast('No se eliminó nada: no escribiste ELIMINAR', true); return; }
  }
  let borrados = 0;
  for(let i = 0; i < docs.length; i += 200){
    const { data, error } = await sb.rpc('admin_estudiantes_eliminar', { p_documentos: docs.slice(i, i + 200) });
    if(error){ toast((borrados ? borrados + ' eliminado(s). ' : '') + error.message + ' (¿ejecutaste estudiantes-gestion-etapa26.sql?)', true); break; }
    borrados += (data && data.eliminados) || 0;
  }
  docs.forEach(d=>egSel.delete(d));
  if(borrados) toast(borrados === 1 ? 'Estudiante eliminado' : borrados + ' estudiantes eliminados');
  renderAdminList();
}

/* ---------- Modificar ---------- */
const EG_CAMPOS = [['apellidos','Apellidos *'], ['nombres','Nombres *'], ['correo','Correo'], ['telefono','Teléfono'], ['programa','Programa'],
                   ['sede','Sede'], ['semestre','Semestre'], ['periodo_academico','Periodo académico'], ['jornada_solicitada','Jornada']];
let egCfg = [];
const EG_COL = { correo:'correo', telefono:'telefono', programa:'programa', sede:'sede', semestre:'semestre', periodo:'periodo_academico', jornada:'jornada_solicitada' };
function egCampoCfg(c, campo, mods, data){
  if(c.clave === 'modalidad') return `<div class="field"><label>${esc(c.etiqueta)}</label><select id="eg-modalidad" onchange="egRotOpc()"><option value="">Sin modalidad</option>${mods.map(x=>`<option value="${esc(x)}"${x === data.modalidad ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
  if(EG_COL[c.clave]) return campo([EG_COL[c.clave], esc(c.etiqueta)]);
  if(c.base) return '';   // nombre, área y funcionario se editan en otra parte
  return dgCampoEdit(c, 'egx');
}
async function egEditar(doc){
  const { data, error } = await sb.from('students').select('documento,nombre,apellidos,nombres,correo,telefono,programa,sede,semestre,periodo_academico,jornada_solicitada,modalidad,rotacion').eq('documento', doc).maybeSingle();
  if(error || !data){ toast(error ? error.message : 'No se encontró al estudiante', true); return; }
  let mods = [], progs = [];
  egRotMap = {}; egRot0 = Number(data.rotacion) || 1;
  try{ const r = await sb.from('modalidades').select('nombre,rotaciones').order('nombre'); mods = (r.data || []).map(x=>x.nombre); (r.data || []).forEach(x=>{ egRotMap[x.nombre] = Number(x.rotaciones) || 1; }); }catch(_){}
  try{ const r = await sb.from('programas').select('nombre').order('nombre'); progs = (r.data || []).map(x=>x.nombre); }catch(_){}
  let jors = [];
  try{ const r = await sb.rpc('jornadas_activas'); if(!r.error && Array.isArray(r.data)) jors = r.data.slice(); }catch(_){}
  if(data.jornada_solicitada && !jors.some(j=>String(j).toLowerCase() === String(data.jornada_solicitada).toLowerCase())) jors.unshift(data.jornada_solicitada);
  if(data.programa && !progs.some(p=>String(p).trim().toLowerCase() === String(data.programa).trim().toLowerCase())) progs.unshift(data.programa);
  if(data.modalidad && !mods.includes(data.modalidad)) mods.unshift(data.modalidad);
  // Datos generales configurables (Configurar la práctica): nombres, orden, ocultos y campos propios
  let cfg = (typeof DG_BASE !== 'undefined' ? DG_BASE : []).slice();
  try{ const r = await sb.rpc('admin_dg_campos_form'); if(!r.error && Array.isArray(r.data) && r.data.length) cfg = r.data; }catch(_){}
  let extras = {};
  try{ const r = await sb.rpc('admin_dg_valores', { p_documento: doc }); if(!r.error && r.data) extras = r.data; }catch(_){}
  egCfg = cfg.filter(c=>c.activo !== false);
  if(typeof DG_VAL !== 'undefined'){ DG_VAL = extras; DG_DOC = doc; }
  const prev = document.getElementById('egModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'egModal'; m.className = 'cor-modal';
  const campo = ([k, et])=> k === 'jornada_solicitada' && jors.length
    ? `<div class="field"><label>${et}</label><select id="eg-${k}"><option value="">Sin jornada</option>${jors.map(j=>`<option value="${esc(j)}"${String(j).toLowerCase() === String(data[k] || '').toLowerCase() ? ' selected' : ''}>${esc(j)}</option>`).join('')}</select></div>`
    : k === 'programa'
    ? `<div class="field"><label>${et}</label><select id="eg-${k}"><option value="">Sin programa</option>${progs.map(p=>`<option value="${esc(p)}"${String(p).toLowerCase() === String(data[k] || '').trim().toLowerCase() ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></div>`
    : `<div class="field"><label>${et}</label><input id="eg-${k}" maxlength="${k === 'correo' ? 120 : 80}" value="${esc(data[k] || '')}"></div>`;
  m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;">
    <h3 style="margin:0 0 4px;">Modificar estudiante</h3>
    <p class="helptext" style="margin:0 0 10px;">Documento <b>${esc(doc)}</b> · <a href="#" onclick="egCorregirDoc('${esc(doc)}');return false;" style="font-size:13px;">✏️ Corregir documento</a>. La planilla y las notas no se tocan.</p>
    <div class="field-row">${campo(['apellidos','Apellidos *'])}${campo(['nombres','Nombres *'])}${egCfg.map(c=>egCampoCfg(c, campo, mods, data)).join('')}
      <div class="field"><label>N.º de rotación</label><select id="eg-rotacion"></select><div class="aud-ref" id="eg-rot-nota"></div></div></div>
    <div id="egMsg" style="margin-top:8px;font-size:13px;"></div>
    <div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="ghost" onclick="document.getElementById('egModal').remove()">Cancelar</button>
      <button class="primary" id="egGuardar" onclick="egGuardar('${esc(doc)}')">Guardar cambios</button></div></div>`;
  document.body.appendChild(m);
  egRotOpc();
}
/* Corregir el documento de identidad (cuando se digitó mal). Todo lo del estudiante pasa al documento nuevo; su contraseña no cambia. */
function egCorregirDoc(doc){
  egDocListo = null;
  const prev = document.getElementById('egDocModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'egDocModal'; m.className = 'cor-modal';
  m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:520px;">
    <h3 style="margin:0 0 4px;">Corregir documento de identidad</h3>
    <p class="helptext" style="margin:0 0 8px;"><b>${esc(egNombre(doc) || '')}</b> · documento actual <b>${esc(doc)}</b></p>
    <div class="note-box" style="margin:0 0 8px;">Todo lo del estudiante (planilla, solicitudes, documentos, empresa, visitas, actas, notas) pasa al documento nuevo. Entra con el <b>documento nuevo y la misma contraseña</b>; si tiene la sesión abierta, se cierra.</div>
    <div class="field"><label for="egDocNuevo">Documento correcto *</label><input id="egDocNuevo" oninput="egDocListo=null" maxlength="20" inputmode="numeric" autocomplete="off" placeholder="Solo números (o letras si es otro tipo de documento)"></div>
    <div class="field"><label for="egDocNuevo2">Escríbelo otra vez *</label><input id="egDocNuevo2" maxlength="20" autocomplete="off"></div>
    <div class="field"><label for="egDocMotivo">Motivo *</label><input id="egDocMotivo" maxlength="200" placeholder="Ejemplo: el estudiante digitó mal su documento al registrarse"></div>
    <div id="egDocMsg" style="margin-top:6px;font-size:13px;"></div>
    <div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" onclick="document.getElementById('egDocModal').remove()">Cancelar</button>
      <button class="primary" id="egDocOk" onclick="egCorregirDocOk('${esc(doc)}')">Corregir documento</button></div></div>`;
  document.body.appendChild(m); document.getElementById('egDocNuevo').focus();
}
let egDocListo = null;   // documento nuevo ya revisado (vista previa mostrada)
async function egCorregirDocOk(doc){
  const v = id => document.getElementById(id).value.trim(), msg = document.getElementById('egDocMsg'), nuevo = v('egDocNuevo');
  const err = t => { msg.innerHTML = '<span style="color:var(--danger)">' + esc(t) + '</span>'; };
  if(!nuevo) return err('Escribe el documento correcto.');
  if(!/^[0-9A-Za-z]{3,20}$/.test(nuevo)) return err('Solo letras y números (3 a 20), sin espacios ni puntos.');
  if(nuevo === doc) return err('El documento nuevo es igual al actual.');
  if(nuevo !== v('egDocNuevo2')) return err('Los dos documentos no coinciden.');
  if(v('egDocMotivo').length < 5) return err('Escribe el motivo de la corrección.');
  const b = document.getElementById('egDocOk');
  // Paso 1: ver qué pasaría con el documento correcto (¿ya tiene una cuenta nueva? ¿solicitud de acceso pendiente?)
  if(egDocListo !== nuevo){
    b.disabled = true;
    const r = await sb.rpc('admin_estudiante_corregir_documento_previa', { p_documento: doc, p_nuevo: nuevo });
    b.disabled = false;
    if(r.error) return err(r.error.message + (/does not exist|Could not find/i.test(r.error.message) ? ' (¿ejecutaste corregir-documento-union-etapa154.sql?)' : ''));
    const p = r.data || {};
    if(p.existe_nuevo && !p.reemplazable){
      msg.innerHTML = '<div class="note-box" style="border-color:var(--danger);">El documento <b>' + esc(nuevo) + '</b> ya pertenece a <b>' + esc(p.nuevo_nombre || '') + '</b> y esa cuenta <b>tiene información registrada</b> (' + esc((p.nuevo_datos || []).map(x=>x.tabla + ': ' + x.filas).join(', ')) + '). Para no perder datos, no se reemplaza: hay que unir esa información con cuidado antes.</div>';
      return;
    }
    egDocListo = nuevo;
    let h = '';
    if(p.existe_nuevo) h += '<div class="note-box">El documento <b>' + esc(nuevo) + '</b> ya tiene una cuenta nueva (<b>' + esc(p.nuevo_nombre || '') + '</b>), creada al aprobar su nueva inscripción, y <b>está vacía</b>. Se reemplaza por la cuenta anterior, que <b>conserva toda su información</b>.' +
      (p.tiene_clave ? '<label style="display:block;margin-top:8px;"><input type="checkbox" id="egDocClave" checked> Conservar la contraseña de la cuenta nueva (la que ya le entregaron al aprobar)</label><span class="aud-ref">Si la desmarcas, queda la contraseña de la cuenta anterior.</span>' : '') + '</div>';
    if(p.acceso_pendiente) h += '<div class="note-box">Hay una <b>solicitud de acceso pendiente</b> con el documento ' + esc(nuevo) + ': se marcará como rechazada por duplicada (queda en el historial).</div>';
    if(h){ msg.innerHTML = h + '<p class="helptext" style="margin:6px 0 0;">Revisa y vuelve a pulsar el botón para confirmar.</p>'; b.textContent = 'Confirmar y corregir'; return; }
  }
  if(!confirm('¿Cambiar el documento ' + doc + ' por ' + nuevo + '?\n\nEl estudiante deberá entrar con el documento nuevo.')) return;
  const ck = document.getElementById('egDocClave');
  b.disabled = true;
  const { error } = await sb.rpc('admin_estudiante_corregir_documento', { p_documento: doc, p_nuevo: nuevo, p_motivo: v('egDocMotivo'), p_clave_nueva: ck ? ck.checked : true });
  b.disabled = false;
  if(error) return err(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste corregir-documento-union-etapa154.sql?)' : ''));
  egDocListo = null; document.getElementById('egDocModal').remove(); const g = document.getElementById('egModal'); if(g) g.remove();
  toast('Documento corregido: ' + nuevo); if(typeof dgInvalidar === 'function') dgInvalidar(); renderAdminList();
}
// Rotación: las opciones dependen de las rotaciones de la modalidad elegida (el servidor lo vuelve a validar)
let egRotMap = {}, egRot0 = 1;
function egRotOpc(){
  const s = document.getElementById('eg-rotacion'), mod = document.getElementById('eg-modalidad'), nota = document.getElementById('eg-rot-nota'); if(!s || !mod) return;
  const max = mod.value ? (egRotMap[mod.value] || 1) : 1;
  const sel = Math.min(Math.max(Number(s.value) || egRot0, 1), max);
  s.innerHTML = Array.from({ length: max }, (_, i)=>`<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${max > 1 ? 'Rotación ' + (i + 1) + ' de ' + max : '1 (sin rotaciones)'}</option>`).join('');
  s.disabled = max <= 1;
  if(nota) nota.textContent = max > 1 ? 'Solo cambia el número: no mueve notas ni cupos.' : (mod.value ? 'Esta modalidad no tiene rotaciones.' : 'Elige una modalidad.');
}
async function egGuardar(doc){
  const v = id => document.getElementById('eg-' + id).value.trim();
  const has = id => !!document.getElementById('eg-' + id);
  const datos = {}; ['apellidos','nombres', ...Object.values(EG_COL)].forEach(k=>{ if(has(k)) datos[k] = v(k); }); if(has('modalidad')) datos.modalidad = v('modalidad');
  const extras = {}, faltan = [];
  egCfg.filter(c=>!c.base).forEach(c=>{ const el = document.getElementById('egx-x-' + c.clave); if(!el) return; const t = el.value.trim(); extras[c.clave] = t; if(c.obligatorio && !t) faltan.push(c.etiqueta); });
  const msg = document.getElementById('egMsg');
  if(!datos.apellidos || !datos.nombres){ msg.innerHTML = '<span style="color:var(--danger)">Escribe los apellidos y los nombres.</span>'; return; }
  if(faltan.length){ msg.innerHTML = '<span style="color:var(--danger)">Falta completar: ' + esc(faltan.join(', ')) + '</span>'; return; }
  const btn = document.getElementById('egGuardar'); btn.disabled = true;
  const { error } = await sb.rpc('admin_estudiante_editar', { p_documento: doc, p_datos: datos });
  if(!error && Object.keys(extras).length){ const r3 = await sb.rpc('admin_dg_valores_guardar', { p_documento: doc, p_valores: extras }); if(r3.error){ btn.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">Los datos básicos se guardaron, pero los adicionales no: ' + esc(r3.error.message) + '</span>'; renderAdminList(); return; } }
  btn.disabled = false;
  if(error){ msg.innerHTML = '<span style="color:var(--danger)">' + esc(error.message) + '</span>'; return; }
  // Rotación (solo si cambió y la modalidad tiene rotaciones)
  const rs = document.getElementById('eg-rotacion'), rot = rs ? parseInt(rs.value, 10) : NaN;
  if(rs && !rs.disabled && rot && rot !== egRot0){
    const r2 = await sb.rpc('admin_rotacion_guardar', { p_documento: doc, p_n: rot });
    if(r2.error){ msg.innerHTML = '<span style="color:var(--danger)">Los datos se guardaron, pero la rotación no: ' + esc(r2.error.message) + (/does not exist|Could not find/i.test(r2.error.message) ? ' (¿ejecutaste rotacion-estudiante-etapa90.sql?)' : '') + '</span>'; renderAdminList(); return; }
  }
  document.getElementById('egModal').remove(); if(typeof dgInvalidar === 'function') dgInvalidar(); toast('Datos actualizados'); renderAdminList();
}

(function(){
  if(typeof renderAdminListTable !== 'function') return;
  const _r = renderAdminListTable;
  renderAdminListTable = function(){
    const r = _r.apply(this, arguments);
    try{ egDecorar(); }catch(e){ console.error(e); }
    return r;
  };
})();
