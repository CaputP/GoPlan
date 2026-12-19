import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import sharp from 'sharp';
import { IdentityRepository } from '../../dist/identity/identity.repository.js';
import {
  IdentityStore,
  IdentityUnavailableError,
} from '../../dist/identity/identity-store.js';
import { SessionRepository } from '../../dist/identity/session.repository.js';
import { isSocialEligible } from '../../dist/identity/identity-policy.js';

const hour = 60 * 60 * 1000;
const t0 = Date.parse('2026-12-07T12:00:00Z');
const at = (offset) => new Date(t0 + offset);
const digest = (token) => createHash('sha256').update(token).digest();
const claims = (subject, loginEmail = 'qa-identity@example.invalid') => ({
  subject: `synthetic:${subject}`,
  loginEmail,
  emailVerified: true,
});

async function waitForLocks(admin, queryPattern, expected) {
  // The application's statement_timeout is 1 s. Release the gate as soon as
  // pg_stat_activity confirms the required number of blocked operations.
  const deadline = performance.now() + 750;
  do {
    const { rows } = await admin.query(
      `SELECT count(*)::integer AS waiting FROM pg_catalog.pg_stat_activity
       WHERE datname = current_database() AND application_name = 'goplan-api'
         AND wait_event_type = 'Lock' AND query LIKE $1`,
      [queryPattern],
    );
    if (rows[0].waiting >= expected) return;
    await delay(10);
  } while (performance.now() < deadline);
  assert.fail(
    `No se observaron ${expected} transacciones de identidad bloqueadas.`,
  );
}

export async function queueBehindLock(admin, gate, queryPattern, operations) {
  const blocker = await admin.connect();
  const pending = [];
  try {
    await blocker.query('BEGIN');
    await blocker.query(...gate);
    for (const operation of operations) {
      const result = operation();
      result.catch(() => {}); // Drain after releasing the gate, even on timeout.
      pending.push(result);
      await waitForLocks(admin, queryPattern, pending.length);
    }
  } finally {
    try {
      await blocker.query('ROLLBACK');
    } finally {
      blocker.release();
      await Promise.allSettled(pending);
    }
  }
  return Promise.all(pending);
}

export async function testIdentityCases(
  t,
  { application, admin, appPool, exec },
) {
  const accounts = application.get(IdentityRepository);
  const sessions = application.get(SessionRepository);
  const store = application.get(IdentityStore);
  const readSession = async (token) =>
    (
      await appPool.query(
        `SELECT user_id, token_digest, created_at, last_seen_at, absolute_expires_at, revoked_at
         FROM goplan_data.sessions WHERE token_digest = $1`,
        [digest(token)],
      )
    ).rows[0];
  const issue = async (userId) => {
    const token = await sessions.issue(userId, at(0));
    assert.ok(typeof token === 'string' && token.length === 43);
    return token;
  };
  const count = async () =>
    (
      await appPool.query(`
        SELECT (SELECT count(*)::integer FROM goplan_data.users) AS users,
               (SELECT count(*)::integer FROM goplan_data.google_identities) AS identities
      `)
    ).rows[0];

  await t.test(
    'QA-M1-012 concurrent account creation leaves one Google identity and no orphan',
    async () => {
      const before = await count();
      const input = claims('same-sub');
      const [first, second] = await queueBehindLock(
        admin,
        ['LOCK TABLE goplan_data.users IN SHARE MODE'],
        'INSERT INTO goplan_data.users%',
        [
          () => accounts.resolveGoogleAccount(input),
          () => accounts.resolveGoogleAccount(input),
        ],
      );
      assert.equal(first, second);
      assert.deepEqual(await count(), {
        users: before.users + 1,
        identities: before.identities + 1,
      });
      const result = await appPool.query(
        `SELECT user_id FROM goplan_data.google_identities WHERE provider = 'google' AND subject = $1`,
        [input.subject],
      );
      assert.deepEqual(result.rows, [{ user_id: first }]);

      // Enforce the invariant at the DB boundary too, independently of the repo.
      await assert.rejects(
        admin.query(
          `WITH spare AS (
           INSERT INTO goplan_data.users (administrative_status) VALUES ('enabled') RETURNING id
         )
         INSERT INTO goplan_data.google_identities
            (user_id, provider, subject, login_email, email_verified)
         SELECT id, 'google', $1, $2, true FROM spare`,
          [input.subject, input.loginEmail],
        ),
        { code: '23505', constraint: 'google_identities_provider_subject_key' },
      );
      assert.deepEqual(await count(), {
        users: before.users + 1,
        identities: before.identities + 1,
      });
    },
  );

  await t.test(
    'QA-M1-013 email coincidence never merges accounts and changed claims preserve identity',
    async () => {
      const original = claims('first-email-account');
      const first = await accounts.resolveGoogleAccount(original);
      const second = await accounts.resolveGoogleAccount(
        claims('second-email-account'),
      );
      assert.notEqual(first, second);
      assert.equal(
        await accounts.saveProfile(first, { givenNames: 'Perfil sintético' }),
        true,
      );
      const updatedEmail = 'qa-updated@example.invalid';
      assert.equal(
        await accounts.resolveGoogleAccount({
          ...original,
          loginEmail: updatedEmail,
        }),
        first,
      );
      const identities = await appPool.query(
        `SELECT subject, login_email FROM goplan_data.google_identities
       WHERE user_id IN ($1, $2) ORDER BY subject`,
        [first, second],
      );
      assert.deepEqual(identities.rows, [
        { subject: original.subject, login_email: updatedEmail },
        {
          subject: claims('second-email-account').subject,
          login_email: original.loginEmail,
        },
      ]);
      assert.deepEqual(
        (
          await appPool.query(
            'SELECT given_names FROM goplan_data.profiles WHERE user_id = $1',
            [first],
          )
        ).rows,
        [{ given_names: 'Perfil sintético' }],
      );
      assert.equal(await accounts.isSocialEligible(first), false);
    },
  );

  await t.test(
    'GP-ID-002 account transaction rolls back when inserting the identity fails',
    async () => {
      const before = await count();
      await assert.rejects(
        accounts.resolveGoogleAccount({
          ...claims('rollback'),
          emailVerified: null,
        }),
        IdentityUnavailableError,
      );
      assert.deepEqual(await count(), before);
      assert.equal(
        (
          await appPool.query(
            'SELECT 1 FROM goplan_data.google_identities WHERE subject = $1',
            [claims('rollback').subject],
          )
        ).rowCount,
        0,
      );
      assert.ok(await accounts.resolveGoogleAccount(claims('rollback')));
    },
  );

  await t.test(
    'GP-ID-002 foreign keys, checks and runtime grants are enforced in PostgreSQL',
    async () => {
      const absentId = randomUUID();
      for (const [query, values] of [
        ['INSERT INTO goplan_data.profiles (user_id) VALUES ($1)', [absentId]],
        [
          `INSERT INTO goplan_data.google_identities
          (user_id, provider, subject, login_email, email_verified)
         VALUES ($1, 'google', 'synthetic:orphan', 'qa-orphan@example.invalid', true)`,
          [absentId],
        ],
        [
          `INSERT INTO goplan_data.sessions
          (user_id, token_digest, scope, created_at, last_seen_at, absolute_expires_at)
         VALUES ($1, $2, 'normal', $3, $3, $4)`,
          [absentId, randomBytes(32), at(0), at(168 * hour)],
        ],
      ]) {
        await assert.rejects(appPool.query(query, values), { code: '23503' });
      }
      await assert.rejects(
        admin.query(
          `INSERT INTO goplan_data.university_domains (university_id, domain, eligibility_policy)
         VALUES ($1, 'qa-unknown.example.invalid', 'manual_only')`,
          [absentId],
        ),
        { code: '23503' },
      );
      const userId = await accounts.resolveGoogleAccount(
        claims('profile-foreign-key'),
      );
      await assert.rejects(
        appPool.query(
          'INSERT INTO goplan_data.profiles (user_id, university_id) VALUES ($1, $2)',
          [userId, absentId],
        ),
        { code: '23503' },
      );
      await assert.rejects(
        appPool.query(
          "INSERT INTO goplan_data.users (administrative_status) VALUES ('unknown')",
        ),
        { code: '23514' },
      );
      for (const query of [
        "UPDATE goplan_data.users SET administrative_status = 'suspended' WHERE false",
        "UPDATE goplan_data.google_identities SET subject = 'changed' WHERE false",
        'UPDATE goplan_data.sessions SET absolute_expires_at = now() WHERE false',
        "INSERT INTO goplan_data.universities (name, code) VALUES ('QA', 'QA-BLOCKED')",
        'DELETE FROM goplan_data.profiles WHERE false',
        'ALTER TABLE goplan_data.users ADD COLUMN qa_forbidden integer',
        'SELECT 1 FROM goplan_migrations.pgmigrations',
      ]) {
        await assert.rejects(appPool.query(query), { code: '42501' });
      }
    },
  );

  await t.test(
    'QA-M1-014 and 062 postgres stores and dumps only a unique SHA-256 digest',
    async () => {
      const userId = await accounts.resolveGoogleAccount(claims('digest'));
      const token = await issue(userId);
      const session = await readSession(token);
      assert.equal(session.user_id, userId);
      assert.equal(session.token_digest.length, 32);
      assert.deepEqual(session.token_digest, digest(token));
      assert.equal(JSON.stringify(session).includes(token), false);

      const insert = (fingerprint) =>
        appPool.query(
          `INSERT INTO goplan_data.sessions
          (user_id, token_digest, scope, created_at, last_seen_at, absolute_expires_at)
         VALUES ($1, $2, 'normal', $3, $3, $4)`,
          [userId, fingerprint, at(0), at(168 * hour)],
        );
      await assert.rejects(insert(digest(token)), { code: '23505' });
      await assert.rejects(insert(Buffer.alloc(31)), { code: '23514' });
      const dump = await exec([
        'pg_dump',
        '-U',
        'postgres',
        '-d',
        'goplan_qa',
        '--data-only',
        '--table=goplan_data.sessions',
      ]);
      assert.equal(
        dump.code,
        0,
        'El respaldo lógico de sesiones debe completarse.',
      );
      const sql = dump.stdout.toString();
      assert.ok(
        sql.includes(digest(token).toString('hex')),
        'El respaldo debe contener el digest.',
      );
      assert.equal(
        sql.includes(token),
        false,
        'El respaldo contiene una credencial en claro.',
      );
    },
  );

  await t.test(
    'QA-M1-015 malformed, unrecognized and revoked credentials are rejected',
    async () => {
      const userId = await accounts.resolveGoogleAccount(claims('revoked'));
      const credential = await issue(userId);
      assert.equal(await sessions.touch('', at(0)), false);
      assert.equal(
        await sessions.touch('synthetic:not-a-session', at(0)),
        false,
      );
      assert.equal(
        await sessions.touch(randomBytes(32).toString('base64url'), at(0)),
        false,
      );
      assert.equal(await sessions.revoke(credential, at(100)), true);
      assert.equal(await sessions.revoke(credential, at(200)), false);
      assert.equal(await sessions.touch(credential, at(300)), false);
      const row = await readSession(credential);
      assert.deepEqual(row.revoked_at, at(100));
      assert.deepEqual(row.last_seen_at, at(0));
    },
  );

  await t.test(
    'QA-M1-016 24-hour inactivity cutoff rejects exact and later instants',
    async () => {
      const userId = await accounts.resolveGoogleAccount(claims('idle'));
      for (const delta of [-1, 0, 1]) {
        const token = await issue(userId);
        const attempt = at(24 * hour + delta);
        assert.equal(await sessions.touch(token, attempt), delta < 0);
        assert.deepEqual(
          (await readSession(token)).last_seen_at,
          delta < 0 ? attempt : at(0),
        );
      }
    },
  );

  await t.test(
    'QA-M1-017 recent activity never extends the 168-hour absolute expiry',
    async () => {
      const userId = await accounts.resolveGoogleAccount(claims('absolute'));
      for (const delta of [-1, 0, 1]) {
        const token = await issue(userId);
        for (let elapsed = 23; elapsed <= 161; elapsed += 23) {
          assert.equal(await sessions.touch(token, at(elapsed * hour)), true);
        }
        const attempt = at(168 * hour + delta);
        assert.equal(await sessions.touch(token, attempt), delta < 0);
        const row = await readSession(token);
        assert.deepEqual(row.absolute_expires_at, at(168 * hour));
        assert.deepEqual(
          row.last_seen_at,
          delta < 0 ? attempt : at(161 * hour),
        );
      }
    },
  );

  await t.test(
    'QA-M1-020 row-locked session use and revocation serialize in both orders',
    async () => {
      const userId = await accounts.resolveGoogleAccount(
        claims('session-race'),
      );
      const gate = [
        'SELECT 1 FROM goplan_data.users WHERE id = $1 FOR NO KEY UPDATE',
        [userId],
      ];
      for (const revokeFirst of [true, false]) {
        const token = await issue(userId);
        const revoke = () => sessions.revoke(token, at(200));
        const use = () => sessions.touch(token, at(100));
        const results = await queueBehindLock(
          admin,
          gate,
          'SELECT administrative_status FROM goplan_data.users%',
          revokeFirst ? [revoke, use] : [use, revoke],
        );
        assert.deepEqual(results, [true, !revokeFirst]);
        const row = await readSession(token);
        assert.deepEqual(row.revoked_at, at(200));
        assert.deepEqual(row.last_seen_at, revokeFirst ? at(0) : at(100));
        assert.equal(await sessions.touch(token, at(300)), false);
      }
    },
  );

  await t.test(
    'QA-M1-024 protected and unknown profile fields never update or grant access',
    async () => {
      const userId = await accounts.resolveGoogleAccount(
        claims('profile-fields'),
      );
      assert.equal(
        await accounts.saveProfile(userId, {
          givenNames: 'Original',
          bio: 'Sintético',
        }),
        true,
      );
      for (const field of [
        'role',
        'verified',
        'status',
        'loginEmail',
        'expiresAt',
        'userId',
        'unknown',
      ]) {
        await assert.rejects(
          accounts.saveProfile(userId, {
            givenNames: 'Manipulado',
            [field]: 'spoof',
          }),
          /Campos de perfil inválidos/,
        );
      }
      const result = await appPool.query(
        `SELECT p.given_names, p.bio, u.administrative_status, i.login_email
       FROM goplan_data.profiles p JOIN goplan_data.users u ON u.id = p.user_id
       JOIN goplan_data.google_identities i ON i.user_id = u.id WHERE p.user_id = $1`,
        [userId],
      );
      assert.deepEqual(result.rows, [
        {
          given_names: 'Original',
          bio: 'Sintético',
          administrative_status: 'enabled',
          login_email: claims('profile-fields').loginEmail,
        },
      ]);
      assert.equal(await accounts.isSocialEligible(userId), false);
    },
  );

  await t.test(
    'QA-M1-052 all four eligibility conditions are required and persistence denies by default',
    async () => {
      assert.equal(isSocialEligible(), false);
      for (const administrativeStatus of [
        'enabled',
        'suspended',
        'deletion_requested',
        'deleted',
        undefined,
      ]) {
        for (const profileComplete of [false, true]) {
          for (const universityApprovalValid of [false, true]) {
            for (const ageApprovalValid of [false, true]) {
              assert.equal(
                isSocialEligible({
                  administrativeStatus,
                  profileComplete,
                  universityApprovalValid,
                  ageApprovalValid,
                }),
                administrativeStatus === 'enabled' &&
                  profileComplete &&
                  universityApprovalValid &&
                  ageApprovalValid,
              );
            }
          }
        }
      }
      const {
        rows: [university],
      } = await admin.query(
        `INSERT INTO goplan_data.universities (name, code, enabled, synthetic) VALUES ('Universidad sintética', 'QA-ID', true, true)
       RETURNING id`,
      );
      const domain = 'qa-university.example.invalid';
      await admin.query(
        `INSERT INTO goplan_data.university_domains (university_id, domain, eligibility_policy, enabled)
       VALUES ($1, $2, 'manual_only', true)`,
        [university.id, domain],
      );
      assert.deepEqual(await accounts.findUniversityDomain(domain), {
        university_id: university.id,
        domain,
        eligibility_policy: 'manual_only',
      });
      assert.equal(
        await accounts.findUniversityDomain(`other.${domain}`),
        undefined,
      );
      const userId = await accounts.resolveGoogleAccount(
        claims('no-verifications'),
      );
      const bytes = await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#123456' },
      })
        .jpeg()
        .toBuffer();
      const {
        rows: [photo],
      } = await admin.query(
        "INSERT INTO goplan_data.profile_photos (user_id, content, source) VALUES ($1, $2, 'custom') RETURNING id",
        [userId, bytes],
      );
      assert.equal(
        await accounts.saveProfile(userId, {
          givenNames: 'QA',
          familyNames: 'Sintético',
          photoRef: 'photo:' + photo.id,
          universityId: university.id,
          career: 'Carrera sintética',
          birthDate: '2000-01-01',
        }),
        true,
      );
      assert.equal(await accounts.isSocialEligible(userId), false);
      assert.equal(await accounts.isSocialEligible(randomUUID()), false);
      await admin.query(
        "UPDATE goplan_data.users SET administrative_status = 'suspended' WHERE id = $1",
        [userId],
      );
      assert.equal(await accounts.isSocialEligible(userId), false);
      assert.equal(await sessions.issue(userId, at(0)), undefined);
    },
  );

  await t.test(
    'GP-ID-002 incompatible identity schema fails before writes without changing HTTP readiness',
    async () => {
      assert.equal(await store.isCompatible(), true);
      const before = await count();
      await admin.query(
        'ALTER TABLE goplan_data.sessions RENAME CONSTRAINT sessions_token_digest_key TO sessions_token_digest_qa_incompatible',
      );
      try {
        assert.equal(await store.isCompatible(), false);
        await assert.rejects(
          accounts.resolveGoogleAccount(claims('blocked-schema')),
          IdentityUnavailableError,
        );
        assert.deepEqual(await count(), before);
        const base = await application.getUrl();
        for (const [route, body] of [
          ['/health', { status: 'ok', service: 'goplan-api' }],
          ['/ready', { status: 'ready', database: 'up' }],
        ]) {
          const response = await fetch(`${base}${route}`, {
            signal: AbortSignal.timeout(10000),
          });
          assert.equal(response.status, 200);
          assert.deepEqual(await response.json(), body);
        }
      } finally {
        await admin.query(
          'ALTER TABLE goplan_data.sessions RENAME CONSTRAINT sessions_token_digest_qa_incompatible TO sessions_token_digest_key',
        );
      }
      assert.equal(await store.isCompatible(), true);
    },
  );

  const schemaChanges = [
    {
      name: 'missing NOT NULL on identity email verification',
      change:
        'ALTER TABLE goplan_data.google_identities ALTER COLUMN email_verified DROP NOT NULL',
      restore:
        'ALTER TABLE goplan_data.google_identities ALTER COLUMN email_verified SET NOT NULL',
    },
    {
      name: 'same-name CHECK permits short session digests',
      change: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_token_digest_check,
        ADD CONSTRAINT sessions_token_digest_check CHECK (octet_length(token_digest) <= 32)`,
      restore: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_token_digest_check,
        ADD CONSTRAINT sessions_token_digest_check CHECK (octet_length(token_digest) = 32)`,
    },
    {
      name: 'same-name UNIQUE uses different identity columns',
      change: `ALTER TABLE goplan_data.google_identities
        DROP CONSTRAINT google_identities_provider_subject_key,
        ADD CONSTRAINT google_identities_provider_subject_key UNIQUE (provider, user_id)`,
      restore: `ALTER TABLE goplan_data.google_identities
        DROP CONSTRAINT google_identities_provider_subject_key,
        ADD CONSTRAINT google_identities_provider_subject_key UNIQUE (provider, subject)`,
    },
    {
      name: 'same-name FOREIGN KEY references a different table',
      change: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_user_id_fkey,
        ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES goplan_data.google_identities (user_id)`,
      restore: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_user_id_fkey,
        ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES goplan_data.users (id)`,
    },
    {
      name: 'same-name FOREIGN KEY cascades deletes instead of rejecting them',
      change: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_user_id_fkey,
        ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES goplan_data.users (id) ON DELETE CASCADE`,
      restore: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_user_id_fkey,
        ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES goplan_data.users (id)`,
    },
    {
      name: 'same-name FOREIGN KEY has not been validated',
      change: `ALTER TABLE goplan_data.sessions
        DROP CONSTRAINT sessions_user_id_fkey,
        ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES goplan_data.users (id) NOT VALID`,
      restore:
        'ALTER TABLE goplan_data.sessions VALIDATE CONSTRAINT sessions_user_id_fkey',
    },
    {
      name: 'FOREIGN KEY triggers are disabled',
      change: 'ALTER TABLE goplan_data.sessions DISABLE TRIGGER ALL',
      restore: 'ALTER TABLE goplan_data.sessions ENABLE TRIGGER ALL',
    },
  ];

  for (const [index, { name, change, restore }] of schemaChanges.entries()) {
    await t.test(`GP-ID-002 rejects schema drift: ${name}`, async () => {
      assert.equal(await store.isCompatible(), true);
      const userId = await accounts.resolveGoogleAccount(
        claims(`schema-drift-existing-${index}`),
      );
      const token = await issue(userId);
      const newAccount = claims(`schema-drift-denied-${index}`);
      const activityAt = at(1);
      const previousCounts = await count();
      const previousSession = await readSession(token);
      await admin.query(change);
      try {
        assert.equal(await store.isCompatible(), false);
        await assert.rejects(
          accounts.resolveGoogleAccount(newAccount),
          IdentityUnavailableError,
        );
        await assert.rejects(
          sessions.touch(token, activityAt),
          IdentityUnavailableError,
        );
        assert.deepEqual(await count(), previousCounts);
        assert.deepEqual(await readSession(token), previousSession);
      } finally {
        await admin.query(restore);
      }
      assert.equal(await store.isCompatible(), true);
      assert.ok(await accounts.resolveGoogleAccount(newAccount));
      assert.deepEqual(await count(), {
        users: previousCounts.users + 1,
        identities: previousCounts.identities + 1,
      });
      assert.equal(await sessions.touch(token, activityAt), true);
      assert.deepEqual((await readSession(token)).last_seen_at, activityAt);
    });
  }
}
