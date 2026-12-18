# ADR-0013 — Fotografías privadas del perfil

- Estado: Aceptado por Dirección para el MVP. La validación física de GP-ID-004 se realiza en desarrollo controlado y con fotografías de prueba autorizadas.
- Decisiones aplicables: GP-DEC-035 a GP-DEC-039. [Registro](../DECISIONS.md)
- Relacionados: [ADR-0003](ADR-0003-postgresql-postgis.md), [ADR-0010](ADR-0010-migraciones-formales.md), [ADR-0011](ADR-0011-sesiones-opacas.md) y [ADR-0012](ADR-0012-proteccion-replay-oauth.md).

## Contexto

El perfil necesita una foto de Google validada por el servidor o una foto propia. Debe conservarse la elección del titular y limitar el acceso a contextos autorizados. Los campos de verificación y su reevaluación corresponden a GP-ID-005 y GP-ID-006.

Se evaluaron el almacenamiento de objetos privado, el sistema de archivos local y una fila privada en PostgreSQL. Los objetos requieren aprovisionamiento, configuración de accesos, reconciliación de escrituras y borrado. Los archivos locales requieren almacenamiento compartido y recuperación coordinada. Una sola foto pequeña por cuenta permite aprovechar las transacciones y el respaldo de PostgreSQL en M1. Dirección acepta una tabla separada de `profiles` con `bytea`, referencia opaca versionada y propiedad por usuario para el MVP.

## Contrato aceptado para GP-ID-004

- `PUT /v1/me/profile/photo` recibe bytes de JPEG, PNG o WebP mediante el Content-Type correspondiente, hasta 3 MiB. La API valida, normaliza y guarda la foto propia.
- `POST /v1/me/profile/photo/google` recibe una solicitud sin cuerpo. La API utiliza un candidato extraído del atributo `picture` de un ID token Google firmado y validado previamente. Se admite HTTPS con origen exacto `lh3.googleusercontent.com`, sin credenciales ni redirecciones. La consulta saliente tiene un límite de tiempo de 5 s y un límite de bytes durante la lectura. El candidato se mantiene privado. La ausencia o invalidez del atributo permite completar el login y deja disponible la elección de foto propia.
- Ambas escrituras devuelven el `MeDto` actualizado y sustituyen la fotografía actual de forma atómica. La referencia `photo:<uuid>` se emite en el servidor. Un nuevo inicio con Google actualiza el candidato del proveedor y conserva la foto elegida. `PATCH /v1/me/profile` admite únicamente una referencia previamente autorizada del titular.
- `GET /v1/me/profile/photo` devuelve la foto actual como JPEG y `Cache-Control: no-store`, con sesión normal vigente y titularidad comprobada. La ausencia produce 404. `MeDto` expone `googlePhotoAvailable` como booleano y puede incluir `profile.universityName` para presentar el catálogo seleccionado. El resto de campos mantiene las reglas de D05.
- El servidor usa el mismo control transaccional de cuenta y sesión de ADR-0011. La decodificación y la descarga se realizan fuera de los bloqueos de PostgreSQL. La escritura revalida sesión, propiedad y candidato cuando corresponda.

## Validación técnica y dependencias

El procesamiento usa `sharp` 0.35.6 (Apache-2.0, Node-API v9, versiones precompiladas compatibles con Node 24). Se verifican formato efectivo, metadatos técnicos, límite de píxeles y una sola imagen estática. Se gira según orientación EXIF y se recodifica a JPEG de hasta 768 × 768 px y 1 MiB, eliminando metadatos. [Paquete](https://www.npmjs.com/package/sharp) · [Seguridad](https://sharp.pixelplumbing.com/security/) · [API de entrada](https://sharp.pixelplumbing.com/api-constructor/)

Flutter usa `image_picker` 1.2.4, compatible con Flutter 3.47.2, Dart 3.13.2 y Android API 24. La galería se abre con el selector del sistema. Se limita el tamaño antes de transmitir bytes y la API vuelve a comprobarlo. `path_provider` 2.1.6, presente previamente como dependencia transitiva, permite localizar la caché privada. Se descarta la copia temporal del selector móvil cuando su ruta se verifica. En Android se descartan también los resultados recuperados de una actividad destruida, sin vincularlos a otra sesión. La limpieza local es de mejor esfuerzo y la API conserva solo la imagen normalizada. [Image picker](https://pub.dev/packages/image_picker/versions/1.2.4) · [Path provider](https://pub.dev/packages/path_provider/versions/2.1.6)

## Consecuencias y revisión

Se mantiene una fotografía actual por titular. La tabla privada se incluye en respaldos de PostgreSQL, por lo que el volumen de respaldo crece con las cuentas. La política de retención y eliminación de respaldos y la autorización de lectura en contextos de interacción futuros deben revisarse antes de la operación real. El contrato de M1 cubre exclusivamente al titular. Una futura adopción de objetos privados deberá documentar la migración y el control de permisos. La revisión de cambios sensibles se integrará cuando existan las verificaciones y sus eventos. GP-ID-004 calcula la completitud y mantiene la denegación social.
