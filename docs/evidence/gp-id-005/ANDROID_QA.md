# GP-ID-005 · Validación física de la cancelación

**Instalación verificada. Recorrido pendiente.** El recorrido usa el [escenario sintético](../../../test/fixtures/verification_preview.dart) con una solicitud pendiente y un reloj que avanza mientras la aplicación está abierta. El perfil, la sesión y las respuestas viven en memoria. No inicia sesión en Google, no consulta un buzón ni conecta a NestJS. Las pruebas HTTP y PostgreSQL se ejecutan por separado según la [evidencia](README.md).

## Preparación de un dispositivo limpio

En el teléfono que ya recibió la [actualización autorizada](README.md#instalación-física-de-la-variante-sintética), pasar directamente al [recorrido](#recorrido). No repetir la instalación.

Usar un único teléfono Android de pruebas con depuración USB autorizada. La variante debug comparte el identificador `pe.goplan.app`. Si existe GoPlan, incluso en otro perfil, hay datos retenidos o la consulta resulta inconclusa, detener la instalación y usar otro teléfono limpio. Un emulador aislado permite seguir probando la interfaz sin acreditar la validación física. No desinstalar, borrar datos ni reemplazar la aplicación sin autorización. Los comandos se ejecutan en PowerShell desde la raíz con Flutter y ADB en el PATH. No publicar el APK ni registrar el identificador del dispositivo.

Si aparece `unauthorized`, desbloquear el teléfono y aceptar la depuración USB únicamente para la PC de confianza. Si falta el aviso, reconectar el cable con el dispositivo desbloqueado. No continuar hasta poder verificar la instalación. La opción [`-R` del gestor de paquetes Android](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/pm/PackageManagerShellCommand.java#4763) impide reemplazar un paquete existente. Si el teléfono no la admite, detenerse.

```powershell
if ((adb -d get-state 2>$null) -ne 'device') { throw 'Conecta y autoriza un único Android por USB' }
$device = adb -d get-serialno
if ($LASTEXITCODE -or !$device -or $device -eq 'unknown') { throw 'Dispositivo no identificado' }
$current = adb -s $device shell am get-current-user
if ($LASTEXITCODE -or $current -notmatch '^\d+$') { throw 'Perfil no identificado' }
$users = adb -s $device shell pm list users
if ($LASTEXITCODE) { throw 'No se pudieron comprobar los perfiles' }
$ids = @([regex]::Matches(($users -join ' '), 'UserInfo\{(\d+):') | ForEach-Object { $_.Groups[1].Value })
if ($ids -notcontains $current) { throw 'Lista de perfiles incompleta' }
foreach ($id in $ids) {
  $packages = adb -s $device shell pm list packages -u --user $id pe.goplan.app
  if ($LASTEXITCODE -or $packages) { throw 'GoPlan presente o comprobación inconclusa. No instalar' }
}
flutter pub get --enforce-lockfile
if ($LASTEXITCODE) { throw 'Falló la resolución de dependencias' }
flutter build apk --debug --no-pub --target=test/fixtures/verification_preview.dart --dart-define=GP_VERIFICATION_PREVIEW=pending
if ($LASTEXITCODE) { throw 'Falló la compilación de la variante sintética' }
adb -s $device install -R --user $current build/app/outputs/flutter-apk/app-debug.apk
if ($LASTEXITCODE) { throw 'Falló la instalación' }
adb -s $device shell am start -W -n pe.goplan.app/.DebugMainActivity
```

## Recorrido

1. Desde **Mi perfil → Verificaciones**, comprobar la solicitud OTP y el tiempo restante. Durante el primer minuto pulsar Inicio, abrir la calculadora unos segundos y regresar desde Recientes. El plazo debe descontar el tiempo transcurrido. No abrir correo real.
2. Pulsar **Cancelar solicitud de correo** y elegir **Volver**. La solicitud y su código deben seguir disponibles.
3. Al terminar los 60 s, escribir `corregido@students.universidad-a.example` e intentar **Solicitar un nuevo código** sin cancelar. Comprobar que aparece «Ya hay una solicitud en curso.» y que el plazo del desafío original no vuelve a diez minutos. El aviso puede quedar más arriba en la pantalla.
4. Reenviar a la dirección original `alex@students.universidad-a.example`. Dentro del nuevo minuto, escribir solo unos dígitos ficticios sin confirmar el código y pulsar **Cancelar solicitud de correo → Confirmar cancelación**. El campo del código desaparece, el correo queda vacío y se ofrece revisión manual. El botón de emisión espera los segundos restantes.
5. Tras la espera, solicitar un código para `corregido@students.universidad-a.example`. Comprobar que se abre una solicitud nueva y que el formulario no conserva el código anterior.
6. Cancelar esa segunda solicitud y elegir **Solicitar revisión manual → Confirmar solicitud**. Comprobar que queda pendiente, sin botón de cancelación de correo ni solicitud de adjuntos. Edad y funciones sociales siguen restringidas.
7. Para comprobar vencimiento, reiniciar solo la variante sintética con una solicitud nueva. Dejarla en segundo plano más de diez minutos sin terminar su proceso y comprobar que el código vencido ya no se puede confirmar y la solicitud se puede cancelar. Si Android mata el proceso, el escenario vuelve a iniciarse. Registrar ese intento como inconcluso.

Registrar solo versión de Android, ancho lógico, resultado por paso y, si se necesitan, capturas de GoPlan sin notificaciones, correo real ni códigos visibles. Las simulaciones de pérdida de respuesta, cambio de titular, concurrencia y persistencia están en las suites automatizadas. Este recorrido no acredita entrega de correo, persistencia real después de matar el proceso ni integración física con la API.

## Finalización

Cerrar la variante de prueba. Sustituirla o retirarla requiere autorización del operador. Para volver a generar el APK normal solo en la PC, ejecutar `flutter build apk --debug --no-pub` desde la raíz, sin instalarlo automáticamente.
