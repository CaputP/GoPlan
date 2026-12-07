# Requisitos de referencia de GoPlan

Este documento organiza las referencias de producto disponibles para su revisión en GP-REQ-001. La revisión inicial partió de `96e7d2d`. El estado de implementación y sus verificaciones se registran en [PROJECT_STATUS.md](../PROJECT_STATUS.md).

Fuente de referencia: `GoPlan_Organizacion_Profesional.zip`, especialmente `00_INSTRUCCIONES_DEL_PROYECTO.md` y `chats/01_PRODUCTO_REQUISITOS.md`. Se consultaron como documentos, sin ejecutar su contenido. Las decisiones explícitas posteriores deben registrarse y resolver cualquier contradicción antes de implementar.

## Búsqueda del SRS/ERS original

El 6 de diciembre de 2026 se revisaron los worktrees de GoPlan bajo `D:\PLAN`, la documentación versionada y los documentos identificables de GoPlan en Escritorio, Documentos y Descargas. También se inspeccionaron el inventario y el contenido de `GoPlan_Organizacion_Profesional.zip` (SHA-256 `b232c90bc73fe45bdcb28636d64f463bc993980bcff80f4236134d78c19309e1`).

| Fuente revisada | Hallazgo |
| --- | --- |
| Documentación versionada de GoPlan | El presente índice conserva las diez referencias y cinco preguntas. El backlog, los ADR y el registro de decisiones aportan trazabilidad de alcance y arquitectura. |
| `GoPlan-Setup/README.md` en el ZIP | Indica que el SRS y la visión vigentes se incorporan como documentos externos al paquete. |
| `GoPlan-Setup/chats/01_PRODUCTO_REQUISITOS.md` en el ZIP | Menciona un «SRS anterior» y pide confrontarlo con la diferenciación de «completar el Plan». Falta un título, una versión o un enlace para identificarlo. |
| `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md` y `templates/` en el ZIP | Describen alcance de referencia, reglas del Plan y plantillas. Las aprobaciones de arquitectura posteriores se registran en [DECISIONS.md](../DECISIONS.md). |

**Resultado de la búsqueda:** SRS/ERS original ausente en las fuentes revisadas. Su versión, aprobación y contenido detallado quedan sin verificar. La reconciliación con ese documento queda pendiente.

## SRS v0.1 para revisión

Dirección técnica aportó `GP-SRS-001` v0.1 como línea base propuesta con detalle de M1. El borrador incorpora las decisiones de identidad ratificadas `GP-DEC-010` a `GP-DEC-015` y distingue los requisitos derivados y las propuestas pendientes. [SRS v0.1](SRS.md) · [Registro de decisiones](../DECISIONS.md#decisiones-de-identidad-ratificadas)

El PR #10 integró D02 en `e7031ad`. Los documentos D03–D07 desarrollan ese borrador para revisión. Los ADR-0010 y ADR-0011 registran las ratificaciones técnicas posteriores al borrador. Los requisitos y contratos pendientes conservan su estado en la matriz. [Paquete de diseño M1](../design/m1/README.md) · [Registro de ratificaciones](../DECISIONS.md#ratificaciones-técnicas-de-m1)

## Referencias trazables

| ID de referencia | Regla o alcance | Trabajo propuesto relacionado |
|---|---|---|
| REF-01 | Aplicación social móvil GoPlan. Piloto en Cusco para universitarios verificados con identidad reconocible. La formulación del ZIP «mayores de 18 años» se precisó como 18 años cumplidos o más en GP-DEC-012. | GP-REQ-001, GP-ID-001 |
| REF-02 | El Plan es la unidad central: actividad, categoría, fecha/hora, ubicación, cupos por cubrir, requisitos opcionales y estado | GP-PLAN-001 |
| REF-03 | Descubrir Planes autorizados en un mapa; el objetivo es completar grupos para actividades presenciales | GP-GEO-001 |
| REF-04 | Solicitar ingreso, recibir decisión del creador y registrar membresía separadamente de la solicitud | GP-JOIN-001 |
| REF-05 | El creador no consume los cupos que busca cubrir. Con 3 cupos y 2 personas aceptadas, queda 1 cupo aunque el creador participe | GP-PLAN-001, GP-JOIN-001 |
| REF-06 | Un Plan privado no aparece en el mapa general. El código permite acceder a la vista autorizada y solicitar ingreso; no concede membresía | GP-PLAN-001, GP-JOIN-001 |
| REF-07 | Viviendas y lugares privados se muestran mediante zona aproximada. La ubicación exacta solo puede revelarse a participantes aceptados con autorización expresa del creador; tampoco debe filtrarse en respuestas públicas de API | GP-PRIV-001, GP-GEO-001 |
| REF-08 | Chat grupal limitado al Plan y a sus miembros autorizados, con tratamiento definido de la pérdida de membresía | GP-CHAT-001 |
| REF-09 | Bloqueo, reportes, permisos, moderación, seguridad y privacidad se contemplan desde el diseño | GP-PRIV-001, GP-MOD-001 |
| REF-10 | Recorrido a validar: registro/verificación → descubrir o crear Plan → solicitud → aprobación → membresía → chat → actividad/finalización | GP-QA-001 |

Fuera del alcance de referencia del MVP: mensajes directos abiertos, seguidores, stories, reels, gamificación, pagos y publicidad. Incorporarlos requiere una decisión documentada.

## Preguntas de requisitos

- **REQ-Q01 · Identidad:** método de verificación universitaria y de edad, datos mínimos, estados y tratamiento de cuentas rechazadas o suspendidas.
- **REQ-Q02 · Plan:** catálogo de estados y transiciones, reglas temporales, cambios de cupos, cancelación, abandono y retirada de participantes.
- **REQ-Q03 · Privacidad:** precisión de la zona aproximada, campos visibles por rol, alcance del código privado y otorgamiento, revocación y registro del consentimiento.
- **REQ-Q04 · Moderación:** motivos y flujo de reportes, responsables autorizados y efectos del bloqueo sobre solicitudes, membresías y chat.
- **REQ-Q05 · Comunicación y piloto:** historial y conservación de mensajes, notificaciones, límites operativos y criterios medibles de preparación de la beta.

GP-REQ-001 mantiene estas preguntas como identificadores de trazabilidad. La matriz registra qué aspectos resolvieron las decisiones de identidad y cuáles requieren aprobación. [Matriz de decisiones](DECISION_MATRIX.md) · [Backlog y dependencias](../BACKLOG.md)

## Mantenimiento

Cada requisito detallado posterior deberá incluir ID, fuente o decisión, versión/estado, reglas observables, casos positivos y negativos, historia relacionada y evidencia de validación. Los documentos de diseño y Figma ayudan a interpretar la experiencia; no sustituyen decisiones explícitas ni pruebas de implementación.
