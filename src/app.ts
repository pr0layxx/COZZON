import "./remedies.js";
import "./shipping.js";
import { capture } from "./monitoring.js";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import swagger from "swagger-ui-express";
import { env, local } from "./config.js";
import { router, paths } from "./http.js";
import { db, redis, Fault, log, limit } from "./core.js";
import "./identity.routes.js";
import "./appointments.js";
import "./operations.js";
import "./trade.js";
import "./storage.js";
import "./portal.routes.js";
import { webhook } from "./payments.js";
export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback");
app.use((req, res, next) => {
  const id = randomUUID(),
    start = Date.now();
  res.locals.id = id;
  res.set({ "X-Request-Id": id, "Cache-Control": "no-store" });
  res.on("finish", () =>
    log.info({
      id,
      method: req.method,
      status: res.statusCode,
      ms: Date.now() - start,
    }),
  );
  next();
});
app.use(helmet(), cors({ origin: env.ORIGINS }));
app.get("/health/live", (_, res) =>
  res.json({ success: true, data: { live: true } }),
);
app.get("/health/ready", async (_, res) => {
  try {
    await Promise.all([db.setting.count(), redis.ping()]);
  } catch {
    throw new Fault("NOT_READY", 503);
  }
  res.json({ success: true, data: { ready: true } });
});
export const spec = {
  openapi: "3.1.0",
  info: { title: "Cozzno", version: "1.0.0" },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths,
};
if (local) {
  app.get("/openapi.json", (_, res) => res.json(spec));
  app.use("/docs", swagger.serve, swagger.setup(spec));
}
app.use("/api/v1", async (req, _, next) => {
  await limit("ip:" + req.ip, 180, 60);
  next();
});
app.post(
  "/api/v1/webhooks/razorpay",
  express.raw({ type: "application/json", limit: "128kb" }),
  async (req, res) => {
    const data = await webhook(
      req.body,
      req.get("x-razorpay-signature") ?? "",
      req.get("x-razorpay-event-id") ?? "",
    );
    res.json({ success: true, data });
  },
);
app.use("/api/v1", express.json({ limit: "128kb" }), router);
app.use(() => {
  throw new Fault("NOT_FOUND", 404);
});
const errors: ErrorRequestHandler = (e, req, res, next) => {
  if (res.headersSent) return next(e);
  const error =
    e instanceof Fault
      ? e
      : e instanceof ZodError || e instanceof SyntaxError
        ? new Fault("INVALID_INPUT", 400)
        : e instanceof Prisma.PrismaClientKnownRequestError
          ? e.code === "P2025"
            ? new Fault("NOT_FOUND", 404)
            : ["P2002", "P2003", "P2004", "P2034"].includes(e.code)
              ? new Fault("CONFLICT")
              : new Fault("DATABASE_ERROR", 500)
          : e.status === 413
            ? new Fault("TOO_LARGE", 413)
            : new Fault("INTERNAL_ERROR", 500);
  if (error.status >= 500) capture(error.code, res.locals.id);
  if (error.status >= 500)
    log.error({ id: res.locals.id, code: error.code, kind: e.name });
  res.status(error.status).json({
    success: false,
    error: { code: error.code, message: error.message, details: {} },
    requestId: res.locals.id,
  });
};
app.use(errors);
import "./customization.js";
