import { it, expect } from "vitest";
import { fixture, api, prefix } from "../fixture.js";
import { after, db, secret } from "../../src/core.js";
it("counts only accepted receipts and rejects over-receipt", async () => {
  const { staff, post, command } = await fixture();
  await staff();
  const { businessId, warehouseId, lines } = command;
  const variantId = lines[0].variantId;
  const m = await post("/admin/manufacturers", {
    name: "Mill",
    contact: "Kolkata",
  }).expect(200);
  const order = await post("/admin/purchases", {
    warehouseId,
    manufacturerId: m.body.data.id,
    expected: after(60),
    lines: [{ variantId, quantity: 5, cost: 500 }],
  }).expect(200);
  const itemId = order.body.data.PurchaseItempurchaseRows[0].id;
  await post("/admin/purchases/approve", {
    purchaseId: order.body.data.id,
  }).expect(200);
  await post("/admin/receipts", { itemId, accepted: 1, rejected: 1 }).expect(
    200,
  );
  await post("/admin/receipts", { itemId, accepted: 4, rejected: 0 }).expect(
    409,
  );
  await post("/admin/receipts", { itemId, accepted: 3, rejected: 0 }).expect(
    200,
  );
  expect(
    await db.stock.findFirst({ where: { warehouseId, variantId } }),
  ).toMatchObject({ physical: 9, incoming: 0 });
  const rfq = await post("/rfqs", {
    businessId,
    details: { fabric: "cotton" },
  }).expect(200);
  const input = {
    rfqId: rfq.body.data.id,
    expires: after(60),
    terms: "Prepaid",
    lines: [{ variantId, quantity: 20, price: 800 }],
  };
  const quote = await post("/admin/quotes", input).expect(200);
  const next = await post("/admin/quotes", {
    ...input,
    terms: "Revised",
  }).expect(200);
  await post("/quotes/decision", {
    quoteId: quote.body.data.id,
    accept: true,
  }).expect(404);
  await post("/quotes/decision", {
    quoteId: next.body.data.id,
    accept: true,
  }).expect(200);
});
it("recalculates discounts, rejects stale previews and restores quota on cancellation", async () => {
  const f = await fixture();
  await f.staff();
  const code = secret();
  await f
    .post("/admin/coupons", {
      code,
      minimum: 1,
      remaining: 1,
      discount: 1000,
      percent: true,
      start: after(-20),
      end: after(60),
    })
    .expect(200);
  const { lines, warehouseId, businessId, addressId } = f.command;
  const basket = { lines, warehouseId, businessId, addressId, coupon: code };
  await f
    .post("/checkout/preview", { ...basket, lines: [lines[0]] })
    .expect(409);
  const preview = await f.post("/checkout/preview", basket).expect(200);
  expect(preview.body.data.total).toBe(8506);
  await f.post("/checkout", { ...f.command, coupon: code }).expect(409);
  const command = {
    ...f.command,
    coupon: code,
    version: preview.body.data.version,
  };
  const result = await f.post("/checkout", command).expect(200);
  await f.post("/checkout", { ...command, lines: [lines[0]] }).expect(409);
  await f
    .post("/orders/cancel", { orderId: result.body.data.orderId })
    .expect(200);
  expect(
    (await db.coupon.findUniqueOrThrow({ where: { code } })).remaining,
  ).toBe(1);
  const cart = await f
    .post("/cart", { businessId, lines, version: 0 })
    .expect(200);
  const update = { cartId: cart.body.data.id, businessId, lines, version: 0 };
  await f.post("/cart", update).expect(200);
  await f.post("/cart", update).expect(404);
  await api
    .get(prefix + "/cart")
    .set("Authorization", "Bearer " + f.tokens.access)
    .query({ businessId, cartId: update.cartId })
    .expect(200);
});
it("publishes a garment without exposing cost and transfers stock", async () => {
  const f = await fixture();
  await f.staff();
  const slug = secret();
  const c = await f
    .post("/admin/categories", { name: "Hoodies", slug })
    .expect(200);
  const p = await f
    .post("/admin/products", {
      slug,
      name: "Fleece",
      categoryId: c.body.data.id,
      attributes: { fit: "Boxy" },
      moq: 5,
      hsn: "1234",
      variants: [
        { sku: slug, size: "L", colour: "Blue", price: 4000, cost: 2800 },
      ],
    })
    .expect(200);
  const productId = p.body.data.id,
    variantId = p.body.data.VariantproductRows[0].id;
  await f
    .post("/admin/products/status", { productId, status: "ACTIVE" })
    .expect(200);
  await f
    .post("/admin/tax", { hsn: "1234", start: after(-1), rate: 500 })
    .expect(200);
  await f
    .post("/admin/tiers", {
      productId,
      minimum: 50,
      price: 3400,
      start: after(-1),
    })
    .expect(200);
  const listing = await api
    .get(prefix + "/products")
    .query({ slug })
    .expect(200);
  expect(listing.body.data[0].VariantproductRows[0]).not.toHaveProperty("cost");
  const wh = await f
    .post("/admin/warehouses", { name: slug, state: "19", pin: "700001" })
    .expect(200);
  const from = f.command.warehouseId,
    to = wh.body.data.id;
  for (const warehouseId of [from, to])
    await f
      .post("/admin/stock", {
        warehouseId,
        variantId,
        delta: 10,
        reason: "opening",
      })
      .expect(200);
  await f
    .post("/admin/transfers", { from, to, variantId, quantity: 5 })
    .expect(200);
  expect(
    (await db.stock.findFirstOrThrow({ where: { warehouseId: to, variantId } }))
      .physical,
  ).toBe(15);
});
it("merges guest quantities exactly once", async () => {
  const f = await fixture();
  const { businessId, lines } = f.command;
  const guest = await api
    .post(prefix + "/guest/cart")
    .send({ lines })
    .expect(200);
  const token = guest.body.data.token;
  await api
    .post(prefix + "/guest/cart/read")
    .send({ token })
    .expect(200);
  const cart = await f
    .post("/cart", { businessId, lines, version: 0 })
    .expect(200);
  const input = { token, businessId, cartId: cart.body.data.id, version: 0 };
  await f.post("/cart/merge", input).expect(200);
  await f.post("/cart/merge", input).expect(404);
  expect(
    await db.cartItem.count({ where: { cartId: input.cartId, quantity: 10 } }),
  ).toBe(2);
});
