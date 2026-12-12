import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';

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
};
const expectedColumns = JSON.stringify(identityColumns);

const checkSchema = `
  WITH expected AS (
    SELECT t.key AS table_name, a.key AS column_name, a.value AS column_type
    FROM pg_catalog.jsonb_each($1::jsonb) AS t
    CROSS JOIN LATERAL pg_catalog.jsonb_each_text(t.value) AS a
  ), identity_schema AS (
    SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = 'goplan_data'
  ), required_keys (table_name, constraint_name, constraint_type) AS (
    VALUES ('users', 'users_pkey', 'p'), ('google_identities', 'google_identities_pkey', 'p'),
           ('google_identities', 'google_identities_provider_subject_key', 'u'),
           ('google_identities', 'google_identities_user_id_fkey', 'f'),
           ('profiles', 'profiles_pkey', 'p'), ('profiles', 'profiles_user_id_fkey', 'f'),
           ('profiles', 'profiles_university_id_fkey', 'f'),
           ('universities', 'universities_pkey', 'p'), ('universities', 'universities_code_key', 'u'),
           ('university_domains', 'university_domains_pkey', 'p'),
           ('university_domains', 'university_domains_domain_key', 'u'),
           ('university_domains', 'university_domains_university_id_fkey', 'f'),
           ('sessions', 'sessions_pkey', 'p'), ('sessions', 'sessions_token_digest_key', 'u'),
           ('sessions', 'sessions_user_id_fkey', 'f')
  )
  SELECT current_user = 'goplan_app'
    AND EXISTS (
      SELECT FROM pg_catalog.pg_class AS c JOIN identity_schema AS s ON c.relnamespace = s.oid
      WHERE c.relname = 'users' AND pg_catalog.has_schema_privilege(s.oid, 'USAGE')
        AND pg_catalog.obj_description(c.oid, 'pg_class') = 'GoPlan GP-ID-002 identity v1'
    )
    AND NOT EXISTS (
      SELECT FROM expected AS e
      LEFT JOIN identity_schema AS s ON true
      LEFT JOIN pg_catalog.pg_class AS c
        ON c.relnamespace = s.oid AND c.relname = e.table_name AND c.relkind = 'r'
      LEFT JOIN pg_catalog.pg_attribute AS a
        ON a.attrelid = c.oid AND a.attname = e.column_name AND a.attnum > 0 AND NOT a.attisdropped
      WHERE pg_catalog.format_type(a.atttypid, a.atttypmod) IS DISTINCT FROM e.column_type
        OR pg_catalog.has_table_privilege(c.oid, 'SELECT') IS DISTINCT FROM true
    )
    AND NOT EXISTS (
      SELECT FROM required_keys AS k
      LEFT JOIN identity_schema AS s ON true
      LEFT JOIN pg_catalog.pg_class AS c ON c.relnamespace = s.oid AND c.relname = k.table_name
      LEFT JOIN pg_catalog.pg_constraint AS rule
        ON rule.conrelid = c.oid AND rule.conname = k.constraint_name
        AND rule.contype::text = k.constraint_type AND rule.convalidated
      WHERE rule.oid IS NULL
    ) AS compatible
`;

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
        const { rows } = await client.query<{ compatible: boolean }>(
          checkSchema,
          [expectedColumns],
        );
        if (!rows[0]?.compatible) throw new IdentityUnavailableError();
        return operation(client);
      });
    } catch (error) {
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
