# Estado de GoPlan

Última verificación del 5 de diciembre de 2026 en `CaputP/GoPlan`.

## GP-BASE-001

**Estado de la historia: Done.** Dirección técnica revisó ambos PR y aceptó el alcance documental en la solicitud de GP-API-001.

**Estado de integración:** el [PR #1](https://github.com/CaputP/GoPlan/pull/1) y el [PR #2](https://github.com/CaputP/GoPlan/pull/2) se fusionaron en `main` el 1 de diciembre de 2026. Los commits de integración son `d8ddbf1720517b1227ddc4ae84201f2e80be162c` y `cb9e76b3f5a73935bc4af225f488c8fe9c690675`, respectivamente.

La implementación actual es el contador Flutter con una prueba de widget. Esta historia conserva ese proyecto en la raíz y añade documentación y reglas de Git. [La arquitectura](ARCHITECTURE.md) propone incorporar `backend/` e `infrastructure/` en historias separadas. Autenticación, mapas, chat y Planes permanecen en [el backlog](BACKLOG.md).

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

**Estado: Review, cierre pendiente de integración.** El [PR #5](https://github.com/CaputP/GoPlan/pull/5) integró PostgreSQL/PostGIS y la conexión desde NestJS en `main` con el commit `0c055ab73061b0bcaa8e3e8aaca702e48d68adeb`. GP-DB-001 es una subtarea de [GP-TECH-001](BACKLOG.md).

Dirección técnica acepta el [ADR-0008](adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md) para esta etapa. El mecanismo formal de migraciones debe acordarse antes de introducir tablas del producto. La rama `fix/GP-DB-001-production-db-config` contiene el ajuste de cierre: en producción se requiere el bloque completo `DB_*`, que sigue siendo opcional en desarrollo y pruebas. El ejemplo local usa el rol `goplan_app`.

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

El APK se transfirió mediante `adb -s emulator-5554 install --no-streaming -r -t build/app/outputs/flutter-apk/app-debug.apk`. `adb shell pm path com.example.goplan` confirmó el paquete instalado. `adb shell am start -W -n com.example.goplan/.MainActivity` devolvió `timeout` en la espera inicial. Después, `dumpsys activity activities` confirmó `MainActivity` en primer plano, `logcat` registró `Displayed` a los 19,917 s y `uiautomator dump` confirmó la pantalla `Flutter Demo Home Page`, el contador en `0` y la acción `Increment`.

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
