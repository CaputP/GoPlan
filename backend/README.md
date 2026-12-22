# GoPlan API

Base REST de GP-API-001 y conexión geoespacial de GP-DB-001. `AppModule` reúne los módulos de salud y base de datos. Flutter se ejecuta por separado.

## Requisitos y versiones

| Herramienta        | Versión usada                             |
| ------------------ | ----------------------------------------- |
| Node.js            | 24.18.0, rama LTS 24                      |
| npm                | 11.16.0                                   |
| NestJS             | 12.6.3 con `@nestjs/platform-node` 12.6.3 |
| TypeScript         | 6.0.3                                     |
| ESLint y Prettier  | 10.16.0 y 3.10.1                          |
| Cliente PostgreSQL | `pg` 8.23.1 y `@types/pg` 8.23.1          |

El adaptador oficial de NestJS sirve HTTP sobre Node. TypeScript 7.0.2 ya es estable, pero `typescript-eslint` 8.74.0 declara compatibilidad con TypeScript anterior a 6.1. Por ello se fija la versión estable 6.0.3 y se conserva `package-lock.json`. [Versiones de Node](https://nodejs.org/en/about/previous-releases) · [Compatibilidad de NestJS](https://docs.nestjs.com/faq/versions) · [Adaptador HTTP de NestJS](https://docs.nestjs.com/techniques/performance#node-adapter) · [Versiones compatibles de typescript-eslint](https://typescript-eslint.io/users/dependency-versions/)

## Instalar y ejecutar

Desde la raíz del repositorio:

```sh
cd backend
npm ci
npm run build
npm start
```

`npm start` carga `.env` si existe. Usa [`.env.example`](.env.example) como plantilla local. Las variables del proceso tienen prioridad. La configuración inválida hace que el proceso termine con código distinto de cero antes de abrir el puerto.

| Variable   | Valor por defecto | Valores válidos                      |
| ---------- | ----------------- | ------------------------------------ |
| `NODE_ENV` | `development`     | `development`, `test` o `production` |
| `HOST`     | `127.0.0.1`       | Dirección IP o nombre DNS válido     |
| `PORT`     | `3000`            | Entero decimal del 1 al 65535        |

```sh
curl -i http://127.0.0.1:3000/health
```

Respuesta HTTP `200` con `Content-Type: application/json`:

```json
{ "status": "ok", "service": "goplan-api" }
```

`GET /health` confirma que el proceso HTTP responde aunque PostgreSQL esté detenido.

## Conectar a PostgreSQL y PostGIS

Inicia el entorno local de la [guía de infraestructura](../infrastructure/README.md). En `backend/.env`, configura las cinco variables comentadas en el ejemplo. `DB_PASSWORD` debe coincidir con `GOPLAN_DB_PASSWORD` de Compose. La cuenta de aplicación es `goplan_app`.

| Variable      | Valor en desarrollo local                       |
| ------------- | ----------------------------------------------- |
| `DB_HOST`     | `127.0.0.1`                                     |
| `DB_PORT`     | Puerto local de Compose, por defecto `5432`     |
| `DB_NAME`     | Valor de `POSTGRES_DB`, por defecto `goplan`    |
| `DB_USER`     | `goplan_app`                                    |
| `DB_PASSWORD` | Contraseña local del rol, fuera del repositorio |

Con `NODE_ENV=development` o `test` se puede omitir todo el bloque para arrancar solo el proceso HTTP. Con `NODE_ENV=production`, los cinco valores son obligatorios. En todos los entornos, un bloque parcial o inválido detiene el arranque con un mensaje que identifica la variable.

```sh
curl -i http://127.0.0.1:3000/ready
```

`GET /ready` ejecuta `SELECT PostGIS_Version()` con el rol de aplicación. Devuelve `200` con `{"status":"ready","database":"up"}` cuando responde. Con la base sin configurar, detenida o sin PostGIS, devuelve `503` con `{"status":"not_ready","database":"down"}`. Cada sondeo consulta de nuevo la base y puede detectar su recuperación.

## Migraciones de PostgreSQL

Usa [el procedimiento de infraestructura](../infrastructure/README.md#preparar-una-base-aislada-para-migraciones) para preparar una base aislada con PostGIS. El operador prepara los roles y esquemas una vez por base. Luego, desde `backend/`, instala desde el lockfile e inyecta `MIGRATION_DATABASE_URL` en el proceso del migrador.

```sh
npm ci
npm run migrations:up
```

Para cargar el secreto desde un archivo local ignorado, usa [la plantilla de migración](.env.migrations.example) y ejecuta `node --env-file=.env.migrations scripts/migrate.mjs`. La URL requiere host, base, usuario `goplan_migrator` y contraseña codificada para URL. Mantén el secreto fuera del entorno de NestJS.

Cada archivo de `migrations/` usa `<epoch en milisegundos>_<nombre>_<sha256>.sql`. Usa 13 dígitos y una versión mayor que las existentes. Calcula SHA-256 sobre el SQL UTF-8 con finales LF, incluido el salto de línea final. El [SQL inicial](migrations/) registra un marcador técnico en `goplan_data`. Escribe referencias calificadas por esquema y usa SQL compatible con una transacción única, sin control explícito de transacciones en el archivo.

El migrador valida las sumas y compara los nombres, que incluyen el checksum, con el prefijo aplicado en `goplan_migrations.pgmigrations`. Comprueba además la propiedad de los esquemas, los permisos del historial y la coherencia del marcador con la migración inicial. El bloqueo asesor de PostgreSQL abarca la verificación y la ejecución. La segunda ejecución concurrente falla con código distinto de cero, y la repetición tras una aplicación exitosa informa que no hay migraciones pendientes.

Si una migración pendiente falla, PostgreSQL revierte los cambios y los registros de aplicación de esa transacción. Corrige el archivo pendiente y vuelve a calcular su checksum antes de reintentar. Ante divergencia de un archivo aplicado, recupera el artefacto original desde Git y comprueba el historial. Ante divergencia del esquema, conserva el respaldo y el historial para revisión. Ensaya la restauración en otra base aislada siguiendo la guía de infraestructura.

### Persistencia inicial de identidad

GP-ID-002 añade una migración de identidad a ese catálogo. Aplícala con `migrations:up` en la base aislada antes de usar los repositorios internos. Las cuentas se resuelven por par proveedor/subject y las sesiones guardan solo el digest SHA-256. La vigencia se comprueba antes de registrar actividad: 24 horas desde el último uso exitoso o 168 horas desde la emisión. El rol de aplicación mantiene acceso de solo lectura al catálogo, y tiene permisos por columna para identidad, perfil y sesión.

El módulo comprueba internamente la compatibilidad del esquema de identidad antes de ejecutar transacciones. `/health` y `/ready` conservan sus contratos. La política de acceso social exige cuenta habilitada, perfil completo y ambas verificaciones vigentes. Este incremento todavía carece de una fuente de verificaciones, así que el repositorio deniega elegibilidad. Las pruebas usan exclusivamente identidades y dominios sintéticos.

### Desafío e intercambio Google

GP-ID-003 agrega una migración para desafíos y contadores OAuth. Aplícala de forma explícita en la base aislada. `POST /v1/auth/google/challenge` emite un nonce de cinco minutos y `POST /v1/auth/google` consume el desafío junto con la emisión de sesión. La configuración por defecto mantiene Google deshabilitado. El acceso real exige desarrollo local controlado y las precondiciones de [QA-M1-071](../docs/design/m1/ANDROID_OAUTH.md#qa-m1-071--prueba-controlada-con-google-real). [Contrato y errores](../docs/design/m1/API_CONTRACTS.md#5-autenticación-y-sesiones-adr-0011-y-adr-0012)

### Verificación universitaria GP-ID-005

Aplica el historial completo a una base aislada. Los dominios `.example` de A, B y C y la política sintética se describen en [ADR-0014](../docs/adr/ADR-0014-verificacion-universitaria-otp.md). El adaptador de correo simula aceptación exclusivamente en `development` o `test`, sin red ni salida de códigos. Los tests inyectan un adaptador capturable dentro del proceso de pruebas. Para habilitar las mutaciones de verificación sintética en una sesión local PowerShell, genera una clave efímera fuera de Git y del APK:

```powershell
$env:NODE_ENV = 'development'
$env:UNIVERSITY_OTP_HMAC_KEY = (node -p "require('node:crypto').randomBytes(32).toString('hex')")
npm run build
npm start
```

Ejecuta desde `backend/` con las variables `DB_*` del proyecto aislado. Las operaciones requieren clave válida; la consulta de resumen conserva su disponibilidad con el esquema válido. Al terminar, detén el proceso y retira `UNIVERSITY_OTP_HMAC_KEY` del entorno. Una clave diferente invalida el HMAC de desafíos previos; la rotación operativa y el proveedor real siguen pendientes de aprobación. Las rutas de correo no están habilitadas para producción. [Contratos §7 y §8.2](../docs/design/m1/API_CONTRACTS.md#7-verificación-universitaria).

## Verificar

Ejecuta estos comandos desde `backend/`:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` compila y ejecuta las pruebas unitarias y de integración HTTP independientes de Docker. `npm run test:database` comprueba la conexión real, el rol, `/ready` y una consulta espacial. Ejecútalo con Compose levantado y el bloque `DB_*` configurado. `npm run format` aplica Prettier. Los resultados están en [PROJECT_STATUS.md](../docs/PROJECT_STATUS.md#gp-db-001).

`npm run test:migrations` usa Docker Compose con un proyecto único, un puerto libre en loopback que conserva durante los reinicios y credenciales efímeras. Verifica QA-M1-001–008 en su alcance técnico y ensaya respaldo y restauración. El workflow Backend CI ejecuta esta suite junto con la prueba de PostGIS existente. [Resultados de GP-DB-002](../docs/PROJECT_STATUS.md#gp-db-002)
