import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  writeFile,
  copyFile,
  unlink,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { applyMigrations } from '../../scripts/migration-runner.mjs';
import { createApp } from '../../dist/app.js';
import { testIdentityCases } from './identity-cases.mjs';
import { testAuthCases } from './auth-cases.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const runner = new URL('../../scripts/migration-runner.mjs', import.meta.url)
  .href;

// This suite owns a new Compose project. Never use a caller's DB URL or project.
function command(program, args, { env, input, timeout = 180000 } = {}) {
  return new Promise((resolveResult, reject) => {
    const child = spawn(program, args, {
      cwd: root,
      env,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const out = [],
      err = [];
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('QA command exceeded its deadline'));
    }, timeout);
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolveResult({
        code,
        stdout: Buffer.concat(out),
        stderr: Buffer.concat(err),
      });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

function success(result, label) {
  // Do not print process environment, URLs, passwords, or SQL error details.
  assert.equal(result.code, 0, `${label} failed (exit ${result.code})`);
  return result.stdout.toString().trim();
}

async function until(check, label, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(100);
  }
  assert.fail(`Timed out: ${label}`);
}

test(
  'GP-DB-002 isolated migration acceptance',
  { timeout: 420000 },
  async (t) => {
    const project = `goplan-migration-qa-${randomBytes(6).toString('hex')}`;
    const folder = await mkdtemp(join(tmpdir(), 'goplan-migrations-qa-'));
    const envFile = join(folder, 'compose.env');
    const passwords = {
      admin: randomBytes(24).toString('hex'),
      app: randomBytes(24).toString('hex'),
      migrator: randomBytes(24).toString('hex'),
    };
    const env = {
      ...process.env,
      GOPLAN_MIGRATOR_PASSWORD: passwords.migrator,
    };
    for (const key of [
      'POSTGRES_DB',
      'POSTGRES_PORT',
      'POSTGRES_PASSWORD',
      'GOPLAN_DB_PASSWORD',
    ])
      delete env[key];
    const composeArgs = [
      'compose',
      '--project-name',
      project,
      '--env-file',
      envFile,
      '-f',
      join(root, 'infrastructure/compose.yaml'),
    ];
    const compose = (...args) =>
      command('docker', [...composeArgs, ...args], { env });
    const exec = (args, input, execEnv = env) =>
      command(
        'docker',
        [
          ...composeArgs,
          'exec',
          '-T',
          '-e',
          'GOPLAN_MIGRATOR_PASSWORD',
          'db',
          ...args,
        ],
        { env: execEnv, input },
      );
    const psql = (sql, database = 'goplan_qa') =>
      exec(
        [
          'psql',
          '-X',
          '-v',
          'ON_ERROR_STOP=1',
          '-U',
          'postgres',
          '-d',
          database,
        ],
        sql,
      );
    let admin, appPool, migratorPool, application;
    const priorEnv = Object.fromEntries(
      Object.entries(process.env).filter(
        ([key]) => key === 'NODE_ENV' || key.startsWith('DB_'),
      ),
    );
    t.after(async () => {
      try {
        if (application) await application.close();
        await Promise.all([admin?.end(), appPool?.end(), migratorPool?.end()]);
      } finally {
        // No --volumes: retain the fresh QA volume for inspection, including failures.
        try {
          success(
            await compose('down', '--timeout', '10'),
            'isolated Compose cleanup',
          );
        } finally {
          await unlink(envFile).catch((error) => {
            if (error.code !== 'ENOENT') throw error;
          });
          for (const key of Object.keys(process.env))
            if (key === 'NODE_ENV' || key.startsWith('DB_'))
              delete process.env[key];
          Object.assign(process.env, priorEnv);
          t.diagnostic(
            `Preserved QA volume: ${project}_postgres_data; synthetic artifacts: ${folder}`,
          );
        }
      }
    });
    // Ask the OS for an unused port, then pin it for Docker restarts. Docker's
    // published port 0 is reassigned on restart even with --no-recreate.
    const reservation = createServer();
    await new Promise((resolve, reject) => {
      reservation.once('error', reject);
      reservation.listen(0, '127.0.0.1', resolve);
    });
    const selectedPort = reservation.address().port;
    await new Promise((resolve, reject) =>
      reservation.close((error) => (error ? reject(error) : resolve())),
    );
    await writeFile(
      envFile,
      `POSTGRES_DB=goplan_qa\nPOSTGRES_PORT=${selectedPort}\nPOSTGRES_PASSWORD=${passwords.admin}\nGOPLAN_DB_PASSWORD=${passwords.app}\n`,
      { mode: 0o600 },
    );
    success(
      await compose('up', '-d', '--wait', '--wait-timeout', '120', 'db'),
      'Compose startup',
    );
    const binding = success(
      await compose('port', 'db', '5432'),
      'port allocation',
    );
    assert.match(binding, /^127\.0\.0\.1:\d+$/);
    const port = Number(binding.split(':').at(-1));
    assert.equal(port, selectedPort);
    const identity = async () => {
      const id = success(await compose('ps', '-q', 'db'), 'container identity');
      const mounts = success(
        await command(
          'docker',
          [
            'inspect',
            '--format',
            '{{range .Mounts}}{{if eq .Type "volume"}}{{.Name}}{{end}}{{end}}',
            id,
          ],
          { env },
        ),
        'volume identity',
      );
      return { id, mounts };
    };
    const initialIdentity = await identity();
    assert.equal(initialIdentity.mounts, `${project}_postgres_data`);
    const pool = (user, password, database = 'goplan_qa') => {
      const value = new pg.Pool({
        host: '127.0.0.1',
        port,
        database,
        user,
        password,
        max: 3,
        connectionTimeoutMillis: 5000,
        query_timeout: 10000,
      });
      value.on('error', () => {});
      return value;
    };
    admin = pool('postgres', passwords.admin);
    const prepareSql = await readFile(
      join(root, 'infrastructure/prepare-migrations.sql'),
    );
    const provision = async (password) =>
      success(
        await exec(
          [
            'psql',
            '-X',
            '-v',
            'ON_ERROR_STOP=1',
            '--single-transaction',
            '-U',
            'postgres',
            '-d',
            'goplan_qa',
            '-f',
            '-',
          ],
          prepareSql,
          { ...env, GOPLAN_MIGRATOR_PASSWORD: password },
        ),
        'migration role provisioning',
      );
    const checkLegacyAccess = async () => {
      // Each check authenticates again against the original bootstrap password.
      const connection = pool('goplan_app', passwords.app);
      try {
        assert.deepEqual(
          (await connection.query('SELECT id, marker FROM public.qa_sentinel'))
            .rows,
          [{ id: 1, marker: 'synthetic:preserve' }],
        );
        await assert.rejects(
          connection.query('UPDATE public.qa_sentinel SET marker = marker'),
          (error) => error.code === '42501',
        );
      } finally {
        await connection.end();
      }
    };
    await t.test(
      'QA-M1-002 first provisioning preserves bootstrap data and access',
      async () => {
        const { rows } = await admin.query(`
        SELECT to_regrole('goplan_migrator') AS migrator,
               to_regnamespace('goplan_data') AS data,
               to_regnamespace('goplan_migrations') AS history
      `);
        assert.deepEqual(rows, [{ migrator: null, data: null, history: null }]);
        await admin.query(`
        CREATE TABLE public.qa_sentinel(id integer PRIMARY KEY, marker text);
        INSERT INTO public.qa_sentinel VALUES (1, 'synthetic:preserve');
        GRANT SELECT ON public.qa_sentinel TO goplan_app
      `);
        await checkLegacyAccess();
        await provision(passwords.migrator);
        await checkLegacyAccess();
        assert.deepEqual(await identity(), initialIdentity);
      },
    );
    appPool = pool('goplan_app', passwords.app);
    migratorPool = pool('goplan_migrator', passwords.migrator);
    const url = (database) =>
      `postgresql://goplan_migrator:${passwords.migrator}@127.0.0.1:${port}/${database}`;
    const catalog = join(folder, 'catalog');
    await mkdir(catalog);
    const original = join(root, 'backend/migrations');
    for (const name of await readdir(original))
      if (name.endsWith('.sql'))
        await copyFile(join(original, name), join(catalog, name));
    const fixture = async (stamp, slug, sql) => {
      const content = `-- Up Migration\n${sql}\n`;
      const hash = createHash('sha256').update(content).digest('hex');
      const file = join(catalog, `${stamp}_${slug}_${hash}.sql`);
      await writeFile(file, content);
      return file;
    };
    const count = async () =>
      Number(
        (
          await admin.query(
            'SELECT count(*) AS n FROM goplan_migrations.pgmigrations',
          )
        ).rows[0].n,
      );

    await t.test(
      'QA-M1-001 clean baseline, PostGIS and separate roles',
      async () => {
        success(
          await command(
            process.execPath,
            [join(root, 'backend/scripts/migrate.mjs')],
            {
              env: { ...process.env, MIGRATION_DATABASE_URL: url('goplan_qa') },
              timeout: 20000,
            },
          ),
          'real migration CLI',
        );
        assert.equal(await count(), (await readdir(catalog)).length);
        assert.equal(
          (
            await admin.query(
              "SELECT obj_description('goplan_data'::regnamespace) AS comment",
            )
          ).rows[0].comment,
          'GoPlan GP-DB-002 baseline',
        );
        for (const connection of [appPool, migratorPool]) {
          const role = (
            await connection.query(
              'SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user',
            )
          ).rows[0];
          assert.deepEqual(role, {
            rolsuper: false,
            rolcreatedb: false,
            rolcreaterole: false,
            rolreplication: false,
            rolbypassrls: false,
          });
          assert.ok(
            (await connection.query('SELECT PostGIS_Version() AS version'))
              .rows[0].version,
          );
        }
      },
    );
    await t.test(
      'QA-M1-002 existing volume and sentinel survive a pending migration',
      async () => {
        const before = await count();
        success(
          await compose('stop', '--timeout', '10', 'db'),
          'pre-migration volume stop',
        );
        success(
          await compose(
            'up',
            '-d',
            '--wait',
            '--wait-timeout',
            '120',
            '--no-recreate',
            'db',
          ),
          'pre-migration volume restart',
        );
        assert.deepEqual(await identity(), initialIdentity);
        assert.equal(
          success(await compose('port', 'db', '5432'), 'binding after restart'),
          binding,
          'Docker must retain the published port on restart',
        );
        assert.ok(
          (await appPool.query('SELECT PostGIS_Version() AS version')).rows[0]
            .version,
        );
        await fixture(
          '1999999999001',
          'qa_probe',
          "CREATE TABLE goplan_data.qa_probe(id integer PRIMARY KEY, marker text); INSERT INTO goplan_data.qa_probe VALUES(1,'synthetic:probe'); GRANT SELECT,INSERT,UPDATE,DELETE ON goplan_data.qa_probe TO goplan_app;",
        );
        await applyMigrations(url('goplan_qa'), catalog);
        assert.equal(await count(), before + 1);
        assert.equal(
          (
            await admin.query(
              'SELECT marker FROM public.qa_sentinel WHERE id=1',
            )
          ).rows[0].marker,
          'synthetic:preserve',
        );
      },
    );
    await t.test(
      'QA-M1-002 repeated provisioning preserves data, grants, history and credentials',
      async () => {
        const readGrants = async () =>
          (
            await admin.query(`
          SELECT nspname AS object, nspowner AS owner, nspacl::text AS acl
          FROM pg_namespace WHERE nspname IN ('public', 'goplan_data', 'goplan_migrations')
          UNION ALL
          SELECT oid::regclass::text, relowner, relacl::text FROM pg_class
          WHERE oid IN ('public.qa_sentinel'::regclass, 'goplan_data.qa_probe'::regclass,
                        'goplan_migrations.pgmigrations'::regclass)
          UNION ALL
          SELECT datname, datdba, datacl::text FROM pg_database WHERE datname = current_database()
          ORDER BY object
        `)
          ).rows;
        const readHistory = async () =>
          (
            await admin.query(
              'SELECT id, name, run_on FROM goplan_migrations.pgmigrations ORDER BY id',
            )
          ).rows;
        const readProbe = async () =>
          (
            await appPool.query(
              'SELECT id, marker FROM goplan_data.qa_probe ORDER BY id',
            )
          ).rows;

        const grants = await readGrants();
        const history = await readHistory();
        const probe = await readProbe();
        assert.deepEqual(probe, [{ id: 1, marker: 'synthetic:probe' }]);
        const alternatePassword = randomBytes(24).toString('hex');
        await provision(alternatePassword);

        assert.deepEqual(await readGrants(), grants);
        assert.deepEqual(await readHistory(), history);
        assert.deepEqual(await readProbe(), probe);
        await checkLegacyAccess();
        const original = pool('goplan_migrator', passwords.migrator);
        const alternate = pool('goplan_migrator', alternatePassword);
        try {
          assert.deepEqual((await original.query('SELECT current_user')).rows, [
            { current_user: 'goplan_migrator' },
          ]);
          await assert.rejects(
            alternate.query('SELECT current_user'),
            (error) => error.code === '28P01',
          );
        } finally {
          await Promise.all([original.end(), alternate.end()]);
        }
      },
    );
    await t.test('QA-M1-003 rerun is a no-op', async () => {
      const before = await count();
      await applyMigrations(url('goplan_qa'), catalog);
      assert.equal(await count(), before);
      assert.equal(
        (
          await admin.query(
            'SELECT count(*)::int AS n FROM goplan_data.qa_probe',
          )
        ).rows[0].n,
        1,
      );
    });
    await t.test(
      'QA-M1-004 concurrent independent processes fail fast without double application',
      async () => {
        const barrier = await admin.connect();
        const key = 782342;
        await barrier.query('SELECT pg_advisory_lock($1)', [key]);
        await fixture(
          '1999999999002',
          'qa_concurrent',
          `SELECT pg_advisory_xact_lock(${key}); INSERT INTO goplan_data.qa_probe VALUES(2,'synthetic:concurrency');`,
        );
        const script = `import { applyMigrations } from ${JSON.stringify(runner)}; try { await applyMigrations(process.env.MIGRATION_DATABASE_URL,process.env.QA_CATALOG); } catch(e) { console.error(e.message); process.exitCode=1; }`;
        const launch = () =>
          command(process.execPath, ['--input-type=module', '-e', script], {
            env: {
              ...process.env,
              MIGRATION_DATABASE_URL: url('goplan_qa'),
              QA_CATALOG: catalog,
            },
            timeout: 20000,
          });
        const first = launch();
        try {
          await until(
            async () =>
              Number(
                (
                  await admin.query(
                    "SELECT count(*) AS n FROM pg_stat_activity WHERE usename='goplan_migrator' AND wait_event='advisory'",
                  )
                ).rows[0].n,
              ) > 0,
            'migration reached deterministic barrier',
          );
          const second = await launch();
          assert.notEqual(second.code, 0);
          assert.match(
            second.stderr.toString(),
            /Ya hay una ejecución de migraciones en curso\./,
          );
        } finally {
          await barrier.query('SELECT pg_advisory_unlock($1)', [key]);
          barrier.release();
          success(await first, 'first concurrent migration');
        }
        assert.equal(
          (
            await admin.query(
              'SELECT count(*)::int AS n FROM goplan_data.qa_probe WHERE id=2',
            )
          ).rows[0].n,
          1,
        );
        const before = await count();
        await applyMigrations(url('goplan_qa'), catalog);
        assert.equal(await count(), before);
      },
    );
    await t.test(
      'QA-M1-005 failed transactional DDL rolls back and can recover',
      async () => {
        const before = await count();
        const file = await fixture(
          '1999999999003',
          'qa_failure',
          'CREATE TABLE goplan_data.qa_rollback(id integer); SELECT 1/0;',
        );
        await assert.rejects(
          applyMigrations(url('goplan_qa'), catalog),
          /division by zero/,
        );
        assert.equal(
          (
            await admin.query(
              "SELECT to_regclass('goplan_data.qa_rollback') AS name",
            )
          ).rows[0].name,
          null,
        );
        assert.equal(await count(), before);
        await unlink(file); // Only an unapplied, suite-owned temporary fixture.
        await applyMigrations(url('goplan_qa'), catalog);
      },
    );
    await t.test(
      'QA-M1-006 application DDL/history writes denied, authorized DML works',
      async () => {
        for (const sql of [
          'CREATE SCHEMA qa_forbidden',
          'CREATE TABLE public.qa_forbidden(id integer)',
          'CREATE TABLE goplan_data.qa_forbidden(id integer)',
          'ALTER TABLE goplan_data.qa_probe ADD COLUMN forbidden integer',
          'DROP TABLE goplan_data.qa_probe',
          'DELETE FROM goplan_migrations.pgmigrations',
        ]) {
          await assert.rejects(
            appPool.query(sql),
            (error) => error.code === '42501',
          );
        }
        await appPool.query(
          "INSERT INTO goplan_data.qa_probe VALUES(3,'synthetic:app')",
        );
        assert.equal(
          (
            await appPool.query(
              'SELECT marker FROM goplan_data.qa_probe WHERE id=3',
            )
          ).rows[0].marker,
          'synthetic:app',
        );
        assert.ok(
          (await appPool.query('SELECT PostGIS_Version() AS version')).rows[0]
            .version,
        );
      },
    );
    await t.test(
      'QA-M1-007 altered applied file is rejected without changing history',
      async () => {
        const file = join(
          catalog,
          (await readdir(catalog)).find((name) => name.includes('_qa_probe_')),
        );
        const content = await readFile(file);
        const before = await count();
        try {
          await writeFile(
            file,
            Buffer.concat([content, Buffer.from('-- changed fixture\n')]),
          );
          await assert.rejects(
            applyMigrations(url('goplan_qa'), catalog),
            /Checksum SHA-256 distinto/,
          );
          assert.equal(await count(), before);
        } finally {
          await writeFile(file, content);
        }
        await applyMigrations(url('goplan_qa'), catalog);
      },
    );
    await t.test(
      'QA-M1-007 divergent ledger, schema marker and ownership are rejected',
      async () => {
        const before = await count();
        const first = (
          await admin.query(
            'SELECT id,name FROM goplan_migrations.pgmigrations ORDER BY id LIMIT 1',
          )
        ).rows[0];
        try {
          await admin.query(
            'UPDATE goplan_migrations.pgmigrations SET name=$1 WHERE id=$2',
            ['synthetic_divergence', first.id],
          );
          await assert.rejects(
            applyMigrations(url('goplan_qa'), catalog),
            /diverge del catálogo/,
          );
          assert.equal(await count(), before);
        } finally {
          await admin.query(
            'UPDATE goplan_migrations.pgmigrations SET name=$1 WHERE id=$2',
            [first.name, first.id],
          );
        }
        try {
          await admin.query(
            "COMMENT ON SCHEMA goplan_data IS 'synthetic divergence'",
          );
          await assert.rejects(
            applyMigrations(url('goplan_qa'), catalog),
            /marcador.*diverge/,
          );
          assert.equal(await count(), before);
        } finally {
          await admin.query(
            "COMMENT ON SCHEMA goplan_data IS 'GoPlan GP-DB-002 baseline'",
          );
        }
        try {
          await admin.query('ALTER SCHEMA goplan_data OWNER TO postgres');
          await assert.rejects(
            applyMigrations(url('goplan_qa'), catalog),
            /Base incompatible/,
          );
          assert.equal(await count(), before);
        } finally {
          await admin.query(
            'ALTER SCHEMA goplan_data OWNER TO goplan_migrator',
          );
        }
        await applyMigrations(url('goplan_qa'), catalog);
      },
    );
    await t.test(
      'backup/restore into a separate database preserves data, ACL and migration history',
      async () => {
        const before = await count();
        const dump = await exec([
          'pg_dump',
          '-U',
          'postgres',
          '-d',
          'goplan_qa',
          '--format=custom',
        ]);
        assert.equal(dump.code, 0);
        assert.ok(dump.stdout.length > 0);
        await writeFile(join(folder, 'synthetic-backup.dump'), dump.stdout, {
          mode: 0o600,
        });
        success(
          await psql('CREATE DATABASE goplan_qa_restore;'),
          'restore database creation',
        );
        const restored = await exec(
          [
            'pg_restore',
            '-U',
            'postgres',
            '-d',
            'goplan_qa_restore',
            '--exit-on-error',
            '--single-transaction',
          ],
          dump.stdout,
        );
        success(restored, 'backup restoration');
        const restoredAdmin = pool(
          'postgres',
          passwords.admin,
          'goplan_qa_restore',
        );
        const restoredApp = pool(
          'goplan_app',
          passwords.app,
          'goplan_qa_restore',
        );
        try {
          assert.equal(
            (
              await restoredAdmin.query(
                'SELECT marker FROM public.qa_sentinel WHERE id=1',
              )
            ).rows[0].marker,
            'synthetic:preserve',
          );
          assert.equal(
            Number(
              (
                await restoredAdmin.query(
                  'SELECT count(*) AS n FROM goplan_migrations.pgmigrations',
                )
              ).rows[0].n,
            ),
            before,
          );
          assert.ok(
            (await restoredApp.query('SELECT PostGIS_Version() AS version'))
              .rows[0].version,
          );
          await assert.rejects(
            restoredApp.query('DELETE FROM goplan_migrations.pgmigrations'),
            (error) => error.code === '42501',
          );
          assert.deepEqual(
            (
              await restoredApp.query(
                'SELECT id,marker FROM goplan_data.qa_probe ORDER BY id',
              )
            ).rows,
            [
              { id: 1, marker: 'synthetic:probe' },
              { id: 2, marker: 'synthetic:concurrency' },
              { id: 3, marker: 'synthetic:app' },
            ],
          );
          await applyMigrations(url('goplan_qa_restore'), catalog);
        } finally {
          await Promise.all([restoredAdmin.end(), restoredApp.end()]);
        }
      },
    );
    await t.test(
      'QA-M1-008 API remains live through isolated DB stop and recovery',
      async () => {
        for (const key of Object.keys(process.env))
          if (key.startsWith('DB_')) delete process.env[key];
        Object.assign(process.env, {
          NODE_ENV: 'test',
          DB_HOST: '127.0.0.1',
          DB_PORT: String(port),
          DB_NAME: 'goplan_qa',
          DB_USER: 'goplan_app',
          DB_PASSWORD: passwords.app,
        });
        application = await createApp({ logger: false });
        await application.listen(0, '127.0.0.1');
        const base = await application.getUrl();
        const check = async (path, status, body) => {
          const response = await fetch(`${base}${path}`, {
            signal: AbortSignal.timeout(10000),
          });
          assert.equal(response.status, status);
          assert.deepEqual(await response.json(), body);
        };
        await check('/ready', 200, { status: 'ready', database: 'up' });
        try {
          success(
            await compose('stop', '--timeout', '10', 'db'),
            'isolated database stop',
          );
          await check('/health', 200, { status: 'ok', service: 'goplan-api' });
          await check('/ready', 503, { status: 'not_ready', database: 'down' });
        } finally {
          success(
            await compose(
              'up',
              '-d',
              '--wait',
              '--wait-timeout',
              '120',
              '--no-recreate',
              'db',
            ),
            'same database restart',
          );
        }
        await until(
          async () =>
            (
              await fetch(`${base}/ready`, {
                signal: AbortSignal.timeout(10000),
              })
            ).status === 200,
          'readiness recovery',
          20000,
        );
        await check('/ready', 200, { status: 'ready', database: 'up' });
        assert.deepEqual(await identity(), initialIdentity);
        assert.equal(
          success(
            await compose('port', 'db', '5432'),
            'binding after recovery',
          ),
          binding,
        );
        assert.equal(
          (
            await admin.query(
              'SELECT marker FROM public.qa_sentinel WHERE id=1',
            )
          ).rows[0].marker,
          'synthetic:preserve',
        );
        t.diagnostic(
          'QA-M1-008 covers existing health/readiness only; protected business operations remain deferred. QA-M1-070 requires the full CI regression on the final SHA.',
        );
      },
    );
    await testIdentityCases(t, { application, admin, appPool, exec });
    await testAuthCases(t, {
      application,
      admin,
      dumpDatabase: async () =>
        success(
          await exec([
            'pg_dump',
            '--data-only',
            '-U',
            'postgres',
            '-d',
            'goplan_qa',
          ]),
          'synthetic auth backup',
        ),
      databaseLogs: async () =>
        success(
          await compose('logs', '--no-color', 'db'),
          'synthetic database logs',
        ),
      stopDatabase: async () =>
        success(
          await compose('stop', '--timeout', '10', 'db'),
          'auth database stop',
        ),
      startDatabase: async () =>
        success(
          await compose(
            'up',
            '-d',
            '--wait',
            '--wait-timeout',
            '120',
            '--no-recreate',
            'db',
          ),
          'auth database restart',
        ),
    });
  },
);
