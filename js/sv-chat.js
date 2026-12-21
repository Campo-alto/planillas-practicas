/* ===== CHAT DEL SUPERVISOR CON SUS ESTUDIANTES (para organizar la visita) =====
   Solo rol supervisor. Usa sup_chat_mensajes / sup_chat_enviar / sup_chat_resumen (etapa 169). Prefijo svc* para no chocar con otros archivos. */
let svcDoc = '', svcTimer = null, svcBusy = false;
const svcE = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svcHora = t => { try{ return new Date(t).toLocaleString('es-CO', { timeZone:'America/Bogota', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); }catch(_){ return ''; } };
const svcTok = () => (typeof state !== 'undefined' && state && state.token) ? state.token : '';
function svcBoton(doc){ return '<button class="ghost" onclick="svcAbrir(\'' + svcE(doc) + '\')">💬 Chat<span class="svc-n" data-d="' + svcE(doc) + '" style="display:none;margin-left:6px;background:#C0392B;color:#fff;border-radius:10px;padding:0 6px;font-size:11px;"></span></button>'; }
async function svcMarcas(){
  if(typeof state === 'undefined' || state.role !== 'supervisor' || !svcTok()) return;
  try{
    const { data } = await sb.rpc('sup_chat_resumen', { p_token: svcTok() });
    const m = {}; (data || []).forEach(x => { m[x.documento] = x.sin_leer; });
    document.querySelectorAll('.svc-n').forEach(el => { const n = m[el.getAttribute('data-d')] || 0; el.style.display = n ? 'inline-block' : 'none'; el.textContent = n || ''; });
  }catch(_){}
}
function svcNombre(doc){
  const v = (typeof svVisitas !== 'undefined' && svVisitas.find(x => x.documento === doc)) || (typeof svDisp !== 'undefined' && svDisp.find(x => x.documento === doc)) || {};
  return v.nombre || ('Documento ' + doc);
}
function svcCerrar(){ const o = document.getElementById('svcOverlay'); if(o) o.remove(); if(svcTimer){ clearInterval(svcTimer); svcTimer = null; } svcDoc = ''; svcMarcas(); }
async function svcAbrir(doc){
  svcCerrar(); svcDoc = String(doc);
  const o = document.createElement('div'); o.id = 'svcOverlay';
  o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:center;justify-content:center;padding:12px;';
  o.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.3);">
    <div style="padding:12px 16px;border-bottom:1px solid #e5e5e5;display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <div><b>💬 ${svcE(svcNombre(svcDoc))}</b><br><span class="aud-ref">Doc. ${svcE(svcDoc)} · organiza la visita con el estudiante</span></div>
      <button class="ghost" onclick="svcCerrar()" aria-label="Cerrar">✕</button></div>
    <div id="svcMsgs" style="padding:12px 16px;overflow:auto;flex:1;min-height:200px;max-height:55vh;background:#f7f5f0;"><p class="helptext">Cargando…</p></div>
    <div style="padding:10px 16px;border-top:1px solid #e5e5e5;">
      <textarea id="svcTxt" class="cp-in" rows="2" maxlength="1000" placeholder="Escribe tu mensaje (ej.: ¿Te sirve el martes a las 9:00 a. m. para la visita?)" style="width:100%;"></textarea>
      <div class="actions-row" style="margin-top:6px;justify-content:space-between;"><span class="helptext" style="margin:0;">El estudiante recibe un aviso y puede responderte.</span><button class="primary" id="svcEnv" onclick="svcEnviar()">Enviar</button></div></div></div>`;
  o.addEventListener('click', e => { if(e.target === o) svcCerrar(); });
  document.body.appendChild(o);
  const t = document.getElementById('svcTxt'); if(t) t.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); svcEnviar(); } });
  await svcCargar(); svcTimer = setInterval(() => svcCargar(true), 15000);
}
async function svcCargar(silencioso){
  if(!svcDoc || !svcTok()) return;
  const box = document.getElementById('svcMsgs'); if(!box) return;
  const { data, error } = await sb.rpc('sup_chat_mensajes', { p_token: svcTok(), p_documento: svcDoc });
  if(error){ if(!silencioso) box.innerHTML = '<p style="color:var(--danger)">' + svcE(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' ¿Ejecutaste supervisor-chat-estudiante-etapa169.sql?' : '') + '</p>'; return; }
  const L = data || []; const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = L.length ? L.map(m => { const yo = m.de === 'supervisor';
    return `<div style="display:flex;justify-content:${yo ? 'flex-end' : 'flex-start'};margin:6px 0;"><div style="max-width:82%;background:${yo ? '#D7ECE8' : '#fff'};border:1px solid #ddd;border-radius:12px;padding:6px 10px;"><div style="white-space:pre-wrap;word-break:break-word;">${svcE(m.texto)}</div><div class="aud-ref" style="text-align:right;">${yo ? 'Tú' : 'Estudiante'} · ${svcHora(m.creado)}</div></div></div>`; }).join('')
    : '<p class="helptext">Aún no hay mensajes. Escribe el primero para acordar la fecha y hora de la visita.</p>';
  if(!silencioso || abajo) box.scrollTop = box.scrollHeight;
}
async function svcEnviar(){
  if(svcBusy) return; const t = document.getElementById('svcTxt'); const v = t ? t.value.trim() : '';
  if(!v) return;
  svcBusy = true; const b = document.getElementById('svcEnv'); if(b) b.disabled = true;
  try{
    const { error } = await sb.rpc('sup_chat_enviar', { p_token: svcTok(), p_documento: svcDoc, p_texto: v });
    if(error) throw new Error(error.message);
    t.value = ''; await svcCargar();
  }catch(e){ toast(e.message, true); }
  svcBusy = false; if(b) b.disabled = false;
}
