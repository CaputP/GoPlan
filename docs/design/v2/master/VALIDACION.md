# Validación del prototipo maestro
13/12/2026 — Chromium mediante Playwright, HTML autocontenido cargado con `page.set_content` porque el contenedor bloquea navegación `file://`. No se verificó apertura directa del archivo en Chrome/Edge del usuario.

- Escritorio 1000×930: recorrido integrado aprobado: registro de Alex, solicitudes de verificación, mapa limitado, aprobación por control de prueba, publicación de actividad, solicitud de Dani, aceptación por Alex, mensaje en chat, inicio simulado, finalización, historial, retiro del mapa, logout y nuevo acceso. Sin errores JavaScript, errores de consola ni solicitudes HTTP(S) observados.
- 320×640, 390×844, 480×900: recorridos de acceso, perfil, mapa limitado, verificación de prueba desde perfil y retorno al mapa con otro actor; sin desbordamiento horizontal del documento ni errores JavaScript. No sustituye pruebas de teclado, lectores de pantalla y gestos nativos.
- `preview.png`: captura real del escritorio en la vista de mapa al final del recorrido.

Reproducción: Python + Playwright, Chromium instalado en `/usr/bin/chromium` (ajustar ejecutable a entorno local); ejecutar `python tests/test_integrated.py` y `python tests/test_responsive.py` desde `master/`. Para reconstruir HTML: `python prototype/build.py`. Las pruebas previas de los bloques se conservan separadas; no se volvieron a ejecutar todas en esta integración.
