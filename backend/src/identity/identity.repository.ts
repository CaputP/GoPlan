import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { isSocialEligible } from './identity-policy';
import {
  GoogleSubjectConflictError,
  IdentityStore,
  IdentityUnavailableError,
} from './identity-store';

export interface GoogleIdentityClaims {
  subject: string;
  loginEmail: string;
  emailVerified: boolean;
  hostedDomain?: string;
}

type AccountOperation<T> = (
  client: PoolClient,
  userId: string,
  status: string | undefined,
) => Promise<T>;

interface ProfileChanges {
  givenNames?: string | null;
  familyNames?: string | null;
  photoRef?: string | null;
  universityId?: string | null;
  career?: string | null;
  birthDate?: string | null;
  semester?: number | null;
  bio?: string | null;
}

const profileColumns = {
  givenNames: 'given_names',
  familyNames: 'family_names',
  photoRef: 'photo_ref',
  universityId: 'university_id',
  career: 'career',
  birthDate: 'birth_date',
  semester: 'semester',
  bio: 'bio',
} satisfies Record<keyof ProfileChanges, string>;

@Injectable()
export class IdentityRepository {
  constructor(@Inject(IdentityStore) private readonly store: IdentityStore) {}

  // Only callers that already verified the provider may supply these claims.
  async resolveGoogleAccount(claims: GoogleIdentityClaims): Promise<string> {
    return this.withGoogleAccount(claims, async (_client, userId) => userId);
  }

  withGoogleAccount<T>(
    claims: GoogleIdentityClaims,
    operation: AccountOperation<T>,
  ): Promise<T>;
  withGoogleAccount<T>(
    claims: GoogleIdentityClaims,
    operation: AccountOperation<T>,
    beforeResolve: (client: PoolClient) => Promise<boolean>,
  ): Promise<T | undefined>;
  async withGoogleAccount<T>(
    claims: GoogleIdentityClaims,
    operation: AccountOperation<T>,
    beforeResolve?: (client: PoolClient) => Promise<boolean>,
  ): Promise<T | undefined> {
    const { subject, loginEmail, emailVerified, hostedDomain = null } = claims;
    if (!subject.trim() || !loginEmail.trim())
      throw new Error('Identidad incompleta.');

    const resolve = () =>
      this.store.transaction(async (client) => {
        if (beforeResolve && !(await beforeResolve(client))) return undefined;
        const existing = await client.query<{ user_id: string }>(
          "SELECT user_id FROM goplan_data.google_identities WHERE provider = 'google' AND subject = $1",
          [subject],
        );
        const userId = existing.rows[0]?.user_id;
        if (userId) {
          const status = await this.store.lockAccount(client, userId);
          if (status === 'enabled') {
            await client.query(
              `UPDATE goplan_data.google_identities
             SET login_email = $2, email_verified = $3, hosted_domain = $4, updated_at = clock_timestamp()
             WHERE user_id = $1
               AND (login_email, email_verified, hosted_domain) IS DISTINCT FROM ($2, $3, $4)`,
              [userId, loginEmail, emailVerified, hostedDomain],
            );
          }
          return operation(client, userId, status);
        }

        const { rows } = await client.query<{ id: string }>(
          "INSERT INTO goplan_data.users (administrative_status) VALUES ('enabled') RETURNING id",
        );
        await client.query(
          `INSERT INTO goplan_data.google_identities (user_id, provider, subject, login_email, email_verified, hosted_domain)
         VALUES ($1, 'google', $2, $3, $4, $5)`,
          [rows[0].id, subject, loginEmail, emailVerified, hostedDomain],
        );
        return operation(client, rows[0].id, 'enabled');
      });

    try {
      return await resolve();
    } catch (error) {
      // The first transaction already rolled back its provisional user.
      if (!(error instanceof GoogleSubjectConflictError)) throw error;
      return resolve();
    }
  }

  async readOwnProfile(client: PoolClient, userId: string) {
    const {
      rows: [profile],
    } = await client.query<{
      givenNames: string | null;
      familyNames: string | null;
      loginEmail: string;
      photoRef: string | null;
      universityId: string | null;
      career: string | null;
      birthDate: string | null;
      semester: number | null;
      bio: string | null;
    }>(
      `SELECT p.given_names AS "givenNames", p.family_names AS "familyNames",
              i.login_email AS "loginEmail", p.photo_ref AS "photoRef",
              p.university_id AS "universityId", p.career,
              to_char(p.birth_date, 'YYYY-MM-DD') AS "birthDate", p.semester, p.bio
       FROM goplan_data.google_identities AS i
       LEFT JOIN goplan_data.profiles AS p ON p.user_id = i.user_id
       WHERE i.user_id = $1`,
      [userId],
    );
    if (!profile) throw new IdentityUnavailableError();
    return profile;
  }

  async saveProfile(userId: string, changes: ProfileChanges): Promise<boolean> {
    const entries = Object.entries(changes) as [
      keyof ProfileChanges,
      ProfileChanges[keyof ProfileChanges],
    ][];
    if (
      !entries.length ||
      entries.some(
        ([key, value]) =>
          !Object.hasOwn(profileColumns, key) || value === undefined,
      )
    ) {
      throw new Error('Campos de perfil inválidos.');
    }
    const columns = entries.map(([key]) => profileColumns[key]);
    const parameters = entries.map((_, index) => `$${index + 2}`);
    const updates = columns.map((column) => `${column} = EXCLUDED.${column}`);
    return this.store.transaction(async (client) => {
      if ((await this.store.lockAccount(client, userId)) !== 'enabled')
        return false;
      await client.query(
        `INSERT INTO goplan_data.profiles (user_id, ${columns.join(', ')}, updated_at)
         VALUES ($1, ${parameters.join(', ')}, clock_timestamp())
         ON CONFLICT (user_id) DO UPDATE SET ${updates.join(', ')}, updated_at = EXCLUDED.updated_at`,
        [userId, ...entries.map(([, value]) => value)],
      );
      return true;
    });
  }

  async findUniversityDomain(domain: string) {
    return this.store.transaction(async (client) => {
      const { rows } = await client.query<{
        university_id: string;
        domain: string;
        eligibility_policy: string;
      }>(
        `SELECT d.university_id, d.domain, d.eligibility_policy
         FROM goplan_data.university_domains AS d
         JOIN goplan_data.universities AS u ON u.id = d.university_id
         WHERE d.domain = $1 AND d.enabled AND u.enabled`,
        [domain],
      );
      return rows[0];
    });
  }

  async isSocialEligible(userId: string): Promise<boolean> {
    return this.store.transaction(async (client) => {
      const { rows } = await client.query<{
        administrative_status: string;
        complete: boolean;
      }>(
        `SELECT u.administrative_status,
                COALESCE(btrim(i.login_email) <> '' AND btrim(p.given_names) <> ''
                  AND btrim(p.family_names) <> '' AND btrim(p.photo_ref) <> ''
                  AND p.university_id IS NOT NULL AND btrim(p.career) <> ''
                  AND p.birth_date IS NOT NULL, false) AS complete
         FROM goplan_data.users AS u
         LEFT JOIN goplan_data.google_identities AS i ON i.user_id = u.id
         LEFT JOIN goplan_data.profiles AS p ON p.user_id = u.id
         WHERE u.id = $1`,
        [userId],
      );
      return isSocialEligible({
        administrativeStatus: rows[0]?.administrative_status,
        profileComplete: rows[0]?.complete,
        universityApprovalValid: false,
        ageApprovalValid: false,
      });
    });
  }
}
