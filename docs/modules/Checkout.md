# Checkout

Server recomputes preview and checks digest. Actor, operation and request key identify a retry. Changed bodies conflict.

## Data and implementation

[Checkout](../DATA_DICTIONARY.md#checkout), [Order](../DATA_DICTIONARY.md#order), [Replay](../DATA_DICTIONARY.md#replay), [Stock](../DATA_DICTIONARY.md#stock)

```mermaid
erDiagram
Checkout |o--o{ Order : checkout
Order |o--o{ Order : replaces
```

[checkout](../../src/checkout.ts), [pricing](../../src/pricing.ts)

## Access

- POST /checkout/preview — user
- POST /checkout — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Separate billing and shipping, integrated rate selection and recovery UX. See section 8, module 13 in [the brief](../REQUIREMENTS.md).
