# ADR-0003 — PostgreSQL y PostGIS

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

Los Planes necesitan persistencia y consultas geoespaciales propias. La propuesta del ZIP queda ratificada, sin que ello implique que exista una base configurada o un esquema definitivo.

## Alternativas

- PostgreSQL con PostGIS para datos relacionales y espaciales.
- PostgreSQL sin extensión espacial, resolviendo las consultas en la aplicación.
- Otra base de datos y un servicio geoespacial separado.

## Decisión

Usar **PostgreSQL + PostGIS**. Mantener los datos y la lógica espacial del producto independientes del proveedor cartográfico. El modelo deberá diferenciar Plan, solicitud de ingreso y membresía, respetando los requisitos vigentes; este ADR no fija todavía tablas, campos ni migraciones.

## Consecuencias y validación posterior

- Será necesario gestionar migraciones, índices espaciales, respaldos y restauración.
- La API deberá aplicar autorización antes de entregar ubicaciones privadas; elegir PostGIS no acredita ese control.
- En la historia correspondiente: verificar compatibilidad de versiones, extensión habilitada, migraciones reproducibles y consultas espaciales. Probar privacidad, integridad y cupos concurrentes según los contratos.
- Una sustitución requerirá ADR sucesor, migración verificable y estrategia de reversión de datos.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «PostgreSQL + PostGIS». Resuelve la aprobación pendiente registrada en el ZIP. Esta aceptación no acredita base operativa ni acepta la historia.
