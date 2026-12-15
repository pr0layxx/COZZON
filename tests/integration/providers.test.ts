import { expect, it, vi, afterEach } from "vitest";
import { api, fixture, prefix } from "../fixture.js";
import { env } from "../../src/config.js";
import { secret, db } from "../../src/core.js";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  env.RAZORPAY_KEY = undefined;
  env.RAZORPAY_SECRET = undefined;
});
it("records uncertain payment creation without sending again", async () => {
  const f = await fixture();
  const { orderId } = (await f.post("/checkout", f.command)).body.data;
  env.RAZORPAY_KEY = secret();
  env.RAZORPAY_SECRET = secret();
  const send = vi.fn().mockRejectedValue(new Error("timeout"));
  vi.stubGlobal("fetch", send);
  await f.post("/payments", { orderId }).expect(503);
  await f.post("/payments", { orderId }).expect(409);
  expect(send).toHaveBeenCalledOnce();
  expect(await db.payment.findFirst({ where: { orderId } })).toMatchObject({
    status: "UNKNOWN",
  });
});
it("validates rate responses and converts rupees to paise", async () => {
  const f = await fixture();
  vi.stubEnv("SHIPROCKET_TOKEN", secret());
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        data: {
          available_courier_companies: [
            { courier_name: "Ground", rate: "125.25" },
          ],
        },
      }),
    ),
  );
  const result = await api
    .get(prefix + "/shipping/rates")
    .set("Authorization", "Bearer " + f.tokens.access)
    .query({ from: "700001", to: "700002", grams: 500 })
    .expect(200);
  expect(result.body.data).toEqual([{ courier: "Ground", paise: 12525 }]);
});
it("prioritizes negotiated pricing over cheaper unrelated contracts", async () => {
  const f = await fixture();
  const { lines, businessId, warehouseId, addressId } = f.command;
  const v = await db.variant.findUniqueOrThrow({
    where: { id: lines[0].variantId },
  });
  await db.tier.create({
    data: {
      productId: v.productId,
      variantId: v.id,
      businessId,
      price: 800,
      start: new Date(0),
    },
  });
  const result = await f
    .post("/checkout/preview", { lines, businessId, warehouseId, addressId })
    .expect(200);
  expect(result.body.data.total).toBe(8925);
});
