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

## Verificar

Ejecuta estos comandos desde `backend/`:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` compila y ejecuta las pruebas unitarias y de integración HTTP independientes de Docker. `npm run test:database` comprueba la conexión real, el rol, `/ready` y una consulta espacial. Ejecútalo con Compose levantado y el bloque `DB_*` configurado. `npm run format` aplica Prettier. Los resultados están en [PROJECT_STATUS.md](../docs/PROJECT_STATUS.md#gp-db-001).
