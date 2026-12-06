# ADR-0009 — Diagnóstico de integración móvil por entorno

- **Fecha:** 2026-12-05
- **Historia:** GP-INT-001
- **Estado:** Aceptado el 6 de diciembre de 2026 por Dirección técnica tras revisar los PR #6, #7 y [#8](https://github.com/CaputP/GoPlan/pull/8).

## Contexto

La base móvil dispone de una pantalla técnica para comprobar la API. GP-INT-001 necesita verificar en Android la ruta hacia PostGIS, observar el fallo y recuperar el estado tras reiniciar el servicio aislado. La aplicación de producción excluye esta herramienta interna.

## Alternativas

1. Reutilizar `/health` y `/ready` en Flutter con resultados independientes y comprobación bajo demanda.
2. Incorporar un endpoint agregado o una herramienta de observabilidad separada.

## Decisión

Reutilizar los contratos REST con Dio y Riverpod. `GET /health` comprueba el proceso HTTP. `GET /ready` comprueba PostGIS a través del backend. La app muestra cada resultado por separado y reintenta ambos a petición. El `503` de `/ready` indica indisponibilidad. Ante un problema de transporte o de contrato, la comprobación de PostGIS queda sin verificar.

El enlace y la ruta se registran únicamente con `APP_ENV=development` o `test` en builds que permitan diagnóstico. `APP_ENV=production` y los builds release excluyen la ruta, incluido su acceso directo. Flutter se conecta solo a la URL de NestJS, que conserva la configuración de PostgreSQL.

## Consecuencias

La comprobación de integración aprovecha las rutas existentes y el rol de aplicación `goplan_app`. El reintento manual permite observar la recuperación desde el mismo proceso. La restricción aplica a la pantalla móvil. Los contratos de salud y disponibilidad del backend se documentan en su [guía](../../backend/README.md).
