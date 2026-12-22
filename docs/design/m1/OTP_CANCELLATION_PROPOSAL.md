# GP-ID-005 — Cancelación de una solicitud de correo institucional

**Aprobada por Dirección mediante [GP-DEC-047 a GP-DEC-049](../../DECISIONS.md#decisiones-aprobadas-para-gp-id-005).** GP-ID-005 permanece en Review. Se conservan GP-DEC-040 a GP-DEC-046. El protocolo se concreta en [ADR-0014](../../adr/ADR-0014-verificacion-universitaria-otp.md), [D04](DATA_MODEL.md) y [D05](API_CONTRACTS.md). Esta página conserva la propuesta que se sometió a revisión.

## Problema y experiencia propuesta

Antes del cambio, una solicitud pendiente impedía cambiar el correo o pasar a revisión manual, incluso si el código vencía, se agotaban los intentos o fallaba el envío. Invalidar solo el código dejaba ese bloqueo.

Flutter ofrecería **Cancelar solicitud de correo** cuando `university.pendingRequest.method` sea `institutional_email`, incluso sin desafío activo. Pediría confirmación explícita e indicaría que todos los códigos de esa solicitud quedarán inutilizables. Volver atrás o salir de la aplicación conservaría la solicitud.

Tras cancelar o perder la respuesta, Flutter consultaría `GET /v1/me/verifications`. Solo al confirmar que ya no hay solicitud pendiente ofrecería corregir el correo o solicitar revisión manual. Cada opción requeriría una acción explícita. Si falla la nueva solicitud, la anterior seguiría cancelada.

## Operación propuesta

`POST /v1/verifications/university/requests/:verificationId/cancel` con cuerpo `{}`. Usar el ID de `pendingRequest` evita que una pantalla desactualizada cancele otra solicitud.

1. Dentro de `withValidSession`, comprobar cuenta habilitada, perfil completo y universidad sintética actual. Bajo el mismo bloqueo de cuenta que la confirmación, validar titularidad, tipo universitario, universidad, método y estado pendiente.
2. En una sola transacción, cambiar la solicitud a `cancelled` con `ended_at` y motivo propuesto `USER_CANCELLED`, invalidar sus desafíos sin consumir y registrar un evento `cancelled` con actor y hora. Revertir todo si falla algún paso. Omitir OTP, correo y credenciales en eventos y registros.
3. Devolver 204 también al repetir la misma cancelación del titular, sin duplicar eventos. Usar 404 indistinguible para ID ajeno o inexistente y 409 para transiciones incompatibles, incluida la revisión manual.

En una renovación, conservar la aprobación anterior, su vencimiento y sus avisos. Evitar la invalidación general por cambio de universidad, que revocaría esa aprobación.

La [migración vigente](../../../backend/migrations/1797033604000_university_v1_c545006125f28e90ca090d50df2e04347b12e7fe4e699eb410de4ad6a3ea0466.sql) ya admite el estado y el evento `cancelled`, la fecha de fin, el motivo y la invalidación del desafío. Cambiar el estado liberaría el único lugar para una solicitud pendiente sin borrar el historial. La cancelación conservaría el registro histórico del correo según la política de retención que se apruebe. Flutter limpiaría el código y el correo del formulario tras confirmar la cancelación.

## Concurrencia, límites y consecuencias

- Si la confirmación aprueba o deriva a revisión manual primero, rechazar la cancelación. Si gana la cancelación, ningún código ni acuse tardío de entrega podrá reactivar la solicitud. Un correo en tránsito aún podría llegar.
- Si el reenvío gana primero, cancelar también su código. Para impedir que un reenvío tardío cree otra solicitud, proponer en D05 un campo obligatorio `expectedVerificationId` en la emisión, nulo al iniciar y con el ID pendiente al reenviar. Rechazar discrepancias antes de emitir. Requiere coordinar la actualización de clientes y servidor.
- Mantener las cuotas acumuladas por cuenta, correo y origen y el `Retry-After` de cada operación. Proponer medir los 60 segundos desde la última emisión por cuenta, incluso al cambiar de solicitud o correo. El cálculo actual por solicitud permitiría saltarse la espera.

Dirección aprobó las tres medidas. La revisión manual requiere una solicitud separada, sin adjuntos ni concesión de permisos. La respuesta de estado propio incluye `university.issueAvailableAt` para que la espera por cuenta siga visible al cancelar o volver de segundo plano.

## Verificación y seguimiento

Los resultados y las limitaciones de cada ejecución se registran en la [evidencia de GP-ID-005](../../evidence/gp-id-005/README.md).

Verificar con datos sintéticos la corrección de correo y el paso a manual, código vencido o agotado, titularidad, doble cancelación, respuesta perdida, reversión por fallo, carreras con confirmación, reenvío y entrega, cuotas entre solicitudes y conservación de la vigencia y los avisos al cancelar una renovación.
