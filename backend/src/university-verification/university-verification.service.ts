import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';
import { IdentityRepository } from '../identity/identity.repository';
import { SessionRepository } from '../identity/session.repository';
import { IdentityUnavailableError } from '../identity/identity-store';
import { isProfileComplete } from '../identity/profile-validation';
import { UNIVERSITY_VERIFICATION_CONFIG } from './verification-config';
import type { UniversityVerificationConfig } from './verification-config';
import {
  UNIVERSITY_MAILER,
  dispatchUniversityCode,
} from './verification-mailer';
import type { UniversityMailer } from './verification-mailer';
import { UniversityVerificationError } from './verification-errors';
import {
  generateUniversityCode,
  matchesUniversityCode,
  normalizeInstitutionalEmail,
  universityCodeDigest,
} from './verification-otp';
import { assertVerificationSchema } from './verification-schema';
import {
  addVerificationEvent,
  approveRequest,
  cancelOwnRequest,
  challengeAvailable,
  commitCodeAttempt,
  convertToManual,
  createChallenge,
  createRequest,
  databaseTime,
  emailConflict,
  findDomainPolicy,
  finishDelivery,
  invalidateUniversity,
  issueIntervalSeconds,
  readOwnChallenge,
  readRequestSummary,
  readSyntheticUniversity,
  readVerificationHistory,
  reserveRate,
  unstartedVerification,
  verificationDto,
} from './verification-repository';
import type { VerificationRow } from './verification-repository';

type Outcome<T> = { value: T } | { error: UniversityVerificationError };
const failure = (status: number, code: string, retry?: number) => ({
  error: new UniversityVerificationError(status, code, retry),
});
const success = <T>(value: T) => ({ value });
const completed = <T>(result: Outcome<T>) => 'value' in result;
const uuidPattern =
  /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

function unwrap<T>(outcome: Outcome<T> | undefined): T | undefined {
  if (!outcome) return undefined;
  if ('error' in outcome) throw outcome.error;
  return outcome.value;
}

const earlyRenewal = (history: VerificationRow[], at: Date) =>
  history.some(
    (row) => row.status === 'approved' && row.renewal_at && at < row.renewal_at,
  );
const emptySummary = () => ({
  ...unstartedVerification(),
  activeChallenge: null,
  issueAvailableAt: null,
  renewalAvailableAt: null,
});

@Injectable()
export class UniversityVerificationService {
  constructor(
    @Inject(IdentityRepository) private readonly identities: IdentityRepository,
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(UNIVERSITY_VERIFICATION_CONFIG)
    private readonly config: UniversityVerificationConfig,
    @Inject(UNIVERSITY_MAILER) private readonly mailer: UniversityMailer,
  ) {}

  private get key() {
    return this.config.enabled ? this.config.hmacKey : null;
  }

  private async eligibleUniversity(
    client: PoolClient,
    userId: string,
    at: Date,
  ): Promise<Outcome<string>> {
    const profile = await this.identities.readOwnProfile(client, userId);
    if (!isProfileComplete(profile, at) || !profile.universityId)
      return failure(403, 'PROFILE_INCOMPLETE');
    if (!(await readSyntheticUniversity(client, profile.universityId)))
      return failure(403, 'DOMAIN_NOT_ELIGIBLE');
    return success(profile.universityId);
  }

  async summaryForAccount(client: PoolClient, userId: string, at: Date) {
    await assertVerificationSchema(client);
    // The only catalog used here is synthetic. Production never exposes a QA
    // approval, even if someone reused a development database.
    return this.config.enabled
      ? readRequestSummary(client, userId, at)
      : emptySummary();
  }

  async invalidateForProfileChange(
    client: PoolClient,
    userId: string,
    at: Date,
  ) {
    await assertVerificationSchema(client);
    await invalidateUniversity(client, userId, at);
  }

  getSummary(token: string) {
    return this.sessions.withValidSession(
      token,
      async (client, userId, at) => ({
        university: await this.summaryForAccount(client, userId, at),
        age: unstartedVerification(),
        serverTime: at.toISOString(),
      }),
    );
  }

  async issueChallenge(
    token: string,
    emailInput: string,
    expectedVerificationId: string | null,
    source: string,
  ) {
    const normalized = normalizeInstitutionalEmail(emailInput);
    if (
      !normalized ||
      (expectedVerificationId !== null &&
        (typeof expectedVerificationId !== 'string' ||
          !uuidPattern.test(expectedVerificationId)))
    )
      throw new UniversityVerificationError(400, 'VALIDATION_ERROR');
    const expectedId = expectedVerificationId?.toLowerCase() ?? null;
    const key = this.key;
    const outcome = await this.sessions.withValidSession(
      token,
      async (client, userId, at) => {
        await assertVerificationSchema(client);
        if (!key) return failure(503, 'SERVICE_UNAVAILABLE');
        const eligibility = await this.eligibleUniversity(client, userId, at);
        if ('error' in eligibility) return eligibility;
        const universityId = eligibility.value;
        if (!(await findDomainPolicy(client, universityId, normalized.domain)))
          return failure(403, 'DOMAIN_NOT_ELIGIBLE');
        const history = await readVerificationHistory(client, userId);
        if (earlyRenewal(history, at))
          return failure(409, 'INVALID_TRANSITION');
        let pending = history.find((row) => row.status === 'pending');
        // This account is locked until the reservation commits. A stale
        // resend must never turn into a fresh request after cancellation.
        if ((pending?.id ?? null) !== expectedId)
          return failure(409, 'INVALID_TRANSITION');
        if (
          pending &&
          (pending.method !== 'institutional_email' ||
            pending.institutional_email_key !== normalized.key ||
            pending.university_id !== universityId)
        )
          return failure(409, 'VERIFICATION_PENDING');
        const rate = await reserveRate(
          client,
          key,
          'issue',
          userId,
          normalized.key,
          source,
        );
        if (rate.retryAfterSeconds !== null)
          return failure(429, 'RATE_LIMITED', rate.retryAfterSeconds);
        if (!pending)
          pending = await createRequest(
            client,
            userId,
            universityId,
            'institutional_email',
            normalized,
            rate.at,
          );
        const challengeId = randomUUID();
        const code = generateUniversityCode();
        const expiresAt = await createChallenge(
          client,
          userId,
          pending.id,
          challengeId,
          normalized.email,
          universityCodeDigest(key, challengeId, code),
          rate.at,
        );
        return success({
          userId,
          verificationId: pending.id,
          challengeId,
          code,
          expiresAt,
          serverTime: rate.at,
        });
      },
      undefined,
      { touch: false },
    );
    const issued = unwrap(outcome);
    if (!issued) return undefined;

    // Secrets exist only for this call. Delivery is outside any PostgreSQL
    // transaction, so timeouts cannot lock accounts or imply atomic delivery.
    const delivery = await dispatchUniversityCode(this.mailer, {
      institutionalEmail: normalized.email,
      challengeId: issued.challengeId,
      code: issued.code,
      expiresAt: issued.expiresAt,
    });
    let active: boolean;
    try {
      active = await this.database.transaction(async (client) => {
        await assertVerificationSchema(client);
        return finishDelivery(
          client,
          issued.userId,
          issued.challengeId,
          delivery,
        );
      });
    } catch {
      throw new IdentityUnavailableError();
    }
    if (delivery !== 'accepted')
      throw new UniversityVerificationError(503, 'SERVICE_UNAVAILABLE');
    if (!active)
      throw new UniversityVerificationError(409, 'CHALLENGE_UNAVAILABLE');
    // Reservation is not successful activity. Recheck after the external call
    // so an expired or revoked session cannot be revived by a late delivery.
    if (!(await this.sessions.touch(token))) return undefined;
    return {
      verificationId: issued.verificationId,
      challengeId: issued.challengeId,
      expiresAt: issued.expiresAt.toISOString(),
      resendAfterSeconds: issueIntervalSeconds,
      serverTime: issued.serverTime.toISOString(),
    };
  }

  async confirmChallenge(
    token: string,
    id: string,
    code: string,
    source: string,
  ) {
    if (!uuidPattern.test(id) || !/^\d{6}$/.test(code))
      throw new UniversityVerificationError(400, 'VALIDATION_ERROR');
    const key = this.key;
    const outcome = await this.sessions.withValidSession(
      token,
      async (client, userId, at) => {
        await assertVerificationSchema(client);
        if (!key) return failure(503, 'SERVICE_UNAVAILABLE');
        const eligibility = await this.eligibleUniversity(client, userId, at);
        if ('error' in eligibility) return eligibility;
        const challenge = await readOwnChallenge(client, userId, id);
        const rate = await reserveRate(
          client,
          key,
          'confirm',
          userId,
          challenge?.institutional_email_key ?? null,
          source,
        );
        if (rate.retryAfterSeconds !== null)
          return failure(429, 'RATE_LIMITED', rate.retryAfterSeconds);
        if (!challenge) return failure(404, 'NOT_FOUND');
        if (!challengeAvailable(challenge, rate.at))
          return failure(409, 'CHALLENGE_UNAVAILABLE');
        if (challenge.university_id !== eligibility.value)
          return failure(409, 'PROFILE_CHANGED');
        const normalized = normalizeInstitutionalEmail(challenge.email);
        if (!normalized || normalized.key !== challenge.institutional_email_key)
          return failure(409, 'CHALLENGE_UNAVAILABLE');
        const policy = await findDomainPolicy(
          client,
          eligibility.value,
          normalized.domain,
        );
        if (!policy) return failure(403, 'DOMAIN_NOT_ELIGIBLE');
        const valid = matchesUniversityCode(
          key,
          challenge.id,
          code,
          challenge.code_digest,
        );
        if (!(await commitCodeAttempt(client, challenge, valid)))
          return failure(409, 'CHALLENGE_UNAVAILABLE');
        if (!valid) {
          await addVerificationEvent(
            client,
            challenge.verification_id,
            userId,
            'code_invalid',
            'pending',
            'pending',
            rate.at,
            'INVALID_CODE',
          );
          return failure(400, 'INVALID_CODE');
        }
        await addVerificationEvent(
          client,
          challenge.verification_id,
          userId,
          'email_control_proved',
          'pending',
          'pending',
          rate.at,
        );
        // A common response is used for policy-mixed and conflicting mailboxes;
        // the caller learns only that further evidence is needed.
        const reviewNeeded =
          policy !== 'student_only' ||
          (await emailConflict(client, userId, normalized.key));
        const row = reviewNeeded
          ? await convertToManual(client, challenge.verification_id, rate.at)
          : await approveRequest(
              client,
              userId,
              challenge.verification_id,
              rate.at,
            );
        return success({
          verification: verificationDto(row),
          summary: await readRequestSummary(client, userId, rate.at),
        });
      },
      undefined,
      { touchIf: completed },
    );
    return unwrap(outcome);
  }

  async cancelRequest(token: string, verificationId: string) {
    if (!uuidPattern.test(verificationId))
      throw new UniversityVerificationError(404, 'NOT_FOUND');
    const outcome = await this.sessions.withValidSession(
      token,
      async (client, userId, at) => {
        await assertVerificationSchema(client);
        if (!this.key) return failure(503, 'SERVICE_UNAVAILABLE');
        const eligibility = await this.eligibleUniversity(client, userId, at);
        if ('error' in eligibility) return eligibility;
        const result = await cancelOwnRequest(
          client,
          userId,
          eligibility.value,
          verificationId,
          await databaseTime(client),
        );
        if (result === 'not_found') return failure(404, 'NOT_FOUND');
        if (result === 'invalid_transition')
          return failure(409, 'INVALID_TRANSITION');
        return success(true);
      },
      undefined,
      { touchIf: completed },
    );
    return unwrap(outcome);
  }

  async manual(token: string, source = 'unknown') {
    const key = this.key;
    const outcome = await this.sessions.withValidSession(
      token,
      async (client, userId, at) => {
        await assertVerificationSchema(client);
        if (!key) return failure(503, 'SERVICE_UNAVAILABLE');
        const eligibility = await this.eligibleUniversity(client, userId, at);
        if ('error' in eligibility) return eligibility;
        const history = await readVerificationHistory(client, userId);
        if (history.some((row) => row.status === 'pending'))
          return failure(409, 'VERIFICATION_PENDING');
        if (earlyRenewal(history, at))
          return failure(409, 'INVALID_TRANSITION');
        const rate = await reserveRate(
          client,
          key,
          'manual',
          userId,
          null,
          source,
        );
        if (rate.retryAfterSeconds !== null)
          return failure(429, 'RATE_LIMITED', rate.retryAfterSeconds);
        const row = await createRequest(
          client,
          userId,
          eligibility.value,
          'manual',
          null,
          rate.at,
        );
        return success(verificationDto(row));
      },
      undefined,
      { touchIf: completed },
    );
    return unwrap(outcome);
  }
}
