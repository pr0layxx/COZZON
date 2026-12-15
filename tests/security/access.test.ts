import { it, expect } from "vitest";
import { fixture, api, prefix } from "../fixture.js";
import { rotate } from "../../src/auth.js";
import { randomUUID } from "node:crypto";
it("rejects alien tenants, admin access, leaked costs and token replay", async () => {
  const f = await fixture();
  await f
    .post("/checkout/preview", {
      businessId: randomUUID(),
      addressId: f.command.addressId,
      warehouseId: f.command.warehouseId,
      lines: f.command.lines,
    })
    .expect(403);
  await f.post("/admin/roles", {}).expect(403);
  const catalog = await api.get(prefix + "/products").expect(200);
  expect(catalog.text).not.toContain('"cost"');
  const next = await rotate(f.tokens.refresh);
  await expect(rotate(f.tokens.refresh)).rejects.toThrow("session reused");
  await expect(rotate(next.refresh)).rejects.toThrow();
  await f.post("/checkout", f.command).expect(401);
});
it("rejects untrusted signatures", () =>
  api
    .post(prefix + "/webhooks/razorpay")
    .send({})
    .expect(401));
