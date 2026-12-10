import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RedisManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const EXPECTED_ENDPOINTS = [
  "GET /providers/Microsoft.Cache/operations",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
  "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/export",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/import",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
];

const SUBSCRIPTION = "0000-1111-2222";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.slice().sort()).toEqual(EXPECTED_ENDPOINTS.slice().sort());
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RedisManagementClient", () => {
  test("operationsList targets the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Cache/redis/read" }] }));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Cache/redis/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cache/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("redisGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US", name: "cache1" }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION, token: "tok-123" });
    const cache = await client.redisGet("rg one", "cache1");
    expect(cache.name).toBe("cache1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20one/providers/Microsoft.Cache/Redis/cache1`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(url.searchParams.get("api-version")).toBe("2017-02-01");
  });

  test("redisCreate sends a PUT request with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US" }, 201));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const body = {
      location: "West US",
      properties: { sku: { name: "Premium", family: "P", capacity: 1 }, enableNonSslPort: false },
    };
    const created = await client.redisCreate("rg1", "cache1", body);
    expect(created.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("firewallRulesDelete resolves to undefined for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    await expect(client.firewallRulesDelete("rg1", "cache1", "rule1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1/firewallRules/rule1`
    );
  });

  test("redisListKeys posts to the listKeys action and decodes access keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryKey: "pk", secondaryKey: "sk" }));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const keys = await client.redisListKeys("rg1", "cache1");
    expect(keys).toEqual({ primaryKey: "pk", secondaryKey: "sk" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/Redis/cache1/listKeys")).toBe(true);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ location: "West US" })
    );
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(client.redisGet("rg1", "cache1")).resolves.toEqual({ location: "West US" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.redisGet("rg1", "cache1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    const error = await client.redisList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("rejects path traversal, control characters and CRLF header injection", async () => {
    const client = new RedisManagementClient({ subscriptionId: SUBSCRIPTION });
    expect(() => client.buildUrl("/x/{resourceGroupName}", { resourceGroupName: "a/../b" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildUrl("/x/{resourceGroupName}", { resourceGroupName: "a\r\nb" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildUrl("/x/{resourceGroupName}", { resourceGroupName: ".." })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildUrl("/x/{resourceGroupName}", {})).toThrow("Missing path parameter");
    const injectable = new RedisManagementClient({ subscriptionId: SUBSCRIPTION, token: "a\nb", maxRetries: 0 });
    await expect(injectable.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new RedisManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cache/operations")).toThrow("Unsupported protocol");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RedisManagementClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.slice().sort()).toEqual(EXPECTED_ENDPOINTS.slice().sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("redis_get handler executes the SDK call through the client", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US", name: "cache1" }));
    const tools = createMcpTools(new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "redis_get");
    if (!tool) {
      throw new Error("redis_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", name: "cache1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ location: "West US", name: "cache1" }));
    expect(calls).toHaveLength(1);
  });

  test("redis_create handler validates the body and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US" }, 201));
    const server = createMcpServer(new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("redis_create", {
      resourceGroupName: "rg1",
      name: "cache1",
      body: { location: "West US", properties: { sku: { name: "Basic", family: "C", capacity: 0 } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const invalid = await server.callTool("redis_create", {
      resourceGroupName: "rg1",
      name: "cache1",
      body: { location: "West US", properties: { sku: { name: "Huge", family: "C", capacity: 0 } } },
    });
    expect(invalid.isError).toBe(true);
  });

  test("firewall_rules_create_or_update reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RedisManagementClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("firewall_rules_create_or_update", {
      resourceGroupName: "rg1",
      cacheName: "cache1",
      ruleName: "rule1",
      body: { properties: { startIP: "10.0.0.1", endIP: "10.0.0.9" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new RedisManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
