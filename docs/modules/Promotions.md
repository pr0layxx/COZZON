# Promotions

One coupon per checkout. Apply fixed paise or basis points to pre-tax subtotal. Restore quota when a pending order closes unpaid.

## Data and implementation

[Coupon](../DATA_DICTIONARY.md#coupon), [Redemption](../DATA_DICTIONARY.md#redemption)

```mermaid
erDiagram
Coupon ||--o{ Redemption : coupon
```

[trade](../../src/trade.ts), [checkout](../../src/checkout.ts)

## Access

- POST /admin/coupons — pricing

Use [request schemas](../openapi.json) and [integration examples and errors](../API_REFERENCE.md). Check [test evidence](../../PRODUCTION_READINESS.md) before relying on these flows.

## Outstanding acceptance work

Campaign attribution, eligibility rules and referral abuse controls. See section 8, module 22 in [the brief](../REQUIREMENTS.md).
