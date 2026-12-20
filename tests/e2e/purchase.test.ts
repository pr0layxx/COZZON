import { it, expect } from "vitest";
import { fixture, api, prefix } from "../fixture.js";
import { db, secret } from "../../src/core.js";
it("checks out mixed variants, captures once, ships and issues a single invoice", async () => {
  const f = await fixture();
  const { orderId, total } = (await f.post("/checkout", f.command).expect(200))
    .body.data;
  expect(total).toBe(9450);
  expect(
    (await f.post("/payments/status", { orderId }).expect(200)).body.data
      .paymentState,
  ).toBe("PENDING");
  await f.post("/invoices/download", { orderId }).expect(404);
  expect(
    (await f.post("/checkout", f.command).expect(200)).body.data.orderId,
  ).toBe(orderId);
  const { reference } = (await f.post("/payments", { orderId }).expect(200))
    .body.data;
  const raw = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: secret(),
          order_id: reference,
          currency: "INR",
          amount: total,
          status: "captured",
        },
      },
    },
  });
  const event = secret();
  const capture = () =>
    api
      .post(prefix + "/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-event-id", event)
      .set("x-razorpay-signature", f.signature(raw))
      .send(raw);
  await capture().expect(200);
  expect(await db.invoice.count({ where: { orderId } })).toBe(1);
  expect(
    (await f.post("/payments/status", { orderId }).expect(200)).body.data
      .paymentState,
  ).toBe("PAID");
  const invoice = await f.post("/invoices/download", { orderId }).expect(200);
  expect(invoice.body.data.filename).toMatch(/\.pdf$/);
  expect(
    Buffer.from(invoice.body.data.base64, "base64").subarray(0, 5).toString(),
  ).toBe("%PDF-");
  const other = await fixture();
  await other.post("/invoices/download", { orderId }).expect(403);
  await other.post("/payments/status", { orderId }).expect(403);
  expect((await capture()).body.data.duplicate).toBe(true);
  expect(await db.ledger.count({ where: { orderId } })).toBe(1);
  await f.staff();
  let first = true;
  for (const item of await db.orderItem.findMany({ where: { orderId } })) {
    const shipment = await f
      .post("/admin/shipments", {
        orderId,
        itemId: item.id,
        quantity: 5,
        awb: secret(),
        carrier: "manual",
        grams: 500,
        dimensions: [1, 2, 3],
      })
      .expect(200);
    await f
      .post("/admin/delivery", {
        shipmentId: shipment.body.data.id,
        reference: secret(),
      })
      .expect(200);
    await f
      .post("/claims", { itemId: item.id, quantity: 3, reason: "DEFECT" })
      .expect(200);
    await f
      .post("/claims", { itemId: item.id, quantity: 3, reason: "DEFECT" })
      .expect(409);
    const { id: claimId } = await db.claim.findFirstOrThrow({
      where: { itemId: item.id },
    });
    await f.post("/admin/claims", { claimId, approve: true }).expect(200);
    if (first) {
      const result = await f.post("/admin/refunds", { claimId }).expect(200);
      expect(result.body.data.amount).toBe(2835);
      first = false;
    } else {
      const warehouseId = f.command.warehouseId;
      await f
        .post("/admin/stock", {
          warehouseId,
          variantId: item.variantId,
          delta: 3,
          reason: "receipt",
        })
        .expect(200);
      await f.post("/admin/replacements", { warehouseId, claimId }).expect(200);
    }
    await f.post("/admin/refunds", { claimId }).expect(404);
  }
  expect(
    (await db.order.findUniqueOrThrow({ where: { id: orderId } })).fulfilment,
  ).toBe("DELIVERED");
  for (let i = 0; i < 2; i++)
    await f.post("/admin/invoices", { orderId }).expect(200);
  expect(await db.invoice.count({ where: { orderId } })).toBe(1);
});
