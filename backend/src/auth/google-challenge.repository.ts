import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';
import { IdentityUnavailableError } from '../identity/identity-store';
import { digest } from './google-proof';

const limits = {
  issue: { global: 30, source: 5 },
  exchange: { global: 60, source: 10 },
};
type GoogleOperation = keyof typeof limits;

export class GoogleAuthRateLimited extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Límite de autenticación con Google alcanzado.');
  }
}

@Injectable()
export class GoogleChallengeRepository {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  async checkRateLimit(
    operation: GoogleOperation,
    source: string,
  ): Promise<void> {
    await this.transaction(async (client) => {
      const {
        rows: [window],
      } = await client.query<{ starts_at: Date }>(
        "SELECT date_trunc('minute', clock_timestamp()) AS starts_at",
      );
      const startsAt = window.starts_at;
      // All callers take the global row first. A rejected source rolls back its
      // global reservation, and a full global window does not create source rows.
      const globalAllowed = await this.reserve(
        client,
        operation,
        Buffer.alloc(0),
        startsAt,
        limits[operation].global,
      );
      if (
        !globalAllowed ||
        !(await this.reserve(
          client,
          operation,
          digest(source),
          startsAt,
          limits[operation].source,
        ))
      ) {
        const {
          rows: [delay],
        } = await client.query<{ seconds: number }>(
          `SELECT GREATEST(1, ceil(extract(epoch FROM
             ($1::timestamptz + interval '1 minute' - clock_timestamp()))))::integer AS seconds`,
          [startsAt],
        );
        throw new GoogleAuthRateLimited(delay.seconds);
      }

      // Either endpoint can add counters. Prune at most 100 stale rows after
      // an accepted reservation and skip any rows another cleanup has locked.
      await client.query(`DELETE FROM goplan_data.google_auth_rate_windows
        WHERE (operation, source_digest, window_start) IN (
          SELECT operation, source_digest, window_start FROM goplan_data.google_auth_rate_windows
          WHERE window_start < date_trunc('minute', statement_timestamp()) - interval '1 minute'
          ORDER BY window_start LIMIT 100 FOR UPDATE SKIP LOCKED
        )`);
    });
  }

  async issue(verifierDigest: string) {
    const nonce = randomBytes(32).toString('base64url');
    return this.transaction(async (client) => {
      // Only issuance creates challenges. Remove up to 100 expired rows when
      // issuing a new one. They remain unusable while idle.
      await client.query(`DELETE FROM goplan_data.google_auth_challenges
        WHERE nonce_digest IN (
          SELECT nonce_digest FROM goplan_data.google_auth_challenges
          WHERE expires_at <= clock_timestamp() ORDER BY expires_at LIMIT 100
        )`);
      const {
        rows: [challenge],
      } = await client.query<{ expires_at: Date }>(
        `INSERT INTO goplan_data.google_auth_challenges (nonce_digest, verifier_digest, expires_at)
         VALUES ($1, $2, clock_timestamp() + interval '5 minutes') RETURNING expires_at`,
        [digest(nonce), Buffer.from(verifierDigest, 'base64url')],
      );
      return { nonce, expiresAt: challenge.expires_at.toISOString() };
    });
  }

  async consume(
    client: PoolClient,
    nonce: string,
    verifier: string,
  ): Promise<boolean> {
    const { rows } = await client.query<{ valid: boolean }>(
      `DELETE FROM goplan_data.google_auth_challenges
       WHERE nonce_digest = $1 AND verifier_digest = $2 AND expires_at > clock_timestamp()
       RETURNING expires_at > clock_timestamp() AS valid`,
      [digest(nonce), digest(verifier)],
    );
    return rows[0]?.valid === true;
  }

  private async reserve(
    client: PoolClient,
    operation: GoogleOperation,
    source: Buffer,
    startsAt: Date,
    limit: number,
  ): Promise<boolean> {
    const result = await client.query(
      `INSERT INTO goplan_data.google_auth_rate_windows AS counter (operation, source_digest, window_start, attempts)
       VALUES ($1, $2, $3, 1)
       ON CONFLICT (operation, source_digest, window_start)
       DO UPDATE SET attempts = counter.attempts + 1 WHERE counter.attempts < $4`,
      [operation, source, startsAt, limit],
    );
    return result.rowCount === 1;
  }

  private async transaction<T>(
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.database.transaction(operation);
    } catch (error) {
      if (error instanceof GoogleAuthRateLimited) throw error;
      throw new IdentityUnavailableError();
    }
  }
}
