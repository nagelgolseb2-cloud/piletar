-- ============================================================
--  Turnos privados: cada paciente recibe solo SUS turnos
--  Pegá TODO este archivo en Supabase → SQL Editor → New query → Run.
--  No hay que cambiarle nada. No borra ni cambia ningún dato. Se puede correr de nuevo sin romper nada.
-- ============================================================
begin;

-- lo que puede leer cada uno: el consultorio, todo; un paciente, la configuración, su ficha y sus turnos
create or replace function public.puede_leer(p text) returns boolean
language sql stable as $$
  select public.is_staff()
    or split_part(p, '/', 1) = 'clinica'
    or (split_part(p, '/', 1) in ('pacientes', 'historia') and split_part(p, '/', 2) = auth.uid()::text);
$$;

drop policy if exists docs_leer on public.docs;
create policy docs_leer on public.docs for select to authenticated
  using (public.puede_leer(path) or (path ~ '^turnos/' and data->>'p' = auth.uid()::text));

-- horarios ya tomados, para que nadie los elija: solo día y hora, nunca de quién son, el motivo ni el estado
create or replace function public.turnos_ocupados() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then '[]'::jsonb else coalesce(jsonb_agg(split_part(path, '/', 2)), '[]'::jsonb) end
  from docs where parent = 'turnos' and data->>'p' is not null
    and data->>'fecha' >= ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text;
$$;
revoke execute on function public.turnos_ocupados() from public, anon;
grant execute on function public.turnos_ocupados() to authenticated;

commit;

-- Listo.
