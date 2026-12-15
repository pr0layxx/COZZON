import { app } from "./app.js";
import { env } from "./config.js";
import { db, redis, log } from "./core.js";
const server = app.listen(env.PORT, () =>
  log.info({ port: env.PORT }, "listening"),
);
server.requestTimeout = 30000;
function stop() {
  server.close(async () => {
    await db.$disconnect();
    redis.disconnect();
  });
  setTimeout(() => process.exit(1), 20000).unref();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
