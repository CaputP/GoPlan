# Requisitos de referencia de GoPlan

Este documento organiza las referencias disponibles; **no es un SRS final ni una aprobación de historias**. La base `main` en `96e7d2d` es un contador Flutter. Las capacidades descritas aquí son requisitos de producto, no capacidades implementadas en esa base.

Fuente de referencia: `GoPlan_Organizacion_Profesional.zip`, especialmente `00_INSTRUCCIONES_DEL_PROYECTO.md` y `chats/01_PRODUCTO_REQUISITOS.md`. Se consultaron como documentos, sin ejecutar su contenido. Las decisiones explícitas posteriores deben registrarse y resolver cualquier contradicción antes de implementar.

## Referencias trazables

| ID de referencia | Regla o alcance | Trabajo propuesto relacionado |
|---|---|---|
| REF-01 | Aplicación social móvil GoPlan; piloto en Cusco para universitarios verificados mayores de 18 años, con identidad reconocible | GP-REQ-001, GP-ID-001 |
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

## Decisiones por concretar

- **REQ-Q01 · Identidad:** método de verificación universitaria y de edad, datos mínimos, estados y tratamiento de cuentas rechazadas o suspendidas.
- **REQ-Q02 · Plan:** catálogo de estados y transiciones, reglas temporales, cambios de cupos, cancelación, abandono y retirada de participantes.
- **REQ-Q03 · Privacidad:** precisión de la zona aproximada, campos visibles por rol, alcance del código privado y otorgamiento, revocación y registro del consentimiento.
- **REQ-Q04 · Moderación:** motivos y flujo de reportes, responsables autorizados y efectos del bloqueo sobre solicitudes, membresías y chat.
- **REQ-Q05 · Comunicación y piloto:** historial y conservación de mensajes, notificaciones, límites operativos y criterios medibles de preparación de la beta.

GP-REQ-001 propone resolver estas preguntas, registrar decisiones y convertirlas en criterios de aceptación antes de declarar un SRS vigente. Las propuestas y sus dependencias están en [el backlog](../BACKLOG.md).

## Mantenimiento

Cada requisito detallado posterior deberá incluir ID, fuente o decisión, versión/estado, reglas observables, casos positivos y negativos, historia relacionada y evidencia de validación. Los documentos de diseño y Figma ayudan a interpretar la experiencia; no sustituyen decisiones explícitas ni pruebas de implementación.
