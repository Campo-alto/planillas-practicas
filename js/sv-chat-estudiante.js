/* ===== «MI SUPERVISOR» (estudiante): ver y responder los mensajes que el supervisor le escribió =====
   Solo aparece si un supervisor ya le escribió. Usa est_svchat_hilos / est_svchat_mensajes / est_svchat_enviar (etapa 169). Prefijo svce*. */
let svceHilos = [], svceSup = '', svceTimer = null, svceBusy = false, svceSondeo = null;
const svceE = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svceHora = t => { try{ return new Date(t).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); }catch(_){ return ''; } };
const svceTok = () => (typeof state !== 'undefined' && state && state.token) ? state.token : '';
function svceBoton(){
  let b = document.getElementById('svceBtn');
  const n = svceHilos.reduce((a, h) => a + (h.sin_leer || 0), 0);
  if(!svceHilos.length){ if(b) b.remove(); return; }
  if(!b){
    b = document.createElement('button'); b.id = 'svceBtn'; b.type = 'button'; b.onclick = () => svceAbrir(svceHilos[0].supervisor);
    b.style.cssText = 'position:fixed;right:18px;bottom:84px;z-index:9990;border:0;border-radius:24px;padding:10px 16px;background:#14464A;color:#fff;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;';
    document.body.appendChild(b);
  }
  b.innerHTML = '💬 Mi supervisor' + (n ? ' <span style="background:#C0392B;border-radius:10px;padding:0 7px;margin-left:4px;font-size:12px;">' + n + '</span>' : '');
}
async function svceSondear(){
  if(typeof state === 'undefined' || state.role !== 'estudiante' || !svceTok()) return;
  try{ const { data, error } = await sb.rpc('est_svchat_hilos', { p_token: svceTok() }); if(!error){ svceHilos = data || []; svceBoton(); } }catch(_){}
}
function svceCerrar(){ const o = document.getElementById('svceOverlay'); if(o) o.remove(); if(svceTimer){ clearInterval(svceTimer); svceTimer = null; } svceSup = ''; svceSondear(); }
async function svceAbrir(sup){
  svceCerrar(); svceSup = String(sup);
  const h = svceHilos.find(x => x.supervisor === svceSup) || {};
  const o = document.createElement('div'); o.id = 'svceOverlay';
  o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:center;justify-content:center;padding:12px;';
  o.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.3);">
    <div style="padding:12px 16px;border-bottom:1px solid #e5e5e5;display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><b>💬 ${svceE(h.nombre || 'Mi supervisor')}</b><br><span class="aud-ref">Aquí acuerdan la fecha y hora de tu visita</span></div><button class="ghost" onclick="svceCerrar()" aria-label="Cerrar">✕</button></div>
    <div id="svceMsgs" style="padding:12px 16px;overflow:auto;flex:1;min-height:200px;max-height:55vh;background:#f7f5f0;"><p class="helptext">Cargando…</p></div>
    <div style="padding:10px 16px;border-top:1px solid #e5e5e5;"><textarea id="svceTxt" class="cp-in" rows="2" maxlength="1000" placeholder="Escribe tu respuesta…" style="width:100%;"></textarea>
      <div class="actions-row" style="margin-top:6px;"><button class="primary" id="svceEnv" onclick="svceEnviar()">Enviar</button></div></div></div>`;
  o.addEventListener('click', e => { if(e.target === o) svceCerrar(); });
  document.body.appendChild(o);
  const t = document.getElementById('svceTxt'); if(t) t.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); svceEnviar(); } });
  await svceCargar(); svceTimer = setInterval(() => svceCargar(true), 15000);
}
async function svceCargar(silencioso){
  if(!svceSup || !svceTok()) return; const box = document.getElementById('svceMsgs'); if(!box) return;
  const { data, error } = await sb.rpc('est_svchat_mensajes', { p_token: svceTok(), p_supervisor: svceSup });
  if(error){ if(!silencioso) box.innerHTML = '<p style="color:var(--danger)">' + svceE(error.message) + '</p>'; return; }
  const L = data || []; const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = L.map(m => { const yo = m.de === 'estudiante';
    return `<div style="display:flex;justify-content:${yo ? 'flex-end' : 'flex-start'};margin:6px 0;"><div style="max-width:82%;background:${yo ? '#D7ECE8' : '#fff'};border:1px solid #ddd;border-radius:12px;padding:6px 10px;"><div style="white-space:pre-wrap;word-break:break-word;">${svceE(m.texto)}</div><div class="aud-ref" style="text-align:right;">${yo ? 'Tú' : 'Supervisor'} · ${svceHora(m.creado)}</div></div></div>`; }).join('');
  if(!silencioso || abajo) box.scrollTop = box.scrollHeight;
}
async function svceEnviar(){
  if(svceBusy) return; const t = document.getElementById('svceTxt'); const v = t ? t.value.trim() : ''; if(!v) return;
  svceBusy = true; const b = document.getElementById('svceEnv'); if(b) b.disabled = true;
  try{ const { error } = await sb.rpc('est_svchat_enviar', { p_token: svceTok(), p_supervisor: svceSup, p_texto: v }); if(error) throw new Error(error.message); t.value = ''; await svceCargar(); }
  catch(e){ if(typeof toast === 'function') toast(e.message, true); }
  svceBusy = false; if(b) b.disabled = false;
}
/* Revisa si hay mensajes cada minuto (solo con la sesión del estudiante) */
if(!svceSondeo){ svceSondeo = setInterval(svceSondear, 60000); setTimeout(svceSondear, 4000); }
