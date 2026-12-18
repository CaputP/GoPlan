# GoPlan — Arquitectura

Historias: **GP-BASE-001**, **GP-API-001**, **GP-DB-001**, **GP-MOB-001**, **GP-INT-001**, **GP-DEV-001** y **GP-REQ-001** · Actualización: **2026-12-07**.

## Estado comprobado

El proyecto Flutter de la raíz contiene el inicio de desarrollo de GoPlan. La resolución de paquetes se conserva en `pubspec.lock`. La evidencia de ejecución se registra en [PROJECT_STATUS.md](PROJECT_STATUS.md).

Flutter se conserva en la raíz según el [ADR-0001](adr/ADR-0001-flutter-en-raiz.md). GP-API-001, GP-DB-001, GP-MOB-001, GP-INT-001 y GP-DEV-001 son subtareas de GP-TECH-001.

## Estructura y alcance

| Ubicación | Responsabilidad | Estado |
|---|---|---|
| `pubspec.yaml`, `lib/`, `test/` y directorios de plataforma en raíz | Aplicación Flutter y sus pruebas | Base móvil GP-MOB-001 |
| `docs/` | Requisitos, decisiones, arquitectura, seguimiento y ADR | Documentación de GP-BASE-001 |
| `docs/design/m1/` | Diseño, contratos, pruebas y planificación de identidad | Propuesta para revisión en GP-REQ-001 y GP-TECH-001 |
| `backend/` | Servicio REST NestJS 12 y TypeScript. Módulos de salud y base de datos | Base HTTP integrada en GP-API-001. Conexión a PostGIS en la entrega GP-DB-001 |
| `infrastructure/` | Docker Compose, PostgreSQL/PostGIS, volumen persistente e inicialización | Entrega GP-DB-001 |
| `.github/workflows/` | Calidad y pruebas en GitHub Actions | Entrega GP-DEV-001 |

Cada componente tiene su configuración y ciclo de ejecución propios. El cliente Flutter consulta el contrato REST a través de Dio.

## Base móvil · GP-MOB-001

El [ADR-0005](adr/ADR-0005-flutter-riverpod-router-dio.md) se aplica mediante `lib/app/` para composición y rutas, `lib/core/` para configuración, red, tema y componentes comunes, y `lib/features/foundation/` para el inicio y diagnóstico de desarrollo. Riverpod suministra la configuración y gestiona el ciclo de vida del router, el cliente Dio y la consulta de diagnóstico.

El tema adopta la paleta oscura, Inter, el isotipo y las formas de tarjeta y botón verificados en Figma. El inicio y `/diagnostico` son superficies de desarrollo. [Evidencia y referencia de diseño](PROJECT_STATUS.md#gp-mob-001)

## Backend mínimo · GP-API-001

NestJS 12 y TypeScript organizan el servicio en un módulo raíz y un módulo de salud. La interfaz es REST: `GET /health` devuelve HTTP `200` con `{ "status": "ok", "service": "goplan-api" }`. La configuración se valida al arrancar.

Este endpoint comprueba que el proceso HTTP responde, incluso con PostgreSQL detenido. La base HTTP se instala y prueba sin Flutter ni servicios externos. [Evidencia de GP-API-001](PROJECT_STATUS.md#gp-api-001)

## Base de datos geoespacial · GP-DB-001

Docker Compose ejecuta PostgreSQL con PostGIS y un volumen con nombre. La publicación del puerto se limita a `127.0.0.1`. NestJS usa `pg` con un pool y un rol de aplicación independiente. `GET /ready` responde `200` si puede consultar PostGIS y `503` si la base no está configurada, no responde o no tiene la extensión habilitada. [Guía de infraestructura](../infrastructure/README.md)

El bootstrap versionado instala PostGIS. El operador aprovisiona `goplan_migrator` y aplica el SQL versionado mediante `node-pg-migrate` en un paso explícito. `goplan_migrations` conserva el historial. NestJS usa `goplan_app` y un solo pool. [ADR-0008](adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md) · [ADR-0010](adr/ADR-0010-migraciones-formales.md) · [Operación del migrador](../backend/README.md#migraciones-de-postgresql)

GP-ID-002 añade el esquema inicial de identidad en `goplan_data`. Los repositorios comprueban el esquema dentro de su transacción antes de operar. `/ready` comprueba PostGIS y `/health` indica que el proceso HTTP responde. El módulo expone servicios internos de persistencia para las historias de identidad posteriores. [Persistencia de identidad](../backend/README.md#persistencia-inicial-de-identidad)

## Integración de componentes · GP-INT-001

El diagnóstico Flutter distingue liveness y disponibilidad de PostGIS mediante `/health` y `/ready`. El cliente presenta resultados independientes y permite relanzar ambas consultas. La navegación registra `/diagnostico` en desarrollo y pruebas, con exclusión en builds release. NestJS conserva la conexión al puerto local de PostgreSQL. [ADR-0009](adr/ADR-0009-diagnostico-integracion-movil.md)

## Integración continua · GP-DEV-001

El [PR #9](https://github.com/CaputP/GoPlan/pull/9) integró CI en `main` con `099406e`. GitHub Actions verificó Flutter, el APK debug, el backend y la integración con PostGIS. [Evidencias de GP-DEV-001](PROJECT_STATUS.md#gp-dev-001)

Los workflows Flutter y backend se ejecutan en runners hospedados Linux `ubuntu-24.04` al actualizar un PR hacia `main` o hacer push a `main`. Las acciones se fijan mediante SHA y reciben `contents: read`. Los jobs tienen límites de tiempo y resuelven dependencias a partir de `pubspec.lock` y `backend/package-lock.json`. La caché reduce descargas y la instalación conserva la verificación del lockfile.

El job de backend levanta el Compose existente con un proyecto y un volumen dedicados a la ejecución. PostgreSQL queda en loopback y la prueba usa el rol `goplan_app` con una contraseña aleatoria efímera. Al terminar se retiran los recursos de la prueba. El APK debug y las salidas de compilación se generan en el espacio temporal de los jobs. [Comandos locales y propuesta para `main`](../README.md#integración-continua)

## Arquitectura base aceptada

Dirección técnica estableció Flutter con Riverpod, go_router y Dio para la app, Mapbox detrás de una capa de servicio, NestJS con TypeScript como monolito modular, PostgreSQL con PostGIS, Docker Compose para desarrollo local, WebSockets para el chat del Plan y Firebase Cloud Messaging para notificaciones. El [índice de ADR](adr/README.md) registra las decisiones.

Cada PR de implementación registrará versiones y compatibilidad verificadas, el ADR aplicable y sus pruebas. GP-API-001 concreta la base NestJS 12/TypeScript y el contrato de salud; los contratos de producto, módulos de negocio y modelo de datos siguen pendientes. Redis, microservicios y servicios adicionales requieren una necesidad documentada.

## Diseño de M1 · Identidad y verificación

El borrador SRS v0.1 integrado en el PR #10 conserva GP-DEC-010 a GP-DEC-015. ADR-0011 registra sesiones propias opacas y revocables en PostgreSQL, con 24 h de inactividad y 7 días de vigencia absoluta. Google Sign-In y las verificaciones de universidad y edad conservan sus funciones separadas. [SRS v0.1](requirements/SRS.md) · [ADR-0011](adr/ADR-0011-sesiones-opacas.md)

ADR-0012 integra Credential Manager en Android debug y un desafío OAuth de cinco minutos en PostgreSQL. NestJS consume el desafío en la misma transacción que resuelve la identidad y emite la sesión. El acceso real exige habilitación explícita en desarrollo local controlado y mantiene producción y CI deshabilitados. [ADR-0012](adr/ADR-0012-proteccion-replay-oauth.md)

El SDD, el esquema físico, los contratos REST y los 72 casos de prueba se presentan para revisión. G1 cerró con GP-DB-002. G2 habilita únicamente GP-ID-002 con datos sintéticos, bajo GP-DEC-016 a GP-DEC-021. G4 exige resolver las condiciones de operación real antes de tratar evidencias personales. [Diseño de M1](design/m1/README.md) · [Puertas G0–G4](design/m1/IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación)

## Límites propuestos

- **App:** separar presentación, estado, dominio e infraestructura al implementar los primeros flujos; proveedor de mapas detrás de una interfaz para evitar acoplar las reglas del producto al SDK.
- **Backend:** monolito modular. WebSockets será el canal del chat del Plan y Firebase Cloud Messaging el canal de notificaciones push. Los contratos y límites de módulos se detallarán por historia.
- **Datos:** PostgreSQL/PostGIS para persistencia y consultas espaciales. `Plan`, `JoinRequest` y `PlanMembership` son conceptos separados. Su esquema y migraciones siguen pendientes.
- **Autorización:** resolver permisos en servidor. El código privado permite solicitar acceso, no otorga membresía. Las coordenadas privadas exactas no deben aparecer en respuestas públicas.
- **Cupos:** el creador no ocupa los cupos que busca cubrir. El contrato definitivo debe distinguir cupos buscados, membresías aceptadas y solicitudes pendientes, y proteger las aceptaciones concurrentes.

## Configuración por entornos

Flutter valida los valores públicos `APP_ENV` y `API_BASE_URL` al iniciar. Producción exige HTTPS. Dio usa límites de 5 s para conexión y 10 s para envío y recepción, rechaza redirecciones y devuelve errores tipados que omiten el cuerpo de respuesta. Android limita la excepción HTTP local a `localhost` en debug. [Comandos y variables](../README.md#ejecutar-flutter)

El backend valida sus variables al arrancar. Los ejemplos versionados describen la configuración de proceso y conexión. Las contraseñas quedan en el entorno local o en un gestor de secretos del servidor. Los valores compilados en la app móvil se consideran públicos. [Guía del backend](../backend/README.md)

## Secuencia de PR y evidencia requerida

1. Acordar los requisitos y contratos de cada historia siguiendo los ADR aceptados.
2. GP-API-001 integrado. Base REST, configuración validada, salud y pruebas.
3. GP-DB-001 integrado mediante los PR #5 y #6. Compose, PostGIS, evidencia de conexión y persistencia, y validación de entorno en producción.
4. GP-MOB-001 integrado mediante el PR #7. Configuración, navegación y tema Flutter con pruebas, conservando la raíz.
5. GP-INT-001 integrado mediante el PR #8 con evidencia conjunta de Flutter, NestJS y PostGIS.
6. GP-DEV-001 integrado mediante el PR #9 con ambos workflows exitosos en `main`.
7. Revisar el diseño de M1 y las puertas del backlog candidato. G1 autoriza GP-DB-002 para el alcance técnico; su aceptación requiere revisión. GP-ID-001 conserva GP-REQ-001 y GP-TECH-001 como dependencias. [Matriz de decisiones](requirements/DECISION_MATRIX.md#decisiones-para-iniciar-m1) · [Backlog de M1](design/m1/IMPLEMENTATION_BACKLOG.md)
8. Entregar el flujo vertical de dos usuarios: crear Plan, solicitar, aprobar y coordinar; verificar cupos, privacidad y acceso al chat.

El cierre de las entregas técnicas deja M0 abierto mientras se revisa el alcance de producto en GP-REQ-001. Los ADR vigentes trazan el stack y el diagnóstico técnico. Las reglas de identidad y permisos del producto se acuerdan mediante requisitos y contratos revisados antes de implementar M1.

Cada PR adjunta los resultados ejecutados. Las comprobaciones Flutter incluyen `flutter analyze` y `flutter test`. La evidencia de app, backend e infraestructura se registra en [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Fuentes

- Evidencia local: `lib/main.dart` y `pubspec.yaml`.
- Paquete: `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md`, `GoPlan-Setup/templates/DECISIONS.md` y `GoPlan-Setup/chats/03_MOBILE_FLUTTER.md`, `04_BACKEND_API.md`, `05_DATOS_GEO.md`, `06_DEVOPS_SEGURIDAD.md`.
- [Registro de decisiones](DECISIONS.md). El ZIP no contiene SRS vigente ni ADR aceptados; no sustituye decisiones explícitas del usuario ni evidencia del repositorio.
