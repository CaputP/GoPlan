import type { PoolClient } from 'pg';

interface SchemaDefinition {
  columns: Record<string, Record<string, string>>;
  constraints: Record<string, Record<string, string>>;
  nullableColumns?: Record<string, string[]>;
  marker?: { table: string; comment: string };
  requireTableSelect?: boolean;
}

const checkSchema = `
  WITH expected AS (
    SELECT t.key AS table_name, a.key AS column_name, a.value AS column_type,
           NOT COALESCE(($2::jsonb -> t.key) ? a.key, false) AS not_null
    FROM pg_catalog.jsonb_each($1::jsonb) AS t
    CROSS JOIN LATERAL pg_catalog.jsonb_each_text(t.value) AS a
  ), application_schema AS (
    SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = 'goplan_data'
  ), required_constraints AS (
    SELECT t.key AS table_name, r.key AS constraint_name, r.value AS definition
    FROM pg_catalog.jsonb_each($3::jsonb) AS t
    CROSS JOIN LATERAL pg_catalog.jsonb_each_text(t.value) AS r
  )
  SELECT current_user = 'goplan_app'
    AND pg_catalog.current_setting('session_replication_role') <> 'replica'
    AND EXISTS (
      SELECT FROM application_schema AS s WHERE pg_catalog.has_schema_privilege(s.oid, 'USAGE')
    )
    AND ($4::text IS NULL OR EXISTS (
      SELECT FROM pg_catalog.pg_class AS c JOIN application_schema AS s ON c.relnamespace = s.oid
      WHERE c.relname = $4 AND pg_catalog.obj_description(c.oid, 'pg_class') = $5
    ))
    AND NOT EXISTS (
      SELECT FROM expected AS e
      LEFT JOIN application_schema AS s ON true
      LEFT JOIN pg_catalog.pg_class AS c
        ON c.relnamespace = s.oid AND c.relname = e.table_name AND c.relkind = 'r'
      LEFT JOIN pg_catalog.pg_attribute AS a
        ON a.attrelid = c.oid AND a.attname = e.column_name AND a.attnum > 0 AND NOT a.attisdropped
      WHERE pg_catalog.format_type(a.atttypid, a.atttypmod) IS DISTINCT FROM e.column_type
        OR (CASE WHEN $6::boolean THEN pg_catalog.has_table_privilege(c.oid, 'SELECT')
                 ELSE pg_catalog.has_column_privilege(c.oid, a.attnum, 'SELECT') END) IS DISTINCT FROM true
        OR a.attnotnull IS DISTINCT FROM e.not_null
        OR (e.not_null AND NOT EXISTS (
          SELECT FROM pg_catalog.pg_constraint AS nn
          WHERE nn.conrelid = c.oid AND nn.contype = 'n' AND nn.conkey = ARRAY[a.attnum]
            AND nn.conenforced AND nn.convalidated
        ))
    )
    AND NOT EXISTS (
      SELECT FROM required_constraints AS k
      LEFT JOIN application_schema AS s ON true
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

export function schemaCompatibilityCheck({
  columns,
  constraints,
  nullableColumns = {},
  marker,
  requireTableSelect = false,
}: SchemaDefinition) {
  // Definitions and identifiers are static application constants. The table
  // locks keep incompatible DDL out until the checked transaction concludes.
  const tables = Object.keys(columns)
    .map((table) => `goplan_data.${table}`)
    .join(', ');
  const prepare = `
    SET LOCAL search_path TO pg_catalog, pg_temp;
    SET LOCAL intervalstyle TO postgres;
    SET LOCAL standard_conforming_strings TO on;
    SET LOCAL quote_all_identifiers TO off;
    LOCK TABLE ${tables} IN ACCESS SHARE MODE
  `;
  const parameters = [
    JSON.stringify(columns),
    JSON.stringify(nullableColumns),
    JSON.stringify(constraints),
    marker?.table ?? null,
    marker?.comment ?? null,
    requireTableSelect,
  ];

  return async (client: PoolClient): Promise<boolean> => {
    await client.query(prepare);
    const { rows } = await client.query<{ compatible: boolean }>(
      checkSchema,
      parameters,
    );
    return rows[0]?.compatible === true;
  };
}
