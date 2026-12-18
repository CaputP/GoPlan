# GoPlan V2 — Revisión Map-First v0.2
**Fecha:** 13/12/2026 · **Estado:** dirección visual ratificada por el usuario; prototipos HTML comprobados, revisión visual final pendiente.

## Decisión
«El mapa debe ser protagonista al 100». Exploración geográfica es el contexto persistente de descubrimiento. No se implementa un listado de pantalla completa ni un detalle independiente al seleccionar un Plan público desde Explorar. Esta decisión de UX complementa el SRS y no altera el stack, permisos ni contratos de negocio aprobados.

- Inicio de Explorar: mapa amplio con panel de listado compacto.
- Toque de marcador o tarjeta: centrar selección, mostrar título, categoría, cupos y metadatos breves en panel compacto.
- Ver Plan o arrastre hacia arriba: detalle ampliado en el mismo panel, mapa visible, CTA Me uno anclado cuando el usuario puede solicitar.
- Reducir o cerrar: vista previa o mapa amplio. Mantener filtros. No solicitar automáticamente al seleccionar.
- Pantallas completas para crear, gestionar solicitudes, chat y vistas autorizadas de invitación privada. No reemplazar Perfil en la navegación principal.
- Catálogo: 12 categorías iniciales aprobadas en conversación. Administrable, claves estables; títulos de Plan libres. Fuente de referencia `block-c/assets/category-catalog.json` (no contrato ni migración).
- Cupos: creador excluido. Solicitudes pendientes no consumen cupos. No revelar ubicación privada exacta salvo miembros aceptados con autorización del creador. Plan privado no aparece en mapa general. La cuenta pendiente no puede realizar acciones sociales.

## Criterios técnicos para Flutter
Una escena Mapbox por Explorar, detrás del adaptador aprobado; preservar cámara y selección entre estados del panel. Adaptar el espacio visible y el padding de cámara a la altura del panel; no usar coordenadas de las ilustraciones. Panel accesible con gesto y botones equivalentes, scroll interno, CTA visible, SafeArea y teclado. Revalidar autorización y capacidad en backend; no copiar la simulación en memoria como seguridad. Probar 320×640, 390×844, 480×900 y dispositivos reales; verificar accesibilidad, clusters, gestos multitáctiles, atribución, rendimiento, concurrencia, pérdida de red, datos privados y permisos.

## Alcance de la entrega
`block-b/` conserva filtros avanzados, estados auxiliares y selección; `block-c/` integra el mapa con creación, solicitudes, aprobación y chat simulados. Los prototipos son autónomos y sus fixtures no son compartidos entre archivos. C no incluye todos los filtros avanzados de B; B es referencia para esos estados. Los archivos v0.2 sustituyen el diseño B/C v0.1; Bloque A se conserva intacto.

No se registra una nueva GP-DEC numérica sin reconciliar el registro oficial. GP-UX-006/007/008/009 son IDs de diseño propuestos. No autoriza implementación de M2–M5, ni modifica GP-ID-003/004. No se han modificado GitHub, Figma ni Flutter. La finalización/cancelación de planes, privacidad/moderación detallada y Bloque D siguen pendientes.
