# Backlog de GoPlan

Baseline original: `main` en `96e7d2d` contenía el contador Flutter. GP-BASE-001 fue aprobada por Dirección técnica e integrada mediante los PR #1 y #2; está **Done**. La evidencia y el estado de cada entrega se mantienen en [PROJECT_STATUS.md](PROJECT_STATUS.md). Las funciones sociales siguen pendientes. El paquete `GoPlan_Organizacion_Profesional.zip` es una referencia de organización y producto, no evidencia de implementación.

## Entrega actual

| ID | Objetivo | Prioridad | Dependencias | Estado |
|---|---|---|---|---|
| GP-BASE-001 | Establecer una base de trabajo trazable sobre el repositorio Flutter existente | Alta | Baseline `96e7d2d` | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-base-001) |
| GP-API-001 | Subtarea autorizada de GP-TECH-001: backend independiente NestJS/TypeScript con configuración validada y endpoint de salud | Alta | GP-BASE-001; alcance técnico autorizado por Dirección | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-api-001) |
| GP-DB-001 | Subtarea de GP-TECH-001 para habilitar PostgreSQL/PostGIS en Compose y conectar NestJS | Alta | GP-API-001 | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-db-001) |
| GP-MOB-001 | Subtarea de GP-TECH-001 para preparar navegación, configuración, cliente HTTP y tema en Flutter con prioridad Android | Alta | GP-BASE-001, ADR-0005. GP-API-001 para diagnóstico HTTP | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-mob-001) |
| GP-INT-001 | Subtarea de GP-TECH-001 para comprobar Flutter → NestJS → PostgreSQL/PostGIS desde Android | Alta | GP-API-001, GP-DB-001, GP-MOB-001 | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-int-001) |
| GP-DEV-001 | Subtarea de GP-TECH-001 para ejecutar CI reproducible de Flutter, backend y PostGIS | Alta | GP-INT-001 | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-dev-001) |

Criterios de aceptación de GP-BASE-001:

- Documentar el estado real, alcance, arquitectura de referencia, decisiones y reglas de contribución, sin presentar funciones pendientes como implementadas.
- Mantener requisitos de referencia y propuestas de trabajo con IDs, dependencias y criterios comprobables.
- Ejecutar `flutter analyze` y `flutter test` cuando el entorno lo permita. Registrar resultados reales y bloqueos.
- Preparar un PR pequeño y revisable contra `main` con la rama solicitada, el alcance y la evidencia de las comprobaciones.
- Conservar el comportamiento de la base Flutter salvo cambios expresamente incluidos y verificados en el PR.

GP-API-001 está **Done** tras la aceptación técnica y la integración de los PR #3 y #4. GP-TECH-001 y GP-REQ-001 mantienen su alcance.

GP-DB-001 y GP-MOB-001 están **Done** tras la aceptación técnica y la integración de sus cierres en los PR #6 y #7, respectivamente.

GP-INT-001 está **Done** tras la aceptación técnica y la integración del PR #8.

GP-DEV-001 está **Done** tras integrar el PR #9 y verificar los dos workflows en `main`. M0 sigue abierto mientras se trabaja en GP-REQ-001 y los contratos pendientes de GP-TECH-001. [Estado y evidencias](PROJECT_STATUS.md#m0--base-técnica)

Criterios de aceptación de GP-API-001:

- `backend/` ejecutable de forma independiente, con NestJS 12, TypeScript y módulos raíz y salud.
- `GET /health` responde HTTP `200` y JSON `{ "status": "ok", "service": "goplan-api" }`.
- Configuración validada al arrancar, con ejemplo sin secretos y errores claros para valores inválidos.
- Compilación y pruebas pertinentes ejecutadas, con evidencia enlazada desde `PROJECT_STATUS.md` y PR revisable.
- Sin dependencias de Flutter, base de datos ni `infrastructure/`; sin implementar funcionalidades de producto en esta subtarea.

Criterios de aceptación de GP-DB-001:

- PostgreSQL inicia en Compose con PostGIS habilitado, healthcheck, puerto local y volumen persistente.
- NestJS valida la configuración y consulta la base real. `/health` conserva el contrato y `/ready` refleja disponibilidad y recuperación.
- Una consulta espacial con datos ficticios y una comprobación tras reiniciar demuestran PostGIS y persistencia.
- Las pruebas y el análisis del backend pasan, con instrucciones reproducibles y un PR para revisión técnica.

Criterios de aceptación de GP-MOB-001:

- Flutter conserva la raíz. La app arranca en Android y compila el APK de depuración.
- Riverpod, go_router y Dio se integran con configuración mediante `dart-define`, tiempos máximos de red y pruebas de navegación.
- El tema oscuro y los recursos de marca se verifican contra el Figma oficial. La pantalla inicial permite probar la infraestructura de la app.
- El análisis estático y las pruebas pasan. El estado registra la evidencia de Android.

Criterios de aceptación de GP-INT-001:

- Android alcanza la API real y confirma disponibilidad de PostGIS a través de NestJS.
- Al detener la base aislada, `/health` sigue respondiendo y `/ready` reporta indisponibilidad. Tras reiniciar la base, Flutter muestra la recuperación al reintentar.
- El diagnóstico se limita a desarrollo y pruebas. La ruta directa queda fuera de producción.
- Pasan las pruebas móviles y de backend. Los comandos y capturas acreditan la ejecución.

Criterios de aceptación de GP-DEV-001:

- Los PR hacia `main` y los pushes a `main` activan los workflows Flutter y backend.
- Desde los lockfiles pasan formato, análisis, pruebas y build debug de Flutter, y lint, tipos, formato y pruebas de NestJS.
- La prueba de integración usa PostGIS real, un proyecto Compose temporal y el rol de aplicación. Los fallos de comandos hacen fallar los jobs.
- GitHub Actions muestra resultados verificables. La propuesta de reglas de `main` queda documentada.

## Seguimiento posterior propuesto

Estas filas orientan entregas futuras. Las subtareas autorizadas de GP-TECH-001 se registran arriba.

| Hito | ID propuesto | Objetivo y criterio de aceptación propuesto | Prioridad | Dependencias | Estado |
|---|---|---|---|---|---|
| M0 · Base técnica | GP-REQ-001 | Resolver las preguntas de requisitos y publicar una versión identificada del alcance, con decisiones y aceptación registradas | Alta | GP-BASE-001 | In Progress. [SRS v0.1 en revisión](requirements/SRS.md) y [decisiones pendientes](requirements/DECISION_MATRIX.md). |
| M0 · Base técnica | GP-TECH-001 | Concretar contratos y base técnica conforme a la arquitectura acordada. Incluye GP-API-001, GP-DB-001, GP-MOB-001, GP-INT-001 y GP-DEV-001 | Alta | GP-BASE-001, GP-REQ-001 | Subtareas según su evidencia. Alcance restante pendiente |
| M1 · Identidad | GP-ID-001 | Definir e implementar registro, acceso mediante Google, verificación universitaria y mayoría de edad. Probar permisos según estados aprobados. | Alta | GP-REQ-001, GP-TECH-001 | Propuesta. Diseño técnico y habilitación pendientes. |
| M2 · Mapa | GP-GEO-001 | Descubrir Planes autorizados en Cusco; demostrar que mapa y respuestas públicas no exponen coordenadas privadas exactas | Alta | GP-ID-001, GP-PRIV-001 | Propuesta |
| M3 · Planes | GP-PLAN-001 | Crear y consultar un Plan con campos, visibilidad y transiciones aprobadas; validar fechas, permisos y cupos que excluyen al creador | Alta | GP-ID-001, GP-GEO-001 | Propuesta |
| M4 · Participación | GP-JOIN-001 | Separar solicitud de membresía y comprobar con dos usuarios solicitud, aprobación y rechazo; código privado sin admisión automática y sin sobrepasar cupos | Alta | GP-PLAN-001 | Propuesta |
| M5 · Comunicación | GP-CHAT-001 | Coordinar en el chat grupal del Plan; probar acceso de miembros autorizados y revocación al perder membresía | Alta | GP-JOIN-001 | Propuesta |
| M6 · Privacidad y moderación | GP-PRIV-001 | Acordar e implementar la matriz de acceso y consentimiento; probar ubicación exacta restringida y ausencia de datos privados en respuestas no autorizadas | Alta | GP-REQ-001, GP-TECH-001 | Propuesta |
| M6 · Privacidad y moderación | GP-MOD-001 | Definir bloqueo, reportes y revisión moderada; verificar permisos, efectos y trazabilidad conforme a las reglas aprobadas | Alta | GP-ID-001, GP-PRIV-001, GP-JOIN-001 | Propuesta |
| M7 · QA y beta | GP-QA-001 | Validar el recorrido completo de dos usuarios y sus casos negativos; documentar defectos, evidencia y decisión de preparación del piloto en Cusco | Alta | GP-GEO-001, GP-PLAN-001, GP-JOIN-001, GP-CHAT-001, GP-PRIV-001, GP-MOD-001 | Propuesta |

M6 identifica un área de entrega, no una autorización para posponer privacidad: GP-PRIV-001 es una dependencia temprana de mapa y Planes. La secuencia se ajustará al resolver requisitos y contratos.

La habilitación de GP-ID-001 conserva las dependencias `GP-REQ-001` y `GP-TECH-001`. El [SRS v0.1](requirements/SRS.md) registra el alcance detallado de identidad para revisión. Quedan pendientes las decisiones operativas y el diseño de los flujos públicos de sesión y autorización. [Decisiones para iniciar M1](requirements/DECISION_MATRIX.md#decisiones-para-iniciar-m1)

## Candidatos de implementación M1 (D07)

El [backlog detallado D07 v0.1](design/m1/IMPLEMENTATION_BACKLOG.md) incorpora ocho candidatos del paquete documental M1. Los objetivos, alcance, criterios y casos de prueba son propuestas; ninguna prueba queda ejecutada por su inclusión. Se conserva `GP-ID-001` como padre de identidad y sus dependencias `GP-REQ-001` y `GP-TECH-001`. Los IDs no tenían asignaciones previas en la documentación revisada de la base `e7031ad`.

| Candidato | Objetivo | Prioridad | Dependencias de ejecución de D07 | Estado |
| --- | --- | --- | --- | --- |
| GP-DB-002 | Migrador y permisos separados, sin tablas de negocio | Alta | GP-DB-001; ADR-0010 registrado; diseño y autorización técnica independiente (G1) | Done · [evidencia](PROJECT_STATUS.md#gp-db-002) |
| GP-ID-002 | Persistencia inicial y autorización base | Alta | GP-DB-002 Done; alcance parcial M1 autorizado (G2); D04/D05 aplicables aceptados | Done · [evidencia](PROJECT_STATUS.md#gp-id-002) |
| GP-ID-003 | Desafío e intercambio Google, sesión propia, bienvenida V2 e identidad nativa en Android | Alta | GP-ID-002; ADR-0011; ADR-0012; contrato OAuth/sesión aplicable | Done · PR #14 integrado, CI exitosos y [regresión física confirmada](PROJECT_STATUS.md#integración-del-pr-14-y-regresión-física) |
| GP-ID-004 | Perfil y catálogo universitario, fotografías privadas y registro V2 | Alta | GP-ID-002/003 Done; GP-DEC-035–039; ADR-0013 aceptado para MVP | Done · PR #15 integrado, [CI y validación](PROJECT_STATUS.md#integración-del-pr-15) |
| GP-ID-005 | Verificación universitaria híbrida | Alta | GP-ID-004 Done, GP-DEC-040–049, [ADR-0014](adr/ADR-0014-verificacion-universitaria-otp.md) aceptado para desarrollo y pruebas sintéticas | Review · [Validación física en Android 13 aceptada](evidence/gp-id-005/README.md#recorrido-físico-con-datos-sintéticos). Integración sujeta a revisión y CI. Producción pendiente |
| GP-ID-006 | Edad manual, revisión y auditoría | Alta | GP-ID-004; componentes compartidos coordinados con GP-ID-005; roles y procedimiento sintético | Backlog — candidato |
| GP-ID-007 | Elegibilidad, avisos, soporte y eliminación | Alta | GP-ID-005/006; reglas de permisos, avisos y derechos aceptadas | Backlog — candidato |
| GP-ID-008 | Validación integrada Android y puerta de beta interna | Alta | GP-ID-002–007; evidencia CI y revisión de seguridad | Backlog — candidato |

Las dependencias de cada fila se suman a las del padre. G2 habilitó GP-ID-002 exclusivamente con datos sintéticos. GP-DEC-028–031 autorizan el protocolo de desafío y Credential Manager Android en GP-ID-003. La prueba con Google real se completó en el entorno de desarrollo controlado. La aprobación visual de los bloques A–D y de Map-First abarca el diseño. GP-ID-004 se integró por el PR #15 tras la validación física y CI. Dirección autoriza GP-ID-005 con datos sintéticos mediante GP-DEC-040–049. El titular puede cancelar una solicitud de correo pendiente y volver a elegir la vía de verificación. El plazo de emisión sigue ligado a la cuenta. Las historias GP-ID-006–008 y las demás propuestas funcionales de V2 conservan sus autorizaciones y contratos pendientes. M0, M1, GP-REQ-001 y el alcance restante de GP-TECH-001 siguen pendientes. [Decisiones de GP-ID-005](DECISIONS.md#decisiones-aprobadas-para-gp-id-005) · [Ratificación UX/UI V2](DECISIONS.md#uxui-v2-y-dirección-map-first)

### Puertas G0–G4

| Puerta | Condición de D07 | Estado |
| --- | --- | --- |
| G0 documentación | Incorporar D03–D07 y ADR-0010/0011, reconciliar SRS/matriz/backlog, revisar PR y CI | Pendiente |
| G1 migraciones | Autorizar GP-DB-002 por separado, validar compatibilidad y diseño sin negocio | Cerrada para GP-DB-002 con el PR #12 integrado y CI de `main` aprobado |
| G2 identidad sintética | Aprobar alcance parcial versionado M1 y contratos, registrar dependencias resueltas por incremento | Autorizada exclusivamente para GP-ID-002 con datos sintéticos |
| G3 validación interna | Completar incrementos sintéticos aplicables, CI, E2E y seguridad; registrar bloqueados | Pendiente |
| G4 operación real | Resolver catálogo, matrícula activa, OAuth, correo, revisión manual, privacidad, derechos, roles y procedimientos; QA-M1-071/072 | Bloqueada |

GP-DEC-044 y GP-DEC-046 delimitan la dependencia entre historias. GP-ID-005 recibe solicitudes sin documentos y registra los avisos. GP-ID-006 decidirá las solicitudes y GP-ID-007 gestionará los envíos. [Contradicciones y decisiones pendientes de D07](design/m1/IMPLEMENTATION_BACKLOG.md#6-contradicciones-y-decisiones-pendientes-de-consolidación)

Estados de trabajo después de aprobar una propuesta: `Backlog → Ready → In Progress → Review → Testing → Done`. Para pasar a `Ready`, definir responsable, alcance pequeño, criterios verificables y dependencias resueltas. Para `Done`, enlazar evidencia reproducible y cumplir la definición de terminado vigente.
