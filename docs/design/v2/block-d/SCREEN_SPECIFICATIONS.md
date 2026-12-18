# Especificaciones de pantallas D

| ID de diseño propuesto | Pantalla | Contenido/acción | Dependencia productiva |
|---|---|---|---|
| D01 | Mi perfil | Identidad propia, universidad/carrera, estado y accesos | GP-ID-004/005/006/007 |
| D02 | Editar perfil | Nombres, apellidos, carrera, bio; correo Google solo lectura; foto referenciada; fecha/universidad bloqueadas en esta demo | GP-ID-004, política de edición/foto pendiente |
| D03 | Verificaciones | Sin iniciar, pendiente, aprobada, rechazada, vencida; motivos, solicitudes separadas | GP-ID-005/006 |
| D04 | Renovación | Vigencia universitaria, aviso 30/7 días, renovación pendiente sin sustituir aprobación vigente | GP-ID-007; política de ventana pendiente |
| D05 | Mis planes | Activos, creados, historial; título/categoría/cupos/rol | M3/M4 |
| D06 | Gestión de Plan | Resumen propio, estado, acción finalizar propuesta solo creador tras inicio | M3/M4; contrato de ciclo de vida pendiente |
| D07 | Ajustes | Notificaciones, privacidad, bloqueos, reportes, cuenta | M5/M6/GP-ID-007 |
| D08 | Notificaciones | Preferencias opcionales de solicitudes/chat/cambios; avisos de verificación separados | M5/GP-ID-007; FCM y permisos nativos |
| D09 | Privacidad | Explicación de visibilidad y ubicación; no permitir desactivar protecciones | M6 |
| D10 | Bloqueos | Listado, confirmación de bloqueo/desbloqueo simulado | M6; política de efectos y moderación |
| D11 | Reportes | Tipo, recurso y motivo de catálogo simulado | M6; motivos, autorización y procedimiento pendientes |
| D12 | Sesión y eliminación | Confirmar logout; solicitar eliminación; estado sin sesión | GP-ID-003/007; derechos y retención pendientes |

## Reglas funcionales ratificadas
- Autenticación Google personal o institucional separada de verificación universitaria y edad. >=18 años cumplidos, revisión de edad autorizada. Foto, nombres y apellidos, correo Google, fecha nacimiento, universidad, carrera requeridos; biografía opcional, semestre omitido por rango pendiente. No DNI ni carga documental. Correo y nacimiento privados.
- Perfil completo y ambas verificaciones válidas necesarios para funciones sociales. Universidad cada seis meses, avisos 30/7 días; edad no renovación periódica salvo inconsistencia. Rechazo con motivo y reintento. En renovación se conserva aprobación vigente hasta vencer. Cliente nunca se autoaprueba. Ventana de 30 días y cálculo exacto de vigencia siguen sujetos a contrato/ratificación. No inferir permiso de mapa reducido para vencidos/rechazados/menores/incompletos.
- Creador no ocupa cupos buscados. Plan privado no aparece en mapa general; código no equivale a membresía. Ubicación privada exacta solo tras aceptación y autorización expresa del creador. Chat exclusivo de Plan. Bloqueo/reporte desde diseño; no exposición pública de datos de reportes.

## Decisiones de interacción nuevas (propuestas, no aprobaciones)
1. Finalización manual por creador a partir de inicio de actividad; confirmar, mover a historial, impedir doble finalización. No certifica asistencia ni otorga puntuación. Pendiente: cancelación, expiración automática, participantes, historial, permisos y retención del chat tras finalizar. Demo no permite enviar mensajes en Plan finalizado y no contiene chat aquí.
2. Editar fecha de nacimiento, universidad y foto en cuenta existente se mantiene bloqueado en la demo hasta definir reevaluación y referencia autorizada. Nombre/carrera/bio editables en demo; revisar si cambios de identidad requieren revisión. No modificar loginEmail por PATCH. No introducir catálogo de universidades reales.
3. Listas de bloqueados y reportes son ficticias, no control de acceso. Bloqueo no restaura membresías al desbloquear. Resolver conflicto con planes compartidos, chats, visibilidad, duplicación, abuso y moderación antes de implementar. Motivos de reporte de ejemplo, no catálogo oficial. La demo no admite evidencia ni comentarios sensibles ni produce sanciones.
4. Preferencias de avisos opcionales se muestran como switches. Avisos previstos de renovación separados; no prometer entrega ni forzar notificaciones al dispositivo. Consentimientos/permisos y configuración efectiva son servidor/OS.
5. Solicitud de eliminación con confirmación y cierre de sesión simulado; nunca declarar cuenta borrada. Contrato candidato D05 202, revocar sesiones; pendiente cancelación, responsable, plazos, retención, respaldos y canal de derechos. No activar en real antes de aprobar procedimiento.
6. Cuenta sin elegibilidad: en demo se impide gestionar planes activos; efectos sobre planes propios, membresías vigentes, lectura de historial, chat y WS pendientes. No usar esta demo como política de producción.

## Contratos
Referencia D05 §6 GET /v1/me y PATCH /v1/me/profile; §7/8 verificación universidad/edad; §10 solicitud de eliminación (propuesta). GP-ID-003 logout POST /v1/auth/logout y sesiones existentes. No inventar endpoints de planes/moderación/notificaciones. Implementación posterior debe obtener estado, permisos y vigencia del backend; no confiar en estados UI ni en hora local.
