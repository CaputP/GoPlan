# ADR-0008 — Acceso SQL y habilitación de PostGIS

- **Fecha:** 2026-12-05
- **Historia:** GP-DB-001
- **Estado:** Aceptado por Dirección técnica para la base geoespacial de GP-DB-001 tras revisar el PR #5.

## Contexto

El [ADR-0003](ADR-0003-postgresql-postgis.md) establece PostgreSQL y PostGIS. Esta historia necesita una conexión real desde NestJS, validar la extensión y conservar datos tras un reinicio. El esquema del producto corresponde a historias posteriores.

## Alternativas

1. Cliente `pg` con un pool compartido, consultas parametrizadas y SQL versionado para la preparación inicial.
2. Cliente `pg` con un gestor de migraciones como dependencia desde el inicio.
3. Un ORM que gestione acceso a datos y migraciones.

## Decisión

Usar `pg` en un módulo NestJS con un único pool. Para esta etapa, versionar el SQL de habilitación de PostGIS y preparación del rol de aplicación en `infrastructure/`. La imagen ejecuta la inicialización al crear un volumen. En volúmenes inicializados, un operador puede ejecutar el SQL de forma explícita e idempotente. La API usa un rol separado del administrador. Su arranque y sus comprobaciones HTTP no ejecutan DDL.

`GET /health` conserva el contrato de proceso. `GET /ready` ejecuta una consulta real que requiere PostGIS y devuelve `503` si la base no está disponible, aún no está configurada o carece de la extensión. El pool aplica tiempos máximos de conexión y consulta y se cierra con NestJS. En producción el backend exige el bloque completo `DB_*` al arrancar. En desarrollo y pruebas se puede omitir el bloque entero.

## Consecuencias

- La configuración local queda reproducible sin incorporar un ORM antes de definir el esquema. Las credenciales se suministran por entorno. La app debe parametrizar valores en futuras consultas SQL.
- Antes de introducir tablas del producto se debe evaluar, documentar y acordar un mecanismo formal de migraciones con historial aplicado, coordinación entre despliegues y estrategia de recuperación.
- La evidencia de conexión, indisponibilidad, recuperación y persistencia se registra en [PROJECT_STATUS.md](../PROJECT_STATUS.md#gp-db-001).
