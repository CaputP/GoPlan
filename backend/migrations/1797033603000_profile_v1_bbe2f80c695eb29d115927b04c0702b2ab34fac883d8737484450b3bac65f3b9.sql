-- Up Migration
ALTER TABLE goplan_data.google_identities
    ADD COLUMN google_photo_url text,
    ADD CONSTRAINT google_identities_google_photo_url_length
        CHECK (google_photo_url IS NULL OR length(google_photo_url) <= 1024);

ALTER TABLE goplan_data.universities
    ADD COLUMN synthetic boolean NOT NULL DEFAULT false;

INSERT INTO goplan_data.universities (id, name, code, enabled, synthetic)
VALUES
    ('00400000-0000-4000-8000-000000000001', 'Universidad Sintética A', 'QA-GP-ID-004-A', true, true),
    ('00400000-0000-4000-8000-000000000002', 'Universidad Sintética B', 'QA-GP-ID-004-B', true, true),
    ('00400000-0000-4000-8000-000000000003', 'Universidad Sintética C', 'QA-GP-ID-004-C', true, true),
    ('00400000-0000-4000-8000-000000000004', 'Universidad Sintética Deshabilitada', 'QA-GP-ID-004-D', false, true);

CREATE INDEX universities_enabled_name_id_idx
    ON goplan_data.universities (name COLLATE "C", id) WHERE enabled;

CREATE TABLE goplan_data.profile_photos (
    user_id uuid PRIMARY KEY REFERENCES goplan_data.users (id),
    id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    content bytea NOT NULL CHECK (octet_length(content) >= 1 AND octet_length(content) <= 1048576),
    source text NOT NULL CHECK (source IN ('google', 'custom')),
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

GRANT INSERT (google_photo_url), UPDATE (google_photo_url)
    ON goplan_data.google_identities TO goplan_app;
GRANT SELECT ON goplan_data.profile_photos TO goplan_app;
GRANT INSERT (user_id, id, content, source, updated_at),
    UPDATE (id, content, source, updated_at)
    ON goplan_data.profile_photos TO goplan_app;
COMMENT ON TABLE goplan_data.profile_photos IS 'GoPlan GP-ID-004 private profile photos v1';
