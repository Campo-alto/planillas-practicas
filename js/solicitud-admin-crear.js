/* ===== SOLICITUDES DE PRÁCTICA: el personal crea la solicitud de un estudiante y sube sus documentos =====
   Requiere solicitud-admin-crear-etapa135.sql. Va en js/ y se carga en administrador.html DESPUÉS de solicitudes-practica.js y solicitud-continuar.js.
   1) Botón «➕ Crear solicitud para un estudiante» en la bandeja.  2) En el detalle de una solicitud «En revisión»: subir el PDF de cada documento por el estudiante.
   Todo se valida en el servidor (permiso «Estudiantes registrados») y queda en auditoría. */
const sacE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function sacCerrar(){ const m = document.getElementById('sacModal'); if(m) m.remove(); }
function sacModal(html){
  sacCerrar(); const m = document.createElement('div'); m.id = 'sacModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:600px;max-height:90vh;overflow:auto;">' + html + '</div>';
  m.addEventListener('click', e=>{ if(e.target === m) sacCerrar(); }); document.body.appendChild(m);
}
function sacMsg(t, ok){ const m = document.getElementById('sacMsg'); if(m) m.innerHTML = '<span style="color:' + (ok ? '#2E7D4F' : 'var(--danger)') + '">' + sacE(t) + '</span>'; }

(function(){
  if(typeof abrirSolicitudesPractica !== 'function') return;
  const _ab = abrirSolicitudesPractica;
  abrirSolicitudesPractica = async function(){
    const r = await _ab.apply(this, arguments);
    const el = document.getElementById('screen-admin-solprac');
    if(el && !document.getElementById('sacBtn') && (typeof puede !== 'function' || puede('est_registrados'))){
      const h = el.querySelector('h2'); if(h) h.insertAdjacentHTML('afterend', '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" id="sacBtn" onclick="sacAbrir()">➕ Crear solicitud para un estudiante</button></div>');
    }
    return r;
  };
  if(typeof spaPintarDetalle === 'function'){
    const _pd = spaPintarDetalle;
    spaPintarDetalle = function(){
      _pd.apply(this, arguments);
      const el = document.getElementById('screen-admin-solprac-det'), d = spaDet;
      if(!el || !d || !d.solicitud || !['enviada', 'devuelta', 'borrador'].includes(d.solicitud.estado)) return;
      if(typeof puede === 'function' && !puede('est_registrados')) return;
      const filas = (d.requisitos || []).map(r=>{
        const bloqueado = r.doc && r.doc.estado === 'ok';
        return '<tr><td><b>' + sacE(r.nombre) + '</b><div class="aud-ref">' + (r.obligatorio ? 'Obligatorio' : 'Opcional') + ' · máx. ' + sacE(r.max_mb) + ' MB</div></td><td>' +
          (r.doc ? sacE(r.doc.nombre_archivo) : '<span style="color:var(--danger)">Sin archivo</span>') + '</td><td>' +
          (bloqueado ? '✔ Aprobado' : '<label class="ghost" style="cursor:pointer;padding:5px 10px;border-radius:8px;border:1px solid #bbb;display:inline-block;font-size:12px;">⬆ ' + (r.doc ? 'Reemplazar' : 'Subir PDF') +
            '<input type="file" accept="application/pdf,.pdf" style="display:none" data-r="' + sacE(r.id) + '" onchange="sacSubir(this)"></label>') + '</td></tr>';
      }).join('');
      if(!filas) return;
      el.insertAdjacentHTML('beforeend', '<div class="card" style="margin-top:10px;"><div class="section-bar deep">Subir documentos en nombre del estudiante</div>' +
        '<p class="helptext">Sube el PDF de cada documento que el estudiante entregó por otro medio. Luego apruébalo con ✔ en la tabla de arriba.</p>' +
        '<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="sacHeredar()">♻ Traer documentos de solicitudes anteriores</button></div>' +
        '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Documento</th><th>Archivo</th><th></th></tr></thead><tbody>' + filas + '</tbody></table></div></div>');
    };
  }
})();

async function sacSubir(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  if(!/\.pdf$/i.test(f.name)){ toast('El archivo debe ser un PDF', true); inp.value = ''; return; }
  const b64 = await new Promise((ok, mal)=>{ const r = new FileReader(); r.onerror = ()=>mal(new Error('No se pudo leer el archivo')); r.onload = ()=>{ const s = String(r.result || ''); ok(s.slice(s.indexOf(',') + 1)); }; r.readAsDataURL(f); }).catch(e=>{ toast(e.message, true); return null; });
  if(!b64) return;
  const { error } = await sb.rpc('admin_sol_pr_subir', { p_id: spaDet.solicitud.id, p_requisito: inp.dataset.r, p_nombre: f.name, p_base64: b64 });
  if(error){ toast(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste solicitud-admin-crear-etapa135.sql?)' : ''), true); inp.value = ''; return; }
  toast('Documento subido. Ahora apruébalo con ✔.'); spaDetalle(spaDet.solicitud.id);
}

function sacAbrir(){
  sacModal('<h3 style="margin:0 0 4px;">Crear solicitud para un estudiante</h3>' +
    '<p class="helptext" style="margin:0 0 8px;">Úsalo para estudiantes sin modalidad (por ejemplo, tras archivar su primera práctica). La solicitud queda «En revisión» con sus datos anteriores; luego subes sus documentos y sigues el proceso normal.</p>' +
    '<div class="field"><label>Buscar estudiante (documento o nombre)</label><input id="sacQ" placeholder="Mínimo 3 caracteres"></div>' +
    '<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="sacBuscar()">Buscar</button></div><div id="sacLista"></div><div id="sacForm"></div><div id="sacMsg" style="min-height:18px;margin:6px 0;"></div>');
  document.getElementById('sacQ').addEventListener('keydown', e=>{ if(e.key === 'Enter') sacBuscar(); });
}
async function sacBuscar(){
  const q = document.getElementById('sacQ').value.trim(), l = document.getElementById('sacLista');
  if(q.length < 3){ l.innerHTML = '<span class="helptext">Escribe al menos 3 caracteres.</span>'; return; }
  const { data, error } = await sb.rpc('admin_planilla_buscar', { p_texto: q });
  if(error){ l.innerHTML = '<span style="color:var(--danger)">' + sacE(error.message) + '</span>'; return; }
  l.innerHTML = data.length ? data.map(s=>'<button class="ghost" style="margin:3px;" data-d="' + sacE(s.documento) + '" onclick="sacElegir(this.dataset.d)">' + sacE(s.nombre) + ' · ' + sacE(s.documento) + ' <span class="aud-ref">' + sacE(s.modalidad || 'sin modalidad') + '</span></button>').join('') : '<span class="helptext">No se encontró ningún estudiante.</span>';
}
let sacDoc = '';
async function sacElegir(doc){
  const { data: d, error } = await sb.rpc('admin_cm_estado', { p_documento: doc });
  if(error){ sacMsg(error.message + ' (¿ejecutaste cambio-modalidad-semestre-etapa132.sql?)'); return; }
  sacDoc = doc;
  document.getElementById('sacForm').innerHTML = '<div class="card" style="margin-top:8px;"><b>' + sacE(d.nombre) + '</b> · ' + sacE(d.documento) + '<br><span class="aud-ref">Modalidad actual: ' + sacE(d.modalidad || 'ninguna') + ' · semestre ' + sacE(d.semestre || '—') + '</span>' +
    (d.modalidad ? '<div class="note-box" style="margin:8px 0;">Este estudiante todavía tiene la modalidad «' + sacE(d.modalidad) + '». Si es una segunda práctica, primero archívala en «Segunda práctica» de su ficha (o usa «Cambios de modalidad»).</div>' : '') +
    '<div class="field"><label>Modalidad solicitada *</label><select id="sacMod"><option value="">Elige…</option>' + (d.modalidades || []).map(n=>'<option value="' + sacE(n) + '">' + sacE(n) + '</option>').join('') + '</select></div>' +
    '<div class="field"><label>Motivo *</label><input id="sacMot" maxlength="300" placeholder="Ej.: Segunda práctica autorizada por coordinación"></div>' +
    '<div class="field"><label>¿Quién completa los documentos?</label><select id="sacQuien"><option value="est">El estudiante: ya conserva lo que entregó antes y sube solo lo pendiente (se le avisa)</option><option value="adm">El personal: la solicitud queda «En revisión» y los subo yo</option></select></div>' +
    '<label class="lista-chk"><input type="checkbox" id="sacSem"> Caso excepcional: omitir la regla de semestre</label>' +
    '<div class="actions-row"><button class="ghost" onclick="sacCerrar()">Cancelar</button><button class="primary" onclick="sacCrear()">Crear solicitud</button></div></div>';
}
async function sacCrear(){
  const m = document.getElementById('sacMod').value, mot = document.getElementById('sacMot').value.trim(), sk = document.getElementById('sacSem').checked;
  if(!m){ sacMsg('Elige la modalidad.'); return; } if(mot.length < 5){ sacMsg('Escribe el motivo (mínimo 5 letras).'); return; }
  sacMsg('Creando…', true);
  const { data, error } = await sb.rpc('admin_sol_pr_crear', { p_documento: sacDoc, p_modalidad: m, p_motivo: mot, p_saltar_semestre: sk, p_para_estudiante: document.getElementById('sacQuien').value === 'est' });
  if(error){ sacMsg(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste solicitud-admin-crear-etapa135.sql?)' : '')); return; }
  sacCerrar(); toast('Solicitud creada. Documentos conservados: ' + data.conservados + ' · obligatorios pendientes: ' + data.pendientes + (data.para_estudiante ? ' (el estudiante completará los que faltan)' : ''));
  spaDetalle(data.id);
}

async function sacHeredar(){
  const { data, error } = await sb.rpc('admin_sol_pr_heredar', { p_id: spaDet.solicitud.id });
  if(error){ toast(error.message + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste documentos-heredados-etapa136.sql?)' : ''), true); return; }
  toast(data.documentos ? data.documentos + ' documento(s) traído(s) de solicitudes anteriores.' : 'No había documentos anteriores para traer.'); spaDetalle(spaDet.solicitud.id);
}
