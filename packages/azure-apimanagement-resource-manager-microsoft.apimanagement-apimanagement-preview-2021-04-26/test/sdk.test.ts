import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CACHE,
  CACHE_BY_ID_TEMPLATE,
  CACHE_COLLECTION,
  CACHE_ID,
  CACHE_PATH,
  CACHES_PATH,
  CACHES_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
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
    calls.push({
      url,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const CACHE_PARAMS = { ...SERVICE_PARAMS, cacheId: CACHE_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CACHES_TEMPLATE}`,
      `HEAD ${CACHE_BY_ID_TEMPLATE}`,
      `GET ${CACHE_BY_ID_TEMPLATE}`,
      `PUT ${CACHE_BY_ID_TEMPLATE}`,
      `PATCH ${CACHE_BY_ID_TEMPLATE}`,
      `DELETE ${CACHE_BY_ID_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("cacheListByService sends paging and api-version query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.cacheListByService({ ...SERVICE_PARAMS, top: 10, skip: 5 });
    expect(result).toEqual(CACHE_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CACHES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("cacheGetEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"tag-1\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheGetEntityTag(CACHE_PARAMS);
    expect(result).toEqual({ etag: "W/\"tag-1\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("cacheGet returns the cache contract", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = createClient({ fetch });
    const result = await client.cacheGet(CACHE_PARAMS);
    expect(result.properties?.connectionString).toBe(CACHE.properties?.connectionString);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("cacheCreateOrUpdate sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201, { ETag: "tag-2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheCreateOrUpdate(CACHE_PARAMS, CACHE, { ifMatch: "tag-1" });
    expect(result.name).toBe(CACHE_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("tag-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(CACHE);
  });

  test("cacheUpdate patches the cache and cacheDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CACHE) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.cacheUpdate(CACHE_PARAMS, { properties: { description: "patched" } });
    expect(updated.id).toBe(CACHE.id);
    expect(calls[0]?.method).toBe("PATCH");
    await expect(client.cacheDelete(CACHE_PARAMS)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_COLLECTION));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.cacheListByService({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/caches`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(CACHE_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cacheListByService(SERVICE_PARAMS)).resolves.toEqual(CACHE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cacheGet(CACHE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cacheGet(CACHE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cacheGet(CACHE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cacheListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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
  });

  test("cache_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CACHE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_list_by_service");
    if (!tool) {
      throw new Error("cache_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CACHE_COLLECTION));
  });

  test("cache_create_or_update validates its payload and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cache_create_or_update", { ...CACHE_PARAMS, cache: { properties: {} } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("cache_create_or_update", { ...CACHE_PARAMS, cache: CACHE });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("cache_delete reports success and HTTP failures", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ code: "NotFound", message: "missing" }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const done = await server.callTool("cache_delete", CACHE_PARAMS);
    expect(done.isError).toBeUndefined();
    expect(done.content[0]?.text).toBe(JSON.stringify({ deleted: true, cacheId: CACHE_ID }));
    const failure = await server.callTool("cache_get", CACHE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
