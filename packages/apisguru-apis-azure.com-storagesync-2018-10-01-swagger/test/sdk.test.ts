import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CloudEndpointArray,
  type FetchLike,
  type StorageSyncServiceArray,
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
    calls.push({
      url: url.toString(),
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

const SERVICES: StorageServiceFixture = {
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/svc",
      location: "westus",
      name: "svc",
      properties: { storageSyncServiceStatus: 0, storageSyncServiceUid: "uid-1" },
      tags: {},
      type: "Microsoft.StorageSync/storageSyncServices",
    },
  ],
};

const CLOUD_ENDPOINTS: CloudEndpointArray = {
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/svc/syncGroups/sg/cloudEndpoints/cep",
      name: "cep",
      properties: { friendlyName: "share", provisioningState: "Succeeded" },
      type: "Microsoft.StorageSync/storageSyncServices/syncGroups/cloudEndpoints",
    },
  ],
};

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "svc",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}/abort"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the default api-version", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/storageSyncServices/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSyncServicesGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICES.value?.[0]));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "sub id" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/svc"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("storageSyncServicesListByResourceGroup performs GET on the collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICES));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices"
    );
  });

  test("storageSyncServicesCreate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICES.value?.[0]));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServicesCreate(SERVICE_PARAMS, {
      location: "westus",
      tags: { Dept: "IT" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { Dept: "IT" } });
  });

  test("storageSyncServicesDelete tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesDelete(SERVICE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("cloudEndpointsListBySyncGroup returns the typed array", async () => {
    const { fetch, calls } = mockFetch(() => json(CLOUD_ENDPOINTS));
    const client = new OrchidClient({ fetch });
    const result = await client.cloudEndpointsListBySyncGroup({
      ...SERVICE_PARAMS,
      syncGroupName: "sg",
    });
    expect(result.value?.[0]?.name).toBe("cep");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/svc/syncGroups/sg/cloudEndpoints"
    );
  });

  test("cloudEndpointsPostBackup posts the backup body", async () => {
    const { fetch, calls } = mockFetch(() => json({ backupMetadata: { cloudEndpointName: "cep" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.cloudEndpointsPostBackup(
      { ...SERVICE_PARAMS, syncGroupName: "sg", cloudEndpointName: "cep" },
      { azureFileShare: "\\\\share" }
    );
    expect(result.backupMetadata?.cloudEndpointName).toBe("cep");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/postbackup")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ azureFileShare: "\\\\share" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.storageSyncServicesListBySubscription({ subscriptionId: "sub" })
    ).resolves.toEqual(SERVICES);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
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
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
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
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/operations/read" }] };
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

  test("storage_sync_services_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("storage_sync_services_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("storage_sync_services_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("cloud_endpoints_list_by_sync_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CLOUD_ENDPOINTS)).fetch }));
    const ok = await server.callTool("cloud_endpoints_list_by_sync_group", {
      ...SERVICE_PARAMS,
      syncGroupName: "sg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLOUD_ENDPOINTS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });

  describe("tool handlers", () => {
    test("storage_sync_services_delete serializes the empty result", async () => {
      const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
      const tools = createMcpTools(new OrchidClient({ fetch }));
      const tool = tools.find((entry) => entry.name === "storage_sync_services_delete");
      if (!tool) {
        throw new Error("storage_sync_services_delete tool missing");
      }
      const result = await tool.handler(SERVICE_PARAMS);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
      expect(calls[0]?.method).toBe("DELETE");
    });

    test("storage_sync_services_check_name_availability posts the body", async () => {
      const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
      const tools = createMcpTools(new OrchidClient({ fetch }));
      const tool = tools.find((entry) => entry.name === "storage_sync_services_check_name_availability");
      if (!tool) {
        throw new Error("check name availability tool missing");
      }
      const result = await tool.handler({
        subscriptionId: "sub",
        locationName: "westus",
        body: { name: "newname", type: "Microsoft.StorageSync/storageSyncServices" },
      });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify({ nameAvailable: true }));
      expect(calls[0]?.method).toBe("POST");
      expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
        name: "newname",
        type: "Microsoft.StorageSync/storageSyncServices",
      });
    });

    test("workflows_abort posts to the abort action path", async () => {
      const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
      const tools = createMcpTools(new OrchidClient({ fetch }));
      const tool = tools.find((entry) => entry.name === "workflows_abort");
      if (!tool) {
        throw new Error("workflows_abort tool missing");
      }
      const result = await tool.handler({ ...SERVICE_PARAMS, workflowId: "wf-1" });
      expect(result.isError).toBeUndefined();
      expect(calls[0]?.method).toBe("POST");
      expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/workflows/wf-1/abort")).toBe(true);
    });
  });
});

type StorageServiceFixture = StorageSyncServiceArray;
