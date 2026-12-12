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
const nullableColumns = JSON.stringify({
  google_identities: ['hosted_domain'],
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
});

// PostgreSQL 18 normalizes these definitions from the immutable v1 migration.
const expectedConstraints = JSON.stringify({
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
});

const identityTables = Object.keys(identityColumns)
  .map((table) => `goplan_data.${table}`)
  .join(', ');
const prepareSchemaCheck = `
  SET LOCAL search_path TO pg_catalog, pg_temp;
  SET LOCAL intervalstyle TO postgres;
  SET LOCAL standard_conforming_strings TO on;
  SET LOCAL quote_all_identifiers TO off;
  LOCK TABLE ${identityTables} IN ACCESS SHARE MODE
`;
const checkSchema = `
  WITH expected AS (
    SELECT t.key AS table_name, a.key AS column_name, a.value AS column_type,
           NOT COALESCE(($2::jsonb -> t.key) ? a.key, false) AS not_null
    FROM pg_catalog.jsonb_each($1::jsonb) AS t
    CROSS JOIN LATERAL pg_catalog.jsonb_each_text(t.value) AS a
  ), identity_schema AS (
    SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = 'goplan_data'
  ), required_constraints AS (
    SELECT t.key AS table_name, r.key AS constraint_name, r.value AS definition
    FROM pg_catalog.jsonb_each($3::jsonb) AS t
    CROSS JOIN LATERAL pg_catalog.jsonb_each_text(t.value) AS r
  )
  SELECT current_user = 'goplan_app'
    AND pg_catalog.current_setting('session_replication_role') <> 'replica'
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
        OR a.attnotnull IS DISTINCT FROM e.not_null
        OR (e.not_null AND NOT EXISTS (
          SELECT FROM pg_catalog.pg_constraint AS nn
          WHERE nn.conrelid = c.oid AND nn.contype = 'n' AND nn.conkey = ARRAY[a.attnum]
            AND nn.conenforced AND nn.convalidated
        ))
    )
    AND NOT EXISTS (
      SELECT FROM required_constraints AS k
      LEFT JOIN identity_schema AS s ON true
      LEFT JOIN pg_catalog.pg_class AS c ON c.relnamespace = s.oid AND c.relname = k.table_name
      LEFT JOIN pg_catalog.pg_constraint AS rule
        ON rule.conrelid = c.oid AND rule.conname = k.constraint_name
      LEFT JOIN pg_catalog.pg_index AS idx ON idx.indexrelid = rule.conindid
      WHERE rule.convalidated IS DISTINCT FROM true
        OR rule.conenforced IS DISTINCT FROM true
        OR pg_catalog.pg_get_constraintdef(rule.oid, false) IS DISTINCT FROM k.definition
        OR (rule.contype IN ('p', 'u')
          AND (idx.indisunique AND idx.indisvalid AND idx.indisready AND idx.indislive
               AND idx.indimmediate) IS DISTINCT FROM true)
        OR (rule.contype = 'f' AND (
          SELECT count(*) = 4 AND bool_and(t.tgenabled IN ('O', 'A'))
          FROM pg_catalog.pg_trigger AS t
          WHERE t.tgconstraint = rule.oid AND t.tgisinternal
        ) IS DISTINCT FROM true)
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
        // Hold the table definitions against ACCESS EXCLUSIVE DDL until commit or rollback.
        await client.query(prepareSchemaCheck);
        const { rows } = await client.query<{ compatible: boolean }>(
          checkSchema,
          [expectedColumns, nullableColumns, expectedConstraints],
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
