# Decisiones de arquitectura

Los ADR registran contexto, alternativas, decisión, consecuencias y evidencia. Estados: **Propuesto**, **Aceptado** o **Reemplazado**. La aceptación debe incluir fecha y fuente de revisión; un reemplazo debe enlazar el ADR sucesor.

| ADR | Título | Estado |
|---|---|---|
| [ADR-0001](ADR-0001-flutter-en-raiz.md) | Conservar Flutter en la raíz | Aceptado |
| [ADR-0002](ADR-0002-backend-nestjs-modular.md) | NestJS y TypeScript como monolito modular | Aceptado |
| [ADR-0003](ADR-0003-postgresql-postgis.md) | PostgreSQL y PostGIS | Aceptado |
| [ADR-0004](ADR-0004-mapbox-capa-servicio.md) | Mapbox mediante una capa de servicio | Aceptado |
| [ADR-0005](ADR-0005-flutter-riverpod-router-dio.md) | Flutter, Riverpod, go_router y Dio | Aceptado |
| [ADR-0006](ADR-0006-docker-compose-local.md) | Docker Compose para el entorno local | Aceptado |
| [ADR-0007](ADR-0007-websockets-fcm.md) | WebSockets para chat y FCM para notificaciones | Aceptado |
| [ADR-0008](ADR-0008-acceso-sql-y-bootstrap-postgis.md) | Acceso SQL y habilitación de PostGIS | Aceptado para GP-DB-001 |
| [ADR-0009](ADR-0009-diagnostico-integracion-movil.md) | Diagnóstico de integración móvil por entorno | Aceptado para GP-INT-001 |
| [ADR-0010](ADR-0010-migraciones-formales.md) | Migraciones formales de PostgreSQL | Decisión aceptada · implementación pendiente |
| [ADR-0011](ADR-0011-sesiones-opacas.md) | Sesiones propias opacas en PostgreSQL | Decisión aceptada · implementación pendiente |
| [ADR-0012](ADR-0012-proteccion-replay-oauth.md) | Desafíos de un solo uso para Google Sign-In en Android | Aceptado · QA-M1-071 confirmado en desarrollo controlado |
| [ADR-0013](ADR-0013-fotografias-privadas-perfil.md) | Fotografías privadas del perfil | Aceptado para el MVP |
| [ADR-0014](ADR-0014-verificacion-universitaria-otp.md) | Verificación universitaria, OTP y renovación | Aceptado para desarrollo y pruebas sintéticas de GP-ID-005 · Producción pendiente |

Dirección técnica ratificó los ADR-0001 a ADR-0007 en la solicitud de correcciones de GP-BASE-001 del 1 de diciembre de 2026. El [registro de decisiones](../DECISIONS.md) recoge la ratificación. La implementación y su evidencia se registran por historia.

Para ADR-0010 y ADR-0011, el paquete documental de M1 registra la ratificación en conversación de Dirección. Los registros se prepararon el 7 de diciembre de 2026. La fecha exacta de ratificación queda sin verificar. [Procedencia y alcance](../design/m1/README.md#procedencia)
