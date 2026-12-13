# GP-ID-003 — Android y configuración OAuth

## Identificador Android

GoPlan usa `pe.goplan.app` como `applicationId` y `namespace` de Android. El APK debug incluye la actividad `pe.goplan.app.DebugMainActivity` con el canal de Credential Manager. Las demás variantes usan `pe.goplan.app.MainActivity`. Usa el `applicationId` al registrar el cliente OAuth Android. [Configuración del ID de aplicación](https://developer.android.com/build/configure-app-module#set-application-id)

La ficha pública exacta de `pe.goplan.app` devolvió HTTP 404, también para Perú. La consulta sin credenciales a la API de estado de registro devolvió HTTP 403. La ausencia de una ficha pública no confirma disponibilidad global, pues pueden existir registros sin ficha pública. La consulta autenticada de estado requiere un proyecto habilitado y una API key autorizada. [Ficha consultada en Google Play](https://play.google.com/store/apps/details?id=pe.goplan.app&hl=es&gl=PE) · [Android Developer ID Status API](https://developer.android.com/developer-verification/guides/check-registration-status)

## Certificado debug

Ejecuta el reporte desde `android/` en PowerShell, con el SDK y el almacén debug disponibles.

```powershell
.\gradlew.bat :app:signingReport --offline --console=plain
```

El reporte de la variante `debug` del entorno de desarrollo mostró estas huellas públicas:

| Algoritmo | Huella del certificado |
| --- | --- |
| SHA-1 | `DD:B5:C9:36:E3:1E:48:AB:37:DE:23:9D:95:A9:EF:E3:4C:A9:A2:53` |
| SHA-256 | `7A:1A:51:CC:A9:22:E1:5D:81:07:CD:C5:12:F8:6F:96:B6:5A:83:E3:66:44:45:6C:53:A9:F6:2E:D8:C3:52:60` |

Cada entorno de desarrollo puede firmar con un certificado distinto. Comprueba el certificado del APK que se instalará y mantén el almacén, las contraseñas y las claves privadas fuera del repositorio. [Firma de Android](https://developer.android.com/studio/publish/app-signing)

## Google Auth Platform para el entorno de desarrollo

Dirección creó los clientes Android y Web en Google Cloud. GP-DEC-025 reserva el proyecto de desarrollo para una audiencia externa y permisos básicos de identidad (`openid`, `email` y `profile`). El futuro acceso real se limita al entorno controlado. Google contempla excepciones a la lista de usuarios de prueba para estos permisos, por lo que el entorno necesitará controles propios de acceso. [Registro de decisiones](../../DECISIONS.md#ratificación-para-gp-id-003) · [Usuarios de prueba y sus límites](https://support.google.com/cloud/answer/15549945)

| Cliente | Uso |
| --- | --- |
| **Android Dev** | Paquete `pe.goplan.app` y SHA-1 del certificado que firma el APK instalado. Su ID de cliente puede aparecer como presentador autorizado en `azp`. |
| **Web Dev** | ID de cliente Web del mismo proyecto. Flutter lo usará como `serverClientId` y NestJS como audiencia `aud` del ID token. |

Si `azp` está presente, el verificador admite el cliente Web configurado o el cliente Android autorizado. El cliente Web sigue siendo la audiencia requerida. Los Client ID son identificadores públicos. Conserva cualquier secreto OAuth fuera de Git y del APK. [Configuración de clientes Android y Web](https://codelabs.developers.google.com/sign-in-with-google-android) · [Claims de identidad de Google](https://developers.google.com/identity/openid-connect/openid-connect#an-id-tokens-payload)

### Configurar los Client ID localmente

Trabaja desde la raíz del repositorio. Crea el archivo local solo si todavía falta.

```powershell
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

Edita `backend/.env` y sustituye los marcadores por ambos IDs del proyecto de desarrollo. Mantén `GOOGLE_OAUTH_ENABLED=false` hasta ejecutar QA-M1-071. Dirección debe facilitar por canal privado el `sub` de la cuenta Google autorizada. Para varias cuentas, escribe los `sub` exactos separados por comas. Mantén `CI` y `GITHUB_ACTIONS` ausentes del entorno local de esta prueba.

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=3000
GOOGLE_OAUTH_ENABLED=false
GOOGLE_OAUTH_WEB_CLIENT_ID=<ID-del-cliente-Web-Dev>
GOOGLE_OAUTH_ANDROID_CLIENT_ID=<ID-del-cliente-Android-Dev>
GOOGLE_OAUTH_ALLOWED_SUBJECTS=<sub-autorizado-por-Dirección>
```

`npm --prefix backend start` carga ese archivo. La API necesita las variables `DB_*` de la base aislada con todas las migraciones aprobadas para este incremento. Para Flutter, usa el mismo Client ID Web. El APK debe ser debug, el destino debe ser Android y la URL del backend debe apuntar al loopback. Producción, CI y las demás plataformas conservan Google deshabilitado.

```powershell
npm --prefix backend ci
npm --prefix backend run build
flutter pub get --enforce-lockfile
```

La configuración por defecto devuelve `503 GOOGLE_AUTH_DISABLED` en los dos POST de Google. Configurar solo los Client ID conserva ese comportamiento. El intercambio sintético usa verificadores inyectados exclusivamente en pruebas.

## Dependencias evaluadas

| Paquete | Versión estable evaluada | Compatibilidad comprobada |
| --- | --- | --- |
| `androidx.credentials:credentials` y `credentials-play-services-auth` | 1.6.0, Apache-2.0 | Requieren minSdk 23, compileSdk ≥35 y AGP ≥8.6. El proyecto usa minSdk 24, compileSdk 36, AGP 9.1 y Java 17. Dependencias exclusivas de debug. |
| `com.google.android.libraries.identity.googleid:googleid` | 1.2.1, Google SDK License | minSdk 24 y Credential Manager 1.6.0. Dependencia exclusiva de debug. |
| `crypto` | 3.0.8, BSD-3-Clause | Dart ≥3.4. Ya figuraba en el lockfile como dependencia transitiva. Se declara directamente para calcular SHA-256 en Flutter. |
| `flutter_secure_storage` | 11.2.0, BSD-3-Clause | Flutter ≥ 3.19, Dart ≥ 3.8 y minSdk 24 según el artefacto Android publicado. GoPlan usa minSdk 24, compileSdk 36 y targetSdk 36. Versión fijada en `pubspec.lock`. |
| `google-auth-library` | 11.4.0, Apache-2.0 | Node.js ≥ 22, compatible con Node.js 24. Versión fijada en `backend/package-lock.json` para verificar la firma y los claims. |

El puente estable `credentials-play-services-auth:1.6.0` declara transitivamente `play-services-identity-credentials:16.0.0-alpha08`. GoPlan adopta la versión que resuelve ese POM sin imponer otra versión de la dependencia interna. [POM oficial del puente](https://dl.google.com/android/maven2/androidx/credentials/credentials-play-services-auth/1.6.0/credentials-play-services-auth-1.6.0.pom)

Flutter guarda la sesión opaca en almacenamiento seguro. En Android, las reglas excluyen las preferencias compartidas del backup clásico, el backup en la nube y la transferencia entre dispositivos. [Credential Manager](https://developer.android.com/jetpack/androidx/releases/credentials) · [Google Maven](https://dl.google.com/android/maven2/com/google/android/libraries/identity/googleid/googleid/maven-metadata.xml) · [crypto](https://pub.dev/packages/crypto/versions/3.0.8) · [Almacenamiento seguro](https://pub.dev/packages/flutter_secure_storage/versions/11.2.0) · [Biblioteca de Google para Node.js](https://www.npmjs.com/package/google-auth-library/v/11.4.0) · [Reglas de respaldo de Android](https://developer.android.com/identity/data/autobackup)

## QA-M1-071 — Prueba controlada con Google real

1. Confirma los resultados de seguridad de QA-M1-021 y las regresiones de la rama. Usa una base local dedicada a QA con bootstrap y migraciones del repositorio aplicadas de forma explícita según la [guía de infraestructura](../../../infrastructure/README.md). Usa un emulador con Google Play Services actualizado o un dispositivo de prueba autorizado.
2. Comprueba que el certificado del APK debug coincide con el cliente Android del proyecto Dev y que el Client ID Web coincide en el backend y en Flutter. Usa una cuenta con consentimiento cuyo `sub` haya aprobado Dirección. Mantén la API enlazada a `127.0.0.1`. Tras verificar estas precondiciones, cambia `GOOGLE_OAUTH_ENABLED=true` en el `.env` local e inicia la API.

   ```powershell
   npm --prefix backend start
   ```

3. En otra terminal, selecciona el emulador por serie y comprueba que `adb devices -l` muestre `device`. Si aparece `unauthorized`, revisa `keystore_path` en `adb server-status`. Si el servidor usa la clave de otro perfil, vuelve a iniciarlo desde tu sesión de Windows con `ADB_VENDOR_KEYS` apuntando al archivo `.android/adbkey` existente de tu perfil. Comprueba primero que el reinicio no interrumpe otros dispositivos. Si Android solicita autorización USB, desbloquea el emulador y autoriza la clave del equipo. Configura el reenvío al loopback y ejecuta Flutter.

   ```powershell
   $device = Read-Host 'Serie de Android autorizada'
   $webClientId = Read-Host 'ID del cliente Web Dev'
   adb -s $device reverse tcp:3000 tcp:3000
   flutter run --debug -d $device --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:3000 --dart-define=GOOGLE_OAUTH_ENABLED=true "--dart-define=GOOGLE_OAUTH_WEB_CLIENT_ID=$webClientId"
   ```

4. Cancela el selector de cuentas y confirma que Flutter vuelve al acceso sin sesión. Pulsa nuevamente y usa la cuenta permitida. Comprueba que se acepta la firma, emisor, audiencia, `sub` y nonce esperados y se valida `azp` cuando está presente. Si el token contiene `hd`, el acceso sigue sin conceder verificación universitaria. Comprueba el perfil propio, el restablecimiento tras cerrar y abrir la app y el logout. Comprueba un nuevo acceso tras el logout y la denegación de una cuenta de prueba fuera de la lista cuando Dirección haya autorizado usarla.
5. Registra SHA de código, versión Android y de Play Services, variante y huellas públicas del APK, fecha y resultado por paso. Captura solo estados redactados y códigos HTTP. Mantén fuera de evidencias los tokens, verificadores, nonces, correos, `sub` y cuerpos HTTP completos.
6. Detén la API, vuelve a `GOOGLE_OAUTH_ENABLED=false` y retira el reenvío con `adb -s $device reverse --remove tcp:3000`. Conserva la evidencia separada de CI. [ADR-0012](../../adr/ADR-0012-proteccion-replay-oauth.md)

## Firma según el canal de instalación

| Canal | Certificado aplicable |
| --- | --- |
| APK debug instalado localmente | Certificado debug de la estación que lo compiló. Usa su SHA-1 para el cliente Android de desarrollo. |
| APK release distribuido directamente | Certificado de release con el que se firma el APK instalado. |
| APK distribuido mediante Play App Signing | Certificado de firma de aplicación de Play. El certificado de subida identifica el AAB enviado a Play y puede ser distinto del que firma el APK distribuido. |

En este checkout, Gradle informa `Config: debug` también para la variante `release`. Es la configuración de desarrollo preexistente. La firma de producción y el cliente OAuth correspondiente se prepararán cuando se autorice el canal de distribución. [Play App Signing y certificados](https://developer.android.com/studio/publish/app-signing#app-signing-google-play)
