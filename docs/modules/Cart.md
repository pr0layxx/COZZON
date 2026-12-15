# Cart

Business carts use optimistic versions and replace lines atomically. No inventory hold until order placement.

## Data and implementation

[Cart](../DATA_DICTIONARY.md#cart), [CartItem](../DATA_DICTIONARY.md#cartitem)

```mermaid
erDiagram
Cart ||--o{ CartItem : cart
```

[checkout](../../src/checkout.ts)

## Access

- POST /cart — user
- GET /cart — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Cart repricing, recovery and abandonment campaigns. See section 8, module 12 in [the brief](../REQUIREMENTS.md).

POST /guest/cart creates or updates with a private token. POST /guest/cart/read retrieves by token. Authenticated POST /cart/merge adds matching SKU quantities and invalidates the token atomically.
