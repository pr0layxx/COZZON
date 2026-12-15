# Procurement

Approved purchase quantities become incoming. Only accepted units enter physical stock. Reject excess receipts.

## Data and implementation

[Manufacturer](../DATA_DICTIONARY.md#manufacturer), [Purchase](../DATA_DICTIONARY.md#purchase), [PurchaseItem](../DATA_DICTIONARY.md#purchaseitem), [Receipt](../DATA_DICTIONARY.md#receipt)

```mermaid
erDiagram
Manufacturer ||--o{ Purchase : manufacturer
Purchase ||--o{ PurchaseItem : purchase
PurchaseItem ||--o{ Receipt : item
```

[trade](../../src/trade.ts)

## Access

- POST /admin/manufacturers — procurement
- POST /admin/purchases — procurement
- POST /admin/purchases/approve — purchasing
- POST /admin/receipts — inventory

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Payables, manufacturer mapping and cost history. See section 8, module 11 in [the brief](../REQUIREMENTS.md).
