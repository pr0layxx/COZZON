# Businesses

Owner invites an existing verified email. Membership checks scope billing data. Approval is configurable.

## Data and implementation

[Business](../DATA_DICTIONARY.md#business), [Member](../DATA_DICTIONARY.md#member), [Address](../DATA_DICTIONARY.md#address), [Document](../DATA_DICTIONARY.md#document)

```mermaid
erDiagram
Business ||--o{ Member : business
Business ||--o{ Address : business
Business ||--o{ Document : business
```

[identity.routes](../../src/identity.routes.ts), [auth](../../src/auth.ts)

## Access

- GET /me — user
- POST /businesses — user
- POST /members — user
- POST /addresses — user
- GET /addresses — user
- POST /admin/business — customers

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Data export, anonymization, document workflow and richer membership permissions. See section 8, module 4 in [the brief](../REQUIREMENTS.md).
