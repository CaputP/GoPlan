# GoPlan UX/UI V2 · Bloque C — Creación, participación y chat
**v0.2 · Revisión Map-First · propuesta de revisión visual · 13/12/2026**

Continuación de los bloques A y B, aprobados visualmente en conversación. La decisión explícita del usuario de este turno aprueba 12 categorías iniciales y un catálogo administrable; el diseño C sigue pendiente de aprobación visual. Esta carpeta complementa `docs/design/v2/` sustituye las referencias B/C v0.1 en el paquete Map-First, sin alterar los ZIP originales ni el Bloque A. GP-UX-008 y GP-UX-009 son identificadores de diseño propuestos, no historias productivas aceptadas. M3/M4/M5 requieren sus propios contratos y criterios antes de programar.

## Uso
Abre `prototype/standalone.html` en Chrome/Edge. Se ejecuta sin servicios externos. En escritorio usa los botones de cuenta demo; en móvil usa el selector del pie. Crea un Plan como Alex, cambia a Dani, Explorar → marcador → vista previa → Ver Plan → Me uno, vuelve a Alex → Mis planes → Solicitudes → Aceptar. Regresa a Dani → Mis planes → Abrir chat. El acceso al código se ubica en la cabecera (icono de llave), no reemplaza Perfil. Código ficticio `GP-DEMO`: permite abrir la vista de un Plan privado, nunca entrar directamente. Usa solo textos inventados. Recargar reinicia todo.

## Archivos
- `CATEGORY_CATALOG.md`, `assets/category-catalog.json`: catálogo de referencia y decisión aprobada; JSON de ejemplo, no migración ni contrato definitivo.
- `DESIGN_SYSTEM_EXTENSION.md`, `SCREEN_SPECIFICATIONS.md`, `USER_FLOWS.md`, `UI_ACCEPTANCE_CRITERIA.md`: referencia para Codex.
- `prototype/`: fuentes y HTML autónomo. `mockups/`: capturas reales del HTML.
- `tests/`: construcción local y pruebas de navegador. `VALIDACION_HTML.md`: evidencia y límites.

## Integración futura
No copiar el simulador a Flutter como lógica de seguridad, no introducir nuevas dependencias, no cambiar stack, no implementar historias no autorizadas. El backend seguirá siendo autoridad de acceso y cupos; la simulación almacena fixtures en memoria y no constituye una barrera de seguridad. Mantener el SRS, decisiones explícitas y ADR aprobados como fuente de verdad. Antes de codificar, formalizar contratos; el Bloque B v0.2 ya comparte el catálogo ampliado; no inventar API de categorías ni datos de PostgreSQL. El prototipo no valida un servidor, Mapbox, WebSockets, FCM, login, concurrencia real ni permisos Android.
