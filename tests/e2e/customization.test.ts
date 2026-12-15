import { expect, it } from "vitest";
import { fixture } from "../fixture.js";
import { db, secret } from "../../src/core.js";
it("requires enabled commercial terms and latest artwork approval", async () => {
  const f = await fixture();
  await f.staff();
  const kind = "NECK_LABEL",
    businessId = f.business.id;
  const terms = { enabled: false, minimum: 5, setup: 500, unit: 50, days: 4 };
  const request = { kind, businessId, quantity: 10, notes: "Blue print" };
  const key = "customization." + kind;
  const before = await db.setting.findUnique({ where: { key } });
  try {
    await f.post("/admin/customization/terms", { kind, terms }).expect(200);
    await f.post("/customizations", request).expect(409);
    await f
      .post("/admin/customization/terms", {
        kind,
        terms: { ...terms, enabled: true },
      })
      .expect(200);
    const result = await f.post("/customizations", request).expect(200);
    expect(result.body.data.specification.total).toBe(1000);
    const customizationId = result.body.data.id;
    for (let i = 0; i < 2; i++) {
      const asset = await db.asset.create({
        data: {
          key: secret(),
          mime: "image/webp",
          bytes: 100,
          userId: f.user.id,
        },
      });
      await f
        .post("/customizations/artwork", { customizationId, assetId: asset.id })
        .expect(200);
    }
    await f
      .post("/customizations/approve", { customizationId, version: 1 })
      .expect(409);
    await f
      .post("/customizations/approve", { customizationId, version: 2 })
      .expect(200);
    for (const status of ["IN_PRODUCTION", "COMPLETE"])
      await f
        .post("/admin/customization/status", { customizationId, status })
        .expect(200);
  } finally {
    if (before)
      await db.setting.update({
        where: { key },
        data: { value: before.value! },
      });
    else await db.setting.deleteMany({ where: { key } });
  }
});
