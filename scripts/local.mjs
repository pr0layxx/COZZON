import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import "dotenv/config";
const root = fileURLToPath(new URL("../", import.meta.url));
if (
  process.env.NODE_ENV !== "development" ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw Error("Only use this command for local development.");
if (!existsSync("dist/app.js") || !existsSync("frontend/dist/index.html"))
  throw Error("Build API and frontend before starting.");
const port = Number(process.env.PORT || 4000);
for (const p of [port, 3000]) {
  const server = createServer();
  server.listen(p, "127.0.0.1");
  await once(server, "listening");
  server.close();
  await once(server, "close");
}
const docker = spawn("docker", ["compose", "up", "-d"], {
  cwd: root,
  stdio: "inherit",
});
if ((await once(docker, "close"))[0] !== 0)
  throw Error("Check Docker Desktop and Compose.");
const node = (args, extra = {}) =>
  spawn(process.execPath, args, { cwd: root, stdio: "inherit", ...extra });
const jobs = [
  node([
    "--input-type=module",
    "-e",
    "import {app} from './dist/app.js';app.listen(" + port + ",'127.0.0.1')",
  ]),
  node(["dist/worker.js"]),
  node(["server.mjs"], {
    cwd: root + "frontend",
    env: {
      ...process.env,
      API_ORIGIN: "http://127.0.0.1:" + port,
      STOREFRONT_PORT: "3000",
      STOREFRONT_HOST: "127.0.0.1",
    },
  }),
];
let stopped = false;
function stop() {
  if (stopped) return;
  stopped = true;
  for (const job of jobs) job.kill();
}
for (const job of jobs)
  job.once("exit", (code) => {
    if (!stopped) process.exitCode = code || 1;
    stop();
  });
for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, stop);
for (let i = 0; i < 60 && !stopped; i++) {
  try {
    const api = await fetch("http://127.0.0.1:" + port + "/health/ready");
    const site = await fetch("http://127.0.0.1:3000/api/v1/products?limit=1", {
      headers: { "X-Storefront": "1" },
    });
    if (api.ok && site.ok) {
      console.log(
        "Cozzno storefront at http://localhost:3000 and staff sign-in at http://localhost:3000/admin#staff",
      );
      break;
    }
  } catch {}
  if (i === 59) {
    stop();
    throw Error("Check the local database, migrations and Redis.");
  }
  await new Promise((done) => setTimeout(done, 1000));
}
