const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('../../dist/app.js');

test('ordinary app composition keeps Google OAuth disabled even with both client IDs', async (t) => {
  const previous = {
    GOOGLE_OAUTH_WEB_CLIENT_ID: process.env.GOOGLE_OAUTH_WEB_CLIENT_ID,
    GOOGLE_OAUTH_ANDROID_CLIENT_ID: process.env.GOOGLE_OAUTH_ANDROID_CLIENT_ID,
  };
  process.env.GOOGLE_OAUTH_WEB_CLIENT_ID =
    'fixture-web.apps.googleusercontent.com';
  process.env.GOOGLE_OAUTH_ANDROID_CLIENT_ID =
    'fixture-android.apps.googleusercontent.com';
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const app = await createApp({ logger: false });
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const response = await fetch(`${await app.getUrl()}/v1/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: 'fixture-not-valid-for-Google' }),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await response.json()).error.code, 'SERVICE_UNAVAILABLE');
  const wrongMethod = await fetch(`${await app.getUrl()}/v1/auth/google`, {
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(wrongMethod.status, 404);
  assert.equal((await wrongMethod.json()).error.code, 'NOT_FOUND');
});
