import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
const mock = createServer((req, res) => {
  const data = req.url.endsWith("/auth/login")
    ? { access: "examplejwt", refresh: "test-refresh" }
    : { authorized: req.headers.authorization === "Bearer examplejwt" };
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ success: true, data }));
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
process.env.API_ORIGIN = "http://127.0.0.1:" + mock.address().port;
process.env.STOREFRONT_PORT = "0";
process.env.NODE_ENV = "production";
process.env.PUBLIC_ORIGIN = "https://store.example.test";
const { server } = await import("../server.mjs");
await once(server, "listening");
after(() => {
  server.close();
  mock.close();
});
const base = "http://127.0.0.1:" + server.address().port + "/api/v1";
const login = (origin) =>
  fetch(base + "/auth/login", {
    method: "POST",
    headers: {
      "X-Storefront": "1",
      origin,
      "content-type": "application/json",
    },
    body: "{}",
  });
test("cross-site writes and direct webhooks cannot use the browser proxy", async () => {
  assert.equal((await login("https://other.example")).status, 403);
  assert.equal(
    (
      await fetch(base + "/webhooks/razorpay", {
        headers: { "X-Storefront": "1" },
      })
    ).status,
    404,
  );
});
test("production sessions use HTTP-only cookies and keep both credentials out of browser JSON", async () => {
  const r = await login(process.env.PUBLIC_ORIGIN);
  assert.deepEqual((await r.json()).data, { authenticated: true });
  const cookies = r.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  for (const cookie of cookies)
    assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  const result = await fetch(base + "/me", {
    headers: {
      cookie: cookies.map((c) => c.split(";")[0]).join("; "),
      "x-storefront": "1",
    },
  });
  assert.equal((await result.json()).data.authorized, true);
});
