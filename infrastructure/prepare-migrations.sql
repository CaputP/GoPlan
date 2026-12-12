-- Ejecutar como operador con psql -X --single-transaction -f ... después del bootstrap.
\set ON_ERROR_STOP on
\set ECHO none

SET LOCAL search_path TO pg_catalog;

DO $$
BEGIN
  -- Comparte el bloqueo de node-pg-migrate para no preparar permisos durante una migración.
  IF NOT pg_try_advisory_xact_lock(7241865325823964) THEN
    RAISE EXCEPTION 'Ya hay una ejecución de migraciones en curso';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis' AND n.nspname = 'public'
  ) OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'goplan_app') THEN
    RAISE EXCEPTION 'Se requiere el bootstrap de GoPlan con PostGIS y goplan_app';
  END IF;
END
$$;

SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'goplan_migrator') AS create_migrator
\gset
\if :create_migrator
\set migrator_password ''
\getenv migrator_password GOPLAN_MIGRATOR_PASSWORD
SELECT length(:'migrator_password') > 0 AS password_present
\gset
\if :password_present
SELECT format(
  'CREATE ROLE goplan_migrator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
  :'migrator_password'
)
\gexec
\else
DO $$ BEGIN RAISE EXCEPTION 'Define GOPLAN_MIGRATOR_PASSWORD para crear goplan_migrator'; END $$;
\endif
\unset migrator_password
\endif

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_roles r
    WHERE r.rolname IN ('goplan_app', 'goplan_migrator')
      AND (NOT r.rolcanlogin OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
        OR r.rolreplication OR r.rolbypassrls
        OR (r.rolname = 'goplan_migrator' AND r.rolinherit)
        OR EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid)
        OR has_database_privilege(r.oid, current_database(), 'CREATE')
        OR has_schema_privilege(r.oid, 'public', 'CREATE'))
  ) THEN
    RAISE EXCEPTION 'Los roles de GoPlan tienen un perfil incompatible; revisar privilegios y membresías';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS goplan_data AUTHORIZATION goplan_migrator;
CREATE SCHEMA IF NOT EXISTS goplan_migrations AUTHORIZATION goplan_migrator;

DO $$
DECLARE
  app oid := 'goplan_app'::regrole;
  migrator oid := 'goplan_migrator'::regrole;
  data_schema oid := 'goplan_data'::regnamespace;
  history_schema oid := 'goplan_migrations'::regnamespace;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_namespace
    WHERE oid IN (data_schema, history_schema) AND nspowner <> migrator
  ) OR has_schema_privilege(app, data_schema, 'CREATE')
    OR has_schema_privilege(app, history_schema, 'USAGE, CREATE') THEN
    RAISE EXCEPTION 'Los esquemas de GoPlan tienen propiedad o permisos incompatibles';
  END IF;

  -- Evita privilegios implícitos en tablas/secuencias futuras y sobre el historial existente.
  IF EXISTS (
    SELECT 1 FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) p
    WHERE d.defaclrole = migrator AND d.defaclnamespace IN (0, data_schema, history_schema)
      AND d.defaclobjtype IN ('r', 'S') AND p.grantee IN (0, app)
  ) OR EXISTS (
    SELECT 1 FROM pg_class c
    WHERE (c.relnamespace = data_schema AND c.relowner = app)
      OR (c.relnamespace = history_schema AND (c.relowner <> migrator OR EXISTS (
        SELECT 1 FROM aclexplode(c.relacl) p WHERE p.grantee IN (0, app)
      )))
  ) THEN
    RAISE EXCEPTION 'Los objetos de GoPlan o sus privilegios predeterminados requieren revisión';
  END IF;
END
$$;

SELECT format('GRANT CONNECT ON DATABASE %I TO goplan_migrator', current_database())
\gexec
GRANT USAGE ON SCHEMA public TO goplan_migrator;
GRANT USAGE ON SCHEMA goplan_data TO goplan_app;
