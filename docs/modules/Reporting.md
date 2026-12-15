# Reporting

Date-range sum of signed ledger amounts and entry count, including processed refunds. End timestamp is exclusive.

## Data and implementation

[Ledger](../DATA_DICTIONARY.md#ledger)

[operations](../../src/operations.ts)

## Access

- GET /admin/revenue — analytics

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Cohorts, margin, SKU performance, CSV exports and large report jobs. See section 8, module 23 in [the brief](../REQUIREMENTS.md).
