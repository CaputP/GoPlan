# GoPlan — Registro de decisiones

Actualización: **2026-12-22**.

Dirección técnica (usuario) ratificó las decisiones base en la solicitud de correcciones de GP-BASE-001. Se registran como **aceptadas**, separando su aprobación arquitectónica del estado del código. La ratificación no acepta la historia, no acredita funcionalidades ni sustituye las validaciones posteriores.

| Decisión o referencia | Estado y evidencia | Consecuencia |
|---|---|---|
| Nombre GoPlan; piloto en Cusco | Referencia de producto del ZIP y contexto del usuario | Orienta requisitos y marca |
| Mantener Flutter en la raíz | Aceptada por Dirección técnica en la solicitud de correcciones | [ADR-0001](adr/ADR-0001-flutter-en-raiz.md); conservar rutas actuales |
| Plan como unidad central y mapa para descubrirlo | El ZIP lo registra como aprobado conceptualmente | Requiere requisitos y criterios verificables antes de implementar |
| NestJS + TypeScript como monolito modular | Aceptada por ratificación explícita del usuario | [ADR-0002](adr/ADR-0002-backend-nestjs-modular.md); backend pendiente de implementación |
| PostgreSQL + PostGIS | Aceptada por ratificación explícita del usuario | [ADR-0003](adr/ADR-0003-postgresql-postgis.md); esquema y migraciones posteriores |
| Acceso `pg` y SQL de preparación de PostGIS | Aceptada para GP-DB-001 tras revisión del PR #5 | [ADR-0008](adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md); acordar migraciones formales antes de añadir tablas del producto |
| Mapbox desacoplado mediante una capa de servicio | Aceptada por ratificación explícita del usuario | [ADR-0004](adr/ADR-0004-mapbox-capa-servicio.md); integración pendiente |
| Flutter + Riverpod + go_router + Dio | Aceptada por ratificación explícita del usuario | [ADR-0005](adr/ADR-0005-flutter-riverpod-router-dio.md); la base Flutter existente no acredita los paquetes integrados |
| Diagnóstico móvil de `/health` y `/ready` limitado por entorno | Aceptada para GP-INT-001 por Dirección técnica tras revisar los PR #6, #7 y #8 | [ADR-0009](adr/ADR-0009-diagnostico-integracion-movil.md); [evidencia de Android y PostGIS](PROJECT_STATUS.md#gp-int-001) |
| Docker Compose para el entorno local | Aceptada por ratificación explícita del usuario | [ADR-0006](adr/ADR-0006-docker-compose-local.md); sin decisión implícita de hosting |
| WebSockets para chat y Firebase Cloud Messaging para notificaciones | Aceptada por ratificación explícita del usuario | [ADR-0007](adr/ADR-0007-websockets-fcm.md); contratos y pruebas posteriores |
| `backend/` e `infrastructure/` como ubicaciones futuras | Organización documentada en GP-BASE-001 | Sin generar componentes en esta historia; configuración independiente de Dart |

## Reconciliación del ZIP y la ratificación

`GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md` describía una «arquitectura técnica base», pero `GoPlan-Setup/templates/DECISIONS.md` mantenía Mapbox/PostGIS y NestJS como propuestas con ADR pendiente. La primera documentación de GP-BASE-001 reflejó esa falta de aceptación acreditada.

La solicitud posterior del usuario resuelve el conflicto al ordenar registrar las seis decisiones base, con su contenido explícito recogido en ADR-0002 a ADR-0007, y ratificar Flutter en la raíz mediante ADR-0001. Se cambia el estado por esa nueva evidencia; no se atribuye retrospectivamente una aprobación al ZIP.

La aceptación se limita a las decisiones enumeradas. Versiones, contratos API, eventos, esquemas, implementación de la configuración, despliegue y validaciones siguen pendientes de sus historias. REST permanece como referencia del paquete para futuros contratos, sin añadirlo a las seis decisiones ratificadas. No se introducen microservicios, Redis ni proveedores adicionales por inferencia.

## Reglas de producto y trazabilidad

Se conservan los requisitos e IDs existentes. El paquete incluye reglas sobre privacidad de ubicaciones, códigos sin admisión automática, solicitudes separadas de membresías y cupos que **excluyen al creador**. El estado de implementación y su evidencia se registran en [PROJECT_STATUS.md](PROJECT_STATUS.md).

La ratificación del stack no modifica alcance, requisitos ni Definition of Done. No se renumeran historias ni se marcan hitos como completados por aceptar estos ADR.

La referencia histórica `REF-01` recogía «mayores de 18 años» y `GP-ID-001` se refería a «mayoría de edad». `GP-DEC-012` fija el límite en **18 años cumplidos**. La modalidad y la evidencia admisible de revisión manual siguen pendientes. La comparación con el SRS anterior depende de localizarlo. [Fuentes y matriz](requirements/README.md#búsqueda-del-srsers-original)

## Decisiones de identidad ratificadas

Las seis decisiones y las reglas complementarias del §3 de **GP-SRS-001 v0.1**, del 6 de diciembre de 2026, constan como aprobadas por Dirección técnica. El SRS conserva su estado de **borrador para revisión**. Los requisitos derivados, el modelo lógico y las propuestas técnicas siguen sujetos a esa revisión. [SRS v0.1](requirements/SRS.md#3-decisiones-de-identidad-ratificadas)

| ID | Decisión aprobada — texto de §3 |
|---|---|
| GP-DEC-010 | Verificación universitaria híbrida: correo institucional como método principal y revisión manual como alternativa. |
| GP-DEC-011 | Nombres y apellidos, correo electrónico, fotografía, universidad, carrera y fecha de nacimiento obligatorios; semestre y biografía opcionales. |
| GP-DEC-012 | Mayoría de edad comprobada manualmente por administrador autorizado; mínimo 18 años cumplidos. |
| GP-DEC-013 | Autenticación exclusiva mediante Google Sign-In en el MVP; admite cuenta institucional o personal, con verificación universitaria separada. Sin contraseña propia de GoPlan. |
| GP-DEC-014 | Estados de cuenta separados de verificaciones. Exploración limitada para usuarios pendientes; sin acceso social pleno hasta verificar universidad y edad. |
| GP-DEC-015 | Renovación de verificación universitaria cada seis meses; no renovación periódica de edad salvo inconsistencias justificadas. |

Reglas complementarias aprobadas en el mismo §3, sin asignar nuevos IDs: mapa previo sin identidades de participantes ni coordenadas exactas; avisos 30 y 7 días antes del vencimiento; cuenta conservada al vencer la verificación, con permisos sociales restringidos; rechazo con motivo y nueva presentación; revisión por personal autorizado y acciones auditables; eliminación de evidencias personales tras revisión salvo necesidad justificada y documentada. La modalidad exacta de revisión manual y sus plazos de conservación deben concretarse antes de recopilar documentos.

La convención del SRS distingue **A** (decisión aprobada), **D** (requisito derivado sujeto a revisión) y **P** (propuesta o cuestión pendiente). Los identificadores propuestos RF-ID y RNF-ID complementan la trazabilidad con las referencias y las historias existentes.

### Pendientes y ambigüedades conservados

- **REQ-Q01:** catálogo de universidades y dominios; distinguir estudiantes activos de egresados o personal; pruebas de matrícula y modalidad manual de verificación. Google Sign-In no acredita por sí solo edad ni condición universitaria.
- **REQ-Q01/03 y REQ-Q03/04:** evidencia admisible, correspondencia con titular, visibilidad de nombre/foto, retención, excepciones, eliminación, roles de revisión, auditoría y apelación. La revisión presencial sin copia es una recomendación del borrador, no una decisión aceptada.
- **REQ-Q02/03.** RF-ID-014 restringe el chat para cuentas con verificación vencida y RF-ID-015 trata las nuevas operaciones. El §6 deja abiertos los efectos sobre membresías, Planes propios y conexiones WebSocket existentes. Los contratos deben precisar la aplicación de la restricción aprobada a esas situaciones.
- **REQ-Q01/03:** el mapa reducido para cuentas pendientes está aprobado; el acceso de rechazadas o vencidas, y la denegación de exploración a menores confirmados o perfiles incompletos, siguen como pendientes/propuestas de §6. No se infiere un permiso por omisión.
- **REQ-Q04/05 y GP-TECH-001.** Quedan pendientes la moderación y la comunicación detalladas y los contratos de sesión y autorización. La implementación de migraciones y el inicio de identidad requieren las autorizaciones G1 y G2. [Backlog de M1](design/m1/IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación)

La especificación de M2 a M7 sigue pendiente en GP-REQ-001. Si aparece el SRS original, se deben reconciliar las fuentes, los IDs y sus diferencias. [Matriz de decisiones](requirements/DECISION_MATRIX.md)

## Ratificaciones técnicas de M1

Dirección técnica aportó en el paquete M1 v0.1 el registro de estas ratificaciones. El 7 de diciembre de 2026 corresponde a la preparación del registro. La fecha exacta de la conversación queda sin verificar. [Procedencia](design/m1/README.md#procedencia)

| ADR | Decisión aceptada | Pendiente de revisión o autorización |
| --- | --- | --- |
| [ADR-0010](adr/ADR-0010-migraciones-formales.md) | `node-pg-migrate`, SQL versionado y rol de migración separado del rol de ejecución. | GP-DB-002 completó G1 con alcance técnico. La operación en entornos reales se decide por separado. [Evidencia de GP-DB-002](PROJECT_STATUS.md#gp-db-002) |
| [ADR-0011](adr/ADR-0011-sesiones-opacas.md) | Sesiones propias opacas y revocables en PostgreSQL, con 24 h de inactividad y 7 días de vigencia absoluta. | Contrato de sesión, revocación y concurrencia concretas. La ausencia de refresh propio es una derivación D que requiere revisión. |

### Decisiones aprobadas para GP-ID-002

Dirección técnica ratificó las seis decisiones en el chat de Dirección y volvió a confirmar su aprobación en la solicitud de GP-ID-002. Se comprobó que sus identificadores estaban libres en el registro y en la documentación de GoPlan antes de incorporarlos. [00 — GoPlan | Dirección y Arquitectura](https://chatgpt.com/c/6ac1c8cd-5838-83e9-9e38-3fbaad3dc457)

| ID | Decisión aprobada | Alcance |
| --- | --- | --- |
| GP-DEC-016 | Autorización parcial G2 | Implementar GP-ID-002 exclusivamente con datos sintéticos. |
| GP-DEC-017 | Esquema PostgreSQL | Usar `goplan_data`, preparado en GP-DB-002. |
| GP-DEC-018 | Integridad relacional y restricciones | Usar UUID, claves foráneas y restricciones `CHECK` y `UNIQUE` conforme al diccionario físico de D04 aplicable a GP-ID-002. |
| GP-DEC-019 | Identidad estable mediante Google `sub` | Identificar una cuenta por el proveedor y su `subject`. La coincidencia de correo no autoriza unir cuentas. |
| GP-DEC-020 | Denegación de acceso social por defecto | Exigir ambas verificaciones antes de habilitar participación social. |
| GP-DEC-021 | Persistencia segura de sesiones | Persistir únicamente el digest SHA-256 de la credencial opaca y aplicar la expiración y la revocación de ADR-0011. |

Las sesiones referencian la cuenta y el perfil referencia la universidad. Las decisiones ratificadas habilitan la persistencia inicial y la política base. Los contratos públicos, las verificaciones y la operación con datos reales conservan sus puertas de aprobación. [Modelo de datos D04](design/m1/DATA_MODEL.md#4-diccionario-físico-propuesto) · [Alcance de GP-ID-002](design/m1/IMPLEMENTATION_BACKLOG.md#gp-id-002--persistencia-inicial-y-autorización-base)

### Ratificación para GP-ID-003

Dirección técnica ratificó los seis identificadores y proporcionó sus enunciados en la solicitud de implementación de GP-ID-003. [00 — GoPlan | Dirección y Arquitectura](https://chatgpt.com/c/6ac1c8cd-5838-83e9-9e38-3fbaad3dc457)

| ID | Ratificación | Enunciado aprobado |
| --- | --- | --- |
| GP-DEC-022 | Confirmada | Autorizar GP-ID-003 con pruebas sintéticas. Validar Google real posteriormente en un entorno controlado. |
| GP-DEC-023 | Confirmada | Sin refresh token propio. Exigir nueva autenticación al vencer la sesión. |
| GP-DEC-024 | Confirmada | Usar `pe.goplan.app` como identificador Android, con disponibilidad global pendiente de confirmación. |
| GP-DEC-025 | Confirmada | Usar un proyecto Google Cloud separado para desarrollo, audiencia externa, identidad básica y acceso real controlado. |
| GP-DEC-026 | Confirmada | No emitir sesiones para cuentas suspendidas o en eliminación hasta aprobar soporte restringido. |
| GP-DEC-027 | Confirmada | Ratificar los tres endpoints iniciales de D05 y exigir protección verificable contra replay antes de habilitar OAuth real. |
| GP-DEC-028 | Confirmada | Usar Credential Manager nativo en Android mediante Platform Channels, con nonce fresco generado por el servidor en cada intento. |
| GP-DEC-029 | Confirmada | Incorporar `POST /v1/auth/google/challenge` y exigir el verificador del intento en `POST /v1/auth/google`. |
| GP-DEC-030 | Confirmada | Persistir desafíos de un solo uso en PostgreSQL con vencimiento, límites, consumo atómico con la emisión de sesión y limpieza. |
| GP-DEC-031 | Confirmada | Permitir OAuth real exclusivamente en desarrollo controlado, después de superar las pruebas de seguridad. Producción y CI deben mantenerlo deshabilitado. |

Dirección ratificó GP-DEC-028–031 el 13 de diciembre de 2026 en la solicitud de protección contra replay de GP-ID-003. [ADR-0012](adr/ADR-0012-proteccion-replay-oauth.md) · [D05 §5](design/m1/API_CONTRACTS.md#5-autenticación-y-sesiones-adr-0011-y-adr-0012)

La solicitud de la etapa 1 ordena adoptar `pe.goplan.app` como identificador Android, verificar su disponibilidad hasta donde permitan las fuentes, obtener las huellas públicas del certificado de depuración existente y documentar la futura configuración OAuth. La etapa abarca preparación y validación local de Android. [Estado de GP-ID-003](PROJECT_STATUS.md#gp-id-003)

### Reconciliaciones y puntos abiertos del paquete

- D03 aún presentaba como propuestas las decisiones de migración y sesión. La edición las alinea con los ADR aceptados y conserva los detalles derivados para revisión.
- D05 clasificaba como A la ausencia de refresh propio y D04 la incluía entre las ratificaciones. D06 §14 conservó su estado D durante la consolidación. GP-DEC-023 la ratifica para GP-ID-003. Workspace conserva su estado P. [Contratos](design/m1/API_CONTRACTS.md) · [Plan de pruebas](design/m1/TEST_PLAN.md)
- La renovación universitaria cada seis meses se mantiene ratificada. Las reglas de cálculo de calendario y la ventana de renovación, los límites de OTP, los roles de revisión, la evidencia admisible y el flujo de foto requieren aprobación específica.
- El diseño de correo carece de outbox persistente. La recuperación duradera y las garantías de entrega requieren una decisión. Una cola administrativa solo permite revisar la operación con datos sintéticos mientras falten modalidad, titularidad, privilegios, retención y eliminación para evidencias reales. [Diseño de datos](design/m1/DATA_MODEL.md) · [Pendientes de D07](design/m1/IMPLEMENTATION_BACKLOG.md#6-contradicciones-y-decisiones-pendientes-de-consolidación)
- D07 sitúa GP-ID-005 antes de GP-ID-006 y GP-ID-007. Dirección acotó GP-ID-005 a la solicitud de revisión y al registro de avisos mediante GP-DEC-044 y GP-DEC-046. La decisión administrativa y el envío efectivo quedan diferidos. [Backlog de M1](design/m1/IMPLEMENTATION_BACKLOG.md#2-secuencia-y-dependencias)

## UX/UI V2 y dirección Map-First

Dirección ratificó la aprobación visual el 13 de diciembre de 2026 y confirmó la aprobación del catálogo de Planes al complementar GP-ID-003. [Paquete maestro](design/v2/README_MAESTRO.md) · [Decisión del Bloque C](design/v2/block-c/CATEGORY_CATALOG.md)

| ID | Estado | Decisión |
| --- | --- | --- |
| GP-DEC-032 | Aprobada visualmente | Adoptar como referencia visual los bloques A (identidad y verificaciones), B (Explorar), C (Planes y participación) y D (cuenta y ajustes) del paquete UX/UI V2. GP-ID-003 aplica la bienvenida y el acceso Google del bloque A, con isotipo oficial, Inter y paleta V2. |
| GP-DEC-033 | Aprobada como dirección de UX | Mantener el mapa como contexto persistente de Explorar. Presentar la selección en una tarjeta compacta y ampliar el detalle sobre el mismo mapa. Seleccionar un Plan conserva el contexto y requiere una acción explícita para iniciar una solicitud. La implementación corresponde a los hitos posteriores, con el adaptador Mapbox vigente. |
| GP-DEC-034 | Aprobada funcionalmente | Adoptar las doce categorías iniciales de Planes de la tabla siguiente y administrar el catálogo dinámicamente desde la base de datos. La plataforma debe poder añadir, renombrar, ordenar y deshabilitar categorías sin recompilar Flutter cuando se usen iconos compatibles. |

- La aprobación visual cubre la presentación de los cuatro bloques. El prototipo integrado queda como referencia en revisión y los filtros avanzados se detallarán en futuras historias. [Revisión Map-First](design/v2/MAP_FIRST_REVISION.md)
- Los contratos vigentes siguen rigiendo los permisos y el modelo de datos. Las reglas aún abiertas de evidencias y foto, cambios sensibles, moderación, retención, finalización de Planes y efectos sobre membresías requieren decisiones específicas. [Matriz de decisiones](requirements/DECISION_MATRIX.md) · [Paquete maestro](design/v2/README_MAESTRO.md)
- La bienvenida usa la G multicolor oficial y Google Sans Medium en el botón claro. El pie de demostración y su acción de reinicio pertenecen al HTML de referencia. En Flutter se conservan los estados y mensajes del controlador de autenticación y el acceso desde la ruta existente. [Criterios de aceptación V2](design/v2/UI_ACCEPTANCE_CRITERIA.md) · [Lineamientos de Google](https://developers.google.com/identity/branding-guidelines?hl=es-419)

### Categorías iniciales de Planes

Las etiquetas aprobadas y sus claves de referencia proceden del Bloque C. El catálogo clasifica los Planes para la creación y la exploración. El catálogo universitario corresponde a GP-ID-004. [Lista del Bloque C](design/v2/block-c/assets/category-catalog.json) · [Backlog de M1](BACKLOG.md#candidatos-de-implementación-m1-d07)

| Clave de referencia | Categoría |
| --- | --- |
| `sports` | Deportes |
| `gaming` | Gaming |
| `study` | Estudio |
| `social` | Social |
| `gym` | Fitness |
| `billiards` | Billar |
| `food` | Gastronomía |
| `culture` | Arte y cultura |
| `adventure` | Aventura |
| `entertainment` | Entretenimiento |
| `technology` | Tecnología |
| `other` | Otros |

La implementación queda pendiente para M2 y M3. El modelo de datos, los contratos y los permisos de administración se definirán en esas historias. [Alcance del catálogo](design/v2/block-c/CATEGORY_CATALOG.md)

## Decisiones aprobadas para GP-ID-004

Dirección aprobó las siguientes decisiones de perfil y catálogo al autorizar GP-ID-004. Se comprobó que GP-DEC-035–039 estaban libres.

| ID | Estado | Decisión |
| --- | --- | --- |
| GP-DEC-035 | Aprobada | El titular puede elegir una fotografía procedente de los atributos validados de Google o una fotografía propia. |
| GP-DEC-036 | Aprobada | Edición libre antes de la verificación. Después se controlan los cambios sensibles y se reevalúan las verificaciones afectadas en las historias GP-ID-005 y GP-ID-006. |
| GP-DEC-037 | Aprobada | Catálogo universitario dinámico desde PostgreSQL. Datos sintéticos en desarrollo y pruebas. Incorporación de universidades reales después de su validación. |
| GP-DEC-038 | Aprobada | Carrera como texto validado por servidor. |
| GP-DEC-039 | Aprobada | Nombre, fotografía, universidad y carrera visibles en contextos autorizados. Correo y fecha de nacimiento privados. |

Dirección acepta para el MVP la estrategia de almacenamiento privado, normalización y recuperación de fotografías definida en [ADR-0013](adr/ADR-0013-fotografias-privadas-perfil.md). Autoriza el prellenado de nombres y apellidos a partir de atributos validados de Google cuando estén disponibles, con prioridad para los datos previamente editados por el titular. El alcance de GP-ID-004 incluye al titular y al catálogo. Las verificaciones y la presentación a terceros requieren sus contratos y autorizaciones correspondientes.

## Decisiones aprobadas para GP-ID-005

El 22 de diciembre de 2026 Dirección aprobó [ADR-0014](adr/ADR-0014-verificacion-universitaria-otp.md) exclusivamente para desarrollo y pruebas sintéticas de GP-ID-005 y aceptó la [validación física en Android 13](evidence/gp-id-005/README.md#recorrido-físico-con-datos-sintéticos). La historia continúa en `Review`. Se mantienen las decisiones GP-DEC-040 a GP-DEC-049.

| ID | Estado | Decisión |
| --- | --- | --- |
| GP-DEC-040 | Aprobada | El correo institucional y OTP prueban el control del correo de forma independiente de la cuenta Google de acceso. |
| GP-DEC-041 | Aprobada | La aprobación automática requiere control demostrado del correo y una política institucional que acredite matrícula vigente. Los dominios mixtos y la evidencia insuficiente requieren revisión manual. |
| GP-DEC-042 | Aprobada | La vía directa de Google Workspace se posterga. |
| GP-DEC-043 | Aprobada | Un correo institucional no puede generar aprobaciones duplicadas entre cuentas. Los conflictos se gestionan sin revelar datos de otro titular. |
| GP-DEC-044 | Aprobada | La solicitud de revisión manual se admite sin subir documentos. Su decisión administrativa corresponde a GP-ID-006. |
| GP-DEC-045 | Aprobada | La vigencia universitaria es de seis meses calendario desde la aprobación, en hora de Lima, con ventana anticipada de renovación de 30 días. |
| GP-DEC-046 | Aprobada | Registrar avisos de vencimiento únicos a 30 y 7 días. Su envío efectivo corresponde a GP-ID-007. |
| GP-DEC-047 | Aprobada | El titular puede cancelar explícitamente su solicitud de correo pendiente. Tras confirmar su cancelación en el servidor, puede corregir el correo o elegir una revisión manual independiente. |
| GP-DEC-048 | Aprobada | La emisión exige `expectedVerificationId`. Usar `null` al iniciar y el ID de la solicitud pendiente al reenviar. Rechazar las operaciones desactualizadas antes de emitir. |
| GP-DEC-049 | Aprobada | Esperar 60 segundos desde la última emisión de la cuenta, incluso al cancelar o cambiar el correo. Conservar todas las cuotas acumuladas por cuenta, correo y origen. |

Dirección ratifica OTP criptográfico de seis dígitos, 10 minutos de vigencia, máximo cinco intentos por desafío, reenvío después de 60 segundos y máximo cinco emisiones por hora por cuenta y correo institucional. El código se persiste exclusivamente mediante HMAC ligado al desafío. El cambio de universidad reevalúa la verificación vinculada y los avisos en la misma transacción de perfil conforme a GP-DEC-036. La política de cambios de identidad y edad para evidencia manual se coordina en GP-ID-006. El acceso social sigue bloqueado.

**Producción pendiente.** Los valores de prueba de las cuotas agregadas y el correo simulado se limitan al alcance aprobado. Quedan por ratificar las cuotas operativas, la política de matrícula y normalización por dominio real, el tratamiento de aprobaciones históricas ante cambios de catálogo, el proveedor y los canales de entrega, la gestión de claves, la retención y el procedimiento y evidencia de revisión manual.

## Control de cambios

Prioridad de fuentes declarada por el paquete: decisiones explícitas del usuario y SRS vigente → ADR/contratos aprobados → repositorio y pruebas → Figma → tablero. Si falta una fuente, registrar la ausencia. El paquete original no contiene el SRS vigente; el SRS 0.1 aportado posteriormente conserva el estado de borrador y la aprobación específica de identidad descritos arriba.

Cada cambio posterior de stack, alcance o seguridad deberá registrar contexto, alternativas, consecuencias, migración y evidencia. Un ADR que sustituya una decisión aceptada debe enlazarla y actualizar su estado. Las pruebas y la aceptación de historias se registran por separado, con resultados verificables.
