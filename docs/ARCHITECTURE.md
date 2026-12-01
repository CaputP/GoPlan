# GoPlan — Arquitectura

Historias: **GP-BASE-001** y **GP-API-001**, subtarea autorizada de **GP-TECH-001** · Actualización: **2026-12-01**.

## Estado comprobado

El repositorio contiene un proyecto Flutter en la raíz. `lib/main.dart` implementa el contador inicial. `pubspec.yaml` declara Flutter y `cupertino_icons`, con `flutter_test` y `flutter_lints` para desarrollo. La evidencia de ejecución se registra en [PROJECT_STATUS.md](PROJECT_STATUS.md).

Flutter se conserva en la raíz según el [ADR-0001](adr/ADR-0001-flutter-en-raiz.md). GP-BASE-001 está Done, aprobada por Dirección técnica e integrada mediante los PR #1 y #2. GP-API-001 incorpora el backend mínimo en `feature/GP-API-001-backend-foundation`; su estado de revisión, integración y evidencia se registra en [PROJECT_STATUS.md](PROJECT_STATUS.md#gp-api-001). Esta subtarea no completa GP-TECH-001.

## Estructura y alcance

| Ubicación | Responsabilidad | Estado |
|---|---|---|
| `pubspec.yaml`, `lib/`, `test/` y directorios de plataforma en raíz | Aplicación Flutter y sus pruebas | Base existente |
| `docs/` | Requisitos, decisiones, arquitectura, seguimiento y ADR | Documentación de GP-BASE-001 |
| `backend/` | Servicio independiente NestJS 12/TypeScript, monolito modular | Backend mínimo implementado en la rama de GP-API-001; integración según PROJECT_STATUS |
| `infrastructure/` | Docker Compose, PostgreSQL/PostGIS y configuración de operación | Directorio propuesto para una historia posterior |

Cada componente tiene su configuración y ciclo de ejecución propios. El backend no es una dependencia Dart ni se declara en `pubspec.yaml`. La futura integración móvil usará contratos de red explícitos; compartir repositorio no implica compartir runtime.

## Backend mínimo · GP-API-001

NestJS 12 y TypeScript organizan el servicio en un módulo raíz y un módulo de salud. La interfaz es REST: `GET /health` devuelve HTTP `200` con `{ "status": "ok", "service": "goplan-api" }`. La configuración se valida al arrancar.

Este endpoint comprueba que el servicio HTTP responde; no certifica disponibilidad de una base de datos ni de otros servicios. El backend mínimo no depende de Flutter, base de datos o `infrastructure/`. Autenticación, Planes, persistencia, WebSockets y notificaciones quedan para entregas posteriores. Los criterios de esta subtarea y su relación con GP-TECH-001 están en [BACKLOG.md](BACKLOG.md); la evidencia de ejecución se enlaza desde [PROJECT_STATUS.md](PROJECT_STATUS.md#gp-api-001).

## Arquitectura base aceptada

Dirección técnica estableció Flutter con Riverpod, go_router y Dio para la app, Mapbox detrás de una capa de servicio, NestJS con TypeScript como monolito modular, PostgreSQL con PostGIS, Docker Compose para desarrollo local, WebSockets para el chat del Plan y Firebase Cloud Messaging para notificaciones. El [índice de ADR](adr/README.md) registra las decisiones. La app base usa Flutter y Dart. La incorporación de los demás componentes se hará en las historias correspondientes.

Cada PR de implementación registrará versiones y compatibilidad verificadas, el ADR aplicable y sus pruebas. GP-API-001 concreta la base NestJS 12/TypeScript y el contrato de salud; los contratos de producto, módulos de negocio y modelo de datos siguen pendientes. Redis, microservicios y servicios adicionales requieren una necesidad documentada.

## Límites propuestos

- **App:** separar presentación, estado, dominio e infraestructura al implementar los primeros flujos; proveedor de mapas detrás de una interfaz para evitar acoplar las reglas del producto al SDK.
- **Backend:** monolito modular. WebSockets será el canal del chat del Plan y Firebase Cloud Messaging el canal de notificaciones push. Los contratos y límites de módulos se detallarán por historia.
- **Datos:** PostgreSQL/PostGIS para persistencia y consultas espaciales. `Plan`, `JoinRequest` y `PlanMembership` son conceptos separados. Su esquema y migraciones siguen pendientes.
- **Autorización:** resolver permisos en servidor. El código privado permite solicitar acceso, no otorga membresía. Las coordenadas privadas exactas no deben aparecer en respuestas públicas.
- **Cupos:** el creador no ocupa los cupos que busca cubrir. El contrato definitivo debe distinguir cupos buscados, membresías aceptadas y solicitudes pendientes, y proteger las aceptaciones concurrentes.

## Configuración por entornos

Se propone configuración explícita de desarrollo, pruebas y producción. En Flutter, valores públicos como entorno y URL base de API podrán recibirse mediante `--dart-define`; sus nombres, lectura y validación se implementarán en una historia posterior. No existe todavía ese contrato de configuración en el contador.

El backend mínimo dispone de configuración validada al arrancar y documentada en su propio directorio. Credenciales de base de datos, claves de firma y secretos de servicios futuros pertenecerán exclusivamente al servidor o a su gestor de secretos. Los valores compilados en la app no son secretos. `infrastructure/` deberá documentar sus variables y ejemplos sin credenciales cuando se implemente. Las URLs no se asumirán iguales para navegador, emulador y dispositivo físico.

## Secuencia de PR y evidencia requerida

1. Acordar los requisitos y contratos de cada historia siguiendo los ADR aceptados.
2. Preparar configuración, navegación y tema Flutter con pruebas pertinentes, conservando la raíz.
3. Revisar GP-API-001: backend mínimo, configuración validada, endpoint de salud y pruebas; registrar su integración cuando corresponda.
4. Incorporar Compose y PostGIS con arranque reproducible, comprobación de extensión, migración y prueba de conexión.
5. Entregar el flujo vertical de dos usuarios: crear Plan, solicitar, aprobar y coordinar; verificar cupos, privacidad y acceso al chat.

Cada PR deberá adjuntar resultados realmente ejecutados. Las validaciones Flutter de referencia son `flutter analyze` y `flutter test`; su mera inclusión aquí no implica que hayan pasado. Los controles del backend mínimo se documentan en GP-API-001 y su evidencia en PROJECT_STATUS; los de infraestructura siguen pendientes.

## Fuentes

- Evidencia local: `lib/main.dart` y `pubspec.yaml`.
- Paquete: `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md`, `GoPlan-Setup/templates/DECISIONS.md` y `GoPlan-Setup/chats/03_MOBILE_FLUTTER.md`, `04_BACKEND_API.md`, `05_DATOS_GEO.md`, `06_DEVOPS_SEGURIDAD.md`.
- [Registro de decisiones](DECISIONS.md). El ZIP no contiene SRS vigente ni ADR aceptados; no sustituye decisiones explícitas del usuario ni evidencia del repositorio.
