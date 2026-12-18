# GoPlan — UX/UI V2 · Bloque A
Entrega de diseño para revisión, NO autorización de implementación. Abrir `prototype/index.html` en Chromium/Edge/Chrome después de extraer el ZIP completo. Alternativamente usar el HTML autónomo entregado aparte. En escritorio aparecen navegación de revisión y escenarios; en móvil se recorre el flujo normal. Ninguna pantalla autentica con Google, usa API, guarda datos o publica nada. Usa solo fixtures; no introduzcas datos reales. No pedir contraseña ni Client Secret. CSP bloquea conexiones y formularios externos. Reiniciar elimina estado local en memoria.

## Archivos
- DESIGN_SYSTEM.md, SCREEN_SPECIFICATIONS.md, USER_FLOWS.md, UI_ACCEPTANCE_CRITERIA.md.
- prototype/ (HTML, CSS, JS), assets/ (isotipo derivado del SVG del repositorio), mockups/ (capturas de la demo).
- REFERENCIA_GOOGLE.md indica el recurso oficial pendiente; G de texto es temporal.

## Para Codex, solo después de aprobación visual y autorización de historia
Copiar `docs/design/v2/` respetando los docs vigentes. Leer las cuatro especificaciones. No implementar HTML en producción; trasladar composición a Flutter, Riverpod/go_router existentes. No cambiar AuthService, sesiones, nonce, verificadores, contratos ni dependencias por motivos visuales. GP-ID-003: limitar a welcome UI y comprobar regresiones; GP-ID-004: solo cuando se autorice y se resuelvan reglas de foto/catálogo. Verificar estado real Git antes de empezar. No crear PR/merge ni marcar Done sin revisión. Capturas de referencia son sintéticas; no usar nombres/IDs de ejemplo como catálogo real. Resolver activo oficial Google y probar SafeArea/teclado/escala en Android. No implementar verificaciones en GP-ID-004 ni ampliar alcance.

## Validación reproducible
Abrir `prototype/standalone.html` directamente en un navegador permitido. `VALIDACION_HTML.md` registra las comprobaciones. Si se dispone de Python, Playwright y Chromium, ejecutar `python tests/test_prototype.py` desde esta carpeta (establecer CHROMIUM_PATH con la ruta local si difiere). El test renderiza el HTML autónomo en memoria; no abre Google ni el backend.
