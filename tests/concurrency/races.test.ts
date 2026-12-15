import { it, expect } from "vitest";
import { fixture } from "../fixture.js";
import { db, secret } from "../../src/core.js";
import { book } from "../../src/appointments.js";
import { DateTime } from "luxon";
it("serializes final units", async () => {
  const f = await fixture();
  const results = await Promise.all(
    Array.from({ length: 4 }, () =>
      f.post("/checkout", { ...f.command, requestKey: secret() }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
  expect(
    await db.stock.count({
      where: { warehouseId: f.command.warehouseId, reserved: 5 },
    }),
  ).toBe(2);
});
it("serializes overlapping reservations", async () => {
  const f = await fixture();
  await f.staff();
  const day = DateTime.now()
    .setZone("Asia/Kolkata")
    .plus({ days: 1 })
    .startOf("day");
  const minute = 600 + Math.floor(Math.random() * 500);
  await db.schedule.create({
    data: {
      agentId: f.user.id,
      weekday: day.weekday,
      startMinute: minute,
      endMinute: minute + 20,
    },
  });
  try {
    const results = await Promise.allSettled(
      [1, 2, 3].map((i) =>
        book({
          start: day.plus({ minutes: minute }).toJSDate(),
          name: "Guest",
          source: "web",
          mobile: "+91987654321" + i,
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  } finally {
    await db.schedule.deleteMany({ where: { agentId: f.user.id } });
  }
});
