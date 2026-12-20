const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');
const { createApp } = require('../../dist/app.js');

test('university HTTP transport rejects malformed requests without leaking body values', async (t) => {
  const app = await createApp({ logger: false });
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const challenge = '/v1/verifications/university/challenges';
  const confirmation = `${challenge}/${randomUUID()}/confirm`;
  const manual = '/v1/verifications/university/manual';
  const own = '/v1/me/verifications';
  const auth = 'Bearer ' + randomBytes(32).toString('base64url');
  const syntheticPrivateEmail = 'transport-private@example.invalid';
  const submit = (
    path,
    body,
    contentType = 'application/json',
    authorization = auth,
  ) =>
    fetch(base + path, {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body,
      signal: AbortSignal.timeout(5000),
    });
  const expectError = async (response, status, code) => {
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (status === 401)
      assert.equal(response.headers.get('www-authenticate'), 'Bearer');
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.equal(body.error.code, code);
    assert.match(body.error.requestId, /^[0-9a-f-]{36}$/);
    assert.ok(!JSON.stringify(body).includes(syntheticPrivateEmail));
  };

  await expectError(
    await submit(challenge, '{}', 'application/json', null),
    401,
    'AUTH_REQUIRED',
  );
  await expectError(
    await fetch(base + own, { signal: AbortSignal.timeout(5000) }),
    401,
    'AUTH_REQUIRED',
  );
  await expectError(
    await submit(
      challenge,
      JSON.stringify({ institutionalEmail: syntheticPrivateEmail }),
      'text/plain',
    ),
    415,
    'UNSUPPORTED_MEDIA_TYPE',
  );
  await expectError(
    await submit(challenge, '{"institutionalEmail":"' + syntheticPrivateEmail),
    400,
    'VALIDATION_ERROR',
  );
  for (const body of [
    '[]',
    '{}',
    JSON.stringify({ institutionalEmail: { address: syntheticPrivateEmail } }),
    JSON.stringify({
      institutionalEmail: syntheticPrivateEmail,
      status: 'approved',
    }),
    `{"institutionalEmail":"${syntheticPrivateEmail}","institutionalEmail":"${syntheticPrivateEmail}"}`,
  ]) {
    await expectError(await submit(challenge, body), 400, 'VALIDATION_ERROR');
  }
  await expectError(
    await submit(
      challenge,
      JSON.stringify({ institutionalEmail: 'x'.repeat(32768) }),
    ),
    413,
    'PAYLOAD_TOO_LARGE',
  );
  await expectError(
    await submit(
      challenge + '?role=reviewer',
      JSON.stringify({ institutionalEmail: syntheticPrivateEmail }),
    ),
    400,
    'VALIDATION_ERROR',
  );
  for (const body of [
    { code: 123456 },
    { code: '12345' },
    { code: '1234567' },
    { code: 'abcdef' },
    { code: '123456', role: 'reviewer' },
  ]) {
    await expectError(
      await submit(confirmation, JSON.stringify(body)),
      400,
      'VALIDATION_ERROR',
    );
  }
  await expectError(
    await submit(`${challenge}/not-a-uuid/confirm`, '{"code":"000001"}'),
    404,
    'NOT_FOUND',
  );
  for (const body of [
    { dni: 'synthetic' },
    { evidence: 'example.invalid' },
    { age: 18 },
    [],
  ]) {
    await expectError(
      await submit(manual, JSON.stringify(body)),
      400,
      'VALIDATION_ERROR',
    );
  }
  await expectError(
    await fetch(base + own + '?userId=synthetic', {
      headers: { Authorization: auth },
      signal: AbortSignal.timeout(5000),
    }),
    400,
    'VALIDATION_ERROR',
  );
});
