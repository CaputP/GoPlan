# GoPlan · Design System V2 — Bloque A
**Versión 0.1 · Propuesta de alta fidelidad · 13/12/2026**

## Alcance y autoridad
GP-UX-001/002/003/004/005 son IDs propuestos de diseño, no historias integradas ni aprobaciones de implementación. Base: dirección visual de Welcome V2 (Figma nodos 32:162 y 32:192); DEC-010–015; contrato D05 en `12e4967f604e3794724c6a76e6d579eaf855239c`. Ante conflicto manda SRS/decisiones/ADR y contrato aprobado. No modificar autenticación GP-ID-003. GP-ID-004 no autorizado por este paquete.

## Marca y fundamentos
- Marca: GoPlan; lema «Encuentra a los que faltan. Haz el plan».
- Isotipo: geometría y gradiente de `assets/brand/goplan-welcome-isotype.svg` en rama GP-ID-003, con gradientes idénticos consolidados y relación de aspecto conservada. No es una nueva marca; no recortar, no estirar ni añadir fondo blanco. El wordmark de demostración se compone con Inter en dos tonos; verificar contra fuente de marca antes de producción.
- Dark-only MVP. Inter instalada en el equipo de referencia; navegador usa fallback si no está disponible. No se distribuyen fuentes. Botón Google debe usar recurso oficial y tipografía Google Sans Medium según guía vigente, no una recreación. El G textual azul del prototipo es un marcador temporal explícito: no es un activo de producción.

| Token | Valor | Uso |
|---|---|---|
| bg/app | #0B0D14 | Fondo |
| v2/bg/card | #151823 | Tarjetas y campos |
| v2/border/card | #272B3B | Bordes |
| action/primary | #8B5CF6 | Identidad/primario existente |
| v2/brand/accent | #A78BFA | Acciones de alto contraste, texto violeta |
| v2/brand/soft | #211A34 | Destacados suaves |
| v2/brand/on-soft | #C4B5FD | Texto en destacado |
| v2/text/primary | #F7F7FC | Texto principal |
| v2/text/secondary | #B7BAC8 | Texto secundario |
| v2/text/muted | #A4A8B7 | Notas |
| status/success | #4ADE80 | Texto de aprobación (propuesta V2) |
| status/warning | #FBBF24 | Texto en revisión (propuesta V2) |
| status/danger | #FCA5A5 | Texto de error/rechazo (propuesta V2) |
| on/action | #0B0D14 | Texto sobre acento |

Tipografía: Inter Bold 42/1.13 (bienvenida; 35 en ancho <360), título 28/1.17, subtítulo 22, cuerpo 16/1.5, campos y botones 14, etiqueta 13, caption 12. Google excepción de marca. No incorporar fuentes externas al prototipo.

Espaciado base 4/8/12/16/24/32/48; margen lateral 24 (20 en 320); gap formulario 16; esquinas 12/16/24; botones Google píldora. Área táctil al menos 44×44 dp, botón principal 52 dp, campo 50 dp. Scroll vertical permitido, nunca horizontal. SafeArea y teclado en Flutter; no usar coordenadas absolutas ni alturas mínimas rígidas para bloques de texto. CTA al fondo cuando hay espacio, si no participa en el scroll; no superponer teclado. Estados y foco se expresan con texto y color, no solo color. Contraste validar WCAG 2.2 AA: 4.5:1 texto normal, 3:1 texto grande; foco perceptible.

## Componentes propuestos
Button Primary/Secondary/Ghost: default, pressed, disabled, loading (sin doble envío; texto contextual), focus. Campo: vacío, completo, error, focus, readonly/disabled; label visible, error contextual; no borrar datos al fallo. Select: catálogo habilitado con búsqueda/paginación futura, vacío/error/reintento. Avatar: foto autorizada o pendiente, sin inventar persona. StatusCard: not_started/pending/approved/rejected/expired/revoked, estado en texto. Banner: info/seguridad/error, no reemplaza permisos de servidor. Prototipo presenta un subconjunto; no se ha creado librería Figma nueva.

## Fuente Google
https://developers.google.com/identity/branding-guidelines (consultada 13/12/2026): botón claro blanco, borde #747775, texto #1F1F1F, recurso G estándar, fuente Google Sans Medium 14/20; usar activo aprobado o SDK. Descarga oficial no disponible en este entorno; reemplazo obligatorio antes de aprobación final de UI. No añadir SDK Google al prototipo ni alterar Credential Manager.
