# PostgreSQL/PostGIS local · GP-DB-001

Compose define el proyecto `goplan-local` y el servicio `db`, con la imagen `postgis/postgis:18-3.7` fijada por digest para `linux/amd64`. PostgreSQL 18 persiste sus datos en el volumen nombrado `postgres_data`, montado en `/var/lib/postgresql`. El puerto se publica exclusivamente en `127.0.0.1`.

Esta base no incorpora tablas del producto ni conecta automáticamente Flutter o el backend. El healthcheck TCP usa `pg_isready`: comprueba que PostgreSQL acepta conexiones, no valida la contraseña de la aplicación ni que PostGIS esté instalado.

## Arranque desde PowerShell

Requiere Docker Desktop con motor Linux disponible y Docker Compose. Desde la raíz del repositorio:

```powershell
Set-Location infrastructure
Copy-Item .env.example .env
```

Editar `.env` localmente antes de continuar: `POSTGRES_PASSWORD` y `GOPLAN_DB_PASSWORD` son obligatorias; usar contraseñas diferentes. No publicar el archivo. `POSTGRES_USER` está fijado en `postgres`; la cuenta de aplicación es `goplan_app`. `POSTGRES_DB` predetermina `goplan` y `POSTGRES_PORT`, `5432`.

```powershell
docker compose --env-file .env -f compose.yaml config --quiet
docker compose --env-file .env -f compose.yaml up -d db
docker compose --env-file .env -f compose.yaml ps
```

`./init` se resuelve respecto al directorio de `compose.yaml`, también en Windows. Desde la raíz se pueden usar `--env-file infrastructure/.env -f infrastructure/compose.yaml`; no cambiar el origen del montaje a una ruta dependiente del shell. Usar `config --quiet` evita imprimir las contraseñas interpoladas. No crear otro proyecto sobre el mismo puerto mientras este servicio esté activo.

## Inicialización y volumen existente

En un volumen nuevo, la imagen ejecuta en orden los scripts montados en `/docker-entrypoint-initdb.d`:

1. `001-postgis.sql`: `CREATE EXTENSION IF NOT EXISTS postgis` en la base seleccionada.
2. `002-app-role.sql`: crea `goplan_app` si no existe, con login y sin superusuario, creación de bases/roles, replicación ni bypass de RLS. Concede únicamente `CONNECT` sobre la base actual y `USAGE` sobre `public`; no concede permisos sobre tablas o creación de objetos.

La contraseña se lee mediante `psql \getenv` y se cita con `format('%L', ...)` antes de `\gexec`. El script no imprime ni rota la contraseña de un rol existente. Si encuentra atributos elevados en ese rol, falla para requerir una revisión separada. Tampoco elimina permisos heredados o concesiones anteriores: el perfil de un volumen reutilizado debe comprobarse.

El entrypoint solo inicializa un directorio de datos vacío. Para reaplicar los scripts idempotentes en un volumen existente de **este servicio**, ejecutar:

```powershell
docker compose --env-file .env -f compose.yaml exec -T db sh -c 'psql --username=postgres --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --file=/docker-entrypoint-initdb.d/001-postgis.sql'
docker compose --env-file .env -f compose.yaml exec -T db sh -c 'psql --username=postgres --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --file=/docker-entrypoint-initdb.d/002-app-role.sql'
```

Estos scripts no borran tablas ni datos, no cambian contraseñas existentes y no crean la base si falta. Cambiar `POSTGRES_DB` o las contraseñas de `.env` no modifica un clúster ya inicializado. Conservar los valores originales del volumen o gestionar ese cambio por separado; no borrar el volumen para corregir una configuración.

## Comprobaciones reproducibles

Abrir `psql` en la base configurada:

```powershell
docker compose --env-file .env -f compose.yaml exec db sh -c 'psql --username=postgres --dbname="$POSTGRES_DB"'
```

Ejecutar estas consultas de solo lectura:

```sql
SELECT version();
SELECT PostGIS_Full_Version();
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls
FROM pg_roles WHERE rolname = 'goplan_app';
SELECT has_database_privilege('goplan_app', current_database(), 'CONNECT'),
       has_schema_privilege('goplan_app', 'public', 'USAGE');

-- Puntos ficticios próximos a Cusco; longitud primero. Resultado en metros.
SELECT ST_Distance(
  ST_SetSRID(ST_MakePoint(-71.9785, -13.5164), 4326)::geography,
  ST_SetSRID(ST_MakePoint(-71.9742, -13.5154), 4326)::geography
) AS distancia_metros;
```

Salir con `\q`. Para verificar autenticación TCP como aplicación, sin pasar la contraseña en argumentos:

```powershell
docker compose --env-file .env -f compose.yaml exec -T db sh -c 'PGPASSWORD="$GOPLAN_DB_PASSWORD" psql --host=127.0.0.1 --username=goplan_app --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --command="SELECT current_user, current_database(), PostGIS_Version();"'
```

Un fallo de esta última comprobación sobre un volumen reutilizado puede indicar una contraseña original diferente: la inicialización no la reemplaza. Registrar resultados realmente observados en el estado del proyecto; estos comandos no son evidencia de ejecución por sí solos.

## Conexión del backend en el anfitrión

Configurar el entorno local del backend según su propio README:

| Variable | Valor |
|---|---|
| `DB_HOST` | `127.0.0.1` |
| `DB_PORT` | El valor de `POSTGRES_PORT` (predeterminado `5432`) |
| `DB_NAME` | El valor de `POSTGRES_DB` (predeterminado `goplan`) |
| `DB_USER` | `goplan_app` |
| `DB_PASSWORD` | El valor de `GOPLAN_DB_PASSWORD` con el que se creó el rol |

La API se conecta como `goplan_app`. Los permisos por tabla se concederán explícitamente al incorporar el modelo de datos.

## Preparar una base aislada para migraciones

Desde `infrastructure/`, crea `.env.migrations` a partir de `.env.example`. Usa `POSTGRES_DB=goplan_migrations_lab`, `POSTGRES_PORT=0` y contraseñas locales distintas para el operador y la API. Exporta `GOPLAN_MIGRATOR_PASSWORD` desde tu gestor de secretos o la sesión local para crear el rol migrador. Usa un secreto distinto a las credenciales de Compose.

```powershell
$project = "goplan-migrations-lab-$([guid]::NewGuid().ToString('N').Substring(0, 12))"
$lab = @('compose', '--project-name', $project, '--env-file', '.env.migrations', '-f', 'compose.yaml')
docker @lab up -d --wait --wait-timeout 120 db
Get-Content -Raw prepare-migrations.sql | docker @lab exec -T -e GOPLAN_MIGRATOR_PASSWORD db psql -X -v ON_ERROR_STOP=1 --single-transaction -U postgres -d goplan_migrations_lab -f -
docker @lab port db 5432
```

Configura `MIGRATION_DATABASE_URL` para el puerto devuelto en `127.0.0.1` y aplica la migración desde el backend. El aprovisionamiento se ejecuta solo por solicitud del operador y también funciona después del bootstrap en volúmenes anteriores. La reaplicación conserva la contraseña existente. `goplan_migrator` es dueño de los esquemas técnicos y solo `goplan_app` recibe el permiso adicional de uso sobre `goplan_data`. El historial queda bajo el rol migrador. [Comandos del migrador](../backend/README.md#migraciones-de-postgresql)

Para verificar una restauración, mantén el mismo proyecto y usa una base destino vacía. El respaldo de base conserva esquemas, propietarios y permisos de objetos. Si se restaura a otro clúster, el operador debe preparar primero los roles requeridos con las credenciales de ese entorno. En el laboratorio, guarda el dump binario en el contenedor para evitar conversiones de PowerShell.

```powershell
docker @lab exec -T db pg_dump -U postgres -d goplan_migrations_lab -Fc -f /tmp/goplan-lab.dump
docker @lab exec -T db createdb -U postgres -T template0 goplan_migrations_restore
docker @lab exec -T db pg_restore -U postgres -d goplan_migrations_restore --exit-on-error --single-transaction /tmp/goplan-lab.dump
docker @lab exec -T db psql -X -U postgres -d goplan_migrations_restore -c 'SELECT PostGIS_Version(); SELECT name, run_on FROM goplan_migrations.pgmigrations ORDER BY id;'
docker @lab down
```

La suite `npm run test:migrations` automatiza el ensayo con una fila sintética, verifica los permisos restaurados y vuelve a ejecutar el migrador sobre el historial restaurado. `down` retira el contenedor y la red y conserva el volumen del laboratorio.

## Comprobar recuperación y persistencia

Para esta prueba usa un proyecto y un puerto libres. Crea `.env.test` a partir de `.env.example`, elige un `POSTGRES_PORT` distinto al del entorno habitual y configura las contraseñas locales. Arranca NestJS con los valores `DB_*` de ese entorno de prueba. Desde `infrastructure/`:

```powershell
$dbCompose = @('compose', '-p', 'goplan-db-probe', '--env-file', '.env.test', '-f', 'compose.yaml')
docker @dbCompose up -d --wait db
docker @dbCompose exec -T db sh -c 'psql -X -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" -c "CREATE TABLE IF NOT EXISTS gpdb001_probe (id int PRIMARY KEY); INSERT INTO gpdb001_probe VALUES (1) ON CONFLICT DO NOTHING;"'
curl.exe -i http://127.0.0.1:3000/ready
docker @dbCompose stop db
curl.exe -i http://127.0.0.1:3000/ready
curl.exe -i http://127.0.0.1:3000/health
docker @dbCompose up -d --wait db
curl.exe -i http://127.0.0.1:3000/ready
docker @dbCompose exec -T db sh -c 'psql -X -At -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" -c "SELECT id FROM gpdb001_probe WHERE id = 1;"'
docker @dbCompose down
```

Se espera `/ready` `200 → 503 → 200`, `/health` `200` durante la caída y `1` en la consulta final. Usa el puerto HTTP del proceso si cambiaste `PORT`. El volumen de prueba conserva la fila ficticia. Este procedimiento no requiere tablas del producto.

## Parada sin borrar datos

```powershell
docker compose --env-file .env -f compose.yaml stop db
# Para retirar contenedor y red conservando el volumen:
docker compose --env-file .env -f compose.yaml down
```

No añadir `--volumes` ni `-v`: eliminarían el almacenamiento persistente.
