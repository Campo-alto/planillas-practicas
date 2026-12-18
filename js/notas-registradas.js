/* ===== NOTAS REGISTRADAS POR LAS EMPRESAS (administrador): ver qué notas pusieron, cuándo y quién las guardó =====
   Solo lectura. Usa admin_notas_registradas (etapa 164). Prefijo nr* para no chocar con otros archivos. */
let nrLista = [], nrFiltro = '', nrTipo = '';
const NR_TIPOS = { contrato:'Contrato de aprendizaje', rap:'RAP', rlp:'RLP', general:'Otras modalidades' };
const nrE = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nrNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function nrFecha(t){ if(!t) return '—'; try{ return new Date(t).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }); }catch(_){ return String(t); } }
function nrPantalla(){
  let el = document.getElementById('screen-admin-notas-reg');
  if(!el){ const hub = document.getElementById('screen-admin-hub'); if(!hub) return null; el = document.createElement('div'); el.className = 'screen'; el.id = 'screen-admin-notas-reg'; hub.parentNode.appendChild(el); }
  return el;
}
function nrMeses(x){
  const n = v => (v === null || v === undefined || v === '' || Number(v) === 0) ? '–' : Number(v);
  const con = (x.meses || []).filter(m => [m.ser, m.desempeno, m.producto, m.conocimiento].some(v => Number(v) > 0) || m.firma);
  if(!con.length) return '<span class="aud-ref">Sin notas en la planilla</span>';
  return con.map(m => `<div style="margin:2px 0;white-space:nowrap;"><b>Mes ${m.mes}</b> · Ser ${n(m.ser)} · Desemp. ${n(m.desempeno)} · Producto ${n(m.producto)} · Conoc. ${n(m.conocimiento)} ` +
    (m.firma ? '<span class="cor-est">✍ firmada</span> ' : '<span class="cor-est cor-pendiente">sin firma</span> ') + (m.subido ? '<span class="cor-est">📤 subida</span>' : '') + (m.bloqueado ? ' 🔒' : '') + '</div>').join('');
}
function nrVisitas(x){
  const v = x.visitas || {}; if(!v.v1_fecha && !v.v2_fecha) return '';
  const si = b => b ? '✍ firmada' : 'sin firma', yn = r => r === 'SI' ? 'Sí' : (r === 'NO' ? 'No' : '—');
  let h = '<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--line,#ddd);white-space:normal;"><b>Visitas de supervisión</b>';
  if(v.v1_fecha) h += '<div>Visita 1 · ' + nrE(v.v1_fecha) + ' · ' + nrE(v.v1_supervisor || '—') + ' · jefe: ' + si(v.v1_firma_jefe) + ' · estudiante: ' + si(v.v1_firma_estudiante) + ' · supervisor: ' + si(v.v1_firma_supervisor) + '</div>';
  if(v.v2_fecha) h += '<div>Visita 2 · ' + nrE(v.v2_fecha) + ' · ' + nrE(v.v2_supervisor || '—') + '</div>' +
    '<div><b>Respuestas del jefe inmediato:</b> ¿Las funciones cubren las necesidades del servicio? <b>' + yn(v.jefe_funciones) + '</b> · ¿Sus conocimientos las cubren? <b>' + yn(v.jefe_conocimientos) + '</b> · firma del jefe: ' + si(v.jefe_firma) + '</div>' +
    (v.jefe_comentarios ? '<div><b>Comentarios del jefe:</b> ' + nrE(v.jefe_comentarios) + '</div>' : '');
  return h + '</div>';
}
function nrRechazo(x){
  if(!x.rechazos) return '';
  return '<div style="margin-bottom:4px;"><span class="cor-est cor-pendiente" title="La empresa pulsó Guardar, pero el sistema no lo aceptó">❌ ' + nrE(x.rechazos) + ' guardado(s) rechazado(s)</span><br><span class="aud-ref">Último: ' + nrFecha(x.ultimo_rechazo) + ' · ' + nrE(x.rechazo_por || '') + '<br>Motivo: ' + nrE(x.motivo_rechazo || '—') + '</span></div>';
}
function nrVerificacion(x){
  const hayNotas = (x.meses || []).some(m => [m.ser, m.desempeno, m.producto, m.conocimiento].some(v => Number(v) > 0));
  const v = x.visitas || {};
  if(!hayNotas && x.rechazos && !(v.v1_fecha || v.v2_fecha)) return '<span class="cor-est cor-pendiente">⚠ La nota NO quedó guardada: la empresa debe volver a ponerla</span>';
  if(!hayNotas && (v.v1_fecha || v.v2_fecha)) return '<span class="cor-est" title="En RAP y RLP la evaluación del jefe inmediato se registra en las visitas de supervisión">✅ Evaluación del jefe en las visitas' + (v.v2_fecha && v.jefe_firma ? ' (firmada)' : '') + '</span>';
  if(hayNotas && !x.guardados) return '<span class="cor-est cor-pendiente" title="Hay notas en la planilla pero no hay registro de quién las guardó (pudieron guardarse antes de llevar este registro)">⚠ Notas sin registro de guardado</span>';
  if(!hayNotas && x.guardados) return '<span class="cor-est cor-pendiente" title="La empresa guardó, pero hoy la planilla no tiene calificaciones">⚠ Guardó, pero no hay calificaciones</span>';
  return '<span class="cor-est">✅ Guardadas</span>';
}
function nrPintar(){
  const q = nrNorm(nrFiltro).trim();
  const L = nrLista.filter(x => (!nrTipo || (x.tipo || 'general') === nrTipo) && (!q || nrNorm([x.documento, x.nombre, x.programa, x.empresa, x.modalidad].join(' ')).includes(q)));
  const b = document.getElementById('nrCuerpo'); if(!b) return;
  const n = document.getElementById('nrN'); if(n) n.textContent = (q || nrTipo) ? L.length + ' de ' + nrLista.length : nrLista.length + ' estudiante(s)';
  if(!L.length){ b.innerHTML = '<p class="helptext">' + (nrLista.length ? 'Ningún resultado coincide con la búsqueda.' : 'Aún no hay notas registradas por las empresas.') + '</p>'; return; }
  b.innerHTML = `<div class="cupos-wrap" style="max-height:72vh;overflow:auto;"><table class="cupos-table aud-tabla" style="overflow:visible!important;"><thead><tr>
    ${['Estudiante','Empresa','Notas en la planilla','Último guardado','Verificación',''].map(h=>`<th style="position:sticky;top:0;z-index:2;background:var(--teal-50,#E8F0EF);">${h}</th>`).join('')}</tr></thead><tbody>
    ${L.map(x=>`<tr><td><b>${nrE(x.nombre)}</b><br><span class="aud-ref">${nrE(x.documento)} · ${nrE(x.modalidad||'')}</span><br><span class="cor-est">${nrE(NR_TIPOS[x.tipo || 'general'])}</span><br><span class="aud-ref">${nrE(x.programa||'')}</span></td>
      <td>${nrE(x.empresa||'—')}</td><td>${nrMeses(x)}${nrVisitas(x)}</td>
      <td class="aud-nw">${x.ultimo_guardado ? nrFecha(x.ultimo_guardado) + '<br><span class="aud-ref">por ' + nrE(x.guardado_por||'—') + '</span><br><span class="aud-ref">' + nrE(x.guardados) + ' guardado(s)</span>' : '<span class="aud-ref">Sin registro</span>'}</td>
      <td>${nrRechazo(x)}${nrVerificacion(x)}</td>
      <td class="aud-nw">${typeof npVer === 'function' ? `<button class="ghost" onclick="npVer('${nrE(x.documento)}')">Ver planilla</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function nrSetTipo(t){ nrTipo = t || ''; document.querySelectorAll('#nrTipos button').forEach(b => { b.className = (b.getAttribute('data-t') === nrTipo) ? 'primary' : 'ghost'; }); nrPintar(); }
function nrBuscar(v){ nrFiltro = v; clearTimeout(nrBuscar._t); nrBuscar._t = setTimeout(nrPintar, 200); }
async function nrAbrir(doc){
  if(!requireSupabase()) return;
  const el = nrPantalla(); if(!el) return;
  nrFiltro = doc ? String(doc) : ''; nrTipo = '';
  el.innerHTML = '<p style="color:var(--muted)">Cargando…</p>'; showScreen('screen-admin-notas-reg');
  const { data, error } = await sb.rpc('admin_notas_registradas');
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">No se pudo cargar: ' + nrE(error.message) + ' (¿ejecutaste contrato-marcar-contratado-notas-etapa164.sql?)</p>'; return; }
  nrLista = data || [];
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Notas registradas por las empresas</h2>
    <p class="helptext" style="text-align:justify;">Aquí ves la nota de cada competencia por mes, si la empresa firmó, si ya se subió al sistema y <b>cuándo y quién fue el último en guardar</b>. Incluye contrato de aprendizaje, RAP y RLP (usa los botones para filtrar por tipo). Sirve para comprobar que una nota realmente quedó registrada, incluso si se puso antes de que se abra el formulario. Es solo de consulta.</p>
    <div id="nrTipos" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;">${[['', 'Todas'], ['contrato', 'Contrato de aprendizaje'], ['rap', 'RAP'], ['rlp', 'RLP'], ['general', 'Otras']].map(([k, t]) => `<button type="button" data-t="${k}" class="${k === nrTipo ? 'primary' : 'ghost'}" onclick="nrSetTipo('${k}')">${t}</button>`).join('')}</div>
    <div class="ca-filtro" style="margin:8px 0;"><input type="search" id="nrQ" placeholder="Buscar por nombre, documento, empresa o programa…" value="${nrE(nrFiltro)}" oninput="nrBuscar(this.value)" autocomplete="off">
      <button class="ghost" type="button" onclick="nrFiltro='';document.getElementById('nrQ').value='';nrPintar()">Limpiar</button><span class="ca-filtro-n" id="nrN"></span></div>
    <div class="card" id="nrCuerpo"></div>`;
  nrPintar();
}
