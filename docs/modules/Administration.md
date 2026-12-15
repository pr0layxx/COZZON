# Administration

Policy updates replace the validated rule set. Staff mutation attempts are recorded. Metrics expose queue backlog and process memory.

## Data and implementation

[Setting](../DATA_DICTIONARY.md#setting), [Audit](../DATA_DICTIONARY.md#audit)

[identity.routes](../../src/identity.routes.ts), [operations](../../src/operations.ts), [monitoring](../../src/monitoring.ts)

## Access

- GET /admin/metrics — monitoring
- POST /admin/policy — settings
- GET /admin/audit — *

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Full before and after history, content, flags, branding and maintenance controls. See section 8, module 24 in [the brief](../REQUIREMENTS.md).
