# Operational flows

## Identity and access

```mermaid
flowchart LR
  Password --> Argon2id --> Staff{Staff}
  Staff -->|yes| Challenge --> Session
  Staff -->|no| Session
  Session --> JWT --> Active{Session active}
  Active -->|yes| Permission --> Membership --> Service
  Active -->|no| Reject
  Refresh --> Rotation --> Session
  Rotation -->|reuse| RevokeFamily
```

Staff permissions and membership depend on the route. See OpenAPI summaries. Revocation is checked per request.

## Customer journey

```mermaid
flowchart LR
  Browse --> Cart --> Business --> Preview --> Reserve --> Payment --> Dispatch --> Delivery --> Claim
  Browse --> Consultation --> Lead --> ManualOrder --> Payment
```

## Checkout and capture

```mermaid
sequenceDiagram
 participant C as Buyer
 participant A as API
 participant M as MySQL
 participant R as Razorpay
 C->>A: Preview quantities
 A->>M: Load contract, tiers, effective tax and stock
 A-->>C: Totals and version
 C->>A: Submit version and request key
 A->>M: Atomic replay check, reprice, reserve, order and expiry
 A-->>C: Order ID
 C->>A: Initiate payment
 A->>M: Claim sending state
 A->>R: Create provider order
 A->>M: Save reference or mark uncertain
 R->>A: Signed captured event
 A->>A: Verify signature against body
 A->>M: Deduplicate, validate amount and order
 alt Eligible and in time
 A->>M: Debit stock, ledger and confirm
 else Late or unexpected
 A->>M: Record review case
 end
```

```mermaid
stateDiagram-v2
 [*] --> PENDING
 PENDING --> CONFIRMED: captured
 PENDING --> CANCELLED: cancellation or timeout
 CONFIRMED --> PARTIAL: first partial dispatch
 CONFIRMED --> SHIPPED: full dispatch
 PARTIAL --> SHIPPED: remaining dispatch
 SHIPPED --> DELIVERED: all items delivered
```

PARTIAL, SHIPPED and DELIVERED belong to the separate fulfilment field. Confirmed stock is deducted immediately. Shipping charges are configured separately from advisory courier rates.

## Booking and CRM

```mermaid
sequenceDiagram
 Guest->>API: Mobile challenge and slot
 API->>MySQL: Consume OTP
 API->>MySQL: Serializable availability and staff lock
 API->>MySQL: Create lead, appointment and reminders
 API-->>Guest: Private management token
 Guest->>API: Manage booking
 API->>MySQL: Cancel or allocate again
 Worker->>MySQL: Recheck assignment and time before dispatch
```

CRM supports independent stage updates. There is no enforced stage transition graph yet. A valid code is consumed even if a booking subsequently loses a race.

## Claims

```mermaid
flowchart LR
 Delivered --> Eligible --> Submitted
 Submitted --> Rejected --> ReleaseQuantity
 Submitted --> Approved
 Approved --> Replacement
 Approved --> RefundPending --> Refunded
 RefundPending --> ManualReview
```

## Runtime and recovery

```mermaid
flowchart TD
  CI --> Checks --> Image --> Smoke --> Coverage --> Staging --> Approval --> Production
  Nginx --> Express --> MySQL
  MySQL --> Poller --> BullMQ --> Worker --> SMTP
  Worker --> SMS
  MySQL --> Dump --> Offsite --> Restore --> Reconciliation
```

Deployment and off-site recovery are target procedures. See DEPLOYMENT_GUIDE for prerequisites.
