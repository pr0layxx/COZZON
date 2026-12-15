# Storefront and operations integration

All paths below use /api/v1. Send JSON. The OpenAPI summary identifies public, user or a staff permission. All private endpoints require Authorization Bearer with the access JWT. Keep refresh tokens in a secure server-side session. The API does not authenticate via cookies. A cookie-based frontend proxy must enforce CSRF protection. Serialize refresh calls. Reusing a previously rotated token revokes the entire family.

1. POST /auth/register with `{"name":"Buyer","email":"buyer@example.test","password":"replace-with-a-unique-secret"}`. The response data is `{"accepted":true}`. POST /auth/login with identifier and password. Store data.access and data.refresh. For staff first POST /auth/challenge with target email and purpose staff and include code in login.
2. POST /businesses with name, then /addresses with businessId, street, city, two-digit state and six-digit pin. GET /products?page=1&limit=20 for variant IDs. Get the warehouse UUID from operations. Prices are INR paise.
3. POST /checkout/preview with businessId, warehouseId, addressId and lines containing variantId and quantity. Optionally pass coupon. POST /checkout with the same fields plus the returned version and a unique lowercase UUID requestKey. Reuse the identical body for retries. Refresh on PRICE_CHANGED or INSUFFICIENT_STOCK.
4. POST /payments with orderId. Use reference as provider order ID. The locally generated mock reference requires a test webhook. Never display a confirmed order until GET /orders?businessId=... reports confirmation. A signed capture event is required. See tests/e2e/purchase.test.ts.
5. GET /slots?day=2026-12-20 uses the business day. Request a booking code with purpose booking and E.164 mobile as target. POST /appointments with mobile, name, source, code and returned UTC start. Save the guest token privately. POST /appointments/manage with token and a new start to reschedule. Omitting start cancels.

## Operations

Use a bootstrap administrator to assign custom roles through /admin/roles and /admin/users. Grant only the summary permissions required by each job. The wildcard grants all. Create warehouses, categories, products and stock. Add effective tax rules and activate products. Manual orders use /admin/orders and require sales. Manual dispatch requires an AWB and item quantities. Record each delivery and issue a sale snapshot with /admin/invoices. These records require accountant review before use as tax documents.

Success envelopes contain success and data. Product pages also include pagination. Error envelopes contain success false, error.code, error.message, error.details and requestId. Handle 400 validation, 401 invalid session, 403 denied, 404 absent records, 409 business conflicts, 429 throttling and 503 unavailable dependencies. Preserve request IDs for support. Never automatically repeat uncertain payment or refund attempts.
