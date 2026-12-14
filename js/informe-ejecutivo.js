/* ===== INFORME EJECUTIVO · se arma dentro de la plataforma y se exporta a PDF, Word y diapositivas =====
   Requiere informe-ejecutivo-app-etapa150.sql. Va en js/ (con js/vendor/docx.iife.js y js/vendor/pptxgen.bundle.js) y se carga en administrador.html.
   Permiso: «Informe ejecutivo» (inf_ejecutivo). Las cifras vienen del servidor ya calculadas (solo conteos, sin nombres ni documentos).
   SEGURIDAD: todo se valida en el servidor; las librerías de Word y diapositivas van en el propio sitio (sin servidores externos);
   cada guardado, eliminación y exportación queda en la auditoría; lo que se escribe se muestra siempre «escapado». */
const IEX_PAL = ['#0E7C7B', '#C9741F', '#0B3B3C', '#6B8E8C', '#B0413E', '#4C6EF5', '#8A6D3B', '#2E9E6B'];
const IEX_INK = '#0B3B3C', IEX_MUTED = '#4A6663', IEX_LINE = '#CFE3E1';
const IEX_EST = { aprobada:'Aprobadas', devuelta:'Devueltas al estudiante', enviada:'En revisión', revision_fin:'En verificación financiera y académica', rechazada:'Rechazadas', borrador:'En borrador' };
const IEX_NOVEDADES = ['Datos generales del estudiante configurables: el administrador agrega, quita y modifica los campos de la ficha.', 'Lista desplegable de EPS con 24 opciones.',
  'Listado de visitas del supervisor: solo estudiantes con lugar asignado y fechas de inicio y fin.', 'Contrato de aprendizaje en dos caminos: quien ya firmó sube sus documentos sin repetir el proceso.',
  'Vista previa de perfiles: ver lo que ve el estudiante o la empresa, con datos inventados o de una persona real en solo lectura.', 'Informe ejecutivo dentro de la plataforma, con exportación a PDF, Word y diapositivas.'];
const IEX_SEGURIDAD = ['Acceso por rol y permisos: cada pantalla y cada acción del personal exige un permiso.', 'Datos protegidos en la base: las tablas sensibles no se consultan desde la página; todo pasa por funciones del servidor.',
  'Auditoría: cada cambio importante queda registrado con quién, cuándo y con el motivo; el registro no se puede modificar.', 'Firmas y claves: las vistas de solo lectura nunca envían las imágenes de las firmas ni contraseñas.',
  'Plazo de notas de las empresas: califican del 27 al 2 de cada mes; fuera de ese plazo el sistema rechaza el guardado y lo informa.'];
let IEX = { datos: null, T: {}, hist: [], vistoId: null, cargando: false, rango: null };
const iexHoy = () => new Date().toLocaleDateString('en-CA', { timeZone:'America/Bogota' });
function iexSumaDias(iso, n){ const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function iexFechaCorta(iso){ return iso ? new Date(iso + 'T12:00:00Z').toLocaleDateString('es-CO', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }) : ''; }
function iexPeriodoTxt(d){ const p = d && d.periodo; return p ? 'del ' + iexFechaCorta(p.desde) + ' al ' + iexFechaCorta(p.hasta) : ''; }
function iexDelta(a, b){ if(b == null) return ''; if(!b) return a ? 'antes: 0' : 'sin cambio (0)'; const c = Math.round((a - b) / b * 100); return (c > 0 ? '▲ ' : c < 0 ? '▼ ' : '= ') + Math.abs(c) + ' % frente al período anterior (' + iexN(b) + ')'; }

const iexE = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iexN = n => Number(n || 0).toLocaleString('es-CO');
const iexP = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
function iexSub(d){ const p = iexPeriodoTxt(d); return (p ? 'Período ' + p + ' · ' : '') + 'cifras actuales al ' + iexFecha(d.generado_en); }
const iexLineas = t => String(t || '').split('\n').map(x=>x.trim()).filter(Boolean);
function iexFecha(iso, conHora){
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString('es-CO', { day:'numeric', month:'long', year:'numeric', timeZone:'America/Bogota' }) + (conHora ? ', ' + d.toLocaleTimeString('es-CO', { hour:'2-digit', minute:'2-digit', timeZone:'America/Bogota' }) : '');
}
const iexTxt = (k, def) => (IEX.T[k] != null && IEX.T[k] !== '') ? IEX.T[k] : (def == null ? '' : def);

/* ---------------- Gráficos (SVG con texto; sirven en pantalla, en el PDF y como imagen para Word) ---------------- */
const iexFont = 'Arial, Helvetica, sans-serif';
function iexCorta(t, n){ t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
function iexSvgDonut(items, o){
  o = o || {}; const tot = items.reduce((s, x)=>s + x.v, 0) || 1, r = 120, C = 2 * Math.PI * r, cx = 170, W = 1040, H = Math.max(340, 70 + items.length * 46);
  let off = 0, arcs = '', leg = '';
  items.forEach((x, i)=>{ const d = x.v / tot * C, col = IEX_PAL[i % IEX_PAL.length];
    arcs += `<circle cx="${cx}" cy="${H / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="52" stroke-dasharray="${d.toFixed(2)} ${(C - d).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${cx} ${H / 2})"/>`; off += d;
    const p = x.v / tot * 100, ps = p < 1 && x.v > 0 ? '<1' : Math.round(p), y = (H - items.length * 46) / 2 + i * 46 + 28;
    leg += `<rect x="360" y="${y - 20}" width="26" height="26" rx="5" fill="${col}"/><text x="398" y="${y}" font-family="${iexFont}" font-size="22" fill="${IEX_INK}">${iexE(iexCorta(x.k, 36))}: <tspan font-weight="700">${iexN(x.v)}</tspan> (${iexE(ps)} %)</text>`; });
  const c = `<text x="${cx}" y="${H / 2 + 6}" text-anchor="middle" font-family="${iexFont}" font-size="44" font-weight="700" fill="${IEX_INK}">${iexE(o.centro || iexN(tot))}</text><text x="${cx}" y="${H / 2 + 36}" text-anchor="middle" font-family="${iexFont}" font-size="20" fill="${IEX_MUTED}">${iexE(o.sub || '')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${iexE(o.alt || 'Gráfico de torta')}">${arcs}${c}${leg}</svg>`;
}
function iexSvgBars(items, o){
  o = o || {}; const W = 900, lw = o.labelW || 340, vw = 100, bm = W - lw - vw - 24, rh = 46, H = items.length * rh + 12, mx = Math.max.apply(null, items.map(x=>x.v).concat([1]));
  let s = '';
  items.forEach((x, i)=>{ const y = 8 + i * rh, w = Math.max(3, Math.round(x.v / mx * bm)), col = (o.resalta != null && i === o.resalta) ? IEX_PAL[1] : IEX_PAL[0];
    s += `<text x="0" y="${y + 27}" font-family="${iexFont}" font-size="21" fill="${IEX_INK}">${iexE(iexCorta(x.k, 34))}</text><rect x="${lw}" y="${y + 5}" width="${w}" height="30" rx="5" fill="${col}"/><text x="${lw + w + 10}" y="${y + 28}" font-family="${iexFont}" font-size="22" font-weight="700" fill="${IEX_INK}">${iexN(x.v)}</text>`; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${iexE(o.alt || 'Gráfico de barras')}">${s}</svg>`;
}
function iexSvgLine(labels, series, o){
  o = o || {}; const W = 900, H = 380, L = 74, R = 24, T = 24, B = o.leyenda === false ? 56 : 92, n = labels.length;
  let mx = Math.max.apply(null, [1].concat(series.reduce((a, s)=>a.concat(s.values), []))); const paso = Math.pow(10, Math.floor(Math.log10(mx))); let step = paso; [1, 2, 2.5, 5, 10].some(m=>{ step = paso * m; return mx / step <= 5; }); const top = Math.ceil(mx / step) * step;
  const X = i => n > 1 ? L + (W - L - R) * i / (n - 1) : L + (W - L - R) / 2, Y = v => T + (H - T - B) * (1 - v / top);
  let s = ''; for(let g = 0; g <= top + 1e-9; g += step){ const y = Y(g); s += `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="${IEX_LINE}"/><text x="${L - 10}" y="${y + 6}" text-anchor="end" font-family="${iexFont}" font-size="18" fill="${IEX_MUTED}">${iexN(g)}</text>`; }
  const salto = Math.ceil(n / 8); labels.forEach((l, i)=>{ if(i % salto === 0 && (n - 1 - i >= salto || i === n - 1) || i === n - 1) s += `<text x="${X(i)}" y="${H - B + 28}" text-anchor="middle" font-family="${iexFont}" font-size="18" fill="${IEX_MUTED}">${iexE(l)}</text>`; });
  series.forEach((se, k)=>{ const col = IEX_PAL[k % IEX_PAL.length], pts = se.values.map((v, i)=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>` + se.values.map((v, i)=>(n <= 12 || i === n - 1) ? `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="5" fill="${col}"/>` : '').join('');
    if(o.leyenda !== false){ const lx = L + k * 200; s += `<rect x="${lx}" y="${H - 30}" width="22" height="6" rx="3" fill="${col}"/><text x="${lx + 30}" y="${H - 22}" font-family="${iexFont}" font-size="19" fill="${IEX_INK}">${iexE(iexCorta(se.name, 18))}</text>`; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${iexE(o.alt || 'Gráfico de líneas')}">${s}</svg>`;
}

/* ---------------- Modelo del informe (lo usan la pantalla, el PDF, Word y las diapositivas) ---------------- */
function iexModelo(d, hist){
  const e = d.estudiantes, so = d.solicitudes, em = d.empresas, co = d.contrato, se = d.seguimiento, ac = d.actividad, fu = d.funciones, pr = d.periodo, per = iexPeriodoTxt(d), mov = ac.auditoria_periodo != null ? ac.auditoria_periodo : ac.auditoria_30d;
  const est = k => (so.por_estado.find(x=>x.k === k) || { v:0 }).v;
  const sol = so.por_estado.map(x=>({ k: IEX_EST[x.k] || (x.k.charAt(0).toUpperCase() + x.k.slice(1)), v: x.v }));
  const secs = [], push = s => secs.push(s);
  push({ id:'resumen', eyebrow:'Resumen', title:`La plataforma atiende a ${iexN(e.total)} estudiantes y ${iexN(so.total)} solicitudes de práctica`,
    kpis:[{ n:iexN(e.total), l:'estudiantes registrados' }, { n:iexN(so.total), l:'solicitudes de práctica' }, { n:`${fu.instaladas} de ${fu.total}`, l:'funciones clave instaladas' }],
    bullets:['Reúne en un solo lugar la planilla, la solicitud de práctica, la asignación a empresas, las visitas y el seguimiento, con acceso por rol y auditoría.'] });
  push({ id:'cifras', eyebrow:'Cifras clave', title:`${iexP(e.con_modalidad, e.total)} % de los estudiantes ya tiene modalidad; ${iexN(e.sin_modalidad)} están pendientes`,
    chart:{ kind:'donut', items:[{ k:'Con modalidad', v:e.con_modalidad }, { k:'Sin modalidad', v:e.sin_modalidad }], centro:iexN(e.total), sub:'estudiantes' },
    kpis:[{ n:iexN(em.empresas), l:'empresas registradas' }, { n:iexN(em.cupos_creados), l:'cupos creados' }, { n:iexN(em.asignados), l:'estudiantes asignados a una empresa' }, { n:iexN(em.cuentas), l:'cuentas de empresa y supervisor' }] });
  push({ id:'solicitudes', eyebrow:'Solicitudes de práctica', title:`${iexP(est('aprobada'), so.total)} % de las solicitudes está aprobado: ${iexN(est('aprobada'))} de ${iexN(so.total)}`,
    chart:{ kind:'bars', items:sol, resalta:sol.findIndex(x=>x.k === IEX_EST.devuelta) },
    kpis:[{ n:iexN(est('devuelta')), l:'devueltas esperan corrección del estudiante' }, { n:iexN(est('enviada')), l:'en revisión' }] });
  const areas = d.por_area; if(areas.length) push({ id:'areas', eyebrow:'Estudiantes por área', title:`${areas[0].k} concentra ${iexP(areas[0].v, e.total)} % de los estudiantes: ${iexN(areas[0].v)} de ${iexN(e.total)}`, chart:{ kind:'bars', items:areas.slice(0, 10), resalta:0, labelW:380 } });
  const mods = d.por_modalidad.filter(x=>x.k !== '(sin modalidad)'); if(mods.length){ const tm = mods.reduce((s, x)=>s + x.v, 0);
    push({ id:'modalidad', eyebrow:'Modalidad de práctica', title:`${mods[0].k} es la modalidad de ${iexP(mods[0].v, tm)} % de los estudiantes con modalidad`, chart:{ kind:'donut', items:mods, centro:iexN(tm), sub:'con modalidad' } }); }
  const sedes = d.por_sede; push({ id:'sedes', eyebrow:'Estudiantes por sede', title: e.sin_sede > 0 ? `${iexN(e.sin_sede)} estudiantes (${iexP(e.sin_sede, e.total)} %) no tienen sede registrada` : 'Todos los estudiantes tienen sede registrada',
    chart:{ kind:'bars', items:sedes.slice(0, 12), resalta:sedes.findIndex(x=>x.k === '(sin sede)'), labelW:380 } });
  push({ id:'contrato', eyebrow:'Contrato de aprendizaje', title:`Contrato de aprendizaje: ${iexN(co.inscritos)} inscritos y ${iexN(co.procesos_activos)} procesos activos`,
    chart:{ kind:'bars', items:[{ k:'Estudiantes inscritos', v:co.inscritos }, { k:'Inscritos aptos', v:co.aptos }, { k:'Procesos activos con empresa', v:co.procesos_activos }, { k:'Contratados', v:co.contratados }], resalta:3 },
    kpis:[{ n:iexN(co.empresas), l:'empresas de contrato de aprendizaje' }, { n:iexN(co.contratos_por_revisar), l:'contratos firmados por revisar' }] });
  if(pr){ const cr = pr.por_estado_creadas.map(x=>({ k: IEX_EST[x.k] || x.k, v: x.v }));
    push({ id:'periodo', eyebrow:'Movimiento del período', title:`En el período se crearon ${iexN(pr.solicitudes_creadas)} solicitudes y se aprobaron ${iexN(pr.solicitudes_aprobadas)}`,
      kpis:[{ n:iexN(pr.solicitudes_creadas), l:'solicitudes creadas · ' + iexDelta(pr.solicitudes_creadas, pr.ant_solicitudes_creadas) }, { n:iexN(pr.solicitudes_aprobadas), l:'solicitudes aprobadas · ' + iexDelta(pr.solicitudes_aprobadas, pr.ant_solicitudes_aprobadas) },
        { n:iexN(pr.solicitudes_devueltas), l:'devueltas al estudiante' }, { n:iexN(pr.accesos_nuevos), l:'solicitudes de acceso nuevas · ' + iexDelta(pr.accesos_nuevos, pr.ant_accesos_nuevos) }],
      chart: cr.length ? { kind:'bars', items:cr, labelW:340 } : null, nota:'Período ' + per + ' (' + pr.dias + ' días), comparado con el período anterior de igual duración. La gráfica muestra en qué estado están hoy las solicitudes creadas en el período.' }); }
  push({ id:'actividad', eyebrow:'Uso de la plataforma', title:`${iexN(mov)} movimientos registrados ${pr ? 'en el período' : 'en los últimos 30 días'}`,
    chart:{ kind:'line', labels:ac.por_dia.map(x=>x.k.slice(8) + '/' + x.k.slice(5, 7)), series:[{ name:'Movimientos por día', values:ac.por_dia.map(x=>x.v) }], leyenda:false },
    kpis:[{ n:iexN(se.visitas_activas), l:'estudiantes con visita activa (hoy)' }, { n:iexN(se.inasistencias_pendientes), l:'inasistencias por resolver (hoy)' }].concat(pr ? [{ n:iexN(mov), l:'movimientos · ' + iexDelta(mov, pr.ant_auditoria) }] : []) });
  const h = (hist || []).slice().sort((a, b)=>new Date(a.creado) - new Date(b.creado)).map(x=>({ f:x.creado, e:x.estudiantes, m:x.con_modalidad, s:x.solicitudes, a:x.asignados }));
  if(!IEX.vistoId) h.push({ f:d.generado_en, e:e.total, m:e.con_modalidad, s:so.total, a:em.asignados });
  if(h.length >= 2) push({ id:'evolucion', eyebrow:'Evolución', title:`Así han cambiado las cifras entre ${h.length} informes guardados`,
    chart:{ kind:'line', labels:h.map(x=>new Date(x.f).toLocaleDateString('es-CO', { day:'2-digit', month:'2-digit', timeZone:'America/Bogota' })), series:[{ name:'Estudiantes', values:h.map(x=>x.e) }, { name:'Con modalidad', values:h.map(x=>x.m) }, { name:'Solicitudes', values:h.map(x=>x.s) }, { name:'Asignados', values:h.map(x=>x.a) }] } });
  const novedades = iexLineas(iexTxt('novedades', IEX_NOVEDADES.join('\n')));
  push({ id:'novedades', eyebrow:'Novedades y funciones', title:`${fu.instaladas} de ${fu.total} funciones clave están instaladas`, kpis:[{ n:`${fu.instaladas} de ${fu.total}`, l:'funciones clave instaladas' }], bullets:novedades, editable:'novedades', defecto:IEX_NOVEDADES.join('\n'),
    nota: fu.faltan.length ? 'Falta instalar: ' + fu.faltan.join('; ') + '.' : '' });
  push({ id:'seguridad', eyebrow:'Seguridad y control', title:`Cada cambio queda protegido y registrado: ${iexN(mov)} movimientos ${pr ? 'en el período' : 'en 30 días'}`, bullets:iexLineas(iexTxt('seguridad', IEX_SEGURIDAD.join('\n'))), editable:'seguridad', defecto:IEX_SEGURIDAD.join('\n') });
  const pend = [];
  if(e.sin_sede) pend.push(`${iexN(e.sin_sede)} estudiantes (${iexP(e.sin_sede, e.total)} %) sin sede registrada.`);
  if(e.sede_fuera_catalogo) pend.push(`${iexN(e.sede_fuera_catalogo)} estudiantes con una sede escrita fuera de las sedes oficiales.`);
  if(e.programa_fuera_catalogo) pend.push(`${iexN(e.programa_fuera_catalogo)} estudiantes con un programa fuera del catálogo oficial.`);
  if(e.sin_modalidad) pend.push(`${iexN(e.sin_modalidad)} estudiantes (${iexP(e.sin_modalidad, e.total)} %) sin modalidad.`);
  if(est('devuelta')) pend.push(`${iexN(est('devuelta'))} solicitudes devueltas esperando corrección del estudiante.`);
  if(est('enviada')) pend.push(`${iexN(est('enviada'))} solicitudes en revisión.`);
  if(e.sin_eps) pend.push(`${iexN(e.sin_eps)} de ${iexN(e.total)} estudiantes sin EPS registrada.`);
  if(se.inasistencias_pendientes) pend.push(`${iexN(se.inasistencias_pendientes)} inasistencias por resolver.`);
  if(se.cambios_empresa_pendientes) pend.push(`${iexN(se.cambios_empresa_pendientes)} cambios de empresa por resolver.`);
  if(co.contratos_por_revisar) pend.push(`${iexN(co.contratos_por_revisar)} contratos de aprendizaje firmados por revisar.`);
  if(fu.faltan.length) pend.push('Funciones por instalar: ' + fu.faltan.join('; ') + '.');
  iexLineas(iexTxt('pendientes_extra', '')).forEach(x=>pend.push(x));
  push({ id:'pendientes', eyebrow:'Pendientes y próximos pasos', title: pend.length ? `Quedan ${pend.length} pendientes por cerrar` : 'No hay pendientes por cerrar', bullets:pend, editable:'pendientes_extra', defecto:'', ayuda:'Escribe aquí pendientes adicionales (uno por línea); se suman a los que calcula el sistema.', soloExtra:true });
  const concl = iexLineas(iexTxt('conclusiones', [`La plataforma tiene ${fu.instaladas} de ${fu.total} funciones clave instaladas y atiende a ${iexN(e.total)} estudiantes.`, `Se han aprobado ${iexN(est('aprobada'))} de ${iexN(so.total)} solicitudes de práctica.`, pend.length ? `Hay ${pend.length} pendientes por cerrar, sobre todo de datos de los estudiantes.` : 'No hay pendientes por cerrar.'].join('\n')));
  push({ id:'cierre', eyebrow:'Cierre', title:'Conclusiones y apoyo que se solicita', bullets:concl, editable:'conclusiones', defecto:'', ayuda:'Edita las conclusiones (una por línea).', decision:iexTxt('decision', '') });
  secs.forEach(s=>{ s.comentario = iexTxt('c_' + s.id, ''); });
  return secs;
}

/* ---------------- Pantalla ---------------- */
function iexPantalla(){
  let el = document.getElementById('screen-admin-informe-ejecutivo');
  if(!el){ const ref = document.getElementById('screen-admin-hub') || document.querySelector('.screen'); if(!ref) return null;
    el = document.createElement('div'); el.className = 'screen'; el.id = 'screen-admin-informe-ejecutivo'; ref.parentNode.appendChild(el); }
  return el;
}
async function abrirInformeEjecutivo(){
  if(!requireSupabase()) return;
  const el = iexPantalla(); if(!el) return;
  el.innerHTML = `<button class="linkbtn" onclick="showScreen('screen-admin-hub')">← Volver al panel</button>
    <h2 style="margin:12px 0 4px;">Informe ejecutivo</h2>
    <p class="helptext" style="text-align:justify;">Arma el informe con las <b>cifras reales de hoy</b>, escribe tus comentarios y descárgalo en <b>PDF, Word o diapositivas</b>. Puedes <b>guardarlo</b> para compararlo con informes futuros. Solo se usan cantidades: no aparece ningún nombre, documento ni teléfono.</p>
    <div class="card"><div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;">
      <button class="ghost" id="iexBtnAct" onclick="iexCargar()">🔄 Cifras de hoy</button>
      <button class="primary" id="iexBtnGuardar" onclick="iexGuardar()">💾 Guardar este informe</button>
      <button class="ghost" onclick="iexExportar('pdf')">📄 PDF</button>
      <button class="ghost" onclick="iexExportar('word')">📝 Word</button>
      <button class="ghost" onclick="iexExportar('diapositivas')">📊 Diapositivas</button></div>
      <p class="helptext" style="margin:8px 0 0;">En PDF se abre la ventana de impresión: elige <b>«Guardar como PDF»</b> como destino. Word y diapositivas se descargan como archivos que puedes seguir editando.</p></div>
    <div class="card"><div class="section-bar deep">Período del informe</div>
      <p class="helptext" style="margin:6px 0;">Elige las fechas: se filtran las <b>solicitudes, aprobaciones, solicitudes de acceso y movimientos</b> de ese período, comparados con el período anterior de igual duración. Las cifras de estudiantes, empresas, cupos y sedes son siempre las <b>de hoy</b>; por eso guarda un informe cada vez que lo presentes: así podrás compararlos después.</p>
      <div class="field-row"><div class="field"><label for="iexDesde">Desde</label><input type="date" id="iexDesde"></div><div class="field"><label for="iexHasta">Hasta</label><input type="date" id="iexHasta"></div></div>
      <div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;"><button class="primary" onclick="iexAplicarRango()">Aplicar fechas</button>
        <button class="ghost" onclick="iexRapido('7')">Últimos 7 días</button><button class="ghost" onclick="iexRapido('30')">Últimos 30 días</button><button class="ghost" onclick="iexRapido('90')">Últimos 90 días</button>
        <button class="ghost" onclick="iexRapido('mes')">Este mes</button><button class="ghost" onclick="iexRapido('mesant')">Mes anterior</button><button class="ghost" onclick="iexRapido('anio')">Este año</button></div></div>
    <div id="iexEstado"></div><div id="iexHist" class="card"></div><div id="iexCuerpo"></div>`;
  showScreen('screen-admin-informe-ejecutivo');
  await iexCargar();
}
function iexRapido(k){
  const h = iexHoy(), y = h.slice(0, 4), m = h.slice(0, 7);
  let d = iexSumaDias(h, -29), a = h;
  if(k === '7') d = iexSumaDias(h, -6); else if(k === '90') d = iexSumaDias(h, -89); else if(k === 'mes') d = m + '-01';
  else if(k === 'mesant'){ const f = new Date(m + '-01T12:00:00Z'); f.setUTCMonth(f.getUTCMonth() - 1); d = f.toISOString().slice(0, 10); a = iexSumaDias(m + '-01', -1); }
  else if(k === 'anio') d = y + '-01-01';
  IEX.rango = { desde: d, hasta: a }; IEX.T.subtitulo = ''; iexCargar();
}
function iexAplicarRango(){
  const d = document.getElementById('iexDesde').value, a = document.getElementById('iexHasta').value;
  if(!d || !a){ toast('Elige la fecha inicial y la final.', true); return; }
  if(d > a){ toast('La fecha inicial no puede ser posterior a la final.', true); return; }
  if(a > iexHoy()){ toast('La fecha final no puede ser posterior a hoy.', true); return; }
  if((new Date(a) - new Date(d)) / 864e5 > 365){ toast('El período no puede superar 366 días.', true); return; }
  IEX.rango = { desde: d, hasta: a }; IEX.T.subtitulo = ''; iexCargar();
}
async function iexCargar(){
  const c = document.getElementById('iexCuerpo'); if(!c) return;
  IEX.vistoId = null; c.innerHTML = '<p style="color:var(--muted)">Calculando las cifras…</p>';
  if(!IEX.rango){ const h = iexHoy(); IEX.rango = { desde: iexSumaDias(h, -29), hasta: h }; }
  const [a, b] = await Promise.all([sb.rpc('admin_informe_ejecutivo', { p_desde: IEX.rango.desde, p_hasta: IEX.rango.hasta }), sb.rpc('admin_informe_historial')]);
  if(a.error){ c.innerHTML = '<p style="color:var(--danger)">' + iexE(a.error.message) + ' (¿ejecutaste informe-ejecutivo-app-etapa150.sql?)</p>'; return; }
  IEX.datos = a.data; IEX.hist = (b && b.data) || []; iexPintar();
}
function iexPintar(){
  const c = document.getElementById('iexCuerpo'), d = IEX.datos; if(!c || !d) return;
  const est = document.getElementById('iexEstado');
  if(est) est.innerHTML = IEX.vistoId ? `<div class="note-box">📂 Estás viendo un <b>informe guardado</b>. Para guardar uno nuevo vuelve a <b>«Cifras de hoy»</b>.</div>` : '';
  const bg = document.getElementById('iexBtnGuardar'); if(bg) bg.disabled = !!IEX.vistoId;
  const pd = d.periodo, i1 = document.getElementById('iexDesde'), i2 = document.getElementById('iexHasta');
  if(pd && i1 && i2){ i1.value = pd.desde; i2.value = pd.hasta; i2.max = iexHoy(); i1.max = iexHoy(); }
  const h = document.getElementById('iexHist');
  if(h) h.innerHTML = '<div class="section-bar deep">Informes guardados</div>' + (IEX.hist.length ? '<div class="cupos-wrap"><table class="cupos-table aud-tabla"><thead><tr><th>Fecha</th><th>Título</th><th>Estudiantes</th><th>Solicitudes</th><th></th></tr></thead><tbody>' +
    IEX.hist.map(x=>`<tr><td class="aud-nw">${iexE(iexFecha(x.creado))}</td><td><b>${iexE(x.titulo)}</b><div class="aud-ref">${iexE(x.creado_por)}</div></td><td>${iexN(x.estudiantes)}</td><td>${iexN(x.solicitudes)}</td>
      <td class="aud-nw"><button class="ghost" style="padding:5px 10px;font-size:12px;" onclick="iexAbrirGuardado('${iexE(x.id)}')">Abrir</button> <button class="ghost" style="padding:5px 10px;font-size:12px;color:var(--danger);" onclick="iexEliminar('${iexE(x.id)}')">Eliminar</button></td></tr>`).join('') + '</tbody></table></div>'
    : '<p class="helptext" style="margin:8px 0;">Todavía no has guardado ningún informe. Al guardar el primero y el segundo, aparece una gráfica de evolución.</p>');
  const secs = iexModelo(d, IEX.hist);
  let html = `<div class="card"><div class="field-row"><div class="field"><label for="iexTitulo">Título del informe</label><input id="iexTitulo" maxlength="160" value="${iexE(iexTxt('titulo', 'Informe ejecutivo: plataforma de planillas de prácticas Campoalto'))}" oninput="IEX.T.titulo=this.value"></div>
    <div class="field"><label for="iexSub">Subtítulo</label><input id="iexSub" maxlength="200" value="${iexE(iexTxt('subtitulo', iexSub(d)))}" oninput="IEX.T.subtitulo=this.value"></div></div>
    <p class="helptext" style="margin:0;">Cifras calculadas el ${iexE(iexFecha(d.generado_en, true))}.</p></div>`;
  secs.forEach(s=>{ html += iexTarjeta(s); });
  c.innerHTML = html;
}
function iexTarjetaChart(ch){
  if(!ch) return '';
  const svg = ch.kind === 'donut' ? iexSvgDonut(ch.items, ch) : ch.kind === 'bars' ? iexSvgBars(ch.items, ch) : iexSvgLine(ch.labels, ch.series, ch);
  return `<div style="max-width:900px;margin:8px 0;">${svg.replace('<svg ', '<svg style="width:100%;height:auto;" ')}</div>`;
}
function iexTarjeta(s){
  const kp = (s.kpis || []).length ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:8px 0;">' + s.kpis.map(k=>`<div style="background:#F6FAF9;border:1px solid ${IEX_LINE};border-radius:12px;padding:10px 14px;"><div style="font-size:28px;font-weight:700;color:#0E7C7B;">${iexE(k.n)}</div><div class="helptext" style="margin:0;">${iexE(k.l)}</div></div>`).join('') + '</div>' : '';
  const bl = (s.bullets || []).length ? '<ul style="margin:8px 0 8px 20px;">' + s.bullets.map(b=>`<li>${iexE(b)}</li>`).join('') + '</ul>' : '';
  let ed = '';
  if(s.editable) ed = `<label class="helptext" for="iex_${s.id}" style="display:block;margin-top:8px;">${iexE(s.ayuda || 'Edita esta lista (una línea por punto):')}</label><textarea id="iex_${s.id}" rows="${s.soloExtra ? 3 : 5}" style="width:100%;" maxlength="4000" oninput="IEX.T['${s.editable}']=this.value">${iexE(s.soloExtra ? iexTxt(s.editable, '') : iexTxt(s.editable, s.defecto))}</textarea>`;
  if(s.id === 'cierre') ed += `<label class="helptext" for="iex_decision" style="display:block;margin-top:8px;">Decisión o apoyo que se solicita:</label><textarea id="iex_decision" rows="3" style="width:100%;" maxlength="2000" oninput="IEX.T.decision=this.value" placeholder="Ejemplo: apoyo del equipo para completar sedes, modalidad y EPS.">${iexE(iexTxt('decision', ''))}</textarea>`;
  const com = s.editable ? '' : `<label class="helptext" for="iexc_${s.id}" style="display:block;margin-top:8px;">Comentario de esta sección (opcional, aparece en el informe):</label><textarea id="iexc_${s.id}" rows="2" style="width:100%;" maxlength="2000" oninput="IEX.T['c_${s.id}']=this.value">${iexE(iexTxt('c_' + s.id, ''))}</textarea>`;
  return `<div class="card" id="iexs_${s.id}"><div class="section-bar teal">${iexE(s.eyebrow)}</div><h3 style="margin:10px 0 4px;">${iexE(s.title)}</h3>${kp}${iexTarjetaChart(s.chart)}${bl}${s.nota ? `<p class="helptext">${iexE(s.nota)}</p>` : ''}${ed}${com}</div>`;
}
async function iexGuardar(){
  if(IEX.vistoId) return;
  const t = (IEX.T.titulo || document.getElementById('iexTitulo').value || '').trim();
  const { error } = await sb.rpc('admin_informe_guardar', { p_titulo: t, p_textos: IEX.T, p_desde: IEX.rango.desde, p_hasta: IEX.rango.hasta });
  if(error){ toast(error.message, true); return; }
  toast('Informe guardado.'); await iexCargar();
}
async function iexAbrirGuardado(id){
  const { data, error } = await sb.rpc('admin_informe_leer', { p_id: id });
  if(error){ toast(error.message, true); return; }
  IEX.datos = data.datos; IEX.T = data.textos || {}; IEX.vistoId = data.id; if(data.datos.periodo) IEX.rango = { desde: data.datos.periodo.desde, hasta: data.datos.periodo.hasta }; iexPintar(); window.scrollTo({ top:0, behavior:'smooth' });
}
async function iexEliminar(id){
  if(!confirm('¿Eliminar este informe guardado? No se puede deshacer.')) return;
  const { error } = await sb.rpc('admin_informe_eliminar', { p_id: id });
  if(error){ toast(error.message, true); return; }
  toast('Informe eliminado.'); await iexCargar();
}

/* ---------------- Exportar ---------------- */
function iexCargarLib(k){
  const L = { docx:['js/vendor/docx.iife.js', ()=>window.docx && window.docx.Document], pptx:['js/vendor/pptxgen.bundle.js', ()=>typeof window.PptxGenJS === 'function'] }[k];
  if(L[1]()) return Promise.resolve();
  return new Promise((ok, no)=>{ const s = document.createElement('script'); s.src = L[0]; s.async = true;
    s.onload = ()=>L[1]() ? ok() : no(new Error('La librería no quedó disponible')); s.onerror = ()=>no(new Error('No se pudo cargar ' + L[0] + ' (¿subiste la carpeta js/vendor?)')); document.head.appendChild(s); });
}
function iexNombre(ext){ return 'Informe-ejecutivo-Campoalto-' + new Date().toLocaleDateString('en-CA', { timeZone:'America/Bogota' }) + '.' + ext; }
function iexDescargar(blob, nombre){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function iexSvgAPng(svg, escala){
  return new Promise((ok, no)=>{ const m = svg.match(/width="(\d+)" height="(\d+)"/), w = +m[1], h = +m[2], img = new Image();
    img.onload = ()=>{ const cv = document.createElement('canvas'); cv.width = w * escala; cv.height = h * escala; const cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob(b=>b ? b.arrayBuffer().then(buf=>ok({ data:new Uint8Array(buf), w, h })) : no(new Error('No se pudo crear la imagen')), 'image/png'); };
    img.onerror = ()=>no(new Error('No se pudo dibujar el gráfico')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}
const iexSvgDe = ch => ch.kind === 'donut' ? iexSvgDonut(ch.items, ch) : ch.kind === 'bars' ? iexSvgBars(ch.items, ch) : iexSvgLine(ch.labels, ch.series, ch);
async function iexExportar(fmt){
  if(!IEX.datos){ toast('Espera a que carguen las cifras.', true); return; }
  const { error } = await sb.rpc('admin_informe_registrar', { p_accion: fmt === 'pdf' ? 'pdf' : fmt === 'word' ? 'word' : 'diapositivas' });
  if(error){ toast(error.message, true); return; }
  const secs = iexModelo(IEX.datos, IEX.hist), meta = { titulo: iexTxt('titulo', 'Informe ejecutivo: plataforma de planillas de prácticas Campoalto'), sub: iexTxt('subtitulo', iexSub(IEX.datos)) };
  try{
    toast(fmt === 'pdf' ? 'Preparando el PDF…' : 'Preparando el archivo…');
    if(fmt === 'pdf') iexPdf(secs, meta); else if(fmt === 'word'){ await iexCargarLib('docx'); await iexWord(secs, meta); } else { await iexCargarLib('pptx'); await iexPptx(secs, meta); }
  }catch(e){ toast('No se pudo generar el archivo: ' + (e && e.message || e), true); }
}
/* PDF: documento propio en un marco oculto y ventana de impresión (destino «Guardar como PDF») */
function iexHtmlImpresion(secs, meta){
  const cuerpo = secs.map(s=>{
    const kp = (s.kpis || []).length ? '<div class="kp">' + s.kpis.map(k=>`<div><b>${iexE(k.n)}</b><span>${iexE(k.l)}</span></div>`).join('') + '</div>' : '';
    const bl = (s.bullets || []).length ? '<ul>' + s.bullets.map(b=>`<li>${iexE(b)}</li>`).join('') + '</ul>' : '';
    const dec = s.decision ? `<div class="dec"><b>Decisión o apoyo que se solicita</b><br>${iexE(s.decision).replace(/\n/g, '<br>')}</div>` : '';
    return `<section><p class="eb">${iexE(s.eyebrow)}</p><h2>${iexE(s.title)}</h2>${kp}${s.chart ? '<div class="ch">' + iexSvgDe(s.chart).replace('<svg ', '<svg style="width:100%;height:auto" ') + '</div>' : ''}${bl}${s.nota ? `<p class="nt">${iexE(s.nota)}</p>` : ''}${s.comentario ? `<p class="cm">${iexE(s.comentario).replace(/\n/g, '<br>')}</p>` : ''}${dec}</section>`; }).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${iexE(meta.titulo)}</title><style>
    @page{size:Letter;margin:16mm 16mm 18mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#0B3B3C;margin:0;font-size:12.5pt;line-height:1.4}
    .portada{min-height:230mm;display:flex;flex-direction:column;justify-content:center;border-left:14px solid #0E7C7B;padding-left:24px;page-break-after:always}.portada p{margin:0 0 10px;color:#4A6663}.portada h1{font-size:34pt;line-height:1.1;margin:0 0 14px}
    section{page-break-inside:avoid;margin:0 0 20px}.eb{font-size:10pt;letter-spacing:1.5px;text-transform:uppercase;color:#0E7C7B;font-weight:700;margin:0 0 4px}h2{font-size:20pt;line-height:1.15;margin:0 0 10px}
    .kp{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}.kp div{flex:1;min-width:140px;border:1px solid #CFE3E1;border-radius:10px;padding:8px 12px;background:#F6FAF9}.kp b{display:block;font-size:22pt;color:#0E7C7B}.kp span{font-size:10.5pt;color:#4A6663}
    .ch{margin:8px 0}ul{margin:8px 0 8px 20px;padding:0}li{margin:0 0 5px}.cm{border-left:4px solid #CFE3E1;padding-left:10px;color:#4A6663}.nt{font-size:10.5pt;color:#4A6663}.dec{margin-top:12px;background:#D8EEEC;border-radius:10px;padding:10px 14px}
    .pie{position:fixed;bottom:0;left:0;right:0;font-size:9pt;color:#4A6663;text-align:center}
  </style></head><body><div class="portada"><p>Informe ejecutivo · ${iexE(iexFecha(IEX.datos.generado_en))}</p><h1>${iexE(meta.titulo)}</h1><p>${iexE(meta.sub)}</p></div>${cuerpo}<div class="pie">Campoalto · Informe ejecutivo</div></body></html>`;
}
function iexPdf(secs, meta){
  const old = document.getElementById('iexMarco'); if(old) old.remove();
  const f = document.createElement('iframe'); f.id = 'iexMarco'; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  f.onload = ()=>{ setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ toast('No se pudo abrir la impresión.', true); } }, 400); };
  document.body.appendChild(f); f.srcdoc = iexHtmlImpresion(secs, meta);
}
/* Word (.docx real, con los gráficos como imágenes) */
async function iexWord(secs, meta){
  const D = window.docx, hex = c => c.replace('#', ''); const hijos = [];
  const P = (t, o)=>new D.Paragraph(Object.assign({ children:[new D.TextRun(Object.assign({ text:String(t), font:'Arial' }, (o && o.run) || {}))] }, (o && o.p) || {}));
  hijos.push(P('Informe ejecutivo · ' + iexFecha(IEX.datos.generado_en), { run:{ size:24, color:'4A6663' }, p:{ spacing:{ before:2800, after:200 } } }));
  hijos.push(P(meta.titulo, { run:{ size:68, bold:true, color:hex(IEX_INK) }, p:{ spacing:{ after:240 } } }));
  hijos.push(P(meta.sub, { run:{ size:28, color:'4A6663' }, p:{ pageBreakBefore:false } }));
  for(let i = 0; i < secs.length; i++){ const s = secs[i];
    hijos.push(new D.Paragraph({ pageBreakBefore: i === 0, keepNext:true, spacing:{ before:240, after:40 }, children:[new D.TextRun({ text:s.eyebrow.toUpperCase(), font:'Arial', size:20, bold:true, color:'0E7C7B' })] }));
    hijos.push(new D.Paragraph({ heading:D.HeadingLevel.HEADING_1, keepNext:true, spacing:{ before:0, after:160 }, children:[new D.TextRun({ text:s.title, font:'Arial' })] }));
    if((s.kpis || []).length){ const w = Math.floor(9360 / s.kpis.length), bd = { style:D.BorderStyle.SINGLE, size:4, color:'CFE3E1' }, bds = { top:bd, bottom:bd, left:bd, right:bd };
      hijos.push(new D.Table({ width:{ size:9360, type:D.WidthType.DXA }, columnWidths:s.kpis.map(()=>w), rows:[new D.TableRow({ children:s.kpis.map(k=>new D.TableCell({ width:{ size:w, type:D.WidthType.DXA }, borders:bds, shading:{ type:D.ShadingType.CLEAR, fill:'F6FAF9', color:'auto' }, margins:{ top:100, bottom:100, left:140, right:140 },
        children:[new D.Paragraph({ children:[new D.TextRun({ text:k.n, bold:true, size:44, color:'0E7C7B', font:'Arial' })] }), new D.Paragraph({ children:[new D.TextRun({ text:k.l, size:20, color:'4A6663', font:'Arial' })] })] })) })] }));
      hijos.push(P('', { p:{ spacing:{ after:80 } } })); }
    if(s.chart){ const im = await iexSvgAPng(iexSvgDe(s.chart), 2), ancho = 600, alto = Math.round(ancho * im.h / im.w);
      hijos.push(new D.Paragraph({ spacing:{ before:80, after:120 }, children:[new D.ImageRun({ type:'png', data:im.data, transformation:{ width:ancho, height:alto }, altText:{ title:s.eyebrow, description:s.title, name:'grafico-' + s.id } })] })); }
    (s.bullets || []).forEach(b=>hijos.push(new D.Paragraph({ numbering:{ reference:'vi', level:0 }, spacing:{ after:80 }, children:[new D.TextRun({ text:b, font:'Arial', size:22 })] })));
    if(s.nota) hijos.push(P(s.nota, { run:{ size:20, color:'4A6663' } }));
    if(s.comentario) iexLineas(s.comentario).forEach(x=>hijos.push(new D.Paragraph({ border:{ left:{ style:D.BorderStyle.SINGLE, size:18, color:'CFE3E1', space:8 } }, spacing:{ after:80 }, children:[new D.TextRun({ text:x, font:'Arial', size:22, color:'4A6663' })] })));
    if(s.decision) hijos.push(new D.Paragraph({ shading:{ type:D.ShadingType.CLEAR, fill:'D8EEEC', color:'auto' }, spacing:{ before:200, after:80 }, children:[new D.TextRun({ text:'Decisión o apoyo que se solicita: ', bold:true, font:'Arial', size:22 }), new D.TextRun({ text:s.decision, font:'Arial', size:22 })] }));
  }
  const doc = new D.Document({ creator:'Plataforma de planillas de prácticas Campoalto', title:meta.titulo,
    styles:{ default:{ document:{ run:{ font:'Arial', size:22 } } }, paragraphStyles:[{ id:'Heading1', name:'Heading 1', basedOn:'Normal', next:'Normal', quickFormat:true, run:{ size:36, bold:true, color:hex(IEX_INK), font:'Arial' }, paragraph:{ spacing:{ before:240, after:160 }, keepNext:true, outlineLevel:0 } }] },
    numbering:{ config:[{ reference:'vi', levels:[{ level:0, format:D.LevelFormat.BULLET, text:'•', alignment:D.AlignmentType.LEFT, style:{ paragraph:{ indent:{ left:540, hanging:270 } } } }] }] },
    sections:[{ properties:{ page:{ size:{ width:12240, height:15840 }, margin:{ top:1440, bottom:1300, left:1440, right:1440 } } },
      footers:{ default:new D.Footer({ children:[new D.Paragraph({ alignment:D.AlignmentType.CENTER, children:[new D.TextRun({ text:'Campoalto · Informe ejecutivo · página ', font:'Arial', size:18, color:'4A6663' }), new D.TextRun({ children:[D.PageNumber.CURRENT], font:'Arial', size:18, color:'4A6663' })] })] }) }, children:hijos }] });
  iexDescargar(await D.Packer.toBlob(doc), iexNombre('docx')); toast('Word descargado.');
}
/* Diapositivas (.pptx con gráficos nativos que se pueden editar en PowerPoint) */
async function iexPptx(secs, meta){
  const pptx = new window.PptxGenJS(); pptx.layout = 'LAYOUT_WIDE'; pptx.title = meta.titulo; pptx.author = 'Plataforma de planillas de prácticas Campoalto';
  const tx = c => c.replace('#', ''), F = 'Arial', col = IEX_PAL.map(tx);
  const base = (s, n)=>{ const sl = pptx.addSlide(); sl.background = { color:'F6FAF9' }; sl.addText('Campoalto · Informe ejecutivo', { x:0.6, y:7.0, w:8, h:0.3, fontFace:F, fontSize:11, color:'4A6663' }); sl.addText(String(n), { x:12.0, y:7.0, w:0.8, h:0.3, fontFace:F, fontSize:11, color:'4A6663', align:'right' }); return sl; };
  const c = pptx.addSlide(); c.background = { color:tx(IEX_INK) }; c.addShape(pptx.ShapeType.rect, { x:0, y:0, w:0.3, h:7.5, fill:{ color:'0E7C7B' }, line:{ color:'0E7C7B' } });
  c.addText('Informe ejecutivo · ' + iexFecha(IEX.datos.generado_en), { x:0.9, y:2.1, w:11, h:0.5, fontFace:F, fontSize:18, color:'8FD3CF', bold:true });
  c.addText(meta.titulo, { x:0.9, y:2.7, w:11.2, h:2, fontFace:F, fontSize:42, bold:true, color:'F6FAF9', valign:'top' });
  c.addText(meta.sub, { x:0.9, y:4.9, w:11, h:0.6, fontFace:F, fontSize:20, color:'BFE3E0' }); c.addNotes('Portada. ' + meta.titulo + '. ' + meta.sub);
  secs.forEach((s, i)=>{ const sl = base(s, i + 2), tieneChart = !!s.chart, kp = s.kpis || [];
    sl.addText(s.eyebrow.toUpperCase(), { x:0.6, y:0.35, w:12, h:0.35, fontFace:F, fontSize:13, bold:true, color:'0E7C7B', charSpacing:2 });
    sl.addText(s.title, { x:0.6, y:0.7, w:12.1, h:1.1, fontFace:F, fontSize:26, bold:true, color:tx(IEX_INK), valign:'top' });
    const cw = tieneChart && kp.length ? 8.2 : 12.1;
    if(tieneChart){ const ch = s.chart;
      if(ch.kind === 'donut') sl.addChart(pptx.charts.DOUGHNUT, [{ name:s.eyebrow, labels:ch.items.map(x=>x.k), values:ch.items.map(x=>x.v) }], { x:0.6, y:1.95, w:cw, h:4.6, holeSize:55, chartColors:col, showLegend:true, legendPos:'r', legendFontSize:14, legendFontFace:F, showPercent:true, showValue:false, dataLabelColor:'FFFFFF', dataLabelFontSize:13, dataLabelFontBold:true });
      else if(ch.kind === 'bars') sl.addChart(pptx.charts.BAR, [{ name:s.eyebrow, labels:ch.items.map(x=>x.k), values:ch.items.map(x=>x.v) }], { x:0.6, y:1.95, w:cw, h:4.6, barDir:'bar', chartColors:[col[0]], showValue:true, dataLabelFontSize:12, dataLabelFontFace:F, catAxisLabelFontSize:12, catAxisLabelFontFace:F, catAxisOrientation:'maxMin', valAxisHidden:true, valGridLine:{ style:'none' }, showLegend:false, barGapWidthPct:45 });
      else sl.addChart(pptx.charts.LINE, ch.series.map(x=>({ name:x.name, labels:ch.labels, values:x.values })), { x:0.6, y:1.95, w:cw, h:4.6, chartColors:col, lineSize:3, lineDataSymbolSize:7, showLegend:ch.series.length > 1, legendPos:'b', legendFontSize:13, catAxisLabelFontSize:11, valAxisLabelFontSize:11, valGridLine:{ color:'D9E6E4', size:0.5 }, catGridLine:{ style:'none' } }); }
    if(kp.length){ const horiz = !tieneChart, w = horiz ? (12.1 - 0.3 * (kp.length - 1)) / kp.length : 3.6, h = horiz ? 1.7 : Math.min(1.35, 4.6 / kp.length - 0.12);
      kp.forEach((k, j)=>{ const x = horiz ? 0.6 + j * (w + 0.3) : 9.2, y = horiz ? 2.1 : 1.95 + j * (h + 0.15);
        sl.addShape(pptx.ShapeType.roundRect, { x, y, w, h, fill:{ color:'FBFDFC' }, line:{ color:'CFE3E1', width:1 }, rectRadius:0.12 });
        sl.addText(k.n, { x:x + 0.15, y:y + 0.05, w:w - 0.3, h:h * 0.55, fontFace:F, fontSize:horiz ? 40 : 28, bold:true, color:'0E7C7B', valign:'middle' });
        sl.addText(k.l, { x:x + 0.15, y:y + h * 0.55, w:w - 0.3, h:h * 0.42, fontFace:F, fontSize:horiz ? 15 : 12, color:tx(IEX_INK), valign:'top' }); }); }
    if((s.bullets || []).length){ const y0 = kp.length && !tieneChart ? 4.2 : 1.95; sl.addText(s.bullets.map(b=>({ text:b, options:{ bullet:true, breakLine:true } })), { x:0.6, y:y0, w:12.1, h:6.55 - y0, fontFace:F, fontSize:s.bullets.length > 6 ? 16 : 20, color:tx(IEX_INK), valign:'top', paraSpaceAfter:8, fit:'shrink' }); }
    if(s.decision) sl.addText([{ text:'Decisión o apoyo que se solicita: ', options:{ bold:true } }, { text:s.decision }], { x:0.6, y:5.7, w:12.1, h:0.9, fontFace:F, fontSize:16, color:tx(IEX_INK), fill:{ color:'D8EEEC' }, valign:'middle', margin:10 });
    if(s.comentario && tieneChart) sl.addText(s.comentario, { x:0.6, y:6.45, w:12.1, h:0.5, fontFace:F, fontSize:13, italic:true, color:'4A6663', fit:'shrink' });
    sl.addNotes([s.title + '.', (kp.map(k=>k.n + ' ' + k.l).join('; ')), s.comentario || '', s.nota || ''].filter(Boolean).join(' '));
  });
  await pptx.writeFile({ fileName: iexNombre('pptx') }); toast('Diapositivas descargadas.');
}
