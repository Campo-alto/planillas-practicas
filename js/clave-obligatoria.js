/* ============================= CAMBIO OBLIGATORIO DE CONTRASEÑA (empresa / supervisor) =============================
   Cuando la contraseña la puso la institución, al ingresar se pide elegir una propia antes de continuar.
   Funciona para todos los accesos de empresa y supervisor (nav.js y contratacion.js llaman al mismo inicio de sesión).
   Requiere clave-obligatoria-empresa-etapa112.sql. Si ese SQL aún no está, no hace nada (el ingreso sigue normal).
   La restricción real la aplica el servidor: aunque se cierre esta ventana, la sesión no puede usar nada sin cambiar la clave. */
(function(){
  if(typeof sb === 'undefined' || !sb || sb.__rccListo) return;
  sb.__rccListo = true;
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const orig = sb.rpc.bind(sb);

  function pedir(token, actual){
    return new Promise(resolve=>{
      const prev = document.getElementById('rccModal'); if(prev) prev.remove();
      const m = document.createElement('div'); m.id = 'rccModal'; m.className = 'cor-modal'; m.style.zIndex = 99999;
      m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:460px;">
        <h3 style="margin:0 0 6px;">Elige tu contraseña</h3>
        <p class="helptext" style="margin:0 0 10px;">Es tu primer ingreso (o la institución restableció tu clave). Por seguridad debes elegir una contraseña propia para continuar.</p>
        <div class="field"><label>Contraseña nueva (8 a 72 caracteres)</label><input type="password" id="rccN1" autocomplete="new-password" maxlength="72"></div>
        <div class="field"><label>Repite la contraseña nueva</label><input type="password" id="rccN2" autocomplete="new-password" maxlength="72" onkeydown="if(event.key==='Enter')document.getElementById('rccOk').click()"></div>
        <div id="rccMsg" style="margin-top:6px;font-size:13px;"></div>
        <div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="ghost" id="rccSalir">Cerrar sesión</button><button class="primary" id="rccOk">Guardar y continuar</button></div></div>`;
      document.body.appendChild(m);
      try{ if(typeof initPwToggles === 'function') initPwToggles(); }catch(_){}
      const msg = t => { document.getElementById('rccMsg').innerHTML = '<span style="color:var(--danger)">' + E(t) + '</span>'; };
      setTimeout(()=>{ const i = document.getElementById('rccN1'); if(i) i.focus(); }, 50);
      document.getElementById('rccSalir').onclick = async ()=>{ try{ await orig('role_logout', { p_token: token }); }catch(_){} location.reload(); };
      document.getElementById('rccOk').onclick = async ()=>{
        const n1 = document.getElementById('rccN1').value, n2 = document.getElementById('rccN2').value, btn = document.getElementById('rccOk');
        if(!n1 || !n2) return msg('Completa los dos campos.');
        if(n1.length < 8) return msg('La contraseña debe tener al menos 8 caracteres.');
        if(n1 !== n2) return msg('Las contraseñas no coinciden.');
        btn.disabled = true;
        const r = await orig('role_cambiar_password', { p_token: token, p_actual: actual, p_nueva: n1 });
        btn.disabled = false;
        if(r.error) return msg(r.error.message);
        m.remove(); try{ if(typeof toast === 'function') toast('Contraseña actualizada'); }catch(_){}
        resolve(true);
      };
    });
  }

  sb.rpc = function(nombre, args, opts){
    const p = orig(nombre, args, opts);
    if(nombre !== 'login_role_account') return p;
    return Promise.resolve(p).then(async r=>{
      try{
        if(r && !r.error && r.data && r.data.token){
          const q = await orig('role_requiere_cambio', { p_token: r.data.token });
          if(!q.error && q.data === true){
            const ok = await pedir(r.data.token, args && args.p_password);
            if(!ok) return { data: null, error: { message: 'Debes cambiar tu contraseña para ingresar.' } };
          }
        }
      }catch(_){}
      return r;
    });
  };

  /* ---------- Botón «Cambiar contraseña» (voluntario) para empresa y supervisor con sesión abierta ---------- */
  function cambioVoluntario(){
    if(typeof state === 'undefined' || !state.token){ if(typeof toast === 'function') toast('Inicia sesión primero', true); return; }
    const prev = document.getElementById('rccModal2'); if(prev) prev.remove();
    const m = document.createElement('div'); m.id = 'rccModal2'; m.className = 'cor-modal'; m.style.zIndex = 99999;
    m.innerHTML = `<div class="cor-caja" role="dialog" aria-modal="true" style="max-width:460px;">
      <h3 style="margin:0 0 6px;">Cambiar contraseña</h3>
      <div class="field"><label>Contraseña actual</label><input type="password" id="rcvA" autocomplete="current-password" maxlength="72"></div>
      <div class="field"><label>Contraseña nueva (8 a 72 caracteres)</label><input type="password" id="rcvN1" autocomplete="new-password" maxlength="72"></div>
      <div class="field"><label>Repite la contraseña nueva</label><input type="password" id="rcvN2" autocomplete="new-password" maxlength="72"></div>
      <div id="rcvMsg" style="margin-top:6px;font-size:13px;"></div>
      <div class="actions-row" style="justify-content:flex-end;margin-top:12px;"><button class="ghost" id="rcvX">Cancelar</button><button class="primary" id="rcvOk">Guardar</button></div></div>`;
    document.body.appendChild(m);
    try{ if(typeof initPwToggles === 'function') initPwToggles(); }catch(_){}
    const msg = t => { document.getElementById('rcvMsg').innerHTML = '<span style="color:var(--danger)">' + E(t) + '</span>'; };
    document.getElementById('rcvX').onclick = ()=>m.remove();
    document.getElementById('rcvOk').onclick = async ()=>{
      const a = document.getElementById('rcvA').value, n1 = document.getElementById('rcvN1').value, n2 = document.getElementById('rcvN2').value, btn = document.getElementById('rcvOk');
      if(!a || !n1 || !n2) return msg('Completa los tres campos.');
      if(n1.length < 8) return msg('La contraseña nueva debe tener al menos 8 caracteres.');
      if(n1 !== n2) return msg('Las contraseñas nuevas no coinciden.');
      btn.disabled = true;
      const r = await orig('role_cambiar_password', { p_token: state.token, p_actual: a, p_nueva: n1 });
      btn.disabled = false;
      if(r.error) return msg(r.error.message);
      m.remove(); try{ if(typeof toast === 'function') toast('Contraseña actualizada'); }catch(_){}
    };
  }
  window.rccCambiar = cambioVoluntario;
  function ponerBotones(){
    document.querySelectorAll('button[onclick="roleLogout()"]').forEach(b=>{
      const pantalla = b.closest('.screen'); if(!pantalla || /estudiante/.test(pantalla.id)) return;
      if(b.parentNode.querySelector('.rcc-btn')) return;
      const n = document.createElement('button'); n.className = 'ghost rcc-btn'; n.textContent = '🔑 Cambiar contraseña'; n.onclick = cambioVoluntario;
      b.parentNode.insertBefore(n, b);
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ponerBotones); else ponerBotones();
})();
