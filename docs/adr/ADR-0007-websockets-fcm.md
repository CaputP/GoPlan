# ADR-0007 — WebSockets para chat y FCM para notificaciones

- **Fecha:** 2026-12-01
- **Historia:** GP-BASE-001
- **Estado:** Aceptado por Dirección técnica (usuario) en la solicitud de correcciones.

## Contexto

GoPlan necesita coordinación en el chat de cada Plan y notificaciones a sus usuarios. Son necesidades distintas: el canal de conversación y la entrega de avisos no sustituyen la persistencia ni la autorización del backend.

## Alternativas

- WebSockets para chat y Firebase Cloud Messaging para notificaciones.
- Consulta periódica para chat con un proveedor de notificaciones.
- Un servicio gestionado que concentre conversación y notificaciones.

## Decisión

Usar **WebSockets para chat y Firebase Cloud Messaging (FCM) para notificaciones**. El chat seguirá circunscrito al Plan y sujeto a membresía autorizada. Los eventos, biblioteca de WebSockets, estrategia de conexión y tipos de aviso se definirán en sus contratos e historias, sin ampliar el alcance a mensajes directos.

## Consecuencias y validación posterior

- Será necesario autenticar conexiones y comprobar autorización en las acciones del chat, incluida la retirada de participantes.
- Definir persistencia, orden, reconexión y manejo de duplicados; la llegada de un aviso no debe convertirse en fuente de verdad del estado del Plan.
- FCM exige configuración por plataforma y gestión de tokens y permisos; proteger credenciales de servidor y minimizar el contenido sensible de los avisos.
- Probar acceso indebido, reconexión y revocación del chat, así como permisos y recepción de notificaciones en las plataformas objetivo. No se declaran pruebas ejecutadas en este ADR.
- Sustituir canales o proveedor requerirá ADR sucesor y migración de contratos y configuración.

## Evidencia

Solicitud de correcciones de GP-BASE-001 del usuario, 2026-12-01: «WebSockets para chat y Firebase Cloud Messaging para notificaciones». Aceptación arquitectónica; no acredita servicios integrados, entrega de mensajes ni aceptación de la historia.
