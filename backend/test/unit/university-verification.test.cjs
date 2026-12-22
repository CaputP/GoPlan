const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, createHmac } = require('node:crypto');

const {
  normalizeInstitutionalEmail,
  generateUniversityCode,
  universityCodeDigest,
  matchesUniversityCode,
  rateDigest,
} = require('../../dist/university-verification/verification-otp.js');
const {
  createUniversityVerificationConfig,
} = require('../../dist/university-verification/verification-config.js');
const {
  createUniversityMailer,
  dispatchUniversityCode,
} = require('../../dist/university-verification/verification-mailer.js');
const {
  reserveRate,
  challengeAvailable,
  issueAvailableAt,
} = require('../../dist/university-verification/verification-repository.js');

test('GP-DEC-049 the account interval ends exactly 60 seconds after the last issue', () => {
  const latest = new Date('2026-12-21T12:00:00.123Z');
  const deadline = latest.getTime() + 60_000;
  assert.equal(issueAvailableAt(null, latest), null);
  for (const offset of [-1, 0, 1]) {
    assert.deepEqual(
      issueAvailableAt(latest, new Date(deadline + offset)),
      offset < 0 ? new Date(deadline) : null,
    );
  }
});

test('GP-DEC-047 cancellation or code invalidation independently prevents confirmation', () => {
  const at = new Date('2026-12-21T12:00:00.000Z');
  for (const delivery_status of ['accepted', 'uncertain']) {
    const active = {
      verification_status: 'pending',
      delivery_status,
      attempts: 0,
      consumed_at: null,
      invalidated_at: null,
      expires_at: new Date(at.getTime() + 600_000),
    };
    assert.equal(challengeAvailable(active, at), true);
    assert.equal(
      challengeAvailable({ ...active, verification_status: 'cancelled' }, at),
      false,
    );
    assert.equal(
      challengeAvailable({ ...active, invalidated_at: at }, at),
      false,
    );
  }
});

test('QA-M1-035 a code is unavailable at and after its ten-minute deadline', () => {
  const start = Date.UTC(2026, 11, 20, 14);
  const challenge = {
    verification_status: 'pending',
    attempts: 0,
    consumed_at: null,
    invalidated_at: null,
    delivery_status: 'accepted',
    expires_at: new Date(start + 600000),
  };
  for (const ms of [599999, 600000, 600001]) {
    assert.equal(
      challengeAvailable(challenge, new Date(start + ms)),
      ms < 600000,
    );
  }
});

const key = Buffer.alloc(32, 17);
const challengeId = '00500000-0000-4000-8000-000000000010';
const userId = '00500000-0000-4000-8000-000000000020';
const emailKey = 'alexa+qa@students.universidad-a.example';
const origin = '192.0.2.10';

test('QA-M1-033 generates six-character numeric codes', () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    assert.match(generateUniversityCode(), /^\d{6}$/);
  }
});

test('QA-M1-033 HMAC binds a code to its challenge and rejects other codes, IDs and keys', () => {
  const code = '001234';
  const digest = universityCodeDigest(key, challengeId, code);
  const expected = createHmac('sha256', key)
    .update(`goplan:university:otp:v1\0${challengeId}\0${code}`)
    .digest();

  assert.equal(digest.length, 32);
  assert.deepEqual(digest, expected);
  assert.equal(matchesUniversityCode(key, challengeId, code, digest), true);
  assert.equal(
    matchesUniversityCode(key, challengeId, '001235', digest),
    false,
  );
  assert.equal(matchesUniversityCode(key, userId, code, digest), false);
  assert.equal(
    matchesUniversityCode(Buffer.alloc(32, 18), challengeId, code, digest),
    false,
  );
  assert.equal(
    matchesUniversityCode(key, challengeId, code, Buffer.alloc(1)),
    false,
  );
});

test('normalization preserves the mailbox syntax and canonicalizes only ASCII case', () => {
  assert.deepEqual(
    normalizeInstitutionalEmail('Alex.A+QA@Students.Universidad-A.Example'),
    {
      email: 'Alex.A+QA@students.universidad-a.example',
      key: 'alex.a+qa@students.universidad-a.example',
      domain: 'students.universidad-a.example',
    },
  );
  assert.notEqual(
    normalizeInstitutionalEmail('alex.a+qa@students.universidad-a.example').key,
    normalizeInstitutionalEmail('alexa@students.universidad-a.example').key,
  );
  for (const invalid of [
    null,
    123,
    ' a@students.universidad-a.example',
    'a@students.universidad-a.example\n',
    'a@students.universidad-a.example@otro.example',
    '.a@students.universidad-a.example',
    'a.@students.universidad-a.example',
    'a..b@students.universidad-a.example',
    'a b@students.universidad-a.example',
    'álèx@students.universidad-a.example',
    'a@-students.universidad-a.example',
    'a@students-.universidad-a.example',
    'a@students..example',
    'a@students.universidad-a.example.',
    'a@localhost',
    `${'a'.repeat(65)}@students.universidad-a.example`,
    `a@${'x'.repeat(64)}.example`,
  ]) {
    assert.equal(normalizeInstitutionalEmail(invalid), undefined);
  }
  assert.equal(
    normalizeInstitutionalEmail(
      `${'a'.repeat(64)}@students.universidad-a.example`,
    ).key.length,
    64 + 1 + 'students.universidad-a.example'.length,
  );
});

test('rate digests separate account, mailbox and origin namespaces', () => {
  const account = rateDigest(key, 'account', userId);
  const mailbox = rateDigest(key, 'email', emailKey);
  const source = rateDigest(key, 'origin', origin);
  assert.ok([account, mailbox, source].every((digest) => digest.length === 32));
  assert.deepEqual(mailbox, rateDigest(key, 'email', emailKey));
  assert.notDeepEqual(mailbox, rateDigest(key, 'origin', emailKey));
  assert.notDeepEqual(
    mailbox,
    rateDigest(Buffer.alloc(32, 18), 'email', emailKey),
  );
});

test('verification configuration permits only synthetic environments and rejects missing or malformed keys', () => {
  for (const env of ['development', 'test']) {
    assert.deepEqual(createUniversityVerificationConfig({ NODE_ENV: env }), {
      enabled: true,
      hmacKey: null,
    });
    for (const invalid of [
      'a',
      'z'.repeat(64),
      '0'.repeat(64),
      'a'.repeat(63),
      'a'.repeat(65),
    ]) {
      assert.deepEqual(
        createUniversityVerificationConfig({
          NODE_ENV: env,
          UNIVERSITY_OTP_HMAC_KEY: invalid,
        }),
        {
          enabled: true,
          hmacKey: null,
        },
      );
    }
    const configured = createUniversityVerificationConfig({
      NODE_ENV: env,
      UNIVERSITY_OTP_HMAC_KEY: key.toString('hex'),
    });
    assert.equal(configured.enabled, true);
    assert.deepEqual(configured.hmacKey, key);
  }
  for (const env of ['production', 'staging']) {
    assert.deepEqual(
      createUniversityVerificationConfig({
        NODE_ENV: env,
        UNIVERSITY_OTP_HMAC_KEY: key.toString('hex'),
      }),
      { enabled: false, hmacKey: null },
    );
  }
});

test('QA-M1-040 simulated mail accepts synthetic addresses only and delivery outcomes are bounded', async () => {
  const message = {
    institutionalEmail: emailKey,
    code: '001234',
    challengeId,
    expiresAt: new Date('2026-12-20T14:10:00.000Z'),
  };
  for (const env of ['development', 'test']) {
    const mailer = createUniversityMailer({ NODE_ENV: env });
    assert.equal(await dispatchUniversityCode(mailer, message), 'accepted');
    assert.equal(
      await dispatchUniversityCode(mailer, {
        ...message,
        institutionalEmail: 'synthetic@example.com',
      }),
      'failed',
    );
  }
  const disabled = createUniversityMailer({ NODE_ENV: 'production' });
  assert.equal(await dispatchUniversityCode(disabled, message), 'failed');
  assert.equal(
    await dispatchUniversityCode(
      {
        async send() {
          return 'uncertain';
        },
      },
      message,
    ),
    'uncertain',
  );
  assert.equal(
    await dispatchUniversityCode(
      {
        async send() {
          throw new Error('synthetic transport exception');
        },
      },
      message,
    ),
    'uncertain',
  );
});

function rateFixture(counts, elapsedMs = null) {
  const at = new Date('2026-12-20T14:00:00.000Z');
  const locks = [];
  const queries = [];
  const stored = [];
  const cleanup = [];
  const client = {
    async query(sql, parameters = []) {
      if (sql.includes('pg_advisory_xact_lock')) {
        locks.push(BigInt(parameters[0]));
        return { rows: [] };
      }
      if (sql === 'SELECT clock_timestamp() AS at') return { rows: [{ at }] };
      if (sql.includes('max(c.created_at) AS latest')) {
        const latest =
          elapsedMs === null ? null : new Date(at.getTime() - elapsedMs);
        return { rows: [{ latest }] };
      }
      if (sql.includes('SELECT count(*)::integer AS count')) {
        const [, scope] = sql.match(/AND (account|email|origin)_digest=\$2/);
        assert.ok(
          sql.includes("occurred_at > $3::timestamptz - INTERVAL '1 hour'"),
        );
        queries.push({ scope, parameters });
        return { rows: [counts[scope] ?? { count: 0, retry: null }] };
      }
      if (
        sql.includes(
          'INSERT INTO goplan_data.university_verification_rate_events',
        )
      ) {
        stored.push(parameters);
        return { rows: [] };
      }
      if (
        sql.includes(
          'DELETE FROM goplan_data.university_verification_rate_events',
        )
      ) {
        assert.ok(
          sql.includes("occurred_at <= $1::timestamptz - INTERVAL '1 hour'"),
        );
        assert.ok(sql.includes('pg_try_advisory_xact_lock'));
        assert.ok(sql.includes('LIMIT 100'));
        cleanup.push(parameters);
        return { rows: [] };
      }
      throw new Error('Unexpected rate fixture statement.');
    },
  };
  return { client, at, locks, queries, stored, cleanup };
}

test('GP-DEC-049 Retry-After rounds up and combines the issue interval with rolling quotas', async () => {
  for (const [elapsed, quota, expected] of [
    [59_999, 0, 1],
    [60_000, 0, null],
    [10_000, 5, 50],
    [10_000, 90, 90],
  ]) {
    const fixture = rateFixture(
      quota ? { account: { count: 5, retry: quota } } : {},
      elapsed,
    );
    const rate = await reserveRate(
      fixture.client,
      key,
      'issue',
      userId,
      emailKey,
      origin,
    );
    assert.equal(rate.retryAfterSeconds, expected);
    assert.equal(fixture.stored.length, expected === null ? 1 : 0);
  }
});

test('QA-M1-034 rolling hourly reservations enforce all scope limits and persist only admitted events', async () => {
  const limits = {
    issue: { account: 5, email: 5, origin: 30 },
    confirm: { account: 20, email: 20, origin: 100 },
    manual: { account: 5, origin: 30 },
  };
  for (const [operation, byScope] of Object.entries(limits)) {
    const mailbox = operation === 'manual' ? null : emailKey;
    const below = Object.fromEntries(
      Object.entries(byScope).map(([scope, limit]) => [
        scope,
        { count: limit - 1, retry: 50 },
      ]),
    );
    const accepted = rateFixture(below);
    assert.deepEqual(
      await reserveRate(
        accepted.client,
        key,
        operation,
        userId,
        mailbox,
        origin,
      ),
      { at: accepted.at, retryAfterSeconds: null },
    );
    assert.equal(accepted.stored.length, 1);
    assert.equal(accepted.cleanup.length, 1);
    assert.deepEqual(accepted.stored[0], [
      operation,
      rateDigest(key, 'account', userId),
      mailbox ? rateDigest(key, 'email', mailbox) : null,
      rateDigest(key, 'origin', origin),
      accepted.at,
    ]);
    assert.deepEqual(
      accepted.locks,
      accepted.locks.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    );
    assert.equal(accepted.locks.length, Object.keys(byScope).length);
    for (const [scope, limit] of Object.entries(byScope)) {
      const blocked = rateFixture({
        ...below,
        [scope]: { count: limit, retry: 67 },
      });
      assert.deepEqual(
        await reserveRate(
          blocked.client,
          key,
          operation,
          userId,
          mailbox,
          origin,
        ),
        {
          at: blocked.at,
          retryAfterSeconds: 67,
        },
      );
      assert.equal(blocked.stored.length, 0);
      assert.equal(blocked.cleanup.length, 0);
    }
  }
});

test('cross-account email reservations take the same ordered lock and report the longest retry', async () => {
  const first = rateFixture({
    account: { count: 5, retry: 42 },
    email: { count: 5, retry: 91 },
  });
  const second = rateFixture({});
  const emailLock = createHash('sha256')
    .update(`goplan:university:lock:v1\0email\0${emailKey}`)
    .digest()
    .readBigInt64BE(0);
  assert.equal(
    (await reserveRate(first.client, key, 'issue', userId, emailKey, origin))
      .retryAfterSeconds,
    91,
  );
  await reserveRate(
    second.client,
    Buffer.alloc(32, 18),
    'confirm',
    challengeId,
    emailKey,
    '192.0.2.11',
  );
  assert.ok(first.locks.includes(emailLock));
  assert.ok(second.locks.includes(emailLock));
});
