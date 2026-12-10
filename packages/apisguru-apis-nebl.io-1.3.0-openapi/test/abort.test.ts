import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

describe("abort propagation", () => {
  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSync({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});
