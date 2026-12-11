import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { CIRCUIT_PARAMS, json, mockServer } from "./chaos-mock";

describe("chaos: caller cancellation", () => {
  test("rejects an already-aborted caller signal without touching the network", async () => {
    const server = mockServer(() => json({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(0);
  });

  test("aborts while the request is in flight", async () => {
    const controller = new AbortController();
    const server = mockServer(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), {
            once: true,
          });
          setTimeout(() => controller.abort(), 5);
        })
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0, timeoutMs: 5_000 });
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(1);
  });
});
