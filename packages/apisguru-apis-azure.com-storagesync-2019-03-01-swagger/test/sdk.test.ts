import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityResult,
  type FetchLike,
  type StorageSyncService,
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

const SERVICE: StorageSyncService = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/sss",
  location: "WestUS",
  name: "sss",
  properties: { storageSyncServiceStatus: 0, storageSyncServiceUid: "uid" },
  tags: {},
  type: "Microsoft.StorageSync/storageSyncServices",
};

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(37);
    expect(new Set(keys).size).toBe(37);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/triggerChangeDetection"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSyncServicesGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.storageSyncServicesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      storageSyncServiceName: "sss 1",
    });
    expect(result).toEqual(SERVICE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.StorageSync/storageSyncServices/sss%201"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("storageSyncServicesCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesCreate(SERVICE_PARAMS, {
      location: "WestUS",
      tags: { env: "test" },
    });
    expect(result.name).toBe("sss");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "WestUS", tags: { env: "test" } });
  });

  test("storageSyncServicesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesDelete(SERVICE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkNameAvailability posts the body to the location path", async () => {
    const payload: CheckNameAvailabilityResult = {
      nameAvailable: false,
      reason: "AlreadyExists",
      message: "in use",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesCheckNameAvailability(
      { subscriptionId: "sub", locationName: "westus" },
      { name: "svc", type: "Microsoft.StorageSync/storageSyncServices" }
    );
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.StorageSync/locations/westus/checkNameAvailability"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "svc",
      type: "Microsoft.StorageSync/storageSyncServices",
    });
  });

  test("operationStatusGet targets the location workflow operations path", async () => {
    const payload = { name: "op-1", status: "succeeded" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationStatusGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      locationName: "westus",
      workflowId: "wf-1",
      operationId: "op-1",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/locations/westus/workflows/wf-1/operations/op-1"
    );
  });

  test("cloudEndpointsPostBackup parses the backup metadata response", async () => {
    const payload = { backupMetadata: { cloudEndpointName: "cep" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.cloudEndpointsPostBackup(
      {
        ...SERVICE_PARAMS,
        syncGroupName: "sg",
        cloudEndpointName: "cep",
      },
      { azureFileShare: "share" }
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/sss/syncGroups/sg/cloudEndpoints/cep/postbackup"
    );
  });

  test("workflowsAbort posts to the abort action", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.workflowsAbort({ ...SERVICE_PARAMS, workflowId: "wf-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/sss/workflows/wf-1/abort"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.storageSyncServicesGet(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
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
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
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
    expect(keys).toHaveLength(37);
    expect(new Set(keys).size).toBe(37);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}/triggerRollover"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("storage_sync_services_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_sync_services_get");
    if (!tool) {
      throw new Error("storage_sync_services_get tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sync_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("sync_groups_get", {
      ...SERVICE_PARAMS,
      syncGroupName: "sg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create tool forwards the request body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("storage_sync_services_create", {
      ...SERVICE_PARAMS,
      body: { location: "WestUS", tags: { a: "b" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "WestUS", tags: { a: "b" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(37);
  });

  test("keeps every tool name unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((name) => /^[a-z][a-z0-9_]*$/.test(name))).toBe(true);
  });
});
