# Diseño de M1 · Identidad y verificación

Material propuesto para revisión de GP-REQ-001 y GP-TECH-001. El alcance ratificado comprende las decisiones de producto de D02 y las decisiones precisas de ADR-0010 y ADR-0011. Los detalles de diseño y operación quedan sujetos a las puertas de aprobación.

| Documento | Archivo del paquete | Entrega en el repositorio |
| --- | --- | --- |
| D02 · Requisitos | Integrado previamente por el PR #10 | [SRS v0.1](../../requirements/SRS.md) |
| D03 · Diseño de software | `GoPlan_SDD_M1_v0.1.md` | [SDD](SDD.md) |
| D04 · Modelo de datos | `GoPlan_D04_Modelo_de_Datos_M1_v0.1.md` | [Modelo de datos](DATA_MODEL.md) |
| D05 · Contratos REST | `GoPlan_D05_Contratos_API_REST_M1_v0.1.md` | [Contratos candidatos](API_CONTRACTS.md) |
| D06 · Plan de pruebas | `GoPlan_D06_Plan_de_Pruebas_M1_v0.1.md` | [72 casos diseñados](TEST_PLAN.md) |
| D07 · Backlog | `GoPlan_D07_Backlog_M1_v0.1.md` | [Candidatos y puertas G0–G4](IMPLEMENTATION_BACKLOG.md) |
| ADR-0010 | `adr/ADR-0010-migraciones-formales.md` | [Migraciones formales](../../adr/ADR-0010-migraciones-formales.md) |
| ADR-0011 | `adr/ADR-0011-sesiones-opacas.md` | [Sesiones opacas](../../adr/ADR-0011-sesiones-opacas.md) |

## Procedencia

Se incorporó el paquete de Dirección técnica `GoPlan_M1_Paquete_Documental_v0.1.zip` (SHA-256 `7a66b7b2f2313a94062bf510c201534d91c00ead146a5cf9c1b601815339f8f9`) el 7 de diciembre de 2026 sobre `main` en `e7031ad7c3b8255906d428a87792e287f081536e`. Se usó `LEEME_CODEX.md` para el alcance de la consolidación. Los ADR registran la ratificación en conversación de Dirección y su fecha de preparación. La fecha exacta de ratificación queda sin verificar. [Integración de D02](https://github.com/CaputP/GoPlan/pull/10)

## Cambios editoriales

- Se adoptaron los nombres estables de la tabla y se enlazaron D02–D07 y los ADR. D02 conserva la versión integrada en el PR #10.
- D03 distingue las decisiones técnicas ya ratificadas de los detalles de implementación. D04 y D05 clasifican «sin refresh propio» como D y separan la renovación de seis meses del cálculo de calendario pendiente.
- La ruta adicional de Workspace se conserva como P. Los valores de OTP, roles, evidencia, foto y ventana de renovación siguen sujetos a revisión. [Registro de inconsistencias y pendientes](../../DECISIONS.md#reconciliaciones-y-puntos-abiertos-del-paquete)
- Se conservaron los 72 casos de D06 como diseño y los ocho candidatos de D07 en `Backlog`. G1 requiere autorización propia para GP-DB-002. G2 exige aprobación del alcance parcial y los contratos aplicables. G4 queda bloqueada mientras no se aprueben las condiciones para operar con datos reales. [Puertas de aprobación](IMPLEMENTATION_BACKLOG.md#4-puertas-de-aprobación)
