# Shipping

Manual AWBs and item caps support partial dispatch. Shiprocket rates are advisory. All items must be delivered before order delivery.

## Data and implementation

[Shipment](../DATA_DICTIONARY.md#shipment), [Parcel](../DATA_DICTIONARY.md#parcel), [Tracking](../DATA_DICTIONARY.md#tracking), [ShipmentItem](../DATA_DICTIONARY.md#shipmentitem)

```mermaid
erDiagram
Shipment ||--o{ Parcel : shipment
Shipment ||--o{ ShipmentItem : shipment
Shipment ||--o{ Tracking : shipment
```

[operations](../../src/operations.ts), [shipping](../../src/shipping.ts)

## Access

- GET /shipping/rates — user
- POST /admin/shipments — shipping
- POST /admin/delivery — shipping

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Shiprocket fulfilment, pickups, label generation, tracking reconciliation and RTO. See section 8, module 18 in [the brief](../REQUIREMENTS.md).
