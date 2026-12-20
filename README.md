# Cozzno wholesale commerce API

Single-supplier fashion commerce for a business storefront and an internal operations dashboard. This is a partial implementation. See [release evidence](PRODUCTION_READINESS.md) and [open work](TASKS.md) before using it.

## Local setup

Install Node 24, npm 10.9 or 11 and Docker Compose. From the repository root in Bash run

```bash
cp .env.example .env
node -e "const fs=require('fs'),crypto=require('crypto');fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace(/^(JWT_SECRET|WEBHOOK_SECRET|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY)=$/gm,m=>m+crypto.randomBytes(32).toString('hex')))"
docker compose up -d
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run build
npm run dev
```

Wait for MySQL initialization before deploying migrations. Start a second terminal with `npm run worker` after building. Use `npm start` for the compiled API. Create the private bucket named in S3_BUCKET at http://localhost:9001 using the local AWS key pair. Mailpit on port 8025 receives SMTP and simulated SMS. Seed creates a sample tee, stock and a fictional test tax rule. To bootstrap the first administrator, supply BOOTSTRAP_EMAIL and a unique BOOTSTRAP_PASSWORD of at least 20 characters from a secret manager for one invocation of `npm run db:seed`, then unset both. Bootstrap requires a new email. Staff sign-in requires an emailed code.

## Development

Express 5 routes register Zod contracts in src/http.ts. Code under src includes authentication, pricing, commerce, CRM, operations and worker services. Prisma schema and SQL live in prisma. See [architecture](docs/SYSTEM_ARCHITECTURE.md), [database](docs/DATABASE_DESIGN.md), [API integration](docs/API_REFERENCE.md), [requirements](docs/REQUIREMENTS.md), [deployment](docs/DEPLOYMENT_GUIDE.md) and [tests](docs/TESTING_STRATEGY.md). Local Swagger UI is at http://localhost:4000/docs. Import [OpenAPI](docs/openapi.json) in Postman. Run `npm run build && node scripts/spec.mjs && npm run format` to refresh it.

Use `npm run db:migrate` against a developer database with shadow database privileges. Use `npm run db:deploy` for reviewed migrations. Do not run migration development tools against production. If readiness fails check the database URL, migration status and Redis connectivity. Missing challenge messages usually indicate a stopped worker, wrong SMTP settings or an expired code.

Local Compose builds MinIO from a pinned upstream Go commit because the former minio/minio pull failed. Use Docker Desktop with Linux containers and BuildKit. Allow several minutes for the first build. To run without storage during a build, use `docker compose up -d mysql redis mail`.
