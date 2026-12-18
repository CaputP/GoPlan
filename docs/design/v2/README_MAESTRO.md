# GoPlan — UX/UI V2 · Paquete maestro v0.3
**Fecha:** 13/12/2026 (America/Lima). **Estado:** bloques A, B, C y D aprobados visualmente por el usuario. Integración HTML candidata a revisión final. No es implementación Flutter ni autorización de historias funcionales.

## Entrada
- Abrir `master/prototype/standalone.html` en un navegador local. Todo el HTML está autocontenido; usar datos ficticios. No Google, Mapbox, FCM, servicios de red ni persistencia. Los tres módulos de diseño comparten el estado de demostración mediante una capa de integración; el módulo de participación es la fuente de Planes, membresías, solicitudes y chat de la demo.
- Leer `DESIGN_SYSTEM.md` y los documentos específicos del bloque antes de implementar una historia.
- Los README históricos pueden indicar una aprobación pendiente o un estado previo: se conservan como evidencia de la entrega original. Esta portada actualiza su estado visual, no los permisos ni los requisitos.

## Orden de autoridad
Decisiones explícitas del usuario y SRS vigente > ADR/contratos aprobados > código/pruebas reales > diseños. El paquete no sustituye el SRS ni los contratos del repositorio. No asigna nuevos IDs GP-DEC sin reconciliar el registro oficial. No cambia la arquitectura Flutter/NestJS/PostgreSQL/PostGIS/Mapbox. El prototipo es una referencia visual, no código de producción ni un modelo de seguridad.

| Bloque | Referencia | Alcance | Estado |
|---|---|---|---|
| A | `SCREEN_SPECIFICATIONS.md`, `USER_FLOWS.md`, `mockups/` | Bienvenida, Google, perfil inicial, universidad, verificaciones | Aprobado visualmente |
| B | `block-b/`, `MAP_FIRST_REVISION.md` | Explorar, filtros, selección y detalle sobre el mapa | Aprobado visualmente v0.2 |
| C | `block-c/`, `MAP_FIRST_REVISION.md` | Creación, participación, código, gestión, chat | Aprobado visualmente v0.2 |
| D | `block-d/` | Perfil, verificaciones, historial, ajustes, seguridad | Aprobado visualmente |
| Maestro | `master/` | Recorrido único con datos compartidos de prueba | Integración verificada en navegador, revisión visual del usuario pendiente |

## Decisiones visuales y de producto ratificadas
- Mapa protagonista de Explorar: vista amplia, tarjeta compacta de selección, detalle ampliado sobre el mismo mapa. La selección no envía solicitud automáticamente. Pantallas completas para creación, solicitudes, chat y cuenta.
- Catálogo administrable de 12 categorías, claves estables y actividades de título libre. `block-c/assets/category-catalog.json` es referencia de UX, no migración; los filtros avanzados del Bloque B conservan su referencia independiente.
- Registro dividido en datos personales y universitarios; Google personal o institucional, verificaciones separadas. Las dos aprobaciones y el perfil completo son requisito de acceso social. Los controles de revisión fuera de la app son solo fixtures; no debe implementarse una autoaprobación en Flutter.
- Creador no ocupa cupos; solicitudes pendientes no consumen cupos; código de Plan privado no concede membresía; ubicación privada exacta únicamente a miembros aceptados con autorización expresa.

## Criterios y pendientes
- Integración: probar bienvenida → perfil → mapa limitado → aprobaciones por control de revisión → crear Plan → cambio de actor → solicitud → aprobación → chat → inicio de actividad simulado → finalizar → historial → salir y reingresar. Un Plan completado desaparece del mapa de la demo.
- Los módulos originales continúan como referencias de detalle. La integración usa el mapa de C; no incorpora todos los filtros avanzados de B ni todos los escenarios de revisión aislados. Bloqueo/reportes y preferencias son simulaciones, sin política productiva; finalización por creador después del inicio es propuesta visual, no regla aprobada del servidor. No se certifica asistencia. Los efectos de cambios sensibles, menores/rechazados/vencidos, membresías y retención siguen sujetos a contrato.
- Mantener SVG del isotipo del repositorio y tokens V2. Falta el activo oficial Google y validación de fuentes, SafeArea, teclado, accesibilidad, gestos, Mapbox y seguridad de backend Android. El HTML utiliza fallback de tipografía local si Inter no está instalada.
- Pruebas del maestro: ver `master/VALIDACION.md`. No contabilizar estos resultados como QA-M1-071 ni CI.
