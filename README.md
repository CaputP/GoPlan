# GoPlan

GoPlan es una app móvil para que universitarios verificados mayores de 18 años se conozcan organizando actividades presenciales. El piloto se plantea para Cusco, Perú. Las personas descubren o crean un Plan, solicitan participar y coordinan con el grupo una vez aceptadas.

Este repositorio contiene el proyecto Flutter inicial, con una pantalla de contador y su prueba de widget. El avance de cada historia se registra en [el estado del proyecto](docs/PROJECT_STATUS.md).

## Stack

| Área | Decisión de arquitectura base |
| --- | --- |
| App móvil | Flutter y Dart son la base vigente. Flutter 3.47.2 estable incluye Dart 3.13.2. `pubspec.yaml` requiere Dart `^3.13.2`. |
| Librerías de la app | Riverpod para estado, go_router para navegación y Dio para HTTP. Su incorporación queda para historias posteriores. |
| Servicios | NestJS y TypeScript como monolito modular, PostgreSQL con PostGIS, Mapbox detrás de una capa de servicio, Docker Compose para desarrollo local, WebSockets para chat y Firebase Cloud Messaging para notificaciones. |

Consulta la [arquitectura](docs/ARCHITECTURE.md) y el [registro de decisiones](docs/DECISIONS.md) para distinguir las decisiones aceptadas y los componentes disponibles en el repositorio.

## Ejecutar Flutter

Instala Flutter estable con Dart compatible con `pubspec.yaml`. Para Android, configura el SDK y arranca un emulador o conecta un dispositivo con depuración habilitada. Para iOS, usa macOS con Xcode y un simulador o dispositivo configurado.

Desde la raíz del repositorio:

```sh
flutter --version
flutter doctor -v
flutter pub get
flutter devices
flutter run -d <id-del-dispositivo>
```

Sustituye `<id-del-dispositivo>` por un ID de `flutter devices`. El contador inicial funciona con las dependencias Flutter del repositorio y no necesita backend ni credenciales de proveedores.

```sh
flutter analyze
flutter test
```

## Ejecutar el backend

El servicio REST vive en `backend/`. Su guía incluye instalación, variables de entorno, `GET /health` y pruebas. [Guía del backend](backend/README.md)

Para ejecutar el servicio con PostgreSQL/PostGIS y comprobar `GET /ready`, configura Compose siguiendo la [guía de infraestructura](infrastructure/README.md).

## Documentación

- [Reglas de ingeniería](AGENTS.md)
- [Estado y evidencia de verificación](docs/PROJECT_STATUS.md)
- [Backlog](docs/BACKLOG.md)
- [Arquitectura y evolución propuesta](docs/ARCHITECTURE.md)
- [Decisiones y ADR](docs/DECISIONS.md)
- [Requisitos de referencia](docs/requirements/README.md)
