-- ============================================================
--  Avisos en el celular aunque la app esté cerrada (notificaciones push)
--  Pegá TODO este archivo en Supabase → SQL Editor → New query → Run.
--  No hay que cambiarle nada. Se puede correr de nuevo sin romper nada.
--  Antes tiene que estar creada la función "avisar" (ver la guía).
-- ============================================================

create extension if not exists pg_net;

-- celulares que aceptaron recibir avisos
create table if not exists public.push_subs(
  endpoint text primary key,
  uid uuid not null references auth.users on delete cascade,
  staff boolean not null default false,
  sub jsonb not null,
  creado timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- la clave pública de los avisos (la crea sola la app de la odontóloga la primera vez)
create or replace function public.push_clave() returns text
language sql stable security definer set search_path = public as $$
  select v from ajustes_privados where k = 'vapid_publica';
$$;

create or replace function public.push_vapid(pub text, priv jsonb, web text, fn text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'solo el consultorio'; end if;
  if exists (select 1 from ajustes_privados where k = 'vapid_publica') then return; end if;
  insert into ajustes_privados(k, v) values ('vapid_publica', pub), ('vapid_privada', priv::text), ('push_web', web), ('push_fn', fn)
    on conflict (k) do nothing;
end $$;

create or replace function public.push_guardar(s jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(s->>'endpoint', '') !~ '^https://' then return; end if;
  insert into push_subs(endpoint, uid, staff, sub) values (s->>'endpoint', auth.uid(), public.is_staff(), s)
    on conflict (endpoint) do update set uid = excluded.uid, staff = excluded.staff, sub = excluded.sub, creado = now();
  -- como mucho 5 celulares por persona
  delete from push_subs where uid = auth.uid() and endpoint in (
    select endpoint from push_subs where uid = auth.uid() order by creado desc offset 5);
end $$;

create or replace function public.push_borrar(e text) returns void
language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = e and uid = auth.uid();
$$;

-- manda los avisos: lista de {dest: 'staff' o uid del paciente, t: título, b: texto}
create or replace function public.push_enviar(avisos jsonb, excluir uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare envios jsonb; fn text; auth text;
begin
  if avisos is null or jsonb_array_length(avisos) = 0 then return; end if;
  select jsonb_agg(jsonb_build_object('sub', s.sub, 't', a->>'t', 'b', a->>'b', 'tag', a->>'tag'))
    into envios
    from jsonb_array_elements(avisos) a
    join push_subs s on case when a->>'dest' = 'staff' then s.staff and s.uid is distinct from excluir
                             else s.uid::text = a->>'dest' end;
  select v into fn from ajustes_privados where k = 'push_fn';
  if envios is null or fn is null then return; end if;
  auth := coalesce(nullif(current_setting('request.headers', true), '')::jsonb->>'authorization', '');
  perform net.http_post(
    url := fn,
    body := jsonb_build_object('envios', envios, 'vapid', jsonb_build_object(
      'pub', (select v from ajustes_privados where k = 'vapid_publica'),
      'priv', (select v::jsonb from ajustes_privados where k = 'vapid_privada'),
      'sub', (select v from ajustes_privados where k = 'push_web'))),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', auth));
end $$;

-- botón "Mandar un aviso de prueba"
create or replace function public.push_probar() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from push_subs where uid = auth.uid();
  perform public.push_enviar(jsonb_build_array(jsonb_build_object('dest', auth.uid()::text,
    't', '🔔 Aviso de prueba', 'b', 'Así te van a llegar los avisos del consultorio.', 'tag', 'prueba')));
  return n;
end $$;

-- fecha linda: "martes 22/12"
create or replace function public.push_fecha(f text) returns text
language sql immutable as $$
  select (array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow from f::date)::int + 1]
         || ' ' || to_char(f::date, 'DD/MM');
$$;

create or replace function public.push_plata(x text) returns text
language sql immutable as $$
  select '$ ' || replace(to_char(round(coalesce(nullif(x, '')::numeric, 0)), 'FM999,999,999,999'), ',', '.');
$$;

-- elementos de una lista que son nuevos o cambiaron de estado
create or replace function public.push_cambios(o jsonb, n jsonb)
returns table(it jsonb, antes text)
language sql immutable as $$
  select e, (select x->>'estado' from jsonb_array_elements(case when jsonb_typeof(o) = 'array' then o else '[]' end) x where x->>'id' = e->>'id' limit 1)
  from jsonb_array_elements(case when jsonb_typeof(n) = 'array' then n else '[]' end) e
  where not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o) = 'array' then o else '[]' end) x
                    where x->>'id' = e->>'id' and x->>'estado' is not distinct from e->>'estado');
$$;

-- se fija qué cambió y a quién hay que avisarle
create or replace function public.push_docs() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p text := coalesce(new.path, old.path);
  n jsonb := case when tg_op <> 'DELETE' then new.data end;
  o jsonb := case when tg_op <> 'INSERT' then old.data end;
  quien uuid := auth.uid();
  od boolean := public.is_staff();
  pac text; nom text; cuando text; consul text; av jsonb := '[]'; r record; lm jsonb; lo jsonb;
begin
  if p !~ '^(turnos|pacientes)/[^/]+$' or quien is null then return null; end if;
  consul := coalesce((select data->>'nombre' from docs where path = 'clinica/config'), 'el consultorio');

  if p like 'turnos/%' then
    pac := coalesce(n->>'p', o->>'p');
    if pac is null then return null; end if;
    nom := coalesce((select nullif(data->>'nombre', '') from docs where path = 'pacientes/' || pac), 'Un paciente');
    cuando := public.push_fecha(coalesce(n->>'fecha', o->>'fecha')) || ' a las ' || coalesce(n->>'hora', o->>'hora') || ' hs';
    if tg_op = 'INSERT' and not od then
      av := av || jsonb_build_object('dest', 'staff', 't', '📅 Nuevo turno', 'tag', p,
        'b', nom || ' sacó turno el ' || cuando || coalesce(' · ' || nullif(n->>'motivo', ''), ''));
    elsif tg_op = 'INSERT' and od then
      av := av || jsonb_build_object('dest', pac, 't', '📅 Tenés un turno', 'tag', p,
        'b', 'Te dieron turno el ' || cuando || ' con ' || consul || '.');
    elsif tg_op = 'UPDATE' and n->>'estado' is distinct from o->>'estado' then
      if n->>'estado' = 'sena' and not od then
        av := av || jsonb_build_object('dest', 'staff', 't', '💸 Seña enviada', 'tag', p,
          'b', nom || ' subió el comprobante del turno del ' || cuando || '. Revisalo para confirmar.');
      elsif n->>'estado' = 'confirmado' and od then
        av := av || jsonb_build_object('dest', pac, 't', '✅ Turno confirmado', 'tag', p,
          'b', 'Tu turno del ' || cuando || ' está confirmado. ¡Te esperamos!');
      elsif n->>'estado' = 'reservado' and o->>'estado' = 'sena' and od then
        av := av || jsonb_build_object('dest', pac, 't', '⚠️ Revisá tu seña', 'tag', p,
          'b', 'No se pudo validar el comprobante del turno del ' || cuando || '. Subí otro desde la app.');
      end if;
    elsif tg_op = 'DELETE' and o->>'estado' in ('reservado', 'sena', 'confirmado') then
      if od then
        av := av || jsonb_build_object('dest', pac, 't', '❌ Turno cancelado', 'tag', p,
          'b', 'Se canceló tu turno del ' || cuando || '. Escribinos desde la app si querés otro.');
      else
        av := av || jsonb_build_object('dest', 'staff', 't', '❌ Turno cancelado', 'tag', p,
          'b', nom || ' canceló su turno del ' || cuando || '.');
      end if;
    end if;

  else -- pacientes/<uid>
    if tg_op = 'DELETE' then return null; end if;
    pac := split_part(p, '/', 2);
    nom := coalesce(nullif(n->>'nombre', ''), 'Un paciente');
    if tg_op = 'INSERT' and not od then
      av := av || jsonb_build_object('dest', 'staff', 't', '👤 Paciente nuevo', 'tag', p, 'b', nom || ' se anotó en la app.');
    end if;
    -- mensajes (sin contar las respuestas automáticas)
    select m into lm from jsonb_array_elements(case when jsonb_typeof(n->'msgs') = 'array' then n->'msgs' else '[]' end) with ordinality x(m, i)
      where m->>'de' <> 'auto' order by i desc limit 1;
    select m into lo from jsonb_array_elements(case when jsonb_typeof(o->'msgs') = 'array' then o->'msgs' else '[]' end) with ordinality x(m, i)
      where m->>'de' <> 'auto' order by i desc limit 1;
    if lm is not null and lm->>'id' is distinct from lo->>'id' then
      if lm->>'de' = 'pac' and not od then
        av := av || jsonb_build_object('dest', 'staff', 't', '💬 Consulta de ' || nom, 'tag', p || '/msg', 'b', left(lm->>'txt', 160));
      elsif lm->>'de' = 'od' and od then
        av := av || jsonb_build_object('dest', pac, 't', '💬 Mensaje de ' || consul, 'tag', p || '/msg', 'b', left(lm->>'txt', 160));
      end if;
    end if;
    -- pedidos de turno
    for r in select * from public.push_cambios(o->'sol', n->'sol') loop
      if r.antes is null and r.it->>'estado' = 'pendiente' and not od then
        av := av || jsonb_build_object('dest', 'staff', 't', '🗓️ Pedido de turno', 'tag', p || '/sol',
          'b', nom || ' pidió un turno' || coalesce(' para el ' || public.push_fecha(nullif(r.it->>'fecha', '')), '') || '. Respondele desde la app.');
      elsif r.antes = 'pendiente' and r.it->>'estado' in ('aceptada', 'rechazada') and od then
        av := av || jsonb_build_object('dest', pac, 't', '🗓️ Respuesta a tu pedido de turno', 'tag', p || '/sol',
          'b', case when r.it->>'estado' = 'aceptada' then '¡Ya tenés turno! Entrá a la app para ver el día y la hora.' else 'Entrá a la app para ver la respuesta.' end);
      end if;
    end loop;
    -- pagos informados
    for r in select * from public.push_cambios(o->'avisos', n->'avisos') loop
      if r.antes is null and r.it->>'estado' = 'enviado' and not od then
        av := av || jsonb_build_object('dest', 'staff', 't', '💵 Pago informado', 'tag', p || '/pago',
          'b', nom || ' informó un pago de ' || public.push_plata(r.it->>'monto') || '.');
      elsif r.antes = 'enviado' and r.it->>'estado' = 'aceptado' and od then
        av := av || jsonb_build_object('dest', pac, 't', '✅ Pago recibido', 'tag', p || '/pago',
          'b', 'Tu pago de ' || public.push_plata(r.it->>'monto') || ' quedó registrado. ¡Gracias!');
      end if;
    end loop;
    -- estudios y fotos
    for r in select * from public.push_cambios(o->'estudios', n->'estudios') loop
      if r.it->>'estado' = 'pedido' and od then
        av := av || jsonb_build_object('dest', pac, 't', '📎 Te pidieron un estudio', 'tag', p || '/est',
          'b', coalesce(nullif(r.it->>'tipo', ''), 'Un estudio') || ': subilo desde la app con una foto.');
      elsif r.it->>'estado' = 'subido' and not od then
        av := av || jsonb_build_object('dest', 'staff', 't', '📎 Estudio subido', 'tag', p || '/est',
          'b', nom || ' subió ' || coalesce(nullif(r.it->>'tipo', ''), 'un estudio') || '.');
      end if;
    end loop;
  end if;

  if jsonb_array_length(av) > 0 then perform public.push_enviar(av, quien); end if;
  return null;
exception when others then
  return null; -- un aviso que falla nunca frena la app
end $$;

drop trigger if exists consultorio_push on public.docs;
create trigger consultorio_push after insert or update or delete on public.docs
  for each row execute function public.push_docs();

-- recordatorio del turno, el día anterior a las 10 de la mañana (hora argentina)
create or replace function public.push_recordatorios() returns void
language plpgsql security definer set search_path = public as $$
declare c jsonb; man date := (now() at time zone 'America/Argentina/Buenos_Aires')::date + 1; av jsonb := '[]'; t record; txt text; cant int := 0;
begin
  select data into c from docs where path = 'clinica/config';
  for t in select data d from docs where parent = 'turnos' and data->>'fecha' = man::text and data->>'p' is not null
           and data->>'estado' in ('reservado', 'sena', 'confirmado') order by data->>'hora' loop
    txt := coalesce(nullif(trim(c->>'avisoTxt'), ''), 'Tenés un turno asignado el {dia} a las {hora} con {nombre}. La dirección es {dir}.');
    if coalesce(c->>'dir', '') = '' then txt := regexp_replace(txt, '\s*La dirección es \{dir\}\.?', ''); end if;
    txt := replace(replace(replace(replace(replace(replace(txt,
      '{dia}', public.push_fecha(man::text)), '{hora}', t.d->>'hora'), '{dir}', coalesce(c->>'dir', '')),
      '{nombre}', coalesce(c->>'nombre', '')), '{tel}', coalesce(c->>'tel', '')), '{motivo}', coalesce(t.d->>'motivo', ''));
    av := av || jsonb_build_object('dest', t.d->>'p', 't', '⏰ Mañana tenés turno', 'b', txt, 'tag', 'rec/' || man);
    cant := cant + 1;
  end loop;
  if cant > 0 then
    av := av || jsonb_build_object('dest', 'staff', 't', '📋 Mañana tenés ' || cant || ' turno' || case when cant > 1 then 's' else '' end,
      'b', 'Los pacientes ya recibieron el recordatorio.', 'tag', 'rec/' || man);
  end if;
  perform public.push_enviar(av);
end $$;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('consultorio-recordatorios') where exists (select 1 from cron.job where jobname = 'consultorio-recordatorios');
  perform cron.schedule('consultorio-recordatorios', '0 13 * * *', 'select public.push_recordatorios()');
exception when others then
  raise notice 'No se pudo programar el recordatorio diario: %', sqlerrm;
end $$;

grant execute on function public.push_clave(), public.push_vapid(text, jsonb, text, text), public.push_guardar(jsonb),
  public.push_borrar(text), public.push_probar() to authenticated;
revoke execute on function public.push_enviar(jsonb, uuid), public.push_recordatorios() from public, anon, authenticated;

-- Listo.
