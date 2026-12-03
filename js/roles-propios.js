/* ROLES PROPIOS: el administrador crea roles con el nombre que quiera para delegar funciones.
   Va en js/ DESPUÉS de roles-permisos.js. Requiere roles-propios-etapa102.sql.
   SEGURIDAD: esto solo organiza lo que se VE; la base de datos (has_perm) rechaza cualquier acción sin permiso y solo el
   Administrador puede crear/editar/eliminar roles y cambiar permisos. */
(function(){
  if(typeof ROL_NOMBRES === 'undefined' || typeof ROLES_MATRIZ === 'undefined') return;
  let propios = [];
  const e = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function aplicar(lista){
    // quita los propios anteriores y vuelve a añadir los vigentes
    propios.forEach(r=>{ delete ROL_NOMBRES[r.clave]; delete ROL_NOMBRES_MATRIZ[r.clave]; });
    [ROLES_CONFIGURABLES, ROLES_MATRIZ].forEach(a=>{ for(let i = a.length - 1; i >= 0; i--) if(/^rp_/.test(a[i])) a.splice(i, 1); });
    propios = lista || [];
    propios.forEach(r=>{
      ROL_NOMBRES[r.clave] = r.nombre; ROL_NOMBRES_MATRIZ[r.clave] = r.nombre;
      ROLES_CONFIGURABLES.push(r.clave);
      const k = ROLES_MATRIZ.indexOf(ROL_SUP); ROLES_MATRIZ.splice(k < 0 ? ROLES_MATRIZ.length : k, 0, r.clave);
    });
  }
  async function cargar(){
    if(typeof sb === 'undefined' || !sb) return;
    try{ const { data, error } = await sb.rpc('roles_personalizados_listar'); if(!error && Array.isArray(data)) aplicar(data); }catch(_){}
  }
  window.rolesPropiosCargar = cargar;

  // Al entrar al panel se cargan los nombres de los roles propios (para chips y listas)
  if(typeof cargarPermisos === 'function'){
    const _cp = cargarPermisos;
    cargarPermisos = async function(){ const r = await _cp.apply(this, arguments); await cargar(); return r; };
  }
  // Al abrir «Roles y permisos» se cargan antes de dibujar la tabla
  if(typeof abrirPermisos === 'function'){
    const _ap = abrirPermisos;
    abrirPermisos = async function(){ await cargar(); return _ap.apply(this, arguments); };
  }
  // Tarjeta «Roles propios» dentro de la pantalla
  if(typeof rpermPintar === 'function'){
    const _pi = rpermPintar;
    rpermPintar = function(){
      const r = _pi.apply(this, arguments);
      try{ tarjeta(); }catch(err){ console.error(err); }
      return r;
    };
  }
  function tarjeta(){
    const el = document.getElementById('screen-admin-permisos'); if(!el || document.getElementById('rpropCard')) return;
    const base = ROLES_CONFIGURABLES.filter(k=>!/^rp_/.test(k));
    const box = document.createElement('div'); box.className = 'card'; box.id = 'rpropCard'; box.style.marginBottom = '12px';
    box.innerHTML = '<div style="font-weight:700;margin-bottom:4px;">➕ Roles propios (para delegar funciones)</div>' +
      '<p class="helptext" style="margin:0 0 10px;">Crea un rol con el nombre que necesites, elige abajo en la tabla qué funciones puede hacer y asígnaselo a una persona en <b>Usuarios</b> (personal). Un rol nuevo empieza <b>sin ningún permiso</b>, salvo que elijas copiar los de otro rol. Los roles propios nunca pueden gestionar al personal, los roles, la auditoría ni el reinicio de la plataforma.</p>' +
      '<div class="field-row"><div class="field"><label>Nombre del rol *</label><input id="rpropNom" maxlength="60" placeholder="Ej. Auxiliar de convenios"></div>' +
      '<div class="field"><label>Para qué sirve (opcional)</label><input id="rpropDes" maxlength="300" placeholder="Ej. Apoya el registro de convenios"></div>' +
      '<div class="field"><label>Copiar permisos de</label><select id="rpropCop"><option value="">— Empezar sin permisos —</option>' + base.map(k=>'<option value="' + e(k) + '">' + e(ROL_NOMBRES[k]) + '</option>').join('') + propios.map(r=>'<option value="' + e(r.clave) + '">' + e(r.nombre) + '</option>').join('') + '</select></div></div>' +
      '<div class="actions-row" style="justify-content:flex-start;"><button class="primary" type="button" onclick="rpropCrear()">Crear rol</button></div><div id="rpropMsg" style="font-size:13px;margin-top:6px;"></div>' +
      '<div class="subhead" style="margin-top:12px;">Roles propios creados</div>' + (propios.length ? '<div class="cupos-wrap"><table class="cupos-table" style="min-width:520px"><thead><tr><th>Rol</th><th>Descripción</th><th>Personas</th><th></th></tr></thead><tbody>' +
        propios.map(r=>'<tr><td><b>' + e(r.nombre) + '</b></td><td>' + e(r.descripcion || '—') + '</td><td>' + r.personas + '</td><td style="white-space:nowrap;"><button class="ghost" type="button" onclick="rpropEditar(\'' + e(r.clave) + '\')">✏ Renombrar</button> <button class="ghost" type="button" style="color:var(--danger)" onclick="rpropEliminar(\'' + e(r.clave) + '\')">🗑 Eliminar</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="note-box">Todavía no has creado ningún rol propio. Cuando crees el primero aparecerá aquí con sus botones <b>✏ Renombrar</b> y <b>🗑 Eliminar</b>. Sus permisos se modifican en la tabla de abajo.</div>');
    const prim = el.querySelector('.card'); if(prim) prim.parentNode.insertBefore(box, prim); else el.appendChild(box);
  }
  async function recargar(){ await cargar(); if(typeof abrirPermisos === 'function') abrirPermisos(); }
  window.rpropCrear = async function(){
    const m = document.getElementById('rpropMsg'), nom = document.getElementById('rpropNom').value.trim();
    if(nom.length < 3){ m.innerHTML = '<span style="color:var(--danger)">Escribe el nombre del rol (mínimo 3 letras).</span>'; return; }
    m.innerHTML = '<span style="color:var(--muted)">Creando…</span>';
    const { error } = await sb.rpc('admin_rol_crear', { p_nombre: nom, p_descripcion: document.getElementById('rpropDes').value.trim(), p_copiar: document.getElementById('rpropCop').value || null });
    if(error){ m.innerHTML = '<span style="color:var(--danger)">' + e(error.message) + (/does not exist|Could not find/i.test(error.message) ? ' (¿ejecutaste roles-propios-etapa102.sql?)' : '') + '</span>'; return; }
    toast('Rol creado: ' + nom + '. Ahora marca sus permisos en la tabla.'); recargar();
  };
  window.rpropEditar = async function(clave){
    const r = propios.find(x=>x.clave === clave); if(!r) return;
    const nom = prompt('Nuevo nombre del rol:', r.nombre); if(nom === null) return;
    const des = prompt('Para qué sirve (opcional):', r.descripcion || ''); if(des === null) return;
    const { error } = await sb.rpc('admin_rol_editar', { p_clave: clave, p_nombre: nom, p_descripcion: des });
    if(error){ toast('No se pudo guardar: ' + error.message, true); return; }
    toast('Rol actualizado'); recargar();
  };
  window.rpropEliminar = async function(clave){
    const r = propios.find(x=>x.clave === clave); if(!r) return;
    if(!confirm('¿Eliminar el rol «' + r.nombre + '»? Se borran también sus permisos. No se puede deshacer.')) return;
    const { error } = await sb.rpc('admin_rol_eliminar', { p_clave: clave });
    if(error){ toast(error.message, true); return; }
    toast('Rol eliminado'); recargar();
  };
})();
