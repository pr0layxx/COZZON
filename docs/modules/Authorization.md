# Authorization

Sessions resolve current grants and activation on every request. Role changes revoke sessions. Only wildcard staff can assign roles.

## Data and implementation

[Role](../DATA_DICTIONARY.md#role), [User](../DATA_DICTIONARY.md#user), [Department](../DATA_DICTIONARY.md#department), [Audit](../DATA_DICTIONARY.md#audit)

```mermaid
erDiagram
Role |o--o{ User : role
Department |o--o{ User : department
User ||--o{ Audit : actor
```

[auth](../../src/auth.ts), [identity.routes](../../src/identity.routes.ts)

## Access

- POST /admin/roles — *
- POST /admin/users — *

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Invitations, department operations and complete resource-level staff restrictions. See section 8, module 3 in [the brief](../REQUIREMENTS.md).
