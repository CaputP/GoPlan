import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import sharp from 'sharp';
import { queueBehindLock } from './identity-cases.mjs';
import {
  approveRequest,
  createRequest,
} from '../../dist/university-verification/verification-repository.js';

const universityA = '00400000-0000-4000-8000-000000000001';
const universityB = '00400000-0000-4000-8000-000000000002';
const universityC = '00400000-0000-4000-8000-000000000003';
const challengePath = '/v1/verifications/university/challenges';
const manualPath = '/v1/verifications/university/manual';
const summariesPath = '/v1/me/verifications';
const studentEmail = (name) => `${name}@students.universidad-a.example`;

export async function testUniversityVerificationCases(
  t,
  {
    admin,
    request,
    exchange,
    me,
    logout,
    deliveredMessages,
    universityHmacKey,
    verificationService,
    databaseService,
    setDeliveryOutcome,
    appLogs,
  },
) {
  const photo = await sharp({
    create: { width: 24, height: 24, channels: 3, background: '#432abc' },
  })
    .png()
    .toBuffer();
  const headers = (token) => ({ Authorization: 'Bearer ' + token });
  const post = (path, token, data) =>
    request(path, {
      method: 'POST',
      headers: { ...headers(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  const patch = (token, changes) =>
    request('/v1/me/profile', {
      method: 'PATCH',
      headers: { ...headers(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    });
  const summary = async (token) => {
    const response = await request(summariesPath, { headers: headers(token) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = await response.json();
    assert.deepEqual(Object.keys(result).sort(), [
      'age',
      'serverTime',
      'university',
    ]);
    assert.equal(result.age.effectiveStatus, 'not_started');
    return result.university;
  };
  const error = async (response, status, code) => {
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (status === 401)
      assert.equal(response.headers.get('www-authenticate'), 'Bearer');
    if (status === 429)
      assert.ok(Number(response.headers.get('retry-after')) >= 1);
    const result = await response.json();
    assert.deepEqual(Object.keys(result), ['error']);
    assert.equal(result.error.code, code);
    assert.match(result.error.requestId, /^[0-9a-f-]{36}$/);
    return result;
  };
  const read = async (query, values = []) =>
    (await admin.query(query, values)).rows;
  const activity = async (token) =>
    (
      await read(
        'SELECT last_seen_at FROM goplan_data.sessions WHERE token_digest=$1',
        [createHash('sha256').update(token).digest()],
      )
    )[0].last_seen_at.getTime();
  const complete = async (subject, universityId = universityA) => {
    const account = await exchange('university-' + subject);
    const token = account.accessToken;
    assert.equal(
      (
        await patch(token, {
          givenNames: 'Nombre sintético',
          familyNames: 'Apellido sintético',
          birthDate: '2000-01-15',
          universityId,
          career: 'Carrera sintética',
        })
      ).status,
      200,
    );
    const uploaded = await request('/v1/me/profile/photo', {
      method: 'PUT',
      headers: { ...headers(token), 'Content-Type': 'image/png' },
      body: photo,
    });
    assert.equal(uploaded.status, 200);
    assert.equal((await uploaded.json()).profileComplete, true);
    return { token, id: account.me.id };
  };
  const challenge = (
    token,
    institutionalEmail,
    expectedVerificationId = null,
  ) =>
    post(challengePath, token, { institutionalEmail, expectedVerificationId });
  const confirm = (token, id, code) =>
    post(`${challengePath}/${id}/confirm`, token, { code });
  const cancel = (token, id) =>
    post(`/v1/verifications/university/requests/${id}/cancel`, token, {});
  const expectCancelled = async (response) => {
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(await response.text(), '');
  };
  const manual = (token) => post(manualPath, token, {});
  const issue = async (token, email, expectedVerificationId = null) => {
    const response = await challenge(token, email, expectedVerificationId);
    assert.equal(response.status, 202);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = await response.json();
    assert.deepEqual(Object.keys(result).sort(), [
      'challengeId',
      'expiresAt',
      'resendAfterSeconds',
      'serverTime',
      'verificationId',
    ]);
    assert.equal(result.resendAfterSeconds, 60);
    assert.match(result.challengeId, /^[0-9a-f-]{36}$/);
    const message = deliveredMessages.get(result.challengeId);
    assert.ok(message);
    assert.ok(/^\d{6}$/.test(message.code));
    return { ...result, code: message.code };
  };
  const challengeRow = async (id) =>
    (
      await read('SELECT * FROM goplan_data.email_challenges WHERE id=$1', [id])
    )[0];
  const verificationRow = async (id) =>
    (
      await read('SELECT * FROM goplan_data.verifications WHERE id=$1', [id])
    )[0];
  const cancellations = (id) =>
    read(
      `SELECT actor_id, actor_kind, previous_status, new_status, reason_code, occurred_at
         FROM goplan_data.verification_events
        WHERE verification_id=$1 AND action='cancelled'`,
      [id],
    );
  const inAccountOrder = (account, ...operations) =>
    queueBehindLock(
      admin,
      [
        'SELECT id FROM goplan_data.users WHERE id = $1 FOR NO KEY UPDATE',
        [account.id],
      ],
      'SELECT administrative_status FROM goplan_data.users%',
      operations,
    );
  // Timestamp-dependent QA uses an isolated database and shifts both ends of
  // the immutable ten-minute window by the same amount.
  const shiftChallenge = (id, seconds) =>
    admin.query(
      `UPDATE goplan_data.email_challenges
        SET created_at=created_at-($2::int * interval '1 second'),
            expires_at=expires_at-($2::int * interval '1 second')
      WHERE id=$1`,
      [id, seconds],
    );
  const count = async (table) =>
    Number((await read(`SELECT count(*) AS n FROM goplan_data.${table}`))[0].n);
  const notices = (verificationId) =>
    read(
      'SELECT offset_days, status, scheduled_at FROM goplan_data.renewal_notices WHERE verification_id=$1 ORDER BY offset_days',
      [verificationId],
    );
  const windowOpen = (id) =>
    admin.query(
      `UPDATE goplan_data.verifications SET
       requested_at=now()-interval '7 months',
       decided_at=now()-interval '6 months'+interval '14 days',
       expires_at=now()+interval '14 days' WHERE id=$1`,
      [id],
    );
  const caseTest = async (name, run) =>
    t.test(name, async () => {
      await admin.query(
        'DELETE FROM goplan_data.university_verification_rate_events',
      );
      deliveredMessages.clear();
      setDeliveryOutcome('accepted');
      await run();
    });

  await caseTest(
    'QA-M1-029 verification rejects unauthenticated, incomplete and suspended accounts',
    async () => {
      const before = await count('verifications');
      await error(
        await request(challengePath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institutionalEmail: studentEmail('auth'),
            expectedVerificationId: null,
          }),
        }),
        401,
        'AUTH_REQUIRED',
      );
      const account = await exchange('university-incomplete');
      await error(
        await challenge(account.accessToken, studentEmail('auth')),
        403,
        'PROFILE_INCOMPLETE',
      );
      await error(await manual(account.accessToken), 403, 'PROFILE_INCOMPLETE');
      await error(
        await cancel(account.accessToken, randomUUID()),
        403,
        'PROFILE_INCOMPLETE',
      );
      assert.equal(
        (await summary(account.accessToken)).effectiveStatus,
        'not_started',
      );
      await admin.query(
        "UPDATE goplan_data.users SET administrative_status='suspended' WHERE id=$1",
        [account.me.id],
      );
      await error(await manual(account.accessToken), 401, 'SESSION_INVALID');
      await error(
        await cancel(account.accessToken, randomUUID()),
        401,
        'SESSION_INVALID',
      );
      await error(
        await request(summariesPath, { headers: headers(account.accessToken) }),
        401,
        'SESSION_INVALID',
      );
      assert.equal(await count('verifications'), before);
      assert.equal(deliveredMessages.size, 0);
    },
  );

  await caseTest(
    'QA-M1-032/033 domain policy and new challenge expose only safe metadata',
    async () => {
      const account = await complete('domain-policy');
      const before = await count('email_challenges');
      for (const invalid of [
        'personal@gmail.invalid',
        'x@disabled.universidad-a.example',
        'x@students.universidad-a.example.evil.example',
        'x@mixed.universidad-b.example',
      ]) {
        await error(
          await challenge(account.token, invalid),
          403,
          'DOMAIN_NOT_ELIGIBLE',
        );
      }
      await error(
        await challenge(account.token, 'not-an-email'),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await post(challengePath, account.token, {
          institutionalEmail: studentEmail('metadata'),
          expectedVerificationId: null,
          userId: randomUUID(),
        }),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await request(challengePath, {
          method: 'POST',
          headers: {
            ...headers(account.token),
            'Content-Type': 'application/json',
          },
          body: '{"institutionalEmail":"one@students.universidad-a.example","institutionalEmail":"two@students.universidad-a.example","expectedVerificationId":null}',
        }),
        400,
        'VALIDATION_ERROR',
      );
      assert.equal(await count('email_challenges'), before);
      const email = studentEmail('metadata');
      const issued = await issue(account.token, email);
      const row = await challengeRow(issued.challengeId);
      assert.ok(
        Buffer.isBuffer(row.code_digest) && row.code_digest.length === 32,
      );
      assert.ok(!row.code_digest.equals(Buffer.from(issued.code)));
      const expectedDigest = createHmac('sha256', universityHmacKey)
        .update(
          `goplan:university:otp:v1\0${issued.challengeId}\0${issued.code}`,
        )
        .digest();
      assert.ok(row.code_digest.equals(expectedDigest));
      assert.equal(row.attempts, 0);
      assert.equal(row.expires_at.getTime() - row.created_at.getTime(), 600000);
      assert.equal(row.verification_id, issued.verificationId);
      assert.equal(row.delivery_status, 'accepted');
      const status = await summary(account.token);
      assert.equal(status.effectiveStatus, 'pending');
      assert.equal(status.activeChallenge.challengeId, issued.challengeId);
      assert.equal(status.activeChallenge.deliveryStatus, 'accepted');
      assert.equal(
        status.issueAvailableAt,
        status.activeChallenge.resendAvailableAt,
      );
      assert.ok(!JSON.stringify(status).includes(email));
      assert.equal(
        (await verificationRow(issued.verificationId)).status,
        'pending',
      );
      const own = await (await me(account.token)).json();
      assert.equal(own.verifications.university.effectiveStatus, 'pending');
      assert.equal(own.capabilities.socialEligible, false);
      assert.ok(!JSON.stringify(appLogs).includes(email));
    },
  );

  await caseTest(
    'QA-M1-034 cooldown and accumulated issue quotas survive resends',
    async () => {
      const account = await complete('resends');
      const email = studentEmail('resends');
      let current = await issue(account.token, email);
      await error(
        await challenge(account.token, email, current.verificationId),
        429,
        'RATE_LIMITED',
      );
      for (let i = 1; i < 5; i++) {
        const previous = current;
        await shiftChallenge(previous.challengeId, 61);
        current = await issue(account.token, email, previous.verificationId);
        assert.equal(current.verificationId, previous.verificationId);
        assert.notEqual(current.challengeId, previous.challengeId);
        assert.ok((await challengeRow(previous.challengeId)).invalidated_at);
        await error(
          await confirm(account.token, previous.challengeId, previous.code),
          409,
          'CHALLENGE_UNAVAILABLE',
        );
      }
      await shiftChallenge(current.challengeId, 61);
      await error(
        await challenge(account.token, email, current.verificationId),
        429,
        'RATE_LIMITED',
      );
      const { n } = (
        await read(
          "SELECT count(*)::int AS n FROM goplan_data.university_verification_rate_events WHERE operation='issue'",
        )
      )[0];
      assert.equal(n, 5);
      await expectCancelled(
        await cancel(account.token, current.verificationId),
      );
      const stillLimited = await challenge(
        account.token,
        studentEmail('changed'),
      );
      await error(stillLimited, 429, 'RATE_LIMITED');
      assert.ok(Number(stillLimited.headers.get('retry-after')) > 60);
      const second = await complete('resends-other');
      await error(await challenge(second.token, email), 429, 'RATE_LIMITED');
      await assert.doesNotReject(() =>
        issue(second.token, studentEmail('different')),
      );
    },
  );

  await caseTest(
    'GP-DEC-047/048 cancellation is private, idempotent under contention and retains a single audit event',
    async () => {
      const owner = await complete('cancel-owner');
      const outsider = await complete('cancel-outsider');
      const email = studentEmail('cancel-owner');
      const issued = await issue(owner.token, email);
      const id = issued.verificationId;
      const foreign = await error(
        await cancel(outsider.token, id),
        404,
        'NOT_FOUND',
      );
      const missing = await error(
        await cancel(outsider.token, randomUUID()),
        404,
        'NOT_FOUND',
      );
      assert.equal(foreign.error.message, missing.error.message);
      await error(
        await challenge(outsider.token, email, id),
        409,
        'INVALID_TRANSITION',
      );
      await error(
        await cancel(owner.token, issued.challengeId),
        404,
        'NOT_FOUND',
      );
      await error(
        await challenge(owner.token, email),
        409,
        'INVALID_TRANSITION',
      );
      await error(
        await challenge(owner.token, email, randomUUID()),
        409,
        'INVALID_TRANSITION',
      );
      await error(
        await challenge(owner.token, studentEmail('corrected'), id),
        409,
        'VERIFICATION_PENDING',
      );
      await error(await manual(owner.token), 409, 'VERIFICATION_PENDING');
      assert.equal(deliveredMessages.size, 1);
      const wrong = issued.code === '000000' ? '111111' : '000000';
      await error(
        await confirm(owner.token, issued.challengeId, wrong),
        400,
        'INVALID_CODE',
      );
      const rates = () =>
        read(
          'SELECT id,operation FROM goplan_data.university_verification_rate_events ORDER BY operation',
        );
      const before = await rates();
      assert.deepEqual(
        before.map((entry) => entry.operation),
        ['confirm', 'issue'],
      );
      const remove = () => cancel(owner.token, id);
      const replies = await inAccountOrder(owner, remove, remove);
      for (const response of replies) await expectCancelled(response);
      assert.deepEqual(await rates(), before);
      const stored = await verificationRow(id);
      assert.equal(stored.status, 'cancelled');
      assert.equal(stored.reason_code, 'USER_CANCELLED');
      assert.ok(stored.ended_at);
      assert.equal(stored.institutional_email_key, email);
      assert.deepEqual(await cancellations(id), [
        {
          actor_id: owner.id,
          actor_kind: 'user',
          previous_status: 'pending',
          new_status: 'cancelled',
          reason_code: 'USER_CANCELLED',
          occurred_at: stored.ended_at,
        },
      ]);
      const row = await challengeRow(issued.challengeId);
      assert.ok(row.invalidated_at);
      assert.equal(row.attempts, 1);
      assert.equal(row.consumed_at, null);
      await error(
        await confirm(owner.token, issued.challengeId, issued.code),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      assert.ok(!JSON.stringify(appLogs).includes(email));
    },
  );

  await caseTest(
    'GP-DEC-047/048/049 GET reconciles a discarded reply and a corrected mailbox retains the account wait',
    async () => {
      const owner = await complete('cancel-correct');
      const email = studentEmail('cancel-typo');
      const corrected = studentEmail('cancel-correct');
      const first = await issue(owner.token, email);
      const deadline = new Date(
        Date.parse(first.serverTime) + 60_000,
      ).toISOString();
      // Discard the HTTP reply. The next action relies entirely on the subsequent GET.
      await cancel(owner.token, first.verificationId);
      const current = await summary(owner.token);
      assert.equal(current.effectiveStatus, 'not_started');
      assert.equal(current.pendingRequest, null);
      assert.equal(current.activeChallenge, null);
      assert.equal(current.issueAvailableAt, deadline);
      const own = await (await me(owner.token)).json();
      assert.equal(own.verifications.university.issueAvailableAt, deadline);
      assert.equal(own.capabilities.socialEligible, false);
      const tooEarly = await challenge(owner.token, corrected);
      await error(tooEarly, 429, 'RATE_LIMITED');
      assert.ok(Number(tooEarly.headers.get('retry-after')) <= 60);
      assert.equal(deliveredMessages.size, 1);
      assert.equal(await count('university_verification_rate_events'), 1);
      await shiftChallenge(first.challengeId, 61);
      assert.equal((await summary(owner.token)).issueAvailableAt, null);
      await error(
        await challenge(owner.token, email, first.verificationId),
        409,
        'INVALID_TRANSITION',
      );
      const next = await issue(owner.token, corrected);
      assert.notEqual(next.verificationId, first.verificationId);
      await expectCancelled(await cancel(owner.token, first.verificationId));
      await error(
        await challenge(owner.token, corrected, first.verificationId),
        409,
        'INVALID_TRANSITION',
      );
      assert.equal(
        (await summary(owner.token)).pendingRequest.id,
        next.verificationId,
      );
      assert.equal((await cancellations(first.verificationId)).length, 1);
      assert.equal(deliveredMessages.size, 2);
      assert.equal(await count('university_verification_rate_events'), 2);
      assert.equal(
        (await confirm(owner.token, next.challengeId, next.code)).status,
        200,
      );
    },
  );

  await caseTest(
    'GP-DEC-047 an expired challenge can be cancelled and followed by an explicit manual request',
    async () => {
      const owner = await complete('cancel-expired');
      const issued = await issue(owner.token, studentEmail('cancel-expired'));
      await shiftChallenge(issued.challengeId, 601);
      assert.equal((await summary(owner.token)).activeChallenge, null);
      await error(await manual(owner.token), 409, 'VERIFICATION_PENDING');
      await expectCancelled(await cancel(owner.token, issued.verificationId));
      assert.ok((await challengeRow(issued.challengeId)).invalidated_at);
      assert.equal((await summary(owner.token)).pendingRequest, null);
      const created = await manual(owner.token);
      assert.equal(created.status, 201);
      const pending = await created.json();
      assert.equal(pending.method, 'manual');
      await error(
        await cancel(owner.token, pending.id),
        409,
        'INVALID_TRANSITION',
      );
      assert.equal((await summary(owner.token)).pendingRequest.id, pending.id);
    },
  );

  await caseTest(
    'GP-DEC-047 an audit write failure rolls back cancellation and challenge invalidation together',
    async () => {
      const owner = await complete('cancel-rollback');
      const issued = await issue(owner.token, studentEmail('cancel-rollback'));
      const id = issued.verificationId;
      await admin.query(`
        CREATE FUNCTION goplan_data.qa_cancel_failure() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic cancellation audit failure'; END
        $$;
        CREATE TRIGGER qa_cancel_failure BEFORE INSERT ON goplan_data.verification_events
        FOR EACH ROW WHEN (NEW.action = 'cancelled') EXECUTE FUNCTION goplan_data.qa_cancel_failure()
      `);
      try {
        await error(await cancel(owner.token, id), 503, 'SERVICE_UNAVAILABLE');
      } finally {
        await admin.query(`
          DROP TRIGGER qa_cancel_failure ON goplan_data.verification_events;
          DROP FUNCTION goplan_data.qa_cancel_failure()
        `);
      }
      assert.equal((await verificationRow(id)).status, 'pending');
      assert.equal(
        (await challengeRow(issued.challengeId)).invalidated_at,
        null,
      );
      assert.deepEqual(await cancellations(id), []);
      assert.equal(
        (await confirm(owner.token, issued.challengeId, issued.code)).status,
        200,
      );
    },
  );

  await caseTest(
    'GP-DEC-047 confirmation and cancellation are mutually exclusive in both account lock orders',
    async () => {
      for (const cancelFirst of [true, false]) {
        const owner = await complete('cancel-race-' + cancelFirst);
        const issued = await issue(
          owner.token,
          studentEmail('cancel-race-' + cancelFirst),
        );
        const remove = () => cancel(owner.token, issued.verificationId);
        const accept = () =>
          confirm(owner.token, issued.challengeId, issued.code);
        const [first, second] = await inAccountOrder(
          owner,
          ...(cancelFirst ? [remove, accept] : [accept, remove]),
        );
        if (cancelFirst) {
          await expectCancelled(first);
          await error(second, 409, 'CHALLENGE_UNAVAILABLE');
        } else {
          assert.equal(first.status, 200);
          await error(second, 409, 'INVALID_TRANSITION');
        }
        const code = await challengeRow(issued.challengeId);
        assert.equal(Boolean(code.consumed_at), !cancelFirst);
        assert.equal(Boolean(code.invalidated_at), cancelFirst);
        assert.equal(
          (await cancellations(issued.verificationId)).length,
          cancelFirst ? 1 : 0,
        );
        assert.equal(
          (await notices(issued.verificationId)).length,
          cancelFirst ? 0 : 2,
        );
        const current = await summary(owner.token);
        assert.equal(current.pendingRequest, null);
        assert.equal(
          current.effectiveStatus,
          cancelFirst ? 'not_started' : 'approved',
        );
      }
    },
  );

  await caseTest(
    'GP-DEC-048 a queued resend cannot create a new verification after cancellation wins',
    async () => {
      const owner = await complete('cancel-before-resend');
      const email = studentEmail('cancel-before-resend');
      const issued = await issue(owner.token, email);
      await shiftChallenge(issued.challengeId, 61);
      const [cancelled, resend] = await inAccountOrder(
        owner,
        () => cancel(owner.token, issued.verificationId),
        () => challenge(owner.token, email, issued.verificationId),
      );
      await expectCancelled(cancelled);
      await error(resend, 409, 'INVALID_TRANSITION');
      assert.equal((await summary(owner.token)).pendingRequest, null);
      assert.equal(deliveredMessages.size, 1);
      assert.equal(await count('university_verification_rate_events'), 1);
    },
  );

  await caseTest(
    'GP-DEC-047/049 cancellation during resend invalidates every challenge before a late delivery receipt',
    async () => {
      const owner = await complete('cancel-in-flight');
      const email = studentEmail('cancel-in-flight');
      const first = await issue(owner.token, email);
      await shiftChallenge(first.challengeId, 61);
      let release;
      setDeliveryOutcome(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const sending = challenge(owner.token, email, first.verificationId);
      try {
        const deadline = Date.now() + 2000;
        while (deliveredMessages.size < 2 && Date.now() < deadline)
          await delay(20);
        assert.equal(deliveredMessages.size, 2);
        await expectCancelled(await cancel(owner.token, first.verificationId));
      } finally {
        release('accepted');
        await sending;
      }
      await error(await sending, 409, 'CHALLENGE_UNAVAILABLE');
      const current = await summary(owner.token);
      assert.equal(current.pendingRequest, null);
      assert.equal(current.activeChallenge, null);
      assert.ok(current.issueAvailableAt);
      assert.equal(await count('university_verification_rate_events'), 2);
      for (const { challengeId, code } of deliveredMessages.values()) {
        const row = await challengeRow(challengeId);
        assert.equal(row.verification_id, first.verificationId);
        assert.ok(row.invalidated_at);
        assert.equal(row.consumed_at, null);
        await error(
          await confirm(owner.token, challengeId, code),
          409,
          'CHALLENGE_UNAVAILABLE',
        );
      }
      assert.equal((await cancellations(first.verificationId)).length, 1);
    },
  );

  await caseTest(
    'QA-M1-034 aggregate origin quota uses the rolling hour and cannot be bypassed by a new account',
    async () => {
      const account = await complete('origin-limit');
      const origin = createHmac('sha256', universityHmacKey)
        .update('goplan:university:rate:v1\0origin\0' + '127.0.0.1')
        .digest();
      // Each fixture row corresponds to an emission from a different synthetic account.
      await admin.query(
        `INSERT INTO goplan_data.university_verification_rate_events
      (operation,account_digest,email_digest,origin_digest,occurred_at)
      SELECT 'issue',sha256(convert_to(gen_random_uuid()::text,'UTF8')),
             sha256(convert_to(gen_random_uuid()::text,'UTF8')),$1,clock_timestamp()
      FROM generate_series(1,30)`,
        [origin],
      );
      await error(
        await challenge(account.token, studentEmail('origin-limit')),
        429,
        'RATE_LIMITED',
      );
      assert.equal(deliveredMessages.size, 0);
      await admin.query(
        "UPDATE goplan_data.university_verification_rate_events SET occurred_at=occurred_at-interval '1 hour'",
      );
      await issue(account.token, studentEmail('origin-limit'));
    },
  );

  await caseTest(
    'QA-M1-035/036/037 expired, foreign and exhausted codes never approve',
    async () => {
      const owner = await complete('challenge-owner');
      const outsider = await complete('challenge-outsider');
      const email = studentEmail('attempts');
      const expired = await issue(owner.token, email);
      await shiftChallenge(expired.challengeId, 601);
      await error(
        await confirm(owner.token, expired.challengeId, expired.code),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      const issued = await issue(owner.token, email, expired.verificationId);
      await error(
        await confirm(outsider.token, issued.challengeId, issued.code),
        404,
        'NOT_FOUND',
      );
      await error(
        await confirm(outsider.token, randomUUID(), issued.code),
        404,
        'NOT_FOUND',
      );
      assert.equal((await challengeRow(issued.challengeId)).attempts, 0);
      const wrong = issued.code === '000000' ? '111111' : '000000';
      for (let i = 1; i <= 5; i++) {
        await error(
          await confirm(owner.token, issued.challengeId, wrong),
          400,
          'INVALID_CODE',
        );
        assert.equal((await challengeRow(issued.challengeId)).attempts, i);
      }
      assert.ok((await challengeRow(issued.challengeId)).invalidated_at);
      await error(
        await confirm(owner.token, issued.challengeId, issued.code),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      assert.equal((await summary(owner.token)).effectiveStatus, 'pending');
      assert.equal(
        (await verificationRow(issued.verificationId)).status,
        'pending',
      );
      assert.equal((await notices(issued.verificationId)).length, 0);
      await expectCancelled(await cancel(owner.token, issued.verificationId));
      assert.equal((await manual(owner.token)).status, 201);
    },
  );

  await caseTest(
    'QA-M1-036 aggregate confirmation quota survives challenge reissue',
    async () => {
      const account = await complete('confirmation-quota');
      const email = studentEmail('confirmation-quota');
      let pendingId = null;
      for (let challengeNumber = 0; challengeNumber < 4; challengeNumber++) {
        const current = await issue(account.token, email, pendingId);
        pendingId = current.verificationId;
        const wrong = current.code === '000000' ? '111111' : '000000';
        for (let attempt = 0; attempt < 5; attempt++) {
          await error(
            await confirm(account.token, current.challengeId, wrong),
            400,
            'INVALID_CODE',
          );
        }
        await shiftChallenge(current.challengeId, 61);
      }
      const blocked = await issue(account.token, email, pendingId);
      await error(
        await confirm(account.token, blocked.challengeId, blocked.code),
        429,
        'RATE_LIMITED',
      );
      assert.equal((await challengeRow(blocked.challengeId)).attempts, 0);
      assert.equal(
        (await verificationRow(blocked.verificationId)).status,
        'pending',
      );
    },
  );

  await caseTest(
    'QA-M1-038 concurrent confirmations consume one code and create unique renewal notices',
    async () => {
      const account = await complete('concurrent-confirm');
      const issued = await issue(
        account.token,
        studentEmail('concurrent-confirm'),
      );
      const responses = await Promise.all([
        confirm(account.token, issued.challengeId, issued.code),
        confirm(account.token, issued.challengeId, issued.code),
      ]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
      const accepted = await responses.find((r) => r.status === 200).json();
      assert.equal(accepted.verification.status, 'approved');
      assert.equal(accepted.summary.effectiveStatus, 'approved');
      await error(
        responses.find((r) => r.status === 409),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      const stored = await verificationRow(issued.verificationId);
      const relatedNotices = await notices(stored.id);
      assert.deepEqual(
        relatedNotices.map((n) => n.offset_days),
        [7, 30],
      );
      for (const notice of relatedNotices) {
        assert.equal(notice.status, 'scheduled');
        assert.equal(
          stored.expires_at.getTime() - notice.scheduled_at.getTime(),
          notice.offset_days * 86400000,
        );
      }
      assert.ok((await challengeRow(issued.challengeId)).consumed_at);
      assert.equal((await summary(account.token)).effectiveStatus, 'approved');
      const own = await (await me(account.token)).json();
      assert.equal(own.verifications.age.effectiveStatus, 'not_started');
      assert.equal(own.capabilities.socialEligible, false);
      assert.equal(own.capabilities.discoverAuthorized, false);
      assert.equal(
        (
          await read(
            "SELECT count(*)::int AS n FROM goplan_data.verification_events WHERE verification_id=$1 AND action='approved'",
            [stored.id],
          )
        )[0].n,
        1,
      );
    },
  );

  await caseTest(
    'QA-M1-032/039 control of mixed or duplicate institutional email leaves review pending',
    async () => {
      const mixed = await complete('mixed', universityB);
      const mixedCode = await issue(
        mixed.token,
        'qa@mixed.universidad-b.example',
      );
      const mixedResponse = await confirm(
        mixed.token,
        mixedCode.challengeId,
        mixedCode.code,
      );
      assert.equal(mixedResponse.status, 200);
      const mixedResult = await mixedResponse.json();
      assert.equal(mixedResult.verification.status, 'pending');
      assert.equal(mixedResult.verification.method, 'manual');
      assert.equal(mixedResult.summary.activeChallenge, null);
      await error(
        await cancel(mixed.token, mixedCode.verificationId),
        409,
        'INVALID_TRANSITION',
      );
      const reviewed = await complete('manual-domain', universityC);
      const reviewedCode = await issue(
        reviewed.token,
        'qa@manual.universidad-c.example',
      );
      const reviewedResponse = await confirm(
        reviewed.token,
        reviewedCode.challengeId,
        reviewedCode.code,
      );
      assert.equal(reviewedResponse.status, 200);
      assert.equal(
        (await reviewedResponse.json()).verification.method,
        'manual',
      );
      const first = await complete('email-conflict-first');
      const second = await complete('email-conflict-second');
      const email = studentEmail('shared');
      const codeA = await issue(first.token, email);
      const codeB = await issue(second.token, email.toUpperCase());
      const responses = await Promise.all([
        confirm(first.token, codeA.challengeId, codeA.code),
        confirm(second.token, codeB.challengeId, codeB.code),
      ]);
      assert.deepEqual(
        responses.map((r) => r.status),
        [200, 200],
      );
      const payloads = await Promise.all(responses.map((r) => r.json()));
      assert.deepEqual(payloads.map((p) => p.verification.status).sort(), [
        'approved',
        'pending',
      ]);
      assert.equal(
        payloads.find((p) => p.verification.status === 'pending').verification
          .method,
        'manual',
      );
      assert.ok(!JSON.stringify(payloads).includes(email));
      const approvals = await read(
        "SELECT count(*)::int AS n FROM goplan_data.verifications WHERE institutional_email_key=$1 AND status='approved'",
        [email],
      );
      assert.equal(approvals[0].n, 1);
    },
  );

  await caseTest(
    'QA-M1-040 delivery failure and uncertain result retain safe challenge transitions',
    async () => {
      const account = await complete('delivery-failure');
      const email = studentEmail('delivery-failure');
      const beforeFailure = await activity(account.token);
      await delay(15);
      setDeliveryOutcome('failed');
      await error(
        await challenge(account.token, email),
        503,
        'SERVICE_UNAVAILABLE',
      );
      assert.equal(await activity(account.token), beforeFailure);
      const failedMessage = [...deliveredMessages.values()][0];
      assert.ok(failedMessage);
      const failed = await challengeRow(failedMessage.challengeId);
      assert.equal(failed.delivery_status, 'failed');
      assert.ok(failed.invalidated_at);
      await error(
        await confirm(account.token, failed.id, failedMessage.code),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      await error(
        await challenge(account.token, email, failed.verification_id),
        429,
        'RATE_LIMITED',
      );
      await shiftChallenge(failed.id, 61);
      const beforeUncertain = await activity(account.token);
      await delay(15);
      setDeliveryOutcome('uncertain');
      await error(
        await challenge(account.token, email, failed.verification_id),
        503,
        'SERVICE_UNAVAILABLE',
      );
      assert.equal(await activity(account.token), beforeUncertain);
      const status = await summary(account.token);
      assert.equal(status.activeChallenge.deliveryStatus, 'uncertain');
      await error(
        await challenge(account.token, email, failed.verification_id),
        429,
        'RATE_LIMITED',
      );
      const uncertainCode = deliveredMessages.get(
        status.activeChallenge.challengeId,
      ).code;
      const verified = await confirm(
        account.token,
        status.activeChallenge.challengeId,
        uncertainCode,
      );
      assert.equal(verified.status, 200);
      assert.equal((await summary(account.token)).effectiveStatus, 'approved');
    },
  );

  await caseTest(
    'QA-M1-040 OTP confirmation remains unavailable while delivery is dispatching',
    async () => {
      const account = await complete('delivery-dispatching');
      const email = studentEmail('delivery-dispatching');
      let release;
      setDeliveryOutcome(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const before = await activity(account.token);
      const sending = challenge(account.token, email);
      try {
        const deadline = Date.now() + 2000;
        while (!deliveredMessages.size && Date.now() < deadline)
          await delay(20);
        const message = [...deliveredMessages.values()][0];
        assert.ok(message, 'simulated transport was invoked');
        const row = await challengeRow(message.challengeId);
        assert.equal(row.delivery_status, 'dispatching');
        await error(
          await confirm(account.token, row.id, message.code),
          409,
          'CHALLENGE_UNAVAILABLE',
        );
        const unchanged = await challengeRow(row.id);
        assert.equal(unchanged.attempts, 0);
        assert.equal(unchanged.consumed_at, null);
        assert.equal(await activity(account.token), before);
      } finally {
        release('accepted');
        await sending;
      }
      const issued = await sending;
      assert.equal(issued.status, 202);
      const body = await issued.json();
      const valid = await confirm(
        account.token,
        body.challengeId,
        deliveredMessages.get(body.challengeId).code,
      );
      assert.equal(valid.status, 200);
      assert.equal((await valid.json()).verification.status, 'approved');
    },
  );

  await caseTest(
    'QA-M1-027/040 university change during dispatch invalidates the late receipt',
    async () => {
      const account = await complete('change-during-delivery');
      let release;
      setDeliveryOutcome(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const sending = challenge(
        account.token,
        studentEmail('change-during-delivery'),
      );
      try {
        const deadline = Date.now() + 2000;
        while (!deliveredMessages.size && Date.now() < deadline)
          await delay(20);
        assert.equal(deliveredMessages.size, 1);
        assert.equal(
          (await patch(account.token, { universityId: universityB })).status,
          200,
        );
      } finally {
        release('accepted');
        await sending;
      }
      await error(await sending, 409, 'CHALLENGE_UNAVAILABLE');
      const status = await summary(account.token);
      assert.equal(status.pendingRequest, null);
      assert.equal(status.activeChallenge, null);
      const [message] = deliveredMessages.values();
      assert.ok((await challengeRow(message.challengeId)).invalidated_at);
    },
  );

  await caseTest(
    'QA-M1-038 rollback and incompatible schema leave OTP unconsumed until recovery',
    async () => {
      const account = await complete('rollback-on-notice');
      const issued = await issue(
        account.token,
        studentEmail('rollback-on-notice'),
      );
      const attempt = () =>
        confirm(account.token, issued.challengeId, issued.code);
      await admin.query(
        `CREATE FUNCTION goplan_data.qa_notice_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic notice failure'; END $$`,
      );
      await admin.query(
        'CREATE TRIGGER qa_notice_failure BEFORE INSERT ON goplan_data.renewal_notices FOR EACH ROW EXECUTE FUNCTION goplan_data.qa_notice_failure()',
      );
      try {
        await error(await attempt(), 503, 'SERVICE_UNAVAILABLE');
      } finally {
        await admin.query(
          'DROP TRIGGER qa_notice_failure ON goplan_data.renewal_notices',
        );
        await admin.query('DROP FUNCTION goplan_data.qa_notice_failure()');
      }
      const index = 'verifications_approved_email_idx';
      const [original] = await read(
        'SELECT pg_get_indexdef($1::regclass) AS sql',
        ['goplan_data.' + index],
      );
      await admin.query('DROP INDEX goplan_data.' + index);
      try {
        await admin.query(
          'CREATE UNIQUE INDEX ' +
            index +
            " ON goplan_data.verifications (institutional_email_key, user_id) WHERE type='university' AND status='approved' AND institutional_email_key IS NOT NULL",
        );
        await error(await attempt(), 503, 'SERVICE_UNAVAILABLE');
      } finally {
        await admin.query('DROP INDEX IF EXISTS goplan_data.' + index);
        await admin.query(original.sql);
      }
      const stored = await challengeRow(issued.challengeId);
      assert.equal(stored.attempts, 0);
      assert.equal(stored.consumed_at, null);
      assert.equal(
        (await verificationRow(issued.verificationId)).status,
        'pending',
      );
      assert.equal((await notices(issued.verificationId)).length, 0);
      assert.equal(
        (
          await read(
            "SELECT id FROM goplan_data.verification_events WHERE verification_id=$1 AND action IN ('approved','email_control_proved')",
            [issued.verificationId],
          )
        ).length,
        0,
      );
      assert.equal((await attempt()).status, 200);
      assert.equal((await notices(issued.verificationId)).length, 2);
    },
  );

  await caseTest(
    'QA-M1-041 manual request has strict empty shape and one pending row',
    async () => {
      const account = await complete('manual-request');
      await error(
        await post(manualPath, account.token, { document: 'synthetic' }),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await post(manualPath, account.token, { dni: '99999999' }),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await post(manualPath, account.token, {
          url: 'https://example.invalid',
        }),
        400,
        'VALIDATION_ERROR',
      );
      const responses = await Promise.all([
        manual(account.token),
        manual(account.token),
      ]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
      const created = await responses.find((r) => r.status === 201).json();
      assert.equal(created.status, 'pending');
      assert.equal(created.method, 'manual');
      await error(
        responses.find((r) => r.status === 409),
        409,
        'VERIFICATION_PENDING',
      );
      assert.equal(
        (await summary(account.token)).pendingRequest.id,
        created.id,
      );
      assert.equal(
        (
          await read(
            "SELECT count(*)::int AS n FROM goplan_data.verifications WHERE user_id=$1 AND status='pending'",
            [account.id],
          )
        )[0].n,
        1,
      );
      // QA-M1-042: this fixture is a historical decision, not an administrative endpoint.
      await admin.query(
        "UPDATE goplan_data.verifications SET status='rejected', decided_at=now(), reason_code='INSUFFICIENT_EVIDENCE' WHERE id=$1",
        [created.id],
      );
      assert.equal(
        (await summary(account.token)).lastRejection.reasonCode,
        'INSUFFICIENT_EVIDENCE',
      );
      const retried = await manual(account.token);
      assert.equal(retried.status, 201);
      assert.notEqual((await retried.json()).id, created.id);
    },
  );

  await caseTest(
    'QA-M1-055/056/058 cancelling a renewal preserves the approval, its deadline and scheduled notices',
    async () => {
      const owner = await complete('cancel-renewal');
      const email = studentEmail('cancel-renewal');
      const first = await issue(owner.token, email);
      assert.equal(
        (await confirm(owner.token, first.challengeId, first.code)).status,
        200,
      );
      await windowOpen(first.verificationId);
      await shiftChallenge(first.challengeId, 61);
      const prior = await summary(owner.token);
      const scheduled = await notices(first.verificationId);
      assert.equal(scheduled.length, 2);
      const renewal = await issue(owner.token, email);
      assert.notEqual(renewal.verificationId, first.verificationId);
      await expectCancelled(await cancel(owner.token, renewal.verificationId));
      const current = await summary(owner.token);
      assert.equal(current.effectiveStatus, 'approved');
      assert.deepEqual(current.activeApproval, prior.activeApproval);
      assert.equal(current.renewalAvailableAt, prior.renewalAvailableAt);
      assert.equal(current.pendingRequest, null);
      assert.equal(current.activeChallenge, null);
      assert.deepEqual(await notices(first.verificationId), scheduled);
      assert.deepEqual(await notices(renewal.verificationId), []);
      assert.equal(
        (await verificationRow(renewal.verificationId)).status,
        'cancelled',
      );
      assert.ok((await challengeRow(first.challengeId)).consumed_at);
      assert.ok((await challengeRow(renewal.challengeId)).invalidated_at);
      assert.equal((await manual(owner.token)).status, 201);
      assert.deepEqual(
        (await summary(owner.token)).activeApproval,
        prior.activeApproval,
      );
    },
  );

  await caseTest(
    'QA-M1-055/056/058 renewal window, elapsed expiry and replacement preserve history',
    async () => {
      const account = await complete('renewal');
      const email = studentEmail('renewal');
      const first = await issue(account.token, email);
      assert.equal(
        (await confirm(account.token, first.challengeId, first.code)).status,
        200,
      );
      await error(
        await challenge(account.token, email),
        409,
        'INVALID_TRANSITION',
      );
      await error(await manual(account.token), 409, 'INVALID_TRANSITION');
      await windowOpen(first.verificationId);
      await shiftChallenge(first.challengeId, 61);
      const next = await issue(account.token, email);
      assert.notEqual(first.verificationId, next.verificationId);
      const renewing = await summary(account.token);
      assert.equal(renewing.effectiveStatus, 'approved');
      assert.equal(renewing.activeApproval.id, first.verificationId);
      assert.equal(renewing.pendingRequest.id, next.verificationId);
      await admin.query(
        "UPDATE goplan_data.verifications SET expires_at=now()-interval '1 millisecond' WHERE id=$1",
        [first.verificationId],
      );
      assert.equal((await summary(account.token)).effectiveStatus, 'expired');
      assert.equal(
        (await (await me(account.token)).json()).capabilities.socialEligible,
        false,
      );
      assert.equal(
        (await confirm(account.token, next.challengeId, next.code)).status,
        200,
      );
      assert.equal(
        (await verificationRow(first.verificationId)).status,
        'superseded',
      );
      assert.deepEqual(
        (await notices(first.verificationId)).map((n) => n.status),
        ['cancelled', 'cancelled'],
      );
      assert.deepEqual(
        (await notices(next.verificationId)).map((n) => n.status),
        ['scheduled', 'scheduled'],
      );
      assert.equal(
        (await summary(account.token)).activeApproval.id,
        next.verificationId,
      );
    },
  );

  await caseTest(
    'QA-M1-055/057 exact expiry and six-calendar-month Lima adjustment for common and leap years',
    async () => {
      for (const [label, approvalUtc, expiryUtc] of [
        ['common', '2026-09-01T03:45:00.000Z', '2027-03-01T03:45:00.000Z'],
        ['leap', '2027-09-01T03:45:00.000Z', '2028-03-01T03:45:00.000Z'],
      ]) {
        const account = await complete('calendar-' + label);
        const decisionAt = new Date(approvalUtc);
        const expiresAt = new Date(expiryUtc);
        // Synthetic historical fixture only. This executes the same transactional
        // approval helper used by OTP; there is no administrative route in GP-ID-005.
        const id = await databaseService.transaction(async (client) => {
          await client.query(
            'SELECT id FROM goplan_data.users WHERE id=$1 FOR NO KEY UPDATE',
            [account.id],
          );
          const email = studentEmail('calendar-' + label);
          const pending = await createRequest(
            client,
            account.id,
            universityA,
            'institutional_email',
            { email, key: email },
            new Date(decisionAt.getTime() - 1000),
          );
          await approveRequest(client, account.id, pending.id, decisionAt);
          return pending.id;
        });
        const row = await verificationRow(id);
        assert.equal(row.expires_at.toISOString(), expiryUtc);
        const related = await notices(id);
        assert.deepEqual(
          related.map((n) => n.offset_days),
          [7, 30],
        );
        for (const notice of related) {
          assert.equal(
            notice.scheduled_at.getTime(),
            expiresAt.getTime() - notice.offset_days * 86400000,
          );
        }
        const exactSummary = (milliseconds) =>
          databaseService.transaction((client) =>
            verificationService.summaryForAccount(
              client,
              account.id,
              new Date(expiresAt.getTime() + milliseconds),
            ),
          );
        const before = await exactSummary(-1);
        assert.equal(before.effectiveStatus, 'approved');
        assert.equal(before.activeApproval.id, id);
        assert.equal(
          before.renewalAvailableAt,
          new Date(expiresAt.getTime() - 30 * 86400000).toISOString(),
        );
        for (const offset of [0, 1]) {
          const expired = await exactSummary(offset);
          assert.equal(expired.effectiveStatus, 'expired');
          assert.equal(expired.activeApproval, null);
        }
        assert.equal((await verificationRow(id)).status, 'approved');
      }
    },
  );

  await caseTest(
    'QA-M1-027 university changes invalidate approval, pending challenge and notices atomically',
    async () => {
      const account = await complete('profile-sensitive-change');
      const email = studentEmail('profile-sensitive-change');
      const first = await issue(account.token, email);
      assert.equal(
        (await confirm(account.token, first.challengeId, first.code)).status,
        200,
      );
      await windowOpen(first.verificationId);
      await shiftChallenge(first.challengeId, 61);
      const next = await issue(account.token, email);
      // Same university and unrelated edits retain both existing records.
      assert.equal(
        (
          await patch(account.token, {
            universityId: universityA,
            career: 'Carrera editada sintética',
          })
        ).status,
        200,
      );
      assert.equal(
        (await verificationRow(first.verificationId)).status,
        'approved',
      );
      assert.equal(
        (await verificationRow(next.verificationId)).status,
        'pending',
      );
      await admin.query(
        `CREATE FUNCTION goplan_data.qa_verification_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action IN ('revoked','cancelled') THEN RAISE EXCEPTION 'synthetic forced rollback'; END IF; RETURN NEW; END $$`,
      );
      await admin.query(
        'CREATE TRIGGER qa_verification_failure BEFORE INSERT ON goplan_data.verification_events FOR EACH ROW EXECUTE FUNCTION goplan_data.qa_verification_failure()',
      );
      try {
        await error(
          await patch(account.token, { universityId: universityB }),
          503,
          'SERVICE_UNAVAILABLE',
        );
        assert.equal(
          (await (await me(account.token)).json()).profile.universityId,
          universityA,
        );
        assert.equal(
          (await verificationRow(first.verificationId)).status,
          'approved',
        );
        assert.equal(
          (await verificationRow(next.verificationId)).status,
          'pending',
        );
      } finally {
        await admin.query(
          'DROP TRIGGER qa_verification_failure ON goplan_data.verification_events',
        );
        await admin.query(
          'DROP FUNCTION goplan_data.qa_verification_failure()',
        );
      }
      assert.equal(
        (await patch(account.token, { universityId: universityB })).status,
        200,
      );
      assert.equal(
        (await verificationRow(first.verificationId)).status,
        'revoked',
      );
      assert.equal(
        (await verificationRow(next.verificationId)).status,
        'cancelled',
      );
      assert.ok((await challengeRow(next.challengeId)).invalidated_at);
      await error(
        await cancel(account.token, next.verificationId),
        409,
        'INVALID_TRANSITION',
      );
      await error(
        await challenge(account.token, 'changed@mixed.universidad-b.example'),
        429,
        'RATE_LIMITED',
      );
      assert.deepEqual(
        (await notices(first.verificationId)).map((n) => n.status),
        ['cancelled', 'cancelled'],
      );
      await error(
        await confirm(account.token, next.challengeId, next.code),
        409,
        'CHALLENGE_UNAVAILABLE',
      );
      assert.equal((await logout(account.token)).status, 204);
      await error(await manual(account.token), 401, 'SESSION_INVALID');
      await error(
        await cancel(account.token, next.verificationId),
        401,
        'SESSION_INVALID',
      );
    },
  );

  await caseTest(
    'QA-M1-027/038 concurrent profile change and OTP confirmation cannot leave an obsolete approval',
    async () => {
      const account = await complete('profile-concurrent-verification');
      const issued = await issue(
        account.token,
        studentEmail('profile-concurrent-verification'),
      );
      const [changed, confirmed] = await Promise.all([
        patch(account.token, { universityId: universityB }),
        confirm(account.token, issued.challengeId, issued.code),
      ]);
      assert.equal(changed.status, 200);
      assert.ok([200, 409].includes(confirmed.status));
      const historical = await verificationRow(issued.verificationId);
      assert.ok(['revoked', 'cancelled'].includes(historical.status));
      assert.equal((await summary(account.token)).activeApproval, null);
      const own = await (await me(account.token)).json();
      assert.equal(own.profile.universityId, universityB);
      assert.equal(own.capabilities.socialEligible, false);
      assert.ok(
        (await notices(issued.verificationId)).every(
          (notice) => notice.status === 'cancelled',
        ),
      );
    },
  );
}
