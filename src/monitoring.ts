import { route } from "./http.js";
import { db, redis } from "./core.js";
import * as sentry from "@sentry/node";
if (process.env.SENTRY_DSN)
  sentry.init({ dsn: process.env.SENTRY_DSN, defaultIntegrations: false });
export function capture(code: string, id: string) {
  if (process.env.SENTRY_DSN)
    sentry.captureMessage(code, { level: "error", tags: { requestId: id } });
}
route("get", "/admin/metrics", "monitoring", {}, async () => ({
  workerAlive: Boolean(await redis.exists("worker:alive")),
  due: await db.outbox.count({
    where: { done: false, due: { lte: new Date() } },
  }),
  uncertainPayments: await db.payment.count({
    where: { status: { in: ["UNKNOWN", "SENDING"] } },
  }),
  rss: process.memoryUsage().rss,
  uptime: process.uptime(),
}));
