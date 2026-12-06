# Matriz de decisiones pendientes de GoPlan

**GP-REQ-001 · 6 de diciembre de 2026 · Para revisión de Dirección técnica.** La matriz organiza el alcance de referencia disponible y las decisiones que faltan. Todas las decisiones de la columna «Pendiente de acordar» requieren aprobación. [Referencias y búsqueda del SRS/ERS](README.md) · [Backlog](../BACKLOG.md)

## Trazabilidad de las referencias

| Referencia | Alcance de referencia | Pendiente de acordar | Preguntas e historias relacionadas |
| --- | --- | --- | --- |
| REF-01 | Piloto en Cusco para universitarios verificados, con identidad reconocible y la formulación «mayores de 18 años». | Precisar a quién admite el piloto, el umbral de edad, la evidencia aceptable y los datos mínimos y visibles. | REQ-Q01, REQ-Q03 · GP-REQ-001, GP-ID-001 |
| REF-02 | El Plan reúne actividad, categoría, fecha y hora, ubicación, cupos, requisitos opcionales y estado. | Acordar campos obligatorios por operación, estados y permisos para editar, cancelar o finalizar. | REQ-Q02, REQ-Q03 · GP-PLAN-001 |
| REF-03 | El mapa muestra Planes que la persona está autorizada a descubrir. | Acordar quién puede descubrirlos y qué filtros, campos y resultados espaciales puede recibir cada persona. | REQ-Q03 · GP-GEO-001 |
| REF-04 | La persona solicita ingreso, el creador decide y la membresía se registra por separado. | Acordar vigencia, nueva solicitud, retirada y efectos de cambios en la cuenta o en la membresía. | REQ-Q02, REQ-Q04 · GP-JOIN-001 |
| REF-05 | El creador queda fuera de los cupos que busca cubrir. Con 3 cupos y 2 personas aceptadas, queda 1. | Acordar cómo cambiar el cupo con personas ya aceptadas y qué respuesta reciben las solicitudes concurrentes cuando se llena el Plan. | REQ-Q02 · GP-PLAN-001, GP-JOIN-001 |
| REF-06 | El Plan privado queda fuera del mapa general. El código habilita la vista autorizada y la solicitud. La admisión requiere aprobación. | Acordar alcance, emisión, vigencia y revocación del código, además de los campos de la vista autorizada. | REQ-Q03 · GP-PLAN-001, GP-JOIN-001 |
| REF-07 | En lugares privados se ofrece una zona aproximada. La ubicación exacta requiere membresía aceptada y autorización expresa del creador. Las respuestas públicas protegen las coordenadas. | Acordar precisión, registro y revocación del consentimiento, y campos geográficos visibles por rol y estado. | REQ-Q03 · GP-PRIV-001, GP-GEO-001 |
| REF-08 | El chat grupal se limita a miembros autorizados del Plan. | Acordar acceso al historial y notificaciones al perder membresía, así como conservación y moderación de mensajes. | REQ-Q03, REQ-Q04, REQ-Q05 · GP-CHAT-001 |
| REF-09 | Bloqueo, reportes, permisos, moderación, seguridad y privacidad forman parte del diseño. | Acordar responsables, motivos, transiciones y efectos de las medidas, y qué datos puede ver cada rol. | REQ-Q03, REQ-Q04 · GP-PRIV-001, GP-MOD-001 |
| REF-10 | El recorrido va desde registro y verificación hasta descubrimiento o creación, solicitud, aprobación, membresía, chat y finalización. | Acordar escenarios verificables de éxito, rechazo y recuperación, y condiciones medibles para el piloto. | REQ-Q01 a REQ-Q05 · GP-QA-001 |

## Decisiones agrupadas para revisión

| Pregunta existente | Pendiente de acordar | Alcance para M1 |
| --- | --- | --- |
| REQ-Q01 · Identidad | Registro, población elegible, verificación de universidad y edad, evidencia aceptada, identidad visible, datos mínimos y estados de cuenta con tratamiento de rechazo o suspensión. | Imprescindible para definir el flujo de identidad. La autenticación y recuperación requieren decisiones explícitas asociadas. |
| REQ-Q02 · Plan | Estados, tiempos y transiciones, cambios de cupo, cancelación, abandono y retirada. | Identificar qué estados de cuenta condicionarán acciones futuras. El ciclo completo se concreta en las historias de Plan y participación. |
| REQ-Q03 · Privacidad | Visibilidad por rol, zona aproximada, código privado y otorgamiento, revocación y registro del consentimiento. | Acordar visibilidad, conservación y permisos sobre datos de cuenta y verificación. La privacidad espacial conserva sus historias y dependencias. |
| REQ-Q04 · Moderación | Motivos y responsables de reportes, tratamiento del bloqueo y efectos sobre solicitudes, membresías y chat. | Acordar quién revisa, rechaza o suspende una cuenta, cómo se revisa la decisión y qué efecto tiene sobre el acceso. |
| REQ-Q05 · Comunicación y piloto | Historial, conservación, notificaciones, límites operativos y criterios medibles de beta. | Identificar el canal de verificación y soporte necesario para operar M1 y cómo se medirá su aceptación en el piloto. |

## Decisiones para iniciar M1

GP-ID-001 conserva sus dependencias **GP-REQ-001 y GP-TECH-001**. Para preparar sus criterios verificables, Dirección técnica debe concretar estas decisiones:

| Decisión de M1 | Pregunta que se debe cerrar | Escenarios para convertir en criterios tras la aprobación |
| --- | --- | --- |
| Registro | Qué población de Cusco y qué universidades son elegibles. Qué campos se piden, cuáles identifican una cuenta y qué se muestra a otras personas. | Una persona elegible se registra, faltan campos mínimos, hay una cuenta previa o se intenta registrar fuera del alcance acordado. |
| Autenticación | Qué mecanismo se admite para iniciar y cerrar sesión, verificar identidad de acceso y recuperar la cuenta. Qué reglas se aplican a vigencia y revocación de sesiones. | Acceso válido o inválido, recuperación y sesión expirada o revocada según el mecanismo aprobado. |
| Verificación universitaria | Qué prueba se acepta, quién valida, cuándo caduca y cómo se revisan fallos o rechazos. | Evidencia admitida, ausente, rechazada o vencida, con permisos y respuesta acordados para cada caso. |
| Mayoría de edad | Qué significa «mayores de 18 años» en REF-01 respecto al criterio de GP-ID-001. Qué prueba, instante de evaluación y tratamiento del límite exacto se aceptan. | Persona por debajo del límite, persona que lo alcanza exactamente, persona que lo supera y evidencia insuficiente. |
| Permisos de cuenta | Quién puede consultar o modificar datos y pruebas, aprobar, rechazar o suspender. Qué acciones permite el servidor en cada estado y cómo se tratan sesiones y accesos previos. | Acceso propio y ajeno, revisión por actor autorizado o sin permiso, y uso de la app con verificación pendiente, rechazada o suspendida según los estados aprobados. |

El alcance de GP-TECH-001 que habilita identidad incluye acordar los contratos de sesión y autorización en servidor. Antes de crear tablas de cuentas o verificaciones se debe aprobar el mecanismo formal de migraciones previsto en [ADR-0008](../adr/ADR-0008-acceso-sql-y-bootstrap-postgis.md). La priorización y las dependencias se mantienen en el [backlog](../BACKLOG.md#seguimiento-posterior-propuesto).

Para cerrar GP-REQ-001 se requiere registrar cada decisión con su fuente, versión, estado de aprobación, historia y casos permitidos y rechazados. La comparación con el SRS mencionado en el paquete se realizará si se localiza.
