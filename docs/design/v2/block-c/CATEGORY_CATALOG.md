# Catálogo de categorías — decisión aprobada por el usuario

Fecha: 13/12/2026. Estado: aprobación funcional del catálogo inicial y administración dinámica; persistencia documental en Git pendiente. No se asigna un número GP-DEC sin reconciliar el registro del repositorio.

El Plan tiene título/actividad y descripción libres; su categoría clasifica descubrimiento y filtros. El usuario no crea categorías oficiales. La plataforma puede añadir, renombrar, ordenar y deshabilitar categorías sin recompilar Flutter, cuando se usan iconos compatibles; no se aprueba una consola administrativa ni se definen roles nuevos en esta decisión. «Otros» cubre casos no contemplados. Mantener etiquetas legibles e icono incluso si el color no se percibe.

| Clave de referencia (propuesta) | Etiqueta aprobada | Acento visual de referencia | Ejemplos |
|---|---|---|---|
| sports | Deportes | #4ADE80 | Fútbol, vóley, básquet |
| gaming | Gaming | #22D3EE | Videojuegos, e-sports |
| study | Estudio | #60A5FA | Exámenes, trabajos grupales |
| social | Social | #F472B6 | Reuniones, karaoke |
| gym | Fitness | #FB923C | Gym, calistenia |
| billiards | Billar | #2DD4BF | Partidas, torneos amistosos |
| food | Gastronomía | #FBBF24 | Salir a comer, cocina |
| culture | Arte y cultura | #C084FC | Fotografía, música, museos |
| adventure | Aventura | #84CC16 | Senderismo, excursiones |
| entertainment | Entretenimiento | #F87171 | Cine, juegos de mesa |
| technology | Tecnología | #818CF8 | Talleres, proyectos, programación |
| other | Otros | #94A3B8 | Actividad no contemplada |

La clave `gym` preserva la referencia previa; la etiqueta cambia de Gym a Fitness. Las claves, orden y hex son propuestas técnicas, no decisión de esquema. `category-catalog.json` es fixture para diseño; en la app real consultar catálogo autorizado del backend. La lista de filtros se deriva del mismo catálogo que el formulario; «Todos» es un filtro local, no una categoría. Aceptar solo IDs habilitados al crear o editar; no aceptar color, nombre o icono arbitrario del cliente como clasificación oficial. Mantener los Planes históricos cuando se deshabilite una categoría, con etiqueta reconocible y alternativa de filtro según contrato. Iconos desconocidos deben usar fallback seguro «Otros» sin cambiar la categoría persistida. Resolver TTL/caché, estado sin catálogo, errores y compatibilidad de iconos, IDs, política de edición y operador autorizado en el SDD y contratos M2/M3. Los filtros de B deben adoptar el catálogo compartido antes de implementación.
