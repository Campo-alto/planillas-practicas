-- =====================================================================
-- OBSOLETO — NO EJECUTAR.
-- Este archivo de la primera versión le daba permisos sobre la tabla de estudiantes al visitante sin sesión (rol «anon»). Hoy los estudiantes,
-- empresas y supervisores entran con funciones protegidas por token, y el rol «anon» NO debe tener acceso directo a ninguna tabla
-- (salvo leer programas y modalidades). Si por error se vuelve a ejecutar el contenido antiguo, corre «seguridad-endurecer-etapa155.sql»
-- para cerrarlo otra vez y «seguridad-verificar-etapa155.sql» para comprobarlo.
-- =====================================================================
select 'obsoleto: no hace nada' as estado;
