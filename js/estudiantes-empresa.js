/* ===== ESTUDIANTES Y SU EMPRESA (administrador) =====
   Requiere estudiantes-y-empresa-etapa143.sql. Va en js/ y se carga en administrador.html (después de cambio-programa.js).
   Muestra quién está en qué empresa: asignados a un cupo y Contrato de Aprendizaje formalizado.
   Seguridad: solo lectura; la función admin_rel_empresa_lista exige el permiso «est_empresa» en la base de datos. */
const emeE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let emeFilas = [], emeVista = 'estudiante';
function emeF(d){ if(!d) return ''; try{ return new Date(d).toLocaleDateString('es-CO', { year: 'numeric', month: '2-digit', day: '2-digit' }); }catch(_){ return ''; } }
function abrirEstudiantesEmpresa(){
  const el = spaPantalla('screen-admin-estudiantes-empresa'); if(!el) return;
  showScreen('screen-admin-estudiantes-empresa');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🏢 Estudiantes y su empresa</h2>' +
    '<p class="helptext" style="text-align:justify;">Los estudiantes que ya completaron el proceso con la empresa: los <b>asignados a un cupo</b> de una empresa y los de <b>Contrato de Aprendizaje</b> con contrato formalizado. Busca por estudiante, documento o empresa, cambia entre ver la lista por estudiante o por empresa, y descarga el Excel.</p>' +
    '<div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">' +
    '<div class="field" style="min-width:260px;"><label>Buscar (estudiante, documento, empresa o NIT)</label><input id="emeQ" placeholder="Escribe y pulsa Enter" maxlength="80"></div>' +
    '<div class="field"><label>Tipo de proceso</label><select id="emeT"><option value="">Todos</option><option>Asignado a empresa</option><option>Contrato formalizado</option></select></div>' +
    '<div class="field"><label>Ver la lista</label><select id="emeV"><option value="estudiante">Por estudiante</option><option value="empresa">Por empresa</option></select></div>' +
    '<div class="field"><button class="primary" onclick="emeCargar()">Buscar</button></div>' +
    '<div class="field"><button class="ghost" onclick="emeExcel()">⬇ Descargar Excel</button></div></div>' +
    '<div id="emeRes" style="margin-top:10px;"></div><div id="emeLista"></div>';
  document.getElementById('emeQ').addEventListener('keydown', e=>{ if(e.key === 'Enter') emeCargar(); });
  document.getElementById('emeV').addEventListener('change', e=>{ emeVista = e.target.value; emePintar(); });
  emeVista = 'estudiante'; emeCargar();
}
async function emeCargar(){
  const l = document.getElementById('emeLista'); l.innerHTML = '<p class="helptext">Cargando…</p>';
  const { data, error } = await sb.rpc('admin_rel_empresa_lista', { p_texto: document.getElementById('emeQ').value, p_tipo: document.getElementById('emeT').value, p_limite: 3000 });
  if(error){ l.innerHTML = '<p style="color:var(--danger)">' + emeE(error.message) + '</p>'; document.getElementById('emeRes').innerHTML = ''; return; }
  emeFilas = Array.isArray(data) ? data : [];
  emePintar();
}
function emePintar(){
  const r = document.getElementById('emeRes'), l = document.getElementById('emeLista'); if(!r || !l) return;
  const asig = emeFilas.filter(x=>x.tipo === 'Asignado a empresa').length, con = emeFilas.length - asig;
  const emp = new Set(emeFilas.map(x=>(x.empresa || '') + '|' + (x.nit || ''))).size;
  const tarj = (v, t)=>'<div style="flex:1;min-width:140px;background:#EEF3F7;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:22px;font-weight:700;color:#12355B;">' + v + '</div><div class="aud-ref">' + t + '</div></div>';
  r.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + tarj(emeFilas.length, 'Estudiantes con proceso completado') + tarj(asig, 'Asignados a empresa') + tarj(con, 'Contrato formalizado') + tarj(emp, 'Empresas distintas') + '</div>';
  if(!emeFilas.length){ l.innerHTML = '<p class="helptext">No se encontraron resultados.</p>'; return; }
  if(emeVista === 'empresa'){
    const g = {}; emeFilas.forEach(x=>{ const k = (x.empresa || '(sin empresa)') + '|' + (x.nit || ''); (g[k] = g[k] || { empresa: x.empresa || '(sin empresa)', nit: x.nit || '', est: [] }).est.push(x); });
    const gs = Object.keys(g).map(k=>g[k]).sort((a, b)=>b.est.length - a.est.length || String(a.empresa).localeCompare(String(b.empresa)));
    l.innerHTML = gs.map(x=>'<div class="card" style="margin:8px 0;"><div class="section-bar deep">' + emeE(x.empresa) + (x.nit ? ' · NIT ' + emeE(x.nit) : '') + ' — ' + x.est.length + ' estudiante(s)</div>' +
      '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Documento</th><th>Programa</th><th>Sede</th><th>Tipo</th><th>Fecha</th></tr></thead><tbody>' +
      x.est.map(s=>'<tr><td><b>' + emeE(s.estudiante) + '</b></td><td>' + emeE(s.documento) + '</td><td>' + emeE(s.programa) + '</td><td>' + emeE(s.sede) + '</td><td>' + emeE(s.tipo) + '</td><td class="aud-nw">' + emeF(s.fecha) + '</td></tr>').join('') +
      '</tbody></table></div></div>').join('');
  } else {
    l.innerHTML = '<div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Estudiante</th><th>Documento</th><th>Empresa</th><th>NIT</th><th>Programa</th><th>Sede</th><th>Modalidad</th><th>Tipo</th><th>Fecha</th></tr></thead><tbody>' +
      emeFilas.map(s=>'<tr><td><b>' + emeE(s.estudiante) + '</b></td><td>' + emeE(s.documento) + '</td><td><b>' + emeE(s.empresa) + '</b></td><td>' + emeE(s.nit) + '</td><td>' + emeE(s.programa) + '</td><td>' + emeE(s.sede) + '</td><td>' + emeE(s.modalidad) + '</td><td>' + emeE(s.tipo) + '</td><td class="aud-nw">' + emeF(s.fecha) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }
}
async function emeExcel(){
  try{ await cargarLibs('xlsx'); }catch(_){ toast('No se pudo cargar el generador de Excel', true); return; }
  if(!emeFilas.length){ toast('No hay resultados para descargar', true); return; }
  const f = [['Documento', 'Estudiante', 'Empresa', 'NIT', 'Programa', 'Sede', 'Semestre', 'Modalidad', 'Tipo de proceso', 'Jornada', 'Fecha']].concat(emeFilas.map(r=>[r.documento, r.estudiante, r.empresa, r.nit, r.programa, r.sede, r.semestre, r.modalidad, r.tipo, r.jornada || '', emeF(r.fecha)]));
  const ws = XLSX.utils.aoa_to_sheet(f); ws['!cols'] = [{ wch: 14 }, { wch: 34 }, { wch: 38 }, { wch: 14 }, { wch: 56 }, { wch: 14 }, { wch: 10 }, { wch: 30 }, { wch: 22 }, { wch: 10 }, { wch: 12 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Estudiantes y empresa');
  XLSX.writeFile(wb, 'estudiantes-y-empresa-' + new Date().toISOString().slice(0, 10) + '.xlsx');
}
