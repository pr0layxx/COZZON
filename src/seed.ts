import { db, requireThat } from "./core.js";
import { local } from "./config.js";
import { passwordHash } from "./auth.js";
import { z } from "zod";
try {
  if (process.env.BOOTSTRAP_EMAIL) {
    const email = z.email().toLowerCase().parse(process.env.BOOTSTRAP_EMAIL);
    const password = await passwordHash(
      z.string().min(20).parse(process.env.BOOTSTRAP_PASSWORD),
    );
    await db.user.create({
      data: {
        email,
        password,
        name: "Administrator",
        staff: true,
        role: {
          create: { name: "Bootstrap administrator", permissions: ["*"] },
        },
      },
    });
  } else {
    requireThat(local, "BOOTSTRAP_REQUIRED");
    const slug = "cotton-tee";
    const c = await db.category.upsert({
      where: { slug: "tees" },
      create: { name: "Tees", slug: "tees" },
      update: {},
    });
    const product = await db.product.upsert({
      where: { slug },
      create: {
        slug,
        name: "Cotton tee",
        categoryId: c.id,
        status: "ACTIVE",
        attributes: { fabric: "Cotton", gsm: "180" },
        hsn: "6109",
        moq: 10,
      },
      update: {},
    });
    const warehouse = await db.warehouse.upsert({
      where: { name: "Kolkata" },
      create: { name: "Kolkata", pin: "700001", state: "19" },
      update: {},
    });
    for (const size of ["S", "M", "L"]) {
      const sku = "TEE-" + size;
      const v = await db.variant.upsert({
        where: { sku },
        create: {
          productId: product.id,
          sku,
          size,
          colour: "Blue",
          price: 25000,
          cost: 15000,
        },
        update: {},
      });
      const key = { variantId: v.id, warehouseId: warehouse.id };
      await db.stock.upsert({
        where: { variantId_warehouseId: key },
        create: { ...key, physical: 100 },
        update: {},
      });
    }
    const key = { hsn: "6109", start: new Date("2025-01-01T00:00:00Z") };
    await db.tax.upsert({
      where: { hsn_start: key },
      create: { ...key, rate: 500 },
      update: {},
    });
  }
} finally {
  await db.$disconnect();
}
