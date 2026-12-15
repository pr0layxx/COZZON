import { it, expect } from "vitest";
import { fixture } from "../fixture.js";
import { db, after } from "../../src/core.js";
import { deliver } from "../../src/delivery.js";
it("expires holds exactly once", async () => {
  const f = await fixture();
  const { orderId } = (await f.post("/checkout", f.command)).body.data;
  await db.order.update({
    where: { id: orderId },
    data: { expires: after(-1) },
  });
  const event = await db.outbox.create({
    data: { kind: "ExpireOrder", due: after(-1), payload: { orderId } },
  });
  await Promise.all([deliver(event.id), deliver(event.id)]);
  expect(
    await db.stock.count({
      where: { warehouseId: f.command.warehouseId, reserved: 0, physical: 5 },
    }),
  ).toBe(2);
});
