# Notifications

Database inbox and event completion commit together. External delivery is at least once. Dead jobs remain in BullMQ.

## Data and implementation

[Notification](../DATA_DICTIONARY.md#notification), [Outbox](../DATA_DICTIONARY.md#outbox)

[delivery](../../src/delivery.ts), [dispatcher](../../src/dispatcher.ts), [worker](../../src/worker.ts)

## Access

- GET /notifications — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Preferences, templates, delivery receipts, email coverage and dead-letter administration. See section 8, module 21 in [the brief](../REQUIREMENTS.md).
