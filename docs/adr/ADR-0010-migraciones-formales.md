# ADR-0010 — Migraciones formales de PostgreSQL

- Historia: GP-TECH-001 / GP-DB-002 (candidata).
- Estado: decisión de arquitectura aceptada expresamente por el usuario en conversación de Dirección; registro preparado el 2026-12-07, pendiente de incorporación en GitHub. No implica implementación ni aceptación de todos los detalles derivados.
- Antecedente: ADR-0008; D03 §8, D04 §7, D06 §§4, 11 y D07 §3.

## Contexto

La base existente usa PostgreSQL/PostGIS, pg y bootstrap SQL. ADR-0008 exige un mecanismo formal antes de crear tablas de producto. Debe preservar bases existentes y separar permisos DDL de la API.

## Alternativas

1. Migrador propio con historial, bloqueo y recuperación: más mantenimiento y riesgo.
2. node-pg-migrate con SQL versionado: compatible con el enfoque SQL existente, candidato elegido sujeto a comprobación técnica.
3. ORM integral: introduce un cambio de stack no justificado para el MVP.

## Decisión aceptada

Adoptar node-pg-migrate, SQL versionado y rol de migración separado del rol de ejecución. Mantener pg y PostGIS. No introducir ORM ni ejecutar DDL al arrancar NestJS. GP-DB-002 será una entrega habilitante sin tablas de negocio.

## Diseño derivado para revisión

Ejecución explícita por operador/CI, historial, locking, transacciones compatibles, archivos ordenados e inmutables después de aplicación. Rol migrador no superusuario, API con grants mínimos y sin acceso de escritura al historial. Esquema y search_path controlados. No modificar bootstrap aplicado como sustituto de migración. Definir detección de divergencia (no asumir que la herramienta provee checksum), readiness del esquema, manejo de fallos y recuperación. Verificar compatibilidad exacta de librería con la base real y lockfile antes de instalar. Si no es compatible, detener y revisar ADR.

## Consecuencias

Se necesita proceso de despliegue explícito y credenciales separadas. Preferir cambios compatibles y corrección hacia adelante; copia/restauración comprobada antes de cambios destructivos. No borrar volúmenes existentes. Validar QA-M1-001–008 y 070 en entorno aislado, ajustados al incremento sin endpoints de negocio. Registrar evidencia en PR y PROJECT_STATUS.md. No aplicar tablas de identidad hasta aceptación de GP-DB-002 y habilitación parcial M1.

## Procedencia y ajustes editoriales de integración

Fuente: `GoPlan_M1_Paquete_Documental_v0.1.zip`, entrada `adr/ADR-0010-migraciones-formales.md`; instrucciones de consolidación: `LEEME_CODEX.md`. Incorporación documental del 2026-12-07, sin sustituir D02 integrado.

[SRS vigente](../requirements/SRS.md) · [SDD](../design/m1/SDD.md) · [D04](../design/m1/DATA_MODEL.md) · [D05](../design/m1/API_CONTRACTS.md) · [D06](../design/m1/TEST_PLAN.md) · [D07](../design/m1/IMPLEMENTATION_BACKLOG.md) · [ADR-0008](ADR-0008-acceso-sql-y-bootstrap-postgis.md) · [Estado](../PROJECT_STATUS.md)

Se conserva el estado aceptado y la fecha de preparación 2026-12-07 indicados por el paquete; no se inventa una fecha distinta de aprobación. La aceptación se limita a la decisión expresa: el diseño derivado requiere revisión. Este registro documental no habilita GP-DB-002 ni GP-ID-002–008, no instala herramientas ni aplica migraciones.

Se conservan las puertas G0–G4 de D07: integrar documentos no autoriza implementación ni datos reales y no cierra GP-REQ-001, GP-TECH-001 ni M0/M1. Los comentarios sobre futuras entregas reflejan la secuencia de elaboración original; los enlaces anteriores señalan sus documentos complementarios en esta consolidación.

## Implementación de GP-DB-002 en revisión

G1 fue autorizada para esta historia. La versión fijada `9.0.1` usa el historial de `node-pg-migrate` con nombres que incluyen el checksum. Un bloqueo de sesión cubre la verificación del historial y la ejecución. El operador aprovisiona los esquemas de manera explícita tras el bootstrap y ejecuta las migraciones con una cuenta distinta de la API. `/ready` continúa comprobando PostGIS; la disponibilidad del esquema de producto se abordará con GP-ID-002. [Operación y recuperación](../../backend/README.md#migraciones-de-postgresql) · [Evidencia](../PROJECT_STATUS.md#gp-db-002)
