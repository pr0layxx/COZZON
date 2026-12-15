import { it, expect } from "vitest";
import { fixture, api, prefix } from "../fixture.js";
import { secret, db } from "../../src/core.js";
it("quarantines a late capture and rejects a signed amount mismatch", async () => {
  const f = await fixture();
  const { orderId, total } = (await f.post("/checkout", f.command)).body.data;
  const payment = await f.post("/payments", { orderId }).expect(200);
  const reference = payment.body.data.reference;
  await f.post("/orders/cancel", { orderId }).expect(200);
  const capture = (amount: number) => {
    const raw = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: secret(),
            order_id: reference,
            currency: "INR",
            amount,
            status: "captured",
          },
        },
      },
    });
    return api
      .post(prefix + "/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-event-id", secret())
      .set("x-razorpay-signature", f.signature(raw))
      .send(raw);
  };
  await capture(total - 1).expect(409);
  expect((await capture(total)).body.data.review).toBe(true);
  expect(await db.ledger.count({ where: { orderId } })).toBe(0);
  expect(
    await db.reconciliation.count({ where: { payment: { orderId } } }),
  ).toBe(1);
});
