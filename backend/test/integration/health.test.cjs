const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../../dist/app.js');

test('GET /health exposes the exact public health contract over HTTP', async (t) => {
  const app = await createApp({ logger: false });
  t.after(async () => {
    await app.close();
  });
  await app.listen(0, '127.0.0.1');
  const baseUrl = await app.getUrl();

  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-type') || '',
    /^application\/json\b/i,
  );
  assert.deepEqual(await response.json(), {
    status: 'ok',
    service: 'goplan-api',
  });

  const missing = await fetch(`${baseUrl}/does-not-exist`);
  assert.equal(missing.status, 404);
  await missing.arrayBuffer();
});
