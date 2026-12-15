# Conceptual design

```mermaid
erDiagram
 User ||--o{ Member : joins
 Business ||--o{ Member : owns
 Business ||--o{ Order : places
 Product ||--o{ Variant : offers
 Variant ||--o{ Stock : stocked
 Order ||--|{ OrderItem : includes
 OrderItem ||--o{ Reservation : holds
 Stock ||--o{ Reservation : supplies
 Order ||--o{ Payment : settles
 Order ||--o{ Shipment : fulfills
 OrderItem ||--o{ Claim : disputes
 Lead ||--o{ Appointment : books
```

See DATABASE_ERD and DATA_DICTIONARY for physical relationships and fields. Index tenant/time feeds and due queues by equality before range. Check EXPLAIN against production-sized fixtures before adding covering indexes. Use expand/backfill/contract migrations and test recovery on isolated restores. Archive completed activity only after retention review. Preserve financial snapshots.
Order PENDING to CONFIRMED or CANCELLED. Payment PENDING to PAID or REVIEW. Fulfilment OPEN to PARTIAL to SHIPPED to DELIVERED. Lock stock in variant then warehouse order. Release only active holds. Lock staff before checking overlaps. Keep outbox writes in the source transaction.
