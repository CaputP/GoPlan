# GP-ID-005 · Validación física de la cancelación

**Pendiente de ejecución por el operador.** El recorrido usa el [escenario sintético](../../../test/fixtures/verification_preview.dart) con una solicitud pendiente y un reloj que avanza mientras la aplicación está abierta. El perfil, la sesión y las respuestas viven en memoria. No inicia sesión en Google, no consulta un buzón ni conecta a NestJS. Las pruebas HTTP y PostgreSQL se ejecutan por separado según la [evidencia](README.md).

## Preparación

Usar un teléfono Android de pruebas con depuración USB autorizada. La variante debug comparte el identificador `pe.goplan.app`. Si ya existe una instalación con datos de uso personal, elegir un dispositivo de pruebas sin esa instalación. Los comandos se ejecutan en PowerShell desde la raíz con Flutter y ADB en el PATH. No publicar el APK ni registrar el identificador del dispositivo.

```powershell
adb devices
$device = Read-Host 'Selecciona el Android de pruebas por su identificador ADB'
if ((adb -s $device get-state) -ne 'device') { throw 'Comprueba la conexión USB' }
if (adb -s $device shell pm path pe.goplan.app) { throw 'Usa un Android de pruebas sin GoPlan' }
flutter pub get --enforce-lockfile
if ($LASTEXITCODE) { throw 'Falló la resolución de dependencias' }
flutter build apk --debug --no-pub --target=test/fixtures/verification_preview.dart --dart-define=GP_VERIFICATION_PREVIEW=pending
if ($LASTEXITCODE) { throw 'Falló la compilación de la variante sintética' }
adb -s $device install build/app/outputs/flutter-apk/app-debug.apk
if ($LASTEXITCODE) { throw 'Falló la instalación' }
adb -s $device shell am start -W -n pe.goplan.app/.DebugMainActivity
```

## Recorrido

1. Desde **Mi perfil → Verificaciones**, comprobar la solicitud OTP y el tiempo restante. En el primer minuto, pulsar Inicio, abrir una aplicación inocua como la calculadora durante unos segundos y regresar desde Recientes. El plazo debe descontar el tiempo transcurrido. No abrir correo real.
2. Pulsar **Cancelar solicitud de correo** y elegir **Volver**. La solicitud y su código deben seguir disponibles. Escribir datos ficticios en ambos campos, volver a cancelar y pulsar **Confirmar cancelación**. Comprobar que desaparece el campo del código, el correo queda vacío y las dos vías vuelven a estar visibles.
3. Antes de los 60 s desde la emisión, comprobar que sigue bloqueado el envío y que la revisión manual está disponible. Al vencer la espera, introducir `corregido@students.universidad-a.example` y solicitar un código. Confirmar que el nuevo formulario no conserva el código anterior. No hace falta introducir un OTP válido.
4. Cancelar esa segunda solicitud y elegir **Solicitar revisión manual → Confirmar solicitud**. Comprobar que queda pendiente, sin botón de cancelación de correo ni solicitud de adjuntos. Edad y funciones sociales siguen restringidas.
5. Para repetir la prueba desde cero, detener y volver a abrir solo la variante sintética. Dejarla en segundo plano más de diez minutos sin terminar su proceso y comprobar que el código vencido ya no se puede confirmar y la solicitud se puede cancelar. Si Android mata el proceso, el escenario vuelve a iniciarse. Registrar ese intento como inconcluso.

Registrar solo versión de Android, ancho lógico, resultado por paso y, si se necesitan, capturas de GoPlan sin notificaciones, correo real ni códigos visibles. Las simulaciones de pérdida de respuesta, cambio de titular, concurrencia y persistencia están en las suites automatizadas. Este recorrido no acredita entrega de correo, persistencia real después de matar el proceso ni integración física con la API.

## Finalización

En el teléfono de pruebas sustituir la variante sintética por la compilación normal sin valores privados. No desinstalar otras aplicaciones ni borrar datos.

```powershell
adb -s $device shell am force-stop pe.goplan.app
flutter build apk --debug --no-pub
if ($LASTEXITCODE) { throw 'Falló la compilación normal' }
adb -s $device install -r build/app/outputs/flutter-apk/app-debug.apk
if ($LASTEXITCODE) { throw 'No se sustituyó la variante sintética' }
```
