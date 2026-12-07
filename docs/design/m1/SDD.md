# GoPlan — Documento 03: Diseño de software (SDD)

**Código:** GP-SDD-001 | **Versión:** 0.1 | **Fecha:** 2026-12-06\
**Estado:** Propuesta técnica para revisión; no autoriza implementación ni manejo de datos reales.\
**Alcance:** M1 — Identidad y verificación.\
**Historias:** GP-REQ-001, GP-TECH-001 y GP-ID-001 (historia padre).\
**Línea base:** [main e7031ad](https://github.com/CaputP/GoPlan/commit/e7031ad7c3b8255906d428a87792e287f081536e), [SRS v0.1 (D02)](../../requirements/SRS.md), ADR-0001 a ADR-0009, GP-DEC-010 a GP-DEC-015.

**Consolidación editorial:** 2026-12-07, desde `GoPlan_SDD_M1_v0.1.md` del paquete `GoPlan_M1_Paquete_Documental_v0.1.zip`, siguiendo su `LEEME_CODEX.md`. Se conserva la fecha de elaboración original. El paquete acredita la aceptación en conversación de [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) y [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md); no aporta una fecha distinta de aprobación. Los demás detalles son **D** (derivados para revisión) o **P** (propuestas/pendientes), salvo decisiones **A** expresamente ratificadas.

Documentos relacionados: [D04 — Modelo de datos](DATA_MODEL.md), [D05 — Contratos REST](API_CONTRACTS.md), [D06 — Plan de pruebas](TEST_PLAN.md) y [D07 — Backlog y puertas G0–G4](IMPLEMENTATION_BACKLOG.md).

## 1. Objetivo y límites

Transformar los requisitos de identidad en un diseño modular, verificable y compatible con la base Flutter/NestJS/PostgreSQL existente. Mantener las decisiones de producto ratificadas: Google como único acceso, seis campos obligatorios del perfil, verificación universitaria híbrida semestral, verificación manual de edad (18 cumplidos) y descubrimiento limitado antes de completar ambas verificaciones. No sustituir el SRS ni considerar resueltas por inferencia las preguntas pendientes.

No incluye implementación de mapa, Planes, participación, chat, moderación integral, despliegue público ni procesamiento de documentos reales. El catálogo real de universidades, la revisión de evidencias, el canal de avisos y las decisiones de privacidad siguen sujetos a revisión. M0 no está cerrado. Para iniciar código de M1 con datos ficticios se requiere autorización explícita de habilitación parcial de GP-REQ-001/GP-TECH-001, aceptación del alcance de identidad y los ADR técnicos pertinentes. La operación real tiene una puerta de aceptación independiente.

## 2. Contexto y arquitectura

```mermaid
flowchart TD
  F[Flutter Android] -->|Autenticación| G[Google Identity]
  F -->|HTTPS REST: ID token para intercambio| A[Auth]
  F -->|Sesión GoPlan| U[Users]
  F -->|Sesión GoPlan| V[Verification]
  A --> G
  A --> Z[Authorization]
  U --> Z
  V --> Z
  V --> C[Universities]
  V --> T[Audit]
  A --> D[(PostgreSQL/PostGIS)]
  U --> D
  V --> D
  C --> D
  T --> D
  Z --> D
  R[Revisor autorizado: interfaz operativa futura] -->|HTTPS + rol explícito| V
```

El backend es el único responsable de emitir sesiones GoPlan, calcular elegibilidad, aplicar permisos y persistir datos. Flutter nunca conecta con PostgreSQL ni contiene secretos del servidor. Google autentica una cuenta; no certifica identidad civil, edad ni matrícula activa. Mantener los endpoints /health y /ready vigentes; un despliegue de identidad deberá comprobar además el estado del esquema requerido antes de aceptar tráfico de negocio.

### 2.1 Módulos propuestos

| Módulo NestJS | Responsabilidad | Dependencias y límites |
|---|---|---|
| Auth | Intercambio de ID token, creación y revocación de sesiones GoPlan | Adaptador Google, Users, Database; sin contraseña propia |
| Users | Cuenta, perfil propio, completitud y modificación controlada | Database; no puede concederse verificación ni rol |
| Universities | Catálogo habilitado y dominios con política explícita | Database; no deduce matrícula de un sufijo de correo |
| Verification | Solicitudes, desafíos de correo, decisiones manuales, vigencias | Users, Universities, Audit, Database; no concede permisos administrativos |
| Authorization | Contexto de sesión, roles, elegibilidad y permisos por operación | Lee estados vigentes en servidor; sin dependencia de la UI |
| Audit | Eventos de revisión y cambios sensibles, minimizados | Database; registros append-only para la aplicación, sin tokens ni copias de documentos |
| Database | Pool pg, consultas parametrizadas, transacciones | Evolución del servicio actual, que solo implementa readiness; preservar cierre y límites |

Evitar dependencias circulares: Auth consume un servicio de identidad; Verification actualiza estados transaccionalmente; Authorization consulta una vista lógica de estados y roles. Los módulos exponen servicios/contratos, no repositorios ajenos. No añadir ORM, Redis, microservicios ni Firebase Authentication por defecto.

### 2.2 Organización Flutter propuesta

- `lib/features/auth/`: presentación de acceso, adaptador Google, repositorio de sesiones y estado Riverpod.
- `lib/features/profile/`: formulario de perfil, DTO y repositorio.
- `lib/features/verification/`: estados, solicitudes y renovación; no captura de documentos hasta aprobar su modalidad.
- `lib/core/security/`: interfaz para almacenamiento seguro y manejo del ciclo de sesión.
- `lib/core/network/`: conservar Dio y errores tipados; añadir encabezado Bearer solo para el API propio, sin redirecciones que filtren credenciales.
- `lib/app/`: router según estado obtenido del backend. Rutas propuestas: acceso, completar perfil, verificación, inicio y soporte. El bloqueo de navegación es UX, no seguridad.

Conservar el tema, marca y componentes actuales. Revisar el Figma oficial antes de implementar pantallas; se requieren estados de rechazo, vencimiento, cancelación de Google, error de red y soporte. La sesión restaurada debe consultar estado actual del servidor antes de habilitar acciones; ante fallo de red, no asumir elegibilidad.

## 3. Autenticación y sesiones — decisión ADR-0011 y diseño derivado

### 3.1 Intercambio de identidad

1. Flutter usa el plugin oficial `google_sign_in` (candidato; validar versión, plataforma y configuración antes de instalar). Solicita únicamente identidad básica; no acceso a Gmail, Drive o contactos.
2. Google devuelve un ID token destinado al cliente servidor de GoPlan. Flutter lo envía exclusivamente al endpoint de intercambio, por HTTPS en producción. Nunca lo usa como sesión permanente de GoPlan.
3. NestJS valida criptográficamente el token mediante una biblioteca oficial de Google (candidata `google-auth-library`); firma y claves vigentes, emisor permitido, audiencia exacta autorizada, expiración y `sub` no vacío. Validar `azp` cuando proceda según el flujo. No confiar en datos de perfil enviados separadamente por Flutter. Evaluar protección de replay y nonce según capacidades documentadas del SDK/flujo elegido antes de producción; pruebas de reintentos, tokens robados/expirados y audiencia incorrecta. No aceptar un token de un cliente ajeno.
4. Resolver la identidad por `(provider='google', subject=sub)` en transacción con restricción única. Normalizar el emisor Google validado. No fusionar ni transferir cuentas por coincidencia de correo. Si cambia el correo, comprobar efectos sobre la verificación universitaria y no trasladar una verificación a otra identidad por inferencia. Si faltan campos básicos, permitir completarlos.
5. Emitir sesión propia de GoPlan; devolver estado de perfil, verificaciones y capacidades actuales. La autenticación nunca aprueba automáticamente la edad ni un dominio universitario mixto.

### 3.2 Elección de sesión

| Alternativa | Evaluación |
|---|---|
| Token Google en cada petición | Acopla permisos internos a identidad externa, difícil revocación propia; descartada como propuesta |
| JWT propio + refresh rotatorio | Útil a escala, pero revocación inmediata requiere estado adicional y más complejidad |
| Sesión opaca persistida en PostgreSQL | Aceptada en ADR-0011; revocación inmediata y estado central sin Redis |

Decisión **A** de ADR-0011: sesión opaca persistida en PostgreSQL, revocable inmediatamente, con **24 h de inactividad y 7 días de vida absoluta**, después de los cuales se requiere nueva autenticación. La aprobación no se extiende automáticamente a los detalles siguientes.

Diseño derivado **D**: credencial aleatoria de al menos 256 bits generada por CSPRNG, transmitida una vez en el intercambio, almacenada únicamente como digest SHA-256 en servidor; almacenamiento seguro de plataforma en móvil (candidato a evaluar: flutter_secure_storage). Bearer en cada petición HTTPS; no en URL, preferencias ordinarias, logs o analítica. Comparación por digest e índice único. La ausencia de refresh token propio en la primera versión es **D**, no una decisión A independiente; validar experiencia real, restauración del acceso y compatibilidad con el SDK. La vida absoluta no se amplía con actividad; granularidad de actualización del último uso pendiente de contrato.

El cierre de sesión revoca la sesión actual; suspensión, eliminación y eventos críticos de cuenta revocan todas las sesiones aplicables según política. Para solicitudes de soporte/derechos de cuentas suspendidas, evaluar una sesión restringida emitida tras reautenticación Google, nunca una sesión social. Las operaciones sociales consultan estado vigente; si se revoca o vence una verificación, la siguiente operación protegida queda denegada aun con token válido. Concurrencia y carreras: comprobar permisos y modificaciones sensibles en la misma transacción cuando proceda. No almacenar tokens Google de acceso o refresco.

### 3.3 Configuración y pruebas

Separar identificadores OAuth por entorno y plataforma; registrar paquete Android definitivo y huellas de firma requeridas, incluidas las de distribución cuando corresponda. No introducir secretos en `dart-define`; los client IDs públicos no son secretos. Antes de liberar, probar restricciones de Workspace con universidades elegibles. En CI usar un adaptador inyectado con respuestas sintéticas, jamás un bypass habilitable en producción; pruebas del verificador criptográfico con fixtures/keys de prueba según la biblioteca y una prueba real controlada posterior.

## 4. Modelo lógico de datos (no DDL)

```mermaid
erDiagram
  USERS ||--|| GOOGLE_IDENTITIES : autentica
  USERS ||--o| PROFILES : completa
  USERS ||--o{ SESSIONS : posee
  UNIVERSITIES ||--o{ UNIVERSITY_DOMAINS : autoriza
  UNIVERSITIES ||--o{ PROFILES : declara
  USERS ||--o{ VERIFICATIONS : solicita
  UNIVERSITIES o|--o{ VERIFICATIONS : corresponde
  VERIFICATIONS ||--o{ VERIFICATION_EVENTS : registra
  VERIFICATIONS ||--o{ EMAIL_CHALLENGES : prueba
  USERS ||--o{ USER_ROLES : recibe
  USERS ||--o{ AUDIT_EVENTS : actua
  VERIFICATIONS ||--o{ RENEWAL_NOTICES : programa
```

| Entidad propuesta | Campos lógicos principales | Invariantes |
|---|---|---|
| users | id UUID, administrative_status, created_at, updated_at | Estado administrativo separado de elegibilidad; no password ni DNI |
| google_identities | user_id FK, provider, subject, login_email, email_verified | Unique(provider, subject); una identidad Google por cuenta en MVP; correo privado |
| profiles | user_id PK/FK, given_names, family_names, photo_ref, university_id, career, birth_date DATE, semester?, bio? | Seis campos exigidos para completitud contando login_email; campos incompletos permitidos en onboarding; no datos privados en DTO ajeno |
| universities | id, name, enabled | Catálogo administrado; en CI solo datos ficticios |
| university_domains | university_id, domain, enabled, eligibility_policy | Dominio exacto, política de estudiantes/mixto y revisión; no wildcard indiscriminado |
| sessions | id, user_id, token_digest, created_at, last_seen_at, absolute_expires_at, revoked_at | Digest único; vencimiento y revocación comprobados en servidor |
| verifications | id, user_id, type (university/age), method, university_id?, status, requested_at, decided_at?, expires_at?, reviewer_id?, reason_code? | Universidad vence; edad no periódicamente; no aprobación por el propio solicitante; resultados históricos no se sobrescriben |
| verification_events | id, verification_id, actor_id?, action, occurred_at, reason_code? | Auditoría de transiciones; sin contenido del documento |
| email_challenges | id, verification_id, email, code_digest, expires_at, attempts, consumed_at | Un solo uso, caducidad y límites; digest protegido con clave de servidor para códigos de baja entropía; correo privado |
| user_roles | user_id, role, granted_at, granted_by? | Unique(user_id, role); asignación administrativa controlada, nunca por dominio |
| audit_events | id, actor_id?, target_id?, action, occurred_at, outcome | Datos mínimos; permisos de lectura y retención por definir |
| renewal_notices | verification_id, offset_days, status, scheduled_at, sent_at? | Unique(verification_id, offset_days); offsets 30 y 7; evitar duplicados y avisos obsoletos |

Propuesta de consultas de estado: separar intento/historial de decisión efectiva. Una solicitud de renovación pendiente no cancela una aprobación aún vigente. Mantener a lo sumo una solicitud abierta por tipo/usuario mediante índice parcial o transacción; seleccionar la verificación vigente bajo reglas explícitas, no por un booleano del cliente. Toda aprobación, expiración o revocación debe ser consistente con el perfil y universidad actual. Cambio de fecha de nacimiento o universidad invalida la comprobación afectada y exige nueva evaluación (propuesta). Fechas de eventos en UTC (`timestamptz`); fecha de nacimiento sin hora; edad y calendario semestral evaluados con fecha civil de Cusco (America/Lima), reglas de fin de mes/años bisiestos documentadas en contrato. El vencimiento de seis meses se calcula desde aprobación, no desde registro. No fijar retención de datos personales sin aprobación.

No crear tabla de archivos de evidencia en esta etapa. Si se aprueba un flujo remoto, diseñar almacenamiento temporal privado separado, cifrado, control de acceso, cuarentena, eliminación verificable y retención de respaldos. No permitir subida de documentos mediante un endpoint genérico ni conservar imágenes por comodidad.

## 5. Autorización y estados

Separar estado administrativo (habilitada/suspendida/eliminación solicitada/eliminada), completitud del perfil y comprobaciones universidad/edad. La política `socialEligible` requiere cuenta habilitada, perfil completo, edad manual aprobada y universidad vigente. Añadir permisos del recurso: una cuenta elegible no tiene automáticamente acceso a cualquier Plan privado, membresía o chat. La expiración se evalúa en cada operación, independientemente de tareas programadas.

| Capacidad | Perfil incompleto | Pendiente con perfil completo | Elegible | Suspendida / eliminada |
|---|---|---|---|---|
| Completar perfil | Sí | Sí | Sí, cambios sensibles controlados | No salvo derechos/soporte autorizados; eliminada sin sesión |
| Verificar y consultar estado propio | Según completitud | Sí | Sí | No salvo proceso de soporte aprobado |
| Descubrimiento reducido | No (P) | Sí (A), sujeto a política de menores | Sí | No |
| Operaciones sociales | No | No | Según recurso | No |
| Revisar evidencias ajenas | No | No | No por elegibilidad | No; rol explícito y cuenta administrativa autorizada |
| Soporte / derechos | Sí | Sí | Sí | Canal restringido; eliminada mediante canal de derechos externo |

Pendiente ratificar: negar exploración a menores confirmados y perfiles incompletos; reglas de rechazados/vencidos para mapa reducido; efectos de pérdida de elegibilidad sobre membresías y Planes previos. Hasta aprobación, no exponer endpoints de mapa ni recursos privados a esas categorías. El permiso de mapa reducido no revela identidad de participantes ni coordenadas exactas; se implementará con M2. En M1 usar pruebas de política sin introducir mapa ni Planes. Roles de revisor, administrador de roles y moderador deben separarse por capacidades; impedir autoaprobación, asignación desde cliente, acceso por identificadores ajenos y elevación de privilegios. Diseño de alta inicial de revisores, autenticación reforzada y recuperación administrativa pendiente de ADR operativo.

## 6. Verificaciones

### Universidad

- Google Workspace (**P**, vía/ruta adicional pendiente de aceptación): `hd` y `email_verified` del token validado, dominio exacto del catálogo, política de elegibilidad por aprobar. El dominio no acredita por sí solo matrícula vigente; dominios mixtos o ambiguos requieren evidencia adicional. No inferir que el usuario seleccionó correctamente la universidad.
- Correo institucional diferente al correo Google: desafío de código de un solo uso a correo permitido, vinculado a cuenta, universidad y solicitud. Propuesta inicial: código de 6 dígitos, 10 minutos, máximo 5 intentos por desafío, 60 s entre envíos y límites por cuenta/correo/origen; ajustar con pruebas y no crear un bypass por reenvío. Generación criptográfica, digest con HMAC y clave fuera de repositorio, transacciones para consumo y contador, respuestas genéricas contra enumeración. Proveedor de correo y configuración aún pendientes; adaptador falso exclusivo de tests.
- Revisión manual alternativa: solicitud en cola de personal autorizado, decisión y motivo; reintento separado. No manejar documentos reales hasta acordar evidencia admitida y procedimiento seguro. Duplicidad de un correo institucional entre cuentas: no aprobar automáticamente; resolver por revisión autorizada sin revelar datos de terceros.
- Renovación cada seis meses, avisos 30 y 7 días antes (canal pendiente); tareas idempotentes, no afectan el cálculo inmediato de vigencia. No usar FCM para datos personales o evidencias en el contenido de notificación.

### Edad

Fecha declarada no basta. Revisar evidencia válida y correspondencia con titular por personal autorizado. Comprobar 18 años cumplidos y coherencia de fecha antes de aprobar. Propuesta operativa: revisión presencial sin copia para piloto; modalidad aún no aprobada. Registrar resultado y motivo mínimo, actor, instante; no DNI, imágenes ni datos innecesarios en auditoría. No renovar periódicamente salvo cambio/inconsistencia/fraude según política. No registrar como aprobada una evidencia ausente o sintética en entorno real.

## 7. Contratos REST preliminares (D05 para revisión)

Rutas relativas propuestas; prefijo de versión `/v1` solo para negocio, sin cambiar `/health` y `/ready`. No son APIs implementadas.

| Método y ruta | Actor | Propósito |
|---|---|---|
| POST /v1/auth/google | Sin sesión | Intercambio de ID token verificado por sesión GoPlan |
| POST /v1/auth/logout | Titular autenticado | Revocar sesión actual; respuesta idempotente |
| GET /v1/me | Titular | Perfil propio, estados y capacidades actuales |
| PATCH /v1/me/profile | Titular habilitado | Completar/editar campos permitidos; invalidar verificación afectada según política |
| GET /v1/universities | Autenticado | Catálogo habilitado, sin datos administrativos |
| POST /v1/verifications/university/challenges | Titular habilitado | Solicitar prueba de correo institucional diferente, cuando aplique |
| POST /v1/verifications/university/challenges/:id/confirm | Titular del desafío | Consumir código y evaluar elegibilidad universitaria |
| POST /v1/verifications/university/manual | Titular habilitado | Abrir solicitud manual (sin documentos en la primera etapa) |
| POST /v1/verifications/age | Titular habilitado | Abrir solicitud de revisión manual de edad |
| GET /v1/me/verifications | Titular | Estados y motivos comunicables propios |
| GET /v1/admin/verifications | Revisor autorizado | Cola paginada, datos mínimos |
| POST /v1/admin/verifications/:id/decision | Revisor autorizado | Aprobar/rechazar en transacción, sin autoaprobación |
| POST /v1/me/deletion-request | Titular, acceso restringido permitido | Solicitar eliminación, revocación según política |

DTO explícitos y validación server-side; no permitir mass assignment de roles, estado, vigencia o resultados. Errores tipados y sin detalles internos: 400 solicitud inválida, 401 credencial inválida/vencida, 403 permiso insuficiente, 404 recurso no visible, 409 transición incompatible, 429 límites, 503 dependencia no disponible. No usar 200 para aprobación fallida. Precisar campos, formatos, códigos, idempotencia, paginación y estados HTTP finales en D05. No exponer información de existencia de cuentas mediante errores públicos. Para sesiones revocadas, fallo de base de datos o autorización desconocida, denegar operaciones protegidas.

## 8. Persistencia y migraciones — decisión ADR-0010 y diseño derivado

ADR-0008 acepta `pg` y SQL de bootstrap de PostGIS y exige un mecanismo formal antes de crear tablas de producto. ADR-0010 acepta **node-pg-migrate, SQL versionado y rol de migración separado**, conservando `pg` y PostGIS, sin ORM ni DDL al arrancar NestJS. Alternativas consideradas: scripts propios con historial y locking (más mantenimiento) u ORM integral (cambio mayor sin necesidad demostrada). La versión y compatibilidad con Node 24.18.0, pg 8.23.1, PostgreSQL 18.7, licencias y modo de módulos requieren verificación antes de instalar; no se han realizado esas pruebas. Historial, bloqueo, esquema y recuperación siguientes son diseño **D**, no implementación acreditada.

Diseño: `backend/migrations/` con archivos numerados/ordenados, historial de migraciones aplicado en schema de producto, ejecución explícita por operador/CI, bloqueo contra ejecución concurrente, transacciones por migración cuando sean compatibles, no alterar migraciones ya aplicadas. Rol dedicado de migración/propietario del esquema, distinto del rol `goplan_app` de ejecución con solo permisos necesarios. Nunca usar credenciales de migración en el proceso de API; no modificar bootstrap ya aplicado como si fuera migración; preservar PostGIS y volúmenes. Migraciones no ejecutadas al arrancar NestJS ni desde endpoint HTTP. Propuesta de esquema de negocio separado, con grants explícitos y search_path controlado.

Estrategia de recuperación: backup verificado antes de cambios destructivos, migraciones compatibles y corrección hacia adelante como preferencia, reversión documentada solo cuando sea segura; no usar `down` destructivo en producción ni `docker compose down -v` sobre datos existentes. Pruebas CI: base nueva, base bootstrap existente, segunda ejecución sin cambios, fallo transaccional, bloqueo concurrente, permisos del rol app sin DDL, historial y restauración de prueba. Documentar configuración y comandos reales una vez elegida la versión. Antes de aceptar una migración, revisar compatibilidad y tiempo de bloqueo.

## 9. Pruebas y entrega vertical

| Grupo | Casos mínimos | Trazabilidad |
|---|---|---|
| Auth | token válido, firma/emisor/audiencia/expiración incorrectos, mismo sub concurrente, correo cambiado, cancelación Google, revocación y vencimiento | RF-ID-001–003,019; RNF-ID-001,003,007 |
| Perfil | campos faltantes, opcionales omitidos, acceso propio y ajeno, cambios sensibles | RF-ID-003–005; RNF-ID-002,004 |
| Universidad | dominio exacto/no permitido/mixto, Gmail personal, desafío expirado/reutilizado, revisión no autorizada, renovación sin perder aprobación vigente, expiración | RF-ID-006–007,011–012,015–016; RNF-ID-005 |
| Edad | menor, día exacto del cumpleaños, evidencia insuficiente, no autoaprobación, independencia de universidad | RF-ID-008–010,017 |
| Permisos | cuenta incompleta/pendiente/verificada/vencida/suspendida/eliminada, rol falsificado, carrera entre revocación y operación | RF-ID-013–014,017,020; RNF-ID-002 |
| Auditoría y privacidad | sin datos en logs, evidencia no persistida en etapa sintética, rechazo con motivo comunicable, eliminación según política | RF-ID-018,020–021; RNF-ID-003–004,008 |
| Migraciones y CI | instalación reproducible, esquema desde cero y upgrade, rollback de prueba, rol mínimo; Flutter analyze/test/build, backend y PostGIS real | RNF-ID-006, ADR-0008 |

Entregar una primera vertical sintética: usuario inicia sesión mediante adaptador de prueba, completa perfil, presenta verificaciones; revisor sintético autorizado decide; usuario obtiene estado actualizado; intento no autorizado rechazado. No afirmar integración real de Google hasta probarla con cliente configurado; no almacenar datos reales en CI. E2E Android real y validación controlada de Google posteriores. Las métricas de CI acreditan lo que se ejecuta, no cumplimiento normativo ni pruebas manuales no realizadas.

## 10. Secuencia propuesta de historias (D07 para revisión)

Conservar GP-ID-001 como historia padre/épica de identidad; los siguientes IDs son nuevos candidatos a registrar, no cambios de estado ni autorización de código.

| Orden | Historia | Alcance | Dependencias |
|---|---|---|---|
| 0 | GP-DB-002 | Migraciones formales y rol separado, sin tablas de negocio | ADR-0010 aceptado, GP-DB-001, habilitación técnica |
| 1 | GP-ID-002 | Esquema mínimo cuenta/identidad/perfil/sesión, acceso de prueba y política base | GP-DB-002, SDD y contratos aceptados |
| 2 | GP-ID-003 | Intercambio Google y sesión propia, login Flutter | GP-ID-002, ADR-0011, configuración OAuth de pruebas |
| 3 | GP-ID-004 | Catálogo y perfil completo | GP-ID-002/003, reglas de perfil |
| 4 | GP-ID-005 | Verificación universitaria híbrida, desafíos y vigencia | GP-ID-004, políticas de dominio y contrato de correo para operación real |
| 5 | GP-ID-006 | Edad manual y revisión administrativa, auditoría | GP-ID-004, roles y política de evidencia para operación real |
| 6 | GP-ID-007 | Elegibilidad integrada, soporte y eliminación, avisos de renovación, casos negativos | GP-ID-005/006, decisiones de derechos/avisos |
| 7 | GP-ID-008 | Validación integrada Android y beta interna con datos sintéticos; puerta a operación real | GP-ID-002–007, CI, revisión de seguridad |

Cada historia necesita objetivos, prioridad, criterios y responsable concretos antes de Ready. No marcar GP-ID-001 Done hasta cumplir todos sus criterios y evidencias, ni GP-REQ-001 completo por este diseño parcial. Privacidad debe adelantarse como dependencia, no esperar M6.

## 11. Puertas de aprobación y pendientes

1. Registrar ADR-0010/0011 con su aceptación respaldada por el paquete y revisar sus detalles D/P. La aceptación de sesiones opacas, 24 h/7 días y migraciones separadas no habilita implementación. No instalar dependencias sin autorización de historia y comprobación de versiones.
2. Aprobar alcance parcial versionado de M1 y reconciliar GP-REQ-001/GP-TECH-001; resolver permisos antes de habilitar cada operación. SRS completo M2–M7 pendiente.
3. Confirmar catálogo/dominios oficiales, prueba de condición activa y políticas Workspace. Sin verificación real de estos datos, usar solo universidades ficticias.
4. Aprobar modalidad de revisión manual, evidencia admisible, minimización, retención/eliminación, gestión de roles, soporte y derechos. No recibir documentos reales hasta revisión de privacidad y procedimiento operativo. La Ley 29733 y su reglamento identificados en el SRS requieren análisis de obligaciones aplicables; este SDD no acredita conformidad legal.
5. Revisar D04 modelo físico, D05 contratos, D06 casos diseñados y D07 backlog incorporados en esta consolidación; decidir criterios de habilitación parcial. Revisar Figma antes de implementar pantallas y presentar PR documental independiente. No hacer merge hasta autorización.

Las puertas se conservan separadas conforme a [D07 §4](IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación): **G0**, revisión e integración documental; **G1**, autorización independiente de GP-DB-002 sin tablas de negocio; **G2**, habilitación parcial explícita de identidad sintética y contratos aplicables; **G3**, validación interna con CI/E2E/seguridad y aceptación de incrementos; **G4**, operación real con políticas/configuración aprobadas y QA-M1-071/072. G0 no satisface G1/G2 ni habilita G4.

## 12. Referencias y estado verificable

- [SRS v0.1](../../requirements/SRS.md) y [ADR-0008](../../adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md) del repositorio en `e7031ad7c3b8255906d428a87792e287f081536e`.
- `backend/package.json`, `backend/src/database/database.module.ts`, `backend/src/database/database.service.ts`, `infrastructure/compose.yaml`, `AGENTS.md`, consultados en el mismo commit.
- Google: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token y https://developers.google.com/identity/openid-connect/openid-connect (validación de identidad y dominio).
- Flutter plugin oficial: https://pub.dev/packages/google_sign_in (candidato, sin instalación).
- Migraciones: https://github.com/salsita/node-pg-migrate y https://github.com/salsita/node-pg-migrate/blob/main/src/runner.ts (herramienta aceptada por ADR-0010; versión y compatibilidad pendientes).
- La fuente D03 registró PR #10 integrado, CI del PR exitoso y una consulta posterior al merge con backend exitoso y Flutter en ejecución. Es evidencia histórica de su elaboración, no una comprobación del CI de esta consolidación. El estado vigente se registra en [PROJECT_STATUS.md](../../PROJECT_STATUS.md).
- Cambios editoriales de consolidación: enlaces a nombres estables de D02–D07, aceptación acotada de ADR-0010/0011, ausencia de refresh clasificada D, Workspace P y correspondencia G0–G4. No se ejecutó código ni se instalaron paquetes; no se probaron autenticación, migraciones o los 72 casos diseñados en D06.
