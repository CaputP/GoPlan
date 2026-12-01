# ADR-0002 — Backend NestJS y TypeScript como monolito modular

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

GoPlan requiere reglas y permisos compartidos por los flujos de Planes. El ZIP proponía NestJS sin ADR aceptado. La ratificación explícita posterior resuelve esa condición pendiente; el backend sigue sin implementarse en esta historia.

## Alternativas

- Monolito modular con NestJS y TypeScript.
- Servicio con otro framework de Node.js.
- Microservicios separados desde el inicio.

## Decisión

Usar **NestJS + TypeScript como monolito modular**, conforme a la ratificación del usuario. Mantener módulos con responsabilidades delimitadas dentro de un mismo backend; no introducir microservicios sin una decisión posterior. Su ubicación prevista es `backend/`, separada del proyecto Dart.

Los contratos, módulos iniciales, protocolo de cada operación y versiones se definirán en las historias de implementación. Este ADR no los presenta como aprobados por extensión.

## Consecuencias y validación posterior

- Concentrar autorización y reglas de negocio exige mantener límites entre módulos y pruebas de permisos.
- La elección incorpora un runtime y dependencias distintos de Flutter, con configuración propia.
- Antes de integrar el backend: verificar versiones compatibles, configuración de entorno, arranque y pruebas de integración pertinentes. No se registran aquí resultados de ejecución.
- Cambiar de framework o dividir servicios requerirá un ADR sucesor y un plan de migración de contratos y datos.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «NestJS + TypeScript como monolito modular». Sustituye el estado pendiente de `GoPlan-Setup/templates/DECISIONS.md`. Aceptación de arquitectura, no aceptación de la historia ni acreditación de funcionalidad.
