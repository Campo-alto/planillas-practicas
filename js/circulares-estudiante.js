/* ===== CIRCULARES (lado del estudiante) =====
   Pestaña «Circulares» en el perfil del estudiante: ve las circulares en PDF dirigidas a él (solo vista en pantalla, con el visor de la plataforma).
   Los mensajes y avisos le llegan por la campana 🔔 de siempre. Requiere comunicados-circulares-etapa123.sql y visor-pdf.js. */
let cirLista = [];
(function(){
  if(typeof organizarPestanasEstudiante !== 'function') return;
  const _cards = cardsEstudiante;
  cardsEstudiante = function(){ const c = _cards(); const e = document.getElementById('estCirCard'); if(e) c.cir = e; return c; };
  const _org = organizarPestanasEstudiante;
  organizarPestanasEstudiante = function(){
    if(!document.getElementById('estCirCard')){
      const last = document.getElementById('estMonthTabs'); const host = last ? last.closest('.card') : null;
      if(host){ const d = document.createElement('div'); d.className = 'card'; d.id = 'estCirCard'; host.insertAdjacentElement('afterend', d); }
    }
    _org();
    const bar = document.getElementById('estTabs');
    if(bar && document.getElementById('estCirCard') && !document.getElementById('estTab-cir')){
      const b = document.createElement('button'); b.className = 'tab'; b.id = 'estTab-cir'; b.textContent = '📄 Circulares'; b.onclick = ()=>showEstTab('cir'); bar.appendChild(b);
      cirContar();
    }
    showEstTab(estTabActual);
  };
  const _show = showEstTab;
  showEstTab = function(tab){ _show(tab); if(tab === 'cir') cirCargar(); };
})();
const cirE = s=>String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function cirContar(){
  try{ const { data } = await sb.rpc('est_circ_lista', { p_token: state.token }); cirLista = data || []; const n = cirLista.filter(c=>!c.leida).length; const b = document.getElementById('estTab-cir'); if(b) b.textContent = '📄 Circulares' + (n ? ' (' + n + ' nueva' + (n > 1 ? 's' : '') + ')' : ''); }catch(_){}
}
async function cirCargar(){
  const el = document.getElementById('estCirCard'); if(!el) return;
  el.innerHTML = '<p class="helptext">Cargando…</p>';
  const { data, error } = await sb.rpc('est_circ_lista', { p_token: state.token });
  if(error){ el.innerHTML = '<p style="color:var(--danger)">' + cirE(error.message) + '</p>'; return; }
  cirLista = data || [];
  const f = d=>{ const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  el.innerHTML = '<div class="section-bar teal">Circulares</div><p class="helptext">Documentos oficiales de la institución dirigidos a ti. Ábrelos para leerlos.</p>' +
    (cirLista.length ? cirLista.map(c=>'<div style="border:1px solid var(--line,#ddd);border-radius:10px;padding:10px 12px;margin:8px 0;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">' +
      '<div><b>' + (c.numero ? 'Circular ' + cirE(c.numero) + ' · ' : '') + cirE(c.titulo) + '</b> ' + (c.leida ? '' : '<span class="cor-est cor-error">Nueva</span>') + '<br><span class="aud-ref">' + f(c.fecha) + '</span>' + (c.descripcion ? '<br>' + cirE(c.descripcion) : '') + '</div>' +
      '<button class="primary" onclick="cirVer(\'' + cirE(c.id) + '\',\'' + cirE(c.titulo).replace(/'/g, '') + '\')">👁 Leer circular</button></div>').join('') : '<p class="helptext">Por ahora no hay circulares para ti.</p>');
}
function cirVer(id, nombre){ spaVisorPdf(nombre, ()=>sb.rpc('est_circ_doc', { p_token: state.token, p_id: id })).then(()=>setTimeout(cirContar, 1500)); }
