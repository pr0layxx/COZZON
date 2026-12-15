import { expect, it } from "vitest";
import { api, prefix } from "../fixture.js";
import { db, secret } from "../../src/core.js";
import { otp } from "../../src/auth.js";
import { sanitize } from "../../src/storage.js";
import sharp from "sharp";
it("registers, verifies, creates a business and rotates credentials", async () => {
  const email = secret().slice(0, 16) + "@example.test",
    password = secret();
  const user = { email, password, name: "Buyer" };
  for (let i = 0; i < 2; i++)
    await api
      .post(prefix + "/auth/register")
      .send(user)
      .expect(200);
  const login = await api
    .post(prefix + "/auth/login")
    .send({ identifier: email, password })
    .expect(200);
  const token = "Bearer " + login.body.data.access;
  const post = (path: string, data: object) =>
    api
      .post(prefix + path)
      .set("Authorization", token)
      .send(data);
  for (const purpose of ["verify", "reset"]) {
    await post("/auth/challenge", { target: email, purpose }).expect(200);
    const c = await db.challenge.findFirstOrThrow({
      where: { target: email, purpose },
    });
    const event = await db.outbox.findFirstOrThrow({
      where: { kind: "Challenge", payload: { path: "$.id", equals: c.id } },
    });
    const code = otp((event.payload as { nonce: string }).nonce);
    if (purpose === "verify") {
      await post("/auth/verify", { code }).expect(200);
      await post("/auth/verify", { code }).expect(401);
      const business = await post("/businesses", { name: "Studio" }).expect(
        200,
      );
      await post("/addresses", {
        businessId: business.body.data.id,
        state: "19",
        city: "Kolkata",
        street: "Main",
        pin: "700001",
      }).expect(200);
      for (const path of ["/me", "/sessions"])
        await api
          .get(prefix + path)
          .set("Authorization", token)
          .expect(200);
    } else {
      await post("/auth/reset", { email, password: secret(), code }).expect(
        200,
      );
      await api
        .get(prefix + "/me")
        .set("Authorization", token)
        .expect(401);
    }
  }
});
it("decodes and reencodes real images only", async () => {
  await expect(sanitize(Buffer.from("invalid"))).rejects.toThrow();
  const png = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  expect((await sharp(await sanitize(png)).metadata()).format).toBe("webp");
});
