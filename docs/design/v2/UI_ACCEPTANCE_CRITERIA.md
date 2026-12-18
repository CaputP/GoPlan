# Criterios de aceptación · UI V2
Estado: propuesta; verificación Flutter pendiente. Los resultados HTML no son pruebas de backend ni de QA-M1-071.

| ID | Verificación esperada |
|---|---|
| UX-A01 | Logo completo y sin fondo blanco, eslogan exacto, no decoraciones genéricas. |
| UX-A02 | 320×640, 390×844, 480×900 dp y texto escalado 1.3; scroll sin recortes, teclado no tapa acción, foco y orden lógico. |
| UX-A03 | Botón oficial Google, estados checking/loading/cancel/error/429, no nueva lógica OAuth ni selector ficticio en Flutter. |
| UX-A04 | Campos con etiquetas, errores y tamaños táctiles ≥44; contraste AA; no usar color como única señal. |
| UX-A05 | Correo Google readonly, fecha no futura, nombre/apellido/carrera límites, universidad solo habilitada, foto autorizada obligatoria, no exponer datos privados. |
| UX-A06 | Atrás y fallo guardado preservan entrada; submit único; servidor confirma perfil completo; no inventar foto ni UUID. |
| UX-A07 | Universidad/edad separadas y permisos bloqueados mientras no verificadas; mapa limitado sin datos privados; sin chat/solicitud/creación. |
| UX-A08 | Comparar capturas Flutter con mockups y criterios; QA funcional/security independiente; no marcar Done antes de aprobación, CI y evidencia reproducible. |

## Backlog de diseño (propuesto)
GP-UX-001 Alta, base V2; aceptación paleta/estilos accesibles documentados. GP-UX-002 Alta, depende 001 y autenticación actual; bienvenida adaptable y estados. GP-UX-003 Alta, depende 001 y contratos GP-ID-004; campos y catálogo sin permisos extra. GP-UX-004 Alta, depende 003 y decisiones de verificación; estados independientes. GP-UX-005 Alta, depende 001–004; prototipo navegable y capturas. Estado de las cinco: propuesta para revisión; no se crean historias ni se modifica código en GitHub.
