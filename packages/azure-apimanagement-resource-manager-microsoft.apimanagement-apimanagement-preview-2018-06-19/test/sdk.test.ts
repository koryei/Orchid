import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CACHES_PATH,
  CACHE_PATH,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const CACHES =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/caches";
const CACHE = `${CACHES}/westindia`;
const SERVICE_CACHE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/svc/caches/westindia";

const SAMPLE_CACHE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/caches/westindia",
  name: "westindia",
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "redis-connection",
    description: "Redis cache instances in West India",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cache/Redis/contoso5",
  },
};

const SAMPLE_PAGE = { value: [SAMPLE_CACHE], nextLink: "https://management.azure.com/next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${CACHES_PATH}`,
      `HEAD ${CACHE_PATH}`,
      `GET ${CACHE_PATH}`,
      `PUT ${CACHE_PATH}`,
      `PATCH ${CACHE_PATH}`,
      `DELETE ${CACHE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Cache_ListByService",
      "Cache_GetEntityTag",
      "Cache_Get",
      "Cache_CreateOrUpdate",
      "Cache_Update",
      "Cache_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("cachesListByService decodes the paged payload and forwards $top/$skip", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.cachesListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      top: 10,
      skip: 5,
    });
    expect(page).toEqual(SAMPLE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CACHES);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("cachesGet returns one cache and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CACHE));
    const client = createClient({ fetch, subscriptionId: "subid", baseUrl: "https://example.test/" });
    const cache = await client.cachesGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      cacheId: "westindia",
    });
    expect(cache).toEqual(SAMPLE_CACHE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/caches/westindia"
    );
  });

  test("cachesGetEntityTag exposes the ETag response header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"AAAA"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const tag = await client.cachesGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "default",
    });
    expect(tag).toEqual({ etag: '"AAAA"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/caches/default")).toBe(true);
  });

  test("cachesCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CACHE, 201, { ETag: '"BBBB"' }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.cachesCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      cacheId: "westindia",
      ifMatch: "*",
      body: { properties: { connectionString: "redis-connection" } },
    });
    expect(created).toEqual(SAMPLE_CACHE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { connectionString: "redis-connection" },
    });
  });

  test("cachesUpdate and cachesDelete use PATCH and DELETE on the entity path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.cachesUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "westindia",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    await client.cachesDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "westindia",
      ifMatch: "*",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_CACHE);
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.cachesListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .cachesGet({ resourceGroupName: "rg1", serviceName: "svc", cacheId: "default" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.cachesListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.cachesGet({ resourceGroupName: "rg1", serviceName: "svc", cacheId: "default" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, path traversal and CRLF header injection", async () => {
    const proto = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => proto.buildUrl("/caches")).toThrow("Unsupported protocol");

    const traversal = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      traversal.resolvePath(CACHE_PATH, {
        subscriptionId: "subid",
        resourceGroupName: "../evil",
        serviceName: "svc",
        cacheId: "default",
      })
    ).toThrow("Unsafe path parameter");

    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.cachesListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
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

  test("cache_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "cache_list_by_service");
    if (!tool) {
      throw new Error("cache_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("cache_get_entity_tag handler returns the ETag payload", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"CCCC"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("cache_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: '"CCCC"' });
  });

  test("cache_create_or_update and cache_delete handlers run the SDK methods", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/westindia") ? json(SAMPLE_CACHE, 200) : json({})
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const created = await server.callTool("cache_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      cacheId: "westindia",
      body: { properties: { connectionString: "redis-connection" } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("cache_delete", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "westindia",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({
      cacheId: "westindia",
      deleted: true,
    });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("cache_get", {
      resourceGroupName: "",
      serviceName: "svc",
      cacheId: "x",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cache_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      cacheId: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SAMPLE_PAGE)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
