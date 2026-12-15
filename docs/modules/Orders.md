# Orders

Pending orders may cancel or confirm. Manual creation uses staff authority. Release or consume holds atomically.

## Data and implementation

[Order](../DATA_DICTIONARY.md#order), [OrderItem](../DATA_DICTIONARY.md#orderitem), [Reservation](../DATA_DICTIONARY.md#reservation)

```mermaid
erDiagram
Order |o--o{ Order : replaces
Order ||--o{ OrderItem : order
OrderItem ||--o{ Reservation : item
```

[checkout](../../src/checkout.ts), [operations](../../src/operations.ts)

## Access

- GET /admin/orders — shipping
- POST /admin/orders — sales
- GET /orders — user
- POST /orders/cancel — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Manual approval, amendments, partial cancellations and repeat orders. See section 8, module 14 in [the brief](../REQUIREMENTS.md).
