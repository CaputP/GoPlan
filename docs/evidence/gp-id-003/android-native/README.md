# GP-ID-003 · Identidad nativa en Android

Los recursos derivan del [isotipo oficial de bienvenida](../../../../assets/brand/goplan-welcome-isotype.svg). La geometría conserva las seis trayectorias originales y la versión a color conserva las tres paradas del degradado. El fondo común es `#0B0D14`. Android sigue registrando la app como **GoPlan**, con paquete `pe.goplan.app`.

| Recurso | Uso |
| --- | --- |
| `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher*.png` | Iconos heredados estándar y redondo en RGBA, de 48, 72, 96, 144 y 192 px. El isotipo mide 34 dp de alto y se centra en una base de 44 dp. |
| `mipmap-anydpi-v26/ic_launcher*.xml` | Iconos adaptativos con fondo oscuro y capa vectorial de 108 dp. Ambos ejes usan la misma escala. El punto más lejano del isotipo queda a 29,85 dp del centro, dentro del radio seguro de 33 dp. |
| `mipmap-anydpi-v33/ic_launcher*.xml` | Añade la máscara monocromática para que Android aplique el color del tema cuando el lanzador lo admite. |
| `drawable/goplan_splash_icon.xml` y `drawable/goplan_splash_background.xml` | El icono se centra sobre el fondo oscuro mediante el fondo de ventana en Android 11 y anteriores. En Android 12 o posterior, `values-v31/styles.xml` usa el splash del sistema y un icono de 288 dp con la marca dentro del círculo seguro de 192 dp. Flutter pasa al fondo sólido mediante su `NormalTheme` existente. |
| `drawable/ic_stat_goplan.xml` | Silueta blanca de 24 dp con fondo transparente, reservada para el icono pequeño de notificaciones. Su uso queda pendiente de la historia de notificaciones. |

Referencias oficiales de [iconos adaptativos](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive), [splash de Android](https://developer.android.com/develop/ui/views/launch/splash-screen/), [integración Flutter](https://docs.flutter.dev/platform-integration/android/splash-screen) e [icono pequeño de notificación](https://developer.android.com/reference/android/app/Notification.Builder#setSmallIcon(int)).

## Compilación y regresión

```powershell
flutter analyze --no-pub
flutter test --no-pub -r expanded
flutter build apk --debug --target-platform=android-x64 --no-pub
aapt dump badging build/app/outputs/flutter-apk/app-debug.apk
aapt2 dump resources build/app/outputs/flutter-apk/app-debug.apk
apksigner verify --print-certs build/app/outputs/flutter-apk/app-debug.apk
```

- Flutter 3.47.2 y Dart 3.13.2. Análisis sin hallazgos (46,6 s) y **48/48** pruebas aprobadas (27 s), incluidas las regresiones de acceso y sesión.
- APK debug generado en 50,1 s, 164 631 472 bytes, SHA-256 `a94e94e662a718fd54bc491779d7c27b42f73949a963ba9d85a05e6e2247272a`. La primera compilación incremental falló al enlazar el nombre heredado `launch_background`. Se dio al recurso su propio nombre y la compilación siguiente pasó.
- El APK registra `GoPlan`, `pe.goplan.app`, minSdk 24 y target SDK 36. AAPT2 confirmó las cinco densidades, las variantes adaptativas v26 y v33, `ic_stat_goplan` y ambas variantes del tema de arranque. La firma debug coincide con la huella registrada para QA-M1-071.

## Validación visual en Android 15 (API 35)

Se instaló el APK de depuración en un Pixel 4 emulado con Android 15 y ADB aislado. El SHA-256 de la copia en el emulador coincidió con el APK compilado. El emulador usó 540 × 1140 px lógicos a 220 dpi para las capturas.

Se inició GoPlan en frío con `am force-stop pe.goplan.app` y `am start -W -n pe.goplan.app/.DebugMainActivity`. La secuencia de 30 fotogramas capturada con `screencap -p` incluyó 2 del lanzador, 26 del splash, 1 de transición y 1 de la pantalla Flutter. El splash mostró el isotipo completo de 138 × 161 px centrado sobre `#0B0D14`. En la secuencia, el fondo de GoPlan permaneció oscuro hasta la pantalla Flutter y el logo de Flutter estuvo ausente. `am start -W` alcanzó su tiempo de espera durante el arranque lento del emulador. La actividad se reanudó y se comprobó la pantalla principal. [Splash real](api35-splash.png)

- Instalación confirmada con `cat /sdcard/Download/GoPlan.apk | pm install -r -S 164631472` dentro del emulador. La pantalla del sistema mostró **GoPlan** con el distintivo oficial ya instalado. La validación del instalador gráfico alcanzó la preparación del APK y el permiso de origen. El diálogo final quedó sin captura. [Información de la aplicación](api35-app-info.png)
- El icono con máscara circular mantuvo el contorno, las proporciones y los detalles de la marca en el cajón de aplicaciones y el encabezado de Recientes. La capa monocromática se comprobó en el paquete. La comprobación visual utilizó el lanzador a color. [Lanzador](api35-lanzador.png) · [Aplicaciones recientes](api35-recientes.png)

## Compatibilidad con el arranque heredado en Android 9 (API 28)

El mismo APK se instaló en un emulador separado con `adb install --no-streaming -r`. Para capturar la ventana de arranque se estabilizó el tamaño lógico en 540 × 960 a 210 dpi y se inició una tarea nueva con la actividad detenida.

```powershell
adb shell am force-stop pe.goplan.app
adb shell am start -W -f 0x10008000 -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n pe.goplan.app/.DebugMainActivity
```

Las 12 capturas `screencap -p` incluyeron 1 del lanzador y 11 del splash nativo con la marca completa y fondo `#0B0D14`. En las muestras no se observó un fotograma blanco ni el logo de Flutter. `am start -W` alcanzó el límite de espera del emulador y `uiautomator` confirmó después la pantalla principal de GoPlan. [Splash heredado](arranque-android-9.png)
