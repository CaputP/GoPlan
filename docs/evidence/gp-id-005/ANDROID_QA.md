# GP-ID-005 · Validación física de la cancelación

**Recorrido sintético completado en Android 13 el 22/12/2026.** [Resultados y capturas del teléfono](README.md#recorrido-físico-con-datos-sintéticos). El recorrido usa el [escenario sintético](../../../test/fixtures/verification_preview.dart) con una solicitud pendiente y un reloj que avanza mientras se mantiene el proceso. El perfil, la sesión y las respuestas viven en memoria. No inicia sesión en Google, no consulta un buzón ni conecta a NestJS. Las pruebas HTTP y PostgreSQL se ejecutan por separado según la [evidencia](README.md).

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

1. Desde **Mi perfil → Verificaciones**, anotar el tiempo de vigencia del código y, durante el primer minuto, la espera para reenviar. Pulsar Inicio, abrir la calculadora unos segundos y regresar tocando la tarjeta de GoPlan en Recientes. Los contadores deben descontar el tiempo transcurrido. Si ya se puede reenviar, comprobar la vigencia del código. No abrir correo real. Deslizar la tarjeta para retirarla puede terminar el proceso. Al iniciar de nuevo el escenario `pending`, el adaptador en memoria crea una solicitud ficticia nueva.
2. Pulsar **Cancelar solicitud de correo** y elegir **Volver**. La solicitud y su código deben seguir disponibles.
3. Al terminar los 60 s, desplazarse hasta **Correo institucional**, debajo de **Confirmar código**. Sustituir el contenido por `corregido@students.universidad-a.example` e intentar **Solicitar un nuevo código** sin cancelar. Ocultar el teclado y volver a la parte superior. Comprobar que aparece «Ya hay una solicitud en curso.» y que el plazo del desafío original no vuelve a diez minutos.
4. Reenviar a la dirección original `alex@students.universidad-a.example`. Dentro del nuevo minuto, escribir solo unos dígitos ficticios sin confirmar el código y pulsar **Cancelar solicitud de correo → Confirmar cancelación**. El campo del código desaparece, el correo queda vacío y se ofrece revisión manual. El botón de emisión espera los segundos restantes.
5. Tras la espera, solicitar un código para `corregido@students.universidad-a.example`. Comprobar que se abre una solicitud nueva y que el formulario no conserva el código anterior.
6. Cancelar esa segunda solicitud y elegir **Solicitar revisión manual → Confirmar solicitud**. Comprobar que queda pendiente, sin botón de cancelación de correo ni solicitud de adjuntos. Edad y funciones sociales siguen restringidas.
7. Para comprobar el vencimiento sin reiniciar, ejecutar este paso entre el 5 y el 6, usando la solicitud recién creada para el correo corregido. Si ya se eligió la revisión manual, iniciar otro recorrido de la variante sintética `pending`. Dejar GoPlan en segundo plano más de diez minutos sin terminar su proceso. Al volver, comprobar que el código vencido ya no se puede confirmar y la solicitud se puede cancelar. Si Android mata el proceso, el escenario vuelve a iniciarse. Registrar ese intento como inconcluso.

Si se retoma una prueba en curso y el paso 4 también rechaza el correo original, no asumir que la solicitud activa sigue siendo la inicial. Cancelarla mediante el diálogo, comprobar que el campo está vacío, esperar el plazo restante y crear una solicitud para `alex@students.universidad-a.example`. Esperar los 60 s y repetir el reenvío a esa misma dirección.

Registrar solo versión de Android, ancho lógico, resultado por paso y, si se necesitan, capturas de GoPlan sin notificaciones, correo real ni códigos visibles. Las simulaciones de pérdida de respuesta, cambio de titular, concurrencia y persistencia están en las suites automatizadas. Este recorrido no acredita entrega de correo, persistencia real después de matar el proceso ni integración física con la API.

## Finalización

Cerrar la variante de prueba. Sustituirla o retirarla requiere autorización del operador. Para volver a generar el APK normal solo en la PC, ejecutar `flutter build apk --debug --no-pub` desde la raíz, sin instalarlo automáticamente.
