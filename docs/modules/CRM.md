# CRM

Lead stage is independent from booking status. Activity writes and follow-up scheduling share a transaction.

## Data and implementation

[Lead](../DATA_DICTIONARY.md#lead), [Activity](../DATA_DICTIONARY.md#activity)

```mermaid
erDiagram
Lead ||--o{ Activity : lead
```

[appointments](../../src/appointments.ts)

## Access

- POST /leads — public
- GET /admin/leads — sales
- POST /admin/activities — sales

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Imports, configurable pipelines, segmentation and attribution reporting. See section 8, module 5 in [the brief](../REQUIREMENTS.md).
