# GP-ID-003 — Preparación Android y OAuth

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

Cuando se autorice configurar el proyecto **GoPlan Dev**, usa la marca **GoPlan**, audiencia externa y estado **En pruebas**. Configura los datos de contacto y limita el acceso solicitado a identidad básica (`openid`, `email`, `profile`). Google contempla excepciones a la lista de usuarios de prueba para esos permisos, de modo que el entorno de pruebas también necesita sus propios controles de acceso. [Configuración de OAuth](https://developers.google.com/identity/protocols/oauth2) · [Usuarios de prueba y sus límites](https://support.google.com/cloud/answer/15549945)

| Cliente | Configuración prevista |
| --- | --- |
| **GoPlan Android Dev** | Tipo Android, paquete `pe.goplan.app` y SHA-1 del certificado debug que firma el APK instalado. Registra la SHA-256 para los servicios que la soliciten. |
| **GoPlan Backend Dev** | Tipo aplicación web en el mismo proyecto. Su ID de cliente se usará como `serverClientId` en Flutter y como audiencia permitida `aud` en NestJS. El intercambio nativo de ID token previsto no necesita un URI de redirección web. |

Una fase posterior conectará la validación de firma, emisor, audiencia y vigencia del ID token. El backend reconocerá la cuenta por el `sub`, conforme al contrato de identidad. Cualquier secreto de cliente web debe mantenerse fuera de Flutter. [Configuración de clientes Android y Web](https://codelabs.developers.google.com/sign-in-with-google-android) · [Validación de ID tokens](https://developers.google.com/identity/sign-in/android/backend-auth)

## Firma según el canal de instalación

| Canal | Certificado aplicable |
| --- | --- |
| APK debug instalado localmente | Certificado debug de la estación que lo compiló. Usa su SHA-1 para el cliente Android de desarrollo. |
| APK release distribuido directamente | Certificado de release con el que se firma el APK instalado. |
| APK distribuido mediante Play App Signing | Certificado de firma de aplicación de Play. El certificado de subida identifica el AAB enviado a Play y puede ser distinto del que firma el APK distribuido. |

En este checkout, Gradle informa `Config: debug` también para la variante `release`. Es la configuración de desarrollo preexistente. La firma de producción y el cliente OAuth correspondiente se prepararán cuando se autorice el canal de distribución. [Play App Signing y certificados](https://developer.android.com/studio/publish/app-signing#app-signing-google-play)
