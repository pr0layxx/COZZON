import { z } from "zod";
import { route, id, str } from "./http.js";
import { db, atomic, requireThat, emit, secret, Fault } from "./core.js";
import { env, local } from "./config.js";
async function refundAtGateway(
  capture: string,
  amount: number,
  receipt: string,
) {
  if (local && capture && !env.RAZORPAY_KEY)
    return { id: "mock_" + secret(), status: "processed" };
  requireThat(
    env.RAZORPAY_KEY && env.RAZORPAY_SECRET,
    "PAYMENTS_DISABLED",
    503,
  );
  const r = await fetch(
    "https://api.razorpay.com/v1/payments/" +
      encodeURIComponent(capture) +
      "/refund",
    {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(env.RAZORPAY_KEY + ":" + env.RAZORPAY_SECRET).toString(
            "base64",
          ),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, receipt, speed: "normal" }),
    },
  );
  requireThat(r.ok, "REFUND_UNCERTAIN", 502);
  return z
    .object({
      id: str,
      payment_id: z.literal(capture),
      currency: z.literal("INR"),
      amount: z.literal(amount),
      status: z.enum(["processed", "pending", "failed"]),
    })
    .parse(await r.json());
}
route(
  "post",
  "/admin/refunds",
  "finance",
  { claimId: id },
  async ({ claimId }) => {
    const pending = await atomic(async (t) => {
      const c = await t.claim.findUniqueOrThrow({
        where: {
          id: claimId,
          status: "APPROVED",
          refundId: null,
          replacementId: null,
        },
        include: { item: { include: { order: true } } },
      });
      const payment = await t.payment.findFirstOrThrow({
        where: { orderId: c.item.orderId, status: "PAID" },
      });
      requireThat(payment.capture, "NO_CAPTURE");
      const line = z
        .object({ total: z.int().positive() })
        .parse(c.item.snapshot);
      const previous = await t.claim.aggregate({
        where: { itemId: c.itemId, refundId: { not: null } },
        _sum: { quantity: true },
      });
      const n = previous._sum.quantity ?? 0;
      const amount =
        Math.floor((line.total * (n + c.quantity)) / c.item.quantity) -
        Math.floor((line.total * n) / c.item.quantity);
      const refunds = await t.refund.aggregate({
        where: { paymentId: payment.id },
        _sum: { amount: true },
      });
      requireThat(
        amount > 0 && amount + (refunds._sum.amount ?? 0) <= payment.amount,
        "EXCESS_REFUND",
      );
      const refund = await t.refund.create({
        data: { paymentId: payment.id, amount, status: "SENDING" },
      });
      await t.claim.update({
        where: { id: c.id },
        data: { status: "REFUND_PENDING", refundId: refund.id },
      });
      return { refund, capture: payment.capture, order: c.item.order };
    });
    const { refund, capture, order } = pending;
    try {
      const result = await refundAtGateway(capture, refund.amount, refund.id);
      return await atomic(async (t) => {
        const updated = await t.refund.update({
          where: { id: refund.id, status: "SENDING" },
          data: { reference: result.id, status: result.status.toUpperCase() },
        });
        if (result.status === "processed") {
          await t.ledger.create({
            data: {
              orderId: order.id,
              businessId: order.businessId,
              amount: -refund.amount,
              reference: result.id,
            },
          });
          await t.claim.update({
            where: { id: claimId },
            data: { status: "REFUNDED" },
          });
          await emit(t, "RefundCompleted", {
            userId: order.userId,
            refundId: refund.id,
          });
        }
        return updated;
      });
    } catch {
      await db.refund.updateMany({
        where: { id: refund.id, status: "SENDING" },
        data: { status: "UNKNOWN" },
      });
      throw new Fault("RECONCILIATION_REQUIRED", 503);
    }
  },
);
route(
  "post",
  "/admin/replacements",
  "support",
  { claimId: id, warehouseId: id },
  (x) =>
    atomic(async (t) => {
      const c = await t.claim.findUniqueOrThrow({
        where: {
          id: x.claimId,
          status: "APPROVED",
          refundId: null,
          replacementId: null,
        },
        include: { item: { include: { order: true } } },
      });
      const original = c.item.order;
      const stock = await t.stock.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: c.item.variantId,
            warehouseId: x.warehouseId,
          },
        },
      });
      requireThat(
        stock.physical - stock.reserved - stock.damaged >= c.quantity,
        "INSUFFICIENT_STOCK",
      );
      await t.stock.update({
        where: { id: stock.id },
        data: { physical: { decrement: c.quantity } },
      });
      const replacement = await t.order.create({
        data: {
          businessId: original.businessId,
          userId: original.userId,
          status: "CONFIRMED",
          paymentState: "NO_CHARGE",
          fulfilment: "OPEN",
          total: 0,
          expires: new Date(),
          snapshot: {
            original: original.id,
            claim: c.id,
            warehouseId: x.warehouseId,
          },
          replacesId: original.id,
          OrderItemorderRows: {
            create: {
              variantId: c.item.variantId,
              quantity: c.quantity,
              snapshot: { originalItem: c.itemId, total: 0 },
            },
          },
        },
      });
      await t.movement.create({
        data: { stockId: stock.id, delta: -c.quantity, reason: replacement.id },
      });
      await t.claim.update({
        where: { id: c.id },
        data: { status: "REPLACED", replacementId: replacement.id },
      });
      return replacement;
    }),
);
