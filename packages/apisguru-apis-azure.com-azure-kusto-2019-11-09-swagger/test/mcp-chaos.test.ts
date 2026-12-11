import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { createMockRegistry, json, raw, sleep, type MockRegistry } from "./mock-server";

const registry: MockRegistry = createMockRegistry();
afterEach(() => registry.stopAll());

const SUB = "12345678-1234-1234-1234-123456789098";
const scope = { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "cluster" };

describe("network-level chaos", () => {
  test("a connection reset is retried and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual({ ok: true } as never);
    expect(calls).toBe(2);
  });

  test("a permanent connection failure rejects after the retry budget", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new TypeError("fetch failed: ENOTFOUND");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.clustersList({ subscriptionId: SUB })).rejects.toThrow("ENOTFOUND");
    expect(calls).toBe(2);
  });

  test("a truncated stream mid-body never resolves to partial data", async () => {
    const server = registry.mock(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value": ['));
          controller.error(new Error("stream truncated"));
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const outcome = await client.clustersList({ subscriptionId: SUB }).then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error })
    );
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error instanceof Error).toBe(true);
    }
  });

  test("a slow-drip body still honours the per-attempt timeout", async () => {
    const server = registry.mock(async () => {
      await sleep(500);
      return json({ late: true });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 50, maxRetries: 0 });
    await expect(client.clustersList({ subscriptionId: SUB })).rejects.toThrow();
  });

  test("concurrent requests share no mutable state", async () => {
    const server = registry.mock((req) => json({ path: new URL(req.url).pathname }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const results = await Promise.all([
      client.clustersList({ subscriptionId: SUB }),
      client.clustersGet(scope),
      client.operationsList(),
      client.clustersListSkus({ subscriptionId: SUB }),
    ]);
    const paths = results.map((entry) => (entry as { path: string }).path);
    expect(new Set(paths).size).toBe(4);
    expect(paths).toContain("/providers/Microsoft.Kusto/operations");
  });
});

describe("MCP edge cases under chaos", () => {
  test("a 503 from upstream is reported as a tool error with the status prefix", async () => {
    const server = registry.mock(() => raw("service unavailable", 503));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 }));
    const result = await mcp.callTool("clusters_get", scope);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.hits()).toBe(2);
  });

  test("a timeout in a tool handler is reported as an error, not a crash", async () => {
    const server = registry.mock(async () => {
      await sleep(500);
      return json({});
    });
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 30, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
  });

  test("an empty 204 tool result serialises to the null text block", async () => {
    const server = registry.mock(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("clusters_delete", scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("extra fields are rejected by the strict Zod schemas", async () => {
    const mcp = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const result = await mcp.callTool("clusters_get", { ...scope, unexpected: "field" });
    expect(result.isError).toBe(true);
  });

  test("path traversal in a scope parameter is rejected before any request", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const mcp = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await mcp.callTool("clusters_get", { ...scope, clusterName: "../../../evil" });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });

  test("CRLF injection in a custom header value is rejected", async () => {
    const client = new OrchidClient({
      fetch: async () => json({}),
      headers: { "x-trace": "value\r\nInjected: 1" },
    });
    await expect(client.operationsList()).rejects.toThrow("CRLF");
  });

  test("prototype pollution keys in a tool payload do not mutate Object.prototype", async () => {
    const server = registry.mock(() => json({ ok: true }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const polluted = JSON.parse('{"__proto__": {"polluted": true}, "subscriptionId": "sub"}');
    await mcp.callTool("clusters_list", polluted);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});
