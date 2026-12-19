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

Para desarrollo habitual, conserva `GOOGLE_OAUTH_ENABLED=false` en `backend/.env` si existe. QA-M1-071 configura los dos Client ID Dev y el `sub` de la cuenta aprobada en una sesión de PowerShell dedicada. Esa sesión usa una base aislada, tiene precedencia sobre `backend/.env` y mantiene los valores de QA fuera de archivos. Flutter usa el mismo Client ID Web en un APK debug para Android con la API en loopback. Producción, CI y las demás plataformas conservan Google deshabilitado.

La configuración por defecto devuelve `503 GOOGLE_AUTH_DISABLED` en los dos POST de Google. Configurar solo los Client ID conserva ese comportamiento. [Procedimiento QA-M1-071](#qa-m1-071--prueba-controlada-con-google-real)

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

Confirma los resultados de QA-M1-021 y de las regresiones antes de realizar esta prueba. Usa una cuenta de prueba aprobada por Dirección con consentimiento de su titular y un Android autorizado con Google Play Services actualizado. Ejecuta este procedimiento desde la raíz del repositorio en tu propia sesión de Windows, sin transcripción de PowerShell, grabación de pantalla ni inspección de tráfico.

Instala las dependencias del backend desde el lockfile incluso si Dirección ya conoce el `sub` y puedes pasar directamente a la preparación de PostgreSQL.

```powershell
npm --prefix backend ci
if ($LASTEXITCODE -ne 0) { throw 'Falló npm ci.' }
```

### Obtener el subject inicial de la cuenta aprobada

Google emite el `sub` como identificador estable de la cuenta. Obtén este valor mediante el botón oficial de Google Identity Services en una página local efímera. El proceso usa el Client ID Web Dev existente y la biblioteca que ya fija el lockfile. Mantén GoPlan detenido y su lista permitida intacta durante este paso. El navegador entrega el ID token por POST a loopback, la biblioteca verifica la firma y el proceso comprueba emisor, audiencia, expiración, nonce y correo previsto antes de mostrar solo el `sub`. El token se procesa en memoria. Si la cuenta de prueba usa una dirección externa a Gmail o Workspace, confirma con Dirección la titularidad actual de esa cuenta antes de aceptar el resultado. [OpenID Connect de Google](https://developers.google.com/identity/openid-connect/openid-connect#an-id-tokens-payload) · [Verificación de ID tokens](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

1. En el cliente **Web Dev**, Dirección autoriza temporalmente los orígenes JavaScript `http://localhost` y `http://localhost:43197` si faltan. Conserva los orígenes preexistentes. Google admite HTTP en localhost para este botón de desarrollo. El callback JavaScript no requiere URI de redirección ni Client Secret. [Orígenes locales y configuración GIS](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid#get_your_google_api_client_id)
2. Ejecuta el bloque en PowerShell. Abre `http://localhost:43197` en una ventana privada sin extensiones de captura, pulsa el botón y elige la cuenta de prueba que aprobó Dirección. El proceso acepta un solo canje y se cierra al terminar o tras cinco minutos.

```powershell
$env:GOPLAN_QA_WEB_ID = (Read-Host 'Client ID Web Dev').Trim()
$env:GOPLAN_QA_ACCOUNT = [Net.NetworkCredential]::new(
    '', (Read-Host 'Correo principal Google de la cuenta aprobada' -AsSecureString)
).Password
Push-Location backend
try {
@'
const { createServer } = require('node:http');
const { randomBytes } = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');

const origin = 'http://localhost:43197';
const clientId = process.env.GOPLAN_QA_WEB_ID;
const expectedEmail = process.env.GOPLAN_QA_ACCOUNT?.trim().toLowerCase();
delete process.env.GOPLAN_QA_ACCOUNT;
if (!/^[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId ?? '') || !expectedEmail) {
  console.error('Configura el Client ID Web Dev y el correo aprobado.');
  process.exit(1);
}

const verifier = new OAuth2Client(clientId);
const nonce = randomBytes(32).toString('base64url');
const scriptNonce = randomBytes(16).toString('base64url');
const options = JSON.stringify({ client_id: clientId, nonce, auto_select: false });
const page = `<!doctype html><meta charset="utf-8"><title>GoPlan QA</title>
<div id="button"></div><pre id="result"></pre>
<script src="https://accounts.google.com/gsi/client" defer></script>
<script nonce="${scriptNonce}">
window.addEventListener('load', () => {
  const result = document.getElementById('result');
  google.accounts.id.initialize({
    ...${options},
    callback: async ({ credential }) => {
      try {
        const response = await fetch('/subject', {
          method: 'POST', credentials: 'omit', cache: 'no-store',
          headers: { 'Content-Type': 'text/plain' }, body: credential,
        });
        result.textContent = await response.text();
      } catch {
        result.textContent = 'Conexion local interrumpida. Reinicia el proceso.';
      }
    },
  });
  google.accounts.id.renderButton(document.getElementById('button'), { type: 'standard' });
});
</script>`;

let used = false;
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Connection', 'close');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Content-Security-Policy', [
    "default-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
    `script-src 'nonce-${scriptNonce}' https://accounts.google.com/gsi/client`,
    'frame-src https://accounts.google.com/gsi/', "connect-src 'self' https://accounts.google.com/gsi/",
    'style-src https://accounts.google.com/gsi/style',
  ].join('; '));
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  if (req.headers.host !== 'localhost:43197') return res.writeHead(403).end();
  if (req.method === 'GET' && req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(page);
  }
  if (req.method !== 'POST' || req.url !== '/subject') return res.writeHead(404).end();
  if (req.headers.origin !== origin) return res.writeHead(403).end();
  if (req.headers['content-type'] !== 'text/plain') return res.writeHead(415).end();
  const length = Number(req.headers['content-length']);
  if (!Number.isInteger(length) || length < 1 || length > 32768) {
    return res.writeHead(400).end();
  }
  if (used) return res.writeHead(409).end('El intento ya se uso.');
  used = true;
  try {
    let token = '';
    req.setEncoding('utf8');
    for await (const chunk of req) token += chunk;
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
      return res.writeHead(401).end('La credencial no pudo verificarse.');
    }
    const ticket = await verifier.verifyIdToken({ idToken: token, audience: clientId });
    const claims = ticket.getPayload();
    if (!claims || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
        claims.aud !== clientId || !(claims.exp * 1000 > Date.now()) || claims.nonce !== nonce ||
        (claims.azp !== undefined && claims.azp !== clientId) || claims.email_verified !== true ||
        claims.email?.toLowerCase() !== expectedEmail || typeof claims.sub !== 'string' ||
        !/^[\x21-\x7e]{1,255}$/.test(claims.sub) || claims.sub.includes(',')) {
      return res.writeHead(401).end('La identidad aprobada no pudo verificarse.');
    }
    return res.end(claims.sub);
  } catch {
    return res.writeHead(401).end('La credencial no pudo verificarse.');
  } finally {
    server.close();
  }
});
const deadline = setTimeout(() => {
  server.close();
  server.closeAllConnections();
}, 300_000);
server.on('close', () => clearTimeout(deadline));
server.on('error', () => {
  clearTimeout(deadline);
  process.exitCode = 1;
  console.error('El puerto local 43197 no esta disponible.');
});
server.listen(43197, '127.0.0.1', () => console.log('Abre http://localhost:43197 en privado.'));
'@ | node --input-type=commonjs -
} finally {
    Pop-Location
    Remove-Item Env:GOPLAN_QA_ACCOUNT, Env:GOPLAN_QA_WEB_ID -ErrorAction SilentlyContinue
}
```

3. Teclea el `sub` mostrado en la entrada oculta del siguiente paso. Mantén el correo, el nonce y el JWT fuera del portapapeles y de las evidencias. Cierra la ventana privada y pide a Dirección que retire en Google Cloud solo los orígenes añadidos para este procedimiento.

### Preparar PostgreSQL y NestJS en PowerShell

En la **terminal 1**, desde la raíz, crea un proyecto Compose nuevo y dedicado a QA, con credenciales efímeras. El puerto publicado se asigna en loopback. El operador prepara los esquemas y el migrador aplica el historial completo. [Separación de roles y migraciones](../../../infrastructure/README.md#preparar-una-base-aislada-para-migraciones)

```powershell
if ((Test-Path Env:CI) -or (Test-Path Env:GITHUB_ACTIONS)) { throw 'Usa una terminal local de desarrollo.' }
if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
    throw 'El puerto 3000 ya está ocupado. Detén tu instancia anterior de GoPlan antes de seguir.'
}
$env:GOOGLE_OAUTH_ENABLED = 'false'
$qaProject = "goplan-qa071-$([guid]::NewGuid().ToString('N').Substring(0, 12))"
$env:POSTGRES_DB = 'goplan_qa071'
$env:POSTGRES_PORT = '0'
$env:POSTGRES_PASSWORD = [guid]::NewGuid().ToString('N')
$env:GOPLAN_DB_PASSWORD = [guid]::NewGuid().ToString('N')
$env:GOPLAN_MIGRATOR_PASSWORD = [guid]::NewGuid().ToString('N')
$qaCompose = @('compose', '--project-name', $qaProject, '--env-file', 'infrastructure/.env.example', '-f', 'infrastructure/compose.yaml')
docker @qaCompose up -d --wait --wait-timeout 120 db
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL de QA no está listo.' }
Get-Content -Raw infrastructure/prepare-migrations.sql | docker @qaCompose exec -T -e GOPLAN_MIGRATOR_PASSWORD db psql -X -v ON_ERROR_STOP=1 --single-transaction -U postgres -d $env:POSTGRES_DB -f -
if ($LASTEXITCODE -ne 0) { throw 'Falló el aprovisionamiento de QA.' }
$binding = (docker @qaCompose port db 5432 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $binding -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Se requiere un puerto Docker en loopback.' }
$qaPort = $Matches[1]
$env:MIGRATION_DATABASE_URL = "postgresql://goplan_migrator:$($env:GOPLAN_MIGRATOR_PASSWORD)@127.0.0.1:${qaPort}/$($env:POSTGRES_DB)"
try {
    npm --prefix backend run migrations:up
    if ($LASTEXITCODE -ne 0) { throw 'Fallaron las migraciones de QA.' }
} finally {
    Remove-Item Env:MIGRATION_DATABASE_URL, Env:GOPLAN_MIGRATOR_PASSWORD -ErrorAction SilentlyContinue
}
$env:NODE_ENV = 'development'
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = $qaPort
$env:DB_NAME = $env:POSTGRES_DB
$env:DB_USER = 'goplan_app'
$env:DB_PASSWORD = $env:GOPLAN_DB_PASSWORD
$env:GOOGLE_OAUTH_WEB_CLIENT_ID = (Read-Host 'Client ID Web Dev').Trim()
$env:GOOGLE_OAUTH_ANDROID_CLIENT_ID = (Read-Host 'Client ID Android Dev').Trim()
$env:GOOGLE_OAUTH_ALLOWED_SUBJECTS = [Net.NetworkCredential]::new(
    '', (Read-Host 'Sub exacto aprobado' -AsSecureString)
).Password.Trim()
if (-not $env:GOOGLE_OAUTH_ALLOWED_SUBJECTS -or $env:GOOGLE_OAUTH_ALLOWED_SUBJECTS.Contains(',')) {
    throw 'Configura el sub exacto de una cuenta aprobada.'
}
npm --prefix backend run build
if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación del backend.' }
$env:GOOGLE_OAUTH_ENABLED = 'true'
try {
    npm --prefix backend start
} finally {
    $env:GOOGLE_OAUTH_ENABLED = 'false'
}
```

### Ejecutar Android y registrar el resultado

En la **terminal 2**, revisa primero que `curl.exe -fsSi http://127.0.0.1:3000/health` y `curl.exe -fsSi http://127.0.0.1:3000/ready` respondan HTTP 200. Compara la SHA-1 del certificado debug de tu estación con la configurada junto al paquete `pe.goplan.app` en el cliente Android Dev. Si la SHA-1 difiere, pide a Dirección que configure el certificado autorizado para esta estación antes de iniciar. Si faltan artefactos de Gradle en caché, repite el [reporte de firma](#certificado-debug) sin `--offline`.

Selecciona un dispositivo que aparezca como `device`. El bloque usa `adb.exe` del SDK de Android en la ruta habitual de Windows. Si tu SDK está en otra ruta, usa la de `flutter doctor -v`. Si aparece `unauthorized`, revisa `keystore_path` con `& $adb server-status`. Si el servidor usa una clave de otro perfil, vuelve a iniciarlo desde tu perfil de Windows con `ADB_VENDOR_KEYS` apuntando a su archivo `.android/adbkey` existente. Comprueba primero que el reinicio no interrumpe otros dispositivos. Ante el aviso de depuración USB, autoriza manualmente la clave del equipo en Android.

```powershell
flutter pub get --enforce-lockfile
if ($LASTEXITCODE -ne 0) { throw 'Falló la resolución del lockfile Flutter.' }
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if (-not (Test-Path -LiteralPath $adb -PathType Leaf)) { throw 'Usa la ruta al SDK que muestra flutter doctor -v.' }
& $adb devices -l
$device = (Read-Host 'Serie de Android autorizada').Trim()
$webClientId = (Read-Host 'El mismo Client ID Web Dev del backend').Trim()
if ((& $adb -s $device get-state) -ne 'device') { throw 'ADB requiere un dispositivo autorizado.' }
& $adb -s $device reverse --no-rebind tcp:3000 tcp:3000
if ($LASTEXITCODE -ne 0) { throw 'Falló el reenvío ADB.' }
try {
    flutter run --debug -d $device --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:3000 --dart-define=GOOGLE_OAUTH_ENABLED=true "--dart-define=GOOGLE_OAUTH_WEB_CLIENT_ID=$webClientId"
} finally {
    & $adb -s $device reverse --remove tcp:3000
}
```

1. Cancela el selector de Google y comprueba que Flutter vuelve al acceso sin sesión. Pulsa de nuevo e ingresa con la cuenta permitida. Confirma el acceso y el perfil propio sin permisos sociales concedidos. El éxito comprueba que el backend aceptó la firma, el emisor, la audiencia, el `sub`, el nonce y `azp` si estaba presente. Si existía `hd`, la cuenta sigue sin verificar la universidad.
2. Cierra y reabre GoPlan para comprobar la restauración. Cierra sesión desde la app y comprueba que vuelve al acceso. Vuelve a iniciar sesión para validar un nuevo intento y termina con logout. Si Dirección aprobó usar otra cuenta para la prueba negativa, selecciónala sin añadirla a la lista y constata que el servidor deniega la sesión.
3. Registra SHA de código, versión Android y Play Services, huellas públicas del APK, fecha y resultado por paso. Captura únicamente estados redactados y códigos HTTP. Mantén fuera de logs, Git y evidencias los ID tokens, Bearer, verificadores, nonces, correos, `sub`, contraseñas y cuerpos HTTP completos.
4. Detén Flutter y el backend. En la terminal 1 ejecuta `$env:GOOGLE_OAUTH_ENABLED = 'false'` y luego `docker @qaCompose down`. El volumen dedicado puede contener datos de la cuenta de prueba y queda sujeto a la retención acordada con Dirección. Cierra las terminales dedicadas para descartar las variables y conserva la evidencia redactada fuera de CI. [ADR-0012](../../adr/ADR-0012-proteccion-replay-oauth.md)

## Regresión física de GP-ID-004

Usa la cuenta de prueba autorizada, el procedimiento de obtención de `sub` anterior y un proyecto Compose nuevo. Después de aprovisionar los roles y aplicar todas las migraciones, comprueba que el catálogo contiene las tres universidades sintéticas habilitadas y la deshabilitada. El backend de desarrollo y la sesión Google controlada utilizan la lista de un único subject autorizado.

Compila desde la entrada habitual de Flutter y con los Client ID configurados localmente. Para un teléfono ARM64:

```powershell
flutter pub get --enforce-lockfile
flutter build apk --debug --no-pub --target-platform=android-arm64 --dart-define=APP_ENV=development --dart-define=API_BASE_URL=http://localhost:3000 --dart-define=GOOGLE_OAUTH_ENABLED=true "--dart-define=GOOGLE_OAUTH_WEB_CLIENT_ID=$webClientId"
adb -s $device install -r build/app/outputs/flutter-apk/app-debug.apk
adb -s $device reverse --no-rebind tcp:3000 tcp:3000
```

La variante APK debug normal conserva el certificado autorizado y la actividad de Credential Manager. La variante de captura `test/fixtures/profile_preview.dart` queda reservada a selección y UI sintéticas del emulador. Verifica la huella SHA-1 del APK y conserva un APK normal de OAuth deshabilitado para reinstalarlo al finalizar la sesión.

1. Comprueba el icono y splash al lanzar la app, bienvenida, cancelación de Credential Manager y acceso mediante la cuenta aprobada. El servidor debe crear una identidad y una sesión. Confirma visualmente la presencia o ausencia de ambos nombres prellenados; registra solo los indicadores booleanos, nunca sus valores originales.
2. Importa la fotografía Google si es una imagen de prueba autorizada y el candidato está disponible. Selecciona después un JPEG sintético propio de la galería y comprueba el guardado. Registra únicamente el número de fotos y su tipo de origen, y la confirmación del operador.
3. Sustituye los nombres de perfil por `Alex QA` y `Ejemplo QA`, declara `2000-05-20` como nacimiento ficticio y guarda avance antes de seleccionar universidad. Reinicia el proceso Android y confirma la recuperación del registro y de la misma sesión.
4. Selecciona `Universidad Sintética A`, escribe `Ingenieria de Sistemas` como carrera de prueba y guarda. Comprueba que las verificaciones siguen sin iniciarse y las capacidades sociales se deniegan según los contratos del backend. Edita la carrera a `Ingenieria de Software` y confirma su persistencia después de reiniciar GoPlan.
5. Cierra sesión, confirma su revocación mediante conteos y vuelve a iniciar sesión con la misma cuenta. Comprueba una sola identidad, dos sesiones (una revocada), nombres editados, foto propia y carrera conservados. Finaliza con logout y comprueba ambas sesiones revocadas.

El estado de la base se consulta mediante agregados booleanos y conteos con el administrador local de QA. Las evidencias visuales se obtienen de bienvenida y de los perfiles con todos los campos visibles sintéticos, en memoria, con las barras del sistema redactadas antes de escribir PNG. Al finalizar, detén NestJS, retira el reenvío ADB reservado, reinstala el APK de OAuth deshabilitado y detén el proyecto Compose dedicado conservando su volumen conforme al procedimiento de retención. Registra resultados en PROJECT_STATUS y en la evidencia de GP-ID-004; la historia permanece en Review hasta su revisión e integración.

## Firma según el canal de instalación

| Canal | Certificado aplicable |
| --- | --- |
| APK debug instalado localmente | Certificado debug de la estación que lo compiló. Usa su SHA-1 para el cliente Android de desarrollo. |
| APK release distribuido directamente | Certificado de release con el que se firma el APK instalado. |
| APK distribuido mediante Play App Signing | Certificado de firma de aplicación de Play. El certificado de subida identifica el AAB enviado a Play y puede ser distinto del que firma el APK distribuido. |

En este checkout, Gradle informa `Config: debug` también para la variante `release`. Es la configuración de desarrollo preexistente. La firma de producción y el cliente OAuth correspondiente se prepararán cuando se autorice el canal de distribución. [Play App Signing y certificados](https://developer.android.com/studio/publish/app-signing#app-signing-google-play)
