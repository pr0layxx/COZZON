# Project status — 15 December 2026

The initial repository was empty. A partial modular monolith is implemented with 64 application tables, a reviewed-in-source initial migration, 87 versioned operations and separate API and worker processes. See [release evidence](PRODUCTION_READINESS.md) and [module backlog](TASKS.md). All modules remain in progress.

## Verification

npm run verify exited successfully on Node 24.18.0 with formatting, ESLint, strict TypeScript, Prisma validation, 25 passing tests across 13 suites and compilation. The coverage run reported 84.84% lines. MySQL 8.4.11 and Redis 8.12.2 ran directly on Windows. The timeout test deliberately emits a reconciliation error. Docker is unavailable here. No external deployment was attempted.

## Resume

1. Follow docs/TESTING_STRATEGY.md to start a disposable test environment. Rebuild and run npm run verify before editing. Never use the temporary Windows test binaries for production.
2. Extract persistence from inline service handlers. Prioritize payment and refund reconciliation for UNKNOWN, SENDING and pending outcomes. Test interrupted requests and duplicate provider responses before live credentials.
3. Integrate logistics serviceability into checkout, complete tax documents with accountant approval, then work through TASKS.md and docs/REQUIREMENTS.md module by module.
4. Run container smoke tests, staging restore and provider sandbox checks. Keep ENABLE_DEPLOY off until mandatory gates pass.
