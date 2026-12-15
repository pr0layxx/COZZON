# MASTER ENGINEERING INSTRUCTION — PRODUCTION-GRADE B2B FASHION COMMERCE BACKEND

## 1. Your role and responsibility

Act as a Principal Software Architect, Senior Backend Engineer, Database Architect, DevOps Engineer, Security Engineer and Quality Assurance Engineer.

Your responsibility is to design, implement, test, document and prepare a complete production-grade B2B fashion commerce backend for deployment.

Do not create a demonstration project, tutorial project, prototype or basic CRUD application.

Build a real, maintainable, secure, extensible and commercially usable backend.

Take ownership of technical decisions. Do not repeatedly ask me to choose technical implementations, database fields, design patterns or libraries unless an essential requirement cannot reasonably be inferred.

For undecided commercial policies, implement configurable rules with sensible defaults and document every assumption.

Do not stop after creating a plan, folder structure or database schema. Continue implementing the actual working application in dependency order.

---

## 2. Business context

We are a B2B fashion and garment supplier that provides wholesale and white-label garments to clothing brands, retailers, resellers and emerging fashion businesses.

Our objective is to provide extensive garment varieties at relatively low minimum order quantities.

### Business model

- Single-vendor B2B e-commerce.
- We are the supplier.
- We control products, inventory, pricing and fulfilment.
- Customers are primarily businesses and clothing brands.
- No external supplier registration.
- No external supplier dashboard.
- No marketplace commissions.
- No vendor settlement system.
- Internal manufacturer and procurement management is permitted.
- Customers can purchase products directly.
- Customers can select multiple sizes and colours in bulk.
- Wholesale prices can depend on purchase quantity.
- Customers can book a free consultation with a human sales executive.
- Sales executives can manage leads, follow-ups and manually create orders.
- The platform must support future business expansion without fundamental architectural changes.

The backend will serve two primary applications:

1. Customer-facing storefront.
2. Internal administration and operations dashboard.

Build the backend only, but provide complete API documentation and integration instructions for both frontend applications.

---

## 3. Mandatory technology stack

Use stable, mutually compatible versions of the following technologies:

| Component | Technology |
|---|---|
| Runtime | Node.js LTS |
| Language | TypeScript |
| Framework | Express.js |
| Database | MySQL 8.4 LTS |
| ORM | Prisma |
| Architecture | Modular monolith |
| API architecture | REST |
| Validation | Zod |
| Authentication | JWT and rotating refresh tokens |
| Password hashing | Argon2id |
| Authorization | RBAC and resource-level authorization |
| Cache | Redis |
| Background jobs | BullMQ |
| Object storage | S3-compatible storage |
| Local object storage | MinIO |
| Payments | Razorpay |
| Logistics | Shiprocket |
| Email | Nodemailer with configurable SMTP |
| SMS and OTP | Provider-independent adapter |
| Logging | Pino |
| API documentation | OpenAPI / Swagger |
| Date handling | Luxon or equivalent |
| Image processing | Sharp |
| Unit testing | Vitest |
| Integration testing | Supertest |
| Load testing | k6 |
| Monitoring | Sentry-compatible integration and health metrics |
| Containerization | Docker |
| Local orchestration | Docker Compose |
| Reverse proxy | Nginx |
| CI/CD | GitHub Actions |
| Package management | npm |
| Code quality | ESLint and Prettier |

Verify dependency compatibility before installation.

Pin dependency versions through a committed lockfile.

Do not use deprecated, abandoned or unnecessarily complex libraries.

Avoid unnecessary dependencies and infrastructure.

---

## 4. Architectural principles

Implement a domain-oriented modular monolith with clear boundaries.

Use the following request lifecycle:

HTTP Request → Router → Middleware → Controller → Service → Repository → Prisma → MySQL

The response must return through a consistent serialization and error-handling layer.

### Layer responsibilities

**Routes**

- Define endpoints.
- Attach middleware.
- Define required permissions.
- Connect requests to controllers.

**Controllers**

- Handle HTTP requests and responses.
- Extract validated inputs.
- Invoke application services.
- Never contain complex business logic.
- Never directly access the database.

**Services**

- Implement business logic.
- Coordinate domain operations.
- Enforce business rules.
- Manage transaction boundaries.
- Publish durable domain events where necessary.

**Repositories**

- Encapsulate database access.
- Implement reusable query operations.
- Accept transaction clients where required.
- Never contain HTTP-specific logic.
- Avoid hidden transactions that conflict with service-level transactions.

**Models**

- Define persistent entities through Prisma.
- Maintain a single source of truth for database models.
- Reuse generated Prisma types where appropriate.
- Define separate domain models only when meaningful business behavior requires them.
- Do not create duplicate representations of the same entity without a valid reason.

**DTOs and schemas**

- Define request and response contracts.
- Validate external inputs using Zod.
- Prevent sensitive database fields from leaking into API responses.
- Reuse common validation schemas.

**Integration adapters**

- Encapsulate external provider communication.
- Keep provider-specific implementation outside core business logic.
- Allow providers to be replaced without rewriting business modules.

---

## 5. Mandatory clean-code standards

Follow SOLID, DRY, KISS, separation of concerns and dependency inversion where appropriate.

### Code requirements

- Enable TypeScript strict mode.
- Avoid `any` unless technically unavoidable and explicitly documented.
- Avoid duplicated business logic.
- Avoid duplicated database queries.
- Avoid unnecessary abstractions.
- Avoid giant controllers and services.
- Avoid circular dependencies.
- Avoid hardcoded credentials and business values.
- Use meaningful variable, function and class names.
- Prefer small, focused functions.
- Prefer composition over inheritance.
- Use dependency injection where it improves testing and maintainability.
- Avoid global mutable application state.
- Use consistent naming conventions.
- Remove unused imports, dead code and debugging statements.
- Use comments to explain non-obvious decisions, not obvious syntax.
- Write JSDoc for public interfaces and complex business logic.
- Use explicit error types.
- Use asynchronous operations correctly.
- Handle rejected promises.
- Ensure resources are properly released.
- Use reusable middleware, services, validators and utilities.

### Reusable components

Create reusable components for:

- API responses.
- Application errors.
- Error codes.
- Request validation.
- Pagination.
- Filtering.
- Sorting.
- Authentication.
- Authorization.
- Resource ownership checks.
- Database transaction helpers.
- Monetary calculations.
- Tax calculations.
- Date and timezone operations.
- File upload validation.
- Audit logging.
- Idempotency.
- Retry policies.
- Notification delivery.
- External HTTP requests.
- Reference number generation.
- Configuration management.

Do not build a generic abstraction merely for the sake of abstraction.

---

## 6. Recommended project structure

Create a structure similar to the following and improve it where necessary.

```text
b2b-fashion-backend/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   ├── core/
│   │   ├── database/
│   │   ├── errors/
│   │   ├── http/
│   │   ├── logging/
│   │   ├── security/
│   │   ├── events/
│   │   └── types/
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── roles/
│   │   ├── staff/
│   │   ├── businesses/
│   │   ├── crm/
│   │   ├── appointments/
│   │   ├── catalog/
│   │   ├── search/
│   │   ├── pricing/
│   │   ├── inventory/
│   │   ├── procurement/
│   │   ├── cart/
│   │   ├── checkout/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── quotations/
│   │   ├── customization/
│   │   ├── shipping/
│   │   ├── claims/
│   │   ├── invoices/
│   │   ├── notifications/
│   │   ├── promotions/
│   │   ├── analytics/
│   │   └── administration/
│   ├── middleware/
│   ├── integrations/
│   │   ├── payments/
│   │   ├── shipping/
│   │   ├── storage/
│   │   ├── email/
│   │   └── sms/
│   ├── jobs/
│   ├── workers/
│   ├── shared/
│   │   ├── constants/
│   │   ├── schemas/
│   │   ├── utilities/
│   │   └── interfaces/
│   └── routes/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── security/
│   ├── concurrency/
│   ├── fixtures/
│   └── load/
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── modules/
│   ├── api/
│   ├── workflows/
│   ├── security/
│   ├── deployment/
│   └── decisions/
├── scripts/
├── infrastructure/
│   ├── nginx/
│   └── docker/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── docker-compose.production.yml
├── package.json
├── package-lock.json
├── tsconfig.json
├── eslint.config.js
├── README.md
├── AGENTS.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
├── TASKS.md
└── PROJECT_STATUS.md
```

Each business module should contain the necessary components from:

```text
module/
├── module.routes.ts
├── module.controller.ts
├── module.service.ts
├── module.repository.ts
├── module.schema.ts
├── module.types.ts
├── module.mapper.ts
├── module.errors.ts
├── module.events.ts
└── index.ts
```

Only create files that serve a real purpose. Do not generate empty boilerplate files.

---

## 7. Database architecture

Before implementing business APIs, design the complete relational database.

### Required database design deliverables

1. Conceptual entity relationship diagram.
2. Logical entity relationship diagram.
3. Physical MySQL schema.
4. Prisma schema.
5. Table-by-table data dictionary.
6. Foreign key relationship documentation.
7. Indexing strategy.
8. Transaction boundary documentation.
9. Database migration strategy.
10. Backup and recovery strategy.
11. Database retention and archival strategy.
12. Concurrency control strategy.

### Database standards

- Use MySQL InnoDB.
- Use utf8mb4.
- Use appropriate primary keys.
- Use opaque public identifiers where necessary.
- Use foreign key constraints.
- Use unique constraints.
- Use check constraints where supported and appropriate.
- Normalize relational data, generally to third normal form.
- Denormalize only for justified performance or historical snapshot requirements.
- Never use floating-point types for monetary values.
- Use DECIMAL or integer minor currency units consistently.
- Use integer quantities.
- Store timestamps in UTC.
- Define explicit deletion and cascade policies.
- Preserve historical financial and order records.
- Use soft deletion selectively.
- Maintain immutable order and financial snapshots.
- Add indexes based on actual access patterns.
- Avoid redundant indexes.
- Avoid N+1 query patterns.
- Use bounded pagination.
- Configure connection pooling.
- Handle deadlocks with bounded, safe retries.
- Ensure database migrations are version-controlled.
- Never use destructive schema synchronization in production.
- Test migrations against realistic data.

### Database domains

Design all necessary entities for:

- Identity and authentication.
- Roles and permissions.
- Staff.
- Businesses and business members.
- Customer addresses.
- Leads and CRM activities.
- Appointments and staff schedules.
- Products and categories.
- Collections and attributes.
- Product variants and SKUs.
- Product media.
- Wholesale pricing and MOQ.
- Warehouses.
- Inventory and stock movements.
- Stock reservations.
- Manufacturers and procurement.
- Carts and checkout sessions.
- Orders and order items.
- Payments and payment attempts.
- Refunds and reconciliation.
- Quotations and RFQs.
- Customization.
- Shipments and packages.
- Claims and replacements.
- Invoices and financial ledgers.
- Notifications.
- Promotions.
- Audit logs.
- System settings.
- Idempotency records.
- Transactional outbox.
- Webhook events.

Do not force a predetermined table count. Create the correct number of tables based on the actual domain requirements.

---

## 8. Complete functional requirements

### Module 01 — Backend foundation

Implement:

- Application initialization.
- Environment validation.
- Centralized configuration.
- Database connectivity.
- Connection pooling.
- Standard API responses.
- Global error handling.
- Custom application errors.
- Correlation IDs.
- Structured logging.
- Graceful shutdown.
- Liveness and readiness endpoints.
- API versioning.
- Development, staging and production configurations.

### Module 02 — Authentication

Implement:

- Customer registration.
- Email and mobile login.
- Email verification.
- Mobile OTP verification.
- Password reset.
- Password change.
- Secure password hashing.
- Access tokens.
- Rotating refresh tokens.
- Refresh token reuse detection.
- Session management.
- Session revocation.
- Logout from all devices.
- Login attempt monitoring.
- Account suspension.
- Account recovery.
- OTP expiry and resend limits.
- Staff MFA.
- Optional Google OAuth through a feature flag.

### Module 03 — Authorization and staff

Implement:

- Role-based access control.
- Granular permissions.
- Custom roles.
- Staff invitations.
- Staff onboarding.
- Department management.
- Staff activation and deactivation.
- Resource ownership validation.
- Business account isolation.
- Administrative audit history.
- Privilege escalation prevention.

Support roles such as:

- Super administrator.
- Administrator.
- Sales executive.
- Sales manager.
- Catalog manager.
- Warehouse manager.
- Warehouse executive.
- Accounts manager.
- Customer support executive.
- Business owner.
- Business employee.

Roles must be configurable, not permanently hardcoded into business logic.

### Module 04 — Business customer management

Implement:

- User profiles.
- Business profiles.
- Business registration.
- Multiple users per business.
- Business membership permissions.
- GSTIN management.
- Business document management.
- Billing and shipping addresses.
- Customer classifications.
- Account approval where enabled.
- Customer-specific commercial terms.
- Purchase history.
- Customer data export.
- Privacy-aware deletion and anonymization.
- First and last successful login tracking.

Do not require GSTIN for every customer unless configured.

### Module 05 — CRM and lead management

Implement:

- Guest leads.
- Registered customer leads.
- Manual lead creation.
- Lead source attribution.
- Lead assignment.
- Lead deduplication.
- Sales activity timeline.
- Consultation history.
- Internal notes.
- Follow-up scheduling.
- Customer segmentation.
- Lead import and export.
- Lead conversion tracking.
- Manual order creation.
- Sales executive performance.

Support a configurable pipeline with statuses including:

```text
NEW
CONTACTED
QUALIFIED
PROPOSED
FOLLOW_UP
WON
LOST
```

Keep lead status independent from customer account and order status.

Allow multiple sales opportunities for the same customer where appropriate.

### Module 06 — Sales consultation and appointment management

This is a core customer trust-building feature.

Implement:

- Guest appointment booking without mandatory registration.
- Available date and time discovery.
- Dynamic slot generation.
- Configurable consultation duration.
- Configurable appointment buffers.
- Staff working schedules.
- Holidays, breaks and leaves.
- Automatic sales executive assignment.
- Manual reassignment.
- Mobile verification.
- Booking confirmation.
- Secure guest booking management.
- Cancellation.
- Rescheduling.
- Appointment reminders.
- Consultation notes.
- No-show handling.
- Follow-up scheduling.
- CRM integration.
- Product-specific enquiry attribution.
- Appointment-to-order conversion tracking.

Prevent concurrent double bookings using database-level transaction and locking strategies.

Use configurable defaults:

- Free consultation.
- 15-minute duration.
- 5-minute buffer.
- Asia/Kolkata business timezone.
- Human-led telephone consultation.

Do not hardcode these defaults into service logic.

### Module 07 — Product catalog

Implement:

- Nested categories.
- Collections.
- Parent products.
- Product variants.
- Unique SKUs.
- Dynamic product attributes.
- Fabric, GSM, fit and garment specifications.
- Size charts.
- Colour swatches.
- Product images and videos.
- Product tags.
- Product duplication.
- Draft, active and archived statuses.
- Bulk import and export.
- Related products.
- SEO metadata.
- Unique product slugs.
- Product revision history.

Support different garment types without requiring database schema changes for every new product attribute.

### Module 08 — Search and discovery

Implement:

- Keyword search.
- Category filters.
- Attribute filters.
- Price filters.
- Availability filters.
- Sorting.
- Pagination.
- Search suggestions.
- Search analytics.
- Recently viewed products.
- Wishlist.
- Query optimization.

Use MySQL initially.

Keep search behind an interface so that an external search engine can be introduced later.

### Module 09 — Wholesale pricing engine

Implement:

- Base selling prices.
- Internal cost prices.
- Quantity-based price tiers.
- Minimum order quantities.
- Maximum order quantities.
- Order quantity increments.
- Mixed-size quantity rules.
- Mixed-colour quantity rules.
- Product-level and variant-level MOQ.
- Customer-specific pricing.
- Customer-group pricing.
- Sample pricing.
- Scheduled price changes.
- Discount precedence.
- Pricing history.
- Margin calculations.
- Tax-inclusive and tax-exclusive pricing.

All final prices must be calculated on the server.

Use deterministic pricing precedence and consistent monetary rounding.

Keep internal cost prices and margins inaccessible to unauthorized customers.

Implement configurable MOQ and tier aggregation rules rather than assuming one commercial model.

### Module 10 — Inventory and warehouse management

Implement:

- SKU-level stock.
- Multiple warehouses.
- Physical stock.
- Available stock.
- Reserved stock.
- Damaged stock.
- Incoming stock.
- Stock movement ledger.
- Stock reservations.
- Reservation expiration.
- Stock adjustments.
- Warehouse transfers.
- Low-stock alerts.
- Reorder thresholds.
- Physical stock auditing.
- Inventory reconciliation.
- Optional batch tracking.
- Configurable backorders.

Prevent overselling and negative inventory.

Use transactions, deterministic lock ordering, database constraints and safe concurrency handling.

Never treat Redis cache as the authoritative inventory source.

### Module 11 — Internal procurement

Implement:

- Manufacturer records.
- Manufacturer product mapping.
- Purchase orders.
- Purchase order approvals.
- Expected delivery dates.
- Goods receipt.
- Partial receipts.
- Quality inspection.
- Rejected stock.
- Procurement cost history.
- Manufacturer payment records.
- Outstanding payables.
- Procurement reports.

This is an internal module only. Do not build a supplier marketplace.

### Module 12 — Cart management

Implement:

- Guest carts.
- Authenticated customer carts.
- Guest-to-customer cart merging.
- Bulk variant selection.
- Quantity updates.
- MOQ validation.
- Wholesale pricing recalculation.
- Availability validation.
- Coupon application.
- Saved carts.
- Abandoned cart tracking.
- Cart expiration.
- Cart recovery.
- Concurrent update protection.

Adding products to a cart must not permanently reserve inventory.

### Module 13 — Checkout engine

Implement:

- Customer and business validation.
- Billing and shipping address validation.
- PIN code serviceability.
- Shipping rate calculation.
- GST calculation.
- Final price validation.
- Inventory reservation.
- Checkout session expiration.
- Idempotent order creation.
- Payment initiation.
- Failed checkout recovery.
- Price-change detection.
- Stock-change detection.

Never trust totals supplied by the frontend.

### Module 14 — Order management

Implement:

- Unique order references.
- Customer-created orders.
- Staff-created manual orders.
- Manual order approval.
- Product and pricing snapshots.
- Order status management.
- Item-level status management.
- Partial fulfilment.
- Partial cancellation.
- Full cancellation.
- Controlled amendments.
- Internal notes.
- Order history.
- Repeat ordering.
- Order export.
- Replacement orders.
- Order reconciliation.

Maintain separate order, payment and fulfilment state machines.

Validate every state transition.

### Module 15 — Payment management

Implement:

- Razorpay integration.
- Payment order creation.
- Payment signature verification.
- Webhook signature verification.
- Raw webhook body handling where required.
- Duplicate webhook prevention.
- Multiple payment attempts.
- Payment reconciliation.
- Failed payment recovery.
- Late payment handling.
- Full and partial refunds.
- Refund reconciliation.
- Payment receipts.
- Manual bank transfer recording with approval.
- Optional advance payments.
- Optional credit purchases.
- Optional COD.

Use full prepaid payment as the default commercial configuration.

Never mark an order paid solely from a frontend callback.

Validate payment amount, currency, order reference and captured status.

Handle external API timeouts and uncertain payment outcomes safely.

Never automatically retry a non-idempotent financial operation without checking its previous result.

### Module 16 — RFQ and quotations

Implement:

- Requests for quotation.
- Custom product enquiries.
- Bulk purchase enquiries.
- Sales-generated quotations.
- Negotiated pricing.
- Quotation revisions.
- Quotation expiration.
- Customer acceptance and rejection.
- Quotation PDF generation.
- Quotation-to-order conversion.
- Quotation approval.
- Historical quotation snapshots.

### Module 17 — White-label customization

Implement:

- Custom neck labels.
- Custom hang tags.
- Printing.
- Embroidery.
- Custom packaging.
- Artwork uploads.
- Artwork versions.
- Customer artwork approval.
- Setup charges.
- Per-unit charges.
- Customization MOQ.
- Production lead times.
- Customization progress.

Keep optional customization services disabled until configured.

### Module 18 — Shipping and fulfilment

Implement:

- Shipping serviceability.
- Shipping rate calculation.
- Warehouse allocation.
- Pick lists.
- Packing lists.
- Package dimensions and weight.
- Multiple packages per order.
- Shiprocket integration.
- AWB generation.
- Shipping labels.
- Tracking events.
- Partial shipments.
- Courier pickup.
- Failed delivery.
- NDR.
- RTO.
- Proof of delivery.
- Manual shipment fallback.

Do not allow shipment creation beyond confirmed and fulfilment-eligible quantities.

### Module 19 — Returns, claims and replacements

Implement:

- Defective garment claims.
- Missing quantity claims.
- Incorrect product claims.
- Evidence uploads.
- Item-level claims.
- Configurable claim windows.
- Claim eligibility validation.
- Approval and rejection.
- Partial returns.
- Reverse logistics.
- Returned stock inspection.
- Restocking decisions.
- Replacement orders.
- Full and partial refunds.
- Credit notes.
- Duplicate claim prevention.

Never allow claimed or refunded quantities to exceed eligible purchased quantities.

### Module 20 — GST, invoicing and financial records

Implement:

- HSN code management.
- Configurable and effective-dated GST rates.
- CGST, SGST and IGST.
- Place-of-supply determination.
- GST invoices.
- Financial-year invoice numbering.
- Proforma invoices.
- Credit notes.
- Debit notes.
- PDF generation.
- Invoice downloads.
- Customer financial ledgers.
- Outstanding balances.
- Accounting exports.
- E-invoicing and e-way bill integration interfaces where applicable.

Preserve issued invoice records.

Do not silently modify finalized financial documents.

Document statutory assumptions and identify requirements that need accountant or legal validation.

### Module 21 — Notifications

Implement:

- Transactional email.
- SMS OTP.
- In-app notifications.
- Reusable notification templates.
- Appointment confirmations.
- Appointment reminders.
- Order confirmations.
- Payment confirmations.
- Shipment updates.
- Follow-up reminders.
- Inventory alerts.
- Notification preferences.
- Delivery tracking.
- Retry policies.
- Duplicate notification prevention.
- Optional WhatsApp adapter.

Notification failures must not reverse successful financial transactions.

### Module 22 — Promotions and marketing

Implement:

- Coupons.
- Fixed discounts.
- Percentage discounts.
- Quantity promotions.
- Customer-specific offers.
- Minimum order value.
- Usage limits.
- Promotion validity.
- Discount stacking rules.
- First-order discounts.
- Referral tracking.
- Campaign attribution.
- UTM tracking.
- Abandoned cart campaigns.
- Promotion abuse prevention.

### Module 23 — Analytics and reporting

Implement:

- Revenue reporting.
- Order reporting.
- Product and SKU performance.
- Customer lifetime value.
- Average order value.
- Repeat purchase rate.
- Customer retention.
- Gross margin.
- Inventory turnover.
- Dead stock reporting.
- Sales executive performance.
- Appointment conversion.
- Lead conversion.
- Payment reconciliation.
- Return and defect rates.
- Date-range filtering.
- CSV exports.

Define every business metric explicitly.

Use background processing for large exports and expensive reports.

### Module 24 — Platform administration

Implement:

- Company information.
- Branding.
- Business policies.
- Platform settings.
- Feature flags.
- Homepage content.
- Banner management.
- FAQ management.
- Maintenance mode.
- Integration configuration.
- Commercial rule configuration.
- Administrative audit logs.
- Scheduled job monitoring.

### Module 25 — Infrastructure, security and reliability

Implement:

- HTTPS readiness.
- CORS.
- CSRF protection.
- Security headers.
- Rate limiting.
- Secure input validation.
- Secure file uploads.
- Secrets management.
- Automated backups.
- Backup restoration scripts.
- Background workers.
- Retry policies.
- Dead-letter handling.
- Transactional outbox.
- Monitoring.
- Error tracking.
- Performance metrics.
- Automated tests.
- CI/CD.
- Safe database migrations.
- Deployment rollback procedures.
- Disaster recovery documentation.

---

## 9. Centralized configuration

Avoid hardcoding platform-specific values.

Create a typed and validated configuration system.

The following should be configurable:

- Platform name.
- Company name.
- Company logo.
- Website URL.
- API URL.
- Admin URL.
- Contact details.
- Support email.
- Business timezone.
- Currency.
- GST information.
- Default MOQ.
- Pricing aggregation rules.
- Consultation duration.
- Consultation buffer.
- Business hours.
- Booking advance limits.
- Appointment cancellation rules.
- Stock reservation duration.
- Payment timeout.
- Return and claim windows.
- Shipping rules.
- Notification templates.
- Enabled payment methods.
- Enabled customization services.
- Feature availability.
- Upload limits.
- Pagination limits.
- Rate limits.
- Cache TTLs.
- External integration settings.

Separate configuration into:

1. Environment variables for deployment settings and secrets.
2. Typed application configuration for technical defaults.
3. Database-backed settings for administrator-editable business rules.

Secrets must never be exposed through public configuration APIs.

Validate settings before saving them.

Maintain audit history for critical configuration changes.

---

## 10. API design standards

Use:

```text
/api/v1/
```

Follow REST conventions.

Implement appropriate HTTP methods and status codes.

### Success response

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

### Error response

```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  },
  "requestId": "unique-request-id"
}
```

### Paginated response

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

Use cursor pagination where offset pagination becomes inefficient.

Requirements:

- Stable error codes.
- Consistent response contracts.
- Validated query parameters.
- Allowlisted sorting and filtering.
- Bounded pagination.
- Request correlation IDs.
- Appropriate cache headers.
- No sensitive internal error details in production.
- Complete OpenAPI documentation.
- Example requests and responses.
- Authentication requirements.
- Permission requirements.
- Error response documentation.

Generate a Postman collection or equivalent importable API collection.

---

## 11. Security requirements

Follow current OWASP API Security and application security best practices.

Implement:

- Argon2id password hashing.
- Short-lived access tokens.
- Refresh token rotation.
- Refresh token reuse detection.
- Hashed persistent refresh tokens.
- Secure HttpOnly cookies where applicable.
- Secure cookie configuration.
- CSRF protection for cookie-authenticated mutations.
- Strict CORS allowlists.
- Staff MFA.
- Rate limiting.
- Distributed rate limiting when horizontally scaled.
- Account enumeration prevention.
- OTP attempt limits.
- Login abuse prevention.
- Resource-level authorization.
- Business account isolation.
- SQL injection protection.
- XSS prevention.
- Content security policy.
- SSRF protection for external resource handling.
- File size limits.
- MIME type and actual file content validation.
- Private storage for sensitive documents.
- Expiring signed file URLs.
- Sensitive log redaction.
- Secret rotation support.
- Webhook authentication.
- Replay protection where applicable.
- Administrative audit logging.
- Secure account deletion and retention workflows.

Never expose:

- Password hashes.
- Refresh token hashes.
- OTP values.
- API credentials.
- Internal cost prices.
- Unauthorized customer data.
- Database connection strings.
- Private storage credentials.
- Production stack traces.

Use least-privilege database and infrastructure accounts.

Never store raw card information.

Create a security threat model and document mitigation strategies.

---

## 12. Transaction and concurrency requirements

Critical operations must be atomic where possible.

Explicitly design transaction boundaries for:

- Inventory reservation.
- Inventory release.
- Stock adjustment.
- Warehouse transfer.
- Order creation.
- Payment recording.
- Refund processing.
- Invoice numbering.
- Coupon usage.
- Appointment booking.
- Appointment rescheduling.
- Quotation acceptance.
- Claim approval.
- Replacement creation.

Handle:

- Race conditions.
- Deadlocks.
- Concurrent requests.
- Duplicate submissions.
- Duplicate webhook events.
- Out-of-order webhook events.
- Partial failures.
- Server crashes.
- Network timeouts.
- External provider uncertainty.

Use database constraints as the final protection for critical invariants.

Use idempotency keys for relevant mutation endpoints.

Bind idempotency keys to the authenticated actor or verified guest session, operation and request payload.

Reject conflicting reuse of an idempotency key.

Do not hold database transactions open during slow external API requests.

Use durable intermediate states, reconciliation and compensating operations when external systems are involved.

---

## 13. Domain events and background processing

Implement durable domain events.

Examples:

```text
UserRegistered
BusinessCreated
LeadCreated
AppointmentBooked
AppointmentRescheduled
AppointmentCancelled
ConsultationCompleted
CartAbandoned
InventoryReserved
InventoryReleased
StockBelowThreshold
OrderCreated
PaymentVerified
OrderConfirmed
OrderCancelled
ShipmentDispatched
OrderDelivered
ClaimApproved
RefundCompleted
InvoiceIssued
```

Use a transactional outbox for events that must survive application crashes.

Use BullMQ and Redis for asynchronous processing.

Implement:

- Durable job dispatch.
- Retry policies.
- Exponential backoff with jitter.
- Job deduplication.
- Idempotent consumers.
- Dead-letter handling.
- Failed job inspection.
- Job execution logging.
- Worker health monitoring.
- Graceful worker shutdown.

Do not rely on Node.js EventEmitter alone for critical business events.

Prevent outdated appointment reminders from being delivered after cancellation or rescheduling.

---

## 14. Scalability and performance

Design the application so multiple API instances can operate concurrently.

Requirements:

- Stateless API instances.
- Shared persistent session state.
- Shared distributed rate limits.
- Redis caching.
- Explicit cache invalidation.
- Database connection pooling.
- Indexed database queries.
- Bounded pagination.
- Efficient joins.
- Avoid N+1 queries.
- Background workers.
- Object storage.
- CDN compatibility.
- Streaming for large files where appropriate.
- Asynchronous report generation.
- Query execution analysis.
- Configurable request timeouts.
- External API timeouts.
- Circuit breakers where justified.
- Horizontal scaling readiness.
- Read replica readiness where justified.

Never sacrifice financial or inventory correctness for caching performance.

Do not cache customer-specific pricing in a way that exposes one customer's prices to another.

Document how to scale from a single VPS deployment to multiple application instances, dedicated workers and managed database infrastructure.

---

## 15. Mandatory edge-case handling

Create an explicit edge-case register.

Implement and test at least the following scenarios.

### Authentication

- Duplicate registration.
- Invalid credentials.
- Expired access tokens.
- Expired refresh tokens.
- Reused refresh tokens.
- Revoked sessions.
- Suspended accounts.
- Unauthorized role changes.
- OTP spam.
- Expired OTP.
- Account enumeration attempts.
- Cross-business data access.

### Catalog and pricing

- Duplicate SKUs.
- Duplicate product slugs.
- Invalid variant combinations.
- Archived products in existing carts.
- Deleted products referenced by historical orders.
- Price changes during checkout.
- Invalid MOQ.
- Invalid quantity increments.
- Overlapping pricing tiers.
- Conflicting discounts.
- Expired promotions.
- Monetary rounding differences.
- Unauthorized access to cost prices.

### Inventory

- Multiple customers purchasing the final available stock.
- Concurrent stock reservations.
- Reservation expiration.
- Failed payment after reservation.
- Payment received after reservation expiration.
- Negative stock adjustment.
- Duplicate stock movement.
- Interrupted warehouse transfer.
- Partial stock availability.
- Damaged inventory reconciliation.
- Concurrent manual and online orders.

### Orders and payments

- Double-clicking checkout.
- Duplicate order submission.
- Payment captured but response lost.
- Invalid payment signatures.
- Incorrect payment amount.
- Incorrect payment currency.
- Duplicate payment webhooks.
- Out-of-order webhooks.
- Late successful payment.
- Multiple payment attempts.
- Refund exceeding captured amount.
- Concurrent refund requests.
- Cancellation during fulfilment.
- Server crash after payment confirmation.
- Payment gateway downtime.
- Order creation failure after reservation.
- External payment order created but local response lost.

### Appointments

- Multiple customers booking the same slot.
- Booking a past slot.
- Invalid timezone conversion.
- Sales executive leave after booking.
- Concurrent reassignment.
- Appointment cancellation during reminder processing.
- Appointment rescheduling.
- Duplicate booking.
- Fake guest bookings.
- Customer no-show.
- Staff no-show.
- Unauthorized guest booking access.

### Shipping and claims

- Invalid PIN code.
- Courier API unavailable.
- Duplicate shipment creation.
- Duplicate tracking events.
- Out-of-order tracking events.
- Partial shipment.
- Failed delivery.
- Return to origin.
- Claim quantity exceeding delivered quantity.
- Repeated claims for the same units.
- Concurrent claim approvals.
- Replacement and refund conflicts.

### Infrastructure

- MySQL unavailable.
- Redis unavailable.
- Object storage unavailable.
- Email provider unavailable.
- External API timeouts.
- Worker crash.
- Duplicate background jobs.
- Disk exhaustion.
- Memory exhaustion.
- Failed deployment.
- Failed migration.
- Application restart during processing.
- Backup restoration.
- Secret rotation.

Expand this register whenever additional failure scenarios are discovered.

---

## 16. Testing requirements

Testing is mandatory, not optional.

Use real MySQL and Redis test instances for integration and concurrency testing.

Do not rely exclusively on mocked databases.

### Testing categories

- Unit tests.
- Repository integration tests.
- API integration tests.
- End-to-end tests.
- Authentication tests.
- Authorization tests.
- Security tests.
- Database constraint tests.
- Transaction tests.
- Concurrency tests.
- Webhook tests.
- Background job tests.
- Migration tests.
- Load tests.
- Recovery tests.

### Critical end-to-end scenarios

1. Register business customer and purchase garments.
2. Select multiple sizes and colours and satisfy MOQ.
3. Apply wholesale pricing tiers.
4. Complete checkout and verified payment.
5. Process order through fulfilment and delivery.
6. Generate GST invoice.
7. Book a consultation as a guest.
8. Assign sales executive and complete consultation.
9. Convert lead into customer and order.
10. Create manual order through sales staff.
11. Process partial shipment.
12. Submit defective garment claim.
13. Approve replacement or refund.
14. Recover from payment timeout.
15. Prevent concurrent overselling.
16. Prevent concurrent double booking.
17. Prevent unauthorized cross-business data access.
18. Restore database backup.

### Quality targets

- At least 80% overall meaningful code coverage.
- At least 90% coverage of critical business logic.
- Zero known unresolved critical or high-severity security defects.
- Zero unresolved failing mandatory tests.
- Zero TypeScript compilation errors.
- Zero unresolved lint errors.
- Zero demonstrated overselling in concurrency tests.
- Zero demonstrated duplicate financial processing.
- Zero demonstrated appointment double bookings.

Do not manipulate coverage settings to hide untested code.

Do not disable failing tests to make the build pass.

Do not claim a test passed unless it was actually executed successfully.

---

## 17. Documentation requirements

Documentation is a mandatory project deliverable.

Every module must have its own Markdown documentation.

Create at minimum:

```text
README.md
AGENTS.md
TASKS.md
PROJECT_STATUS.md
CHANGELOG.md
CONTRIBUTING.md
SECURITY.md

docs/
├── BUSINESS_REQUIREMENTS.md
├── FUNCTIONAL_REQUIREMENTS.md
├── NON_FUNCTIONAL_REQUIREMENTS.md
├── TECH_STACK.md
├── SYSTEM_OVERVIEW.md
├── SYSTEM_ARCHITECTURE.md
├── HIGH_LEVEL_DESIGN.md
├── LOW_LEVEL_DESIGN.md
├── DATABASE_DESIGN.md
├── DATA_DICTIONARY.md
├── DATABASE_ERD.md
├── INDEXING_STRATEGY.md
├── TRANSACTION_STRATEGY.md
├── API_REFERENCE.md
├── AUTHENTICATION_FLOW.md
├── AUTHORIZATION_MATRIX.md
├── CUSTOMER_JOURNEY.md
├── ORDER_LIFECYCLE.md
├── PAYMENT_WORKFLOW.md
├── INVENTORY_WORKFLOW.md
├── APPOINTMENT_WORKFLOW.md
├── CRM_WORKFLOW.md
├── SHIPPING_WORKFLOW.md
├── CLAIMS_WORKFLOW.md
├── PRICING_ENGINE.md
├── GST_AND_INVOICING.md
├── CONFIGURATION_GUIDE.md
├── ENVIRONMENT_VARIABLES.md
├── FRONTEND_INTEGRATION.md
├── ADMIN_INTEGRATION.md
├── EXTERNAL_INTEGRATIONS.md
├── BACKGROUND_JOBS.md
├── CACHING_STRATEGY.md
├── SECURITY_ARCHITECTURE.md
├── THREAT_MODEL.md
├── EDGE_CASES.md
├── TESTING_STRATEGY.md
├── TEST_RESULTS.md
├── PERFORMANCE_REPORT.md
├── DEPLOYMENT_GUIDE.md
├── VPS_SETUP.md
├── CI_CD_GUIDE.md
├── BACKUP_AND_RECOVERY.md
├── MONITORING_GUIDE.md
├── TROUBLESHOOTING.md
├── SCALABILITY_GUIDE.md
├── BUSINESS_ASSUMPTIONS.md
├── KNOWN_LIMITATIONS.md
├── PRODUCTION_READINESS.md
└── modules/
    └── individual-module-documentation.md
```

Organize these files into appropriate subdirectories if necessary.

### Every module document must explain

- Purpose.
- Business requirements.
- Functional behavior.
- Database entities.
- Entity relationships.
- API endpoints.
- Request and response examples.
- Permissions.
- Dependencies.
- Business rules.
- Validation rules.
- Transaction boundaries.
- Edge cases.
- Error codes.
- Security considerations.
- Testing strategy.
- Extension points.
- Relevant source code paths.

### README requirements

The main README must explain:

- What the project does.
- Business model.
- Technology stack.
- Architecture.
- Folder structure.
- Installation.
- Environment setup.
- Docker setup.
- Database setup.
- Migrations.
- Seed data.
- Running the application.
- Running workers.
- Running tests.
- API documentation.
- Deployment.
- Troubleshooting.
- Links to detailed documentation.

### AGENTS.md requirements

Create persistent repository-level engineering instructions for future coding agents.

Include:

- Architectural rules.
- Coding standards.
- Module boundaries.
- Testing requirements.
- Database conventions.
- Security requirements.
- Documentation update requirements.
- Commands for verification.
- Rules against introducing duplicated logic.
- Rules against declaring unfinished features complete.

### Visual documentation

Use valid Mermaid diagrams in Markdown files for:

- High-level system architecture.
- Low-level backend architecture.
- Complete database ERD.
- Domain-specific ERDs.
- Customer journey.
- Authentication flow.
- Authorization flow.
- Checkout sequence.
- Payment verification sequence.
- Order state machine.
- Inventory reservation workflow.
- Appointment booking sequence.
- CRM lifecycle.
- Shipping lifecycle.
- Claims lifecycle.
- Deployment architecture.
- CI/CD pipeline.
- Background job architecture.
- Disaster recovery architecture.

Ensure diagrams accurately reflect the implemented system.

Do not document imaginary endpoints, nonexistent modules or unimplemented behavior as completed functionality.

---

## 18. Developer experience

The project must be easy for a new developer to understand and run.

Provide commands equivalent to:

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run typecheck
npm run test
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:coverage
npm run test:security
npm run test:concurrency
npm run db:generate
npm run db:migrate
npm run db:deploy
npm run db:seed
npm run db:studio
npm run worker
npm run verify
```

Ensure every documented command actually exists and works.

Create a comprehensive `.env.example`.

Include local development configurations for:

- MySQL.
- Redis.
- MinIO.
- Mailpit or equivalent local email testing service.
- Mock SMS provider.
- Mock payment provider.
- Mock shipping provider.

Provide deterministic seed data for development.

Do not use production credentials in tests.

Provide a secure administrator bootstrap process.

Do not ship a fixed production administrator password.

---

## 19. External integration architecture

Create provider-independent interfaces for:

- PaymentProvider.
- ShippingProvider.
- StorageProvider.
- EmailProvider.
- SmsProvider.
- NotificationProvider.

Implement production adapters for the selected services.

Implement mock or sandbox adapters for development and automated testing.

Requirements:

- Validate provider responses.
- Set request timeouts.
- Handle rate limits.
- Handle authentication failures.
- Implement safe retry behavior.
- Redact sensitive information.
- Record provider references.
- Verify webhook authenticity.
- Prevent duplicate processing.
- Reconcile uncertain external operations.

If real credentials are unavailable, complete the integration code and test against mocks or available sandbox environments.

Clearly document which live integration tests remain unverified.

Never fabricate credentials or successful live test results.

Prevent mock payment and SMS providers from being enabled accidentally in production.

---

## 20. Production deployment requirements

Prepare the project for deployment on a Linux VPS.

Provide:

- Production Dockerfile.
- Multi-stage Docker build.
- Non-root application user.
- Docker health checks.
- Docker Compose development configuration.
- Docker Compose production configuration.
- Nginx reverse proxy configuration.
- HTTPS setup instructions.
- Cloudflare configuration guidance.
- Firewall setup.
- Persistent volumes.
- Database backup scripts.
- Restore scripts.
- Log rotation.
- Resource limit configuration.
- Worker deployment.
- Database migration commands.
- Environment configuration.
- Monitoring setup.
- Deployment verification scripts.
- Rollback instructions.

Ensure:

- MySQL and Redis are not publicly exposed by default.
- Production secrets are not committed.
- Containers restart appropriately.
- API and workers shut down gracefully.
- Database migrations execute through a controlled deployment step.
- Production builds exclude unnecessary development dependencies.
- Uploaded files and persistent data survive application restarts.
- Backups can be stored outside the production server.
- Deployment failures are detectable.
- Rollback procedures account for database schema compatibility.

Document deployment on both:

1. A budget-friendly single VPS.
2. A scalable multi-instance production environment.

Do not claim high availability from a single-server deployment.

---

## 21. CI/CD requirements

Create GitHub Actions workflows that perform:

1. Dependency installation using the lockfile.
2. Formatting verification.
3. ESLint verification.
4. TypeScript type checking.
5. Prisma schema validation.
6. Database migration testing.
7. Unit testing.
8. Integration testing.
9. Security dependency scanning.
10. Production build.
11. Docker image build.
12. Container smoke testing.
13. Deployment to staging when configured.
14. Production deployment through a protected approval workflow.
15. Post-deployment health verification.

Do not deploy if mandatory checks fail.

Do not hardcode deployment credentials.

Provide instructions for configuring GitHub repository secrets and protected environments.

---

## 22. Performance and reliability targets

Use the following as initial engineering targets, subject to infrastructure and measured workload:

- Standard read API p95 latency below 300 ms.
- Standard write API p95 latency below 500 ms, excluding external provider latency.
- No demonstrated inventory overselling.
- No demonstrated duplicate financial processing.
- No demonstrated appointment double booking.
- Target availability of 99.9% when deployed on suitable infrastructure.
- Recovery point objective of 15 minutes where backup infrastructure supports it.
- Recovery time objective of 60 minutes where operational infrastructure supports it.

Create realistic load-testing scenarios.

Document:

- Test environment.
- Dataset size.
- Concurrent users.
- Request throughput.
- Response latency.
- Error rate.
- Database utilization.
- Identified bottlenecks.
- Recommended optimizations.

Do not fabricate performance measurements.

---

## 23. Implementation execution plan

Execute in dependency order.

### Phase 1 — Architecture and database

- Inspect the existing repository.
- Identify existing code that can be reused.
- Create AGENTS.md.
- Create TASKS.md.
- Document business assumptions.
- Define domain boundaries.
- Design complete conceptual and logical ERDs.
- Design physical database schema.
- Define state machines.
- Define API contracts.
- Define transaction boundaries.
- Create architecture decision records.
- Create the threat model.

### Phase 2 — Foundation

- Initialize TypeScript and Express.
- Configure Prisma and MySQL.
- Configure Redis.
- Implement environment validation.
- Implement core reusable components.
- Implement logging.
- Implement errors.
- Implement middleware.
- Implement health endpoints.
- Configure local Docker environment.
- Configure testing infrastructure.

### Phase 3 — Identity and customers

- Authentication.
- Sessions.
- Authorization.
- Staff.
- Business accounts.
- Addresses.
- Customer management.
- Security tests.

### Phase 4 — Catalog and commercial engine

- Categories.
- Products.
- Attributes.
- Variants.
- Media.
- Search.
- Pricing.
- MOQ.
- Inventory.
- Warehouses.
- Reservations.
- Concurrency tests.

### Phase 5 — CRM and appointments

- Leads.
- Sales pipeline.
- Staff schedules.
- Booking engine.
- Guest verification.
- Assignment.
- Consultation records.
- Reminders.
- Follow-ups.
- Conversion tracking.

### Phase 6 — Transactional commerce

- Cart.
- Checkout.
- Orders.
- Manual sales orders.
- Payments.
- Webhooks.
- Reconciliation.
- Refunds.
- Promotions.
- End-to-end commerce tests.

### Phase 7 — Operations and finance

- Shipping.
- Fulfilment.
- GST.
- Invoicing.
- Financial records.
- Claims.
- Replacements.
- Notifications.

### Phase 8 — Administration and advanced capabilities

- Administration.
- Analytics.
- Reporting.
- Procurement.
- Quotations.
- Customization.
- Feature flags.
- Audit logs.

### Phase 9 — Production engineering

- Security review.
- Load testing.
- Query optimization.
- Background worker reliability.
- Backup and restoration.
- Monitoring.
- Docker production configuration.
- Nginx configuration.
- CI/CD.
- Deployment verification.

### Phase 10 — Final verification

- Review all requirements.
- Verify every module.
- Run all mandatory tests.
- Resolve identified defects.
- Review documentation accuracy.
- Verify clean installation.
- Verify database migration.
- Verify production build.
- Verify container startup.
- Verify application health.
- Generate final production-readiness report.

Do not stop after any individual phase unless a genuine external blocker prevents further progress.

---

## 24. Autonomous working rules

Maintain TASKS.md as the authoritative engineering backlog.

Maintain PROJECT_STATUS.md as the current implementation state.

For every task:

1. Understand the requirement.
2. Inspect relevant existing code.
3. Identify dependencies.
4. Reuse existing components where appropriate.
5. Implement the feature.
6. Add validation.
7. Add authorization.
8. Handle edge cases.
9. Add automated tests.
10. Execute relevant tests.
11. Fix discovered defects.
12. Update documentation.
13. Update the task status.

Use task statuses:

```text
NOT_STARTED
IN_PROGRESS
IMPLEMENTED
TESTED
VERIFIED
BLOCKED
```

A task is not complete merely because source code exists.

After each major module, execute relevant build, type-check, lint and test commands.

If errors occur:

- Identify the root cause.
- Fix the actual problem.
- Rerun verification.
- Avoid temporary hacks.
- Do not suppress errors without a documented justification.

When context becomes limited, update PROJECT_STATUS.md with:

- Completed work.
- Current implementation.
- Pending work.
- Architecture decisions.
- Database changes.
- Test results.
- Known issues.
- Exact next steps.

Future coding sessions must be able to continue using repository documentation without relying on previous chat history.

Do not delete existing user work without authorization.

Do not perform destructive database operations against production data.

Do not silently reduce project scope.

---

## 25. Definition of done

A module is considered complete only when:

- Its database schema exists.
- Required migrations exist.
- Business logic is implemented.
- API endpoints work.
- Input validation is implemented.
- Authorization is implemented.
- Resource ownership is enforced.
- Edge cases are handled.
- Transactions are correct.
- Errors are handled.
- Logging is appropriate.
- Automated tests exist.
- Mandatory tests pass.
- Documentation is accurate.
- Integration with dependent modules works.

The complete backend is considered a production release candidate only when:

- All mandatory modules are implemented.
- Optional modules are implemented or explicitly documented and disabled according to scope.
- No mandatory feature contains placeholder logic.
- No mandatory endpoint returns fabricated data.
- No unresolved critical TODO remains.
- TypeScript compilation passes.
- Lint checks pass.
- Mandatory automated tests pass.
- Database migrations pass.
- Production Docker image builds.
- Container smoke tests pass.
- Security checks are reviewed.
- Known critical and high-severity defects are resolved.
- Deployment instructions are complete.
- Backup and restoration procedures are tested.
- Documentation matches implementation.

Never claim that software is guaranteed to have zero bugs.

Report verified results and remaining limitations honestly.

---

## 26. Final delivery report

At completion, generate a comprehensive PRODUCTION_READINESS.md containing:

- Project summary.
- Final architecture.
- Implemented modules.
- Database table count.
- API endpoint count.
- Actual test count.
- Actual test results.
- Actual code coverage.
- Security review results.
- Performance test results.
- Migration verification.
- Docker verification.
- Deployment readiness.
- External credential requirements.
- Business policy assumptions.
- Known limitations.
- Outstanding blockers.
- Recommended infrastructure.
- Exact installation commands.
- Exact production deployment commands.
- Final release checklist.

Distinguish clearly between:

- Implemented.
- Tested.
- Verified.
- Configured.
- Awaiting external credentials.
- Awaiting business approval.
- Not implemented.

Do not declare production readiness if essential checks cannot be executed or mandatory functionality remains incomplete.

---

## 27. Start execution now

Begin by inspecting the current repository.

If the repository is empty, initialize the project from scratch.

First create:

1. AGENTS.md.
2. TASKS.md.
3. PROJECT_STATUS.md.
4. Business requirements documentation.
5. System architecture documentation.
6. Complete database design.
7. Architecture decision records.
8. Initial project foundation.

Then proceed with actual implementation of every module in dependency order.

Do not respond with only a proposed plan.

Create the actual source code, database models, migrations, reusable components, tests, documentation, Docker configurations and deployment workflows inside the repository.

Use sensible configurable defaults where business rules are undecided.

Prioritize correctness, security, maintainability, reusability and operational reliability over generating code quickly.

The final result must be a real production-grade B2B fashion commerce backend that another developer can understand, maintain, extend, test and deploy using the repository documentation alone.

BEGIN IMPLEMENTATION.