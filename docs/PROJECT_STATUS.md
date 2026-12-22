# Estado de GoPlan

Última actualización del 22 de diciembre de 2026 en `CaputP/GoPlan`.

## M0 · Base técnica

Las entregas técnicas GP-BASE-001, GP-API-001, GP-DB-001, GP-MOB-001, GP-INT-001 y GP-DEV-001 están integradas y cerradas. **M0 sigue abierto** mientras GP-REQ-001 prepara requisitos para aprobación y GP-TECH-001 conserva sus contratos pendientes. M1 conserva las dependencias de [GP-ID-001](BACKLOG.md#seguimiento-posterior-propuesto).

## GP-BASE-001

**Estado de la historia: Done.** Dirección técnica revisó ambos PR y aceptó el alcance documental en la solicitud de GP-API-001.

**Estado de integración:** el [PR #1](https://github.com/CaputP/GoPlan/pull/1) y el [PR #2](https://github.com/CaputP/GoPlan/pull/2) se fusionaron en `main` el 1 de diciembre de 2026. Los commits de integración son `d8ddbf1720517b1227ddc4ae84201f2e80be162c` y `cb9e76b3f5a73935bc4af225f488c8fe9c690675`, respectivamente.

La base integrada en GP-BASE-001 conservó el contador Flutter y su prueba de widget en la raíz, con documentación y reglas de Git. GP-API-001 y GP-DB-001 añadieron `backend/` e `infrastructure/`. Autenticación, mapas, chat y Planes permanecen en [el backlog](BACKLOG.md).

Las decisiones de arquitectura base establecidas por Dirección técnica se registran en [los ADR](adr/README.md).

## GP-API-001

**Estado: Done.** Dirección técnica aprobó el código y la evidencia. El [PR #3](https://github.com/CaputP/GoPlan/pull/3) integró el backend en `8b38724`. El [PR #4](https://github.com/CaputP/GoPlan/pull/4) integró el commit de evidencia `e544718` en `4052c14` el 5 de diciembre de 2026.

GP-API-001 es una subtarea de [GP-TECH-001](BACKLOG.md) y sigue el [ADR-0002](adr/ADR-0002-backend-nestjs-modular.md). GP-TECH-001 conserva su alcance e identificador.

El servicio REST se inicia de forma independiente en `backend/`, con módulos de aplicación y salud, configuración validada y `GET /health`. Los comandos de ejecución se describen en [la guía del backend](../backend/README.md).

### Evidencia de GP-API-001

Las comprobaciones de npm se hicieron en `backend/` con Node.js 24.18.0, npm 11.16.0, NestJS 12.6.3 y TypeScript 6.0.3.

| Comando | Resultado |
| --- | --- |
| `npm install --ignore-scripts` | Código 0. Se generó `package-lock.json`. El registro npm informó 0 vulnerabilidades en ese momento. |
| `npm test` | Código 0. Incluye `npm run build` y 54 pruebas aprobadas, 52 unitarias y 2 de integración. Se comprobó HTTP real, ruta inexistente y arranque con configuración inválida. |
| `npm run typecheck` | Código 0. Compilador sin emisión y sin errores. |
| `npm run lint` | Código 0. ESLint sin errores ni advertencias. |
| `npm run format:check` | Código 0. Prettier conforme. |
| `npm start` y `curl -i http://127.0.0.1:31821/health` | Se inició con `HOST=127.0.0.1` y `PORT=31821`. La petición devolvió `HTTP/1.1 200 OK`, `Content-Type: application/json; charset=utf-8` y `{"status":"ok","service":"goplan-api"}`. |

En esta revisión, `docker info` devolvió código 0 con cliente y motor `29.6.2` en el contexto `desktop-linux` (WSL 2). `docker compose version` devolvió código 0 y versión `v5.3.1`. El diagnóstico anterior de Docker queda como evidencia histórica.

### Verificación posterior a la revisión técnica

Comprobaciones ejecutadas el 1 de diciembre de 2026 en `backend/`, con Node.js `24.18.0` y npm `11.16.0`. El árbol verificado en `8b38724` coincide con el del commit revisado `54034bb`.

| Comando | Resultado |
| --- | --- |
| `npm ci` | Código 0. Reinstaló 189 paquetes desde `package-lock.json` sin modificar el lockfile. npm informó 0 vulnerabilidades. |
| `npm test` | Código 0. Compilación correcta y 54 pruebas aprobadas (52 unitarias y 2 de integración). |
| `npm run lint` | Código 0. ESLint sin errores ni advertencias. |
| `npm run typecheck` | Código 0. TypeScript sin errores. |
| `npm run format:check` | Código 0. Todos los archivos comprobados cumplen el formato de Prettier. |

## GP-DB-001

**Estado: Done.** Dirección técnica aceptó el cierre en `c64e1fe`. El [PR #5](https://github.com/CaputP/GoPlan/pull/5) integró PostgreSQL/PostGIS y la conexión desde NestJS en `0c055ab`. El [PR #6](https://github.com/CaputP/GoPlan/pull/6) integró la validación y las pruebas de cierre en `main` con `db68b3a`. GP-DB-001 es una subtarea de [GP-TECH-001](BACKLOG.md).

Dirección técnica aceptó el [ADR-0008](adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md) para esta etapa. El mecanismo formal de migraciones debe acordarse antes de introducir tablas del producto. En producción se requiere el bloque completo `DB_*`. En desarrollo y pruebas se puede omitir todo el bloque. El ejemplo local usa el rol `goplan_app`.

Validación del 5 de diciembre de 2026 en Windows con Node.js `24.18.0`, Docker Engine `29.6.2`, Docker Compose `v5.3.1` y `pg` `8.23.1`. La imagen fijada `postgis/postgis:18-3.7` ejecutó PostgreSQL `18.7` y PostGIS `3.7.0`. Se usó el proyecto Compose aislado `goplan-db-001-qa-20261205` con `127.0.0.1:55431` y un volumen dedicado.

| Comprobación | Resultado observado |
| --- | --- |
| `docker compose config --quiet` y `up -d --wait db` | Código 0. Contenedor `healthy` y puerto publicado solo en loopback. |
| `psql`, `pg_extension` y `ST_Distance` | PostGIS 3.7.0 habilitado. Los puntos ficticios `(0,0)` y `(1,0)` dieron `111319.491` metros. `goplan_app` no es superusuario. |
| Conexión real y recuperación | En el mismo proceso NestJS, `/ready` devolvió `200 → 503 → 200` al detener y volver a iniciar el contenedor. `/health` devolvió `200` con PostgreSQL detenido. |
| Persistencia y SQL de inicialización | La fila ficticia `id=1` se recuperó tras reiniciar el mismo contenedor con el mismo volumen. Los dos scripts SQL se reaplicaron con código 0 y `/ready` siguió en `200`. |
| `npm ci` y `npm test` | Reinstalación desde lockfile, compilación y 93 pruebas aprobadas. Incluye las 54 pruebas anteriores. |
| `npm run test:database` | Una prueba de integración aprobada contra PostGIS real mediante el rol de aplicación. |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Todos con código 0. |

El motor Docker estaba detenido durante la comprobación inicial y respondió en la verificación posterior. La prueba se hizo en un volumen nuevo. [Comandos de infraestructura](../infrastructure/README.md) · [Guía del backend](../backend/README.md)

### Verificación del cierre de GP-DB-001

Comprobaciones del 5 de diciembre de 2026 en Windows con Node.js `24.18.0` y npm `11.16.0`.

| Comando | Resultado observado |
| --- | --- |
| `npm ci` | Código 0. Instaló 204 paquetes desde `package-lock.json`. npm informó 0 vulnerabilidades. |
| `npm test` | Código 0. Incluye `npm run build` y 96 pruebas aprobadas. Se comprobó la validación de producción con configuración ausente, parcial y completa, así como la omisión total en desarrollo y pruebas. |
| PowerShell: `$env:NODE_ENV = 'production'; npm.cmd test` | Código 0. Compilación y 96 pruebas aprobadas. Los casos HTTP fijan y restauran `NODE_ENV` durante su ejecución. |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Código 0 en las comprobaciones finales. |
| `node dist/main.js` con `NODE_ENV=production` y sin `DB_*` | Código 1 y mensaje que identifica `DB_HOST`. El proceso terminó en 9,04 s. |

Los subprocesos de arranque agotaron el límite inicial de 8 s. El límite de las pruebas se ajustó a 30 s y se mantuvieron las aserciones sobre el código de salida y el mensaje de error. La evidencia de PostGIS y persistencia corresponde a la validación previa del PR #5.

## Diagnóstico histórico del PR #2

| Comando | Resultado |
| --- | --- |
| `flutter doctor -v` | Flutter 3.47.2 estable, Dart 3.13.2 y DevTools 2.60.0. Android SDK y Build Tools 37.0.0, Android Studio JDK 25.0.2. Doctor informó estado desconocido de licencias Android y ausencia de Visual Studio para escritorio Windows. |
| `flutter devices` | Código 0. Inicialmente detectó Windows, Chrome y Edge. |
| `flutter emulators` | Detectó el AVD Android `Small_Phone`. |
| `npm.cmd --version` | Código 0. npm 11.16.0. |
| `docker info` | Código 1 en ambos perfiles. Docker CLI 29.6.2. Diagnóstico por perfil debajo. |
| `docker compose version` | Código 0 en ambos perfiles. Docker Compose `v5.3.1`. |

### Acceso de Docker en Windows

- **Sandbox (`CodexSandboxOffline`):** el CLI devolvió `Acceso denegado` al leer `.docker/config.json` del perfil anfitrión. Usó el contexto `default` y el pipe `docker_engine` no existía.
- **Perfil normal de Windows:** el CLI leyó su configuración sin ese aviso y seleccionó `desktop-linux`. Falló al conectar porque el pipe `dockerDesktopLinuxEngine` no existía. `wsl --list --verbose` mostró `docker-desktop` detenido en WSL 2 y no se observó el proceso de Docker Desktop ni su backend.
- El primer fallo es de acceso a la configuración desde una cuenta aislada. El segundo es de disponibilidad del motor de Docker Desktop. La comprobación queda pendiente de repetir con Docker Desktop iniciado en el perfil normal. Compose está instalado y su versión por sí sola no verifica acceso al motor.

### Ejecución en Android

Se inició el AVD `Small_Phone` en segundo plano. ADB confirmó `emulator-5554` con Android 9. `flutter run -d emulator-5554 --no-resident` compiló el APK de depuración en 256,4 s de Gradle. Se interrumpió el comando al quedar esperando durante la instalación.

El APK se transfirió mediante `adb -s emulator-5554 install --no-streaming -r -t build/app/outputs/flutter-apk/app-debug.apk`. `adb shell pm path com.example.goplan` confirmó el paquete instalado con el identificador Android histórico de esta prueba. `adb shell am start -W -n com.example.goplan/.MainActivity` devolvió `timeout` en la espera inicial. Después, `dumpsys activity activities` confirmó `MainActivity` en primer plano, `logcat` registró `Displayed` a los 19,917 s y `uiautomator dump` confirmó la pantalla `Flutter Demo Home Page`, el contador en `0` y la acción `Increment`.

**Resultado:** arranque y render inicial verificados en el emulador. La compilación informó una advertencia de compatibilidad entre versiones de XML del SDK de Android.

## Verificación del PR #1

| Comando | Resultado |
| --- | --- |
| `git --version` | Git `2.54.0.windows.1`. |
| `flutter --version` | Flutter `3.47.2` estable (`d3b14c8769`), Dart `3.13.2` y DevTools `2.60.0`. Dart satisface `^3.13.2`. |
| `node --version` | Node.js `24.18.0` disponible para trabajo futuro. |
| `java -version` con el ejecutable de Temurin | JDK `17.0.12` disponible. |
| `docker --version` | CLI `29.6.2`. La lectura de la configuración local mostró acceso denegado. No se verificó el daemon. |
| `flutter analyze` | Código de salida `0`. `No issues found!` La resolución indicó cinco versiones más nuevas fuera de las restricciones actuales. |
| `flutter test` | Código de salida `0`. Pasó la prueba existente `Counter increments smoke test` (1 de 1). |
| `git check-ignore -v` | Ignora entornos locales, configuración de firma y artefactos de backend. Permite `.env.example`, `.env.test.example` y `pubspec.lock`. |

Los resultados de esta tabla corresponden a la revisión inicial. El registro de decisiones indica las fuentes y el alcance de cada aprobación. [Registro de decisiones](DECISIONS.md)

## GP-MOB-001

**Estado: Done.** Dirección técnica aceptó `cc478b3` y el [PR #7](https://github.com/CaputP/GoPlan/pull/7) integró la base móvil y su evidencia en `main` con `1f5cea1`, después del cierre de GP-DB-001. GP-MOB-001 es una subtarea de [GP-TECH-001](BACKLOG.md). La aplicación conserva Flutter en la raíz y aplica el [ADR-0005](adr/ADR-0005-flutter-riverpod-router-dio.md) con `flutter_riverpod` 3.5.0, `go_router` 18.1.5 y `dio` 5.11.1. `flutter_svg` 2.5.1 renderiza el SVG oficial. Flutter 3.47.2 y Dart 3.13.2 resolvieron el lockfile.

La pantalla inicial de desarrollo usa la paleta oscura y los estilos Inter verificados en [Foundations](https://www.figma.com/design/l1lrXdPijHe8V6vEz4CfFY?node-id=1-64), la tarjeta y el botón de [Components / Core](https://www.figma.com/design/l1lrXdPijHe8V6vEz4CfFY?node-id=2-2) y el isotipo oficial de [Brand / GoPlan](https://www.figma.com/design/l1lrXdPijHe8V6vEz4CfFY?node-id=11-27). Se incorporó el SVG exportado por Figma y se empaquetó [Inter](https://github.com/google/fonts/tree/main/ofl/inter) con [su licencia OFL](../assets/fonts/OFL-Inter.txt). El botón combina el morado y el fondo oscuro de la paleta para alcanzar una relación de contraste de 4,58:1 en su texto.

En GP-MOB-001 la ruta `/diagnostico` consultaba `GET /health` mediante Dio al solicitarlo. GP-INT-001 amplía su alcance. [Comandos de ejecución y contrato de entorno](../README.md#ejecutar-flutter)

### Verificación móvil

| Comando | Resultado observado |
| --- | --- |
| `flutter pub get` | Código 0. Resolución con `pubspec.lock` actualizado. |
| `dart format --output=none --set-exit-if-changed lib test` | Código 0. Los 13 archivos ya cumplían el formato. |
| `flutter test --no-pub` | Código 0. 22 pruebas aprobadas: 19 de configuración y cliente HTTP, 3 de widgets para navegación y diagnóstico. |
| `flutter analyze --no-pub` | Código 0. `No issues found!` |
| `flutter build apk --debug --no-pub` | Código 0. Gradle completó `assembleDebug` en 379,5 s en la primera compilación y en 70,7 s para el APK final, en `build/app/outputs/flutter-apk/app-debug.apk`. |
| `adb -s emulator-5554 install --no-streaming -r -t build/app/outputs/flutter-apk/app-debug.apk` | `Success` con el APK final de 203900952 bytes. `pm path` confirmó la instalación y `am start` abrió `com.example.goplan/.MainActivity`, con el identificador Android histórico de esta prueba. |
| Emulador `Small_Phone`, Android 9 (API 28) | Se observó el inicio, se abrió el diagnóstico y `KEYCODE_BACK` volvió a la pantalla inicial. |
| `adb -s emulator-5554 reverse tcp:3000 tcp:31823` y **Comprobar API** | El servicio NestJS real respondió `HTTP/1.1 200 OK` a `GET /health` en `127.0.0.1:31823`. El emulador accedió por `http://localhost:3000/health` y mostró «API disponible». |

En el primer arranque el emulador mostró un aviso de Pixel Launcher. Al cerrarlo se pudo comprobar la interfaz de GoPlan. Las capturas corresponden al APK final. [Inicio en Android](evidence/gp-mob-001/inicio-android.png) · [Diagnóstico con respuesta real](evidence/gp-mob-001/diagnostico-android.png)

El SDK informó una advertencia por la versión del XML de herramientas Android. Java emitió una advertencia por el acceso nativo de Gradle. La validación en iOS queda pendiente en un entorno macOS con Xcode.

## GP-INT-001

**Estado: Done.** Dirección técnica aceptó GP-INT-001 y el [ADR-0009](adr/ADR-0009-diagnostico-integracion-movil.md). El [PR #8](https://github.com/CaputP/GoPlan/pull/8) integró `41955f2` en `main` el 6 de diciembre de 2026 mediante `03970c967cfad1d2d6b4c5da09b30251260d303c`. La subtarea de [GP-TECH-001](BACKLOG.md) conserva las pruebas, los comandos y las capturas de los tres estados de la integración móvil.

### Pruebas de componentes

| Comando | Resultado observado |
| --- | --- |
| `flutter analyze --no-pub` | Código 0. `No issues found!`. |
| `flutter test --no-pub` | Código 0. **26 pruebas**. Las 7 de widgets cubren navegación en desarrollo y pruebas, ruta desconocida, exclusión de producción incluso por ruta directa, carga, respuestas independientes, `503`, reintento y error de conexión. |
| `flutter build apk --debug --no-pub` | Código 0. Gradle completó `assembleDebug` en 110,9 s y generó `build/app/outputs/flutter-apk/app-debug.apk`. Emitió avisos del XML de SDK y de acceso nativo en Java. |
| `npm ci` y `npm test` en `backend/` | Códigos 0. 204 paquetes instalados desde el lockfile. Compilación y **96 pruebas** aprobadas. |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Códigos 0. |
| `npm run test:database` y `node --env-file=<archivo-local> --test test/database/postgis.test.cjs` | **1 prueba de integración real** aprobada en cada ejecución. Verificó `/ready`, el rol `goplan_app` sin privilegios de superusuario y una consulta espacial con puntos ficticios. |

### Integración real en Android

El 5 de diciembre de 2026 se ejecutó PostgreSQL `18.7` con PostGIS `3.7.0` en el proyecto Compose aislado `goplan-int-001-qa-20261205`. Docker Engine `29.6.2` y Compose `v5.3.1` publicaron el puerto solo en `127.0.0.1:55434`. NestJS se inició con el bloque `DB_*` real del entorno local y escuchó en `127.0.0.1:31824`. El backend probado corresponde al mismo árbol de `backend/` que `main` en `1f5cea1`.

Se instaló el APK con `adb -s emulator-5554 install --no-streaming -r -t build/app/outputs/flutter-apk/app-debug.apk` y se abrió en el AVD `Small_Phone`, Android 9 (API 28). El comando `adb -s emulator-5554 reverse tcp:3000 tcp:31824` conectó Flutter al backend anfitrión. Las capturas se obtuvieron con `adb shell screencap` y `adb pull`.

| Paso ejecutado | `/health` | `/ready` | Resultado en Flutter |
| --- | --- | --- | --- |
| Base `healthy` y **Comprobar servicios** | `200` | `200` | API y PostGIS disponibles. [Captura inicial](evidence/gp-int-001/android-sano.png) |
| `docker compose … stop db` y **Reintentar** | `200` | `503` con `not_ready` y `database: down` | API disponible. PostGIS no disponible. [Captura con la base detenida](evidence/gp-int-001/android-bd-detenida.png) |
| `docker compose … up -d --wait --no-recreate db` y **Reintentar** | `200` | `200` con `ready` y `database: up` | API y PostGIS disponibles. [Captura de recuperación](evidence/gp-int-001/android-recuperado.png) |

La base se recuperó en el mismo contenedor. NestJS y la app se mantuvieron en ejecución durante los tres pasos. Después de comprobar la recuperación, el botón Atrás volvió al inicio. [Procedimiento reproducible](../README.md#probar-la-integración-en-android)

## GP-DEV-001

**Estado: Done.** El [PR #9](https://github.com/CaputP/GoPlan/pull/9) integró GP-DEV-001 en `main` el 6 de diciembre de 2026 con el commit `099406e0023279ac131c2506aca25dcc0c5bffee`. Dirección técnica confirmó el cierre. Se verificaron ambos workflows del evento `push` sobre ese commit.

| Workflow y ejecución en `main` | Resultado observado |
| --- | --- |
| [Flutter CI · 47630378408](https://github.com/CaputP/GoPlan/actions/runs/47630378408) | `success`. El job `Flutter` (`146021308121`) aprobó la resolución desde el lockfile, el formato Dart, `flutter analyze`, `flutter test` y el build APK debug. |
| [Backend CI · 47630378425](https://github.com/CaputP/GoPlan/actions/runs/47630378425) | `success`. El job `Backend y PostGIS` (`146021307977`) aprobó `npm ci`, lint, typecheck, formato, la suite del backend, la prueba real de PostGIS con el rol de aplicación y la limpieza del entorno de CI. |

[Comandos locales y propuesta de protección de `main`](../README.md#integración-continua)

## GP-REQ-001

**Estado: In Progress.** El PR #10 integró `GP-SRS-001` v0.1 el 6 de diciembre de 2026 en `e7031ad7c3b8255906d428a87792e287f081536e`. El documento es el borrador de Dirección técnica con M1 detallado y conserva las ratificaciones `GP-DEC-010` a `GP-DEC-015`. El SRS anterior mencionado en el ZIP sigue sin localizarse. [PR #10](https://github.com/CaputP/GoPlan/pull/10) · [SRS v0.1](requirements/SRS.md) · [Fuentes revisadas](requirements/README.md#búsqueda-del-srsers-original)

La consolidación propone D03–D07 para G0 y registra los ADR-0010 y ADR-0011 ya ratificados por Dirección. D06 contiene 72 casos diseñados de M1 con estado `Not Run`. La matriz conserva `REF-01` a `REF-10` y `REQ-Q01` a `REQ-Q05`. Permanecen abiertos los detalles de diseño y operación y la especificación de M2 a M7. [Diseño de M1](design/m1/README.md) · [Matriz de decisiones](requirements/DECISION_MATRIX.md)

**M0 y M1 siguen abiertos.** GP-TECH-001 conserva el trabajo de contratos y validación técnica. GP-ID-001 conserva sus dependencias de GP-REQ-001 y GP-TECH-001. G1 está cerrada tras la integración de GP-DB-002. G2 habilitó GP-ID-002 exclusivamente con datos sintéticos. GP-ID-003 está `Done` tras la integración en `main`, CI exitosos y regresión física del APK actualizado. GP-ID-004 está `Done` tras validación física controlada, integración del PR #15 y CI exitosos. Dirección autoriza GP-ID-005 con datos sintéticos y GP-ID-006–008 permanecen en `Backlog`. G3 depende de la validación sintética y G4 sigue bloqueada para operar con datos reales. [Integración del PR #15](#integración-del-pr-15) · [Puertas G0–G4](design/m1/IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación)

## GP-DB-002

**Estado: Done.** El [PR #12](https://github.com/CaputP/GoPlan/pull/12) integró el migrador formal y los permisos en `main` con el commit `e78e85fe6696e4849704a78afb0c1b764586f1c0`. En el commit final del PR, `67d4d91e9083d8cf318ae4ff5f73878ce955d4ff`, aprobaron ambos workflows, incluido el APK debug. Los dos workflows del merge en `main` también terminaron con `success`. [Backend del PR](https://github.com/CaputP/GoPlan/actions/runs/48983056883) · [Flutter del PR](https://github.com/CaputP/GoPlan/actions/runs/48983056912) · [Backend de main](https://github.com/CaputP/GoPlan/actions/runs/48988404549) · [Flutter de main](https://github.com/CaputP/GoPlan/actions/runs/48988404555)

La rama de GP-DB-002 partió de `main` en `d13d78ddbd6f5fd503241eb0861b1bfacabfa636`, integración documental del [PR #11](https://github.com/CaputP/GoPlan/pull/11). La entrega de G1 se limitó al mecanismo técnico de migración, roles e historial.

| Evento del PR #11 | Flutter CI | Backend CI |
| --- | --- | --- |
| `pull_request` en `4432666b6f160e62387094781b6fc634f398ee93` | [47922473746 · success](https://github.com/CaputP/GoPlan/actions/runs/47922473746) | [47922473961 · success](https://github.com/CaputP/GoPlan/actions/runs/47922473961) |
| `push` del merge en `main` | [47926018042 · success](https://github.com/CaputP/GoPlan/actions/runs/47926018042) | [47926017841 · success](https://github.com/CaputP/GoPlan/actions/runs/47926017841) |

### Compatibilidad

Antes de instalar se verificó `node-pg-migrate` **9.0.1** (MIT). Su manifiesto admite Node.js `>=20.11.0`, `pg >=4.3.0 <9.0.0` y `@types/pg >=6.0.0 <9.0.0`. GoPlan usa Node.js **24.18.0** y `pg` y `@types/pg` **8.23.1**. El contenedor fijado en Compose reportó PostgreSQL **18.7** y PostGIS **3.7.0**. El migrador se fijó como dependencia de desarrollo en el manifiesto y el lockfile. [Versión publicada](https://github.com/salsita/node-pg-migrate/releases/tag/v9.0.1) · [Metadatos del paquete](https://registry.npmjs.org/node-pg-migrate/9.0.1)

### Procedimiento

El aprovisionamiento explícito prepara `goplan_migrator` y sus dos esquemas. La primera migración solo registra el marcador del esquema. El historial compara el checksum de los archivos aplicados y conserva la coordinación concurrente en PostgreSQL. `/health` y `/ready` mantienen sus contratos de proceso HTTP y PostGIS. [Migrador](../backend/README.md#migraciones-de-postgresql) · [Preparación y recuperación](../infrastructure/README.md#preparar-una-base-aislada-para-migraciones) · [Plan QA](design/m1/TEST_PLAN.md#4-matriz-de-casos-migraciones-y-base-técnica)

### Migraciones, permisos y recuperación

`npm run test:migrations` aprobó las 10 subpruebas y la suite de integración (11/11, 46,9 s en el ejecutor Node). Se usó PostgreSQL 18.7 y PostGIS 3.7.0 con credenciales efímeras. El proyecto retiró contenedor y red al finalizar y conservó el volumen aislado `goplan-migration-qa-8aa1bcb611db_postgres_data`.

| Caso | Resultado observado |
| --- | --- |
| QA-M1-001 | La CLI aplicó el SQL técnico en una base recién inicializada y registró su historial. El migrador y el rol de ejecución consultaron PostGIS. |
| QA-M1-002 | La fila centinela y PostGIS sobrevivieron al reinicio del volumen ya inicializado y a la aplicación de una versión de prueba. Contenedor, volumen y puerto conservaron su identidad. |
| QA-M1-003 | La repetición conservó el historial y los datos sin duplicados. |
| QA-M1-004 | Dos procesos distintos compitieron por el bloqueo. El segundo salió con error controlado y la versión se aplicó una vez. |
| QA-M1-005 | El fallo posterior al DDL revirtió la tabla y dejó el historial intacto. El catálogo válido se pudo ejecutar de nuevo. |
| QA-M1-006 | PostgreSQL denegó DDL persistente y escritura en el historial a `goplan_app`. Se comprobó el DML concedido en una tabla sintética y la consulta de PostGIS. |
| QA-M1-007 | El migrador rechazó checksum alterado, historial divergente, marcador alterado y propietario de esquema incompatible. |
| QA-M1-008 | NestJS siguió vivo durante la caída. `/health` devolvió 200 y `/ready` pasó de 200 a 503 y volvió a 200 con la misma instancia de API. |
| Respaldo y restauración | `pg_dump` en formato custom y `pg_restore --single-transaction` restauraron datos sintéticos, PostGIS, permisos e historial en una base distinta. El migrador verificó el historial restaurado y terminó sin aplicar cambios. |

Durante una ejecución inicial, Docker reasignó el puerto al reiniciar con `POSTGRES_PORT=0`. La suite ahora elige un puerto libre en loopback y lo conserva durante el escenario. La ejecución posterior comprobó la recuperación con ese puerto, sin cambios en Compose de uso normal.

**Variantes diferidas.** QA-M1-008 deja para la historia con operaciones protegidas la comprobación de su respuesta 503 durante una caída. QA-M1-006 cubre DML de la tabla sintética y QA-M1-007 cubre el esquema técnico. Los permisos, divergencias y comprobaciones de disponibilidad del esquema de producto se validarán al introducir ese esquema, tras G2.

### Regresión local de QA-M1-070

Verificación desde el árbol dedicado de GP-DB-002 en Windows, con Docker Engine 29.6.2, Compose 5.3.1, Node.js 24.18.0 y npm 11.16.0. Flutter 3.47.2 estable incluye Dart 3.13.2. Los comandos npm se ejecutaron en `backend/`; los de Flutter, en la raíz.

| Comando | Resultado observado |
| --- | --- |
| `npm ci` | 223 paquetes instalados desde el lockfile. npm informó 0 vulnerabilidades en esa ejecución. |
| `npm run build` y `npm test` | Compilación correcta. 96 pruebas unitarias y de integración HTTP aprobadas. |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Código 0 en las tres comprobaciones. |
| `npm run test:database` | 1 prueba real aprobada. Verificó el rol `goplan_app`, una consulta espacial sintética y `/ready` 200 en un proyecto Compose separado. |
| `flutter pub get --enforce-lockfile` y `dart format --output=none --set-exit-if-changed lib test` | Lockfile resuelto; 13 archivos de Dart comprobados y 0 cambios. |
| `flutter analyze --no-pub` y `flutter test --no-pub` | Sin hallazgos de análisis; 26 pruebas aprobadas. |
| `flutter build apk --debug --no-pub` | APK debug compilado con JBR 25.0.2. SHA-256 local: `c39fc40209142060d7debaa3d4ecbc3801c67aabe41e28631d1f5e2f1f367eea`. |

### Seguimiento del PR #12

La primera ejecución del [PR #12](https://github.com/CaputP/GoPlan/pull/12), en `0e40cbe5003b2f8be4be69e8a080ada9940eaf9c`, aprobó Backend CI, incluida la suite de migraciones. En Flutter CI pasaron el lockfile, el formato, el análisis y las pruebas. El build del APK recibió HTTP 429 de Maven Central en dos intentos de descargar el POM de `kotlin-gradle-plugins-bom:2.2.20`. [Backend CI · 48980907371](https://github.com/CaputP/GoPlan/actions/runs/48980907371) · [Flutter CI · 48980907369](https://github.com/CaputP/GoPlan/actions/runs/48980907369)

El seguimiento amplía QA-M1-002 con dos escenarios de `npm run test:migrations`:

- Antes del primer `prepare-migrations.sql`, la base inicializada por el bootstrap ya tiene una fila sintética y un permiso de lectura concedido a `goplan_app`. Una conexión nueva con la contraseña del bootstrap comprueba la fila y el rechazo de escritura antes y después del aprovisionamiento. El contenedor y el volumen se conservan.
- Tras aplicar migraciones, se vuelve a ejecutar `prepare-migrations.sql` con un valor alternativo de `GOPLAN_MIGRATOR_PASSWORD`. Se comparan datos, propietarios, ACL e historial antes y después. Las conexiones nuevas siguen aceptando las credenciales originales de `goplan_app` y `goplan_migrator`, y PostgreSQL rechaza la contraseña alternativa con SQLSTATE `28P01`.

La ejecución local del seguimiento aprobó los 12 escenarios y la suite de migraciones (13/13, 60,2 s en Node). Usó un proyecto Compose nuevo y conservó el volumen aislado `goplan-migration-qa-acaa60c29f7b_postgres_data`. También pasaron `npm test` (96/96), `npm run test:database` (1/1 en otro proyecto Compose aislado), `npm run lint`, `npm run typecheck` y `npm run format:check`. [Checks del PR #12](https://github.com/CaputP/GoPlan/pull/12/checks)

## GP-ID-002

**Estado: Done.** El [PR #13](https://github.com/CaputP/GoPlan/pull/13) se integró en `main` el 12 de diciembre de 2026 con el commit `3bab97ec295eba04659a7f8d3a0a8c655930865d`. G2 habilitó exclusivamente la persistencia inicial con datos sintéticos bajo las decisiones GP-DEC-016 a GP-DEC-021. [Decisiones ratificadas](DECISIONS.md#decisiones-aprobadas-para-gp-id-002) · [Criterios de implementación](design/m1/IMPLEMENTATION_BACKLOG.md#gp-id-002--persistencia-inicial-y-autorización-base)

La migración versionada añade `users`, `google_identities`, `profiles`, `universities`, `university_domains` y `sessions` en `goplan_data`. Los repositorios comparten el pool de NestJS y usan un cliente por transacción. PostgreSQL aplica las restricciones de integridad y los permisos de tabla y columna. La única autorización de escritura en cuentas existentes es sobre `updated_at`, necesaria para el bloqueo de fila en los cambios sensibles. El catálogo permanece de solo lectura para la API.

Los repositorios comprueban internamente el marcador, los tipos y la nulabilidad de columnas, las restricciones y los permisos de lectura de la versión de identidad. La comprobación compara las definiciones normalizadas de PostgreSQL 18 con la migración v1 y exige que estén validadas y activas. También verifica los índices que respaldan las claves y los disparadores internos de integridad referencial. Un esquema ausente o incompatible detiene la operación de identidad. `/health` continúa indicando actividad del proceso y `/ready` disponibilidad de PostGIS. [Catálogo de restricciones](https://www.postgresql.org/docs/18/catalog-pg-constraint.html) · [Disparadores](https://www.postgresql.org/docs/18/catalog-pg-trigger.html)

### Evidencia de persistencia en PostgreSQL

En el commit inicial `8ccb4e0`, `npm run test:migrations` pasó **25/25** (44,1 s en Node). Incluyó 12 subpruebas de migraciones, aprovisionamiento, ACL, restauración y caída de BD, 12 subpruebas de identidad y el resultado de la suite. Utilizó PostgreSQL/PostGIS en un proyecto Compose aislado. El volumen de prueba `goplan-migration-qa-535383788edd_postgres_data` quedó conservado.

| Caso | Resultado local | Variante diferida |
| --- | --- | --- |
| QA-M1-012 | Dos altas concurrentes para el mismo subject resolvieron una cuenta y una identidad sin filas huérfanas. La restricción única rechazó un duplicado. | Intercambio Google y emisión de sesión desde login. |
| QA-M1-013 | Dos subjects con un correo coincidente conservaron cuentas distintas. El cambio de correo del mismo subject conservó la cuenta y el perfil. | Reevaluación de una verificación dependiente del correo. |
| QA-M1-014 y 062 | PostgreSQL almacenó el digest SHA-256 de 32 bytes. Rechazó duplicados y digests de longitud incorrecta. El volcado sintético de sesiones incluyó el digest y omitió la credencial. | Respuestas y registros de login y revisión, token Google como Bearer y tratamiento real de evidencias. |
| QA-M1-015 | El repositorio rechazó credenciales malformadas, desconocidas y revocadas. | `GET /v1/me`, HTTP 401 y `WWW-Authenticate`. |
| QA-M1-016 y 017 | Pasaron las variantes anterior, exacta y posterior de los límites de 24 h y 168 h. La actividad no extendió el máximo absoluto ni reactivó sesiones vencidas. | Respuestas HTTP de operaciones protegidas. |
| QA-M1-020 | La actividad y la revocación de sesión se probaron con bloqueos reales en ambos órdenes. | Carrera con una operación de negocio protegida y flujo de suspensión. |
| QA-M1-024 | La persistencia rechazó campos protegidos o desconocidos y mantuvo el estado de cuenta, perfil y elegibilidad. | PATCH público y contrato HTTP 400. |
| QA-M1-052 | Pasó la matriz de cuenta, perfil y dos verificaciones. Un perfil completo en BD siguió sin elegibilidad al carecer de aprobaciones. | Lectura de verificaciones efectivas y permisos de operaciones sociales. |

El fallo al insertar una identidad revirtió la cuenta provisional. Se probaron las claves foráneas, restricciones, denegación de DDL y el acceso limitado del rol de ejecución. Al renombrar una clave de sesión en la base aislada, el repositorio rechazó el esquema antes de escribir y ambos endpoints conservaron su respuesta. Tras restaurar la clave, la comprobación interna volvió a aprobar.

### Regresión QA-M1-070

- Backend: `npm ci --prefer-offline`, `npm run lint`, `npm run typecheck`, `npm run format:check`, compilación y `npm test` (96/96) aprobados. `npm run test:database` aprobó PostGIS y `/ready` en otro proyecto aislado que solo tenía el bootstrap.
- Flutter 3.47.2/Dart 3.13.2: `flutter pub get --enforce-lockfile`, `dart format --output=none --set-exit-if-changed lib test`, `flutter analyze --no-pub`, `flutter test --no-pub` (26/26) y `flutter build apk --debug --no-pub` aprobados. SHA-256 del APK local `c39fc40209142060d7debaa3d4ecbc3801c67aabe41e28631d1f5e2f1f367eea`.
- GitHub Actions aprobó Backend y Flutter en los dos eventos del [PR #13](https://github.com/CaputP/GoPlan/pull/13). En ambos eventos, Backend aprobó 96/96 pruebas, PostGIS 1/1 y migraciones e identidad 32/32. Flutter completó el análisis sin hallazgos, aprobó 26/26 pruebas y compiló el APK debug.

| Evento | Commit | Backend CI | Flutter CI |
| --- | --- | --- | --- |
| `pull_request` | `07ab8b24cb700f0470b5c207dc7d43625a37f845` | [49014542053](https://github.com/CaputP/GoPlan/actions/runs/49014542053) | [49014542054](https://github.com/CaputP/GoPlan/actions/runs/49014542054) |
| `push` en `main` | `3bab97ec295eba04659a7f8d3a0a8c655930865d` | [49015424630](https://github.com/CaputP/GoPlan/actions/runs/49015424630) | [49015424601](https://github.com/CaputP/GoPlan/actions/runs/49015424601) |

### Seguimiento del comprobador de esquema

La suite altera y restaura siete variantes en PostgreSQL 18.7 aislado: retirada de `NOT NULL`, debilitamiento de `CHECK`, cambio de columnas de `UNIQUE`, y cambios de destino, acción de borrado, validación o disparadores de una clave foránea. Las sustituciones de restricciones conservan el nombre original. Cada variante comprueba que los repositorios de identidad y sesión rechazan escrituras, que los datos quedan intactos y que las escrituras vuelven a funcionar al restaurar el esquema. La regresión HTTP comprueba `/health` y `/ready` con el esquema de identidad incompatible.

Reproducción desde `backend/` con Docker Compose disponible: `npm run test:migrations`. La ampliación pasó **32/32**. También pasaron `npm test` (96/96), `npm run test:database` (1/1 en una base aislada con solo bootstrap), `npm run lint`, `npm run typecheck` y `npm run format:check`.

## GP-ID-003

**Estado: Done.** El [PR #14](https://github.com/CaputP/GoPlan/pull/14) integró la autenticación, la bienvenida V2 y la identidad nativa Android en `822abed6303f270b71fa0aa9b564d18848b206be`. QA-M1-071 se completó en un APK anterior en Android físico, y el 18/12/2026 se confirmó la regresión física del APK actualizado con V2 y branding en la validación controlada de GP-ID-004. La rama `feature/GP-ID-003-google-auth` partió de `main` en `3bab97ec295eba04659a7f8d3a0a8c655930865d`. La preparación Android se verificó en `41e8f670a49724379adefcad22a02adf300f93f9`. Dirección técnica creó los clientes Android y Web de desarrollo y ratificó GP-DEC-022 a GP-DEC-027. [Evidencia del PR y del merge](#integración-del-pr-14-y-regresión-física) · [Regresión física](evidence/gp-id-004/physical/README.md) · [Guía Android y OAuth](design/m1/ANDROID_OAUTH.md)

El APK debug incorpora `pe.goplan.app` y la actividad `pe.goplan.app.MainActivity`. La consulta pública en Google Play devolvió HTTP 404 y la API de registro sin credenciales devolvió HTTP 403. La disponibilidad global sigue sin confirmarse. [Ficha consultada](https://play.google.com/store/apps/details?id=pe.goplan.app&hl=es&gl=PE) · [API de estado de registro](https://developer.android.com/developer-verification/guides/check-registration-status)

### Verificaciones locales

Se usaron Flutter 3.47.2, Dart 3.13.2 y el JBR de Android Studio instalado. `signingReport` se ejecutó en `android/`; los comandos Flutter y Dart, en la raíz.

| Comando | Resultado observado |
| --- | --- |
| `flutter pub get --enforce-lockfile --offline` | Lockfile resuelto con la caché existente. |
| `gradlew.bat :app:signingReport --offline --console=plain` | Correcto. Se obtuvieron las huellas públicas SHA-1 y SHA-256 del certificado debug existente. `release` informa `Config: debug`. |
| `dart format --output=none --set-exit-if-changed lib test` | 13 archivos verificados, 0 cambios. |
| `flutter analyze --no-pub` y `flutter test --no-pub` | Sin hallazgos de análisis y 26/26 pruebas aprobadas. |
| `flutter build apk --debug --no-pub` | APK generado. SHA-256 del archivo: `ce98b92d055e0905d6c507fff36a15ac8f02dc5f99457d2c7206a71420622773`. |
| `aapt dump badging` y `apksigner verify --print-certs` | Confirmaron paquete, actividad y ambas huellas del certificado del APK. El almacén debug existente conservó su fecha de modificación. |

Las huellas del certificado y el procedimiento de configuración están en la [guía de OAuth](design/m1/ANDROID_OAUTH.md#certificado-debug). El CI de esta etapa se ejecutará al abrir el PR manual.

### Implementación con pruebas sintéticas

El backend incorpora `POST /v1/auth/google`, `POST /v1/auth/logout` y `GET /v1/me`. El intercambio valida el token en la composición sintética y resuelve la cuenta por proveedor y `sub`. La creación de cuenta, la emisión de sesión y la lectura del perfil de respuesta se confirman juntas. `/v1/me` mantiene bloqueadas la cuenta y la sesión mientras comprueba vigencia, lee el perfil propio y confirma la actividad. Las cuentas suspendidas o en eliminación no reciben sesiones. El servidor mantiene la denegación social.

Flutter incorpora la pantalla `/acceso` basada en el marco oficial **MVP / 04 Welcome** y protege `/cuenta` con Riverpod y go_router. La credencial se guarda en almacenamiento seguro vinculada a la URL de la API. La restauración y reanudación consultan al servidor. El cliente limpia el estado anterior al perder la sesión y evita reenviar credenciales mediante redirecciones. [Marco oficial de Figma](https://www.figma.com/design/l1lrXdPijHe8V6vEz4CfFY?node-id=8-32)

En el commit de la implementación sintética, la composición normal mantenía Google deshabilitado aun con Client ID configurados. GP-DEC-027 exigía aprobar y validar el desafío de un solo uso antes de habilitar OAuth real. [Procedimiento local](design/m1/ANDROID_OAUTH.md#google-auth-platform-para-el-entorno-de-desarrollo)

El transporte de identidad en Web queda deshabilitado porque el adaptador XHR de Dio sigue redirecciones. El cliente móvil fija la URL de la API y rechaza redirecciones en solicitudes con credenciales. La comparación visual a 390 × 844 usó un render del widget de acceso con Inter y los dos SVG oficiales. La etiqueta de la acción se adaptó a «Continuar con Google». El emulador quedó `unauthorized` en ADB, por lo que la restauración con el almacén nativo se mantiene pendiente de prueba en dispositivo.

### Evidencia de validación sintética

| Casos | Variantes comprobadas |
| --- | --- |
| QA-M1-009–011 | Intercambio HTTP con JWT sintético firmado, perfil inicial incompleto, rechazos por firma y claims, y respuesta `503` sin alta al fallar la fuente de certificados. |
| QA-M1-012–015 | Altas concurrentes para el mismo `sub`, correos coincidentes sin fusión, cambio de correo, cuentas restringidas, digest de sesión, separación entre ID token y Bearer de GoPlan, y rechazo de credenciales ausentes, malformadas, desconocidas o duplicadas. La reevaluación de verificaciones vinculadas al correo queda pendiente de su historia. |
| QA-M1-016–020 | Límites exactos de 24 h y 168 h, logout idempotente con otra sesión intacta, fallo y recuperación de PostgreSQL durante logout, y `/v1/me` concurrente con revocación en ambos órdenes de bloqueo. |
| QA-M1-021 | Repeticiones sintéticas mantuvieron una cuenta y sesiones independientes. La verificación de nonce fresco y consumo único queda pendiente de la propuesta de replay. |
| QA-M1-063, 065–067 | Cancelación, éxito sintético y timeout de intercambio sin repetición automática, respuestas `401`, `403`, `429` con `Retry-After` y `503`, restauración con consulta a API, cambio de usuario, ruta de cuenta protegida, separación de credenciales por backend y rechazo de redirecciones. |
| QA-M1-070 | `npm ci --prefer-offline`, lint, tipos, formato, compilación y `npm test` **97/97**. `npm run test:database` **1/1** y `npm run test:migrations` **43/43** con PostgreSQL/PostGIS aislado. Flutter resolvió el lockfile con `flutter pub get --enforce-lockfile --offline`, comprobó el formato, analizó sin hallazgos y pasó **39/39** pruebas. El CI en GitHub queda pendiente del PR manual. |
| QA-M1-071 | Diferida en este incremento hasta la aprobación del protocolo de replay. [Resultado posterior en Android físico](#qa-m1-071-en-android-físico-y-corrección-de-la-navegación) |

La primera ejecución ampliada detectó una solicitud de prueba sin la cabecera `Host` y alcanzó el límite de tiempo del conjunto en ese entorno. Se corrigió la solicitud y se ajustó el límite del conjunto a 420 s, dentro del límite de 8 min del paso de CI. Las comprobaciones de estado, identidad y migraciones anteriores se conservan.

`flutter build apk --debug --no-pub` generó el APK `pe.goplan.app` con minSdk 24. SHA-256 del APK `a4e0267985333f1051af231e15c5a6e34cf445196b94166caefbe0153952d274`. `aapt dump xmltree` confirmó `allowBackup=false` y las referencias a las dos reglas. La inspección del APK confirmó que contiene ambos XML de exclusión.

### Protección contra replay y Credential Manager en Android

Incremento del 13 de diciembre de 2026 sobre `153bd143484c661bf63c8a99842b8c1047e6094e`. Dirección aprobó GP-DEC-028–031. El desafío vive cinco minutos, se vincula al digest del verificador y se consume al confirmar identidad y sesión. La migración incorpora `google_auth_challenges` y `google_auth_rate_windows` en `goplan_data` con permisos mínimos, sin cambiar las migraciones anteriores. Android debug usa Credential Manager mediante un canal de plataforma y Flutter pide otro desafío tras una cancelación o un resultado ambiguo. [ADR-0012](adr/ADR-0012-proteccion-replay-oauth.md) · [Contrato de intercambio](design/m1/API_CONTRACTS.md#5-autenticación-y-sesiones-adr-0011-y-adr-0012)

`Small_Phone` (`emulator-5554`, Android 9/API 28) volvió de `unauthorized` a `device`. La reconexión no recuperó la sesión ADB y `adb server-status` identificó la clave del perfil aislado como origen de la conexión. Se abrió el mismo AVD en modo de solo lectura y se reinició el servidor local con `ADB_VENDOR_KEYS` dirigido a la clave existente del perfil de Windows. `adb devices -l` confirmó `device` y `getprop sys.boot_completed` devolvió `1`. Se conservaron el AVD y sus datos.

| Comprobación local | Resultado observado |
| --- | --- |
| `npm ci --prefer-offline`, `npm run lint`, `npm run typecheck`, `npm run format:check` y `npm test` desde `backend/` | Instalación desde lockfile, compilación y comprobaciones correctas. **104/104** pruebas. Las pruebas incluyen `/health`, `/ready` y la composición sin acceso real para producción y CI aun con configuración OAuth. Dos procesos de arranque agotaron tiempo durante la primera ejecución con carga concurrente y pasaron en las reejecuciones aisladas. |
| `npm run test:migrations` con Docker Compose aislado, Docker Engine 29.6.2 | **48/48** pruebas en 82,43 s. El primer intento agotó el límite de la suite antes de los casos SQL. El motor volvió a responder y la suite pasó al repetirla de forma aislada después de `npm ci`. |
| `npm --prefix backend run test:database` con un segundo proyecto Compose aislado | **1/1** prueba. El rol `goplan_app` comprobó conexión, disponibilidad y consulta espacial sobre PostGIS real en un puerto efímero de loopback. El contenedor de prueba se retiró conservando los volúmenes. |
| `flutter pub get --offline --enforce-lockfile`, `dart format --output=none --set-exit-if-changed lib test`, `flutter analyze --no-pub`, `flutter test --no-pub` | Lockfile reproducible, formato limpio, análisis sin hallazgos y **44/44** pruebas. Incluye SHA-256 del verificador por intento, redirecciones, concurrencia local, cancelación, timeout ambiguo con reintento manual, almacenamiento y restauración de sesión. |
| `flutter build apk --debug --no-pub` e inspección mediante `aapt2` | APK `pe.goplan.app`, minSdk 24, compile/target SDK 36 y actividad `DebugMainActivity`. `allowBackup=false` y reglas empaquetadas de exclusión de preferencias para respaldo clásico, nube y transferencia. SHA-256: `0ca4a86fcf5af3616c9f5a344d5062d7ae69f186fe46818940085bb369b17edb`. El manifiesto release generado usa `MainActivity` y carece del proveedor Credential Manager. La comprobación adicional del manifiesto profile en modo offline quedó limitada por artefactos de Flutter ausentes en caché. |
| `adb -s emulator-5554 install -r` y `adb -s emulator-5554 shell am start -W -n pe.goplan.app/.DebugMainActivity` | APK instalado con Google deshabilitado por defecto. El primer arranque agotó el tiempo de espera de `am start`. Después, `dumpsys activity activities` mostró `DebugMainActivity` activa y el comando de inicio repitió con `Status: ok`. |

| Casos de aceptación | Variantes comprobadas en este incremento |
| --- | --- |
| QA-M1-009–014 | JWT sintéticos firmados, disponibilidad de certificados, firma/claims inválidos, alta concurrente por `sub`, cuentas y sesiones, denegación social y ausencia de ID tokens, verificadores, nonces y tokens de sesión en claro en logs de NestJS/PostgreSQL y `pg_dump`. |
| QA-M1-015–020 | Matriz de Bearer, límites de sesión de 24 h/168 h, revocación idempotente, caída y recuperación de la base, y orden transaccional de `GET /v1/me` frente a revocación. |
| QA-M1-021 | **5/5 subcasos** en PostgreSQL real con datos sintéticos. Nonce ausente, incorrecto y vencido; verificador distinto; limpieza; dos intercambios simultáneos con una única sesión; repetición y nueva solicitud tras una respuesta perdida; rollback de desafío, cuenta y sesión; cuotas efectivas por socket y globales con `Retry-After`. Flutter verifica el nuevo desafío tras cancelar o perder la respuesta. |
| QA-M1-063, 065–067 | Cancelación y éxito sintéticos, errores de red y reintento, restauración contra servidor, cambio de usuario, guardas de navegación y rechazo de credenciales y redirecciones ajenas a la API configurada. |
| QA-M1-070 | Regresiones locales de lockfiles, backend, migraciones, Flutter y APK. Los workflows de GitHub se disparan por PR hacia `main` o por push a `main`. |
| QA-M1-071 | Diferida en este incremento a una ejecución separada de desarrollo controlado. La configuración del repositorio mantiene OAuth deshabilitado por defecto. [Procedimiento y Client ID](design/m1/ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real) |

La reevaluación de verificaciones vinculadas al correo y las operaciones protegidas de historias posteriores conservan su alcance diferido. El arranque del APK con OAuth deshabilitado y las pruebas Flutter con almacenamiento sintético cubren el alcance local. La restauración con una sesión obtenida por Credential Manager real pertenece a QA-M1-071.

### Revisión de compatibilidad del esquema OAuth

Incremento sobre `8e6b675990f3486c9514ba826fbc2a370542d677`. El comprobador compartido de PostgreSQL verifica columnas, `NOT NULL`, `CHECK` y las claves primarias efectivas de `google_auth_challenges` y `google_auth_rate_windows`. Mantiene los bloqueos de tabla durante cada transacción de cuota, emisión o consumo. Con OAuth habilitado en desarrollo, ambos POST de Google devuelven `503 SERVICE_UNAVAILABLE` frente a deriva del esquema. `/health`, `/ready`, la consulta de una sesión vigente y logout mantienen sus contratos.

| Comprobación | Resultado observado |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run format:check` y `npm test` desde `backend/` | Comprobaciones y compilación aprobadas. **104/104** pruebas. |
| `npm run test:migrations` con PostgreSQL Compose aislado | **56/56** en la repetición. Los ocho casos nuevos incluyen `NOT NULL` ausente, `CHECK` con el mismo nombre y otra definición, `CHECK` sin validar, clave primaria ausente, clave primaria con columnas distintas y clave primaria diferible. Se verificaron ambos `503` sin consulta de certificados ni cambios de cuota, desafío, cuenta o sesión. Tras restaurar el esquema, volvió a funcionar el canje con el mismo desafío. |
| Regresión de concurrencia QA-M1-020 | En la primera ejecución, los ocho casos nuevos pasaron y un caso previo recibió `503` en vez de `401`. La regresión de concurrencia y el resto de la suite pasaron al repetir, sin cambiar pruebas ni tiempos máximos. |
| Procedimiento de obtención del `sub` para QA-M1-071 | Sintaxis de cinco bloques PowerShell y cinco escenarios HTTP en loopback con un verificador simulado. La respuesta válida mostró solo el `sub` sintético. También se comprobaron rechazos de origen/cuerpo, firma, nonce, cuenta y expiración. [Guía Windows](design/m1/ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real) |

### Investigación de la inestabilidad de QA-M1-020

Sobre `0bbc55a5f34a49e54309214ff92a57ab612b212e`, el caso HTTP original pasó **10/10 repeticiones** en PostgreSQL sintético aislado. Cada repetición comprueba los dos órdenes de bloqueo de cuenta entre consulta de perfil y logout, para un total de 20 carreras observadas.

El pool de NestJS usa `statement_timeout=1000 ms`. El fixture original observa cada operación en cola con un presupuesto propio de 750 ms. La espera acumulada puede consumir el tiempo disponible de la primera consulta. En una prueba diagnóstica aparte, una demora deliberada de 1.250 ms tras adquirir el bloqueo de logout produjo `204` en logout, `503 SERVICE_UNAVAILABLE` en el `/v1/me` concurrente y `401 SESSION_INVALID` en el `/v1/me` posterior. PostgreSQL canceló la consulta que esperaba con SQLSTATE `57014` tras 1.044 ms. El `503` deniega el acceso mientras la API carece de una validación de sesión utilizable. El registro del fallo original solo contiene la respuesta HTTP, así que su causa exacta queda sin confirmar. Se conservaron los criterios de prueba y los límites de producción. [Límite de sentencia](https://www.postgresql.org/docs/18/runtime-config-client.html#GUC-STATEMENT-TIMEOUT) · [Códigos SQLSTATE](https://www.postgresql.org/docs/18/errcodes-appendix.html)

### Preparación interactiva de QA-M1-071

Sobre `0bbc55a5f34a49e54309214ff92a57ab612b212e`, Compose alcanzó estado saludable en un proyecto nuevo enlazado a loopback. Se aprovisionaron los roles y se aplicaron las migraciones. ADB confirmó el arranque de `Small_Phone` con Android API 28 y Google Play Services 26.33.32. `gradlew :app:signingReport --offline --console=plain` confirmó las huellas públicas debug de la guía.

En esa etapa, el contenedor seguía saludable y ADB autorizado. El bootstrap todavía no había verificado el `sub` y OAuth permanecía deshabilitado. La activación en desarrollo se hizo después de completar la configuración local y obtener el consentimiento del titular. [Procedimiento para Windows](design/m1/ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real)

### Resultado parcial de QA-M1-071 en el emulador

El bootstrap verificó el `sub` con Google real en loopback. El APK debug de QA se compiló y el operador confirmó la coincidencia de la huella pública Android. NestJS respondió `200` en `/health` y `/ready` con PostgreSQL aislado. GoPlan inició en `Small_Phone`. **La cancelación pasó**: el servidor emitió el desafío y no se creó cuenta ni sesión.

En el intento de acceso posterior, la aplicación volvió a la pantalla inicial y no se confirmó una sesión. El operador indicó que no había añadido su cuenta al emulador. El acceso real, la restauración, el logout y el nuevo acceso se comprobaron en el teléfono físico. Se detuvo el entorno del emulador, se retiró el reenvío ADB y se restauró el APK debug con OAuth deshabilitado.

### QA-M1-071 en Android físico y corrección de la navegación

La ejecución controlada se realizó el 13 de diciembre de 2026 (hora de Lima). En Android 13 (API 33), con Google Play Services 26.48.32, se instaló el APK debug `c8c1942ba54e79ed78704d9f1f48d5715a46329b9151045cbc6e0d07c17db18d` con la firma ya cotejada para QA. La API respondió `200` en `/health` y `/ready`. La cancelación emitió un desafío y dejó cero cuentas y sesiones. El canje real de Google consumió su desafío y creó una cuenta y una sesión en PostgreSQL aislado.

Tras el canje, GoPlan seguía mostrando la pantalla de acceso. Al reabrir la app y entrar en **Mi cuenta** desde el inicio, se confirmó que la sesión estaba guardada. El reinicio de la prueba volvió a validar esa misma sesión contra el servidor. El operador realizó logout desde **Mi cuenta** y PostgreSQL confirmó la revocación sin haber emitido otra sesión. Estas comprobaciones se verificaron también con conteos de la base, pues el logout se produjo mientras la terminal esperaba la confirmación de restauración.

La regresión de Flutter reprodujo el fallo al entrar por el botón **Mi cuenta**. La cuenta y el acceso pasan a navegar como rutas declarativas hijas de inicio, de forma que la actualización de autenticación abre el perfil y Atrás recupera inicio. Pasaron la regresión focal, `flutter analyze --no-pub` y **44/44** pruebas de `flutter test --no-pub`.

**QA-M1-071 completada localmente en Android físico.** Se instaló el APK corregido `7f669e73637a19a0324a0e90112d08dba79a033deb491a0e25d7c04c018e762d`, con la misma firma debug y el mismo cliente Web Dev. En el nuevo acceso real, el operador confirmó que se abrió **Mi cuenta**. PostgreSQL registró una única cuenta, una identidad Google, una sesión anterior revocada y una sesión nueva activa. Tras el logout final, las dos sesiones quedaron revocadas y el conteo de sesiones activas quedó en cero. La cancelación, restauración y primer logout se verificaron en el APK inicial y el nuevo acceso con navegación corregida y el logout final en el APK corregido.

Se apagaron NestJS y el contenedor dedicado, se retiró el reenvío ADB y se verificó la reinstalación del APK debug con OAuth deshabilitado. El puerto de QA dejó de responder. El registro local de cierre confirmó `PASS local_oauth_disabled_and_qa_stopped`. Se conservó el volumen PostgreSQL aislado. La evidencia contiene metadatos de los APK y resultados agregados.

### Bienvenida V2 y validación del incremento visual

Dirección aprobó visualmente los bloques A, B, C y D del paquete maestro v0.3 y la orientación Map-First para Explorar. La revisión visual del recorrido maestro integrado sigue pendiente. Este incremento aplica la bienvenida y el acceso con Google del bloque A. El perfil, las verificaciones y las pantallas sociales quedan para sus historias. Las reglas de finalización, moderación, cambios sensibles y retención necesitan decisiones de negocio. [Paquete maestro](design/v2/README_MAESTRO.md) · [Map-First](design/v2/MAP_FIRST_REVISION.md) · [Criterios UI](design/v2/UI_ACCEPTANCE_CRITERIA.md)

Se reutilizó la evidencia de QA-M1-071 de los dos APK probados en el teléfono físico. La verificación de V2 usa pruebas de autenticación sintéticas y mantiene OAuth real deshabilitado en el emulador.

El cálculo de contraste de los colores de bienvenida dio 18,18:1 en el título, 10,05:1 en la descripción, 8,19:1 en la nota de acceso y 7,47:1 en el texto secundario de la tarjeta. La etiqueta Google activa tiene 16,48:1 sobre blanco. Estas parejas superan el umbral de 4,5:1 de UX-A04. [Tokens y umbrales](design/v2/DESIGN_SYSTEM.md)

| Comprobación local de V2 | Resultado observado |
| --- | --- |
| `flutter analyze --no-pub` con Flutter 3.47.2 y Dart 3.13.2 | Sin hallazgos. |
| `flutter test --no-pub -r expanded` | **48/48**. Incluye 320 × 640, 390 × 844 y 480 × 900 dp con texto escalado a 1,3 y teclado simulado. Las pruebas de autenticación cubren carga y cancelación, restauración, logout, nuevo desafío en el siguiente acceso, respuestas `503` y `429` y navegación entre inicio, acceso y cuenta. |
| `flutter build apk --debug` con la configuración visual de abajo | APK `pe.goplan.app` generado en 282,3 s, 240 110 609 bytes. SHA-256 `b5ae31427004f8e93aea2a670d1b220e6a340098c6549ca050a8d0cb85ead2f1`. |
| Vista en el emulador `Small_Phone`, Android 9 (API 28) | `am start -W` alcanzó su tiempo de espera durante el primer arranque. El árbol de interfaz confirmó que la aplicación abrió y permitió pasar de **Mi cuenta** a la bienvenida. Se verificaron el isotipo completo, el lema, la tarjeta de requisitos y la acción Google. Con la API local apagada, GoPlan mostró el mensaje de red con reintento antes del selector de cuentas. Las capturas muestran la bienvenida y el estado de error. [320 × 640 dp](evidence/gp-id-003/bienvenida-320x640.png) · [390 × 844 dp](evidence/gp-id-003/bienvenida-390x844.png) · [480 × 900 dp](evidence/gp-id-003/bienvenida-480x900.png) · [Error de red](evidence/gp-id-003/bienvenida-390x844-error-red.png) |
| `npm test` desde `backend/` con Node 24.18.0 | Compilación correcta y **104/104** pruebas unitarias y de integración HTTP. |
| `npm run lint`, `npm run typecheck` y `npm run format:check` desde `backend/` | Comprobaciones correctas. |
| `npm run test:migrations` desde `backend/` con Docker Engine 29.6.2 | **56/56** al primer intento en PostgreSQL/PostGIS aislado. Incluyó QA-M1-019, ambos órdenes de bloqueo de QA-M1-020 en el repositorio y en HTTP, QA-M1-021 y ocho casos negativos del esquema OAuth. Se retiraron el contenedor y la red del entorno sintético y se conservó su volumen. |

Las dos variantes de QA-M1-020 pasaron en la regresión de V2. El registro del fallo histórico sigue siendo insuficiente para confirmar su causa exacta. [Investigación de QA-M1-020](#investigación-de-la-inestabilidad-de-qa-m1-020)

Se generó el APK de revisión visual con un Client ID ficticio y un puerto local sin servicio. La configuración permite ver el botón activo. Un intento de acceso debe detenerse al solicitar el desafío, antes de invocar Credential Manager. El acceso Google real de QA-M1-071 pertenece a la ejecución anterior en el teléfono físico.

```powershell
flutter build apk --debug --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:43198 --dart-define=GOOGLE_OAUTH_ENABLED=true --dart-define=GOOGLE_OAUTH_WEB_CLIENT_ID=fixture-web.apps.googleusercontent.com
```

Desde la raíz, se instaló el APK en un emulador aislado mediante un servidor ADB local en el puerto `5039`. Las capturas son PNG nativos de 720 × 1280 px. Los tamaños de revisión corresponden al área lógica ajustada a 160 dpi. Tras `am start`, se entró por **Mi cuenta** antes de ejecutar `screencap`. Se repitió la captura con `320x640` y `480x900`. Al tocar **Continuar con Google** con la API apagada apareció el error de red que se capturó por separado.

```powershell
adb -P 5039 -s 127.0.0.1:5555 install -r build/app/outputs/flutter-apk/app-debug.apk
adb -P 5039 -s 127.0.0.1:5555 shell wm density 160
adb -P 5039 -s 127.0.0.1:5555 shell wm size 390x844
adb -P 5039 -s 127.0.0.1:5555 shell am start -W -n pe.goplan.app/.DebugMainActivity
adb -P 5039 -s 127.0.0.1:5555 shell screencap -p /data/local/tmp/goplan-v2-shot.png
adb -P 5039 -s 127.0.0.1:5555 pull /data/local/tmp/goplan-v2-shot.png docs/evidence/gp-id-003/bienvenida-390x844.png
```

Al finalizar se ejecutaron `adb shell wm size reset` y `adb shell wm density reset` mediante el mismo servidor ADB. Se verificaron los valores originales de 720 × 1280 px y 320 dpi.

La evidencia de GitHub Actions queda pendiente de un PR hacia `main` o un push a `main`, que son los eventos configurados para ambos workflows. [Flutter CI](../.github/workflows/flutter-ci.yml) · [Backend CI](../.github/workflows/backend-ci.yml)

### Identidad nativa de Android

El isotipo oficial se usa en los iconos de lanzamiento de cinco densidades, en las variantes adaptativa y monocromática y en el splash sobre `#0B0D14`. `ic_stat_goplan` queda preparado para la futura historia de notificaciones. La inspección del APK confirmó **GoPlan**, `pe.goplan.app` y la firma debug esperada. Flutter pasó el análisis y **48/48 pruebas**, incluidas autenticación, restauración y logout. El APK debug se compiló correctamente. La evidencia física de QA-M1-071 sigue registrada en su ejecución original. [Recursos, comandos y evidencias](evidence/gp-id-003/android-native/README.md)

En Android 15 se verificó el icono adaptativo tras instalar la aplicación, en el lanzador y en Recientes. El isotipo conservó sus proporciones y quedó completo y legible con la máscara circular. La secuencia de 30 fotogramas mostró la transición desde el splash sobre `#0B0D14` hasta la pantalla principal sin destello blanco ni logo de Flutter en las muestras. Android 9 mostró el splash heredado con el mismo isotipo y fondo, seguido de la pantalla principal de GoPlan. [Capturas de Android 15 y 9](evidence/gp-id-003/android-native/README.md)

Dirección aprobó las 12 categorías iniciales de Planes y su gestión dinámica desde la base de datos mediante GP-DEC-034. Su implementación corresponde a una historia posterior. [Decisión GP-DEC-034](DECISIONS.md#categorías-iniciales-de-planes)

### Integración del PR #14 y regresión física

Se verificó la integración del PR #14 en `main` el 17/12/2026 a las 20:20:36 (hora de Lima), commit `822abed6303f270b71fa0aa9b564d18848b206be`. El commit final del PR `209f4f417193faa88414033fa1fb44f61a070543` corrigió el formato; Flutter CI pasó en el segundo intento después del HTTP 429 de Maven Central. Los workflows posteriores al merge terminaron en `success`.

| Ejecución | Resultado observado |
| --- | --- |
| [Backend del PR](https://github.com/CaputP/GoPlan/actions/runs/50148083779) · [Flutter del PR](https://github.com/CaputP/GoPlan/actions/runs/50148083921) | Ambos exitosos en el commit final, incluido el APK debug. |
| [Backend de main](https://github.com/CaputP/GoPlan/actions/runs/50200305181) | 104/104 pruebas de backend, 1/1 PostGIS real y 56/56 migraciones e identidad. Pasaron los casos concurrentes QA-M1-020. |
| [Flutter de main](https://github.com/CaputP/GoPlan/actions/runs/50200305169) | 19 archivos con formato correcto, análisis sin hallazgos, 48/48 pruebas y APK debug compilado. |

Durante la preparación de GP-ID-004, Dirección indicó que la regresión física del APK V2 con identidad nativa estaba pendiente. El 18/12/2026 se completó la regresión en Android 13 físico con el APK normal de desarrollo del código `9b3a5b1`. El operador confirmó el icono, splash y bienvenida y se acreditaron cancelación de Google, acceso real controlado, restauración después de reiniciar, revocación y nuevo acceso. La cuenta única permaneció estable y todas las sesiones quedaron revocadas. Con el PR #14 integrado y ambos CI registrados, Dirección autorizó cerrar GP-ID-003 al confirmar esta regresión. [Evidencia de QA física, comandos y capturas](evidence/gp-id-004/physical/README.md).

## GP-ID-004 · Perfil y catálogo universitario

Estado `Done`. Rama `feature/GP-ID-004-profile`, iniciada en `822abed6303f270b71fa0aa9b564d18848b206be` (merge del PR #14), integrada en el [PR #15](https://github.com/CaputP/GoPlan/pull/15). Decisiones aprobadas [GP-DEC-035–039](DECISIONS.md#decisiones-aprobadas-para-gp-id-004). Dirección acepta la estrategia técnica de almacenamiento de [ADR-0013](adr/ADR-0013-fotografias-privadas-perfil.md) para el MVP.

- PostgreSQL: migración versionada para candidato de fotografía Google, fotos privadas normalizadas y catálogo sintético. Tres universidades de ejemplo habilitadas y una deshabilitada, sin dominios institucionales reales. El catálogo sintético solo se ofrece en desarrollo y pruebas.
- NestJS: `GET /v1/me`, `PATCH /v1/me/profile`, `GET /v1/universities` y recursos privados de fotografía descritos en [D05 §6](design/m1/API_CONTRACTS.md#6-perfil-y-universidades). Las escrituras de perfil se limitan al titular autenticado; completitud calculada en servidor y elegibilidad social denegada. Los mecanismos de OAuth, nonce y sesión conservan su contrato.
- Flutter: registro en dos pasos A02 y A03, perfil propio D01 y edición D02 del diseño V2. Conserva el correo de acceso como solo lectura, permite guardar avance y restaura el perfil confirmado por la API. Semestre permanece opcional en la API y omitido en interfaz hasta ratificar su rango académico; biografía opcional en edición.
- Fotografía: recurso privado JPEG tras validar el formato real, bytes, dimensiones y contenido técnico de JPEG, PNG o WebP. La opción Google utiliza únicamente el candidato firmado ya validado y una descarga acotada. La foto elegida persiste entre inicios de sesión. La gestión de cambios sensibles tras verificaciones se difiere a GP-ID-005/006.

### Verificaciones reproducibles

El 18/12/2026 pasaron `npm ci --no-audit --no-fund`, lint, typecheck, formato backend y compilación TypeScript; 118/118 pruebas de backend, 62/62 casos de migración e identidad sobre PostgreSQL/PostGIS real y 1/1 prueba espacial con el rol de aplicación. Las variantes concurrentes de QA-M1-020 pasaron en ambas ejecuciones aisladas. El primer intento de migraciones encontró una denegación del acceso al pipe de Docker desde el sandbox; al ejecutar con acceso autorizado, las suites pasaron.

Para Flutter pasaron formato Dart (24 archivos, 0 cambios), análisis estático sin hallazgos, 53/53 pruebas y `flutter build apk --debug --no-pub` después de aplicar el acento V2 de perfil. La composición de pruebas para inspección Android también compiló. Se verificaron A02, A03, D01 y D02 en Android 9 a 320, 390 y 480 dp con 22 capturas nativas, incluida la bienvenida y la selección de un JPEG sintético mediante el selector del sistema. La selección y confirmación de foto usaron la API de pruebas, y se comprobó por separado la persistencia con PostgreSQL real. El APK normal queda disponible en la ruta habitual. La nueva migración conserva su checksum y los cinco IDs GP-DEC-035–039 aparecen una sola vez en el registro de decisiones.

[Comandos, resultados, correspondencia QA-M1-022–029/064/070 y evidencia Android](evidence/gp-id-004/README.md). QA-M1-027 y QA-M1-029 conservan sus variantes de verificaciones en GP-ID-005/006. El catálogo universitario real y la política de retención de fotos requieren revisión antes de una operación con datos reales. GP-ID-003 está `Done` tras su regresión física confirmada. M0/M1 siguen abiertos.

### Ratificación de ADR-0013 y prellenado inicial

Dirección aceptó ADR-0013 para el MVP y el prellenado de nombres y apellidos mediante atributos Google firmados y validados. El servidor normaliza cada atributo con las reglas del perfil y completa únicamente los campos nulos en la transacción existente de identidad y emisión de sesión. Los valores editados por el usuario prevalecen en accesos posteriores. Flutter consume esos campos del `MeDto` y preserva el borrador al revalidar la sesión. No se requirieron migraciones, dependencias, cambios del protocolo OAuth ni de firma.

Las regresiones de preparación pasaron 119/119 pruebas de backend, 64/64 en PostgreSQL/PostGIS aislado y 54/54 de Flutter, además de `npm ci`, compilación TypeScript, lint, typecheck, Prettier, resolución del lockfile Flutter, formato Dart y análisis estático. Se incluye cobertura específica del prellenado concurrente, rollback, claims ausentes o inválidos, modificación por el titular y restauración.

### Validación física final

En Android 13 físico se comprobó el APK de desarrollo normal (firma debug verificada) con NestJS y PostgreSQL/PostGIS aislado. El operador confirmó el prellenado y la recuperación del avance parcial anterior al registro universitario. La base conservó una cuenta e identidad, perfil completo sin verificaciones, fotografía Google importada y posterior sustitución por el JPEG propio sintético. Se comprobó la edición mediante valores ficticios, la misma sesión tras reiniciar y la persistencia del perfil editado al volver a acceder con Google. El servidor registró tres sesiones emitidas y todas revocadas. Se detuvieron NestJS y PostgreSQL de QA, se retiró el reenvío ADB y se reinstaló el APK normal con OAuth deshabilitado. [Resultados y cuatro capturas redactadas](evidence/gp-id-004/physical/README.md).

### Integración del PR #15

GitHub confirmó el merge del [PR #15](https://github.com/CaputP/GoPlan/pull/15) el 18/12/2026 a las 19:41:10 (Lima), SHA `24db5c4403b9744c95a8dbbf52e690e85a00e784`, con head `6782a1e68f4097c8a0df5f75933e9ee9e0c1d048`. Se sincronizó `main` local mediante fast-forward a ese SHA. Los dos workflows de push posteriores al merge terminaron en `success`.

| Ejecución | Resultado observado |
| --- | --- |
| [Backend CI de main](https://github.com/CaputP/GoPlan/actions/runs/50419868895) | Success. Instalación bloqueada, lint, tipos, formato, compilación, pruebas, PostGIS real y migraciones y recuperación en PostgreSQL aislado, todos los pasos exitosos. |
| [Flutter CI de main](https://github.com/CaputP/GoPlan/actions/runs/50419868908) | Success. SDK verificado, lockfile, formato, análisis estático, pruebas y APK debug, todos los pasos exitosos. |

Con la evidencia física y los CI de integración acreditados, GP-ID-004 queda `Done`.

## GP-ID-005 · Verificación universitaria híbrida

Estado `Review`. Rama `feature/GP-ID-005-university-verification` creada desde `24db5c4403b9744c95a8dbbf52e690e85a00e784`. Se mantienen [GP-DEC-040–049](DECISIONS.md#decisiones-aprobadas-para-gp-id-005). El 22 de diciembre de 2026 Dirección aprobó [ADR-0014](adr/ADR-0014-verificacion-universitaria-otp.md) exclusivamente para desarrollo y pruebas sintéticas y aceptó el [recorrido físico en Android 13](evidence/gp-id-005/README.md#recorrido-físico-con-datos-sintéticos) registrado en [`f5d3561`](https://github.com/CaputP/GoPlan/commit/f5d3561e80a3ab14b393332f57c4d95d4a8d707d).

- Las cinco rutas de D05 §7.2–7.5 y §8.2 admiten correo institucional con OTP, confirmación, cancelación de la solicitud de correo, solicitud manual sin documentos y consulta de estado propio. La vía automática exige titularidad del correo y una política que acredite matrícula vigente. Los casos mixtos, insuficientes o en conflicto quedan en revisión sin exponer otras cuentas.
- La migración `university_v1` incorpora dominios sintéticos, verificaciones, eventos, desafíos HMAC, cuotas persistentes y avisos únicos a 30 y 7 días. El vencimiento se calcula en hora de Lima y el cambio de universidad invalida los registros vinculados dentro de la misma transacción. Se conservan autenticación, sesiones, edad independiente y acceso social denegado.
- El 20/12/2026 pasaron instalación desde lockfiles, lint, tipos, formato, compilación y 129/129 pruebas del backend, 81/81 de migraciones e integración en PostgreSQL y 1/1 de PostGIS independiente. Una primera ejecución detectó una operación de limpieza incompatible con el rol limitado. Se corrigió sin ampliar privilegios y se repitió la suite completa.
- El 20/12/2026 Flutter pasó el análisis, el formato y 62/62 pruebas. Compiló el APK debug normal. Se comprobó la interfaz A04 y sus estados de perfil en un emulador API 28 a 320, 390 y 480 dp con una composición de pruebas independiente. [Evidencia, capturas y variantes de QA-M1-029–042, 055–058 y 070](evidence/gp-id-005/README.md).

### Revisión de Flutter del 21 de diciembre

Flutter aplica `Retry-After` por separado al envío de códigos (incluido el reenvío), a la confirmación y a la solicitud manual. Aunque se agote la cuota de envíos, se puede confirmar un código vigente si queda cuota de confirmación. Al renovar, `DOMAIN_NOT_ELIGIBLE` conserva el formulario, el correo y el error cuando la consulta devuelve la misma aprobación. Pasaron [67/67 pruebas de Flutter, incluidas las 13 de verificación](evidence/gp-id-005/README.md#revisión-de-flutter-del-21-de-diciembre), el formato de 28 archivos y el análisis estático. Compiló el APK debug normal.

### Cancelación OTP y regreso a la aplicación

Dirección aprobó [GP-DEC-047 a GP-DEC-049](DECISIONS.md#decisiones-aprobadas-para-gp-id-005). El titular puede cancelar una solicitud pendiente y, tras consultar el servidor, corregir el correo o solicitar revisión manual. La cancelación es atómica e idempotente, conserva la aprobación vigente y sus avisos e invalida los códigos de la solicitud. La API exige `expectedVerificationId` y calcula los 60 s por cuenta incluso tras un cambio de dirección. Actualizar juntos el cliente de pruebas y el backend.

Flutter conserva los plazos de la misma cuenta mientras comprueba la sesión. La revalidación rápida también actualiza el resumen. Se registraron [capturas del recorrido en el emulador](evidence/gp-id-005/README.md#cancelación-y-regreso-a-goplan) y el [procedimiento de validación física](evidence/gp-id-005/ANDROID_QA.md). El flujo utiliza datos sintéticos, conserva la denegación de acceso social y no modifica el inicio de sesión de Google.

En la [validación local del incremento](evidence/gp-id-005/README.md#resultados-del-incremento) del 21/12/2026 pasaron 132/132 pruebas del backend, 89/89 de migraciones e integración real, 1/1 de PostGIS independiente y 77/77 de Flutter. Lint, tipos, formato y análisis estático correctos. Compilaron los APK de pruebas y debug normal. El emulador conservó la espera de la misma cuenta al regresar y permitió elegir revisión manual tras cancelar sin reiniciar los 60 segundos.

### Validación física del 21 y 22 de diciembre

Se corrigió el adaptador de pruebas para rechazar el cambio de correo durante el reenvío. En [Android 13 con datos sintéticos](evidence/gp-id-005/README.md#recorrido-físico-con-datos-sintéticos) se comprobaron el regreso desde otra aplicación, la cancelación explícita, el rechazo de otra dirección sin cancelar, el reenvío y la espera por cuenta. Pasaron también la solicitud corregida, el vencimiento tras más de diez minutos en segundo plano y la transición a revisión manual sin adjuntos. La edad quedó sin verificar y el acceso social bloqueado. Retirar la tarjeta de Recientes terminó el proceso y reinició el escenario en memoria. Este recorrido no prueba persistencia de la API ni entrega de correo.

La dificultad inicial de escritura no se reprodujo después. Se añadió una regresión de foco y entrada de texto durante la espera de emisión. Pasaron 80/80 pruebas Flutter, el análisis y el formato de 28 archivos. GP-ID-005 permanece en `Review`.

La integración requiere revisión del PR y comprobaciones de CI satisfactorias. Las [decisiones de producción](adr/ADR-0014-verificacion-universitaria-otp.md#consecuencias-y-pendientes) siguen pendientes, incluidas las cuotas operativas, los dominios y políticas reales, la gestión de claves, el correo y la retención. Workspace directo está diferido. La cola y las decisiones manuales corresponden a GP-ID-006 y el envío de avisos a GP-ID-007. La verificación por correo real permanece deshabilitada. M0 y M1 continúan abiertos.
