import { Prisma, PrismaClient } from "@prisma/client";
import { Redis } from "ioredis";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { env, policy } from "./config.js";
import pino from "pino";
export const log = pino({
  redact: ["password", "authorization", "token", "email", "mobile"],
});
export const db = new PrismaClient();
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  connectTimeout: 2000,
});
redis.on("error", () => log.warn("Redis unavailable"));
export type Tx = Prisma.TransactionClient;
export class Fault extends Error {
  constructor(
    public code: string,
    public status = 409,
  ) {
    super(code.replaceAll("_", " ").toLowerCase());
  }
}
export function requireThat(
  value: unknown,
  code: string,
  status = 409,
): asserts value {
  if (!value) throw new Fault(code, status);
}
export const secret = () => randomBytes(32).toString("hex");
export const digest = (v: string, key = env.JWT_SECRET) =>
  createHmac("sha256", key).update(v).digest("hex");
export const equal = (a: string, b: string) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const after = (minutes: number) =>
  new Date(Date.now() + minutes * 60000);
export async function atomic<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await db.$transaction(run, { isolationLevel: "Serializable" });
    } catch (e) {
      if (
        !(
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2034"
        ) ||
        i >= 3
      )
        throw e;
      await new Promise((r) => setTimeout(r, 20 * 2 ** i + Math.random() * 40));
    }
  }
}
export const rules = async (t: Tx) =>
  policy.parse(
    (await t.setting.findUnique({ where: { key: "policy" } }))?.value ?? {},
  );
export const emit = (
  t: Tx,
  kind: string,
  payload: Prisma.InputJsonObject,
  due = new Date(),
) => t.outbox.create({ data: { kind, payload, due } });
export async function limit(key: string, max: number, seconds: number) {
  const count = await redis.eval(
    "local c=redis.call('INCR',KEYS[1]) if c==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return c",
    1,
    digest(key),
    seconds,
  );
  requireThat(Number(count) <= max, "RATE_LIMITED", 429);
}
