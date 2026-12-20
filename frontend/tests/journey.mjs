import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
if (
  process.env.NODE_ENV !== "test" ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith("_test")
)
  throw Error("An isolated *_test database and test Redis are required");
const { app } = await import("../../dist/app.js");
const { db, redis } = await import("../../dist/core.js");
const { passwordHash, otp } = await import("../../dist/auth.js");
const api = app.listen(0, "127.0.0.1");
await once(api, "listening");
process.env.API_ORIGIN = "http://127.0.0.1:" + api.address().port;
process.env.STOREFRONT_PORT = "3010";
const origin = "http://127.0.0.1:3010";
const { server } = await import("../server.mjs");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(6500);
const go = async (path) => {
  await page.goto(origin + path, { waitUntil: "networkidle" });
  assert.ok(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
    path + " horizontal overflow",
  );
};
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (name, value) => page.locator('[name="' + name + '"]').fill(value);
const code = async (target, purpose) => {
  const c = await db.challenge.findFirstOrThrow({
    where: { target, purpose, used: false },
  });
  const e = await db.outbox.findFirstOrThrow({
    where: { kind: "Challenge", payload: { path: "$.id", equals: c.id } },
  });
  return otp(e.payload.nonce);
};
const email = randomUUID() + "@example.test",
  password = randomUUID();
try {
  await go("/");
  await click("Next slide");
  await page.getByText("down to the detail.").waitFor();
  await go("/shop");
  await go("/products/boxy-tee");
  await click("Save style");
  await page.getByLabel("Ivory size S", { exact: true }).fill("5");
  await click("Black");
  await page.getByLabel("Black size L", { exact: true }).fill("5");
  await click("Add to bag");
  await page.waitForURL("**/cart");
  await click("Checkout");
  await click("Create account");
  await fill("name", "Browser test");
  await fill("identifier", email);
  await fill("password", password);
  await click("Create account");
  await fill("company", "Test studio");
  await click("Save business");
  await fill("street", "Example lane");
  await fill("city", "Kolkata");
  await fill("pin", "700001");
  await page.locator("[name=state]").selectOption("19");
  await click("Save address");
  await click("Reserve order");
  await page.getByText("Order reserved", { exact: true }).waitFor();
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const order = await db.order.findFirstOrThrow({ where: { userId: user.id } });
  assert.equal(order.status, "PENDING");
  assert.equal(order.total, 367500);
  await go("/account#orders");
  await go("/wishlist");
  await page.getByText("Oversized T-shirt", { exact: true }).first().waitFor();
  await go("/consultation");
  const phone = String(Date.now()).slice(-10);
  await page.getByLabel("Your name").fill("Booking test");
  await page.getByLabel(/Mobile number/).fill(phone);
  await page.locator(".form-card select").selectOption({ index: 1 });
  if (!(await page.locator(".form-card .tabs button").count()))
    await page.locator(".form-card select").selectOption({ index: 2 });
  await page.locator(".form-card .tabs button").first().click();
  await click("Send verification code");
  await page.getByLabel("Six-digit verification code").waitFor();
  await page
    .getByLabel("Six-digit verification code")
    .fill(await code("+91" + phone, "booking"));
  await click("Confirm booking");
  await page.getByText("Consultation booked", { exact: true }).waitFor();
  await page.context().clearCookies();
  const staffEmail = randomUUID() + "@example.test";
  await db.user.create({
    data: {
      email: staffEmail,
      password: await passwordHash(password),
      staff: true,
      name: "Test staff",
      role: { create: { name: randomUUID(), permissions: ["*"] } },
    },
  });
  await go("/admin#staff");
  await fill("identifier", staffEmail);
  await fill("password", password);
  await click("Send code");
  await page.getByText(/Code sent to/).waitFor();
  await fill("code", await code(staffEmail, "staff"));
  await click("Staff sign in");
  await page.locator("h1").filter({ hasText: "Operations" }).waitFor();
  await go("/admin");
  if (process.env.CHECK_LOCAL_STORAGE === "1") {
    assert.ok(
      ["localhost", "127.0.0.1"].includes(
        new URL(process.env.S3_ENDPOINT).hostname,
      ),
    );
    const { readFile } = await import("node:fs/promises");
    const base64 = (
      await readFile(new URL("../public/look0.webp", import.meta.url))
    ).toString("base64");
    const product = await db.product.findUniqueOrThrow({
      where: { slug: "boxy-tee" },
    });
    const publish = await page.evaluate(
      async ({ base64, productId }) => {
        const post = async (path, body) =>
          (
            await fetch("/api/v1" + path, {
              method: "POST",
              headers: {
                "x-storefront": "1",
                "content-type": "application/json",
              },
              body: JSON.stringify(body),
            })
          ).json();
        const upload = await post("/images", { base64 });
        const published = await post("/admin/products/photo", {
          assetId: upload.data.id,
          position: 0,
          productId,
        });
        const photo = await fetch("/media/" + published.data.id);
        return photo.headers.get("content-type");
      },
      { base64, productId: product.id },
    );
    assert.equal(publish, "image/webp");
    console.log("PASS: local storage product image upload and retrieval");
  }
  console.log(
    "PASS: storefront, guest bag, mixed checkout, customer account, booking, OTP and staff portal",
  );
} catch (e) {
  console.error(
    "Failure on",
    page.url(),
    await page.locator("[role=alert]").allTextContents(),
  );
  throw e;
} finally {
  await browser.close();
  await db.$disconnect();
  redis.disconnect();
  server.close();
  api.close();
}
