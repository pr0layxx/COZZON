# Appointments

Serializability and agent locks guard overlapping slots. Manage by secret token. Reminder delivery checks agent, start and status.

## Data and implementation

[Schedule](../DATA_DICTIONARY.md#schedule), [Leave](../DATA_DICTIONARY.md#leave), [Appointment](../DATA_DICTIONARY.md#appointment), [Lead](../DATA_DICTIONARY.md#lead)

```mermaid
erDiagram
Lead ||--o{ Appointment : lead
```

[appointments](../../src/appointments.ts), [delivery](../../src/delivery.ts)

## Access

- POST /admin/schedules — schedule
- POST /admin/leave — schedule
- GET /slots — public
- POST /appointments — public
- POST /appointments/manage — public
- POST /admin/appointments — sales
- GET /admin/appointments — sales
- POST /admin/appointments/reassign — schedule

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Separate staff no-shows, holiday administration and cancellation policy. See section 8, module 6 in [the brief](../REQUIREMENTS.md).
