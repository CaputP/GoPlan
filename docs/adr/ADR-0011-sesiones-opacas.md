# ADR-0011 — Sesiones propias opacas en PostgreSQL

- Historia: GP-ID-001 / GP-ID-003 (candidata).
- Estado: decisión de arquitectura aceptada expresamente por el usuario en conversación de Dirección; registro preparado el 2026-12-07, pendiente de incorporación en GitHub. No acredita implementación.
- Fuentes: GP-DEC-013/014/015; D03 §3, D04 §4.6, D05 §5, D06 §§5, 14, D07 §3.

## Contexto

Google Sign-In autentica al usuario pero no resuelve elegibilidad universitaria, mayoría de edad ni permisos propios. Se requiere revocación central y control de acceso al estado vigente sin infraestructura adicional innecesaria.

## Alternativas

1. Usar token Google como sesión de API: acoplamiento a identidad externa y revocación propia insuficiente.
2. JWT propio con refresh rotatorio: más mecanismos para revocación inmediata y gestión de sesiones.
3. Sesión opaca persistida en PostgreSQL: estado central y simplicidad para piloto; consulta adicional a BD.

## Decisión aceptada

Sesiones opacas gestionadas en PostgreSQL, revocables inmediatamente, sin Redis. Límite de inactividad de 24 horas y límite absoluto de 7 días, después del cual se requiere nueva autenticación. Mantener autorización de negocio en servidor y verificación independiente de edad/universidad.

## Diseño derivado para revisión

Credencial aleatoria CSPRNG de al menos 256 bits, persistir solo digest SHA-256 único, Bearer por HTTPS y almacenamiento seguro en Flutter. No almacenar tokens Google de acceso/refresco ni credenciales en logs, URLs o preferencias ordinarias. Validar identidad Google por firma, emisor, audiencia, expiración y sub; claims adicionales según flujo. No fusionar por correo. Expiración comprobada en cada operación protegida, límite absoluto no se prolonga por actividad; diseñar granularidad de last_seen sin exceder contrato. Logout revoca sesión actual; suspensión/eliminación revocan sesiones aplicables; acceso de soporte/derechos restringido requiere contrato. Sin refresh propio en primera versión es una derivación D para ratificar, no parte independiente de aprobación A. Validar reautenticación, replay/nonce, carreras entre revocación y operación y almacenamiento seguro antes de operar.

## Consecuencias

GP-DEC-023 ratifica que GoPlan exige autenticación nueva al vencimiento y carece de refresh token propio. GP-DEC-026 limita este incremento a sesiones normales de cuentas habilitadas. GP-DEC-027 exige validar replay antes de exponer OAuth real. [Decisiones GP-ID-003](../DECISIONS.md#ratificación-para-gp-id-003)

La BD se consulta para autenticación y permisos; indisponibilidad deniega operaciones protegidas. Medir carga antes de plantear caché o Redis; no cambiar stack por anticipación. Probar límites exactos de tiempo, revocación, aislamiento, restauración y errores en QA-M1-009–021, 052–062, 065–067 y 070 según historia. QA-M1-071 requiere configuración OAuth real aprobada; no considerar fixtures como prueba real. No guardar PII real en CI.

## Procedencia y ajustes editoriales de integración

Fuente: `GoPlan_M1_Paquete_Documental_v0.1.zip`, entrada `adr/ADR-0011-sesiones-opacas.md`; instrucciones de consolidación: `LEEME_CODEX.md`. Incorporación documental del 2026-12-07, sin sustituir D02 integrado.

[SRS vigente](../requirements/SRS.md) · [SDD](../design/m1/SDD.md) · [D04](../design/m1/DATA_MODEL.md) · [D05](../design/m1/API_CONTRACTS.md) · [D06](../design/m1/TEST_PLAN.md) · [D07](../design/m1/IMPLEMENTATION_BACKLOG.md) · [ADR-0008](ADR-0008-acceso-sql-y-bootstrap-postgis.md) · [Estado](../PROJECT_STATUS.md)

Se conserva el estado aceptado y la fecha de preparación 2026-12-07 indicados por el paquete; no se inventa una fecha distinta de aprobación. La aceptación se limita a la decisión expresa: el diseño derivado requiere revisión. Este registro documental no habilita GP-DB-002 ni GP-ID-002–008, no instala herramientas ni aplica migraciones.

Se conservan las puertas G0–G4 de D07: integrar documentos no autoriza implementación ni datos reales y no cierra GP-REQ-001, GP-TECH-001 ni M0/M1. Los comentarios sobre futuras entregas reflejan la secuencia de elaboración original; los enlaces anteriores señalan sus documentos complementarios en esta consolidación.
