# GP-ID-004 · Validación física controlada

Código probado: `9b3a5b1b957115fe6234b41e01864465ebc35bf9` (`feature/GP-ID-004-profile`). La sesión de QA del 18/12/2026 (Lima) continúa el [procedimiento QA-M1-071](../../../design/m1/ANDROID_OAUTH.md#regresión-física-de-gp-id-004) con la cuenta expresamente autorizada y PostgreSQL aislado. Está aprobado ADR-0013 para el MVP.

## Entorno y preparación

| Elemento | Evidencia |
| --- | --- |
| Android físico | Android 13 (API 33), ARM64, Google Play Services 26.48.32 |
| Código | NestJS/TypeScript y Flutter en el SHA indicado |
| APK | Debug de la entrada normal Flutter, ARM64, OAuth exclusivamente desarrollo controlado |
| SHA-256 APK QA | `ae8bd717e778ba08ff8e5b80e1cc0742ee9639f90f8948b0aa06727cf3a6e06d` |
| SHA-1 certificado debug | `DD:B5:C9:36:E3:1E:48:AB:37:DE:23:9D:95:A9:EF:E3:4C:A9:A2:53`, coincide con la huella autorizada |
| PostgreSQL / PostGIS | Proyecto aislado, migraciones completas, tres universidades sintéticas habilitadas, aplicación con rol `goplan_app`, acceso loopback |
| NestJS | `/health` y `/ready` HTTP 200. ADB reverse exclusivamente `tcp:3000` al loopback de QA |

La recuperación local del `sub` se realizó con Google Identity Services, comprobación del correo aprobado, firma, audiencia y nonce. Se registró únicamente el resultado de verificación. Los Client ID y el subject se configuraron localmente en memoria. Al interrumpirse el primer intento por ausencia de USB, se esperó una conexión autorizada. La preparación posterior completó migraciones, compilación del APK, firma, instalación y endpoints de salud.

## Regresiones previas

`npm ci` instaló 248 paquetes desde el lockfile, con aviso de deprecación transitiva de `node-domexception`. La compilación TypeScript, lint, typecheck y formato exitosos se verificaron junto con 119/119 pruebas backend y 64/64 pruebas de migraciones, identidad y OAuth sobre PostgreSQL/PostGIS aislado. Se reiteró la resolución Flutter mediante `flutter pub get --enforce-lockfile --offline`; el formato Dart (24 archivos), análisis sin hallazgos y 54/54 pruebas pasaron. Las nuevas pruebas cubren nombres firmados opcionales, inválidos y parciales, concurrencia, rollback, preservación de ediciones y restauración del prellenado.

## Evidencia recuperada del primer recorrido

| Caso | Resultado comprobado |
| --- | --- |
| Icono, splash y bienvenida | El operador confirma isotipo y fondo oscuro. [Captura redactada de bienvenida](bienvenida.png) con el botón Google habilitado en QA. |
| Acceso inicial y prellenado | El operador confirma que ambos nombres aparecieron automáticamente; PostgreSQL conserva una identidad y ambos campos presentes. |
| Guardado parcial y recuperación | El operador confirma haber guardado el avance personal y recuperarlo al reabrir, antes de completar la universidad. No se obtuvo una instantánea intermedia de la base. La variante automatizada de restauración de avance pasó. |
| Fotografía Google y registro | PostgreSQL confirmó un perfil con foto de origen `google`, una sola fila de fotografía, universidad sintética habilitada, carrera y nacimiento presentes. |
| Sesión inicial | La base conservó una cuenta, una identidad y una sesión revocada. |

El controlador del primer recorrido se interrumpió antes de registrar todos los checkpoints y se recuperó la evidencia agregada del volumen de QA existente. El backend estaba detenido y el teléfono desconectado al retomar. El operador confirmó explícitamente los pasos visuales indicados. Se reactivó la misma base aislada y la lista de una sola identidad previamente autorizada. El Client ID Web se recuperó en memoria del APK cuya suma SHA-256 se verificó, y el subject de la única identidad ya aceptada en PostgreSQL. El operador introdujo localmente el Client ID Android Dev. `/health` y `/ready` volvieron a responder HTTP 200; se reservó nuevamente el reenvío USB.

## Recorrido final en Android físico

| Caso | Resultado comprobado |
| --- | --- |
| Cancelación de Credential Manager | El operador canceló y volvió al acceso. El servidor comprobó un desafío vigente adicional y ningún incremento de sesiones ni cuentas. |
| Recuperación del perfil registrado | El nuevo acceso real preservó la única identidad, universidad, carrera y fotografía Google. Se emitió una segunda sesión y la anterior permaneció revocada. |
| Fotografía propia | Se seleccionó el JPEG de prueba de 128 × 128 px desde Descargas. PostgreSQL confirmó una sola fotografía, origen `custom`, con el SHA-256 de los bytes normalizados del JPEG sintético; sustituyó la de Google. |
| Edición | El titular cambió nombres, apellidos, fecha y carrera a valores ficticios; PostgreSQL confirmó los valores de prueba y la misma universidad y foto. [Perfil editado](perfil-editado.png). |
| Restauración | Se ejecutó `adb shell am force-stop pe.goplan.app` y se reabrió la actividad debug. El operador confirmó el perfil sin seleccionar Google. Se acreditó la misma sesión, actividad posterior en servidor y persistencia de la edición y la foto. La captura de esta etapa resultó negra y se omitió de las evidencias publicadas. |
| Logout y reingreso | El servidor confirmó la revocación de la segunda sesión. El siguiente intercambio Google mantuvo una cuenta y una identidad, emitió una tercera sesión y conservó los nombres editados, fecha, foto propia, carrera y universidad. [Perfil tras el nuevo acceso](perfil-completo.png). |
| Permisos | Universidad y mayoría de edad aparecen **Sin verificar** tras completar, editar, restaurar y reingresar. Las regresiones del backend acreditan la denegación social por defecto. |
| Cierre final | El operador volvió a la bienvenida. Una cuenta, una identidad, tres sesiones emitidas y tres revocadas. [Acceso después del cierre](acceso-final.png). |

La validación de GP-ID-003 del APK V2 actualizado queda confirmada. GP-ID-004 continúa en `Review` hasta revisión e integración. La prueba física de guardado parcial y recuperación cuenta con confirmación del operador, y las regresiones automatizadas cubren el estado persistido y restaurado de ese flujo. Los casos QA-M1-027/029 correspondientes a verificaciones reales se mantienen en las historias autorizadas posteriores.

## Finalización del entorno

El 18/12/2026 a las 19:25 (hora de Lima), se detuvo el proceso NestJS, se ejecutó `adb reverse --remove tcp:3000` para la sesión de QA, se reinstaló el APK debug normal con OAuth deshabilitado y se detuvo únicamente el contenedor de PostgreSQL dedicado. Se verificó que el reenvío de QA ya no estaba presente, `/ready` dejó de responder, el contenedor estaba `exited`, el APK local coincidía por hash con la compilación normal y GoPlan seguía instalado. Se conserva el volumen `goplan-qa004-50e5dce2a616_postgres_data` según el procedimiento de retención pendiente. La configuración privada de OAuth se descartó de la sesión de PowerShell.

Las capturas se toman en memoria y las barras de sistema se redactan antes de escribir los PNG. Se publican únicamente estados sin datos personales visibles y pantallas de perfil con información e imagen de prueba. No se registran tokens, Client ID, subject, correo, contraseña ni atributos originales de la cuenta.
