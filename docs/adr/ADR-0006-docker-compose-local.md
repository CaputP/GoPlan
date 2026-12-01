# ADR-0006 — Docker Compose para el entorno local

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

El backend y la base geoespacial necesitarán un entorno local reproducible. La elección de Compose estaba descrita en el ZIP y ahora tiene ratificación explícita.

## Alternativas

- Docker Compose para coordinar los servicios locales.
- Instalación manual de cada servicio en el equipo.
- Entornos remotos compartidos como requisito para desarrollar.

## Decisión

Usar **Docker Compose para el entorno local**, con los archivos de operación previstos en `infrastructure/`. Los servicios, imágenes, volúmenes, puertos y comprobaciones de salud se definirán en el PR de infraestructura. No se generan archivos Compose en esta historia.

Esta decisión no selecciona plataforma de despliegue ni exige contenerizar la app Flutter o sus emuladores.

## Consecuencias y validación posterior

- El desarrollo de los servicios locales necesitará Docker y Compose compatibles, cuya instalación y ejecución deberán documentarse.
- Mantener configuración explícita, ejemplos sin secretos y persistencia de datos delimitada. Documentar qué operaciones eliminan volúmenes.
- Verificar la configuración, arranque, comprobaciones de salud, conexión del backend a PostGIS y persistencia tras reiniciar. Los comandos y resultados se registrarán al existir esos componentes.
- Un reemplazo requerirá ADR sucesor e instrucciones de transición, respaldo y recuperación de datos locales.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «Docker Compose para el entorno local». Acepta la herramienta y su ámbito; no acredita entorno funcionando ni aceptación de la historia.
