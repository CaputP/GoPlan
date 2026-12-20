-- Up Migration
INSERT INTO goplan_data.university_domains (id, university_id, domain, enabled, eligibility_policy)
VALUES
    ('00500000-0000-4000-8000-000000000001', '00400000-0000-4000-8000-000000000001', 'students.universidad-a.example', true, 'student_only'),
    ('00500000-0000-4000-8000-000000000002', '00400000-0000-4000-8000-000000000002', 'mixed.universidad-b.example', true, 'mixed'),
    ('00500000-0000-4000-8000-000000000003', '00400000-0000-4000-8000-000000000003', 'manual.universidad-c.example', true, 'manual_only'),
    ('00500000-0000-4000-8000-000000000004', '00400000-0000-4000-8000-000000000001', 'disabled.universidad-a.example', false, 'student_only');

CREATE TABLE goplan_data.verifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES goplan_data.users (id),
    type text NOT NULL CHECK (type IN ('university', 'age')),
    method text NOT NULL CHECK (method IN ('institutional_email', 'manual', 'google_workspace')),
    university_id uuid REFERENCES goplan_data.universities (id),
    institutional_email text CHECK (length(institutional_email) <= 254),
    institutional_email_key text CHECK (length(institutional_email_key) <= 254),
    status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'superseded', 'revoked')),
    requested_at timestamptz NOT NULL,
    decided_at timestamptz,
    expires_at timestamptz,
    reviewer_id uuid REFERENCES goplan_data.users (id),
    reason_code text,
    ended_at timestamptz,
    CONSTRAINT verifications_type_university_check CHECK ((type = 'university' AND university_id IS NOT NULL) OR (type = 'age' AND university_id IS NULL AND method = 'manual' AND expires_at IS NULL AND institutional_email IS NULL)),
    CONSTRAINT verifications_email_pair_check CHECK ((institutional_email IS NULL) = (institutional_email_key IS NULL)),
    CONSTRAINT verifications_reviewer_check CHECK (reviewer_id <> user_id),
    CONSTRAINT verifications_decision_check CHECK ((status = 'pending' AND decided_at IS NULL AND ended_at IS NULL AND expires_at IS NULL) OR (status = 'approved' AND decided_at IS NOT NULL AND ended_at IS NULL) OR (status = 'rejected' AND decided_at IS NOT NULL AND reason_code IS NOT NULL) OR (status = 'cancelled' AND ended_at IS NOT NULL) OR (status IN ('superseded', 'revoked') AND decided_at IS NOT NULL AND ended_at IS NOT NULL)),
    CONSTRAINT verifications_approval_expiry_check CHECK (type <> 'university' OR status NOT IN ('approved', 'superseded', 'revoked') OR expires_at IS NOT NULL),
    CONSTRAINT verifications_dates_check CHECK ((decided_at IS NULL OR decided_at >= requested_at) AND (expires_at IS NULL OR expires_at > decided_at) AND (ended_at IS NULL OR ended_at >= requested_at))
);
CREATE UNIQUE INDEX verifications_one_pending_idx ON goplan_data.verifications (user_id, type) WHERE status = 'pending';
CREATE UNIQUE INDEX verifications_one_approval_idx ON goplan_data.verifications (user_id, type) WHERE status = 'approved';
CREATE UNIQUE INDEX verifications_approved_email_idx ON goplan_data.verifications (institutional_email_key) WHERE type = 'university' AND status = 'approved' AND institutional_email_key IS NOT NULL;
CREATE INDEX verifications_history_idx ON goplan_data.verifications (user_id, type, requested_at, id);
CREATE INDEX verifications_email_history_idx ON goplan_data.verifications (institutional_email_key) WHERE institutional_email_key IS NOT NULL;

CREATE TABLE goplan_data.verification_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    verification_id uuid NOT NULL REFERENCES goplan_data.verifications (id),
    actor_id uuid REFERENCES goplan_data.users (id),
    actor_kind text NOT NULL CHECK (actor_kind IN ('user', 'reviewer', 'system')),
    action text NOT NULL CHECK (action IN ('requested', 'challenge_issued', 'delivery_failed', 'delivery_uncertain', 'code_invalid', 'email_control_proved', 'review_required', 'approved', 'rejected', 'cancelled', 'superseded', 'revoked')),
    previous_status text CHECK (previous_status IN ('pending', 'approved', 'rejected', 'cancelled', 'superseded', 'revoked')),
    new_status text NOT NULL CHECK (new_status IN ('pending', 'approved', 'rejected', 'cancelled', 'superseded', 'revoked')),
    occurred_at timestamptz NOT NULL,
    reason_code text
);
CREATE INDEX verification_events_history_idx ON goplan_data.verification_events (verification_id, occurred_at, id);

CREATE TABLE goplan_data.email_challenges (
    id uuid PRIMARY KEY,
    verification_id uuid NOT NULL REFERENCES goplan_data.verifications (id),
    email text NOT NULL CHECK (length(email) <= 254),
    code_digest bytea NOT NULL CHECK (octet_length(code_digest) = 32),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
    consumed_at timestamptz,
    invalidated_at timestamptz,
    delivery_status text NOT NULL DEFAULT 'dispatching' CHECK (delivery_status IN ('dispatching', 'accepted', 'uncertain', 'failed')),
    CONSTRAINT email_challenges_expiry_check CHECK (expires_at = created_at + INTERVAL '10 minutes'),
    CONSTRAINT email_challenges_transition_check CHECK ((consumed_at IS NULL OR consumed_at >= created_at AND consumed_at < expires_at) AND (invalidated_at IS NULL OR invalidated_at >= created_at) AND (consumed_at IS NULL OR invalidated_at IS NULL))
);
CREATE UNIQUE INDEX email_challenges_one_active_idx ON goplan_data.email_challenges (verification_id) WHERE consumed_at IS NULL AND invalidated_at IS NULL;
CREATE INDEX email_challenges_history_idx ON goplan_data.email_challenges (verification_id, created_at);

CREATE TABLE goplan_data.university_verification_rate_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    operation text NOT NULL CHECK (operation IN ('issue', 'confirm', 'manual')),
    account_digest bytea NOT NULL CHECK (octet_length(account_digest) = 32),
    email_digest bytea CHECK (octet_length(email_digest) = 32),
    origin_digest bytea NOT NULL CHECK (octet_length(origin_digest) = 32),
    occurred_at timestamptz NOT NULL
);
CREATE INDEX university_rate_account_idx ON goplan_data.university_verification_rate_events (operation, account_digest, occurred_at);
CREATE INDEX university_rate_email_idx ON goplan_data.university_verification_rate_events (operation, email_digest, occurred_at);
CREATE INDEX university_rate_origin_idx ON goplan_data.university_verification_rate_events (operation, origin_digest, occurred_at);
CREATE INDEX university_rate_cleanup_idx ON goplan_data.university_verification_rate_events (occurred_at);

CREATE TABLE goplan_data.renewal_notices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    verification_id uuid NOT NULL REFERENCES goplan_data.verifications (id),
    offset_days smallint NOT NULL CHECK (offset_days IN (30, 7)),
    status text NOT NULL CHECK (status IN ('scheduled', 'processing', 'sent', 'cancelled', 'failed')),
    scheduled_at timestamptz NOT NULL,
    sent_at timestamptz,
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    lease_until timestamptz,
    UNIQUE (verification_id, offset_days)
);
CREATE INDEX renewal_notices_schedule_idx ON goplan_data.renewal_notices (status, scheduled_at);

GRANT SELECT ON goplan_data.verifications, goplan_data.verification_events, goplan_data.email_challenges, goplan_data.university_verification_rate_events, goplan_data.renewal_notices TO goplan_app;
GRANT INSERT (id, user_id, type, method, university_id, institutional_email, institutional_email_key, status, requested_at),
    UPDATE (method, status, decided_at, expires_at, reason_code, ended_at) ON goplan_data.verifications TO goplan_app;
GRANT INSERT (verification_id, actor_id, actor_kind, action, previous_status, new_status, occurred_at, reason_code) ON goplan_data.verification_events TO goplan_app;
GRANT INSERT (id, verification_id, email, code_digest, created_at, expires_at),
    UPDATE (attempts, consumed_at, invalidated_at, delivery_status) ON goplan_data.email_challenges TO goplan_app;
GRANT INSERT (operation, account_digest, email_digest, origin_digest, occurred_at), DELETE ON goplan_data.university_verification_rate_events TO goplan_app;
GRANT INSERT (verification_id, offset_days, status, scheduled_at), UPDATE (status, lease_until) ON goplan_data.renewal_notices TO goplan_app;
COMMENT ON TABLE goplan_data.verifications IS 'GoPlan GP-ID-005 university verification v1';
