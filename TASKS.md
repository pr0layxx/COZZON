# Backlog

The detailed checklist in docs/REQUIREMENTS.md governs scope. Each link records the implemented subset. The remaining work below is a summary. No module has passed every acceptance criterion.

- IN_PROGRESS 1. [Foundation](docs/modules/Foundation.md) — Readiness during partial dependency failure, broader tracing.
- IN_PROGRESS 2. [Authentication](docs/modules/Authentication.md) — Staff recovery, OAuth flag and more abuse tests.
- IN_PROGRESS 3. [Authorization](docs/modules/Authorization.md) — Invitations, department operations and complete resource-level staff restrictions.
- IN_PROGRESS 4. [Businesses](docs/modules/Businesses.md) — Data export, anonymization, document workflow and richer membership permissions.
- IN_PROGRESS 5. [CRM](docs/modules/CRM.md) — Imports, configurable pipelines, segmentation and attribution reporting.
- IN_PROGRESS 6. [Appointments](docs/modules/Appointments.md) — Separate staff no-shows, holiday administration and cancellation policy.
- IN_PROGRESS 7. [Catalog](docs/modules/Catalog.md) — Collections, bulk import, video, product asset linking and full revision management.
- IN_PROGRESS 8. [Discovery](docs/modules/Discovery.md) — Suggestions, search analytics, availability and attribute filtering.
- IN_PROGRESS 9. [Pricing](docs/modules/Pricing.md) — Samples, scheduled base prices, cost history and margin views.
- IN_PROGRESS 10. [Inventory](docs/modules/Inventory.md) — Physical counts, batches, reconciliation, backorders and threshold administration.
- IN_PROGRESS 11. [Procurement](docs/modules/Procurement.md) — Payables, manufacturer mapping and cost history.
- IN_PROGRESS 12. [Cart](docs/modules/Cart.md) — Cart repricing, recovery and abandonment campaigns.
- IN_PROGRESS 13. [Checkout](docs/modules/Checkout.md) — Separate billing and shipping, integrated rate selection and recovery UX.
- IN_PROGRESS 14. [Orders](docs/modules/Orders.md) — Manual approval, amendments, partial cancellations and repeat orders.
- IN_PROGRESS 15. [Payments](docs/modules/Payments.md) — Automated reconciliation, multiple attempts, receipts, callback verification and bank transfers.
- IN_PROGRESS 16. [Quotations](docs/modules/Quotations.md) — Approval, PDF and conversion to orders.
- IN_PROGRESS 17. [Customization](docs/modules/Customization.md) — Link approved specifications to order items and checkout charges.
- IN_PROGRESS 18. [Shipping](docs/modules/Shipping.md) — Shiprocket fulfilment, pickups, label generation, tracking reconciliation and RTO.
- IN_PROGRESS 19. [Claims](docs/modules/Claims.md) — Reverse logistics, evidence links, returned stock inspection and credit notes.
- IN_PROGRESS 20. [Finance](docs/modules/Finance.md) — Accountant validation, remaining legal invoice fields, adjustments and statutory interfaces. Customer PDF download tested.
- IN_PROGRESS 21. [Notifications](docs/modules/Notifications.md) — Preferences, templates, delivery receipts, email coverage and dead-letter administration.
- IN_PROGRESS 22. [Promotions](docs/modules/Promotions.md) — Campaign attribution, eligibility rules and referral abuse controls.
- IN_PROGRESS 23. [Reporting](docs/modules/Reporting.md) — Cohorts, margin, SKU performance, CSV exports and large report jobs.
- IN_PROGRESS 24. [Administration](docs/modules/Administration.md) — Full before and after history, content, flags, branding and maintenance controls.
- IN_PROGRESS 25. [Reliability](docs/modules/Reliability.md) — Container and TLS rehearsal, fault injection, alerting, disaster recovery automation and security review.

- TESTED Local Compose startup with a source-built MinIO, MySQL 8.4, Redis and Mailpit. Production image testing remains open.
