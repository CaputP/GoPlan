# GoPlan — Documento 04: Modelo de datos de identidad

**Código:** GP-DAT-001 | **Versión:** 0.1 | **Fecha:** 2026-12-06\
**Estado:** GP-ID-002 aplica el subconjunto inicial de identidad. GP-ID-003 agrega los desafíos OAuth, GP-ID-004 la foto privada y GP-ID-005 la verificación universitaria sintética con cancelación. Las tablas y políticas de historias posteriores permanecen propuestas.\
**Ámbito:** M1 — Identidad y verificación.\
**Historias:** GP-REQ-001, GP-TECH-001, GP-DB-002 y GP-ID-001 (padre; desglose propuesto en SDD §10).\
**Fuentes:** GP-SRS-001 v0.1, GP-SDD-001 v0.1 §§3–10, GP-DEC-010–015, ADR-0008 y ratificación expresa de ADR-0010/0011 en Dirección y Arquitectura. Línea base documental conocida: main `e7031ad7c3b8255906d428a87792e287f081536e`.

## 1. Objetivo y alcance

Definir tablas, tipos, relaciones, restricciones y operaciones transaccionales para identidad con PostgreSQL. Mantener `pg`, PostGIS y el monolito modular NestJS. No crear tablas de Planes, mapa, participación ni chat; no recibir documentos reales ni activar OAuth real en esta entrega. Se conserva el modelo lógico de doce entidades del SDD, detallando las reglas físicas que Codex deberá contrastar con los contratos D05 antes de implementar. El modelo no certifica cumplimiento normativo.

Convenciones: **A** = decisión expresamente aceptada; **D** = especificación derivada de la decisión y propuesta para revisión; **P** = cuestión pendiente. El diseño físico, nombres de columnas, códigos internos, límites y políticas de colisión son D/P salvo indicación expresa.

## 2. Decisiones técnicas ratificadas

| ID | Decisión A | Alcance |
|---|---|---|
| ADR-0010 | node-pg-migrate, SQL versionado y permisos de migración separados de la API | Antes de tablas de producto; validar versión y compatibilidad en GP-DB-002; no ejecutar DDL al arrancar NestJS. |
| ADR-0011 | Sesión opaca persistida en PostgreSQL, revocable, sin Redis; inactividad de 24 h y vida absoluta de 7 días | Sin contraseña GoPlan (GP-DEC-013). GP-DEC-023 ratifica nueva autenticación al vencer y ausencia de refresh propio. |
| ADR-0012 | Desafíos OAuth de un solo uso y límites persistentes en PostgreSQL | GP-ID-003, GP-DEC-028–031. Las demás tablas de verificación mantienen el alcance del diseño original. |

Las decisiones se ratificaron en la conversación; los archivos ADR definitivos y su registro en GitHub aún deben integrarse. Se deben comprobar los números contra el índice vigente antes de incorporarlos. El SDD 0.1 describía estas decisiones como propuestas; su estado deberá actualizarse sin reescribir la evidencia histórica.

## 3. Modelo relacional

```mermaid
erDiagram
    USERS ||--|| GOOGLE_IDENTITIES : identifica
    USERS ||--o| PROFILES : tiene
    USERS ||--o| PROFILE_PHOTOS : conserva
    UNIVERSITIES ||--o{ UNIVERSITY_DOMAINS : define
    UNIVERSITIES o|--o{ PROFILES : declara
    USERS ||--o{ SESSIONS : autentica
    USERS ||--o{ VERIFICATIONS : solicita
    UNIVERSITIES o|--o{ VERIFICATIONS : corresponde
    VERIFICATIONS ||--o{ EMAIL_CHALLENGES : comprueba
    VERIFICATIONS ||--o{ VERIFICATION_EVENTS : registra
    VERIFICATIONS ||--o{ RENEWAL_NOTICES : programa
    USERS ||--o{ USER_ROLES : recibe
    USERS o|--o{ AUDIT_EVENTS : actua
```

La relación users–google_identities es 1:1 para las cuentas creadas en el MVP; la PK/FK y UNIQUE aseguran a lo sumo una identidad y la transacción de alta garantiza la existencia. Las cuentas eliminadas o anonimizadas requerirán una política de derechos aprobada; no se asume borrado en cascada. `reviewer_id`, `granted_by`, los actores de eventos y los destinatarios de auditoría son referencias adicionales a usuarios; actores automáticos pueden ser nulos y deben identificarse como sistema por un atributo explícito.

### 3.1 Convenciones físicas (D)

- Esquema candidato `goplan`; nombres en snake_case; PK UUID generadas en servidor/base mediante generador criptográfico; no confiar en IDs del cliente. `timestamptz` para instantes, `date` para fecha de nacimiento. UTC en tránsito y persistencia; reglas civiles en America/Lima.
- Tipos de estado: `text` con CHECK o catálogo controlado por migración, no textos libres de usuario. No usar índices parciales con `now()` ni CHECK dependiente del reloj. Evaluar vencimiento a partir del instante vigente.
- PK, FK y UNIQUE se declaran en la BD; restricciones entre tablas y transiciones se verifican en una transacción de servicio. Bloquear la fila de cuenta para cambios sensibles en orden consistente. Las longitudes y límites de texto siguientes son candidatos técnicos, no requisitos ya ratificados.
- `NN` significa NOT NULL; `NULL` significa opcional. Los campos de perfil obligatorio pueden ser nulos durante onboarding. `created_at` y `updated_at` son instantes del servidor; ningún cliente puede establecer estados, roles, digest, fechas de aprobación o vigencias.

## 4. Diccionario físico propuesto

### 4.1 users — cuenta administrativa

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| administrative_status | text | NN; enabled, suspended, deletion_requested, deleted |
| created_at | timestamptz | NN |
| updated_at | timestamptz | NN |

No guardar un `is_verified` editable, DNI, celular ni contraseña. Alta junto con identidad Google en una transacción. La suspensión o solicitud de eliminación bloquea operaciones sociales y aplica revocación de sesiones según el contrato. `deleted` representa solo un estado de transición/tombstone si se aprueba su conservación; no autoriza retener datos personales indefinidamente. La eliminación definitiva y la reutilización de identidad se resolverán conforme a la política de derechos (P).

### 4.2 google_identities — identidad externa

| Columna | Tipo | Regla |
|---|---|---|
| user_id | uuid | PK, FK users.id |
| provider | text | NN; CHECK provider = 'google' |
| subject | text | NN, no vacío; UNIQUE(provider, subject) |
| login_email | text | NN, privado; email validado por servidor |
| email_verified | boolean | NN; procede del token verificado |
| hosted_domain | text | NULL; solo claim hd validado; no prueba de matrícula |
| created_at | timestamptz | NN |
| updated_at | timestamptz | NN |

No persistir ID tokens de Google, access tokens ni refresh tokens. El correo no es identificador estable de cuenta y no se usa para fusionar identidades. Repetir acceso con el mismo `sub` actualiza información permitida sin sobrescribir perfil editable ni verificación aprobada por inferencia. Un correo cambiado obliga a reevaluar comprobaciones que dependían de ese correo; no invalidar una prueba independiente sin razón. No UNIQUE global de login_email: una coincidencia se trata como anomalía, no como autorización para fusionar cuentas.

### 4.3 profiles — perfil

| Columna | Tipo | Regla |
|---|---|---|
| user_id | uuid | PK, FK users.id |
| given_names | varchar(120) | NULL durante onboarding; no blanco al completar |
| family_names | varchar(120) | NULL durante onboarding; no blanco al completar |
| photo_ref | text | NULL durante onboarding; referencia opaca `photo:<uuid>` a la foto propia autorizada |
| university_id | uuid | NULL durante onboarding; FK universities.id |
| career | varchar(160) | NULL durante onboarding; no blanco al completar |
| birth_date | date | NULL durante onboarding; privada |
| semester | smallint | NULL; rango académico pendiente de catálogo |
| bio | varchar(500) | NULL; longitud propuesta |
| updated_at | timestamptz | NN |

Seis campos obligatorios cuentan correo de google_identities, nombres/apellidos como un concepto de identidad, foto, universidad, carrera y fecha. El servidor calcula la completitud con una foto propia autorizada y una universidad habilitada y visible en el entorno. GP-DEC-035–039 aprueban foto Google o propia, edición previa a verificación, catálogo dinámico, carrera como texto y privacidad del perfil. Los campos de nombres nulos se pueden prellenar individualmente a partir de los atributos Google firmados y validados conforme al límite del perfil. El prellenado usa la transacción de identidad y conserva los datos persistidos por el titular. La foto se guarda en la tabla privada de §4.14. Vista propia incluye correo y fecha. Nombre, fotografía, universidad y carrera se muestran en contextos autorizados. Los cambios sensibles requieren reevaluación de las verificaciones correspondientes en GP-ID-005/006. [ADR-0013](../../adr/ADR-0013-fotografias-privadas-perfil.md)

### 4.4 universities — catálogo

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| name | varchar(200) | NN |
| code | varchar(40) | NN, UNIQUE; identificador interno estable |
| enabled | boolean | NN; false por defecto hasta revisión |
| created_at | timestamptz | NN |
| updated_at | timestamptz | NN |

GP-ID-004 agrega `synthetic boolean NOT NULL DEFAULT false`. La migración versionada incorpora tres universidades sintéticas habilitadas y una deshabilitada, sin dominios. El servidor filtra las sintéticas en producción. Las universidades reales requieren validación antes de incorporarse al catálogo y los procesos de matrícula y revocación corresponden a sus historias.

### 4.5 university_domains — política de dominio

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| university_id | uuid | NN, FK universities.id |
| domain | text | NN, UNIQUE; forma canónica del dominio exacto |
| enabled | boolean | NN; false por defecto |
| eligibility_policy | text | NN; student_only, mixed, manual_only (D) |
| updated_at | timestamptz | NN |

Comparar dominio exacto normalizado, no coincidencias por sufijo ni comodines. Dominios compartidos entre instituciones requieren revisión del catálogo, no aprobación automática. Política `student_only` requiere evidencia institucional de que el dominio sirve a estudiantes elegibles y método de vigencia acordado. `mixed` y `manual_only` no conceden aprobación automática. No deducir matrícula de `hd` o `email_verified`.

### 4.6 sessions — sesiones propias (ADR-0011 A)

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | NN, FK users.id |
| token_digest | bytea | NN, UNIQUE; CHECK octet_length = 32 |
| scope | text | NN; normal o restricted (D; contrato de soporte pendiente) |
| created_at | timestamptz | NN |
| last_seen_at | timestamptz | NN |
| absolute_expires_at | timestamptz | NN |
| revoked_at | timestamptz | NULL |
| revoke_reason | text | NULL; código controlado |

Token opaco aleatorio de al menos 256 bits; digest SHA-256 del token (no de una contraseña), no token en claro en BD. Válida si no revocada, ahora < last_seen_at + 24 h y ahora < absolute_expires_at. Al crear, last_seen_at = created_at y absolute_expires_at = created_at + 7 días (168 h). Validar antes de actualizar; no revivir expiradas. Actualizar última actividad exitosa con control transaccional y `GREATEST` para evitar retrocesos; si se optimiza frecuencia, documentar y probar efecto sobre inactividad. Restricciones temporales estáticas: last_seen_at >= created_at, absolute_expires_at > created_at. La autorización comprueba cuenta, alcance y verificación en cada operación protegida. No hacer de `scope` un permiso de negocio independiente. Logout revoca sesión actual; suspensión/eliminación revoca las aplicables y el soporte restringido requiere procedimiento aprobado. No incluir digest en DTO, logs o auditoría.

### 4.7 verifications — solicitudes y decisiones independientes

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | NN, FK users.id |
| type | text | NN; university, age |
| method | text | NN; google_workspace, institutional_email, manual |
| university_id | uuid | FK universities.id; NN para university; NULL para age |
| institutional_email | text | NULL; privado; solo cuando corresponda a prueba institucional |
| institutional_email_key | text | NULL; clave de comparación privada para los dominios sintéticos con normalización definida en ADR-0014 |
| status | text | NN; pending, approved, rejected, cancelled, superseded, revoked |
| requested_at | timestamptz | NN |
| decided_at | timestamptz | NULL |
| expires_at | timestamptz | NULL; NN para aprobación universitaria, NULL para edad |
| reviewer_id | uuid | NULL, FK users.id; obligatorio en decisión manual |
| reason_code | text | NULL; obligatorio en rechazo/revocación según contrato |
| ended_at | timestamptz | NULL; instante de cancelación/sustitución/revocación |

La expiración es **estado efectivo calculado**, no una mutación imprescindible para denegar acceso. La BD conserva el resultado histórico. Solo una solicitud pendiente por `(user_id,type)`; solo una aprobación no sustituida/revocada por `(user_id,type)`. Usar índices únicos parciales sobre status='pending' y status='approved'; al renovar, cerrar aprobación anterior como superseded y aprobar nueva dentro de la misma transacción. Una renovación pendiente no cancela aprobación vigente. Los eventos conservan historial de las decisiones aunque cambie el estado de la fila. Una aprobación vencida sigue siendo histórica; su estado calculado es expired, y no habilita operaciones. No permitir aprobación por el propio usuario; `reviewer_id <> user_id` cuando no nulo. Edad solo `manual`; universidad puede usar cualquiera de los tres métodos conforme a política. No guardar documento, DNI, imagen, biometría ni texto libre de evidencia. La verificación manual y la auditoría se confirman juntas.

GP-DEC-043 ratifica impedir aprobaciones duplicadas por correo institucional. Se usa clave de comparación canónica privada bajo índice único parcial sobre aprobaciones universitarias. Una coincidencia histórica de otra cuenta requiere resolución autorizada; el servicio serializa la comprobación y preserva el historial. La política de los dominios sintéticos y la futura normalización institucional se describen en ADR-0014. La revisión presencial/remota, evidencia admisible y plazo de retención siguen P.

**Cancelación del titular (GP-DEC-047).** Bajo bloqueo de cuenta, la solicitud universitaria propia de método `institutional_email` pasa de `pending` a `cancelled` con `ended_at` y `reason_code = USER_CANCELLED`. En la misma transacción se invalidan todos sus desafíos sin consumir aún válidos y se registra un único evento de usuario `cancelled` con origen, destino, hora y motivo. El historial conserva los intentos. No se modifica una aprobación previa, su vencimiento ni sus avisos. Repetir esta cancelación no genera otra transición. El estado efectivo se vuelve a calcular con el historial restante.

### 4.8 verification_events — historial de revisión

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| verification_id | uuid | NN, FK verifications.id |
| actor_id | uuid | NULL, FK users.id |
| actor_kind | text | NN; user, reviewer, system |
| action | text | NN; catálogo de transiciones |
| previous_status | text | NULL |
| new_status | text | NN |
| occurred_at | timestamptz | NN |
| reason_code | text | NULL |

Append-only para rol de ejecución: INSERT/SELECT limitados, sin UPDATE/DELETE ordinarios. Retención/eliminación autorizada fuera de la API y conforme a política pendiente. Registrar decisiones, cambios y revocación, no datos de evidencia. Motivo comunicable propio distinto de anotaciones internas; no añadir texto sensible libre por defecto.

### 4.9 email_challenges — comprobación de control del correo

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| verification_id | uuid | NN, FK verifications.id |
| email | text | NN, privado |
| code_digest | bytea | NN; HMAC con clave de servidor, no hash simple de 6 dígitos |
| created_at | timestamptz | NN |
| expires_at | timestamptz | NN |
| attempts | smallint | NN, 0–5 |
| consumed_at | timestamptz | NULL |
| invalidated_at | timestamptz | NULL |
| delivery_status | text | NN; dispatching, accepted, uncertain, failed |

Ligado a solicitud y titular; un desafío activo por solicitud (índice parcial sobre consumed_at/invalidated_at nulos, invalidar previo incluso si vencido antes de reemitir). Valores ratificados: 6 dígitos, 10 minutos, máximo 5 intentos, 60 s entre envíos. La BD comprueba vigencia fija, número de intentos y exclusión mutua de consumo/invalidez. Verificar vigencia y titular, incrementar intento fallido y consumir éxito en transacción; persistir el contador aunque el intento sea rechazado. No reiniciar límites de abuso mediante reenvío. HMAC de 32 bytes ligado a identificador del desafío y código; clave fuera de repositorio. El estado de entrega distingue aceptación simulada, incertidumbre y fallo conocido sin exponer credenciales. No retornar código por API ni loguear correo/código/digest.

GP-DEC-048 usa el ID de `verifications` como precondición de escritura. `expectedVerificationId` pertenece al contrato HTTP y no requiere otra columna. Por GP-DEC-049, la última emisión se calcula sobre todos los desafíos universitarios del titular, incluidas solicitudes cerradas y entregas fallidas. Sumar 60 s a la última fecha de creación determina el primer instante posible de nueva emisión. Las cuotas acumuladas por cuenta, correo y origen siguen aplicándose. Invalidar el desafío o completar una entrega tardía no borra la reserva. Se reutiliza `university_v1` sin cambiar migraciones aplicadas ni privilegios.

### 4.10 user_roles — asignación administrativa

| Columna | Tipo | Regla |
|---|---|---|
| user_id | uuid | FK users.id, parte de PK |
| role | text | parte de PK; códigos de capacidad aprobados |
| granted_at | timestamptz | NN |
| granted_by | uuid | NULL, FK users.id; alta inicial controlada |

PK `(user_id,role)`. Roles propuestos reviewer, role_admin, moderator; política de asignación y separación de funciones pendiente. La ausencia de fila equivale a no concedido. Concesión/retiro auditado; nunca por dominio Google o dato del cliente. El rol de revisor no implica administrador de roles ni permisos generales sobre otros usuarios. No autoaprobación. El alta inicial se hace por mecanismo operativo autorizado, no endpoint de registro. No habilitar revisión real antes de aprobar autenticación reforzada y procedimiento de roles.

### 4.11 audit_events — auditoría transversal

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| actor_id | uuid | NULL, FK users.id |
| actor_kind | text | NN; sistema o humano autorizado |
| target_user_id | uuid | NULL, FK users.id |
| action | text | NN, código controlado |
| occurred_at | timestamptz | NN |
| outcome | text | NN, código controlado |
| correlation_id | uuid | NULL; correlación sin datos personales |

Eventos de concesión/revocación de rol, suspensión, eliminación solicitada, cambio sensible y decisiones operativas. Append-only para API; acceso de lectura mínimo según rol. No tokens, digest, correos, fechas de nacimiento, documentos ni payloads arbitrarios. La política de anonimización/purga y respaldos es P. No usar auditoría como sustituto de una futura cola de atención de derechos; la solicitud de eliminación de M1 se registra como estado y evento, el procedimiento completo y sus plazos requieren decisión posterior.

### 4.12 renewal_notices — avisos de vigencia

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| verification_id | uuid | NN, FK verifications.id |
| offset_days | smallint | NN; CHECK IN (30,7) |
| status | text | NN; scheduled, processing, sent, cancelled, failed |
| scheduled_at | timestamptz | NN |
| sent_at | timestamptz | NULL |
| attempts | integer | NN, >= 0 |
| lease_until | timestamptz | NULL; recuperación de trabajo interrumpido (D) |

UNIQUE(verification_id,offset_days). Crear avisos al aprobar universidad; cancelar los obsoletos al sustituir/revocar. El vencimiento nunca depende de que el aviso se envíe. Transacción de selección/reserva y clave idempotente de proveedor si disponible; los reintentos de red no garantizan entrega exactamente una vez sin soporte externo. Canal y proveedor pendientes. No enviar PII ni evidencia en notificaciones; política de retry y recuperación de procesamiento en D05/D06.

### 4.13 Desafíos de autenticación Google (ADR-0012 A)

La migración de GP-ID-003 agrega dos tablas a `goplan_data`.

| Tabla | Columnas y reglas |
|---|---|
| `google_auth_challenges` | `nonce_digest bytea` (PK, 32 bytes), `verifier_digest bytea` (32 bytes), `expires_at timestamptz`. Índice por vencimiento para limpieza. |
| `google_auth_rate_windows` | PK `(operation, source_digest, window_start)`, operación `issue` o `exchange`, digest de origen de 32 bytes o `bytea` vacío para el contador global, instante de inicio de ventana y `attempts` entre 1 y 60. Índice por inicio de ventana para limpieza. |

Solo se guardan digests SHA-256 del nonce y del verificador. El consumo elimina la fila si coinciden ambos digests y el desafío está vigente. PostgreSQL confirma esa eliminación en la misma transacción que los cambios de identidad y la sesión. Los contadores se reservan en una transacción propia para que un canje admitido por cuota cuente aunque después falle. Cada emisión elimina hasta 100 desafíos vencidos. Una reserva aceptada elimina hasta 100 ventanas anteriores al minuto previo. El migrador conserva DDL y `goplan_app` recibe los permisos de datos requeridos por el protocolo. [ADR-0012](../../adr/ADR-0012-proteccion-replay-oauth.md)

### 4.14 Fotografías de perfil (ADR-0013 aceptado para el MVP)

La migración de GP-ID-004 amplía el esquema mediante `google_identities.google_photo_url text` (candidato privado de atributo firmado, ≤1024 caracteres), la marca sintética de universidades y la tabla `goplan_data.profile_photos`.

| Columna | Tipo y restricción |
| --- | --- |
| user_id | uuid, PK y FK users.id. Una foto actual por titular. |
| id | uuid, NN y UNIQUE. Identificador opaco que cambia al sustituir la foto. |
| content | bytea, NN, entre 1 y 1048576 bytes. JPEG normalizado por la API. |
| source | text, NN, CHECK google o custom. |
| updated_at | timestamptz, NN. |

El candidato Google se obtiene únicamente de claims previamente validados. La foto propia o importada se normaliza fuera de los bloqueos de la base y se guarda tras comprobar sesión y titularidad. La sustitución y la actualización de `profiles.photo_ref` se ejecutan en la misma transacción. `goplan_app` recibe SELECT y permisos de inserción y actualización limitados a las columnas requeridas. La gestión de DDL corresponde al migrador. El índice de catálogo por `(name, id)` con collation C para filas habilitadas soporta la paginación estable. [ADR-0013](../../adr/ADR-0013-fotografias-privadas-perfil.md)

### 4.15 Incremento de verificación universitaria (GP-ID-005)

La migración `university_v1` implementa las tablas `verifications`, `verification_events`, `email_challenges`, `renewal_notices` y `university_verification_rate_events`, y añade cuatro dominios sintéticos a `university_domains`. Las restricciones de estado, FK, fechas, digest, índices únicos parciales y permisos de columna se verifican en el esquema efectivo. `goplan_app` puede insertar eventos y leerlos, con UPDATE/DELETE denegados. Los permisos de decisión de revisor se reservan para GP-ID-006. Los avisos se registran y cancelan en transacción; su procesamiento se difiere a GP-ID-007.

El ledger persistente `university_verification_rate_events` contiene `id uuid`, `operation` (`issue`, `confirm`, `manual`), `account_digest bytea` de 32 bytes, `email_digest bytea` de 32 bytes o null, `origin_digest bytea` de 32 bytes y `occurred_at timestamptz`. Los índices por operación, digest e instante soportan las cuotas de ventana móvil y la limpieza por fecha. Los bloqueos de cuota se adquieren en orden estable. Los digests se usan únicamente para control de abuso. Los límites adicionales de desarrollo/pruebas y la política de renovación están en [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md).

## 5. Índices e integridad

| Tabla | Restricción/índice candidato | Propósito |
|---|---|---|
| google_identities | UNIQUE(provider,subject), PK(user_id) | Identidad estable, concurrencia |
| profiles | PK(user_id), INDEX(university_id) | Perfil único y FK |
| university_domains | UNIQUE(domain), INDEX(university_id) | Política exacta |
| sessions | UNIQUE(token_digest), INDEX(user_id,revoked_at), INDEX(absolute_expires_at) | Consulta/revocación y limpieza |
| verifications | UNIQUE(user_id,type) WHERE status='pending'; UNIQUE(user_id,type) WHERE status='approved' | Evitar pendientes y aprobaciones duplicadas |
| verifications | UNIQUE(institutional_email_key) WHERE type='university' AND status='approved' AND institutional_email_key IS NOT NULL | Colisiones de correo, sin fusión (GP-DEC-043) |
| verifications | INDEX(user_id,type,requested_at DESC), INDEX(status,requested_at), INDEX(university_id), INDEX(reviewer_id) | Historial, cola y referencias |
| verification_events | INDEX(verification_id,occurred_at,id), INDEX(actor_id) | Historial ordenado |
| email_challenges | UNIQUE(verification_id) WHERE consumed_at IS NULL AND invalidated_at IS NULL | Desafío no sustituido único |
| user_roles | PK(user_id,role), INDEX(granted_by) | Autorización y referencias |
| audit_events | INDEX(actor_id,occurred_at), INDEX(target_user_id,occurred_at) | Auditoría de actor/destinatario |
| renewal_notices | UNIQUE(verification_id,offset_days), INDEX(status,scheduled_at) | Deduplicación y cola |

Usar FK RESTRICT/NO ACTION por defecto; no borrar histórico automáticamente. La política definitiva de derechos puede exigir anonimización o eliminación y debe especificar cómo romper/reemplazar referencias. No usar índices de auditoría como sustituto de política de retención. Evitar índices redundantes y medir planes de consulta con datos sintéticos antes de ajustar. No crear índices espaciales: M1 no tiene coordenadas.

## 6. Estados efectivos y transacciones

### 6.1 Elegibilidad

`socialEligible = administrative_status == enabled AND profileComplete AND universityApprovalValid AND ageApprovalValid`.

- `profileComplete`: seis datos requeridos según SRS, no flag suministrado por cliente.
- Universidad: aprobación del tipo university coherente con universidad actual, no revocada/sustituida, instante actual estrictamente anterior al vencimiento; evaluación de cambios de dominio/evidencia conforme a política. Edad: aprobación manual correspondiente a la identidad y fecha vigentes, no revocada/sustituida, 18 cumplidos. Ninguna aprobación por separado habilita acceso social.
- GP-DEC-045 aprueba la renovación cada seis meses calendario desde la aprobación en America/Lima y la ventana anticipada de 30 días. Se conserva la hora local y se ajusta al último día del mes si no existe el día original. El instante final se expresa en UTC. Probar 31 de agosto y años bisiestos. Edad usa fecha civil local; tratamiento exacto del cumpleaños del 29 de febrero en año no bisiesto pendiente de ratificación jurídica/producto; usar evaluación conservadora de pruebas hasta resolver, no afirmar regla legal.
- Perfil completo pendiente: mapa reducido autorizado por GP-DEC-014, sin identidad de participantes ni coordenadas exactas, solo en M2. Menor confirmado, perfil incompleto, rechazado/vencido: regla detallada de mapa aún P; denegar por defecto cualquier permiso no resuelto. No implementar mapa en M1. Suspendido/eliminado no tiene permisos sociales. Soporte/derechos por canal seguro aun sin sesión social.

### 6.2 Operaciones atómicas

| Operación | Cambios y controles |
|---|---|
| Alta con Google | Validar el token y su nonce firmado; eliminar el desafío vigente con el digest del verificador; resolver `sub` y persistir cuenta y sesión en la misma transacción. Un conflicto de identidad solo permite un reintento transaccional acotado. |
| Editar perfil sensible | Bloquear cuenta, comprobar autorización y campos permitidos; reevaluar verificaciones afectadas y registrar eventos según política aprobada. |
| Crear solicitud | Bloquear cuenta; verificar rol, perfil y tipo; respetar pendiente única; no modificar aprobación anterior vigente. |
| Decisión manual | Bloquear cuentas solicitante/revisor en orden estable y fila de solicitud; revalidar rol y estado, no autoaprobación, comprobar edad o evidencia autorizada y coherencia con perfil; transición y auditoría juntas. |
| Confirmar código | Bloquear cuenta, solicitud y desafío; comprobar titular, vigencia, contador, política de dominio y no duplicidad; consumir o registrar fallo; aprobar solo si todos los requisitos se cumplen. |
| Renovación aprobada | Sustituir aprobación anterior, aprobar nueva, registrar eventos, generar avisos 30/7 y cancelar los anteriores en misma transacción. |
| Revocar/suspender | Actualizar estado y auditar; revocar sesiones aplicables; no ampliar permisos por caché; en futuras operaciones sociales revalidar estado bajo el mismo protocolo de bloqueo. |
| Logout | Revocación idempotente de la sesión aplicable; nunca revocar otra cuenta por ID suministrado. |

Los servicios deben usar un solo cliente `pg` adquirido del pool para BEGIN/COMMIT/ROLLBACK y devolverlo incluso en fallo. No usar `pool.query` independiente para los pasos de una transacción. SQL parametrizado; los nombres de columnas/ordenamiento permitidos se seleccionan de allowlist fija. Los fallos de persistencia no deben conceder acceso. Locks con tiempos acotados y retry solo para conflictos transitorios conocidos; no repetir efectos externos sin idempotencia.

## 7. Estrategia de migraciones y privilegios (ADR-0010)

Mantener `infrastructure/init/` como bootstrap de PostGIS/rol de aplicación ya existente; no convertirlo en migraciones de producto ni reescribir scripts ejecutados. GP-DB-002 deberá validar `node-pg-migrate` con Node 24.18.0, pg 8.23.1 y PostgreSQL/PostGIS de la base vigente, versiones exactas y lockfile antes de instalar. No se han comprobado compatibilidades en esta entrega.

| Rol | Privilegios propuestos |
|---|---|
| Operador/admin de BD | Preparación controlada de esquema, roles, permisos, backup/restauración. No se usa en NestJS. |
| goplan_migrator (nombre D) | Propietario del esquema o rol habilitado para DDL del esquema de producto e historial; no superuser ni credencial de ejecución de API. |
| goplan_app | CONNECT/USAGE y permisos explícitos mínimos por tabla/operación; sin DDL, sin privilegios sobre historial de migraciones; sin UPDATE/DELETE ordinario de eventos append-only. |

Control de search_path y referencias calificadas; revisar PUBLIC y default privileges sin romper PostGIS. Separar credenciales de migración y ejecución, no usar contraseña de operador en app. Ejecutar migraciones explícitas con locking e historial, fail fast ante error, transacciones donde sean compatibles. `backend/migrations/` con nombres ordenados e inmutables tras aplicación. GP-DB-002 primero prueba el mecanismo sin tablas de negocio, en esquema de prueba aislado. La migración inicial de identidad es posterior a D04/D05/SDD aceptados y habilitación de alcance.

Orden físico candidato (no archivos aplicados): (1) esquema/roles/historial, (2) users/google_identities/universities/domains/profiles/sessions, (3) verifications/events/challenges, (4) roles/audit/notices, (5) grants/índices y comprobaciones de esquema. Dividir por historia y revisar DDL final. Mantener `/health` y contrato `/ready`; diseñar readiness del esquema requerido antes de tráfico de negocio. No `down -v` en datos existentes; migraciones destructivas requieren revisión, copia y restauración verificada. En producción preferir corrección hacia adelante y cambios compatibles. No aplicar cambios al iniciar API ni por HTTP.

## 8. Seguridad, datos y operación real

| Clasificación | Ejemplos | Control |
|---|---|---|
| Identidad visible autorizada | Nombre limitado, foto, universidad, carrera, opcionales | DTO separado, no mapa reducido, reglas de visibilidad pendientes |
| Privado | Correo, fecha de nacimiento, identificador Google, estados de revisión | Acceso propio/administrativo mínimo, cifrado en tránsito, controles de almacenamiento/backup |
| Credencial | Token opaco, digest, código/HMAC | Token en almacenamiento seguro móvil; solo digest servidor, nunca en logs; claves fuera de Git |
| Evidencia personal | Documento de identidad o matrícula | No persistir ni subir en esta etapa; modalidad, datos admisibles y eliminación sujetos a aprobación |
| Auditoría | Identificadores, instante, código de acción/resultado | Permisos mínimos, append-only para aplicación, retención definida antes de operar |

Datos sintéticos únicamente hasta acordar catálogo, dominios, procedimiento de revisión, roles administrativos, retención, derechos y condiciones de Google Workspace. Revisar obligaciones de protección de datos señaladas en SRS; ningún control aquí demuestra cumplimiento por sí solo. El acceso físico y lógico a BD, logs, backups, medios y ambientes es parte de la evaluación. No mostrar información privada por error HTTP o endpoints de diagnóstico.

## 9. Pruebas de aceptación del diseño físico (D06 detallará ejecución)

| Caso | Resultado esperado | Trazabilidad |
|---|---|---|
| Dos altas simultáneas mismo sub | Una cuenta, una identidad; sin filas huérfanas | RF-ID-001–002 |
| Correo coincidente con distinto sub | No fusionar cuentas | RF-ID-002 |
| Perfil incompleto; opcionales omitidos | Incompleto cuando falta obligatorio, completo si faltan solo opcionales | RF-ID-003–004 |
| Dominio inválido, mixto, Gmail | No aprobación automática | RF-ID-005–007 |
| Dos solicitudes concurrentes por tipo | Una pendiente; error controlado en otra | RF-ID-007–012, RNF-ID-005 |
| Revisor ajeno sin permiso o autoaprobación | Rechazo sin cambio de estado | RF-ID-017–018 |
| 17 años, día exacto de 18, fecha incongruente | No aprobación bajo umbral; aceptación con evidencia válida en límite | RF-ID-008–010 |
| Renovación pendiente, aprobación previa vigente | Acceso conforme a aprobación previa | RF-ID-015 |
| Instante exacto del vencimiento universitario | No elegible sin depender de tarea periódica | RF-ID-014–015 |
| Dos confirmaciones del mismo código | A lo sumo una exitosa | RNF-ID-005 |
| Código inválido repetido y reenvío | Contador persistente, límites efectivos | RNF-ID-005 |
| Sesión revocada/24h/7d | Denegada al alcanzar límite; no revivir | RF-ID-019, ADR-0011 |
| Rol eliminado/suspensión concurrente | Sin operación sensible autorizada por estado obsoleto | RF-ID-014,017, RNF-ID-002 |
| Renovación y reintento de aviso | Dos offsets únicos, antiguos cancelados | RF-ID-016 |
| Operación fallida a mitad de transacción | Rollback coherente; no decisión sin auditoría | RF-ID-018 |
| Consulta de perfil ajeno o mapa reducido | No PII/identidad/ubicación no autorizada | RF-ID-013–014, RNF-ID-004 |
| Migraciones desde cero y upgrade existente, repetición, ejecución concurrente, fallo | Historial correcto, sin pérdida de datos, rollback y lock comprobados | ADR-0010 |
| Con rol app intentar DDL y alterar auditoría | Denegación por permisos | ADR-0010, RNF-ID-002 |
| Inspección logs/BD y CI | Sin credenciales ni documentos reales | RNF-ID-003–004,008 |

No hay DDL ejecutado, pruebas realizadas ni cambio de repositorio en este diseño. Las pruebas propuestas se verifican después con CI y entorno aislado real de PostgreSQL/PostGIS.

## 10. Pendientes y siguiente entrega

1. D05: DTO, validaciones exactas, formato de errores, autenticación/sesión, endpoints de verificación, idempotencia, límites, autorización por operación y política de concurrencia. Ratificar las propuestas derivadas antes de implementar.
2. D06: casos reproducibles de API, SQL, permisos, Flutter y evidencia CI/Android.
3. D07: historias con dependencias, GP-ID-001 como padre; GP-DB-002 como primera entrega habilitante, no crear tablas de negocio en ese ticket.
4. Ratificar catálogo universitario, prueba de matrícula, modalidad de revisión manual de edad y universidad, política de datos/evidencias, fotos, derechos y alta de roles. Sin manejo real de datos mientras estén pendientes.
5. Acordar habilitación parcial de GP-REQ-001/GP-TECH-001 para M1 sintético, conservando el cierre global de M0 pendiente. Registrar los dos ADR aceptados y actualizar SDD/SRS/matriz/backlog; no marcar Done por documentación.

**Estado final:** D04 elaborado para revisión. El modelo físico no modifica el stack, no instala dependencias y no acredita implementación. Las decisiones técnicas A son las ratificadas en conversación; todo detalle D/P requiere revisión y contratos antes de programar.

## Procedencia y ajustes editoriales de integración

Fuente: `GoPlan_M1_Paquete_Documental_v0.1.zip`, entrada `GoPlan_D04_Modelo_de_Datos_M1_v0.1.md`; instrucciones de consolidación: `LEEME_CODEX.md`. Incorporación documental del 2026-12-07, sin sustituir D02 integrado.

[SRS vigente](../../requirements/SRS.md) · [SDD](SDD.md) · [D04](DATA_MODEL.md) · [D05](API_CONTRACTS.md) · [D06](TEST_PLAN.md) · [D07](IMPLEMENTATION_BACKLOG.md) · [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) · [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md)

Se conservan versión, fecha, identificadores y estado propuesto del original. Se aclara ausencia de refresh propio como D conforme a D06 §14; en D04 se evita extender la columna de decisión A a ese detalle. La incorporación documental original no ejecutó SQL ni pruebas. GP-DEC-035–039 y ADR-0013 cubren la fotografía de perfil. GP-DEC-040–049 y ADR-0014 actualizan OTP, cancelación, calendario y avisos. Workspace queda diferido. Los roles y el procedimiento de revisión permanecen pendientes.

Se conservan las puertas G0–G4 de D07: integrar documentos no autoriza implementación ni datos reales y no cierra GP-REQ-001, GP-TECH-001 ni M0/M1. Los comentarios sobre futuras entregas reflejan la secuencia de elaboración original; los enlaces anteriores señalan sus documentos complementarios en esta consolidación.
