import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  RedisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "orchid-rg";
const CACHE = "orchid-cache";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Redis_"))).toBe(true);
  });
});

describe("RedisClient", () => {
  test("list hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "/redis/1", location: "westeurope" }] }));
    const client = new RedisClient({ fetch });
    const result = await client.list(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Cache/Redis/`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path parameters and returns the cache resource", async () => {
    const resource = { id: "/redis/1", location: "westeurope", name: CACHE, properties: { hostName: "h", sslPort: 6380 } };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = createClient({ fetch });
    const result = await client.get(SUB, "rg with space", CACHE);
    expect(result.properties?.sslPort).toBe(6380);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Cache/Redis/${CACHE}`
    );
  });

  test("createOrUpdate sends a JSON body with content type on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/redis/1", location: "westeurope" }, 201));
    const client = new RedisClient({ fetch });
    const created = await client.createOrUpdate(SUB, RG, CACHE, {
      location: "westeurope",
      properties: { sku: { name: "Standard", family: "C", capacity: 1 } },
    });
    expect(created.location).toBe("westeurope");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westeurope",
      properties: { sku: { name: "Standard", family: "C", capacity: 1 } },
    });
  });

  test("delete accepts 202 and 404 as success", async () => {
    const accepted = mockFetch(() => new Response("", { status: 202 }));
    const missing = mockFetch(() => new Response("", { status: 404 }));
    await expect(new RedisClient({ fetch: accepted.fetch }).remove(SUB, RG, CACHE)).resolves.toBeUndefined();
    await expect(new RedisClient({ fetch: missing.fetch }).remove(SUB, RG, CACHE)).resolves.toBeUndefined();
  });

  test("forceReboot posts the reboot payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new RedisClient({ fetch });
    await client.forceReboot(SUB, RG, CACHE, { rebootType: "AllNodes", shardId: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ rebootType: "AllNodes", shardId: 1 });
  });

  test("listKeys and regenerateKey return key material", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json(call === 1 ? { primaryKey: "p1" } : { primaryKey: "p2", secondaryKey: "s2" })
    );
    const client = new RedisClient({ fetch });
    const keys = await client.listKeys(SUB, RG, CACHE);
    expect(keys.primaryKey).toBe("p1");
    const regenerated = await client.regenerateKey(SUB, RG, CACHE, { keyType: "Secondary" });
    expect(regenerated.secondaryKey).toBe("s2");
    expect(calls[1]?.url.endsWith("/regenerateKey?api-version=2015-08-01")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new RedisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RedisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad auth" }, 401));
    const client = new RedisClient({ fetch, maxRetries: 3 });
    await expect(client.get(SUB, RG, CACHE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RedisClient({ fetch, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("requires every path parameter to be provided", async () => {
    const client = new RedisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.get(SUB, RG, "")).rejects.toThrow("Missing required path parameter: name");
  });

  test("blocks unsupported protocols and cross-origin base URLs", () => {
    expect(() => new RedisClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new RedisClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RedisClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new RedisClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-api-key": "value\r\nInjected: 1" },
    });
    await expect(client.list(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("redis_list_keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryKey: "p", secondaryKey: "s" }));
    const tools = createMcpTools(new RedisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "redis_list_keys");
    if (!tool) {
      throw new Error("redis_list_keys tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, name: CACHE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"primaryKey":"p","secondaryKey":"s"}');
    expect(calls[0]?.method).toBe("POST");
  });

  test("create_or_update tool validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/redis/1", location: "westeurope" }, 201));
    const server = createMcpServer(new RedisClient({ fetch }));
    const invalid = await server.callTool("redis_create_or_update", { subscriptionId: SUB, location: "westeurope" });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("redis_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: CACHE,
      location: "westeurope",
      properties: { sku: { name: "Premium", family: "P", capacity: 1 } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westeurope",
      properties: { sku: { name: "Premium", family: "P", capacity: 1 } },
    });
  });

  test("handlers surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad auth" }, 401));
    const server = createMcpServer(new RedisClient({ fetch }));
    const failure = await server.callTool("redis_get", { subscriptionId: SUB, resourceGroupName: RG, name: CACHE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new RedisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
