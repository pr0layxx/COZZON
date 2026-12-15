# Deployment rehearsal only

Use a supported Linux VPS with Docker Compose, host Nginx and private persistent MySQL 8.4, Redis and object storage. Keep ports 3306, 6379 and 4000 private. Permit restricted SSH, 443 and port 80 for ACME if needed. Provision a TLS certificate, edit infrastructure/nginx.conf and validate with nginx -t before reload. Use Cloudflare Full (strict) and bypass caching on the API. Only trust forwarded addresses from your own proxy. A single VPS is a single failure domain.

Supply .env.production and .env.migration with permissions 0600. The migration file needs a DDL-capable DATABASE_URL. The runtime account should have only required DML grants. Configure private network URLs, unique secrets, verified email, SMS and storage, production Razorpay credentials, webhook secret and HTTPS origins. Containers cannot reach host services via localhost. Use PORT=4000.

```bash
docker compose -f docker-compose.production.yml --profile migration build
docker compose -f docker-compose.production.yml --profile migration run --rm migrate
docker compose -f docker-compose.production.yml up -d --wait api worker
bash scripts/smoke.sh https://api.example.com
```

Keep the prior image and schema backup. Stop rollout on any failed migration or health check. Revert to a compatible image only after checking schema compatibility. Otherwise use a forward repair or isolated restore and controlled cutover. Never reset production. Scale behind a trusted load balancer using shared MySQL, Redis and S3. Budget connection_limit across all replicas and monitor database locks, worker heartbeat, oldest unfinished Outbox row, failed jobs, disk and error rate.

## Recovery

Configure MYSQL_CONFIG as an absolute path to a private mysql client option file, MYSQL_DATABASE and BACKUP_DIR. Schedule bash scripts/backup.sh nightly, encrypt and replicate the output and checksum off-host. For a 15-minute recovery point retain binlogs continuously off-site. On an isolated server configure RESTORE_CONFIG and RESTORE_DB beginning restore_ and run bash scripts/restore.sh with the absolute dump path. Compare counts, ledger sums, migration status and representative orders before switching traffic. Reconcile gateway payments and outbox deliveries before restarting workers. Test binlog replay separately.

## CI

The GitHub workflow checks the locked build and disposable services. Leave ENABLE_DEPLOY disabled until all release criteria pass. Configure environment-specific DEPLOY_HOOK secret and BASE_URL variable. A separately provisioned authenticated HTTPS hook must deploy the supplied commit synchronously and fail on migration or rollout errors. Require production environment reviewers and restrict main. Manual dispatch on main runs staging first. No hook, remote deployment or approval protection has been verified.
