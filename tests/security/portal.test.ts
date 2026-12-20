import { it, expect } from "vitest";
import { api, prefix, fixture } from "../fixture.js";
import { db, secret } from "../../src/core.js";
it("prevents catalog staff publishing another user’s private asset", async () => {
  const f = await fixture();
  await f.staff();
  const owner = await db.user.create({
    data: {
      email: secret() + "@example.test",
      name: "Other",
      password: "disabled",
      active: false,
    },
  });
  const asset = await db.asset.create({
    data: { key: secret(), userId: owner.id, mime: "image/webp", bytes: 20 },
  });
  const { productId } = await db.variant.findUniqueOrThrow({
    where: { id: f.command.lines[0].variantId },
  });
  await f
    .post("/admin/products/photo", {
      assetId: asset.id,
      productId,
      position: 0,
    })
    .expect(404);
  expect(await db.media.count({ where: { assetId: asset.id } })).toBe(0);
});
it("exposes public volume pricing and available quantities without internal cost", async () => {
  const { command } = await fixture();
  const p = await db.product.findFirstOrThrow({
    where: { VariantproductRows: { some: { id: command.lines[0].variantId } } },
  });
  const result = await api
    .get(prefix + "/products/availability")
    .query({ productId: p.id })
    .expect(200);
  expect(result.body.data.tiers[0].price).toBe(900);
  expect(result.body.data.availability[0].available).toBe(5);
  expect(result.text).not.toMatch(/cost|businessId|physical|reserved/);
});
it("restricts staff directories and limits identity fields", async () => {
  const { staff, tokens } = await fixture();
  const get = (path: string) =>
    api.get(prefix + path).set("Authorization", "Bearer " + tokens.access);
  for (const path of [
    "/admin/users",
    "/admin/businesses",
    "/admin/products",
    "/admin/roles",
    "/admin/policy",
    "/admin/rfqs",
    "/admin/customizations",
    "/admin/manufacturers",
    "/admin/purchases",
  ])
    await get(path).expect(403);
  await staff();
  const employees = await get("/admin/users").expect(200);
  expect(employees.text).not.toMatch(/password|digest|mobile/);
  expect((await get("/me")).body.data.role.permissions).toEqual(["*"]);
});
