# GoPlan

GoPlan es una app móvil para que universitarios verificados mayores de 18 años se conozcan organizando actividades presenciales. El piloto se plantea para Cusco, Perú. Las personas descubren o crean un Plan, solicitan participar y coordinan con el grupo una vez aceptadas.

La base móvil incluye una pantalla de inicio para desarrollo y un diagnóstico opcional de la API. El avance de cada historia se registra en [el estado del proyecto](docs/PROJECT_STATUS.md).

## Stack

| Área | Decisión de arquitectura base |
| --- | --- |
| App móvil | Flutter y Dart son la base vigente. Flutter 3.47.2 estable incluye Dart 3.13.2. `pubspec.yaml` requiere Dart `^3.13.2`. |
| Librerías de la app | Riverpod para estado e inyección, go_router para navegación y Dio para HTTP. |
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

Sustituye `<id-del-dispositivo>` por un ID de `flutter devices`. El inicio abre de forma independiente del backend. La acción **Comprobar API** consulta `GET /health` cuando se solicita.

| `dart-define` | Valores |
| --- | --- |
| `APP_ENV` | `development`, `test` o `production`. Los valores por defecto son `development` en depuración y perfil y `production` en release. |
| `API_BASE_URL` | URL base pública. Por defecto, `http://localhost:3000` en desarrollo y pruebas. En producción se requiere una URL HTTPS explícita. |

Para probar la API local en un emulador Android, inicia el backend en `127.0.0.1:3000` y redirige ese puerto con ADB. El manifiesto Android permite HTTP a `localhost` en debug. En iOS, usa una URL HTTPS accesible desde el dispositivo o simulador.

```sh
adb -s <id-del-dispositivo> reverse tcp:3000 tcp:3000
flutter run -d <id-del-dispositivo> --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:3000
```

Los valores de `dart-define` se compilan en el binario y son públicos. La URL excluye credenciales, parámetros y fragmentos.

```sh
flutter analyze
flutter test
flutter build apk --debug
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
