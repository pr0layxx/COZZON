import {
  route,
  id,
  str,
  amount,
  qty,
  pin,
  page,
  bounds,
  paged,
} from "./http.js";
import { z } from "zod";
import { atomic, db, requireThat, emit, redis } from "./core.js";
import type { Prisma } from "@prisma/client";
const slug = z.string().regex(/^[a-z0-9-]{1,150}$/);
export const date = z.iso.datetime().transform((s) => new Date(s));
route(
  "post",
  "/admin/categories",
  "catalog",
  { name: str, slug, parentId: id.optional() },
  async (data) => {
    const category = await db.category.create({ data });
    await redis.incr("categories:version");
    return category;
  },
);
route("get", "/categories", "public", { ...page }, async (q) => {
  const version = await redis.get("categories:version");
  const key = "categories:" + version + ":" + q.page + ":" + q.limit;
  const cache = await redis.get(key);
  if (cache) return JSON.parse(cache);
  const rows = await db.category.findMany({
    ...bounds(q),
    orderBy: { slug: "asc" },
  });
  await redis.set(key, JSON.stringify(rows), "EX", 60);
  return rows;
});
route(
  "post",
  "/admin/products",
  "catalog",
  {
    name: str,
    slug,
    categoryId: id,
    attributes: z.record(str, str),
    moq: qty,
    maximum: qty.default(10000),
    step: qty.default(1),
    mix: z.boolean().default(true),
    inclusive: z.boolean().default(false),
    hsn: z.string().regex(/^\d{4,8}$/),
    variants: z
      .array(
        z.strictObject({
          sku: str,
          size: str,
          colour: str,
          price: amount,
          cost: amount,
          minimum: qty.default(1),
        }),
      )
      .min(1)
      .max(100),
  },
  ({ variants, ...data }) =>
    db.product.create({
      data: {
        ...data,
        status: "DRAFT",
        VariantproductRows: { create: variants },
      },
      include: { VariantproductRows: true },
    }),
);
route(
  "post",
  "/admin/products/status",
  "catalog",
  { productId: id, status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]) },
  (x) =>
    atomic(async (t) => {
      const p = await t.product.update({
        where: { id: x.productId },
        data: { status: x.status },
      });
      await t.revision.create({
        data: { productId: p.id, snapshot: JSON.parse(JSON.stringify(p)) },
      });
      return p;
    }),
);
route(
  "post",
  "/admin/tiers",
  "pricing",
  {
    productId: id,
    variantId: id.optional(),
    businessId: id.optional(),
    segment: str.optional(),
    minimum: qty,
    price: amount,
    start: date,
    end: date.optional(),
  },
  async (data) => {
    requireThat(!data.end || data.end > data.start, "INVALID_INTERVAL");
    return db.tier.create({ data });
  },
);
route(
  "post",
  "/admin/tax",
  "finance",
  { hsn: str, rate: z.int().min(0).max(10000), start: date },
  (data) => db.tax.create({ data }),
);
route(
  "get",
  "/products",
  "public",
  {
    ...page,
    q: str.optional(),
    categoryId: id.optional(),
    slug: slug.optional(),
    maxPrice: z.coerce.number().positive().optional(),
    sort: z.enum(["name", "createdAt"]).default("name"),
  },
  async (q) => {
    const where: Prisma.ProductWhereInput = {
      status: "ACTIVE",
      slug: q.slug,
      categoryId: q.categoryId,
      name: { contains: q.q },
      VariantproductRows: {
        some: { active: true, price: { lte: q.maxPrice } },
      },
    };
    const [rows, total] = await db.$transaction([
      db.product.findMany({
        where,
        ...bounds(q),
        orderBy: [{ [q.sort]: "asc" }, { id: "asc" }],
        include: {
          MediaproductRows: {
            select: { id: true, position: true },
            orderBy: { position: "asc" },
            take: 2,
          },
          VariantproductRows: {
            where: { active: true },
            select: {
              id: true,
              sku: true,
              size: true,
              colour: true,
              price: true,
              minimum: true,
            },
          },
        },
      }),
      db.product.count({ where }),
    ]);
    return paged(rows, total, q);
  },
);
route(
  "post",
  "/interests",
  "user",
  { productId: id, kind: z.enum(["WISHLIST", "VIEW"]) },
  (x, userId) =>
    db.interest.upsert({
      where: { userId_productId_kind: { ...x, userId } },
      create: { ...x, userId },
      update: { updatedAt: new Date() },
    }),
);
route(
  "post",
  "/admin/warehouses",
  "inventory",
  { name: str, state: z.string().length(2), pin },
  (data) => db.warehouse.create({ data }),
);
route(
  "post",
  "/admin/stock",
  "inventory",
  {
    warehouseId: id,
    variantId: id,
    delta: z.int().min(-1000000).max(1000000),
    reason: str,
  },
  ({ delta, reason, ...key }, actorId) =>
    atomic(async (t) => {
      const s = await t.stock.upsert({
        where: { variantId_warehouseId: key },
        create: { ...key, physical: delta },
        update: { physical: { increment: delta } },
      });
      await t.movement.create({
        data: { stockId: s.id, delta, reason, actorId },
      });
      if (s.physical - s.reserved - s.damaged <= s.threshold)
        await emit(t, "StockBelowThreshold", { stockId: s.id });
      return s;
    }),
);
route("get", "/admin/stock", "inventory", { ...page, warehouseId: id }, (q) =>
  db.stock.findMany({
    where: { warehouseId: q.warehouseId },
    orderBy: { id: "asc" },
    ...bounds(q),
  }),
);
