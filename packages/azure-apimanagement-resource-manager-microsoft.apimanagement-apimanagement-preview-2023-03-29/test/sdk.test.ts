import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CACHE,
  CACHE_COLLECTION,
  CACHE_PARAMS,
  CACHE_PATH,
  CACHE_UPDATE,
  ETAG,
  SERVICE,
  SUB_ID,
  TEMPLATES,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

function cachePath(cacheId: string): string {
  return `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/caches/${cacheId}`;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.caches}`,
      `HEAD ${TEMPLATES.cache}`,
      `GET ${TEMPLATES.cache}`,
      `PUT ${TEMPLATES.cache}`,
      `PATCH ${TEMPLATES.cache}`,
      `DELETE ${TEMPLATES.cache}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("cacheListByService hits the caches path with api-version and paging", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.cacheListByService({ ...SERVICE, top: 10, skip: 0 });
    expect(result).toEqual(CACHE_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/caches`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("cacheGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 200, { ETag: ETAG }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.cacheGet(CACHE_PARAMS);
    expect(result).toEqual(CACHE);
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("cacheGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheGetEntityTag(CACHE_PARAMS);
    expect(result).toEqual({ etag: ETAG });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("cacheCreateOrUpdate sends a JSON PUT body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201, { ETag: ETAG }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheCreateOrUpdate({ ...CACHE_PARAMS, body: CACHE, ifMatch: ETAG });
    expect(result.id).toBe(CACHE.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CACHE);
  });

  test("cacheCreateOrUpdate omits If-Match when no precondition is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = createClient({ fetch });
    await client.cacheCreateOrUpdate({ ...CACHE_PARAMS, body: CACHE });
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("cacheUpdate sends a PATCH with the required If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheUpdate({ ...CACHE_PARAMS, body: CACHE_UPDATE, ifMatch: ETAG });
    expect(result.name).toBe(CACHE.name);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CACHE_UPDATE);
  });

  test("cacheDelete returns void for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.cacheDelete({ ...CACHE_PARAMS, ifMatch: ETAG })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.cacheListByService(SERVICE);
    await client.cacheListByService(SERVICE);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CACHE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cacheGet(CACHE_PARAMS)).resolves.toEqual(CACHE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cacheListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cacheGet(CACHE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cacheListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.cache, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.cache, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.caches)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CACHE_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.cacheListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cacheListByService(SERVICE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.caches}`,
      `HEAD ${TEMPLATES.cache}`,
      `GET ${TEMPLATES.cache}`,
      `PUT ${TEMPLATES.cache}`,
      `PATCH ${TEMPLATES.cache}`,
      `DELETE ${TEMPLATES.cache}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cache_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CACHE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_list_by_service");
    if (!tool) {
      throw new Error("cache_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CACHE_COLLECTION));
  });

  test("cache_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cache_get", { ...CACHE_PARAMS, cacheId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cache_get", CACHE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("cache_create_or_update, cache_update, cache_get_entity_tag and cache_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: ETAG } });
      }
      return json(CACHE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("cache_create_or_update", { ...CACHE_PARAMS, body: CACHE });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("azureRedisCache1");
    const updated = await server.callTool("cache_update", {
      ...CACHE_PARAMS,
      body: CACHE_UPDATE,
      ifMatch: ETAG,
    });
    expect(updated.isError).toBeUndefined();
    const entityTag = await server.callTool("cache_get_entity_tag", CACHE_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe(ETAG);
    const deleted = await server.callTool("cache_delete", { ...CACHE_PARAMS, ifMatch: ETAG });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "HEAD", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      cachePath("azureRedisCache1"),
      cachePath("azureRedisCache1"),
      cachePath("azureRedisCache1"),
      cachePath("azureRedisCache1"),
    ]);
  });

  test("cache_get tool encodes identifiers into the request path", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("cache_get", { ...SERVICE, cacheId: "my.cache-1" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(cachePath("my.cache-1"));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
