/* Empresas: casillas para SELECCIONAR VARIAS y eliminarlas de una vez (administrador). Va en js/ DESPUÉS de asignacion.js.
   Usa exactamente la misma eliminación que el botón «🗑 Eliminar» de cada empresa (la base de datos y sus permisos deciden):
   las que tienen estudiantes asignados o historial NO se eliminan y se te indican (puedes desactivarlas). */
(function(){
  if(typeof empListaTabla !== 'function') return;
  const _t = empListaTabla, SEL = new Set();
  /* La columna de casillas es la 1.ª: se le quita el ancho que styles.css daba a la columna del nombre y se corre ese ajuste una columna a la derecha */
  if(!document.getElementById('empChkEstilo')){
    const st = document.createElement('style'); st.id = 'empChkEstilo';
    st.textContent = '.emp-lista thead th:nth-child(1),.emp-lista tbody td:nth-child(1){width:44px;min-width:44px;max-width:44px;padding:8px 6px;text-align:center;font-size:inherit;}' +
      '.emp-lista tbody td:nth-child(2){min-width:210px;font-size:15px;}' +
      '.emp-lista tbody td:nth-child(3),.emp-lista tbody td:nth-child(5){white-space:normal;}' +
      '.emp-lista tbody td:nth-child(4),.emp-lista tbody td:nth-child(6){white-space:nowrap;}' +
      '.emp-lista input[type=checkbox]{width:18px;height:18px;margin:0;cursor:pointer;accent-color:var(--deep);}';
    document.head.appendChild(st);
  }
  const E = t => String(t == null ? '' : t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  empListaTabla = function(lista){
    let h = _t.apply(this, arguments);
    const ids = (lista || []).map(e=>String(e.id));
    for(const id of [...SEL]) if(!ids.includes(id)) SEL.delete(id);   // solo cuentan las visibles
    h = h.replace(/<tr class="emp-fila"[^>]*?empSeleccionar\('([^']+)'\)[^>]*>/g, (m, id)=> m + '<td onclick="event.stopPropagation()"><input type="checkbox" class="emp-chk" aria-label="Seleccionar empresa" ' + (SEL.has(id) ? 'checked ' : '') + 'onchange="empChk(\'' + id + '\',this.checked)"></td>');
    h = h.replace('<thead><tr>', '<thead><tr><th><input type="checkbox" id="empChkTodas" aria-label="Seleccionar todas las visibles" ' + (ids.length && ids.every(i=>SEL.has(i)) ? 'checked ' : '') + 'onchange="empChkTodas(this.checked)"></th>');
    const barra = '<div id="empBarraSel" class="actions-row" style="justify-content:flex-start;align-items:center;margin:0 0 8px;gap:10px;">' +
      '<button class="danger" id="empBtnElimVarias" type="button" onclick="empEliminarVarias()" ' + (SEL.size ? '' : 'disabled ') + '>🗑 Eliminar seleccionadas (' + SEL.size + ')</button>' +
      '<span class="helptext" style="margin:0;">Marca una o varias empresas con la casilla; la de arriba marca todas las que ves.</span></div>';
    return barra + h;
  };
  function actualizar(){
    const b = document.getElementById('empBtnElimVarias'); if(b){ b.disabled = !SEL.size; b.textContent = '🗑 Eliminar seleccionadas (' + SEL.size + ')'; }
    const t = document.getElementById('empChkTodas'), cs = [...document.querySelectorAll('.emp-chk')]; if(t) t.checked = cs.length > 0 && cs.every(c=>c.checked);
  }
  window.empChk = function(id, on){ if(on) SEL.add(String(id)); else SEL.delete(String(id)); actualizar(); };
  window.empChkTodas = function(on){
    document.querySelectorAll('.emp-chk').forEach(c=>{ c.checked = on; const m = (c.getAttribute('onchange') || '').match(/empChk\('([^']+)'/); if(m){ if(on) SEL.add(m[1]); else SEL.delete(m[1]); } });
    actualizar();
  };
  window.empEliminarVarias = async function(){
    const ids = [...SEL]; if(!ids.length) return;
    const nom = id => { const e = (typeof empresasCache !== 'undefined' ? empresasCache : []).find(x=>String(x.id) === id); return e ? e.nombre : id; };
    const lista = ids.slice(0, 8).map(i=>'• ' + nom(i)).join('\n') + (ids.length > 8 ? '\n• … y ' + (ids.length - 8) + ' más' : '');
    if(!confirm('¿Eliminar ' + ids.length + ' empresa(s) y todos sus cupos?\n\n' + lista + '\n\nLas que tengan estudiantes asignados o historial no se eliminarán (desactívalas en su lugar). Esta acción no se puede deshacer.')) return;
    const b = document.getElementById('empBtnElimVarias'); if(b) b.disabled = true;
    let ok = 0; const no = [];
    for(const id of ids){
      const { error } = await sb.from('empresas_practica').delete().eq('id', id);
      if(error) no.push(nom(id)); else { ok++; SEL.delete(id); }
    }
    if(no.length) alert('Se eliminaron ' + ok + ' empresa(s).\n\nNo se pudieron eliminar (tienen asignaciones, historial o no tienes permiso):\n' + no.map(n=>'• ' + n).join('\n') + '\n\nDesactívalas en su lugar.');
    else toast(ok + ' empresa(s) eliminada(s)');
    if(typeof renderEmpresasCupos === 'function') renderEmpresasCupos();
  };
})();
