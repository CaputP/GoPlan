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

Dirección técnica (usuario) ratificó estas decisiones en la solicitud de correcciones de GP-BASE-001, registrada con fecha 2026-12-01. La ratificación resuelve el carácter pendiente de las propuestas del ZIP, como explica [DECISIONS.md](../DECISIONS.md). **Aceptar la arquitectura no acredita implementación, pruebas ni aceptación de GP-BASE-001.** Cada componente deberá implementarse y validarse en su historia.
