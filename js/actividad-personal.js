/* ===== ACTIVIDAD DEL PERSONAL POR DÍA DE TRABAJO (solo administrador) =====
   Requiere actividad-personal-etapa128.sql y la auditoría (etapa 19). Va en js/ y se carga en administrador.html después de auditoria.js.
   Por día y por persona: primera y última acción, ingresos, cuántas veces creó / modificó / eliminó / exportó y lo principal que hizo; además quién no tuvo actividad. */
let acpDatos = null, acpIncluirSup = false;
const acpE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function acpRol(r){ const f = (typeof AUD_ROLES !== 'undefined') ? AUD_ROLES.find(x=>x[0] === r) : null; return f ? f[1] : (r || '—'); }
function acpFecha(d){ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
function acpHoy(n){ const x = new Date(Date.now() - 5 * 3600000 - (n || 0) * 86400000); return x.toISOString().slice(0, 10); }

async function abrirActividadPersonal(){
  if(!requireSupabase()) return;
  const el = spaPantalla('screen-admin-actividad'); if(!el) return;
  showScreen('screen-admin-actividad');
  el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><h2 style="margin:6px 0;">🗓 Actividad del personal por día</h2>' +
    '<p class="helptext">Control de lo que hace cada persona encargada dentro de la plataforma, por día de trabajo. Sale del registro de auditoría (hora de Colombia).</p>' +
    '<div class="actions-row" style="justify-content:flex-start;align-items:flex-end;flex-wrap:wrap;gap:8px;">' +
    '<div class="field"><label>Desde</label><input type="date" id="acpD" value="' + acpHoy(6) + '"></div><div class="field"><label>Hasta</label><input type="date" id="acpH" value="' + acpHoy(0) + '"></div>' +
    '<button class="ghost" onclick="acpRango(0,0)">Hoy</button><button class="ghost" onclick="acpRango(1,1)">Ayer</button><button class="ghost" onclick="acpRango(6,0)">7 días</button><button class="ghost" onclick="acpRango(29,0)">30 días</button>' +
    '<label style="font-size:13px;"><input type="checkbox" id="acpSup"' + (acpIncluirSup ? ' checked' : '') + '> Incluir supervisores</label><button class="primary" onclick="acpCargar()">Consultar</button><button class="ghost" onclick="acpExcel()">⬇ Excel</button></div>' +
    '<div id="acpRes" style="margin-top:10px;"></div>';
  acpCargar();
}
function acpRango(a, b){ document.getElementById('acpD').value = acpHoy(a); document.getElementById('acpH').value = acpHoy(b); acpCargar(); }
async function acpCargar(){
  const r = document.getElementById('acpRes'); r.innerHTML = '<p class="helptext">Consultando…</p>'; acpIncluirSup = document.getElementById('acpSup').checked;
  const { data, error } = await sb.rpc('admin_actividad_personal', { p_desde: document.getElementById('acpD').value, p_hasta: document.getElementById('acpH').value, p_incluir_supervisores: acpIncluirSup });
  if(error){ r.innerHTML = '<p style="color:var(--danger)">' + acpE(error.message) + ' (¿ejecutaste actividad-personal-etapa128.sql?)</p>'; return; }
  acpDatos = data; acpPintar();
}
function acpPintar(){
  const d = acpDatos, f = d.dias || [], r = document.getElementById('acpRes');
  const personas = {}; f.forEach(x=>{ const p = personas[x.ref] = personas[x.ref] || { usuario: x.usuario, rol: x.rol, acciones: 0, dias: 0, ingresos: 0 }; p.acciones += x.acciones; p.dias++; p.ingresos += x.ingresos; });
  const lista = Object.values(personas).sort((a, b)=>b.acciones - a.acciones), max = Math.max(1, ...lista.map(p=>p.acciones));
  const tarj = (n, t, c)=>'<div style="background:#fff;border-left:5px solid ' + c + ';border-radius:8px;padding:8px 14px;box-shadow:0 1px 3px #0002;min-width:150px;"><div style="font-size:24px;font-weight:700;">' + n + '</div><div style="font-size:12px;color:#555;">' + t + '</div></div>';
  r.innerHTML = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:8px 0;">' + tarj(lista.length, 'personas con actividad', '#0f766e') + tarj(lista.reduce((s, p)=>s + p.acciones, 0), 'acciones (crear, modificar, eliminar, exportar)', '#d97706') + tarj((d.sin_actividad || []).length, 'sin actividad en el periodo', '#64748b') + '</div>' +
    '<div class="card" style="margin:8px 0;"><b>Acciones por persona</b>' + (lista.length ? lista.map(p=>'<div style="display:flex;align-items:center;gap:8px;margin:4px 0;"><div style="width:250px;font-size:12.5px;text-align:right;">' + acpE(p.usuario) + ' <span class="aud-ref">(' + acpE(acpRol(p.rol)) + ')</span></div>' +
      '<div style="flex:1;background:#eef2f2;border-radius:6px;height:20px;"><div style="width:' + Math.max(3, Math.round(p.acciones * 100 / max)) + '%;background:#0f766e;height:20px;border-radius:6px;"></div></div><b style="width:90px;font-size:13px;">' + p.acciones + ' · ' + p.dias + ' día(s)</b></div>').join('') : '<p class="helptext">Sin actividad en este periodo.</p>') + '</div>' +
    '<div class="cupos-wrap"><table class="cupos-table" style="min-width:980px"><thead><tr><th>Día</th><th>Persona</th><th>Rol</th><th>Primera</th><th>Última</th><th>Ingresos</th><th>Creó</th><th>Modificó</th><th>Eliminó</th><th>Exportó</th><th>Lo principal que hizo</th><th></th></tr></thead><tbody>' +
    (f.map((x, i)=>'<tr><td class="aud-nw">' + acpFecha(x.dia) + '</td><td><b>' + acpE(x.usuario) + '</b></td><td>' + acpE(acpRol(x.rol)) + '</td><td>' + x.primera + '</td><td>' + x.ultima + '</td><td class="cp-c">' + x.ingresos + '</td><td class="cp-c">' + x.crear + '</td><td class="cp-c">' + x.modificar + '</td><td class="cp-c">' + (x.eliminar ? '<b style="color:#dc2626">' + x.eliminar + '</b>' : 0) + '</td><td class="cp-c">' + x.exportar + '</td>' +
      '<td>' + (x.principales || []).map(p=>acpE(p.actividad) + ' <span class="aud-ref">×' + p.veces + '</span>').join('<br>') + '</td><td><button class="ghost cp-del" onclick="acpDetalle(' + i + ')">Ver todo</button></td></tr>').join('') || '<tr><td colspan="12" style="text-align:center;color:var(--muted)">Sin actividad del personal en este periodo.</td></tr>') + '</tbody></table></div>' +
    ((d.sin_actividad || []).length ? '<div class="card" style="margin-top:10px;"><b>Sin ninguna actividad en el periodo</b><p style="margin:4px 0 0;">' + d.sin_actividad.map(x=>acpE(x.usuario) + ' <span class="aud-ref">(' + acpE(acpRol(x.rol)) + ')</span>').join(' · ') + '</p></div>' : '');
}
async function acpDetalle(i){
  const x = acpDatos.dias[i]; const { data, error } = await sb.rpc('admin_actividad_detalle', { p_dia: x.dia, p_ref: x.ref }); if(error){ toast(error.message, true); return; }
  const prev = document.getElementById('acpModal'); if(prev) prev.remove();
  const m = document.createElement('div'); m.id = 'acpModal'; m.className = 'cor-modal';
  m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:820px;max-height:88vh;overflow:auto;"><h3 style="margin:0 0 4px;">' + acpE(x.usuario) + ' · ' + acpFecha(x.dia) + '</h3><p class="helptext">' + acpE(acpRol(x.rol)) + ' · ' + data.length + ' registro(s)</p>' +
    '<table class="cupos-table"><thead><tr><th>Hora</th><th>Tipo</th><th>Actividad</th><th>Módulo</th><th>Sobre qué</th></tr></thead><tbody>' + data.map(e=>'<tr><td class="aud-nw">' + e.hora + '</td><td>' + acpE(e.tipo) + '</td><td>' + acpE(e.actividad) + '</td><td>' + acpE(e.modulo) + '</td><td>' + acpE(e.objeto) + '</td></tr>').join('') + '</tbody></table>' +
    '<div class="actions-row" style="justify-content:flex-end;margin-top:10px;"><button class="ghost" onclick="document.getElementById(\'acpModal\').remove()">Cerrar</button></div></div>';
  document.body.appendChild(m);
}
function acpExcel(){
  if(typeof XLSX === 'undefined' || !acpDatos){ toast('Primero consulta un periodo', true); return; }
  const f = [['Día', 'Persona', 'Rol', 'Primera acción', 'Última acción', 'Ingresos', 'Creó', 'Modificó', 'Eliminó', 'Exportó', 'Lo principal que hizo']].concat((acpDatos.dias || []).map(x=>[acpFecha(x.dia), x.usuario, acpRol(x.rol), x.primera, x.ultima, x.ingresos, x.crear, x.modificar, x.eliminar, x.exportar, (x.principales || []).map(p=>p.actividad + ' ×' + p.veces).join(' | ')]));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(f), 'Actividad');
  if((acpDatos.sin_actividad || []).length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Persona', 'Rol']].concat(acpDatos.sin_actividad.map(x=>[x.usuario, acpRol(x.rol)]))), 'Sin actividad');
  XLSX.writeFile(wb, 'actividad-personal-' + acpDatos.desde + '-a-' + acpDatos.hasta + '.xlsx');
  try{ sb.rpc('registrar_evento', { p_tipo: 'exportar', p_modulo: 'Auditoría', p_actividad: 'Exportó la actividad del personal a Excel' }); }catch(_){}
}
