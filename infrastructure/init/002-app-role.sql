\set ON_ERROR_STOP on

-- psql importa el secreto sin interpolarlo en un comando del shell.
\getenv app_password GOPLAN_DB_PASSWORD

-- %L produce un literal SQL correctamente escapado. No cambia la contraseña
-- de un rol existente. La comprobación de valor evita crear un acceso vacío.
SELECT CASE WHEN length(:'app_password') > 0 THEN true ELSE false END AS password_present
\gset
\if :password_present
SELECT format(
  'CREATE ROLE goplan_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
  :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'goplan_app')
\gexec
\else
-- Fallar explícitamente, incluso al reaplicar manualmente sobre otro volumen.
DO $$ BEGIN RAISE EXCEPTION 'GOPLAN_DB_PASSWORD no puede estar vacía'; END $$;
\endif

-- No corregir silenciosamente un rol preexistente con permisos elevados.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'goplan_app'
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication
        OR rolbypassrls OR NOT rolcanlogin)
  ) THEN
    RAISE EXCEPTION 'El rol goplan_app existente no tiene el perfil mínimo esperado; revisar sus permisos por separado';
  END IF;
END
$$;

SELECT format('GRANT CONNECT ON DATABASE %I TO goplan_app', current_database())
\gexec
GRANT USAGE ON SCHEMA public TO goplan_app;
