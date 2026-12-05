const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');

function runBackend(env) {
  const backendRoot = resolve(__dirname, '../..');
  return spawnSync(process.execPath, [resolve(backendRoot, 'dist/main.js')], {
    cwd: backendRoot,
    env,
    encoding: 'utf8',
    timeout: 30000,
    windowsHide: true,
  });
}

test('the production executable fails before listening without DB configuration', () => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.toUpperCase().startsWith('DB_'),
    ),
  );
  const result = runBackend({
    ...env,
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: '3000',
  });

  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /DB_HOST/);
});

test('the executable fails promptly when PORT is invalid', () => {
  const result = runBackend({
    ...process.env,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: 'not-a-port',
  });
  assert.equal(
    result.error,
    undefined,
    'Invalid configuration must exit instead of timing out',
  );
  assert.equal(result.signal, null);
  assert.equal(typeof result.status, 'number');
  assert.notEqual(
    result.status,
    0,
    'Invalid configuration must produce a failing exit status',
  );
  assert.match(
    `${result.stdout}${result.stderr}`,
    /PORT/,
    'Failure must identify the invalid configuration, not an unrelated startup error',
  );
});
