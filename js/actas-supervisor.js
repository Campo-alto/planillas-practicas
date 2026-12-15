/* ===== ACTA DE COMITÉ PARA EL SUPERVISOR · «Creación de acta» en su perfil =====
   Requiere actas-supervisor-etapa152.sql y js/actas.js + js/acta-assets.js (el editor, las firmas y el PDF son los mismos del acta de comité).
   Va en js/ y se carga en supervisor.html e index.html DESPUÉS de visitas-supervisor.js.
   SEGURIDAD: el supervisor solo crea actas de los estudiantes que tiene o tuvo asignados y solo ve las SUYAS; la base de datos lo exige
   (la página solo ordena lo que se ve). Se activa o desactiva en «Roles y permisos» (supv_actas). */
(function(){
  /* Ayudantes que en el panel del administrador vienen de otros archivos */
  if(typeof window.asisFechaCorta !== 'function') window.asisFechaCorta = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  if(typeof window.asisHoy !== 'function') window.asisHoy = n => { const d = new Date(Date.now() - 5 * 3600e3); d.setUTCDate(d.getUTCDate() + (n || 0)); return d.toISOString().slice(0, 10); };
  if(typeof window.asisLeerB64 !== 'function') window.asisLeerB64 = f => new Promise((ok, no)=>{ const r = new FileReader(); r.onload = ()=>ok(String(r.result).split(',')[1] || ''); r.onerror = ()=>no(new Error('No se pudo leer el archivo')); r.readAsDataURL(f); });
  if(typeof window.corEmailOk !== 'function') window.corEmailOk = c => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || '').trim());
  if(typeof window.spaVisorPdf !== 'function') window.spaVisorPdf = async function(titulo, getter){
    const r = await getter(); if(r.error){ toast(r.error.message, true); return; }
    const bin = atob(r.data.base64), b = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    window.open(URL.createObjectURL(new Blob([b], { type:'application/pdf' })), '_blank', 'noopener');
  };
  const puede = () => typeof svPuede === 'function' ? svPuede('supv_actas') : true;
  let filas = [], ests = [];

  async function pintar(){
    const base = document.getElementById('svVisitasCard'); if(!base) return;
    let c = document.getElementById('aspCard');
    if(!puede()){ if(c) c.style.display = 'none'; return; }
    if(!c){ c = document.createElement('div'); c.className = 'card'; c.id = 'aspCard'; base.parentNode.insertBefore(c, base.nextSibling); }
    c.style.display = 'block';
    c.innerHTML = '<div class="section-bar deep">Creación de acta</div><p style="color:var(--muted)">Cargando…</p>';
    const [a, b] = await Promise.all([sb.rpc('sup_acta_lista', { p_token: state.token }), sb.rpc('sup_acta_estudiantes', { p_token: state.token })]);
    if(a.error){ c.innerHTML = '<div class="section-bar deep">Creación de acta</div><p style="color:var(--muted);font-size:13px;">No se pudo cargar (' + esc(a.error.message) + ').</p>'; return; }
    filas = a.data || []; ests = (b && b.data) || [];
    c.innerHTML = '<div class="section-bar deep">Creación de acta</div>' +
      '<p class="helptext" style="text-align:justify;">Acta de comité (PE-SGI-F-015) de los estudiantes que visitas o ya visitaste: la diligencias, la firman en pantalla la empresa y los participantes (o subes el PDF escaneado) y queda archivada con las planillas del estudiante.</p>' +
      (ests.length ? '<div class="field"><label for="aspBuscar">Buscar estudiante por número de documento o nombre</label><input type="search" id="aspBuscar" maxlength="60" autocomplete="off" inputmode="search" placeholder="Escribe el documento o el nombre" oninput="aspFiltrar()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();aspNueva();}"></div>' +
        '<div class="actions-row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;"><select id="aspEst" aria-label="Estudiante"></select><button class="primary" onclick="aspNueva()">+ Crear acta</button></div><div id="aspFiltroMsg" class="aud-ref" style="margin-top:4px;"></div>'
        : '<p style="color:var(--muted);font-size:13.5px;">Cuando tengas estudiantes asignados podrás crear sus actas aquí.</p>') +
      (filas.length ? '<div class="cupos-wrap" style="margin-top:10px;"><table class="cupos-table"><thead><tr><th>N.º</th><th>Fecha</th><th>Estudiante</th><th>Estado</th><th></th></tr></thead><tbody>' +
        filas.map(f=>'<tr><td>' + esc(f.numero || '—') + '</td><td class="aud-nw">' + esc(asisFechaCorta(f.fecha)) + '</td><td><b>' + esc(f.estudiante) + '</b><br><span class="aud-ref">Doc. ' + esc(f.documento) + '</span></td>' +
          '<td><span class="cor-est ' + (f.estado === 'firmada' ? 'cor-enviado' : 'cor-pendiente') + '">' + (f.estado === 'firmada' ? 'Firmada' : 'Borrador') + '</span></td>' +
          '<td class="aud-nw">' + (f.estado === 'borrador' ? '<button class="ghost" onclick="aspAbrir(\'' + esc(f.id) + '\')">Abrir</button> <button class="ghost" style="color:var(--danger);" onclick="aspEliminar(\'' + esc(f.id) + '\')">Eliminar</button>'
            : '<button class="ghost" onclick="acVer(\'' + esc(f.id) + '\')">Ver PDF</button>') + '</td></tr>').join('') + '</tbody></table></div>' : '');
    aspFiltrar();
  }
  const norm = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  window.aspFiltrar = function(){
    const sel = document.getElementById('aspEst'), q = norm((document.getElementById('aspBuscar') || {}).value).trim(), msg = document.getElementById('aspFiltroMsg'); if(!sel) return;
    const ok = ests.filter(e=>!q || norm(e.documento).indexOf(q) >= 0 || norm(e.nombre).indexOf(q) >= 0);
    sel.innerHTML = ok.map(e=>'<option value="' + esc(e.documento) + '">' + esc(e.nombre || e.documento) + ' · ' + esc(e.documento) + (e.activa ? '' : ' (visitado)') + '</option>').join('');
    if(msg) msg.textContent = ok.length ? (q ? ok.length + ' estudiante(s) encontrado(s).' : '') : 'No hay estudiantes con ese documento o nombre entre los que tienes asignados o ya visitaste.';
  };
  async function preparar(){ try{ await cargarLibs('pdflib'); }catch(e){ toast('No cargó el generador de PDF. Revisa tu conexión y recarga.', true); } }
  window.aspNueva = async function(){ const d = (document.getElementById('aspEst') || {}).value; if(!d){ toast('Busca y elige un estudiante.', true); return; } await preparar(); acEditar(null, d); };
  window.aspAbrir = async function(id){ await preparar(); acEditar(id); };
  window.aspEliminar = async function(id){
    if(!confirm('¿Eliminar este borrador de acta?')) return;
    const { error } = await sb.rpc('sup_acta_eliminar', { p_token: state.token, p_id: id });
    if(error){ toast(error.message, true); return; } toast('Borrador eliminado'); pintar();
  };
  window.aspVolver = function(){ showScreen('screen-lookup'); pintar(); };
  /* se pinta cada vez que se recarga la lista de visitas */
  if(typeof window.svCargar === 'function'){ const orig = window.svCargar; window.svCargar = async function(){ await orig.apply(this, arguments); try{ await pintar(); }catch(_){} }; }
})();
