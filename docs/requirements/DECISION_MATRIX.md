# Matriz de decisiones y pendientes de GoPlan

**GP-REQ-001 · 7 de diciembre de 2026 · Consolidación documental para revisión.** El SRS v0.1 conserva las decisiones de identidad de sus §§3, 6, 8 y 9. D03–D07 completan el material de diseño para revisión y los ADR-0010/0011 registran decisiones técnicas de alcance acotado. [SRS v0.1](SRS.md) · [Paquete M1](../design/m1/README.md) · [Backlog](../BACKLOG.md)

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

Google Sign-In identifica la cuenta de acceso. La universidad y la edad tienen verificaciones separadas. El usuario declara su carrera en el perfil. Los roles, las evidencias, los flujos de revisión y el detalle de permisos siguen pendientes. [SRS v0.1](SRS.md#4-actores-y-datos)

## Decisiones técnicas de M1 ratificadas (A)

| Decisión | Alcance ratificado | Derivados y pendientes |
| --- | --- | --- |
| [ADR-0010](../adr/ADR-0010-migraciones-formales.md) | `node-pg-migrate`, SQL versionado y rol migrador separado del de ejecución. | Compatibilidad, diseño y autorización independiente de GP-DB-002 en G1. |
| [ADR-0011](../adr/ADR-0011-sesiones-opacas.md) | Sesiones propias opacas y revocables en PostgreSQL, con 24 h de inactividad y 7 días absolutos. | Sin refresh propio es D. Siguen en revisión el contrato de sesión, el almacenamiento, la concurrencia y OAuth. |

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
| REQ-Q01 · Identidad | GP-DEC-010 a GP-DEC-015 fijan acceso, verificación, campos, umbral, separación de estados y renovación. ADR-0011 fija el mecanismo y los límites de sesión. | P: catálogo real, dominios, estudiantes/egresados/personal, prueba de matrícula, Workspace, modalidad y evidencias. D/P: identificación estable, diseño del contrato de sesión y recuperación. |
| REQ-Q02 · Plan | Conservar las referencias REF-02, REF-04 y REF-05. La restricción social al vencer la verificación universitaria está ratificada. | P: ciclo de Plan, plazos, cambios de cupo, abandono, retirada y efectos sobre Planes y membresías anteriores. |
| REQ-Q03 · Privacidad | Mapa previo sin identidades ni coordenadas exactas; eliminación de evidencias tras revisión salvo excepción justificada. | P: visibilidad exacta, documentos admisibles, correspondencia con titular, modalidad, conservación/eliminación y excepciones; precisión espacial, código y consentimiento. D: controles técnicos de protección sujetos a revisión. |
| REQ-Q04 · Moderación | Revisión autorizada y auditable; rechazo motivado y nueva presentación. | P: roles, autenticación de revisores, auditoría detallada, apelación, derechos y efectos de suspensión. Modelo y matriz de SRS §6 siguen propuestos, sin aprobar todos sus permisos por extensión. |
| REQ-Q05 · Comunicación y piloto | Renovación universitaria semestral y avisos 30 y 7 días antes. | D/P: canal, programación y tratamiento de duplicados; soporte, chat, conservación, límites y métricas de beta. WebSockets/FCM conservan su ADR, sin fijar aquí contratos de entrega. |

## Decisiones para iniciar M1

GP-ID-001 conserva sus dependencias **GP-REQ-001 y GP-TECH-001**. Las decisiones A orientan el diseño; los siguientes derivados y pendientes no son implementaciones ni autorizaciones de inicio automático:

| Área de M1 | Derivado (D) o pendiente (P) | Escenarios especificados para revisión, aún no ejecutados |
| --- | --- | --- |
| Registro y perfil | P: elegibilidad concreta del catálogo y visibilidad. D: identidad Google estable, prevención de duplicados y no fusión automática por correo (RF-ID-002); no elegir todavía esquema SQL. | Campos obligatorios ausentes, opcionales omitidos, identidad repetida o universidad fuera del catálogo por acordar. |
| Autenticación | Google exclusivo y el alcance de ADR-0011 son A. D/P: contrato de validación de tokens, ausencia de refresh propio, almacenamiento, detalle de revocación, recuperación y configuración OAuth. | Token válido, inválido, expirado o de otro cliente y sesión revocada conforme al contrato que se apruebe. |
| Verificación universitaria | Vía híbrida y renovación cada seis meses son A. Quedan abiertos dominios, matrícula activa, Workspace adicional (P), límites OTP, cálculo de calendario, ventana de renovación, modalidad manual y evidencias. | Correo institucional o personal, dominio mixto, prueba rechazada, nueva presentación, vencimiento y avisos a 30 y 7 días. |
| Edad y evidencias | Umbral de 18 cumplidos y revisión manual autorizada son A. P: documentos/método admisibles, correspondencia con titular, operación temporal y política de conservación antes de datos reales. La revisión presencial sin copia de SRS §8 es propuesta, no selección. | Día anterior a cumplir 18, día exacto y evidencia insuficiente. Declaración de fecha o acceso Google no bastan para marcar edad verificada. |
| Permisos de cuenta | Separación de verificaciones y restricción social son A. D/P: modelo lógico y transiciones de §6, roles administrativos y matriz por operación. P: exploración de rechazados/vencidos/incompletos o menores confirmados, y efectos sobre membresías/Planes/WebSockets existentes. | Aprobar solo una verificación; acceso ajeno, autoaprobación, cuenta vencida o suspendida; contrastar cada permiso con el diseño aprobado. |

GP-TECH-001 debe concretar contratos de sesión y autorización en servidor. ADR-0010 registra el mecanismo formal requerido por ADR-0008. Antes de introducir tablas de producto se requiere completar GP-DB-002 y aprobar G2. Los requisitos técnicos de SRS §7, el modelo y los valores candidatos siguen en revisión. [ADR-0010](../adr/ADR-0010-migraciones-formales.md) · [Puertas de aprobación](../design/m1/IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación)

El diseño M1 y los contratos candidatos de D03–D07 siguen en revisión. La habilitación parcial de M1 requiere autorización expresa con alcance versionado y contratos aceptados. La especificación de M2–M7 y GP-REQ-001, GP-TECH-001, M0 y M1 siguen abiertos. [Backlog](../BACKLOG.md#seguimiento-posterior-propuesto) · [Diseño M1](../design/m1/README.md)

Validar inicialmente con datos ficticios. La operación real requiere resolver elegibilidad, tratamiento de evidencias, roles y configuración Google según los pendientes del SRS. Registrar fuente, versión, aprobación y evidencia de cada entrega. GP-SRS-001 v0.1 es una nueva línea base propuesta; si se recupera el SRS anterior, deberán reconciliarse IDs y diferencias.
