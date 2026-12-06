# GoPlan — Especificación de requisitos de software (SRS)

**Código:** GP-SRS-001 · **Versión:** 0.1 · **Fecha:** 2026-12-06  
**Estado:** borrador para revisión e integración documental; decisiones de identidad ratificadas por el usuario.  
**Historia:** GP-REQ-001 · **Ámbito detallado:** M1 — Identidad y verificación.

## 1. Propósito y fuentes

Establecer una línea base verificable del MVP y especificar los requisitos de identidad que preceden a su diseño técnico e implementación. No acredita funcionalidades implementadas.

Fuentes de producto: instrucciones maestras de GoPlan, decisiones explícitas del usuario en la conversación de Dirección y Arquitectura, REF-01 a REF-10 y REQ-Q01 a REQ-Q05 del repositorio. Se revisó la matriz `docs/requirements/DECISION_MATRIX.md` en el commit `7acf9525e5539ffb44c5e98973682f0b19aee7cf`, correspondiente al PR #10. El SRS anterior no se localizó en las búsquedas documentadas; esta versión es una nueva línea base propuesta, no una reproducción ni una sustitución silenciosa de un SRS aprobado. Si se recupera el original, deberán reconciliarse los IDs y las diferencias.

Convenciones: **A** = decisión de producto aprobada por el usuario; **D** = requisito derivado de esas decisiones o de la arquitectura vigente, sujeto a revisión de la especificación; **P** = propuesta o cuestión pendiente de aprobación. Los nuevos identificadores RF-ID y RNF-ID son propuestos para trazabilidad; no renumeran las referencias existentes.

## 2. Visión y alcance del MVP

GoPlan ayuda a estudiantes universitarios verificados de Cusco a completar grupos para actividades presenciales. Mensaje: «Encuentra a los que faltan. Haz el plan».

| Área | Regla de referencia | Hito |
|---|---|---|
| Identidad | Comunidad universitaria de personas de 18 años cumplidos o más; acceso previo limitado según GP-DEC-014. | M1 |
| Descubrimiento | Mapa de Planes autorizados, con filtros y privacidad según rol. | M2 |
| Plan | Actividad, categoría, fecha/hora, ubicación, cupos por cubrir, requisitos opcionales y estado. | M3 |
| Participación | Solicitud, decisión del creador y membresía como registros separados. El creador no consume cupos buscados. | M4 |
| Comunicación | Chat grupal exclusivamente del Plan para miembros autorizados. | M5 |
| Privacidad | Planes privados fuera del mapa general; código permite vista autorizada y solicitud, nunca admisión automática. Ubicación privada exacta solo a miembros aceptados con autorización expresa. | M6, dependencia temprana de M2–M5 |
| Moderación | Bloqueo, reportes, permisos, seguridad y revisión autorizada. | M6 |
| Validación | Dos usuarios verificados: crear Plan, solicitar, aceptar, coordinar y realizar actividad. | M7 |

Excluidos: mensajes directos abiertos, seguidores, stories, reels, gamificación, pagos y publicidad. La especificación detallada de M2–M7 sigue pendiente; este documento no cierra GP-REQ-001 completo.

## 3. Decisiones de identidad ratificadas

| ID | Decisión aprobada |
|---|---|
| GP-DEC-010 | Verificación universitaria híbrida: correo institucional como método principal y revisión manual como alternativa. |
| GP-DEC-011 | Nombres y apellidos, correo electrónico, fotografía, universidad, carrera y fecha de nacimiento obligatorios; semestre y biografía opcionales. |
| GP-DEC-012 | Mayoría de edad comprobada manualmente por administrador autorizado; mínimo 18 años cumplidos. |
| GP-DEC-013 | Autenticación exclusiva mediante Google Sign-In en el MVP; admite cuenta institucional o personal, con verificación universitaria separada. Sin contraseña propia de GoPlan. |
| GP-DEC-014 | Estados de cuenta separados de verificaciones. Exploración limitada para usuarios pendientes; sin acceso social pleno hasta verificar universidad y edad. |
| GP-DEC-015 | Renovación de verificación universitaria cada seis meses; no renovación periódica de edad salvo inconsistencias justificadas. |

Reglas complementarias aprobadas: mapa previo sin identidades de participantes ni coordenadas exactas; avisos 30 y 7 días antes del vencimiento; cuenta conservada al vencer la verificación, con permisos sociales restringidos; rechazo con motivo y nueva presentación; revisión por personal autorizado y acciones auditables; eliminación de evidencias personales tras revisión salvo necesidad justificada y documentada. La modalidad exacta de revisión manual y sus plazos de conservación se deben concretar antes de recopilar documentos.

## 4. Actores y datos

- Visitante: no autenticado; acceso al inicio de sesión y superficies de información/soporte que se definan.
- Usuario autenticado: completa perfil, verifica elegibilidad, consulta su estado y, cuando corresponda, explora el mapa limitado.
- Usuario verificado: usuario con perfil completo y ambas verificaciones válidas, sin suspensión; puede realizar acciones sociales autorizadas por cada Plan.
- Administrador/revisor: rol otorgado en servidor, autorizado únicamente para las operaciones asignadas; no se obtiene por dominio de Google.

| Campo | Obligatorio | Fuente | Visibilidad prevista |
|---|---|---|---|
| Nombres y apellidos | Sí | Google o completar faltantes | Nombre reconocible limitado; presentación exacta por definir |
| Correo de acceso | Sí | Google | Privado |
| Fotografía de perfil | Sí | Google o usuario | Usuarios autorizados; no mapa previo |
| Universidad | Sí | Dominio autorizado o selección validada | Perfil autorizado |
| Carrera profesional | Sí | Usuario | Perfil autorizado |
| Fecha de nacimiento | Sí | Usuario y revisión manual | Privada |
| Semestre | No | Usuario | Opcional en perfil autorizado |
| Biografía | No | Usuario | Opcional en perfil autorizado |

No solicitar como campos permanentes DNI, celular, domicilio ni contraseña propia. La cuenta Google no acredita por sí sola la identidad civil, la edad, la carrera ni la matrícula vigente. El correo de verificación universitaria puede ser diferente del correo de acceso; su vínculo debe probarse y conservarse privadamente según la política aprobada. Los datos privados nunca forman parte de la respuesta pública del perfil.

## 5. Requisitos funcionales y aceptación

Todos de prioridad alta salvo los campos opcionales. Los casos de aceptación son especificaciones de pruebas pendientes, no resultados ejecutados.

| ID | Requisito | Criterio observable | Fuente/estado |
|---|---|---|---|
| RF-ID-001 | Autenticar exclusivamente mediante Google. | Token auténtico para GoPlan permite iniciar sesión; token inválido, expirado o de otro cliente se rechaza. | GP-DEC-013, A/D |
| RF-ID-002 | Mantener identidad estable y evitar duplicados por la misma identidad Google. | Dos accesos con el mismo `sub` recuperan la misma cuenta; no se fusionan cuentas automáticamente por correo. | GP-DEC-013, D |
| RF-ID-003 | Autocompletar datos básicos disponibles de Google y completar los faltantes. | Perfil nuevo con foto o nombre ausente permite completar campos; no inventa información. | GP-DEC-011, A |
| RF-ID-004 | Exigir los seis campos de perfil y permitir los dos opcionales. | Perfil con campo obligatorio ausente queda incompleto; omitir semestre y biografía no lo bloquea. | GP-DEC-011, A |
| RF-ID-005 | Seleccionar universidad elegible. | Universidad fuera del catálogo aprobado no concede verificación automática; no se confía en una selección del cliente. | REF-01, D |
| RF-ID-006 | Verificar universidad por correo institucional autorizado. | Se prueba control del correo y pertenencia a dominio autorizado; un Gmail personal por sí solo no verifica condición universitaria. | GP-DEC-010, A/D |
| RF-ID-007 | Permitir alternativa manual de verificación universitaria. | Solicitud pendiente revisable solo por personal autorizado; decisión y motivo quedan registrados. | GP-DEC-010, A |
| RF-ID-008 | Solicitar comprobación manual de edad. | Declarar fecha de nacimiento o iniciar sesión con Google no marca edad como verificada. | GP-DEC-012, A |
| RF-ID-009 | Aplicar umbral de 18 años cumplidos en servidor. | Día anterior a cumplir 18 no habilita acceso social; día exacto permite aprobación si evidencia válida. | GP-DEC-012, A |
| RF-ID-010 | Mantener verificaciones universitaria y de edad independientes. | Aprobar una de ellas no activa las funciones sociales si falta la otra. | GP-DEC-010/012/014, A |
| RF-ID-011 | Mostrar el estado y resultado de cada verificación al titular. | Pendiente, aprobada, rechazada o vencida (si aplica) se presentan sin revelar evidencia ajena. | GP-DEC-014/015, D |
| RF-ID-012 | Permitir corregir y volver a presentar verificaciones rechazadas. | Rechazo con motivo adecuado; nueva solicitud conserva trazabilidad sin sobrescribir indebidamente auditoría. | Regla complementaria, A |
| RF-ID-013 | Permitir mapa limitado a cuentas pendientes según elegibilidad. | No aparecen identidades de participantes ni coordenadas exactas; un intento de acción social es denegado por API. | GP-DEC-014, A |
| RF-ID-014 | Autorizar funciones sociales solo cuando se cumplen todos los requisitos de elegibilidad. | Cuenta incompleta, no verificada, vencida, suspendida o eliminada no crea, solicita ni usa chat; cuenta elegible sigue sujeta a permisos del Plan. | GP-DEC-014/015, A/D |
| RF-ID-015 | Renovar la comprobación universitaria cada seis meses. | Al vencer, el servidor restringe nuevas operaciones sociales sin borrar la cuenta. Renovación aprobada restaura elegibilidad si las otras condiciones siguen válidas. | GP-DEC-015, A |
| RF-ID-016 | Avisar 30 y 7 días antes del vencimiento. | Cada aviso se emite según la fecha vigente; no se duplica por reintentos. Canal y programación técnica por definir. | Regla complementaria, A/D |
| RF-ID-017 | Restringir revisiones y suspensión a roles autorizados. | Usuario común no puede aprobarse, modificar estados de verificación ni otorgarse roles; revisión ajena no autorizada se rechaza. | REF-09, GP-DEC-014, A/D |
| RF-ID-018 | Registrar decisiones de revisión. | Se registra actor, instante, tipo, resultado y motivo de forma proporcional, sin copiar documentos en logs. | Regla complementaria, A/D |
| RF-ID-019 | Gestionar sesión propia de GoPlan y cierre de sesión. | Credenciales de sesión vencidas o revocadas no dan acceso; cerrar sesión revoca la sesión aplicable. | GP-DEC-013, D |
| RF-ID-020 | Permitir soporte y solicitud de eliminación de cuenta. | El titular puede iniciar la solicitud incluso si no está verificado o está suspendido; eliminación revoca acceso. Plazos y tratamiento de datos por definir. | GP-DEC-014, A/D |
| RF-ID-021 | Eliminar evidencia personal tras revisión salvo excepción justificada. | Evidencia temporal eliminada conforme a política verificable; excepción documentada, acceso restringido y plazo definido. | Regla complementaria, A/D |

## 6. Estados y permisos

Modelo lógico propuesto (no esquema SQL): separar estado administrativo de cuenta, completitud de perfil y las dos verificaciones. La elegibilidad social se calcula en el servidor, no con un booleano editable por Flutter.

- Estado administrativo: habilitada, suspendida, eliminación solicitada, eliminada; transiciones concretas en SDD.
- Perfil: incompleto/completo.
- Universidad: no iniciada, pendiente, aprobada vigente, rechazada, vencida.
- Edad: no iniciada, pendiente, aprobada, rechazada. Si la identidad cambia o existen indicios de fraude, aplicar revisión autorizada.

| Operación | Perfil incompleto | Pendiente con perfil completo | Ambas verificaciones vigentes | Suspendida |
|---|:---:|:---:|:---:|:---:|
| Completar/consultar perfil propio | Sí | Sí | Sí | Limitado a soporte/derechos |
| Presentar/renovar verificación | Según completitud | Sí | Sí | No, salvo proceso autorizado |
| Mapa público reducido | No (P) | Sí | Sí | No |
| Plan privado por código | No | No | Según autorización | No |
| Crear/solicitar/aceptar Plan | No | No | Según permisos del Plan | No |
| Chat de Plan | No | No | Solo membresía autorizada | No |
| Soporte y eliminación | Sí | Sí | Sí | Sí |

Precisiones de diseño pendientes: acceso reducido para verificaciones rechazadas o vencidas; propuesta de denegar toda exploración a quien se confirme menor de 18 años y a perfiles incompletos; efectos de vencimiento/suspensión sobre membresías anteriores, Planes propios y conexiones WebSocket. No exponer datos de Planes privados durante la exploración reducida. En M1 se prueba la política de autorización sin implementar todavía el mapa de M2 ni Planes/chat de M3–M5.

## 7. Requisitos no funcionales y seguridad

| ID | Requisito | Validación prevista |
|---|---|---|
| RNF-ID-001 | Validar ID token de Google en NestJS: firma, emisor, destinatario, expiración; `sub` como identificador. Comprobar `hd` y `email_verified` para la vía Workspace. | Casos inválidos, vencidos, de otro cliente y dominios no autorizados. |
| RNF-ID-002 | Aplicar autorización en servidor a REST y futuros WebSockets; nunca confiar solo en controles de UI. | Intentos directos con cuenta no elegible y rol manipulado. |
| RNF-ID-003 | Usar HTTPS en producción, almacenamiento seguro de sesión móvil, revocación y ausencia de tokens/secretos en logs o repositorio. | Inspección de configuración y pruebas de sesión. |
| RNF-ID-004 | Minimizar datos y limitar acceso a evidencias; protegerlos en tránsito y almacenamiento si existiera captura temporal. No usar fotografías como biometría. | Prueba de permisos, redacción de logs y eliminación verificable. |
| RNF-ID-005 | Limitar intentos de autenticación, códigos y revisión; impedir reutilización de códigos y duplicidades concurrentes. | Pruebas de abuso, expiración y concurrencia. Valores concretos en contrato aprobado. |
| RNF-ID-006 | Mantener trazabilidad de requisitos y pruebas; CI Flutter y backend/PostGIS verde antes de aceptar implementación. | PR, ejecuciones de CI, evidencia Android y casos negativos. |
| RNF-ID-007 | Solicitar solo ámbitos Google de autenticación `openid`, `email`, `profile`. No pedir acceso a Gmail, Drive, contactos o documentos académicos. | Revisión de configuración OAuth y permisos. |
| RNF-ID-008 | Separar entornos de prueba y producción; usar datos sintéticos en CI y durante desarrollo. | No hay evidencias reales ni secretos en repositorio, capturas o pruebas. |

Estas especificaciones técnicas son derivadas/propuestas para revisión de diseño. La duración de sesión, almacenamiento y rotación de credenciales, mecanismo de migraciones y configuración OAuth se documentarán en SDD/ADR y contratos; no se han implementado.

## 8. Dependencias y decisiones aún abiertas

| ID existente | Pendiente | Condición |
|---|---|---|
| REQ-Q01 | Catálogo real de universidades del piloto; dominios oficiales, diferenciación estudiantes/egresados/personal y método de prueba de matrícula vigente cuando el dominio no distingue esas poblaciones. | Antes de habilitar verificación real; control de dominio prueba cuenta, no matrícula. |
| REQ-Q01/03 | Modalidad de revisión de edad y alternativa universitaria, documentos admisibles, verificación de correspondencia con titular, visibilidad exacta del nombre y foto, retención y eliminación. | Antes de manejar evidencias reales. Se recomienda evaluar revisión presencial sin copiar documentos para el piloto. |
| REQ-Q03/04 | Roles administrativos, autenticación de revisores, auditoría, apelación, acceso a datos y derechos del titular. | Antes de operar revisión real. |
| REQ-Q02/03 | Ciclo de Plan, cupos, privacidad espacial y consentimientos, efectos de pérdida de elegibilidad en Planes existentes. | Antes de M2–M5 según dependencias. |
| REQ-Q04/05 | Moderación integral, chat, notificaciones, límites y métricas de beta. | Antes de sus respectivas entregas. |
| GP-TECH-001 | ADR de migraciones formales, sesiones y contratos de autorización. | Antes de crear tablas de producto y programar identidad. |

La autenticación con Google no sustituye la comprobación de edad ni la verificación de condición universitaria. Para dominios mixtos, se propone requerir comprobación adicional cuando no se pueda acreditar que la cuenta pertenece a un estudiante activo. No se han verificado todavía dominios específicos ni políticas de Google Workspace de universidades del piloto.

La protección de datos debe revisarse antes del piloto real conforme a la Ley peruana 29733 y su reglamento aprobado por DS 016-2024-JUS, vigente desde el 31 de marzo de 2025. Se requiere definir responsable, finalidad, base de tratamiento, información al usuario, conservación, derechos, medidas de seguridad y obligaciones aplicables. Esta especificación no acredita cumplimiento legal.

## 9. Entregables y condición de aceptación

1. Integrar la documentación del PR #10 tras comprobar sus workflows; registrar decisiones y vincular esta especificación. No marcar GP-REQ-001 Done por completar solo identidad.
2. Elaborar SDD de M1, ADR de migraciones, diseño de sesiones y permisos, modelo lógico, contratos REST y pruebas; revisar contra este SRS.
3. Desglosar GP-ID-001 en historias pequeñas sin perder su identificador y dependencias de GP-REQ-001 y GP-TECH-001. Acordar la habilitación parcial de M1 mediante alcance de requisitos versionado si se decide no cerrar todas las áreas previamente.
4. Validar primero con datos ficticios; activar integraciones y verificación real únicamente cuando se resuelvan las decisiones de elegibilidad, tratamiento de evidencias y configuración de Google.
5. Cerrar cada historia solo después de integración, permisos y validaciones, pruebas pertinentes, documentación y evidencia reproducible.

## 10. Referencias técnicas y normativas consultadas

- Google, validación de ID token en servidor: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
- Google, buenas prácticas de Sign in with Google: https://developers.google.com/identity/siwg/best-practices
- Autoridad Nacional de Protección de Datos Personales, DS 016-2024-JUS: https://www.gob.pe/institucion/anpd/normas-legales/6554453-n-016-2024-jus
- ANPD, vigencia del nuevo reglamento: https://www.gob.pe/institucion/anpd/campañas/128319-nuevo-reglamento-de-proteccion-de-datos-personales
- GoPlan, matriz de decisiones: https://github.com/CaputP/GoPlan/blob/7acf9525e5539ffb44c5e98973682f0b19aee7cf/docs/requirements/DECISION_MATRIX.md
