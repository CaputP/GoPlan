# Botón Google
Fuente oficial: https://developers.google.com/identity/branding-guidelines
Recurso de logotipo mostrado en la guía: https://developers.google.com/static/identity/images/g-logo.png
La descarga no fue posible por falta de red en el contenedor. El prototipo usa una G de texto como marcador temporal de ubicación, no como logotipo aprobado. Sustituir por un activo de marca oficial, mantener proporciones y consultar la tipografía/espaciado vigentes antes de producción. No se adjuntan archivos de fuente. La interacción HTML es una simulación, nunca un formulario Google real.

## Activos de la bienvenida Flutter

El botón claro usa el recurso multicolor original con sus proporciones, fondo blanco, borde `#747775`, texto `#1F1F1F`, forma de píldora y etiqueta localizada «Continuar con Google». Google Sans Medium se aplica al CTA y el resto de la pantalla usa Inter. El botón sigue invocando el flujo nativo existente de Credential Manager. [Guía de marca de Google](https://developers.google.com/identity/branding-guidelines?hl=es-419) · [Flujo de botón en Android](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation#create-button-flow)

El CTA ocupa el ancho disponible, con el logotipo al inicio y la etiqueta centrada como en los mockups. Conserva 12 dp de margen interior y al menos 10 dp entre el logotipo y el texto. Si el acceso no está disponible, el botón queda deshabilitado y el mensaje explica el estado. El fondo del recurso sigue siendo blanco.

| Recurso incluido | Origen | SHA-256 |
| --- | --- | --- |
| `assets/brand/google-g.png` | [Imagen de la guía oficial](https://developers.google.com/static/identity/images/g-logo.png) | `d1ce9c2af0b10a7333abc99bc706f9a6a199e5b65bf3e3009624f076b8638e6a` |
| `assets/fonts/GoogleSans-Medium.ttf` | [Google Sans v14.000](https://github.com/googlefonts/googlesans/releases/tag/v14.000), compilación estática para Android | `654567c75cc0eac0567ed0e5e6f8c1ea88f2ffd397a10889e88857bd9c2e0e23` |

La licencia OFL 1.1 se incluye en `assets/fonts/OFL-GoogleSans.txt`. [Copia oficial en Google Fonts](https://github.com/google/fonts/blob/fc0842ce25d003e57a2fc72cd4c4a6af6175a2cc/ofl/googlesans/OFL.txt)
