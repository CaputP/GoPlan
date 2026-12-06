# Matriz de decisiones y pendientes de GoPlan

**GP-REQ-001 · 6 de diciembre de 2026 · Consolidación documental para revisión.** Fuente: [GP-SRS-001 v0.1](SRS.md), en particular §§3, 6, 8 y 9. El SRS es un borrador con decisiones de identidad ratificadas; su incorporación no aprueba por extensión todos los requisitos derivados ni acredita implementación. [Referencias y búsqueda del SRS/ERS](README.md) · [Backlog](../BACKLOG.md)

**A** identifica decisiones de producto ratificadas por el usuario; **D**, requisitos derivados sujetos a revisión; **P**, propuestas o cuestiones pendientes. Los IDs REF y REQ-Q se conservan. Los RF-ID y RNF-ID propuestos en el SRS son trazabilidad adicional, no sustituciones.

## Decisiones de identidad ratificadas (A)

| Decisión | Contenido ratificado en SRS §3 | Preguntas relacionadas |
| --- | --- | --- |
| GP-DEC-010 | Verificación universitaria híbrida: correo institucional principal y revisión manual alternativa. | REQ-Q01, REQ-Q03 |
| GP-DEC-011 | Obligatorios: nombres y apellidos, correo electrónico, fotografía, universidad, carrera y fecha de nacimiento. Semestre y biografía opcionales. | REQ-Q01, REQ-Q03 |
| GP-DEC-012 | Comprobación manual de edad por administrador autorizado; mínimo **18 años cumplidos**. | REQ-Q01, REQ-Q03, REQ-Q04 |
| GP-DEC-013 | Google Sign-In exclusivo para el MVP, con cuenta institucional o personal; verificación universitaria separada y sin contraseña propia de GoPlan. | REQ-Q01 |
| GP-DEC-014 | Estados de cuenta separados de verificaciones; exploración limitada para pendientes y acceso social pleno condicionado a verificar universidad y edad. | REQ-Q01, REQ-Q03, REQ-Q04 |
| GP-DEC-015 | Renovación universitaria cada seis meses; edad sin renovación periódica salvo inconsistencias justificadas. | REQ-Q01, REQ-Q04, REQ-Q05 |

GP-DEC-012 resuelve la ambigüedad histórica entre «mayores de 18 años» de REF-01 y «mayoría de edad» de GP-ID-001: el umbral ratificado incluye el día en que se cumplen 18. No resuelve por sí solo qué evidencias se admiten ni la modalidad operativa de revisión.

Reglas complementarias **A**, también ratificadas en SRS §3:

- Mapa previo sin identidades de participantes ni coordenadas exactas.
- Avisos 30 y 7 días antes del vencimiento universitario; al vencer, conservar la cuenta y restringir permisos sociales.
- Rechazo con motivo y posibilidad de nueva presentación.
- Revisión por personal autorizado y acciones auditables.
- Eliminar evidencias personales tras revisión salvo necesidad justificada y documentada. Modalidad exacta y plazos de conservación pendientes antes de recopilar documentos.

La elección de Google no selecciona un proveedor o mecanismo de sesiones propias de GoPlan. Tampoco acredita edad, matrícula vigente ni carrera. Roles concretos, evidencias, flujos de revisión y detalle de permisos siguen sujetos a los pendientes indicados abajo.

## Trazabilidad de las referencias

| Referencia | Alcance de referencia y ratificación aplicable | Pendiente de acordar (P) | Preguntas e historias relacionadas |
| --- | --- | --- | --- |
| REF-01 | Piloto universitario en Cusco, identidad reconocible y mínimo de 18 años cumplidos (GP-DEC-012). Datos de perfil y vías de verificación ratificados en GP-DEC-010/011. | Catálogo de universidades y dominios, población elegible, prueba de matrícula vigente, evidencias admisibles y visibilidad exacta de nombre/foto. | REQ-Q01, REQ-Q03 · GP-REQ-001, GP-ID-001 |
| REF-02 | El Plan reúne actividad, categoría, fecha y hora, ubicación, cupos, requisitos opcionales y estado. | Acordar campos obligatorios por operación, estados y permisos para editar, cancelar o finalizar. | REQ-Q02, REQ-Q03 · GP-PLAN-001 |
| REF-03 | Descubrimiento autorizado; GP-DEC-014 y complementarias permiten exploración previa limitada sin identidades de participantes ni coordenadas exactas. | Detalle de filtros, campos y política para perfiles incompletos, personas confirmadas menores y verificaciones rechazadas o vencidas (SRS §6). | REQ-Q03 · GP-GEO-001 |
| REF-04 | La persona solicita ingreso, el creador decide y la membresía se registra por separado. | Acordar vigencia, nueva solicitud, retirada y efectos de cambios en la cuenta o en la membresía. | REQ-Q02, REQ-Q04 · GP-JOIN-001 |
| REF-05 | El creador queda fuera de los cupos que busca cubrir. Con 3 cupos y 2 personas aceptadas, queda 1. | Acordar cómo cambiar el cupo con personas ya aceptadas y qué respuesta reciben las solicitudes concurrentes cuando se llena el Plan. | REQ-Q02 · GP-PLAN-001, GP-JOIN-001 |
| REF-06 | El Plan privado queda fuera del mapa general. El código habilita la vista autorizada y la solicitud. La admisión requiere aprobación. | Acordar alcance, emisión, vigencia y revocación del código, además de los campos de la vista autorizada. | REQ-Q03 · GP-PLAN-001, GP-JOIN-001 |
| REF-07 | En lugares privados se ofrece una zona aproximada. La ubicación exacta requiere membresía aceptada y autorización expresa del creador. Las respuestas públicas protegen las coordenadas. | Acordar precisión, registro y revocación del consentimiento, y campos geográficos visibles por rol y estado. | REQ-Q03 · GP-PRIV-001, GP-GEO-001 |
| REF-08 | El chat grupal se limita a miembros autorizados del Plan. | Acordar acceso al historial y notificaciones al perder membresía, así como conservación y moderación de mensajes. | REQ-Q03, REQ-Q04, REQ-Q05 · GP-CHAT-001 |
| REF-09 | Bloqueo, reportes y privacidad desde el diseño; revisión autorizada, auditoría, rechazo motivado y nueva presentación ratificados para identidad. | Roles concretos, autenticación de revisores, apelación, permisos detallados, retención y efectos de medidas sobre accesos previos. | REQ-Q03, REQ-Q04 · GP-PRIV-001, GP-MOD-001 |
| REF-10 | El recorrido va desde registro y verificación hasta descubrimiento o creación, solicitud, aprobación, membresía, chat y finalización. | Acordar escenarios verificables de éxito, rechazo y recuperación, y condiciones medibles para el piloto. | REQ-Q01 a REQ-Q05 · GP-QA-001 |

## Preguntas conservadas y alcance pendiente

| Pregunta existente | Base de referencia y decisiones ratificadas (A) | Pendientes (P) y derivados por revisar (D) |
| --- | --- | --- |
| REQ-Q01 · Identidad | GP-DEC-010 a GP-DEC-015: métodos de acceso/verificación, campos, umbral, separación de estados y renovación. | P: catálogo real, dominios, estudiantes/egresados/personal y prueba de matrícula; modalidad y evidencias de revisión. D/P: identificación estable, sesiones y recuperación según contratos revisados. |
| REQ-Q02 · Plan | Conservar las referencias REF-02, REF-04 y REF-05. La restricción social al vencer la verificación universitaria está ratificada. | P: ciclo de Plan, plazos, cambios de cupo, abandono, retirada y efectos sobre Planes y membresías anteriores. |
| REQ-Q03 · Privacidad | Mapa previo sin identidades ni coordenadas exactas; eliminación de evidencias tras revisión salvo excepción justificada. | P: visibilidad exacta, documentos admisibles, correspondencia con titular, modalidad, conservación/eliminación y excepciones; precisión espacial, código y consentimiento. D: controles técnicos de protección sujetos a revisión. |
| REQ-Q04 · Moderación | Revisión autorizada y auditable; rechazo motivado y nueva presentación. | P: roles, autenticación de revisores, auditoría detallada, apelación, derechos y efectos de suspensión. Modelo y matriz de SRS §6 siguen propuestos, sin aprobar todos sus permisos por extensión. |
| REQ-Q05 · Comunicación y piloto | Renovación universitaria semestral y avisos 30 y 7 días antes. | D/P: canal, programación y tratamiento de duplicados; soporte, chat, conservación, límites y métricas de beta. WebSockets/FCM conservan su ADR, sin fijar aquí contratos de entrega. |

## Decisiones para iniciar M1

GP-ID-001 conserva sus dependencias **GP-REQ-001 y GP-TECH-001**. Las decisiones A orientan el diseño; los siguientes derivados y pendientes no son implementaciones ni autorizaciones de inicio automático:

| Área de M1 | Derivado (D) o pendiente (P) | Escenarios especificados para revisión, aún no ejecutados |
| --- | --- | --- |
| Registro y perfil | P: elegibilidad concreta del catálogo y visibilidad. D: identidad Google estable, prevención de duplicados y no fusión automática por correo (RF-ID-002); no elegir todavía esquema SQL. | Campos obligatorios ausentes, opcionales omitidos, identidad repetida o universidad fuera del catálogo por acordar. |
| Autenticación | Google exclusivo es A. D/P: validación de tokens, sesiones GoPlan, duración, almacenamiento, revocación, recuperación y configuración OAuth; no se elige proveedor de sesión. | Token válido, inválido, expirado o de otro cliente; sesión revocada conforme al contrato que se apruebe. |
| Verificación universitaria | Vía híbrida y renovación semestral son A. P: dominios, matrícula activa, modalidad manual y evidencias; comprobar un dominio no prueba por sí solo ser estudiante vigente. | Correo institucional o personal, dominio mixto, prueba rechazada, nueva presentación y vencimiento; avisos 30/7 según reglas ratificadas. |
| Edad y evidencias | Umbral de 18 cumplidos y revisión manual autorizada son A. P: documentos/método admisibles, correspondencia con titular, operación temporal y política de conservación antes de datos reales. La revisión presencial sin copia de SRS §8 es propuesta, no selección. | Día anterior a cumplir 18, día exacto y evidencia insuficiente. Declaración de fecha o acceso Google no bastan para marcar edad verificada. |
| Permisos de cuenta | Separación de verificaciones y restricción social son A. D/P: modelo lógico y transiciones de §6, roles administrativos y matriz por operación. P: exploración de rechazados/vencidos/incompletos o menores confirmados, y efectos sobre membresías/Planes/WebSockets existentes. | Aprobar solo una verificación; acceso ajeno, autoaprobación, cuenta vencida o suspendida; contrastar cada permiso con el diseño aprobado. |

El alcance de GP-TECH-001 que habilita identidad incluye acordar contratos de sesión y autorización en servidor. Antes de crear tablas de cuentas o verificaciones se debe aprobar el mecanismo formal de migraciones previsto en [ADR-0008](../adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md). Los requisitos técnicos de SRS §7 son D/P para revisión de diseño; esta matriz no convierte sus valores, proveedores o mecanismos en decisiones A.

Según SRS §§8–9, siguen pendientes el SDD de M1, los ADR y contratos, los detalles de M2–M7 y la autorización expresa de una eventual habilitación parcial de M1 mediante alcance versionado. La priorización, las historias y sus dependencias se mantienen en el [backlog](../BACKLOG.md#seguimiento-posterior-propuesto). La consolidación de identidad no cierra GP-REQ-001, GP-TECH-001 ni M0/M1.

Validar inicialmente con datos ficticios. La operación real requiere resolver elegibilidad, tratamiento de evidencias, roles y configuración Google según los pendientes del SRS. Registrar fuente, versión, aprobación y evidencia de cada entrega. GP-SRS-001 v0.1 es una nueva línea base propuesta; si se recupera el SRS anterior, deberán reconciliarse IDs y diferencias.
