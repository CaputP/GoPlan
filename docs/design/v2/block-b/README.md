# GoPlan UX/UI V2 · Bloque B — Mapa y descubrimiento
**v0.2 · Revisión Map-First (dirección aprobada; capturas nuevas por revisar) · 13/12/2026**

Continuación del Bloque A, aprobado visualmente por el usuario en la conversación. Esta carpeta complementa `docs/design/v2/`; no sustituye sus archivos. El diseño se fundamenta en `DESIGN_SYSTEM.md` del ZIP Bloque A y las reglas del SRS/decisiones vigentes del proyecto GoPlan. La geometría del isotipo se reutiliza del paquete A. Las referencias visuales son capturas del prototipo, no imágenes de una aplicación Flutter ejecutada.

## Abrir
- Abrir `prototype/standalone.html` directamente en Chrome/Edge. Todo está incorporado en el archivo; no requiere red ni instalar dependencias.
- Los archivos separados `prototype/index.html`, `styles.css`, `app.js` y `assets/` son referencia para desarrollo; mantener la estructura relativa.
- Arrastrar el mapa con el puntero, cambiar zoom o centrar; pulsar un marcador o tarjeta para abrir una vista previa compacta; ampliar con Ver Plan o deslizar hacia arriba para leer el detalle sin salir de Explorar; combinar categoría, búsqueda y filtros; expandir/contraer panel inferior. En móvil compacto, `+` es Crear Plan.
- En escritorio hay controles de escenario; en móvil usar «Escenarios» al pie (controles exclusivos de revisión, no parte del producto).

## Alcance de Codex
GP-UX-006 y GP-UX-007 (IDs propuestos): diseño de mapa y detalle. No equivale a autorizar M2/M3/M4, ni a terminar GP-ID-003 o empezar GP-ID-004. No modificar Flutter ni backend al importar referencias. No sustituir Mapbox por el SVG ni conectar servicios de producción. Mantener SRS/ADR/contratos aprobados por encima de este diseño.

La acción «Me uno» simula una solicitud pendiente, no una membresía; crear Plan, Mis planes y Perfil señalan el alcance de los siguientes bloques. No hay login real, datos personales, geolocalización, direcciones exactas, mapas reales, persistencia o peticiones externas. Los 6 planes y horarios son inventados; el catálogo contiene las 12 categorías iniciales aprobadas. Las categorías sin fixtures muestran el estado vacío. Los estados de verificación se cambian mediante control de prueba, nunca por una acción de usuario real.

Consultar `SCREEN_SPECIFICATIONS.md`, `DESIGN_SYSTEM_EXTENSION.md`, `USER_FLOWS.md`, `UI_ACCEPTANCE_CRITERIA.md` y `VALIDACION_HTML.md`. El Bloque B inicial fue aprobado; el usuario ratificó la prioridad Map-First y la revisión v0.2 conserva esa dirección. Aún falta comprobar accesibilidad, teclado, gesto multitáctil y funcionamiento nativo Android/Mapbox.
