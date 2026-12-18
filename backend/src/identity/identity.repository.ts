import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { isSocialEligible } from './identity-policy';
import { validGooglePhotoUrl } from '../auth/profile-photo';
import {
  isProfileComplete,
  ProfileValidationError,
  profileColumns,
  validGoogleProfileName,
} from './profile-validation';
import type { ProfileChanges, UniversityPage } from './profile-validation';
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
  photoUrl?: string;
  givenNames?: string;
  familyNames?: string;
}

type AccountOperation<T> = (
  client: PoolClient,
  userId: string,
  status: string | undefined,
) => Promise<T>;

function syntheticCatalogAllowed(): boolean {
  const env = process.env.NODE_ENV ?? 'development';
  return env === 'test' || env === 'development';
}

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
    const googlePhotoUrl = validGooglePhotoUrl(claims.photoUrl) ?? null;
    const givenNames = validGoogleProfileName(claims.givenNames) ?? null;
    const familyNames = validGoogleProfileName(claims.familyNames) ?? null;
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
             SET login_email = $2, email_verified = $3, hosted_domain = $4, google_photo_url = $5, updated_at = clock_timestamp()
             WHERE user_id = $1
               AND (login_email, email_verified, hosted_domain, google_photo_url) IS DISTINCT FROM ($2, $3, $4, $5)`,
              [userId, loginEmail, emailVerified, hostedDomain, googlePhotoUrl],
            );
            await this.prefillGoogleNames(
              client,
              userId,
              givenNames,
              familyNames,
            );
          }
          return operation(client, userId, status);
        }

        const { rows } = await client.query<{ id: string }>(
          "INSERT INTO goplan_data.users (administrative_status) VALUES ('enabled') RETURNING id",
        );
        await client.query(
          `INSERT INTO goplan_data.google_identities (user_id, provider, subject, login_email, email_verified, hosted_domain, google_photo_url)
         VALUES ($1, 'google', $2, $3, $4, $5, $6)`,
          [
            rows[0].id,
            subject,
            loginEmail,
            emailVerified,
            hostedDomain,
            googlePhotoUrl,
          ],
        );
        await this.prefillGoogleNames(
          client,
          rows[0].id,
          givenNames,
          familyNames,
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

  // Existing accounts are locked and new accounts are still uncommitted.
  // Provider data fills missing fields only; an edited profile takes precedence.
  private async prefillGoogleNames(
    client: PoolClient,
    userId: string,
    givenNames: string | null,
    familyNames: string | null,
  ) {
    if (givenNames === null && familyNames === null) return;
    await client.query(
      `INSERT INTO goplan_data.profiles AS p (user_id, given_names, family_names, updated_at)
       VALUES ($1, $2, $3, clock_timestamp())
       ON CONFLICT (user_id) DO UPDATE SET
         given_names = COALESCE(p.given_names, EXCLUDED.given_names),
         family_names = COALESCE(p.family_names, EXCLUDED.family_names),
         updated_at = EXCLUDED.updated_at
       WHERE (p.given_names IS NULL AND EXCLUDED.given_names IS NOT NULL)
          OR (p.family_names IS NULL AND EXCLUDED.family_names IS NOT NULL)`,
      [userId, givenNames, familyNames],
    );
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
      universityName: string | null;
      universityEnabled: boolean;
      googlePhotoAvailable: boolean;
      career: string | null;
      birthDate: string | null;
      semester: number | null;
      bio: string | null;
    }>(
      `SELECT p.given_names AS "givenNames", p.family_names AS "familyNames",
              i.login_email AS "loginEmail", CASE WHEN f.id IS NOT NULL THEN p.photo_ref END AS "photoRef",
              CASE WHEN $2 OR NOT u.synthetic THEN p.university_id END AS "universityId",
              CASE WHEN $2 OR NOT u.synthetic THEN u.name END AS "universityName",
              COALESCE(u.enabled AND ($2 OR NOT u.synthetic), false) AS "universityEnabled",
              i.google_photo_url IS NOT NULL AS "googlePhotoAvailable", p.career,
              to_char(p.birth_date, 'YYYY-MM-DD') AS "birthDate", p.semester, p.bio
       FROM goplan_data.google_identities AS i
       LEFT JOIN goplan_data.profiles AS p ON p.user_id = i.user_id
       LEFT JOIN goplan_data.universities AS u ON u.id = p.university_id
       LEFT JOIN goplan_data.profile_photos AS f ON f.user_id = p.user_id AND p.photo_ref = 'photo:' || f.id::text
       WHERE i.user_id = $1`,
      [userId, syntheticCatalogAllowed()],
    );
    if (!profile) throw new IdentityUnavailableError();
    return profile;
  }

  async saveProfile(userId: string, changes: ProfileChanges): Promise<boolean> {
    this.profileEntries(changes);
    return this.store.transaction(async (client) => {
      if ((await this.store.lockAccount(client, userId)) !== 'enabled')
        return false;
      await this.patchOwnProfile(client, userId, changes);
      return true;
    });
  }

  private profileEntries(changes: ProfileChanges) {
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
      throw new ProfileValidationError();
    }
    return entries;
  }

  // The account lock is owned by the same transaction as the session check.
  private async saveProfileForLockedAccount(
    client: PoolClient,
    userId: string,
    changes: ProfileChanges,
  ) {
    const entries = this.profileEntries(changes);
    const columns = entries.map(([key]) => profileColumns[key]);
    const parameters = entries.map((_, index) => `$${index + 2}`);
    const updates = columns.map((column) => `${column} = EXCLUDED.${column}`);
    await client.query(
      `INSERT INTO goplan_data.profiles AS p (user_id, ${columns.join(', ')}, updated_at)
         VALUES ($1, ${parameters.join(', ')}, clock_timestamp())
         ON CONFLICT (user_id) DO UPDATE SET ${updates.join(', ')}, updated_at = EXCLUDED.updated_at
         WHERE ${columns.map((column) => `p.${column} IS DISTINCT FROM EXCLUDED.${column}`).join(' OR ')}`,
      [userId, ...entries.map(([, value]) => value)],
    );
  }

  async patchOwnProfile(
    client: PoolClient,
    userId: string,
    changes: ProfileChanges,
  ) {
    if (changes.universityId !== undefined && changes.universityId !== null) {
      const result = await client.query(
        'SELECT 1 FROM goplan_data.universities WHERE id = $1 AND enabled AND ($2 OR NOT synthetic)',
        [changes.universityId, syntheticCatalogAllowed()],
      );
      if (!result.rowCount)
        throw new ProfileValidationError(
          'universityId',
          'UNIVERSITY_UNAVAILABLE',
        );
    }
    if (changes.photoRef !== undefined && changes.photoRef !== null) {
      const result = await client.query(
        "SELECT 1 FROM goplan_data.profile_photos WHERE user_id = $1 AND 'photo:' || id::text = $2",
        [userId, changes.photoRef],
      );
      if (!result.rowCount)
        throw new ProfileValidationError('photoRef', 'PHOTO_UNAVAILABLE');
    }
    await this.saveProfileForLockedAccount(client, userId, changes);
  }

  async listUniversities(client: PoolClient, page: UniversityPage) {
    const { rows } = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM goplan_data.universities
       WHERE enabled AND ($1 OR NOT synthetic)
         AND ($2::text IS NULL OR (name COLLATE "C", id) > ($2::text COLLATE "C", $3::uuid))
       ORDER BY name COLLATE "C", id
       LIMIT $4`,
      [
        syntheticCatalogAllowed(),
        page.after?.[0] ?? null,
        page.after?.[1] ?? null,
        page.limit + 1,
      ],
    );
    const items = rows.slice(0, page.limit);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        rows.length > page.limit
          ? Buffer.from(JSON.stringify([last.name, last.id])).toString(
              'base64url',
            )
          : null,
    };
  }

  async googlePhotoCandidate(client: PoolClient, userId: string) {
    const { rows } = await client.query<{ google_photo_url: string | null }>(
      'SELECT google_photo_url FROM goplan_data.google_identities WHERE user_id = $1',
      [userId],
    );
    return validGooglePhotoUrl(rows[0]?.google_photo_url);
  }

  async replaceOwnPhoto(
    client: PoolClient,
    userId: string,
    bytes: Buffer,
    source: 'google' | 'custom',
  ) {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO goplan_data.profile_photos (user_id, content, source)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET id = gen_random_uuid(), content = EXCLUDED.content,
         source = EXCLUDED.source, updated_at = clock_timestamp()
       RETURNING id`,
      [userId, bytes, source],
    );
    await this.saveProfileForLockedAccount(client, userId, {
      photoRef: 'photo:' + rows[0].id,
    });
  }

  async readOwnPhoto(client: PoolClient, userId: string) {
    const { rows } = await client.query<{ content: Buffer }>(
      `SELECT f.content FROM goplan_data.profile_photos AS f
       JOIN goplan_data.profiles AS p ON p.user_id = f.user_id AND p.photo_ref = 'photo:' || f.id::text
       WHERE f.user_id = $1`,
      [userId],
    );
    return rows[0]?.content;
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
         WHERE d.domain = $1 AND d.enabled AND u.enabled AND ($2 OR NOT u.synthetic)`,
        [domain, syntheticCatalogAllowed()],
      );
      return rows[0];
    });
  }

  async isSocialEligible(userId: string): Promise<boolean> {
    return this.store.transaction(async (client) => {
      const { rows } = await client.query<{
        administrative_status: string;
      }>(
        `SELECT u.administrative_status
         FROM goplan_data.users AS u
         JOIN goplan_data.google_identities AS i ON i.user_id = u.id
         WHERE u.id = $1`,
        [userId],
      );
      const administrativeStatus = rows[0]?.administrative_status;
      return isSocialEligible({
        administrativeStatus,
        profileComplete:
          administrativeStatus === 'enabled' &&
          isProfileComplete(await this.readOwnProfile(client, userId)),
        universityApprovalValid: false,
        ageApprovalValid: false,
      });
    });
  }
}
