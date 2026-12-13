# GP-ID-003 — Android y configuración OAuth

## Identificador Android

GoPlan usa `pe.goplan.app` como `applicationId` y `namespace` de Android. La actividad de entrada es `pe.goplan.app.MainActivity`. Usa el `applicationId` al registrar el cliente OAuth Android. [Configuración del ID de aplicación](https://developer.android.com/build/configure-app-module#set-application-id)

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

Edita `backend/.env` y sustituye los marcadores por los IDs del proyecto de desarrollo. Incluye el ID Android para autorizar al cliente Android cuando aparezca como `azp`. Si solo configuras el cliente Web, omite la línea del cliente Android.

```dotenv
GOOGLE_OAUTH_WEB_CLIENT_ID=<ID-del-cliente-Web-Dev>
GOOGLE_OAUTH_ANDROID_CLIENT_ID=<ID-del-cliente-Android-Dev>
```

`npm --prefix backend start` carga ese archivo. Compila antes con `npm --prefix backend run build` tras instalar desde el lockfile con `npm --prefix backend ci`. Para ejecutar Flutter en el emulador Android, usa el mismo ID Web. Selecciona el dispositivo con `flutter devices` y usa el puerto local del backend en el reenvío.

```powershell
$device = Read-Host 'ID del emulador Android'
$webClientId = Read-Host 'ID del cliente Web Dev'
adb -s $device reverse tcp:3000 tcp:3000
flutter run -d $device --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:3000 "--dart-define=GOOGLE_OAUTH_WEB_CLIENT_ID=$webClientId"
```

La composición normal de NestJS responde `503 SERVICE_UNAVAILABLE` al intercambio de Google y Flutter mantiene indisponible el proveedor de identidad. Los Client ID preparan el formato de configuración. El intercambio sintético usa proveedores inyectados exclusivamente en pruebas. La etapa de OAuth real requiere aprobar y validar la protección contra reutilización de tokens.

## Dependencias evaluadas

| Paquete | Versión estable evaluada | Compatibilidad comprobada |
| --- | --- | --- |
| `google_sign_in` | 7.2.0, BSD-3-Clause | Flutter ≥ 3.29 y Dart ≥ 3.7. El paquete Android transitivo 7.2.20 exige Flutter ≥ 3.44, Dart ≥ 3.12, minSdk 24 y Java 17. Compatible con el SDK del repositorio. Su API actual requiere resolver el nonce por intento antes de incorporarlo al flujo real. |
| `flutter_secure_storage` | 11.2.0, BSD-3-Clause | Flutter ≥ 3.19, Dart ≥ 3.8 y minSdk 24 según el artefacto Android publicado. GoPlan usa minSdk 24, compileSdk 36 y targetSdk 36. Versión fijada en `pubspec.lock`. |
| `google-auth-library` | 11.4.0, Apache-2.0 | Node.js ≥ 22, compatible con el Node.js 24 del repositorio. Versión fijada en `backend/package-lock.json` para verificar la firma y los claims en pruebas sintéticas. |

Flutter guarda la sesión opaca en almacenamiento seguro. En Android, las reglas excluyen las preferencias compartidas del backup clásico, el backup en la nube y la transferencia entre dispositivos. [Paquete Google](https://pub.dev/packages/google_sign_in/versions/7.2.0) · [Configuración Gradle de la implementación Android](https://github.com/flutter/packages/blob/google_sign_in_android-v7.2.20/packages/google_sign_in/google_sign_in_android/android/build.gradle.kts) · [Almacenamiento seguro](https://pub.dev/packages/flutter_secure_storage/versions/11.2.0) · [Biblioteca de Google para Node.js](https://www.npmjs.com/package/google-auth-library/v/11.4.0) · [Reglas de respaldo de Android](https://developer.android.com/identity/data/autobackup)

## Propuesta de protección contra replay para aprobación

`google_sign_in` 7.2.0 requiere inicializar su instancia una sola vez. Android 7.2.20 conserva el nonce recibido en esa inicialización y lo reutiliza en las solicitudes de Credential Manager. Credential Manager admite un nonce distinto por solicitud. El requisito de un nonce fresco por intento necesita una API compatible del plugin o un adaptador nativo aprobado. [Inicialización del SDK Flutter](https://pub.dev/documentation/google_sign_in/7.2.0/google_sign_in/GoogleSignIn/initialize.html) · [Implementación de Android](https://github.com/flutter/packages/blob/google_sign_in_android-v7.2.20/packages/google_sign_in/google_sign_in_android/lib/google_sign_in_android.dart) · [Nonce en Credential Manager](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation)

La propuesta agrega un endpoint de desafío `POST /v1/auth/google/challenge`, una tabla PostgreSQL de intentos efímeros y un verificador aleatorio generado y conservado por la app durante cada intento. El endpoint recibe el digest del verificador, aplica límites de emisión y devuelve un nonce de servidor impredecible con vigencia corta. La app pasa ese nonce a Credential Manager en la solicitud de Google. El intercambio propone extender el cuerpo de `POST /v1/auth/google` con el verificador para vincular el token firmado al intento original.

NestJS comprueba la firma y los claims, compara el nonce firmado con el desafío y verifica el digest del verificador de la app. En una transacción, consume el intento vigente una sola vez y resuelve la cuenta y la sesión. La tabla guarda digests y vencimientos sin contenido de los tokens. Se requiere limpieza de intentos expirados. Una respuesta perdida se recupera iniciando un intento nuevo. Los digests de tokens o los identificadores `jti` por sí solos solo permitirían detectar una reutilización después del primer intercambio y Google no garantiza `jti` como claim del flujo. [Validación de nonce en OpenID Connect](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) · [Contenido del ID token de Google](https://developers.google.com/identity/openid-connect/openid-connect#an-id-tokens-payload)

El endpoint, el cambio de cuerpo, la tabla y el adaptador son propuestas pendientes de aprobación. QA-M1-021 requiere casos de nonce ausente, incorrecto o vencido, dos intercambios simultáneos y recuperación tras perder la respuesta. La validación real de Credential Manager y de Google permanece en QA-M1-071 para un entorno autorizado y controlado.

## Firma según el canal de instalación

| Canal | Certificado aplicable |
| --- | --- |
| APK debug instalado localmente | Certificado debug de la estación que lo compiló. Usa su SHA-1 para el cliente Android de desarrollo. |
| APK release distribuido directamente | Certificado de release con el que se firma el APK instalado. |
| APK distribuido mediante Play App Signing | Certificado de firma de aplicación de Play. El certificado de subida identifica el AAB enviado a Play y puede ser distinto del que firma el APK distribuido. |

En este checkout, Gradle informa `Config: debug` también para la variante `release`. Es la configuración de desarrollo preexistente. La firma de producción y el cliente OAuth correspondiente se prepararán cuando se autorice el canal de distribución. [Play App Signing y certificados](https://developer.android.com/studio/publish/app-signing#app-signing-google-play)
