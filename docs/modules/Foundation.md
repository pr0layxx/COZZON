# Foundation

JSON envelopes carry a generated request ID. Readiness checks Redis and the Setting table.

## Data and implementation

[Setting](../DATA_DICTIONARY.md#setting)

[app](../../src/app.ts), [core](../../src/core.ts), [http](../../src/http.ts), [config](../../src/config.ts)

## Access

GET /health/live and /health/ready are public.

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Readiness during partial dependency failure, broader tracing. See section 8, module 1 in [the brief](../REQUIREMENTS.md).
