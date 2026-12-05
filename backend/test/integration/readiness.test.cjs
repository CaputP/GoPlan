const test = require('node:test');
const assert = require('node:assert/strict');

test('without database configuration readiness is 503 while liveness stays 200', async (t) => {
  // Node's default test runner isolates each file in its own process. This file
  // contains one test; restore the environment even when app creation fails.
  const keys = Object.keys(process.env).filter((key) => key.startsWith('DB_'));
  const previous = new Map(
    [...keys, 'NODE_ENV'].map((key) => [key, process.env[key]]),
  );
  let app;
  t.after(async () => {
    try {
      if (app) await app.close();
    } finally {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
  for (const key of keys) delete process.env[key];
  process.env.NODE_ENV = 'test';
  const { createApp } = require('../../dist/app.js');
  app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const baseUrl = await app.getUrl();

  const readiness = await fetch(`${baseUrl}/ready`);
  assert.equal(readiness.status, 503);
  assert.match(
    readiness.headers.get('content-type') || '',
    /^application\/json\b/i,
  );
  assert.deepEqual(await readiness.json(), {
    status: 'not_ready',
    database: 'down',
  });

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), {
    status: 'ok',
    service: 'goplan-api',
  });
});
