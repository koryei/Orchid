import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const baseParams = { subscriptionId: "sub-1", resourceGroupName: "rg1", name: "cache1" };
const CACHE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.Cache/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability");
    expect(keys).toContain(`GET ${CACHE_PATH}`);
    expect(keys).toContain(`PUT ${CACHE_PATH}`);
    expect(keys).toContain(`PATCH ${CACHE_PATH}`);
    expect(keys).toContain(`DELETE ${CACHE_PATH}`);
    expect(keys).toContain(`POST ${CACHE_PATH}/regenerateKey`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("redisGet hits the cache path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cache1", name: "cache1" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const resource = await client.redisGet(baseParams);
    expect(resource.name).toBe("cache1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache1");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("redisCreate sends the JSON body with PUT and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cache1" }, 201));
    const client = createClient({ fetch });
    await client.redisCreate({ ...baseParams, body: { location: "West US", properties: {} } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US", properties: {} });
  });

  test("firewallRulesCreateOrUpdate encodes path segments and rule name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cache1/rule1" }));
    const client = new OrchidClient({ fetch });
    await client.firewallRulesCreateOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg 1",
      cacheName: "cache1",
      ruleName: "rule1",
      body: { properties: { startIP: "1.1.1.1", endIP: "2.2.2.2" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.Cache/Redis/cache1/firewallRules/rule1"
    );
    expect(calls[0]?.method).toBe("PUT");
  });

  test("redisListUpgradeNotifications forwards the history query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.redisListUpgradeNotifications({ ...baseParams, history: 5000 });
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("history")).toBe("5000");
    expect(url.pathname.endsWith("/listUpgradeNotifications")).toBe(true);
  });

  test("patchSchedulesGet defaults the path parameter to 'default'", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const client = new OrchidClient({ fetch });
    await client.patchSchedulesGet(baseParams);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/patchSchedules/default")).toBe(true);
  });

  test("omits the body for bodyless POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryKey: "a", secondaryKey: "b" }));
    const client = new OrchidClient({ fetch });
    const keys = await client.redisListKeys(baseParams);
    expect(keys.primaryKey).toBe("a");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.redisList({ subscriptionId: "sub-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.redisGet(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.redisDelete(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.redisGet(baseParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cache/operations")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://example.test" });
    expect(good.buildUrl("/x", { a: "b" }).toString()).toBe("https://example.test/x?a=b");
    expect(good.buildUrl("/x", { a: undefined, b: null, c: "" }).search).toBe("");
  });

  test("rejects an empty required path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.redisGet({ ...baseParams, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("rejects a CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("redis_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: "cache1", location: "West US" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "redis_get");
    if (!tool) {
      throw new Error("redis_get tool missing");
    }
    const result = await tool.handler({ ...baseParams });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "cache1", location: "West US" });
  });

  test("redis_list_keys handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("redis_list_keys", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("redis_list_keys", baseParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
    expect(server.name).toBe("apisguru-apis-azure.com-redis-2019-07-01-swagger");
  });
});
