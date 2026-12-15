import { expect, it } from "vitest";
import { api, prefix, fixture } from "../fixture.js";
import { db, secret } from "../../src/core.js";
import { otp } from "../../src/auth.js";
import { DateTime } from "luxon";
it("books with OTP, blocks leave, reschedules and cancels using a private token", async () => {
  const f = await fixture();
  await f.staff();
  const agentId = f.user.id;
  const day = DateTime.now()
    .setZone("Asia/Kolkata")
    .plus({ days: 3 })
    .startOf("day");
  const start = day.plus({ minutes: 540 }).toJSDate();
  const later = day.plus({ minutes: 560 }).toJSDate();
  await f
    .post("/admin/schedules", {
      agentId,
      weekday: day.weekday,
      startMinute: 540,
      endMinute: 580,
    })
    .expect(200);
  try {
    const slots = await api
      .get(prefix + "/slots")
      .query({ day: day.toISODate() })
      .expect(200);
    expect(slots.body.data).toContain(start.toISOString());
    const mobile = "+91" + String(Date.now()).slice(-10);
    const lead = { name: "Guest", mobile, source: "web" };
    await api
      .post(prefix + "/leads")
      .send(lead)
      .expect(200);
    await api
      .post(prefix + "/auth/challenge")
      .send({ target: mobile, purpose: "booking" })
      .expect(200);
    const c = await db.challenge.findFirstOrThrow({
      where: { target: mobile, purpose: "booking" },
    });
    const event = await db.outbox.findFirstOrThrow({
      where: { kind: "Challenge", payload: { path: "$.id", equals: c.id } },
    });
    const code = otp((event.payload as { nonce: string }).nonce);
    const booked = await api
      .post(prefix + "/appointments")
      .send({ ...lead, code, start })
      .expect(200);
    const { token, id } = booked.body.data;
    const a = await db.appointment.findUniqueOrThrow({ where: { id } });
    await f
      .post("/admin/activities", {
        leadId: a.leadId,
        note: "Call back",
        stage: "CONTACTED",
        followUp: later,
      })
      .expect(200);
    await f.post("/admin/leave", { agentId, start, end: later }).expect(409);
    const manage = prefix + "/appointments/manage";
    await api.post(manage).send({ token: secret() }).expect(404);
    await api.post(manage).send({ token, start: later }).expect(200);
    await api.post(manage).send({ token }).expect(200);
    await f.post("/admin/leave", { agentId, start, end: later }).expect(200);
    await api.post(manage).send({ token }).expect(404);
  } finally {
    await db.schedule.deleteMany({ where: { agentId } });
  }
});
