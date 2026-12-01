# ADR-0004 — Mapbox desacoplado mediante una capa de servicio

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

El mapa permite descubrir Planes. El proveedor cartográfico no debe determinar las reglas de negocio ni ser la fuente de verdad de los datos espaciales. La elección de Mapbox pendiente en el ZIP ha sido ratificada.

## Alternativas

- Mapbox detrás de una capa de servicio.
- Mapbox integrado directamente en las pantallas y el dominio.
- Otro proveedor de mapas detrás de una interfaz equivalente.

## Decisión

Usar **Mapbox desacoplado mediante una capa de servicio**. Aislar la interacción con el proveedor para que las reglas de Planes y la lógica espacial propia no dependan de sus tipos y llamadas. Los contratos y la selección concreta del SDK se definirán al implementar mapas.

## Consecuencias y validación posterior

- La capa añade código de adaptación, pero permite probar reglas y evaluar un reemplazo sin extender el acoplamiento por la app.
- Antes de integrar: comprobar compatibilidad del SDK, configuración de tokens, condiciones de uso y costos vigentes. Este ADR no fija precios ni afirma que se hayan verificado.
- Probar adaptación, fallos de red y filtros de privacidad; el cliente no deberá recibir coordenadas privadas fuera del flujo autorizado.
- Cambiar de proveedor requerirá ADR sucesor y validación de la implementación de la interfaz.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «Mapbox desacoplado mediante una capa de servicio». La decisión está aceptada; el mapa y su integración permanecen pendientes de implementación y pruebas. No implica aceptación de la historia.
