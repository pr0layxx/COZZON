# Payments

Compare signed capture amount, currency and reference. Replays cannot credit twice. Unexpected captures require review. Ambiguous sends remain blocked.

## Data and implementation

[Payment](../DATA_DICTIONARY.md#payment), [Webhook](../DATA_DICTIONARY.md#webhook), [Reconciliation](../DATA_DICTIONARY.md#reconciliation), [Refund](../DATA_DICTIONARY.md#refund)

```mermaid
erDiagram
Payment ||--o{ Refund : payment
Payment ||--o{ Reconciliation : payment
```

[payments](../../src/payments.ts), [remedies](../../src/remedies.ts)

## Access

- POST /admin/refunds — finance
- GET /admin/reconciliation — finance
- POST /payments — user
- POST /webhooks/razorpay — Signed payment.captured webhook

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Automated reconciliation, multiple attempts, receipts, callback verification and bank transfers. See section 8, module 15 in [the brief](../REQUIREMENTS.md).
