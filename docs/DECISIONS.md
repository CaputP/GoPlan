# GoPlan — Registro de decisiones

Historia: **GP-BASE-001** · Actualización: **2026-12-01**.

Se distingue autorización del usuario, evidencia del código y propuestas pendientes. Una propuesta no se convierte en decisión aceptada por aparecer en una plantilla.

| Decisión o referencia | Estado y evidencia | Consecuencia |
|---|---|---|
| Nombre GoPlan; piloto en Cusco | Referencia de producto del ZIP y contexto del usuario | Orienta requisitos y marca |
| Mantener Flutter en la raíz | Autorizado por el usuario; `pubspec.yaml` y `lib/main.dart` confirman la base Flutter existente | No mover ni recrear la app en GP-BASE-001 |
| Registrar la justificación de esa estructura | [ADR-0001](adr/ADR-0001-flutter-en-raiz.md): **Propuesto**, pendiente de revisión | No afirmar aceptación formal del ADR |
| Plan como unidad central y mapa para descubrirlo | El ZIP lo registra como aprobado conceptualmente | Requiere requisitos y criterios verificables antes de implementar |
| Riverpod, go_router y Dio | Stack de referencia del ZIP; no declarados en el `pubspec.yaml` inspeccionado | Verificar compatibilidad y documentar su incorporación en un PR posterior |
| Mapbox y PostgreSQL/PostGIS | Propuestas técnicas seleccionadas según `GoPlan-Setup/templates/DECISIONS.md`; ADR pendiente | No afirmar aprobación definitiva ni instalación |
| NestJS/TypeScript como monolito modular | Propuesta técnica seleccionada en la misma plantilla; ADR pendiente | `backend/` es estructura prevista, no servicio existente |
| WebSockets, FCM y Docker/Compose | Referencia arquitectónica del ZIP; sin implementación acreditada en esta historia | Incorporación incremental con configuración, contratos y validaciones |
| `infrastructure/` para Compose y base geoespacial | Propuesta de organización de GP-BASE-001 | No generar infraestructura en esta historia |

## Contradicciones y pendientes

`GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md` llama al stack «arquitectura técnica base», mientras `GoPlan-Setup/templates/DECISIONS.md` condiciona las decisiones técnicas a ADR validados. Se registra el stack como referencia y se mantienen Mapbox/PostGIS y NestJS pendientes de esa validación. No hay ADR aceptados dentro del paquete.

Las reglas del paquete incluyen universitarios verificados mayores de 18 años, privacidad de ubicaciones, códigos sin aprobación automática y cupos que **excluyen al creador**. Deben trazarse a requisitos y contratos; el contador Flutter no constituye evidencia de su cumplimiento. Cualquier implementación anterior que cuente al creador entre esos cupos necesita reconciliación explícita y no debe copiarse como contrato vigente.

## Control de cambios

Prioridad de fuentes declarada por el paquete: decisiones explícitas del usuario y SRS vigente → ADR/contratos aprobados → repositorio y pruebas → Figma → tablero. Si falta una fuente, registrar la ausencia. El paquete no contiene el SRS vigente.

Cada cambio de stack, alcance o regla de seguridad debe aportar un ADR con alternativas, consecuencias, migración y evidencia. Cambiar su estado a **Aceptado** exige registrar la revisión y su referencia verificable; GP-BASE-001 no presume esa aceptación.
