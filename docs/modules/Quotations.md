# Quotations

Revisions supersede offers. Only an owner can decide an unexpired offer. The RFQ closes with that decision.

## Data and implementation

[Rfq](../DATA_DICTIONARY.md#rfq), [Quote](../DATA_DICTIONARY.md#quote)

```mermaid
erDiagram
Rfq ||--o{ Quote : rfq
```

[trade](../../src/trade.ts)

## Access

- POST /rfqs — user
- GET /rfqs — user
- POST /admin/quotes — sales
- POST /quotes/decision — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Approval, PDF and conversion to orders. See section 8, module 16 in [the brief](../REQUIREMENTS.md).
