import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CacheClient,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const cacheScope = { ...scope, cacheId: "default" };

const cacheEntity = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/caches/default",
  type: "Microsoft.ApiManagement/service/caches",
  name: "default",
  properties: { description: "main cache", useFromLocation: "westus" },
};

const CACHES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const CACHE_PATH = `${CACHES_PATH}/{cacheId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Cache API", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${CACHES_PATH}`,
      `HEAD ${CACHE_PATH}`,
      `GET ${CACHE_PATH}`,
      `PUT ${CACHE_PATH}`,
      `PATCH ${CACHE_PATH}`,
      `DELETE ${CACHE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CacheClient", () => {
  test("listByService sends api-version, paging and authorization", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [cacheEntity], count: 1 }));
    const client = new CacheClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService(scope, { top: 10, skip: 5 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/caches"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEntityTag performs a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"AAAA\"" } }));
    const client = new CacheClient({ fetch });
    const result = await client.getEntityTag(cacheScope);
    expect(result.etag).toBe("\"AAAA\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/caches/default")).toBe(true);
  });

  test("get decodes the cache contract", async () => {
    const { fetch, calls } = mockFetch(() => json(cacheEntity));
    const client = createClient({ fetch });
    const result = await client.get(cacheScope);
    expect(result.name).toBe("default");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(cacheEntity, 201, { ETag: "\"BBBB\"" }));
    const client = new CacheClient({ fetch });
    const result = await client.createOrUpdate(
      cacheScope,
      { properties: { description: "main cache" } },
      { ifMatch: "*" }
    );
    expect(result.name).toBe("default");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "main cache" } });
  });

  test("update sends PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(cacheEntity));
    const client = new CacheClient({ fetch });
    await client.update(cacheScope, { properties: { useFromLocation: "eastus" } }, { ifMatch: "\"CCCC\"" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"CCCC\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { useFromLocation: "eastus" } });
  });

  test("remove sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CacheClient({ fetch });
    await expect(client.remove(cacheScope, { ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(cacheEntity)
    );
    const client = new CacheClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(cacheScope)).resolves.toEqual(cacheEntity);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CacheClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(cacheScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new CacheClient({ fetch, maxRetries: 3 });
    await expect(client.listByService(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CacheClient({ fetch, maxRetries: 0 });
    await expect(client.get(cacheScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CacheClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(cacheScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new CacheClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/caches")).toThrow("Unsupported protocol");
    await expect(
      client.get({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc", cacheId: "c" })
    ).rejects.toThrow("Missing path parameter");
  });

  test("supports async token providers", async () => {
    const { fetch, calls } = mockFetch(() => json(cacheEntity));
    const client = new CacheClient({ fetch, accessToken: async () => "dynamic-token" });
    await client.get(cacheScope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${CACHES_PATH}`,
      `HEAD ${CACHE_PATH}`,
      `GET ${CACHE_PATH}`,
      `PUT ${CACHE_PATH}`,
      `PATCH ${CACHE_PATH}`,
      `DELETE ${CACHE_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cache_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(cacheEntity));
    const tools = createMcpTools(new CacheClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cache_get");
    if (!tool) {
      throw new Error("cache_get tool missing");
    }
    const result = await tool.handler(cacheScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(cacheEntity);
  });

  test("cache_delete handler reports success text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new CacheClient({ fetch }));
    const result = await server.callTool("cache_delete", { ...cacheScope, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("validates input and surfaces HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new CacheClient({ fetch }));
    const invalid = await server.callTool("cache_list_by_service", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cache_list_by_service", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CacheClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
