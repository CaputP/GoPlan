const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const test = require('node:test');
const { createApp } = require('../../dist/app.js');

const configured = {
  NODE_ENV: 'development',
  HOST: '127.0.0.1',
  GOOGLE_OAUTH_ENABLED: 'true',
  GOOGLE_OAUTH_WEB_CLIENT_ID: 'fixture-web.apps.googleusercontent.com',
  GOOGLE_OAUTH_ANDROID_CLIENT_ID: 'fixture-android.apps.googleusercontent.com',
  GOOGLE_OAUTH_ALLOWED_SUBJECTS: '123456789012345678901',
  CI: undefined,
  GITHUB_ACTIONS: undefined,
  DB_HOST: '127.0.0.1',
  DB_PORT: '1',
  DB_NAME: 'fixture',
  DB_USER: 'fixture',
  DB_PASSWORD: 'synthetic-unused',
};

function setEnv(values) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test('normal app composition denies Google OAuth outside controlled development', async (t) => {
  const previous = Object.fromEntries(
    Object.keys(configured).map((key) => [key, process.env[key]]),
  );
  t.after(() => setEnv(previous));

  for (const [scenario, overrides] of [
    ['no explicit opt-in', { GOOGLE_OAUTH_ENABLED: undefined }],
    ['no subject allowlist', { GOOGLE_OAUTH_ALLOWED_SUBJECTS: undefined }],
    ['production', { NODE_ENV: 'production' }],
    ['test', { NODE_ENV: 'test' }],
    ['non-loopback bind', { HOST: '0.0.0.0' }],
    ['generic CI', { CI: 'true' }],
    ['GitHub Actions', { GITHUB_ACTIONS: 'true' }],
  ]) {
    await t.test(scenario, async (child) => {
      setEnv({ ...configured, ...overrides });
      const app = await createApp({ logger: false });
      child.after(() => app.close());
      await app.listen(0, '127.0.0.1');
      const base = await app.getUrl();

      for (const [route, body] of [
        [
          '/v1/auth/google/challenge',
          { verifierDigest: randomBytes(32).toString('base64url') },
        ],
        [
          '/v1/auth/google',
          {
            idToken: 'fixture-not-valid-for-Google',
            verifier: randomBytes(32).toString('base64url'),
          },
        ],
      ]) {
        const response = await fetch(base + route, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
        });
        assert.equal(response.status, 503);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.equal(
          (await response.json()).error.code,
          'GOOGLE_AUTH_DISABLED',
        );
        const wrongMethod = await fetch(base + route, {
          signal: AbortSignal.timeout(5000),
        });
        assert.equal(wrongMethod.status, 404);
        assert.equal((await wrongMethod.json()).error.code, 'NOT_FOUND');
      }
    });
  }
});
