import { startWorker } from "./dispatcher.js";
import { db, redis } from "./core.js";
const close = startWorker();
async function stop() {
  await close();
  redis.disconnect();
  await db.$disconnect();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
