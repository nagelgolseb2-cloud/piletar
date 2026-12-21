/* Datos de conexión con Supabase. Los dos están en Supabase → Project Settings → API.
   La clave "anon public" está pensada para ir dentro de la página: no es secreta. */
window.CONSULTORIO = {
  SUPABASE_URL: 'https://TU-PROYECTO.supabase.co',
  SUPABASE_ANON_KEY: 'PEGAR-ACA-LA-CLAVE-ANON-PUBLIC',
  NOMBRE: 'Od. Natalia Sanesi',
  // los pacientes entran con su DNI; internamente se guarda como p<DNI>@ este dominio (no se mandan mails)
  DOMINIO_PACIENTES: 'pacientes.consultorio.app'
};
