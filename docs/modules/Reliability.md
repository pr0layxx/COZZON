# Reliability

Worker polls due rows and retries through BullMQ. Readiness gates database and Redis. Monitoring tracks outstanding payments.

## Data and implementation

[Outbox](../DATA_DICTIONARY.md#outbox), [Replay](../DATA_DICTIONARY.md#replay)

[dispatcher](../../src/dispatcher.ts), [monitoring](../../src/monitoring.ts), [core](../../src/core.ts)

## Access

- GET /admin/metrics — monitoring

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Container and TLS rehearsal, fault injection, alerting, disaster recovery automation and security review. See section 8, module 25 in [the brief](../REQUIREMENTS.md).
