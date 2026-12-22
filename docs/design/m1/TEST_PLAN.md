# GoPlan — Documento 06: Plan de pruebas y aseguramiento de calidad

**Código:** GP-QA-M1-001 | **Versión:** 0.1 | **Fecha:** 2026-12-07\
**Estado:** plan base con ejecuciones parciales por historia. [Estado del proyecto](../../PROJECT_STATUS.md) y [evidencia de GP-ID-005](../../evidence/gp-id-005/README.md).\
**Ámbito:** M1 — Identidad y verificación y su dependencia de migraciones formales.\
**Historias:** GP-REQ-001, GP-TECH-001, GP-ID-001 (padre); candidatos GP-DB-002 y GP-ID-002–008. GP-QA-001 continúa siendo la historia de validación global M7.\
**Fuentes:** [GP-SRS-001 v0.1 (D02)](../../requirements/SRS.md), PR #10 y línea base `e7031ad7c3b8255906d428a87792e287f081536e`; [GP-SDD-001 v0.1 (D03)](SDD.md), [GP-DAT-001 v0.1 (D04)](DATA_MODEL.md), [GP-API-CONTRACT-001 v0.1 (D05)](API_CONTRACTS.md) y GP-DEC-010–015. [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) y [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md) registran las decisiones aceptadas en conversación, con el alcance acotado acreditado por el paquete. El [D07](IMPLEMENTATION_BACKLOG.md) conserva historias y puertas G0–G4.

**Procedencia y consolidación editorial:** `GoPlan_D06_Plan_de_Pruebas_M1_v0.1.md` del paquete `GoPlan_M1_Paquete_Documental_v0.1.zip`, según su `LEEME_CODEX.md`, incorporado el 2026-12-07. Se mantienen la distinción A/D/P y las referencias históricas a D07 y los ADR. Al incorporar el documento los 72 casos estaban en **Not Run**. Cada historia registra por separado los resultados de las variantes ejecutadas.

## 1. Objetivo y alcance

Demostrar mediante evidencia reproducible que GoPlan autentica al usuario, exige sus datos mínimos, verifica universidad y mayoría de edad independientemente y concede únicamente los permisos correspondientes. Probar también el rechazo de operaciones ilegítimas, la atomicidad de las decisiones y la seguridad de las sesiones. Las pruebas se diseñan antes del código y sirven de criterio de aceptación para Codex.

No se implementan en M1 mapa, Planes, solicitudes de participación, chat ni moderación integral. Se prueban sus futuras condiciones de elegibilidad como funciones/políticas del dominio, no como endpoints ficticios públicos. La validación completa de ubicación, cupos, membresías, bloqueos, mensajes y beta queda en M2–M7. No se autoriza el tratamiento de documentos reales, el despliegue público ni el uso de cuentas universitarias de terceros.

Convenciones: **A** = criterio de producto/arquitectura ratificado; **D** = diseño derivado sujeto a aceptación de D03–D05; **P** = criterio pendiente de decisión (no puede contabilizarse como aprobado). Todos los casos de este documento parten en **Not Run**. Los resultados esperados no constituyen resultados de ejecución. La propuesta de orden y prioridad es revisable en D07.

## 2. Estrategia y niveles de prueba

| Nivel | Qué verifica | Ejecución prevista |
|---|---|---|
| Unitario backend | Reglas de elegibilidad, reloj, validación, DTO, errores y límites | `node:test`, reloj inyectado y adaptadores controlados |
| Integración HTTP | Contratos de D05, autenticación, guards, filtros, estados y errores | NestJS de prueba; adaptadores Google y correo sustituidos por DI únicamente en tests |
| Integración PostgreSQL | Restricciones, índices únicos, migraciones, privilegios, transacciones y carreras reales | PostgreSQL/PostGIS aislado mediante Compose, conexiones independientes |
| Flutter unit/widget | Repositorios, estado Riverpod, navegación, respuestas Dio, privacidad de pantallas | `flutter test`, repositorios/transportes de prueba |
| E2E Android sintético | Flutter → NestJS → PostgreSQL, verificación por revisor de prueba | Emulador/dispositivo aislado; build de prueba sin credenciales ni documentos reales |
| Integración externa controlada | Google real, envío de correo, renovación y operación manual | Solo tras configuración, autorización y protección de datos aprobadas; no sustituir por mocks |

No introducir otra herramienta de pruebas o dependencia sin justificar y comprobar compatibilidad con la línea base. Mantener Node/NestJS/pg y Flutter fijados por los lockfiles del repositorio. No instalar versiones en este documento.

## 3. Entorno, datos y reproducibilidad

- Usar base de datos y volumen desechables por ejecución; puerto loopback libre, credenciales efímeras, proyecto Compose único. Prohibido limpiar volúmenes de trabajo, producción o de otras historias. El rol de ejecución es `goplan_app`, no superusuario; probar `goplan_migrator` por separado. Mantener /health y /ready independientes.
- Sembrar usuarios sintéticos A (sin perfil), B (perfil completo, universidad pendiente), C (universidad aprobada y edad pendiente), D (ambas aprobadas), E (universidad vencida), F (suspendida), G (eliminación solicitada), H (revisor autorizado), I (sin rol), J (menor confirmado); una universidad sintética habilitada, un dominio de estudiantes exclusivo, un dominio mixto y un dominio deshabilitado. Usar `.example`, nombres ficticios y referencias `synthetic:` exclusivamente en pruebas. Separar fixtures por caso y no depender del orden de ejecución.
- Adaptadores de autenticación y correo falsos bajo inyección de dependencias en tests; producción no tendrá endpoint de login de prueba ni opción de saltar verificaciones. Los casos criptográficos requieren además pruebas del adaptador real con credenciales/firmas de prueba controladas y audiencia inválida, no solo simular un booleano. No guardar tokens reales en fixtures.
- Tiempo congelado e inyectable en política y persistencia; capturar un instante coherente por operación. Base de referencia `2026-12-07T12:00:00Z`. Sesión emitida en t0: límite absoluto t0 + 168 h; inactividad desde última actividad exitosa + 24 h. Para límites usar justo antes, exacto y justo después. Edad como fecha civil America/Lima. La renovación usa los seis meses calendario de GP-DEC-045. La regla de mayoría de edad para nacimientos del 29 de febrero en año no bisiesto sigue pendiente.
- En pruebas concurrentes usar conexiones `pg` distintas y barrera de sincronización determinista, no solo dos llamadas secuenciales; repetir con ambos órdenes de confirmación y timeout acotado. Verificar filas/eventos después de cada carrera y registrar SQLSTATE/error controlado sin datos sensibles.
- Pruebas de fallo: BD caída, timeout de Google, correo rechazado e incierto, fallo entre escritura y auditoría, pérdida de respuesta, proceso interrumpido. No usar servicios reales ni enviar correos durante CI. Los tiempos y códigos de salida deben registrarse con commit y entorno.

## 4. Matriz de casos: migraciones y base técnica

Cada fila es un caso de prueba identificable; las variantes se registrarán individualmente en ejecución. Prioridad crítica (C) implica bloqueo de la historia; alta (H) requiere resolución o aceptación expresa de riesgo residual sin rebajar seguridad.

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-001 | BD limpia aislada; ejecutar migración de prueba sin tablas de producto | Historial y esquema de prueba creados; PostGIS disponible; roles separados | BD / C / ADR-0010 |
| QA-M1-002 | Volumen existente con bootstrap y fila centinela; aplicar migración pendiente | Conserva datos y extensión; migración aplicada una vez; no recrea volumen | BD / C / ADR-0010, ADR-0008 |
| QA-M1-003 | Ejecutar de nuevo migrador sobre historial al día | Ningún cambio duplicado; salida controlada | BD / C / ADR-0010 |
| QA-M1-004 | Dos procesos migradores simultáneos | Bloqueo efectivo; una aplicación por versión; otro proceso espera o falla según contrato; sin divergencia | BD / C / ADR-0010 |
| QA-M1-005 | Migración deliberadamente inválida después de DDL transaccional | Rollback del cambio y sin versión marcada como aplicada; recuperación documentada | BD / C / ADR-0010 |
| QA-M1-006 | Con `goplan_app`, intentar CREATE/ALTER/DROP en esquema de producto y alterar historial | Denegado; operaciones DML autorizadas sí funcionan. No afectar PostGIS | BD / C / ADR-0010, RNF-ID-002 |
| QA-M1-007 | Alterar archivo de migración aplicado en entorno de prueba; simular esquema incompatible | Detectar divergencia mediante control de historial/checksum documentado o verificación del proceso; no asumir que la herramienta lo trae por defecto | BD / H / D |
| QA-M1-008 | Detener y recuperar BD aislada con API viva | /health conserva contrato; /ready 503 y luego 200; operación protegida falla cerrada con 503 durante indisponibilidad | HTTP/BD / C / RNF-ID-002, ADR-0008 |

## 5. Matriz de casos: autenticación y sesiones

Rutas: `POST /v1/auth/google`, `POST /v1/auth/logout`, `GET /v1/me`. Contrato D05 §§4–5, ADR-0011. Sesión opaca PostgreSQL, revocación y límites 24 h/7 días son A. Ausencia de refresh token GoPlan es D, pendiente de aceptación del diseño.

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-009 | Intercambiar ID token válido de fixture con perfil Google incompleto | 200, identidad y cuenta nuevas, sesión normal; datos ausentes no inventados; perfil incompleto | HTTP/BD / C / RF-ID-001,003 |
| QA-M1-010 | Variantes: firma inválida, emisor ajeno, audiencia distinta, expirado, sub ausente, azp incorrecto cuando aplica | 401 GOOGLE_TOKEN_INVALID; cero altas/sesiones; no claims ni detalles internos | Unit/HTTP / C / RNF-ID-001 |
| QA-M1-011 | Google/dependencia necesaria no disponible y sin validación posible | 503 SERVICE_UNAVAILABLE; no otorgar sesión por excepción | HTTP / C / RF-ID-001, RNF-ID-001 |
| QA-M1-012 | Dos intercambios simultáneos mismo sub | Una cuenta y una identidad; sesiones según política; ninguna fila huérfana | BD/HTTP / C / RF-ID-002 |
| QA-M1-013 | Dos sub distintos con correo coincidente; luego mismo sub con correo cambiado | Nunca fusionar por email; mismo sub conserva cuenta; reevaluar prueba dependiente sin elevar elegibilidad (D) | BD/HTTP / C / RF-ID-002,006 |
| QA-M1-014 | Inspeccionar respuesta, BD y logs tras login; enviar token Google como Bearer GoPlan | Token opaco solo en emisión; digest único almacenado, nunca token en claro; token Google no autoriza GET /me | HTTP/BD / C / RNF-ID-003,007 |
| QA-M1-015 | Sin Bearer, Bearer malformado, aleatorio, revocado; GET /me | 401; WWW-Authenticate donde corresponde; sin datos privados | HTTP / C / RF-ID-019 |
| QA-M1-016 | Sesión sin actividad; probar t0+24h−1ms, exacto y posterior en fixtures independientes | Antes válida; desde límite 401; no actualizar última actividad ni revivir | Unit/BD / C / ADR-0011 |
| QA-M1-017 | Sesión activa con actividad reciente; t0+168h−1ms, exacto y posterior | Antes válida si demás condiciones; desde límite 401; actividad no extiende máximo absoluto | Unit/BD / C / ADR-0011 |
| QA-M1-018 | Logout válido, repetir con token revocado y probar GET /me; segundo dispositivo activo | 204 logout, repetición genérica 204 (D); sesión revocada 401 en GET; otras sesiones no revocadas por defecto | HTTP/BD / C / RF-ID-019 |
| QA-M1-019 | BD caída al hacer logout | 503; Flutter puede limpiar localmente, no afirmar revocación remota; reintento controlado | HTTP/Flutter / C / D05 §5.2 |
| QA-M1-020 | Revocación o suspensión concurrente con operación protegida | Si revocación confirma primero, operación denegada; si operación confirma primero, no prometer reversión retroactiva; sin uso de estado obsoleto | BD / C / RNF-ID-002 |
| QA-M1-021 | Nonce ausente, incorrecto o vencido; verificador incorrecto; repetición; dos canjes simultáneos; rollback al fallar persistencia; límites y limpieza; cancelación y pérdida de respuesta | Rechazo genérico de canjes inválidos, a lo sumo una sesión por desafío concurrente, rollback de consumo/cuenta/sesión, `429` con `Retry-After`, limpieza acotada y desafío fresco por reintento manual. Inspeccionar almacenamiento y logs con datos sintéticos. | HTTP/BD/Flutter / C / ADR-0012 |

## 6. Matriz de casos: perfil y catálogo

Rutas: `GET /v1/me`, `PATCH /v1/me/profile`, `GET /v1/universities` y los recursos de fotografía privada descritos en D05 §6.4 y ADR-0013.

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-022 | Omitir individualmente cada campo obligatorio; omitir ambos opcionales | Con un obligatorio ausente perfil incompleto; si solo faltan opcionales, completo | Unit/HTTP / C / RF-ID-003–004 |
| QA-M1-023 | PATCH de perfil con nombres Unicode válidos; luego vacío, fecha imposible/futura, null obligatorio, tipos erróneos y longitud excesiva | Valores válidos persisten; inválidos 400 sin cambio parcial; no rechazar apellidos compuestos | HTTP / H / RF-ID-004, D05 §6.2 |
| QA-M1-024 | PATCH con role, verified, status, loginEmail, expiresAt, userId o campo desconocido | 400 VALIDATION_ERROR; no mutar campos de servidor ni conceder roles | HTTP/BD / C / RNF-ID-002 |
| QA-M1-025 | Foto ajena, URL arbitraria, binarios en PATCH, falta foto Google; carga propia válida e inválida; importación del atributo firmado | Rechazar referencias ajenas, obsoletas y externas. Aceptar imágenes válidas exclusivamente en los recursos dedicados, acotar bytes y píxeles, recodificar y retirar metadatos. Una foto ausente permite iniciar sesión y deja el perfil incompleto. Una carga fallida conserva la foto anterior. La foto propia persiste al iniciar sesión de nuevo. La recuperación requiere titularidad. | HTTP/Flutter / C / RF-ID-004, RNF-ID-004 |
| QA-M1-026 | Seleccionar universidad inexistente/deshabilitada; consultar catálogo con cursor válido/inválido y límites | No guardar selección inválida; lista solo habilitadas, orden estable; cursor inválido 400; no dominios internos | HTTP / H / RF-ID-005 |
| QA-M1-027 | Repetir mismo PATCH; cambiar universidad/fecha después de verificación | Repetición sin efectos duplicados; cambio sensible invalida aprobación afectada y cancela solicitudes/avisos incompatibles en transacción (D) | BD/HTTP / C / D04 §6, D05 §6.2 |
| QA-M1-028 | Consultar perfil propio con ID de otro usuario, sesión ajena, estado restringido; analizar serialización | Solo DTO autorizado, sin sub, digest, claims, IDs de revisores ni PII ajena; no perfil completo en restricted | HTTP / C / RNF-ID-002,004 |

Para GP-ID-004, QA-M1-027 comprueba la repetición y la persistencia previa a las verificaciones. La invalidación transaccional de aprobaciones, solicitudes y avisos se verifica en GP-ID-005/006. QA-M1-029 comprueba la denegación de capacidades sociales en este incremento; las rutas y los efectos de solicitud de verificación se acreditarán cuando estén implementados. Las cargas, el candidato firmado y las respuestas remotas de fotografía usan fixtures sintéticos en las pruebas. Las variantes de prellenado de QA-M1-009/012/013/021/022/027/064 incluyen atributos firmados opcionales, inválidos o parciales, concurrencia y rollback del intercambio, conservación de los valores previamente editados, presentación del MeDto y restauración del formulario. La regresión física controlada de QA-M1-071 verifica adicionalmente esos comportamientos con la cuenta autorizada, sin registrar sus valores privados.

## 7. Matriz de casos: verificación universitaria y correo

Aplicar D05 §7.2–7.4 con catálogo y correos sintéticos. La política ratificada establece seis dígitos, vigencia de diez minutos, cinco intentos por desafío, 60 segundos entre emisiones y cinco emisiones por hora tanto por cuenta como por correo. Workspace permanece diferido.

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-029 | Solicitar verificación sin sesión, con perfil incompleto o cuenta restringida | 401/403 según contrato; no crear solicitud, código ni envío | HTTP/BD / C / RF-ID-006–007 |
| QA-M1-030 | Workspace: misma identidad, hd y correo verificado, dominio exacto exclusivo, política de matrícula habilitada | 201 aprobado, vigencia y dos avisos; no aprobar edad. Ruta y política D/P | HTTP/BD / C / RF-ID-006 |
| QA-M1-031 | Workspace: hd ausente, falso sufijo, Gmail personal, token otro sub, dominio deshabilitado | No aprobación; 403 genérico para identidad/dominio no autorizado; sin fuga de existencia | HTTP / C / RF-ID-006, RNF-ID-001 |
| QA-M1-032 | Dominio mixto o correo sin prueba de matrícula activa; vía Workspace o OTP válido | Queda pendiente revisión manual; control de correo no equivale a matrícula activa | HTTP/BD / C / RF-ID-006–007 |
| QA-M1-033 | Crear desafío válido; adaptador acepta envío; inspeccionar persistencia | 202 con IDs/expiración, nunca OTP; HMAC ligado a desafío, sin código claro; sigue pendiente | HTTP/BD / C / RNF-ID-005 |
| QA-M1-034 | Reenviar antes y después de 60 s. Intentar el código previo | Antes se devuelve 429. El nuevo código invalida el anterior y se conservan las cuotas acumuladas | HTTP/BD / C / D05 §7.2 |
| QA-M1-035 | Confirmar justo antes, en el límite y después de 10 min con casos separados | Antes se acepta el código válido. Desde el límite se devuelve 409 CHALLENGE_UNAVAILABLE | Unit/HTTP/BD / C / D05 §7.3 |
| QA-M1-036 | Introducir cinco códigos incorrectos y comprobar la persistencia antes de intentar el correcto | 400 INVALID_CODE por fallo evaluado. Se persiste el contador y el quinto intento invalida el código. El siguiente devuelve 409 o 429 según el límite aplicable | HTTP/BD / C / D05 §7.3 |
| QA-M1-037 | Usuario distinto confirma challengeId ajeno; probar múltiples IDs aleatorios | 404 genérico, no consumir ni aumentar contador del titular; sin enumeración | HTTP/BD / C / RNF-ID-002,005 |
| QA-M1-038 | Dos confirmaciones simultáneas del mismo código; repetir después | Solo una consume y decide; otra 409; exactamente una decisión y dos avisos si aprobado | BD/HTTP / C / RNF-ID-005 |
| QA-M1-039 | Dos cuentas intentan verificar mismo correo; dos solicitudes simultáneas por mismo tipo | No dos aprobaciones incompatibles ni dos pendientes por tipo; conflicto controlado, revisión sin identificar otra cuenta | BD/HTTP / C / RF-ID-006–007, RNF-ID-005 |
| QA-M1-040 | Envío fallido conocido, timeout incierto, pérdida de respuesta posterior a consumo | 503 en fallo conocido y desafío invalidado según D05; incierto no reemitir automáticamente; no garantizar entrega/atomicidad; GET estado tras pérdida de respuesta | HTTP/BD / C / D05 §§7.2–7.3 |
| QA-M1-041 | Solicitar vía manual con cuerpo vacío; repetir; enviar documento/DNI/imagen/URL | 201 pendiente; duplicada 409 VERIFICATION_PENDING; datos no permitidos rechazados y no persistidos | HTTP/BD / C / RF-ID-007,021 |
| QA-M1-042 | Rechazar con motivo permitido; crear nueva solicitud | Motivo visible al titular sin evidencia ni revisor; nueva solicitud sin sobrescribir historial | HTTP/BD / H / RF-ID-011–012 |

GP-DEC-040–049 autorizan GP-ID-005 con los valores OTP y calendario ratificados. QA-M1-030/031 de Workspace quedan diferidas por GP-DEC-042. QA-M1-032 cubre el OTP de dominio mixto; QA-M1-042 requiere decisión administrativa GP-ID-006. QA-M1-056 cubre creación de renovación pendiente, aprobación automática y expiración efectiva en GP-ID-005; la variante de rechazo por revisor se difiere. QA-M1-058 cubre registro único y cancelación de avisos; selección, lease y envío efectivo corresponden a GP-ID-007. El fake capturable se emplea únicamente en pruebas y las respuestas de API excluyen OTP y correos privados. [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md).

**Variantes adicionales de GP-ID-005 para GP-DEC-047–049**

| Casos existentes | Comprobación |
| --- | --- |
| 033–037 | `expectedVerificationId` explícito, reenvío desactualizado, titularidad y rechazo de ID desconocido. Cancelar una solicitud con código válido, vencido o agotado. Verificar los 60 s y las cuotas después de cancelar y cambiar el correo. |
| 038–041 | Doble cancelación con un solo evento y reversión si falla el registro. Competencia con confirmación, reenvío y entrega tardía. Perder la respuesta antes o después de confirmar la transacción, reconciliar con GET y solicitar manualmente otra vía. |
| 055–058 | La cancelación de una renovación conserva la aprobación vigente, su vencimiento y los dos avisos. |
| 065–066, 070 | Salir para consultar el correo y regresar con sesión revalidada. Comprobar vigencia de servidor y esperas independientes, volver desde el perfil y cambiar de titular sin transferir esperas ni datos. Repetir en Android con el [procedimiento sintético](../../evidence/gp-id-005/README.md). |

## 8. Matriz de casos: edad y revisión administrativa

Rutas D05 §§8–9. La aprobación sintética es una fixture de procedimiento, no una comprobación real de edad.

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-043 | Fecha declarada o Google válido sin revisión; solicitar edad con perfil completo | 201 pendiente por método manual; no aprobación automática ni acceso social | HTTP / C / RF-ID-008 |
| QA-M1-044 | Evaluar fecha local un día antes del cumpleaños 18, día exacto y posterior | Menor no aprobable aunque revisor lo intente; desde 18, aprobación solo con evidencia sintética válida y demás requisitos | Unit/HTTP / C / RF-ID-009 |
| QA-M1-045 | Nacimiento 29 de febrero; probar 28 feb y 1 mar no bisiestos | Caso P: candidato conservador 1 mar; no afirmar regla legal ni liberar real hasta ratificación | Unit / C / P |
| QA-M1-046 | Revisor sin rol, con dominio institucional, con rol revocado, o revisa solicitud propia | 403 para falta de rol/autoaprobación o autorrechazo; recurso fuera de alcance 404; ningún cambio | HTTP/BD / C / RF-ID-017 |
| QA-M1-047 | Revisor autorizado consulta cola con filtros y cursor; revisar salida | Solo pendientes autorizadas, excluye propias; no nombre completo, correo, foto, nacimiento ni documento en cola | HTTP / C / D05 §9.1 |
| QA-M1-048 | Revisor autorizado aprueba edad de adulto; rechaza otra con motivo válido; rechaza sin motivo | 200 y evento de cada decisión válida; 400 en cuerpo inválido; aprobación de edad sin expiración periódica; no modifica universidad | HTTP/BD / C / RF-ID-008,010,017–018 |
| QA-M1-049 | Dos revisores deciden simultáneamente; variante aprobación vs cambio sensible de perfil | Una única decisión efectiva; segunda 409, o solicitud invalidada por cambio previo; sin aprobar datos obsoletos | BD/HTTP / C / RF-ID-017–018 |
| QA-M1-050 | Inyectar fallo de auditoría después de actualizar aprobación | Rollback de aprobación, eventos y avisos asociados; error genérico; sin privilegios parciales | BD / C / RF-ID-018 |
| QA-M1-051 | Revisor intenta editar/eliminar eventos, añadir rol o almacenar evidencia en campos no previstos | Denegación por privilegios y DTO; eventos append-only para app; no endpoint de concesión abierto | BD/HTTP / C / RNF-ID-002,004 |

## 9. Matriz de casos: elegibilidad, vigencia, avisos y derechos

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-052 | Combinar cuenta habilitada/restringida, perfil completo/incompleto y universidad/edad independientes | Solo todas las condiciones válidas habilitan socialEligible; una sola verificación no basta; verificar cada combinación en política | Unit/HTTP / C / RF-ID-010,014 |
| QA-M1-053 | Pendiente con perfil completo, sin verificación plena | Capacidad de mapa reducido según GP-DEC-014; operaciones sociales y Plan privado denegadas. Probar política, no inventar endpoints M2 | Unit / C / RF-ID-013–014 |
| QA-M1-054 | DTO futuro de descubrimiento reducido con identidades y coordenadas exactas en fixture | Contrato de política no autoriza esos campos. Prueba de serialización espacial real diferida a M2; no declarar privacidad espacial implementada | Unit / C / RF-ID-013, REF-07 |
| QA-M1-055 | Universidad aprobada t0; reloj justo antes, en y después de expiresAt, sin tarea programada | Vigente antes; expired y socialEligible=false desde límite; cuenta y registros conservados | Unit/BD / C / RF-ID-015 |
| QA-M1-056 | Renovar mientras aprobación vigente; luego aprobar, rechazar o dejar vencer | Renovación pendiente no quita aprobación vigente; rechazo no invalida automáticamente aprobación previa; vencimiento deniega; nueva aprobación válida sustituye anterior | BD/HTTP / C / RF-ID-015, D04 §6 |
| QA-M1-057 | Aprobar 31 de agosto de año común siguiente y variante bisiesta; comparar hora local/UTC | Ajustar al 28/29 de febrero conservando la hora local. Ventana de 30 días. Un nuevo acceso no extiende la vigencia | BD / H / GP-DEC-045 |
| QA-M1-058 | Crear renovación aprobada, generar aviso a 30/7, repetir tarea y sustituir/revocar antes del envío | Dos offsets únicos por aprobación; avisos obsoletos cancelados; lease y revalidación; reintento no implica entrega exactamente una vez | BD / H / RF-ID-016 |
| QA-M1-059 | Probar rechazados/vencidos/incompletos y menor confirmado/declarado bajo umbral | Social siempre denegado; mapa de estados no definidos denegado provisionalmente hasta aprobación. No confundir falta de evidencia con minoría confirmada | Unit / C / P |
| QA-M1-060 | Solicitar eliminación siendo pendiente, suspendido con sesión restricted o verificado; repetir | 202 deletion_requested (D), restricción y revocación; token previo 401; repetición con sesión restringida nueva sin duplicar evento; no afirmar eliminación final | HTTP/BD / C / RF-ID-020 |
| QA-M1-061 | Cuenta eliminada; reautenticación Google; consultar derechos | Sin sesión ni recreación automática fuera de política; canal externo pendiente. Probar solo transición sintética hasta definir retención, cancelación y reingreso | HTTP / C / RF-ID-020–021, P |
| QA-M1-062 | Inspección de BD, API, logs, backups de prueba y fixtures tras revisión y rechazo | Sin documento real, DNI, biometría, token o código claro. Validación de eliminación real requiere política, plazos y evidencia posterior, no se infiere de ausencia en fixtures | Seguridad / C / RF-ID-021, RNF-ID-003–004,008 |

## 10. Matriz de casos: cliente móvil y validación integrada

| ID | Precondición y acción | Resultado esperado | Nivel / prioridad / fuente |
|---|---|---|---|
| QA-M1-063 | Cancelar Google, error de red y login exitoso simulado | Cancelación sin cuenta falsa ni crash; error controlado; login lleva a perfil/estado correcto | Widget / H / RF-ID-001–003 |
| QA-M1-064 | Completar perfil con campos faltantes y respuesta 400 del servidor | Mensaje útil por campo; no desbloquear por UI; permitir omitir semestre/bio; no registrar valores privados | Widget / H / RF-ID-004 |
| QA-M1-065 | Respuestas 401, 403, 429 con Retry-After, 503 y timeout ambiguo POST/PATCH | 401 limpia sesión inválida; 403 muestra restricción sin logout por defecto; 429 espera plazo; 503 recuperable; consulta estado antes de repetir escrituras | Unit/widget / C / D05 §3 |
| QA-M1-066 | Reinicio app con token válido; expiración, logout y cambio de usuario | Restaurar solo sesión válida desde almacenamiento seguro; limpiar caché/estado privado y navegación; no mostrar perfil anterior | Widget/Android / C / RNF-ID-003 |
| QA-M1-067 | Abrir ruta restringida directamente, modificar capabilities locales o redirección HTTP a otro host | Guards y backend deniegan operaciones sin permiso; no reenviar Bearer a otro host | HTTP/Flutter / C / RNF-ID-002–003 |
| QA-M1-068 | Ejecutar Android E2E: usuario sintético, perfil, universidad pendiente, edad pendiente, revisor autorizado, ambas aprobadas | Cambios reales en BD y API, UI consulta estado actualizado, capacidades correctas; nunca simular mapa/chat de producción | E2E / C / RF-ID-001–019 |
| QA-M1-069 | E2E negativo con revisor sin rol, usuario menor o sesión revocada y acceso HTTP directo | Denegación en servidor; UI recuperable; sin fuga de datos ni elevación de permisos | E2E / C / RNF-ID-002 |
| QA-M1-070 | CI desde checkout limpio, lockfiles y base aislada; repetir regresión existente | Lint, typecheck, formato, tests backend/PostGIS, analyze/test/build Flutter; resultados vinculados al SHA exacto | CI / C / RNF-ID-006,008 |
| QA-M1-071 | Probar Credential Manager y Google real con los clientes Android/Web Dev autorizados y una cuenta permitida; verificar aud/iss/sub, azp y hd si aparecen, nonce por intento y cancelación | Desarrollo controlado tras pasar las pruebas de seguridad; consentimiento y configuración aprobados, scopes mínimos, ejecución y evidencia fuera de CI. [Procedimiento](ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real) | Externa / C / RNF-ID-001,007 |
| QA-M1-072 | Operación real de correo, revisión manual, derechos y eliminación de evidencia, con procedimiento aprobado | Prueba autorizada y mínima, trazabilidad y eliminación verificables, ningún documento en repositorio. P hasta resolver política y seguridad | Operativa / C / RF-ID-006–008,020–021 |

## 11. Trazabilidad y paquetes de aceptación

Los IDs de historias nuevas se conservan como candidatos de D03 hasta registrar D07; no se crean historias ni se cambia el estado de GitHub aquí.

| Historia candidata | Casos de puerta mínima | Requisitos principales |
|---|---|---|
| GP-DB-002 | 001–008, 070 | ADR-0010, ADR-0008; sin tablas de producto |
| GP-ID-002 | 012–017, 020, 024, 052, 062, 070 (subconjunto de persistencia/política base) | RF-ID-002,019, RNF-ID-002–003 |
| GP-ID-003 | 009–021, 063, 065–067, 070; 071 para Google real | RF-ID-001–003,019; RNF-ID-001,003,007 |
| GP-ID-004 | 022–029, 064, 070 | RF-ID-003–005,011 |
| GP-ID-005 | 029–042, 055–058, 065–066, 070; correo real parte de 072 | RF-ID-006–007,012,015–016; RNF-ID-005 |
| GP-ID-006 | 043–051, 062, 070; revisión real parte de 072 | RF-ID-008–010,017–018,021 |
| GP-ID-007 | 052–062, 065–067, 070; derechos reales parte de 072 | RF-ID-013–016,020–021 |
| GP-ID-008 | Regresión completa aplicable 001–070, E2E 068–069 y puerta externa 071–072 | RNF-ID-006,008 y conjunto RF/RNF |

Las puertas de cada historia se aplican a la parte de la funcionalidad que entrega. D07 deberá especificar qué casos son aplicables al incremento; no exigir un endpoint futuro a una historia de migraciones. Los casos bloqueados por P no se consideran aprobados por pasar una variante sintética.

## 12. Ejecución, evidencia y métricas

### Comandos de regresión de referencia

Los comandos corresponden a scripts conocidos de la base técnica. No fueron ejecutados en esta entrega. Confirmar que existen en el commit de ejecución y ampliar los scripts para que descubran las nuevas suites; no confiar en que `test:database` actual ejecute automáticamente futuros archivos.

```sh
# Desde la raíz (Flutter con SDK y lockfile de la línea base)
flutter pub get --enforce-lockfile
dart format --output=none --set-exit-if-changed lib test
flutter analyze
flutter test
flutter build apk --debug

# Backend: instalar desde lockfile, comprobar y probar
npm --prefix backend ci
npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend run format:check
npm --prefix backend test
# Solo con DB_* configuradas contra la BD de prueba aislada:
npm --prefix backend run test:database
# La suite de migraciones crea su propio proyecto de prueba:
npm --prefix backend run test:migrations
```

GP-DB-002 incorpora `npm run migrations:up` como comando explícito. Backend CI invoca `test:migrations` y falla si alguna comprobación falla. La suite da cobertura a la migración técnica y conserva los volúmenes preexistentes. [Procedimiento, resultados y variantes diferidas](../../PROJECT_STATUS.md#gp-db-002)

### Registro por caso

| Campo | Ejemplo de formato (no resultado real) |
|---|---|
| Caso / variante | QA-M1-016 / límite exacto |
| Historia / requisito | GP-ID-003 / ADR-0011 |
| SHA, fecha UTC y entorno | Pendiente de ejecución |
| Precondición y fixture | Sesión sintética emitida en t0 |
| Comando / job / evidencia | Pendiente; enlace a job y log redactado |
| Resultado esperado / observado | 401 / no observado |
| Estado | Not Run |
| Defecto / responsable / reejecución | No asignado |

Estados: Not Run, Pass, Fail, Blocked, Not Applicable (con justificación y aprobación de alcance). Registrar resultado de cada variante, no sumar como aprobadas las que no se ejecutaron. Métricas: cobertura de requisitos = requisitos con casos trazables / requisitos aplicables; ejecución = casos ejecutados / casos aplicables; tasa de éxito = Pass / (Pass + Fail); reportar Blocked y Not Run por separado. No usar porcentaje de código cubierto como sustituto de pruebas negativas. No definir umbral artificial de cobertura de líneas sin medir y revisar primero.

Evidencias propuestas: `docs/evidence/<historia>/` con nota breve, SHA, comandos, IDs de CI, capturas Android sintéticas y log redactado cuando sea necesario. No subir dumps de datos personales, archivos .env, tokens, documentos o logs completos sensibles. La revisión de CI debe confirmar que los jobs corresponden al SHA revisado y que no omitieron suites relevantes.

## 13. Gestión de defectos y puertas de calidad

| Severidad | Ejemplo | Regla de aceptación |
|---|---|---|
| S1 crítica | Menor obtiene elegibilidad, autoaprobación, exposición de ubicación/datos, fuga de tokens, pérdida de datos | Bloquea entrega afectada; corregir y reejecutar |
| S2 alta | Expiración o revocación incorrecta, doble aprobación, flujo principal bloqueado, migración irreproducible | Bloquea la historia afectada |
| S3 media | Error recuperable de UX o validación secundaria sin riesgo de seguridad | Corregir o aceptar explícitamente con ticket y alcance |
| S4 baja | Detalle visual/documental menor | Registrar y priorizar; no ocultar |

**G0 — Puerta documental:** revisar e incorporar D03–D07 y ADR-0010/0011, reconciliar SRS/matriz y backlog, y comprobar PR/CI. La aceptación arquitectónica acotada no aprueba todo el diseño ni autoriza código. Mantener M0 abierto y GP-ID-001 sin Done.

**G1 — Migraciones:** autorización separada de GP-DB-002, con compatibilidad y diseño verificados, sin tablas de negocio. **G2 — Identidad sintética:** aprobar explícitamente alcance parcial versionado de GP-REQ-001/GP-TECH-001 y contratos aplicables, con dependencias resueltas por incremento. Estas puertas mantienen el alcance de [D07 §4](IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación); completar G0 no satisface G1 ni G2.

**Puerta por historia:** criterios trazables aprobados, casos críticos y altos aplicables ejecutados y aprobados, sin S1/S2 abiertos, CI del SHA y evidencia reproducible, revisión de permisos y documentación. Los casos no aplicables requieren razón; los bloqueados aplicables impiden afirmar aceptación. Un incremento sintético no demuestra integración externa.

**G3 — Validación interna sintética:** vertical Android/servidor/BD comprobada, fallos de autorización rechazados, revocación y migraciones verificadas, sin fallos críticos/altos abiertos, regresión verde y decisión explícita de aceptación de alcance; registrar bloqueados. **G4 — Operación real separada:** dominios y matrícula, revisión de edad/universidad, vista puntual de revisor, seguridad/roles reforzados, proveedor de correo, foto, derechos/retención/eliminación, replay OAuth y validación legal y operativa aprobados; 071–072 y variantes pendientes ejecutadas con evidencia autorizada. No declarar M1 completo en alcance real solo por puerta sintética. No desplegar públicamente desde estas pruebas.

## 14. Hallazgos de revisión, pendientes y próxima entrega

1. El D05 original del paquete marcaba ausencia de refresh token como A, pero la ratificación de ADR-0011 fue explícita sobre sesiones opacas PostgreSQL, revocación y 24 h/7 días. La consolidación documental debe clasificar ausencia de refresh como D, no como aprobación independiente. Mantener prueba de reautenticación al vencer; no agregar refresh por defecto.
2. El contrato de Workspace es una ruta adicional propuesta. Sus controles de replay siguen pendientes. ADR-0014 aprueba los límites agregados adicionales del correo de verificación solo para desarrollo y pruebas sintéticas. Los valores de producción requieren ratificación. Los plazos OTP y la ventana de renovación están ratificados. La fecha bisiesta para edad y el acceso de menores, rechazados o vencidos conservan el estado D/P. La protección del login inicial se rige por ADR-0012.
3. El mecanismo de envío descrito en D05 no tiene outbox persistente en D04. La prueba de fallo no puede exigir entrega garantizada ni atomicidad externa. Si se necesita recuperación duradera, actualizar modelo/contrato y ADR antes de implementación.
4. La cola administrativa actual no incluye detalle de evidencia ni vista puntual del titular. Las pruebas sintéticas de aprobación no demuestran revisión manual real. Definir roles, alta segura, procedimiento, información mínima y retención antes de cualquier evidencia real. La prueba de eliminación requiere proceso aprobado y no se satisface solo por responder 202.
5. D04 describe una política candidata de correo único y normalización conservadora; colisiones históricas/vencidas necesitan resolución autorizada. D06 exige no duplicar aprobación ni revelar terceros, sin asumir liberación automática al vencer.
6. Revisar en [D07](IMPLEMENTATION_BACKLOG.md) los casos aplicables por incremento, responsables, esfuerzo relativo y dependencias. GP-DB-002 será el primer candidato habilitante tras autorización separada G1; no crear tablas de producto en ese ticket. La implementación de GP-ID-002–008 requiere aprobación explícita de alcance parcial G2. El SRS global y decisiones M2–M7 siguen abiertos.

**Seguimiento.** El PR #11 integró D03–D07. GP-ID-005 cubre las variantes autorizadas de verificación universitaria con datos sintéticos. La ejecución futura con un revisor, el envío de avisos y la operación real conservan sus dependencias. Consultar los resultados de cada incremento en [Estado del proyecto](../../PROJECT_STATUS.md).
