# Discovery

MySQL filters active variants by price and category. Category pages use versioned Redis cache keys.

## Data and implementation

[Interest](../DATA_DICTIONARY.md#interest), [Search](../DATA_DICTIONARY.md#search), [Product](../DATA_DICTIONARY.md#product)

```mermaid
erDiagram
Product ||--o{ Interest : product
```

[catalog.routes](../../src/catalog.routes.ts)

## Access

- GET /products — public
- POST /interests — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Suggestions, search analytics, availability and attribute filtering. See section 8, module 8 in [the brief](../REQUIREMENTS.md).
