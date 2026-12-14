# Pantallas — Bloque C

## C01 Explorar y Mis planes
Explorar es el destino inicial de la demostración v0.2: mapa amplio, búsqueda, 12 categorías y panel inferior. Un marcador o tarjeta abre vista previa compacta; Ver Plan o ampliar panel muestra el detalle del Plan público sin abandonar la vista geográfica. Los cupos y solicitudes reflejan el estado simulado compartido con la creación, gestión y chat. El prototipo B v0.2 es referencia de los filtros avanzados y escenarios de mapa; C no duplica todos sus escenarios.

Mis planes conserva tarjetas de gestión con horario, categoría, zona, capacidad y estado de solicitud; CTA Crear Plan. Los formularios, gestión, chat y acceso por código pueden usar pantallas completas. La navegación principal conserva Explorar/Mis planes/Perfil; código de invitación en cabecera (propuesta de ubicación). Perfil es referencia pendiente del Bloque D. En la demo el selector de actor permite simular cuentas diferentes; al cambiar de actor verificado se abre Mis planes para facilitar gestión. En producción no existe ese selector.

## C02 Crear Plan — actividad
Nombre libre, categoría obligatoria (12 opciones habilitadas), descripción y requisitos opcionales. El demo exige descripción, con 120/500/240 caracteres de referencia para título/descripción/requisitos; límites definitivos en contrato M3. Los borradores son locales y en memoria. Mensajes concretos ante campos faltantes.

## C03 Crear Plan — detalles
Fecha y hora futuras (America/Lima), ubicación, cupos adicionales al creador, tipo de lugar. La demo usa 1–20 cupos y fecha 20/05/2030 como fixture; no ratifica rango ni calendario de negocio. El prototipo selecciona zonas y puntos ficticios con mapa ilustrativo; producción debe permitir elegir una ubicación con Mapbox según contrato geoespacial y exigir consentimiento para acceder a ubicación del dispositivo cuando corresponda. Tipo de lugar público/privado es independiente de visibilidad del Plan. Lugar privado: solo zona aproximada para no autorizados.

## C04 Crear Plan — visibilidad
Público (descubrimiento general) o privado (excluido del mapa y listados generales). Vista previa y confirmar publicación. Todo Plan requiere aprobación del creador para solicitudes. La creación guarda el Plan sin ocupar cupos con el creador. No hay publicación real en el HTML.

## C05 Detalle y solicitud
Desde Explorar, el detalle de un Plan público se abre en el panel del mapa; desde Mis planes y código privado se admite una vista de gestión/autorizada independiente. Cuenta verificada puede solicitar si existen cupos; estado pendiente, sin chat ni incremento de cupos. Retiro y nueva solicitud tras retiro es propuesta de interacción; política tras rechazo, reintentos y notificación pendiente de contrato. No otorgar permisos por estado mostrado en pantalla. Cuenta pendiente solo ve vista limitada según GP-DEC-014, sin identidades ni puntos exactos, sin creación/solicitud/chat/código. No generalizar la vista a menores confirmados ni perfiles incompletos.

## C06 Solicitudes recibidas
Solo creador administra solicitudes de su Plan. Tarjeta con identidad de ejemplo, estado y acciones aceptar/rechazar. Mostrar participantes aceptados por separado y creador sin consumir cupo. T = número de personas que busca cubrir, A = membresías aceptadas sin creador, faltan T−A. Un Plan completo no acepta nuevas solicitudes. Si varias solicitudes esperan el último cupo, solo una aceptación puede prosperar; en producción transacción atómica, control de concurrencia y prueba de dos clientes reales. El HTML es secuencial, no prueba atomicidad real. La acción rechazar no incrementa A. Revalidar ambas verificaciones y bloqueo/reportes/política de cuentas según contrato.

## C07 Código y privacidad
Código permite vista autorizada y solicitud, no otorga membresía. Plan privado nunca aparece en exploración general. El creador del Plan privado puede consultar código; la demo utiliza códigos estáticos/predictibles exclusivamente ficticios. En producción alta entropía, revocación, caducidad, límites de intentos y contrato de errores sin enumeración, sujetos a diseño M3/M6. Una ubicación privada exacta se revela solo a creador y participantes aceptados cuando el creador autoriza expresamente compartirla. La demo incluye control de revocación de dicha autorización; no garantiza borrar datos ya vistos por usuarios. Backend no entrega coordenadas ni dirección privada a clientes no autorizados; no basta ocultar widgets o CSS. Un lugar público puede pertenecer a Plan privado, y un lugar privado a Plan público. No se usan direcciones reales.

## C08 Chat del Plan
Solo creador y miembros aceptados, ambos con permisos sociales efectivos. Chat en contexto del Plan, autor visible, mensaje de texto y hora; no mensajes directos ni chat general. La demo mantiene mensajes en memoria y permite visualizar el mensaje de otro actor tras cambiar de cuenta. El servidor revalida en REST/WS; revocar acceso al perder autorización conforme al contrato. Pendientes, rechazados e invitados por código sin membresía quedan fuera. Falta diseñar reconexión, entrega, historial, paginación, errores, moderación, denuncia/bloqueo, retención, cancelación/finalización del Plan y sus efectos sobre chat y membresías; no inferir reglas definitivas del prototipo. No enviar notificaciones ni archivos en la demo.
