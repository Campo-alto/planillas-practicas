/* ============================= STORAGE (Supabase) ============================= */
// 1. Crea un proyecto en https://supabase.com (con tu cuenta nueva, separada de CODICE)
// 2. Corre supabase-schema.sql en el SQL Editor del proyecto
// 3. Copia la Project URL y la anon public key desde Project Settings > API
// 4. Pégalas aquí abajo:
const SUPABASE_URL = "https://avlyhjecouqrdkirdqrh.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_m2agwKHDXBUxKw0tWYLHIw_FX2R1nFo";

const sb = (function(){
  try{
    if(!window.supabase || !window.supabase.createClient){
      console.error('La librería de Supabase no cargó (revisa el script CDN o el bloqueador de anuncios).');
      return null;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }catch(e){
    console.error('Error creando el cliente de Supabase:', e);
    return null;
  }
})();

// Cuando alguien llega desde el enlace del correo "restablecer contraseña",
// Supabase dispara este evento automáticamente — lo mandamos directo a la
// pantalla de elegir contraseña nueva, sin que tenga que iniciar sesión primero.
if(sb){
  sb.auth.onAuthStateChange((event)=>{
    if(event === 'PASSWORD_RECOVERY'){
      showScreen('screen-reset-password');
    }
  });
}
function requireSupabase(){
  if(!sb){
    toast('No hay conexión con la base de datos. Abre la consola (F12) y revisa el error.', true);
    return false;
  }
  return true;
}

/* Completa los campos que falten (estudiantes creados por otras vías pueden traer competencias/meses vacíos) para que la vista no se rompa */
function rowToRecord(row){
  const base = emptyRecord(row.documento);
  const comp = (row.competencias && typeof row.competencias === 'object') ? row.competencias : {};
  Object.keys(base.competencias).forEach(k=>{ const a = Array.isArray(comp[k]) ? comp[k].slice(0, 12) : []; while(a.length < 6) a.push(null); comp[k] = a; });
  const meses = Array.isArray(row.meses) ? row.meses.filter(m=>m && typeof m === 'object') : [];
  while(meses.length < 6) meses.push(Object.assign({}, base.meses[0]));
  row = Object.assign({}, row, { competencias: comp, meses, revision_funciones: row.revision_funciones || base.revisionFunciones, datos_supervision: row.datos_supervision || base.datosSupervision });
  return {
    documento: row.documento,
    nombre: row.nombre || '', apellidos: row.apellidos || '', nombres: row.nombres || '',
    correo: row.correo || '', telefono: row.telefono || '',
    sede: row.sede || '', semestre: row.semestre || '', modalidad: row.modalidad || '',
    periodoAcademico: row.periodo_academico || '', funcionario: row.funcionario || '',
    programa: row.programa || PROGRAMA,
    jornadaSolicitada: row.jornada_solicitada || '',
    competencias: row.competencias,
    meses: row.meses,
    revisionFunciones: row.revision_funciones,
    datosSupervision: row.datos_supervision,
    practicaFinalizada: row.practica_finalizada === true,
    practicaSuspendida: row.practica_suspendida === true,
    practicaSuspDesde: row.practica_susp_desde || null,
    practicaSuspHasta: row.practica_susp_hasta || null,
    practicaFin: row.practica_fin || null,
    practicaEstadoManual: row.practica_estado_manual || null,
    lastUpdated: row.updated_at
  };
}
function recordToRow(rec){
  return {
    documento: rec.documento,
    nombre: rec.nombre, apellidos: rec.apellidos, nombres: rec.nombres,
    correo: rec.correo, telefono: rec.telefono,
    sede: rec.sede, semestre: rec.semestre, modalidad: rec.modalidad,
    periodo_academico: rec.periodoAcademico, funcionario: rec.funcionario,
    programa: rec.programa,
    jornada_solicitada: rec.jornadaSolicitada || '',
    competencias: rec.competencias,
    meses: rec.meses,
    revision_funciones: rec.revisionFunciones,
    datos_supervision: rec.datosSupervision,
    updated_at: new Date().toISOString()
  };
}
// El token de sesión de Empresa/Supervisor/Estudiante vive en memoria y en sessionStorage
// (js/sesion.js): sobrevive a recargar la página pero se borra al cerrar la pestaña.
async function getRecord(doc){
  if(!requireSupabase()) return null;
  try{
    // Administrador: sesión real de Supabase Auth + política RLS is_admin()
    if(state.role === 'administrador'){
      const { data, error } = await sb.from('students').select('*').eq('documento', doc).maybeSingle();
      if(error){ console.error(error); toast('Error consultando: '+error.message, true); return null; }
      if(!data){
        // Sin filas: si la sesión de Supabase venció, la base no da error, solo devuelve vacío. Se avisa con la causa real.
        try{
          const { data: ses } = await sb.auth.getSession();
          if(!ses || !ses.session){ toast('Tu sesión de administrador venció. Cierra sesión e ingresa de nuevo.', true); state.__sinSesion = true; }
        }catch(_){ /* queda el aviso genérico de quien llamó */ }
      }
      return data ? rowToRecord(data) : null;
    }
    if(!state.token){ toast('Tu sesión venció. Inicia sesión de nuevo.', true); return null; }
    const { data, error } = await sb.rpc(state.role === 'profesor' ? 'prof_get_student' : 'get_student', { p_token: state.token, p_documento: doc });
    if(error){ console.error(error); toast(error.message, true); return null; }
    return data ? rowToRecord(data) : null;
  }catch(e){
    console.error(e); toast('No se pudo conectar (revisa la consola)', true); return null;
  }
}
async function savePart(part, data, extraDoc){
  const { error } = await sb.rpc('save_student_part', {
    p_token: state.token, p_documento: extraDoc, p_part: part, p_data: data
  });
  if(error) throw error;
}
async function saveRecord(rec){
  if(!requireSupabase()) return;
  try{
    rec.lastUpdated = new Date().toISOString();
    if(state.role === 'administrador'){
      const row = recordToRow(rec);
      let error;
      if(state.isNewRecord){
        ({ error } = await sb.from('students').insert(row));
        if(!error) state.isNewRecord = false;
      } else {
        ({ error } = await sb.from('students').update(row).eq('documento', rec.documento));
      }
      if(error){ console.error(error); toast('Error guardando: '+error.message, true); }
      return;
    }
    if(!state.token){ toast('Tu sesión venció. Inicia sesión de nuevo.', true); return; }
    // Cada rol solo puede escribir SUS partes (también lo exige la base de datos)
    if(state.role === 'profesor'){
      // El profesor califica un mes (el que tiene abierto) y solo si la empresa no lo calificó; lo exige la base de datos
      const i = state.empMonth || 0, m = rec.meses[i] || {};
      const comp = {}; ['ser','desempeno','producto','conocimiento'].forEach(k=>{ comp[k] = (rec.competencias[k] || [])[i] == null ? null : rec.competencias[k][i]; });
      const { error } = await sb.rpc('prof_guardar_mes', { p_token: state.token, p_documento: rec.documento, p_idx: i, p_comp: comp,
        p_mes: { sitio: m.sitio || '', fechaInicio: m.fechaInicio || '', fechaFin: m.fechaFin || '', observaciones: m.observaciones || '', firmaEmpresa: m.firmaEmpresa || '' } });
      if(error) throw error;
    } else if(state.role === 'empresa'){
      await savePart('competencias', rec.competencias, rec.documento);
      await savePart('meses', rec.meses, rec.documento);
    } else if(state.role === 'estudiante'){
      const idx = state.estMonth;
      await savePart('firma_mes', { idx, firma: (rec.meses[idx] || {}).firmaEstudiante || null }, rec.documento);
    } else if(state.role === 'supervisor'){
      await savePart('revision_funciones', rec.revisionFunciones, rec.documento);
      await savePart('datos_supervision', rec.datosSupervision, rec.documento);
    }
    return true;
  }catch(e){
    console.error(e); toast('⚠ NO se guardó: ' + (e.message || 'revisa la consola'), true);
    // Queda constancia del intento rechazado para que la institución lo vea (si falla este aviso, no pasa nada)
    try{ if(state.token && state.role !== 'administrador' && rec && rec.documento) sb.rpc('reg_intento_nota', { p_token: state.token, p_documento: rec.documento, p_motivo: String((e && e.message) || '').slice(0, 300) }).then(()=>{}, ()=>{}); }catch(_){}
    return false;
  }
}
