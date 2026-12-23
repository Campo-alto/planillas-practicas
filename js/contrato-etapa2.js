/* Contrato de aprendizaje · (1) «Pasar a Ya firmó contrato» (institución) y (2) SEGUNDO CONTRATO (Enfermería: 3.er y 4.º semestre)
   Requiere contrato-camino-y-segundo-contrato-etapa175.sql. Va en js/ DESPUÉS de contratacion.js y contrato-previo.js.
   Seguridad: todo pasa por funciones de la base que validan sesión y permiso; el texto que viene de la base se muestra siempre escapado. */
(function(){
  'use strict';
  const falta = e => /does not exist|Could not find/i.test((e && e.message) || '') ? ' (¿ejecutaste contrato-camino-y-segundo-contrato-etapa175.sql?)' : '';
  var ce2Mapa = {};

  /* ============ INSTITUCIÓN ============ */
  function cerrar(id){ const m = document.getElementById(id); if(m) m.remove(); }
  function modal(id, html){
    cerrar(id); const m = document.createElement('div'); m.id = id; m.className = 'cor-modal';
    m.innerHTML = '<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:560px;">' + html + '</div>'; document.body.appendChild(m); return m;
  }

  /* (1) Pasar al camino «ya firmó contrato» */
  window.ce2PasarAbrir = function(doc, nombre){
    const m = modal('ce2PasarModal', `<h3 style="margin:0 0 6px;">🔀 Pasar a «Ya firmó contrato»</h3>
      <p class="helptext" style="margin:0 0 8px;"><b>${esc(nombre || doc)}</b> (${esc(doc)}) ya firmó su contrato, pero se registró por el camino «no he firmado».</p>
      <div class="note-box" style="margin:0 0 8px;"><b>Qué pasa:</b><br>• Su proceso actual (postulación o selección por el camino normal) se <b>libera</b> y queda en su historial.<br>
        • <b>No pierde</b> su inscripción, su estado de apto ni su hoja de vida: no repite nada.<br>• Recibe un aviso. Luego el <b>contrato firmado y la carta de fechas</b> los sube el estudiante o los subes tú, como prefieras.</div>
      <div class="field"><label>Motivo (opcional)</label><input id="ce2PMot" maxlength="300" placeholder="Ej.: se inscribió por error en «no he firmado»"></div>
      <div class="field"><label>¿Quién sube los documentos?</label>
        <label style="display:flex;gap:8px;margin:4px 0;"><input type="radio" name="ce2PQ" value="yo" checked> Los subo yo ahora (contrato y carta de fechas)</label>
        <label style="display:flex;gap:8px;margin:4px 0;"><input type="radio" name="ce2PQ" value="est"> Que los suba el estudiante (le llega el aviso)</label></div>
      <div id="ce2PMsg" style="font-size:13px;margin-bottom:6px;"></div>
      <div class="actions-row" style="justify-content:flex-end;"><button class="ghost" type="button" id="ce2PX">Cancelar</button><button class="primary" type="button" id="ce2POk">Pasar de camino</button></div>`);
    m.querySelector('#ce2PX').onclick = ()=>cerrar('ce2PasarModal');
    m.querySelector('#ce2POk').onclick = async ()=>{
      const b = m.querySelector('#ce2POk'), msg = m.querySelector('#ce2PMsg'); b.disabled = true; msg.textContent = 'Guardando…';
      const quien = (m.querySelector('input[name="ce2PQ"]:checked') || {}).value;
      try{
        const r = await caRpc('admin_ca_pasar_a_firmado', { p_documento: doc, p_motivo: m.querySelector('#ce2PMot').value });
        cerrar('ce2PasarModal');
        toast(r && r.liberado ? 'Listo: su proceso anterior quedó en el historial y pasó al camino «ya firmó».' : 'Listo: pasó al camino «ya firmó».');
        if(typeof caAdmPintar === 'function') await caAdmPintar();
        if(quien === 'yo' && typeof window.cpAdmAbrir === 'function') window.cpAdmAbrir(doc);
      }catch(e){ b.disabled = false; msg.style.color = 'var(--danger)'; msg.textContent = e.message + falta(e); }
    };
  };

  /* (2) Segundo contrato: habilitar / ver estado */
  window.ce2EtapaAbrir = async function(doc, nombre){
    let i; try{ i = await caRpc('admin_ca_etapa2_info', { p_documento: doc }); }catch(e){ toast(e.message + falta(e), true); return; }
    if(!i || !i.aplica){ toast('Este estudiante no es de contrato de aprendizaje', true); return; }
    const k = i.meses_primera, t = i.meses_total, c2 = i.contrato2;
    const est2 = !c2 ? 'Todavía no envió el 2.º contrato.' : (c2.estado_post === 'contratado' ? '✔ 2.º contrato aceptado con ' + esc(c2.empresa) : 'Enviado con ' + esc(c2.empresa) + ' · ' + (c2.estado === 'rechazado' ? 'devuelto (' + esc(c2.observacion) + ')' : 'por revisar en Procesos'));
    const m = modal('ce2EtapaModal', `<h3 style="margin:0 0 6px;">🔁 Segundo contrato de aprendizaje</h3>
      <p class="helptext" style="margin:0 0 8px;"><b>${esc(nombre || doc)}</b> (${esc(doc)}) · ${esc(i.programa || '')}</p>
      <div class="note-box" style="margin:0 0 8px;">La planilla es <b>una sola</b> de ${t} meses: el 1.er contrato cubre los meses <b>1 a ${k}</b> y el 2.º los meses <b>${k + 1} a ${t}</b>.
        Para pedir el 2.º contrato el estudiante debe <b>haber completado los ${k} meses del primero</b> (calificados por la empresa): lleva <b>${i.meses_calificados} de ${k}</b>${i.cumple_meses ? ' ✔' : ''}.</div>
      <p style="font-size:13.5px;margin:0 0 6px;"><b>Programa con 2.º contrato:</b> ${i.programa_configurado ? 'sí' : 'no (se habilita solo si tú lo autorizas)'}<br>
        <b>Habilitado por la institución:</b> ${i.habilitada ? 'sí' + (i.excepcion_meses ? ' · <b>con excepción de meses</b>' : '') + (i.habilitada_motivo ? ' (' + esc(i.habilitada_motivo) + ')' : '') : 'no'}<br>
        <b>Estado:</b> ${i.puede ? 'puede solicitarlo ahora' : esc(i.motivo_no || '')}<br><b>2.º contrato:</b> ${est2}</p>
      ${i.contratado1 && !(c2 && c2.estado_post === 'contratado') ? `<div class="field"><label>Motivo (obligatorio solo si habilitas con excepción)</label><input id="ce2EMot" maxlength="300"></div>
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:6px 0;"><input type="checkbox" id="ce2EExc" style="margin-top:3px;"> <span>Habilitar <b>aunque aún falten meses</b> por calificar (excepción: queda registrada con tu nombre).</span></label>` : ''}
      <div id="ce2EMsg" style="font-size:13px;margin:6px 0;"></div>
      <div class="actions-row" style="justify-content:flex-end;flex-wrap:wrap;"><button class="ghost" type="button" id="ce2EX">Cerrar</button>
        ${i.habilitada ? '<button class="ghost" type="button" id="ce2EQuitar" style="color:var(--danger)">Quitar habilitación</button>' : ''}
        ${i.contratado1 && !(c2 && c2.estado_post === 'contratado') ? '<button class="primary" type="button" id="ce2EOk">' + (i.habilitada ? 'Actualizar habilitación' : 'Habilitar 2.º contrato') + '</button>' : ''}</div>`);
    m.querySelector('#ce2EX').onclick = ()=>cerrar('ce2EtapaModal');
    const llamar = async habilitar => {
      const msg = m.querySelector('#ce2EMsg'); msg.style.color = ''; msg.textContent = 'Guardando…';
      try{
        await caRpc('admin_ca_etapa2_habilitar', { p_documento: doc, p_habilitar: habilitar,
          p_excepcion: habilitar && !!(m.querySelector('#ce2EExc') || {}).checked, p_motivo: (m.querySelector('#ce2EMot') || {}).value || null });
        cerrar('ce2EtapaModal'); toast(habilitar ? 'Segundo contrato habilitado: el estudiante recibió el aviso' : 'Habilitación quitada');
      }catch(e){ msg.style.color = 'var(--danger)'; msg.textContent = e.message + falta(e); }
    };
    const ok = m.querySelector('#ce2EOk'); if(ok) ok.onclick = ()=>llamar(true);
    const q = m.querySelector('#ce2EQuitar'); if(q) q.onclick = ()=>{ if(confirm('¿Quitar la habilitación del 2.º contrato a este estudiante?')) llamar(false); };
  };

  /* Botones en las listas del administrador */
  if(typeof caAdmIns === 'function'){
    const _ai = caAdmIns;
    caAdmIns = function(){
      const r = _ai.apply(this, arguments);
      try{
        document.querySelectorAll('#caAdmBody button[onclick^="caAdmVerComoEst("]').forEach(b=>{
          const m = /caAdmVerComoEst\('([^']+)'\)/.exec(b.getAttribute('onclick') || ''); if(!m || b.parentNode.querySelector('.ce2-pasar')) return;
          const x = ((typeof caAdmData !== 'undefined' && caAdmData.ins) || []).find(i=>i.documento === m[1]);
          if(!x || x.estado === 'contratado') return;
          const n = document.createElement('button'); n.className = 'ghost cp-del ce2-pasar'; n.type = 'button'; n.textContent = '🔀 Pasar a «Ya firmó»';
          n.title = 'Pasarlo al camino «ya firmó contrato» sin que pierda su inscripción ni su hoja de vida';
          n.onclick = ()=>ce2PasarAbrir(m[1], x.nombre); b.parentNode.appendChild(n);
        });
      }catch(_){}
      return r;
    };
  }
  if(typeof caAdmAccionesProc === 'function'){
    const _ap = caAdmAccionesProc;
    caAdmAccionesProc = function(x){
      let h = _ap.apply(this, arguments);
      try{
        const doc = esc(x.documento).replace(/'/g, '&#39;'), nom = esc(x.nombre || '').replace(/'/g, '&#39;');
        const previo = !!(typeof caContratosAdm !== 'undefined' && caContratosAdm[x.id] && caContratosAdm[x.id].previo);
        if(ce2Mapa[x.id]) h = '<span class="cupo-chip cupo-ok" title="Segundo contrato del mismo programa (misma planilla)">2.º contrato</span> ' + h;
        if(['postulado', 'entrevista', 'seleccionado'].includes(x.estado) && !previo && !ce2Mapa[x.id])
          h += ` <button class="ghost" type="button" onclick="ce2PasarAbrir('${doc}','${nom}')" title="Se equivocó de camino: pasarlo a «ya firmó contrato» sin que pierda nada">🔀 Pasar a «Ya firmó»</button>`;
        if(x.estado === 'contratado' && !ce2Mapa[x.id])
          h += ` <button class="ghost" type="button" onclick="ce2EtapaAbrir('${doc}','${nom}')" title="Segundo contrato (por ejemplo Enfermería, 4.º semestre)">🔁 2.º contrato</button>`;
      }catch(_){}
      return h;
    };
  }
  if(typeof caAdmPintar === 'function'){
    const _pi = caAdmPintar;
    caAdmPintar = async function(){
      if(typeof caAdmTab !== 'undefined' && caAdmTab === 'pro'){ try{ ce2Mapa = {}; (await caRpc('admin_ca_etapas') || []).forEach(r => { ce2Mapa[r.post] = r.etapa; }); }catch(_){ ce2Mapa = {}; } }
      return _pi.apply(this, arguments);
    };
  }

  /* ============ ESTUDIANTE ============ */
  async function ce2Pintar(){
    const ref = document.getElementById('estCaCard'); if(!ref || !ref.parentNode || typeof state === 'undefined' || state.role !== 'estudiante') return;
    let box = document.getElementById('ce2Box');
    if(!box){ box = document.createElement('div'); box.id = 'ce2Box'; box.className = 'card'; box.style.display = 'none'; ref.parentNode.insertBefore(box, ref.nextSibling); }
    let i; try{ i = await caRpc('est_ca_etapa2_estado', { p_token: state.token }); }catch(_){ return; }
    if(!i || !i.aplica || !i.contratado1 || !(i.programa_configurado || i.habilitada || i.contrato2)){ box.style.display = 'none'; return; }
    const k = i.meses_primera, t = i.meses_total, c2 = i.contrato2;
    let cuerpo;
    if(c2 && c2.estado_post === 'contratado') cuerpo = `<div class="note-box" style="background:#E8F5EC;border-color:#BFE0C8;">✔ Tu <b>segundo contrato</b> con <b>${esc(c2.empresa)}</b> fue aceptado. Tu planilla continúa con los meses ${k + 1} a ${t}.</div>`;
    else if(c2 && c2.estado !== 'rechazado') cuerpo = `<div class="note-box">⏳ Enviaste tu segundo contrato con <b>${esc(c2.empresa)}</b>. La institución lo está revisando; te avisará por la campana 🔔 y por correo.</div>`;
    else if(!i.puede) cuerpo = `<div class="note-box" style="background:#FFF6DC;border-color:#F0D98A;">${esc(i.motivo_no || 'Todavía no puedes solicitar el segundo contrato.')}</div>`;
    else cuerpo = (c2 && c2.estado === 'rechazado' ? `<div class="note-box" style="background:#FDECEC;border-color:#F3B9B9;margin-bottom:8px;"><b>La institución devolvió tu segundo contrato.</b> ${esc(c2.observacion || '')} Corrígelo y envíalo de nuevo.</div>` : '') +
      `<div id="ce2Form"><div class="field"><label>Empresa con la que firmaste el 2.º contrato *</label><select id="ce2Emp"><option value="">Cargando empresas…</option></select></div>
        <div class="field-row"><div class="field"><label>Carta de fechas (PDF) *</label><input type="file" id="ce2Carta" accept="application/pdf,.pdf"></div>
        <div class="field"><label>Contrato firmado (PDF) *</label><input type="file" id="ce2Arch" accept="application/pdf,.pdf"></div></div>
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:8px 0;"><input type="checkbox" id="ce2Ok" style="margin-top:3px;"> <span>Confirmo que el contrato está firmado por mí y por la empresa.</span></label>
        <div id="ce2Msg" style="font-size:13px;margin-bottom:6px;"></div><div class="actions-row"><button class="primary" type="button" onclick="ce2Enviar()">Enviar segundo contrato</button></div></div>`;
    box.innerHTML = `<div class="section-bar teal">🔁 Segundo contrato de aprendizaje</div>
      <p class="helptext">Tu práctica tiene <b>${t} meses</b> en <b>una sola planilla</b>. El 1.er contrato cubre los meses <b>1 a ${k}</b> y el 2.º contrato cubre los meses <b>${k + 1} a ${t}</b>.
      Para solicitar el 2.º contrato <b>debes haber completado los ${k} meses del primero</b> (calificados por la empresa): llevas <b>${i.meses_calificados} de ${k}</b>.</p>${cuerpo}`;
    box.style.display = '';
    if(i.puede){
      try{
        const emp = await caRpc('est_ca_previo_empresas', { p_token: state.token }); const s = document.getElementById('ce2Emp');
        if(s) s.innerHTML = '<option value="">— Elige la empresa —</option>' + (emp || []).map(e => '<option value="' + esc(e.id) + '">' + esc(e.nombre) + (e.ciudad ? ' · ' + esc(e.ciudad) : '') + '</option>').join('');
      }catch(e){ const m = document.getElementById('ce2Msg'); if(m) m.textContent = e.message; }
    }
  }
  window.ce2Enviar = async function(){
    const msg = document.getElementById('ce2Msg'), v = id => document.getElementById(id);
    const err = t => { msg.style.color = 'var(--danger)'; msg.textContent = t; };
    const emp = v('ce2Emp').value, a = v('ce2Arch').files[0], k = v('ce2Carta').files[0];
    if(!emp) return err('Elige la empresa.'); if(!k) return err('Falta la carta de fechas (PDF).'); if(!a) return err('Falta el contrato firmado (PDF).');
    if(!v('ce2Ok').checked) return err('Confirma que el contrato está firmado.');
    if(!confirm('¿Enviar tu segundo contrato a la institución?')) return;
    msg.style.color = ''; msg.textContent = 'Enviando…';
    try{
      const r = await caRpc('est_ca_etapa2_subir', { p_token: state.token, p_empresa: emp, p_nombre: a.name, p_base64: await caLeerB64(a), p_carta_nombre: k.name, p_carta_base64: await caLeerB64(k) });
      toast('Segundo contrato enviado' + (r && r.empresa ? ' (' + r.empresa + ')' : '') + '. La institución lo revisará.');
      if(typeof caCargarEstudiante === 'function') caCargarEstudiante(); else ce2Pintar();
    }catch(e){ err(e.message + falta(e)); }
  };
  if(typeof caCargarEstudiante === 'function'){
    const _ce = caCargarEstudiante;
    caCargarEstudiante = async function(){ const r = await _ce.apply(this, arguments); try{ await ce2Pintar(); }catch(_){} return r; };
  }
})();
