# GP-ID-005 · Verificación universitaria híbrida

Validaciones locales del 20 al 22 de diciembre de 2026 en Lima. Rama `feature/GP-ID-005-university-verification`, desde `24db5c4403b9744c95a8dbbf52e690e85a00e784`. [Cierre de GP-ID-004 y CI del PR #15](../../PROJECT_STATUS.md#integración-del-pr-15) · [Decisiones](../../DECISIONS.md#decisiones-aprobadas-para-gp-id-005) · [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md).

## Preparación de la prueba física y corrección del reenvío

El 21/12/2026 se reprodujo en el [adaptador sintético](../../../test/fixtures/verification_preview.dart) de `84a0ece` un reenvío incorrecto. La primera ejecución de la prueba recibió un desafío cuando esperaba 409 `VERIFICATION_PENDING`. Se corrigió la comprobación del método y de la dirección de la solicitud pendiente antes de modificar el estado. Se mantiene el rechazo de identificadores desactualizados.

Las [dos regresiones nuevas](../../../test/verification_test.dart) comprueban el rechazo de otra dirección, puntos y sufijos `+`, la aceptación de cambios solo de mayúsculas y el uso de una dirección corregida tras cancelar. La interfaz muestra «Ya hay una solicitud en curso.» y permite confirmar el desafío anterior. Todos los correos son sintéticos. El cambio se limita al entorno de pruebas y a esta documentación.

| Comando local | Resultado |
| --- | --- |
| `dart format --output=none --set-exit-if-changed lib test` | 28 archivos sin cambios |
| `flutter analyze --no-pub` | Sin incidencias |
| `flutter test --no-pub test/verification_test.dart --reporter expanded` | 25/25 |
| `flutter test --no-pub --reporter expanded` | 79/79, incluidas las 25 de verificación |
| `flutter build apk --debug --no-pub --target=test/fixtures/verification_preview.dart --dart-define=GP_VERIFICATION_PREVIEW=pending` | Compilación correcta, 94,9 s de Gradle, 240 386 186 bytes. AAPT confirmó `pe.goplan.app`, variante debug y arquitecturas ARM de 32 y 64 bits y x86_64. Persisten avisos de acceso nativo Java y del lector XML del SDK. |

### Instalación física de la variante sintética

El primer intento se detuvo por `unauthorized`. Tras autorizar el enlace USB se confirmó GoPlan instalado en Android 13 (API 33, ARM64, ancho lógico aproximado de 360 dp). El operador autorizó actualizar esa instalación para la prueba.

- El APK previo y el de QA eran debug, `pe.goplan.app` 1.0.0, compilación 1. Tenían distinto contenido. Se verificaron las firmas de ambos APK con `apksigner` y se confirmó el mismo certificado. Se conservó fuera de Git una copia local verificada del APK previo, sin extraer datos de la aplicación.
- Se instaló por actualización la variante `pending` de [9eedd9f](https://github.com/CaputP/GoPlan/commit/9eedd9f081d070fa0bae52ea6d6c3e1726447e8a) sin desinstalación ni borrado. Se confirmó que el APK instalado coincide con el candidato y que el UID de la aplicación se mantuvo. No se inspeccionaron datos personales ni se comprobó la sesión de la instalación previa.
- [Recorrido de validación física](ANDROID_QA.md#recorrido). Las capturas de emulador se identifican por separado.

### Recorrido físico con datos sintéticos

**Dirección aceptó este recorrido en Android 13 el 22 de diciembre de 2026.** La aceptación cubre la interfaz y el ciclo de vida con el adaptador en memoria. Las pruebas de API y PostgreSQL se documentan [por separado](#resultados-del-incremento). GP-ID-005 sigue en `Review`.

El operador realizó las pruebas iniciales de navegación y escritura. A petición suya, se continuó por ADB sobre el mismo teléfono y APK, comprobando que GoPlan estuviera en primer plano antes de interactuar con el formulario. Las tres capturas muestran solo el área de la aplicación sin las barras del sistema. El 18 de diciembre visible en la revisión manual corresponde a la fecha simulada del escenario. El recorrido se ejecutó el 21 y 22 de diciembre en Lima.

| Acción | Resultado comprobado en Android 13 |
| --- | --- |
| Retirar la tarjeta de GoPlan de Recientes y volver a abrir desde el icono | El operador observó que el contador volvía al inicio. Android registró la terminación del proceso por `USER REQUESTED / REMOVE TASK`. El punto de entrada `pending` crea una solicitud sintética nueva en cada arranque. Este caso no comprueba persistencia de PostgreSQL. |
| Pulsar Inicio, abrir la calculadora y regresar sin retirar la tarjeta | El operador confirmó que el tiempo de vigencia disminuyó y la solicitud siguió pendiente. ADB confirmó el mismo proceso antes y después del recorrido. |
| Abrir la cancelación y pulsar «Volver» | El operador confirmó que se conservó la solicitud pendiente con su campo de código. |
| Editar el correo institucional | Al principio el operador indicó que el teclado aparecía sin mostrar lo escrito. Después confirmó que veía los cambios. ADB comprobó el valor sintético esperado antes de cada envío. No se aisló una causa del síntoma inicial. |
| Intentar reenviar a la dirección corregida sin cancelar | En el teléfono, ADB comprobó «Ya hay una solicitud en curso.» y «Correo pendiente». La vigencia pasó de 4:41 a 4:32 sin reiniciarse. |
| Preparar el reenvío a un buzón conocido | La solicitud en pantalla también rechazó el correo inicial del guion. Se canceló explícitamente, se verificó el formulario vacío y se emitió una solicitud para la dirección original del escenario. El campo del código estaba vacío, con vigencia de 9:58 y espera de 58 s. |
| Reenviar al mismo correo y cancelar antes de 60 s | Al terminar la espera, el reenvío pasó de 8:56 a 9:58 de vigencia. Se comprobó la entrada parcial de dígitos ficticios sin confirmar el código. Tras «Confirmar cancelación» desapareció el campo de código, se vació el correo y se habilitó la alternativa manual. La emisión permaneció deshabilitada con 43 s de espera. [Captura posterior con 22 s restantes](android13-cancelacion.png). |
| Solicitar un código para el correo corregido | Se esperó a que terminara el bloqueo. Se verificó la dirección sintética en el campo y se pulsó «Solicitar código». El campo de código apareció vacío con una vigencia de 9:57 y 57 s para reenviar. |
| Vencimiento en segundo plano antes de elegir la revisión manual | Con la nueva solicitud se pulsó Inicio. En 20 controles de ADB hasta los 606 s se mantuvo el mismo proceso con GoPlan en segundo plano. Al volver, [el código había vencido](android13-vencimiento.png). No se ofrecían el campo ni el botón para confirmarlo. Se podía reenviar o cancelar. |
| Cancelar la solicitud vencida y solicitar revisión manual | Se confirmó la cancelación y se comprobó que el formulario estaba vacío. En una segunda acción se solicitó revisión sin documentos. La [captura final](android13-manual.png) muestra «En revisión», mayoría de edad «Sin iniciar» y acceso social bloqueado. No quedaron campos de OTP ni opción de cancelación de correo. Se salió con Inicio y se mantuvo instalada la variante sintética. |

Se ejecutó el paso 7 del [guion](ANDROID_QA.md#recorrido) entre el 5 y el 6. Una primera comparación de la marca de arranque de `ps` detuvo el retorno automático. Se contrastaron de nuevo la marca, el mismo PID y la duración del proceso con `pidof` y `ps -o ELAPSED`. Antes de volver, el proceso llevaba 1 598 s activo y la prueba llevaba 655 s en segundo plano. No se cambió el reloj, no se reinició la aplicación ni se introdujeron códigos para confirmar la solicitud.

El 22/12 se añadió una [regresión de teclado](../../../test/verification_test.dart) a 360 × 800 dp. Simula la apertura del teclado y la escritura en varias etapas mientras vence un `Retry-After` de emisión. Comprueba el foco, el contenido, la conexión con el teclado y que no se reenvía automáticamente. La primera versión del test intentó avanzar un `Stopwatch` con el reloj virtual de Flutter y falló en la aserción de fin de espera. La versión definitiva controla el temporizador de `Retry-After` y no cambia el reloj de la aplicación. Pasaron el caso aislado, `dart format --output=none --set-exit-if-changed lib test` (28 archivos), `flutter analyze --no-pub` y `flutter test --no-pub --reporter expanded` (80/80). El cambio solo afecta al test y la documentación. Se conservó el APK instalado.

## Cancelación y regreso a GoPlan

Incremento posterior a `00fbd64` del 21 de diciembre de 2026. [GP-DEC-047–049](../../DECISIONS.md#decisiones-aprobadas-para-gp-id-005) aprueban la cancelación propia, la precondición de reenvío y el intervalo por cuenta. Se mantienen los límites anteriores, la revisión manual separada y las restricciones de producción. [Resultados en el teléfono con datos sintéticos](#recorrido-físico-con-datos-sintéticos).

### Reproducción del incremento

Desde la raíz, con las dependencias de los lockfiles ya instaladas y Docker activo, ejecutar la secuencia de [reproducción](#reproducción) y, para aislar las pruebas móviles de verificación, `flutter test --no-pub test/verification_test.dart --reporter expanded`. La suite de PostgreSQL utiliza una base aislada. Los tiempos de servidor y las respuestas de entrega se controlan en las pruebas. No se utilizan buzones, credenciales ni códigos reales.

### Android y temporizadores

En una instancia de solo lectura de Small_Phone, API 28, se instaló únicamente en el emulador la variante de pruebas compilada con el siguiente comando.

```powershell
flutter build apk --debug --no-pub --target-platform=android-x64 --target=test/fixtures/verification_preview.dart --dart-define=GP_VERIFICATION_PREVIEW=pending
```

A 390 × 844 dp, desde **Mi perfil → Verificaciones**, se abrió la [solicitud pendiente](cancel-pending-390x844.png), se pulsó **Cancelar solicitud de correo** y se comprobó el [diálogo de confirmación](cancel-dialog-390x844.png). **Volver** conservó la solicitud. Tras confirmar se vieron el correo vacío, el código retirado y [ambas alternativas](cancel-options-390x844.png).

Se reinició el escenario y se salió al inicio de Android con `adb shell input keyevent 3`. La actividad se trajo al frente con `adb shell am start -W -n pe.goplan.app/.DebugMainActivity` en el mismo proceso. Entre las capturas transcurrieron también los tiempos de navegación y automatización.

| Momento | Vigencia visible del código | Espera para enviar |
| --- | --- | --- |
| [Antes de salir](resume-before-390x844.png) | 9 min 41 s | 41 s |
| [Al volver](resume-after-390x844.png) | 9 min 24 s | 24 s |
| [Tras cancelar](resume-after-cancel-390x844.png) | Sin campo de código | 17 s. La revisión manual ya está disponible. |

La variante de captura usa un reloj en marcha y API sintética en memoria. No demuestra una conexión del emulador a PostgreSQL ni una consulta a un buzón. El arranque en frío agotó la espera de ADB y Android mostró un aviso de System UI. Se eligió esperar y se verificó GoPlan en primer plano antes de capturar. Se restablecieron los valores del emulador (720 × 1280 px, 320 dpi) y se cerraron la instancia de solo lectura y el servidor ADB dedicado. Los PNG mantienen la resolución física original.

### Resultados del incremento

| Control local | Resultado observado |
| --- | --- |
| Backend · Node.js 24.18.0 y npm 11.16.0 | ESLint, TypeScript y Prettier correctos. `npm --prefix backend run test` compiló y pasó 132/132 pruebas unitarias y HTTP sin omisiones. |
| PostgreSQL con Docker 29.6.2 y Compose 5.3.1 | 89/89 pruebas de migraciones e integración en 110,58 s. Incluye los dos órdenes de bloqueo de QA-M1-020 y las regresiones de sesión, OAuth sintético y perfil. Se conservó el volumen de QA `goplan-migration-qa-faeb2c7eeb92_postgres_data`. |
| PostGIS por separado | 1/1 con disponibilidad y consulta espacial real como `goplan_app`. Se retiró solo el entorno temporal creado para este control, `goplan-gp005-postgis-133dc05f36`. |
| Android de pruebas | Compilación x64 del escenario `pending` en 367,2 s de Gradle. Se revisaron seis capturas sintéticas. |
| Flutter | Formato de 28 archivos sin diferencias y `flutter analyze --no-pub` sin incidencias. La ejecución final pasó 77/77 pruebas, incluidas 23 de verificación. Se añadió el caso de Dio que procesa la cancelación 204 y recupera el plazo por GET después de la ejecución específica de 22 casos. |
| APK debug normal | `flutter build apk --debug --no-pub` desde `lib/main.dart` terminó correctamente en 103,3 s de Gradle. Tamaño de 240 375 467 bytes. Persisten avisos de acceso nativo de Java y de compatibilidad del lector XML con el SDK Android. |

Las [pruebas de PostgreSQL](../../../backend/test/database/university-verification-cases.mjs) verificaron que dos cancelaciones concurrentes producen un único evento del titular. Un fallo de escritura de auditoría revirtió tanto la cancelación como la invalidación del código. Se probaron los dos órdenes de cancelación y confirmación, el reenvío en espera y la entrega que terminó después de cancelar. Se descartó una respuesta HTTP y se consultó el estado real antes de solicitar otro correo. Se verificó el plazo por cuenta y la conservación de cuotas, vencimiento y avisos de renovación. No se interrumpió físicamente la red.

Las [pruebas móviles](../../../test/verification_test.dart) simulan la pérdida de respuesta antes y después de confirmar la cancelación. Si también falla el GET, la app impide escribir hasta reconciliar. Un diálogo antiguo no cancela una solicitud posterior. La prueba de segundo plano recorre los estados `inactive → hidden → paused → hidden → inactive → resumed`. La primera ejecución de cuatro casos omitía estados intermedios y Flutter rechazó la transición. Al corregir la secuencia pasaron los cuatro. También se corrigió una advertencia de llaves en el adaptador de prueba.

La revisión del código y el resultado de CI se siguen en el PR. Los límites agregados adicionales de producción, los dominios reales, la retención, los canales y la entrega de correo siguen pendientes. No se activaron FCM, verificación de edad, acceso social ni acciones de GP-ID-006.

## Revisión de Flutter del 21 de diciembre

Con la pantalla de `fe85896`, las ocho pruebas existentes pasaron y las cuatro primeras regresiones nuevas fallaron. La pantalla aplicaba una espera común a todas las operaciones. También cerraba el formulario cuando la consulta posterior a un error devolvía la misma aprobación vigente. Se corrigieron ambos comportamientos y se añadió una quinta prueba de navegación.

Para reproducir esta revisión desde la raíz con las dependencias resueltas, ejecutar los siguientes comandos.

```powershell
flutter test --no-pub test/verification_test.dart --reporter expanded
dart format --output=none --set-exit-if-changed lib test
flutter analyze --no-pub
flutter test --no-pub --reporter expanded
flutter build apk --debug --no-pub
```

El formato verificó 28 archivos sin cambios. El análisis estático terminó sin incidencias. Pasaron 67/67 pruebas de Flutter, incluidas las 13/13 [pruebas de verificación](../../../test/verification_test.dart). El APK debug normal compiló desde `lib/main.dart` en 83,2 s de Gradle y pesó 240 369 699 bytes. Persisten los avisos de acceso nativo de Java y de compatibilidad entre el lector XML del SDK Android y la versión 4. El backend, las migraciones y las capturas de emulador corresponden a la validación inicial del 20 de diciembre. Esta revisión se limitó a Flutter y documentación.

Los casos nuevos usan perfiles y dominios sintéticos, respuestas 429 con cabecera `Retry-After` en segundos y el reloj de las pruebas de widgets.

| Caso | Resultado comprobado |
| --- | --- |
| Reenvío limitado durante 120 s | El botón de reenvío queda inactivo. Se puede confirmar el código vigente ya escrito y obtener la aprobación. |
| Confirmación limitada durante 15 s | Se permite reenviar cuando lo autoriza el servidor. El desafío nuevo conserva la espera de confirmación. Al terminar el plazo se puede confirmar por acción del usuario. |
| Emisión y solicitud manual | Las esperas de 30 s y 10 s se superponen y vencen por separado. No se repiten los POST automáticamente. |
| Salida al perfil y regreso | Sigue vigente la espera de emisión de 60 s y el campo de correo vuelve vacío. |
| Renovación con 403 `DOMAIN_NOT_ELIGIBLE` | El GET posterior conserva la aprobación, el formulario, el correo y su error. Tras actualizar el estado se puede corregir el dominio y solicitar un código para renovar. |

Los tiempos se mantienen en memoria por operación para la cuenta activa. La emisión y el reenvío comparten cuota y se respeta el mayor plazo entre el reenvío y la respuesta 429. PostgreSQL sigue aplicando los límites persistentes. En ese primer commit la cancelación aún era una propuesta. Su aprobación y ejecución se detallan en [el incremento posterior](#cancelación-y-regreso-a-goplan).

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

## Resultados iniciales del 20 de diciembre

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

Se conservan los contratos de `/health` y `/ready`. La edad sigue sin verificarse y las capacidades sociales permanecen denegadas. Dirección aprobó los límites agregados del ADR exclusivamente para desarrollo y pruebas sintéticas. Los límites de producción, los dominios reales, la retención, el proveedor y QA-M1-072 siguen pendientes. No se recopilaron documentos ni se enviaron correos.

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
