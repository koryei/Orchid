import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RedisAccessKeys,
  type RedisResource,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const CACHE: RedisResource = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1",
  location: "West US",
  name: "cache1",
  type: "Microsoft.Cache/Redis",
  properties: { hostName: "cache1.redis.cache.windows.net", port: 6379, sslPort: 6380, provisioningState: "Succeeded" },
  tags: {},
};

const KEYS: RedisAccessKeys = { primaryKey: "key1", secondaryKey: "key2" };

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.Cache/operations");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Cache/redis/read", display: { provider: "Microsoft Cache" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cache/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("redisListByResourceGroup interpolates and encodes path params", async () => {
    const payload = { value: [CACHE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.redisListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    expect(result).toEqual(payload);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Cache/Redis"
    );
  });

  test("redisGet issues GET and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.redisGet({ subscriptionId: "sub", resourceGroupName: "rg1", name: "cache1" });
    expect(result).toEqual(CACHE);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(call.url).pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1"
    );
  });

  test("redisCreate sends a JSON body over PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      location: "West US",
      properties: { sku: { name: "Standard", family: "C", capacity: 1 } },
    };
    const result = await client.redisCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      body,
    });
    expect(result.name).toBe("cache1");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("redisListKeys posts to listKeys and returns the access keys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const keys = await client.redisListKeys({ subscriptionId: "sub", resourceGroupName: "rg1", name: "cache1" });
    expect(keys).toEqual(KEYS);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1/listKeys"
    );
  });

  test("redisListUpgradeNotifications forwards the history query parameter", async () => {
    const payload = { value: [{ name: "notification1", timestamp: "2017-02-16T23:20:50.52Z" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.redisListUpgradeNotifications({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      history: 5000,
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).searchParams.get("history")).toBe("5000");
  });

  test("patchSchedulesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchSchedulesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      defaultName: "default",
    });
    expect(result).toBeUndefined();
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname.endsWith("/patchSchedules/default")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CACHE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.redisGet({ subscriptionId: "sub", resourceGroupName: "rg1", name: "cache1" })
    ).resolves.toEqual(CACHE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cache/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.redisGet({ subscriptionId: "", resourceGroupName: "rg1", name: "cache1" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Cache/redis/write" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) throw new Error("operations_list tool missing");
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("redis_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("redis_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("redis_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("redis_create handler forwards the body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("redis_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      body: { location: "West US", properties: { sku: { name: "Premium", family: "P", capacity: 1 } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CACHE));
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });

  test("firewall_rules_delete handler deletes and serializes an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_delete");
    if (!tool) throw new Error("firewall_rules_delete tool missing");
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      cacheName: "cache1",
      ruleName: "rule1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1/firewallRules/rule1"
    );
  });

  test("redis_regenerate_key rejects an unknown key type", async () => {
    const { fetch } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("redis_regenerate_key", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      body: { keyType: "Tertiary" },
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("redis_regenerate_key", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      name: "cache1",
      body: { keyType: "Primary" },
    });
    expect(good.isError).toBeUndefined();
    expect(good.content[0]?.text).toBe(JSON.stringify(KEYS));
  });
});
