const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');

test('the executable fails promptly when PORT is invalid', () => {
  const backendRoot = resolve(__dirname, '../..');
  const result = spawnSync(
    process.execPath,
    [resolve(backendRoot, 'dist/main.js')],
    {
      cwd: backendRoot,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        HOST: '127.0.0.1',
        PORT: 'not-a-port',
      },
      encoding: 'utf8',
      timeout: 8000,
      windowsHide: true,
    },
  );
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
