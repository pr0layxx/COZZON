# Inventory

All transfers update both stock rows in sorted order. MySQL rejects negative available stock. Checkout holds expire via outbox.

## Data and implementation

[Warehouse](../DATA_DICTIONARY.md#warehouse), [Stock](../DATA_DICTIONARY.md#stock), [Reservation](../DATA_DICTIONARY.md#reservation), [Movement](../DATA_DICTIONARY.md#movement)

```mermaid
erDiagram
Warehouse ||--o{ Stock : warehouse
Stock ||--o{ Movement : stock
Stock ||--o{ Reservation : stock
```

[catalog.routes](../../src/catalog.routes.ts), [trade](../../src/trade.ts), [checkout](../../src/checkout.ts)

## Access

- POST /admin/warehouses — inventory
- POST /admin/stock — inventory
- GET /admin/stock — inventory
- GET /warehouses — user
- POST /admin/transfers — inventory

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Physical counts, batches, reconciliation, backorders and threshold administration. See section 8, module 10 in [the brief](../REQUIREMENTS.md).
