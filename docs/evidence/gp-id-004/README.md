# GP-ID-004 · Evidencia de validación

Entorno local de desarrollo y pruebas con datos exclusivamente sintéticos. La entrega parte de `main` en `822abed6303f270b71fa0aa9b564d18848b206be`.

## Reproducción de las pruebas

Desde la raíz del repositorio, con Node.js 24.18.0, Flutter 3.47.2 (Dart 3.13.2) y Docker disponibles:

```powershell
npm --prefix backend ci
npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend run format:check
npm --prefix backend test
npm --prefix backend run test:migrations
flutter pub get
dart format --output=none --set-exit-if-changed lib test
flutter analyze --no-pub
flutter test --no-pub --reporter expanded
flutter build apk --debug --no-pub
```

`test:migrations` inicia una base aislada y ejecuta las pruebas reales de perfil, fotos y catálogo junto con las regresiones de migración, identidad, sesiones y protección contra replay. La prueba espacial independiente `test:database` utiliza un proyecto Compose de pruebas con puerto asignado dinámicamente y el rol `goplan_app`, conforme al [workflow Backend CI](../../../.github/workflows/backend-ci.yml). Las credenciales de los entornos de pruebas son efímeras.

## Resultados locales del 18/12/2026 (Lima)

| Comprobación | Resultado |
| --- | --- |
| `npm ci --no-audit --no-fund` en `backend/` | 248 paquetes instalados, exit 0; aviso de deprecación transitiva de `node-domexception`. |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Exit 0 en la fuente final. |
| `npm test` | 118/118, sin fallos ni omisiones, incluida compilación TypeScript y 14 pruebas nuevas de procesamiento de foto y candidato firmado. |
| `npm run test:migrations` | 62/62 en PostgreSQL/PostGIS aislado, 269,77 s de pruebas, sin fallos, cancelaciones ni omisiones. Ambas variantes de QA-M1-020 pasaron. |
| `npm run test:database` | 1/1, rol `goplan_app`, consulta espacial con puntos ficticios y `/ready` real. Se retiró solo el proyecto desechable `goplan-gp004-postgis-013a815a4f` con su volumen recién creado. |
| `flutter pub get --offline` | Exit 0, resolución del lockfile local. |
| `dart format --output=none --set-exit-if-changed lib test` | Exit 0, 24 archivos, 0 cambios. |
| `flutter analyze --no-pub` | Exit 0, sin hallazgos (11,5 s tras el ajuste de contraste). |
| `flutter test --no-pub --reporter expanded` | 53/53 (10 s en ejecución final), 48 regresiones y cinco pruebas nuevas de perfil, incluyendo cancelación, respuesta ambigua, logout, selección y clasificación de imagen. |
| `flutter build apk --debug --no-pub` | Exit 0, `build/app/outputs/flutter-apk/app-debug.apk` construido en 373,1 s inicialmente y 68,0 s tras el ajuste de contraste. Aviso de compatibilidad de XML del SDK Android en la primera compilación, sin fallo de compilación. |
| Compilación del fixture Android x64 | Exit 0, 46,4 s tras el ajuste de contraste. Punto de entrada exclusivo de revisión visual. |

La primera ejecución de migraciones encontró `permission denied` al abrir `npipe:////./pipe/docker_engine` en el sandbox. Con acceso autorizado al motor Docker 29.6.2 se completaron dos ejecuciones de 62/62. La última conservó su volumen sintético `goplan-migration-qa-2db6db2c1f22_postgres_data` según el procedimiento de la suite. El entorno de migraciones existente permanece aislado de datos reales.

## Trazabilidad QA

| Caso | Variantes aplicables a GP-ID-004 |
| --- | --- |
| QA-M1-022 | Campos obligatorios, avances parciales, campos opcionales y completitud determinada por servidor. |
| QA-M1-023 | Texto Unicode, fechas, tamaño, tipos, rechazo atómico de un PATCH inválido. |
| QA-M1-024 | Campos administrativos, inmutables, desconocidos y duplicados rechazados. |
| QA-M1-025 | Formatos, límites, metadatos, importación Google sintética, referencias obsoletas y ajenas, sustitución y revocación concurrentes. |
| QA-M1-026 | Catálogo habilitado, paginación estable, cursor inválido y separación de entorno. |
| QA-M1-027 | Edición antes de verificar y repetición idempotente; reevaluación de verificaciones, solicitudes y avisos diferida a GP-ID-005/006. |
| QA-M1-028 | Perfil y foto propios, sesión válida, cuenta restringida, exclusión de datos internos y ajenos. |
| QA-M1-029 | Denegación de elegibilidad social y ausencia de aprobación automática. Las variantes de solicitud y sus efectos se difieren a GP-ID-005/006. |
| QA-M1-064 | Validación del formulario, error 400, avance parcial, restauración, edición, manejo de respuestas ambiguas y protección ante cambio de sesión. |
| QA-M1-070 | Regresiones locales y lockfiles. La ejecución GitHub Actions de la rama se acreditará mediante el PR creado por Dirección. |

El uso de la foto candidata mediante Google real y la validación del catálogo real corresponden a la operación controlada posterior. Las pruebas de importación sustituyen el origen HTTP mediante fixtures exclusivamente en la composición de pruebas.

## Capturas Android

El punto de entrada `test/fixtures/profile_preview.dart` compone las pantallas productivas con datos, almacenamiento y API sintéticos. Se usa únicamente para revisar la UI. El APK normal se construye con el punto de entrada estándar y mantiene OAuth deshabilitado por defecto.

```powershell
flutter build apk --debug --no-pub --target-platform=android-x64 --target=test/fixtures/profile_preview.dart
```

La revisión se realiza en un emulador aislado. Ajustar `wm density 160` y `wm size` a cada dimensión lógica, instalar el APK de la composición de prueba, reiniciar el proceso y recorrer A02, A03, D01 y D02. Los comandos `screencap` y `pull` registran PNG nativos. Al finalizar se restauran tamaño y densidad. El fixture de revisión carece de conexión a Google y PostgreSQL; la evidencia HTTP y de persistencia proviene de las pruebas reales anteriores.

Durante la primera revisión de A02 se detectó que el color primario general `#8B5CF6` ofrecía 4,18:1 sobre `#151823` para texto de botones secundarios. Las pantallas de perfil heredan ahora el acento V2 `#A78BFA` con contraste de 6,50:1 sobre la tarjeta. Formato, análisis y las 53 pruebas Flutter se repitieron tras el ajuste.

Se recorrieron las cuatro pantallas de la implementación final en Android 9 (API 28), con un emulador aislado `GoPlan_QA28` y servidor ADB en el puerto 5041. El recorrido seleccionó una fecha ficticia, continuó al catálogo universitario, guardó el perfil sintético y abrió su edición. Las dos verificaciones permanecieron en **Sin verificar**. Los formularios se desplazaron verticalmente hasta sus acciones en las tres dimensiones lógicas. Se comprobó la legibilidad del acento V2 y la adaptación de textos y botones, incluida la distribución en dos líneas a 320 dp. Los PNG corresponden a capturas nativas de 1080 × 1920 px, con el área lógica ajustada a 160 dpi y el marco del emulador conservado.

| Pantalla | 320 × 640 dp | 390 × 844 dp | 480 × 900 dp |
| --- | --- | --- | --- |
| A02 Datos personales | [Inicio](a02-320x640.png) · [Datos y acción](a02-320x640-datos.png) | [Inicio](a02-390x844.png) · [Datos y acción](a02-390x844-datos.png) | [Inicio](a02-480x900.png) · [Datos y acción](a02-480x900-datos.png) |
| A03 Universidad y carrera | [Inicio](a03-320x640.png) · [Acción](a03-320x640-accion.png) | [Pantalla](a03-390x844.png) | [Pantalla](a03-480x900.png) |
| D01 Mi perfil | [Pantalla](d01-320x640.png) | [Pantalla](d01-390x844.png) | [Pantalla](d01-480x900.png) |
| D02 Editar perfil | [Inicio](d02-320x640.png) · [Datos y acción](d02-320x640-datos.png) | [Inicio](d02-390x844.png) · [Datos y acción](d02-390x844-datos.png) | [Inicio](d02-480x900.png) · [Datos y acción](d02-480x900-datos.png) |

El APK normal se instaló y abrió independientemente y se comprobó la bienvenida [con OAuth deshabilitado](apk-normal-acceso-390x844.png). Ese acceso conserva la identidad y el diseño de GP-ID-003.

```powershell
adb -P 5041 -s 127.0.0.1:5563 install -r build/app/outputs/flutter-apk/app-debug.apk
adb -P 5041 -s 127.0.0.1:5563 shell wm density 160
adb -P 5041 -s 127.0.0.1:5563 shell wm size 320x640
adb -P 5041 -s 127.0.0.1:5563 shell am force-stop pe.goplan.app
adb -P 5041 -s 127.0.0.1:5563 shell am start -W -n pe.goplan.app/.DebugMainActivity
adb -P 5041 -s 127.0.0.1:5563 shell screencap -p /data/local/tmp/gp004-shot.png
adb -P 5041 -s 127.0.0.1:5563 pull /data/local/tmp/gp004-shot.png docs/evidence/gp-id-004/a02-320x640.png
```

El mismo procedimiento se aplicó a `390x844` y `480x900`, recorriendo el registro y perfil con selección y guardado sintéticos. Todos los comandos apuntan al emulador QA y los datos de las capturas son ficticios.

### Selector nativo de fotografía

Se generó con Sharp un JPEG sintético de 128 × 128 px y 365 bytes, se copió a `Download/gp004-foto-sintetica.jpg` del emulador y se seleccionó mediante el `DocumentsUI` de Android al tocar **Elegir fotografía** en D02. El flujo real del plugin mostró [Nueva imagen seleccionada](foto-propia-seleccionada-480x900.png) y, al guardar con la API de la composición de prueba, [Fotografía guardada](foto-propia-guardada-480x900.png). Se confirmó con `adb shell ls` que la imagen fuente seguía disponible y con `adb shell run-as pe.goplan.app find cache -name gp004-foto-sintetica.jpg` que había cero copias con ese nombre en la caché privada. La persistencia de la foto y la eliminación de metadatos se comprobaron por separado con el backend y PostgreSQL reales.

Se restauraron `wm size` y `wm density` (1080 × 1920 px y 420 dpi físicos), se cerró el emulador y su servidor ADB aislado, y se restituyó el APK debug normal validado a `build/app/outputs/flutter-apk/app-debug.apk`. Las 22 capturas nativas incluyen la bienvenida, los recorridos V2 y la selección de imagen sintética.

La validación física con Google real, el prellenado aprobado y la regresión final del APK V2 se documentan en [QA física controlada](physical/README.md), con resultados agregados de PostgreSQL, confirmaciones del operador y cuatro capturas redactadas.
