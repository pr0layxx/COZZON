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
import { issueInvoice } from "./invoices.js";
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
  return applyCapture(capture, { eventId, signature });
}
async function applyCapture(
  capture: {
    id: string;
    order_id: string;
    currency: "INR";
    amount: number;
    status: "captured";
  },
  event?: { eventId: string; signature: string },
) {
  return atomic(async (t) => {
    const key = event
      ? { provider: "razorpay", reference: event.eventId }
      : null;
    const prior = key
      ? await t.webhook.findUnique({
          where: { provider_reference: key },
        })
      : null;
    if (prior) {
      requireThat(prior.digest === event?.signature, "EVENT_CONFLICT");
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
    if (key && event)
      await t.webhook.create({ data: { ...key, digest: event.signature } });
    if (p.capture === capture.id) return { duplicate: true };
    if (
      p.capture ||
      p.order.status !== "PENDING" ||
      p.order.expires <= new Date()
    ) {
      const priorReview = await t.reconciliation.findFirst({
        where: {
          paymentId: p.id,
          result: { path: "$.captureId", equals: capture.id },
        },
      });
      if (priorReview) return { review: true };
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
    await issueInvoice(t, o.id);
    await emit(t, "PaymentVerified", { orderId: o.id, userId: o.userId });
    return { confirmed: true };
  });
}

route(
  "post",
  "/payments/verify",
  "user",
  {
    orderId: id,
    razorpay_order_id: str,
    razorpay_payment_id: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
    razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
  },
  async (x, u) => {
    const payment = await db.payment.findFirstOrThrow({
      where: { orderId: x.orderId },
      include: { order: true },
    });
    await member(db, u, payment.order.businessId);
    requireThat(
      env.RAZORPAY_KEY && env.RAZORPAY_SECRET,
      "PAYMENTS_DISABLED",
      503,
    );

    requireThat(
      payment.providerRef === x.razorpay_order_id &&
        equal(
          digest(
            payment.providerRef + "|" + x.razorpay_payment_id,
            env.RAZORPAY_SECRET,
          ),
          x.razorpay_signature,
        ),
      "BAD_SIGNATURE",
      401,
    );
    const response = await fetch(
      "https://api.razorpay.com/v1/payments/" +
        encodeURIComponent(x.razorpay_payment_id),
      {
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(env.RAZORPAY_KEY + ":" + env.RAZORPAY_SECRET).toString(
              "base64",
            ),
        },
      },
    );
    requireThat(response.ok, "GATEWAY_ERROR", 502);
    const result = z
      .object({
        id: z.literal(x.razorpay_payment_id),
        order_id: z.literal(x.razorpay_order_id),
        currency: z.literal("INR"),
        amount: z.literal(payment.amount),
        status: z.string(),
      })
      .parse(await response.json());
    if (result.status !== "captured") return { pending: true };
    return applyCapture({ ...result, status: "captured" });
  },
);

route(
  "post",
  "/payments/status",
  "user",
  { orderId: id },
  async ({ orderId }, u) => {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        id: true,
        businessId: true,
        status: true,
        paymentState: true,
        total: true,
      },
    });
    await member(db, u, order.businessId);
    if (order.paymentState === "PAID")
      return { status: order.status, paymentState: order.paymentState };
    const payment = await db.payment.findFirst({
      where: { orderId },
      select: { providerRef: true, amount: true },
    });
    if (
      !payment?.providerRef ||
      !payment.providerRef.startsWith("order_") ||
      !env.RAZORPAY_KEY ||
      !env.RAZORPAY_SECRET
    )
      return { status: order.status, paymentState: order.paymentState };
    const response = await fetch(
      "https://api.razorpay.com/v1/orders/" +
        encodeURIComponent(payment.providerRef) +
        "/payments",
      {
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(env.RAZORPAY_KEY + ":" + env.RAZORPAY_SECRET).toString(
              "base64",
            ),
        },
      },
    );
    requireThat(response.ok, "GATEWAY_ERROR", 502);
    const { items } = z
      .object({
        items: z.array(
          z.object({
            id: str,
            order_id: z.literal(payment.providerRef),
            currency: z.literal("INR"),
            amount: z.number().int().positive(),
            status: z.string(),
          }),
        ),
      })
      .parse(await response.json());
    const captured = items.find(
      (p) =>
        p.status === "captured" &&
        p.amount === payment.amount &&
        p.amount === order.total,
    );
    if (captured)
      await applyCapture({ ...captured, currency: "INR", status: "captured" });
    const current = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, paymentState: true, expires: true },
    });
    return {
      ...current,
      retryAllowed:
        current.status === "PENDING" &&
        current.expires > new Date() &&
        items.every((p) => p.status === "failed"),
    };
  },
);
