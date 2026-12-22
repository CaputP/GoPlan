# GoPlan — Documento 07: Backlog de implementación M1

**Código:** GP-D07-001 · **Versión:** 0.1 · **Fecha:** 2026-12-07\
**Estado:** planificación base para revisión documental. Las autorizaciones y estados vigentes se registran en §4 y en el backlog general.\
**Historias padre:** GP-REQ-001, GP-TECH-001 y GP-ID-001.\
**Fuentes:** [GP-SRS-001 v0.1 (D02)](../../requirements/SRS.md); [SDD M1 v0.1 (D03)](SDD.md) §§3, 8, 10–11; [D04](DATA_MODEL.md) §§4, 6–10; [D05](API_CONTRACTS.md) §§2–13; [D06](TEST_PLAN.md) §§4–14; decisiones GP-DEC-010–015 y aceptación expresa de ADR-0010 y ADR-0011 en conversación de Dirección.

## 1. Objetivo y reglas de planificación

Entregar identidad de forma incremental, con datos sintéticos antes de operación real. Conservar GP-ID-001 como historia padre y GP-REQ-001 y GP-TECH-001 como dependencias. Los IDs proceden de D03 §10 y D06 §11 y se registran como candidatos `Backlog`. Todos los incrementos propuestos tienen prioridad alta por ser habilitantes del MVP. El esfuerzo relativo M (medio) o A (alto) es orientativo.

Responsable propuesto: Codex implementa localmente con una rama por historia; Dirección técnica (usuario con apoyo de ChatGPT) ratifica alcance, revisa PR y acepta evidencia; usuario autoriza el merge; CI comprueba regresiones; revisor operativo de verificaciones será personal autorizado, no un rol otorgado por Google. No se asignan personas adicionales no confirmadas.

Flujo: Backlog → Ready → In Progress → Review → Testing → Done. En Ready deben existir alcance acotado, contratos aplicables ratificados, dependencias satisfechas y pruebas definidas. Los candidatos se registraron inicialmente en Backlog. Las decisiones A están aprobadas. Las D (derivadas) y P (pendientes) requieren resolución explícita antes de su implementación aplicable.

## 2. Secuencia y dependencias

| Orden | Historia | Hito | Objetivo | Esfuerzo | Dependencias de ejecución |
|---|---|---|---|---|---|
| 0 | GP-DB-002 | M0 | Migrador y permisos separados, sin tablas de negocio | M | GP-DB-001, ADR-0010 registrado, diseño y autorización técnica |
| 1 | GP-ID-002 | M1 | Persistencia inicial y política base | M | GP-DB-002 Done; alcance parcial M1 autorizado; D04/D05 aplicables aceptados |
| 2 | GP-ID-003 | M1 | Desafío e intercambio Google, sesión propia y login Android/Flutter | A | GP-ID-002; ADR-0011; ADR-0012; contrato OAuth/sesión aplicable |
| 3 | GP-ID-004 | M1 | Perfil y catálogo de universidades | M | GP-ID-002/003; campos, foto y reglas de edición aceptados |
| 4 | GP-ID-005 | M1 | Verificación universitaria híbrida | A | GP-ID-004; política de dominio/correo/renovación aplicable |
| 5 | GP-ID-006 | M1 | Edad manual, revisión y auditoría | A | GP-ID-004; componentes compartidos de verificación coordinados con GP-ID-005; roles y procedimiento sintético |
| 6 | GP-ID-007 | M1 | Elegibilidad, avisos, soporte y eliminación | A | GP-ID-005/006; reglas de permisos, avisos y derechos aceptadas |
| 7 | GP-ID-008 | M1 | Validación integrada Android y puerta de beta | A | GP-ID-002–007; evidencia CI y revisión de seguridad |

Camino recomendado: GP-DB-002 → GP-ID-002 → GP-ID-003 → GP-ID-004 → GP-ID-005 → GP-ID-006 → GP-ID-007 → GP-ID-008. GP-ID-005/006 podrían diseñarse en paralelo una vez acordado el esquema compartido, pero se recomienda integrar secuencialmente para evitar carreras en migraciones y cambios contradictorios. No se ejecuta el mapa ni el chat en M1; se prueban políticas de acceso reutilizables.

## 3. Historias y criterios de aceptación

Prefijo de casos: QA-M1-. Los números remiten a D06, no a pruebas ya ejecutadas. Un caso transversal se aplica únicamente a la funcionalidad existente en ese incremento; el resto queda diferido explícitamente a su historia dueña, sin contabilizarlo como aprobado.

### GP-DB-002 — Migraciones formales

**Done.** Dirección técnica aceptó la historia tras integrar el [PR #12](https://github.com/CaputP/GoPlan/pull/12) en `e78e85fe6696e4849704a78afb0c1b764586f1c0`. El commit final del PR `67d4d91` aprobó [Backend CI](https://github.com/CaputP/GoPlan/actions/runs/48983056883) y [Flutter CI](https://github.com/CaputP/GoPlan/actions/runs/48983056912). En `main` aprobaron [Backend CI](https://github.com/CaputP/GoPlan/actions/runs/48988404549) y [Flutter CI](https://github.com/CaputP/GoPlan/actions/runs/48988404555).

**Objetivo:** como operador, aplicar cambios versionados de PostgreSQL de forma reproducible sin otorgar DDL a la API. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** M.

**Archivos candidatos:** `backend/migrations/`, configuración y scripts npm del migrador, preparación explícita de rol/esquema en `infrastructure/`, pruebas de BD, workflow Backend CI y documentación. Verificar layout real antes de editar. No reescribir bootstrap aplicado ni introducir tablas de identidad.

**Aceptación:**
- Verificar versión exacta, licencia y compatibilidad de node-pg-migrate con Node/pg/PostgreSQL/PostGIS vigentes; registrar lockfile. Si falla, detener y proponer ADR, no cambiar herramienta unilateralmente.
- Ejecución explícita en BD aislada con historial, coordinación concurrente y fallo transaccional; repetir sin duplicados y preservar fila centinela en volumen existente.
- Rol migrador no superusuario; app sin DDL ni escritura de historial. Comprobar grants y search_path sin romper PostGIS.
- Documentar detección de divergencia de migraciones aplicadas, recuperación y copia/restauración de prueba; nunca ejecutar DDL desde API ni borrar volumen real.
- Mantener contratos /health y /ready y regresión CI. QA-M1-008 solo prueba health/ready y fallo DB en esta historia; operación de negocio se prueba después.

**Pruebas:** 001–008 (según alcance), 070. **Trazabilidad:** ADR-0008/0010, GP-TECH-001, RNF-ID-002/006/008. **Salida:** migrador validado, comandos reproducibles, sin tablas de producto. **Fuera:** implementar identidad, OAuth o cambiar stack.

### GP-ID-002 — Persistencia inicial y autorización base

G2 habilita exclusivamente este incremento con datos sintéticos. Las decisiones aprobadas delimitan el alcance aplicable de D04 y D05. [Ratificación de GP-ID-002](../../DECISIONS.md#decisiones-aprobadas-para-gp-id-002)

**Objetivo:** establecer cuenta, identidad estable, perfil y sesión con integridad y política de denegación por defecto. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** M.

**Alcance:** primera migración de producto después de GP-DB-002. D04: users, google_identities, universities/domains como dependencias de FK, profiles y sessions. Catálogo operativo se desarrolla en GP-ID-004. Reutilizar pool pg compartido y transacciones; no copiar pools. Política base de elegibilidad con verificaciones ausentes deniega social. Adaptadores inyectados solo en tests, sin endpoints de prueba ni bypass de producción. Definir readiness de esquema requerido conservando contrato previo.

**Aceptación:** identidad Google única por proveedor/subject, correo no fusiona cuentas; integridad FK, rollback y concurrencia; digest único de sesión sin token claro; roles de BD mínimos; consultas parametrizadas; cuenta/perfil incompleto no adquiere permisos; esquema incompatible impide operaciones protegidas; sin datos reales.

**Pruebas:** subconjuntos de persistencia de 012–017, 020, 024, 052, 062, 070; pruebas HTTP/OAuth y verificaciones aún no existentes se difieren. **Trazabilidad:** RF-ID-002/019, RNF-ID-002/003/004/008. **Salida:** esquema inicial, repositorios y política probados. **Fuera:** login real, aprobación de verificaciones y funcionalidades sociales.

### GP-ID-003 — Google Sign-In y sesiones

**Objetivo:** iniciar/cerrar sesión en Flutter con identidad Google validada por NestJS, y restablecer acceso propio sin contraseñas GoPlan. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** A.

**Alcance:** D05 `POST /v1/auth/google/challenge`, `POST /v1/auth/google`, `POST /v1/auth/logout` y `GET /v1/me`, conforme a D04. Guardas y DTO, almacenamiento seguro, Credential Manager nativo por intento en Android debug, navegación y manejo de fallos. Separar configuración por entorno. GP-DEC-023 ratifica la autenticación nueva al vencer la sesión.

**Aceptación:** validar firma, iss, aud, exp, sub y claims aplicables; identidad única aunque cambie correo; no aceptar tokens de otro cliente ni confiar en campos enviados por Flutter; token opaco aleatorio persistido solo como digest; expiración 24h inactividad/7 días absolutos con límites exactos; logout revoca sesión; no logs de credenciales; restauración de sesión valida servidor; 401 limpia sesión, 403 no fuerza logout indiscriminado; no enviar Bearer a host diferente. Roles/restricciones completas se integran en GP-ID-007; probar parte existente sin fingir verificaciones.

**Pruebas:** 009–021, 063, 065–067 y 070 según incremento, incluyendo consumo único, concurrencia, rollback, limpieza, límites y aislamiento por entorno. QA-M1-071 requiere una cuenta permitida por Dirección y el [procedimiento controlado](ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real) después de las pruebas de seguridad. **Trazabilidad:** RF-ID-001–003/019, RNF-ID-001–003/007. **Fuera:** verificación automática por un dominio sin política autorizada. La integración real queda limitada a desarrollo por GP-DEC-031.

### GP-ID-004 — Perfil y catálogo universitario

**Objetivo:** completar los seis campos obligatorios y consultar universidades elegibles. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** M.

**Alcance:** GET /v1/me, PATCH /v1/me/profile, GET /v1/universities y los recursos privados de fotografía de D05 §6.4. Validaciones D05, catálogo sintético controlado, persistencia en PostgreSQL y pantallas A02/A03/D01/D02 de UX/UI V2. GP-DEC-035–039 ratifican las reglas de perfil. Dirección acepta ADR-0013 para el MVP y el prellenado de nombres y apellidos mediante atributos Google validados, conservando los datos editados.

**Aceptación:** nombre, correo, foto, universidad, carrera y nacimiento requeridos. Semestre y bio opcionales. Correo de acceso de solo lectura, catálogo habilitado y paginación estable, validaciones y rechazo de campos administrativos. DTO privado del titular, completitud calculada en servidor y registro parcial que puede continuarse tras errores y restauración. Fotografía propia o de Google validada, normalizada, privada y persistente; comprobar titularidad, tamaño, formato y ausencia de foto. La edición previa a verificaciones es libre según GP-DEC-036. Las operaciones transaccionales de reevaluación de verificaciones afectadas se integran en GP-ID-005/006. Las dos verificaciones son independientes y la elegibilidad social se mantiene denegada.

**Pruebas:** 022–029, 064, 070 y regresión controlada QA-M1-071; QA-M1-027/029 se completan en verificaciones. **Trazabilidad:** RF-ID-003–005/011, RNF-ID-002/004. **Bloqueo de operación real:** catálogo y dominios oficiales, política de retención, reevaluación posterior de cambios sensibles y visibilidad a terceros.

### GP-ID-005 — Verificación universitaria híbrida

**Objetivo:** acreditar control de correo institucional y aplicar política de estudiante activo; admitir alternativa manual y renovar semestralmente. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** A.

**Alcance:** D05 §7.2–7.5 (emisión, confirmación, solicitud manual y cancelación) y GET /v1/me/verifications con estado universitario y edad independiente. GP-DEC-040–049 ratifican OTP, política, revisión manual, renovación, cancelación explícita, identificación de solicitud y plazo por cuenta. Workspace queda diferida. D04 verifications/events/challenges, límites persistentes y avisos. [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md). Correo simulado y dominios ficticios en desarrollo/pruebas. La cola y decisión administrativa corresponden a GP-ID-006 y la ejecución de avisos a GP-ID-007.

**Aceptación:** correo personal no verifica universidad; dominio mixto o sin matrícula acreditada no autoaprueba; solo política habilitada y control probado; código HMAC sin texto claro, ligado a titular/desafío, uso único, expiración y límites persistentes conforme a valores ratificados; reenvío no reinicia límites agregados; no revelar existencia de otras cuentas; una sola aprobación/solicitud compatible bajo concurrencia; rechazo permite nueva solicitud con historial; vigencia semestral evaluada en servidor y no extendida por solicitud; registrar avisos únicos 30/7 cuando corresponda. Para operación manual completa integrar con GP-ID-006. D05 no promete entrega exactamente una vez: si se necesita outbox, revisar D04/D05 antes de código.

**Ampliación aprobada.** El titular puede cancelar una solicitud de correo, incluso sin código utilizable, y elegir de nuevo tras consultar el servidor. Una cancelación repetida no duplica eventos. `expectedVerificationId` evita que un reenvío tardío abra otra solicitud. La espera de 60 s por cuenta, las cuotas acumuladas y los avisos de una aprobación vigente sobreviven a la cancelación. Revalidar la sesión al volver de segundo plano conserva los bloqueos del mismo titular y separa otras cuentas. [Especificación aprobada](OTP_CANCELLATION_PROPOSAL.md).

**Pruebas:** 029–042, 055–058, 065–066, 070; variantes Workspace 030/031 diferidas, 042 con revisor y ejecución de avisos 058 dependen de GP-ID-006/007; 072 para correo real. **Trazabilidad:** RF-ID-006/007/011/012/015/016, RNF-ID-005. **Pendientes de operación real:** dominios y acreditación institucional, límites agregados adicionales, proveedor/canales, procedimiento de revisión manual y retención. OTP 6 dígitos/10 min/5 intentos/60 s/5 emisiones por hora y calendario semestral con 30 días de ventana están ratificados. GP-ID-005 usa solamente catálogo y correo sintéticos.

### GP-ID-006 — Edad manual, revisión y auditoría

**Objetivo:** permitir evaluación independiente de edad por revisor autorizado y revisión manual universitaria sin autoaprobación. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** A.

**Alcance:** POST /v1/verifications/age, GET /v1/me/verifications completo, GET /v1/admin/verifications, POST /v1/admin/verifications/:id/decision; roles, auditoría y transacciones D04/D05; flujo administrativo sintético, sin carga de DNI/archivos. Revisar cola/vista autorizada y alta/revocación segura de roles antes de operar. No implementar concesión pública de roles.

**Aceptación:** fecha declarada/Google no aprueba edad; 18 cumplidos en servidor y caso bisiesto sujeto a regla ratificada; rol otorgado por servidor, no por dominio; revisor sin rol, revocado o propio no decide; dos decisiones concurrentes producen una sola transición; cambios sensibles invalidan solicitud obsoleta; auditoría y aprobación atómicas; historial append-only con privilegios mínimos; rechazo motivado y nueva solicitud; no almacenar documento real ni datos extra en logs. Prueba sintética no demuestra procedimiento presencial/remoto ni eliminación de evidencia real.

**Pruebas:** 043–051, 062, 070; completar 042/027 si aplica; 072 externo para revisión real. **Trazabilidad:** RF-ID-008–012/017/018/021. **Bloqueos reales:** evidencia admisible, coincidencia titular, modalidad revisión, roles reforzados, procedimiento, retención, derechos, protección de datos. Aprobación de edad manual no autoriza copiar DNI.

### GP-ID-007 — Elegibilidad, renovación y derechos

**Objetivo:** aplicar permisos centrales derivados de estado administrativo, perfil completo y ambas verificaciones vigentes; avisos y solicitudes de derechos. **Prioridad:** alta. **Responsable:** Codex / revisión Dirección. **Esfuerzo:** A.

**Alcance:** política de capabilities y guards, GET /v1/me actualizado, avisos de renovación 30/7, POST /v1/me/deletion-request y acceso limitado de soporte/derechos según contrato. D04 renewal_notices y control de sesiones. No implementar endpoints de M2–M5. No dar por eliminada la cuenta solo por devolver 202.

**Aceptación:** pendiente con perfil completo explora solo mapa reducido futuro, sin acciones sociales; denegar por defecto estados no resueltos hasta ratificación; universidad vence en instante exacto aunque no haya tarea programada; no borrar membresías ni Planes por inferencia; revocación y operaciones sensibles revalidan estado en transacción; avisos únicos, obsoletos cancelados, fallos y reintentos controlados según proveedor; solicitud de eliminación accesible aun suspendido mediante flujo restringido ratificado, revoca sesiones correspondientes, no recrea cuenta fuera de política. Probar separación de DTO para futuro mapa reducido; prueba espacial real es M2.

**Pruebas:** 052–062, 065–067, 070; 072 para derechos/avisos reales. **Trazabilidad:** RF-ID-013–016/019–021, RNF-ID-002–004. **Bloqueos:** permisos de rechazados/vencidos/incompletos/menores, efectos sobre Planes/membresías/WebSockets, soporte y eliminación efectiva, avisos y canal. No declarar cumplimiento legal por prueba de transición.

### GP-ID-008 — Validación integral y beta interna

**Objetivo:** demostrar recorrido de identidad integrado Android → NestJS → PostgreSQL con casos permitidos y denegados. **Prioridad:** alta. **Responsable:** Codex ejecuta / Dirección revisa. **Esfuerzo:** A.

**Aceptación:** ejecutar regresión 001–070 aplicable desde checkout limpio y BD aislada; E2E 068–069 con datos sintéticos, usuario y revisor separados, perfil, universidad, edad, permisos y sesión, errores de red/reinicio; evidencia CI y Android con datos ficticios, sin tokens; comprobar rollback, revocación, concurrencia y ausencia de datos privados; defectos críticos resueltos. Documentar cada caso Pass/Fail/Blocked/Not Run con SHA, entorno y evidencia; no contabilizar Blocked como Pass. 071/072 son puertas externas independientes y obligatorias para declarar operación real lista. No confundir beta interna de identidad con beta del producto M7 ni con el flujo de dos usuarios realizando Planes.

**Pruebas:** 001–070 aplicables, 068–069 E2E, 071–072 externas. **Trazabilidad:** RNF-ID-006/008, RF/RNF de M1. **Salida:** informe de aceptación sintética y lista de bloqueos reales. GP-ID-001 no pasa Done sin criterios y dependencias completos o una redefinición explícita y trazable de alcance aprobada.

## 4. Puertas de aprobación

| Puerta | Condición | Estado |
|---|---|---|
| G0 documentación | Incorporar D03–D07, ADR-0010/0011, reconciliar SRS/matriz y backlog, revisar PR y CI | Pendiente |
| G1 migraciones | Autorizar GP-DB-002 con alcance técnico independiente; validar compatibilidad y diseño, sin negocio | Cerrada para GP-DB-002 con integración y CI aprobados |
| G2 identidad sintética | Aprobar explícitamente alcance parcial versionado de M1 (GP-REQ-001/GP-TECH-001) y contratos aplicables. Registrar dependencias por incremento | Autorización inicial exclusiva de GP-ID-002. Los incrementos posteriores tienen decisiones propias. GP-DEC-040–049 autorizan GP-ID-005 exclusivamente con datos sintéticos. |
| G3 validación interna | Cerrar incrementos sintéticos aplicables con CI, E2E y seguridad; registrar bloqueados | Pendiente |
| G4 operación real | Catálogo, matrícula activa, OAuth real, proveedor correo, verificación manual, privacidad y derechos, roles y procedimientos; QA-M1-071/072 | Bloqueada |

No se cambia el estado de M0, GP-REQ-001, GP-TECH-001 ni GP-ID-001 por aceptación documental. La habilitación parcial no elimina dependencias globales; debe documentar qué requisitos son suficientes para cada incremento, qué queda pendiente y cómo se cierra después.

## 5. Definition of Done y evidencia

- Historia integrada en main con revisión de código, criterios aplicables cumplidos, errores controlados, permisos en servidor y documentación al día.
- Pruebas unitarias, integración BD/REST y Flutter pertinentes; CI exacto del commit; pruebas manuales reproducibles cuando correspondan. Ver D06 §§12–13 para evidencia y severidad. No afirmar prueba ejecutada solo por diseñarla.
- Reportar ID, rama/PR, archivos, SHA, comandos/resultados, enlaces CI, evidencia de casos, riesgos, bloqueos y próximo paso. No merge automático; usuario decide tras revisión.
- Un PR por incremento, dividir aún más si la historia A resulta demasiado grande, manteniendo IDs padre y mapeo D06. Evitar formato masivo y nuevas dependencias no justificadas. No implementar cambios de alcance sin ADR/decisión.
- No almacenar PII real, credenciales ni evidencia personal en pruebas, capturas, fixtures o Git. Nunca activar bypass sintético en producción.

## 6. Contradicciones y decisiones pendientes de consolidación

1. El D03 de origen presentaba los ADR-0010/0011 como propuestas. Esta consolidación registra la ratificación técnica acotada. La fecha exacta de ratificación y los detalles D/P siguen sin verificar o sujetos a revisión, respectivamente.
2. D05 de origen clasificaba la ausencia de refresh propio como A. La clasificación D se alinea con D06 §14 y conserva la decisión de sesión opaca y sus límites. El token, la concurrencia, el detalle de revocación y la granularidad requieren revisión de contrato.
3. D05 añade Workspace frente a las 13 rutas iniciales de D03. GP-DEC-042 difiere esa ruta. D04–D06 incorporan los valores OTP y la ventana de renovación ratificados. La regla de edad para nacimientos del 29 de febrero sigue pendiente.
4. El flujo de correo no tiene outbox persistente. No prometer entrega garantizada; si se requiere recuperación duradera, actualizar contratos y modelo antes de programar. ADR-0013 cubre la foto y GP-DEC-043 las colisiones de correo. Siguen pendientes los límites agregados operativos, el replay de Workspace y los derechos.
5. Cola administrativa no basta para validar evidencia real. Definir modalidad, comprobación titular, privilegios y proceso de eliminación; datos sintéticos únicamente mientras falte. La Ley peruana de protección de datos requiere revisión aplicable antes del piloto; no se acredita conformidad aquí.
6. M2–M7 mantienen REQ-Q02–Q05 abiertos; privacidad y moderación son dependencias tempranas. Las pantallas Figma deben actualizarse según Google y revisión manual antes de aceptar UX real. No inventar dominios ni catálogo real.

## 7. Siguiente incremento

El PR #11 incorporó D03–D07 y registró ADR-0010/0011. Los PR #12–15 integraron GP-DB-002 y GP-ID-002–004. El incremento autorizado es GP-ID-005 con datos sintéticos. GP-ID-006 no se inicia. La evidencia de las pruebas ejecutadas y el estado por historia se mantienen en [PROJECT_STATUS.md](../../PROJECT_STATUS.md) y [BACKLOG.md](../../BACKLOG.md).

## 8. Incorporación al repositorio

Procedencia: GoPlan_M1_Paquete_Documental_v0.1.zip, entrada GoPlan_D07_Backlog_M1_v0.1.md, junto con LEEME_CODEX.md. Incorporación documental del 7 de diciembre de 2026 sobre la base `e7031ad`. Se conserva el contenido de planificación y se añaden enlaces relativos y esta nota editorial; no se ejecutan los comandos ni los casos descritos.

La búsqueda previa en la documentación de esa base no encontró asignaciones de GP-DB-002 ni GP-ID-002 a GP-ID-008. Se incorporan como candidatos **Backlog** en el [backlog general](../../BACKLOG.md#candidatos-de-implementación-m1-d07), sin renumerar GP-ID-001 ni eliminar sus dependencias. El padre mantiene estado Propuesta y M0/M1 permanecen abiertos. La verificación de IDs no satisface G1 ni G2.

El orden recomendado GP-ID-005 → GP-ID-006 no equivale a una dependencia de cierre total: D07 permite coordinación del diseño compartido después de GP-ID-004. Las verificaciones manuales y los avisos tienen criterios diferidos entre GP-ID-005/006/007; deben quedar expresamente asignados al autorizar cada incremento. No se resuelve esa distribución declarando Done anticipadamente ni introduciendo dependencias circulares de oficio.

La aceptación de los ADR cubre las decisiones específicas ratificadas. Los detalles D/P de D03–D07 siguen sujetos a revisión. La sección 6 registra las discrepancias de origen y su estado. [ADR-0008](../../adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md) · [ADR-0010](../../adr/ADR-0010-migraciones-formales.md) · [ADR-0011](../../adr/ADR-0011-sesiones-opacas.md)
