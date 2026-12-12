import { describe, expect, test } from "bun:test";
import { ApiError, KeyVaultClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { scriptedFetch, startServer, type Step } from "./chaos-mock";

const VAULT = "https://myvault.vault.azure.net";

function client(fetch: FetchLike, extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}) {
  return new KeyVaultClient({
    fetch,
    baseUrl: VAULT,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 1_000,
  });
}

function errorName(error: unknown): string {
  return typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After waits for the header then succeeds", async () => {
    const mock = scriptedFetch([
      { status: 429, headers: { "Retry-After": "1" }, json: { error: { code: "Throttled" } } },
      { json: { value: [] } },
    ]);
    const started = Date.now();
    await expect(client(mock.fetch).getKeys()).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(mock.calls).toHaveLength(2);
  });

  test("repeated 429 exhausts retries and surfaces the ApiError", async () => {
    const mock = scriptedFetch([
      { status: 429, headers: { "Retry-After": "0" }, json: { error: { code: "Throttled" } } },
    ]);
    const error = await client(mock.fetch, { maxRetries: 1 })
      .getKeys()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.code).toBe("Throttled");
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("a nonsense Retry-After falls back to exponential backoff", async () => {
    const mock = scriptedFetch([
      { status: 429, headers: { "Retry-After": "soon" }, json: { error: { code: "Throttled" } } },
      { status: 429, headers: { "Retry-After": "-5" }, json: { error: { code: "Throttled" } } },
      { json: { value: [] } },
    ]);
    await expect(client(mock.fetch, { baseDelayMs: 1 }).getKeys()).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried and then recovered`, async () => {
      const mock = scriptedFetch([{ status, json: { message: "upstream down" } }, { json: { value: [] } }]);
      await expect(client(mock.fetch).getSecrets()).resolves.toEqual({ value: [] });
      expect(mock.calls).toHaveLength(2);
    });
  }

  test("500 is retried but 400 is not", async () => {
    const serverError = scriptedFetch([{ status: 500, json: {} }, { json: { value: [] } }]);
    await expect(client(serverError.fetch).getKeys()).resolves.toEqual({ value: [] });
    expect(serverError.calls).toHaveLength(2);

    const badRequest = scriptedFetch([{ status: 400, json: { error: { code: "BadParameter", message: "bad" } } }]);
    await expect(client(badRequest.fetch).getKeys()).rejects.toThrow("400 BadParameter: bad");
    expect(badRequest.calls).toHaveLength(1);
  });

  test("a network failure is retried and then recovered", async () => {
    const mock = scriptedFetch([{ networkError: "socket hang up" }, { json: { value: [] } }]);
    await expect(client(mock.fetch).getKeys()).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("a persistent network failure is rethrown after the last attempt", async () => {
    const mock = scriptedFetch([{ networkError: "connection reset" }]);
    const error = await client(mock.fetch, { maxRetries: 1 })
      .getKeys()
      .catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const mock = scriptedFetch([{ hang: true }]);
    const error = await client(mock.fetch, { maxRetries: 0, timeoutMs: 25 })
      .getKeys()
      .catch((err: unknown) => err);
    expect(errorName(error)).toBe("AbortError");
    expect(mock.calls).toHaveLength(1);
  });

  test("a timeout is retried and the retry can succeed", async () => {
    const mock = scriptedFetch([{ hang: true }, { json: { value: [] } }]);
    await expect(client(mock.fetch, { timeoutMs: 25 }).getKeys()).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("a caller signal cancels the request immediately", async () => {
    const mock = scriptedFetch([{ hang: true }]);
    const controller = new AbortController();
    const started = Date.now();
    const pending = client(mock.fetch, { maxRetries: 0, timeoutMs: 10_000 }).request("GetKeys", {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(errorName(error)).toBe("AbortError");
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(mock.calls).toHaveLength(1);
  });

  test("an already-aborted signal fails before any request is sent", async () => {
    const mock = scriptedFetch([{ json: { value: [] } }]);
    const controller = new AbortController();
    controller.abort();
    const error = await client(mock.fetch)
      .request("GetKeys", { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(errorName(error)).toBe("AbortError");
    expect(mock.calls).toHaveLength(0);
  });

  test("a caller abort is never retried, even with retries left", async () => {
    const mock = scriptedFetch([{ hang: true }, { json: { value: [] } }]);
    const controller = new AbortController();
    const pending = client(mock.fetch, { maxRetries: 3, timeoutMs: 10_000 }).request("GetKeys", {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(errorName(error)).toBe("AbortError");
    expect(mock.calls).toHaveLength(1);
  });

  test("a slow but in-budget response is not aborted", async () => {
    const mock = scriptedFetch([{ delayMs: 20, json: { value: [] } }]);
    await expect(client(mock.fetch, { timeoutMs: 500 }).getKeys()).resolves.toEqual({ value: [] });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is an ApiError", async () => {
    const mock = scriptedFetch([{ text: '{"value": [}' }]);
    const error = await client(mock.fetch)
      .getKeys()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("a truncated body mid-stream is reported, not swallowed", async () => {
    const mock = scriptedFetch([{ text: '{"a":1', headers: { "Content-Type": "application/json" } }]);
    await expect(
      client(mock.fetch).request("GetCertificatePolicy", { path: { "certificate-name": "c1" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("204 No Content resolves to undefined", async () => {
    const mock = scriptedFetch([{ status: 204 }]);
    await expect(client(mock.fetch).deleteSecret("s1")).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("non-JSON error bodies are kept as text and summarised", async () => {
    const mock = scriptedFetch([{ status: 500, text: "<html>upstream exploded</html>" }]);
    const error = await client(mock.fetch, { maxRetries: 0 })
      .getKeys()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.message).toBe("HTTP 500 for GET /keys");
      expect(error.body).toBe("<html>upstream exploded</html>");
    }
  });

  test("an empty 200 body resolves to undefined", async () => {
    const mock = scriptedFetch([{ status: 200, text: "" }]);
    await expect(client(mock.fetch).getKey("k", "v")).resolves.toBeUndefined();
  });
});

describe("chaos: real local HTTP server", () => {
  test("429 then 204 then a JSON body over a live socket", async () => {
    const server = startServer([
      { status: 429, headers: { "Retry-After": "0" }, json: { error: { code: "Throttled" } } },
      { status: 204 },
      { json: { value: [{ id: "live" }] } },
    ]);
    try {
      const live = new KeyVaultClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
      await expect(live.request("DeleteKey", { path: { "key-name": "k1" } })).resolves.toBeUndefined();
      await expect(live.getKeys()).resolves.toEqual({ value: [{ id: "live" }] });
      expect(server.count()).toBe(3);
      expect(server.requests[0]?.url.pathname).toBe("/keys/k1");
      expect(server.requests[1]?.url.searchParams.get("api-version")).toBe("7.0");
    } finally {
      await server.stop();
    }
  });

  test("a live server outage sequence is survived end to end", async () => {
    const steps: Step[] = [{ status: 503, json: {} }, { status: 502, json: {} }, { json: { value: [] } }];
    const server = startServer(steps);
    try {
      const live = new KeyVaultClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
      await expect(live.getSecrets()).resolves.toEqual({ value: [] });
      expect(server.count()).toBe(3);
    } finally {
      await server.stop();
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("tool handlers report retried failures and recover on the next call", async () => {
    const mock = scriptedFetch([
      { status: 503, json: { message: "down" } },
      { status: 503, json: { message: "down" } },
      { status: 503, json: { message: "down" } },
      { json: { value: "recovered" } },
    ]);
    const tools = createMcpTools(client(mock.fetch));
    const tool = tools.find((entry) => entry.operationId === "GetSecret");
    if (!tool) {
      throw new Error("GetSecret tool missing");
    }
    const failed = await tool.handler({ secretName: "n", secretVersion: "v" });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("503:")).toBe(true);
    const recovered = await tool.handler({ secretName: "n", secretVersion: "v" });
    expect(recovered.isError).toBeUndefined();
    expect(recovered.content[0]?.text).toBe(JSON.stringify({ value: "recovered" }));
  });

  test("server.callTool maps validation failures to isError without network traffic", async () => {
    const mock = scriptedFetch([{ json: {} }]);
    const server = createMcpServer(client(mock.fetch));
    const invalid = await server.callTool("keyvault_encrypt", { keyName: "k", keyVersion: "v", body: { alg: "nope" } });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });
});
