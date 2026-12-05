const test = require('node:test');
const assert = require('node:assert/strict');
const { Pool } = require('pg');
const { createApp } = require('../../dist/app.js');
const { readDatabaseEnv } = require('../../dist/database/database.config.js');

test('real database supports readiness and spatial queries with the application role', async (t) => {
  const config = readDatabaseEnv(process.env);
  assert.ok(
    config,
    'Configure all DB_* variables before running test:database',
  );
  const pool = new Pool({
    host: config.host,
    port: config.port,
    database: config.name,
    user: config.user,
    password: config.password,
    max: 1,
    connectionTimeoutMillis: 5000,
    query_timeout: 5000,
  });
  let app;
  t.after(async () => {
    try {
      if (app) await app.close();
    } finally {
      await pool.end();
    }
  });

  const role = await pool.query(
    'SELECT rolname, rolsuper FROM pg_roles WHERE rolname = current_user',
  );
  assert.equal(role.rows.length, 1);
  assert.equal(role.rows[0].rolname, config.user);
  assert.equal(
    role.rows[0].rolsuper,
    false,
    'Run database checks using the non-superuser application role',
  );

  const extension = await pool.query(
    "SELECT extversion FROM pg_extension WHERE extname = 'postgis'",
  );
  assert.equal(
    extension.rows.length,
    1,
    'PostGIS must be installed in the application database',
  );
  assert.ok(extension.rows[0].extversion);

  // Synthetic points, not user locations. Geography returns meters; one degree
  // along the equator is approximately 111.3 km. No rows or schema are created.
  const distance = await pool.query(
    'SELECT ST_Distance(ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography) AS meters',
    [0, 0, 1, 0],
  );
  const meters = Number(distance.rows[0].meters);
  assert.ok(
    Number.isFinite(meters) && meters > 111000 && meters < 112000,
    'PostGIS geography distance must be returned in meters',
  );

  app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const response = await fetch(`${await app.getUrl()}/ready`);
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-type') || '',
    /^application\/json\b/i,
  );
  assert.deepEqual(await response.json(), { status: 'ready', database: 'up' });
});
