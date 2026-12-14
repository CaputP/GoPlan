# Criterios de aceptación visual y funcional propuestos

## Diseño (GP-UX-006/007)
- [x] Dirección ratifica Map-First; catálogo inicial de 12 categorías y su administración dinámica aprobados en conversación.
- [ ] Revisión visual del incremento v0.2 por el usuario.
- [x] Explorar empieza con mapa amplio; toque de marcador/tarjeta abre vista previa, sin enviar solicitud; Ver Plan/arrastre abre detalle en el mismo mapa. El mapa permanece visible a 320/390/480, CTA accesible y panel con scroll interno.
- [x] Identidad V2 de Bloque A conservada; isotipo reutilizado. Capturas y código editables incluidos.
- [x] HTML renderizado en 320×640, 390×844 y 480×900 sin scroll horizontal de página; chips permiten desplazamiento horizontal local.
- [x] Filtros, zoom, paneo con puntero, selección, panel, detalle, solicitud simulada y recuperación validados por script.
- [x] En escenario limitado no se muestran identidades ni lugares exactos en detalle; crear y solicitar ingreso están bloqueados en UI. No hay Plan privado en el conjunto de fixtures.
- [x] Capacidad mantiene T−A; confirmar solicitud no cambia cupos y no hay ingreso automático.
- [ ] Pruebas de escala tipográfica, navegación con lector de pantalla, objetivos táctiles, teclado y gestos Android. Verificar todos los contrastes; no declarar cumplimiento de accesibilidad todavía.

## Implementación futura (fuera del alcance de esta aprobación)
- [ ] Mapbox real integrado por adaptador, PostGIS y contrato REST aprobado; atribución, clusters y permisos de ubicación. Pruebas de zoom/gestos, carga, fallos, viewport y rendimiento.
- [ ] Denegación de servidor, filtrado y proyección pública de datos; Plan privado ausente de mapa/API pública; no coordenadas exactas privadas; restricciones verificadas con pruebas de backend y cliente.
- [ ] Pruebas de participación concurrente, capacidad y membresía separada (M4). Moderación, reportes y bloqueos según sus historias.
- [ ] Validación comparativa Flutter con prototipo aprobado; pruebas y CI según DoD. No marcar GP-ID-003/004 ni M2/M3/M4 Done a partir de diseño.
