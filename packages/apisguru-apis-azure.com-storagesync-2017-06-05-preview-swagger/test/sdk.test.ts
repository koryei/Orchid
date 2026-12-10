import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageSyncClient,
  createClient,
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
const RESOURCE_GROUP = "SampleResourceGroup_1";
const SERVICE_NAME = "SampleStorageSyncService_1";
const SYNC_GROUP = "SampleSyncGroup_1";
const CLOUD_ENDPOINT = "SampleCloudEndpoint_1";
const SERVER_ENDPOINT = "SampleServerEndpoint_1";
const SERVER_ID = "080d4133-bdb5-40a0-96a0-71a6057bfe9a";
const WORKFLOW_ID = "828219ea-083e-48b5-89ea-8fd9991b2e75";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.StorageSync/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postrestore",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prebackup",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prerestore",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/restoreheartbeat",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}/recallAction",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}/abort",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StorageSyncClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/storageSyncServices/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StorageSyncClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-06-05-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("service CRUD methods hit the ARM resource paths and forward JSON bodies", async () => {
    const service: StorageSyncService = { location: "WestUS", name: SERVICE_NAME };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(service)
    );
    const client = createClient({ fetch });
    await expect(
      client.deleteStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)
    ).resolves.toBeUndefined();
    const created = await client.createStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, service);
    expect(created).toEqual(service);
    await client.updateStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, service);
    await client.getStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);

    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PUT", "PATCH", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.StorageSync/storageSyncServices/${SERVICE_NAME}`
    );
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(service);
  });

  test("registered server create reports the 202 long-running operation headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("", {
          status: 202,
          headers: {
            Location: `https://management.azure.com/workflows/${WORKFLOW_ID}/operationresults/op-1`,
            "Azure-AsyncOperation": `https://management.azure.com/workflows/${WORKFLOW_ID}/operations/op-1`,
            "Retry-After": "10",
          },
        })
    );
    const client = new StorageSyncClient({ fetch });
    const result = await client.createRegisteredServer(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVICE_NAME,
      SERVER_ID,
      { properties: { clusterName: "cluster" } }
    );
    expect(result.kind).toBe("accepted");
    if (result.kind === "accepted") {
      expect(result.status).toBe(202);
      expect(result.retryAfter).toBe("10");
      expect(result.location?.includes("operationresults")).toBe(true);
      expect(result.azureAsyncOperation?.includes("/operations/")).toBe(true);
    }
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.StorageSync/storageSyncServices/${SERVICE_NAME}/registeredServers/${SERVER_ID}`
    );
  });

  test("cloud endpoint backup actions post to the action sub-paths", async () => {
    const backup = { backupMetadata: { cloudEndpointName: "cep" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(backup) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    const postBackup = await client.postBackup(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVICE_NAME,
      SYNC_GROUP,
      CLOUD_ENDPOINT,
      { azureFileShare: "share" }
    );
    expect(postBackup.kind).toBe("completed");
    if (postBackup.kind === "completed") {
      expect(postBackup.value).toEqual(backup);
    }
    const preRestore = await client.preRestore(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVICE_NAME,
      SYNC_GROUP,
      CLOUD_ENDPOINT,
      { partition: "p1", restoreFileSpec: [{ path: "a/b", isdir: false }] }
    );
    expect(preRestore.kind).toBe("accepted");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/cloudEndpoints/${CLOUD_ENDPOINT}/postbackup`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/cloudEndpoints/${CLOUD_ENDPOINT}/prerestore`)).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      partition: "p1",
      restoreFileSpec: [{ path: "a/b", isdir: false }],
    });
  });

  test("server endpoint recall and workflow abort resolve without a payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new StorageSyncClient({ fetch });
    await client.recallServerEndpoint(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVICE_NAME,
      SYNC_GROUP,
      SERVER_ENDPOINT
    );
    await client.abortWorkflow(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, WORKFLOW_ID);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(
      new URL(calls[0]?.url ?? "").pathname.endsWith(`/serverEndpoints/${SERVER_ENDPOINT}/recallAction`)
    ).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/workflows/${WORKFLOW_ID}/abort`)).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const groups = { value: [{ name: SYNC_GROUP }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(groups)
    );
    const client = new StorageSyncClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSyncGroups(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).resolves.toEqual(groups);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StorageSyncClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSyncGroups(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new StorageSyncClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSyncGroup(SUBSCRIPTION, "../secrets", SERVICE_NAME, SYNC_GROUP)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new StorageSyncClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new StorageSyncClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    const tools = createMcpTools(new StorageSyncClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("sync_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new StorageSyncClient({ fetch }));
    const invalid = await server.callTool("sync_groups_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sync_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

    test("server_endpoints_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVER_ENDPOINT }));
    const server = createMcpServer(new StorageSyncClient({ fetch }));
    const result = await server.callTool("server_endpoints_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      body: { properties: { serverLocalPath: "D:\\data", cloudTiering: "on", volumeFreeSpacePercent: 20 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { serverLocalPath: "D:\\data", cloudTiering: "on", volumeFreeSpacePercent: 20 },
    });

    const invalidTiering = await server.callTool("server_endpoints_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      body: { properties: { cloudTiering: "maybe" } },
    });
    expect(invalidTiering.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
