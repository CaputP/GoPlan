import { applyMigrations, MigrationError } from './migration-runner.mjs';

try {
  const applied = await applyMigrations(process.env.MIGRATION_DATABASE_URL);
  if (applied.length === 0) {
    console.log('Sin migraciones pendientes.');
  } else {
    for (const migration of applied) {
      console.log(`Aplicada: ${migration.name}`);
    }
  }
} catch (error) {
  const code =
    typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
      ? ` (${error.code})`
      : '';
  console.error(
    error instanceof MigrationError
      ? error.message
      : `Falló la migración${code}.`,
  );
  process.exitCode = 1;
}
