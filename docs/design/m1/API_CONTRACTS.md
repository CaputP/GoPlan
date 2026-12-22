# GoPlan — Documento 05: Contratos API REST de identidad

**Código:** GP-API-CONTRACT-001 | **Versión:** 0.1 | **Fecha:** 2026-12-06\
**Estado:** GP-DEC-027 ratifica los tres endpoints iniciales y GP-DEC-029 añade el desafío de GP-ID-003. GP-DEC-035–039 aprueban el alcance de perfil de GP-ID-004. Dirección acepta el contrato de fotografías de ADR-0013 para el MVP. GP-DEC-040–049 ratifican la verificación universitaria híbrida de GP-ID-005. Las rutas de historias posteriores conservan su estado de propuesta.\
**Ámbito:** M1 — Identidad y verificación.\
**Historias:** GP-REQ-001, GP-TECH-001, GP-ID-001 y desglose candidato GP-ID-002–008.\
**Fuentes:** [GP-SRS-001 v0.1](../../requirements/SRS.md) (PR #10, `e7031ad7c3b8255906d428a87792e287f081536e`), [GP-SDD-001 v0.1](SDD.md), [GP-DAT-001 v0.1](DATA_MODEL.md), GP-DEC-010–015 y ADR-0008. Esta consolidación registra [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) y [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md) con el alcance ratificado en Dirección.

## 1. Propósito y alcance

Definir los mensajes, permisos, validaciones y respuestas que conectarán Flutter con NestJS. El cliente consume DTO explícitos; el backend mantiene autoridad sobre identidad, roles, vigencia y elegibilidad. Conservar `pg`, PostgreSQL/PostGIS, Riverpod, go_router y Dio. No crear endpoints de mapa, Planes, participación ni chat en M1. Sus permisos se prueban como políticas de dominio, no mediante funcionalidades ficticias de producción.

**A:** decisión ratificada. **D:** diseño derivado para revisión. **P:** cuestión pendiente. Los límites, nombres de DTO, rutas y detalles operativos de este documento son D/P, no decisiones adicionales ya aprobadas. Los ejemplos son ficticios; ningún código, token ni usuario del ejemplo es una credencial válida. Los contratos existentes `/health` y `/ready` permanecen sin cambio. No publicar API ni manejar evidencias reales antes de las puertas de aprobación.

## 2. Convenciones de interfaz

- Negocio bajo `/v1`, JSON UTF-8, nombres camelCase, IDs UUID como cadenas, fechas civiles `YYYY-MM-DD` y tiempos UTC ISO 8601 (`2026-12-06T18:00:00Z`). La BD usa snake_case y no se serializan filas completas.
- `Authorization: Bearer <token-opaco>` en operaciones protegidas. No aceptar credenciales en query string, ni token Google como sesión propia. HTTPS en producción; `Cache-Control: no-store` en respuestas de identidad. Autenticación exclusiva Google (A).
- Los cuerpos JSON deben ser objetos con campos permitidos. Se rechazan propiedades desconocidas, tipos incorrectos, campos administrativos y claves duplicadas. El límite de JSON para autenticación y perfil es 32 KiB. El recurso específico de fotografía (§6.4) admite bytes de imagen bajo su propio límite. GET se realiza sin cuerpo.
- PATCH distingue ausencia (sin cambio) y null (solo campos que admiten borrado). No devolver tokens, digest, claims completos, códigos OTP, datos de evidencia ni errores internos. La sesión opaca solo se devuelve al emitirla. Correo y nacimiento visibles exclusivamente al titular en el DTO propio (y datos mínimos estrictamente necesarios para una revisión autorizada).
- Colecciones con `items` y `nextCursor` (null al finalizar). Paginación por cursor opaco validado, orden estable y filtro fijo; límite por defecto 20, máximo 50, ambos propuestos. No incluir PII en cursor; firmarlo o validarlo estrictamente. UUID inválido: 400; recurso ajeno u oculto: 404.
- Cada petición tiene `requestId` generado/validado por servidor; no incluir datos personales en identificadores, logs ni telemetría. Respuesta JSON con los campos definidos para cada operación. Sin envoltorio redundante de éxito. Los errores siguen §3. `204` no lleva cuerpo.

## 3. Errores y comportamiento transversal

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Revisa los datos ingresados.",
    "fields": [{"field": "birthDate", "code": "INVALID_DATE"}],
    "requestId": "e0000000-0000-4000-8000-000000000001"
  }
}
```

`fields` es opcional y solo incluye nombres y códigos seguros, nunca el valor rechazado. El cliente decide por `code`, no por texto localizado. Los códigos son candidatos congelados al aprobar D05; todo error inesperado usa una respuesta genérica.

| HTTP | Código(s) | Significado / acción móvil |
|---|---|---|
| 400 | VALIDATION_ERROR, INVALID_CURSOR, INVALID_CODE | Corregir datos; OTP incorrecto sin revelar valor ni existencia de otras cuentas. |
| 401 | AUTH_REQUIRED, GOOGLE_TOKEN_INVALID, SESSION_INVALID | Solicitar autenticación Google; descartar sesión local inválida. Responder con WWW-Authenticate: Bearer cuando corresponda al recurso protegido. |
| 403 | ACCESS_DENIED, ACCOUNT_RESTRICTED, PROFILE_INCOMPLETE, NOT_ELIGIBLE, REVIEW_NOT_ALLOWED, DOMAIN_NOT_ELIGIBLE | Mostrar restricción; no cerrar sesión por defecto. No revelar existencia de recursos ajenos. |
| 404 | NOT_FOUND | Recurso inexistente o no visible para este actor. |
| 409 | VERIFICATION_PENDING, INVALID_TRANSITION, CHALLENGE_UNAVAILABLE, PROFILE_CHANGED, UNIVERSITY_PROOF_REQUIRES_REVIEW, ACCOUNT_UNAVAILABLE | Recargar estado propio o solicitar revisión; no forzar aprobación. |
| 413 / 415 | PAYLOAD_TOO_LARGE / UNSUPPORTED_MEDIA_TYPE | Corregir tamaño o Content-Type; no aceptar evidencia binaria. |
| 429 | RATE_LIMITED | Respetar Retry-After en segundos; no reintentar antes del plazo. |
| 500 | INTERNAL_ERROR | Fallo no previsto sin stack trace ni SQL. |
| 503 | SERVICE_UNAVAILABLE | Dependencia necesaria no disponible; denegar acceso protegido si no se puede verificar autorización. |

No usar `200` para un fallo de autorización, código OTP inválido o aprobación que no ocurrió. Una prueba de correo correcta que requiere revisión adicional sí es un resultado de negocio válido: verificación pendiente, no aprobada. El transporte de correo y la BD no son equivalentes: un fallo de entrega no debe confundirse con prueba de control del correo. En Flutter, no reintentar automáticamente POST/PATCH tras timeout ambiguo; consultar estado antes de reintentar. Para GET, reintentos acotados y cancelables solo ante fallos transitorios. Los detalles de idempotencia por operación están en §7–10; no introducir una tabla de claves genéricas sin revisión de D04.

## 4. DTO compartidos

### 4.1 Perfil propio (MeDto)

Ejemplo: cuenta sintética habilitada, completa, universidad pendiente, edad no iniciada.

```json
{
  "id": "a0000000-0000-4000-8000-000000000001",
  "administrativeStatus": "enabled",
  "profileComplete": true,
  "googlePhotoAvailable": true,
  "profile": {
    "givenNames": "Alex",
    "familyNames": "Ejemplo",
    "loginEmail": "alex@universidad.example",
    "photoRef": "photo:e0000000-0000-4000-8000-000000000001",
    "universityId": "b0000000-0000-4000-8000-000000000001",
    "universityName": "Universidad de Ejemplo",
    "career": "Ingeniería de Sistemas",
    "birthDate": "2004-05-20",
    "semester": null,
    "bio": null
  },
  "verifications": {
    "university": {"effectiveStatus": "pending", "activeApproval": null, "pendingRequest": {"id": "c0000000-0000-4000-8000-000000000001", "method": "manual", "requestedAt": "2026-12-06T18:00:00Z"}, "lastRejection": null},
    "age": {"effectiveStatus": "not_started", "activeApproval": null, "pendingRequest": null, "lastRejection": null}
  },
  "capabilities": {
    "completeProfile": true,
    "requestVerification": true,
    "discoverLimited": true,
    "discoverAuthorized": false,
    "socialEligible": false,
    "reviewVerifications": false,
    "requestDeletion": true
  },
  "serverTime": "2026-12-06T18:00:00Z"
}
```

`profile` contiene campos nulos durante el registro. `loginEmail` viene de la identidad Google, `universityName` presenta el catálogo y `photoRef` identifica la foto privada emitida por el servidor. `googlePhotoAvailable` indica que el servidor conserva un candidato del atributo firmado; la acción de importación comprueba la disponibilidad efectiva al recuperar la imagen. Los DTO propios incluyen correo y nacimiento del titular. Los claims completos de Google, URL candidata, digests, roles crudos e IDs de revisión son internos. Las capacidades representan el estado calculado en servidor. La política de acceso social requiere ambas verificaciones. Los flags de descubrimiento representan la política futura de M2. En sesión restringida se prevé un DTO mínimo diferente (RestrictedMeDto); durante GP-ID-003/004 las sesiones de cuentas restringidas se rechazan.

### 4.2 VerificationSummaryDto

`effectiveStatus`: `not_started`, `pending`, `approved`, `rejected`, `expired` o `revoked`. Una aprobación actual válida prevalece sobre renovación pendiente. Si ya venció, `effectiveStatus=expired` aunque haya renovación pendiente; `pendingRequest` sigue presente. `activeApproval`: null o `{id, method, decidedAt, expiresAt}` para aprobación vigente (expiresAt null en edad). `pendingRequest`: null o `{id, method, requestedAt}`. `lastRejection`: null o `{id, decidedAt, reasonCode}` comunicable; no implica rechazo actual si existe aprobación vigente. Si no hay aprobación ni pendiente, el último resultado relevante determina rejected/revoked/not_started (cancelación o sustitución sin resultado vigente no concede elegibilidad). Métodos: `google_workspace`, `institutional_email`, `manual`; edad únicamente manual. Estado histórico de fila se mantiene separado: pending/approved/rejected/cancelled/superseded/revoked; expired se calcula. Un `VerificationRequestDto` devuelve `{id,type,method,status,requestedAt,decidedAt,expiresAt,reasonCode}`; campos de decisión nulos mientras pendiente. No mostrar correo institucional de otro usuario, documentos, contenido de evidencia ni anotaciones internas. En GP-ID-005 el resumen universitario añade `renewalAvailableAt` (ISO UTC o null) y `activeChallenge`: null o `{challengeId,expiresAt,resendAvailableAt,deliveryStatus}`. `deliveryStatus` es `dispatching`, `accepted` o `uncertain`; no incluye correo, código ni secreto. La extensión permite restaurar el formulario y reconciliar resultados ambiguos sin repetir automáticamente una mutación.

## 5. Autenticación y sesiones (ADR-0011 y ADR-0012)

### POST /v1/auth/google/challenge — desafío de un solo uso

Actor sin sesión. Flutter genera 32 bytes aleatorios y los codifica como base64url canónico sin relleno. Envía `{"verifierDigest":"<SHA-256 del texto UTF-8 del verificador en base64url>"}`. El servidor responde `201` con `{"nonce":"<32 bytes aleatorios en base64url>","expiresAt":"2026-12-13T18:05:00.000Z"}`. El nonce es el que Android debe pasar a Credential Manager. El desafío vence a los 300 segundos según el reloj del servidor.

Ambos POST de Google devuelven `503 GOOGLE_AUTH_DISABLED` cuando el proveedor está deshabilitado. Al superar los límites de [ADR-0012](../../adr/ADR-0012-proteccion-replay-oauth.md#decisión), devuelven `429 GOOGLE_AUTH_RATE_LIMITED` con `Retry-After` en segundos. Un cuerpo JSON con campos faltantes, duplicados, adicionales o de tipo incorrecto devuelve `400`.

### 5.1 POST /v1/auth/google — intercambio inicial

Actor: sin sesión; rate limit y verificación de token Google en servidor. Cuerpo:

```json
{"idToken":"<ID token Google de prueba>","verifier":"<verificador original en base64url>"}
```

Respuesta 200 tanto al crear como al recuperar cuenta:

```json
{
  "accessToken":"<credencial opaca de prueba; no válida>",
  "tokenType":"Bearer",
  "sessionScope":"normal",
  "idleTimeoutSeconds":86400,
  "absoluteExpiresAt":"2026-12-13T18:00:00Z",
  "me":{"id":"a0000000-0000-4000-8000-000000000001","administrativeStatus":"enabled","profileComplete":false,"googlePhotoAvailable":false,"profile":{"givenNames":null,"familyNames":null,"loginEmail":"alex@universidad.example","photoRef":null,"universityId":null,"universityName":null,"career":null,"birthDate":null,"semester":null,"bio":null},"verifications":{"university":{"effectiveStatus":"not_started","activeApproval":null,"pendingRequest":null,"lastRejection":null},"age":{"effectiveStatus":"not_started","activeApproval":null,"pendingRequest":null,"lastRejection":null}},"capabilities":{"completeProfile":true,"requestVerification":false,"discoverLimited":false,"discoverAuthorized":false,"socialEligible":false,"reviewVerifications":false,"requestDeletion":true},"serverTime":"2026-12-06T18:00:00Z"}
}
```

El ID token debe tener firma, emisor, audiencia, expiración y `sub` válidos. El servidor valida `azp` cuando procede y los atributos de correo necesarios para el perfil. Solo el nonce del payload firmado identifica el desafío. Un token inválido, nonce ausente o incorrecto, desafío vencido o consumido, o verificador distinto devuelve `401 GOOGLE_TOKEN_INVALID`. El consumo del desafío válido, la resolución de la identidad `(google, sub)` y la emisión de sesión forman una transacción. Una dependencia necesaria inaccesible devuelve `503`. El correo se usa para el perfil y no identifica la cuenta.

Los atributos opcionales `given_name` y `family_name` del ID token firmado se normalizan y validan con las mismas restricciones de nombres del PATCH de perfil. Se omiten los valores ausentes o inválidos. El servidor prellena exclusivamente los campos nulos de `profiles` en la transacción de identidad y sesión; los nombres ya persistidos por el titular conservan su prioridad. `MeDto` devuelve los nombres efectivos para que Flutter los muestre en el registro. El prellenado no concede permisos ni verifica la identidad universitaria o la edad.

GP-DEC-026 impide emitir sesiones para una cuenta suspendida, en eliminación o eliminada durante este incremento. El intercambio devuelve `409 ACCOUNT_UNAVAILABLE` sin detallar el estado. El soporte restringido y su DTO conservan su estado de propuesta.

Token aleatorio >=256 bits generado criptográficamente; almacenar digest SHA-256 único, nunca token en claro. No persistir tokens Google. Vence al llegar a 24 h desde última actividad exitosa o 168 h desde emisión, lo que ocurra primero, o por revocación. En cada operación protegida comprobar ambas condiciones antes de actualizar `last_seen_at`; no resucitar sesión vencida. La vida absoluta no se amplía. GP-DEC-023 ratifica la nueva autenticación al vencimiento sin refresh token propio. Los timestamps del servidor son autoridad. Los adaptadores sintéticos existen solo en la composición de pruebas. GP-DEC-031 restringe OAuth real al desarrollo controlado después de superar las pruebas de seguridad. Tras una respuesta ambigua, el siguiente intento manual empieza con otro desafío.

### 5.2 POST /v1/auth/logout

Bearer, cuerpo vacío. 204 y revocar sesión actual; si token bien formado ya fue revocado/venció/no se encuentra, 204 genérico sin revelar existencia (no autoriza otras operaciones). Sin credencial o formato inválido, 401. Si BD no permite verificar/registrar revocación, 503: Flutter puede borrar la credencial local pero no afirmar revocación remota. No cerrar toda la cuenta Google ni revocar sesiones de otros dispositivos por defecto. La reautenticación posterior exige nuevo intercambio. La revocación no espera tareas de limpieza.

## 6. Perfil y universidades

### 6.1 GET /v1/me

Bearer de sesión normal en GP-ID-003 y GP-ID-004. Sin parámetros. Devuelve `200 MeDto` o `401 SESSION_INVALID` si la sesión no está vigente o la cuenta ya no está habilitada. El servidor valida la sesión y lee el perfil propio dentro de la misma transacción. Las verificaciones aún no tienen fuente de datos en este incremento y la elegibilidad social permanece denegada. El cliente vuelve a comprobar la sesión al restaurar o reanudar la app.

### 6.2 PATCH /v1/me/profile

Bearer normal, cuenta enabled. Cuerpo parcial, al menos un campo conocido. Ejemplo:

```json
{
  "givenNames":"Alex",
  "familyNames":"Ejemplo",
  "universityId":"b0000000-0000-4000-8000-000000000001",
  "career":"Ingeniería de Sistemas",
  "birthDate":"2004-05-20",
  "semester":null,
  "bio":""
}
```

| Campo | Regla propuesta D/P |
|---|---|
| givenNames / familyNames | Cadenas Unicode recortadas, 1–120 caracteres por campo, sin controles ni texto vacío; no exigir solo letras ASCII ni bloquear apellidos compuestos. |
| universityId | UUID de universidad habilitada; no aceptar nombre libre ni dominio como sustituto. |
| career | Cadena 1–160 caracteres, sin controles. Catálogo por carrera no requerido aún. |
| birthDate | Fecha civil real, no futura; YYYY-MM-DD exacto. Declarar edad no equivale a aprobarla. |
| semester | null o entero positivo representable por smallint; rango académico definitivo P. Omitir UI o persistir null hasta acordar límite funcional. |
| bio | null o cadena de hasta 500 caracteres, normalizar vacío a null; texto plano, sin HTML ejecutable. |
| photoRef | Referencia opaca vigente y autorizada del titular, emitida por §6.4. Se rechazan referencias externas, ajenas, obsoletas, URLs y binarios en PATCH. |

El PATCH acepta exclusivamente sus campos declarados, sin claves duplicadas, con JSON de hasta 32 KiB. El perfil inicial admite campos nulos y guarda el progreso parcial. Los campos obligatorios requieren un valor válido cuando se incluyen en PATCH. Devuelve 200 MeDto actualizado, con la completitud calculada por servidor. Los errores 400 `VALIDATION_ERROR` pueden incluir `error.fields` con `{field,code}` y valores controlados (`INVALID_VALUE`, `INVALID_DATE`, `UNIVERSITY_UNAVAILABLE`, `PHOTO_UNAVAILABLE`). GP-DEC-036 aprueba la edición libre antes de la verificación. Desde GP-ID-005, el cambio efectivo de universidad invalida las aprobaciones y cancela solicitudes, desafíos y avisos universitarios incompatibles bajo el mismo bloqueo de cuenta. La reevaluación de edad y la política de evidencia de identidad para revisión manual se integrarán en GP-ID-006. La elegibilidad social permanece denegada. Repetir un PATCH equivalente conserva el perfil y la verificación. El titular puede iniciar sesión aunque falte su foto y elegir una propia para completar el perfil.

### 6.3 GET /v1/universities

Bearer normal, cuenta habilitada incluso con perfil incompleto. Query `limit` y `cursor` opcionales. 200:

```json
{"items":[{"id":"b0000000-0000-4000-8000-000000000001","name":"Universidad de Ejemplo"}],"nextCursor":null}
```

Solo universidades habilitadas y visibles en el entorno, orden estable por nombre (collation C) e ID. El servidor valida un cursor opaco y los límites 1–50, con 20 por defecto. Un cursor inválido devuelve 400 `INVALID_CURSOR`. La respuesta contiene exclusivamente ID y nombre. Las filas sintéticas están disponibles en desarrollo y pruebas. Las universidades reales requieren validación para incorporarse al catálogo. La escritura administrativa corresponde a una historia posterior.

### 6.4 Fotografía privada del perfil (ADR-0013 aceptado para el MVP)

| Operación | Contrato |
| --- | --- |
| `PUT /v1/me/profile/photo` | Bearer normal. Cuerpo de bytes JPEG, PNG o WebP con el Content-Type correspondiente y un máximo de 3 MiB. La API comprueba formato, decodificación, imagen estática, dimensiones y titularidad, recodifica sin metadatos y sustituye la foto propia en una transacción. Devuelve 200 MeDto. |
| `POST /v1/me/profile/photo/google` | Bearer normal, sin cuerpo. Importa la foto candidata del atributo firmado previamente validado de Google, mediante origen explícitamente permitido y descarga acotada. La opción es una acción del titular. Devuelve 200 MeDto tras almacenar la imagen normalizada. |
| `GET /v1/me/profile/photo` | Bearer normal. Devuelve únicamente los bytes JPEG de la foto actual del titular con `Cache-Control: no-store`; 404 si está ausente. |

Una imagen inválida devuelve 400 `VALIDATION_ERROR` con `photoRef` e `INVALID_PHOTO`. Un tipo no soportado devuelve 415 `UNSUPPORTED_MEDIA_TYPE`, el exceso de tamaño devuelve 413 `PAYLOAD_TOO_LARGE`, una foto ausente 404 `NOT_FOUND`, una descarga Google fallida 503 `SERVICE_UNAVAILABLE` y una sustitución concurrente incompatible 409 `PROFILE_CHANGED`. Las escrituras fallidas preservan el perfil y la foto anterior. El canje Google mantiene el protocolo de nonce y sesión e incorpora el candidato privado. La foto personalizada persiste hasta que el titular solicita sustituirla. Ante una respuesta perdida, Flutter consulta el estado propio antes de permitir otro envío. [ADR-0013](../../adr/ADR-0013-fotografias-privadas-perfil.md)

## 7. Verificación universitaria

Precondición transversal: bearer normal, cuenta enabled, perfil completo, universidad seleccionada habilitada. Cada operación liga el solicitante por sesión, nunca acepta `userId` del cliente. Una única solicitud pendiente por usuario/tipo y aprobación no sustituida por usuario/tipo (D04). Renovación pendiente mantiene aprobación previa hasta vencimiento. Al aprobar, sustituir anterior y crear dos avisos en transacción. GP-DEC-045 ratifica seis meses calendario desde aprobación en America/Lima conservando hora local, con ajuste al último día del mes si corresponde y ventana anticipada de 30 días inclusive. `now >= expiresAt` deniega vigencia. Si el dominio no acredita matrícula vigente, la prueba válida de correo conduce a revisión manual sin aprobación automática. Toda decisión automática comprueba política vigente y colisión de correo en transacción. GP-DEC-040–049 y [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md) limitan la implementación a desarrollo y pruebas con catálogo sintético.

### 7.1 POST /v1/verifications/university/workspace — diferida por GP-DEC-042

Cubre la vía directa institucional sin OTP, que el SDD contempla pero no asigna a ruta específica. Requiere token Google recién obtenido para misma identidad (no guardar token original ni confiar en datos cacheados de perfil como prueba fresca). Cuerpo `{ "idToken": "<token Google de prueba>" }`. Verificar `sub` coincide con sesión, audiencia, firma, emisor, expiración, `hd`, `email_verified`, correspondencia de dominio exacto y universidad, y política autorizada de matrícula. La frescura/replay se definirá con el flujo Google antes de liberar. No aceptar otra cuenta Google como prueba de esta vía; para otro correo usar desafío o revisión manual. 201 VerificationRequestDto aprobado o pendiente según evidencia/política; si dominio mixto requiere revisión, registrar solicitud manual (método manual, no aprobación) y comunicar resultado. Si token válido pero identidad no coincide o dominio no habilitado: 403 genérico. Si existe conflicto de correo, no aprobar; 409 UNIVERSITY_PROOF_REQUIRES_REVIEW sin información de terceros. Fuera de la ventana autorizada, 409 INVALID_TRANSITION. Repetición con aprobación vigente sin ventana autorizada no amplía vencimiento. No evaluar edad por Google. La ruta adicional queda diferida por GP-DEC-042.

### 7.2 POST /v1/verifications/university/challenges

Cuerpo inicial `{"institutionalEmail":"alex@students.universidad-a.example","expectedVerificationId":null}`. Para reenviar, enviar el mismo correo y sustituir `null` por el UUID de `pendingRequest.id`. Ambos campos son obligatorios. Omitir el identificador o usar un formato inválido devuelve 400 `VALIDATION_ERROR`. La universidad se obtiene del perfil y el dominio debe coincidir exactamente con la política habilitada.

GP-DEC-048 exige que la precondición coincida con el estado actual bajo bloqueo de cuenta. Un ID desactualizado, un ID sin pendiente o `null` con pendiente devuelven 409 `INVALID_TRANSITION` sin emitir. Si el ID corresponde a otra vía o se intenta cambiar el correo dentro de la misma solicitud, devolver 409 `VERIFICATION_PENDING`. La corrección requiere cancelar explícitamente y luego iniciar una nueva solicitud. El reenvío válido invalida el código anterior.

Código criptográfico de seis dígitos, 10 minutos de vigencia y cinco intentos por desafío. Esperar 60 segundos desde la última emisión de la **cuenta**, incluso si cambió el correo, se canceló la solicitud o falló la entrega. Se mantienen cinco emisiones en las últimas 60 min por cuenta y por correo normalizado y las cuotas de ADR-0014. Para 429 usar `Retry-After` en segundos. Emisión y reenvío comparten límite, independiente del de confirmaciones y solicitudes manuales. Se persiste el HMAC ligado al desafío con clave fuera del repositorio. La respuesta excluye OTP, correo, digest e información sobre otras cuentas.

Respuesta 202 tras registrar desafío y aceptar su envío para procesamiento (no garantiza entrega):

```json
{"verificationId":"c0000000-0000-4000-8000-000000000001","challengeId":"d0000000-0000-4000-8000-000000000001","expiresAt":"2026-12-06T18:10:00Z","resendAfterSeconds":60,"serverTime":"2026-12-06T18:00:00Z"}
```

D04 no contiene outbox de correo. GP-ID-005 confirma desafío y reserva cuotas en BD, y llama al adaptador simulado con timeout acotado fuera de transacción. Devuelve 202 si acepta, 503 si falla de forma conocida o incierta; fallo conocido invalida el desafío con evento, incertidumbre conserva el desafío y cooldown. Flutter reconcilia mediante GET y espera el reenvío explícito. Si se requiere recuperación duradera, revisar D04/ADR antes de introducir nueva infraestructura. No hay envío real. Proveedor, cuotas operativas y configuración real P. No conceder verificación por haber solicitado código.

### 7.3 POST /v1/verifications/university/challenges/:id/confirm

Solo se puede confirmar en estado de entrega `accepted` o `uncertain`. Durante `dispatching` se devuelve 409 CHALLENGE_UNAVAILABLE sin consumir intentos del desafío. Una entrega fallida, incierta o invalidada antes de terminar no extiende la sesión del solicitante. La aceptación comunicada por el adaptador se revalida contra el estado del desafío y la sesión antes de devolver 202.

Cuerpo `{ "code": "123456" }`; formato exactamente seis dígitos en cadena. Recurso propio, ligado a solicitud y correo. Bajo bloqueo transaccional comprobar elegibilidad actual, pertenencia, vigencia, no consumido, no invalidado, intentos; verificar HMAC sin comparación dependiente del prefijo. Código inválido: persistir incremento aunque respuesta sea 400 INVALID_CODE; al quinto fallo invalidar, sin reiniciar por reenvío. Código vencido/consumido/inutilizable: 409 CHALLENGE_UNAVAILABLE (sin distinguir detalles innecesarios). Desafío ajeno: 404. Límite agregado: 429. Código correcto: consumir una vez; si política permite, aprobar y sustituir aprobación anterior + avisos + eventos; si dominio mixto, mantener solicitud pendiente para revisión manual (registrar cambio de método y prueba de correo, sin aprobación). Colisión de correo: no aprobar; dirigir a revisión sin revelar identidad ajena. 200 `{ "verification": <VerificationRequestDto>, "summary": <VerificationSummaryDto> }`. Los fragmentos entre ángulos son tipos descriptivos, no JSON literal. Dos confirmaciones concurrentes: solo una consume. Respuesta perdida: GET /v1/me/verifications; no repetir código como si fuera operación idempotente. Si falla transacción antes de confirmar, ningún estado parcial queda aplicado.

### 7.4 POST /v1/verifications/university/manual

Cuerpo `{}`; perfil ya determina universidad. 201 VerificationRequestDto pendiente. No admite documento, número DNI, foto de evidencia, texto libre sensible ni URL. Una pendiente previa: 409 VERIFICATION_PENDING; resultado rechazado permite nueva solicitud. Renovación se rige por §7. Revisor autorizado comprueba evidencia admisible y condición vigente fuera del contrato de subida. D04 no permite guardar documentos. El procedimiento presencial/remoto, evidencia, retención y atención son P; habilitar revisión real solo después de aprobación. En desarrollo se opera exclusivamente con datos y revisores sintéticos.

### 7.5 POST /v1/verifications/university/requests/:verificationId/cancel

GP-DEC-047. Cuerpo exacto `{}`, sesión del titular y precondiciones de §7. El ID de ruta identifica la solicitud, incluso si su código está vencido, agotado o ausente. La cancelación invalida sus desafíos sin consumir y registra un único evento en la misma transacción. No altera una aprobación vigente ni sus avisos. Tras cancelar, el usuario puede iniciar otra solicitud de correo o pedir la revisión manual mediante una acción independiente.

| HTTP | Resultado |
| --- | --- |
| 204 sin cuerpo | Cancelación efectiva o repetición de la misma cancelación del titular. |
| 400 | Cuerpo inválido. |
| 404 `NOT_FOUND` | ID inválido, inexistente o ajeno. |
| 409 `INVALID_TRANSITION` | Transición incompatible, por ejemplo aprobación o derivación a revisión manual anterior a la cancelación. |

Si gana la cancelación, ni la entrega tardía ni una confirmación o un reenvío desactualizados pueden reabrir la solicitud. Un mensaje ya en tránsito podría llegar con un código inutilizable. Al confirmar o perder la respuesta, consultar §8.2 antes de ofrecer otra vía. Si falla la consulta, bloquear escrituras hasta obtener el estado del servidor.

## 8. Verificación de edad y estado propio

### 8.1 POST /v1/verifications/age

Bearer normal, enabled, perfil completo. Cuerpo `{}`. 201 VerificationRequestDto de tipo age, method manual, status pending. No admitir fecha de nacimiento alternativa en este cuerpo, documento, imagen ni dato biométrico. El servidor calcula edad civil en America/Lima: menor de 18 no puede aprobarse; 18 cumplidos con evidencia válida sí. Propuesta D: cumpleaños de nacimiento 29 de febrero en año no bisiesto se evalúa de forma conservadora el 1 de marzo hasta ratificar regla jurídica/operativa aplicable. Una fecha declarada menor no habilita ninguna función social; propuesta de negar mapa reducido a menores confirmados y declarados bajo umbral, pendiente de ratificación. No confundir rechazo por insuficiencia de evidencia con minoría confirmada. Edad aprobada no expira periódicamente; revaluar cambios de fecha/identidad según política y evitar autoaprobación. Solicitud abierta o aprobación válida sin motivo de revisión: 409; reintento tras rechazo permitido. Modalidad real de comprobación aún P.

### 8.2 GET /v1/me/verifications

El resumen `university` incluye `issueAvailableAt` (instante ISO UTC del fin de los 60 s por cuenta o `null`). Se calcula incluso sin solicitud o desafío activo. Para emitir, respetar el plazo mayor entre este valor, `activeChallenge.resendAvailableAt` y cualquier `Retry-After` de emisión. Reconsultar con la sesión revalidada al regresar a la app. Los tiempos del cliente son orientativos y el servidor decide cada operación.

Bearer normal, propio, incluso incompleto. 200 `{ "university": <VerificationSummaryDto>, "age": <VerificationSummaryDto>, "serverTime": <ISO UTC> }`. No IDs ni datos del revisor. Motivos de rechazo comunicables (propuestos): `INSUFFICIENT_EVIDENCE`, `NOT_ACTIVE_STUDENT`, `AGE_BELOW_MINIMUM`, `IDENTITY_MISMATCH`, `INCONSISTENT_DATA`. No registrar texto libre de documento. El acceso restringido por suspensión solo dispone de derechos/soporte definidos, no de este endpoint salvo ratificación posterior.

## 9. Revisión administrativa

Acceso: sesión normal, cuenta administrativa habilitada, rol/capacidad `reviewer` concedido en servidor. Ser universitario verificado o tener dominio Google no concede rol; el flujo operativo de alta, autenticación reforzada, separación de roles y recuperación P. No exigir edad/universidad del revisor por inferencia si su rol operativo es distinto; el criterio de cuenta administrativa autorizada requiere ratificación antes de operación real. No permitir autoaprobación ni autorrechazo de evidencia propia. No conceder permiso para editar roles, suspender cuentas o ver información ajena general. La primera implementación se prueba con adaptador/test fixture de roles exclusivamente en entorno aislado, nunca endpoint de asignación abierto.

### 9.1 GET /v1/admin/verifications

Query `type=university|age` opcional, `limit`, `cursor`; solo cola pendiente con orden requestedAt/id. 200:

```json
{"items":[{"id":"c0000000-0000-4000-8000-000000000001","type":"university","method":"manual","requestedAt":"2026-12-06T18:00:00Z","status":"pending","universityId":"b0000000-0000-4000-8000-000000000001"}],"nextCursor":null}
```

Sin fecha de nacimiento, foto, correo, documentos ni nombre completo en lista. Ocultar solicitudes del propio revisor. La cola de IDs sola no constituye una interfaz operativa de revisión real. Se deberá definir una vista puntual de datos mínimos autorizados y procedimiento para vincular evidencia con titular; no introducir endpoint de perfil ajeno genérico. Este diseño admite decisión en entorno sintético, no operación real hasta aprobar esa vista y los controles de acceso/auditoría. Acceso sin rol: 403. Paginación no enumera recursos ajenos fuera del alcance de revisor.

### 9.2 POST /v1/admin/verifications/:id/decision

Cuerpo de aprobación: `{ "decision": "approve" }`. Cuerpo de rechazo: `{ "decision": "reject", "reasonCode": "INSUFFICIENT_EVIDENCE" }`. `reasonCode` requerido solo en rechazo, catálogo controlado por tipo; no fecha de aprobación ni vigencia enviadas por cliente. El acto de aprobar atestigua revisión conforme a política, no reemplaza evidencia. Antes de activar en real, debe existir procedimiento verificable; no aceptar simple booleano como prueba de edad o matrícula.

Dentro de transacción bloquear cuenta objetivo y solicitud según orden de D04; comprobar vigencia de sesión, rol, no autoaprobación, estado pending, cuenta enabled, perfil y universidad actuales, límites de edad/política de matrícula, correspondencia de evidencia aprobada y colisiones. Registrar decisión y eventos de verificación/auditoría, sustituir aprobación anterior y programar/cancelar avisos si aplica. 200 VerificationRequestDto. Solicitud ajena al alcance/no encontrada: 404; rol no concedido o autoaprobación: 403; decisión previa, perfil cambiado o estado incompatible: 409. No aprobar edad menor aunque el revisor lo solicite; rechazo AGE_BELOW_MINIMUM requiere evidencia válida de minoría. Dos revisores concurrentes: una única decisión efectiva; segundo 409, recargar cola. Si se pierde respuesta, consultar estado por vía autorizada; no reintentar automáticamente. D04 no contempla almacenar prueba ni versión de evidencia; si el procedimiento real exige persistir un dato nuevo, revisar diseño de datos antes de implementación. No añadir endpoints de suspensión, concesión de roles o revocación manual hasta especificar su política y auditoría (M6/dependencias tempranas).

## 10. Eliminación, renovación y soporte

### 10.1 POST /v1/me/deletion-request

Bearer normal o restricted. Cuerpo `{}`. Propuesta: 202 `{ "administrativeStatus": "deletion_requested" }`. Transición transaccional y auditada, bloquear operaciones sociales y revocar sesiones aplicables (incluida la actual); repetir bajo una sesión restricted recién autenticada devuelve mismo estado sin duplicar evento. Flutter borra sesión local tras 202. Una repetición con el token anterior revocado devuelve 401; reautenticar para consultar estado restringido. No borrar datos sin procedimiento aprobado ni afirmar eliminación completada al responder 202. Cancelación, plazos, responsable, retención, backups, reingreso y canal externo de derechos P; no habilitar flujo real sin procedimiento. La solicitud no depende de elegibilidad social. Soporte queda como capacidad y canal por definir, no endpoint ficticio de tickets.

### 10.2 Renovación y avisos

La revalidación utiliza las mismas rutas universitarias. GP-DEC-045 permite renovar desde 30 días antes del vencimiento inclusive, tras vencer o después de una revocación. Iniciar sesión de nuevo no extiende la vigencia. Los cambios de universidad se rigen por §6. Avisos 30 y 7 días antes (A) con `renewal_notices` y UNIQUE por verificación/offset. Tarea interna, no HTTP público; reservar trabajo con lease, revalidar aprobación vigente, evitar avisos obsoletos, cancelar al sustituir/revocar; reintento acotado y backoff a definir según proveedor. No garantizar entrega exactamente una vez sin idempotencia de proveedor; registrar aceptación y no incluir datos personales en notificación. El estado de aviso nunca determina vigencia; cálculo de expiración en cada operación protegida. Canal de notificación y proveedor P, FCM futura integración solo según contrato aprobado.

## 11. Matriz de autorización por operación

Leyenda: S permitido sujeto a validaciones; N denegado; R restringido; P pendiente de decisión. `Revisor` añade rol explícito, no sustituye las condiciones normales de cuenta; administración no deriva de elegibilidad social.

| Operación | Sin sesión | Incompleto | Pendiente completo | Elegible | Vencido/rechazado | Suspendido/eliminación | Revisor autorizado |
|---|---|---|---|---|---|---|---|
| Auth Google | S | S | S | S | S | R (P) | S |
| Logout | N | S | S | S | S | R | S |
| Me | N | S | S | S | S | R | S |
| Perfil PATCH / catálogo GET | N | S | S | S | S | N | S si cuenta normal |
| Solicitar universidad/edad | N | N | S | S según renovación/revisión | S | N | S solo propias si elegible para solicitar |
| Verificaciones propias GET | N | S | S | S | S | N | S propias |
| Cola y decisión administrativa | N | N | N | N | N | N | S según alcance |
| Solicitar eliminación | N | S | S | S | S | R | S |
| Descubrimiento limitado (M2) | N | N (P) | S salvo política menores (P) | S | P | N | Sin privilegio adicional |
| Operaciones sociales (M3–M5) | N | N | N | S según Plan | N | N | Sin privilegio adicional |

Cuenta eliminada: no sesión. La elegibilidad social exige cuenta enabled, perfil completo, universidad actual aprobada vigente y edad aprobada. No se confía en capabilities almacenadas en dispositivo. Rechazados/vencidos, menores, incompletos y pérdida de membresías/chats anteriores requieren precisión de política. Hasta aprobación, denegar acceso de mapa de casos no definidos y no implementar mapas/Planes/chat en M1. En futuros WebSockets, revocar acceso al perder elegibilidad/membresía y definir desconexión, historial y coordinación con REST. El documento no autoriza acciones fuera de M1.

## 12. Seguridad, concurrencia y trazabilidad de implementación

- Validar sesiones y autorización en backend con guards/políticas explícitas; para cambios sensibles revalidar dentro de transacción, bloquear filas en orden consistente (cuentas afectadas por ID, sesión/solicitud, desafíos, eventos), evitando carreras con suspensión/revocación. La decisión de una operación concurrente se ordena por transacción: no garantizar cancelación retroactiva de operación ya confirmada. No usar lectura obsoleta del estado ni confiar en rol del cliente. Fallo BD deniega; mantener /health independiente de /ready.
- Usar DTO de entrada/salida distintos de modelos SQL; consultas parametrizadas, restricciones únicas y permisos de `goplan_app`, no DDL desde API. Migraciones según ADR-0010, sin tablas de producto antes de GP-DB-002 aceptada. Ningún endpoint de migración/depuración.
- Para autenticación y operación administrativa, proponer configuración por entorno, medidas contra enumeración, protección de credenciales y límites agregados. Dimensionar con pruebas y aprobar antes de liberar. Los parámetros OTP de §7 están ratificados. D04 §4.15 describe las cuotas persistentes en PostgreSQL. Los límites agregados adicionales de ADR-0014 están aprobados solo para desarrollo y pruebas sintéticas. No registrar contenido de tokens, OTP, evidencia, correo ni fechas de nacimiento en logs.
- El cliente Flutter guarda token opaco en almacenamiento seguro de plataforma (librería candidata pendiente de compatibilidad); usa Dio para Bearer y manejo de 401/403/429/503; no sigue redirecciones que puedan filtrar credencial. Navegación go_router según estado recibido, no como única barrera. Riverpod limpia sesión/estado privado en logout y evita mostrar datos anteriores. El error genérico no sustituye el mensaje claro de negocio.

| Contrato / política | Requisitos SRS | Prueba D06 mínima |
|---|---|---|
| Auth Google, logout, sesión | RF-ID-001–003,019; RNF-ID-001,003,007 | Token inválido/otro cliente, mismo sub concurrente, correo cambiado, revocación, límites exactos 24 h/168 h |
| Me, perfil, catálogo | RF-ID-003–005,011; RNF-ID-002,004 | Campos faltantes, DTO privado, mass assignment, cambio sensible, universidad deshabilitada |
| Workspace, desafío, confirmación, manual | RF-ID-006–007,012,015; RNF-ID-005 | Dominio falso/mixto, sub distinto, OTP vencido/reutilizado, quinto fallo, concurrencia y duplicidad |
| Edad, cola, decisión | RF-ID-008–010,017–018,021 | 17 años / 18 exactos, evidencia sintética, rol ajeno, autoaprobación, decisión simultánea, rollback de auditoría |
| Política de elegibilidad y renovaciones | RF-ID-013–016; RNF-ID-002 | Estado pendiente/vencido/suspendido, expiración en instante exacto, renovación y fin de mes, dos avisos únicos |
| Derechos/soporte | RF-ID-020–021; RNF-ID-004 | Solicitud sin elegibilidad, repetición, revocación, no afirmar eliminación sin prueba |
| Infraestructura y CI | RNF-ID-006,008; ADR-0010 | PostgreSQL aislado, migración/rol, tests backend y Flutter, Android sintético; no datos reales |

## 13. Revisión y entrega

Se conservan las 13 rutas preliminares del SDD §7. Se incorpora como propuesta la ruta explícita Workspace (§7.1), porque faltaba definir cómo probar control del correo Google institucional sin guardar el ID token original. Total: 14 rutas candidatas de negocio; dos rutas de infraestructura permanecen intactas. No se ha introducido un endpoint para subir evidencias, ver perfiles ajenos, conceder roles ni moderar. El D04 conserva sus doce tablas; si se decide persistir outbox de correo, contadores adicionales, evidencia de revisión o un procedimiento de derechos, revisar modelo y contratos conjuntamente antes de programar.

Quedan pendientes de ratificación los siguientes puntos.

1. Ruta Workspace y su protección contra replay, regla de edad para nacimientos del 29 de febrero.
2. Límites agregados adicionales del correo de verificación en producción, proveedor de correo, revisión administrativa puntual, procedimientos de soporte y eliminación.
3. Política de mapa reducido ante menores, rechazados o vencidos, cambios sensibles, efectos posteriores en Planes y membresías.
4. Catálogo, dominios y matrícula vigente reales, configuración OAuth fuera de desarrollo controlado, rol reforzado y revisión legal y de privacidad de evidencias.

Los casos reales sujetos a estas condiciones permanecen deshabilitados. El login inicial tiene un protocolo independiente para QA-M1-071 según GP-DEC-031.

D06 detallará pruebas reproducibles por endpoint y política, incluyendo errores, concurrencia, transacciones, migraciones y UX Flutter. D07 definirá historias pequeñas con criterios de aceptación y dependencias. Antes de enviar a Codex: consolidar D03–D07 y ADR-0010/0011, revisar la habilitación parcial de M1, registrar contradicciones/preguntas pendientes, y realizar un único PR documental. Verificar versiones/compatibilidades antes de instalar paquetes. No marcar GP-REQ-001, GP-TECH-001 ni M0/M1 Done por estos documentos.

**Estado real:** contrato redactado y contrastado con D02–D04; no código, tablas, endpoints ni pruebas ejecutadas; no cambios a GitHub. Las decisiones A son las aprobadas en conversación. Los DTO y reglas D/P requieren revisión y validación antes de implementación.

## Procedencia y ajustes editoriales de integración

Fuente: `GoPlan_M1_Paquete_Documental_v0.1.zip`, entrada `GoPlan_D05_Contratos_API_REST_M1_v0.1.md`; instrucciones de consolidación: `LEEME_CODEX.md`. Incorporación documental del 2026-12-07, sin sustituir D02 integrado.

[SRS vigente](../../requirements/SRS.md) · [SDD](SDD.md) · [D04](DATA_MODEL.md) · [D05](API_CONTRACTS.md) · [D06](TEST_PLAN.md) · [D07](IMPLEMENTATION_BACKLOG.md) · [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) · [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md)

Se conservan versión, fecha e identificadores del original. La consolidación inicial clasificó la ausencia de refresh propio como D conforme a D06 §14. El registro posterior de GP-DEC-023 y GP-DEC-027 se refleja en §5. La fotografía propia está contemplada en ADR-0013. GP-DEC-040–049 actualizan la vía OTP, la cancelación, el calendario y los avisos. Workspace se difiere. Los roles y la evidencia de revisión siguen pendientes. La evidencia de implementación se registra en PROJECT_STATUS.md.

Se conservan las puertas G0–G4 de D07: integrar documentos no autoriza implementación ni datos reales y no cierra GP-REQ-001, GP-TECH-001 ni M0/M1. Los comentarios sobre futuras entregas reflejan la secuencia de elaboración original; los enlaces anteriores señalan sus documentos complementarios en esta consolidación.
