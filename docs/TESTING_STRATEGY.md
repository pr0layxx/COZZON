# Verification

Run against disposable MySQL 8.4 and Redis only. Create cozzno_test with an isolated account and set DATABASE_URL to its URL. Use fresh Redis or a separate Redis database. Set NODE_ENV=test, ORIGINS, REDIS_URL and independent random JWT_SECRET and WEBHOOK_SECRET as in local setup. Leave payment and SMS credentials unset. Never share test queues or secrets with production.

```bash
npm ci
npm run db:generate
npm run db:deploy
npm run verify
npm run test:coverage
npm audit
```

Tests create unique fixtures and retain history. Repeated runs within one minute may hit the real shared rate limit. Use npm run test:unit, test:integration, test:security, test:e2e and test:concurrency to isolate failures. Run `k6 run -e BASE_URL=http://localhost:4000 tests/load/catalog.js` separately. Measure request latency, failures, utilization, slow SQL and queue lag. No throughput or recovery objectives are certified.
