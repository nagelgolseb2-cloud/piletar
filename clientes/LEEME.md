# Cómo sumar un odontólogo nuevo

Cada odontólogo tiene **su propia copia de la app** y **su propio Supabase**. Los datos de cada consultorio quedan separados y a nombre de su dueño.

## 1. Lo que hace el odontólogo (o vos con él), unos 20 minutos

1. Crear **su** cuenta gratis en supabase.com, con **su** mail, y un proyecto en la región **São Paulo**.
2. **SQL Editor** → **New query** → pegar `consultorio/supabase.sql` → **Run**.
3. Otra **New query** → pegar `consultorio/titular.sql` con **su** mail → **Run**.
4. **Authentication** → **Sign In / Providers** → **Email**: dejar *Enable Email provider* prendido y *Confirm email* apagado, y tocar **Save**.
5. **Project Settings** → **API Keys**: pasarte la **Project URL** y la clave **publishable** (nunca la *secret*).

Si el navegador traduce Supabase y aparece un error, hay que desactivar el traductor.

## 2. Lo que hacés vos (o me lo pedís a mí)

1. Copiar `clientes/ejemplo.json` con otro nombre, por ejemplo `clientes/perez.json`, y completarlo:
   - `carpeta`: nombre corto sin espacios. Va a ser su dirección: `.../piletar/od-perez/`
   - `nombre`: cómo lo ven los pacientes, por ejemplo `Od. Juan Pérez`
   - `titular`: su nombre y apellido
   - `genero`: `"f"` (la odontóloga) o `"m"` (el odontólogo)
   - `color`: color principal de la app (opcional)
   - `supabase_url` y `supabase_key`: los dos datos de su Supabase
2. Correr `python3 odontologia/build_web.py clientes/perez.json`.
3. Guardar los cambios y subirlos a la rama main. La app queda en `https://nagelgolseb2-cloud.github.io/piletar/od-perez/`.
4. El odontólogo entra con **Soy del consultorio**, su mail y **Es mi primera vez**. Después completa sus Ajustes (dirección, consulta, seña, alias y motivos).

## Cuando hay cambios nuevos en la app

`python3 odontologia/build_web.py --todos` actualiza a **todos** los consultorios de una vez.
