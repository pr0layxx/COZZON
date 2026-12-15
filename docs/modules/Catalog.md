# Catalog

Create drafts, then activate. Public listings select SKU fields explicitly. Private images are reencoded to WebP.

## Data and implementation

[Product](../DATA_DICTIONARY.md#product), [Category](../DATA_DICTIONARY.md#category), [Revision](../DATA_DICTIONARY.md#revision), [Variant](../DATA_DICTIONARY.md#variant), [Media](../DATA_DICTIONARY.md#media)

```mermaid
erDiagram
Category |o--o{ Category : parent
Category ||--o{ Product : category
Product ||--o{ Revision : product
Product ||--o{ Variant : product
Product ||--o{ Media : product
```

[catalog.routes](../../src/catalog.routes.ts), [storage](../../src/storage.ts)

## Access

- POST /admin/categories — catalog
- GET /categories — public
- POST /admin/products — catalog
- POST /admin/products/status — catalog
- POST /images — user
- GET /images — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Collections, bulk import, video, product asset linking and full revision management. See section 8, module 7 in [the brief](../REQUIREMENTS.md).
