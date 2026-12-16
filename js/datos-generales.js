/* ============================= DATOS GENERALES (campos configurables) =============================
   La lista de campos la define la administración en Configurar la práctica → Datos generales del estudiante
   (datos-generales-config-etapa146.sql). Si todavía no se ejecutó o no hay conexión, se muestran los campos de siempre. */
const DG_BASE = [
  ['nombre','Nombre completo del estudiante',true],['correo','Correo'],['telefono','Teléfono'],['sede','Sede'],['semestre','Semestre'],['modalidad','Modalidad',true],
  ['periodo','Periodo académico'],['funcionario','Funcionario que procesa'],['area','Área',true],['programa','Programa / Técnico laboral',true],['jornada','Jornada en que solicita el cupo de práctica']
].map((c, i)=>({ clave: c[0], etiqueta: c[1], tipo: 'texto', base: true, fijo: !!c[2], obligatorio: false, activo: true, orden: (i + 1) * 10, ayuda: '', opciones: [], visible: 'todos' }));
let DG_CFG = DG_BASE.slice(), DG_VAL = {}, DG_SIG = '', DG_DOC = '';
const DG_CONT = { adm: 'admDatosGenerales', est: 'estDatosGenerales', emp: 'empDatosGenerales', sup: 'supDatosGenerales' };
function dgInvalidar(){ DG_SIG = ''; }
// Si la configuración cambió mientras la pantalla estaba abierta, al volver a la pestaña se vuelve a dibujar la ficha
document.addEventListener('visibilitychange', ()=>{
  if(document.hidden || typeof state === 'undefined' || !state.record) return;
  const rol = { administrador:'adm', estudiante:'est', empresa:'emp', supervisor:'sup' }[state.role], cont = rol && document.getElementById(DG_CONT[rol]);
  if(cont) dgPrecargar(state.record.documento, rol === 'adm').then(cambio=>{ if(cambio) cont.innerHTML = dgRender(state.record, rol === 'adm', rol); }).catch(()=>{});
});
async function dgPrecargar(doc, editable){
  try{
    if(typeof sb === 'undefined' || !sb) return false;
    let campos, vals = {};
    if(editable){
      const a = await sb.rpc('admin_dg_campos_form'); if(a.error) return false; campos = a.data;
      const v = await sb.rpc('admin_dg_valores', { p_documento: doc }); if(!v.error) vals = v.data || {};
    } else {
      const a = await sb.rpc('dg_campos_publicos'); if(a.error) return false; campos = a.data;
      if(typeof state !== 'undefined' && state.token){ const v = await sb.rpc('dg_valores', { p_token: state.token, p_documento: doc }); if(!v.error) vals = v.data || {}; }
    }
    if(!Array.isArray(campos) || !campos.length) campos = DG_BASE;
    const sig = JSON.stringify([campos, vals, doc]); if(sig === DG_SIG) return false;
    DG_CFG = campos; DG_VAL = vals; DG_SIG = sig; DG_DOC = doc; return true;
  }catch(_){ return false; }
}
function datosGeneralesHtml(rec, editable, formIdPrefix){
  if(DG_DOC !== rec.documento){ DG_VAL = {}; DG_DOC = rec.documento; DG_SIG = ''; }
  const cont = DG_CONT[formIdPrefix];
  if(cont) setTimeout(async ()=>{
    if(!(await dgPrecargar(rec.documento, editable))) return;
    const el = document.getElementById(cont);
    if(el && typeof state !== 'undefined' && state.record && state.record.documento === rec.documento) el.innerHTML = dgRender(rec, editable, formIdPrefix);
  }, 0);
  return dgRender(rec, editable, formIdPrefix);
}
const dgFecha = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v || ''); };
function dgCampoEdit(c, p){
  const id = p + '-x-' + c.clave, v = DG_VAL[c.clave] || '', lab = '<label for="' + id + '">' + escapeHtmlFicha(c.etiqueta) + (c.obligatorio ? ' *' : '') + '</label>';
  const ay = c.ayuda ? '<small class="helptext" style="display:block;margin-top:3px;">' + escapeHtmlFicha(c.ayuda) + '</small>' : '';
  let ctl;
  if(c.tipo === 'parrafo') ctl = '<textarea id="' + id + '" rows="3" maxlength="1000">' + escapeHtmlFicha(v) + '</textarea>';
  else if(c.tipo === 'lista') ctl = '<select id="' + id + '"><option value="">Sin definir…</option>' + (c.opciones || []).concat(v && !(c.opciones || []).includes(v) ? [v] : []).map(o=>'<option value="' + escapeAttr(o) + '"' + (o === v ? ' selected' : '') + '>' + escapeHtmlFicha(o) + (o === v && !(c.opciones || []).includes(o) ? ' (valor anterior)' : '') + '</option>').join('') + '</select>';
  else if(c.tipo === 'si_no') ctl = '<select id="' + id + '"><option value="">Sin definir…</option>' + ['Sí', 'No'].map(o=>'<option' + (o === v ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>';
  else ctl = '<input id="' + id + '" value="' + escapeAttr(v) + '" maxlength="200"' + (c.tipo === 'fecha' ? ' type="date"' : c.tipo === 'correo' ? ' type="email"' : c.tipo === 'telefono' ? ' type="tel"' : c.tipo === 'numero' ? ' inputmode="decimal"' : '') + '>';
  return '<div class="field"' + (c.tipo === 'parrafo' ? ' style="grid-column:1/-1;"' : '') + '>' + lab + ctl + ay + '</div>';
}
function dgRender(rec, editable, p){
  const campos = DG_CFG.filter(c=>c.activo !== false && (editable || c.base || c.visible !== 'admin'));
  const ca = /contrato.*aprendizaje/i.test(rec.modalidad || '');
  if(editable){
    const L = c => escapeHtmlFicha(c.etiqueta);
    const simple = (c, val) => '<div class="field"><label>' + L(c) + '</label><input id="' + p + '-' + c.clave + '" value="' + escapeAttr(val) + '"></div>';
    const match = (programasCache || []).find(x=>x.nombre === rec.programa), area = match ? match.area : '';
    const partes = campos.map(c=>{
      switch(c.clave){
        case 'nombre': return '<div class="field" style="grid-column:1/-1;max-width:640px"><label>' + L(c) + '</label><input id="' + p + '-nombre" value="' + escapeAttr(rec.nombre) + '" maxlength="150" placeholder="Ej. Ana María Pérez Gómez"></div>';
        case 'correo': return simple(c, rec.correo);
        case 'telefono': return simple(c, rec.telefono);
        case 'sede': return simple(c, rec.sede);
        case 'semestre': return simple(c, rec.semestre);
        case 'periodo': return simple(c, rec.periodoAcademico);
        case 'funcionario': return simple(c, rec.funcionario);
        case 'modalidad': return '<div class="field"><label>' + L(c) + '</label><select id="' + p + '-modalidad" onchange="dgJornadaVisible(\'' + p + '\')"><option value="">Selecciona una modalidad…</option>' +
          MODALIDADES.map(m=>'<option value="' + escapeAttr(m.nombre) + '" ' + (m.nombre === rec.modalidad ? 'selected' : '') + '>' + m.nombre + ' (' + (m.meses === 1 ? '1 nota' : m.meses + ' meses') + ')</option>').join('') + '</select></div>';
        case 'area': return '<div class="field"><label>' + L(c) + '</label><select id="' + p + '-area" onchange="onAreaChange(\'' + p + '\')"><option value="">Selecciona un área…</option>' +
          AREAS_PROGRAMA.map(a=>'<option value="' + escapeAttr(a) + '" ' + (a === area ? 'selected' : '') + '>' + a + '</option>').join('') + '</select></div>';
        case 'programa': return '<div class="field"><label>' + L(c) + '</label><select id="' + p + '-programa">' + buildProgramaOptions(area, rec.programa) + '</select></div>';
        case 'jornada': return '<div class="field" id="' + p + '-jornada-box" ' + (ca ? 'style="display:none"' : '') + '><label>' + L(c) + '</label><select id="' + p + '-jornada"><option value="">Sin definir…</option>' +
          JORNADAS.map(j=>'<option value="' + j + '" ' + (j === rec.jornadaSolicitada ? 'selected' : '') + '>' + j + '</option>').join('') + '</select></div>';
        default: return c.base ? '' : dgCampoEdit(c, p);
      }
    }).join('');
    return '<div class="section-bar">Datos generales del estudiante</div><div class="field-row">' + partes + '</div>' +
      '<div class="actions-row"><button class="ghost" onclick="dgGuardarAdmin()">Guardar datos generales</button></div>';
  }
  const v = x => (x === undefined || x === null || String(x).trim() === '') ? '<span class="ficha-vacio">—</span>' : escapeHtmlFicha(x);
  const filas = [];   // [etiqueta, valor, ancho]
  campos.forEach(c=>{
    if(c.clave === 'nombre') return;
    if(c.clave === 'area'){ const m = (programasCache || []).find(x=>x.nombre === rec.programa); filas.push([c.etiqueta, v(m ? m.area : ''), false]); return; }
    let val, anc = false, et = c.etiqueta;
    switch(c.clave){
      case 'programa': val = v(rec.programa); anc = true; break;
      case 'correo': val = v(rec.correo); anc = true; break;
      case 'telefono': val = v(rec.telefono); break;
      case 'sede': val = v(rec.sede); break;
      case 'semestre': val = v(rec.semestre); break;
      case 'modalidad': val = v(rec.modalidad); break;
      case 'periodo': val = v(rec.periodoAcademico); break;
      case 'funcionario': val = v(rec.funcionario); break;
      case 'jornada': if(ca){ et = 'Horario'; val = 'Lo define la empresa'; } else { et = 'Jornada solicitada'; val = v(rec.jornadaSolicitada); } break;
      default: if(c.base) return; { const x = DG_VAL[c.clave]; val = v(c.tipo === 'fecha' ? dgFecha(x) : x); anc = c.tipo === 'parrafo'; }
    }
    filas.push([et, val, anc]);
  });
  let html = '', buf = [];
  const vaciar = ()=>{ if(!buf.length) return; html += '<tr>' + buf.map(f=>'<th>' + escapeHtmlFicha(f[0]) + '</th><td>' + f[1] + '</td>').join('') + (buf.length === 1 ? '<td colspan="2"></td>' : '') + '</tr>'; buf = []; };
  filas.forEach(f=>{ if(f[2]){ vaciar(); html += '<tr><th>' + escapeHtmlFicha(f[0]) + '</th><td colspan="3">' + f[1] + '</td></tr>'; } else { buf.push(f); if(buf.length === 2) vaciar(); } });
  vaciar();
  return '<div class="section-bar teal">Ficha · Datos generales del estudiante</div><div class="ficha-wrap"><table class="ficha-table"><tbody>' +
    '<tr class="ficha-head"><td colspan="4"><span class="ficha-nombre">' + v(rec.nombre) + '</span><span class="ficha-doc">Documento · ' + v(rec.documento) + '</span></td></tr>' + html + '</tbody></table></div>';
}
// Guardar desde el administrador: solo toca lo que está en pantalla (un dato oculto conserva lo que ya tenía)
async function dgGuardarAdmin(){
  const rec = state.record, has = id=>!!document.getElementById(id);
  if(has('adm-nombre')){ rec.nombre = val('adm-nombre').replace(/\s+/g, ' '); if(!rec.nombre){ toast('Escribe el nombre completo del estudiante', true); return; } }
  if(has('adm-correo')) rec.correo = val('adm-correo');
  if(has('adm-telefono')) rec.telefono = val('adm-telefono');
  if(has('adm-sede')) rec.sede = val('adm-sede');
  if(has('adm-semestre')) rec.semestre = val('adm-semestre');
  if(has('adm-modalidad')) rec.modalidad = val('adm-modalidad');
  if(has('adm-periodo')) rec.periodoAcademico = val('adm-periodo');
  if(has('adm-funcionario')) rec.funcionario = val('adm-funcionario');
  if(has('adm-programa')) rec.programa = val('adm-programa') || PROGRAMA;
  if(has('adm-jornada')) rec.jornadaSolicitada = val('adm-jornada');
  const extras = {}, faltan = [];
  DG_CFG.filter(c=>!c.base && c.activo !== false).forEach(c=>{ const el = document.getElementById('adm-x-' + c.clave); if(!el) return; const t = el.value.trim(); extras[c.clave] = t; if(c.obligatorio && !t) faltan.push(c.etiqueta); });
  if(faltan.length){ toast('Falta completar: ' + faltan.join(', '), true); return; }
  if(Object.keys(extras).length){
    const { error } = await sb.rpc('admin_dg_valores_guardar', { p_documento: rec.documento, p_valores: extras });
    if(error){ toast(error.message, true); return; }
  }
  await saveRecord(rec);
  toast('Datos del estudiante guardados');
  dgInvalidar(); await renderAdministrador();
}
function escapeHtmlFicha(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
/* Escapa texto para ponerlo DENTRO de un atributo HTML entre comillas dobles (value="…", title="…") o como texto de una etiqueta.
   Escapa & < > " ' — antes solo escapaba & y ", y una comilla simple o un < podían salirse del lugar previsto. */
function escapeAttr(s){
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
/* Para texto que va dentro de un manejador en línea, p. ej. onclick="editar('${jsAttr(nombre)}')".
   El navegador decodifica &#39; ANTES de ejecutar el JavaScript, así que ahí no sirve escapeAttr: esta función convierte toda comilla, barra,
   < > & y salto de línea en secuencias \uNNNN que JavaScript lee como texto y nunca como código. */
function jsAttr(s){
  return String(s == null ? '' : s).replace(/[\\'"<>&\u0000-\u001f\u2028\u2029]/g, c=>'\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4));
}
function val(id){ const el = document.getElementById(id); return el ? el.value.trim() : ''; }
function nombreCompletoDesde(apellidos, nombres){
  return (apellidos+' '+nombres).trim().replace(/\s+/g,' ');
}
function updateNombrePreview(formIdPrefix){
  const apellidos = val(formIdPrefix+'-apellidos');
  const nombres = val(formIdPrefix+'-nombres');
  const preview = document.getElementById(formIdPrefix+'-nombre-preview');
  if(preview) preview.value = nombreCompletoDesde(apellidos, nombres);
}

// En contrato de aprendizaje el horario lo define la empresa: no se pide la jornada del cupo
function dgJornadaVisible(prefix){
  const m = document.getElementById(prefix + '-modalidad'), box = document.getElementById(prefix + '-jornada-box');
  if(!m || !box) return;
  const ca = /contrato.*aprendizaje/i.test(m.value || '');
  box.style.display = ca ? 'none' : '';
  if(ca){ const j = document.getElementById(prefix + '-jornada'); if(j) j.value = ''; }
}
