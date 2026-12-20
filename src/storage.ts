import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import sharp from "sharp";
import { env } from "./config.js";
import { db, secret, requireThat } from "./core.js";
import { route, router, paths, id } from "./http.js";
import { publicPhoto } from "./portal.repository.js";
export interface StorageProvider {
  put(key: string, data: Buffer): Promise<void>;
  url(key: string): Promise<string>;
}
const client = new S3Client({
  endpoint: env.S3_ENDPOINT || undefined,
  forcePathStyle: true,
  maxAttempts: 2,
  requestHandler: { requestTimeout: 10000 },
});
const storage: StorageProvider = {
  async put(Key, Body) {
    await client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key,
        Body,
        ContentType: "image/webp",
      }),
    );
  },
  url(Key) {
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: env.S3_BUCKET, Key }),
      { expiresIn: 120 },
    );
  },
};
paths["/catalog-images/{id}"] = {
  get: {
    summary: "Public product photograph",
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      },
    ],
    responses: {
      200: {
        description: "Published WebP image",
        content: {
          "image/webp": { schema: { type: "string", format: "binary" } },
        },
      },
      404: { description: "Photo unavailable" },
    },
  },
};
router.get("/catalog-images/:id", async (req, res) => {
  const { asset } = await publicPhoto(id.parse(req.params.id));
  const result = await client.send(
    new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: asset.key }),
  );
  requireThat(result.Body, "OBJECT_UNAVAILABLE", 503);
  const bytes = await result.Body.transformToByteArray();
  res
    .type("image/webp")
    .set("Cache-Control", "public, max-age=300")
    .send(Buffer.from(bytes));
});
export async function sanitize(data: Buffer) {
  const image = sharp(data, { limitInputPixels: 16000000, failOn: "warning" });
  const meta = await image.metadata().catch(() => null);
  requireThat(
    meta && ["jpeg", "png", "webp"].includes(meta.format) && !meta.pages,
    "INVALID_IMAGE",
    400,
  );
  return image
    .rotate()
    .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer();
}
route(
  "post",
  "/images",
  "user",
  { base64: z.base64().max(120000) },
  async (x, userId) => {
    const data = await sanitize(Buffer.from(x.base64, "base64"));
    const key = secret() + ".webp";
    await storage.put(key, data);
    return db.asset.create({
      data: { userId, key, mime: "image/webp", bytes: data.length },
      select: { id: true },
    });
  },
);
route("get", "/images", "user", { assetId: id }, async (x, userId) => {
  const a = await db.asset.findUniqueOrThrow({
    where: { id: x.assetId, userId },
  });
  return { url: await storage.url(a.key) };
});
