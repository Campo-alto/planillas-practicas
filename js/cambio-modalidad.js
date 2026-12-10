/* ===== NUEVA PRÁCTICA CON OTRA MODALIDAD (estudiante + administrador) =====
   Requiere cambio-modalidad-semestre-etapa132.sql. Va en js/ y se carga en estudiante.html, index.html y administrador.html (después de circulares-estudiante.js / planilla-vista.js).
   Estudiante: pestaña «🔁 Nueva práctica» (solo si su práctica está finalizada y le toca por semestre: prácticas 1-2 en 3.er semestre, 3-4 en 4.º).
   Administrador: «Cambios de modalidad» → aprobar/rechazar solicitudes o cambiar directamente. Todo se valida en el servidor y queda en auditoría. */
const cmdE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cmdF = d=>{ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
const cmdOpts = l=>(l || []).map(n=>'<option value="' + cmdE(n) + '">' + cmdE(n) + '</option>').join('');

/* ---------- Lado del estudiante ---------- */
(function(){
  if(typeof organizarPestanasEstudiante !== 'function') return;
  const _cards = cardsEstudiante;
  cardsEstudiante = function(){ const c = _cards(); const e = document.getElementById('estCmdCard'); if(e) c.cmd = e; return c; };
  const _org = organizarPestanasEstudiante;
  organizarPestanasEstudiante = function(){
    if(!document.getElementById('estCmdCard')){
      const last = document.getElementById('estMonthTabs'); const host = last ? last.closest('.card') : null;
      if(host){ const d = document.createElement('div'); d.className = 'card'; d.id = 'estCmdCard'; host.insertAdjacentElement('afterend', d); }
    }
    _org();
    const bar = document.getElementById('estTabs');
    if(bar && document.getElementById('estCmdCard') && !document.getElementById('estTab-cmd')){
      const b = document.createElement('button'); b.className = 'tab'; b.id = 'estTab-cmd'; b.textContent = '🔁 Nueva práctica'; b.onclick = ()=>showEstTab('cmd'); bar.appendChild(b);
    }
    showEstTab(estTabActual);
  };
  const _show = showEstTab;
  showEstTab = function(tab){ _show(tab); if(tab === 'cmd') cmdEstCargar(); };
})();

async function cmdEstCargar(){
  const el = document.getElementById('estCmdCard'); if(!el) return;
  el.innerHTML = '<p class="helptext">Cargando…</p>';
  const { data: d, error } = await sb.rpc('est_cm_estado', { p_token: state.token });
  if(error){ el.innerHTML = '<p style="color:var(--danger)">' + cmdE(error.message) + ' (¿ejecutaste cambio-modalidad-semestre-etapa132.sql?)</p>'; return; }
  const reg = '<div class="note-box" style="margin:8px 0;">Regla: las prácticas <b>1 y 2</b> se hacen en <b>tercer semestre</b> y las <b>3 y 4</b> en <b>cuarto semestre</b>. Tu próxima práctica es la <b>n.º ' + d.numero_siguiente +
    '</b> (' + (d.semestre_requerido === 3 ? 'tercer' : 'cuarto') + ' semestre). Tu semestre: <b>' + cmdE(d.semestre || 'sin registrar') + '</b>. Modalidad actual: <b>' + cmdE(d.modalidad || '—') + '</b>.</div>';
  const s = d.solicitud; let cuerpo = '';
  if(s && s.estado === 'enviada'){
    cuerpo = '<div class="note-box">⏳ Tu solicitud para <b>' + cmdE(s.modalidad_nueva) + '</b> está en revisión (enviada el ' + cmdF(s.creado) + ').</div>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="cmdEstCancelar()">Cancelar solicitud</button></div>';
  } else if(d.puede){
    cuerpo = '<p class="helptext">Ya terminaste tu práctica. Puedes pedir tu nueva práctica en otra modalidad: conservas tu registro y tus datos; la institución revisa y te habilita.</p>' +
      '<div class="field"><label>Modalidad que quieres hacer</label><select id="cmd-mod"><option value="">Elige una modalidad…</option>' + cmdOpts(d.modalidades) + '</select></div>' +
      '<div class="field"><label>Comentario (opcional)</label><textarea id="cmd-mot" maxlength="300"></textarea></div>' +
      '<div class="actions-row"><button class="primary" onclick="cmdEstEnviar()">Enviar solicitud</button></div>';
  } else {
    cuerpo = '<div class="note-box">🔒 ' + cmdE(d.motivo || 'Por ahora no puedes solicitarla.') + '</div>';
  }
  if(s && (s.estado === 'rechazada' || s.estado === 'aprobada')) cuerpo = '<div class="note-box">' + (s.estado === 'aprobada' ? '✅ Tu solicitud para <b>' + cmdE(s.modalidad_nueva) + '</b> fue aprobada: entra a «Solicitud de práctica» para continuar.' : '✖ Tu última solicitud no fue aprobada. ' + cmdE(s.observacion || '')) + '</div>' + (s.estado === 'rechazada' ? cuerpo : '');
  el.innerHTML = '<div class="section-bar teal">Nueva práctica / cambio de modalidad</div>' + reg + cuerpo;
}
async function cmdEstEnviar(){
  const m = document.getElementById('cmd-mod').value; if(!m){ toast('Elige una modalidad', true); return; }
  const { error } = await sb.rpc('est_cm_solicitar', { p_token: state.token, p_modalidad: m, p_motivo: document.getElementById('cmd-mot').value });
  if(error){ toast(error.message, true); return; }
  toast('Solicitud enviada. La institución la revisará.'); cmdEstCargar();
}
async function cmdEstCancelar(){
  if(!confirm('¿Cancelar tu solicitud?')) return;
  const { error } = await sb.rpc('est_cm_cancelar', { p_token: state.token }); if(error){ toast(error.message, true); return; }
  cmdEstCargar();
}

/* ---------- Lado del administrador ---------- */
let cmdTab = 'sol';
async function abrirCambiosModalidad(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-cambios-mod'); if(!el) return;
  showScreen('screen-admin-cambios-mod');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🔁 Cambios de modalidad (nueva práctica)</h2>' +
    '<p class="helptext">Prácticas 1 y 2 → tercer semestre; 3 y 4 → cuarto semestre. Al aprobar o cambiar, la práctica anterior se archiva completa y el estudiante inicia una planilla nueva.</p>' +
    '<div class="tabs"><button class="tab" id="cmdT-sol" onclick="cmdVer(\'sol\')">Solicitudes</button><button class="tab" id="cmdT-dir" onclick="cmdVer(\'dir\')">Cambiar directamente</button></div><div id="cmdCuerpo"></div>';
  cmdVer(cmdTab);
}
function cmdVer(t){
  cmdTab = t;
  ['sol', 'dir'].forEach(k=>{ const b = document.getElementById('cmdT-' + k); if(b) b.classList.toggle('active', k === t); });
  if(t === 'sol') cmdSolicitudes(); else cmdDirecto();
}
async function cmdSolicitudes(){
  const c = document.getElementById('cmdCuerpo'); c.innerHTML = '<p class="helptext">Cargando…</p>';
  const { data, error } = await sb.rpc('admin_cm_lista', { p_estado: 'enviada' });
  if(error){ c.innerHTML = '<p style="color:var(--danger)">' + cmdE(error.message) + ' (¿ejecutaste cambio-modalidad-semestre-etapa132.sql?)</p>'; return; }
  c.innerHTML = data.length ? '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Sede · semestre</th><th>De → a</th><th>Práctica n.º</th><th>Estado</th><th></th></tr></thead><tbody>' +
    data.map(r=>'<tr><td><b>' + cmdE(r.nombre) + '</b><br><span class="aud-ref">' + cmdE(r.documento) + ' · ' + cmdF(r.creado) + '</span>' + (r.motivo ? '<br>' + cmdE(r.motivo) : '') + '</td><td>' + cmdE(r.sede) + ' · ' + cmdE(r.semestre) + '</td><td>' + cmdE(r.modalidad_actual) + ' → <b>' + cmdE(r.modalidad_nueva) + '</b></td><td>' + r.numero_practica + '</td><td>' +
      (r.semestre_ok ? '✔ Semestre al día' : '<span style="color:#dc2626;font-weight:700;">Semestre insuficiente</span>') + '<br>' + (r.finalizada ? '✔ Práctica finalizada' : '⚠ No finalizada') + '</td><td>' +
      '<button class="primary" data-i="' + cmdE(r.id) + '" onclick="cmdResolver(this.dataset.i,\'aprobar\')">Aprobar</button> <button class="ghost" data-i="' + cmdE(r.id) + '" onclick="cmdResolver(this.dataset.i,\'rechazar\')">Rechazar</button></td></tr>').join('') + '</tbody></table></div>'
    : '<p class="helptext">No hay solicitudes pendientes.</p>';
}
async function cmdResolver(id, accion){
  let obs = '';
  if(accion === 'rechazar'){ obs = prompt('Motivo del rechazo (el estudiante lo verá):') || ''; if(!obs.trim()) return; }
  else { if(!confirm('Se archivará la práctica anterior del estudiante y quedará sin modalidad para su nueva solicitud. ¿Continuar?')) return; obs = prompt('Observación (opcional):') || ''; }
  const { error } = await sb.rpc('admin_cm_resolver', { p_id: id, p_accion: accion, p_obs: obs }); if(error){ toast(error.message, true); return; }
  toast(accion === 'aprobar' ? 'Aprobado: práctica anterior archivada.' : 'Solicitud rechazada.'); cmdSolicitudes();
}
function cmdDirecto(){
  const c = document.getElementById('cmdCuerpo');
  c.innerHTML = '<div class="field" style="max-width:420px;"><label>Buscar estudiante (documento o nombre)</label><input id="cmdQ" placeholder="Mínimo 3 caracteres"></div><div class="actions-row" style="justify-content:flex-start;"><button class="primary" onclick="cmdBuscar()">Buscar</button></div><div id="cmdLista"></div><div id="cmdFicha"></div>';
  document.getElementById('cmdQ').addEventListener('keydown', e=>{ if(e.key === 'Enter') cmdBuscar(); });
}
async function cmdBuscar(){
  const q = document.getElementById('cmdQ').value.trim(), l = document.getElementById('cmdLista');
  if(q.length < 3){ l.innerHTML = '<span class="helptext">Escribe al menos 3 caracteres.</span>'; return; }
  const { data, error } = await sb.rpc('admin_planilla_buscar', { p_texto: q });
  if(error){ l.innerHTML = '<span style="color:var(--danger)">' + cmdE(error.message) + '</span>'; return; }
  l.innerHTML = data.length ? data.map(s=>'<button class="ghost" style="margin:3px;" data-d="' + cmdE(s.documento) + '" onclick="cmdFicha(this.dataset.d)">' + cmdE(s.nombre) + ' · ' + cmdE(s.documento) + '</button>').join('') : '<span class="helptext">No se encontró ningún estudiante.</span>';
}
async function cmdFicha(doc){
  const { data: d, error } = await sb.rpc('admin_cm_estado', { p_documento: doc }); if(error){ toast(error.message, true); return; }
  document.getElementById('cmdFicha').innerHTML = '<div class="card" style="margin-top:10px;"><b>' + cmdE(d.nombre) + '</b> · ' + cmdE(d.documento) +
    '<table class="resumen-table"><tbody><tr><th>Modalidad actual</th><td>' + cmdE(d.modalidad || '—') + '</td><th>Semestre</th><td>' + cmdE(d.semestre || '—') + '</td></tr>' +
    '<tr><th>Próxima práctica</th><td>n.º ' + d.numero_siguiente + ' (' + (d.semestre_requerido === 3 ? 'tercer' : 'cuarto') + ' semestre)</td><th>Práctica actual</th><td>' + (d.finalizada ? '✔ Finalizada' : '⚠ No finalizada') + '</td></tr></tbody></table>' +
    (d.motivo_semestre ? '<div class="note-box" style="margin:8px 0;">⚠ ' + cmdE(d.motivo_semestre) + '</div>' : '') +
    '<div class="field"><label>Nueva modalidad</label><select id="cmdNueva"><option value="">Elige…</option>' + cmdOpts(d.modalidades) + '</select></div>' +
    '<div class="field"><label>Motivo (obligatorio)</label><textarea id="cmdMot" maxlength="300"></textarea></div>' +
    (d.motivo_semestre ? '<label style="display:flex;gap:6px;align-items:center;margin:6px 0;"><input type="checkbox" id="cmdSaltar"> Es un caso excepcional: omitir la regla de semestre</label>' : '') +
    '<div class="actions-row"><button class="primary" data-d="' + cmdE(d.documento) + '" onclick="cmdCambiar(this.dataset.d)">Archivar práctica anterior y cambiar modalidad</button></div></div>';
}
async function cmdCambiar(doc){
  const m = document.getElementById('cmdNueva').value, mot = document.getElementById('cmdMot').value.trim(), sk = !!(document.getElementById('cmdSaltar') || {}).checked;
  if(!m || mot.length < 5){ toast('Elige la nueva modalidad y escribe el motivo', true); return; }
  if(!confirm('Se archivará la práctica anterior completa y el estudiante quedará sin modalidad para hacer su nueva solicitud. ¿Continuar?')) return;
  const { error } = await sb.rpc('admin_cm_directo', { p_documento: doc, p_modalidad: m, p_motivo: mot, p_saltar_semestre: sk }); if(error){ toast(error.message, true); return; }
  toast('Listo: práctica anterior archivada. El estudiante ya puede hacer su nueva solicitud.');
  document.getElementById('cmdFicha').innerHTML = '';
}
