import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageCacheClient,
  createClient,
  type Cache,
  type CachesListResult,
  type FetchLike,
  type StorageTarget,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "scgroup";
const CACHE_NAME = "sc1";
const TARGET_NAME = "st1";
const CACHE_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}` +
  `/providers/Microsoft.StorageCache/caches/${CACHE_NAME}`;
const TARGET_PATH = `${CACHE_PATH}/storageTargets/${TARGET_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.StorageCache/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/start",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/stop",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/upgrade",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StorageCacheClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.StorageCache/caches/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StorageCacheClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageCache/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listCaches, listSkus and listUsageModels fill the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listCaches(SUBSCRIPTION);
    await client.listSkus(SUBSCRIPTION);
    await client.listUsageModels(SUBSCRIPTION);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorageCache/caches`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorageCache/skus`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorageCache/usageModels`,
    ]);
  });

  test("createCache sends a PUT with a JSON body and getCache reuses the cache path", async () => {
    const cache: Cache = { name: CACHE_NAME, location: "westus", properties: { cacheSizeGB: 3072 } };
    const { fetch, calls } = mockFetch(() => json(cache));
    const client = new StorageCacheClient({ fetch });
    const created = await client.createCache(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, cacheName: CACHE_NAME },
      cache
    );
    expect(created).toEqual(cache);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(cache);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CACHE_PATH);

    await client.getCache({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, cacheName: CACHE_NAME });
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CACHE_PATH);
  });

  test("updateCache uses PATCH and deleteCache returns the accepted status", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: CACHE_NAME }) : new Response("", { status: 202, headers: { "Retry-After": "30" } })
    );
    const client = createClient({ fetch });
    const scope = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, cacheName: CACHE_NAME };
    await client.updateCache(scope, { tags: { Dept: "Initech" } });
    expect(calls[0]?.method).toBe("PATCH");
    const deleted = await client.deleteCache(scope);
    expect(deleted.status).toBe(202);
    expect(deleted.retryAfter).toBe("30");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("flush, start, stop and upgrade post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new StorageCacheClient({ fetch });
    const scope = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, cacheName: CACHE_NAME };
    await client.flushCache(scope);
    await client.startCache(scope);
    await client.stopCache(scope);
    await client.upgradeFirmware(scope);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${CACHE_PATH}/flush`,
      `POST ${CACHE_PATH}/start`,
      `POST ${CACHE_PATH}/stop`,
      `POST ${CACHE_PATH}/upgrade`,
    ]);
  });

  test("storage target CRUD hits the nested storage target path", async () => {
    const target: StorageTarget = {
      name: TARGET_NAME,
      properties: { targetType: "nfs3", nfs3: { target: "10.0.44.44", usageModel: "READ_HEAVY_FREQ" } },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 5 ? new Response(null, { status: 204 }) : json(target)
    );
    const client = createClient({ fetch });
    const scope = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
      storageTargetName: TARGET_NAME,
    };
    await client.listStorageTargets({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
    });
    await client.createStorageTarget(scope, target);
    await client.updateStorageTarget(scope, target);
    await client.getStorageTarget(scope);
    expect(calls.slice(1).map((call) => call.method)).toEqual(["PUT", "PATCH", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(TARGET_PATH);
    const deleted = await client.deleteStorageTarget(scope);
    expect(deleted.status).toBe(204);
    expect(calls[4]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: CachesListResult = { value: [{ name: CACHE_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new StorageCacheClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCaches(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StorageCacheClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listCaches(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new StorageCacheClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getCache({ subscriptionId: SUBSCRIPTION, resourceGroupName: "..", cacheName: CACHE_NAME })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new StorageCacheClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new StorageCacheClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new StorageCacheClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("caches_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new StorageCacheClient({ fetch }));
    const invalid = await server.callTool("caches_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("caches_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("storage_targets_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TARGET_NAME }));
    const server = createMcpServer(new StorageCacheClient({ fetch }));
    const result = await server.callTool("storage_targets_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
      storageTargetName: TARGET_NAME,
      body: { properties: { targetType: "nfs3" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { targetType: "nfs3" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
