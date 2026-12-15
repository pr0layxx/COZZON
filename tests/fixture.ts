import { db, secret, after, redis, digest } from "../src/core.js";
import { env } from "../src/config.js";
import { login, passwordHash } from "../src/auth.js";
import { app } from "../src/app.js";
import request from "supertest";
import { afterAll } from "vitest";
if (
  env.NODE_ENV !== "test" ||
  !new URL(env.DATABASE_URL).pathname.endsWith("_test")
)
  throw Error("Use isolated *_test schema");
afterAll(async () => {
  await db.$disconnect();
  redis.disconnect();
});
export const api = request(app);
export const prefix = "/api/v1";
export async function fixture() {
  const name = secret(),
    email = name.slice(0, 20) + "@example.org",
    password = secret();
  const user = await db.user.create({
    data: { name, email, password: await passwordHash(password) },
  });
  const tokens = await login({ identifier: email, password });
  const business = await db.business.create({
    data: {
      name,
      approved: true,
      MemberbusinessRows: { create: { userId: user.id, owner: true } },
    },
  });
  const address = await db.address.create({
    data: {
      businessId: business.id,
      street: "Main",
      city: "Kolkata",
      pin: "700001",
      state: "19",
    },
  });
  const warehouse = await db.warehouse.create({
    data: { name, state: "19", pin: "700001" },
  });
  const category = await db.category.create({ data: { slug: name, name } });
  const product = await db.product.create({
    data: {
      name,
      slug: name,
      categoryId: category.id,
      status: "ACTIVE",
      moq: 10,
      hsn: name,
      attributes: {},
    },
  });
  await db.tax.create({ data: { hsn: name, start: after(-60), rate: 500 } });
  await db.tier.create({
    data: { productId: product.id, minimum: 10, price: 900, start: after(-60) },
  });
  const lines = [];
  for (const size of ["S", "M"]) {
    const v = await db.variant.create({
      data: {
        sku: name + size,
        size,
        colour: size === "S" ? "Red" : "Blue",
        productId: product.id,
        price: 1000,
      },
    });
    await db.stock.create({
      data: { variantId: v.id, warehouseId: warehouse.id, physical: 5 },
    });
    lines.push({ variantId: v.id, quantity: 5 });
  }
  const post = (path: string, data: object) =>
    api
      .post(prefix + path)
      .set("Authorization", "Bearer " + tokens.access)
      .send(data);
  const basket = {
    businessId: business.id,
    warehouseId: warehouse.id,
    addressId: address.id,
    lines,
  };
  const preview = await post("/checkout/preview", basket).expect(200);
  const command = {
    ...basket,
    requestKey: secret(),
    version: preview.body.data.version,
  };
  const staff = async () => {
    const role = await db.role.create({ data: { name, permissions: ["*"] } });
    await db.user.update({
      where: { id: user.id },
      data: { roleId: role.id, staff: true },
    });
  };
  return {
    user,
    business,
    tokens,
    post,
    command,
    staff,
    signature: (raw: string) => digest(raw, env.WEBHOOK_SECRET!),
  };
}
