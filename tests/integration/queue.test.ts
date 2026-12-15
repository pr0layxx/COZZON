import { expect, it, vi } from "vitest";
import { fixture } from "../fixture.js";
import { db, emit, secret } from "../../src/core.js";
import { startWorker } from "../../src/dispatcher.js";
it("dispatches durable jobs through Redis into the notification inbox", async () => {
  const f = await fixture();
  const e = await emit(db, "FollowUp", { userId: f.user.id });
  const stop = startWorker("test-" + secret(), [e.id]);
  try {
    await vi.waitFor(
      async () => {
        expect(
          await db.notification.count({
            where: { userId: f.user.id, kind: "FollowUp" },
          }),
        ).toBe(1);
      },
      { timeout: 8000 },
    );
  } finally {
    await stop();
  }
});
