# Evidencia local — Bloque D
14 comprobaciones agrupadas pasaron en Chromium mediante Playwright. Ver resultados exactos en `tests/results.json`. Se detectó inicialmente una colisión con la propiedad global `top` del navegador; se aisló el script en una función y se repitió toda la suite. No se observaron errores JS ni solicitudes HTTP(S) en la ejecución final. Se verificó renderizado a 320×640, 390×844 y 480×900. Capturas de navegador en `mockups/`; no son evidencia Android. Las preferencias, reportes, solicitudes y finalización viven en memoria; no son seguridad ni contratos productivos.

Reproducir (Python, Playwright, Chromium instalado):
```
python tests/build_standalone.py
python tests/test_prototype.py
```
Variable `CHROMIUM_PATH` permite especificar binario; valor por defecto `/usr/bin/chromium`. El script carga el HTML con `set_content` en navegador aislado, no prueba despliegue ni `file://` directamente. El HTML autónomo no requiere servidor ni dependencias externas.
