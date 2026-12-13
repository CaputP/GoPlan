# ADR-0012 — Desafíos de un solo uso para Google Sign-In en Android

- Estado: Aceptado para GP-ID-003 por Dirección técnica el 13 de diciembre de 2026. La validación con Google real corresponde a QA-M1-071.
- Decisiones: GP-DEC-027–031 en el [registro de decisiones](../DECISIONS.md#ratificación-para-gp-id-003).
- Relacionados: [ADR-0010](ADR-0010-migraciones-formales.md) y [ADR-0011](ADR-0011-sesiones-opacas.md).

## Contexto y alternativas

El servidor debe vincular el primer intercambio del ID token de Google al intento iniciado por el dispositivo e impedir una segunda emisión con el mismo desafío. Un nonce configurado al inicializar el plugin `google_sign_in` se reutilizaría en solicitudes posteriores. Credential Manager permite configurar el nonce por solicitud. Un registro de ID tokens ya usados solo detectaría reintentos posteriores al primer canje. Los contadores y desafíos en memoria se perderían al reiniciar el servidor y se aplicarían por proceso. [Contrato de inicialización de Flutter](https://pub.dev/documentation/google_sign_in/7.2.0/google_sign_in/GoogleSignIn/initialize.html) · [Credenciales de Google en Android](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation)

## Decisión

1. Flutter genera 32 bytes aleatorios por intento, los codifica como base64url canónico sin relleno y conserva el verificador en memoria. Envía inicialmente solo el digest SHA-256 del texto UTF-8 del verificador, también codificado en base64url sin relleno.
2. `POST /v1/auth/google/challenge` devuelve un nonce aleatorio con 256 bits y su vencimiento. Android pasa ese nonce al Credential Manager en la solicitud del ID token para el cliente Web autorizado.
3. `POST /v1/auth/google` recibe el ID token y el verificador. La API extrae el nonce del token tras verificar firma, emisor, audiencia, expiración, `sub`, correo y `azp` cuando corresponda. Comprueba digest y vencimiento y consume la fila con una operación condicional. PostgreSQL confirma el consumo junto con la resolución de identidad y la creación de sesión. Un fallo de persistencia revierte las tres operaciones.
4. El límite es de **5 minutos** por desafío para permitir la selección de cuenta y acotar el tiempo de canje de un token interceptado. La emisión admite **5 solicitudes por dirección de conexión y 30 globales por minuto**. El intercambio admite **10 por dirección y 60 globales por minuto**. Los límites permiten reintentos manuales y acotan filas y verificaciones de firma en el entorno de pruebas controlado. PostgreSQL serializa los contadores por ventana. La dirección proviene del socket y las cabeceras reenviadas por el cliente carecen de autoridad. Dos ventanas contiguas pueden admitir ráfagas en su frontera. Al exceder el límite se devuelve `429` con `Retry-After`.

## Consecuencias

- La migración conserva la separación de privilegios. PostgreSQL guarda digests y vencimientos. Cada emisión elimina hasta 100 desafíos caducados y cada reserva de cuota aceptada elimina hasta 100 ventanas anteriores al minuto previo. La validez se comprueba aunque una fila expirada siga presente.
- Flutter abandona el intento ante cancelación o pérdida de respuesta. La acción explícita de reintentar solicita otro desafío. Una respuesta de login perdida puede dejar una sesión confirmada cuyo token opaco el dispositivo nunca recibió; esa sesión conserva sus vencimientos normales.
- Solo el APK Android debug de desarrollo expone la integración nativa. La composición real de NestJS exige activación explícita, escucha local, los dos Client ID del proyecto de desarrollo y una lista de `sub` autorizados. Producción y CI rechazan la activación real. Los proveedores sintéticos se componen en pruebas.
- El protocolo para la futura verificación Workspace conserva su estado de propuesta. [Contrato](../design/m1/API_CONTRACTS.md#5-autenticación-y-sesiones-adr-0011-y-adr-0012) · [Prueba controlada](../design/m1/ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real) · [Evidencias](../PROJECT_STATUS.md#gp-id-003)
