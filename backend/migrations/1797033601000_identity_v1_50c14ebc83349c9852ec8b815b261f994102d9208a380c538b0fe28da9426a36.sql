-- Up Migration
CREATE TABLE goplan_data.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    administrative_status text NOT NULL CHECK (
        administrative_status IN ('enabled', 'suspended', 'deletion_requested', 'deleted')
    ),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE goplan_data.google_identities (
    user_id uuid PRIMARY KEY REFERENCES goplan_data.users (id),
    provider text NOT NULL CHECK (provider = 'google'),
    subject text NOT NULL CHECK (btrim(subject) <> ''),
    login_email text NOT NULL CHECK (btrim(login_email) <> ''),
    email_verified boolean NOT NULL,
    hosted_domain text,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT google_identities_provider_subject_key UNIQUE (provider, subject)
);

CREATE TABLE goplan_data.universities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(200) NOT NULL,
    code varchar(40) NOT NULL UNIQUE,
    enabled boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE goplan_data.university_domains (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    university_id uuid NOT NULL REFERENCES goplan_data.universities (id),
    domain text NOT NULL UNIQUE CHECK (
        length(domain) <= 253 AND
        domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$'
    ),
    enabled boolean NOT NULL DEFAULT false,
    eligibility_policy text NOT NULL CHECK (
        eligibility_policy IN ('student_only', 'mixed', 'manual_only')
    ),
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX university_domains_university_id_idx
    ON goplan_data.university_domains (university_id);

CREATE TABLE goplan_data.profiles (
    user_id uuid PRIMARY KEY REFERENCES goplan_data.users (id),
    given_names varchar(120),
    family_names varchar(120),
    photo_ref text,
    university_id uuid REFERENCES goplan_data.universities (id),
    career varchar(160),
    birth_date date,
    semester smallint,
    bio varchar(500),
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX profiles_university_id_idx ON goplan_data.profiles (university_id);

CREATE TABLE goplan_data.sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES goplan_data.users (id),
    token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest) = 32),
    scope text NOT NULL CHECK (scope IN ('normal', 'restricted')),
    created_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL,
    absolute_expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    revoke_reason text,
    CHECK (last_seen_at >= created_at),
    CHECK (absolute_expires_at = created_at + INTERVAL '168 hours')
);

CREATE INDEX sessions_user_id_revoked_at_idx ON goplan_data.sessions (user_id, revoked_at);
CREATE INDEX sessions_absolute_expires_at_idx ON goplan_data.sessions (absolute_expires_at);

GRANT SELECT ON
    goplan_data.users,
    goplan_data.google_identities,
    goplan_data.profiles,
    goplan_data.universities,
    goplan_data.university_domains,
    goplan_data.sessions
    TO goplan_app;

-- Bloquear la fila de cuenta exige UPDATE de al menos una columna.
GRANT INSERT (id, administrative_status, created_at, updated_at), UPDATE (updated_at)
    ON goplan_data.users TO goplan_app;

GRANT INSERT (user_id, provider, subject, login_email, email_verified, hosted_domain, created_at, updated_at),
    UPDATE (login_email, email_verified, hosted_domain, updated_at)
    ON goplan_data.google_identities TO goplan_app;

GRANT INSERT (user_id, given_names, family_names, photo_ref, university_id, career, birth_date, semester, bio, updated_at),
    UPDATE (given_names, family_names, photo_ref, university_id, career, birth_date, semester, bio, updated_at)
    ON goplan_data.profiles TO goplan_app;

GRANT INSERT (id, user_id, token_digest, scope, created_at, last_seen_at, absolute_expires_at),
    UPDATE (last_seen_at, revoked_at)
    ON goplan_data.sessions TO goplan_app;

COMMENT ON TABLE goplan_data.users IS 'GoPlan GP-ID-002 identity v1';
