/* ============================= VISTA PREVIA DE PERFILES (administrador) =============================
   Menú para ver lo que ven el ESTUDIANTE y la EMPRESA sin ser ninguno de los dos:
   1) DEMOSTRACIÓN con datos inventados: abre las pantallas reales (js/demo-vista.js) en una pestaña nueva; se puede hacer clic en todo y NADA se guarda ni se envía.
   2) PERSONA REAL en solo lectura: reutiliza «Ver como estudiante», «Ver proceso de contrato» y «Ver como empresa» (no se puede cambiar nada).
   Va en js/ y se carga en administrador.html. Permiso: «Estudiantes registrados» (est_registrados).
   SEGURIDAD: la demostración no usa sesión ni datos reales; la vista real pasa por funciones del servidor que exigen permiso, no muestran contraseñas y quedan en auditoría. */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DEMOS = [
    ['Estudiante', [
      ['est-ca-a', '🟢', 'Contrato de aprendizaje · todavía NO firmó (A)', 'Las dos tarjetas nuevas y el proceso largo: inscripción, pagos, hoja de vida, postulación.'],
      ['est-ca-b', '🔵', 'Contrato de aprendizaje · YA firmó (B)', 'Sube la carta de fechas y el contrato firmado, sin hoja de vida.'],
      ['est-ca-noapto', '⚠️', 'Contrato de aprendizaje · NO declarado apto', 'La observación de la institución y la casilla «Responder a la institución» (ya con una respuesta de ejemplo).'],
      ['est-pnr', '🏥', 'Práctica no remunerada · con empresa asignada', 'Empresa asignada, planilla mensual, notas, carta de presentación, chat «Mi supervisor», campana y circulares.'],
      ['est-nuevo', '🆕', 'Recién registrado · sin modalidad', 'La primera solicitud de práctica: elegir modalidad y subir documentos.']]],
    ['Empresa', [
      ['emp-practicas', '🏢', 'Empresa de prácticas (planillas)', 'Busca al estudiante y diligencia su planilla mensual: calificaciones y firma. Incluye la campana con un comunicado y el botón «Circulares».'],
      ['emp-ca', '🤝', 'Empresa de contrato de aprendizaje', 'Solicitudes de aprendices, candidatos, procesos y planillas. Incluye la campana con un comunicado y el botón «Circulares».']]]
  ];
  window.vpAbrirDemo = function(caso){ const pag = caso.startsWith('emp-') ? 'empresa.html' : 'estudiante.html'; const w = window.open(pag + '?demo=' + encodeURIComponent(caso), '_blank'); if(!w) toast('Tu navegador bloqueó la ventana nueva: permítela para esta página.', true); };
  window.abrirVistaPerfiles = async function(){
    const prev = document.getElementById('vpModal'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'vpModal'; m.className = 'cor-modal';
    m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:860px;max-height:92vh;overflow:auto;">' +
      '<h3 style="margin:0 0 4px;">👁 Vista previa de perfiles</h3>' +
      '<p class="helptext" style="margin:0 0 10px;">Mira lo que ven el estudiante y la empresa <b>sin ser ninguno de los dos</b>.</p>' +
      '<div class="section-bar teal">1 · Demostración (datos inventados)</div>' +
      '<div class="note-box" style="margin:8px 0;">🎬 Se abre en una <b>pestaña nueva</b> con las pantallas reales. Puedes hacer clic en todo: <b>nada se guarda, nada se envía y no hay datos de nadie</b>. Al recargar la pestaña, todo vuelve al inicio.</div>' +
      DEMOS.map(g=>'<div class="subhead" style="margin-top:10px;">' + E(g[0]) + '</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:8px;">' +
        g[1].map(d=>'<button type="button" class="ghost" style="text-align:left;padding:10px 12px;border:1px solid #d8d3c4;border-radius:10px;white-space:normal;word-break:normal;overflow-wrap:normal;" onclick="vpAbrirDemo(\'' + d[0] + '\')"><b>' + d[1] + ' ' + E(d[2]) + '</b><br><span class="aud-ref">' + E(d[3]) + '</span></button>').join('') + '</div>').join('') +
      '<div class="section-bar teal" style="margin-top:18px;">2 · Una persona real (solo lectura)</div>' +
      '<p class="helptext" style="margin:6px 0;">Ves el estado verdadero de alguien. No puedes cambiar nada desde aquí.</p>' +
      '<div class="field-row"><div class="field"><label for="vpDoc">Estudiante: número de documento</label><input id="vpDoc" inputmode="numeric" maxlength="15" placeholder="Ej. 1033709169"></div></div>' +
      '<div class="actions-row" style="justify-content:flex-start;margin:0 0 6px;"><button class="ghost" type="button" onclick="vpEst(false)">👁 Ver como estudiante</button> <button class="ghost" type="button" onclick="vpEst(true)">🤝 Ver su proceso de contrato de aprendizaje</button></div>' +
      '<div class="field-row"><div class="field"><label for="vpEmp">Empresa de contrato de aprendizaje</label><select id="vpEmp"><option value="">Cargando empresas…</option></select></div></div>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="ghost" type="button" onclick="vpEmpresa()">🏢 Ver como empresa</button></div>' +
      '<div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="primary" type="button" onclick="document.getElementById(\'vpModal\').remove()">Cerrar</button></div></div>';
    m.addEventListener('click', ev=>{ if(ev.target === m) m.remove(); });
    document.body.appendChild(m);
    try{
      const L = (await caRpc('admin_ca_empresas')) || [];
      const s = document.getElementById('vpEmp'); if(!s) return;
      s.innerHTML = '<option value="">— Elige la empresa —</option>' + L.filter(e=>e.estado === 'aprobada').sort((a, b)=>String(a.razon_social).localeCompare(String(b.razon_social), 'es')).map(e=>'<option value="' + E(e.id) + '">' + E(e.razon_social) + (e.ciudad ? ' · ' + E(e.ciudad) : '') + '</option>').join('');
    }catch(err){ const s = document.getElementById('vpEmp'); if(s) s.innerHTML = '<option value="">(No se pudo cargar la lista)</option>'; }
  };
  window.vpEst = function(contrato){
    const d = (document.getElementById('vpDoc').value || '').replace(/[\s.\-]/g, '');
    if(!/^\d{5,15}$/.test(d)){ toast('Escribe el número de documento (solo números).', true); return; }
    if(contrato){ if(typeof caAdmVerComoEst === 'function') caAdmVerComoEst(d); else toast('Falta cargar la vista de contrato de aprendizaje.', true); }
    else if(typeof vceAbrir === 'function') vceAbrir(d); else toast('Falta cargar «Ver como estudiante».', true);
  };
  window.vpEmpresa = function(){
    const id = document.getElementById('vpEmp').value;
    if(!id){ toast('Elige una empresa.', true); return; }
    if(typeof caAdmVerComoEmp === 'function') caAdmVerComoEmp(id); else toast('Falta cargar «Ver como empresa».', true);
  };
})();
