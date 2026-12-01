/* ============================= RECUPERACIÓN DE CONTRASEÑA · DIAGNÓSTICO (administrador) =============================
   Panel → Comunicación → «Recuperación de contraseña». Muestra qué pasó con cada «¿Olvidaste tu contraseña?»:
   enviado, sin correo, correo mal escrito, sin acceso creado, freno por intentos, error de Gmail, falta configurar Gmail.
   Requiere recuperacion-diagnostico-etapa91.sql (permiso «Estudiantes registrados»). No muestra códigos ni contraseñas. */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ETQ = {
    enviado: ['✅ Correo enviado', 'ok'], pendiente: ['⏳ Sin confirmar envío', ''], error_envio: ['❌ Falló el envío (Gmail)', 'bad'],
    sin_correo: ['⚠️ La cuenta no tiene correo', 'bad'], correo_invalido: ['⚠️ Correo mal escrito', 'bad'],
    estudiante_sin_acceso: ['⚠️ Estudiante sin acceso creado', 'bad'], sin_cuenta: ['ℹ️ No existe esa cuenta', ''],
    freno_cuenta: ['⏸ Frenado: 3 códigos en 1 hora', ''], freno_global: ['⏸ Frenado: demasiadas solicitudes', ''],
    usuario_invalido: ['ℹ️ Usuario inválido', ''], sin_configuracion: ['🚫 Falta configurar Gmail en la función', 'bad'], error_servidor: ['🚫 Error del servidor', 'bad']
  };
  const AYUDA = {
    error_envio: 'Gmail rechazó el envío. Mira el detalle: suele ser la contraseña de aplicación vencida o el límite diario de Gmail.',
    sin_configuracion: 'En Supabase → Edge Functions → Secrets faltan GMAIL_USER y GMAIL_APP_PASSWORD (o hay que volver a desplegar enviar-correo).',
    error_servidor: 'La función enviar-correo no pudo hablar con la base de datos: falta ejecutar un SQL o volver a desplegar la función.'
  };
  const etq = r => { const e = ETQ[r] || [r, '']; return '<span class="chip ' + (e[1] === 'ok' ? 'ok' : '') + '"' + (e[1] === 'bad' ? ' style="background:#fde8e8;color:#b3261e"' : '') + '>' + E(e[0]) + '</span>'; };
  const cerrar = () => { const m = document.getElementById('recdModal'); if(m) m.remove(); };
  const fecha = d => { try { return new Date(d).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }); } catch(_) { return d || ''; } };
  const falta = e => e && /does not exist|Could not find/i.test(e.message || '') ? ' (¿ejecutaste recuperacion-diagnostico-etapa91.sql?)' : '';

  window.abrirRecuperacionDiag = async function(buscar){
    const q = typeof buscar === 'string' ? buscar.trim() : '';
    const r = await sb.rpc('admin_recuperacion_resumen', { p_buscar: q || null });
    if(r.error){ toast(r.error.message + falta(r.error), true); return; }
    const d = r.data || {}, c = d.conteo || {};
    let per = null;
    if(q){ const p = await sb.rpc('admin_recuperacion_persona', { p_usuario: q }); if(!p.error) per = p.data; }
    let m = document.getElementById('recdModal');
    if(!m){ m = document.createElement('div'); m.id = 'recdModal'; m.className = 'cor-modal'; m.innerHTML = '<div class="cor-caja" id="recdCaja" role="dialog" aria-modal="true" style="max-width:860px;max-height:90vh;overflow:auto;"></div>'; m.addEventListener('click', ev => { if(ev.target === m) cerrar(); }); document.body.appendChild(m); }
    const total = Object.values(c).reduce((a, b) => a + b, 0);
    const alertas = Object.keys(AYUDA).filter(k => c[k] > 0).map(k => '<div style="background:#fff4e5;border:1px solid #f0c987;border-radius:8px;padding:8px 10px;margin:6px 0;font-size:13px;"><b>' + E(ETQ[k][0]) + ' (' + c[k] + ' en 7 días):</b> ' + E(AYUDA[k]) + '</div>').join('');
    document.getElementById('recdCaja').innerHTML =
      '<h3 style="margin:0 0 4px;">Recuperación de contraseña</h3>' +
      '<p class="helptext" style="margin:0 0 10px;text-align:justify;">Aquí ves qué pasó cuando alguien pulsó «¿Olvidaste tu contraseña?». No se muestran códigos ni contraseñas, y los correos salen parcialmente ocultos.</p>' +
      '<div class="field-row"><div class="field"><label>Buscar por documento o correo</label><input id="recdQ" value="' + E(q) + '" placeholder="Ej.: 1103949716" onkeydown="if(event.key===\'Enter\')abrirRecuperacionDiag(this.value)"></div>' +
      '<div class="field" style="align-self:flex-end;"><button class="primary" onclick="abrirRecuperacionDiag(document.getElementById(\'recdQ\').value)">Buscar</button> <button class="ghost" onclick="abrirRecuperacionDiag(\'\')">Ver todo</button></div></div>' +
      (per ? '<div style="background:#eef6f5;border:1px solid #bcd9d5;border-radius:8px;padding:10px 12px;margin:8px 0;"><b>' + E(per.nombre || per.usuario) + '</b> · acceso: ' + (per.tiene_acceso ? 'sí' : 'no') + ' · correo: ' + E(per.correo || 'ninguno') + ' · códigos pedidos en la última hora: ' + per.solicitudes_ultima_hora + '<div style="margin-top:6px;font-size:14px;"><b>Diagnóstico:</b> ' + E(per.diagnostico) + '</div></div>' : '') +
      (q ? '' : '<div style="margin:8px 0;"><b>Últimos 7 días:</b> ' + (total ? Object.keys(c).map(k => etq(k) + ' ' + c[k]).join(' &nbsp; ') : 'sin solicitudes registradas todavía (la bitácora empieza a llenarse desde que ejecutaste el SQL).') + '</div>' + alertas) +
      (q ? '' : '<div class="subhead" style="margin-top:12px;">Estudiantes con acceso pero sin correo válido: ' + d.sin_correo_n + '</div>' +
        (d.sin_correo_n ? '<p class="helptext" style="margin:0 0 6px;">A ellos NUNCA les llega el código. Corrige el correo en «Modificar estudiante» (se muestran los primeros 100).</p><div class="cupos-wrap" style="max-height:200px;overflow:auto;"><table class="cupos-table" style="min-width:520px"><thead><tr><th>Documento</th><th>Nombre</th><th>Problema</th><th></th></tr></thead><tbody>' +
          (d.sin_correo || []).map(x => '<tr><td>' + E(x.documento) + '</td><td>' + E(x.nombre) + '</td><td>' + E(x.problema) + '</td><td><button class="ghost cp-del" onclick="abrirRecuperacionDiag(\'' + E(x.documento) + '\')">Ver</button></td></tr>').join('') + '</tbody></table></div>' : '')) +
      '<div class="subhead" style="margin-top:12px;">' + (q ? 'Solicitudes de «' + E(q) + '»' : 'Últimas solicitudes') + '</div>' +
      ((d.registros || []).length ? '<div class="cupos-wrap" style="max-height:300px;overflow:auto;"><table class="cupos-table" style="min-width:640px"><thead><tr><th>Fecha</th><th>Usuario</th><th>Resultado</th><th>Correo</th><th>Detalle</th></tr></thead><tbody>' +
        d.registros.map(x => '<tr><td>' + E(fecha(x.creado)) + '</td><td>' + E(x.identificador) + '</td><td>' + etq(x.resultado) + '</td><td>' + E(x.correo_mask || '') + '</td><td style="font-size:12px;">' + E(x.detalle || '') + '</td></tr>').join('') + '</tbody></table></div>'
        : '<p class="helptext">Sin registros.</p>') +
      '<div class="actions-row" style="margin-top:10px;"><button class="ghost" onclick="document.getElementById(\'recdModal\').remove()">Cerrar</button></div>';
  };
})();
