/* ============================= INGRESOS POR DÍA (dentro de Auditoría, solo administrador) =============================
   Tarjeta «Ingresos a la plataforma por día» en la pantalla de Auditoría: ingresos, personas distintas y desglose por rol, con barras y descarga CSV.
   Usa el rango «Desde/Hasta» de la auditoría. Requiere auditoria-ingresos-dia-etapa94.sql. Solo cuenta; no muestra nombres. */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROL = { estudiante:'Estudiantes', empresa:'Empresas', empresa_ca:'Empresas CA', supervisor:'Supervisores' };
  let FILAS = [];
  const rolTxt = r => ROL[r] || 'Personal (' + r + ')';
  const fmt = d => { const [y, m, dd] = String(d).split('-'); return dd + '/' + m + '/' + y; };
  window.audIngresosCargar = async function(){
    const c = document.getElementById('audIngCuerpo'); if(!c) return;
    const d1 = (document.getElementById('audDesde') || {}).value, d2 = (document.getElementById('audHasta') || {}).value;
    c.innerHTML = '<p style="color:var(--muted)">Cargando…</p>';
    const r = await sb.rpc('admin_auditoria_ingresos_dia', { p_desde: d1 || null, p_hasta: d2 || null });
    if(r.error){ c.innerHTML = '<p style="color:var(--danger)">' + E(r.error.message) + (/does not exist|Could not find/i.test(r.error.message) ? ' (¿ejecutaste auditoria-ingresos-dia-etapa94.sql?)' : '') + '</p>'; return; }
    FILAS = r.data || [];
    if(!FILAS.length){ c.innerHTML = '<p class="helptext">No hay ingresos registrados en ese rango.</p>'; return; }
    const max = Math.max(...FILAS.map(f => f.ingresos)), tot = FILAS.reduce((a, f) => a + f.ingresos, 0), pico = FILAS.reduce((a, f) => f.ingresos > a.ingresos ? f : a, FILAS[0]);
    c.innerHTML = '<p style="margin:4px 0 8px;font-size:14px;"><b>' + tot + '</b> ingresos en <b>' + FILAS.length + '</b> día(s) con actividad · promedio <b>' + (tot / FILAS.length).toFixed(1) + '</b> por día · día más activo: <b>' + fmt(pico.dia) + '</b> (' + pico.ingresos + ')</p>' +
      '<div class="cupos-wrap" style="max-height:340px;overflow:auto;"><table class="cupos-table" style="min-width:560px"><thead><tr><th>Día</th><th>Ingresos</th><th>Personas distintas</th><th>Por rol</th><th style="width:30%"></th></tr></thead><tbody>' +
      FILAS.slice().reverse().map(f => '<tr><td>' + fmt(f.dia) + '</td><td><b>' + f.ingresos + '</b></td><td>' + f.personas + '</td><td style="font-size:12px;">' + Object.keys(f.por_rol || {}).map(k => E(rolTxt(k)) + ': ' + f.por_rol[k]).join(' · ') + '</td><td><div style="background:#0f7c83;height:10px;border-radius:5px;width:' + Math.max(3, Math.round(f.ingresos / max * 100)) + '%"></div></td></tr>').join('') + '</tbody></table></div>';
  };
  window.audIngresosCsv = function(){
    if(!FILAS.length){ toast('No hay datos para descargar', true); return; }
    const roles = Array.from(new Set(FILAS.flatMap(f => Object.keys(f.por_rol || {}))));
    const lin = [['Día', 'Ingresos', 'Personas distintas'].concat(roles.map(rolTxt)).join(';')].concat(FILAS.map(f => [f.dia, f.ingresos, f.personas].concat(roles.map(r => (f.por_rol || {})[r] || 0)).join(';')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lin.join('\r\n')], { type:'text/csv;charset=utf-8' })); a.download = 'ingresos-por-dia.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  function poner(){
    const el = document.getElementById('screen-admin-auditoria'); if(!el || document.getElementById('audIngCard')) return;
    const ref = el.querySelector('.card'); if(!ref) return;
    const w = document.createElement('div'); w.className = 'card'; w.id = 'audIngCard';
    w.innerHTML = '<b>📈 Ingresos a la plataforma por día</b><p class="helptext" style="margin:4px 0;">Cuántas veces y cuántas personas distintas entraron cada día (hora de Colombia), según el rango Desde/Hasta de arriba. Solo cuenta ingresos; no muestra nombres.</p>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" onclick="audIngresosCargar()">Ver ingresos por día</button><button class="ghost" onclick="audIngresosCsv()">⬇ Descargar CSV</button></div><div id="audIngCuerpo"></div>';
    ref.insertAdjacentElement('afterend', w);
  }
  if(typeof abrirAuditoria === 'function'){
    const o = abrirAuditoria;
    abrirAuditoria = async function(){ const r = await o.apply(this, arguments); poner(); return r; };
  }
})();
