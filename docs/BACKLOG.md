# Backlog de GoPlan

Base comprobada: `main` en `96e7d2d` contiene la aplicación contador de Flutter. Esta base no implementa las funciones sociales de GoPlan. El paquete `GoPlan_Organizacion_Profesional.zip` sirve como referencia de organización y producto; sus ejemplos no prueban entregas ni aprobación de historias.

## Entrega actual

| ID | Objetivo | Prioridad | Dependencias | Estado |
|---|---|---|---|---|
| GP-BASE-001 | Establecer una base de trabajo trazable sobre el repositorio Flutter existente | Alta | Baseline `96e7d2d` | [Consultar estado y evidencia](PROJECT_STATUS.md#gp-base-001) |

Criterios de aceptación de GP-BASE-001:

- Documentar el estado real, alcance, arquitectura de referencia, decisiones y reglas de contribución, sin presentar funciones pendientes como implementadas.
- Mantener requisitos de referencia y propuestas de trabajo con IDs, dependencias y criterios comprobables.
- Ejecutar `flutter analyze` y `flutter test` cuando el entorno lo permita. Registrar resultados reales y bloqueos.
- Preparar un PR pequeño y revisable contra `main` con la rama solicitada, el alcance y la evidencia de las comprobaciones.
- Conservar el comportamiento de la base Flutter salvo cambios expresamente incluidos y verificados en el PR.

`Review` significa pendiente de revisión, no aceptado ni integrado. GP-BASE-001 solo puede pasar a `Done` tras la revisión, integración y cumplimiento verificable de la definición de terminado. No se asigna porcentaje de avance.

## Seguimiento posterior propuesto

Estas filas son propuestas para descomponer y aprobar; no constituyen historias aprobadas ni compromisos de implementación. Cada criterio orienta una futura entrega comprobable.

| Hito | ID propuesto | Objetivo y criterio de aceptación propuesto | Prioridad | Dependencias | Estado |
|---|---|---|---|---|---|
| M0 · Base técnica | GP-REQ-001 | Resolver las preguntas de requisitos y publicar una versión identificada del alcance, con decisiones y aceptación registradas | Alta | GP-BASE-001 | Propuesta |
| M0 · Base técnica | GP-TECH-001 | Concretar contratos y base técnica conforme a la arquitectura acordada; demostrar arranque y comprobaciones reproducibles | Alta | GP-BASE-001, GP-REQ-001 | Propuesta |
| M1 · Identidad | GP-ID-001 | Definir e implementar registro, mayoría de edad y verificación universitaria; probar acceso permitido y rechazado según estados aprobados | Alta | GP-REQ-001, GP-TECH-001 | Propuesta |
| M2 · Mapa | GP-GEO-001 | Descubrir Planes autorizados en Cusco; demostrar que mapa y respuestas públicas no exponen coordenadas privadas exactas | Alta | GP-ID-001, GP-PRIV-001 | Propuesta |
| M3 · Planes | GP-PLAN-001 | Crear y consultar un Plan con campos, visibilidad y transiciones aprobadas; validar fechas, permisos y cupos que excluyen al creador | Alta | GP-ID-001, GP-GEO-001 | Propuesta |
| M4 · Participación | GP-JOIN-001 | Separar solicitud de membresía y comprobar con dos usuarios solicitud, aprobación y rechazo; código privado sin admisión automática y sin sobrepasar cupos | Alta | GP-PLAN-001 | Propuesta |
| M5 · Comunicación | GP-CHAT-001 | Coordinar en el chat grupal del Plan; probar acceso de miembros autorizados y revocación al perder membresía | Alta | GP-JOIN-001 | Propuesta |
| M6 · Privacidad y moderación | GP-PRIV-001 | Acordar e implementar la matriz de acceso y consentimiento; probar ubicación exacta restringida y ausencia de datos privados en respuestas no autorizadas | Alta | GP-REQ-001, GP-TECH-001 | Propuesta |
| M6 · Privacidad y moderación | GP-MOD-001 | Definir bloqueo, reportes y revisión moderada; verificar permisos, efectos y trazabilidad conforme a las reglas aprobadas | Alta | GP-ID-001, GP-PRIV-001, GP-JOIN-001 | Propuesta |
| M7 · QA y beta | GP-QA-001 | Validar el recorrido completo de dos usuarios y sus casos negativos; documentar defectos, evidencia y decisión de preparación del piloto en Cusco | Alta | GP-GEO-001, GP-PLAN-001, GP-JOIN-001, GP-CHAT-001, GP-PRIV-001, GP-MOD-001 | Propuesta |

M6 identifica un área de entrega, no una autorización para posponer privacidad: GP-PRIV-001 es una dependencia temprana de mapa y Planes. La secuencia se ajustará al resolver requisitos y contratos.

Estados de trabajo después de aprobar una propuesta: `Backlog → Ready → In Progress → Review → Testing → Done`. Para pasar a `Ready`, definir responsable, alcance pequeño, criterios verificables y dependencias resueltas. Para `Done`, enlazar evidencia reproducible y cumplir la definición de terminado vigente.
