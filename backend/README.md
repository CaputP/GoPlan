# GoPlan API

Base REST de GP-API-001, subtarea de GP-TECH-001. `AppModule` agrupa los módulos y `HealthModule` sirve el endpoint de salud. El backend se ejecuta de forma independiente de Flutter y de la infraestructura.

## Requisitos y versiones

| Herramienta       | Versión usada                             |
| ----------------- | ----------------------------------------- |
| Node.js           | 24.18.0, rama LTS 24                      |
| npm               | 11.16.0                                   |
| NestJS            | 12.6.3 con `@nestjs/platform-node` 12.6.3 |
| TypeScript        | 6.0.3                                     |
| ESLint y Prettier | 10.16.0 y 3.10.1                          |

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

`GET /health` confirma que el proceso HTTP responde. Una futura comprobación de dependencias corresponderá a la historia que las incorpore.

## Verificar

Ejecuta estos comandos desde `backend/`:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` compila la aplicación y ejecuta las pruebas unitarias y de integración con `node:test`. Usa `npm run test:unit` o `npm run test:integration` para ejecutar cada grupo por separado. `npm run format` aplica Prettier. Las pruebas HTTP levantan el servicio real en un puerto local efímero. Los resultados de la entrega están en [PROJECT_STATUS.md](../docs/PROJECT_STATUS.md#gp-api-001).
