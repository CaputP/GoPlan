import assert from 'node:assert/strict';
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { formatWithOptions } from 'node:util';
import { Module } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import {
  AuthController,
  AuthTransportFilter,
} from '../../dist/auth/auth.controller.js';
import { AuthService } from '../../dist/auth/auth.service.js';
import { GoogleChallengeRepository } from '../../dist/auth/google-challenge.repository.js';
import { DatabaseModule } from '../../dist/database/database.module.js';
import { DatabaseService } from '../../dist/database/database.service.js';
import {
  GOOGLE_TOKEN_VERIFIER,
  GoogleIdTokenVerifier,
} from '../../dist/auth/google-token-verifier.js';
import { IdentityModule } from '../../dist/identity/identity.module.js';
import { SessionRepository } from '../../dist/identity/session.repository.js';
import { queueBehindLock } from './identity-cases.mjs';
import { createHttpAdapter } from '../../dist/auth/profile-transport.js';
import { testProfileCases } from './profile-cases.mjs';
import { UniversityVerificationService } from '../../dist/university-verification/university-verification.service.js';
import { UNIVERSITY_MAILER } from '../../dist/university-verification/verification-mailer.js';
import { UNIVERSITY_VERIFICATION_CONFIG } from '../../dist/university-verification/verification-config.js';
import { testUniversityVerificationCases } from './university-verification-cases.mjs';

const webId = 'fixture-web.apps.googleusercontent.com';
const androidId = 'fixture-android.apps.googleusercontent.com';
const encode = (json) =>
  Buffer.from(JSON.stringify(json)).toString('base64url');
const sha = (token) => createHash('sha256').update(token).digest();
const randomProof = () => randomBytes(32).toString('base64url');
const hour = 60 * 60 * 1000;

async function errorCode(response, status, code) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['error']);
  assert.deepEqual(Object.keys(body.error).sort(), [
    'code',
    'message',
    'requestId',
  ]);
  assert.equal(body.error.code, code);
  assert.match(body.error.requestId, /^[0-9a-f-]{36}$/);
}

export async function testAuthCases(
  t,
  {
    application,
    admin,
    stopDatabase,
    startDatabase,
    dumpDatabase,
    databaseLogs,
  },
) {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const otherKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const certificates = {
    fixture: keys.publicKey.export({ format: 'pem', type: 'spki' }),
  };
  let certsAvailable = true;
  let certificateReads = 0;
  const verifier = new GoogleIdTokenVerifier(webId, androidId, async () => {
    certificateReads += 1;
    if (!certsAvailable)
      throw new Error('Off-line fixture certificates unavailable');
    return certificates;
  });
  const universityHmacKey = randomBytes(32);
  const deliveredMessages = new Map();
  let deliveryOutcome = 'accepted';
  const universityMailer = {
    async send(message) {
      deliveredMessages.set(message.challengeId, message);
      const outcome = deliveryOutcome;
      deliveryOutcome = 'accepted';
      return outcome;
    },
  };
  class SyntheticAuthModule {}
  Module({
    imports: [DatabaseModule, IdentityModule],
    providers: [
      AuthService,
      GoogleChallengeRepository,
      UniversityVerificationService,
      { provide: UNIVERSITY_MAILER, useValue: universityMailer },
      {
        provide: UNIVERSITY_VERIFICATION_CONFIG,
        useValue: { enabled: true, hmacKey: universityHmacKey },
      },
      { provide: GOOGLE_TOKEN_VERIFIER, useValue: verifier },
      { provide: APP_FILTER, useClass: AuthTransportFilter },
    ],
    controllers: [AuthController],
  })(SyntheticAuthModule);

  const appLogs = [];
  const log = (...args) =>
    appLogs.push(formatWithOptions({ colors: false, depth: 4 }, ...args));
  const app = await NestFactory.create(
    SyntheticAuthModule,
    createHttpAdapter(),
    {
      logger: { log, error: log, warn: log, debug: log, verbose: log },
      rawBody: true,
      abortOnError: false,
    },
  );
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const sessions = app.get(SessionRepository);

  const tokenFor = (
    sub,
    overrides = {},
    privateKey = keys.privateKey,
    header = {},
  ) => {
    const now = Math.floor(Date.now() / 1000);
    const data = [
      encode({ kid: 'fixture', typ: 'JWT', alg: 'RS256', ...header }),
      encode({
        iss: 'https://accounts.google.com',
        aud: webId,
        azp: androidId,
        iat: now - 5,
        exp: now + 600,
        sub: 'synthetic:auth:' + sub,
        email: 'identity@example.invalid',
        email_verified: true,
        ...overrides,
      }),
    ].join('.');
    return (
      data +
      '.' +
      sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')
    );
  };
  const request = (path, options = {}) =>
    fetch(base + path, { signal: AbortSignal.timeout(10000), ...options });
  const post = (path, body, headers = {}) =>
    request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const getMeRaw = (headers, body) =>
    new Promise((resolve, reject) => {
      const request = httpRequest(
        base + '/v1/me',
        {
          headers: ['Host', new URL(base).host, ...headers],
          signal: AbortSignal.timeout(10000),
        },
        async (response) => {
          try {
            const chunks = [];
            for await (const chunk of response) chunks.push(chunk);
            resolve(
              new Response(Buffer.concat(chunks), {
                status: response.statusCode,
                headers: response.headers,
              }),
            );
          } catch (error) {
            reject(error);
          }
        },
      );
      request.on('error', reject);
      request.end(body);
    });
  const requestChallenge = (verifier, headers) =>
    post(
      '/v1/auth/google/challenge',
      { verifierDigest: sha(verifier).toString('base64url') },
      headers,
    );
  const createChallenge = async () => {
    const verifier = randomProof();
    const startedAt = Date.now();
    const response = await requestChallenge(verifier);
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.json();
    assert.deepEqual(Object.keys(body).sort(), ['expiresAt', 'nonce']);
    assert.match(body.nonce, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(body.nonce, verifier);
    const expiresAt = Date.parse(body.expiresAt);
    // Allow for small clock differences between the host and Docker.
    assert.ok(expiresAt >= startedAt + 295000);
    assert.ok(expiresAt <= Date.now() + 305000);
    return { ...body, verifier };
  };
  const login = (idToken, verifier, headers) =>
    post('/v1/auth/google', { idToken, verifier }, headers);
  const prepareLogin = async (subject, overrides = {}) => {
    const { nonce, verifier } = await createChallenge();
    const idToken = tokenFor(subject, { nonce, ...overrides });
    return { nonce, verifier, idToken };
  };
  const me = (accessToken) =>
    request('/v1/me', { headers: { Authorization: 'Bearer ' + accessToken } });
  const logout = (accessToken) =>
    request('/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken },
    });
  const exchange = async (subject, overrides = {}) => {
    const { idToken, verifier } = await prepareLogin(subject, overrides);
    const response = await login(idToken, verifier);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  };
  const activity = async (token) =>
    (
      await admin.query(
        'SELECT last_seen_at, revoked_at, absolute_expires_at FROM goplan_data.sessions WHERE token_digest = $1',
        [sha(token)],
      )
    ).rows[0];
  const totalIdentities = async () =>
    (
      await admin.query(
        'SELECT count(*)::integer AS total FROM goplan_data.google_identities',
      )
    ).rows[0].total;
  const identityCounts = async () =>
    (
      await admin.query(`
        SELECT (SELECT count(*)::integer FROM goplan_data.users) AS users,
               (SELECT count(*)::integer FROM goplan_data.google_identities) AS identities,
               (SELECT count(*)::integer FROM goplan_data.profiles) AS profiles,
               (SELECT count(*)::integer FROM goplan_data.sessions) AS sessions
      `)
    ).rows[0];
  const resetRateWindows = () =>
    admin.query('DELETE FROM goplan_data.google_auth_rate_windows');
  t.beforeEach(resetRateWindows);
  const findChallenge = async (nonce) =>
    (
      await admin.query(
        `SELECT nonce_digest, verifier_digest, expires_at
           FROM goplan_data.google_auth_challenges WHERE nonce_digest = $1`,
        [sha(nonce)],
      )
    ).rows[0];
  const expireChallenge = async (nonce) => {
    const result = await admin.query(
      `UPDATE goplan_data.google_auth_challenges
       SET expires_at = clock_timestamp() - interval '1 second'
       WHERE nonce_digest = $1`,
      [sha(nonce)],
    );
    assert.equal(result.rowCount, 1);
  };
  const expectRateLimit = async (response) => {
    const seconds = Number(response.headers.get('retry-after'));
    assert.ok(Number.isInteger(seconds) && seconds >= 1 && seconds <= 60);
    await errorCode(response, 429, 'GOOGLE_AUTH_RATE_LIMITED');
  };
  const avoidWindowBoundary = async () => {
    const {
      rows: [{ seconds }],
    } = await admin.query(
      'SELECT (60 - EXTRACT(epoch FROM clock_timestamp()) % 60)::float8 AS seconds',
    );
    if (seconds < 3) await delay((seconds + 0.1) * 1000);
  };

  await t.test(
    'QA-M1-009 and 014 exchange issues only an opaque session for an incomplete profile',
    async () => {
      const {
        idToken: googleToken,
        nonce,
        verifier,
      } = await prepareLogin('incomplete', {
        name: 'Untrusted display name',
        hd: 'example.invalid',
        picture: 'https://example.invalid/avatar.png',
      });
      const response = await login(googleToken, verifier);
      assert.equal(response.status, 200);
      const session = await response.json();
      assert.equal(session.tokenType, 'Bearer');
      assert.equal(session.sessionScope, 'normal');
      assert.equal(session.idleTimeoutSeconds, 86400);
      assert.equal(
        Date.parse(session.absoluteExpiresAt) -
          Date.parse(session.me.serverTime),
        168 * hour,
      );
      assert.equal(/^[A-Za-z0-9_-]{43}$/.test(session.accessToken), true);
      assert.equal(session.me.administrativeStatus, 'enabled');
      assert.equal(session.me.profileComplete, false);
      assert.equal(session.me.googlePhotoAvailable, false);
      assert.deepEqual(session.me.profile, {
        givenNames: null,
        familyNames: null,
        loginEmail: 'identity@example.invalid',
        photoRef: null,
        universityId: null,
        universityName: null,
        career: null,
        birthDate: null,
        semester: null,
        bio: null,
      });
      assert.equal(session.me.capabilities.socialEligible, false);
      assert.equal(session.me.capabilities.discoverAuthorized, false);
      assert.equal(
        session.me.verifications.university.effectiveStatus,
        'not_started',
      );
      assert.equal(session.me.verifications.age.effectiveStatus, 'not_started');
      assert.equal(JSON.stringify(session).includes('synthetic:auth:'), false);
      assert.equal(JSON.stringify(session).includes('hostedDomain'), false);
      assert.equal(JSON.stringify(session).includes(googleToken), false);
      const { rows } = await admin.query(
        'SELECT user_id, token_digest FROM goplan_data.sessions WHERE token_digest = $1',
        [sha(session.accessToken)],
      );
      assert.deepEqual(rows, [
        { user_id: session.me.id, token_digest: sha(session.accessToken) },
      ]);
      const own = await me(session.accessToken);
      assert.equal(own.status, 200);
      assert.equal(own.headers.get('cache-control'), 'no-store');
      const ownBody = await own.text();
      assert.equal(ownBody.includes(session.accessToken), false);
      assert.equal(JSON.parse(ownBody).id, session.me.id);
      await errorCode(await me(googleToken), 401, 'SESSION_INVALID');
      const liveChallenge = await createChallenge();
      const dump = await dumpDatabase();
      const logs = appLogs.join('\n') + (await databaseLogs());
      for (const credential of [
        googleToken,
        session.accessToken,
        verifier,
        nonce,
        liveChallenge.verifier,
        liveChallenge.nonce,
      ]) {
        assert.equal(dump.includes(credential), false, 'credential in backup');
        assert.equal(logs.includes(credential), false, 'credential in logs');
      }
    },
  );

  await t.test(
    'QA-M1-010 rejects bad signature, issuer, audience, expiry, subject, email and presenter',
    async () => {
      const before = await identityCounts();
      const now = Math.floor(Date.now() / 1000);
      const { nonce, verifier } = await createChallenge();
      const signed = (subject, overrides = {}, privateKey, header) =>
        tokenFor(subject, { nonce, ...overrides }, privateKey, header);
      const invalidTokens = [
        signed('signature', {}, otherKeys.privateKey),
        signed('issuer', { iss: 'https://example.invalid' }),
        signed('audience', { aud: 'foreign.apps.googleusercontent.com' }),
        signed('expired', { iat: now - 200, exp: now - 1 }),
        signed('subject', { sub: undefined }),
        signed('blank-subject', { sub: ' ' }),
        signed('email-missing', { email: undefined }),
        signed('email-malformed', { email: 'malformed-email' }),
        signed('email-unverified', { email_verified: false }),
        signed('presenter', { azp: 'foreign.apps.googleusercontent.com' }),
        signed('presenter-malformed', { azp: null }),
        signed('algorithm', {}, keys.privateKey, { alg: 'none' }),
        'malformed',
      ];
      for (const [index, idToken] of invalidTokens.entries()) {
        if (index === 9) await resetRateWindows();
        await errorCode(
          await login(idToken, verifier),
          401,
          'GOOGLE_TOKEN_INVALID',
        );
      }
      assert.deepEqual(await identityCounts(), before);
    },
  );

  await t.test(
    'validates auth body, JSON shape, duplicate fields, content type and size',
    async () => {
      const body = (
        value,
        contentType = 'application/json',
        path = '/v1/auth/google',
      ) =>
        request(path, {
          method: 'POST',
          headers: { 'Content-Type': contentType },
          body: value,
        });
      for (const malformed of [
        '{}',
        '[]',
        JSON.stringify({ idToken: 42, verifier: randomProof() }),
        JSON.stringify({
          idToken: 'value',
          verifier: randomProof(),
          role: 'admin',
        }),
        `{"idToken":"first","idToken":"second","verifier":"${randomProof()}"}`,
        JSON.stringify({ idToken: 'value', verifier: 42 }),
      ]) {
        await errorCode(await body(malformed), 400, 'VALIDATION_ERROR');
      }
      for (const malformed of ['not-a-valid-proof', 'A'.repeat(42) + 'B']) {
        await errorCode(
          await login('value', malformed),
          401,
          'GOOGLE_TOKEN_INVALID',
        );
      }
      for (const malformed of [
        '{}',
        JSON.stringify({ verifierDigest: 'A'.repeat(42) + 'B' }),
        JSON.stringify({
          verifierDigest: randomProof(),
          verifier: randomProof(),
        }),
        `{"verifierDigest":"${randomProof()}","verifierDigest":"${randomProof()}"}`,
      ]) {
        await errorCode(
          await body(
            malformed,
            'application/json',
            '/v1/auth/google/challenge',
          ),
          400,
          'VALIDATION_ERROR',
        );
      }
      const secret = 'should-never-appear-in-parser-errors';
      const syntaxError = await body(`{"idToken":"${secret}"`);
      assert.equal((await syntaxError.clone().text()).includes(secret), false);
      await errorCode(syntaxError, 400, 'VALIDATION_ERROR');
      await errorCode(
        await body('{}', 'text/plain'),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      );
      await errorCode(
        await body(JSON.stringify({ idToken: 'A'.repeat(32 * 1024) })),
        413,
        'PAYLOAD_TOO_LARGE',
      );
    },
  );

  await t.test(
    'QA-M1-011 certificate outage denies the exchange before writes',
    async () => {
      const before = await totalIdentities();
      const { idToken, verifier } = await prepareLogin('google-unavailable');
      certsAvailable = false;
      try {
        await errorCode(
          await login(idToken, verifier),
          503,
          'SERVICE_UNAVAILABLE',
        );
        assert.equal(await totalIdentities(), before);
      } finally {
        certsAvailable = true;
      }
    },
  );

  await t.test(
    'QA-M1-012 concurrent distinct challenges retain one account and distinct sessions',
    async () => {
      const before = await totalIdentities();
      const firstAttempt = await prepareLogin('concurrent', {
        given_name: 'Nombre sintético',
      });
      const secondAttempt = await prepareLogin('concurrent', {
        family_name: 'Apellido sintético',
      });
      assert.notEqual(firstAttempt.nonce, secondAttempt.nonce);
      const [firstResponse, secondResponse] = await queueBehindLock(
        admin,
        ['LOCK TABLE goplan_data.users IN SHARE MODE'],
        'INSERT INTO goplan_data.users%',
        [
          () => login(firstAttempt.idToken, firstAttempt.verifier),
          () => login(secondAttempt.idToken, secondAttempt.verifier),
        ],
      );
      assert.equal(firstResponse.status, 200);
      assert.equal(secondResponse.status, 200);
      const [first, second] = await Promise.all([
        firstResponse.json(),
        secondResponse.json(),
      ]);
      assert.equal(first.me.id, second.me.id);
      assert.equal(first.accessToken !== second.accessToken, true);
      assert.equal(await totalIdentities(), before + 1);
      const profile = await me(first.accessToken);
      assert.equal(profile.status, 200);
      const own = await profile.json();
      assert.equal(own.profile.givenNames, 'Nombre sintético');
      assert.equal(own.profile.familyNames, 'Apellido sintético');
      const { rows } = await admin.query(
        `SELECT (SELECT count(*) FROM goplan_data.users u
                 WHERE NOT EXISTS (SELECT FROM goplan_data.google_identities i WHERE i.user_id = u.id))::int AS orphan,
              (SELECT count(*) FROM goplan_data.sessions WHERE user_id = $1)::int AS sessions`,
        [first.me.id],
      );
      assert.deepEqual(rows, [{ orphan: 0, sessions: 2 }]);
    },
  );

  await t.test(
    'QA-M1-021 requires the signed nonce, original verifier and an unexpired challenge',
    async () => {
      const before = await identityCounts();
      const attempt = await prepareLogin('challenge-validation');
      const otherAttempt = await prepareLogin('cleanup-witness');
      const stored = await findChallenge(attempt.nonce);
      assert.deepEqual(stored.nonce_digest, sha(attempt.nonce));
      assert.deepEqual(stored.verifier_digest, sha(attempt.verifier));
      for (const [idToken, verifier] of [
        [tokenFor('nonce-absent'), attempt.verifier],
        [
          tokenFor('nonce-invalid', { nonce: 'not-base64url' }),
          attempt.verifier,
        ],
        [tokenFor('nonce-wrong', { nonce: randomProof() }), attempt.verifier],
        [otherAttempt.idToken, attempt.verifier],
        [attempt.idToken, randomProof()],
      ]) {
        await errorCode(
          await login(idToken, verifier),
          401,
          'GOOGLE_TOKEN_INVALID',
        );
        assert.deepEqual(await findChallenge(attempt.nonce), stored);
      }
      await expireChallenge(attempt.nonce);
      await errorCode(
        await login(attempt.idToken, attempt.verifier),
        401,
        'GOOGLE_TOKEN_INVALID',
      );
      assert.deepEqual(await identityCounts(), before);
      const oldSource = sha(randomProof());
      await admin.query(
        `INSERT INTO goplan_data.google_auth_rate_windows
           (operation, source_digest, window_start, attempts)
         VALUES ('issue', $1, date_trunc('minute', clock_timestamp()) - interval '2 minutes', 1)`,
        [oldSource],
      );
      await createChallenge();
      assert.equal(await findChallenge(attempt.nonce), undefined);
      assert.ok(await findChallenge(otherAttempt.nonce));
      const oldWindow = await admin.query(
        'SELECT FROM goplan_data.google_auth_rate_windows WHERE source_digest = $1',
        [oldSource],
      );
      assert.equal(oldWindow.rowCount, 0);
      assert.equal(
        (await login(otherAttempt.idToken, otherAttempt.verifier)).status,
        200,
      );
    },
  );

  await t.test(
    'QA-M1-021 concurrent use and replay emit only one session; lost response requires a fresh challenge',
    async () => {
      const before = await identityCounts();
      const attempt = await prepareLogin('concurrent-replay');
      const use = () => login(attempt.idToken, attempt.verifier);
      const responses = await queueBehindLock(
        admin,
        [
          'SELECT nonce_digest FROM goplan_data.google_auth_challenges WHERE nonce_digest = $1 FOR UPDATE',
          [sha(attempt.nonce)],
        ],
        'DELETE FROM goplan_data.google_auth_challenges%AND verifier_digest = $2%',
        [use, use],
      );
      assert.deepEqual(
        responses.map(({ status }) => status).sort(),
        [200, 401],
      );
      const first = await responses.find(({ status }) => status === 200).json();
      await errorCode(
        responses.find(({ status }) => status === 401),
        401,
        'GOOGLE_TOKEN_INVALID',
      );
      assert.deepEqual(await identityCounts(), {
        users: before.users + 1,
        identities: before.identities + 1,
        profiles: before.profiles,
        sessions: before.sessions + 1,
      });
      await errorCode(await use(), 401, 'GOOGLE_TOKEN_INVALID');
      assert.equal(await findChallenge(attempt.nonce), undefined);
      const afterLostResponse = await exchange('concurrent-replay');
      assert.equal(afterLostResponse.me.id, first.me.id);
      assert.notEqual(afterLostResponse.accessToken, first.accessToken);
      assert.deepEqual(await identityCounts(), {
        users: before.users + 1,
        identities: before.identities + 1,
        profiles: before.profiles,
        sessions: before.sessions + 2,
      });
    },
  );

  await t.test(
    'QA-M1-021 failed session insert rolls back challenge consumption and account creation',
    async () => {
      const before = await identityCounts();
      const attempt = await prepareLogin('challenge-rollback', {
        given_name: 'Nombre sintético',
        family_name: 'Apellido sintético',
      });
      const stored = await findChallenge(attempt.nonce);
      await admin.query(`
        ALTER TABLE goplan_data.sessions
        ADD CONSTRAINT qa_reject_new_session CHECK (false) NOT VALID
      `);
      try {
        await errorCode(
          await login(attempt.idToken, attempt.verifier),
          503,
          'SERVICE_UNAVAILABLE',
        );
        assert.deepEqual(await findChallenge(attempt.nonce), stored);
        assert.deepEqual(await identityCounts(), before);
      } finally {
        await admin.query(`
          ALTER TABLE goplan_data.sessions DROP CONSTRAINT qa_reject_new_session
        `);
      }
      assert.equal(
        (await login(attempt.idToken, attempt.verifier)).status,
        200,
      );
      assert.equal(await findChallenge(attempt.nonce), undefined);
      assert.deepEqual(await identityCounts(), {
        users: before.users + 1,
        identities: before.identities + 1,
        profiles: before.profiles + 1,
        sessions: before.sessions + 1,
      });
    },
  );

  await t.test(
    'QA-M1-021 server limits concurrent issuance and exchange by peer address',
    async () => {
      await avoidWindowBoundary();
      const forwarded = (index) => ({
        'X-Forwarded-For': '192.0.2.' + (index + 1),
      });
      const challengeResponses = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          requestChallenge(randomProof(), forwarded(index)),
        ),
      );
      for (const response of challengeResponses) {
        if (response.status === 201) await response.json();
        else await expectRateLimit(response);
      }
      assert.equal(
        challengeResponses.filter(({ status }) => status === 201).length,
        5,
      );
      await resetRateWindows();

      const attempt = await prepareLogin('challenge-rate');
      const before = await identityCounts();
      await avoidWindowBoundary();
      const exchangeResponses = await Promise.all(
        Array.from({ length: 13 }, (_, index) =>
          login(attempt.idToken, randomProof(), forwarded(index)),
        ),
      );
      for (const response of exchangeResponses) {
        if (response.status === 401)
          await errorCode(response, 401, 'GOOGLE_TOKEN_INVALID');
        else await expectRateLimit(response);
      }
      assert.equal(
        exchangeResponses.filter(({ status }) => status === 401).length,
        10,
      );
      assert.deepEqual(await identityCounts(), before);
      assert.ok(await findChallenge(attempt.nonce));
    },
  );

  await t.test(
    'QA-M1-021 shared limits cap issuance and exchange before peer quotas are exhausted',
    async () => {
      await avoidWindowBoundary();
      const attempt = await prepareLogin('challenge-global-rate');
      const before = await identityCounts();
      await errorCode(
        await login(attempt.idToken, randomProof()),
        401,
        'GOOGLE_TOKEN_INVALID',
      );
      // Seed traffic from other peers only in the isolated database.
      const global = await admin.query(`
        UPDATE goplan_data.google_auth_rate_windows
        SET attempts = CASE operation WHEN 'issue' THEN 30 ELSE 60 END
        WHERE source_digest = decode('', 'hex')
      `);
      assert.equal(global.rowCount, 2);
      await expectRateLimit(await requestChallenge(randomProof()));
      await expectRateLimit(await login(attempt.idToken, attempt.verifier));
      assert.ok(await findChallenge(attempt.nonce));
      assert.deepEqual(await identityCounts(), before);
    },
  );

  const replaySchemaChanges = [
    {
      name: 'missing NOT NULL on challenge expiration',
      change:
        'ALTER TABLE goplan_data.google_auth_challenges ALTER COLUMN expires_at DROP NOT NULL',
      restore:
        'ALTER TABLE goplan_data.google_auth_challenges ALTER COLUMN expires_at SET NOT NULL',
    },
    {
      name: 'missing NOT NULL on rate window attempts',
      change:
        'ALTER TABLE goplan_data.google_auth_rate_windows ALTER COLUMN attempts DROP NOT NULL',
      restore:
        'ALTER TABLE goplan_data.google_auth_rate_windows ALTER COLUMN attempts SET NOT NULL',
    },
    {
      name: 'same-name CHECK permits short verifier digests',
      change: `ALTER TABLE goplan_data.google_auth_challenges
        DROP CONSTRAINT google_auth_challenges_verifier_digest_check,
        ADD CONSTRAINT google_auth_challenges_verifier_digest_check CHECK (octet_length(verifier_digest) <= 32)`,
      restore: `ALTER TABLE goplan_data.google_auth_challenges
        DROP CONSTRAINT google_auth_challenges_verifier_digest_check,
        ADD CONSTRAINT google_auth_challenges_verifier_digest_check CHECK (octet_length(verifier_digest) = 32)`,
    },
    {
      name: 'same-name CHECK permits rate attempts outside the approved range',
      change: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_attempts_check,
        ADD CONSTRAINT google_auth_rate_windows_attempts_check CHECK (attempts BETWEEN 1 AND 61)`,
      restore: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_attempts_check,
        ADD CONSTRAINT google_auth_rate_windows_attempts_check CHECK (attempts BETWEEN 1 AND 60)`,
    },
    {
      name: 'missing challenge primary key',
      change:
        'ALTER TABLE goplan_data.google_auth_challenges DROP CONSTRAINT google_auth_challenges_pkey',
      restore: `ALTER TABLE goplan_data.google_auth_challenges
        ADD CONSTRAINT google_auth_challenges_pkey PRIMARY KEY (nonce_digest)`,
    },
    {
      name: 'same-name primary key adds attempts to the rate window identity',
      change: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_pkey,
        ADD CONSTRAINT google_auth_rate_windows_pkey PRIMARY KEY (operation, source_digest, window_start, attempts),
        ADD CONSTRAINT qa_rate_window_upsert UNIQUE (operation, source_digest, window_start)`,
      restore: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_pkey,
        DROP CONSTRAINT qa_rate_window_upsert,
        ADD CONSTRAINT google_auth_rate_windows_pkey PRIMARY KEY (operation, source_digest, window_start)`,
    },
    {
      name: 'challenge digest CHECK has not been validated',
      change: `ALTER TABLE goplan_data.google_auth_challenges
        DROP CONSTRAINT google_auth_challenges_nonce_digest_check,
        ADD CONSTRAINT google_auth_challenges_nonce_digest_check CHECK (octet_length(nonce_digest) = 32) NOT VALID`,
      restore:
        'ALTER TABLE goplan_data.google_auth_challenges VALIDATE CONSTRAINT google_auth_challenges_nonce_digest_check',
    },
    {
      name: 'rate window primary key is deferrable',
      change: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_pkey,
        ADD CONSTRAINT google_auth_rate_windows_pkey PRIMARY KEY (operation, source_digest, window_start) DEFERRABLE`,
      restore: `ALTER TABLE goplan_data.google_auth_rate_windows
        DROP CONSTRAINT google_auth_rate_windows_pkey,
        ADD CONSTRAINT google_auth_rate_windows_pkey PRIMARY KEY (operation, source_digest, window_start)`,
    },
  ];
  const replayState = async () => ({
    challenges: (
      await admin.query(`SELECT nonce_digest, verifier_digest, expires_at
        FROM goplan_data.google_auth_challenges ORDER BY nonce_digest`)
    ).rows,
    windows: (
      await admin.query(`SELECT operation, source_digest, window_start, attempts
        FROM goplan_data.google_auth_rate_windows ORDER BY operation, source_digest, window_start`)
    ).rows,
  });
  const healthBase = await application.getUrl();
  for (const [
    index,
    { name, change, restore },
  ] of replaySchemaChanges.entries()) {
    await t.test(`GP-ID-003 rejects replay schema drift: ${name}`, async () => {
      const existing = await exchange(`replay-schema-session-${index}`);
      const attempt = await prepareLogin(`replay-schema-new-${index}`);
      const before = await identityCounts();
      const initialReplayState = await replayState();
      const previousCertificateReads = certificateReads;
      await admin.query(change);
      try {
        await errorCode(
          await requestChallenge(randomProof()),
          503,
          'SERVICE_UNAVAILABLE',
        );
        await errorCode(
          await login(attempt.idToken, attempt.verifier),
          503,
          'SERVICE_UNAVAILABLE',
        );
        assert.equal(certificateReads, previousCertificateReads);
        assert.deepEqual(await identityCounts(), before);
        assert.deepEqual(await replayState(), initialReplayState);

        for (const [route, body] of [
          ['/health', { status: 'ok', service: 'goplan-api' }],
          ['/ready', { status: 'ready', database: 'up' }],
        ]) {
          const response = await fetch(healthBase + route, {
            signal: AbortSignal.timeout(10000),
          });
          assert.equal(response.status, 200);
          assert.deepEqual(await response.json(), body);
        }
        const own = await me(existing.accessToken);
        assert.equal(own.status, 200);
        assert.equal((await own.json()).id, existing.me.id);
        assert.equal((await logout(existing.accessToken)).status, 204);
        await errorCode(await me(existing.accessToken), 401, 'SESSION_INVALID');
      } finally {
        await admin.query(restore);
      }

      const recovered = await login(attempt.idToken, attempt.verifier);
      assert.equal(recovered.status, 200);
      assert.equal(
        (await me((await recovered.json()).accessToken)).status,
        200,
      );
      assert.equal(await findChallenge(attempt.nonce), undefined);
      await createChallenge();
    });
  }

  await t.test(
    'QA-M1-013 uses subject across email changes and denies restricted accounts',
    async () => {
      const first = await exchange('email-first');
      const second = await exchange('email-second');
      assert.notEqual(first.me.id, second.me.id);
      const refreshed = await exchange('email-first', {
        email: 'updated@example.invalid',
        azp: undefined,
      });
      assert.equal(refreshed.me.id, first.me.id);
      assert.equal(refreshed.me.profile.loginEmail, 'updated@example.invalid');
      assert.equal(refreshed.me.capabilities.socialEligible, false);
      const countSessions = async () =>
        (
          await admin.query(
            'SELECT count(*)::integer AS total FROM goplan_data.sessions WHERE user_id = $1',
            [first.me.id],
          )
        ).rows[0].total;
      const before = await countSessions();
      await resetRateWindows();
      for (const state of ['suspended', 'deletion_requested', 'deleted']) {
        await admin.query(
          'UPDATE goplan_data.users SET administrative_status = $1 WHERE id = $2',
          [state, first.me.id],
        );
        const { idToken, verifier } = await prepareLogin('email-first');
        await errorCode(
          await login(idToken, verifier),
          409,
          'ACCOUNT_UNAVAILABLE',
        );
        await errorCode(await me(first.accessToken), 401, 'SESSION_INVALID');
        assert.equal(await countSessions(), before);
      }
    },
  );

  await t.test(
    'QA-M1-015 and 018 challenge invalid sessions and revoke only the current one',
    async () => {
      const missing = await request('/v1/me');
      assert.equal(missing.headers.get('www-authenticate'), 'Bearer');
      await errorCode(missing, 401, 'AUTH_REQUIRED');
      for (const token of [
        'malformed',
        randomBytes(32).toString('base64url'),
      ]) {
        const response = await me(token);
        assert.equal(response.headers.get('www-authenticate'), 'Bearer');
        await errorCode(response, 401, 'SESSION_INVALID');
      }
      const first = await exchange('logout');
      const second = await exchange('logout');
      const before = await activity(first.accessToken);
      await errorCode(
        await getMeRaw(
          [
            'Authorization',
            'Bearer ' + first.accessToken,
            'Content-Type',
            'application/json',
            'Content-Length',
            '2',
          ],
          '{}',
        ),
        400,
        'VALIDATION_ERROR',
      );
      const duplicated = await getMeRaw([
        'Authorization',
        'Bearer ' + first.accessToken,
        'Authorization',
        'Bearer ' + second.accessToken,
      ]);
      assert.equal(duplicated.headers.get('www-authenticate'), 'Bearer');
      await errorCode(duplicated, 401, 'SESSION_INVALID');
      assert.deepEqual(await activity(first.accessToken), before);
      const logoutResponse = await logout(first.accessToken);
      assert.equal(logoutResponse.status, 204);
      assert.equal(await logoutResponse.text(), '');
      assert.equal((await logout(first.accessToken)).status, 204);
      assert.equal(
        (await logout(randomBytes(32).toString('base64url'))).status,
        204,
      );
      await errorCode(await me(first.accessToken), 401, 'SESSION_INVALID');
      assert.equal((await me(second.accessToken)).status, 200);
    },
  );

  for (const [caseId, limit] of [
    ['016', 24],
    ['017', 168],
  ]) {
    await t.test(
      `QA-M1-${caseId} exact session expiry boundary is enforced by GET /me`,
      async (caseTest) => {
        const account = await exchange('boundary-' + caseId);
        const start = Date.now() - 180 * hour;
        caseTest.mock.timers.enable({ apis: ['Date'], now: start });
        for (const offset of [-1, 0, 1]) {
          const token = await sessions.issue(account.me.id, new Date(start));
          assert.ok(token);
          if (limit === 168) {
            await admin.query(
              'UPDATE goplan_data.sessions SET last_seen_at = $2 WHERE token_digest = $1',
              [sha(token), new Date(start + 167 * hour)],
            );
          }
          const before = await activity(token);
          const instant = start + limit * hour + offset;
          caseTest.mock.timers.setTime(instant);
          const result = await me(token);
          if (offset < 0) {
            assert.equal(result.status, 200);
            assert.equal(
              (await activity(token)).last_seen_at.getTime(),
              instant,
            );
          } else {
            await errorCode(result, 401, 'SESSION_INVALID');
            assert.deepEqual(await activity(token), before);
          }
          assert.equal(
            (await activity(token)).absolute_expires_at.getTime(),
            start + 168 * hour,
          );
        }
      },
    );
  }

  await t.test(
    'QA-M1-020 serializes protected profile and logout in both lock orders',
    async () => {
      for (const logoutFirst of [true, false]) {
        const session = await exchange('race-' + logoutFirst);
        const get = () => me(session.accessToken);
        const revoke = () => logout(session.accessToken);
        const [first, second] = await queueBehindLock(
          admin,
          [
            'SELECT id FROM goplan_data.users WHERE id = $1 FOR NO KEY UPDATE',
            [session.me.id],
          ],
          'SELECT administrative_status FROM goplan_data.users%',
          logoutFirst ? [revoke, get] : [get, revoke],
        );
        const [ownResponse, logoutResponse] = logoutFirst
          ? [second, first]
          : [first, second];
        assert.equal(logoutResponse.status, 204);
        if (logoutFirst) await errorCode(ownResponse, 401, 'SESSION_INVALID');
        else assert.equal(ownResponse.status, 200);
        await errorCode(await me(session.accessToken), 401, 'SESSION_INVALID');
      }
    },
  );

  await t.test(
    'QA-M1-019 fails closed during a database outage without claiming remote logout',
    async () => {
      const session = await exchange('db-outage');
      try {
        await stopDatabase();
        await errorCode(
          await logout(session.accessToken),
          503,
          'SERVICE_UNAVAILABLE',
        );
        await errorCode(
          await me(session.accessToken),
          503,
          'SERVICE_UNAVAILABLE',
        );
      } finally {
        await startDatabase();
      }
      assert.equal((await me(session.accessToken)).status, 200);
      assert.equal((await logout(session.accessToken)).status, 204);
      await errorCode(await me(session.accessToken), 401, 'SESSION_INVALID');
    },
  );
  await testProfileCases(t, {
    admin,
    application,
    request,
    exchange,
    me,
    logout,
  });
  await testUniversityVerificationCases(t, {
    admin,
    application,
    request,
    exchange,
    me,
    logout,
    deliveredMessages,
    universityHmacKey,
    verificationService: app.get(UniversityVerificationService),
    databaseService: app.get(DatabaseService),
    setDeliveryOutcome: (outcome) => {
      deliveryOutcome = outcome;
    },
    appLogs,
  });
}
