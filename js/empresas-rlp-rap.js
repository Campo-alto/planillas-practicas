/* ============================= DIRECTORIO DE EMPRESAS · RLP y RAP =============================
   Lista de los lugares de práctica que consiguieron los estudiantes de RLP y RAP: empresa, contacto, estudiante, supervisor,
   concepto de la visita y estado. Filtra por tipo, estado y texto; exporta a Excel y PDF. Requiere empresas-rlp-rap-etapa30.sql. */
let erFilas = [];
const ER_ET = { '':'Todos', pendiente:'Esperando visita', apto:'Apto (falta crear acceso)', confirmada:'Con acceso creado', coordinacion:'En coordinación', no_apto:'No apto', devuelta:'Devuelto', descartada:'Cerrado' };
const ER_CONC = { apto:'Apto', condiciones:'Apto con condiciones', no_apto:'No apto' };

async function abrirEmpresasRlpRap(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-emprlprap'); if(!el) return;
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Empresas de RLP y RAP</h2>
    <p class="helptext" style="text-align:justify;">Lugares de práctica que consiguieron los estudiantes de <b>RLP</b> y <b>RAP</b>, con el estudiante, el supervisor que los visita y el concepto de la visita. Con <b>✏ Editar</b> completas o corriges los datos de la empresa (por ejemplo, la dirección). Para crear accesos o decidir casos usa <b>Empresas por confirmar</b>.</p>
    <div class="card">
      <div class="aud-filtros">
        <div class="field"><label>Modalidad</label><select id="erTipo" onchange="erConsultar()"><option value="">RLP y RAP</option><option value="rlp">Solo RLP</option><option value="rap">Solo RAP</option></select></div>
        <div class="field"><label>Estado</label><select id="erEstado" onchange="erConsultar()">${Object.keys(ER_ET).map(k=>`<option value="${k}">${ER_ET[k]}</option>`).join('')}</select></div>
        <div class="field aud-ancho"><label>Buscar (empresa, NIT, estudiante o documento)</label><input type="search" id="erTexto" maxlength="80" onkeydown="if(event.key==='Enter')erConsultar()"></div>
      </div>
      <div class="actions-row" style="justify-content:flex-start;"><button class="ghost" onclick="erConsultar()">Consultar</button>
        <button class="ghost" onclick="erExportar('xlsx')">⬇ Excel</button><button class="ghost" onclick="erExportar('pdf')">⬇ PDF</button></div>
      <div id="erCuenta" class="lista-cuenta"></div>
      <div id="erLista"><p style="color:var(--muted)">Cargando…</p></div>
    </div>`;
  showScreen('screen-admin-emprlprap');
  erConsultar();
}
async function erConsultar(){
  const t = document.getElementById('erLista'); if(!t) return;
  const { data, error } = await sb.rpc('admin_empresas_rlp_rap', { p_tipo: document.getElementById('erTipo').value || null, p_estado: document.getElementById('erEstado').value || null, p_texto: document.getElementById('erTexto').value.trim() || null });
  if(error){ t.innerHTML = '<p style="color:var(--danger)">' + esc(error.message) + ' (¿ejecutaste empresas-rlp-rap-etapa30.sql?)</p>'; return; }
  erFilas = data || [];
  document.getElementById('erCuenta').textContent = erFilas.length + ' lugar(es)' + (erFilas.length >= 1000 ? ' (se muestran los 1000 más recientes)' : '');
  if(!erFilas.length){ t.innerHTML = '<p style="color:var(--muted);font-size:13.5px;">No hay empresas con ese filtro.</p>'; return; }
  t.innerHTML = `<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Empresa</th><th>Tipo</th><th>Contacto</th><th>Correo / teléfono</th><th>Dirección</th><th>Ciudad</th><th>Estudiante</th><th>Supervisor</th><th>Concepto</th><th>Estado</th><th></th></tr></thead><tbody>` +
    erFilas.map((f,i)=>`<tr><td><b>${esc(f.empresa || '(sin nombre)')}</b>${f.nit ? '<br><span class="aud-ref">NIT ' + esc(f.nit) + '</span>' : ''}</td><td>${esc(f.tipo || '')}</td><td>${esc(f.contacto || '—')}</td>
      <td>${esc(f.correo || '—')}${f.telefono ? '<br>' + esc(f.telefono) : ''}</td><td>${esc(f.direccion || '—')}</td><td>${esc(f.ciudad || '—')}</td>
      <td>${esc(f.estudiante || '')}<br><span class="aud-ref">${esc(f.documento)} · ${esc(f.programa || '')}</span></td><td>${esc(f.supervisor || '—')}</td>
      <td>${esc(ER_CONC[f.concepto] || '—')}</td><td>${esc(ER_ET[f.estado] || f.estado)}${f.tiene_acceso ? ' ✔' : ''}</td><td>${f.estado === 'descartada' ? '' : '<button class="ghost" type="button" onclick="erEditar(' + i + ')">✏ Editar</button>'}</td></tr>`).join('') + '</tbody></table></div>';
}
function erExportar(formato){
  if(!erFilas.length){ toast('No hay empresas para exportar', true); return; }
  const head = ['Empresa','NIT','Tipo','Contacto','Correo','Teléfono','Dirección','Ciudad','Estudiante','Documento','Programa','Supervisor','Concepto','Estado','Acceso creado'];
  const rows = erFilas.map(f=>[f.empresa || '', f.nit || '', f.tipo || '', f.contacto || '', f.correo || '', f.telefono || '', f.direccion || '', f.ciudad || '', f.estudiante || '', f.documento, f.programa || '', f.supervisor || '', ER_CONC[f.concepto] || '', ER_ET[f.estado] || f.estado, f.tiene_acceso ? 'Sí' : 'No']);
  if(formato === 'pdf') pdfTablaDescargar({ titulo:'Empresas de RLP y RAP', archivo:'empresas-rlp-rap', head, rows });
  else ieDescargarXlsx('empresas-rlp-rap', head, rows, 'Empresas', 'Empresas de RLP y RAP');
}

/* ---- Editar empresa (requiere editar-empresa-rlp-rap-etapa105.sql; la base valida permiso, largos y correo, y deja auditoría) ---- */
const ER_CAMPOS = [['nombre','Nombre de la empresa'],['nit','NIT'],['contacto','Persona de contacto'],['correo','Correo'],['telefono','Teléfono'],['direccion','Dirección'],['ciudad','Ciudad']];
function erEditar(i){
  const f = erFilas[i]; if(!f) return;
  const prev = document.getElementById('erEdModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'erEdModal'; m.className = 'cor-modal'; m.dataset.id = f.id;
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:640px;"><h3 style="margin:0 0 4px;">Editar empresa</h3>' +
    '<p class="helptext" style="margin:0 0 8px;">Estudiante: <b>' + esc(f.estudiante) + '</b>. Los cambios quedan en la solicitud y en la auditoría. ' +
    (f.tiene_acceso ? '<b>Esta empresa ya tiene acceso creado:</b> cambiar el correo aquí no cambia su usuario de ingreso.' : '') + '</p><div class="field-row">' +
    ER_CAMPOS.map(c=>'<div class="field"><label>' + c[1] + '</label><input id="erEd-' + c[0] + '" maxlength="150" value="' + esc(f[c[0]] || '') + '"' + (c[0] === 'correo' ? ' type="email"' : '') + '></div>').join('') +
    '</div><div id="erEdMsg" style="font-size:13px;margin-top:6px;"></div><div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" type="button" onclick="document.getElementById(\'erEdModal\').remove()">Cancelar</button><button class="primary" id="erEdOk" type="button" onclick="erGuardar()">Guardar cambios</button></div></div>';
  document.body.appendChild(m);
}
async function erGuardar(){
  const m = document.getElementById('erEdModal'), msg = document.getElementById('erEdMsg'), ok = document.getElementById('erEdOk'), p = {};
  ER_CAMPOS.forEach(c=>{ p[c[0]] = (document.getElementById('erEd-' + c[0]).value || '').trim(); });
  ok.disabled = true; msg.innerHTML = '<span style="color:var(--muted)">Guardando…</span>';
  const { error } = await sb.rpc('admin_lugar_datos_editar', { p_lugar: m.dataset.id, p_datos: p });
  if(error){ ok.disabled = false; msg.innerHTML = '<span style="color:var(--danger)">' + esc(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste editar-empresa-rlp-rap-etapa105.sql?)' : '') + '</span>'; return; }
  m.remove(); if(typeof toast === 'function') toast('Empresa actualizada'); erConsultar();
}
