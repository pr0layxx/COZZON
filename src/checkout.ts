import { z } from "zod";
import { route, id, qty, str, bounds, page } from "./http.js";
import {
  atomic,
  requireThat,
  digest,
  after,
  emit,
  rules,
  type Tx,
  db,
} from "./core.js";
import { member } from "./auth.js";
import { price, taxes } from "./pricing.js";
const lines = z
  .array(z.strictObject({ variantId: id, quantity: qty }))
  .min(1)
  .max(50)
  .refine((a) => new Set(a.map((i) => i.variantId)).size === a.length);
const basket = {
  businessId: id,
  addressId: id,
  warehouseId: id,
  coupon: str.optional(),
  lines,
};
type Basket = z.infer<z.ZodObject<typeof basket>>;
async function calculate(t: Tx, x: Basket, user: string, manual: boolean) {
  const now = new Date(),
    config = await rules(t);
  const business = manual
    ? await t.business.findUniqueOrThrow({ where: { id: x.businessId } })
    : await member(t, user, x.businessId);
  requireThat(business.approved, "BUSINESS_PENDING", 403);
  const address = await t.address.findUniqueOrThrow({
    where: { id: x.addressId, businessId: business.id },
  });
  const warehouse = await t.warehouse.findUniqueOrThrow({
    where: { id: x.warehouseId },
  });
  const ids = x.lines.map((l) => l.variantId).sort();
  const variants = await t.variant.findMany({
    where: { id: { in: ids }, active: true, product: { status: "ACTIVE" } },
    include: { product: true },
    orderBy: { id: "asc" },
  });
  requireThat(variants.length === ids.length, "UNAVAILABLE");
  const tiers = await t.tier.findMany({
    where: {
      productId: { in: variants.map((v) => v.productId) },
      start: { lte: now },
      OR: [{ end: null }, { end: { gt: now } }],
    },
  });
  const tax = await t.tax.findMany({
    where: {
      hsn: { in: variants.map((v) => v.product.hsn) },
      start: { lte: now },
    },
    orderBy: { start: "desc" },
  });
  const stock = await t.stock.findMany({
    where: { variantId: { in: ids }, warehouseId: warehouse.id },
    orderBy: { variantId: "asc" },
  });
  const quantity = (id: string) =>
    x.lines.find((l) => l.variantId === id)!.quantity;
  const items = variants.map((v) => {
    const s = stock.find((s) => s.variantId === v.id),
      n = quantity(v.id),
      p = v.product;
    requireThat(
      s && s.physical - s.reserved - s.damaged >= n,
      "INSUFFICIENT_STOCK",
    );
    const rate = tax.find((r) => r.hsn === p.hsn);
    requireThat(rate, "TAX_UNCONFIGURED");
    const unit = price(
      v,
      p,
      tiers,
      n,
      variants
        .filter((w) => w.productId === p.id)
        .reduce((a, w) => a + quantity(w.id), 0),
      business.id,
      business.segment,
    );
    return {
      variantId: v.id,
      stockId: s.id,
      quantity: n,
      snapshot: {
        sku: v.sku,
        name: p.name,
        size: v.size,
        colour: v.colour,
        hsn: p.hsn,
        unit,
        rate: rate.rate,
        ...taxes(
          unit * n,
          rate.rate,
          p.inclusive,
          address.state === warehouse.state,
        ),
      },
    };
  });
  const coupon = x.coupon
    ? await t.coupon.findUnique({ where: { code: x.coupon } })
    : null;
  if (x.coupon) {
    const subtotal = items.reduce((sum, i) => sum + i.snapshot.base, 0);
    requireThat(
      coupon &&
        (!coupon.businessId || coupon.businessId === business.id) &&
        coupon.start <= now &&
        coupon.end > now &&
        coupon.remaining > 0 &&
        subtotal >= coupon.minimum,
      "INVALID_COUPON",
    );
    const discount = coupon.percent
      ? Math.round((subtotal * coupon.discount) / 10000)
      : coupon.discount;
    requireThat(discount < subtotal, "EXCESS_DISCOUNT");
    let cumulative = 0,
      allocated = 0;
    for (const item of items) {
      const line = item.snapshot;
      cumulative += line.base;
      const share =
        Number((BigInt(discount) * BigInt(cumulative)) / BigInt(subtotal)) -
        allocated;
      allocated += share;
      Object.assign(
        line,
        { discount: share },
        taxes(
          line.base - share,
          line.rate,
          false,
          address.state === warehouse.state,
        ),
      );
    }
  }
  const total = items.reduce(
    (sum, i) => sum + i.snapshot.total,
    config.shipping,
  );
  requireThat(total > 0 && total <= 2147483647, "ORDER_LIMIT");
  return {
    items,
    total,
    couponId: coupon?.id ?? null,
    shipping: config.shipping,
    address: {
      street: address.street,
      city: address.city,
      pin: address.pin,
      state: address.state,
    },
    business: business.name,
    gstin: business.gstin,
    warehouseId: warehouse.id,
  };
}
route("post", "/checkout/preview", "user", basket, (x, u) =>
  atomic(async (t) => {
    const result = await calculate(t, x, u, false);
    return { ...result, version: digest(JSON.stringify(result)) };
  }),
);
const command = {
  ...basket,
  requestKey: z.string().regex(/^[a-z0-9-]{16,64}$/),
};
export function checkout(
  x: Basket & { requestKey: string; version?: string; leadId?: string },
  actorId: string,
  manual = false,
) {
  return atomic(async (t) => {
    const key = {
      actorId,
      operation: manual ? "manual" : "checkout",
      requestKey: x.requestKey,
    };
    const hash = digest(JSON.stringify(x));
    const prior = await t.replay.findUnique({
      where: { actorId_operation_requestKey: key },
    });
    if (prior) {
      requireThat(prior.digest === hash, "KEY_CONFLICT");
      return prior.response;
    }
    const result = await calculate(t, x, actorId, manual);
    requireThat(
      manual || digest(JSON.stringify(result)) === x.version,
      "PRICE_CHANGED",
    );
    const expires = after((await rules(t)).holdMinutes);
    const session = await t.checkout.create({
      data: { businessId: x.businessId, snapshot: result, expires },
    });
    const order = await t.order.create({
      data: {
        userId: actorId,
        businessId: x.businessId,
        leadId: x.leadId,
        checkoutId: session.id,
        snapshot: result,
        total: result.total,
        expires,
        status: "PENDING",
        paymentState: "PENDING",
        fulfilment: "OPEN",
      },
    });
    if (result.couponId) {
      await t.coupon.update({
        where: { id: result.couponId, remaining: { gt: 0 } },
        data: { remaining: { decrement: 1 } },
      });
      await t.redemption.create({
        data: { couponId: result.couponId, orderId: order.id },
      });
    }
    for (const { stockId, ...line } of result.items) {
      await t.stock.update({
        where: { id: stockId },
        data: { reserved: { increment: line.quantity } },
      });
      await t.orderItem.create({
        data: {
          ...line,
          orderId: order.id,
          ReservationitemRows: {
            create: { stockId, quantity: line.quantity, status: "ACTIVE" },
          },
        },
      });
    }
    const response = {
      orderId: order.id,
      total: order.total,
      expires: expires.toISOString(),
    };
    await t.replay.create({ data: { ...key, digest: hash, response } });
    await emit(t, "OrderCreated", { orderId: order.id, userId: actorId });
    await emit(t, "ExpireOrder", { orderId: order.id }, expires);
    return response;
  });
}
route(
  "post",
  "/checkout",
  "user",
  { ...command, version: z.string().length(64) },
  (x, u) => checkout(x, u),
);
route(
  "post",
  "/admin/orders",
  "sales",
  { ...command, leadId: id.optional() },
  (x, u) => checkout(x, u, true),
);
route("get", "/orders", "user", { businessId: id, ...page }, async (q, u) => {
  await member(db, u, q.businessId);
  return db.order.findMany({
    where: { businessId: q.businessId },
    include: { OrderItemorderRows: true },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    ...bounds(q),
  });
});
export async function closeOrder(t: Tx, orderId: string, paid: boolean) {
  const holds = await t.reservation.findMany({
    where: { item: { orderId }, status: "ACTIVE" },
    orderBy: { stockId: "asc" },
  });
  requireThat(holds.length, "NO_RESERVATIONS");
  for (const h of holds) {
    await t.stock.update({
      where: { id: h.stockId },
      data: {
        reserved: { decrement: h.quantity },
        physical: { decrement: paid ? h.quantity : 0 },
      },
    });
    await t.reservation.update({
      where: { id: h.id },
      data: { status: paid ? "SOLD" : "RELEASED" },
    });
    if (paid)
      await t.movement.create({
        data: { stockId: h.stockId, delta: -h.quantity, reason: orderId },
      });
  }
  if (!paid) {
    const redemption = await t.redemption.findFirst({ where: { orderId } });
    if (redemption)
      await t.coupon.update({
        where: { id: redemption.couponId },
        data: { remaining: { increment: 1 } },
      });
  }
  return t.order.update({
    where: { id: orderId, status: "PENDING" },
    data: {
      status: paid ? "CONFIRMED" : "CANCELLED",
      paymentState: paid ? "PAID" : "VOID",
    },
  });
}
route("post", "/orders/cancel", "user", { orderId: id }, (x, u) =>
  atomic(async (t) => {
    const order = await t.order.findUniqueOrThrow({
      where: { id: x.orderId, status: "PENDING" },
    });
    await member(t, u, order.businessId);
    return closeOrder(t, order.id, false);
  }),
);
route(
  "post",
  "/cart",
  "user",
  {
    businessId: id,
    cartId: id.optional(),
    version: z.int().nonnegative(),
    lines,
  },
  (x, u) =>
    atomic(async (t) => {
      await member(t, u, x.businessId);
      const data = {
        businessId: x.businessId,
        expires: after(43200),
        CartItemcartRows: { create: x.lines },
      };
      if (!x.cartId) return t.cart.create({ data });
      return t.cart.update({
        where: { id: x.cartId, businessId: x.businessId, version: x.version },
        data: {
          ...data,
          version: { increment: 1 },
          CartItemcartRows: { deleteMany: {}, create: x.lines },
        },
      });
    }),
);
route("get", "/cart", "user", { businessId: id, cartId: id }, async (x, u) => {
  await member(db, u, x.businessId);
  return db.cart.findUniqueOrThrow({
    where: {
      id: x.cartId,
      businessId: x.businessId,
      expires: { gt: new Date() },
    },
    include: { CartItemcartRows: true },
  });
});

import { secret } from "./core.js";
const guest = z.string().regex(/^[a-f0-9]{64}$/);
route(
  "post",
  "/guest/cart",
  "public",
  { lines, token: guest.optional(), version: z.int().nonnegative().default(0) },
  async (x) => {
    const token = x.token ?? secret();
    const data = {
      expires: after(43200),
      CartItemcartRows: { create: x.lines },
    };
    const cart = x.token
      ? await db.cart.update({
          where: {
            guest: digest(token),
            businessId: null,
            version: x.version,
            expires: { gt: new Date() },
          },
          data: {
            ...data,
            version: { increment: 1 },
            CartItemcartRows: { deleteMany: {}, create: x.lines },
          },
        })
      : await db.cart.create({ data: { ...data, guest: digest(token) } });
    return { token, version: cart.version, expires: cart.expires };
  },
);
route("post", "/guest/cart/read", "public", { token: guest }, (x) =>
  db.cart.findUniqueOrThrow({
    where: {
      guest: digest(x.token),
      businessId: null,
      expires: { gt: new Date() },
    },
    select: { version: true, expires: true, CartItemcartRows: true },
  }),
);
route(
  "post",
  "/cart/merge",
  "user",
  {
    token: guest,
    businessId: id,
    cartId: id.optional(),
    version: z.int().nonnegative(),
  },
  (x, u) =>
    atomic(async (t) => {
      await member(t, u, x.businessId);
      const source = await t.cart.findUniqueOrThrow({
        where: {
          guest: digest(x.token),
          businessId: null,
          expires: { gt: new Date() },
        },
        include: { CartItemcartRows: true },
      });
      const target = x.cartId
        ? await t.cart.findUniqueOrThrow({
            where: {
              id: x.cartId,
              businessId: x.businessId,
              version: x.version,
              expires: { gt: new Date() },
            },
            include: { CartItemcartRows: true },
          })
        : null;
      const merged = new Map<string, number>();
      for (const line of [
        ...source.CartItemcartRows,
        ...(target?.CartItemcartRows ?? []),
      ])
        merged.set(
          line.variantId,
          (merged.get(line.variantId) ?? 0) + line.quantity,
        );
      const create = lines.parse(
        Array.from(merged, ([variantId, quantity]) => ({
          variantId,
          quantity,
        })),
      );
      await t.cart.update({
        where: { id: source.id },
        data: { guest: null, expires: new Date() },
      });
      const data = { businessId: x.businessId, expires: after(43200) };
      return target
        ? t.cart.update({
            where: { id: target.id },
            data: {
              ...data,
              version: { increment: 1 },
              CartItemcartRows: { deleteMany: {}, create },
            },
          })
        : t.cart.create({ data: { ...data, CartItemcartRows: { create } } });
    }),
);
