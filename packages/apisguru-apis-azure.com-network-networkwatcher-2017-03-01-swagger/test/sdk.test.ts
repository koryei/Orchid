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
  CreatePacketCaptureInput,
  GetTopologyInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const WATCHER = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/watcher-1",
  name: "watcher-1",
  type: "Microsoft.Network/networkWatchers",
  location: "eastus",
  properties: { provisioningState: "Succeeded" },
};

const CAPTURE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/watcher-1/packetCaptures/cap-1",
  name: "cap-1",
  properties: {
    target: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm-1",
    storageLocation: { storageId: "storage-1", storagePath: "https://example.blob.core.windows.net/logs" },
    provisioningState: "Succeeded",
  },
};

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
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg", networkWatcherName: "watcher-1" };
const captureScope = { ...scope, packetCaptureName: "cap-1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 20 Network Watcher operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(20);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(20);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_watchers_get_topology")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
        { subscriptionId: "sub-1", resourceGroupName: "rg" }
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkWatcherClient", () => {
  test("listAll calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [WATCHER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("watcher-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("list targets the resource group collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers"
    );
  });

  test("get returns a watcher resource", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get(scope);

    expect(result?.properties?.provisioningState).toBe("Succeeded");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/watcher-1"
    );
  });

  test("createOrUpdate PUTs the watcher body", async () => {
    const mock = makeFetch([jsonResponse(WATCHER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({ ...scope, body: { location: "eastus" } });

    expect(result?.name).toBe("watcher-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete(scope);

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("setFlowLogConfiguration posts the flow log body", async () => {
    const body = { targetResourceId: "/vm-1", properties: { storageId: "s1", enabled: true } };
    const mock = makeFetch([jsonResponse(body)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.setFlowLogConfiguration({ ...scope, body });

    expect(result?.properties.enabled).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/configureFlowLog");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("checkConnectivity returns connectivity information", async () => {
    const body = { source: { resourceId: "/vm-1" }, destination: { address: "10.0.0.1", port: 443 } };
    const mock = makeFetch([jsonResponse({ connectionStatus: "Connected", probesSent: 4 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkConnectivity({ ...scope, body });

    expect(result?.connectionStatus).toBe("Connected");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/connectivityCheck");
  });

  test("verifyIPFlow posts the verification parameters", async () => {
    const body = {
      targetResourceId: "/vm-1",
      direction: "Inbound" as const,
      protocol: "TCP" as const,
      localPort: "80",
      remotePort: "443",
      localIPAddress: "10.0.0.4",
      remoteIPAddress: "10.0.0.5",
    };
    const mock = makeFetch([jsonResponse({ access: "Allow", ruleName: "rule-1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.verifyIPFlow({ ...scope, body });

    expect(result?.ruleName).toBe("rule-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/ipFlowVerify");
  });

  test("getNextHop returns the next hop result", async () => {
    const body = {
      targetResourceId: "/vm-1",
      sourceIPAddress: "10.0.0.4",
      destinationIPAddress: "10.0.0.5",
    };
    const mock = makeFetch([jsonResponse({ nextHopType: "VnetLocal", nextHopIpAddress: "10.0.0.5" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNextHop({ ...scope, body });

    expect(result?.nextHopType).toBe("VnetLocal");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/nextHop");
  });

  test("listPacketCaptures returns the capture sessions", async () => {
    const mock = makeFetch([jsonResponse({ value: [CAPTURE] })]);
    const client = new NetworkWatcherClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listPacketCaptures(scope);

    expect(result?.value?.[0]?.name).toBe("cap-1");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/resourceGroups/rg/");
  });

  test("getPacketCapture targets the capture resource", async () => {
    const mock = makeFetch([jsonResponse(CAPTURE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPacketCapture(captureScope);

    expect(result?.name).toBe("cap-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/packetCaptures/cap-1");
  });

  test("createPacketCapture PUTs the capture body", async () => {
    const body = {
      properties: { target: "/vm-1", storageLocation: { storageId: "s1" } },
    };
    const mock = makeFetch([jsonResponse(CAPTURE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createPacketCapture({ ...captureScope, body });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("getPacketCaptureStatus reports the session status", async () => {
    const mock = makeFetch([jsonResponse({ packetCaptureStatus: "Running", name: "cap-1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPacketCaptureStatus(captureScope);

    expect(result?.packetCaptureStatus).toBe("Running");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/queryStatus");
  });

  test("stopPacketCapture posts to the stop action", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.stopPacketCapture(captureScope);

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/stop");
  });

  test("deletePacketCapture accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deletePacketCapture(captureScope);

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getFlowLogStatus posts the target resource", async () => {
    const body = { targetResourceId: "/vm-1" };
    const mock = makeFetch([jsonResponse({ targetResourceId: "/vm-1", properties: { storageId: "s1", enabled: false } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getFlowLogStatus({ ...scope, body });

    expect(result?.properties.enabled).toBe(false);
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("getTroubleshootingResult returns the last result", async () => {
    const mock = makeFetch([jsonResponse({ code: "Healthy", results: [{ id: "t-1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTroubleshootingResult({ ...scope, body: { targetResourceId: "/vm-1" } });

    expect(result?.code).toBe("Healthy");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/queryTroubleshootResult");
  });

  test("getVMSecurityRules returns the security group view", async () => {
    const mock = makeFetch([jsonResponse({ networkInterfaces: [{ id: "nic-1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVMSecurityRules({ ...scope, body: { targetResourceId: "/vm-1" } });

    expect(result?.networkInterfaces?.[0]?.id).toBe("nic-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/securityGroupView");
  });

  test("getTopology returns the topology resources", async () => {
    const mock = makeFetch([jsonResponse({ id: "top-1", resources: [{ name: "vm-1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTopology({ ...scope, body: { targetResourceGroupName: "rg" } });

    expect(result?.resources?.[0]?.name).toBe("vm-1");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ targetResourceGroupName: "rg" }));
  });

  test("getTroubleshooting posts the troubleshooting parameters", async () => {
    const body = { targetResourceId: "/vm-1", properties: { storageId: "s1", storagePath: "p1" } };
    const mock = makeFetch([jsonResponse({ code: "Unhealthy" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTroubleshooting({ ...scope, body });

    expect(result?.code).toBe("Unhealthy");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/troubleshoot");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(WATCHER)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get(scope);

    expect(result?.name).toBe("watcher-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.get(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(scope)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.get(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.get(scope)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("network_watchers_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(WATCHER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_watchers_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(scope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(WATCHER);
    expect(mock.calls.length).toBe(1);
  });

  test("packet_captures_create handler sends the capture body", async () => {
    const mock = makeFetch([jsonResponse(CAPTURE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "packet_captures_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...captureScope,
      body: { properties: { target: "/vm-1", storageLocation: { storageId: "s1" } } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("/vm-1");
  });

  test("network_watchers_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_watchers_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("packet_captures_stop handler reports the stop", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "packet_captures_stop");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(captureScope);
    expect(result).toEqual({ stopped: true });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/stop");
  });

  test("network_watchers_get_topology handler returns the topology", async () => {
    const mock = makeFetch([jsonResponse({ id: "top-1" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_watchers_get_topology");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, body: { targetResourceGroupName: "rg" } });
    expect(result).toEqual({ id: "top-1" });
  });
});

describe("Zod schemas", () => {
  test("GetTopologyInput rejects unknown properties", () => {
    expect(
      GetTopologyInput.safeParse({
        ...scope,
        body: { targetResourceGroupName: "rg" },
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("CreatePacketCaptureInput requires the body", () => {
    expect(CreatePacketCaptureInput.safeParse(captureScope).success).toBe(false);
    expect(
      CreatePacketCaptureInput.safeParse({
        ...captureScope,
        body: { properties: { target: "/vm-1", storageLocation: { storageId: "s1" } } },
      }).success
    ).toBe(true);
  });

  test("CreatePacketCaptureInput rejects an empty packet capture name", () => {
    expect(
      CreatePacketCaptureInput.safeParse({
        ...captureScope,
        packetCaptureName: "",
        body: { properties: { target: "/vm-1", storageLocation: { storageId: "s1" } } },
      }).success
    ).toBe(false);
  });
});
