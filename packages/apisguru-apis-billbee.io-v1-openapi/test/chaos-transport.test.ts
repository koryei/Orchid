import { afterEach, describe, expect, test } from "bun:test";
import { BillbeeApiError, BillbeeClient } from "../src/client";
import { type Behavior, type MockServer, startMockServer } from "./mock-server";

const servers: MockServer[] = [];

function serve(script: Behavior[]): MockServer {
  const server = startMockServer(script);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function clientFor(
  server: MockServer,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): BillbeeClient {
  return new BillbeeClient({
    baseUrl: server.baseUrl,
    apiKey: "chaos-key",
    fetch: globalThis.fetch,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 5_000,
  });
}

const ok: Behavior = { kind: "json", payload: { Data: [{ Id: 1 }] } };

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("waits for Retry-After and then succeeds", async () => {
    const server = serve([
      { kind: "json", payload: { Message: "slow down" }, status: 429, headers: { "Retry-After": "0.05" } },
      ok,
    ]);
    const client = clientFor(server, { maxRetries: 2 });
    const started = performance.now();
    const result = await client.articleGetStocks();
    const elapsed = performance.now() - started;
    expect(result).toEqual({ Data: [{ Id: 1 }] });
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("caps a hostile Retry-After at ten seconds", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 429, headers: { "Retry-After": "999" } }]);
    const client = clientFor(server);
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(429);
    expect((err as BillbeeApiError).retryAfterMs).toBe(10_000);
  });

  test("retries a 429 even for a non-idempotent POST", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 429, headers: { "Retry-After": "0.01" } }, ok]);
    const client = clientFor(server, { maxRetries: 1 });
    await expect(client.searchSearch({ body: { Term: "x" } })).resolves.toEqual({ Data: [{ Id: 1 }] });
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]?.body).toBe(JSON.stringify({ Term: "x" }));
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers after a single 503", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 503 }, ok]);
    const client = clientFor(server, { maxRetries: 2 });
    await expect(client.orderApiGet({ pathParams: { id: 7 } })).resolves.toEqual({ Data: [{ Id: 1 }] });
    expect(server.calls).toHaveLength(2);
  });

  test("survives a 502, 503, 504 sequence", async () => {
    const server = serve([
      { kind: "json", payload: {}, status: 502 },
      { kind: "json", payload: {}, status: 503 },
      { kind: "json", payload: {}, status: 504 },
      ok,
    ]);
    const client = clientFor(server, { maxRetries: 3 });
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [{ Id: 1 }] });
    expect(server.calls.map((call) => call.url)).toEqual([
      "/api/v1/products/stocks",
      "/api/v1/products/stocks",
      "/api/v1/products/stocks",
      "/api/v1/products/stocks",
    ]);
  });

  test("throws the last status once retries are exhausted", async () => {
    const server = serve([{ kind: "json", payload: { Message: "down" }, status: 502 }]);
    const client = clientFor(server, { maxRetries: 2 });
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(502);
    expect(server.calls).toHaveLength(3);
  });

  test("retries a 500 on an idempotent GET", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 500 }, ok]);
    const client = clientFor(server, { maxRetries: 1 });
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [{ Id: 1 }] });
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry a 4xx client error", async () => {
    const server = serve([{ kind: "json", payload: { Message: "bad" }, status: 400 }]);
    const client = clientFor(server, { maxRetries: 3 });
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(400);
    expect(server.calls).toHaveLength(1);
  });

  test("does not retry a 503 on a non-idempotent POST", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 503 }]);
    const client = clientFor(server, { maxRetries: 3 });
    const err = await client.orderApiPostNewOrder({ body: { Order: {} } }).catch((e: unknown) => e);
    expect((err as BillbeeApiError).status).toBe(503);
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: malformed payloads and empty responses", () => {
  test("keeps a malformed JSON body as text on the low-level request", async () => {
    const server = serve([{ kind: "text", body: '{"Data": [1, 2' }]);
    const client = clientFor(server);
    await expect(client.request<string>("GET", "/api/v1/products/stocks")).resolves.toBe('{"Data": [1, 2');
  });

  test("coerces a malformed JSON body into an empty object for a route method", async () => {
    const server = serve([{ kind: "text", body: "not json at all" }]);
    const client = clientFor(server);
    await expect(client.shipmentGetPing()).resolves.toEqual({});
  });

  test("handles an empty 204 No Content response", async () => {
    const server = serve([{ kind: "empty", status: 204 }]);
    const client = clientFor(server);
    await expect(client.request<undefined>("DELETE", "/api/v1/webhooks")).resolves.toBeUndefined();
    await expect(client.webHookManagementDeleteAll()).resolves.toEqual({});
  });

  test("treats an HTML error page as a text error body", async () => {
    const server = serve([{ kind: "text", body: "<html>bad gateway</html>", status: 502 }]);
    const client = clientFor(server);
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).body).toBe("<html>bad gateway</html>");
  });

  test("returns a list helper result for an empty array payload", async () => {
    const server = serve([{ kind: "json", payload: [] }]);
    const client = clientFor(server);
    await expect(client.webHookManagementGet()).resolves.toEqual([]);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const server = serve([{ kind: "hang", ms: 400 }]);
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 0 });
    await expect(client.shipmentGetPing()).rejects.toBeDefined();
    expect(server.calls).toHaveLength(1);
  });

  test("retries an idempotent request after a timeout", async () => {
    const server = serve([{ kind: "hang", ms: 200 }]);
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.articleGetStocks()).rejects.toBeDefined();
    expect(server.calls).toHaveLength(2);
  });

  test("honors a caller supplied abort signal", async () => {
    const server = serve([{ kind: "hang", ms: 400 }]);
    const client = clientFor(server, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.request("GET", "/api/v1/products/stocks", { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toBeDefined();
  });

  test("a fast response is never aborted by the timeout", async () => {
    const server = serve([ok]);
    const client = clientFor(server, { timeoutMs: 1_000 });
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [{ Id: 1 }] });
  });
});
