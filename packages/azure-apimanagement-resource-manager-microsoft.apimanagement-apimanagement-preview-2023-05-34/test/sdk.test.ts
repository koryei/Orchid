import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type CacheContract } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
}

const received: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const CACHE_ID = "westindia";
const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const CACHES_PATH = `${SERVICE_ROOT}/caches`;
const CACHE_PATH = `${CACHES_PATH}/${CACHE_ID}`;
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const TEMPLATE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATE_CACHES = `${TEMPLATE_ROOT}/caches`;
const TEMPLATE_CACHE = `${TEMPLATE_CACHES}/{cacheId}`;

const CACHE: CacheContract = {
  id: CACHE_PATH,
  name: CACHE_ID,
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "redis-connection-string",
    description: "Redis cache in West India",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cache/Redis/contoso5",
  },
};

const JSON_HEADERS = { "Content-Type": "application/json" };

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      received.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
      });
      const isCollection = url.pathname === CACHES_PATH;

      if (url.pathname !== CACHES_PATH && url.pathname !== CACHE_PATH) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: JSON_HEADERS,
        });
      }
      if (request.method === "GET" && isCollection) {
        return new Response(JSON.stringify({ value: [CACHE], nextLink: "https://next" }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      }
      if (request.method === "GET") {
        return new Response(JSON.stringify(CACHE), {
          status: 200,
          headers: { ...JSON_HEADERS, ETag: "AAAA" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: 'W/"etag-1"' } });
      }
      if (request.method === "PUT") {
        return new Response(JSON.stringify(CACHE), {
          status: 201,
          headers: { ...JSON_HEADERS, ETag: "BBBB" },
        });
      }
      if (request.method === "PATCH") {
        return new Response(null, { status: 200, headers: { ETag: "CCCC" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return new Response(JSON.stringify({ error: { code: "BadRequest" } }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_CACHES}`,
      `HEAD ${TEMPLATE_CACHE}`,
      `GET ${TEMPLATE_CACHE}`,
      `PUT ${TEMPLATE_CACHE}`,
      `PATCH ${TEMPLATE_CACHE}`,
      `DELETE ${TEMPLATE_CACHE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Cache_ListByService",
      "Cache_GetEntityTag",
      "Cache_Get",
      "Cache_CreateOrUpdate",
      "Cache_Update",
      "Cache_Delete",
    ]);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("listCaches sends api-version, paging and auth headers", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl, accessToken: "token-1" });
    const result = await client.listCaches({ ...PARAMS, top: 10, skip: 5 });
    expect(result.value?.[0]?.name).toBe(CACHE_ID);
    expect(result.nextLink).toBe("https://next");
    expect(received).toHaveLength(1);
    expect(received[0]?.method).toBe("GET");
    expect(received[0]?.pathname).toBe(CACHES_PATH);
    expect(received[0]?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(received[0]?.search.get("$top")).toBe("10");
    expect(received[0]?.search.get("$skip")).toBe("5");
    expect(received[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(received[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCache honours an api-version override", async () => {
    received.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.getCache({ ...PARAMS, cacheId: CACHE_ID }, { apiVersion: "2024-01-01" });
    expect(result.properties?.connectionString).toBe("redis-connection-string");
    expect(received[0]?.pathname).toBe(CACHE_PATH);
    expect(received[0]?.search.get("api-version")).toBe("2024-01-01");
  });

  test("getCacheEntityTag issues HEAD and returns the ETag", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.getCacheEntityTag({ ...PARAMS, cacheId: CACHE_ID });
    expect(result.etag).toBe('W/"etag-1"');
    expect(received[0]?.method).toBe("HEAD");
    expect(received[0]?.pathname).toBe(CACHE_PATH);
  });

  test("createOrUpdateCache PUTs the JSON body", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.createOrUpdateCache({ ...PARAMS, cacheId: CACHE_ID, body: CACHE });
    expect(result.id).toBe(CACHE_PATH);
    expect(received[0]?.method).toBe("PUT");
    expect(received[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(received[0]?.headers.get("If-Match")).toBeNull();
  });

  test("updateCache PATCHes with If-Match", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.updateCache({
      ...PARAMS,
      cacheId: CACHE_ID,
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(result.status).toBe(200);
    expect(result.etag).toBe("CCCC");
    expect(received[0]?.method).toBe("PATCH");
    expect(received[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteCache sends If-Match and returns the status", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.deleteCache({ ...PARAMS, cacheId: CACHE_ID, ifMatch: "*" });
    expect(result.status).toBe(200);
    expect(received[0]?.method).toBe("DELETE");
    expect(received[0]?.headers.get("If-Match")).toBe("*");
  });

  test("surfaces ApiError for a 404 response without retrying", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client
      .getCache({ ...PARAMS, cacheId: "missing-cache-id" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });
});

describe("Input hardening", () => {
  test("rejects path traversal and malformed identifiers", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(
      client.getCache({ ...PARAMS, resourceGroupName: "../other", cacheId: CACHE_ID })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(client.getCache({ ...PARAMS, cacheId: "bad#id" })).rejects.toThrow("Invalid cacheId");
    await expect(client.getCache({ ...PARAMS, serviceName: "-bad-", cacheId: CACHE_ID })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listCaches(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call against the mock server", async () => {
    received.length = 0;
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, cacheId: CACHE_ID };
    const inputs: Record<string, unknown> = {
      api_management_list_caches: { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      api_management_get_cache: base,
      api_management_get_cache_entity_tag: base,
      api_management_create_or_update_cache: { ...base, body: CACHE },
      api_management_update_cache: { ...base, ifMatch: "*", body: { properties: { description: "d" } } },
      api_management_delete_cache: { ...base, ifMatch: "*" },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(received.map((call) => call.method).sort()).toEqual([
      "DELETE",
      "GET",
      "GET",
      "HEAD",
      "PATCH",
      "PUT",
    ]);
  });

  test("handler validates input against the strict schema", async () => {
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await mcpServer.callTool("api_management_get_cache", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const failure = await mcpServer.callTool("api_management_get_cache", {
      ...PARAMS,
      cacheId: "missing-cache-id",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcpServer.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcpServer.listTools()).toHaveLength(6);
    expect(mcpServer.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-34"
    );
  });
});
