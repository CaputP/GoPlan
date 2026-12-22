import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { rateDigest } from './verification-otp';
import type { UniversityDeliveryResult } from './verification-mailer';

export type VerificationStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled' | 'superseded' | 'revoked';
export type VerificationMethod =
  'institutional_email' | 'manual' | 'google_workspace';
export type DomainPolicy = 'student_only' | 'mixed' | 'manual_only';
export interface VerificationRow {
  id: string;
  method: VerificationMethod;
  status: VerificationStatus;
  university_id: string;
  institutional_email: string | null;
  institutional_email_key: string | null;
  requested_at: Date;
  decided_at: Date | null;
  expires_at: Date | null;
  renewal_at: Date | null;
  reason_code: string | null;
}
export interface ChallengeRow {
  id: string;
  verification_id: string;
  code_digest: Buffer;
  email: string;
  created_at: Date;
  expires_at: Date;
  attempts: number;
  consumed_at: Date | null;
  invalidated_at: Date | null;
  delivery_status: 'dispatching' | UniversityDeliveryResult;
  verification_status: VerificationStatus;
  university_id: string;
  institutional_email_key: string;
}

const verificationColumns = `id, method, status, university_id, institutional_email, institutional_email_key,
  requested_at, decided_at, expires_at, ((expires_at AT TIME ZONE 'America/Lima') - INTERVAL '30 days') AT TIME ZONE 'America/Lima' AS renewal_at, reason_code`;

export function verificationDto(row: VerificationRow) {
  return {
    id: row.id,
    type: 'university',
    method: row.method,
    status: row.status,
    requestedAt: row.requested_at.toISOString(),
    decidedAt: row.decided_at?.toISOString() ?? null,
    expiresAt: row.expires_at?.toISOString() ?? null,
    reasonCode: row.reason_code,
  };
}

export function unstartedVerification() {
  return {
    effectiveStatus: 'not_started',
    activeApproval: null,
    pendingRequest: null,
    lastRejection: null,
  };
}

export type RateOperation = 'issue' | 'confirm' | 'manual';
export const issueIntervalSeconds = 60;
const rateLimits = {
  issue: { account: 5, email: 5, origin: 30 },
  confirm: { account: 20, email: 20, origin: 100 },
  manual: { account: 5, email: 5, origin: 30 },
};

export async function databaseTime(client: PoolClient): Promise<Date> {
  const { rows } = await client.query<{ at: Date }>(
    'SELECT clock_timestamp() AS at',
  );
  return rows[0].at;
}

export async function reserveRate(
  client: PoolClient,
  key: Buffer,
  operation: RateOperation,
  userId: string,
  emailKey: string | null,
  source: string,
): Promise<{ at: Date; retryAfterSeconds: number | null }> {
  const values = [
    { scope: 'account' as const, value: userId, column: 'account_digest' },
    ...(emailKey
      ? [{ scope: 'email' as const, value: emailKey, column: 'email_digest' }]
      : []),
    { scope: 'origin' as const, value: source, column: 'origin_digest' },
  ];
  // Shared, ordered locks cover the same email across issue/confirm and across
  // accounts. A stable lock key keeps duplicate-account checks serialized even
  // if a configured OTP signing key changes between processes.
  const locks = values.map(({ scope, value }) =>
    createHash('sha256')
      .update(`goplan:university:lock:v1\0${scope}\0${value}`)
      .digest()
      .readBigInt64BE(0),
  );
  locks.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const lock of new Set(locks))
    await client.query('SELECT pg_catalog.pg_advisory_xact_lock($1::bigint)', [
      lock.toString(),
    ]);
  const at = await databaseTime(client);
  // A cancellation, delivery failure or different email cannot reset either
  // the time between issues or the rolling quotas. Report the longest wait.
  const availableAt =
    operation === 'issue'
      ? issueAvailableAt(await latestEmission(client, userId), at)
      : null;
  let retry = availableAt
    ? Math.ceil((availableAt.getTime() - at.getTime()) / 1000)
    : 0;
  for (const { scope, value, column } of values) {
    const {
      rows: [row],
    } = await client.query<{ count: number; retry: number | null }>(
      `SELECT count(*)::integer AS count,
        ceil(extract(epoch FROM (min(occurred_at) + INTERVAL '1 hour' - $3::timestamptz)))::integer AS retry
       FROM goplan_data.university_verification_rate_events
       WHERE operation=$1 AND ${column}=$2 AND occurred_at > $3::timestamptz - INTERVAL '1 hour'`,
      [operation, rateDigest(key, scope, value), at],
    );
    if (row.count >= rateLimits[operation][scope])
      retry = Math.max(retry, row.retry ?? 1, 1);
  }
  if (retry) return { at, retryAfterSeconds: retry };
  await client.query(
    `INSERT INTO goplan_data.university_verification_rate_events (operation, account_digest, email_digest, origin_digest, occurred_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [
      operation,
      rateDigest(key, 'account', userId),
      emailKey ? rateDigest(key, 'email', emailKey) : null,
      rateDigest(key, 'origin', source),
      at,
    ],
  );
  // Only one transaction needs to prune at a time. A separate two-int key
  // avoids granting UPDATE (required by SELECT FOR UPDATE) on this ledger.
  await client.query(
    `DELETE FROM goplan_data.university_verification_rate_events
    WHERE (SELECT pg_catalog.pg_try_advisory_xact_lock(5, 1)) AND id IN (
    SELECT id FROM goplan_data.university_verification_rate_events WHERE occurred_at <= $1::timestamptz - INTERVAL '1 hour'
    ORDER BY occurred_at, id LIMIT 100)`,
    [at],
  );
  return { at, retryAfterSeconds: null };
}

export async function findDomainPolicy(
  client: PoolClient,
  universityId: string,
  domain: string,
): Promise<DomainPolicy | undefined> {
  if (!domain.endsWith('.example')) return undefined;
  const { rows } = await client.query<{ eligibility_policy: DomainPolicy }>(
    `SELECT d.eligibility_policy FROM goplan_data.university_domains d
     JOIN goplan_data.universities u ON u.id=d.university_id
     WHERE d.domain=$1 AND d.university_id=$2 AND d.enabled AND u.enabled AND u.synthetic`,
    [domain, universityId],
  );
  return rows[0]?.eligibility_policy;
}

export async function readSyntheticUniversity(
  client: PoolClient,
  universityId: string,
): Promise<boolean> {
  const result = await client.query(
    'SELECT 1 FROM goplan_data.universities WHERE id=$1 AND enabled AND synthetic',
    [universityId],
  );
  return result.rowCount === 1;
}

export async function readVerificationHistory(
  client: PoolClient,
  userId: string,
) {
  const { rows } = await client.query<VerificationRow>(
    `SELECT * FROM (SELECT DISTINCT ON (status) ${verificationColumns} FROM goplan_data.verifications v
     WHERE v.user_id=$1 AND v.type='university' AND EXISTS (
       SELECT 1 FROM goplan_data.universities u WHERE u.id=v.university_id AND u.synthetic
     ) ORDER BY status, requested_at DESC, id DESC) latest ORDER BY requested_at DESC,id DESC`,
    [userId],
  );
  return rows;
}

export async function readRequestSummary(
  client: PoolClient,
  userId: string,
  at: Date,
) {
  const history = await readVerificationHistory(client, userId);
  const nextIssue = issueAvailableAt(await latestEmission(client, userId), at);
  const approved = history.find((row) => row.status === 'approved');
  const pending = history.find((row) => row.status === 'pending');
  const rejection = history.find(
    (row) => row.status === 'rejected' && row.decided_at && row.reason_code,
  );
  const active =
    approved &&
    approved.expires_at &&
    approved.decided_at &&
    approved.expires_at > at;
  const lastOutcome = history.find(
    (row) => row.status === 'rejected' || row.status === 'revoked',
  );
  let activeChallenge: {
    challengeId: string;
    expiresAt: string;
    resendAvailableAt: string;
    deliveryStatus: 'dispatching' | 'accepted' | 'uncertain';
  } | null = null;
  if (pending?.method === 'institutional_email') {
    const { rows } = await client.query<{
      id: string;
      expires_at: Date;
      created_at: Date;
      delivery_status: 'dispatching' | 'accepted' | 'uncertain';
    }>(
      `SELECT id, expires_at, created_at, delivery_status
       FROM goplan_data.email_challenges WHERE verification_id=$1 AND consumed_at IS NULL
       AND invalidated_at IS NULL AND expires_at>$2 AND delivery_status<>'failed'`,
      [pending.id, at],
    );
    const challenge = rows[0];
    if (challenge)
      activeChallenge = {
        challengeId: challenge.id,
        expiresAt: challenge.expires_at.toISOString(),
        resendAvailableAt: nextIssueTime(challenge.created_at).toISOString(),
        deliveryStatus: challenge.delivery_status,
      };
  }
  return {
    effectiveStatus: active
      ? 'approved'
      : approved
        ? 'expired'
        : pending
          ? 'pending'
          : (lastOutcome?.status ?? 'not_started'),
    activeApproval: active
      ? {
          id: approved.id,
          method: approved.method,
          decidedAt: approved.decided_at!.toISOString(),
          expiresAt: approved.expires_at!.toISOString(),
        }
      : null,
    pendingRequest: pending
      ? {
          id: pending.id,
          method: pending.method,
          requestedAt: pending.requested_at.toISOString(),
        }
      : null,
    lastRejection: rejection
      ? {
          id: rejection.id,
          decidedAt: rejection.decided_at!.toISOString(),
          reasonCode: rejection.reason_code!,
        }
      : null,
    activeChallenge,
    issueAvailableAt: nextIssue?.toISOString() ?? null,
    renewalAvailableAt: approved?.renewal_at?.toISOString() ?? null,
  };
}

export async function addVerificationEvent(
  client: PoolClient,
  verificationId: string,
  actorId: string | null,
  action: string,
  previous: VerificationStatus | null,
  next: VerificationStatus,
  at: Date,
  reason: string | null = null,
) {
  await client.query(
    `INSERT INTO goplan_data.verification_events (verification_id, actor_id, actor_kind, action, previous_status, new_status, occurred_at, reason_code)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      verificationId,
      actorId,
      actorId ? 'user' : 'system',
      action,
      previous,
      next,
      at,
      reason,
    ],
  );
}

export async function createRequest(
  client: PoolClient,
  userId: string,
  universityId: string,
  method: VerificationMethod,
  email: { email: string; key: string } | null,
  at: Date,
) {
  const {
    rows: [row],
  } = await client.query<VerificationRow>(
    `INSERT INTO goplan_data.verifications (user_id,type,method,university_id,institutional_email,institutional_email_key,status,requested_at)
     VALUES ($1,'university',$2,$3,$4,$5,'pending',$6) RETURNING ${verificationColumns}`,
    [
      userId,
      method,
      universityId,
      email?.email ?? null,
      email?.key ?? null,
      at,
    ],
  );
  await addVerificationEvent(
    client,
    row.id,
    userId,
    'requested',
    null,
    'pending',
    at,
  );
  return row;
}

async function latestEmission(
  client: PoolClient,
  userId: string,
): Promise<Date | null> {
  const {
    rows: [row],
  } = await client.query<{ latest: Date | null }>(
    `SELECT max(c.created_at) AS latest FROM goplan_data.email_challenges c
     JOIN goplan_data.verifications v ON v.id=c.verification_id
     WHERE v.user_id=$1 AND v.type='university'`,
    [userId],
  );
  return row.latest;
}

function nextIssueTime(emission: Date) {
  return new Date(emission.getTime() + issueIntervalSeconds * 1000);
}

export function issueAvailableAt(latest: Date | null, at: Date): Date | null {
  if (!latest) return null;
  const next = nextIssueTime(latest);
  return next > at ? next : null;
}

export async function invalidateActiveChallenges(
  client: PoolClient,
  verificationId: string,
  at: Date,
) {
  await client.query(
    `UPDATE goplan_data.email_challenges SET invalidated_at=$2
    WHERE verification_id=$1 AND invalidated_at IS NULL AND consumed_at IS NULL`,
    [verificationId, at],
  );
}

export async function createChallenge(
  client: PoolClient,
  userId: string,
  verificationId: string,
  id: string,
  email: string,
  digest: Buffer,
  at: Date,
) {
  await invalidateActiveChallenges(client, verificationId, at);
  const {
    rows: [row],
  } = await client.query<{ expires_at: Date }>(
    `INSERT INTO goplan_data.email_challenges (id,verification_id,email,code_digest,created_at,expires_at)
     VALUES ($1,$2,$3,$4,$5,$5::timestamptz + INTERVAL '10 minutes') RETURNING expires_at`,
    [id, verificationId, email, digest, at],
  );
  await addVerificationEvent(
    client,
    verificationId,
    userId,
    'challenge_issued',
    'pending',
    'pending',
    at,
  );
  return row.expires_at;
}

export async function readOwnChallenge(
  client: PoolClient,
  userId: string,
  id: string,
): Promise<ChallengeRow | undefined> {
  const { rows } = await client.query<ChallengeRow>(
    `SELECT c.*,v.status AS verification_status,v.university_id,v.institutional_email_key
     FROM goplan_data.email_challenges c JOIN goplan_data.verifications v ON v.id=c.verification_id
     WHERE c.id=$1 AND v.user_id=$2 AND v.type='university'`,
    [id, userId],
  );
  return rows[0];
}

export async function finishDelivery(
  client: PoolClient,
  userId: string,
  id: string,
  result: UniversityDeliveryResult,
) {
  // The mail operation completed after challenge commit. Its result is finalized
  // separately under the same account lock, regardless of session expiry.
  await client.query(
    'SELECT id FROM goplan_data.users WHERE id=$1 FOR NO KEY UPDATE',
    [userId],
  );
  const {
    rows: [row],
  } = await client.query<{
    verification_id: string;
    status: VerificationStatus;
    active: boolean;
  }>(
    `UPDATE goplan_data.email_challenges c SET delivery_status=$2,
       invalidated_at=CASE WHEN $2='failed' THEN clock_timestamp() ELSE c.invalidated_at END
     FROM goplan_data.verifications v WHERE c.id=$1 AND v.id=c.verification_id AND v.user_id=$3
       AND v.type='university' AND v.status='pending' AND v.method='institutional_email'
       AND c.delivery_status='dispatching' AND c.invalidated_at IS NULL AND c.consumed_at IS NULL
     RETURNING c.verification_id,v.status,
       (c.invalidated_at IS NULL AND c.expires_at>clock_timestamp()) AS active`,
    [id, result, userId],
  );
  if (row && result !== 'accepted')
    await addVerificationEvent(
      client,
      row.verification_id,
      null,
      result === 'failed' ? 'delivery_failed' : 'delivery_uncertain',
      row.status,
      row.status,
      await databaseTime(client),
    );
  return row?.active === true;
}

export function challengeAvailable(challenge: ChallengeRow, at: Date) {
  return (
    challenge.verification_status === 'pending' &&
    !challenge.consumed_at &&
    !challenge.invalidated_at &&
    challenge.attempts < 5 &&
    challenge.expires_at > at &&
    ['accepted', 'uncertain'].includes(challenge.delivery_status)
  );
}

export async function commitCodeAttempt(
  client: PoolClient,
  challenge: ChallengeRow,
  valid: boolean,
) {
  const result = await client.query(
    `WITH timing AS MATERIALIZED (SELECT clock_timestamp() AS at)
    UPDATE goplan_data.email_challenges
    SET attempts=attempts+1,
      consumed_at=CASE WHEN $2 THEN timing.at ELSE consumed_at END,
      invalidated_at=CASE WHEN NOT $2 AND attempts+1>=5 THEN timing.at ELSE invalidated_at END
    FROM timing WHERE id=$1 AND consumed_at IS NULL AND invalidated_at IS NULL AND attempts<5 AND expires_at>timing.at AND delivery_status IN ('accepted','uncertain')`,
    [challenge.id, valid],
  );
  return result.rowCount === 1;
}

export async function emailConflict(
  client: PoolClient,
  userId: string,
  key: string,
) {
  const result = await client.query(
    `SELECT 1 FROM goplan_data.verifications WHERE type='university'
    AND institutional_email_key=$1 AND user_id<>$2 AND status IN ('approved','superseded','revoked') LIMIT 1`,
    [key, userId],
  );
  return result.rowCount === 1;
}

export async function convertToManual(
  client: PoolClient,
  id: string,
  at: Date,
): Promise<VerificationRow> {
  const {
    rows: [row],
  } = await client.query<VerificationRow>(
    `UPDATE goplan_data.verifications SET method='manual' WHERE id=$1 AND status='pending' RETURNING ${verificationColumns}`,
    [id],
  );
  await addVerificationEvent(
    client,
    id,
    null,
    'review_required',
    'pending',
    'pending',
    at,
    'PROOF_REVIEW_REQUIRED',
  );
  return row;
}

async function cancelNotices(client: PoolClient, id: string) {
  await client.query(
    `UPDATE goplan_data.renewal_notices SET status='cancelled',lease_until=NULL
    WHERE verification_id=$1 AND status IN ('scheduled','processing')`,
    [id],
  );
}

export async function approveRequest(
  client: PoolClient,
  userId: string,
  id: string,
  at: Date,
): Promise<VerificationRow> {
  const { rows: old } = await client.query<{ id: string }>(
    `UPDATE goplan_data.verifications SET status='superseded',ended_at=$2
    WHERE user_id=$1 AND type='university' AND status='approved' RETURNING id`,
    [userId, at],
  );
  for (const row of old) {
    await cancelNotices(client, row.id);
    await addVerificationEvent(
      client,
      row.id,
      null,
      'superseded',
      'approved',
      'superseded',
      at,
    );
  }
  const {
    rows: [row],
  } = await client.query<VerificationRow>(
    `UPDATE goplan_data.verifications SET status='approved',decided_at=$2,
    expires_at=(($2::timestamptz AT TIME ZONE 'America/Lima') + INTERVAL '6 months') AT TIME ZONE 'America/Lima'
    WHERE id=$1 AND status='pending' RETURNING ${verificationColumns}`,
    [id, at],
  );
  await client.query(
    `INSERT INTO goplan_data.renewal_notices (verification_id,offset_days,status,scheduled_at)
    SELECT $1,offset_days,'scheduled',(($2::timestamptz AT TIME ZONE 'America/Lima') - make_interval(days=>offset_days)) AT TIME ZONE 'America/Lima'
    FROM (VALUES (30),(7)) AS offsets(offset_days)`,
    [id, row.expires_at],
  );
  await addVerificationEvent(
    client,
    id,
    null,
    'approved',
    'pending',
    'approved',
    at,
  );
  return row;
}

// The caller holds the session's account lock, shared with confirmation,
// reissue, final delivery and profile changes. Never cancel a prior approval.
export async function cancelOwnRequest(
  client: PoolClient,
  userId: string,
  universityId: string,
  id: string,
  at: Date,
) {
  const {
    rows: [row],
  } = await client.query<
    Pick<VerificationRow, 'method' | 'status' | 'university_id' | 'reason_code'>
  >(
    `SELECT method, status, university_id, reason_code FROM goplan_data.verifications
     WHERE id=$1 AND user_id=$2 AND type='university' FOR NO KEY UPDATE`,
    [id, userId],
  );
  if (!row) return 'not_found';
  if (
    row.university_id !== universityId ||
    row.method !== 'institutional_email'
  )
    return 'invalid_transition';
  if (row.status === 'cancelled' && row.reason_code === 'USER_CANCELLED')
    return 'already_cancelled';
  if (row.status !== 'pending') return 'invalid_transition';

  const updated = await client.query(
    `UPDATE goplan_data.verifications SET status='cancelled', reason_code='USER_CANCELLED', ended_at=$3
     WHERE id=$1 AND user_id=$2 AND status='pending'`,
    [id, userId, at],
  );
  if (updated.rowCount !== 1) throw new Error('Cancellation did not persist');
  await invalidateActiveChallenges(client, id, at);
  await addVerificationEvent(
    client,
    id,
    userId,
    'cancelled',
    'pending',
    'cancelled',
    at,
    'USER_CANCELLED',
  );
  return 'cancelled';
}

export async function invalidateUniversity(
  client: PoolClient,
  userId: string,
  at: Date,
) {
  const { rows: pending } = await client.query<{ id: string }>(
    `UPDATE goplan_data.verifications SET status='cancelled',reason_code='PROFILE_CHANGED',ended_at=$2
    WHERE user_id=$1 AND type='university' AND status='pending' RETURNING id`,
    [userId, at],
  );
  for (const row of pending) {
    await invalidateActiveChallenges(client, row.id, at);
    await addVerificationEvent(
      client,
      row.id,
      userId,
      'cancelled',
      'pending',
      'cancelled',
      at,
      'PROFILE_CHANGED',
    );
  }
  const { rows: approved } = await client.query<{ id: string }>(
    `UPDATE goplan_data.verifications SET status='revoked',reason_code='PROFILE_CHANGED',ended_at=$2
    WHERE user_id=$1 AND type='university' AND status='approved' RETURNING id`,
    [userId, at],
  );
  for (const row of approved) {
    await cancelNotices(client, row.id);
    await addVerificationEvent(
      client,
      row.id,
      userId,
      'revoked',
      'approved',
      'revoked',
      at,
      'PROFILE_CHANGED',
    );
  }
}
