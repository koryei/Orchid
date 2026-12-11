import { describe, expect, test } from "bun:test";
import { SearchServiceClient, type FetchLike } from "../src/client";

/**
 * Transport-level regression tests: default base URL derivation, abort
 * propagation and per-attempt timeouts.
 */

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      });
    });
}

describe("transport", () => {
  test("base URL is derived from serviceName and trimmed of trailing slashes", () => {
    const client = new SearchServiceClient({ serviceName: "mysearch" });
    expect(client.baseUrl).toBe("https://mysearch.search.windows.net");
    expect(client.buildUrl("/indexes", { "api-version": client.apiVersion }).toString()).toBe(
      "https://mysearch.search.windows.net/indexes?api-version=2017-11-11-Preview"
    );
    expect(new SearchServiceClient({ baseUrl: "https://svc.example.test/" }).baseUrl).toBe(
      "https://svc.example.test"
    );
    expect(new SearchServiceClient().baseUrl).toBe("https://azure.local");
  });

  test("a per-attempt timeout aborts a hanging request instead of waiting forever", async () => {
    const client = new SearchServiceClient({
      fetch: hangingFetch(),
      timeoutMs: 5,
      maxRetries: 0,
    });
    const started = Date.now();
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a caller supplied AbortSignal cancels the in-flight request", async () => {
    const controller = new AbortController();
    const client = new SearchServiceClient({ fetch: hangingFetch(), timeoutMs: 5000, maxRetries: 0 });
    const pending = client.listIndexes({ signal: controller.signal }).catch((err: unknown) => err);
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });
});
