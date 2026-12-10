/* ===== ALERTAS DE PROCESOS INCOMPLETOS =====
   Requiere alertas-procesos-etapa126.sql. Va en js/ y se carga en administrador.html (después de comunicados.js).
   · Reporte visual: cuántos estudiantes tienen cada pendiente (barras), por sede, y la lista con filtros.
   · «Avisar»: manda un aviso de advertencia a la campana 🔔 del estudiante y, si se elige, a su correo (no se repite el mismo día).
   · Excel con lo que le falta a cada estudiante. Los permisos y límites los valida la base de datos. */
let alpDatos = null, alpSel = { regla: '', nivel: '', sede: '', programa: '', modalidad: '', texto: '' }, alpMarcados = new Set();
const alpE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ALP_COLOR = { alta: '#dc2626', media: '#d97706', baja: '#64748b' };
const ALP_NIVEL = { alta: 'Urgente', media: 'Pendiente', baja: 'Revisar' };

async function abrirAlertas(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-alertas'); if(!el) return;
  showScreen('screen-admin-alertas');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--muted)">Calculando alertas…</p>';
  const { data, error } = await sb.rpc('admin_alertas_resumen');
  if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">' + alpE(error.message) + ' (¿ejecutaste alertas-procesos-etapa126.sql?)</p>'; return; }
  alpDatos = data; alpMarcados = new Set(); alpDibujar();
}
function alpFiltradas(){
  const q = alpSel.texto.toLowerCase().trim();
  return (alpDatos.items || []).filter(i=>(!alpSel.sede || (i.sede || '(sin sede)') === alpSel.sede) && (!alpSel.programa || i.programa === alpSel.programa) && (!alpSel.modalidad || i.modalidad === alpSel.modalidad)
    && (!alpSel.regla || i.alertas.some(a=>a.codigo === alpSel.regla)) && (!alpSel.nivel || i.alertas.some(a=>a.nivel === alpSel.nivel))
    && (!q || (i.nombre + ' ' + i.documento + ' ' + (i.empresa || '')).toLowerCase().includes(q)));
}
function alpOpts(k, sel, vacio){ const v = [...new Set((alpDatos.items || []).map(i=>i[k] || vacio).filter(Boolean))].sort((a, b)=>String(a).localeCompare(String(b), 'es')); return '<option value="">Todos</option>' + v.map(x=>'<option value="' + alpE(x) + '"' + (x === sel ? ' selected' : '') + '>' + alpE(x) + '</option>').join(''); }
function alpBarras(filas, max, click){
  return filas.map(f=>'<div style="display:flex;align-items:center;gap:8px;margin:4px 0;cursor:' + (click ? 'pointer' : 'default') + ';" ' + (click ? 'onclick="' + click(f) + '"' : '') + '><div style="width:230px;font-size:12.5px;text-align:right;">' + alpE(f.t) + '</div>' +
    '<div style="flex:1;background:#eef2f2;border-radius:6px;height:20px;"><div style="width:' + Math.max(3, Math.round(f.n * 100 / max)) + '%;background:' + f.c + ';height:20px;border-radius:6px;"></div></div><b style="width:42px;font-size:13px;">' + f.n + '</b></div>').join('');
}
function alpDibujar(){
  const el = document.getElementById('screen-admin-alertas'); if(!el) return;
  const d = alpDatos, f = alpFiltradas(), reglas = d.reglas || [];
  const porSede = {}; (d.items || []).forEach(i=>{ const s = i.sede || '(sin sede)'; porSede[s] = (porSede[s] || 0) + 1; });
  const sedes = Object.keys(porSede).map(k=>({ t: k, n: porSede[k], c: '#0f766e' })).sort((a, b)=>b.n - a.n);
  const urg = (d.items || []).filter(i=>i.alertas.some(a=>a.nivel === 'alta')).length;
  const tarj = (n, t, c)=>'<div style="background:#fff;border-left:5px solid ' + c + ';border-radius:8px;padding:8px 14px;box-shadow:0 1px 3px #0002;min-width:150px;"><div style="font-size:24px;font-weight:700;">' + n + '</div><div style="font-size:12px;color:#555;">' + t + '</div></div>';
  const marc = f.filter(i=>alpMarcados.has(i.documento)).length;
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🚨 Alertas de procesos incompletos</h2>' +
    '<p class="helptext">Detecta a los estudiantes con pendientes (por ejemplo, visita ya realizada y empresa sin calificar) y les envía un aviso a su perfil y correo. Haz clic en una barra para filtrar.</p>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:8px 0;">' + tarj(d.con_alertas, 'estudiantes con alguna alerta (de ' + d.total_estudiantes + ')', '#0f766e') + tarj(urg, 'con alertas urgentes', '#dc2626') + tarj(reglas.reduce((s, r)=>s + r.total, 0), 'alertas en total', '#d97706') + '</div>' +
    '<div class="card" style="margin:8px 0;"><b>Pendientes por tipo</b>' + alpBarras(reglas.map(r=>({ t: r.titulo + (r.avisa ? '' : ' (solo personal)'), n: r.total, c: ALP_COLOR[r.nivel], k: r.codigo })), Math.max(1, ...reglas.map(r=>r.total)), r=>"alpSel.regla=alpSel.regla==='" + r.k + "'?'':'" + r.k + "';alpDibujar()") +
      (alpSel.regla ? '<p class="helptext">Filtrando por un tipo. <a href="#" onclick="alpSel.regla=\'\';alpDibujar();return false;">Quitar filtro</a></p>' : '') + '</div>' +
    '<div class="card" style="margin:8px 0;"><b>Estudiantes con alertas por sede</b>' + alpBarras(sedes, Math.max(1, ...sedes.map(s=>s.n)), s=>"alpSel.sede='" + String(s.t).replace(/'/g, '') + "';alpDibujar()") + '</div>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:flex-end;flex-wrap:wrap;gap:8px;">' +
    '<div class="field" style="min-width:190px;"><label>Buscar</label><input id="alpQ" value="' + alpE(alpSel.texto) + '" placeholder="Nombre, documento, empresa…"></div>' +
    '<div class="field"><label>Sede</label><select id="alpSede">' + alpOpts('sede', alpSel.sede, '(sin sede)') + '</select></div>' +
    '<div class="field"><label>Programa</label><select id="alpProg">' + alpOpts('programa', alpSel.programa) + '</select></div>' +
    '<div class="field"><label>Modalidad</label><select id="alpMod">' + alpOpts('modalidad', alpSel.modalidad) + '</select></div>' +
    '<div class="field"><label>Prioridad</label><select id="alpNiv"><option value="">Todas</option>' + Object.keys(ALP_NIVEL).map(k=>'<option value="' + k + '"' + (alpSel.nivel === k ? ' selected' : '') + '>' + ALP_NIVEL[k] + '</option>').join('') + '</select></div>' +
    '<button class="ghost" onclick="alpSel={regla:\'\',nivel:\'\',sede:\'\',programa:\'\',modalidad:\'\',texto:\'\'};alpDibujar()">Limpiar filtros</button><button class="ghost" onclick="alpExcel()">⬇ Excel</button></div>' +
    '<div class="actions-row" style="justify-content:flex-start;gap:8px;margin:10px 0;"><span class="helptext">' + f.length + ' estudiante(s) · ' + marc + ' marcado(s)</span>' +
    '<button class="ghost" onclick="alpMarcarTodos(true)">Marcar los de la lista</button><button class="ghost" onclick="alpMarcarTodos(false)">Desmarcar</button><button class="primary" onclick="alpAvisarAbrir()">📨 Avisar a los marcados</button></div>' +
    '<div class="cupos-wrap"><table class="cupos-table" style="min-width:900px"><thead><tr><th></th><th>Estudiante</th><th>Programa · Sede</th><th>Empresa</th><th>Qué le falta</th><th>Último aviso</th></tr></thead><tbody>' +
    (f.slice(0, 400).map(i=>'<tr><td><input type="checkbox" ' + (alpMarcados.has(i.documento) ? 'checked ' : '') + 'onchange="alpMarcar(\'' + alpE(i.documento) + '\',this.checked)"></td>' +
      '<td><b>' + alpE(i.nombre) + '</b><br><span class="aud-ref">' + alpE(i.documento) + '</span><br><a href="#" data-d="' + alpE(i.documento) + '" onclick="abrirPlanillaVista(this.dataset.d);return false;">👁 Ver planilla</a></td><td>' + alpE(i.programa || '—') + '<br><span class="aud-ref">' + alpE(i.sede || '(sin sede)') + '</span></td><td>' + alpE(i.empresa || '—') + '</td>' +
      '<td>' + i.alertas.map(a=>'<div title="' + alpE(a.detalle) + '" style="margin:2px 0;"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + ALP_COLOR[a.nivel] + ';margin-right:5px;"></span>' + alpE(a.titulo) + '</div>').join('') + '</td>' +
      '<td class="aud-nw">' + (i.ultimo_aviso ? new Date(i.ultimo_aviso).toLocaleDateString('es-CO') : '—') + '</td></tr>').join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">Sin estudiantes con esas condiciones. 🎉</td></tr>') + '</tbody></table></div>' +
    (f.length > 400 ? '<p class="helptext">Se muestran los primeros 400: afina los filtros o descarga el Excel.</p>' : '');
  const q = document.getElementById('alpQ'); let t;
  q.oninput = ()=>{ clearTimeout(t); t = setTimeout(()=>{ alpSel.texto = q.value; alpDibujar(); const n = document.getElementById('alpQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  [['alpSede', 'sede'], ['alpProg', 'programa'], ['alpMod', 'modalidad'], ['alpNiv', 'nivel']].forEach(([id, k])=>{ document.getElementById(id).onchange = function(){ alpSel[k] = this.value; alpDibujar(); }; });
}
function alpMarcar(doc, v){ if(v) alpMarcados.add(doc); else alpMarcados.delete(doc); const f = alpFiltradas(); }
function alpMarcarTodos(v){ alpFiltradas().forEach(i=>{ if(v) alpMarcados.add(i.documento); else alpMarcados.delete(i.documento); }); alpDibujar(); }
function alpAvisarAbrir(){
  const lista = alpFiltradas().filter(i=>alpMarcados.has(i.documento)); if(!lista.length){ toast('Marca al menos un estudiante', true); return; }
  const con = lista.filter(i=>i.alertas.some(a=>a.avisa)).length, sinC = lista.filter(i=>!i.tiene_correo).length;
  const prev = document.getElementById('alpModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'alpModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:560px;"><h3 style="margin:0 0 6px;">📨 Avisar a los estudiantes</h3>' +
    '<p>Se enviará un <b>aviso de advertencia</b> a <b>' + con + '</b> estudiante(s) con lo que les falta (texto fijo del sistema). Las alertas «solo personal» no se envían al estudiante. No se repite el aviso a quien ya recibió uno en las últimas 24 horas.</p>' +
    '<label style="display:flex;gap:8px;margin:6px 0;"><input type="checkbox" checked disabled> En el perfil del estudiante (campana 🔔)</label>' +
    '<label style="display:flex;gap:8px;margin:6px 0;"><input type="checkbox" id="alpCorreo" checked> También por correo electrónico' + (sinC ? ' <span class="aud-ref">(' + sinC + ' sin correo registrado: solo perfil)</span>' : '') + '</label>' +
    '<div id="alpMsg" style="font-size:13px;margin:6px 0;"></div><div class="actions-row" style="justify-content:flex-end;"><button class="ghost" onclick="document.getElementById(\'alpModal\').remove()">Cancelar</button><button class="primary" id="alpEnv" onclick="alpAvisar()">Enviar avisos</button></div></div>';
  document.body.appendChild(m);
}
async function alpAvisar(){
  const lista = alpFiltradas().filter(i=>alpMarcados.has(i.documento)), b = document.getElementById('alpEnv'), r = document.getElementById('alpMsg');
  const items = lista.map(i=>({ documento: i.documento, codigos: i.alertas.filter(a=>a.avisa).map(a=>a.codigo) })).filter(x=>x.codigos.length);
  if(!items.length){ r.innerHTML = '<span style="color:var(--danger)">Ninguno de los marcados tiene alertas que se avisen al estudiante.</span>'; return; }
  b.disabled = true;
  const { data, error } = await sb.rpc('admin_alertas_avisar', { p_items: items, p_correo: document.getElementById('alpCorreo').checked });
  if(error){ b.disabled = false; r.innerHTML = '<span style="color:var(--danger)">' + alpE(error.message) + '</span>'; return; }
  document.getElementById('alpModal').remove();
  toast(data.avisados + ' aviso(s) enviados' + (data.omitidos ? ' · ' + data.omitidos + ' omitidos (ya avisados hoy)' : '') + (data.sin_correo ? ' · ' + data.sin_correo + ' sin correo' : ''));
  abrirAlertas();
}
function alpExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel', true); return; }
  const f = alpFiltradas();
  const filas = [['Documento', 'Estudiante', 'Programa', 'Sede', 'Modalidad', 'Empresa', 'Prioridad más alta', 'Qué le falta', 'Detalle', 'Último aviso']].concat(f.map(i=>[i.documento, i.nombre, i.programa, i.sede, i.modalidad, i.empresa,
    ALP_NIVEL[i.alertas.some(a=>a.nivel === 'alta') ? 'alta' : i.alertas.some(a=>a.nivel === 'media') ? 'media' : 'baja'], i.alertas.map(a=>a.titulo).join(' | '), i.alertas.map(a=>a.detalle).join(' | '), i.ultimo_aviso ? new Date(i.ultimo_aviso).toLocaleDateString('es-CO') : '']));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), 'Alertas'); XLSX.writeFile(wb, 'alertas-procesos-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}
