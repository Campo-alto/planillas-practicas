/* ============================= SEGUNDA PRÁCTICA (caso excepcional) · SOLO ADMINISTRADOR =============================
   En la ficha del estudiante, el administrador autoriza una segunda práctica en otra modalidad. La primera se ARCHIVA completa
   (planilla, notas, firmas, asignaciones) y el estudiante queda listo para hacer su nueva solicitud de práctica.
   Requiere segunda-practica-etapa86.sql. Todo se valida en el servidor (is_admin); aquí solo se muestra la tarjeta al Administrador. */
const segE = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const segF = f => { if(!f) return ''; const p = String(f).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : f; };
let segEst = null;
function segCerrar(){ const m = document.getElementById('segModal'); if(m) m.remove(); }
function segModal(html){
  segCerrar();
  const m = document.createElement('div'); m.id = 'segModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:560px;">' + html + '</div>';
  m.addEventListener('click', e => { if(e.target === m) segCerrar(); });
  document.body.appendChild(m); return m;
}
function segMsg(t, ok){ const m = document.getElementById('segMsg'); if(m) m.innerHTML = '<span style="color:' + (ok ? '#2E7D4F' : 'var(--danger)') + '">' + segE(t) + '</span>'; }

async function segFichaPintar(){
  const box = document.getElementById('admResumen'); if(!box || !state || !state.record) return;
  if(typeof puede === 'function' && !puede('solo_admin')){ const o = document.getElementById('segFicha'); if(o) o.remove(); return; }
  let d = null;
  try{ const r = await sb.rpc('admin_segunda_practica_estado', { p_documento: state.documento }); if(r.error) return; d = r.data; }catch(_){ return; }
  if(!d) return;
  segEst = d;
  let w = document.getElementById('segFicha');
  if(!w){ w = document.createElement('div'); w.id = 'segFicha'; box.insertAdjacentElement('beforebegin', w); }
  const ant = d.anteriores || [];
  const hist = ant.length ? '<details style="margin-top:8px;" open><summary style="cursor:pointer;font-weight:600;">Prácticas anteriores archivadas (' + ant.length + ')</summary>' +
    ant.map(a => '<div class="aud-ref" style="margin:6px 0;">Práctica ' + a.numero + ' · <b>' + segE(a.modalidad) + '</b> · archivada el ' + segE(segF(a.archivado_en)) + ' por ' + segE(a.autorizado_por) +
      (a.finalizada ? '' : ' (no estaba finalizada)') + ' · «' + segE(a.motivo) + '»</div>').join('') + '</details>' : '';
  let cuerpo;
  if(!d.modalidad){
    cuerpo = '<p class="helptext" style="margin:6px 0;">El estudiante <b>no tiene una modalidad asignada</b>: puede hacer su solicitud de práctica desde su pantalla. No necesita autorización.</p>';
  }else{
    cuerpo = '<p class="helptext" style="margin:6px 0;text-align:justify;">Caso <b>excepcional</b>: si el estudiante debe hacer una <b>segunda práctica en otra modalidad</b>, autorízala aquí. La práctica actual (<b>' + segE(d.modalidad) + '</b>) se <b>archiva completa</b> (planilla, notas y firmas no se pierden), se libera su cupo y el estudiante podrá hacer una nueva solicitud, que pasa por la revisión de documentos de siempre. Solo el Administrador puede hacerlo.</p>' +
      (d.suspendida ? '<p class="helptext" style="color:var(--danger);">Está suspendida: levanta la suspensión primero.</p>' :
       (d.solicitud_abierta ? '<p class="helptext" style="color:#92400e;">ℹ Tiene una solicitud de práctica abierta: al autorizar, se cierra sola como rechazada (no se borran sus documentos).</p>' : '') +
       '<button class="ghost" onclick="segAbrir()">➕ Autorizar segunda práctica</button>');
  }
  w.innerHTML = '<div class="card" style="margin:10px 0;"><b>➕ Segunda práctica (caso excepcional)</b>' + cuerpo + hist + '</div>';
}
function segAbrir(){
  if(!state || !state.documento || !segEst) return;
  const fin = !!segEst.finalizada;
  segModal('<h3 style="margin:0 0 4px;">Autorizar segunda práctica</h3>' +
    (segEst.solicitud_abierta ? '<p class="helptext" style="margin:0 0 8px;color:#92400e;">ℹ Su solicitud de práctica abierta se cerrará sola como rechazada.</p>' : '') +
    '<p class="helptext" style="margin:0 0 10px;">Se archivará la práctica actual (<b>' + segE(segEst.modalidad) + '</b>) y el estudiante quedará sin modalidad para hacer su nueva solicitud. Se le avisará por correo y notificación. <b>No se borra nada.</b></p>' +
    '<div class="field"><label>Motivo de la autorización *</label><input id="seg-mot" maxlength="400" placeholder="Ej.: Doble titulación autorizada por coordinación"></div>' +
    (fin ? '<p class="helptext">✔ La primera práctica está finalizada.</p>' :
      '<label class="lista-chk"><input type="checkbox" id="seg-forzar"> <b>La primera práctica NO está finalizada.</b> Confirmo que quiero archivarla así.</label>') +
    '<div id="segMsg" style="min-height:18px;margin:6px 0;"></div>' +
    '<div class="actions-row"><button class="ghost" onclick="segCerrar()">Cancelar</button><button class="primary" id="segOk" onclick="segAutorizar()">Autorizar</button></div>');
}
async function segAutorizar(){
  const mot = (document.getElementById('seg-mot').value || '').trim(), fz = document.getElementById('seg-forzar'), btn = document.getElementById('segOk');
  if(mot.length < 5){ segMsg('Escribe el motivo (mínimo 5 letras).'); return; }
  if(fz && !fz.checked){ segMsg('Marca la casilla para confirmar que la primera práctica se archiva sin estar finalizada.'); return; }
  if(!confirm('¿Autorizar la segunda práctica de este estudiante?\n\nLa práctica actual se archiva y el estudiante podrá solicitar otra modalidad.')) return;
  btn.disabled = true; segMsg('Guardando…', true);
  const { data, error } = await sb.rpc('admin_segunda_practica_autorizar', { p_documento: state.documento, p_motivo: mot, p_forzar: !!(fz && fz.checked) });
  if(error){ btn.disabled = false; segMsg(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste segunda-practica-etapa86.sql?)' : '')); return; }
  let fallo = null;
  if(typeof spaEnviarCorreo === 'function'){
    fallo = await spaEnviarCorreo(data.correo, 'Puedes solicitar tu nueva práctica',
      'Hola ' + data.nombre + ',\n\nLa institución autorizó tu segunda práctica. Ingresa a la plataforma, entra a «Solicitud de práctica», elige la modalidad y sube tus documentos.\n\nPolitécnico Campoalto');
  }
  segCerrar();
  toast(fallo ? 'Autorizada, pero no se pudo enviar el correo: ' + fallo : 'Segunda práctica autorizada: la anterior quedó archivada y el estudiante fue avisado', !!fallo);
  segFichaPintar();
  alert('Listo. Para ver la ficha actualizada, vuelve a buscar al estudiante.');
}
if(typeof renderAdministrador === 'function'){
  const segO = renderAdministrador;
  renderAdministrador = async function(){ const r = await segO.apply(this, arguments); segFichaPintar(); return r; };
}
