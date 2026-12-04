/* DATOS OBLIGATORIOS DE LA SOLICITUD (RLP y RAP).
   · Administrador: Administración → «Datos obligatorios de la solicitud»: activa o desactiva «obligatorio» en cada dato del lugar (RLP) o de la
     experiencia (RAP). Permiso: «Modalidades». · Estudiante: los datos obligatorios salen con * y se revisan antes de guardar.
   SEGURIDAD: la regla la aplica la BASE DE DATOS al guardar (campos-solicitud-obligatorios-etapa103.sql); aquí solo se ve y se avisa antes.
   Va en js/ (después de solicitud-practica.js y panel-admin.js). */
(function(){
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const TIPOS = { rlp: 'Reconocimiento de lugar de práctica (RLP): datos del lugar', rap: 'Reconocimiento de aprendizajes previos (RAP): datos de la experiencia' };

  /* ---------- Administrador ---------- */
  let lista = [];
  function pantalla(){
    let el = document.getElementById('screen-admin-camposol');
    if(!el){
      const ref = document.getElementById('screen-admin-hub') || document.querySelector('.screen'); if(!ref) return null;
      el = document.createElement('div'); el.className = 'screen'; el.id = 'screen-admin-camposol'; ref.parentNode.appendChild(el);
    }
    return el;
  }
  window.abrirCamposSolicitud = async function(){
    if(typeof requireSupabase === 'function' && !requireSupabase()) return;
    const el = pantalla(); if(!el) return;
    el.innerHTML = '<p style="color:var(--muted)">Cargando…</p>'; showScreen('screen-admin-camposol');
    const { data, error } = await sb.rpc('admin_sol_campos_get');
    if(error){ el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button><p style="color:var(--danger)">No se pudo cargar: ' + E(error.message) + ' (¿ejecutaste campos-solicitud-obligatorios-etapa103.sql?)</p>'; return; }
    lista = data || []; pintar();
  };
  function pintar(){
    const el = pantalla(); if(!el) return;
    const bloque = t => '<div class="subhead" style="margin-top:12px;">' + E(TIPOS[t]) + '</div><div class="cupos-wrap"><table class="cupos-table"><thead><tr><th>Dato que diligencia el estudiante</th><th class="rperm-c">¿Obligatorio?</th></tr></thead><tbody>' +
      lista.filter(x=>x.tipo === t).map(x=>'<tr><td>' + E(x.etiqueta) + (x.fijo ? ' <span class="aud-ref">(siempre obligatorio)</span>' : '') + '</td><td class="rperm-c">' +
        (x.fijo ? '<span class="rperm-fijo">✔ Siempre</span>' : '<label class="rperm-sw"><input type="checkbox" ' + (x.obligatorio ? 'checked' : '') + ' onchange="campoSolCambiar(\'' + x.tipo + '\',\'' + x.campo + '\',this)"><span class="rperm-knob"></span><span class="rperm-txt">' + (x.obligatorio ? 'Obligatorio' : 'Opcional') + '</span></label>') + '</td></tr>').join('') + '</tbody></table></div>';
    el.innerHTML = '<button class="linkbtn" onclick="showScreen(\'screen-admin-hub\')">← Volver al panel</button>' +
      '<h2 style="margin:12px 0 4px;">Datos obligatorios de la solicitud</h2>' +
      '<p class="helptext" style="text-align:justify;">Decide cuáles datos <b>debe diligenciar sí o sí</b> el estudiante cuando pide <b>Reconocimiento de lugar de práctica (RLP)</b> o <b>Reconocimiento de aprendizajes previos (RAP)</b>. El cambio se guarda al instante: el estudiante verá un * en los datos obligatorios y no podrá guardar su solicitud sin completarlos. Lo que cambies aplica a las solicitudes que se guarden desde ahora; las ya guardadas no se tocan. El supervisor ve todos estos datos en «Mis visitas asignadas».</p>' +
      '<div class="card">' + bloque('rlp') + bloque('rap') + '<div id="campoSolMsg" style="font-size:13px;margin-top:8px;"></div></div>';
  }
  window.campoSolCambiar = async function(tipo, campo, input){
    const nuevo = input.checked; input.disabled = true;
    const { error } = await sb.rpc('admin_sol_campos_set', { p_tipo: tipo, p_campo: campo, p_obligatorio: nuevo });
    input.disabled = false;
    if(error){ input.checked = !nuevo; if(typeof toast === 'function') toast('No se pudo guardar: ' + error.message, true); return; }
    const x = lista.find(y=>y.tipo === tipo && y.campo === campo); if(x) x.obligatorio = nuevo;
    const t = input.parentElement.querySelector('.rperm-txt'); if(t) t.textContent = nuevo ? 'Obligatorio' : 'Opcional';
    if(typeof toast === 'function') toast((nuevo ? 'Obligatorio: ' : 'Opcional: ') + (x ? x.etiqueta : campo));
  };

  /* ---------- Estudiante ---------- */
  if(typeof spRender === 'function' && typeof spGuardar === 'function'){
    let cache = null, cargando = null;
    function cargar(){
      if(cache) return Promise.resolve(cache);
      if(!cargando) cargando = sb.rpc('est_pr_campos', { p_token: state.token }).then(r=>{ cache = Array.isArray(r.data) ? r.data : []; return cache; }, ()=>{ cache = []; return cache; });
      return cargando;
    }
    function marcar(){
      cargar().then(cs=>{
        cs.forEach(c=>{
          const inp = document.getElementById('sp-' + c.campo); if(!inp) return;
          const lab = inp.closest('.field') && inp.closest('.field').querySelector('label'); if(!lab) return;
          lab.textContent = c.etiqueta + (c.obligatorio ? ' *' : '');
        });
      });
    }
    const _r = spRender;
    spRender = function(){ const r = _r.apply(this, arguments); try{ marcar(); }catch(_){} return r; };
    const _g = spGuardar;
    spGuardar = async function(){
      try{
        const m = (spEst.modalidades || []).find(x=>x.id === spSel);
        if(m && (m.tipo === 'rlp' || m.tipo === 'rap')){
          const cs = await cargar(), d = spLeerDatos();
          const falta = cs.filter(c=>c.tipo === m.tipo && c.obligatorio && !String(d[c.campo] || '').trim());
          if(falta.length){ spMsg('Completa los datos obligatorios: ' + falta.map(c=>c.etiqueta).join(', ') + '.'); const i = document.getElementById('sp-' + falta[0].campo); if(i) i.focus(); return; }
        }
      }catch(_){}
      return _g.apply(this, arguments);
    };
  }
})();
