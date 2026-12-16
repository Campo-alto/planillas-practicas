-- ============================================================
-- ETAPA 47B · FIRMA Y TELÉFONO DE LA CARTA DE FECHAS EDITABLES
-- Ejecutar SOLO en Supabase → SQL Editor (no se sube a GitHub). Se puede repetir.
-- Qué hace: guarda quién firma la carta de fechas (nombre, cargo, institución, teléfono y correo).
--  · Cualquiera que genere la carta (empresa, estudiante, institución) lee esos datos: no son secretos, salen impresos en la carta.
--  · SOLO el administrador puede cambiarlos (queda en la auditoría).
-- Seguridad: la tabla tiene RLS activado y sin acceso directo; todo pasa por funciones SECURITY DEFINER con validación.
-- ============================================================
create table if not exists carta_firma (
  id int primary key default 1 check (id = 1),
  nombre text not null, cargo text not null, institucion text not null, telefono text not null, correo text not null,
  actualizado timestamptz not null default now()
);
alter table carta_firma add column if not exists firma_img text not null default '';   -- imagen de la firma manuscrita (PNG/JPG en base64)
alter table carta_firma enable row level security;
revoke all on carta_firma from anon, authenticated;
insert into carta_firma (id, nombre, cargo, institucion, telefono, correo)
values (1, 'Yaneth Gomez', 'Coordinadora de Prácticas', 'Campoalto Acesalud S.A.S', 'PBX 7441441 Ext. 1224.', 'gestionpracticas@campoalto.edu.co')
on conflict (id) do nothing;

drop function if exists carta_firma_obtener();
create or replace function carta_firma_obtener(p_token text default null) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare v_ok boolean := false;
begin
  -- Solo el personal con sesión o quien tenga una sesión de estudiante / empresa / supervisor / profesor vigente (que ya recibe su carta firmada).
  -- Antes cualquiera con la clave pública podía descargar la imagen de la firma de la institución.
  if is_admin() then v_ok := true;
  elsif coalesce(p_token, '') <> '' then
    select exists (select 1 from role_sessions
                    where token_hash = encode(digest(p_token, 'sha256'), 'hex') and expires_at > now() and not coalesce(restringida, false)) into v_ok;
  end if;
  if not v_ok then return null; end if;
  return (select json_build_object('nombre', nombre, 'cargo', cargo, 'institucion', institucion, 'telefono', telefono, 'correo', correo, 'firma_img', firma_img)
            from carta_firma where id = 1);
end $$;
revoke all on function carta_firma_obtener(text) from public;
grant execute on function carta_firma_obtener(text) to anon, authenticated;

drop function if exists admin_carta_firma_guardar(text,text,text,text,text);
create or replace function admin_carta_firma_guardar(p_nombre text, p_cargo text, p_institucion text, p_telefono text, p_correo text, p_firma text default null) returns void
language plpgsql security definer set search_path = public as $$
declare ac record; n text := trim(coalesce(p_nombre,'')); c text := trim(coalesce(p_cargo,'')); i text := trim(coalesce(p_institucion,''));
        t text := trim(coalesce(p_telefono,'')); m text := lower(trim(coalesce(p_correo,'')));
begin
  if not has_perm() then raise exception 'No autorizado: solo el administrador'; end if;
  if length(n) < 3 or length(n) > 80 then raise exception 'Escribe el nombre de quien firma (3 a 80 letras)'; end if;
  if length(c) < 3 or length(c) > 80 then raise exception 'Escribe el cargo (3 a 80 letras)'; end if;
  if length(i) < 3 or length(i) > 80 then raise exception 'Escribe la institución (3 a 80 letras)'; end if;
  if length(t) < 3 or length(t) > 60 then raise exception 'Escribe el teléfono (hasta 60 caracteres)'; end if;
  if m !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(m) > 120 then raise exception 'Correo inválido'; end if;
  if n ~ '[[:cntrl:]]' or c ~ '[[:cntrl:]]' or i ~ '[[:cntrl:]]' or t ~ '[[:cntrl:]]' then raise exception 'Hay caracteres no permitidos'; end if;
  -- p_firma: null = dejar la firma como está; '' = quitarla; data:image/png|jpeg;base64,... = nueva firma (máx. ~300 KB)
  if p_firma is not null and p_firma <> '' and (length(p_firma) > 400000 or p_firma !~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'La imagen de la firma no es válida (usa PNG o JPG de menos de 300 KB)'; end if;
  update carta_firma set nombre = n, cargo = c, institucion = i, telefono = t, correo = m, actualizado = now(),
         firma_img = case when p_firma is null then firma_img else p_firma end where id = 1;
  select * into ac from _audit_actor();
  insert into auditoria (usuario, usuario_ref, rol, tipo, actividad, modulo, objeto, detalle)
  values (ac.o_usuario, ac.o_ref, ac.o_rol, 'modificar', 'Cambió la firma y el teléfono de la carta de fechas', 'Configuración', 'carta_firma', left(n || ' · ' || t, 200));
end $$;
revoke all on function admin_carta_firma_guardar(text,text,text,text,text,text) from public, anon;
grant execute on function admin_carta_firma_guardar(text,text,text,text,text,text) to authenticated;

select carta_firma_obtener(null);
