/* ============================= VISITAS POR ASIGNAR (supervisor general) =============================
   El supervisor general (o quien tenga el permiso «Asignar visitas a supervisores») ve los estudiantes de RAP y RLP ya
   aprobados que todavía no tienen supervisor, y asigna cada visita a un supervisor. Al asignar:
     • el supervisor recibe un correo y ve al estudiante en «Mis visitas asignadas»;
     • la información del estudiante queda BLOQUEADA para los demás supervisores (lo hace la base de datos).
   Requiere visitas-supervisor-general-etapa25.sql. Correos: correos.js + función «enviar-correo» (tipo «solicitud»). */

let vaVista = 'pendientes', vaFilas = [], vaSups = [], vaAgenda = {};
function vaFechasHtml(doc){
  const l = vaAgenda[doc]; if(!l || !l.length) return '<span class="aud-ref">Sin programar</span>';
  const u = l.length === 2 && l[0].fecha === l[1].fecha && l[0].hora === l[1].hora ? [{...l[0], visita: 0}] : l;
  return u.map(x=>'<span class="aud-nw">📅 ' + (x.visita ? 'V' + x.visita + ' · ' : '') + esc(vaFecha(x.fecha)) + (x.hora ? ' · ' + esc(x.hora) : '') + '</span>').join('<br>');
}
function vaFecha(d){ const p = String(d).slice(0,10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

async function abrirVisitasAsignar(vista){
  if(!requireSupabase()) return;
  if(vista) vaVista = vista;
  const el = spaPantalla('screen-admin-visitas'); if(!el) return;
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Visitas por asignar</h2>
    <p class="helptext" style="text-align:justify;">Los estudiantes de <b>Reconocimiento de aprendizajes previos (RAP)</b> y <b>Reconocimiento del lugar de prácticas (RLP)</b> aprobados por el asistente aparecen aquí.
    Elige el supervisor que hará la visita. Desde ese momento <b>solo ese supervisor</b> puede abrir y diligenciar al estudiante; los demás supervisores quedan bloqueados.</p>
    <div class="card">
      <div class="aud-filtros">
        <div class="field"><label>Ver</label><select id="vaVista" onchange="vaVista=this.value;vaConsultar()">
          <option value="pendientes">Por asignar</option><option value="activas">Asignadas (en curso)</option><option value="historial">Historial</option></select></div>
        <div class="field aud-ancho"><label>Buscar (documento o nombre)</label><input type="search" id="vaTexto" maxlength="80" onkeydown="if(event.key==='Enter')vaConsultar()"></div>
      </div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="vaConsultar()">Consultar</button> <button class="primary" onclick="vaCalAbrir()">📅 Calendario de visitas</button></div>
      <div id="vaTabla"><p style="color:var(--muted)">Cargando…</p></div>
    </div>`;
  document.getElementById('vaVista').value = vaVista;
  showScreen('screen-admin-visitas');
  vaConsultar();
}
function vaOpciones(sel){
  return '<option value="">Elegir supervisor…</option>' + vaSups.map(s=>`<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(s.nombre)} (${s.activas} en curso)</option>`).join('');
}
async function vaConsultar(){
  const t = document.getElementById('vaTabla'); if(!t) return;
  const q = document.getElementById('vaTexto').value.trim();
  const [l, s] = await Promise.all([sb.rpc('admin_visitas_lista', { p_vista: vaVista, p_texto: q || null }), sb.rpc('admin_visitas_supervisores')]);
  if(l.error){ t.innerHTML = '<p style="color:var(--danger)">' + esc(l.error.message) + ' (¿ejecutaste visitas-supervisor-general-etapa25.sql?)</p>'; return; }
  vaFilas = l.data || []; vaSups = s.data || [];
  vaAgenda = {};
  try{ const a = await sb.rpc('admin_agenda_por_estudiante'); if(!a.error) (a.data || []).forEach(x=>{ (vaAgenda[x.documento] = vaAgenda[x.documento] || []).push(x); }); }catch(_){}
  if(!vaFilas.length){ t.innerHTML = '<p style="color:var(--muted);font-size:13.5px;">' + (vaVista === 'pendientes' ? 'No hay estudiantes esperando supervisor. 🎉' : 'No hay registros.') + '</p>'; return; }
  if(vaVista === 'pendientes' && !vaSups.length) t.innerHTML = '<div class="note-box">Todavía no hay supervisores creados. Créalos en «Usuarios de supervisores».</div>';
  else t.innerHTML = '';
  const filas = vaFilas.map((f,i)=> vaVista === 'pendientes' ? `<tr>
      <td class="aud-nw">${spaF(f.aprobada_en)}</td>
      <td><b>${esc(f.nombre || '')}</b><br><span class="aud-ref">Doc. ${esc(f.documento)}</span></td>
      <td>${esc(f.modalidad)}<br><span class="aud-ref">${esc(f.programa || '')}</span></td>
      <td>${esc(f.sitio || '—')}</td>
      <td><select id="vaSup${i}" style="font-size:12.5px;max-width:230px;">${vaOpciones('')}</select><br>
          <input type="text" id="vaNota${i}" maxlength="300" placeholder="Nota para el supervisor (opcional)" style="font-size:12.5px;margin-top:4px;max-width:230px;"></td>
      <td><button class="primary" onclick="vaAsignar(${i})">Asignar</button></td></tr>`
    : `<tr>
      <td class="aud-nw">${spaF(f.creado)}${f.cerrada_en ? '<br><span class="aud-ref">Cerrada ' + spaF(f.cerrada_en) + '</span>' : ''}</td>
      <td><b>${esc(f.nombre || '')}</b><br><span class="aud-ref">Doc. ${esc(f.documento)}</span><br>${typeof jiContactoHtml === 'function' ? jiContactoHtml(f.jefe) : ''}</td>
      <td>${esc(f.modalidad)}</td><td>${esc(f.sitio || '—')}</td>
      <td><b>${esc(f.supervisor)}</b><br><span class="aud-ref">${esc(f.supervisor_correo)}</span>${f.nota ? '<br><i>' + esc(f.nota) + '</i>' : ''}
        ${vaVista === 'historial' ? '<br>' + (f.estado === 'finalizada' ? '<span class="cor-est cor-enviado">Finalizada</span>' : '<span class="cor-est cor-pendiente">Cancelada</span>') : ''}</td>
      <td>${vaFechasHtml(f.documento)}</td>
      <td>${vaVista === 'activas' ? `<select id="vaSup${i}" style="font-size:12.5px;max-width:200px;">${vaOpciones('')}</select>
          <button class="ghost" onclick="vaReasignar(${i})">Reasignar</button> <button class="danger" onclick="vaLiberar(${i})">Liberar</button>` : ''}</td></tr>`).join('');
  t.innerHTML += '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>' + (vaVista === 'pendientes' ? 'Aprobada' : 'Asignada') + '</th><th>Estudiante</th><th>Modalidad</th><th>Lugar de prácticas</th><th>' +
    (vaVista === 'pendientes' ? 'Supervisor' : 'Supervisor asignado') + '</th>' + (vaVista === 'pendientes' ? '' : '<th>Fechas y horas programadas</th>') + '<th></th></tr></thead><tbody>' + filas + '</tbody></table></div>';
}
/* Mensaje predeterminado (instructivo para organizar la reunión). Se puede modificar antes de enviar; «Guardar como predeterminado» lo recuerda en este navegador. */
const VA_MENSAJE = 'La reunión de la visita de supervisión se organizará según la disponibilidad de la empresa y del supervisor.\n\n' +
  'Pasos para organizarla:\n' +
  '1. El supervisor se comunicará con el estudiante (por correo o teléfono) en los próximos días hábiles.\n' +
  '2. El estudiante debe consultar con su jefe inmediato en la empresa qué días y horarios tiene disponibles y responder al supervisor con esas opciones.\n' +
  '3. El supervisor confirma la fecha, la hora y si la reunión es presencial o virtual, y se lo comunica al estudiante y a la empresa.\n' +
  '4. Durante la reunión se diligencian los formatos de la visita y se registra en la plataforma.\n\n' +
  'Si pasan más de 3 días hábiles sin respuesta, escribe a la coordinación de prácticas.';
function vaMensajeBase(){ try{ return localStorage.getItem('va_mensaje') || VA_MENSAJE; }catch(_){ return VA_MENSAJE; } }

/* Ventana para revisar y editar el mensaje antes de asignar. Devuelve {mensaje, alEstudiante} o null si se cancela. */
function vaDialogo(f, supNombre, titulo){
  return new Promise(ok=>{
    const prev = document.getElementById('vaModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'vaModal'; m.className = 'cor-modal';
    m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:660px;">
      <h3 style="margin:0 0 4px;">${esc(titulo)}</h3>
      <p class="helptext" style="margin:0 0 8px;"><b>${esc(f.nombre)}</b> → <b>${esc(supNombre)}</b>. Los demás supervisores quedarán bloqueados para este estudiante.</p>
      <div class="field"><label>Mensaje para organizar la reunión (puedes modificarlo)</label><textarea id="vaMsg" rows="11" maxlength="2500" style="width:100%;"></textarea></div>
      <p class="helptext" style="margin:4px 0;">Se envía por correo con los datos de contacto de cada parte. Cada uno lo recibe con su saludo.</p>
      <label class="lista-chk"><input type="checkbox" id="vaAlEst" checked> Enviar también al estudiante</label>
      <label class="lista-chk"><input type="checkbox" id="vaGuardarMsg"> Guardar este texto como mensaje predeterminado (en este navegador)</label>
      <div class="actions-row" style="justify-content:space-between;margin-top:12px;"><button class="ghost" id="vaRest">Restablecer texto original</button>
        <span><button class="ghost" id="vaNo">Cancelar</button> <button class="primary" id="vaSi">Asignar y enviar</button></span></div></div>`;
    document.body.appendChild(m);
    const t = document.getElementById('vaMsg'); t.value = vaMensajeBase();
    const cerrar = v=>{ m.remove(); ok(v); };
    document.getElementById('vaNo').onclick = ()=>cerrar(null);
    document.getElementById('vaRest').onclick = ()=>{ t.value = VA_MENSAJE; };
    document.getElementById('vaSi').onclick = ()=>{
      const msg = t.value.trim(); if(!msg){ toast('El mensaje no puede estar vacío', true); return; }
      const g = document.getElementById('vaGuardarMsg').checked;
      if(g){ try{ localStorage.setItem('va_mensaje', msg); }catch(_){} }
      cerrar({ mensaje: msg, alEstudiante: document.getElementById('vaAlEst').checked });
    };
  });
}
async function vaAsignarA(f, supId, nota, dlg){
  const { data, error } = await sb.rpc('admin_visita_asignar', { p_documento: f.documento, p_supervisor: supId, p_nota: nota || '' });
  if(error){ toast(error.message, true); return false; }
  const est = data.estudiante, sup = data.supervisor, firma = '\n\nPolitécnico Campoalto';
  const lugar = est.sitio ? '\nLugar de prácticas: ' + est.sitio : '';
  const fallos = [];
  const fSup = await spaEnviarCorreo(sup.correo, 'Visita de supervisión asignada: ' + est.nombre,
    'Hola ' + sup.nombre + ',\n\nSe te asignó la visita de supervisión del estudiante ' + est.nombre + ' (documento ' + est.documento + ').\nModalidad: ' + est.modalidad + lugar +
    '\nContacto del estudiante: ' + (est.correo || 'sin correo') + (est.telefono ? ' · Tel. ' + est.telefono : '') + (nota ? '\nNota: ' + nota : '') +
    '\n\n' + dlg.mensaje + '\n\nLo encontrarás en la plataforma, en «Mis visitas asignadas». Mientras la visita esté a tu cargo, solo tú podrás ver y diligenciar la información de este estudiante.' + firma);
  if(fSup) fallos.push('supervisor: ' + fSup);
  if(dlg.alEstudiante){
    const fEst = await spaEnviarCorreo(est.correo, 'Se asignó tu supervisor de prácticas',
      'Hola ' + est.nombre + ',\n\nTu supervisor para la visita es ' + sup.nombre + ' (' + sup.correo + '). Modalidad: ' + est.modalidad + '.\n\n' + dlg.mensaje + firma);
    if(fEst) fallos.push('estudiante: ' + fEst);
  }
  if(data.anterior && data.anterior.correo){
    await spaEnviarCorreo(data.anterior.correo, 'Se reasignó una visita de supervisión',
      'Hola ' + data.anterior.nombre + ',\n\nLa visita del estudiante ' + est.nombre + ' (documento ' + est.documento + ') fue reasignada a otro supervisor. Ya no tienes acceso a su información.' + firma);
  }
  toast(fallos.length ? 'Visita asignada, pero no se pudo enviar el correo (' + fallos.join(' · ') + ')' : 'Visita asignada. ' + sup.nombre + (dlg.alEstudiante ? ' y el estudiante fueron notificados.' : ' fue notificado.'), !!fallos.length);
  return true;
}
async function vaAsignar(i){
  const f = vaFilas[i], sup = document.getElementById('vaSup' + i).value;
  if(!sup){ toast('Elige el supervisor', true); return; }
  const nom = vaSups.find(s=>s.id === sup);
  const dlg = await vaDialogo(f, nom ? nom.nombre : 'el supervisor', 'Asignar visita y avisar');
  if(!dlg) return;
  if(await vaAsignarA(f, sup, document.getElementById('vaNota' + i).value.trim(), dlg)) vaConsultar();
}
async function vaReasignar(i){
  const f = vaFilas[i], sup = document.getElementById('vaSup' + i).value;
  if(!sup){ toast('Elige el nuevo supervisor', true); return; }
  const nom = vaSups.find(s=>s.id === sup);
  const dlg = await vaDialogo(f, nom ? nom.nombre : 'el supervisor', 'Reasignar visita y avisar');
  if(!dlg) return;
  if(await vaAsignarA(f, sup, f.nota, dlg)) vaConsultar();
}
async function vaLiberar(i){
  const f = vaFilas[i];
  if(!confirm('¿Liberar a ' + f.nombre + '? Quedará sin supervisor (los de RAP y RLP vuelven a «Por asignar»; los demás vuelven a ser visibles para todos los supervisores).')) return;
  const { error } = await sb.rpc('admin_visita_liberar', { p_id: f.id });
  if(error){ toast(error.message, true); return; }
  toast('Visita liberada'); vaConsultar();
}

/* Aviso al supervisor general cuando el asistente aprueba una solicitud de RAP o RLP. Devuelve un texto de error o null. */
async function vaAvisarSupervisorGeneral(est){
  try{
    const { data, error } = await sb.rpc('admin_visita_destinatarios');
    if(error) return error.message;
    if(!data || !data.length) return 'No hay ningún usuario con el rol «Supervisor general». Créalo en Administradores.';
    let fallo = null;
    for(const d of data){
      const f = await spaEnviarCorreo(d.correo, 'Hay una visita por asignar: ' + est.nombre,
        'Hola ' + d.nombre + ',\n\nSe aprobó la solicitud de práctica de ' + est.nombre + ' (documento ' + est.documento + '), modalidad ' + est.modalidad +
        '.\n\nDebes asignar la visita a uno de los supervisores: ingresa a la plataforma → «Visitas por asignar».\n\nPolitécnico Campoalto');
      if(f) fallo = f;
    }
    return fallo;
  }catch(e){ return e.message; }
}

/* Cantidad de visitas por asignar en la tarjeta del panel */
async function vaMarcarPendientes(){
  try{
    const { data, error } = await sb.rpc('admin_visitas_pendientes');
    if(error || !data) return;
    const b = [...document.querySelectorAll('.fn-card')].find(c=>c.getAttribute('data-fn') === 'Visitas por asignar');
    const sl = b && b.querySelector('.fn-badge');
    if(sl) sl.innerHTML = '<span class="sa-badge" title="Estudiantes esperando supervisor">' + data + '</span>';
  }catch(_){}
}
(function(){
  if(typeof showScreen !== 'function') return;
  const _show = showScreen;
  showScreen = function(id){
    _show(id);
    if(id === 'screen-admin-hub' && typeof sb !== 'undefined' && sb) setTimeout(vaMarcarPendientes, 700);
  };
})();


/* ===== Calendario de visitas por supervisor (transversal) ===== */
let vaCalMes = null, vaCalDatos = [], vaCalSup = '';
const VA_MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function vaCalColor(id){ let h = 0; for(const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return 'hsl(' + h + ',55%,38%)'; }
async function vaCalAbrir(){
  const h = new Date(); vaCalMes = new Date(h.getFullYear(), h.getMonth(), 1); vaCalSup = '';
  let m = document.getElementById('vaCalModal'); if(m) m.remove();
  m = document.createElement('div'); m.id = 'vaCalModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:1000px;width:96%;max-height:92vh;overflow:auto;"><div id="vaCalCont"></div></div>';
  document.body.appendChild(m);
  m.addEventListener('click', e=>{ if(e.target === m) m.remove(); });
  await vaCalCargar();
}
async function vaCalCargar(){
  const c = document.getElementById('vaCalCont'); if(!c) return;
  c.innerHTML = '<p style="color:var(--muted)">Cargando…</p>';
  const y = vaCalMes.getFullYear(), mo = vaCalMes.getMonth();
  const iso = d=>d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  const { data, error } = await sb.rpc('admin_agenda_visitas', { p_desde: iso(new Date(y, mo, 1)), p_hasta: iso(new Date(y, mo + 1, 0)) });
  if(error){ c.innerHTML = '<p style="color:var(--danger)">' + esc(error.message) + ' (¿ejecutaste agenda-visitas-admin-etapa116.sql?)</p><button class="ghost" onclick="document.getElementById(\'vaCalModal\').remove()">Cerrar</button>'; return; }
  vaCalDatos = data || []; vaCalDibujar();
}
function vaCalDibujar(){
  const c = document.getElementById('vaCalCont'); if(!c) return;
  const y = vaCalMes.getFullYear(), mo = vaCalMes.getMonth();
  // Une visita 1 y 2 con misma fecha/hora (reunión única RAP)
  const mapa = new Map();
  vaCalDatos.forEach(v=>{ if(vaCalSup && v.supervisor_id !== vaCalSup) return;
    const k = [v.documento, String(v.fecha).slice(0,10), v.hora].join('|');
    if(!mapa.has(k)) mapa.set(k, {...v, fecha: String(v.fecha).slice(0,10), visitas: [v.visita]}); else mapa.get(k).visitas.push(v.visita); });
  const porDia = {}; mapa.forEach(v=>{ (porDia[v.fecha] = porDia[v.fecha] || []).push(v); });
  // Conflictos: mismo supervisor, misma fecha y hora, distinto estudiante
  const cnt = {}; mapa.forEach(v=>{ if(v.hora){ const k = v.supervisor_id + '|' + v.fecha + '|' + v.hora; cnt[k] = (cnt[k] || 0) + 1; } });
  const sups = []; const vistos = new Set(); vaCalDatos.forEach(v=>{ if(v.supervisor_id && !vistos.has(v.supervisor_id)){ vistos.add(v.supervisor_id); sups.push({id: v.supervisor_id, nombre: v.supervisor}); } });
  vaSups.forEach(s=>{ if(!vistos.has(s.id)){ vistos.add(s.id); sups.push({id: s.id, nombre: s.nombre}); } });
  sups.sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)));
  const primero = (new Date(y, mo, 1).getDay() + 6) % 7, dias = new Date(y, mo + 1, 0).getDate();
  let celdas = '';
  for(let i = 0; i < primero; i++) celdas += '<div style="background:#f6f6f6;min-height:70px;"></div>';
  for(let d = 1; d <= dias; d++){
    const f = y + '-' + String(mo + 1).padStart(2,'0') + '-' + String(d).padStart(2,'0');
    const l = (porDia[f] || []).sort((a,b)=>(a.hora || '').localeCompare(b.hora || ''));
    const hoy = f === new Date().toISOString().slice(0,10);
    celdas += '<div style="border:1px solid ' + (hoy ? 'var(--primary,#0a6)' : '#ddd') + ';min-height:70px;padding:3px;font-size:11px;overflow:hidden;cursor:' + (l.length ? 'pointer' : 'default') + ';" ' + (l.length ? 'onclick="vaCalDia(\'' + f + '\')"' : '') + '><b>' + d + '</b>' +
      l.slice(0,3).map(v=>{ const cf = cnt[v.supervisor_id + '|' + v.fecha + '|' + v.hora] > 1;
        return '<div style="border-left:3px solid ' + vaCalColor(v.supervisor_id) + ';padding-left:3px;margin-top:2px;line-height:1.2;' + (cf ? 'background:#fde8e8;' : '') + '">' + (v.hora ? esc(v.hora) + ' · ' : '') + esc((v.nombre || '').split(' ').slice(0,2).join(' ')) + '<br><span style="color:' + vaCalColor(v.supervisor_id) + ';">' + esc((v.supervisor || '').split(' ')[0]) + '</span></div>'; }).join('') +
      (l.length > 3 ? '<div style="color:var(--muted);margin-top:2px;">+' + (l.length - 3) + ' más</div>' : '') + '</div>';
  }
  const leyenda = sups.filter(s=>!vaCalSup || s.id === vaCalSup).map(s=>'<span style="margin-right:10px;white-space:nowrap;"><span style="display:inline-block;width:10px;height:10px;background:' + vaCalColor(s.id) + ';margin-right:3px;"></span>' + esc(s.nombre) + '</span>').join('');
  c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;"><h3 style="margin:0;">Calendario de visitas</h3><button class="ghost" onclick="document.getElementById(\'vaCalModal\').remove()">Cerrar ✕</button></div>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:center;margin:8px 0;"><button class="ghost" onclick="vaCalMover(-1)">‹</button><b style="min-width:150px;text-align:center;">' + VA_MESES[mo] + ' ' + y + '</b><button class="ghost" onclick="vaCalMover(1)">›</button>' +
    '<select id="vaCalSupSel" onchange="vaCalSup=this.value;vaCalDibujar()" style="margin-left:10px;"><option value="">Todos los supervisores</option>' + sups.map(s=>'<option value="' + esc(s.id) + '"' + (s.id === vaCalSup ? ' selected' : '') + '>' + esc(s.nombre) + '</option>').join('') + '</select></div>' +
    '<div style="font-size:12px;margin-bottom:6px;">' + leyenda + '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;font-size:12px;text-align:center;font-weight:600;">' + ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>'<div>' + x + '</div>').join('') + '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;">' + celdas + '</div>' +
    '<p class="helptext" style="margin-top:6px;">Haz clic en un día para ver el detalle. Fondo rojo claro = el mismo supervisor tiene dos estudiantes a la misma hora.</p><div id="vaCalDetalle"></div>';
}
function vaCalMover(n){ vaCalMes = new Date(vaCalMes.getFullYear(), vaCalMes.getMonth() + n, 1); vaCalCargar(); }
function vaCalDia(f){
  const d = document.getElementById('vaCalDetalle'); if(!d) return;
  const vistos = new Set(), l = [];
  vaCalDatos.filter(v=>String(v.fecha).slice(0,10) === f && (!vaCalSup || v.supervisor_id === vaCalSup)).sort((a,b)=>(a.hora || '').localeCompare(b.hora || '')).forEach(v=>{
    const k = v.documento + '|' + v.hora; if(vistos.has(k)){ const p = l.find(x=>x.k === k); if(p) p.vis.push(v.visita); return; } vistos.add(k); l.push({...v, k, vis: [v.visita]}); });
  d.innerHTML = '<h4 style="margin:10px 0 4px;">' + vaFecha(f) + '</h4><div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Hora</th><th>Supervisor</th><th>Estudiante</th><th>Modalidad</th><th>Lugar</th></tr></thead><tbody>' +
    l.map(v=>'<tr><td class="aud-nw">' + esc(v.hora || '—') + '</td><td><b style="color:' + vaCalColor(v.supervisor_id) + ';">' + esc(v.supervisor) + '</b></td><td><b>' + esc(v.nombre || '') + '</b><br><span class="aud-ref">Doc. ' + esc(v.documento) + ' · ' + (v.vis.length > 1 ? 'Visitas 1 y 2' : 'Visita ' + v.vis[0]) + '</span></td><td>' + esc(v.modalidad || '') + '</td><td>' + esc(v.sitio || '—') + '</td></tr>').join('') + '</tbody></table></div>';
}
