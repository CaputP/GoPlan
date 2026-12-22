import type { PoolClient } from 'pg';
import { schemaCompatibilityCheck } from '../database/schema-compatibility';

const instant = 'timestamp with time zone';
const isCompatible = schemaCompatibilityCheck({
  columns: {
    verifications: {
      id: 'uuid',
      user_id: 'uuid',
      type: 'text',
      method: 'text',
      university_id: 'uuid',
      institutional_email: 'text',
      institutional_email_key: 'text',
      status: 'text',
      requested_at: instant,
      decided_at: instant,
      expires_at: instant,
      reviewer_id: 'uuid',
      reason_code: 'text',
      ended_at: instant,
    },
    verification_events: {
      id: 'uuid',
      verification_id: 'uuid',
      actor_id: 'uuid',
      actor_kind: 'text',
      action: 'text',
      previous_status: 'text',
      new_status: 'text',
      occurred_at: instant,
      reason_code: 'text',
    },
    email_challenges: {
      id: 'uuid',
      verification_id: 'uuid',
      email: 'text',
      code_digest: 'bytea',
      created_at: instant,
      expires_at: instant,
      attempts: 'smallint',
      consumed_at: instant,
      invalidated_at: instant,
      delivery_status: 'text',
    },
    university_verification_rate_events: {
      id: 'uuid',
      operation: 'text',
      account_digest: 'bytea',
      email_digest: 'bytea',
      origin_digest: 'bytea',
      occurred_at: instant,
    },
    renewal_notices: {
      id: 'uuid',
      verification_id: 'uuid',
      offset_days: 'smallint',
      status: 'text',
      scheduled_at: instant,
      sent_at: instant,
      attempts: 'integer',
      lease_until: instant,
    },
  },
  nullableColumns: {
    verifications: [
      'university_id',
      'institutional_email',
      'institutional_email_key',
      'decided_at',
      'expires_at',
      'reviewer_id',
      'reason_code',
      'ended_at',
    ],
    verification_events: ['actor_id', 'previous_status', 'reason_code'],
    email_challenges: ['consumed_at', 'invalidated_at'],
    university_verification_rate_events: ['email_digest'],
    renewal_notices: ['sent_at', 'lease_until'],
  },
  constraints: {
    verifications: {
      verifications_pkey: 'PRIMARY KEY (id)',
      verifications_user_id_fkey:
        'FOREIGN KEY (user_id) REFERENCES goplan_data.users(id)',
      verifications_university_id_fkey:
        'FOREIGN KEY (university_id) REFERENCES goplan_data.universities(id)',
      verifications_reviewer_id_fkey:
        'FOREIGN KEY (reviewer_id) REFERENCES goplan_data.users(id)',
      verifications_type_check:
        "CHECK ((type = ANY (ARRAY['university'::text, 'age'::text])))",
      verifications_method_check:
        "CHECK ((method = ANY (ARRAY['institutional_email'::text, 'manual'::text, 'google_workspace'::text])))",
      verifications_status_check:
        "CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text, 'superseded'::text, 'revoked'::text])))",
      verifications_institutional_email_check:
        'CHECK ((length(institutional_email) <= 254))',
      verifications_institutional_email_key_check:
        'CHECK ((length(institutional_email_key) <= 254))',
      verifications_email_pair_check:
        'CHECK (((institutional_email IS NULL) = (institutional_email_key IS NULL)))',
      verifications_reviewer_check: 'CHECK ((reviewer_id <> user_id))',
      verifications_type_university_check:
        "CHECK ((((type = 'university'::text) AND (university_id IS NOT NULL)) OR ((type = 'age'::text) AND (university_id IS NULL) AND (method = 'manual'::text) AND (expires_at IS NULL) AND (institutional_email IS NULL))))",
      verifications_approval_expiry_check:
        "CHECK (((type <> 'university'::text) OR (status <> ALL (ARRAY['approved'::text, 'superseded'::text, 'revoked'::text])) OR (expires_at IS NOT NULL)))",
      verifications_dates_check:
        'CHECK ((((decided_at IS NULL) OR (decided_at >= requested_at)) AND ((expires_at IS NULL) OR (expires_at > decided_at)) AND ((ended_at IS NULL) OR (ended_at >= requested_at))))',
      verifications_decision_check:
        "CHECK ((((status = 'pending'::text) AND (decided_at IS NULL) AND (ended_at IS NULL) AND (expires_at IS NULL)) OR ((status = 'approved'::text) AND (decided_at IS NOT NULL) AND (ended_at IS NULL)) OR ((status = 'rejected'::text) AND (decided_at IS NOT NULL) AND (reason_code IS NOT NULL)) OR ((status = 'cancelled'::text) AND (ended_at IS NOT NULL)) OR ((status = ANY (ARRAY['superseded'::text, 'revoked'::text])) AND (decided_at IS NOT NULL) AND (ended_at IS NOT NULL))))",
    },
    verification_events: {
      verification_events_pkey: 'PRIMARY KEY (id)',
      verification_events_verification_id_fkey:
        'FOREIGN KEY (verification_id) REFERENCES goplan_data.verifications(id)',
      verification_events_actor_id_fkey:
        'FOREIGN KEY (actor_id) REFERENCES goplan_data.users(id)',
      verification_events_actor_kind_check:
        "CHECK ((actor_kind = ANY (ARRAY['user'::text, 'reviewer'::text, 'system'::text])))",
      verification_events_action_check:
        "CHECK ((action = ANY (ARRAY['requested'::text, 'challenge_issued'::text, 'delivery_failed'::text, 'delivery_uncertain'::text, 'code_invalid'::text, 'email_control_proved'::text, 'review_required'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text, 'superseded'::text, 'revoked'::text])))",
      verification_events_new_status_check:
        "CHECK ((new_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text, 'superseded'::text, 'revoked'::text])))",
      verification_events_previous_status_check:
        "CHECK ((previous_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text, 'superseded'::text, 'revoked'::text])))",
    },
    email_challenges: {
      email_challenges_pkey: 'PRIMARY KEY (id)',
      email_challenges_verification_id_fkey:
        'FOREIGN KEY (verification_id) REFERENCES goplan_data.verifications(id)',
      email_challenges_email_check: 'CHECK ((length(email) <= 254))',
      email_challenges_code_digest_check:
        'CHECK ((octet_length(code_digest) = 32))',
      email_challenges_attempts_check:
        'CHECK (((attempts >= 0) AND (attempts <= 5)))',
      email_challenges_delivery_status_check:
        "CHECK ((delivery_status = ANY (ARRAY['dispatching'::text, 'accepted'::text, 'uncertain'::text, 'failed'::text])))",
      email_challenges_expiry_check:
        "CHECK ((expires_at = (created_at + '00:10:00'::interval)))",
      email_challenges_transition_check:
        'CHECK ((((consumed_at IS NULL) OR ((consumed_at >= created_at) AND (consumed_at < expires_at))) AND ((invalidated_at IS NULL) OR (invalidated_at >= created_at)) AND ((consumed_at IS NULL) OR (invalidated_at IS NULL))))',
    },
    university_verification_rate_events: {
      university_verification_rate_events_pkey: 'PRIMARY KEY (id)',
      university_verification_rate_events_operation_check:
        "CHECK ((operation = ANY (ARRAY['issue'::text, 'confirm'::text, 'manual'::text])))",
      university_verification_rate_events_account_digest_check:
        'CHECK ((octet_length(account_digest) = 32))',
      university_verification_rate_events_email_digest_check:
        'CHECK ((octet_length(email_digest) = 32))',
      university_verification_rate_events_origin_digest_check:
        'CHECK ((octet_length(origin_digest) = 32))',
    },
    renewal_notices: {
      renewal_notices_pkey: 'PRIMARY KEY (id)',
      renewal_notices_verification_id_fkey:
        'FOREIGN KEY (verification_id) REFERENCES goplan_data.verifications(id)',
      renewal_notices_verification_id_offset_days_key:
        'UNIQUE (verification_id, offset_days)',
      renewal_notices_offset_days_check:
        'CHECK ((offset_days = ANY (ARRAY[30, 7])))',
      renewal_notices_attempts_check: 'CHECK ((attempts >= 0))',
      renewal_notices_status_check:
        "CHECK ((status = ANY (ARRAY['scheduled'::text, 'processing'::text, 'sent'::text, 'cancelled'::text, 'failed'::text])))",
    },
  },
  marker: {
    table: 'verifications',
    comment: 'GoPlan GP-ID-005 university verification v1',
  },
  requireTableSelect: true,
});

const requiredIndexes = {
  verifications_one_pending_idx: [
    'verifications',
    'user_id,type',
    "(status = 'pending'::text)",
  ],
  verifications_one_approval_idx: [
    'verifications',
    'user_id,type',
    "(status = 'approved'::text)",
  ],
  verifications_approved_email_idx: [
    'verifications',
    'institutional_email_key',
    "((type = 'university'::text) AND (status = 'approved'::text) AND (institutional_email_key IS NOT NULL))",
  ],
  email_challenges_one_active_idx: [
    'email_challenges',
    'verification_id',
    '((consumed_at IS NULL) AND (invalidated_at IS NULL))',
  ],
};

export async function assertVerificationSchema(
  client: PoolClient,
): Promise<void> {
  if (!(await isCompatible(client)))
    throw new Error('Verification schema unavailable.');
  const { rows } = await client.query<{
    name: string;
    table_name: string;
    keys: string;
    predicate: string;
    valid: boolean;
  }>(
    `SELECT i.relname AS name, t.relname AS table_name,
       (SELECT string_agg(a.attname, ',' ORDER BY k.n) FROM unnest(idx.indkey::smallint[]) WITH ORDINALITY AS k(attnum,n)
        JOIN pg_catalog.pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.attnum) AS keys,
       pg_catalog.pg_get_expr(idx.indpred,idx.indrelid) AS predicate,
       idx.indisunique AND idx.indisvalid AND idx.indisready AND idx.indislive AND idx.indimmediate
         AND idx.indexprs IS NULL AND idx.indnkeyatts=idx.indnatts AS valid
     FROM pg_catalog.pg_index idx JOIN pg_catalog.pg_class i ON i.oid=idx.indexrelid
     JOIN pg_catalog.pg_class t ON t.oid=idx.indrelid JOIN pg_catalog.pg_namespace ns ON ns.oid=t.relnamespace
     WHERE ns.nspname='goplan_data' AND i.relname=ANY($1::text[])`,
    [Object.keys(requiredIndexes)],
  );
  if (
    Object.entries(requiredIndexes).some(
      ([name, definition]) =>
        !rows.some(
          (row) =>
            row.name === name &&
            row.valid &&
            row.table_name === definition[0] &&
            row.keys === definition[1] &&
            row.predicate === definition[2],
        ),
    )
  )
    throw new Error('Verification constraints unavailable.');
}
