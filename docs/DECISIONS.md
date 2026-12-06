# GoPlan — Registro de decisiones

Actualización: **2026-12-06**.

Dirección técnica (usuario) ratificó las decisiones base en la solicitud de correcciones de GP-BASE-001. Se registran como **aceptadas**, separando su aprobación arquitectónica del estado del código. La ratificación no acepta la historia, no acredita funcionalidades ni sustituye las validaciones posteriores.

| Decisión o referencia | Estado y evidencia | Consecuencia |
|---|---|---|
| Nombre GoPlan; piloto en Cusco | Referencia de producto del ZIP y contexto del usuario | Orienta requisitos y marca |
| Mantener Flutter en la raíz | Aceptada por Dirección técnica en la solicitud de correcciones | [ADR-0001](adr/ADR-0001-flutter-en-raiz.md); conservar rutas actuales |
| Plan como unidad central y mapa para descubrirlo | El ZIP lo registra como aprobado conceptualmente | Requiere requisitos y criterios verificables antes de implementar |
| NestJS + TypeScript como monolito modular | Aceptada por ratificación explícita del usuario | [ADR-0002](adr/ADR-0002-backend-nestjs-modular.md); backend pendiente de implementación |
| PostgreSQL + PostGIS | Aceptada por ratificación explícita del usuario | [ADR-0003](adr/ADR-0003-postgresql-postgis.md); esquema y migraciones posteriores |
| Acceso `pg` y SQL de preparación de PostGIS | Aceptada para GP-DB-001 tras revisión del PR #5 | [ADR-0008](adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md); acordar migraciones formales antes de añadir tablas del producto |
| Mapbox desacoplado mediante una capa de servicio | Aceptada por ratificación explícita del usuario | [ADR-0004](adr/ADR-0004-mapbox-capa-servicio.md); integración pendiente |
| Flutter + Riverpod + go_router + Dio | Aceptada por ratificación explícita del usuario | [ADR-0005](adr/ADR-0005-flutter-riverpod-router-dio.md); la base Flutter existente no acredita los paquetes integrados |
| Diagnóstico móvil de `/health` y `/ready` limitado por entorno | Aceptada para GP-INT-001 por Dirección técnica tras revisar los PR #6, #7 y #8 | [ADR-0009](adr/ADR-0009-diagnostico-integracion-movil.md); [evidencia de Android y PostGIS](PROJECT_STATUS.md#gp-int-001) |
| Docker Compose para el entorno local | Aceptada por ratificación explícita del usuario | [ADR-0006](adr/ADR-0006-docker-compose-local.md); sin decisión implícita de hosting |
| WebSockets para chat y Firebase Cloud Messaging para notificaciones | Aceptada por ratificación explícita del usuario | [ADR-0007](adr/ADR-0007-websockets-fcm.md); contratos y pruebas posteriores |
| `backend/` e `infrastructure/` como ubicaciones futuras | Organización documentada en GP-BASE-001 | Sin generar componentes en esta historia; configuración independiente de Dart |

## Reconciliación del ZIP y la ratificación

`GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md` describía una «arquitectura técnica base», pero `GoPlan-Setup/templates/DECISIONS.md` mantenía Mapbox/PostGIS y NestJS como propuestas con ADR pendiente. La primera documentación de GP-BASE-001 reflejó esa falta de aceptación acreditada.

La solicitud posterior del usuario resuelve el conflicto al ordenar registrar las seis decisiones base, con su contenido explícito recogido en ADR-0002 a ADR-0007, y ratificar Flutter en la raíz mediante ADR-0001. Se cambia el estado por esa nueva evidencia; no se atribuye retrospectivamente una aprobación al ZIP.

La aceptación se limita a las decisiones enumeradas. Versiones, contratos API, eventos, esquemas, implementación de la configuración, despliegue y validaciones siguen pendientes de sus historias. REST permanece como referencia del paquete para futuros contratos, sin añadirlo a las seis decisiones ratificadas. No se introducen microservicios, Redis ni proveedores adicionales por inferencia.

## Reglas de producto y trazabilidad

Se conservan los requisitos e IDs existentes. Las reglas del paquete incluyen universitarios verificados mayores de 18 años, privacidad de ubicaciones, códigos sin aprobación automática, solicitudes separadas de membresías y cupos que **excluyen al creador**. El contador Flutter no acredita su cumplimiento. Cualquier contrato previo incompatible requiere reconciliación explícita antes de reutilizarlo.

La ratificación del stack no modifica alcance, requisitos ni Definition of Done. No se renumeran historias ni se marcan hitos como completados por aceptar estos ADR.

En GP-REQ-001 se detectó que `REF-01` usa «mayores de 18 años» y `GP-ID-001` se refiere a «mayoría de edad». Dirección técnica debe precisar el límite de elegibilidad y la evidencia aceptada antes de convertir esa referencia en criterios de registro. La comparación con el SRS anterior queda pendiente de localizarlo. [Fuentes y matriz](requirements/README.md#búsqueda-del-srsers-original)

## Control de cambios

Prioridad de fuentes declarada por el paquete: decisiones explícitas del usuario y SRS vigente → ADR/contratos aprobados → repositorio y pruebas → Figma → tablero. Si falta una fuente, registrar la ausencia. El paquete no contiene el SRS vigente.

Cada cambio posterior de stack, alcance o seguridad deberá registrar contexto, alternativas, consecuencias, migración y evidencia. Un ADR que sustituya una decisión aceptada debe enlazarla y actualizar su estado. Las pruebas y la aceptación de historias se registran por separado, con resultados verificables.
