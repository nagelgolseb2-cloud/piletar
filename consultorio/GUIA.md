# Guía para poner en marcha la app del consultorio

La app funciona sin Claude. La página está en **GitHub Pages** y los datos y las fotos en **Supabase**, con el plan gratis.
Los pacientes entran con un enlace o un código QR, usando su **DNI y una contraseña** que eligen la primera vez.
No necesitan cuenta de nada.

Se hace **una sola vez** y lleva unos 20 minutos.

---

## 1. Crear el proyecto en Supabase

1. Entrá a **https://supabase.com** y tocá **Start your project**. Conviene registrarse con un mail del consultorio.
2. Tocá **New project**:
   - **Name:** `consultorio`
   - **Database password:** inventá una y guardala.
   - **Region:** *South America (São Paulo)*, la más cercana a Argentina.
   - Tocá **Create new project** y esperá 1 o 2 minutos.

## 2. Cargar la base de datos

**2a.** En Supabase, menú de la izquierda, **SQL Editor** → **New query**. Pegá **todo** el contenido de `supabase.sql` (no hay que cambiarle nada) y tocá **Run**. Tiene que decir *Success*.

**2b.** Otra **New query**. Pegá el contenido de `titular.sql`, cambiá **solo el mail** entre comillas por el mail con el que va a entrar Natalia, y tocá **Run**.

Esto crea las tablas, las reglas de acceso (cada paciente ve solo lo suyo y Natalia ve todo) y el espacio privado para las fotos.

## 3. Que no pida confirmar el mail

Los pacientes entran con su DNI, así que la app no manda mails.

1. **Authentication** → **Sign In / Providers** → **Email**.
2. Apagá **Confirm email** y tocá **Save**.

## 4. Copiar los dos datos de conexión

1. **Project Settings** (el engranaje) → **API** (o **Data API**).
2. Copiá:
   - **Project URL**, que es algo como `https://abcdxyz.supabase.co`
   - La clave **anon public**, un texto largo que empieza con `eyJ...`.
     Esta clave está pensada para ir dentro de la página, así que **no es secreta**.
     ⚠️ **Nunca** uses la clave `service_role`.
3. Pegalos en el archivo **`config.js`** de esta carpeta:
   ```js
   SUPABASE_URL: 'https://abcdxyz.supabase.co',
   SUPABASE_ANON_KEY: 'eyJ...',
   ```
   También me los podés pasar a mí y los pongo yo.

## 5. Publicar la página en GitHub Pages

1. Primero, estos cambios tienen que estar en la rama **main** del repositorio `piletar`. Si están en otra rama, pedime que arme el pedido para unirlos o unilos desde GitHub.
2. En GitHub, entrá al repositorio → **Settings** → **Pages**.
3. En **Source** elegí **Deploy from a branch**, rama **main**, carpeta **/ (root)**, y tocá **Save**.
4. En 1 o 2 minutos la app queda en:
   **`https://nagelgolseb2-cloud.github.io/piletar/consultorio/`**

## 6. Primer ingreso de Natalia

1. Natalia abre el enlace y toca **Soy del consultorio**.
2. Pone **el mismo mail que cargaste en el paso 2** y una contraseña, y toca **Es mi primera vez: crear mi cuenta**.
3. Entra como titular y ve todo: Turnos, Pacientes, Consultas, Cobros y el engranaje de Ajustes.
4. En **Ajustes** completa la dirección, el valor de la consulta, la seña, el alias y los motivos.
   Abajo de todo, en **Invitar pacientes**, está el **QR para imprimir** y el botón para mandar el enlace por WhatsApp.

## 7. Cómo entra un paciente

1. Natalia le da el QR o le manda el enlace por WhatsApp.
2. El paciente toca **Es mi primera vez**, pone su DNI y elige una contraseña.
3. Completa su ficha y acepta el consentimiento de datos.
4. Ya puede sacar turnos, subir comprobantes y estudios, ver sus tratamientos y su saldo, y hacer consultas.
5. Para tenerla como una app más en el celular:
   - **Android (Chrome):** tocar ⋮ → **Instalar app** o **Agregar a la pantalla principal**.
   - **iPhone (Safari):** tocar **Compartir** → **Agregar a inicio**.

## 8. Avisos en el celular aunque la app esté cerrada

Así a Natalia le suena el celular cuando un paciente saca turno, sube la seña, escribe una consulta, informa un pago o pide un turno.
Y al paciente le llega la confirmación, las respuestas y un **recordatorio el día anterior a las 10 de la mañana**.

**A. Crear la función que manda los avisos** (una sola vez)
1. Supabase → menú → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nombre: `avisar` (así, en minúscula).
3. Borrá el ejemplo que aparece y pegá todo el contenido del archivo `avisar.ts`.
4. Tocá **Deploy function**.
5. Entrá a la función → **Details** (o Settings) → apagá **Verify JWT** / **Enforce JWT verification** → **Save**.

**B. Cargar la parte de la base de datos**
1. **SQL Editor** → **New query** → pegá todo `push.sql` → **Run**. Tiene que decir **Success**.

**C. Activar en el celular**
1. Natalia abre la app (mejor instalada en la pantalla de inicio) y toca **Activar avisos** → **Permitir**.
2. En Ajustes ⚙️ → **Avisos en este celular** → **Mandar un aviso de prueba**. Tiene que llegar la notificación.
3. A los pacientes les aparece el mismo cartel la primera vez que entran.
   En iPhone, el paciente tiene que agregar la app a la pantalla de inicio y abrirla desde ese ícono.

## Para tener en cuenta

- **Fotos e imágenes:** quedan en un espacio privado. Cada paciente ve solo las suyas y Natalia ve todas. Cada enlace a una imagen vence a las 6 horas, así que si alguien lo reenvía, deja de funcionar.
- **Espacio gratis:** 500 MB de datos y 1 GB de fotos. Como la app achica cada foto a unos 300–500 KB, alcanza para unas 2.000 o más.
- **Si el proyecto queda sin uso:** el plan gratis pausa el proyecto después de 7 días seguidos sin ningún uso. Se reactiva desde supabase.com con un botón. Mientras la usen, no pasa.
- **Avisos con sonido:** suenan cuando la app está abierta o recién usada. Para que el paciente tenga el aviso aunque no abra la app, conviene que agregue el turno a su calendario, con el botón que está en el turno.
- **Copia de seguridad:** una vez por semana, desde **Ajustes → Copia de seguridad**.
- **Datos de salud:** la ficha pide al paciente que acepte el consentimiento (leyes 25.326 y 26.529). Esta app sirve para turnos, pagos y seguimiento. No reemplaza la historia clínica obligatoria.

### Un paciente se olvidó la contraseña
En Supabase → **SQL Editor** corré esto, cambiando el DNI y la contraseña nueva:
```sql
update auth.users set encrypted_password = crypt('nueva123', gen_salt('bf'))
where email = 'p30111222@pacientes.consultorio.app';
```
Después el paciente entra con esa contraseña.

### Sumar a otra persona del equipo (asistente, otra odontóloga)
La persona crea su cuenta desde **Soy del consultorio** con su mail y completa la ficha.
Natalia la busca en **Pacientes**, entra a su ficha y en **Rol en el consultorio** elige el rol.

---

### Para quien mantenga la app
- Todas las funciones se programan en `odontologia/index.html` (la versión de prueba).
- Después se corre `python3 odontologia/build_web.py`, que genera `consultorio/index.html` para esta versión.
- `supa.js` conecta la app con Supabase y `supabase.sql` tiene las tablas y las reglas de acceso.
