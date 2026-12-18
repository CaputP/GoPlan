# Validación del prototipo C · Map-First

Se ejecutaron las pruebas de navegador de la revisión v0.2.

- 12 categorías, campos obligatorios, alta de Plan público y creador fuera de cupos
- Dos solicitudes pendientes no consumen cupos; solo una aceptación, sin sobrecupo, rechazo visible
- Chat circunscrito a membresía aceptada; mensaje visible al creador; rechazo no habilita chat
- Plan privado fuera de explorar; código no concede membresía; ubicación privada solo aceptados con autorización revocable
- Cuenta pendiente: no crear, solicitar, código, chat ni identidades/ubicación exacta
- Retiro de solicitud y nuevo intento (propuesta de interacción)
- Explorar público integrado con mapa, vista previa, detalle y solicitud sin perder la escena
- Viewport 320×640: sin desbordamiento horizontal y CTA visible
- Viewport 390×844: sin desbordamiento horizontal y CTA visible
- Viewport 480×900: sin desbordamiento horizontal y CTA visible
- Sin errores JavaScript ni solicitudes HTTP(S) observadas

**11/11 comprobaciones agrupadas**, 0 errores JavaScript y 0 solicitudes HTTP(S) observadas.

Reproducir: `python tests/build_standalone.py` y `python tests/test_prototype.py`, con Python, Playwright y Chromium (`CHROMIUM_PATH` opcional). Render `set_content`, no ejecución Android/Flutter/Mapbox ni pruebas de concurrencia real.
