# App de consultorio · Od. Natalia Sanesi

Prototipo para probar el circuito con la odontóloga y pacientes: turnos con seña y comprobante, confirmación de asistencia, tratamientos con fotos, radiografías y odontograma, pagos en cuotas, planilla interna, avisos sonoros, roles y auditoría.

La versión de prueba vive en `index.html` y se abre como artefacto de Claude (los datos se comparten entre quienes tienen acceso). La versión definitiva se construye según las *Especificaciones Técnicas y Reglamento Cloud*.

## Qué del documento ya está en el prototipo

| Punto del documento | En el prototipo |
|---|---|
| 3. Roles (RBAC): odontólogos, asistentes, administradores, pacientes | Sí, en la pantalla. La titular asigna el rol desde la ficha de cada persona. Asistente: agenda, señas y pagos, sin datos clínicos. Administración: agenda, pagos, planilla, ajustes y auditoría. Odontóloga: todo lo clínico. |
| 3. Auditoría de accesos, cambios y exportaciones | Sí: se registra quién abrió una historia clínica o ficha médica, quién cargó o editó tratamientos, cambió turnos, registró o aceptó pagos, cambió permisos o exportó datos. Se ve en Ajustes → Auditoría (últimos 30 días). |
| 2.2 Imágenes médicas (radiografías, fotos) | Sí, como imágenes (JPG/PNG). Fotos y radiografías por separado en cada tratamiento. DICOM no. |
| Odontograma | Sí: piezas marcadas por tratamiento y odontograma acumulado por paciente. |
| 4. Notificaciones de turnos | Avisos sonoros dentro de la app, archivo de calendario con alarmas, Google Calendar y botón "Recordar por WhatsApp" con el mensaje armado. |
| 4. Pagos | Link de pago configurable (Mercado Pago) en la seña y en las cuotas; comprobantes con foto y aprobación de la odontóloga. |
| 5.2 Respaldos | Copia completa descargable (JSON) desde Ajustes, y exportación de la historia de cada paciente. |

## Qué queda para la versión en la nube (no se puede hacer en el prototipo)

- **Infraestructura**: microservicios en Docker sobre Kubernetes (GKE o EKS), autoescalado por CPU > 70 % y memoria, región compatible con la normativa de datos de salud.
- **Base de datos**: PostgreSQL gestionado (Cloud SQL o RDS) con réplica multi-zona, RPO = 0.
- **Archivos**: almacenamiento de objetos cifrado (GCS o S3) con URLs firmadas de corta duración y ciclo de vida.
- **Cifrado**: AES-256 en reposo y TLS 1.3 en tránsito.
- **Cumplimiento**: Ley 25.326 de Protección de Datos Personales (y HIPAA si corresponde), Ley 26.529 de Derechos del Paciente e historia clínica.
- **Seguridad real por rol**: en el prototipo los roles se aplican en la pantalla; en la versión definitiva cada permiso se valida en el servidor.
- **MFA** obligatoria para el personal; ingreso de pacientes con WhatsApp o correo.
- **Auditoría inmutable** (logs append-only fuera del alcance de los usuarios). En el prototipo un Editor técnico podría alterarla.
- **APIs REST + FHIR** para interoperabilidad.
- **Pasarela de pago PCI-DSS** integrada (cobro dentro de la app, con conciliación automática).
- **SMS y correo** automáticos para recordatorios y confirmaciones, y notificaciones push en la app instalada.
- **CI/CD** con despliegues Blue-Green o Rolling Update; mantenimiento domingos de 02:00 a 05:00.
- **Backups** diarios incrementales y semanales completos, retención 30 días (diarios) y 1 año (mensuales), simulacro de recuperación trimestral.
- **Monitoreo 24/7** (Prometheus, Grafana o APM) y sistema de guardias ante incidentes.

## Versión del consultorio (sin Claude)

La carpeta `consultorio/` es la versión para usar con pacientes reales: GitHub Pages + Supabase (gratis), ingreso con DNI y contraseña, fotos privadas, instalable en el celular. Se genera desde esta app con `python3 odontologia/build_web.py`. Pasos para ponerla en marcha: `consultorio/GUIA.md`.
