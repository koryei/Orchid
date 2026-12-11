import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

describe("abort propagation", () => {
  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => controller.abort(), 5);
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSync({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("an abort during the retry backoff rejects immediately", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 503 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 300 });
    const pending = client.getSync({ signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toBe(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getSync({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toBe(0);
  });
});
