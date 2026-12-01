import { createApp } from './app';
import { EnvironmentError, readEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const { host, port } = readEnv(process.env);
  const app = await createApp();
  app.enableShutdownHooks(['SIGINT', 'SIGTERM']);

  try {
    await app.listen(port, host);
  } catch (error) {
    await app.close();
    throw error;
  }
}

void bootstrap().catch((error: unknown) => {
  console.error(
    error instanceof EnvironmentError
      ? error.message
      : 'No se pudo iniciar goplan-api. Comprueba el entorno y la disponibilidad del puerto.',
  );
  process.exitCode = 1;
});
