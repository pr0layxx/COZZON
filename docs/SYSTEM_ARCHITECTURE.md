# Single supplier modular monolith

```mermaid
flowchart LR
 Storefront --> Express
 Operations --> Express
 Express --> Validation --> Controller --> Services --> Repositories --> Prisma --> MySQL
 MySQL --> Outbox --> BullMQ --> Worker --> Providers
 Express --> Redis
```

Identity owns sessions and memberships. Catalog owns variants and pricing policy. Commerce freezes a snapshot and reserves stock in one transaction. Operations consumes confirmed quantities. CRM owns appointments independently of accounts. Finance owns provider receipts and issued records. Workers share the schema and never depend on API process memory.
Versioned JSON under /api/v1, bearer sessions, opaque identifiers. Authenticated business writes require membership or explicit staff capability. Commands return success/data or error/code and requestId.
