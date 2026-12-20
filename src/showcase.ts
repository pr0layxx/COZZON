import { db, after, requireThat } from "./core.js";
import { local, env } from "./config.js";
import { passwordHash } from "./auth.js";
import { randomUUID } from "node:crypto";
/** Explicit opt-in demo inventory for a loopback development database only. */
const styles = [
  [
    "boxy-tee",
    "Oversized T-shirt",
    "tees",
    "T-shirts",
    "Ivory",
    "240",
    35000,
    "Cotton jersey",
    "Black",
  ],
  [
    "pique-polo",
    "Piqué Polo",
    "polos",
    "Polo shirts",
    "Forest green",
    "220",
    42500,
    "Cotton piqué",
    "Ivory",
  ],
  [
    "heavy-hoodie",
    "Heavyweight Hoodie",
    "hoodies",
    "Hoodies",
    "Burgundy",
    "360",
    69500,
    "Brushed fleece",
    "Charcoal",
  ],
  [
    "crew-sweat",
    "Crewneck Sweatshirt",
    "sweatshirts",
    "Sweatshirts",
    "Heather grey",
    "320",
    52500,
    "French terry",
    "Navy",
  ],
  [
    "relaxed-joggers",
    "Relaxed Joggers",
    "joggers",
    "Joggers",
    "Black",
    "300",
    49500,
    "Cotton terry",
    "Navy",
  ],
] as const;
try {
  requireThat(
    local &&
      env.NODE_ENV === "development" &&
      ["127.0.0.1", "localhost"].includes(new URL(env.DATABASE_URL).hostname),
    "LOCAL_ONLY",
  );
  const warehouse = await db.warehouse.findUniqueOrThrow({
    where: { name: "Kolkata" },
  });
  if (!(await db.schedule.count())) {
    const email = "consultation-preview@cozzno.invalid";
    const password = await passwordHash(randomUUID());
    await db.user.upsert({
      where: { email },
      update: {},
      create: {
        name: "Local scheduling preview",
        staff: true,
        email,
        password,
        ScheduleagentRows: {
          create: [1, 2, 3, 4, 5, 6].map((weekday) => ({
            weekday,
            startMinute: 600,
            endMinute: 1020,
          })),
        },
      },
    });
  }
  for (const [
    slug,
    name,
    categorySlug,
    categoryName,
    colour,
    gsm,
    price,
    fabric,
    second,
  ] of styles) {
    await db.$transaction(async (t) => {
      if (await t.product.findUnique({ where: { slug } })) return;
      const category = await t.category.upsert({
        where: { slug: categorySlug },
        create: { name: categoryName, slug: categorySlug },
        update: {},
      });
      const product = await t.product.create({
        data: {
          slug,
          name,
          categoryId: category.id,
          status: "ACTIVE",
          attributes: { fabric, gsm },
          hsn: "6109",
          moq: 10,
        },
      });
      for (const [i, tone] of [colour, second].entries())
        for (const size of ["S", "M", "L", "XL", "XXL"])
          await t.variant.create({
            data: {
              productId: product.id,
              sku: "DEV-" + slug + "-" + i + "-" + size,
              size,
              colour: tone,
              price,
              cost: Math.round(price * 0.6),
              StockvariantRows: {
                create: { warehouseId: warehouse.id, physical: 100 },
              },
            },
          });
      for (const [minimum, factor] of [
        [25, 0.95],
        [50, 0.9],
        [100, 0.85],
      ])
        await t.tier.create({
          data: {
            productId: product.id,
            price: Math.round(price * factor),
            minimum,
            start: after(-1),
          },
        });
    });
  }
} finally {
  await db.$disconnect();
}
