import { afterEach, describe, expect, test } from "bun:test";
import { BillbeeApiError, BillbeeClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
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

function ok(): Behavior {
  return { kind: "json", payload: { Data: [] } };
}

describe("chaos: OAuth refresh races", () => {
  test("refreshes once for many concurrent 401 responses", async () => {
    const server = serve([
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      { kind: "unauthorized" },
      ok(),
      ok(),
      ok(),
      ok(),
    ]);
    let refreshes = 0;
    const client = new BillbeeClient({
      baseUrl: server.baseUrl,
      apiKey: "stale",
      maxRetries: 0,
      refreshAuth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.articleGetStocks(),
      client.articleGetStocks(),
      client.articleGetStocks(),
      client.articleGetStocks(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    const keys = server.calls.map((call) => call.headers.get("x-billbee-api-key"));
    expect(keys.filter((key) => key === "stale")).toHaveLength(4);
    expect(keys.filter((key) => key === "fresh")).toHaveLength(4);
  });

  test("a second request after a refresh can refresh again", async () => {
    const server = serve([{ kind: "unauthorized" }, ok(), { kind: "unauthorized" }, ok()]);
    let refreshes = 0;
    const client = new BillbeeClient({
      baseUrl: server.baseUrl,
      apiKey: "stale-1",
      maxRetries: 0,
      refreshAuth: () => {
        refreshes += 1;
        return refreshes === 1 ? "stale-2" : "fresh";
      },
    });
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [] });
    expect(refreshes).toBe(1);
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [] });
    expect(refreshes).toBe(2);
    expect(server.calls.map((call) => call.headers.get("x-billbee-api-key"))).toEqual([
      "stale-1",
      "stale-2",
      "stale-2",
      "fresh",
    ]);
  });

  test("only retries once per request when the refresh does not help", async () => {
    const server = serve([{ kind: "unauthorized" }]);
    const client = new BillbeeClient({
      baseUrl: server.baseUrl,
      apiKey: "stale",
      maxRetries: 5,
      refreshAuth: () => "still-bad",
    });
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(401);
    expect(server.calls).toHaveLength(2);
  });

  test("propagates a failing refresh hook to every waiter", async () => {
    const server = serve([{ kind: "unauthorized" }, { kind: "unauthorized" }]);
    const client = new BillbeeClient({
      baseUrl: server.baseUrl,
      apiKey: "stale",
      maxRetries: 0,
      refreshAuth: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        throw new Error("refresh failed");
      },
    });
    const results = await Promise.allSettled([client.articleGetStocks(), client.articleGetStocks()]);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
  });

  test("rejects a CRLF bearing refreshed credential", async () => {
    const server = serve([{ kind: "unauthorized" }, ok()]);
    const client = new BillbeeClient({
      baseUrl: server.baseUrl,
      apiKey: "stale",
      maxRetries: 0,
      refreshAuth: () => "bad\r\nInjected: 1",
    });
    await expect(client.articleGetStocks()).rejects.toBeDefined();
  });

  test("works without a refresh hook by surfacing the 401", async () => {
    const server = serve([{ kind: "unauthorized" }]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, apiKey: "stale", maxRetries: 0 });
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect((err as BillbeeApiError).status).toBe(401);
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: MCP dispatch under failures", () => {
  test("an MCP handler surfaces a 503 after retries", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 503 }]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const err = await callMcpTool("article_get_stocks", {}, client).catch((e: unknown) => e);
    expect((err as BillbeeApiError).status).toBe(503);
    expect(server.calls).toHaveLength(2);
  });

  test("an MCP handler forwards a JSON body over the mock", async () => {
    const server = serve([{ kind: "json", payload: { Data: { Id: 3 } } }]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await callMcpTool("order_api_patch_order", { id: 3, body: { Comment: "hi" } }, client);
    expect(result).toEqual({ Data: { Id: 3 } });
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.url).toBe("/api/v1/orders/3");
    expect(server.calls[0]?.body).toBe(JSON.stringify({ Comment: "hi" }));
  });

  test("an MCP handler maps path and query parameters onto the URL", async () => {
    const server = serve([ok()]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await callMcpTool("customer_get_customer_addresses", { id: 12, page: 2, pageSize: 5 }, client);
    expect(server.calls[0]?.url).toBe("/api/v1/customers/12/addresses?page=2&pageSize=5");
  });

  test("an MCP handler rejects invalid arguments before any request", async () => {
    const server = serve([ok()]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(callMcpTool("order_api_get", { id: { nested: true } }, client)).rejects.toBeDefined();
    expect(server.calls).toHaveLength(0);
  });

  test("an MCP handler retries a 429 and succeeds", async () => {
    const server = serve([{ kind: "json", payload: {}, status: 429, headers: { "Retry-After": "0.01" } }, ok()]);
    const client = new BillbeeClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(callMcpTool("web_hook_management_get", {}, client)).resolves.toEqual({ Data: [] });
    expect(server.calls).toHaveLength(2);
  });
});
