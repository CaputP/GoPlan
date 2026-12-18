# Criterios de aceptación — diseño C (propuesta)

| ID propuesto | Criterio | Evidencia HTML | Validación productiva pendiente |
|---|---|---|---|
| UX-C01 | Catálogo con 12 categorías y título libre | Sí | Catálogo único backend, actualización dinámica en mapa y creación |
| UX-C02 | Campos obligatorios y pasos de creación; creador excluido de cupos | Sí | Validaciones REST, fechas/zonas reales, persistencia, permisos |
| UX-C03 | Solicitud pendiente no incrementa cupos | Sí | Dos usuarios y concurrencia real |
| UX-C04 | Solo creador acepta/rechaza, no sobrecupo | Sí, secuencial | Transacciones y conflictos simultáneos |
| UX-C05 | Código habilita vista pero no membresía; Plan privado fuera de Explorar | Sí | Contrato, secretos, rate limits y filtrado espacial server-side |
| UX-C06 | Ubicación exacta privada solo aceptados con autorización expresa | Sí, visibilidad simulada | Payload REST/WS, revocación, moderación y privacidad |
| UX-C07 | Chat grupal exclusivo para miembros y creador | Sí | REST/WS, permisos, pérdida de membresía, errores, bloqueo/reportes |
| UX-C08 | CTA accesible, pantalla sin desbordamiento a 320/390/480 | Sí, revisión HTML básica | Flutter real, teclado, SafeArea, escala de texto, lector de pantalla |
| UX-C10 | Explorar conserva mapa al abrir vista previa y detalle; catálogo sincronizado con B | Sí | Mantener una única escena Mapbox y estados compartidos; filtros y accesibilidad según B |
| UX-C09 | Cuenta pendiente no realiza acciones sociales | Sí | Revalidar en cada endpoint y socket |

Finalizar/cancelar Plan, reportar/bloquear, perfil y ajustes no se consideran resueltos. Los contratos M3/M4/M5/M6 y la aprobación de Dirección siguen pendientes. No marcar Done ni reportar avance productivo por esta evidencia HTML.
