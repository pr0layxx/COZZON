import { z } from "zod";
import { route, id, qty, str, page, bounds } from "./http.js";
import { atomic, db, requireThat } from "./core.js";
import { member } from "./auth.js";
const kind = z.enum([
  "NECK_LABEL",
  "HANG_TAG",
  "PRINT",
  "EMBROIDERY",
  "PACKAGING",
]);
const terms = z.strictObject({
  enabled: z.boolean(),
  minimum: qty,
  setup: z.int().min(0).max(10000000),
  unit: z.int().min(0).max(100000),
  days: qty,
});
route(
  "post",
  "/admin/customization/terms",
  "settings",
  { kind, terms },
  (x) => {
    const key = "customization." + x.kind;
    return db.setting.upsert({
      where: { key },
      create: { key, value: x.terms },
      update: { value: x.terms },
    });
  },
);
route(
  "post",
  "/customizations",
  "user",
  { businessId: id, kind, quantity: qty, notes: str },
  (x, u) =>
    atomic(async (t) => {
      await member(t, u, x.businessId);
      const config = await t.setting.findUnique({
        where: { key: "customization." + x.kind },
      });
      requireThat(config, "CUSTOMIZATION_DISABLED");
      const rule = terms.parse(config.value);
      requireThat(rule.enabled, "CUSTOMIZATION_DISABLED");
      requireThat(x.quantity >= rule.minimum, "MOQ");
      return t.customization.create({
        data: {
          businessId: x.businessId,
          kind: x.kind,
          status: "REQUESTED",
          specification: {
            ...x,
            terms: rule,
            total: rule.setup + x.quantity * rule.unit,
          },
        },
      });
    }),
);
route(
  "post",
  "/customizations/artwork",
  "user",
  { customizationId: id, assetId: id },
  (x, u) =>
    atomic(async (t) => {
      const c = await t.customization.findUniqueOrThrow({
        where: {
          id: x.customizationId,
          status: { in: ["REQUESTED", "REVIEW"] },
        },
      });
      await member(t, u, c.businessId);
      await t.asset.findUniqueOrThrow({ where: { id: x.assetId, userId: u } });
      const version =
        1 + (await t.artwork.count({ where: { customizationId: c.id } }));
      await t.customization.update({
        where: { id: c.id },
        data: { status: "REVIEW" },
      });
      return t.artwork.create({ data: { ...x, version } });
    }),
);
route(
  "post",
  "/customizations/approve",
  "user",
  { customizationId: id, version: qty },
  (x, u) =>
    atomic(async (t) => {
      const c = await t.customization.findUniqueOrThrow({
        where: { id: x.customizationId, status: "REVIEW" },
      });
      await member(t, u, c.businessId, true);
      const latest = await t.artwork.findFirstOrThrow({
        where: { customizationId: c.id },
        orderBy: { version: "desc" },
      });
      requireThat(x.version === latest.version, "STALE_ARTWORK");
      await t.artwork.update({
        where: { id: latest.id },
        data: { approved: true },
      });
      return t.customization.update({
        where: { id: c.id },
        data: { status: "APPROVED" },
      });
    }),
);
route(
  "get",
  "/customizations",
  "user",
  { businessId: id, ...page },
  async (q, u) => {
    await member(db, u, q.businessId);
    return db.customization.findMany({
      where: { businessId: q.businessId },
      ...bounds(q),
      orderBy: { createdAt: "desc" },
    });
  },
);
route(
  "post",
  "/admin/customization/status",
  "production",
  { customizationId: id, status: z.enum(["IN_PRODUCTION", "COMPLETE"]) },
  (x) =>
    db.customization.update({
      where: {
        id: x.customizationId,
        status: x.status === "COMPLETE" ? "IN_PRODUCTION" : "APPROVED",
      },
      data: { status: x.status },
    }),
);
