# GoPlan — Arquitectura

Historia: **GP-BASE-001** · Actualización: **2026-12-01**.

## Estado comprobado

El repositorio contiene un proyecto Flutter en la raíz. `lib/main.dart` implementa el contador inicial; `pubspec.yaml` declara Flutter y `cupertino_icons`, con `flutter_test` y `flutter_lints` para desarrollo. Esta base no implementa todavía los flujos de GoPlan. La lectura de estos archivos no acredita compilación, pruebas exitosas ni despliegue.

Se conserva Flutter en la raíz por indicación del usuario. GP-BASE-001 documenta la base y no mueve el proyecto, añade dependencias ni genera backend o infraestructura. La justificación queda en [ADR-0001](adr/ADR-0001-flutter-en-raiz.md), aún propuesto para revisión.

## Estructura prevista

| Ubicación | Responsabilidad | Estado |
|---|---|---|
| `pubspec.yaml`, `lib/`, `test/` y directorios de plataforma en raíz | Aplicación Flutter y sus pruebas | Base existente |
| `docs/` | Requisitos, decisiones, arquitectura, seguimiento y ADR | Documentación de GP-BASE-001 |
| `backend/` | Servicio independiente NestJS/TypeScript, monolito modular | Propuesta; no generado |
| `infrastructure/` | Docker Compose, PostgreSQL/PostGIS y configuración de operación | Propuesta; no generado |

Cada componente propuesto tendrá su configuración y ciclo de ejecución propios. El backend no será una dependencia Dart ni se declarará en `pubspec.yaml`. La app se comunicará con él mediante contratos de red explícitos; compartir repositorio no implica compartir runtime.

## Stack de referencia y decisiones pendientes

El paquete `GoPlan_Organizacion_Profesional.zip` presenta Flutter/Dart, Riverpod, go_router, Dio, Mapbox, NestJS, PostgreSQL/PostGIS, WebSockets y FCM como arquitectura base. Sin embargo, su `templates/DECISIONS.md` registra Mapbox/PostGIS y NestJS como propuestas técnicas con ADR pendiente. Se conserva esa distinción: **Flutter/Dart está vigente en el código; las incorporaciones restantes son referencia o propuesta, no implementación ni aprobación acreditada**.

Antes de incorporarlas, un PR deberá registrar versiones y compatibilidad verificadas, la decisión aplicable y sus pruebas. No se fijan versiones nuevas ni se instala software en esta historia. Redis, microservicios y servicios adicionales requieren una necesidad documentada.

## Límites propuestos

- **App:** separar presentación, estado, dominio e infraestructura al implementar los primeros flujos; proveedor de mapas detrás de una interfaz para evitar acoplar las reglas del producto al SDK.
- **Backend:** monolito modular con REST para operaciones y WebSockets para chat del Plan cuando ese alcance sea aprobado. Incorporar módulos de identidad, usuarios, universidades, planes, solicitudes, participación, chat, notificaciones, reportes y administración de forma incremental.
- **Datos:** PostgreSQL/PostGIS como propuesta para persistencia y consultas espaciales. `Plan`, `JoinRequest` y `PlanMembership` son conceptos separados; su esquema y migraciones siguen pendientes.
- **Autorización:** resolver permisos en servidor. El código privado permite solicitar acceso, no otorga membresía. Las coordenadas privadas exactas no deben aparecer en respuestas públicas.
- **Cupos:** el creador no ocupa los cupos que busca cubrir. El contrato definitivo debe distinguir cupos buscados, membresías aceptadas y solicitudes pendientes, y proteger las aceptaciones concurrentes.

## Configuración por entornos

Se propone configuración explícita de desarrollo, pruebas y producción. En Flutter, valores públicos como entorno y URL base de API podrán recibirse mediante `--dart-define`; sus nombres, lectura y validación se implementarán en una historia posterior. No existe todavía ese contrato de configuración en el contador.

Credenciales de base de datos, claves de firma y secretos de servicios pertenecerán exclusivamente al servidor o a su gestor de secretos. Los valores compilados en la app no son secretos. `backend/` e `infrastructure/` deberán documentar variables obligatorias, ejemplos sin credenciales y validación al arrancar. Las URLs no se asumirán iguales para navegador, emulador y dispositivo físico.

## Secuencia de PR y evidencia requerida

1. Revisar ADR-0001 y resolver el estado de las propuestas del ZIP; cerrar requisitos y contratos antes de generar componentes.
2. Preparar configuración, navegación y tema Flutter con pruebas pertinentes, conservando la raíz.
3. Proponer e implementar backend mínimo: configuración validada, endpoint de salud y prueba de integración; documentar cómo ejecutarlo.
4. Incorporar Compose/PostGIS tras la decisión correspondiente: arranque reproducible, comprobación de extensión, migración y prueba de conexión.
5. Entregar el flujo vertical de dos usuarios: crear Plan, solicitar, aprobar y coordinar; verificar cupos, privacidad y acceso al chat.

Cada PR deberá adjuntar resultados realmente ejecutados. Las validaciones Flutter de referencia son `flutter analyze` y `flutter test`; su mera inclusión aquí no implica que hayan pasado. Los controles de backend e infraestructura se definirán junto con su implementación.

## Fuentes

- Evidencia local: `lib/main.dart` y `pubspec.yaml`.
- Paquete: `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md`, `GoPlan-Setup/templates/DECISIONS.md` y `GoPlan-Setup/chats/03_MOBILE_FLUTTER.md`, `04_BACKEND_API.md`, `05_DATOS_GEO.md`, `06_DEVOPS_SEGURIDAD.md`.
- [Registro de decisiones](DECISIONS.md). El ZIP no contiene SRS vigente ni ADR aceptados; no sustituye decisiones explícitas del usuario ni evidencia del repositorio.
