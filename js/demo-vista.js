/* ============================= MODO DEMOSTRACIÓN (estudiante y empresa) =============================
   Se activa SOLO cuando la página se abre con ?demo=<caso> (estudiante.html o empresa.html). En ese modo la página NO se conecta a Supabase:
   un cliente de mentira responde con datos INVENTADOS y todo lo que intenta guardar, enviar o borrar se ignora (aparece el aviso «Demostración»).
   Sirve para que el administrador recorra las pantallas reales de estudiante y empresa sin ser ninguno de los dos.
   Casos:  est-ca-a  est-ca-b  est-ca-noapto  est-pnr  est-nuevo  emp-practicas  emp-ca
   Incluye lo último: respuesta del estudiante a la institución, chat «Mi supervisor», circulares y comunicados (estudiante y empresa) y la campana 🔔.
   Va en js/ y se carga en estudiante.html y empresa.html DESPUÉS del script de Supabase y ANTES de js/supabase-client.js.
   SEGURIDAD: no usa sesión, ni claves, ni datos reales; sin ?demo= este archivo no hace nada. */
(function(){
  const CASO = new URLSearchParams(location.search).get('demo');
  if(!CASO) return;
  window.__DEMO = CASO;
  const hoy = new Date(), iso = d=>new Date(d).toISOString().slice(0, 10), mas = n=>iso(hoy.getTime() + n * 864e5);
  const DOC = '1000000001', PROG = 'TÉCNICO LABORAL POR COMPETENCIAS EN AUXILIAR EN ENFERMERIA';
  const EMP = { id:'e-demo-1', nombre:'CLÍNICA DEMO DEL NORTE', razon_social:'CLÍNICA DEMO DEL NORTE', nit:'900123456-7', correo:'empresa.demo@ejemplo.co', ciudad:'Bogotá' };

  /* ---------- Estado de la demostración (en memoria; se pierde al recargar) ---------- */
  const S = { ins: null, previo: null, modalidad: '', cursos: 0, resps: [], chat: [], notifLeidas: false };
  const PDF_DEMO = 'JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAyMTcgPj4Kc3RyZWFtCkJUIC9GMSAyMCBUZiA3MiA3NDAgVGQgKENpcmN1bGFyIGRlIGVqZW1wbG8gLSBERU1PU1RSQUNJT04pIFRqIEVUCkJUIC9GMSAxMiBUZiA3MiA3MDAgVGQgKEVzdGUgZG9jdW1lbnRvIGVzIHNvbG8gdW5hIG11ZXN0cmEgaW52ZW50YWRhLikgVGogRVQKQlQgL0YxIDEyIFRmIDcyIDY4MCBUZCAoTm8gY29udGllbmUgZGF0b3MgcmVhbGVzIG5pIHNlIGd1YXJkYSBuYWRhLikgVGogRVQKZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8IC9UeXBlIC9Gb250IC9TdWJ0eXBlIC9UeXBlMSAvQmFzZUZvbnQgL0hlbHZldGljYSA+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDExNSAwMDAwMCBuIAowMDAwMDAwMjQxIDAwMDAwIG4gCjAwMDAwMDA1MDkgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA2IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgo1NzkKJSVFT0YK';
  const OBS_NOAPTO = '• PENDIENTE NOTAS DE 2DO SEMESTRE • PENDIENTE EVALUACION DE INICIO DE PRACTICAS HTTPS://DOCS.GOOGLE.COM/FORMS/D/E/1FAIPQLSEOA1K7S5N-ZHRM9IADUKKURIFZCHSJB1CSHIYQD8JZJVTTQA/VIEWFORM';
  const ahoraISO = ()=>new Date().toISOString(), haceH = h=>new Date(Date.now() - h * 36e5).toISOString();
  const CIRC = [{ id:'c-demo-1', numero:'012-2026', titulo:'Cronograma de cortes mensuales de prácticas', descripcion:'Fechas de los cortes y entrega de calificaciones del primer semestre.', fecha:iso(hoy), nombre_archivo:'circular-demo.pdf', tamano:1200, creado:ahoraISO(), leida:false }];
  const NOTIF = ()=>({ no_leidas: S.notifLeidas ? 0 : 1, lista:[{ id:2, creado:haceH(2), titulo:'Comunicado de ejemplo', mensaje:'Este es un mensaje de muestra enviado por la institución. En la plataforma real llega a la campana y, si se elige, al correo.', leida:S.notifLeidas },
     { id:1, creado:haceH(30), titulo:'Nueva circular: Cronograma de cortes mensuales de prácticas', mensaje:'Ya está disponible una nueva circular. Léela en la plataforma.', leida:true }] });
  const CHAT_SUP = ()=>{ if(!S.chat.length) S.chat = [{ de:'supervisor', texto:'Hola, soy tu supervisor de prácticas. ¿Te sirve el martes a las 9:00 a. m. para la visita?', creado:haceH(1) }]; return S.chat; };
  if(CASO === 'est-ca-a'){ S.modalidad = 'Contrato de Aprendizaje'; }
  if(CASO === 'est-ca-b'){ S.modalidad = 'Contrato de Aprendizaje'; }
  if(CASO === 'est-ca-noapto'){ S.modalidad = 'Contrato de Aprendizaje'; S.ins = 'no_apto'; S.resps = [{ texto:'Ya estoy al día con mis pagos. Y notas.', creado:haceH(20), leida:false }]; }
  if(CASO === 'est-pnr' || CASO === 'emp-practicas'){ S.modalidad = 'Prácticas No Remuneradas'; }
  if(CASO === 'est-nuevo'){ S.modalidad = ''; }

  const MODALIDADES = [
    { id:1, nombre:'Prácticas No Remuneradas', meses:6, es_pnr:true, rotaciones:1, created_at:'2020-01-01' },
    { id:2, nombre:'Contrato de Aprendizaje', meses:6, es_pnr:false, rotaciones:1, created_at:'2020-01-02' },
    { id:3, nombre:'Reconocimiento de Aprendizajes Previos (RAP)', meses:1, es_pnr:false, rotaciones:1, created_at:'2020-01-03' },
    { id:4, nombre:'Reconocimiento de Lugar de Práctica (RLP)', meses:3, es_pnr:false, rotaciones:1, created_at:'2020-01-04' }
  ];
  function filaEstudiante(){
    const pnr = CASO === 'est-pnr' || CASO.startsWith('emp-');
    const meses = Array.from({ length: 6 }, (_, i)=> (pnr && i < 2) ? { sitio:EMP.nombre, fechaInicio:mas(-60 + i * 30), fechaFin:mas(-31 + i * 30), observaciones: i === 0 ? 'Muy buena disposición y puntualidad.' : '', firmaEmpresa:null, firmaEstudiante:null, bloqueado:false, subidoPlataforma:false }
      : { sitio:'', fechaInicio:'', fechaFin:'', observaciones:'', firmaEmpresa:null, firmaEstudiante:null, bloqueado:false, subidoPlataforma:false });
    const comp = { ser:Array(6).fill(null), desempeno:Array(6).fill(null), producto:Array(6).fill(null), conocimiento:Array(6).fill(null) };
    if(pnr){ comp.ser[0] = 5; comp.desempeno[0] = 4; comp.producto[0] = 4; comp.conocimiento[0] = 5; }
    return { documento:DOC, nombre:'ANA MARÍA DEMO PÉREZ', apellidos:'DEMO PÉREZ', nombres:'ANA MARÍA', correo:'estudiante.demo@ejemplo.co', telefono:'3001234567',
      sede:'Sede Norte', semestre:'3', modalidad:S.modalidad, periodo_academico:'2026-2', funcionario:'Funcionario Demo', programa:PROG, jornada_solicitada:'Mañana',
      competencias:comp, meses, rotacion:1, updated_at:new Date().toISOString() };
  }
  const hv = { perfil:'Auxiliar en formación con vocación de servicio, puntual y responsable. Busco aplicar mis conocimientos en un entorno clínico.', telefono:'3001234567', ciudad:'Bogotá', disponibilidad:'Inmediata', habilidades:'Trabajo en equipo, comunicación, toma de signos vitales', idiomas:'', herramientas:'Word, Excel', logros:'', formacion:[{ titulo:'Técnico en Auxiliar de Enfermería', institucion:'Politécnico Campoalto', anio:'2026' }], experiencia:[], cursos:[] };
  function caEstado(){
    const aplica = S.modalidad === 'Contrato de Aprendizaje';
    const i = S.ins ? { id:'i-demo', estado: S.ins, pagos: S.ins === 'apto', observacion: S.ins === 'no_apto' ? OBS_NOAPTO : '', hv_completa: S.ins === 'apto', hv: S.ins === 'apto' ? hv : null } : null;
    return { aplica, nombre:'ANA MARÍA DEMO PÉREZ', programa:PROG, inscripcion:i, postulacion:null, historial:[],
      ofertas: S.ins === 'apto' ? [{ id:'o-demo-1', empresa:'ALMACENES DEMO SAS', cargo:'Auxiliar de enfermería', cupos:3, ciudad:'Bogotá', jornada:'Lunes a viernes 7:00-15:00', funciones:'Apoyo en toma de signos vitales, registro de pacientes y acompañamiento al personal de enfermería.' }] : [] };
  }
  function previoEstado(){
    if(S.previo === 'pendiente') return { estado:'pendiente', empresa:'EMPRESA POR REGISTRAR', carta:true };
    return { estado:'ninguno' };
  }

  /* ---------- Respuestas de lectura por nombre de función ---------- */
  const DG = ['nombre','correo','telefono','sede','semestre','modalidad','periodo','funcionario','area','programa','jornada'].map((c, i)=>({ clave:c, etiqueta:{ nombre:'Nombre completo del estudiante', correo:'Correo', telefono:'Teléfono', sede:'Sede', semestre:'Semestre', modalidad:'Modalidad', periodo:'Periodo académico', funcionario:'Funcionario que procesa', area:'Área', programa:'Programa / Técnico laboral', jornada:'Jornada en que solicita el cupo de práctica' }[c], tipo:'texto', base:true, fijo:false, activo:true, orden:(i + 1) * 10, ayuda:'', opciones:[], visible:'todos' }));
  const CAND = { id:'c-demo-1', nombre:'ANA MARÍA DEMO PÉREZ', documento:DOC, correo:'estudiante.demo@ejemplo.co', telefono:'3001234567', semestre:'3', ciudad:'Bogotá', perfil:hv.perfil, habilidades:hv.habilidades, disponibilidad:hv.disponibilidad, idiomas:'', herramientas:hv.herramientas, logros:'', formacion:hv.formacion, experiencia:[], cursos:[] };
  const LEE = {
    ca_emp_tiene: ()=>CASO === 'emp-ca',
    ca_emp_mi: ()=>({ empresa:{ id:EMP.id, razon_social:'ALMACENES DEMO SAS', nit:EMP.nit, email:EMP.correo, estado:'aprobada' },
      ofertas:[{ id:'o-demo-1', cargo:'Auxiliar de enfermería', programa:PROG, funciones:'Apoyo en toma de signos vitales, registro de pacientes y acompañamiento al personal de enfermería.', jornada:'Lunes a viernes · 07:00 a 15:00', cupos:3, contratados:1, estado:'aprobada', observacion:'' },
               { id:'o-demo-2', cargo:'Auxiliar administrativo en salud', programa:'TÉCNICO LABORAL POR COMPETENCIAS EN AUXILIAR ADMINISTRATIVO EN SALUD', funciones:'Atención al usuario, radicación de documentos y apoyo en facturación.', jornada:'Lunes a sábado · 08:00 a 17:00', cupos:2, contratados:0, estado:'pendiente', observacion:'' }] }),
    ca_emp_convenios: ()=>null,
    ca_emp_candidatos: ()=>[CAND], ca_emp_candidatos_info: ()=>({}),
    ca_emp_procesos: ()=>[Object.assign({}, CAND, { id:'p-demo-1', estado:'entrevista', oferta:'Auxiliar de enfermería', origen:'empresa', desde:new Date().toISOString(), cargo:'Auxiliar de enfermería' })],
    ca_emp_cartas: ()=>[],
    ca_emp_planillas: ()=>[{ documento:DOC, nombre:'ANA MARÍA DEMO PÉREZ', programa:PROG, cargo:'Auxiliar de enfermería', inicio:mas(-30), fin:mas(150) }],
    get_student: ()=>filaEstudiante(),
    prof_get_student: ()=>filaEstudiante(),
    ca_mi_estado: ()=>caEstado(),
    est_ca_previo_estado: ()=>previoEstado(),
    est_ca_contrato_info: ()=>({ estado:'sin_subir' }),
    dg_campos_publicos: ()=>DG, admin_dg_campos_form: ()=>DG, dg_valores: ()=>({}), admin_dg_valores: ()=>({}),
    jornadas_activas: ()=>['Mañana','Tarde','Noche','Sábado'],
    sedes_lista: ()=>['Sede Norte','Sede Centro','Sede Sur'],
    plazos_hoy: ()=>({ pnr_registro:true, pnr_pendientes:true, rap_rlp:true, contrato:true }),
    est_convenio_estado: ()=>null, jefe_estado: ()=>null,
    mis_cupos: ()=>{
      if(CASO !== 'est-pnr') return { aplica:false, modalidad:S.modalidad };
      return { aplica:true, programa:PROG, jornada:'Mañana', ventana:{ abierta:true }, cupos:[], historial:[], asignacion:{ empresa:EMP.nombre, jornada:'Mañana', direccion:'Calle 100 # 15-20', ciudad:'Bogotá', telefono:'6011234567', contacto:'Laura Gómez (Jefe de enfermería)', fecha_inicio:mas(-60), fecha_fin:mas(120), horario:'7:00 a.m. a 1:00 p.m.', dias:'Lunes a viernes', funciones:'Apoyo en toma de signos vitales, higiene y confort del paciente, y registro en historia clínica.', requisitos:'Carné de vacunación al día y uniforme blanco.' } };
    },
    notif_mias: ()=>NOTIF(), notif_leidas: ()=>{ S.notifLeidas = true; return null; }, admin_notif_mias: ()=>[],
    est_circ_lista: ()=>CIRC, est_circ_doc: ()=>({ nombre_archivo:'circular-demo.pdf', tamano:1200, base64:PDF_DEMO }),
    emp_ce_circ_lista: ()=>CIRC, emp_ce_circ_doc: ()=>({ nombre_archivo:'circular-demo.pdf', tamano:1200, base64:PDF_DEMO }),
    est_ca_respuestas: ()=>S.resps,
    est_ca_responder: a=>{ const t = String((a && a.p_texto) || '').trim(); if(t.length >= 3){ S.resps.unshift({ texto:t, creado:ahoraISO(), leida:false }); } try{ toast('🎬 Demostración: así se vería tu respuesta; no se envió a nadie.', false); }catch(_){} return { ok:true }; },
    est_svchat_hilos: ()=>(CASO === 'est-pnr' || CASO === 'est-ca-a') ? [{ supervisor:'sup-demo', nombre:'SUPERVISOR DE EJEMPLO', sin_leer: S.chat.some(m=>m.de === 'estudiante') ? 0 : 1, ultimo:haceH(1) }] : [],
    est_svchat_mensajes: ()=>CHAT_SUP().slice(),
    est_svchat_enviar: a=>{ const t = String((a && a.p_texto) || '').trim(); if(t){ CHAT_SUP(); S.chat.push({ de:'estudiante', texto:t, creado:ahoraISO() }); } return { ok:true }; },
    est_mis_cartas: ()=>[], est_actas_lista: ()=>[], emp_actas_lista: ()=>[],
    est_rot_estado: ()=>({ aplica:false }), est_cm_estado: ()=>null, est_cambio_estado: ()=>null,
    dp_estado: ()=>({ aceptado:true }), presencia_ping: ()=>({ ok:true }), presencia_ping_personal: ()=>({ ok:true }),
    chat_ext_mensajes: ()=>[], chat_ext_estado: ()=>({}), correos_cola_ultimo: ()=>null,
    sitio_practica: ()=>({ sitio:EMP.nombre }), est_conv_contrato_info: ()=>null,
    emp_asis_lista: ()=>[], rubrica_get: ()=>null, is_admin: ()=>false, carta_firma_obtener: ()=>null,
    est_pr_estado: ()=>({ modalidad_actual: S.modalidad || null, solicitud: S.modalidad ? { id:'s-demo', estado:'aprobada', modalidad:S.modalidad, modalidad_id:1, datos:{}, resuelta_en:new Date().toISOString() } : null,
      modalidades: MODALIDADES.map(m=>({ id:String(m.id), nombre:m.nombre, tipo: /contrato/i.test(m.nombre) ? 'contrato' : 'general', requisitos: /contrato/i.test(m.nombre) ? [] : [{ id:'r1', nombre:'Documento de identidad', obligatorio:true, max_mb:3, descripcion:'Copia legible por ambos lados' }, { id:'r2', nombre:'Carné de vacunación', obligatorio:true, max_mb:3, descripcion:'' }] })),
      documentos:[], datos_estudiante:{ nombre:'ANA MARÍA DEMO PÉREZ', documento:DOC, correo:'estudiante.demo@ejemplo.co', telefono:'3001234567', programa:PROG, sede:'Sede Norte', semestre:'3', periodo:'2026-2' } }), est_pr_campos: ()=>[], preinscripcion_campos_publico: ()=>[]
  };
  const ESCRIBE = /(guardar|subir|enviar|crear|solicitar|postular|decidir|aceptar|cancelar|reabrir|quitar|firmar|accion|tomar|actualizar|eliminar|borrar|registrar|marcar|liberar|reenviar|confirmar|devolver|resolver|inscribirse|logout|cambiar|aprobar|rechazar|finalizar|set_|save_|delete_|_pdf)/;
  let ultimoAviso = 0;
  const aviso = ()=>{ const t = Date.now(); if(t - ultimoAviso < 2500) return; ultimoAviso = t; try{ toast('🎬 Demostración: esta acción no se guardó ni se envió.', false); }catch(_){} };
  function escribir(nombre, args){
    // Los pocos cambios que sí se simulan para que la demostración se sienta real
    if(nombre === 'ca_inscribirse'){ S.ins = 'pendiente'; return { ok:true }; }
    if(nombre === 'est_ca_previo_subir'){ S.previo = 'pendiente'; if(!S.ins) S.ins = 'pendiente'; return { ok:true, empresa:'EMPRESA POR REGISTRAR' }; }
    if(nombre === 'ca_guardar_hv'){ if(S.ins === 'apto') return { ok:true, completa:true }; }
    aviso(); return { ok:true };
  }
  const log = new Set();
  function rpc(nombre, args){
    let data;
    try{
      if(Object.prototype.hasOwnProperty.call(LEE, nombre)) data = LEE[nombre](args || {});
      else if(ESCRIBE.test(nombre)) data = escribir(nombre, args || {});
      else { if(!log.has(nombre)){ log.add(nombre); console.info('[demo] sin datos de ejemplo para', nombre); } data = null; }
    }catch(e){ console.error('[demo]', nombre, e); data = null; }
    return Promise.resolve({ data, error:null });
  }
  /* from(tabla): lecturas devuelven datos de ejemplo; cualquier escritura se ignora */
  const TABLAS = { modalidades:MODALIDADES, programas:[{ nombre:PROG, area:'Salud' }] };
  function from(tabla){
    let esc = false;
    const q = { select(){ return q; }, eq(){ return q; }, neq(){ return q; }, in(){ return q; }, is(){ return q; }, ilike(){ return q; }, like(){ return q; }, gte(){ return q; }, lte(){ return q; },
      order(){ return q; }, limit(){ return q; }, range(){ return q; }, or(){ return q; },
      maybeSingle(){ return Promise.resolve({ data:(TABLAS[tabla] || [])[0] || null, error:null }); }, single(){ return q.maybeSingle(); },
      insert(){ esc = true; aviso(); return q; }, update(){ esc = true; aviso(); return q; }, upsert(){ esc = true; aviso(); return q; }, delete(){ esc = true; aviso(); return q; },
      then(ok, mal){ return Promise.resolve({ data: esc ? null : (TABLAS[tabla] || []), error:null }).then(ok, mal); } };
    return q;
  }
  const cliente = {
    rpc, from,
    auth:{ getSession:()=>Promise.resolve({ data:{ session:null }, error:null }), onAuthStateChange:()=>({ data:{ subscription:{ unsubscribe(){} } } }), signOut:()=>Promise.resolve({}), getUser:()=>Promise.resolve({ data:{ user:null }, error:null }) },
    functions:{ invoke:()=>Promise.resolve({ data:{ ok:true }, error:null }) },
    storage:{ from:()=>({ upload:()=>Promise.resolve({ data:null, error:null }), getPublicUrl:()=>({ data:{ publicUrl:'' } }), createSignedUrl:()=>Promise.resolve({ data:{ signedUrl:'' }, error:null }) }) },
    channel(){ const c = { on(){ return c; }, subscribe(){ return c; }, unsubscribe(){} }; return c; }, removeChannel(){}
  };
  window.supabase = { createClient:()=>cliente };

  /* ---------- Banner permanente ---------- */
  function banner(){
    if(document.getElementById('demoBanner')) return;
    const b = document.createElement('div'); b.id = 'demoBanner';
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#7a3e00;color:#fff;font:600 13px/1.3 system-ui,sans-serif;padding:7px 12px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.3)';
    b.innerHTML = '🎬 MODO DEMOSTRACIÓN · datos inventados · nada se guarda ni se envía · al recargar la página todo vuelve al inicio &nbsp; <button id="demoCerrar" style="margin-left:8px;padding:3px 10px;border-radius:6px;border:0;cursor:pointer;font-weight:700">Cerrar demostración</button>';
    document.body.appendChild(b); document.body.style.paddingTop = '38px';
    document.getElementById('demoCerrar').onclick = ()=>{ if(window.opener || history.length < 2) window.close(); else location.href = 'administrador.html'; };
  }

  /* ---------- Arranque: entra directo a la pantalla del caso ---------- */
  window.addEventListener('load', async ()=>{
    banner();
    try{ sessionStorage.clear(); const d = new Date().toISOString().slice(0, 10); ['screen-estudiante','screen-empresa'].forEach(k=>sessionStorage.setItem('plazos-' + k + '-' + d, '1')); }catch(_){}   // sin ventana de plazos al entrar
    try{
      if(CASO.startsWith('est-')){
        state.token = 'demo'; state.documento = DOC; state.currentUserNombre = 'ANA MARÍA DEMO PÉREZ'; state.role = 'estudiante';
        await entrarEstudiante();
        if(CASO === 'est-ca-b'){ setTimeout(()=>{ try{ showEstTab('ca'); }catch(_){} }, 600); setTimeout(()=>{ try{ cpAbrirForm(); }catch(_){} }, 1500); }
        if(CASO === 'est-nuevo'){ setTimeout(()=>{ try{ showEstTab('sp'); }catch(_){} }, 600); }
      }else if(CASO === 'emp-practicas'){
        state.token = 'demo'; state.pendingRole = 'empresa'; state.currentUserNombre = EMP.nombre; state.currentUserEmail = EMP.correo;
        goRole('empresa'); state.token = 'demo'; state.role = 'empresa';
        const d = document.getElementById('lookupDoc'); if(d) d.value = DOC;
        if(typeof doLookup === 'function') await doLookup();
      }else if(CASO === 'emp-ca'){
        state.token = 'demo'; state.pendingRole = 'empresa_ca'; state.role = 'empresa_ca'; state.currentUserNombre = EMP.nombre; state.currentUserEmail = EMP.correo;
        if(typeof caAbrirPanel === 'function') await caAbrirPanel();
      }
    }catch(e){ console.error('[demo] arranque', e); }
  });
})();
