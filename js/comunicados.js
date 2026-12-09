/* ===== COMUNICADOS Y CIRCULARES (personal → estudiantes) =====
   Requiere comunicados-circulares-etapa123.sql. Va en js/ y se carga en administrador.html después de seguimiento-estudiantes.js.
   · Enviar mensaje: a todos o a un grupo; le llega a la campana 🔔 del perfil y, si se elige, al correo.
   · Circulares: PDF (máx. 5 MB) que los estudiantes ven en su perfil; se puede avisar al publicar.
   La base de datos valida los permisos y el PDF aunque alguien llame las funciones a mano. */
let cmuTab = 'mensaje', cmuOpc = null, cmuAud = {}, cmuCirc = [], cmuHist = [];
const cmuE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cmuPuede = m=>typeof puede !== 'function' || puede(m);
function cmuFecha(d){ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }

async function abrirComunicados(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-comunicados'); if(!el) return;
  showScreen('screen-admin-comunicados');
  if(cmuTab === 'mensaje' && !cmuPuede('com_mensajes')) cmuTab = 'circulares';
  if(cmuTab === 'circulares' && !cmuPuede('com_circulares')) cmuTab = 'mensaje';
  cmuAud = {};
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--muted)">Cargando…</p>';
  const o = await sb.rpc('admin_com_opciones');
  if(o.error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">' + cmuE(o.error.message) + ' (¿ejecutaste comunicados-circulares-etapa123.sql?)</p>'; return; }
  cmuOpc = o.data || {};
  await cmuCargarTab();
}
async function cmuCargarTab(){
  if(cmuTab === 'circulares'){ const r = await sb.rpc('admin_circ_lista'); cmuCirc = r.data || []; if(r.error) toast(r.error.message, true); }
  if(cmuTab === 'historial'){ const r = await sb.rpc('admin_com_historial'); cmuHist = r.data || []; if(r.error) toast(r.error.message, true); }
  cmuDibujar();
}
function cmuTabs(){
  const t = [['mensaje', '✉ Enviar mensaje', 'com_mensajes'], ['circulares', '📄 Circulares', 'com_circulares'], ['historial', '🕘 Mensajes enviados', 'com_mensajes']].filter(x=>cmuPuede(x[2]));
  return '<div class="actions-row" style="justify-content:flex-start;margin:8px 0;">' + t.map(x=>'<button class="' + (cmuTab === x[0] ? 'primary' : 'ghost') + '" onclick="cmuTab=\'' + x[0] + '\';cmuAud={};cmuCargarTab()">' + x[1] + '</button>').join('') + '</div>';
}
function cmuAudHtml(){
  const sel = (k, et, lista)=>'<div class="field" style="min-width:210px;"><label>' + et + '</label><select multiple size="4" id="cmuA_' + k + '" onchange="cmuAudLeer()">' +
    (lista || []).map(v=>'<option value="' + cmuE(v) + '"' + ((cmuAud[k] || []).includes(v) ? ' selected' : '') + '>' + cmuE(v) + '</option>').join('') + '</select></div>';
  return '<div class="note-box" style="margin:8px 0;"><b>¿A quién?</b> Si no eliges nada en una lista, se incluyen todos. Para elegir varios, mantén pulsada la tecla Cmd (Ctrl en Windows).' +
    '<div class="field-row" style="flex-wrap:wrap;">' + sel('programas', 'Programa', cmuOpc.programas) + sel('modalidades', 'Modalidad', cmuOpc.modalidades) + sel('periodos', 'Periodo académico', cmuOpc.periodos) + sel('sedes', 'Sede', cmuOpc.sedes) + '</div>' +
    '<div class="field"><label>O pega una lista de documentos (opcional, uno por línea o separados por coma)</label><textarea id="cmuA_docs" rows="2" onchange="cmuAudLeer()">' + cmuE((cmuAud.documentos || []).join('\n')) + '</textarea></div>' +
    '<p id="cmuCuenta" class="helptext" style="margin:4px 0 0;"></p></div>';
}
function cmuAudLeer(){
  const a = {};
  ['programas', 'modalidades', 'periodos', 'sedes'].forEach(k=>{ const e = document.getElementById('cmuA_' + k); const v = e ? [...e.selectedOptions].map(o=>o.value) : []; if(v.length) a[k] = v; });
  const d = document.getElementById('cmuA_docs'); const docs = d ? d.value.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean) : []; if(docs.length) a.documentos = docs;
  cmuAud = a; cmuContar();
}
let cmuT;
function cmuContar(){
  clearTimeout(cmuT); cmuT = setTimeout(async ()=>{
    const e = document.getElementById('cmuCuenta'); if(!e) return;
    const { data, error } = await sb.rpc('admin_com_contar', { p_aud: cmuAud });
    e.innerHTML = error ? '<span style="color:var(--danger)">' + cmuE(error.message) + '</span>' : '👥 <b>' + data.total + '</b> estudiante(s) recibirán el mensaje · ' + data.con_correo + ' con correo registrado.';
  }, 250);
}
function cmuAudTexto(a){
  const p = []; const m = { programas: 'Programa', modalidades: 'Modalidad', periodos: 'Periodo', sedes: 'Sede' };
  Object.keys(m).forEach(k=>{ if(a && a[k] && a[k].length) p.push(m[k] + ': ' + a[k].join(', ')); });
  if(a && a.documentos && a.documentos.length) p.push(a.documentos.length + ' documento(s) indicados');
  return p.length ? p.join(' · ') : 'Todos los estudiantes';
}
function cmuDibujar(){
  const el = document.getElementById('screen-admin-comunicados'); if(!el) return;
  let h = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">📢 Comunicados y circulares</h2>' + cmuTabs();
  if(cmuTab === 'mensaje'){
    h += '<div class="card"><div class="field"><label>Título *</label><input id="cmuTit" maxlength="160" placeholder="Ej. Entrega de notas de segunda rotación"></div>' +
      '<div class="field"><label>Mensaje *</label><textarea id="cmuMsg" rows="6" maxlength="3000" placeholder="Escribe el mensaje para los estudiantes…"></textarea></div>' + cmuAudHtml() +
      '<div class="field"><label>¿Por dónde se envía?</label><label style="display:flex;gap:8px;"><input type="checkbox" id="cmuPerfil" checked> En el perfil del estudiante (campana 🔔)</label>' +
      '<label style="display:flex;gap:8px;"><input type="checkbox" id="cmuCorreo" checked> Por correo electrónico</label></div>' +
      '<div id="cmuMsgE" style="font-size:13px;margin:6px 0;"></div><div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="cmuEnviar" onclick="cmuEnviarMensaje()">📨 Enviar mensaje</button></div></div>';
  }else if(cmuTab === 'circulares'){
    h += '<div class="card"><h3 style="margin:0 0 6px;">Publicar una circular</h3><div class="field-row"><div class="field" style="max-width:160px;"><label>Número</label><input id="cmuNum" maxlength="40" placeholder="Ej. 012-2026"></div>' +
      '<div class="field"><label>Título *</label><input id="cmuCTit" maxlength="160"></div><div class="field" style="max-width:180px;"><label>Fecha</label><input id="cmuCFec" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></div></div>' +
      '<div class="field"><label>Descripción breve</label><textarea id="cmuCDes" rows="2" maxlength="1000"></textarea></div>' +
      '<div class="field"><label>Archivo PDF * (máximo 5 MB)</label><input type="file" id="cmuCPdf" accept="application/pdf,.pdf"></div>' + cmuAudHtml() +
      '<label style="display:flex;gap:8px;margin:4px 0;"><input type="checkbox" id="cmuCAv" checked> Avisar a los estudiantes en su perfil (campana 🔔)</label>' +
      '<label style="display:flex;gap:8px;margin:4px 0;"><input type="checkbox" id="cmuCCo" checked> Avisar también por correo electrónico</label>' +
      '<div id="cmuMsgE" style="font-size:13px;margin:6px 0;"></div><div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="cmuPub" onclick="cmuPublicar()">⬆ Publicar circular</button></div></div>' +
      '<h3 style="margin:14px 0 6px;">Circulares publicadas</h3>' + (cmuCirc.length ? '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>N.º</th><th>Circular</th><th>Fecha</th><th>Dirigida a</th><th>Leída por</th><th>Estado</th><th></th></tr></thead><tbody>' +
      cmuCirc.map(c=>'<tr><td>' + cmuE(c.numero || '—') + '</td><td><b>' + cmuE(c.titulo) + '</b><br><span class="aud-ref">' + cmuE(c.descripcion || '') + '</span></td><td class="aud-nw">' + cmuFecha(c.fecha) + '</td><td>' + cmuE(cmuAudTexto(c.audiencia)) + '<br><span class="aud-ref">' + c.destinatarios + ' estudiante(s)</span></td>' +
        '<td class="cp-c"><b>' + c.lecturas + '</b> de ' + c.destinatarios + '</td><td>' + (c.vigente ? '<span class="cor-est cor-enviado">Visible</span>' : '<span class="cor-est cor-pendiente">Retirada</span>') + '</td>' +
        '<td><button class="ghost cp-del" onclick="cmuReporte(\'circular\',\'' + cmuE(c.id) + '\')">📊 Quién la leyó</button> <button class="ghost cp-del" onclick="cmuVerCirc(\'' + cmuE(c.id) + '\',\'' + cmuE(c.titulo).replace(/'/g, '') + '\')">👁 Ver</button> <button class="ghost cp-del" onclick="cmuVigente(\'' + cmuE(c.id) + '\',' + (!c.vigente) + ')">' + (c.vigente ? 'Retirar' : 'Publicar de nuevo') + '</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="helptext">Aún no hay circulares publicadas.</p>');
  }else{
    h += cmuHist.length ? '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Fecha</th><th>Mensaje</th><th>Dirigido a</th><th>Canales</th><th>Enviado por</th><th>Lectura</th></tr></thead><tbody>' +
      cmuHist.map(m=>'<tr><td class="aud-nw">' + new Date(m.creado).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) + '</td><td><b>' + cmuE(m.titulo) + '</b>' + (m.de_circular ? ' <span class="aud-ref">(aviso de circular)</span>' : '') + '<br><span class="aud-ref">' + cmuE(String(m.mensaje).slice(0, 220)) + '</span></td>' +
        '<td>' + cmuE(cmuAudTexto(m.audiencia)) + '<br><span class="aud-ref">' + m.total + ' estudiante(s)</span></td><td>' + (m.por_perfil ? '🔔 Perfil ' : '') + (m.por_correo ? '✉ Correo (' + m.con_correo + ')' : '') + '</td><td>' + cmuE(m.creado_por || '—') + '</td><td><button class="ghost cp-del" onclick="cmuReporte(\'mensaje\',\'' + cmuE(m.id) + '\')">📊 Ver quién lo leyó</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="helptext">Aún no se han enviado mensajes.</p>';
  }
  el.innerHTML = h;
  if(cmuTab !== 'historial' && document.getElementById('cmuCuenta')) cmuContar();
}
async function cmuEnviarMensaje(){
  const m = document.getElementById('cmuMsgE'), b = document.getElementById('cmuEnviar'); cmuAudLeer();
  const t = document.getElementById('cmuTit').value.trim(), x = document.getElementById('cmuMsg').value.trim(), pf = document.getElementById('cmuPerfil').checked, co = document.getElementById('cmuCorreo').checked;
  const err = t.length < 3 ? 'Escribe el título.' : x.length < 5 ? 'Escribe el mensaje.' : (!pf && !co) ? 'Elige por dónde se envía.' : '';
  if(err){ m.innerHTML = '<span style="color:var(--danger)">' + err + '</span>'; return; }
  const { data: c } = await sb.rpc('admin_com_contar', { p_aud: cmuAud });
  if(!confirm('Se enviará «' + t + '» a ' + (c ? c.total : '?') + ' estudiante(s)' + (co ? ' (también por correo)' : '') + '.\n\nEsta acción no se puede deshacer. ¿Enviar?')) return;
  b.disabled = true;
  const { data, error } = await sb.rpc('admin_com_enviar', { p_titulo: t, p_mensaje: x, p_aud: cmuAud, p_perfil: pf, p_correo: co });
  if(error){ b.disabled = false; m.innerHTML = '<span style="color:var(--danger)">' + cmuE(error.message) + '</span>'; return; }
  toast('Mensaje enviado a ' + data.total + ' estudiante(s)' + (co && data.sin_correo ? ' · ' + data.sin_correo + ' sin correo registrado' : ''));
  cmuTab = 'historial'; await cmuCargarTab();
}
function cmuArchivo(file){ return new Promise((ok, mal)=>{ const r = new FileReader(); r.onerror = ()=>mal(new Error('No se pudo leer el archivo')); r.onload = ()=>{ const s = String(r.result || ''); ok(s.slice(s.indexOf(',') + 1)); }; r.readAsDataURL(file); }); }
async function cmuPublicar(){
  const m = document.getElementById('cmuMsgE'), b = document.getElementById('cmuPub'); cmuAudLeer();
  const f = document.getElementById('cmuCPdf').files[0], t = document.getElementById('cmuCTit').value.trim();
  const err = t.length < 3 ? 'Escribe el título.' : !f ? 'Elige el archivo PDF.' : !/\.pdf$/i.test(f.name) ? 'El archivo debe ser un PDF.' : f.size > 5 * 1048576 ? 'El PDF pesa más de 5 MB.' : '';
  if(err){ m.innerHTML = '<span style="color:var(--danger)">' + err + '</span>'; return; }
  const av = document.getElementById('cmuCAv').checked, co = document.getElementById('cmuCCo').checked;
  b.disabled = true;
  try{
    const b64 = await cmuArchivo(f);
    const { data, error } = await sb.rpc('admin_circ_publicar', { p_numero: document.getElementById('cmuNum').value.trim(), p_titulo: t, p_descripcion: document.getElementById('cmuCDes').value.trim(),
      p_fecha: document.getElementById('cmuCFec').value || null, p_nombre: f.name, p_base64: b64, p_aud: cmuAud, p_avisar: av, p_correo: av && co });
    if(error) throw new Error(error.message);
    toast('Circular publicada' + (data && data.aviso ? ' y avisada a ' + data.aviso.total + ' estudiante(s)' : '')); cmuAud = {}; await cmuCargarTab();
  }catch(e){ b.disabled = false; m.innerHTML = '<span style="color:var(--danger)">' + cmuE(e.message) + '</span>'; }
}
function cmuVerCirc(id, nombre){ spaVisorPdf(nombre, ()=>sb.rpc('admin_circ_doc', { p_id: id })); }
async function cmuVigente(id, v){
  if(!v && !confirm('La circular dejará de verse en el perfil de los estudiantes. ¿Retirarla?')) return;
  const { error } = await sb.rpc('admin_circ_vigente', { p_id: id, p_vigente: v }); if(error){ toast(error.message, true); return; }
  toast(v ? 'Circular publicada de nuevo' : 'Circular retirada'); cmuCargarTab();
}

/* ---------- Reporte de lectura: quién lo vio y quién no ---------- */
let cmuRep = null, cmuRepFiltro = 'todos';
async function cmuReporte(tipo, id){
  const { data, error } = await sb.rpc('admin_com_lecturas', { p_tipo: tipo, p_id: id });
  if(error){ toast(error.message + ' (¿ejecutaste sedes-lecturas-etapa124.sql?)', true); return; }
  cmuRep = data; cmuRepFiltro = 'todos'; cmuRepDibujar();
}
function cmuRepDibujar(){
  const d = cmuRep, it = d.items || [], le = it.filter(x=>x.leido).length, no = it.length - le;
  const prev = document.getElementById('cmuRepModal'); if(prev) prev.remove();
  const ver = it.filter(x=>cmuRepFiltro === 'todos' || (cmuRepFiltro === 'leyeron' ? x.leido : !x.leido));
  const solo = d.tipo === 'mensaje' && d.canal === 'correo';
  const m = document.createElement('div'); m.id = 'cmuRepModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:860px;max-height:90vh;overflow:auto;"><h3 style="margin:0 0 4px;">📊 ' + cmuE(d.titulo) + '</h3>' +
    (solo ? '<p class="helptext">Este mensaje se envió solo por correo: la plataforma no puede saber si lo abrieron.</p>' : '<p style="margin:4px 0;">✅ <b>' + le + '</b> lo han visto · ⏳ <b>' + no + '</b> aún no · Total <b>' + it.length + '</b>' + (it.length ? ' (' + Math.round(le * 100 / it.length) + '% de lectura)' : '') + '</p>') +
    '<div class="actions-row" style="justify-content:flex-start;margin:6px 0;">' + [['todos', 'Todos'], ['leyeron', 'Lo vieron'], ['faltan', 'No lo han visto']].map(f=>'<button class="' + (cmuRepFiltro === f[0] ? 'primary' : 'ghost') + '" onclick="cmuRepFiltro=\'' + f[0] + '\';cmuRepDibujar()">' + f[1] + '</button>').join('') +
    '<button class="ghost" onclick="cmuRepExcel()">⬇ Excel</button></div>' +
    '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Documento</th><th>Estudiante</th><th>Programa</th><th>Sede</th><th>Estado</th></tr></thead><tbody>' +
    (ver.length ? ver.map(x=>'<tr><td>' + cmuE(x.documento) + '</td><td>' + cmuE(x.nombre) + '</td><td>' + cmuE(x.programa) + '</td><td>' + cmuE(x.sede) + '</td><td>' + (solo ? '—' : x.leido ? '<span class="cor-est cor-enviado">✔ Lo vio' + (x.leido_en ? ' · ' + cmuE(new Date(x.leido_en).toLocaleDateString('es-CO')) : '') + '</span>' : '<span class="cor-est cor-pendiente">No lo ha visto</span>') + '</td></tr>').join('') : '<tr><td colspan="5" style="text-align:center;color:var(--muted)">Nadie en esta lista.</td></tr>') +
    '</tbody></table></div><div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" onclick="document.getElementById(\'cmuRepModal\').remove()">Cerrar</button></div></div>';
  document.body.appendChild(m);
}
function cmuRepExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel', true); return; }
  const it = (cmuRep.items || []).filter(x=>cmuRepFiltro === 'todos' || (cmuRepFiltro === 'leyeron' ? x.leido : !x.leido));
  const f = [['Documento', 'Estudiante', 'Programa', 'Sede', 'Modalidad', 'Correo', 'Estado', 'Fecha de lectura']].concat(it.map(x=>[x.documento, x.nombre, x.programa, x.sede, x.modalidad, x.correo, x.leido ? 'Lo vio' : 'No lo ha visto', x.leido_en ? new Date(x.leido_en).toLocaleDateString('es-CO') : '']));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(f), 'Lectura');
  XLSX.writeFile(wb, 'lectura-' + String(cmuRep.titulo).replace(/[^A-Za-z0-9áéíóúñÁÉÍÓÚÑ]+/g, '-').slice(0, 40) + '.xlsx');
}
