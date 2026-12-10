import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CACHES_PATH,
  CACHE,
  CACHE_ID,
  CACHE_PAGE,
  CACHE_PATH,
  CREATE_BODY,
  NEXT_PAGE,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const CACHE_PARAMS = { ...SCOPE, cacheId: CACHE_ID } as const;

const CACHES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const CACHE_TEMPLATE = `${CACHES_TEMPLATE}/{cacheId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CACHES_TEMPLATE}`,
      `DELETE ${CACHE_TEMPLATE}`,
      `GET ${CACHE_TEMPLATE}`,
      `HEAD ${CACHE_TEMPLATE}`,
      `PATCH ${CACHE_TEMPLATE}`,
      `PUT ${CACHE_TEMPLATE}`,
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Cache_CreateOrUpdate");
  });
});

describe("OrchidClient", () => {
  test("cacheListByService hits the caches path with api-version, auth and paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.cacheListByService({ ...SCOPE, top: 10, skip: 2 });
    expect(result).toEqual(CACHE_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CACHES_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined optional query parameters and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.cacheListByService(SCOPE);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("cacheGet returns the cache entity at the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 200, { ETag: "\"abc\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheGet(CACHE_PARAMS);
    expect(result).toEqual(CACHE);
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("cacheGetEntityTag performs a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "\"etag-value\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheGetEntityTag(CACHE_PARAMS);
    expect(result).toEqual({ etag: "\"etag-value\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("cacheCreateOrUpdate PUTs the payload with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 200, { ETag: "\"created\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.cacheCreateOrUpdate({
      ...CACHE_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(result).toEqual(CACHE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("cacheUpdate PATCHes and cacheDelete DELETEs, tolerating an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(204) : json(CACHE, 200, { ETag: "\"updated\"" })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.cacheUpdate({ ...CACHE_PARAMS, ifMatch: "\"etag\"", parameters: CREATE_BODY });
    expect(updated).toEqual(CACHE);
    await client.cacheDelete({ ...CACHE_PARAMS, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(CACHE_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cacheListByService(SCOPE)).resolves.toEqual(CACHE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cacheListByService(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cacheGet(CACHE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cacheGet(CACHE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(CACHE_TEMPLATE, { ...CACHE_PARAMS, cacheId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(CACHE_TEMPLATE, { ...CACHE_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(CACHE_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(CACHES_TEMPLATE, SCOPE)).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(CACHE_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.cacheListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.cacheListByService(SCOPE);
    await client.cacheListByService(SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cacheGet(CACHE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      [
        `GET ${CACHES_TEMPLATE}`,
        `DELETE ${CACHE_TEMPLATE}`,
        `GET ${CACHE_TEMPLATE}`,
        `HEAD ${CACHE_TEMPLATE}`,
        `PATCH ${CACHE_TEMPLATE}`,
        `PUT ${CACHE_TEMPLATE}`,
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cache_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_get");
    if (!tool) {
      throw new Error("cache_get tool missing");
    }
    const result = await tool.handler(CACHE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CACHE));
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
  });

  test("cache_list_by_service forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_list_by_service");
    if (!tool) {
      throw new Error("cache_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.content[0]?.text).toBe(JSON.stringify(NEXT_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("cache_create_or_update handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_create_or_update");
    if (!tool) {
      throw new Error("cache_create_or_update tool missing");
    }
    const result = await tool.handler({ ...CACHE_PARAMS, ifMatch: "*", parameters: CREATE_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cache_get", { ...CACHE_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("cache_delete", CACHE_PARAMS);
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("cache_get", CACHE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-32"
    );
  });
});
