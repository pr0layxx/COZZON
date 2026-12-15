import { Router } from "express";
import { z } from "zod";
import { actor } from "./auth.js";
import { db } from "./core.js";
export const router = Router();
export const paths: Record<string, Record<string, unknown>> = {};
export const id = z.uuid();
export const str = z.string().trim().min(1).max(180);
export const mobile = z.string().regex(/^\+[1-9]\d{7,14}$/);
export const code = z.string().regex(/^\d{6}$/);
export const pin = z.string().regex(/^[1-9]\d{5}$/);
export const amount = z.int().positive().max(100000000);
export const qty = z.int().positive().max(10000);
export const page = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
export const bounds = (q: { page: number; limit: number }) => ({
  skip: (q.page - 1) * q.limit,
  take: q.limit,
});
export const paged = (
  rows: unknown[],
  total: number,
  q: { page: number; limit: number },
) => ({
  rows,
  pagination: {
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.ceil(total / q.limit),
  },
});
export function route<T extends z.ZodRawShape>(
  method: "get" | "post",
  path: string,
  access: string,
  shape: T,
  run: (input: z.output<z.ZodObject<T>>, user: string) => Promise<unknown>,
) {
  const schema = z.strictObject(shape);
  const json = z.toJSONSchema(schema, { io: "input" }) as {
    properties: Record<string, unknown>;
    required?: string[];
  };
  paths[path] ??= {};
  paths[path][method] = {
    summary: access,
    security: access === "public" ? [] : [{ bearer: [] }],
    ...(method === "get"
      ? {
          parameters: Object.entries(json.properties).map(([name, schema]) => ({
            name,
            in: "query",
            required: json.required?.includes(name),
            schema,
          })),
        }
      : {
          requestBody: {
            required: true,
            content: { "application/json": { schema: json } },
          },
        }),
    responses: {
      200: { description: "Success envelope" },
      default: { description: "Error envelope with error.code and requestId" },
    },
  };
  router[method](path, async (req, res) => {
    const uid =
      access === "public"
        ? ""
        : await actor(
            req.headers.authorization,
            access === "user" ? undefined : access,
          );
    const input = schema.parse(method === "get" ? req.query : req.body);
    if (uid && access !== "user" && method === "post")
      await db.audit.create({
        data: { actorId: uid, operation: path, resource: "attempt" },
      });
    const data = await run(input, uid);
    if (
      data &&
      typeof data === "object" &&
      "rows" in data &&
      "pagination" in data
    )
      res.json({ success: true, data: data.rows, pagination: data.pagination });
    else
      res.json({
        success: true,
        message: "Operation completed successfully",
        data,
      });
  });
}
