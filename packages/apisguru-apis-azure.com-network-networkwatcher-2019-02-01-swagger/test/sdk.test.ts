import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ConnectionMonitorsCreateOrUpdateInput,
  MCP_TOOLS,
  NetworkWatchersGetInput,
  NetworkWatchersUpdateTagsInput,
  PacketCapturesCreateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const WATCHER = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/nw1",
  name: "nw1",
  type: "Microsoft.Network/networkWatchers",
  location: "eastus",
  tags: {},
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  properties: { provisioningState: "Succeeded" },
};

const CONNECTION_MONITOR = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors/cm1",
  name: "cm1",
  location: "centraluseuap",
  properties: {
    autoStart: true,
    destination: { address: "bing.com", port: 80 },
    monitoringIntervalInSeconds: 60,
    monitoringStatus: "Running",
    provisioningState: "Succeeded",
    source: {
      port: 0,
      resourceId: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1",
    },
    startTime: "2018-01-08T03:42:33.3387305Z",
  },
};

const PACKET_CAPTURE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1",
  name: "pc1",
  properties: {
    bytesToCapturePerPacket: 10000,
    filters: [{ localIPAddress: "10.0.0.4", localPort: "80", protocol: "TCP" }],
    provisioningState: "Updating",
    storageLocation: {
      filePath: "D:\\capture\\pc1.cap",
      storageId: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/pcstore",
    },
    target: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1",
    timeLimitInSeconds: 100,
    totalBytesPerSession: 100000,
  },
};

const NSG_ID = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkSecurityGroups/nsg1";
const VM_ID = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1";
const WATCHER_BASE = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/nw1";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const watcherScope = { subscriptionId: "sub-1", resourceGroupName: "rg", networkWatcherName: "nw1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 31 Network Watcher operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(31);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}"
      )
    ).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.size).toBe(31);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_watchers_get")?.operationId).toBe("NetworkWatchers_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkWatchers");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots and CRLF", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkWatcherClient", () => {
  test("listAllNetworkWatchers targets the subscription scope with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [WATCHER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllNetworkWatchers({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("nw1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
  });

  test("listNetworkWatchers scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [WATCHER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listNetworkWatchers({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers"
    );
  });

  test("getNetworkWatcher returns the resource", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNetworkWatcher(watcherScope);

    expect(result?.properties?.provisioningState).toBe("Succeeded");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(WATCHER_BASE);
  });

  test("updateNetworkWatcherTags PATCHes the tags body", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateNetworkWatcherTags({ ...watcherScope, body: { tags: { tag1: "value1" } } });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("createOrUpdateNetworkWatcher PUTs the resource", async () => {
    const mock = makeFetch([jsonResponse(WATCHER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateNetworkWatcher({ ...watcherScope, body: { location: "eastus" } });

    expect(result?.name).toBe("nw1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("deleteNetworkWatcher accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteNetworkWatcher(watcherScope);

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listAvailableProviders posts the scope body", async () => {
    const mock = makeFetch([jsonResponse({ countries: [{ countryName: "United States", states: [] }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAvailableProviders({
      ...watcherScope,
      body: { azureLocations: ["westus"], country: "United States" },
    });

    expect(result?.countries).toBeDefined();
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${WATCHER_BASE}/availableProvidersList`);
  });

  test("getAzureReachabilityReport returns the report payload", async () => {
    const mock = makeFetch([
      jsonResponse({
        aggregationLevel: "State",
        providerLocation: { country: "United States" },
        reachabilityReport: [],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAzureReachabilityReport({
      ...watcherScope,
      body: { providerLocation: { country: "United States" }, startTime: "2017-09-07", endTime: "2017-09-10" },
    });

    expect(result?.aggregationLevel).toBe("State");
  });

  test("setFlowLogConfiguration returns flow log information", async () => {
    const mock = makeFetch([jsonResponse({ targetResourceId: NSG_ID, properties: { enabled: true, storageId: "st1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.setFlowLogConfiguration({
      ...watcherScope,
      body: { targetResourceId: NSG_ID, properties: { enabled: true, storageId: "st1" } },
    });

    expect(result?.properties?.enabled).toBe(true);
  });

  test("connection monitor lifecycle (list, get, create, query, start, stop, delete)", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [CONNECTION_MONITOR] }),
      jsonResponse(CONNECTION_MONITOR),
      jsonResponse(CONNECTION_MONITOR, 201),
      jsonResponse({ sourceStatus: "Active", states: [] }, 202),
      emptyResponse(202),
      emptyResponse(202),
      emptyResponse(204),
    ]);
    const client = new NetworkWatcherClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const scope = { ...watcherScope, connectionMonitorName: "cm1" };

    expect((await client.listConnectionMonitors(watcherScope))?.value?.length).toBe(1);
    expect((await client.getConnectionMonitor(scope))?.name).toBe("cm1");
    await client.createOrUpdateConnectionMonitor({
      ...scope,
      body: { properties: { source: { resourceId: "vm1" }, destination: { address: "bing.com", port: 80 } } },
    });
    expect((await client.queryConnectionMonitor(scope))?.sourceStatus).toBe("Active");
    await client.startConnectionMonitor(scope);
    await client.stopConnectionMonitor(scope);
    await client.deleteConnectionMonitor(scope);

    expect(mock.calls.length).toBe(7);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
    expect(mock.calls[3]?.url).toEndWith("/connectionMonitors/cm1/query?api-version=2019-02-01");
    expect(mock.calls[6]?.method).toBe("DELETE");
  });

  test("checkConnectivity returns connectivity information", async () => {
    const mock = makeFetch([jsonResponse({ connectionStatus: "Connected", probesSent: 100 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkConnectivity({
      ...watcherScope,
      body: { source: { resourceId: "vm1" }, destination: { address: "10.0.0.4", port: 80 } },
    });

    expect(result?.connectionStatus).toBe("Connected");
  });

  test("verifyIpFlow returns the matched rule", async () => {
    const mock = makeFetch([jsonResponse({ access: "Allow", ruleName: "Rule1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.verifyIpFlow({
      ...watcherScope,
      body: { targetResourceId: VM_ID, direction: "Inbound", protocol: "TCP" },
    });

    expect(result?.ruleName).toBe("Rule1");
  });

  test("getNetworkConfigurationDiagnostic posts the profiles payload", async () => {
    const mock = makeFetch([jsonResponse({ results: [] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNetworkConfigurationDiagnostic({
      ...watcherScope,
      body: { targetResourceId: VM_ID, profiles: [] },
    });

    expect(result).toEqual({ results: [] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${WATCHER_BASE}/networkConfigurationDiagnostic`);
  });

  test("getNextHop returns the next hop result", async () => {
    const mock = makeFetch([jsonResponse({ nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNextHop({
      ...watcherScope,
      body: { targetResourceId: VM_ID, sourceIPAddress: "10.0.0.4", destinationIPAddress: "10.0.0.5" },
    });

    expect(result?.nextHopType).toBe("VnetLocal");
  });

  test("packet capture lifecycle (list, get, create, status, stop, delete)", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [PACKET_CAPTURE] }),
      jsonResponse(PACKET_CAPTURE),
      jsonResponse(PACKET_CAPTURE, 201),
      jsonResponse({ packetCaptureStatus: "Stopped", stopReason: "TimeExceeded" }, 202),
      emptyResponse(202),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { ...watcherScope, packetCaptureName: "pc1" };

    expect((await client.listPacketCaptures(watcherScope))?.value?.length).toBe(1);
    expect((await client.getPacketCapture(scope))?.name).toBe("pc1");
    await client.createPacketCapture({
      ...scope,
      body: { properties: { target: VM_ID, storageLocation: { storageId: "st1" } } },
    });
    expect((await client.getPacketCaptureStatus(scope))?.stopReason).toBe("TimeExceeded");
    await client.stopPacketCapture(scope);
    await client.deletePacketCapture(scope);

    expect(mock.calls.length).toBe(6);
    expect(mock.calls[2]?.body).toBe(
      JSON.stringify({ properties: { target: VM_ID, storageLocation: { storageId: "st1" } } })
    );
  });

  test("flow log, troubleshooting, security rules and topology helpers", async () => {
    const mock = makeFetch([
      jsonResponse({ targetResourceId: NSG_ID, properties: { enabled: true, storageId: "st1" } }),
      jsonResponse({ code: "UnHealthy", results: [] }),
      jsonResponse({ networkInterfaces: [] }),
      jsonResponse({ resources: [] }),
      jsonResponse({ code: "UnHealthy", results: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const flowLog = await client.getFlowLogStatus({ ...watcherScope, body: { targetResourceId: NSG_ID } });
    expect(flowLog?.properties?.enabled).toBe(true);
    const troubleshootResult = await client.getTroubleshootingResult({
      ...watcherScope,
      body: { targetResourceId: VM_ID },
    });
    expect(troubleshootResult?.code).toBe("UnHealthy");
    expect(await client.getVmSecurityRules({ ...watcherScope, body: { targetResourceId: VM_ID } })).toEqual({
      networkInterfaces: [],
    });
    expect(await client.getTopology({ ...watcherScope, body: { targetResourceGroupName: "rg" } })).toEqual({
      resources: [],
    });
    const troubleshooting = await client.getTroubleshooting({
      ...watcherScope,
      body: { targetResourceId: VM_ID },
    });
    expect(troubleshooting?.code).toBe("UnHealthy");
    expect(mock.calls.length).toBe(5);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [WATCHER] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAllNetworkWatchers({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 then raises ApiError once retries are exhausted", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 404", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getNetworkWatcher(watcherScope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("raises ApiError on malformed JSON with a 200 status", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("network_watchers_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "network_watchers_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(watcherScope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(WATCHER);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("network_watchers_update_tags handler PATCHes the tags", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "network_watchers_update_tags");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...watcherScope, body: { tags: { env: "prod" } } });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
  });

  test("connection_monitors_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION_MONITOR, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "connection_monitors_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...watcherScope,
      connectionMonitorName: "cm1",
      body: { properties: { source: { resourceId: "vm1" }, destination: { address: "bing.com", port: 80 } } },
    });
    expect(result).toEqual(CONNECTION_MONITOR);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("packet_captures_create handler PUTs the capture definition", async () => {
    const mock = makeFetch([jsonResponse(PACKET_CAPTURE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "packet_captures_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      ...watcherScope,
      packetCaptureName: "pc1",
      body: { properties: { target: VM_ID, storageLocation: { storageId: "st1" } } },
    });
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.url).toContain("/packetCaptures/pc1");
  });

  test("network_watchers_delete handler reports acceptance on 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "network_watchers_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler(watcherScope)).toEqual({ accepted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("connection_monitors_query handler returns the snapshot", async () => {
    const mock = makeFetch([jsonResponse({ sourceStatus: "Active", states: [{ connectionState: "Reachable" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "connection_monitors_query");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...watcherScope, connectionMonitorName: "cm1" });
    expect(result).toEqual({ sourceStatus: "Active", states: [{ connectionState: "Reachable" }] });
  });
});

describe("Zod schemas", () => {
  test("NetworkWatchersGetInput rejects unknown properties", () => {
    expect(NetworkWatchersGetInput.safeParse({ ...watcherScope, unexpected: true }).success).toBe(false);
    expect(NetworkWatchersGetInput.safeParse({ ...watcherScope, networkWatcherName: "" }).success).toBe(false);
  });

  test("NetworkWatchersUpdateTagsInput requires a tags body", () => {
    expect(NetworkWatchersUpdateTagsInput.safeParse(watcherScope).success).toBe(false);
    expect(NetworkWatchersUpdateTagsInput.safeParse({ ...watcherScope, body: { tags: { a: "b" } } }).success).toBe(
      true
    );
  });

  test("ConnectionMonitorsCreateOrUpdateInput requires properties", () => {
    expect(
      ConnectionMonitorsCreateOrUpdateInput.safeParse({ ...watcherScope, connectionMonitorName: "cm1", body: {} })
        .success
    ).toBe(false);
    expect(
      ConnectionMonitorsCreateOrUpdateInput.safeParse({
        ...watcherScope,
        connectionMonitorName: "cm1",
        body: { properties: { source: { resourceId: "vm1" } } },
      }).success
    ).toBe(true);
  });

  test("PacketCapturesCreateInput requires the capture properties", () => {
    expect(PacketCapturesCreateInput.safeParse({ ...watcherScope, packetCaptureName: "pc1", body: {} }).success).toBe(
      false
    );
    expect(
      PacketCapturesCreateInput.safeParse({
        ...watcherScope,
        packetCaptureName: "pc1",
        body: { properties: { target: "vm1" } },
      }).success
    ).toBe(true);
  });
});
