# Authentication

Argon2id passwords and 10-minute JWTs. Rotation stores only the new digest and revokes a family on reuse. Email codes expire in five minutes with five attempts.

## Data and implementation

[User](../DATA_DICTIONARY.md#user), [Session](../DATA_DICTIONARY.md#session), [Challenge](../DATA_DICTIONARY.md#challenge)

```mermaid
erDiagram
User ||--o{ Session : user
```

[auth](../../src/auth.ts), [identity.routes](../../src/identity.routes.ts)

## Access

- POST /auth/register — public
- POST /auth/login — public
- POST /auth/refresh — public
- POST /auth/challenge — public
- POST /auth/reset — public
- POST /auth/verify — user
- GET /sessions — user
- POST /auth/logout — user
- POST /auth/password — user

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Staff recovery, OAuth flag and more abuse tests. See section 8, module 2 in [the brief](../REQUIREMENTS.md).
