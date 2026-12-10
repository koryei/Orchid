import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageSyncClient,
  createClient,
  type FetchLike,
  type ScopeParams,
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
const SERVICE = "SampleStorageSyncService_1";
const SYNC_GROUP = "SampleSyncGroup_1";
const CLOUD_ENDPOINT = "SampleCloudEndpoint_1";
const SERVER_ENDPOINT = "SampleServerEndpoint_1";
const SERVER_ID = "080d4133-bdb5-40a0-96a0-71a6057bfe9a";
const WORKFLOW_ID = "828219ea-083e-48b5-89ea-8fd9991b2e75";

const scope: ScopeParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  storageSyncServiceName: SERVICE,
};

const SERVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.StorageSync/storageSyncServices/${SERVICE}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(35);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/providers/Microsoft.StorageSync/operations",
      operationId: "Operations_List",
    });
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StorageSyncClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.StorageSync/storageSyncServices/read" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StorageSyncClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkNameAvailability posts the body to the location-scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, "westus", {
      name: "newservice",
      type: "Microsoft.StorageSync/storageSyncServices",
    });
    expect(result).toEqual({ nameAvailable: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorageSync/locations/westus/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "newservice",
      type: "Microsoft.StorageSync/storageSyncServices",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("StorageSyncService CRUD uses the expected verbs and paths", async () => {
    const service = {
      name: SERVICE,
      location: "WestUS",
      type: "Microsoft.StorageSync/storageSyncServices",
    };
    const { fetch, calls } = mockFetch(() => json(service));
    const client = new StorageSyncClient({ fetch });

    await client.listStorageSyncServicesBySubscription(SUBSCRIPTION);
    await client.listStorageSyncServicesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    await client.getStorageSyncService(scope);
    await client.createStorageSyncService(scope, { location: "WestUS", tags: { Dept: "IT" } });
    await client.updateStorageSyncService(scope, { tags: { Environment: "Test" } });

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "PATCH"]);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StorageSync/storageSyncServices`
    );
    expect(paths[1]).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.StorageSync/storageSyncServices`
    );
    expect(paths[2]).toBe(SERVICE_PATH);
    expect(paths[3]).toBe(SERVICE_PATH);
    expect(paths[4]).toBe(SERVICE_PATH);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ location: "WestUS", tags: { Dept: "IT" } });
    expect(JSON.parse(calls[4]?.body ?? "{}")).toEqual({ tags: { Environment: "Test" } });
  });

  test("delete returns status and headers without a body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "x-ms-request-id": "req-1" } })
    );
    const client = new StorageSyncClient({ fetch });
    const result = await client.deleteStorageSyncService(scope);
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("registered server create captures async operation headers", async () => {
    const server = { name: "server", properties: { serverId: SERVER_ID } };
    const { fetch, calls } = mockFetch(() =>
      json(server, 202, {
        "Azure-AsyncOperation": `https://management.azure.com${SERVICE_PATH}/workflows/wf/operations/op`,
        Location: `https://management.azure.com${SERVICE_PATH}/operationresults/op`,
        "Retry-After": "10",
      })
    );
    const client = new StorageSyncClient({ fetch });
    const result = await client.createRegisteredServer(scope, SERVER_ID, {
      properties: { serverCertificate: "cert" },
    });
    expect("status" in result && result.status).toBe(202);
    if ("status" in result) {
      expect(result.retryAfter).toBe("10");
      expect(result.azureAsyncOperation?.includes("/operations/op")).toBe(true);
      expect(result.location?.includes("/operationresults/op")).toBe(true);
    }
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/registeredServers/${SERVER_ID}`
    );
  });

  test("registered server get/list/delete/rollover hit the right endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new StorageSyncClient({ fetch });
    await client.listRegisteredServers(scope);
    await client.getRegisteredServer(scope, SERVER_ID);
    await client.deleteRegisteredServer(scope, SERVER_ID);
    await client.triggerRollover(scope, SERVER_ID, { serverCertificate: "cert" });

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "DELETE", "POST"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/registeredServers/${SERVER_ID}/triggerRollover`
    );
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ serverCertificate: "cert" });
  });

  test("sync group and cloud endpoint operations are routed correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StorageSyncClient({ fetch });
    await client.listSyncGroups(scope);
    await client.getSyncGroup(scope, SYNC_GROUP);
    await client.createSyncGroup(scope, SYNC_GROUP, {});
    await client.deleteSyncGroup(scope, SYNC_GROUP);
    await client.listCloudEndpoints(scope, SYNC_GROUP);
    await client.getCloudEndpoint(scope, SYNC_GROUP, CLOUD_ENDPOINT);
    await client.createCloudEndpoint(scope, SYNC_GROUP, CLOUD_ENDPOINT, {});
    await client.deleteCloudEndpoint(scope, SYNC_GROUP, CLOUD_ENDPOINT);

    const syncGroupBase = `${SERVICE_PATH}/syncGroups/${SYNC_GROUP}`;
    const cloudBase = `${syncGroupBase}/cloudEndpoints/${CLOUD_ENDPOINT}`;
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "GET",
      "PUT",
      "DELETE",
    ]);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${SERVICE_PATH}/syncGroups`);
    expect(paths[1]).toBe(syncGroupBase);
    expect(paths[4]).toBe(`${syncGroupBase}/cloudEndpoints`);
    expect(paths[7]).toBe(cloudBase);
  });

  test("cloud endpoint backup/restore actions forward bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? json({ backupMetadata: { cloudEndpointName: CLOUD_ENDPOINT } }) : json({})
    );
    const client = new StorageSyncClient({ fetch });
    await client.preBackup(scope, SYNC_GROUP, CLOUD_ENDPOINT, { azureFileShare: "share" });
    const postBackup = await client.postBackup(scope, SYNC_GROUP, CLOUD_ENDPOINT, {});
    expect(postBackup.data).toEqual({ backupMetadata: { cloudEndpointName: CLOUD_ENDPOINT } });
    await client.preRestore(scope, SYNC_GROUP, CLOUD_ENDPOINT, { partition: "p1" });
    await client.postRestore(scope, SYNC_GROUP, CLOUD_ENDPOINT, { status: "ok" });
    await client.restoreHeartbeat(scope, SYNC_GROUP, CLOUD_ENDPOINT);

    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "POST"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ azureFileShare: "share" });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ partition: "p1" });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ status: "ok" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toEndWith("/prebackup");
    expect(paths[1]).toEndWith("/postbackup");
    expect(paths[2]).toEndWith("/prerestore");
    expect(paths[3]).toEndWith("/postrestore");
    expect(paths[4]).toEndWith("/restoreheartbeat");
  });

  test("server endpoint operations include update, create, get, list, delete and recall", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StorageSyncClient({ fetch });
    await client.listServerEndpoints(scope, SYNC_GROUP);
    await client.getServerEndpoint(scope, SYNC_GROUP, SERVER_ENDPOINT);
    await client.createServerEndpoint(scope, SYNC_GROUP, SERVER_ENDPOINT, {
      properties: { volumeFreeSpacePercent: 20 },
    });
    await client.updateServerEndpoint(scope, SYNC_GROUP, SERVER_ENDPOINT, {
      properties: { cloudTiering: "off" },
    });
    await client.deleteServerEndpoint(scope, SYNC_GROUP, SERVER_ENDPOINT);
    await client.recallAction(scope, SYNC_GROUP, SERVER_ENDPOINT, { pattern: "*.txt" });

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE", "POST"]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      properties: { volumeFreeSpacePercent: 20 },
    });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { cloudTiering: "off" } });
    expect(JSON.parse(calls[5]?.body ?? "{}")).toEqual({ pattern: "*.txt" });
    expect(new URL(calls[5]?.url ?? "").pathname).toEndWith("/recallAction");
  });

  test("workflow list, get and abort are routed correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StorageSyncClient({ fetch });
    await client.listWorkflows(scope);
    await client.getWorkflow(scope, WORKFLOW_ID);
    await client.abortWorkflow(scope, WORKFLOW_ID);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${SERVICE_PATH}/workflows`);
    expect(paths[1]).toBe(`${SERVICE_PATH}/workflows/${WORKFLOW_ID}`);
    expect(paths[2]).toBe(`${SERVICE_PATH}/workflows/${WORKFLOW_ID}/abort`);
    expect(calls[2]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: "sync" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new StorageSyncClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSyncGroups(scope)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StorageSyncClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new StorageSyncClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSyncGroup(scope, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new StorageSyncClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const crlf = new StorageSyncClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });
    await expect(crlf.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() =>
      new StorageSyncClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(35);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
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
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("storage_sync_services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new StorageSyncClient({ fetch }));
    const invalid = await server.callTool("storage_sync_services_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_sync_services_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("server_endpoints_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVER_ENDPOINT }));
    const server = createMcpServer(new StorageSyncClient({ fetch }));
    const result = await server.callTool("server_endpoints_create", {
      ...scope,
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      properties: { volumeFreeSpacePercent: 20, cloudTiering: "off" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { volumeFreeSpacePercent: 20, cloudTiering: "off" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });

  test("cloud_endpoints_pre_restore tool forwards restore options", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new StorageSyncClient({ fetch }));
    const result = await server.callTool("cloud_endpoints_pre_restore", {
      ...scope,
      syncGroupName: SYNC_GROUP,
      cloudEndpointName: CLOUD_ENDPOINT,
      partition: "p1",
      pauseWaitForSyncDrainTimePeriodInSeconds: 30,
      restoreFileSpec: [{ path: "/a.txt", isdir: false }],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      partition: "p1",
      pauseWaitForSyncDrainTimePeriodInSeconds: 30,
      restoreFileSpec: [{ path: "/a.txt", isdir: false }],
    });
  });
});
