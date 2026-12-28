-- ============================================================
--  App del consultorio · configuración de Supabase
--  Pegá TODO este archivo en Supabase → SQL Editor → New query → Run.
--  No hay que cambiarle nada. Se puede correr de nuevo sin romper nada.
--  Después corré titular.sql con el mail de Natalia.
-- ============================================================

create extension if not exists pgcrypto;

-- Acá se guarda el mail de la odontóloga titular (se carga en el paso 2b, con titular.sql)
create table if not exists public.ajustes_privados(k text primary key, v text not null);
alter table public.ajustes_privados enable row level security;

-- Un documento JSON por ruta: clinica/config, turnos/<id>, pacientes/<uid>, historia/<uid>/trat/<id>, ...
create table if not exists public.docs(
  path text primary key,
  parent text generated always as (regexp_replace(path, '/[^/]+$', '')) stored,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists docs_parent_idx on public.docs(parent);
alter table public.docs replica identity full;

create table if not exists public.staff(uid uuid primary key references auth.users on delete cascade, rol text not null default 'odontologo');
create table if not exists public.leases(path text primary key, holder text not null, until timestamptz not null);
alter table public.docs enable row level security;
alter table public.staff enable row level security;
alter table public.leases enable row level security;

-- ---------- quién es del consultorio ----------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from staff where uid = auth.uid())
    or coalesce((select (data->'roles') ? auth.uid()::text or coalesce(data->'staff','[]'::jsonb) ? auth.uid()::text
                 from docs where path = 'clinica/config'), false));
$$;

create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from staff where uid = auth.uid();
$$;

-- La titular queda marcada sola cuando crea su cuenta con el mail de arriba
create or replace function public.alta_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = (select lower(v) from ajustes_privados where k = 'email_titular') then
    insert into staff(uid, rol) values (new.id, 'titular') on conflict (uid) do update set rol = 'titular';
  end if;
  return new;
end $$;
drop trigger if exists consultorio_alta_usuario on auth.users;
create trigger consultorio_alta_usuario after insert on auth.users for each row execute function public.alta_usuario();
-- por si ya había creado la cuenta antes de correr esto
insert into public.staff(uid, rol)
  select id, 'titular' from auth.users where lower(email) = (select lower(v) from public.ajustes_privados where k = 'email_titular')
  on conflict (uid) do update set rol = 'titular';

-- ---------- reglas de acceso ----------
create or replace function public.puede_leer(p text) returns boolean
language sql stable as $$
  select public.is_staff()
    or split_part(p, '/', 1) = 'clinica'
    or (split_part(p, '/', 1) in ('pacientes', 'historia') and split_part(p, '/', 2) = auth.uid()::text);
$$;

-- lo que un paciente puede escribir: su ficha y sus propios turnos (sin poder confirmarse solo)
create or replace function public.paciente_puede_escribir(p text, d jsonb) returns boolean
language sql stable as $$
  select auth.uid() is not null and (
    p = 'pacientes/' || auth.uid()::text
    or (p ~ '^turnos/[^/]+$' and d->>'p' = auth.uid()::text
        -- el día y la hora guardados tienen que ser los del turno (no se puede mover a otro horario)
        and p = 'turnos/' || coalesce(d->>'fecha', '') || '_' || replace(coalesce(d->>'hora', ''), ':', '') and (
          d->>'estado' in ('reservado', 'sena')
          or (d->>'estado' = 'confirmado' and coalesce((select (data->>'sena')::numeric from public.docs where path = 'clinica/config'), 5000) = 0))));
$$;

drop policy if exists docs_leer on public.docs;
drop policy if exists docs_crear on public.docs;
drop policy if exists docs_cambiar on public.docs;
drop policy if exists docs_borrar on public.docs;
create policy docs_leer on public.docs for select to authenticated
  using (public.puede_leer(path) or (path ~ '^turnos/' and data->>'p' = auth.uid()::text));
create policy docs_crear on public.docs for insert to authenticated
  with check (public.is_staff() or public.paciente_puede_escribir(path, data));
create policy docs_cambiar on public.docs for update to authenticated
  using (public.is_staff() or path = 'pacientes/' || auth.uid()::text or (path ~ '^turnos/' and data->>'p' = auth.uid()::text))
  with check (public.is_staff() or public.paciente_puede_escribir(path, data));
create policy docs_borrar on public.docs for delete to authenticated
  using (public.is_staff() or (path ~ '^turnos/' and data->>'p' = auth.uid()::text and data->>'estado' in ('reservado', 'sena', 'confirmado')));

-- actualizar algunos campos de un documento sin pisar el resto
create or replace function public.doc_merge(p text, patch jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update docs set data = data || patch, updated_at = now(), updated_by = auth.uid() where path = p;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

-- reserva de un horario por unos segundos para que dos pacientes no tomen el mismo turno
create or replace function public.acquire_lease(p text, holder text, ttl_ms int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  delete from leases where until < now();
  insert into leases(path, holder, until) values (p, holder, now() + make_interval(secs => greatest(1, least(ttl_ms, 60000)) / 1000.0))
    on conflict (path) do update set until = excluded.until where leases.holder = excluded.holder;
  return found;
end $$;

-- horarios ya tomados, para que nadie los elija: solo día y hora, nunca de quién son, el motivo ni el estado
create or replace function public.turnos_ocupados() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then '[]'::jsonb else coalesce(jsonb_agg(split_part(path, '/', 2)), '[]'::jsonb) end
  from docs where parent = 'turnos' and data->>'p' is not null
    and data->>'fecha' >= ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text;
$$;
revoke execute on function public.turnos_ocupados() from public, anon;
grant execute on function public.turnos_ocupados() to authenticated;

-- espacio usado por las imágenes (solo para el consultorio)
create or replace function public.espacio() returns bigint
language sql stable security definer set search_path = public, storage as $$
  select case when public.is_staff() then coalesce(sum((metadata->>'size')::bigint), 0) else 0 end
  from storage.objects where bucket_id = 'archivos';
$$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant execute on function public.is_staff(), public.mi_rol(), public.puede_leer(text), public.paciente_puede_escribir(text, jsonb),
  public.doc_merge(text, jsonb), public.acquire_lease(text, text, int), public.espacio() to authenticated;
revoke all on public.staff, public.leases, public.ajustes_privados from anon, authenticated;

-- ---------- avisos en vivo ----------
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- ---------- fotos, radiografías y comprobantes (privados) ----------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('archivos', 'archivos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
  on conflict (id) do update set public = false;
drop policy if exists archivos_subir on storage.objects;
drop policy if exists archivos_ver on storage.objects;
drop policy if exists archivos_borrar on storage.objects;
create policy archivos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'archivos' and (public.is_staff() or (storage.foldername(name))[1] = auth.uid()::text));
create policy archivos_ver on storage.objects for select to authenticated
  using (bucket_id = 'archivos' and (public.is_staff() or (storage.foldername(name))[1] = auth.uid()::text));
create policy archivos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'archivos' and public.is_staff());

-- Listo. Para cambiarle la contraseña a un paciente que se la olvidó (cambiá DNI y contraseña nueva):
--   update auth.users set encrypted_password = crypt('nueva123', gen_salt('bf'))
--   where email = 'p30111222@pacientes.consultorio.app';
