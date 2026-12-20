import express from "express";
import compression from "compression";
import helmet from "helmet";
import { fileURLToPath } from "node:url";
const prod = process.env.NODE_ENV === "production";
const port = Number(process.env.STOREFRONT_PORT || 3000);
const api = new URL(process.env.API_ORIGIN || "http://127.0.0.1:4000");
const allowed = prod
  ? [new URL(process.env.PUBLIC_ORIGIN).origin]
  : ["http://localhost:" + port, "http://127.0.0.1:" + port];
if (prod && !allowed[0].startsWith("https:"))
  throw Error("HTTPS origin required");
const dist = fileURLToPath(new URL("./dist/", import.meta.url));
const app = express();
app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    strictTransportSecurity: prod ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": prod ? [] : null,
        "script-src": ["'self'", "https://checkout.razorpay.com"],
        "frame-src": ["https://*.razorpay.com"],
        "connect-src": ["'self'", "https://*.razorpay.com"],
        "img-src": ["'self'", "data:", "blob:", "https://*.razorpay.com"],
      },
    },
  }),
  compression(),
);
app.get("/media/:id", async (req, res) => {
  if (!/^[a-f0-9-]{36}$/.test(req.params.id)) return res.sendStatus(404);
  const result = await fetch(
    api.origin + "/api/v1/catalog-images/" + req.params.id,
    {
      signal: AbortSignal.timeout(12000),
      redirect: "error",
      headers: { "x-forwarded-for": req.socket.remoteAddress },
    },
  );
  if (!result.ok || result.headers.get("content-type") !== "image/webp")
    return res.sendStatus(404);
  res
    .type("image/webp")
    .set("Cache-Control", "public,max-age=300")
    .send(Buffer.from(await result.arrayBuffer()));
});
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: prod,
  path: "/api/v1",
};
const error = (res, status, code, message) =>
  res.status(status).json({ success: false, error: { code, message } });
app.use("/api/v1", express.json({ limit: "128kb" }), async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (
    !["GET", "POST"].includes(req.method) ||
    req.get("x-storefront") !== "1" ||
    (req.method === "POST" && !allowed.includes(req.get("origin")))
  )
    return error(res, 403, "ORIGIN", "Request denied");
  if (
    !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(req.path) ||
    req.path.startsWith("/webhooks")
  )
    return error(res, 404, "PATH", "Unknown route");
  const cookie = Object.fromEntries(
    (req.headers.cookie || "").split("; ").map((c) => c.split("=")),
  );
  const refresh = req.path === "/auth/refresh",
    login = req.path === "/auth/login";
  if (req.path === "/me" && !cookie.cz_refresh)
    return res.json({ success: true, data: null });
  if (refresh && !cookie.cz_refresh)
    return error(res, 401, "SIGNED_OUT", "Please sign in");
  const payload = refresh ? { refresh: cookie.cz_refresh } : req.body;
  try {
    const outgoing = await fetch(api.origin + "/api/v1" + req.url, {
      method: req.method,
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": req.socket.remoteAddress,
        ...(cookie.cz_access
          ? { authorization: "Bearer " + cookie.cz_access }
          : {}),
      },
      body: req.method === "POST" ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    const result = await outgoing.json();
    if ((refresh || login) && outgoing.ok) {
      res.cookie("cz_access", result.data.access, {
        ...cookieOptions,
        maxAge: 600000,
      });
      res.cookie("cz_refresh", result.data.refresh, {
        ...cookieOptions,
        maxAge: 2592000000,
      });
      result.data = { authenticated: true };
    }
    if (
      (refresh && outgoing.status === 401) ||
      (req.path === "/auth/logout" &&
        !req.body?.sessionId &&
        outgoing.status !== 401) ||
      (req.path === "/auth/password" && outgoing.ok)
    ) {
      for (const key of ["cz_refresh", "cz_access"])
        res.clearCookie(key, cookieOptions);
    }
    const correlation = outgoing.headers.get("x-request-id");
    if (correlation) res.set("X-Request-Id", correlation);
    res.status(outgoing.status).json(result);
  } catch {
    error(
      res,
      502,
      "API_UNAVAILABLE",
      "Cannot reach the Cozzno API. Please retry.",
    );
  }
});
if (!prod && process.argv.includes("--dev")) {
  const vite = await import("vite");
  const dev = await vite.createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "spa",
  });
  app.use(dev.middlewares);
}
app.use(
  express.static(dist, {
    maxAge: "1h",
    setHeaders(res, file) {
      if (file.endsWith(".html")) res.set("Cache-Control", "no-cache");
      else if (/[/\\]assets[/\\]/.test(file))
        res.set("Cache-Control", "public,max-age=31536000,immutable");
    },
  }),
);
app.get(/^(?!.*\.[^/]+$).*/, (_, res) => {
  res.set("Cache-Control", "no-cache");
  res.sendFile(dist + "index.html");
});
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  error(
    res,
    err.status === 413 ? 413 : 400,
    "INVALID_REQUEST",
    "Invalid request",
  );
});
export const server = app.listen(
  port,
  process.env.STOREFRONT_HOST || "127.0.0.1",
);
for (const event of ["SIGINT", "SIGTERM"])
  process.once(event, () => server.close());
