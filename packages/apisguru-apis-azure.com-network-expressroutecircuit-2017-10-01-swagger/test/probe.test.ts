/**
 * Transport-level suite: retries, error surfacing, abort propagation and header merging.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

function countingFetch(responses: readonly Response[]): { fetch: FetchLike; count: () => number } {
  let calls = 0;
  const fetch: FetchLike = async () => {
    const response = responses[Math.min(calls, responses.length - 1)];
    calls += 1;
    return response ?? new Response("{}", { status: 200 });
  };
  return { fetch, count: () => calls };
}

describe("transport behaviour", () => {
  test("retries 502 and 504 before returning the successful payload", async () => {
    const { fetch, count } = countingFetch([
      new Response("{}", { status: 502 }),
      new Response("{}", { status: 504 }),
      new Response(JSON.stringify({ value: [{ name: "final" }] }), { status: 200 }),
    ]);
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listAll()).resolves.toEqual({ value: [{ name: "final" }] });
    expect(count()).toBe(3);
  });

  test("network failures are retried and then rethrown", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new Error("ECONNRESET");
    };
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll()).rejects.toThrow("ECONNRESET");
    expect(calls).toBe(3);
  });

  test("exposes the parsed error body on ApiError", async () => {
    const { fetch } = countingFetch([
      new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 }),
    ]);
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.getCircuit("rg", "c").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.name).toBe("ApiError");
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
      expect(error.message.startsWith("HTTP 404 for GET ")).toBe(true);
    }
  });

  test("keeps the path in the ApiError message", async () => {
    const { fetch } = countingFetch([new Response("", { status: 500 })]);
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.getStats("rg", "c")).rejects.toThrow("/stats");
  });

  test("passes an AbortSignal through to fetch", async () => {
    let received: AbortSignal | undefined;
    const fetch: FetchLike = async (_input, init) => {
      received = init?.signal ?? undefined;
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listAll();
    expect(received instanceof AbortSignal).toBe(true);
  });

  test("custom headers are merged into the request", async () => {
    let headers: Headers | undefined;
    const fetch: FetchLike = async (_input, init) => {
      headers = new Headers(init?.headers);
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Trace": "abc" } });
    await client.listAll();
    expect(headers?.get("X-Trace")).toBe("abc");
    expect(headers?.get("Accept")).toBe("application/json");
  });
});
