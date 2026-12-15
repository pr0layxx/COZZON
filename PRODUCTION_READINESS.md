# Release decision — blocked

The repository contains a working partial single-supplier commerce backend. It is not a release candidate. [Backlog](TASKS.md) tracks all 25 requirement groups against [the original specification](docs/REQUIREMENTS.md).

## Implementation

Node 24, strict TypeScript, Express 5, Prisma 6 and MySQL 8.4 with Redis, BullMQ and an outbox. A shared HTTP adapter validates Zod request contracts and resolves authorization. Some routes still contain service and Prisma access logic. Repository separation and dependency injection are incomplete. See [system architecture](docs/SYSTEM_ARCHITECTURE.md), [workflows](docs/WORKFLOWS.md) and [module inventory](TASKS.md).

64 application tables and one Prisma migration metadata table. 87 versioned method/path pairs including the Razorpay webhook, plus two health checks. OpenAPI is importable but response schemas, examples and full error documentation remain incomplete.

## Evidence on Windows

- Clean npm 10.9 install, Prisma client generation and TypeScript build succeeded in a separate directory after resolving the lock mismatch. The npm 11 resolver was used during initial installation. A transitive node-abort-controller deprecation warning remains.
- Prisma validation and initial migration succeeded against real MySQL 8.4.11. Migration status current. Development seed executed. A logical dump restored to a separate schema with 65 tables and matching ledger counts of two at the time of the drill. No point-in-time, Linux backup script or full data comparison test.
- Vitest and Supertest passed 25 tests with real MySQL and Redis, including simultaneous reservations, booking races, refresh reuse, tenant denial, signed capture replay, delayed payment, timeout, partial dispatch, remedies, quotation revision, customization, guest cart merging, worker expiry and BullMQ delivery. Provider mocks are used. These tests cover only part of the required matrix.
- V8 coverage across src measured 84.04% statements, 84.84% lines, 75.06% branches and 76.65% functions. Critical logic coverage is uneven. Additional negative paths and recovery checks are mandatory.
- npm audit returned zero known dependency vulnerabilities after pinning patched effect and deepmerge-ts. This is not a security assessment. Independent review of staff permissions, OTP abuse, webhook handling, service isolation, upload controls and retention remains required.
- [Local k6 measurement](docs/PERFORMANCE_REPORT.md) covers catalog reads only. Docker, Compose, GitHub Actions, Nginx, TLS, protected deployment, rollback and production smoke checks have not run here. Docker is unavailable on this workstation.

## External dependencies and policy

Provision Razorpay key, secret and webhook secret, Shiprocket bearer token, private S3 endpoint and credentials, SMTP, HTTPS SMS gateway, optional Sentry DSN and protected deployment hook. Live provider calls, S3 operations and mail delivery have not been verified. See [.env.example](.env.example). Obtain business and accountant approval for [commercial assumptions](docs/BUSINESS_ASSUMPTIONS.md). Do not issue the stored sale snapshots as statutory invoices.

## Installation and release gates

Follow [exact local commands](README.md), [test environment](docs/TESTING_STRATEGY.md) and [VPS deployment commands](docs/DEPLOYMENT_GUIDE.md). Start with a private database and persistent Redis, separate worker, encrypted off-host backups and a TLS reverse proxy. Use multiple instances and managed failover before pursuing high availability.

- [ ] Close every mandatory item in TASKS.md including payment and refund reconciliation, quotation conversion, inventory controls, logistics automation, finance and reporting.
- [ ] Complete integration contracts, layer separation, negative tests and business acceptance.
- [ ] Meet coverage requirements across critical branches, review security and validate providers in sandbox.
- [ ] Rehearse Docker, migration upgrade, restart, recovery, alerts, load and rollback on staging.
- [ ] Configure protected environments and obtain release approval before enabling deployment.
