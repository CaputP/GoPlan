# ADR-0001 — Conservar Flutter en la raíz

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Propuesto, pendiente de revisión documental. El usuario ya autorizó conservar Flutter en la raíz.

## Contexto

El repositorio contiene Flutter en la raíz y `lib/main.dart` aún implementa el contador inicial. La historia establece una base documental y organizativa; trasladar la app o generar otros proyectos excede ese alcance. El ZIP propone un backend y una base geoespacial, pero no acredita ADR aceptados ni su implementación.

## Alternativas

1. Conservar Flutter en la raíz y añadir componentes independientes cuando corresponda.
2. Trasladar Flutter a `mobile/` o `apps/mobile/`, ajustando rutas y automatizaciones.
3. Dividir desde ahora los componentes en repositorios diferentes.

## Decisión propuesta

Conservar `pubspec.yaml`, `lib/`, `test/` y los directorios de plataforma en sus ubicaciones actuales, conforme a la autorización del usuario. Documentar `backend/` e `infrastructure/` como ubicaciones futuras; no crearlas ni generar servicios en GP-BASE-001.

Cada componente tendrá configuración y comandos propios. Flutter consumirá contratos de red explícitos; el backend no será una dependencia Dart. Esta decisión no aprueba por sí sola NestJS, Mapbox, PostGIS u otras incorporaciones pendientes.

## Consecuencias y reversión

- Evita una migración de estructura sin necesidad funcional y conserva las rutas de trabajo Flutter.
- La raíz reunirá archivos de distintos componentes cuando estos existan; sus responsables deberán mantener límites y documentación claros.
- Un traslado posterior requerirá un ADR sucesor, actualización de rutas de CI y documentación, y ejecución de las pruebas afectadas. Este ADR no bloquea esa evolución.

## Evidencia y validación

- Lectura de `lib/main.dart` y `pubspec.yaml`: base Flutter y contador inicial.
- Indicación del usuario transmitida en GP-BASE-001: mantener Flutter en la raíz, sin mover ni generar proyectos.
- Referencias del ZIP: `GoPlan-Setup/00_INSTRUCCIONES_DEL_PROYECTO.md` y `GoPlan-Setup/templates/DECISIONS.md`.
- Validación de esta decisión: revisar que el cambio permanezca documental y no reubique la app ni altere sus dependencias. Las pruebas de ejecución se registran por separado cuando se ejecuten; este ADR no declara resultados.
