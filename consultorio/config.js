/* Datos de conexión con Supabase. Los dos están en Supabase → Project Settings → API.
   La clave pública (publishable / anon public) está pensada para ir dentro de la página: no es secreta. */
window.CONSULTORIO = {
  SUPABASE_URL: 'https://argmuzrgfddfxwojpzhc.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_uOG2BZynIXFUoiVJ66tFIQ_peWHTJkm',
  NOMBRE: 'Od. Natalia Sanesi',
  // los pacientes entran con su DNI; internamente se guarda como p<DNI>@ este dominio (no se mandan mails)
  DOMINIO_PACIENTES: 'pacientes.consultorio.app'
};
