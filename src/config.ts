import "dotenv/config";
import { z } from "zod";
export const env = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "staging", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().startsWith("mysql://"),
    REDIS_URL: z.string().regex(/^rediss?:\/\//),
    JWT_SECRET: z.string().min(48),
    ORIGINS: z
      .string()
      .transform((v) => v.split(","))
      .pipe(z.array(z.url())),
    SMTP_HOST: z.string().default("localhost"),
    SMTP_PORT: z.coerce.number().default(1025),
    MAIL_FROM: z.email().default("store@example.test"),
    SMS_URL: z.string().optional(),
    SMS_TOKEN: z.string().optional(),
    RAZORPAY_KEY: z.string().optional(),
    RAZORPAY_SECRET: z.string().optional(),
    WEBHOOK_SECRET: z.string().optional(),
    S3_ENDPOINT: z.string().optional(),
    S3_BUCKET: z.string().default("private"),
  })
  .parse(process.env);
export const local = ["test", "development"].includes(env.NODE_ENV);
export const policy = z.strictObject({
  duration: z.int().min(5).max(120).default(15),
  buffer: z.int().min(0).max(60).default(5),
  zone: z
    .string()
    .refine(
      (v) =>
        Intl.supportedValuesOf("timeZone").includes(v) || v === "Asia/Kolkata",
    )
    .default("Asia/Kolkata"),
  holdMinutes: z.int().min(5).max(120).default(20),
  claimDays: z.int().min(1).max(90).default(7),
  shipping: z.int().nonnegative().max(100000).default(0),
  approval: z.boolean().default(false),
});
