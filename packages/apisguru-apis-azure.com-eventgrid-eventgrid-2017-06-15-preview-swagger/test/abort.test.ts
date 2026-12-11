import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";

describe("caller abort signal", () => {
  test("an already aborted caller signal prevents the request", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return hang(init);
    };
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
    const error = await client
      .request(OPERATIONS, {}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
    expect(calls).toBe(1);
  });

  test("an aborted signal is forwarded to the transport", async () => {
    const state: { aborted: boolean | null } = { aborted: null };
    const fetchImpl: FetchLike = (_input, init) => {
      state.aborted = init?.signal?.aborted ?? null;
      return hang(init);
    };
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await client.request(OPERATIONS, {}, { signal: controller.signal }).catch(() => undefined);
    expect(state.aborted).toBe(true);
  });
});
