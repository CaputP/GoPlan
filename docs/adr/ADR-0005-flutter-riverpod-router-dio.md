# ADR-0005 — Flutter, Riverpod, go_router y Dio

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

El repositorio ya contiene Flutter con el contador inicial. Riverpod, go_router y Dio figuraban como referencia del ZIP; la solicitud de correcciones ratifica su elección para el desarrollo de GoPlan.

## Alternativas

- Flutter con Riverpod, go_router y Dio.
- Flutter con otras bibliotecas de estado, navegación y cliente HTTP.
- Aplicaciones nativas independientes por plataforma.

## Decisión

Usar **Flutter + Riverpod + go_router + Dio** para la app: Riverpod para estado y dependencias de aplicación, go_router para navegación y Dio como cliente HTTP. Conservar Flutter en la raíz según [ADR-0001](ADR-0001-flutter-en-raiz.md).

La elección no instala paquetes ni modifica el contador en GP-BASE-001. Las versiones, estructura interna, rutas y contratos de configuración se concretarán en historias posteriores.

## Consecuencias y validación posterior

- Separar presentación, estado, dominio e infraestructura al desarrollar los flujos, con pruebas adecuadas para cada responsabilidad.
- Configurar por entorno los valores públicos del cliente; no incluir secretos de servidor en Dart ni en valores compilados.
- Antes de incorporar dependencias: comprobar versiones compatibles y actualizar el bloqueo de dependencias. Ejecutar `flutter analyze`, `flutter test` y las pruebas de navegación/red afectadas, registrando resultados reales.
- Sustituir bibliotecas requerirá ADR sucesor y migración de estado, navegación o acceso a red según corresponda.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «Flutter + Riverpod + go_router + Dio». Flutter existente no equivale a esos paquetes integrados ni a flujos GoPlan implementados. La aceptación del ADR no acepta la historia.
