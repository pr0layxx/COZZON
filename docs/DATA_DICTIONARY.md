# Physical fields

All tables have UUID id, UTC createdAt and updatedAt. FK deletes and updates restrict. Money in paise, rate in basis points. See DATABASE_ERD for targets.

## User

- `email String @unique`
- `mobile String? @unique`
- `password String`
- `name String`
- `staff Boolean @default(false)`
- `active Boolean @default(true)`
- `verified Boolean @default(false)`
- `firstLogin DateTime?`
- `lastLogin DateTime?`
- `roleId String? @db.Char(36)`
- `departmentId String? @db.Char(36)`

## Department

- `name String @unique`

## Role

- `name String @unique`
- `permissions Json`

## Session

- `userId String @db.Char(36)`
- `digest String @unique`
- `family String`
- `expires DateTime`
- `revoked Boolean @default(false)`

## Challenge

- `target String`
- `purpose String`
- `digest String`
- `attempts Int @default(0)`
- `expires DateTime`
- `used Boolean @default(false)`

## Business

- `name String`
- `gstin String? @unique`
- `segment String?`
- `approved Boolean @default(false)`
- `terms Json?`

## Member

- `userId String @db.Char(36)`
- `businessId String @db.Char(36)`
- `owner Boolean @default(false)`

## Address

- `businessId String @db.Char(36)`
- `street String`
- `city String`
- `state String`
- `pin String`

## Asset

- `userId String @db.Char(36)`
- `key String @unique`
- `mime String`
- `bytes Int @default(0)`

## Document

- `businessId String @db.Char(36)`
- `assetId String @db.Char(36)`
- `kind String`

## Lead

- `name String`
- `mobile String`
- `source String`
- `stage String`
- `businessId String? @db.Char(36)`
- `agentId String? @db.Char(36)`
- `productId String? @db.Char(36)`
- `campaign String?`

## Activity

- `leadId String @db.Char(36)`
- `authorId String @db.Char(36)`
- `note String`
- `followUp DateTime?`

## Schedule

- `agentId String @db.Char(36)`
- `weekday Int @default(0)`
- `startMinute Int @default(0)`
- `endMinute Int @default(0)`

## Leave

- `agentId String @db.Char(36)`
- `start DateTime`
- `end DateTime`

## Appointment

- `leadId String @db.Char(36)`
- `agentId String @db.Char(36)`
- `start DateTime`
- `end DateTime`
- `status String`
- `token String @unique`
- `notes String?`

## Category

- `name String`
- `slug String @unique`
- `parentId String? @db.Char(36)`

## Collection

- `name String`
- `slug String @unique`

## Product

- `categoryId String @db.Char(36)`
- `name String`
- `slug String @unique`
- `status String`
- `attributes Json`
- `moq Int @default(1)`
- `maximum Int @default(10000)`
- `step Int @default(1)`
- `mix Boolean @default(true)`
- `hsn String`
- `inclusive Boolean @default(false)`

## CollectionItem

- `collectionId String @db.Char(36)`
- `productId String @db.Char(36)`

## Revision

- `productId String @db.Char(36)`
- `snapshot Json`

## Variant

- `productId String @db.Char(36)`
- `sku String @unique`
- `size String`
- `colour String`
- `price Int @default(0)`
- `cost Int @default(0)`
- `minimum Int @default(1)`
- `active Boolean @default(true)`

## Media

- `productId String @db.Char(36)`
- `assetId String @db.Char(36)`
- `position Int @default(0)`

## Interest

- `userId String @db.Char(36)`
- `productId String @db.Char(36)`
- `kind String`

## Search

- `term String`

## Tier

- `productId String @db.Char(36)`
- `variantId String? @db.Char(36)`
- `businessId String? @db.Char(36)`
- `segment String?`
- `minimum Int @default(1)`
- `price Int @default(0)`
- `start DateTime`
- `end DateTime?`

## Tax

- `hsn String`
- `start DateTime`
- `rate Int @default(0)`

## Warehouse

- `name String @unique`
- `state String`
- `pin String`

## Stock

- `warehouseId String @db.Char(36)`
- `variantId String @db.Char(36)`
- `physical Int @default(0)`
- `reserved Int @default(0)`
- `damaged Int @default(0)`
- `incoming Int @default(0)`
- `threshold Int @default(0)`

## Movement

- `stockId String @db.Char(36)`
- `delta Int @default(0)`
- `reason String`
- `actorId String? @db.Char(36)`

## Manufacturer

- `name String`
- `contact String`

## Supply

- `manufacturerId String @db.Char(36)`
- `variantId String @db.Char(36)`
- `cost Int @default(0)`

## Purchase

- `manufacturerId String @db.Char(36)`
- `status String`
- `expected DateTime`
- `warehouseId String @db.Char(36)`

## PurchaseItem

- `purchaseId String @db.Char(36)`
- `variantId String @db.Char(36)`
- `quantity Int @default(1)`
- `cost Int @default(0)`
- `received Int @default(0)`

## Receipt

- `itemId String @db.Char(36)`
- `accepted Int @default(0)`
- `rejected Int @default(0)`

## Payable

- `purchaseId String @db.Char(36)`
- `amount Int @default(0)`
- `reference String @unique`

## Cart

- `businessId String? @db.Char(36)`
- `guest String? @unique`
- `version Int @default(0)`
- `expires DateTime`
- `couponId String? @db.Char(36)`

## CartItem

- `cartId String @db.Char(36)`
- `variantId String @db.Char(36)`
- `quantity Int @default(1)`

## Checkout

- `businessId String @db.Char(36)`
- `snapshot Json`
- `expires DateTime`

## Order

- `businessId String @db.Char(36)`
- `userId String @db.Char(36)`
- `checkoutId String? @db.Char(36)`
- `leadId String? @db.Char(36)`
- `replacesId String? @db.Char(36)`
- `status String`
- `paymentState String`
- `fulfilment String`
- `total Int @default(0)`
- `snapshot Json`
- `expires DateTime`

## OrderItem

- `orderId String @db.Char(36)`
- `variantId String @db.Char(36)`
- `quantity Int @default(1)`
- `shipped Int @default(0)`
- `delivered Int @default(0)`
- `claimed Int @default(0)`
- `snapshot Json`

## Reservation

- `itemId String @db.Char(36)`
- `stockId String @db.Char(36)`
- `quantity Int @default(1)`
- `status String`

## Payment

- `orderId String @db.Char(36)`
- `providerRef String? @unique`
- `capture String? @unique`
- `amount Int @default(0)`
- `status String`

## Refund

- `paymentId String @db.Char(36)`
- `amount Int @default(0)`
- `reference String? @unique`
- `status String`

## Reconciliation

- `paymentId String @db.Char(36)`
- `result Json`

## Rfq

- `businessId String @db.Char(36)`
- `details Json`
- `status String`

## Quote

- `rfqId String @db.Char(36)`
- `version Int @default(1)`
- `snapshot Json`
- `status String`
- `expires DateTime`
- `orderId String? @db.Char(36)`

## Customization

- `businessId String @db.Char(36)`
- `kind String`
- `specification Json`
- `status String`
- `itemId String? @db.Char(36)`

## Artwork

- `customizationId String @db.Char(36)`
- `assetId String @db.Char(36)`
- `version Int @default(1)`
- `approved Boolean @default(false)`

## Shipment

- `orderId String @db.Char(36)`
- `awb String? @unique`
- `status String`
- `carrier String`

## Parcel

- `shipmentId String @db.Char(36)`
- `dimensions Json`
- `grams Int @default(0)`

## ShipmentItem

- `shipmentId String @db.Char(36)`
- `itemId String @db.Char(36)`
- `quantity Int @default(1)`

## Tracking

- `shipmentId String @db.Char(36)`
- `reference String @unique`
- `status String`
- `occurred DateTime`

## Claim

- `itemId String @db.Char(36)`
- `quantity Int @default(1)`
- `reason String`
- `status String`
- `evidenceId String? @db.Char(36)`
- `refundId String? @db.Char(36)`
- `replacementId String? @db.Char(36)`

## Invoice

- `orderId String @db.Char(36)`
- `number String @unique`
- `kind String`
- `snapshot Json`

## Sequence

- `year String @unique`
- `value Int @default(0)`

## Ledger

- `businessId String @db.Char(36)`
- `orderId String @db.Char(36)`
- `amount Int @default(0)`
- `reference String @unique`

## Notification

- `userId String @db.Char(36)`
- `kind String`
- `body Json`
- `read Boolean @default(false)`

## Coupon

- `code String @unique`
- `minimum Int @default(0)`
- `remaining Int @default(0)`
- `discount Int @default(0)`
- `percent Boolean @default(false)`
- `start DateTime`
- `end DateTime`
- `businessId String? @db.Char(36)`

## Redemption

- `couponId String @db.Char(36)`
- `orderId String @db.Char(36)`

## Audit

- `actorId String @db.Char(36)`
- `operation String`
- `resource String`

## Setting

- `key String @unique`
- `value Json`

## Replay

- `actorId String @db.Char(36)`
- `operation String`
- `requestKey String`
- `digest String`
- `response Json`

## Outbox

- `kind String`
- `payload Json`
- `due DateTime`
- `done Boolean @default(false)`

## Webhook

- `provider String`
- `reference String`
- `digest String`
