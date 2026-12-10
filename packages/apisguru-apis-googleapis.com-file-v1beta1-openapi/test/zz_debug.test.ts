import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

describe("resilience", () => {
  test("an aborted timeout signal is forwarded to fetch", async () => {
    let observed: AbortSignal | undefined;
    const fetchImpl: FetchLike = (_input, init) => {
      observed = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout abort")));
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getOperation({ name: "projects/demo/operations/op1" })).rejects.toThrow("timeout abort");
    expect(observed?.aborted).toBe(true);
  });

  test("retries network failures before succeeding", async () => {
    let call = 0;
    const fetchImpl: FetchLike = async () => {
      call += 1;
      if (call === 1) {
        throw new Error("socket hang up");
      }
      return new Response(JSON.stringify({ done: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getOperation({ name: "projects/demo/operations/op1" })).resolves.toEqual({ done: true });
    expect(call).toBe(2);
  });

  test("exhausted network retries rethrow the last transport error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("dns failure");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listShares({ parent: "projects/demo" })).rejects.toThrow("dns failure");
  });

  test("Retry-After header caps the backoff at two seconds", async () => {
    let call = 0;
    const fetchImpl: FetchLike = async () => {
      call += 1;
      if (call === 1) {
        return new Response("{}", { status: 429, headers: { "Retry-After": "999" } });
      }
      return new Response("{}", { status: 200 });
    };
    const started = Date.now();
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1 });
    await client.getOperation({ name: "projects/demo/operations/op1" });
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(5_000);
  });
});
