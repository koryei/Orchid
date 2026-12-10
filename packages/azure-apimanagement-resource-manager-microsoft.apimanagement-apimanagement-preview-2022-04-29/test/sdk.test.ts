import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CacheContract,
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const CACHE_ID = "westindia";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const ENTITY_PATH = `${COLLECTION_PATH}/{cacheId}`;
const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const CACHE: CacheContract = {
  id: `${SERVICE_ROOT}/caches/${CACHE_ID}`,
  name: CACHE_ID,
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "redis-connection-string",
    description: "Redis cache instances in West India",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cache/Redis/contoso5",
    useFromLocation: "westindia",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `DELETE ${ENTITY_PATH}`,
      `GET ${ENTITY_PATH}`,
      `HEAD ${ENTITY_PATH}`,
      `PATCH ${ENTITY_PATH}`,
      `PUT ${ENTITY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Cache_ListByService",
      "Cache_Delete",
      "Cache_Get",
      "Cache_GetEntityTag",
      "Cache_Update",
      "Cache_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listCaches hits the caches collection with api-version and paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CACHE], nextLink: "https://next", count: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "token-1", subscriptionKey: "key-1" });
    const result = await client.listCaches({ ...PARAMS, top: 10, skip: 5 });
    expect(result.value?.[0]?.name).toBe(CACHE_ID);
    expect(result.nextLink).toBe("https://next");
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/caches`);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCache returns the entity and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 200, { ETag: "AAAA" }));
    const client = createClient({ fetch });
    const result = await client.getCache({ ...PARAMS, cacheId: CACHE_ID }, { apiVersion: "2021-08-01" });
    expect(result.properties?.connectionString).toBe("redis-connection-string");
    expect(result.properties?.useFromLocation).toBe("westindia");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/caches/${CACHE_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2021-08-01");
  });

  test("getCacheEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: 'W/"etag-1"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getCacheEntityTag({ ...PARAMS, cacheId: CACHE_ID });
    expect(result.etag).toBe('W/"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("deleteCache sends If-Match and returns the status", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteCache({ ...PARAMS, cacheId: CACHE_ID, ifMatch: "*" });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("updateCache PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.updateCache({
      ...PARAMS,
      cacheId: CACHE_ID,
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(result.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  test("createOrUpdateCache PUTs the body and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateCache({
      ...PARAMS,
      cacheId: CACHE_ID,
      body: CACHE,
    });
    expect(result.id).toBe(CACHE.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listCaches(PARAMS);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCaches(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCaches(PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCaches(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and invalid cache identifiers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getCache({ ...PARAMS, resourceGroupName: "../other", cacheId: CACHE_ID })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(client.getCache({ ...PARAMS, cacheId: "bad#id" })).rejects.toThrow("Invalid cacheId");
    await expect(client.getCache({ ...PARAMS, serviceName: "-bad-", cacheId: CACHE_ID })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listCaches(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCaches(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(6);
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/caches") ? json({ value: [CACHE] }) : json(CACHE)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, cacheId: CACHE_ID };
    const inputs: Record<string, unknown> = {
      api_management_list_caches: { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      api_management_get_cache: base,
      api_management_get_cache_entity_tag: base,
      api_management_delete_cache: { ...base, ifMatch: "*" },
      api_management_update_cache: { ...base, ifMatch: "*", body: { properties: { description: "d" } } },
      api_management_create_or_update_cache: { ...base, body: CACHE },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls.map((call) => call.method).sort()).toEqual(["DELETE", "GET", "GET", "HEAD", "PATCH", "PUT"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CACHE)).fetch }));
    const invalid = await server.callTool("api_management_get_cache", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_get_cache", {
      ...PARAMS,
      cacheId: CACHE_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-29"
    );
  });
});
