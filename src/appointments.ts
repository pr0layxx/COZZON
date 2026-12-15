import { DateTime } from "luxon";
import { z } from "zod";
import { route, id, str, mobile, code, bounds, page } from "./http.js";
import { date } from "./catalog.routes.js";
import { consume } from "./auth.js";
import {
  atomic,
  db,
  requireThat,
  rules,
  type Tx,
  secret,
  digest,
  emit,
} from "./core.js";
const lead = { name: str, mobile, source: str, productId: id.optional() };
route("post", "/leads", "public", lead, (x) =>
  atomic(async (t) => {
    if (
      !(await t.lead.findFirst({
        where: { mobile: x.mobile, stage: "NEW", productId: x.productId },
      }))
    )
      await t.lead.create({ data: { ...x, stage: "NEW" } });
    return { accepted: true };
  }),
);
route("get", "/admin/leads", "sales", { ...page, stage: str.optional() }, (q) =>
  db.lead.findMany({
    where: { stage: q.stage },
    orderBy: { createdAt: "desc" },
    ...bounds(q),
  }),
);
route(
  "post",
  "/admin/activities",
  "sales",
  {
    leadId: id,
    note: str,
    agentId: id.optional(),
    stage: z.enum([
      "NEW",
      "CONTACTED",
      "QUALIFIED",
      "PROPOSED",
      "FOLLOW_UP",
      "WON",
      "LOST",
    ]),
    followUp: date.optional(),
  },
  (x, authorId) =>
    atomic(async (t) => {
      await t.lead.update({
        where: { id: x.leadId },
        data: { stage: x.stage, agentId: x.agentId },
      });
      if (x.followUp)
        await emit(
          t,
          "FollowUp",
          { userId: x.agentId ?? authorId, leadId: x.leadId },
          x.followUp,
        );
      return t.activity.create({
        data: {
          leadId: x.leadId,
          authorId,
          note: x.note,
          followUp: x.followUp,
        },
      });
    }),
);
route(
  "post",
  "/admin/schedules",
  "schedule",
  {
    agentId: id,
    weekday: z.int().min(1).max(7),
    startMinute: z.int().min(0).max(1439),
    endMinute: z.int().min(1).max(1440),
  },
  async (data) => {
    requireThat(data.startMinute < data.endMinute, "INVALID_INTERVAL");
    await db.user.findUniqueOrThrow({
      where: { id: data.agentId, staff: true, active: true },
    });
    return db.schedule.create({ data });
  },
);
async function lockAgent(t: Tx, id: string) {
  await t.$queryRaw`SELECT id FROM User WHERE id=${id} FOR UPDATE`;
}
route(
  "post",
  "/admin/leave",
  "schedule",
  { agentId: id, start: date, end: date },
  (data) =>
    atomic(async (t) => {
      requireThat(data.start < data.end, "INVALID_INTERVAL");
      await lockAgent(t, data.agentId);
      requireThat(
        !(await t.appointment.findFirst({
          where: {
            agentId: data.agentId,
            status: "BOOKED",
            start: { lt: data.end },
            end: { gt: data.start },
          },
        })),
        "REASSIGN_FIRST",
      );
      return t.leave.create({ data });
    }),
);
export async function availability(t: Tx, day: string, ignore?: string) {
  const { duration, buffer, zone } = await rules(t);
  const first = DateTime.fromISO(day, { zone }).startOf("day");
  requireThat(
    first.isValid && first.toMillis() < Date.now() + 90 * 86400000,
    "INVALID_DAY",
    400,
  );
  const schedules = await t.schedule.findMany({
    where: { weekday: first.weekday, agent: { active: true, staff: true } },
    orderBy: { agentId: "asc" },
  });
  const filter = {
    agentId: { in: schedules.map((s) => s.agentId) },
    start: { lt: first.plus({ days: 1 }).toJSDate() },
    end: { gt: first.toJSDate() },
  };
  const occupied = [
    ...(await t.appointment.findMany({
      where: { ...filter, status: "BOOKED", id: { not: ignore } },
    })),
    ...(await t.leave.findMany({ where: filter })),
  ];
  const slots = [];
  for (const s of schedules)
    for (
      let i = s.startMinute;
      i + duration + buffer <= s.endMinute;
      i += duration + buffer
    ) {
      const start = first.plus({ minutes: i }).toJSDate(),
        end = new Date(+start + (duration + buffer) * 60000);
      if (
        +start > Date.now() &&
        !occupied.some(
          (a) => a.agentId === s.agentId && a.start < end && a.end > start,
        )
      )
        slots.push({ agentId: s.agentId, start, end });
    }
  return slots;
}
route("get", "/slots", "public", { day: z.iso.date() }, async (x) =>
  [
    ...new Set(
      (await availability(db, x.day)).map((s) => s.start.toISOString()),
    ),
  ].sort(),
);
async function allocate(t: Tx, start: Date, ignore?: string, agent?: string) {
  const day = DateTime.fromJSDate(start, {
    zone: (await rules(t)).zone,
  }).toISODate()!;
  const slot = (await availability(t, day, ignore)).find(
    (s) => +s.start === +start && (!agent || agent === s.agentId),
  );
  requireThat(slot, "SLOT_UNAVAILABLE");
  await lockAgent(t, slot.agentId);
  return slot;
}
async function reminders(
  t: Tx,
  a: { id: string; start: Date; agentId: string },
) {
  const payload = {
    appointmentId: a.id,
    start: a.start.toISOString(),
    userId: a.agentId,
  };
  await emit(t, "AppointmentBooked", payload);
  if (+a.start > Date.now() + 3600000)
    await emit(t, "Reminder", payload, new Date(+a.start - 3600000));
}
export function book(x: {
  name: string;
  mobile: string;
  source: string;
  productId?: string;
  start: Date;
}) {
  return atomic(async (t) => {
    const { start, ...data } = x;
    const slot = await allocate(t, start);
    requireThat(
      !(await t.appointment.findFirst({
        where: { lead: { mobile: x.mobile }, start, status: "BOOKED" },
      })),
      "DUPLICATE_BOOKING",
    );
    const lead = await t.lead.create({
      data: { ...data, agentId: slot.agentId, stage: "NEW" },
    });
    const token = secret();
    const a = await t.appointment.create({
      data: {
        ...slot,
        token: digest(token),
        leadId: lead.id,
        status: "BOOKED",
      },
    });
    await reminders(t, a);
    return { id: a.id, start, token };
  });
}
route(
  "post",
  "/appointments",
  "public",
  { ...lead, start: date, code },
  async ({ code, ...x }) => {
    await consume(x.mobile, "booking", code);
    return book(x);
  },
);
route(
  "post",
  "/appointments/manage",
  "public",
  { token: z.string().length(64), start: date.optional() },
  (x) =>
    atomic(async (t) => {
      const a = await t.appointment.findUniqueOrThrow({
        where: {
          token: digest(x.token),
          status: "BOOKED",
          start: { gt: new Date() },
        },
      });
      const updated = await t.appointment.update({
        where: { id: a.id },
        data: x.start
          ? await allocate(t, x.start, a.id)
          : { status: "CANCELLED" },
      });
      if (x.start) await reminders(t, updated);
      return { id: a.id, status: updated.status, start: updated.start };
    }),
);
route(
  "post",
  "/admin/appointments",
  "sales",
  {
    appointmentId: id,
    status: z.enum(["COMPLETED", "NO_SHOW", "CANCELLED"]),
    notes: str,
  },
  (x) =>
    db.appointment.update({
      where: {
        id: x.appointmentId,
        status: "BOOKED",
        ...(x.status === "CANCELLED" ? {} : { start: { lte: new Date() } }),
      },
      data: { status: x.status, notes: x.notes },
      select: { id: true, status: true },
    }),
);
route(
  "get",
  "/admin/appointments",
  "sales",
  { ...page, agentId: id.optional() },
  (q) =>
    db.appointment.findMany({
      where: { agentId: q.agentId },
      select: {
        id: true,
        agentId: true,
        start: true,
        end: true,
        status: true,
        lead: { select: { id: true, name: true, mobile: true } },
      },
      orderBy: { start: "desc" },
      ...bounds(q),
    }),
);
route(
  "post",
  "/admin/appointments/reassign",
  "schedule",
  { agentId: id, appointmentId: id },
  (x) =>
    atomic(async (t) => {
      const current = await t.appointment.findUniqueOrThrow({
        where: {
          id: x.appointmentId,
          status: "BOOKED",
          start: { gt: new Date() },
        },
      });
      const slot = await allocate(t, current.start, current.id, x.agentId);
      await t.lead.update({
        where: { id: current.leadId },
        data: { agentId: x.agentId },
      });
      const appointment = await t.appointment.update({
        where: { id: current.id },
        data: slot,
      });
      await reminders(t, appointment);
      return { id: appointment.id, agentId: x.agentId };
    }),
);
