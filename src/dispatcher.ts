import { Queue, Worker } from "bullmq";
import { db, redis, log } from "./core.js";
import { deliver } from "./delivery.js";
import { env } from "./config.js";
export function startWorker(queueName = "commerce", subset?: string[]) {
  const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
  const queue = new Queue(queueName, { connection });
  const worker = new Worker(queueName, async (job) => deliver(job.data.id), {
    connection,
    concurrency: 5,
  });
  worker.on("failed", (job) =>
    log.error({ job: job?.id, attempts: job?.attemptsMade }, "job failed"),
  );
  worker.on("error", () => log.error("worker error"));
  let running = false;
  let cursor: string | undefined;
  async function poll() {
    if (running) return;
    running = true;
    try {
      const events = await db.outbox.findMany({
        where: {
          done: false,
          due: { lte: new Date() },
          id: { in: subset, gt: cursor },
        },
        orderBy: { id: "asc" },
        take: 200,
      });
      for (const e of events)
        await queue.add(
          e.kind,
          { id: e.id },
          {
            jobId: e.id,
            attempts: 6,
            backoff: { type: "exponential", delay: 2000, jitter: 0.4 },
            removeOnComplete: 500,
            removeOnFail: false,
          },
        );
      cursor = events.length === 200 ? events.at(-1)?.id : undefined;
      await redis.set("worker:alive", "1", "EX", 30);
    } catch {
      log.error("dispatch failed");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(poll, 3000);
  void poll();
  async function stop() {
    clearInterval(timer);
    await worker.close();
    await queue.close();
  }
  return stop;
}
