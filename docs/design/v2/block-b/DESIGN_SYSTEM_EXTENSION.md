# Extensión del Design System V2 · Mapa

Se mantienen fondo #0B0D14, tarjeta #151823, borde #272B3B, acento #A78BFA, primario #8B5CF6, superficie destacada #211A34, texto #F7F7FC, secundario #B7BAC8 y muted #A4A8B7 de Bloque A. Inter con fallback system-ui (fuentes no incluidas). No cambiar marca; isotipo SVG sin deformación. Propuestas nuevas exclusivamente de UI:

| Categoría | Acento | Icono semántico |
|---|---|---|
| Deportes | #4ADE80 | sports |
| Gaming | #22D3EE | gaming |
| Estudio | #60A5FA | study |
| Social | #F472B6 | social |
| Fitness | #FB923C | gym |
| Billar | #2DD4BF | billiards |
| Gastronomía | #FBBF24 | food |
| Arte y cultura | #C084FC | culture |
| Aventura | #84CC16 | adventure |
| Entretenimiento | #F87171 | entertainment |
| Tecnología | #818CF8 | technology |
| Otros | #94A3B8 | other |

Catálogo inicial aprobado de 12 categorías; consultar `../block-c/CATEGORY_CATALOG.md` y `assets/category-catalog.json`. Los valores de representación son referencias visuales. Cada marcador combina número de cupos e icono; cada tarjeta también etiqueta la categoría. Marcador seleccionado tiene contorno claro. En vista limitada se indica aproximación mediante anillo y texto. Un cero significa completo; evaluar ocultar completos por defecto con producto. No usar el color como único indicador. Los iconos SVG del prototipo son referencias editables; implementar con una familia de iconos coherente en Flutter.

- Pantalla principal: barra de marca/ubicación, búsqueda, chips horizontales, mapa flexible, panel inferior y navegación fija. No se imponen medidas absolutas al mapa real.
- Margen 16, tarjeta 12, espaciado 8/12/16/24; radio 14–16, panel 22. Controles principales 44+ dp, CTA 48+ dp; objetivo de toque 44×44 para acciones y ampliar el área gestual del tirador de panel en implementación. El tirador visual compacto no es especificación de objetivo táctil definitivo. No permitir el teclado sobre CTA.
- Panel en tres alturas: resumen / normal / expandido; scroll interno del listado, siempre alternativa de toque para expansión. Panel de listado compacto de referencia 84 px (74 en 320); normal 210 (175 en compacta); expandido/detalle hasta aproximadamente 48% del área útil (43% compacta). Son referencias CSS, no constantes de Flutter. Vista previa ajustada al contenido y mapa flexible; el mapa debe conservar una porción útil incluso en detalle. Reservar espacio para SafeArea, texto ampliado y controles accesibles. En compacta, el CTA crear se muestra como icono + con etiqueta accesible.
- Tipografía Inter: h1 28, h2 20, card 15, body 13–16, label 11–13. Texto sobre acento oscuro. Footer de revisión «Demo» no es parte de la UI productiva. Probar escala de fuente y contraste, foco y lectores de pantalla.
- Estados de componentes: chips normal/seleccionado/foco; mapa normal, limitado, ubicación no disponible, sin resultados, error; tarjeta normal/seleccionada/completa; CTA habilitado, bloqueado por permisos, grupo completo, solicitud pendiente; detalle con desplazamiento y CTA visible. Loading y paginación requeridos en implementación, no conectados en HTML.
