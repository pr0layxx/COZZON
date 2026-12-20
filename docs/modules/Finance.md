# Finance

Use warehouse and address state for tax split. Sequence starts each April. Issued snapshot is immutable through the API.

## Data and implementation

[Sequence](../DATA_DICTIONARY.md#sequence), [Invoice](../DATA_DICTIONARY.md#invoice), [Ledger](../DATA_DICTIONARY.md#ledger), [Tax](../DATA_DICTIONARY.md#tax)

[operations](../../src/operations.ts), [pricing](../../src/pricing.ts)

## Access

- POST /admin/tax — finance
- POST /admin/invoices — finance
- GET /invoices — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Accountant validation, legal invoice fields, PDF, adjustments and statutory interfaces. See section 8, module 20 in [the brief](../REQUIREMENTS.md).

## PDF invoice

The authenticated POST /invoices/download accepts an orderId and returns a filename and base64 PDF for a paid order belonging to the caller's business. Payment capture creates the numbered invoice in the same database transaction. Older paid orders are supported through lazy issuance. The original paid totals are preserved even after refunds. Configure the supplier identity in the backend environment and have an accountant verify the tax invoice and correction requirements before launch.
