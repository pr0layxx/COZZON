import { createTransport } from "nodemailer";
import { env, local } from "./config.js";
import { atomic, db, requireThat } from "./core.js";
import { otp } from "./auth.js";
import { closeOrder } from "./checkout.js";
import { z } from "zod";
export interface NotificationProvider {
  send(target: string, text: string, reference: string): Promise<void>;
}
export type SmsProvider = NotificationProvider;
export type EmailProvider = NotificationProvider;
const smtp = createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  requireTLS: !local,
  connectionTimeout: 5000,
  socketTimeout: 10000,
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : undefined,
});
const mail: EmailProvider = {
  async send(to, text, reference) {
    await smtp.sendMail({
      to,
      text,
      subject: "Cozzno notification",
      from: env.MAIL_FROM,
      messageId: "<" + reference + "@cozzno.local>",
    });
  },
};
const sms: SmsProvider = {
  async send(target, text, reference) {
    if (local && !env.SMS_URL)
      return mail.send("sms@example.test", text, reference);
    requireThat(
      env.SMS_URL?.startsWith("https://") && env.SMS_TOKEN,
      "SMS_DISABLED",
    );
    const r = await fetch(env.SMS_URL!, {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + env.SMS_TOKEN,
        "Content-Type": "application/json",
        "Idempotency-Key": reference,
      },
      body: JSON.stringify({ target, text }),
    });
    requireThat(r.ok, "SMS_ERROR");
  },
};
export async function deliver(id: string) {
  const event = await db.outbox.findUniqueOrThrow({ where: { id } });
  if (event.done || event.due > new Date()) return;
  const p = z.record(z.string(), z.string()).parse(event.payload);
  if (event.kind === "Challenge") {
    const c = await db.challenge.findUniqueOrThrow({ where: { id: p.id } });
    if (!c.used && c.expires > new Date())
      await (c.target.includes("@") ? mail : sms).send(
        c.target,
        "Your " +
          c.purpose +
          " code is " +
          otp(p.nonce) +
          ". Expires in five minutes.",
        id,
      );
  }
  if (["AppointmentBooked", "Reminder"].includes(event.kind)) {
    const a = await db.appointment.findUniqueOrThrow({
      where: { id: p.appointmentId },
      include: { lead: true },
    });
    if (
      a.agentId === p.userId &&
      a.status === "BOOKED" &&
      a.start.toISOString() === p.start &&
      a.start > new Date()
    )
      await sms.send(a.lead.mobile, "Telephone consultation at " + p.start, id);
  }
  await atomic(async (t) => {
    const claimed = await t.outbox.updateMany({
      where: { id, done: false },
      data: { done: true },
    });
    if (!claimed.count) return;
    if (event.kind === "ExpireOrder") {
      const o = await t.order.findUniqueOrThrow({ where: { id: p.orderId } });
      if (o.status === "PENDING" && o.expires <= new Date())
        await closeOrder(t, o.id, false);
    }
    if (p.userId)
      await t.notification.create({
        data: { userId: p.userId, kind: event.kind, body: p },
      });
  });
}
