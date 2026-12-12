# GoPlan

GoPlan es una app móvil para que universitarios verificados mayores de 18 años se conozcan organizando actividades presenciales. El piloto se plantea para Cusco, Perú. Las personas descubren o crean un Plan, solicitan participar y coordinan con el grupo una vez aceptadas.

La base móvil incluye un inicio de desarrollo con diagnóstico opcional de la API y PostGIS. El avance de cada historia se registra en [el estado del proyecto](docs/PROJECT_STATUS.md).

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

Sustituye `<id-del-dispositivo>` por un ID de `flutter devices`. El inicio abre de forma independiente del backend. En desarrollo y pruebas, **Comprobar servicios** consulta `GET /health` y `GET /ready` por separado. La ruta de diagnóstico se excluye en producción y en builds release.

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

La base técnica de migraciones se aplica en un paso explícito tras preparar el rol migrador. [Migraciones de PostgreSQL](backend/README.md#migraciones-de-postgresql)

## Probar la integración en Android

Usa Docker Desktop con motor Linux y un emulador Android. Desde la raíz, crea archivos locales `.env.gp-int-001` a partir de los ejemplos de `infrastructure/` y `backend/`. Para Compose elige contraseñas locales distintas para `POSTGRES_PASSWORD` y `GOPLAN_DB_PASSWORD`, `POSTGRES_DB=goplan_int` y `POSTGRES_PORT=55434`. Los archivos locales quedan fuera de Git.

```powershell
$goPlanCompose = @('compose', '-p', 'goplan-int-local', '--env-file', 'infrastructure/.env.gp-int-001', '-f', 'infrastructure/compose.yaml')
docker @goPlanCompose config --quiet
docker @goPlanCompose up -d --wait db
docker @goPlanCompose ps
```

En `backend/.env.gp-int-001` configura `NODE_ENV=development`, `HOST=127.0.0.1`, `PORT=31824`, `DB_HOST=127.0.0.1`, `DB_PORT=55434`, `DB_NAME=goplan_int` y `DB_USER=goplan_app`. Asigna a `DB_PASSWORD` el valor local de `GOPLAN_DB_PASSWORD`. Usa puertos libres y mantén ambos servicios en loopback.

```powershell
Set-Location backend
npm ci
npm test
node --env-file=.env.gp-int-001 --test test/database/postgis.test.cjs
node --env-file=.env.gp-int-001 dist/main.js
```

Con el backend en ejecución, abre otra terminal en la raíz y configura el reenvío hacia su puerto HTTP. Flutter solo recibe la URL pública del servidor local en el emulador.

```powershell
adb devices
adb -s <id-del-dispositivo> reverse tcp:3000 tcp:31824
flutter run -d <id-del-dispositivo> --dart-define=APP_ENV=development
```

1. Abre **Diagnóstico técnico** y pulsa **Comprobar servicios**. Deben aparecer «API disponible» y «PostGIS disponible».
2. En la terminal de Compose ejecuta `docker @goPlanCompose stop db`. Pulsa **Reintentar**. `/health` sigue en `200` y `/ready` devuelve `503`. Flutter muestra «PostGIS no disponible».
3. Ejecuta `docker @goPlanCompose up -d --wait db` y vuelve a pulsar **Reintentar**. `/ready` vuelve a `200` y la app muestra «PostGIS disponible».
4. Al terminar, detén NestJS con `Ctrl+C`, retira el reenvío con `adb -s <id-del-dispositivo> reverse --remove tcp:3000` y ejecuta `docker @goPlanCompose stop db` para conservar el volumen.

Consulta las capturas y los resultados ejecutados en [GP-INT-001](docs/PROJECT_STATUS.md#gp-int-001).

## Integración continua

GitHub Actions ejecuta **Flutter CI** y **Backend CI** en los PR hacia `main` y en los pushes a `main`. Los jobs **Flutter** y **Backend y PostGIS** aparecen en la pestaña **Checks** del PR. El APK debug se compila dentro del runner para verificar el build.

### Reproducir las comprobaciones

Desde la raíz, con Flutter 3.47.2, Dart 3.13.2 y el entorno Android configurado:

```sh
flutter pub get --enforce-lockfile
dart format --output=none --set-exit-if-changed lib test
flutter analyze --no-pub
flutter test --no-pub
flutter build apk --debug --no-pub
```

En `backend/`, con Node.js `24.18.0`:

```sh
npm ci
npm run lint
npm run typecheck
npm run format:check
npm test
```

Para la prueba de PostGIS real, inicia la base de pruebas y carga su configuración local como se indica en [Probar la integración en Android](#probar-la-integración-en-android). Desde `backend/`, después de compilar, ejecuta `node --env-file=.env.gp-int-001 --test test/database/postgis.test.cjs`. En CI se ejecuta `npm run test:database` sobre un proyecto Compose temporal con credenciales independientes por ejecución.

`npm --prefix backend run test:migrations` levanta su propio proyecto Compose aislado y comprueba el migrador, los permisos, el respaldo y la recuperación. Backend CI ejecuta ambas suites de base de datos. [Evidencia de GP-DB-002](docs/PROJECT_STATUS.md#gp-db-002)

### Propuesta de protección para `main`

- Exigir un PR con al menos una aprobación de revisión técnica antes de integrar.
- Exigir los jobs `Flutter` y `Backend y PostGIS` emitidos por GitHub Actions. Revalidar el PR con la base `main` actualizada.
- Bloquear pushes directos, force-pushes y eliminación de `main`.

La propuesta queda pendiente de aprobación administrativa. [Configuración de protección de ramas en GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

Consulta las ejecuciones y sus resultados en [GP-DEV-001](docs/PROJECT_STATUS.md#gp-dev-001).

## Documentación

- [Reglas de ingeniería](AGENTS.md)
- [Estado y evidencia de verificación](docs/PROJECT_STATUS.md)
- [Backlog](docs/BACKLOG.md)
- [Arquitectura y evolución propuesta](docs/ARCHITECTURE.md)
- [Decisiones y ADR](docs/DECISIONS.md)
- [Requisitos de referencia](docs/requirements/README.md)
- [Diseño de M1 para revisión](docs/design/m1/README.md)
