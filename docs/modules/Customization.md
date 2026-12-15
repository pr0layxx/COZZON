# Customization

Disabled by default. Configure minimum quantity, setup and unit charges, and lead days per kind. Only the latest artwork can be approved by a business owner.

## Data and implementation

[Customization](../DATA_DICTIONARY.md#customization), [Artwork](../DATA_DICTIONARY.md#artwork), [Asset](../DATA_DICTIONARY.md#asset)

```mermaid
erDiagram
Customization ||--o{ Artwork : customization
Asset ||--o{ Artwork : asset
```

[storage](../../src/storage.ts)

## Access

Use POST /admin/customization/terms with settings permission. Members create and list /customizations, submit /customizations/artwork and owners approve /customizations/approve. Production staff advance /admin/customization/status. See [service](../../src/customization.ts).

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Link approved specifications to order items and checkout charges. See section 8, module 17 in [the brief](../REQUIREMENTS.md).
