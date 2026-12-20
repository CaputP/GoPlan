# GP-ID-005 · Verificación universitaria híbrida

Validación local del 20 de diciembre de 2026 en Lima. Rama `feature/GP-ID-005-university-verification`, desde `24db5c4403b9744c95a8dbbf52e690e85a00e784`. [Cierre de GP-ID-004 y CI del PR #15](../../PROJECT_STATUS.md#integración-del-pr-15) · [Decisiones](../../DECISIONS.md#decisiones-aprobadas-para-gp-id-005) · [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md).

## Reproducción

Desde la raíz, con Node.js 24.18.0, npm 11.16.0, Flutter 3.47.2, Dart 3.13.2, Android SDK y Docker Compose disponibles. Para resolución sin red se necesita la caché local de paquetes de Flutter.

```powershell
npm --prefix backend ci --no-audit --no-fund
npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend run format:check
npm --prefix backend test
npm --prefix backend run test:migrations
flutter pub get --enforce-lockfile --offline
dart format --output=none --set-exit-if-changed lib test
flutter analyze --no-pub
flutter test --no-pub --reporter expanded
flutter build apk --debug --no-pub
```

La suite de migraciones crea una base PostgreSQL/PostGIS aislada con Docker Compose, credenciales efímeras y conexión por loopback. En [los casos reales](../../../backend/test/database/university-verification-cases.mjs) se usa NestJS con el rol de aplicación y un adaptador de entrega capturable en memoria en la composición de pruebas. Las solicitudes están autenticadas con sesiones del flujo de prueba de identidad. Solo el arnés de pruebas cambia fechas, introduce fallos o crea antecedentes sintéticos. La API no devuelve códigos. El adaptador de desarrollo descarta el mensaje sin transmitirlo.

Para la prueba espacial independiente, preparar otro proyecto Compose aislado según [Backend CI](../../../.github/workflows/backend-ci.yml) y ejecutar `npm --prefix backend run test:database` con las variables de conexión de ese proyecto, usuario `goplan_app` y OAuth deshabilitado.

## Resultados locales

| Control | Resultado |
| --- | --- |
| Instalación y comprobaciones NestJS | 248 paquetes desde el lockfile, aviso de deprecación transitiva de `node-domexception`. Lint, tipos y formato correctos. |
| Compilación, pruebas unitarias y HTTP | `npm test` compiló TypeScript y pasó 129/129 sin omisiones. |
| PostgreSQL, migraciones e integración HTTP | 81/81 en 141,62 s, sin fallos, cancelaciones ni omisiones. Incluye respaldo y restauración, reinicios, perfil, OAuth sintético, replay, sesiones y ambas variantes de QA-M1-020. |
| PostGIS independiente | 1/1 con rol de aplicación, disponibilidad real y consulta espacial. Se retiró únicamente el proyecto desechable `goplan-gp005-postgis-b145ce8291` con su volumen recién creado. |
| Flutter | Resolución offline con lockfile, formato de 28 archivos sin cambios, análisis sin incidencias y 62/62 pruebas. |
| APK debug normal | `flutter build apk --debug --no-pub` terminó correctamente en 321 s. APK de 240 366 904 bytes desde `lib/main.dart`. Avisos de acceso nativo de Java y compatibilidad de XML del SDK Android. No se cambiaron versiones. |

La primera ejecución de migraciones pasó 65 de 79 pruebas. La limpieza de cuotas usaba `FOR UPDATE SKIP LOCKED` y las operaciones devolvían 503. Se reprodujo el error de permisos en PostgreSQL con `SET LOCAL ROLE goplan_app` y `EXPLAIN`. El rol tenía DELETE y carecía de UPDATE. La limpieza pasó a usar un bloqueo consultivo sin espera y borrado acotado. Se mantuvieron los permisos y se añadieron dos regresiones de concurrencia y rollback. La ejecución final pasó íntegra. La suite preservó sus volúmenes sintéticos `goplan-migration-qa-5cfdea401368_postgres_data` y `goplan-migration-qa-f2befecf1eb4_postgres_data`.

## Cobertura y variantes pendientes

| QA-M1 | Comprobación y límite del resultado |
| --- | --- |
| 027, 029 | Sesión ausente o revocada, cuenta suspendida y perfil incompleto. Cambiar de universidad invalida la aprobación, la solicitud, el código y los avisos en la misma transacción. Editar la carrera sin cambiar de universidad conserva el estado. Se probaron cambios de universidad simultáneos con la confirmación o el envío y la reversión ante un fallo de auditoría. |
| 030–032 | Workspace directo diferido por GP-DEC-042. Se probaron OTP de dominio exclusivo, mixto y de revisión manual, dominios inactivos, de otra institución y sufijos engañosos. El control de correo por sí solo deja pendiente la revisión cuando falta acreditación. |
| 033–034 | HMAC ligado al desafío, seis dígitos, diez minutos, sustitución, intervalo de 60 s y cuotas móviles persistentes. Se comprobaron límites de cuenta, correo y origen y que la respuesta de emisión solo contiene metadatos. |
| 035–037 | Comparación unitaria del plazo a −1, 0 y +1 ms. HTTP y PostgreSQL con códigos válidos, inválidos, vencidos y ajenos, cinco intentos, reemisión y límite agregado de confirmaciones. |
| 038–039 | Consumo único ante dos confirmaciones, colisión entre titulares con distinta capitalización, una sola solicitud pendiente y una aprobación compatible. Fallar al escribir los avisos revierte el consumo y la aprobación. Un índice único alterado impide confirmar hasta restaurarlo. |
| 040 | Fallo cierto, resultado incierto, confirmación durante entrega y cambio de universidad durante envío. En una comprobación local adicional, un adaptador que nunca respondió produjo `uncertain` en 3018 ms. Flutter consulta el resumen tras una respuesta ambigua sin repetir el POST. No hay proveedor real. |
| 041–042 | Petición manual vacía, documentos y campos adicionales rechazados. Motivo y reintento después de un rechazo sembrado en BD. La decisión de un revisor y la cola corresponden a GP-ID-006. |
| 055–057 | Vigencia a −1, 0 y +1 ms, renovación anticipada, sustitución y expiración mientras hay una pendiente. PostgreSQL ajustó el 31 de agosto a las 22:45 de Lima al 28 de febrero de 2027 y al 29 de febrero de 2028 a la misma hora. Rechazo de renovación por revisor diferido. |
| 058 | Dos avisos únicos a 30 y 7 días, cancelación al sustituir o revocar. Selección, reserva, entrega y reintentos pertenecen a GP-ID-007. |
| 070 | Regresión local con lockfiles. El CI remoto de esta rama queda pendiente del PR. Los workflows se ejecutan en PR a main y en pushes a main. |

Se conservan los contratos de `/health` y `/ready`. La edad sigue sin verificarse y las capacidades sociales permanecen denegadas. Los límites agregados del ADR son valores de prueba pendientes de ratificación. Los dominios reales, la retención, el proveedor y QA-M1-072 siguen pendientes. No se recopilaron documentos ni se enviaron correos.

## Reproducción visual en Android

El punto de entrada [verification_preview.dart](../../../test/fixtures/verification_preview.dart) está en el árbol de pruebas. Inyecta un perfil sintético completo, reloj fijo y respuestas locales en los proveedores de Flutter. Se usa la misma pantalla de verificación que en la app. Las capturas permiten comprobar la interfaz. La validación de los intercambios HTTP con persistencia se detalla por separado en la tabla anterior.

```powershell
flutter build apk --debug --no-pub --target-platform=android-x64 --target=test/fixtures/verification_preview.dart
adb -P 5041 -s 127.0.0.1:5563 install -r build/app/outputs/flutter-apk/app-debug.apk
adb -P 5041 -s 127.0.0.1:5563 shell wm density 160
adb -P 5041 -s 127.0.0.1:5563 shell wm size 390x844
adb -P 5041 -s 127.0.0.1:5563 shell am force-stop pe.goplan.app
adb -P 5041 -s 127.0.0.1:5563 shell am start -W -n pe.goplan.app/.DebugMainActivity
```

Los comandos apuntan al emulador de QA Android 9, API 28, con servidor ADB dedicado. Para reproducir la secuencia, entrar en **Mi perfil → Verificaciones → Verificar universidad**. Usar la dirección ficticia definida en `syntheticEmail`. Comprobar el rechazo de un código incorrecto y después usar el valor de `testOnlyOtp` del fixture. Al reiniciar el proceso se puede recorrer la alternativa manual sin adjuntos. Las variantes de renovación y vencimiento se compilan añadiendo respectivamente `--dart-define=GP_VERIFICATION_PREVIEW=renewal` y `--dart-define=GP_VERIFICATION_PREVIEW=expired` al comando de compilación del fixture. Estos valores carecen de efecto en el APK normal.

Para registrar cada estado, usar `adb -P 5041 -s 127.0.0.1:5563 shell screencap -p /data/local/tmp/gp005-shot.png` y `adb -P 5041 -s 127.0.0.1:5563 pull /data/local/tmp/gp005-shot.png`. Al terminar, restituir tamaño y densidad con `wm size reset` y `wm density reset`. Compilar el APK normal desde `lib/main.dart` sin seleccionar el punto de entrada de pruebas.

### Capturas de la interfaz V2

| Tamaño lógico | Recorrido en el emulador |
| --- | --- |
| 320 × 640 dp | [Inicio](a04-320x640.png) · [Tarjetas tras desplazar la vista](a04-320x640-estados.png) |
| 390 × 844 dp | [Inicio](a04-390x844.png) · [Correo y alternativa manual](correo-390x844.png) · [Código y reenvío](otp-390x844.png) · [Error de código](otp-error-390x844.png) · [Aprobación y fecha de renovación](aprobada-390x844.png) |
| 480 × 900 dp | [Inicio](a04-480x900.png) · [Confirmación manual sin adjuntos](manual-480x900.png) · [Revisión pendiente](pendiente-480x900.png) · [Renovación habilitada](renewal-480x900.png) · [Verificación vencida](expired-480x900.png) |

La vista parte de [A04](../../design/v2/mockups/04_verificaciones.png) y usa los [estados de verificación del bloque D](../../design/v2/block-d/mockups/verificaciones_390.png). El caso de aprobación muestra la universidad verificada, la mayoría de edad sin iniciar y el acceso social bloqueado. Los PNG conservan la salida de pantalla de Android a resolución física. Los tamaños de la tabla corresponden al área lógica configurada en el emulador.

Durante el arranque en frío, `am start -W` agotó su espera y UI Automator no obtuvo la jerarquía en el primer intento al cambiar a 480 dp. Se comprobó que GoPlan estaba en primer plano y se retomó el recorrido desde el perfil sin borrar datos. La evidencia visual corresponde al emulador y a correos ficticios. No acredita un envío de correo ni una validación en teléfono físico.

Tras los tres escenarios se reinstaló el APK normal. Desde **Base móvil → Mi cuenta** se abrió la [bienvenida a 480 dp](normal-480x900.png). UI Automator confirmó que el botón de Google estaba deshabilitado. Se restablecieron los valores originales de 1080 × 1920 px y 420 dpi, y se cerraron el emulador y su servidor ADB dedicado.
