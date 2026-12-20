import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { IdentityStore } from './identity-store';

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
export const idleTimeoutSeconds = 24 * 60 * 60;
const absoluteLifetimeMs = 7 * idleTimeoutSeconds * 1000;

export function isSessionToken(token: string): boolean {
  return tokenPattern.test(token);
}

function digest(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

@Injectable()
export class SessionRepository {
  constructor(@Inject(IdentityStore) private readonly store: IdentityStore) {}

  async issue(userId: string, now?: Date): Promise<string | undefined> {
    return this.store.transaction(async (client) => {
      if ((await this.store.lockAccount(client, userId)) !== 'enabled') {
        return undefined;
      }

      const { accessToken } = await this.issueForLockedAccount(
        client,
        userId,
        now ?? new Date(),
      );
      return accessToken;
    });
  }

  async issueForLockedAccount(client: PoolClient, userId: string, now: Date) {
    const absoluteExpiresAt = new Date(now.getTime() + absoluteLifetimeMs);
    const accessToken = randomBytes(32).toString('base64url');
    await client.query(
      `INSERT INTO goplan_data.sessions
         (user_id, token_digest, scope, created_at, last_seen_at, absolute_expires_at)
       VALUES ($1, $2, 'normal', $3, $3, $4)`,
      [userId, digest(accessToken), now, absoluteExpiresAt],
    );
    return { accessToken, absoluteExpiresAt };
  }

  async touch(token: string, now?: Date): Promise<boolean> {
    return (await this.withValidSession(token, async () => true, now)) ?? false;
  }

  async withValidSession<T>(
    token: string,
    operation: (client: PoolClient, userId: string, at: Date) => Promise<T>,
    now?: Date,
    {
      touch = true,
      touchIf,
    }: { touch?: boolean; touchIf?: (result: T) => boolean } = {},
  ): Promise<T | undefined> {
    if (!isSessionToken(token)) return undefined;

    return this.store.transaction(async (client) => {
      const session = await this.lockSession(client, digest(token));
      if (session?.status !== 'enabled') return undefined;
      const at = now ?? new Date();
      // The account and session remain locked during the protected operation.
      // A preliminary read before external work does not count as activity.

      const eligible = `WHERE id = $1 AND revoked_at IS NULL
           AND created_at <= $2
           AND $2 < last_seen_at + INTERVAL '24 hours'
           AND $2 < absolute_expires_at`;
      const result = await client.query(
        touch && !touchIf
          ? `UPDATE goplan_data.sessions
             SET last_seen_at = GREATEST(last_seen_at, $2::timestamptz)
             ${eligible}`
          : `SELECT id FROM goplan_data.sessions ${eligible}`,
        [session.id, at],
      );
      if (result.rowCount !== 1) return undefined;
      const outcome = await operation(client, session.userId, at);
      // An operation may commit a controlled rejection (e.g. an OTP attempt)
      // without treating it as successful activity or rolling it back.
      if (touch && touchIf?.(outcome)) {
        await client.query(
          `UPDATE goplan_data.sessions
              SET last_seen_at = GREATEST(last_seen_at, $2::timestamptz)
              WHERE id = $1`,
          [session.id, at],
        );
      }
      return outcome;
    });
  }

  async revoke(token: string, now?: Date): Promise<boolean> {
    if (!isSessionToken(token)) return false;

    return this.store.transaction(async (client) => {
      const session = await this.lockSession(client, digest(token));
      if (!session) return false;

      const result = await client.query(
        `UPDATE goplan_data.sessions
         SET revoked_at = GREATEST(created_at, $2::timestamptz)
         WHERE id = $1 AND revoked_at IS NULL`,
        [session.id, now ?? new Date()],
      );
      return result.rowCount === 1;
    });
  }

  private async lockSession(client: PoolClient, tokenDigest: Buffer) {
    // This first lookup only identifies the account to lock. Read the session
    // again under its lock before validating or changing any state.
    const {
      rows: [owner],
    } = await client.query<{ user_id: string }>(
      'SELECT user_id FROM goplan_data.sessions WHERE token_digest = $1',
      [tokenDigest],
    );
    if (!owner) return undefined;

    const status = await this.store.lockAccount(client, owner.user_id);
    if (status === undefined) return undefined;

    const {
      rows: [session],
    } = await client.query<{ id: string }>(
      `SELECT id FROM goplan_data.sessions
       WHERE token_digest = $1 AND user_id = $2 AND scope = 'normal'
       FOR UPDATE`,
      [tokenDigest, owner.user_id],
    );
    return session && { id: session.id, userId: owner.user_id, status };
  }
}
