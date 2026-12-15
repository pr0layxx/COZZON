import { it, expect } from "vitest";
import { fixture, api } from "../fixture.js";
import { db } from "../../src/core.js";
it("checks health and rejects oversubscribed rows", async () => {
  await api.get("/health/ready").expect(200);
  const f = await fixture();
  await expect(
    db.stock.updateMany({
      where: { warehouseId: f.command.warehouseId },
      data: { reserved: 6 },
    }),
  ).rejects.toThrow();
  expect(
    await db.stock.count({
      where: { warehouseId: f.command.warehouseId, reserved: 0 },
    }),
  ).toBe(2);
});
