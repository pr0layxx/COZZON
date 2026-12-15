import { z } from "zod";
import { route, id, str } from "./http.js";
import { env, local } from "./config.js";
import {
  atomic,
  db,
  digest,
  requireThat,
  emit,
  equal,
  Fault,
  secret,
} from "./core.js";
import { member } from "./auth.js";
import { closeOrder } from "./checkout.js";
export interface PaymentProvider {
  create(receipt: string, amount: number): Promise<string>;
}
const provider: PaymentProvider = {
  async create(receipt, amount) {
    if (local && !env.RAZORPAY_KEY) return "mock_" + secret();
    requireThat(
      env.RAZORPAY_KEY && env.RAZORPAY_SECRET,
      "PAYMENTS_DISABLED",
      503,
    );
    const response = await fetch("https://api.razorpay.com/v1/orders", {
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
      body: JSON.stringify({ receipt, amount, currency: "INR" }),
    });
    requireThat(response.ok, "GATEWAY_ERROR", 502);
    return z
      .object({
        id: str,
        receipt: z.literal(receipt),
        amount: z.literal(amount),
        currency: z.literal("INR"),
      })
      .parse(await response.json()).id;
  },
};
route("post", "/payments", "user", { orderId: id }, async ({ orderId }, u) => {
  const p = await atomic(async (t) => {
    const o = await t.order.findUniqueOrThrow({
      where: { id: orderId, status: "PENDING", expires: { gt: new Date() } },
    });
    await member(t, u, o.businessId);
    const existing = await t.payment.findFirst({ where: { orderId } });
    if (existing) return existing;
    return t.payment.create({
      data: { orderId, status: "CREATING", amount: o.total },
    });
  });
  if (p.providerRef) return { reference: p.providerRef, amount: p.amount };
  requireThat(p.status === "CREATING", "RECONCILIATION_REQUIRED");
  const won = await db.payment.updateMany({
    where: { id: p.id, status: "CREATING" },
    data: { status: "SENDING" },
  });
  requireThat(won.count, "IN_PROGRESS");
  try {
    const reference = await provider.create(p.id, p.amount);
    await db.payment.update({
      where: { id: p.id },
      data: { providerRef: reference, status: "OPEN" },
    });
    return { reference, amount: p.amount };
  } catch {
    await db.payment.update({
      where: { id: p.id },
      data: { status: "UNKNOWN" },
    });
    throw new Fault("RECONCILIATION_REQUIRED", 503);
  }
});
export async function webhook(raw: Buffer, signature: string, eventId: string) {
  requireThat(
    env.WEBHOOK_SECRET &&
      env.WEBHOOK_SECRET.length >= 24 &&
      equal(digest(raw.toString("utf8"), env.WEBHOOK_SECRET), signature),
    "BAD_SIGNATURE",
    401,
  );
  str.parse(eventId);
  const body = z
    .object({
      event: z.literal("payment.captured"),
      payload: z.object({
        payment: z.object({
          entity: z.object({
            id: str,
            order_id: str,
            currency: z.literal("INR"),
            amount: z.int().positive(),
            status: z.literal("captured"),
          }),
        }),
      }),
    })
    .parse(JSON.parse(raw.toString()));
  const capture = body.payload.payment.entity;
  return atomic(async (t) => {
    const key = { provider: "razorpay", reference: eventId };
    const prior = await t.webhook.findUnique({
      where: { provider_reference: key },
    });
    if (prior) {
      requireThat(prior.digest === signature, "EVENT_CONFLICT");
      return { duplicate: true };
    }
    const p = await t.payment.findUniqueOrThrow({
      where: { providerRef: capture.order_id },
      include: { order: true },
    });
    requireThat(
      p.amount === capture.amount &&
        p.order.total === capture.amount &&
        p.providerRef === capture.order_id,
      "AMOUNT_MISMATCH",
    );
    await t.webhook.create({ data: { ...key, digest: signature } });
    if (p.capture === capture.id) return { duplicate: true };
    if (
      p.capture ||
      p.order.status !== "PENDING" ||
      p.order.expires <= new Date()
    ) {
      await t.reconciliation.create({
        data: {
          paymentId: p.id,
          result: { captureId: capture.id, reason: "UNEXPECTED_CAPTURE" },
        },
      });
      return { review: true };
    }
    await t.payment.update({
      where: { id: p.id },
      data: { capture: capture.id, status: "PAID" },
    });
    const o = await closeOrder(t, p.orderId, true);
    await t.ledger.create({
      data: {
        businessId: o.businessId,
        orderId: o.id,
        amount: o.total,
        reference: capture.id,
      },
    });
    await emit(t, "PaymentVerified", { orderId: o.id, userId: o.userId });
    return { confirmed: true };
  });
}
