# Pricing

Business contract precedes segment and public tiers. SKU wins within scope. MOQ and steps apply per product or SKU. Round paise per line.

## Data and implementation

[Tier](../DATA_DICTIONARY.md#tier), [Product](../DATA_DICTIONARY.md#product), [Variant](../DATA_DICTIONARY.md#variant), [Tax](../DATA_DICTIONARY.md#tax)

```mermaid
erDiagram
Product ||--o{ Variant : product
Product ||--o{ Tier : product
Variant |o--o{ Tier : variant
```

[pricing](../../src/pricing.ts), [checkout](../../src/checkout.ts), [catalog.routes](../../src/catalog.routes.ts)

## Access

- POST /admin/tiers — pricing
- POST /checkout/preview — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Samples, scheduled base prices, cost history and margin views. See section 8, module 9 in [the brief](../REQUIREMENTS.md).
