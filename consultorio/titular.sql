-- Paso 2b: indicar con qué mail entra Natalia (la odontóloga titular).
-- Cambiá SOLO el mail entre comillas y tocá Run. Corre después de supabase.sql.
insert into public.ajustes_privados(k,v) values ('email_titular', lower('PONER-ACA-EL-MAIL-DE-NATALIA@gmail.com'))
  on conflict (k) do update set v = excluded.v;
-- si Natalia ya había creado su cuenta, la marca como titular ahora
insert into public.staff(uid, rol)
  select id, 'titular' from auth.users where lower(email) = (select v from public.ajustes_privados where k = 'email_titular')
  on conflict (uid) do update set rol = 'titular';
