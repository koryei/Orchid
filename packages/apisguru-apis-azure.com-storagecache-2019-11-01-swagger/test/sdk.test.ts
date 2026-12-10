import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cache,
  type CachesListResult,
  type FetchLike,
  type StorageTarget,
  type StorageTargetsResult,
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

const CACHE: Cache = {
  id: "/subscriptions/sub/resourceGroups/scgroup/providers/Microsoft.StorageCache/caches/sc1",
  location: "westus",
  name: "sc1",
  properties: {
    cacheSizeGB: 3072,
    health: { state: "Transitioning", statusDescription: "Cache is being created." },
    mountAddresses: ["192.168.1.1"],
    provisioningState: "Succeeded",
  },
  sku: { name: "Standard_2G" },
  tags: { Dept: "Initech" },
  type: "Microsoft.StorageCache/Cache",
};

const CACHES_LIST: CachesListResult = { value: [CACHE] };

const STORAGE_TARGET: StorageTarget = {
  id: "/subscriptions/sub/resourceGroups/scgroup/providers/Microsoft.StorageCache/caches/sc1/storagetargets/st1",
  name: "st1",
  properties: {
    junctions: [{ namespacePath: "/path/on/cache", nfsExport: "exp1", targetPath: "/path/on/exp1" }],
    nfs3: { target: "10.0.44.44", usageModel: "READ_HEAVY_FREQ" },
    targetType: "nfs3",
  },
  type: "Microsoft.StorageCache/Cache/StorageTarget",
};

const STORAGE_TARGETS: StorageTargetsResult = { value: [STORAGE_TARGET] };

const SUB = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /providers/Microsoft.StorageCache/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.StorageCache/caches/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageCache/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("cachesList and skusList use the subscription scope", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus") ? json({ value: [{ name: "Standard_2G" }] }) : json(CACHES_LIST)
    );
    const client = createClient({ fetch });
    expect(await client.cachesList({ subscriptionId: SUB })).toEqual(CACHES_LIST);
    const skus = await client.skusList({ subscriptionId: SUB });
    expect(skus.value?.[0]?.name).toBe("Standard_2G");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.StorageCache/caches`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.StorageCache/skus`
    );
  });

  test("usageModelsList returns usage models", async () => {
    const payload = { value: [{ modelName: "READ_HEAVY_INFREQ", targetType: "nfs3" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.usageModelsList({ subscriptionId: SUB })).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.StorageCache/usageModels`
    );
  });

  test("cachesListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHES_LIST));
    const client = new OrchidClient({ fetch });
    await client.cachesListByResourceGroup({ subscriptionId: SUB, resourceGroupName: "sc group" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/sc%20group/providers/Microsoft.StorageCache/caches`
    );
  });

  test("cachesGet sends the bearer token and returns a Cache", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.cachesGet({
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
    });
    expect(result).toEqual(CACHE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/scgroup/providers/Microsoft.StorageCache/caches/sc1`
    );
  });

  test("cachesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.cachesCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: "scgroup", cacheName: "sc1" },
      { location: "westus", sku: { name: "Standard_2G" } }
    );
    expect(result.name).toBe("sc1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Standard_2G" } });
  });

  test("cachesUpdate issues PATCH and returns the updated Cache", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch });
    const result = await client.cachesUpdate(
      { subscriptionId: SUB, resourceGroupName: "scgroup", cacheName: "sc1" },
      { tags: { Dept: "Intertrode" } }
    );
    expect(result).toEqual(CACHE);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("cachesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.cachesDelete({
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("cache actions post to flush, start, stop and upgrade", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: "scgroup", cacheName: "sc1" };
    await client.cachesFlush(params);
    await client.cachesStart(params);
    await client.cachesStop(params);
    await client.cachesUpgradeFirmware(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "flush",
      "start",
      "stop",
      "upgrade",
    ]);
  });

  test("storageTargetsListByCache and storageTargetsGet reach the right paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/storageTargets") ? json(STORAGE_TARGETS) : json(STORAGE_TARGET)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: "scgroup", cacheName: "sc1" };
    expect(await client.storageTargetsListByCache(base)).toEqual(STORAGE_TARGETS);
    expect(await client.storageTargetsGet({ ...base, storageTargetName: "st1" })).toEqual(STORAGE_TARGET);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/scgroup/providers/Microsoft.StorageCache/caches/sc1/storageTargets`
    );
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/storageTargets/st1")).toBe(true);
  });

  test("storageTargetsCreateOrUpdate and storageTargetsDelete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(STORAGE_TARGET, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
      storageTargetName: "st1",
    };
    const created = await client.storageTargetsCreateOrUpdate(params, { properties: { targetType: "nfs3" } });
    expect(created.name).toBe("st1");
    expect(await client.storageTargetsDelete(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CACHE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.cachesGet({
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
    });
    expect(result).toEqual(CACHE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const protocolClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => protocolClient.buildUrl("/providers/Microsoft.StorageCache/operations")).toThrow(
      "Unsupported protocol"
    );
    const armClient = new OrchidClient();
    const guarded = armClient.buildUrl("//evil.test/steal");
    expect(guarded.origin).toBe("https://management.azure.com");
    expect(guarded.hostname).toBe("management.azure.com");
    expect(() =>
      armClient.cachesGet({ subscriptionId: SUB, resourceGroupName: "g", cacheName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(
      client.cachesGet({ subscriptionId: SUB, resourceGroupName: "g", cacheName: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(keys).toContain("GET /providers/Microsoft.StorageCache/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.StorageCache/caches/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("caches_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("caches_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("caches_get", {
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("caches_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CACHES_LIST)).fetch }));
    const ok = await server.callTool("caches_list", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CACHES_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });

  test("storage_targets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_targets_delete");
    if (!tool) {
      throw new Error("storage_targets_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
      storageTargetName: "st1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("caches_create_or_update forwards the body through the MCP handler", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "caches_create_or_update");
    if (!tool) {
      throw new Error("caches_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: "scgroup",
      cacheName: "sc1",
      body: { location: "westus", properties: { cacheSizeGB: 3072 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { cacheSizeGB: 3072 },
    });
  });
});
