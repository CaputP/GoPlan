-- Up Migration
CREATE TABLE goplan_data.google_auth_challenges (
    nonce_digest bytea PRIMARY KEY CHECK (octet_length(nonce_digest) = 32),
    verifier_digest bytea NOT NULL CHECK (octet_length(verifier_digest) = 32),
    expires_at timestamptz NOT NULL
);

CREATE INDEX google_auth_challenges_expiry_idx ON goplan_data.google_auth_challenges (expires_at);

CREATE TABLE goplan_data.google_auth_rate_windows (
    operation text NOT NULL CHECK (operation IN ('issue', 'exchange')),
    source_digest bytea NOT NULL CHECK (octet_length(source_digest) IN (0, 32)),
    window_start timestamptz NOT NULL,
    attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 60),
    PRIMARY KEY (operation, source_digest, window_start)
);

CREATE INDEX google_auth_rate_windows_start_idx ON goplan_data.google_auth_rate_windows (window_start);

GRANT SELECT (nonce_digest, verifier_digest, expires_at),
      INSERT (nonce_digest, verifier_digest, expires_at), DELETE
    ON goplan_data.google_auth_challenges TO goplan_app;

GRANT SELECT (operation, source_digest, window_start, attempts),
      INSERT (operation, source_digest, window_start, attempts), UPDATE (attempts), DELETE
    ON goplan_data.google_auth_rate_windows TO goplan_app;
