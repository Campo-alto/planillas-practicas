/* ============================= ASIGNACIÓN DE PRÁCTICAS (empresas, cupos) ============================= */
function esc(s){
  return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function errMsg(e){ return (e && e.message) ? e.message.replace(/^.*?(Este|Ya|No |La |Cupo|Estudiante|Esta)/,'$1') : 'Error'; }

/* ---------- ADMINISTRADOR: empresas y cupos ---------- */
let empresasCache = [];
let editingEmpresaId = null;
let asignacionesCache = [];
let accesosCache = [];   // usuarios de acceso con rol empresa

function showEmpresasTab(tab){
  ['datos','asig','acceso'].forEach(t=>{
    document.getElementById('empPane-'+t).style.display = t===tab ? '' : 'none';
    document.getElementById('empTab-'+t).classList.toggle('active', t===tab);
  });
  if(tab==='acceso') renderAccesosEmpresa();
}

const CATEGORIAS_EMPRESA = [
  { id:'practica_no_remunerada', nombre:'Prácticas no remuneradas', corto:'Prácticas no remuneradas' },
  { id:'contrato_aprendizaje', nombre:'Contrato de aprendizaje', corto:'Contrato de aprendizaje' },
  { id:'reconocimiento_aprendizajes_previos', nombre:'Reconocimiento de aprendizajes previos', corto:'Aprendizajes previos' },
  { id:'reconocimiento_lugar_practica', nombre:'Reconocimiento de lugar de prácticas', corto:'Lugar de prácticas' }
];
let filtroCategoriaEmpresa = 'todas';
function nombreCategoria(id){ const c = CATEGORIAS_EMPRESA.find(x=>x.id===id); return c ? c.nombre : id; }
function esModalidadPNR(m){
  const x = MODALIDADES.find(y=>y.nombre===m);
  return x ? !!x.es_pnr : /no remunerada/i.test(m||'');
}
// Agrega el selector de categoría al formulario si el HTML no lo trae
function asegurarCampoCategoria(){
  if(document.getElementById('empCategoria')) return;
  const nom = document.getElementById('empNombre'); if(!nom) return;
  const f = document.createElement('div'); f.className = 'field';
  f.innerHTML = '<label>Categoría de la empresa</label><select id="empCategoria">'+
    CATEGORIAS_EMPRESA.map(c=>'<option value="'+c.id+'">'+c.nombre+'</option>').join('')+'</select>';
  nom.closest('.field').insertAdjacentElement('afterend', f);
}
function asegurarCampoRequisitos(){
  if(document.getElementById('empRequisitos')) return;
  const c = document.getElementById('empContacto'); if(!c) return;
  const row = c.closest('.field-row');
  const f = document.createElement('div'); f.className = 'field'; f.style.gridColumn = '1 / -1';
  f.innerHTML = '<label>Requisitos de la empresa (aparecen en la carta de presentación del estudiante)</label>'+
    '<textarea id="empRequisitos" rows="3" maxlength="1500" placeholder="Ej. Uniforme blanco, hoja de vida formato Campoalto, fotocopia del documento, certificado de la EPS…"></textarea>';
  row.appendChild(f);
}
function setFiltroCategoria(id){ filtroCategoriaEmpresa = id; renderEmpresasListHtml(); }

async function renderEmpresasCupos(){
  asegurarCampoCategoria(); asegurarCampoRequisitos();
  if(!requireSupabase()) return;
  await loadProgramas();
  const el = document.getElementById('empresasList');
  el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Cargando…</p>';
  try{
    const [rEmp, rAcc, rCa] = await Promise.all([
      sb.from('empresas_practica')
        .select('*, cupos_empresa(id,programa,jornada,cupos_total,cupos_ocupados,fecha_inicio,fecha_fin,horario,dias,funciones)')
        .order('nombre', { ascending: true }),
      sb.rpc('admin_list_role_accounts').then(r=>r, ()=>({ data:null })),
      sb.rpc('admin_ca_empresas').then(r=>r, ()=>({ data:null }))
    ]);
    if(rEmp.error) throw rEmp.error;
    empresasCache = rEmp.data || [];
    accesosCache = (rAcc.data || []).filter(u=>u.role==='empresa');
    caPorFicha = {};
    (rCa.data || []).forEach(c=>{ if(c.empresa_practica_id) caPorFicha[c.empresa_practica_id] = c; });
    renderEmpresasListHtml();
  }catch(e){ console.error(e); el.innerHTML = '<p style="color:var(--danger);font-size:13px;">No se pudo cargar: '+esc(e.message)+'</p>'; }
  renderAsignacionesAdmin();
}
var caPorFicha = {};
function caChipFicha(emp){
  const c = caPorFicha[emp.id]; if(!c) return '';
  const est = c.estado==='aprobada' ? 'aprobada' : (c.estado==='pendiente' ? 'pendiente de aprobación' : 'rechazada');
  return '<br><span class="pill" style="background:#EEF3E4;color:#3B5B16;">Contrato de aprendizaje · '+est+' · '+c.ofertas+' solicitud(es) · '+c.contratados+' contratado(s)</span>';
}
function empDatosTabla(emp){
  const c = caPorFicha[emp.id];
  const est = c ? (c.estado==='aprobada' ? 'Aprobada' : (c.estado==='pendiente' ? 'Pendiente de aprobación' : 'Rechazada')) : '';
  const col = (t, v, cls)=>'<th'+(cls?' class="'+cls+'"':'')+'>'+t+'</th>';
  const heads = [['NIT'],['Dirección'],['Ciudad'],['Teléfono'],['Correo'],['Contacto']];
  const vals = [emp.nit, emp.direccion, emp.ciudad, emp.telefono, emp.correo, emp.contacto];
  let h = heads.map(x=>'<th>'+x[0]+'</th>').join(''), r = vals.map(v=>'<td>'+(v?esc(v):'<span style="color:var(--muted)">—</span>')+'</td>').join('');
  if(c){
    h += '<th>Contrato de aprendizaje</th><th class="cp-c">Solicitudes</th><th class="cp-c">Contratados</th>';
    r += '<td><span class="pill" style="background:#EEF3E4;color:#3B5B16;">'+est+'</span></td><td class="cp-c">'+c.ofertas+'</td><td class="cp-c">'+c.contratados+'</td>';
  }
  return '<div class="cupos-wrap emp-datos"><table class="cupos-table"><thead><tr>'+h+'</tr></thead><tbody><tr>'+r+'</tr></tbody></table></div>';
}
var filtroEmpTexto = '', filtroEmpPrograma = '';
function empNormTxt(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function asegurarFiltroEmpresas(){
  const el = document.getElementById('empresasList'); if(!el) return;
  let bar = document.getElementById('empFiltroBar');
  if(!bar){
    bar = document.createElement('div'); bar.id = 'empFiltroBar'; bar.className = 'lista-top';
    bar.innerHTML = '<input type="search" id="empFiltroTxt" class="lista-busca" placeholder="🔎 Buscar por nombre de empresa, NIT o ciudad…" oninput="filtroEmpTexto=this.value;renderEmpresasListHtml()">' +
      '<select id="empFiltroProg" style="max-width:340px;" onchange="filtroEmpPrograma=this.value;renderEmpresasListHtml()"></select>' +
      '<button class="ghost" onclick="limpiarFiltrosEmpresas()">Limpiar filtros</button>';
    el.parentNode.insertBefore(bar, el);
  }
  const sel = document.getElementById('empFiltroProg');
  const nombres = new Set((programasCache||[]).map(p=>p.nombre));
  (empresasCache||[]).forEach(e=>(e.cupos_empresa||[]).forEach(c=>nombres.add(c.programa)));
  const lista = [...nombres].sort((a,b)=>a.localeCompare(b));
  sel.innerHTML = '<option value="">Todos los programas</option>' + lista.map(n=>'<option value="'+escapeAttr(n)+'"'+(n===filtroEmpPrograma?' selected':'')+'>'+esc(n)+'</option>').join('');
}
function limpiarFiltrosEmpresas(){
  filtroEmpTexto = ''; filtroEmpPrograma = '';
  const t = document.getElementById('empFiltroTxt'); if(t) t.value = '';
  renderEmpresasListHtml();
}
function renderEmpresasListHtml(){
  const el = document.getElementById('empresasList');
  asegurarFiltroEmpresas();
  if(empresasCache.length===0){ el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Todavía no hay empresas registradas.</p>'; return; }
  const cuentaCat = id => empresasCache.filter(e=>(e.categoria||'practica_no_remunerada')===id).length;
  const filtros = '<div class="tabs" style="margin-bottom:12px;">'+
    '<button class="tab '+(filtroCategoriaEmpresa==='todas'?'active':'')+'" onclick="setFiltroCategoria(\'todas\')">Todas ('+empresasCache.length+')</button>'+
    CATEGORIAS_EMPRESA.map(c=>'<button class="tab '+(filtroCategoriaEmpresa===c.id?'active':'')+'" onclick="setFiltroCategoria(\''+c.id+'\')">'+c.corto+' ('+cuentaCat(c.id)+')</button>').join('')+'</div>';
  const q = empNormTxt(filtroEmpTexto).trim();
  const visibles = empresasCache.filter(e=>
    (filtroCategoriaEmpresa==='todas' || (e.categoria||'practica_no_remunerada')===filtroCategoriaEmpresa) &&
    (!q || empNormTxt([e.nombre, e.nit, e.ciudad, e.contacto].join(' ')).includes(q)) &&
    (!filtroEmpPrograma || (e.cupos_empresa||[]).some(c=>c.programa===filtroEmpPrograma)));
  if(visibles.length===0){ el.innerHTML = filtros + '<p style="color:var(--muted);font-size:13px;">No hay empresas que coincidan con los filtros.</p>'; return; }
  const progOpts = (programasCache||[]).map(p=>`<option value="${esc(p.nombre)}">${esc(p.nombre)}</option>`).join('');
  const jorOpts = JORNADAS.map(j=>`<option value="${j}">${j}</option>`).join('');
  const tarjetas = visibles.map(emp=>{
    const esPNR = (emp.categoria||'practica_no_remunerada')==='practica_no_remunerada';
    const cupos = (emp.cupos_empresa||[]).slice().sort((a,b)=> a.programa.localeCompare(b.programa) || a.jornada.localeCompare(b.jornada));
    const rows = cupos.map(c=>{
      const disp = c.cupos_total - c.cupos_ocupados;
      const cls = disp<=0 ? 'cupo-chip cupo-0' : (disp<=1 ? 'cupo-chip cupo-low' : 'cupo-chip cupo-ok');
      return `<tr>
        <td class="cp-prog"><b>${esc(c.programa)}</b></td>
        <td><span class="cupo-jor">${esc(c.jornada)}</span></td>
        <td class="cp-c"><input type="number" min="${c.cupos_ocupados}" max="500" value="${c.cupos_total}" class="cp-in cp-num" onchange="actualizarCupoTotal('${c.id}', this.value)"></td>
        <td class="cp-c">${c.cupos_ocupados}</td>
        <td class="cp-c"><span class="${cls}">${disp}</span></td>
        <td><input type="date" class="cp-in" value="${esc(c.fecha_inicio||'')}" onchange="actualizarCupoCampo('${c.id}','fecha_inicio',this.value)"></td>
        <td><input type="date" class="cp-in" value="${esc(c.fecha_fin||'')}" onchange="actualizarCupoCampo('${c.id}','fecha_fin',this.value)"></td>
        <td><input type="text" class="cp-in cp-txt" maxlength="60" value="${esc(c.horario||'')}" placeholder="08:00 A 17:00" onchange="actualizarCupoCampo('${c.id}','horario',this.value)"></td>
        <td><input type="text" class="cp-in cp-txt" maxlength="80" value="${esc(c.dias||'')}" placeholder="MIERCOLES" onchange="actualizarCupoCampo('${c.id}','dias',this.value)"></td>
        <td><textarea class="cp-in cp-fun" rows="2" maxlength="1500" placeholder="Funciones que desempeñará el estudiante…" onchange="actualizarCupoCampo('${c.id}','funciones',this.value)">${esc(c.funciones||'')}</textarea></td>
        <td class="cp-c"><button class="danger cp-del" title="Quitar este cupo" onclick="eliminarCupo('${c.id}')">Quitar</button></td>
      </tr>`;
    }).join('');
    const tabla = cupos.length ? `<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Programa</th><th>Jornada</th><th class="cp-c">Cupos</th><th class="cp-c">Ocupados</th><th class="cp-c">Disponibles</th><th>Inicio</th><th>Fin</th><th>Horario</th><th>Días</th><th>Funciones del estudiante</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : '<p style="color:var(--muted);font-size:13px;">Esta empresa todavía no tiene cupos.</p>';
    return `<div class="card" style="${emp.activa?'':'opacity:.65;'}">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
        <div>
          <b style="font-size:17px;">${esc(emp.nombre)}</b> <span class="pill" style="background:#E6F1F0;color:var(--deep);">${esc(nombreCategoria(emp.categoria||'practica_no_remunerada'))}</span> ${emp.activa?'':'<span class="pill" style="background:#F6E3E0;color:var(--danger);">Inactiva</span>'}
        </div>
        <div class="emp-acciones">
          <button class="ghost" onclick="gestionarAcceso('${emp.id}')">${tieneAcceso(emp)?'🔑 Acceso creado':'🔑 Crear acceso'}</button>
          <button class="ghost" onclick="editarEmpresa('${emp.id}')">✏️ Editar</button>
          <button class="ghost" onclick="toggleEmpresaActiva('${emp.id}', ${!emp.activa})">${emp.activa?'⏸ Desactivar':'▶ Activar'}</button>
          <button class="danger" onclick="eliminarEmpresa('${emp.id}')">🗑 Eliminar</button>
        </div>
      </div>
      ${empDatosTabla(emp)}
      ${esPNR ? `<div style="margin-top:12px;">${tabla}</div>
      <div class="field-row" style="margin-top:10px;align-items:end;">
        <div class="field"><label>Programa</label><select id="cupoProg-${emp.id}">${progOpts}</select></div>
        <div class="field"><label>Jornada</label><select id="cupoJor-${emp.id}">${jorOpts}</select></div>
        <div class="field"><label>Cupos</label><input type="number" min="0" max="500" id="cupoNum-${emp.id}" value="1"></div>
        <div class="field"><label>Fecha inicio</label><input type="date" id="cupoIni-${emp.id}"></div>
        <div class="field"><label>Fecha finalización</label><input type="date" id="cupoFin-${emp.id}"></div>
        <div class="field"><label>Horario</label><input type="text" maxlength="60" id="cupoHor-${emp.id}" placeholder="08:00 A 17:00"></div>
        <div class="field"><label>Días (jornada en la carta)</label><input type="text" maxlength="80" id="cupoDia-${emp.id}" placeholder="MIERCOLES"></div>
        <div class="field" style="grid-column:1 / -1;"><label>Funciones que desempeñará el estudiante (aparecen en la carta y al elegir la vacante)</label><textarea id="cupoFun-${emp.id}" rows="3" maxlength="1500" placeholder="Ej. Apoyo en toma de signos vitales, organización de historias clínicas, atención al usuario…"></textarea></div>
        <div class="field"><button class="primary" onclick="agregarCupo('${emp.id}')">Agregar cupos</button></div>
      </div>` : `<p style="margin:12px 0 0;color:var(--muted);font-size:13px;">Esta categoría no maneja cupos ni fechas de inscripción: solo aplican a prácticas no remuneradas.</p>`}
    </div>`;
  });
  if(empSelId && !visibles.some(e=>String(e.id)===String(empSelId))) empSelId = null;
  if(empSelId){
    const i = visibles.findIndex(e=>String(e.id)===String(empSelId));
    el.innerHTML = filtros + '<div style="margin:0 0 10px;"><button class="ghost" onclick="empVolverLista()">← Volver a la lista de empresas</button></div>' + tarjetas[i];
  } else {
    el.innerHTML = filtros + empListaTabla(visibles);
  }
}
var empSelId = null;
function empSeleccionar(id){ empSelId = id; renderEmpresasListHtml(); try{ window.scrollTo({top:0,behavior:'smooth'}); }catch(_){} }
function empVolverLista(){ empSelId = null; renderEmpresasListHtml(); }
function empListaTabla(lista){
  const filas = lista.map(e=>{
    const c = caPorFicha[e.id];
    const ct = c ? (c.estado==='aprobada' ? 'Aprobada' : (c.estado==='pendiente' ? 'Pendiente' : 'Rechazada')) : '—';
    return '<tr class="emp-fila" tabindex="0" onclick="empSeleccionar(\''+e.id+'\')" onkeydown="if(event.key===\'Enter\')empSeleccionar(\''+e.id+'\')" style="'+(e.activa?'':'opacity:.65;')+'">'+
      '<td class="cp-prog"><b>'+esc(e.nombre)+'</b></td>'+
      '<td>'+esc(nombreCategoria(e.categoria||'practica_no_remunerada'))+'</td>'+
      '<td>'+(e.nit?esc(e.nit):'—')+'</td><td>'+(e.ciudad?esc(e.ciudad):'—')+'</td><td>'+(e.telefono?esc(e.telefono):'—')+'</td>'+
      '<td>'+ct+'</td>'+
      '<td>'+(tieneAcceso(e)?'🔑 Sí':'Sin acceso')+'</td>'+
      '<td>'+(e.activa?'Activa':'<span class="pill" style="background:#F6E3E0;color:var(--danger);">Inactiva</span>')+'</td>'+
      '<td class="emp-ver">Ver ›</td></tr>';
  }).join('');
  return '<p class="helptext" style="margin:0 0 8px;">'+lista.length+' empresa(s). Haz clic en una para ver y manejar sus datos.</p>'+
    '<div class="cupos-wrap"><table class="cupos-table emp-lista"><thead><tr><th>Empresa</th><th>Categoría</th><th>NIT</th><th>Ciudad</th><th>Teléfono</th><th>Contrato de aprendizaje</th><th>Acceso</th><th>Estado</th><th></th></tr></thead><tbody>'+filas+'</tbody></table></div>';
}
function limpiarFormEmpresa(){
  editingEmpresaId = null;
  ['empNombre','empNit','empDireccion','empCiudad','empTelefono','empCorreo','empContacto'].forEach(id=>document.getElementById(id).value='');
  const cs = document.getElementById('empCategoria'); if(cs) cs.value = 'practica_no_remunerada';
  const rq = document.getElementById('empRequisitos'); if(rq) rq.value = '';
  document.getElementById('empSaveBtn').textContent = 'Guardar empresa';
  document.getElementById('empCancelBtn').style.display = 'none';
  document.getElementById('empresaMsg').innerHTML = '';
}
function editarEmpresa(id){
  const e = empresasCache.find(x=>x.id===id); if(!e) return;
  editingEmpresaId = id;
  document.getElementById('empNombre').value = e.nombre||'';
  document.getElementById('empNit').value = e.nit||'';
  document.getElementById('empDireccion').value = e.direccion||'';
  document.getElementById('empCiudad').value = e.ciudad||'';
  document.getElementById('empTelefono').value = e.telefono||'';
  document.getElementById('empCorreo').value = e.correo||'';
  document.getElementById('empContacto').value = e.contacto||'';
  asegurarCampoCategoria(); asegurarCampoRequisitos(); document.getElementById('empCategoria').value = e.categoria || 'practica_no_remunerada';
  document.getElementById('empRequisitos').value = e.requisitos || '';
  document.getElementById('empSaveBtn').textContent = 'Actualizar empresa';
  document.getElementById('empCancelBtn').style.display = '';
  document.getElementById('empresaMsg').innerHTML = '<span style="color:var(--muted)">Editando '+esc(e.nombre)+'.</span>';
  window.scrollTo(0,0);
}
async function guardarEmpresa(){
  if(!requireSupabase()) return;
  const msg = document.getElementById('empresaMsg');
  const row = {
    nombre: val('empNombre'), nit: val('empNit'), direccion: val('empDireccion'), ciudad: val('empCiudad'),
    telefono: val('empTelefono'), correo: val('empCorreo'), contacto: val('empContacto'),
    categoria: (document.getElementById('empCategoria')||{}).value || 'practica_no_remunerada',
    requisitos: ((document.getElementById('empRequisitos')||{}).value || '').trim().slice(0,1500)
  };
  if(row.nombre.length < 2){ msg.innerHTML = '<span style="color:var(--danger)">Escribe el nombre de la empresa.</span>'; return; }
  try{
    let error;
    if(editingEmpresaId){
      // una sola función guarda la ficha y, si es de contrato de aprendizaje, también esa empresa y su correo de ingreso
      ({ error } = await sb.rpc('admin_empresa_actualizar', { p_id: editingEmpresaId, p_datos: row }));
      if(error && /does not exist|Could not find/i.test(error.message)) error = { message: error.message + ' (¿ejecutaste editar-empresa-etapa38.sql en Supabase?)' };
    }
    else ({ error } = await sb.from('empresas_practica').insert(row));
    if(error) throw error;
    const era = editingEmpresaId;
    limpiarFormEmpresa();
    document.getElementById('empresaMsg').innerHTML = '<span style="color:var(--teal-dark)">'+(era?'Empresa actualizada.':'Empresa guardada. Ahora agrégale sus cupos.')+'</span>';
    renderEmpresasCupos();
  }catch(e){ console.error(e); msg.innerHTML = '<span style="color:var(--danger)">Error: '+esc(e.message)+'</span>'; }
}
async function toggleEmpresaActiva(id, activa){
  const { error } = await sb.from('empresas_practica').update({ activa }).eq('id', id);
  if(error){ toast('No se pudo cambiar: '+error.message, true); return; }
  renderEmpresasCupos();
}
async function eliminarEmpresa(id){
  if(!confirm('¿Eliminar esta empresa y todos sus cupos? Si tiene estudiantes asignados o con historial, no se podrá eliminar (desactívala en su lugar).')) return;
  const { error } = await sb.from('empresas_practica').delete().eq('id', id);
  if(error){ toast('No se pudo eliminar (¿tiene asignaciones?). Desactívala en su lugar.', true); return; }
  toast('Empresa eliminada'); renderEmpresasCupos();
}
async function agregarCupo(empresaId){
  const programa = document.getElementById('cupoProg-'+empresaId).value;
  const jornada = document.getElementById('cupoJor-'+empresaId).value;
  const cupos_total = parseInt(document.getElementById('cupoNum-'+empresaId).value, 10);
  if(!programa){ toast('Primero crea programas en el módulo Programas', true); return; }
  if(isNaN(cupos_total) || cupos_total < 0 || cupos_total > 500){ toast('Cupos debe estar entre 0 y 500', true); return; }
  const ini = document.getElementById('cupoIni-'+empresaId).value || null, fin = document.getElementById('cupoFin-'+empresaId).value || null;
  if(ini && fin && fin < ini){ toast('La fecha de finalización no puede ser anterior a la de inicio', true); return; }
  const { error } = await sb.from('cupos_empresa').insert({ empresa_id: empresaId, programa, jornada, cupos_total, fecha_inicio: ini, fecha_fin: fin,
    horario: document.getElementById('cupoHor-'+empresaId).value.trim(), dias: document.getElementById('cupoDia-'+empresaId).value.trim(),
    funciones: (document.getElementById('cupoFun-'+empresaId)||{value:''}).value.trim() });
  if(error){ toast(error.code==='23505' ? 'Ya existe ese programa y jornada para esta empresa: edita el número de cupos.' : 'Error: '+error.message, true); return; }
  toast('Cupos agregados'); renderEmpresasCupos();
}
async function actualizarCupoCampo(id, campo, valor){
  const v = (campo==='fecha_inicio' || campo==='fecha_fin') ? (valor || null) : String(valor||'').trim();
  const { error } = await sb.from('cupos_empresa').update({ [campo]: v }).eq('id', id);
  if(error){ toast(error.message.includes('cupos_fechas_ok') ? 'La fecha de finalización no puede ser anterior a la de inicio' : 'No se pudo guardar: '+error.message, true); renderEmpresasCupos(); return; }
  toast('Guardado');
}
async function actualizarCupoTotal(id, value){
  const n = parseInt(value, 10);
  if(isNaN(n) || n < 0 || n > 500){ toast('Cupos debe estar entre 0 y 500', true); renderEmpresasCupos(); return; }
  const { error } = await sb.from('cupos_empresa').update({ cupos_total: n }).eq('id', id);
  if(error){ toast('No puedes dejar menos cupos que los ya ocupados.', true); }
  else toast('Cupos actualizados');
  renderEmpresasCupos();
}
async function eliminarCupo(id){
  if(!confirm('¿Quitar este cupo? Solo se puede si nunca ha sido asignado.')) return;
  const { error } = await sb.from('cupos_empresa').delete().eq('id', id);
  if(error){ toast('No se puede quitar: ya tiene asignaciones. Déjalo en 0 cupos.', true); return; }
  toast('Cupo quitado'); renderEmpresasCupos();
}

/* Filtro de la lista de asignaciones (pestaña «Asignaciones» de Empresas y cupos).
   Busca por número de documento, apellidos o nombres (sin importar tildes, mayúsculas ni el orden de las palabras).
   Es solo de consulta en pantalla: filtra los datos que el administrador ya cargó con admin_list_asignaciones. */
var asigFTxt = '', asigFEst = '';
function asigFNorm(t){ return String(t==null?'':t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(); }
function asigFBarra(){
  const lista = document.getElementById('asignacionesList');
  if(!lista || document.getElementById('asigFBarra')) return;
  lista.insertAdjacentHTML('beforebegin',
    '<div id="asigFBarra" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px;">'+
      '<input type="search" id="asigFTxt" placeholder="Buscar por documento, apellidos o nombres…" autocomplete="off" '+
        'style="flex:1 1 260px;min-width:200px;padding:8px 10px;border:1px solid var(--line,#ccc);border-radius:8px;font-size:14px;" oninput="asigFAplicar()">'+
      '<select id="asigFEst" onchange="asigFAplicar()" style="padding:8px 10px;border:1px solid var(--line,#ccc);border-radius:8px;font-size:14px;">'+
        '<option value="">Todas</option><option value="activa">Activas</option><option value="liberada">Liberadas</option></select>'+
      '<button class="ghost" type="button" style="padding:6px 10px;font-size:12px;" onclick="asigFLimpiar()">Limpiar</button>'+
      '<span id="asigFCont" style="color:var(--muted);font-size:12.5px;"></span>'+
    '</div>');
  document.getElementById('asigFTxt').value = asigFTxt;
  document.getElementById('asigFEst').value = asigFEst;
}
function asigFAplicar(){
  const t = document.getElementById('asigFTxt'), e = document.getElementById('asigFEst');
  asigFTxt = t ? t.value : ''; asigFEst = e ? e.value : '';
  asigFPintar();
}
function asigFLimpiar(){
  asigFTxt = ''; asigFEst = '';
  const t = document.getElementById('asigFTxt'), e = document.getElementById('asigFEst');
  if(t) t.value = ''; if(e) e.value = '';
  asigFPintar();
  if(t) t.focus();
}
function asigFLista(){
  const palabras = asigFNorm(asigFTxt).split(' ').filter(Boolean);
  return asignacionesCache.filter(a=>{
    if(asigFEst && a.estado !== asigFEst) return false;
    if(!palabras.length) return true;
    const doc = String(a.documento||'').toLowerCase();
    const nom = asigFNorm(a.estudiante);
    return palabras.every(w=>{
      const wd = /^[0-9.\-]+$/.test(w) ? w.replace(/[.\-]/g,'') : null;   // 1.011.100.264 también sirve
      return nom.indexOf(w) !== -1 || (wd ? (wd !== '' && doc.indexOf(wd) !== -1) : doc.indexOf(w) !== -1);
    });
  });
}
function asigFPintar(){
  const el = document.getElementById('asignacionesList'); if(!el) return;
  const cont = document.getElementById('asigFCont');
  const lista = asigFLista();
  if(cont) cont.textContent = (asigFTxt.trim() || asigFEst) ? ('Mostrando '+lista.length+' de '+asignacionesCache.length) : (asignacionesCache.length+' asignaciones');
  if(lista.length===0){ el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Ninguna asignación coincide con la búsqueda.</p>'; return; }
  const rows = lista.map(a=>`<tr>
    <td>${esc(a.estudiante)}<br><span style="color:var(--muted);font-size:11.5px;">${esc(a.documento)}</span></td>
    <td>${esc(a.programa)}</td><td>${esc(a.empresa)}</td><td>${esc(a.jornada)}</td>
    <td>${new Date(a.created_at).toLocaleDateString()}</td>
    <td>${a.estado==='activa'?'<b style="color:var(--teal-dark)">Activa</b>':'Liberada'}</td>
    <td>${a.estado==='activa'?`<button class="ghost" style="padding:4px 8px;font-size:12px;" onclick="liberarAsignacion('${esc(a.id)}')">Liberar cupo</button>`:''}</td>
  </tr>`).join('');
  el.innerHTML = `<table class="students-list"><thead><tr><th>Estudiante</th><th>Programa</th><th>Empresa</th><th>Jornada</th><th>Fecha</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}
async function renderAsignacionesAdmin(){
  const el = document.getElementById('asignacionesList');
  renderVentanaAdmin();
  try{
    const { data, error } = await sb.rpc('admin_list_asignaciones');
    if(error) throw error;
    asignacionesCache = data || [];
    asigFBarra();
    if(asignacionesCache.length===0){
      const c = document.getElementById('asigFCont'); if(c) c.textContent = '';
      el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Todavía no hay asignaciones.</p>'; return;
    }
    asigFPintar();
  }catch(e){ console.error(e); el.innerHTML = '<p style="color:var(--danger);font-size:13px;">No se pudo cargar: '+esc(e.message)+'</p>'; }
}
async function liberarAsignacion(id){
  const motivo = prompt('Motivo del retiro del estudiante de esta empresa (obligatorio):');
  if(motivo === null) return;
  if(motivo.trim().length < 3){ toast('Escribe el motivo del retiro', true); return; }
  const a = asignacionesCache.find(x=>x.id===id);
  let meses = null;
  if(a){ const rec = await getRecord(a.documento); if(rec) meses = mesesRestantesPractica(rec); }
  if(!confirm('¿Inactivar al estudiante de esta empresa?'+(meses!==null?' Podrá elegir una nueva por '+meses+' mes'+(meses===1?'':'es')+'.':'')+' El cupo volverá a estar disponible.')) return;
  const { error } = await sb.rpc('admin_liberar_asignacion', { p_id: id, p_motivo: motivo.trim(), p_meses: meses });
  if(error){ toast(errMsg(error), true); return; }
  toast('Estudiante inactivado de la empresa'); renderEmpresasCupos();
}
// Meses que se le asignan al estudiante que se retira: meses de la práctica menos los meses ya calificados
// (4 meses: 1 nota → 3 meses, 2 notas → 2 meses, 3 notas → 1 mes). Se cuenta por meses, no por días.
function notasCalificadas(rec){
  const total = mesesPorModalidad(rec.modalidad);
  let n = 0; for(let i=0;i<total;i++){ if(mesCalificado(rec,i)) n++; }
  return n;
}
function mesesRestantesPractica(rec){
  return Math.max(0, mesesPorModalidad(rec.modalidad) - notasCalificadas(rec));
}
function textoMeses(n){ return n+' mes'+(n===1?'':'es'); }
// ISO ↔ campo datetime-local
function isoALocalInput(iso){
  if(!iso) return '';
  const d = new Date(iso); if(isNaN(d)) return '';
  const p = n => String(n).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());
}
async function renderVentanaAdmin(){
  const pane = document.getElementById('empPane-asig');
  if(!pane) return;
  let box = document.getElementById('ventanaAsignacion');
  if(!box){
    box = document.createElement('div'); box.className = 'card'; box.id = 'ventanaAsignacion';
    pane.insertAdjacentElement('afterbegin', box);
  }
  const { data, error } = await sb.rpc('admin_get_ventana');
  if(error){ box.innerHTML = '<div class="section-bar deep">Fechas de apertura y cierre</div><p style="color:var(--danger);font-size:13px;">'+esc(errMsg(error))+' (¿ejecutaste el SQL de ventana?)</p>'; return; }
  const estado = data.abierta ? '<b style="color:var(--teal-dark)">🟢 Abierta ahora</b>'
    : (!data.abre || !data.cierra ? '<b style="color:var(--danger)">🔴 Cerrada (sin fechas configuradas)</b>' : '<b style="color:var(--danger)">🔴 Cerrada ahora</b>');
  box.innerHTML = '<div class="section-bar deep">Fechas de apertura y cierre (solo prácticas no remuneradas) para que los estudiantes elijan su sitio de práctica</div>'+
    '<p style="margin:0 0 10px;font-size:14px;">'+estado+'. Fuera de estas fechas los estudiantes no pueden tomar cupos (tú sí puedes asignarlos desde la ficha).</p>'+
    '<div class="field-row">'+
      '<div class="field"><label>Apertura</label><input type="datetime-local" id="ventAbre" value="'+isoALocalInput(data.abre)+'"></div>'+
      '<div class="field"><label>Cierre</label><input type="datetime-local" id="ventCierra" value="'+isoALocalInput(data.cierra)+'"></div>'+
    '</div>'+
    '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" onclick="guardarVentana()">Guardar fechas</button></div>';
}
async function guardarVentana(){
  const a = document.getElementById('ventAbre').value, c = document.getElementById('ventCierra').value;
  if(!a || !c){ toast('Indica la fecha de apertura y la de cierre', true); return; }
  const { error } = await sb.rpc('admin_set_ventana', { p_abre: new Date(a).toISOString(), p_cierra: new Date(c).toISOString() });
  if(error){ toast(errMsg(error), true); return; }
  toast('Fechas guardadas'); renderVentanaAdmin();
}
function descargarAsignacionesXLSX(){
  if(asignacionesCache.length===0){ toast('No hay asignaciones para descargar', true); return; }
  const rows = [['Documento','Estudiante','Programa','Empresa','Jornada','Fecha','Estado']]
    .concat(asignacionesCache.map(a=>[a.documento,a.estudiante,a.programa,a.empresa,a.jornada,new Date(a.created_at).toLocaleDateString(),a.estado]));
  const ws = XLSX.utils.aoa_to_sheet(rows); const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Asignaciones');
  XLSX.writeFile(wb, 'asignaciones-practicas.xlsx');
}

/* ---------- ESTUDIANTE: ver y tomar cupo ---------- */
async function renderAsignacionEstudiante(){
  const el = document.getElementById('estAsignacion');
  if(!el) return;
  if(!state.token){ el.innerHTML = ''; return; }
  el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Cargando…</p>';
  try{
    const { data, error } = await sb.rpc('mis_cupos', { p_token: state.token });
    if(error) throw error;
    if(data.aplica === false){
      el.innerHTML = '<div class="note-box">La elección de sitio de práctica por cupos aplica solo a estudiantes de <b>Prácticas No Remuneradas</b>. Tu modalidad ('+esc(data.modalidad||'sin definir')+') no usa este proceso.</div>';
      return;
    }
    const a = data.asignacion;
    window.asigEstudiante = a || null;
    if(a){
      const fila = (t,v)=>`<tr><th scope="row">${t}</th><td>${v}</td></tr>`;
      const fechas = (a.fecha_inicio?esc(cartaFechaCorta(a.fecha_inicio)):'—')+' &nbsp;a&nbsp; '+(a.fecha_fin?esc(cartaFechaCorta(a.fecha_fin)):'—');
      el.innerHTML = `<div class="asig-ok">✅ Ya tienes tu práctica asignada</div>
        <table class="asig-tabla"><tbody>
          <tr class="asig-titulo"><th colspan="2">Datos de tu sitio de práctica</th></tr>
          ${fila('Empresa','<b>'+esc(a.empresa)+'</b>')}
          ${fila('Jornada',esc(a.jornada))}
          ${fila('Dirección',esc(a.direccion||'—')+(a.ciudad?' · '+esc(a.ciudad):''))}
          ${fila('Teléfono',esc(a.telefono||'—'))}
          ${a.contacto?fila('Contacto',esc(a.contacto)):''}
          <tr class="asig-titulo"><th colspan="2">Condiciones de la práctica</th></tr>
          ${fila('Fechas de la práctica',fechas)}
          ${fila('Horario',esc(a.horario||'—'))}
          ${fila('Días',esc(a.dias||'—'))}
          ${fila('Funciones a desempeñar','<div style="white-space:pre-wrap;">'+esc(a.funciones||'La empresa aún no ha registrado las funciones.')+'</div>')}
          ${fila('Requisitos de la empresa','<div style="white-space:pre-wrap;">'+esc(a.requisitos||'La empresa no tiene requisitos registrados.')+'</div>')}
        </tbody></table>
        <div class="actions-row" style="justify-content:flex-start;margin-top:12px;">
          <button class="primary" onclick="descargarCartaEstudiante()">📄 Descargar carta de presentación (PDF)</button>
        </div>
        <p class="helptext" style="margin-top:6px;">Entrega esta carta en la empresa como soporte de ingreso.</p>`;
      return;
    }
    if(!data.jornada){
      el.innerHTML = '<div class="note-box">Aún no tienes una jornada registrada. Pídele a la administración que registre en qué jornada solicitas tu cupo y vuelve a entrar.</div>';
      return;
    }
    const lista = data.cupos || [];
    const hist = data.historial || [];
    let aviso = '';
    if(hist.length){
      const u = hist[hist.length-1];
      const m = (u.meses!==null && u.meses!==undefined) ? u.meses : (state.record ? mesesRestantesPractica(state.record) : null);
      aviso = `<div class="note-box" style="margin-bottom:12px;">Fuiste retirado(a) de <b>${esc(u.empresa)}</b>${u.hasta?' el '+new Date(u.hasta).toLocaleDateString():''}${u.motivo?' (motivo: '+esc(u.motivo)+')':''}. Puedes elegir una nueva empresa${m!==null?' por <b>'+textoMeses(m)+'</b>, que es el tiempo que te falta de práctica':' por el tiempo que te falta'}.</div>`;
    }
    const v = data.ventana || {};
    if(!v.abierta){
      const fmt = d => new Date(d).toLocaleString([], {dateStyle:'medium', timeStyle:'short'});
      const fechas = (v.abre && v.cierra) ? ' Fechas habilitadas: del <b>'+fmt(v.abre)+'</b> al <b>'+fmt(v.cierra)+'</b>.' : ' Aún no se han definido las fechas.';
      el.innerHTML = aviso + '<div class="note-box">🔒 La ubicación en sitios de práctica no está habilitada en este momento.'+fechas+'</div>';
      return;
    }
    const cab = aviso + `<table class="asig-tabla asig-mini"><tbody><tr><th scope="row">Programa</th><td>${esc(data.programa)}</td><th scope="row">Jornada</th><td>${esc(data.jornada)}</td></tr></tbody></table><p class="helptext" style="margin-top:8px;text-align:justify;">Elige con cuidado: una vez tomes un cupo, solo la administración puede cambiarlo (si quieres cambiar de lugar, avísale a la administración).</p>
      <div class="note-box" role="alert" style="margin-top:10px;border-left:4px solid #d97706;background:#fff7ed;color:#7c2d12;">⚠️ <b>Los cupos son limitados.</b> Si no tomas uno de los cupos disponibles, puede que cuando intentes hacerlo otros estudiantes ya lo hayan tomado. Si eso pasa, te avisaremos aquí (🔔) y por correo.</div>`;
    if(lista.length===0){ el.innerHTML = cab + '<div class="note-box">Por ahora no hay cupos disponibles para tu programa y jornada. Vuelve a revisar más tarde.</div>'; return; }
    const rows = lista.map(c=>`<tr>
      <td><b>${esc(c.empresa)}</b>${c.requisitos?'<details style="margin-top:4px;font-size:12px;"><summary style="cursor:pointer;color:var(--muted);">Ver requisitos</summary>'+esc(c.requisitos)+'</details>':''}</td>
      <td>${esc(c.direccion||'—')}${c.ciudad?'<br><span style="color:var(--muted);font-size:11.5px;">'+esc(c.ciudad)+'</span>':''}</td>
      <td>${esc(c.telefono||'—')}</td>
      <td>${esc(c.dias||'—')}${c.horario?'<br><span style="color:var(--muted);font-size:11.5px;">'+esc(c.horario)+'</span>':''}</td>
      <td style="white-space:pre-wrap;text-align:justify;">${esc(c.funciones||'—')}</td>
      <td><b style="color:${c.disponibles<=2?'#b45309':'var(--teal-dark)'};">${c.disponibles}</b> de ${c.total}${c.disponibles<=2?'<br><span style="color:#b45309;font-size:11.5px;font-weight:600;">¡Últimos cupos!</span>':''}</td>
      <td><button class="primary" style="padding:6px 12px;font-size:12.5px;" onclick="tomarCupo('${c.id}', this)">Tomar cupo</button></td>
    </tr>`).join('');
    el.innerHTML = cab + `<table class="students-list asig-cupos"><thead><tr><th>Empresa</th><th>Dirección</th><th>Teléfono</th><th>Días y horario</th><th>Funciones a desempeñar</th><th>Cupos disponibles</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
  }catch(e){ console.error(e); el.innerHTML = '<p style="color:var(--danger);font-size:13px;">No se pudo cargar: '+esc(errMsg(e))+'</p>'; }
}
async function tomarCupo(cupoId, btn){
  if(!confirm('¿Confirmas que quieres este cupo? Después no podrás cambiarlo por tu cuenta.')) return;
  if(btn) btn.disabled = true;
  const { data, error } = await sb.rpc('tomar_cupo', { p_token: state.token, p_cupo_id: cupoId });
  if(error){ toast(errMsg(error), true); renderAsignacionEstudiante(); return; }
  if(data && data.tomado){ toast(data.mensaje || 'Ese cupo ya fue tomado por otro estudiante. Elige otro.', true); renderAsignacionEstudiante(); return; }
  toast('Cupo asignado: '+data.empresa);
  renderAsignacionEstudiante();
}

/* ---------- Acceso (usuario) de la empresa, dentro del mismo módulo ---------- */
function tieneAcceso(emp){
  const c = (emp.correo||'').trim().toLowerCase();
  return !!c && accesosCache.some(u=>(u.email||'').toLowerCase()===c);
}
function opcionesEmpresasSelect(selectedId){
  return '<option value="">Selecciona una empresa registrada…</option>' +
    empresasCache.map(e=>`<option value="${e.id}" ${e.id===selectedId?'selected':''}>${esc(e.nombre)}</option>`).join('');
}
function llenarAccesoDesdeEmpresa(){
  const id = document.getElementById('acEmpresa').value;
  const e = empresasCache.find(x=>x.id===id);
  document.getElementById('acEmail').value = e ? (e.correo||'') : '';
  document.getElementById('acNombre').value = e ? e.nombre : '';
  document.getElementById('acPassword').value = '';
  const msg = document.getElementById('accesoMsg');
  msg.innerHTML = (e && !e.correo) ? '<span style="color:var(--muted)">Esta empresa no tiene correo registrado: escríbelo aquí (se usará solo para el acceso).</span>' : '';
}
function gestionarAcceso(empresaId){
  showEmpresasTab('acceso');
  document.getElementById('acEmpresa').innerHTML = opcionesEmpresasSelect(empresaId);
  llenarAccesoDesdeEmpresa();
  document.getElementById('acPassword').focus();
}
async function renderAccesosEmpresa(){
  accesoPonerCasilla();
  const sel = document.getElementById('acEmpresa');
  if(!sel.value) sel.innerHTML = opcionesEmpresasSelect('');
  const el = document.getElementById('accesosList');
  el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Cargando…</p>';
  try{
    const { data, error } = await sb.rpc('admin_list_role_accounts');
    if(error) throw error;
    accesosCache = (data||[]).filter(u=>u.role==='empresa');
    if(accesosCache.length===0){ el.innerHTML = '<p style="color:var(--muted);font-size:13px;">Todavía no hay empresas con acceso.</p>'; return; }
    el.innerHTML = '<table class="students-list"><thead><tr><th>Cuenta</th><th>Creado</th><th></th></tr></thead><tbody>' +
      accesosCache.map(u=>`<tr>
        <td>${u.nombre?esc(u.nombre)+'<br><span style="color:var(--muted);font-size:11.5px;">'+esc(u.email)+'</span>':esc(u.email)}</td>
        <td>${u.created_at?new Date(u.created_at).toLocaleDateString():'—'}</td>
        <td style="white-space:nowrap;">
          <button class="ghost" style="padding:5px 9px;font-size:12px;" onclick="editarAcceso('${u.id}')">Editar</button>
          <button class="danger" style="padding:5px 9px;font-size:12px;" onclick="eliminarAcceso('${u.id}')">Eliminar</button>
        </td></tr>`).join('') + '</tbody></table>';
  }catch(e){ console.error(e); el.innerHTML = '<p style="color:var(--danger);font-size:13px;">No se pudo cargar: '+esc(e.message)+'</p>'; }
}
function editarAcceso(id){
  const u = accesosCache.find(x=>x.id===id); if(!u) return;
  const emp = empresasCache.find(e=>(e.correo||'').toLowerCase()===(u.email||'').toLowerCase());
  document.getElementById('acEmpresa').innerHTML = opcionesEmpresasSelect(emp ? emp.id : '');
  document.getElementById('acEmail').value = u.email;
  document.getElementById('acNombre').value = u.nombre||'';
  document.getElementById('acPassword').value = '';
  document.getElementById('accesoMsg').innerHTML = '<span style="color:var(--muted)">Editando '+esc(u.email)+'. Deja la contraseña en blanco para conservar la actual.</span>';
  window.scrollTo(0,0);
}
/* Casilla «Enviar usuario y contraseña por correo» junto al botón Guardar acceso (se agrega sola; marcada por defecto) */
function accesoPonerCasilla(){
  if(document.getElementById('acEnviarCorreo')) return;
  const pw = document.getElementById('acPassword'), fila = pw && pw.closest('.field-row') && pw.closest('.field-row').nextElementSibling;
  if(!fila) return;
  const l = document.createElement('label'); l.style.cssText = 'font-size:13px;display:flex;align-items:center;gap:6px;margin-left:10px;';
  l.innerHTML = '<input type="checkbox" id="acEnviarCorreo" checked> Enviar usuario y contraseña por correo a la empresa';
  fila.appendChild(l);
}
async function accesoEnviarCorreo(email, nombre, password){
  try{
    const url = typeof corUrl === 'function' ? corUrl() : location.origin + '/';
    const texto = 'Hola' + (nombre ? ' ' + nombre : '') + ',\n\nYa tienes acceso a la plataforma de prácticas del Politécnico Campoalto para calificar a los estudiantes de tu empresa.\n\n' +
      'Ingresa en: ' + url + '\nElige «Empresa».\nUsuario: ' + email + '\nContraseña: ' + password + '\n\nEsta contraseña es temporal: al ingresar por primera vez la plataforma te pedirá elegir una contraseña propia. Si la olvidas, usa «¿Olvidaste tu contraseña?».\n' +
      'No compartas esta información. Si no esperabas este mensaje, ignóralo.\n\nPolitécnico Campoalto';
    const r = await correoEnviarItems('clave', [{ to: email, asunto: 'Acceso a la plataforma de prácticas - Politécnico Campoalto', texto }]);
    if(r && r.errores && r.errores.length) return { ok:false, error: String(r.errores[0].error || r.errores[0]) };
    return { ok:true };
  }catch(e){ return { ok:false, error: e.message || 'error de envío' }; }
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', accesoPonerCasilla); else accesoPonerCasilla();
async function guardarAccesoEmpresa(){
  if(!requireSupabase()) return;
  const msg = document.getElementById('accesoMsg');
  const email = val('acEmail'), nombre = val('acNombre'), password = document.getElementById('acPassword').value;
  if(!email){ msg.innerHTML = '<span style="color:var(--danger)">Escribe el correo de acceso.</span>'; return; }
  if(password && password.length < 8){ msg.innerHTML = '<span style="color:var(--danger)">La contraseña debe tener mínimo 8 caracteres.</span>'; return; }
  try{
    const { data, error } = await sb.rpc('admin_save_role_account', { p_email: email, p_role: 'empresa', p_password: password || null, p_nombre: nombre });
    if(error) throw error;
    document.getElementById('acPassword').value = '';
    const ok = '<span style="color:var(--teal-dark)">'+((data&&data.updated)?'Acceso actualizado.':'Acceso creado.')+'</span>';
    msg.innerHTML = ok;
    // Envío opcional del usuario y la contraseña por correo (solo si se escribió una contraseña y la casilla está marcada)
    const chk = document.getElementById('acEnviarCorreo');
    if(chk && chk.checked && password){
      msg.innerHTML = ok + ' <span style="color:var(--muted)">Enviando correo…</span>';
      const r = await accesoEnviarCorreo(email, nombre, password);
      msg.innerHTML = ok + ' ' + (r.ok ? '<span style="color:var(--teal-dark)">✉ Correo enviado a ' + esc(email) + '.</span>'
        : '<span style="color:var(--danger)">No se pudo enviar el correo (' + esc(r.error) + '). Compártele tú el usuario y la contraseña.</span>');
    }
    renderAccesosEmpresa();
  }catch(e){ console.error(e); msg.innerHTML = '<span style="color:var(--danger)">Error: '+esc(errMsg(e))+'</span>'; }
}
async function eliminarAcceso(id){
  if(!confirm('¿Eliminar este acceso? La empresa dejará de poder entrar (sus datos y cupos no se borran).')) return;
  const { error } = await sb.rpc('admin_delete_role_account', { p_id: id });
  if(error){ toast('No se pudo eliminar: '+error.message, true); return; }
  toast('Acceso eliminado'); renderAccesosEmpresa();
}

/* ---------- Carta de presentación ---------- */
function datosCarta(rec, a){
  return {
    contacto: a.contacto, empresa: a.empresa, direccion: a.direccion, telefono: a.telefono,
    estudiante: rec.nombre, documento: rec.documento, programa: rec.programa,
    inicio: a.fecha_inicio, fin: a.fecha_fin, horario: a.horario, jornada: a.dias || a.jornada, requisitos: a.requisitos
  };
}
async function descargarCartaEstudiante(){
  const a = window.asigEstudiante;
  if(!a){ toast('Aún no tienes una empresa asignada', true); return; }
  if(!a.fecha_inicio || !a.fecha_fin || !a.horario){
    toast('La administración aún no ha definido las fechas y el horario de tu práctica. Intenta más tarde.', true); return;
  }
  await descargarCartaPdf(datosCarta(state.record, a));
}
async function descargarCartaAdmin(){
  const { data, error } = await sb.rpc('admin_carta_datos', { p_documento: state.documento });
  if(error){ toast(errMsg(error), true); return; }
  if(!data){ toast('El estudiante no tiene empresa asignada', true); return; }
  if(!data.fecha_inicio || !data.fecha_fin || !data.horario){
    if(!confirm('Falta definir fechas u horario del cupo (módulo Empresas). ¿Generar la carta de todos modos con esos campos vacíos?')) return;
  }
  await descargarCartaPdf(datosCarta(state.record, data));
}
