import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';
import { schemaCompatibilityCheck } from '../database/schema-compatibility';
import {
  ProfilePhotoConflict,
  ProfilePhotoNotFound,
  ProfileValidationError,
} from './profile-validation';

const instant = 'timestamp with time zone';
const identityColumns = {
  users: {
    id: 'uuid',
    administrative_status: 'text',
    created_at: instant,
    updated_at: instant,
  },
  google_identities: {
    user_id: 'uuid',
    provider: 'text',
    subject: 'text',
    login_email: 'text',
    email_verified: 'boolean',
    hosted_domain: 'text',
    google_photo_url: 'text',
    created_at: instant,
    updated_at: instant,
  },
  profiles: {
    user_id: 'uuid',
    given_names: 'character varying(120)',
    family_names: 'character varying(120)',
    photo_ref: 'text',
    university_id: 'uuid',
    career: 'character varying(160)',
    birth_date: 'date',
    semester: 'smallint',
    bio: 'character varying(500)',
    updated_at: instant,
  },
  universities: {
    id: 'uuid',
    name: 'character varying(200)',
    code: 'character varying(40)',
    enabled: 'boolean',
    synthetic: 'boolean',
    created_at: instant,
    updated_at: instant,
  },
  university_domains: {
    id: 'uuid',
    university_id: 'uuid',
    domain: 'text',
    enabled: 'boolean',
    eligibility_policy: 'text',
    updated_at: instant,
  },
  sessions: {
    id: 'uuid',
    user_id: 'uuid',
    token_digest: 'bytea',
    scope: 'text',
    created_at: instant,
    last_seen_at: instant,
    absolute_expires_at: instant,
    revoked_at: instant,
    revoke_reason: 'text',
  },
  profile_photos: {
    user_id: 'uuid',
    id: 'uuid',
    content: 'bytea',
    source: 'text',
    updated_at: instant,
  },
};
const nullableColumns = {
  google_identities: ['hosted_domain', 'google_photo_url'],
  profiles: [
    'given_names',
    'family_names',
    'photo_ref',
    'university_id',
    'career',
    'birth_date',
    'semester',
    'bio',
  ],
  sessions: ['revoked_at', 'revoke_reason'],
};

// PostgreSQL 18 normalizes these definitions from the immutable v1 migration.
const expectedConstraints = {
  users: {
    users_pkey: 'PRIMARY KEY (id)',
    users_administrative_status_check:
      "CHECK ((administrative_status = ANY (ARRAY['enabled'::text, 'suspended'::text, 'deletion_requested'::text, 'deleted'::text])))",
  },
  google_identities: {
    google_identities_pkey: 'PRIMARY KEY (user_id)',
    google_identities_provider_subject_key: 'UNIQUE (provider, subject)',
    google_identities_user_id_fkey:
      'FOREIGN KEY (user_id) REFERENCES goplan_data.users(id)',
    google_identities_provider_check: "CHECK ((provider = 'google'::text))",
    google_identities_subject_check: "CHECK ((btrim(subject) <> ''::text))",
    google_identities_login_email_check:
      "CHECK ((btrim(login_email) <> ''::text))",
    google_identities_google_photo_url_length:
      'CHECK (((google_photo_url IS NULL) OR (length(google_photo_url) <= 1024)))',
  },
  profiles: {
    profiles_pkey: 'PRIMARY KEY (user_id)',
    profiles_user_id_fkey:
      'FOREIGN KEY (user_id) REFERENCES goplan_data.users(id)',
    profiles_university_id_fkey:
      'FOREIGN KEY (university_id) REFERENCES goplan_data.universities(id)',
  },
  universities: {
    universities_pkey: 'PRIMARY KEY (id)',
    universities_code_key: 'UNIQUE (code)',
  },
  university_domains: {
    university_domains_pkey: 'PRIMARY KEY (id)',
    university_domains_domain_key: 'UNIQUE (domain)',
    university_domains_university_id_fkey:
      'FOREIGN KEY (university_id) REFERENCES goplan_data.universities(id)',
    university_domains_domain_check: String.raw`CHECK (((length(domain) <= 253) AND (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$'::text)))`,
    university_domains_eligibility_policy_check:
      "CHECK ((eligibility_policy = ANY (ARRAY['student_only'::text, 'mixed'::text, 'manual_only'::text])))",
  },
  sessions: {
    sessions_pkey: 'PRIMARY KEY (id)',
    sessions_token_digest_key: 'UNIQUE (token_digest)',
    sessions_user_id_fkey:
      'FOREIGN KEY (user_id) REFERENCES goplan_data.users(id)',
    sessions_token_digest_check: 'CHECK ((octet_length(token_digest) = 32))',
    sessions_scope_check:
      "CHECK ((scope = ANY (ARRAY['normal'::text, 'restricted'::text])))",
    sessions_check: 'CHECK ((last_seen_at >= created_at))',
    sessions_check1:
      "CHECK ((absolute_expires_at = (created_at + '168:00:00'::interval)))",
  },
  profile_photos: {
    profile_photos_pkey: 'PRIMARY KEY (user_id)',
    profile_photos_id_key: 'UNIQUE (id)',
    profile_photos_user_id_fkey:
      'FOREIGN KEY (user_id) REFERENCES goplan_data.users(id)',
    profile_photos_content_check:
      'CHECK (((octet_length(content) >= 1) AND (octet_length(content) <= 1048576)))',
    profile_photos_source_check:
      "CHECK ((source = ANY (ARRAY['google'::text, 'custom'::text])))",
  },
};

const isIdentitySchemaCompatible = schemaCompatibilityCheck({
  columns: identityColumns,
  nullableColumns,
  constraints: expectedConstraints,
  marker: { table: 'users', comment: 'GoPlan GP-ID-002 identity v1' },
  requireTableSelect: true,
});

export class IdentityUnavailableError extends Error {
  constructor() {
    super('Persistencia de identidad no disponible.');
  }
}

export class GoogleSubjectConflictError extends Error {}

@Injectable()
export class IdentityStore {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  async transaction<T>(
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.database.transaction(async (client) => {
        if (!(await isIdentitySchemaCompatible(client))) {
          throw new IdentityUnavailableError();
        }
        return operation(client);
      });
    } catch (error) {
      // Only controlled business validation failures may cross the repository.
      if (
        error instanceof ProfileValidationError ||
        error instanceof ProfilePhotoNotFound ||
        error instanceof ProfilePhotoConflict
      ) {
        throw error;
      }
      // PostgreSQL errors can carry the failed SQL value, including private identity claims.
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505' &&
        'constraint' in error &&
        error.constraint === 'google_identities_provider_subject_key'
      ) {
        throw new GoogleSubjectConflictError();
      }
      throw new IdentityUnavailableError();
    }
  }

  async isCompatible(): Promise<boolean> {
    try {
      return await this.transaction(async () => true);
    } catch {
      return false;
    }
  }

  async lockAccount(
    client: PoolClient,
    userId: string,
  ): Promise<string | undefined> {
    const { rows } = await client.query<{ administrative_status: string }>(
      'SELECT administrative_status FROM goplan_data.users WHERE id = $1 FOR NO KEY UPDATE',
      [userId],
    );
    return rows[0]?.administrative_status;
  }
}
