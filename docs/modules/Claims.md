# Claims

Claim counters reserve delivered quantities in the eligibility window. Approval enables a refund or replacement. Rejection releases units.

## Data and implementation

[Claim](../DATA_DICTIONARY.md#claim), [Refund](../DATA_DICTIONARY.md#refund), [OrderItem](../DATA_DICTIONARY.md#orderitem)

```mermaid
erDiagram
OrderItem ||--o{ Claim : item
Refund |o--o{ Claim : refund
```

[operations](../../src/operations.ts), [remedies](../../src/remedies.ts)

## Access

- POST /admin/replacements — support
- POST /claims — user
- POST /admin/claims — support
- GET /admin/claims — support

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Reverse logistics, evidence links, returned stock inspection and credit notes. See section 8, module 19 in [the brief](../REQUIREMENTS.md).
