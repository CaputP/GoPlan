# GoPlan — Arquitectura

Historia: **GP-BASE-001** · Actualización: **2026-12-01**.

## Estado comprobado

El repositorio contiene un proyecto Flutter en la raíz. `lib/main.dart` implementa el contador inicial. `pubspec.yaml` declara Flutter y `cupertino_icons`, con `flutter_test` y `flutter_lints` para desarrollo. La evidencia de ejecución se registra en [PROJECT_STATUS.md](PROJECT_STATUS.md).

Flutter se conserva en la raíz según el [ADR-0001](adr/ADR-0001-flutter-en-raiz.md). Esta revisión registra la arquitectura base y el diagnóstico del proyecto existente.

## Estructura prevista

| Ubicación | Responsabilidad | Estado |
|---|---|---|
| `pubspec.yaml`, `lib/`, `test/` y directorios de plataforma en raíz | Aplicación Flutter y sus pruebas | Base existente |
| `docs/` | Requisitos, decisiones, arquitectura, seguimiento y ADR | Documentación de GP-BASE-001 |
| `backend/` | Servicio independiente NestJS/TypeScript, monolito modular | Directorio propuesto para una historia posterior |
| `infrastructure/` | Docker Compose, PostgreSQL/PostGIS y configuración de operación | Directorio propuesto para una historia posterior |

Cada componente propuesto tendrá su configuración y ciclo de ejecución propios. El backend no será una dependencia Dart ni se declarará en `pubspec.yaml`. La app se comunicará con él mediante contratos de red explícitos; compartir repositorio no implica compartir runtime.

## Arquitectura base aceptada

Dirección técnica estableció Flutter con Riverpod, go_router y Dio para la app, Mapbox detrás de una capa de servicio, NestJS con TypeScript como monolito modular, PostgreSQL con PostGIS, Docker Compose para desarrollo local, WebSockets para el chat del Plan y Firebase Cloud Messaging para notificaciones. El [índice de ADR](adr/README.md) registra las decisiones. La app base usa Flutter y Dart. La incorporación de los demás componentes se hará en las historias correspondientes.

Cada PR de implementación registrará versiones y compatibilidad verificadas, el ADR aplicable y sus pruebas. Versiones específicas, contratos de red, módulos, modelo de datos y configuración se detallarán al implementar. Redis, microservicios y servicios adicionales requieren una necesidad documentada.

## Límites propuestos

- **App:** separar presentación, estado, dominio e infraestructura al implementar los primeros flujos; proveedor de mapas detrás de una interfaz para evitar acoplar las reglas del producto al SDK.
- **Backend:** monolito modular. WebSockets será el canal del chat del Plan y Firebase Cloud Messaging el canal de notificaciones push. Los contratos y límites de módulos se detallarán por historia.
- **Datos:** PostgreSQL/PostGIS para persistencia y consultas espaciales. `Plan`, `JoinRequest` y `PlanMembership` son conceptos separados. Su esquema y migraciones siguen pendientes.
- **Autorización:** resolver permisos en servidor. El código privado permite solicitar acceso, no otorga membresía. Las coordenadas privadas exactas no deben aparecer en respuestas públicas.
- **Cupos:** el creador no ocupa los cupos que busca cubrir. El contrato definitivo debe distinguir cupos buscados, membresías aceptadas y solicitudes pendientes, y proteger las aceptaciones concurrentes.

## Configuración por entornos

Se propone configuración explícita de desarrollo, pruebas y producción. En Flutter, valores públicos como entorno y URL base de API podrán recibirse mediante `--dart-define`; sus nombres, lectura y validación se implementarán en una historia posterior. No existe todavía ese contrato de configuración en el contador.

Credenciales de base de datos, claves de firma y secretos de servicios pertenecerán exclusivamente al servidor o a su gestor de secretos. Los valores compilados en la app no son secretos. `backend/` e `infrastructure/` deberán documentar variables obligatorias, ejemplos sin credenciales y validación al arrancar. Las URLs no se asumirán iguales para navegador, emulador y dispositivo físico.

## Secuencia de PR y evidencia requerida

1. Acordar los requisitos y contratos de cada historia siguiendo los ADR aceptados.
2. Preparar configuración, navegación y tema Flutter con pruebas pertinentes, conservando la raíz.
3. Proponer e implementar backend mínimo: configuración validada, endpoint de salud y prueba de integración; documentar cómo ejecutarlo.
4. Incorporar Compose y PostGIS con arranque reproducible, comprobación de extensión, migración y prueba de conexión.
5. Entregar el flujo vertical de dos usuarios: crear Plan, solicitar, aprobar y coordinar; verificar cupos, privacidad y acceso al chat.

Cada PR deberá adjuntar resultados realmente ejecutados. Las validaciones Flutter de referencia son `flutter analyze` y `flutter test`; su mera inclusión aquí no implica que hayan pasado. Los controles de backend e infraestructura se definirán junto con su implementación.

## Fuentes

- Evidencia local: `lib/main.dart` y `pubspec.yaml`.
- Paquete: `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md`, `GoPlan-Setup/templates/DECISIONS.md` y `GoPlan-Setup/chats/03_MOBILE_FLUTTER.md`, `04_BACKEND_API.md`, `05_DATOS_GEO.md`, `06_DEVOPS_SEGURIDAD.md`.
- [Registro de decisiones](DECISIONS.md). El ZIP no contiene SRS vigente ni ADR aceptados; no sustituye decisiones explícitas del usuario ni evidencia del repositorio.
