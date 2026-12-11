import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

describe("abort handling", () => {
  test("forwards the caller abort signal to fetch", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const pending = client.call("VirtualNetworkGateways_List", {
      params: { subscriptionId: "s", resourceGroupName: "rg" },
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("aborts on the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    await expect(
      client.call("VirtualNetworkGateways_List", { params: { subscriptionId: "s", resourceGroupName: "rg" } })
    ).rejects.toThrow("timeout");
  });
});
