import { route, id, str, qty, page, bounds } from "./http.js";
import { member } from "./auth.js";
import { atomic, db, requireThat, rules, emit } from "./core.js";
import { z } from "zod";
import { DateTime } from "luxon";
import { date } from "./catalog.routes.js";
route(
  "post",
  "/admin/shipments",
  "shipping",
  {
    orderId: id,
    itemId: id,
    quantity: qty,
    carrier: str,
    awb: str,
    grams: qty,
    dimensions: z.tuple([qty, qty, qty]),
  },
  (x) =>
    atomic(async (t) => {
      const order = await t.order.findUniqueOrThrow({
        where: {
          id: x.orderId,
          status: "CONFIRMED",
          paymentState: { in: ["PAID", "NO_CHARGE"] },
        },
      });
      const item = await t.orderItem.findUniqueOrThrow({
        where: { id: x.itemId, orderId: x.orderId },
      });
      requireThat(
        item.shipped + x.quantity <= item.quantity,
        "EXCESS_SHIPMENT",
      );
      await t.orderItem.update({
        where: { id: item.id },
        data: { shipped: { increment: x.quantity } },
      });
      const shipment = await t.shipment.create({
        data: {
          orderId: x.orderId,
          carrier: x.carrier,
          awb: x.awb,
          status: "DISPATCHED",
          ShipmentItemshipmentRows: {
            create: { itemId: item.id, quantity: x.quantity },
          },
          ParcelshipmentRows: {
            create: { grams: x.grams, dimensions: x.dimensions },
          },
        },
      });
      const items = await t.orderItem.findMany({
        where: { orderId: x.orderId },
      });
      await t.order.update({
        where: { id: x.orderId },
        data: {
          fulfilment: items.every((i) => i.shipped === i.quantity)
            ? "SHIPPED"
            : "PARTIAL",
        },
      });
      await emit(t, "ShipmentDispatched", {
        userId: order.userId,
        shipmentId: shipment.id,
      });
      return shipment;
    }),
);
route(
  "post",
  "/admin/delivery",
  "shipping",
  { shipmentId: id, reference: str },
  (x) =>
    atomic(async (t) => {
      const s = await t.shipment.update({
        where: { id: x.shipmentId, status: "DISPATCHED" },
        data: { status: "DELIVERED" },
        include: { ShipmentItemshipmentRows: true },
      });
      await t.tracking.create({
        data: { ...x, status: "DELIVERED", occurred: new Date() },
      });
      for (const line of s.ShipmentItemshipmentRows)
        await t.orderItem.update({
          where: { id: line.itemId },
          data: { delivered: { increment: line.quantity } },
        });
      const items = await t.orderItem.findMany({
        where: { orderId: s.orderId },
      });
      if (items.every((i) => i.quantity === i.delivered))
        await t.order.update({
          where: { id: s.orderId },
          data: { fulfilment: "DELIVERED" },
        });
      return s;
    }),
);
route(
  "post",
  "/claims",
  "user",
  {
    itemId: id,
    quantity: qty,
    reason: z.enum(["DEFECT", "MISSING", "INCORRECT"]),
  },
  (x, u) =>
    atomic(async (t) => {
      const i = await t.orderItem.findUniqueOrThrow({
        where: { id: x.itemId },
        include: { order: true },
      });
      await member(t, u, i.order.businessId);
      const cutoff = new Date(
        Date.now() - (await rules(t)).claimDays * 86400000,
      );
      const eligible = await t.shipmentItem.aggregate({
        where: {
          itemId: x.itemId,
          shipment: {
            TrackingshipmentRows: {
              some: { status: "DELIVERED", occurred: { gte: cutoff } },
            },
          },
        },
        _sum: { quantity: true },
      });
      requireThat(
        i.claimed + x.quantity <= (eligible._sum.quantity ?? 0),
        "INELIGIBLE_CLAIM",
      );
      await t.orderItem.update({
        where: { id: i.id },
        data: { claimed: { increment: x.quantity } },
      });
      return t.claim.create({ data: { ...x, status: "SUBMITTED" } });
    }),
);
route(
  "post",
  "/admin/claims",
  "support",
  { claimId: id, approve: z.boolean() },
  (x) =>
    atomic(async (t) => {
      const c = await t.claim.update({
        where: { id: x.claimId, status: "SUBMITTED" },
        data: { status: x.approve ? "APPROVED" : "REJECTED" },
      });
      if (!x.approve)
        await t.orderItem.update({
          where: { id: c.itemId },
          data: { claimed: { decrement: c.quantity } },
        });
      return c;
    }),
);
route("post", "/admin/invoices", "finance", { orderId: id }, (x) =>
  atomic(async (t) => {
    const o = await t.order.findUniqueOrThrow({
      where: { id: x.orderId, paymentState: "PAID" },
    });
    const existing = await t.invoice.findFirst({
      where: { orderId: o.id, kind: "SALE" },
    });
    if (existing) return existing;
    const now = DateTime.now().setZone((await rules(t)).zone);
    const year = String(now.year - (now.month < 4 ? 1 : 0));
    const seq = await t.sequence.upsert({
      where: { year },
      create: { year, value: 1 },
      update: { value: { increment: 1 } },
    });
    return t.invoice.create({
      data: {
        orderId: o.id,
        kind: "SALE",
        number: year + "/" + seq.value,
        snapshot: o.snapshot!,
      },
    });
  }),
);
route("get", "/invoices", "user", { businessId: id, ...page }, async (q, u) => {
  await member(db, u, q.businessId);
  return db.invoice.findMany({
    where: { order: { businessId: q.businessId } },
    ...bounds(q),
    orderBy: { createdAt: "desc" },
  });
});
route("get", "/admin/revenue", "analytics", { start: date, end: date }, (q) =>
  db.ledger.aggregate({
    where: { createdAt: { gte: q.start, lt: q.end } },
    _sum: { amount: true },
    _count: true,
  }),
);
route("get", "/notifications", "user", page, (q, userId) =>
  db.notification.findMany({
    where: { userId },
    ...bounds(q),
    orderBy: { createdAt: "desc" },
  }),
);
route(
  "get",
  "/admin/orders",
  "shipping",
  { ...page, status: str.optional() },
  (q) =>
    db.order.findMany({
      where: { status: q.status },
      include: { OrderItemorderRows: true, ShipmentorderRows: true },
      ...bounds(q),
      orderBy: { createdAt: "desc" },
    }),
);
route(
  "get",
  "/admin/claims",
  "support",
  { ...page, status: str.optional() },
  (q) =>
    db.claim.findMany({
      where: { status: q.status },
      ...bounds(q),
      orderBy: { createdAt: "desc" },
    }),
);
route("get", "/admin/audit", "*", page, (q) =>
  db.audit.findMany({ ...bounds(q), orderBy: { createdAt: "desc" } }),
);
route("get", "/admin/reconciliation", "finance", page, (q) =>
  db.payment.findMany({
    where: {
      OR: [
        { status: { in: ["UNKNOWN", "SENDING"] } },
        { ReconciliationpaymentRows: { some: {} } },
      ],
    },
    include: { ReconciliationpaymentRows: true },
    ...bounds(q),
    orderBy: { createdAt: "desc" },
  }),
);
route("get", "/warehouses", "user", page, (q) =>
  db.warehouse.findMany({
    ...bounds(q),
    orderBy: { name: "asc" },
    select: { id: true, name: true, state: true },
  }),
);
route(
  "get",
  "/addresses",
  "user",
  { ...page, businessId: id },
  async (q, u) => {
    await member(db, u, q.businessId);
    return db.address.findMany({
      where: { businessId: q.businessId },
      ...bounds(q),
      orderBy: { createdAt: "desc" },
    });
  },
);
