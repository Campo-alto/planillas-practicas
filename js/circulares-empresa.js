/* ===== CIRCULARES (lado de la empresa) =====
   Botón «📄 Circulares» (abajo a la izquierda) en la sesión de la empresa, de contrato de aprendizaje o de prácticas. Solo aparece si hay circulares dirigidas a ella.
   Los mensajes llegan por la campana 🔔 de siempre. Requiere comunicados-empresas-etapa173.sql y visor-pdf.js. Prefijo cie* para no chocar con otros archivos. */
let cieLista = [], cieTimer = null, cieIntentado = false;
const cieE = s=>String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cieFecha = d=>{ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
const cieActiva = ()=>typeof state !== 'undefined' && state && state.token && (state.role === 'empresa' || state.role === 'empresa_ca');
async function cieCargar(){
  if(!cieActiva() || typeof sb === 'undefined' || !sb){ const b = document.getElementById('cieBtn'); if(b) b.remove(); return; }
  cieIntentado = true;
  try{ const { data, error } = await sb.rpc('emp_ce_circ_lista', { p_token: state.token }); if(error) return; cieLista = data || []; cieBoton(); }catch(_){}
}
function cieBoton(){
  let b = document.getElementById('cieBtn');
  if(!cieLista.length || document.body.classList.contains('pm-u')){ if(b) b.remove(); return; }   // con el menú lateral, «Circulares» va en el menú
  const n = cieLista.filter(c=>!c.leida).length;
  if(!b){
    b = document.createElement('button'); b.id = 'cieBtn'; b.type = 'button'; b.onclick = cieAbrir;
    b.style.cssText = 'position:fixed;left:18px;bottom:18px;z-index:900;border:0;border-radius:24px;padding:10px 16px;background:#14464A;color:#fff;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;';
    document.body.appendChild(b);
  }
  b.innerHTML = '📄 Circulares' + (n ? ' <span style="background:#C0392B;border-radius:10px;padding:0 7px;margin-left:4px;font-size:12px;">' + n + '</span>' : '');
}
function cieCerrar(){ const m = document.getElementById('cieModal'); if(m) m.remove(); }
function cieAbrir(){
  cieCerrar();
  const m = document.createElement('div'); m.id = 'cieModal'; m.className = 'home-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  m.innerHTML = '<div class="home-modal-box" style="max-width:560px;width:94%;max-height:82vh;overflow:auto;"><div class="home-modal-head"><span class="home-modal-ico">📄</span><h3>Circulares</h3></div>' +
    '<p class="helptext">Documentos oficiales de la institución dirigidos a tu empresa. Ábrelos para leerlos.</p>' +
    cieLista.map(c=>'<div style="border:1px solid var(--line,#ddd);border-radius:10px;padding:10px 12px;margin:8px 0;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">' +
      '<div style="min-width:0;overflow-wrap:anywhere;"><b>' + (c.numero ? 'Circular ' + cieE(c.numero) + ' · ' : '') + cieE(c.titulo) + '</b> ' + (c.leida ? '' : '<span class="cor-est cor-error">Nueva</span>') + '<br><span class="aud-ref">' + cieFecha(c.fecha) + '</span>' + (c.descripcion ? '<br>' + cieE(c.descripcion) : '') + '</div>' +
      '<button class="primary" data-id="' + cieE(c.id) + '" data-t="' + cieE(c.titulo) + '" onclick="cieVer(this.dataset.id,this.dataset.t)">👁 Leer</button></div>').join('') +
    '<div class="home-modal-acc"><button class="primary" type="button" onclick="cieCerrar()">Cerrar</button></div></div>';
  document.body.appendChild(m); m.addEventListener('click', e=>{ if(e.target === m) cieCerrar(); });
}
function cieVer(id, nombre){
  cieCerrar();
  if(typeof spaVisorPdf !== 'function'){ toast('No cargó el visor de documentos. Recarga la página.', true); return; }
  spaVisorPdf(nombre, ()=>sb.rpc('emp_ce_circ_doc', { p_token: state.token, p_id: id })).then(()=>setTimeout(cieCargar, 1500));
}
if(!cieTimer){ cieTimer = setInterval(cieCargar, 90000); setInterval(()=>{ if(!cieActiva()){ const b = document.getElementById('cieBtn'); if(b) b.remove(); cieLista = []; cieIntentado = false; } else if(!cieIntentado) cieCargar(); else cieBoton(); }, 4000); }
