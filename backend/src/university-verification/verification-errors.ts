export class UniversityVerificationError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfterSeconds?: number,
  ) {
    super('Operación de verificación universitaria no disponible.');
  }
}
