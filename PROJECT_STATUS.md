# Project status — 15 December 2026

The initial repository was empty. A partial modular monolith is implemented with 64 application tables, a reviewed-in-source initial migration, 87 versioned operations and separate API and worker processes. See [release evidence](PRODUCTION_READINESS.md) and [module backlog](TASKS.md). All modules remain in progress.

## Verification

npm run verify exited successfully on Node 24.18.0 with formatting, ESLint, strict TypeScript, Prisma validation, 25 passing tests across 13 suites and compilation. The coverage run reported 84.84% lines. MySQL 8.4.11 and Redis 8.12.2 ran directly on Windows. The timeout test deliberately emits a reconciliation error. Docker is unavailable here. No external deployment was attempted.

## Resume

1. Follow docs/TESTING_STRATEGY.md to start a disposable test environment. Rebuild and run npm run verify before editing. Never use the temporary Windows test binaries for production.
2. Extract persistence from inline service handlers. Prioritize payment and refund reconciliation for UNKNOWN, SENDING and pending outcomes. Test interrupted requests and duplicate provider responses before live credentials.
3. Integrate logistics serviceability into checkout, complete tax documents with accountant approval, then work through TASKS.md and docs/REQUIREMENTS.md module by module.
4. Run container smoke tests, staging restore and provider sandbox checks. Keep ENABLE_DEPLOY off until mandatory gates pass.

## Local Docker follow-up

Docker Desktop is now available. The Desktop checkout passed docker compose up -d with all four services. MinIO was built from commit 9e49d5e7a648f00e26f2246f4dc28e6b07f8c84a after registry access failed. Verified private bucket creation and listing, migration, seed, TypeScript build, API readiness, Swagger HTTP 200, product listing and worker heartbeat. The API and worker ran directly on Windows. Production containers and the full release suite were not tested in this follow-up.

## Razorpay test checkout

Run scripts/configure-razorpay-test.ps1 to validate a test key pair, save credentials locally and rebuild both applications. Restart the API and storefront. Checkout verifies the signed callback and fetches the captured payment from Razorpay before confirming the order. TypeScript and lint passed. An actual sandbox transaction still requires credentials. Production webhook and reconciliation checks remain outstanding.

## Invoice PDF downloads

Captured payments now create a numbered sale invoice automatically. Customers may download the original paid order invoice under Account > Orders or Invoices. Existing paid orders without invoices receive one on their first download. Invoice numbering, paid-state checks and membership are enforced within a transaction. PDF rendering uses stored pricing and GST snapshots. Supplier name, registered address and GSTIN are configured through INVOICE_SELLER_NAME, INVOICE_SELLER_ADDRESS and INVOICE_SELLER_GSTIN. The isolated mixed-variant purchase test passed, including denied unpaid and cross-business downloads and duplicate issuance protection. Local preview rendered with Poppler. Statutory invoice and credit-note validation remain outstanding.

## Payment checkout troubleshooting

Razorpay test-mode order creation and authenticated payment-attempt lookup succeeded. The reported browser console contained client-blocked third-party requests. No attempts existed on the three inspected test orders. Added a buyer-scoped payment status endpoint that queries Razorpay directly, confirms captured amounts using the shared capture transaction, and allows retry on failed or absent attempts while the reservation remains active. Added failure and dismissal feedback. TypeScript, lint and frontend build passed. A successful interactive test payment remains pending.

## Razorpay sandbox payment verified

An interactive Razorpay Test Mode Netbanking payment of INR 4,462.50 completed using the provider's demo bank success action. The Razorpay payment lookup returned captured, Cozzno stored PAID and CONFIRMED, and invoice 2026/1 was issued. The initial UPI QR option was waiting for an external payment action. Production webhook verification remains pending.
