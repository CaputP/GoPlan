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
  const cancel = `/v1/verifications/university/requests/${randomUUID()}/cancel`;
  const own = '/v1/me/verifications';
  const auth = 'Bearer ' + randomBytes(32).toString('base64url');
  const syntheticPrivateEmail = 'transport-private@example.invalid';
  const firstIssue = {
    institutionalEmail: syntheticPrivateEmail,
    expectedVerificationId: null,
  };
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

  for (const path of [challenge, cancel]) {
    await expectError(
      await submit(path, '{}', 'application/json', null),
      401,
      'AUTH_REQUIRED',
    );
  }
  await expectError(
    await fetch(base + own, { signal: AbortSignal.timeout(5000) }),
    401,
    'AUTH_REQUIRED',
  );
  await expectError(
    await submit(challenge, JSON.stringify(firstIssue), 'text/plain'),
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
    JSON.stringify({ institutionalEmail: syntheticPrivateEmail }),
    JSON.stringify({
      ...firstIssue,
      institutionalEmail: { address: syntheticPrivateEmail },
    }),
    JSON.stringify({
      ...firstIssue,
      status: 'approved',
    }),
    ...['', 'null', 'not-a-uuid', false, 0, {}, []].map(
      (expectedVerificationId) =>
        JSON.stringify({ ...firstIssue, expectedVerificationId }),
    ),
    `{"institutionalEmail":"${syntheticPrivateEmail}","institutionalEmail":"${syntheticPrivateEmail}","expectedVerificationId":null}`,
    `{"institutionalEmail":"${syntheticPrivateEmail}","expectedVerificationId":"${randomUUID()}","expectedVerificationId":null}`,
  ]) {
    await expectError(await submit(challenge, body), 400, 'VALIDATION_ERROR');
  }
  await expectError(
    await submit(
      challenge,
      JSON.stringify({ ...firstIssue, institutionalEmail: 'x'.repeat(32768) }),
    ),
    413,
    'PAYLOAD_TOO_LARGE',
  );
  await expectError(
    await submit(challenge + '?role=reviewer', JSON.stringify(firstIssue)),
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
  await expectError(
    await submit(
      '/v1/verifications/university/requests/not-a-uuid/cancel',
      '{}',
    ),
    404,
    'NOT_FOUND',
  );
  await expectError(
    await submit(cancel + '?userId=synthetic', '{}'),
    400,
    'VALIDATION_ERROR',
  );
  await expectError(
    await submit(cancel, '{}', 'text/plain'),
    415,
    'UNSUPPORTED_MEDIA_TYPE',
  );
  for (const body of [
    { dni: 'synthetic' },
    { evidence: 'example.invalid' },
    { age: 18 },
    { userId: randomUUID() },
    { reasonCode: 'USER_CANCELLED' },
    [],
  ]) {
    for (const path of [manual, cancel]) {
      await expectError(
        await submit(path, JSON.stringify(body)),
        400,
        'VALIDATION_ERROR',
      );
    }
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
