/* ===== COMUNICADOS Y CIRCULARES (personal → empresas) =====
   Requiere comunicados-empresas-etapa173.sql. Va en js/ y se carga en administrador.html después de comunicados.js.
   · Enviar mensaje: a todas las empresas o a un grupo (contrato de aprendizaje / prácticas / lista de correos); campana 🔔 y, si se elige, correo.
   · Circulares: PDF (máx. 5 MB) que las empresas leen desde su sesión; se ve cuántas la abrieron.
   La base de datos valida permisos, destinatarios y el PDF aunque alguien llame las funciones a mano. Prefijo ceu* para no chocar con otros archivos. */
let ceuTab = 'mensaje', ceuAud = {}, ceuCirc = [], ceuHist = [], ceuT, ceuEmp = null, ceuSel = new Set(), ceuMan = [], ceuFiltroT = '';
const ceuE = s=>String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ceuPuede = ()=>typeof puede !== 'function' || puede('com_empresas');
const ceuFecha = d=>{ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
const ceuVolver = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button>';

async function abrirComunicadosEmpresas(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-comunicados-emp'); if(!el) return;
  showScreen('screen-admin-comunicados-emp'); ceuAud = {}; ceuSel = new Set(); ceuMan = []; ceuEmp = null;
  el.innerHTML = ceuVolver + '<p style="color:var(--muted)">Cargando…</p>';
  await ceuCargarTab();
}
async function ceuCargarTab(){
  let err = '';
  if(ceuTab === 'circulares'){ const r = await sb.rpc('admin_ce_circ_lista'); ceuCirc = r.data || []; if(r.error) err = r.error.message; }
  if(ceuTab !== 'historial' && ceuEmp === null){ const r = await sb.rpc('admin_ce_empresas'); if(r.error){ err = r.error.message; } else ceuEmp = r.data || []; }
  if(ceuTab === 'historial'){ const r = await sb.rpc('admin_ce_historial'); ceuHist = r.data || []; if(r.error) err = r.error.message; }
  if(err){ const el = document.getElementById('screen-admin-comunicados-emp'); el.innerHTML = ceuVolver + '<p style="color:var(--danger)">' + ceuE(err) + (/does not exist|Could not find/i.test(err) ? ' (¿ejecutaste comunicados-empresas-etapa173.sql y comunicados-empresas-lista-etapa174.sql?)' : '') + '</p>'; return; }
  ceuDibujar();
}
function ceuAudHtml(){
  const t = ceuAud.tipos || [], lista = ceuEmp || [];
  const filas = lista.map(x=>'<label class="ceu-fila" data-t="' + ceuE(x.tipo) + '" data-b="' + ceuE((x.nombre + ' ' + x.email).toLowerCase()) + '" style="display:flex;gap:8px;align-items:flex-start;padding:4px 6px;border-bottom:1px solid #eee;cursor:pointer;">' +
    '<input type="checkbox" data-e="' + ceuE(String(x.email).toLowerCase()) + '" onchange="ceuMarcar(this)" ' + (ceuSel.has(String(x.email).toLowerCase()) ? 'checked' : '') + '>' +
    '<span style="min-width:0;overflow-wrap:anywhere;"><b>' + ceuE(x.nombre) + '</b> <span class="aud-ref">' + ceuE(x.email) + ' · ' + (x.tipo === 'contrato' ? 'Contrato de aprendizaje' : 'Prácticas') + '</span></span></label>').join('');
  return '<div class="note-box" style="margin:8px 0;"><b>¿A qué empresas?</b> Si no eliges nada, se envía a <b>todas</b>. Puedes marcar un tipo, o elegir empresas una por una en la lista.' +
    '<label style="display:flex;gap:8px;margin:6px 0 0;"><input type="checkbox" id="ceuT_contrato" onchange="ceuAudLeer()" ' + (t.includes('contrato') ? 'checked' : '') + '> Todas las de <b>contrato de aprendizaje</b> (aprobadas)</label>' +
    '<label style="display:flex;gap:8px;margin:2px 0;"><input type="checkbox" id="ceuT_practicas" onchange="ceuAudLeer()" ' + (t.includes('practicas') ? 'checked' : '') + '> Todas las de <b>prácticas</b></label>' +
    '<div class="field" style="margin-top:8px;"><label>Elegir empresas (una o varias)</label><input id="ceuBuscar" type="search" placeholder="🔎 Buscar por nombre o correo…" oninput="ceuFiltrar()" autocomplete="off">' +
    '<div class="actions-row" style="justify-content:flex-start;margin:6px 0;gap:6px;flex-wrap:wrap;"><select id="ceuFTipo" onchange="ceuFiltrar()"><option value="">Todos los tipos</option><option value="contrato">Contrato de aprendizaje</option><option value="practicas">Prácticas</option></select>' +
    '<button type="button" class="ghost" onclick="ceuSelVisibles(true)">☑ Marcar las que se ven</button><button type="button" class="ghost" onclick="ceuSelVisibles(false)">☐ Quitar las que se ven</button><button type="button" class="ghost" onclick="ceuSelLimpiar()">✖ Quitar toda la selección</button></div>' +
    '<div id="ceuLista" style="max-height:260px;overflow:auto;border:1px solid var(--line,#ddd);border-radius:8px;background:#fff;">' + (filas || '<p class="helptext" style="padding:8px;">No hay empresas para mostrar.</p>') + '</div>' +
    '<p id="ceuSelN" class="helptext" style="margin:4px 0 0;"></p></div>' +
    '<div class="field"><label>O pega una lista de correos de empresas (opcional, uno por línea o separados por coma)</label><textarea id="ceuA_correos" rows="2" onchange="ceuAudLeer()">' + ceuE(ceuMan.join('\n')) + '</textarea></div>' +
    '<p id="ceuCuenta" class="helptext" style="margin:4px 0 0;"></p></div>';
}
function ceuMarcar(cb){ const e = cb.getAttribute('data-e'); if(cb.checked) ceuSel.add(e); else ceuSel.delete(e); ceuAudLeer(); }
function ceuFiltrar(){
  const q = (document.getElementById('ceuBuscar').value || '').toLowerCase().trim(), t = document.getElementById('ceuFTipo').value;
  document.querySelectorAll('#ceuLista .ceu-fila').forEach(f=>{ f.style.display = ((!q || f.getAttribute('data-b').includes(q)) && (!t || f.getAttribute('data-t') === t)) ? 'flex' : 'none'; });
}
function ceuSelVisibles(v){
  document.querySelectorAll('#ceuLista .ceu-fila').forEach(f=>{ if(f.style.display === 'none') return; const cb = f.querySelector('input'); cb.checked = v; const e = cb.getAttribute('data-e'); if(v) ceuSel.add(e); else ceuSel.delete(e); });
  ceuAudLeer();
}
function ceuSelLimpiar(){ ceuSel = new Set(); document.querySelectorAll('#ceuLista input').forEach(cb=>cb.checked = false); ceuAudLeer(); }
function ceuAudLeer(){
  const a = {}, tipos = ['contrato', 'practicas'].filter(k=>{ const e = document.getElementById('ceuT_' + k); return e && e.checked; });
  const d = document.getElementById('ceuA_correos'); ceuMan = d ? d.value.split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean) : [];
  const correos = Array.from(new Set(ceuMan.concat(Array.from(ceuSel))));
  if(correos.length) a.correos = correos; else if(tipos.length) a.tipos = tipos;      // con empresas elegidas se envía solo a ellas
  ceuAud = a;
  const n = document.getElementById('ceuSelN'); if(n) n.textContent = ceuSel.size ? '✔ ' + ceuSel.size + ' empresa(s) elegida(s) de la lista' + (tipos.length ? ' (los tipos marcados arriba se ignoran: se envía solo a las elegidas)' : '') + '.' : '';
  ceuContar();
}
function ceuContar(){
  clearTimeout(ceuT); ceuT = setTimeout(async ()=>{
    const e = document.getElementById('ceuCuenta'); if(!e) return;
    const { data, error } = await sb.rpc('admin_ce_contar', { p_aud: ceuAud });
    e.innerHTML = error ? '<span style="color:var(--danger)">' + ceuE(error.message) + '</span>' : '🏢 <b>' + data.total + '</b> empresa(s) lo recibirán · ' + data.contrato + ' de contrato de aprendizaje · ' + data.practicas + ' de prácticas.';
  }, 250);
}
function ceuAudTexto(a){
  const p = []; const n = { contrato: 'Contrato de aprendizaje', practicas: 'Prácticas' };
  if(a && a.tipos && a.tipos.length) p.push(a.tipos.map(k=>n[k] || k).join(' y '));
  if(a && a.correos && a.correos.length) p.push(a.correos.length + ' empresa(s) elegidas');
  return p.length ? p.join(' · ') : 'Todas las empresas';
}
function ceuDibujar(){
  const el = document.getElementById('screen-admin-comunicados-emp'); if(!el) return;
  const tabs = [['mensaje', '✉ Enviar mensaje'], ['circulares', '📄 Circulares'], ['historial', '🕘 Mensajes enviados']];
  let h = ceuVolver + '<h2 style="margin:6px 0;">🏢 Comunicados y circulares a empresas</h2><div class="actions-row" style="justify-content:flex-start;margin:8px 0;">' +
    tabs.map(x=>'<button class="' + (ceuTab === x[0] ? 'primary' : 'ghost') + '" onclick="ceuTab=\'' + x[0] + '\';ceuAud={};ceuSel=new Set();ceuMan=[];ceuCargarTab()">' + x[1] + '</button>').join('') + '</div>';
  if(ceuTab === 'mensaje'){
    h += '<div class="card"><div class="field"><label>Título *</label><input id="ceuTit" maxlength="160" placeholder="Ej. Fechas de entrega de calificaciones"></div>' +
      '<div class="field"><label>Mensaje *</label><textarea id="ceuMsg" rows="6" maxlength="3000" placeholder="Escribe el mensaje para las empresas…"></textarea></div>' + ceuAudHtml() +
      '<div class="field"><label>¿Por dónde se envía?</label><label style="display:flex;gap:8px;"><input type="checkbox" id="ceuPerfil" checked> En su sesión de la plataforma (campana 🔔)</label>' +
      '<label style="display:flex;gap:8px;"><input type="checkbox" id="ceuCorreo" checked> Por correo electrónico</label></div>' +
      '<div id="ceuMsgE" style="font-size:13px;margin:6px 0;"></div><div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="ceuEnviar" onclick="ceuEnviarMensaje()">📨 Enviar mensaje</button></div></div>';
  }else if(ceuTab === 'circulares'){
    h += '<div class="card"><h3 style="margin:0 0 6px;">Publicar una circular</h3><div class="field-row"><div class="field" style="max-width:160px;"><label>Número</label><input id="ceuNum" maxlength="40" placeholder="Ej. 012-2026"></div>' +
      '<div class="field"><label>Título *</label><input id="ceuCTit" maxlength="160"></div><div class="field" style="max-width:180px;"><label>Fecha</label><input id="ceuCFec" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></div></div>' +
      '<div class="field"><label>Descripción breve</label><textarea id="ceuCDes" rows="2" maxlength="1000"></textarea></div>' +
      '<div class="field"><label>Archivo PDF * (máximo 5 MB)</label><input type="file" id="ceuCPdf" accept="application/pdf,.pdf"></div>' + ceuAudHtml() +
      '<label style="display:flex;gap:8px;margin:4px 0;"><input type="checkbox" id="ceuCAv" checked> Avisar a las empresas en su campana 🔔</label>' +
      '<label style="display:flex;gap:8px;margin:4px 0;"><input type="checkbox" id="ceuCCo" checked> Avisar también por correo electrónico</label>' +
      '<div id="ceuMsgE" style="font-size:13px;margin:6px 0;"></div><div class="actions-row" style="justify-content:flex-end;"><button class="primary" id="ceuPub" onclick="ceuPublicar()">⬆ Publicar circular</button></div></div>' +
      '<h3 style="margin:14px 0 6px;">Circulares publicadas</h3>' + (ceuCirc.length ? '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>N.º</th><th>Circular</th><th>Fecha</th><th>Dirigida a</th><th>Leída por</th><th>Estado</th><th></th></tr></thead><tbody>' +
      ceuCirc.map(c=>'<tr><td>' + ceuE(c.numero || '—') + '</td><td><b>' + ceuE(c.titulo) + '</b><br><span class="aud-ref">' + ceuE(c.descripcion || '') + '</span></td><td class="aud-nw">' + ceuFecha(c.fecha) + '</td><td>' + ceuE(ceuAudTexto(c.audiencia)) + '<br><span class="aud-ref">' + c.destinatarios + ' empresa(s)</span></td>' +
        '<td class="cp-c"><b>' + c.lecturas + '</b> de ' + c.destinatarios + '</td><td>' + (c.vigente ? '<span class="cor-est cor-enviado">Visible</span>' : '<span class="cor-est cor-pendiente">Retirada</span>') + '</td>' +
        '<td><button class="ghost cp-del" data-id="' + ceuE(c.id) + '" data-t="' + ceuE(c.titulo) + '" onclick="ceuLecturas(this.dataset.id)">📊 Quién la leyó</button> <button class="ghost cp-del" data-id="' + ceuE(c.id) + '" data-t="' + ceuE(c.titulo) + '" onclick="ceuVer(this.dataset.id,this.dataset.t)">👁 Ver</button> ' +
        '<button class="ghost cp-del" data-id="' + ceuE(c.id) + '" data-v="' + (c.vigente ? '0' : '1') + '" onclick="ceuVigente(this.dataset.id,this.dataset.v===\'1\')">' + (c.vigente ? '🚫 Retirar' : '↩ Publicar de nuevo') + '</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="helptext">Aún no hay circulares publicadas.</p>');
  }else{
    h += ceuHist.length ? '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Fecha</th><th>Mensaje</th><th>Dirigido a</th><th>Canales</th><th>Enviado por</th></tr></thead><tbody>' +
      ceuHist.map(m=>'<tr><td class="aud-nw">' + new Date(m.creado).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) + '</td><td><b>' + ceuE(m.titulo) + '</b>' + (m.de_circular ? ' <span class="aud-ref">(aviso de circular)</span>' : '') + '<br><span class="aud-ref">' + ceuE(String(m.mensaje).slice(0, 220)) + '</span></td>' +
        '<td>' + ceuE(ceuAudTexto(m.audiencia)) + '<br><span class="aud-ref">' + m.total + ' empresa(s)</span></td><td>' + (m.por_perfil ? '🔔 Campana ' : '') + (m.por_correo ? '✉ Correo (' + m.con_correo + ')' : '') + '</td><td>' + ceuE(m.creado_por || '—') + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="helptext">Aún no has enviado mensajes a empresas.</p>';
  }
  el.innerHTML = h;
  if(ceuTab !== 'historial' && document.getElementById('ceuCuenta')) ceuAudLeer();
}
async function ceuEnviarMensaje(){
  const m = document.getElementById('ceuMsgE'), b = document.getElementById('ceuEnviar'); ceuAudLeer();
  const t = document.getElementById('ceuTit').value.trim(), x = document.getElementById('ceuMsg').value.trim(), pf = document.getElementById('ceuPerfil').checked, co = document.getElementById('ceuCorreo').checked;
  const err = t.length < 3 ? 'Escribe el título.' : x.length < 5 ? 'Escribe el mensaje.' : (!pf && !co) ? 'Elige por dónde se envía.' : '';
  if(err){ m.innerHTML = '<span style="color:var(--danger)">' + err + '</span>'; return; }
  const { data: c } = await sb.rpc('admin_ce_contar', { p_aud: ceuAud });
  if(!confirm('Se enviará «' + t + '» a ' + (c ? c.total : '?') + ' empresa(s)' + (co ? ' (también por correo)' : '') + '.\n\nEsta acción no se puede deshacer. ¿Enviar?')) return;
  b.disabled = true;
  const { data, error } = await sb.rpc('admin_ce_enviar', { p_titulo: t, p_mensaje: x, p_aud: ceuAud, p_perfil: pf, p_correo: co });
  if(error){ b.disabled = false; m.innerHTML = '<span style="color:var(--danger)">' + ceuE(error.message) + '</span>'; return; }
  toast('Mensaje enviado a ' + data.total + ' empresa(s)');
  ceuTab = 'historial'; await ceuCargarTab();
}
function ceuArchivo(file){ return new Promise((ok, mal)=>{ const r = new FileReader(); r.onerror = ()=>mal(new Error('No se pudo leer el archivo')); r.onload = ()=>{ const s = String(r.result || ''); ok(s.slice(s.indexOf(',') + 1)); }; r.readAsDataURL(file); }); }
async function ceuPublicar(){
  const m = document.getElementById('ceuMsgE'), b = document.getElementById('ceuPub'); ceuAudLeer();
  const f = document.getElementById('ceuCPdf').files[0], t = document.getElementById('ceuCTit').value.trim();
  const err = t.length < 3 ? 'Escribe el título.' : !f ? 'Elige el archivo PDF.' : !/\.pdf$/i.test(f.name) ? 'El archivo debe ser un PDF.' : f.size > 5 * 1048576 ? 'El PDF pesa más de 5 MB.' : '';
  if(err){ m.innerHTML = '<span style="color:var(--danger)">' + err + '</span>'; return; }
  const av = document.getElementById('ceuCAv').checked, co = document.getElementById('ceuCCo').checked;
  b.disabled = true;
  try{
    const b64 = await ceuArchivo(f);
    const { data, error } = await sb.rpc('admin_ce_circ_publicar', { p_numero: document.getElementById('ceuNum').value.trim(), p_titulo: t, p_descripcion: document.getElementById('ceuCDes').value.trim(),
      p_fecha: document.getElementById('ceuCFec').value || null, p_nombre: f.name, p_base64: b64, p_aud: ceuAud, p_avisar: av, p_correo: av && co });
    if(error) throw new Error(error.message);
    toast('Circular publicada' + (data && data.aviso ? ' y avisada a ' + data.aviso.total + ' empresa(s)' : '')); ceuAud = {}; ceuSel = new Set(); ceuMan = []; await ceuCargarTab();
  }catch(e){ b.disabled = false; m.innerHTML = '<span style="color:var(--danger)">' + ceuE(e.message) + '</span>'; }
}
function ceuVer(id, nombre){ spaVisorPdf(nombre, ()=>sb.rpc('admin_ce_circ_doc', { p_id: id })); }
async function ceuVigente(id, v){
  if(!v && !confirm('La circular dejará de verse para las empresas. ¿Retirarla?')) return;
  const { error } = await sb.rpc('admin_ce_circ_vigente', { p_id: id, p_vigente: v }); if(error){ toast(error.message, true); return; }
  toast(v ? 'Circular publicada de nuevo' : 'Circular retirada'); ceuCargarTab();
}
async function ceuLecturas(id){
  const { data, error } = await sb.rpc('admin_ce_circ_lecturas', { p_id: id }); if(error){ toast(error.message, true); return; }
  const it = data.items || [], le = it.filter(x=>x.leido).length;
  const prev = document.getElementById('ceuRepModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'ceuRepModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:760px;max-height:90vh;overflow:auto;"><h3 style="margin:0 0 4px;">📊 ' + ceuE(data.titulo) + '</h3>' +
    '<p style="margin:4px 0;">✅ <b>' + le + '</b> la han leído · ⏳ <b>' + (it.length - le) + '</b> aún no · Total <b>' + it.length + '</b></p>' +
    '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Empresa</th><th>Tipo</th><th>Correo</th><th>Estado</th></tr></thead><tbody>' +
    (it.length ? it.map(x=>'<tr><td>' + ceuE(x.nombre) + '</td><td>' + (x.tipo === 'contrato' ? 'Contrato de aprendizaje' : 'Prácticas') + '</td><td>' + ceuE(x.email) + '</td><td>' + (x.leido ? '<span class="cor-est cor-enviado">✔ Leída' + (x.leido_en ? ' · ' + ceuE(new Date(x.leido_en).toLocaleDateString('es-CO')) : '') + '</span>' : '<span class="cor-est cor-pendiente">Sin leer</span>') + '</td></tr>').join('') : '<tr><td colspan="4">Sin destinatarios.</td></tr>') +
    '</tbody></table></div><div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" onclick="document.getElementById(\'ceuRepModal\').remove()">Cerrar</button></div></div>';
  document.body.appendChild(m);
}
