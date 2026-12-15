import { z } from "zod";
import { route, id, qty, str, amount, bounds, page } from "./http.js";
import { member } from "./auth.js";
import { db, atomic, requireThat, emit } from "./core.js";
import { date } from "./catalog.routes.js";
route(
  "post",
  "/admin/manufacturers",
  "procurement",
  { name: str, contact: str },
  (data) => db.manufacturer.create({ data }),
);
route(
  "post",
  "/admin/purchases",
  "procurement",
  {
    warehouseId: id,
    manufacturerId: id,
    expected: date,
    lines: z
      .array(z.strictObject({ variantId: id, quantity: qty, cost: amount }))
      .min(1)
      .max(50),
  },
  ({ lines, ...data }) =>
    db.purchase.create({
      data: {
        ...data,
        status: "DRAFT",
        PurchaseItempurchaseRows: { create: lines },
      },
      include: { PurchaseItempurchaseRows: true },
    }),
);
route(
  "post",
  "/admin/purchases/approve",
  "purchasing",
  { purchaseId: id },
  (x) =>
    atomic(async (t) => {
      const purchase = await t.purchase.update({
        where: { id: x.purchaseId, status: "DRAFT" },
        data: { status: "APPROVED" },
        include: {
          PurchaseItempurchaseRows: { orderBy: { variantId: "asc" } },
        },
      });
      for (const i of purchase.PurchaseItempurchaseRows) {
        const key = {
          variantId: i.variantId,
          warehouseId: purchase.warehouseId,
        };
        await t.stock.upsert({
          where: { variantId_warehouseId: key },
          create: { ...key, incoming: i.quantity },
          update: { incoming: { increment: i.quantity } },
        });
      }
      return purchase;
    }),
);
route(
  "post",
  "/admin/receipts",
  "inventory",
  { itemId: id, accepted: z.int().min(0), rejected: z.int().min(0) },
  (x, actorId) =>
    atomic(async (t) => {
      const i = await t.purchaseItem.findUniqueOrThrow({
        where: { id: x.itemId, purchase: { status: "APPROVED" } },
        include: { purchase: true },
      });
      const count = x.accepted + x.rejected;
      requireThat(
        count > 0 && i.received + count <= i.quantity,
        "EXCESS_RECEIPT",
      );
      await t.purchaseItem.update({
        where: { id: i.id },
        data: { received: { increment: count } },
      });
      const s = await t.stock.update({
        where: {
          variantId_warehouseId: {
            variantId: i.variantId,
            warehouseId: i.purchase.warehouseId,
          },
        },
        data: {
          incoming: { decrement: count },
          physical: { increment: x.accepted },
        },
      });
      await t.movement.create({
        data: {
          stockId: s.id,
          delta: x.accepted,
          reason: i.purchaseId,
          actorId,
        },
      });
      const items = await t.purchaseItem.findMany({
        where: { purchaseId: i.purchaseId },
      });
      if (items.every((line) => line.received === line.quantity))
        await t.purchase.update({
          where: { id: i.purchaseId },
          data: { status: "RECEIVED" },
        });
      return t.receipt.create({ data: x });
    }),
);
route(
  "post",
  "/admin/transfers",
  "inventory",
  { from: id, to: id, variantId: id, quantity: qty },
  (x, actorId) =>
    atomic(async (t) => {
      requireThat(x.from !== x.to, "SAME_WAREHOUSE");
      for (const warehouseId of [x.from, x.to].sort()) {
        const delta = warehouseId === x.from ? -x.quantity : x.quantity;
        const s = await t.stock.update({
          where: {
            variantId_warehouseId: { warehouseId, variantId: x.variantId },
          },
          data: { physical: { increment: delta } },
        });
        await t.movement.create({
          data: {
            stockId: s.id,
            delta,
            actorId,
            reason: "Transfer " + x.from + " to " + x.to,
          },
        });
      }
      return { transferred: x.quantity };
    }),
);
route(
  "post",
  "/rfqs",
  "user",
  { businessId: id, details: z.record(str, str) },
  (x, u) =>
    atomic(async (t) => {
      await member(t, u, x.businessId);
      return t.rfq.create({ data: { ...x, status: "OPEN" } });
    }),
);
route("get", "/rfqs", "user", { businessId: id, ...page }, async (q, u) => {
  await member(db, u, q.businessId);
  return db.rfq.findMany({
    where: { businessId: q.businessId },
    include: { QuoterfqRows: { orderBy: { version: "desc" }, take: 10 } },
    orderBy: { createdAt: "desc" },
    ...bounds(q),
  });
});
route(
  "post",
  "/admin/quotes",
  "sales",
  {
    rfqId: id,
    expires: date,
    terms: str,
    lines: z
      .array(z.strictObject({ variantId: id, quantity: qty, price: amount }))
      .min(1)
      .max(50),
  },
  (x) =>
    atomic(async (t) => {
      requireThat(x.expires > new Date(), "EXPIRED");
      await t.rfq.findUniqueOrThrow({ where: { id: x.rfqId, status: "OPEN" } });
      const version = 1 + (await t.quote.count({ where: { rfqId: x.rfqId } }));
      await t.quote.updateMany({
        where: { rfqId: x.rfqId, status: "OFFERED" },
        data: { status: "SUPERSEDED" },
      });
      return t.quote.create({
        data: {
          rfqId: x.rfqId,
          expires: x.expires,
          version,
          status: "OFFERED",
          snapshot: { terms: x.terms, lines: x.lines },
        },
      });
    }),
);
route(
  "post",
  "/quotes/decision",
  "user",
  { quoteId: id, accept: z.boolean() },
  (x, u) =>
    atomic(async (t) => {
      const quote = await t.quote.findUniqueOrThrow({
        where: {
          id: x.quoteId,
          status: "OFFERED",
          expires: { gt: new Date() },
        },
        include: { rfq: true },
      });
      await member(t, u, quote.rfq.businessId, true);
      const status = x.accept ? "ACCEPTED" : "REJECTED";
      await t.rfq.update({
        where: { id: quote.rfqId, status: "OPEN" },
        data: { status },
      });
      await emit(t, "QuoteDecision", { quoteId: quote.id, userId: u, status });
      return t.quote.update({ where: { id: x.quoteId }, data: { status } });
    }),
);
route(
  "post",
  "/admin/coupons",
  "pricing",
  {
    code: str,
    minimum: amount,
    remaining: qty,
    discount: amount,
    percent: z.boolean(),
    start: date,
    end: date,
    businessId: id.optional(),
  },
  async (data) => {
    requireThat(
      data.end > data.start && (!data.percent || data.discount < 10000),
      "INVALID_COUPON",
    );
    return db.coupon.create({ data });
  },
);
