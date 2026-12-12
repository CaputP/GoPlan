import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PG_MIGRATE_LOCK_ID, runner } from 'node-pg-migrate';
import pg from 'pg';

const catalog = new URL('../migrations/', import.meta.url);
const filenamePattern = /^(\d{13})_[a-z][a-z0-9_]{0,63}_([a-f0-9]{64})\.sql$/;
const baselineMarker = 'GoPlan GP-DB-002 baseline';
const silentLogger = { debug() {}, info() {}, warn() {}, error() {} };

export class MigrationError extends Error {}

function validateConnectionString(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new MigrationError(
      'Define MIGRATION_DATABASE_URL como una URL PostgreSQL explícita.',
    );
  }
  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    url.username !== 'goplan_migrator' ||
    !url.password ||
    !url.hostname ||
    url.pathname.length <= 1
  ) {
    throw new MigrationError(
      'MIGRATION_DATABASE_URL requiere host, base y credenciales de goplan_migrator.',
    );
  }
}

async function readCatalog(directory) {
  const path = directory instanceof URL ? fileURLToPath(directory) : directory;
  const entries = await readdir(path, { withFileTypes: true });
  const migrations = [];
  const versions = new Set();
  for (const entry of entries) {
    const match = filenamePattern.exec(entry.name);
    if (!entry.isFile() || !match || versions.has(match[1])) {
      throw new MigrationError(
        `Entrada inválida o versión duplicada en el catálogo: ${entry.name}.`,
      );
    }
    const [, version, checksum] = match;
    const sql = (await readFile(join(path, entry.name), 'utf8')).replace(
      /\r\n/g,
      '\n',
    );
    if (createHash('sha256').update(sql).digest('hex') !== checksum) {
      throw new MigrationError(
        `Checksum SHA-256 distinto para la migración ${entry.name}.`,
      );
    }
    versions.add(version);
    migrations.push({
      filename: entry.name,
      name: entry.name.slice(0, -4),
      sql,
    });
  }
  migrations.sort((left, right) => left.filename.localeCompare(right.filename));
  if (!migrations[0]?.name.startsWith('1797033600000_baseline_')) {
    throw new MigrationError(
      'El catálogo debe comenzar con la migración base de GP-DB-002.',
    );
  }
  return migrations;
}

async function checkDatabase(client, migrations) {
  const {
    rows: [state],
  } = await client.query(`
    SELECT current_user = 'goplan_migrator' AND session_user = 'goplan_migrator'
             AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
                      OR r.rolreplication OR r.rolbypassrls OR r.rolinherit)
             AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
             AND NOT has_database_privilege(current_database(), 'CREATE')
             AND NOT has_schema_privilege('public', 'CREATE') AS scoped_role,
           d.nspowner = r.oid AND h.nspowner = r.oid
             AND has_schema_privilege('goplan_app', d.oid, 'USAGE')
             AND NOT has_schema_privilege('goplan_app', d.oid, 'CREATE')
             AND NOT has_schema_privilege('goplan_app', h.oid, 'USAGE,CREATE') AS scoped_schemas,
           EXISTS (SELECT FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
                   WHERE e.extname = 'postgis' AND n.nspname = 'public') AS postgis,
           obj_description(d.oid, 'pg_namespace') AS marker,
           t.oid IS NOT NULL AS has_history,
           t.relkind = 'r' AND t.relowner = r.oid
             AND EXISTS (SELECT FROM pg_index i JOIN pg_attribute a
                         ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
                         WHERE i.indrelid = t.oid AND i.indisprimary
                           AND i.indnkeyatts = 1 AND a.attname = 'id')
             AND NOT has_table_privilege('goplan_app', t.oid,
                 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS valid_history
    FROM pg_roles r
    LEFT JOIN pg_namespace d ON d.nspname = 'goplan_data'
    LEFT JOIN pg_namespace h ON h.nspname = 'goplan_migrations'
    LEFT JOIN pg_class t ON t.relnamespace = h.oid AND t.relname = 'pgmigrations'
    WHERE r.rolname = current_user
  `);
  if (!state.scoped_role || !state.scoped_schemas || !state.postgis) {
    throw new MigrationError(
      'Base incompatible: verifica PostGIS, el rol y los esquemas con el aprovisionamiento.',
    );
  }
  if (state.has_history && !state.valid_history) {
    throw new MigrationError(
      'Historial de migraciones incompatible o con permisos inválidos.',
    );
  }

  const applied = state.has_history
    ? (
        await client.query(
          'SELECT name FROM goplan_migrations.pgmigrations ORDER BY id',
        )
      ).rows
    : [];
  if (applied.some(({ name }, index) => name !== migrations[index]?.name)) {
    throw new MigrationError(
      'El historial aplicado diverge del catálogo de migraciones.',
    );
  }
  if (state.marker !== (applied.length > 0 ? baselineMarker : null)) {
    throw new MigrationError(
      'El marcador del esquema goplan_data diverge del historial.',
    );
  }
}

export async function applyMigrations(connectionString, directory = catalog) {
  validateConnectionString(connectionString);
  const migrations = await readCatalog(directory);
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 5000,
  });

  // La copia privada garantiza que el runner ejecute exactamente los bytes verificados.
  const snapshot = await mkdtemp(join(tmpdir(), 'goplan-migrations-'));
  try {
    for (const { filename, sql } of migrations) {
      await writeFile(join(snapshot, filename), sql, {
        flag: 'wx',
        mode: 0o600,
      });
    }
    await client.connect();
    const {
      rows: [{ acquired }],
    } = await client.query(
      'SELECT pg_catalog.pg_try_advisory_lock($1::bigint) AS acquired',
      [PG_MIGRATE_LOCK_ID],
    );
    if (!acquired) {
      throw new MigrationError('Ya hay una ejecución de migraciones en curso.');
    }
    await client.query('SET search_path TO pg_catalog, pg_temp');
    await checkDatabase(client, migrations);
    return await runner({
      dbClient: client,
      dir: snapshot,
      direction: 'up',
      schema: ['pg_catalog', 'goplan_data', 'public', 'pg_temp'],
      migrationsSchema: 'goplan_migrations',
      migrationsTable: 'pgmigrations',
      singleTransaction: true,
      checkOrder: true,
      noLock: true, // La sesión ya tiene el lock, incluso durante la verificación previa.
      logger: silentLogger,
    });
  } finally {
    try {
      await client.end(); // Libera el lock al cerrar la sesión, también si falla el SQL.
    } finally {
      await rm(snapshot, { recursive: true, force: true });
    }
  }
}
