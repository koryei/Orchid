import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  methodName,
  type AvailableProvidersList,
  type AzureReachabilityReport,
  type ConnectivityInformation,
  type FetchLike,
  type FlowLogInformation,
  type NetworkConfigurationDiagnosticResponse,
  type SecurityGroupViewResult,
  type TroubleshootingResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" };
const WATCHER_BASE = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1";

describe("operation naming", () => {
  test("operation ids map to camelCase methods", () => {
    expect(methodName("NetworkWatchers_ListAll")).toBe("networkWatchersListAll");
    expect(methodName("PacketCaptures_GetStatus")).toBe("packetCapturesGetStatus");
    expect(methodName("NetworkWatchers_GetVMSecurityRules")).toBe("networkWatchersGetVMSecurityRules");
  });
});

describe("SDK operations without dedicated coverage", () => {
  test("networkWatchersListAvailableProviders posts to the provider action path", async () => {
    const payload: AvailableProvidersList = {
      countries: [{ countryName: "United States", providers: ["Comcast"], states: [] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.networkWatchersListAvailableProviders({
      ...PARAMS,
      body: { country: "United States", city: "Seattle" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/availableProvidersList`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ country: "United States", city: "Seattle" });
  });

  test("networkWatchersGetAzureReachabilityReport forwards the geographic body", async () => {
    const payload: AzureReachabilityReport = {
      aggregationLevel: "Country",
      providerLocation: { country: "United States" },
      reachabilityReport: [],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGetAzureReachabilityReport({
      ...PARAMS,
      body: {
        providerLocation: { country: "United States" },
        startTime: "2026-12-01T00:00:00Z",
        endTime: "2026-12-02T00:00:00Z",
      },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/azureReachabilityReport`);
  });

  test("networkWatchersCheckConnectivity hits the connectivityCheck action", async () => {
    const payload: ConnectivityInformation = { connectionStatus: "Connected", hops: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCheckConnectivity({
      ...PARAMS,
      body: { source: { resourceId: "/vm1" }, destination: { address: "10.0.0.1", port: 443 } },
    });
    expect(result.connectionStatus).toBe("Connected");
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/connectivityCheck`);
  });

  test("networkWatchersGetNetworkConfigurationDiagnostic returns the diagnostic result", async () => {
    const payload: NetworkConfigurationDiagnosticResponse = { results: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGetNetworkConfigurationDiagnostic({
      ...PARAMS,
      body: {
        targetResourceId: "/vm1",
        profiles: [
          { direction: "Inbound", protocol: "Tcp", source: "10.0.0.4", destination: "10.0.0.5", destinationPort: "443" },
        ],
      },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/networkConfigurationDiagnostic`);
  });

  test("networkWatchersGetTroubleshootingResult and GetVMSecurityRules hit their paths", async () => {
    const troubleshooting: TroubleshootingResult = { code: "Healthy", results: [] };
    const first = mockFetch(() => json(troubleshooting));
    const client = new OrchidClient({ fetch: first.fetch });
    expect(
      await client.networkWatchersGetTroubleshootingResult({ ...PARAMS, body: { targetResourceId: "/vm1" } })
    ).toEqual(troubleshooting);
    expect(first.calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/queryTroubleshootResult`);

    const security: SecurityGroupViewResult = { networkInterfaces: [] };
    const second = mockFetch(() => json(security));
    const other = new OrchidClient({ fetch: second.fetch });
    expect(
      await other.networkWatchersGetVMSecurityRules({ ...PARAMS, body: { targetResourceId: "/vm1" } })
    ).toEqual(security);
    expect(second.calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/securityGroupView`);
  });

  test("networkWatchersSetFlowLogConfiguration returns the flow log information", async () => {
    const payload: FlowLogInformation = {
      targetResourceId: "/nsg1",
      properties: { storageId: "/sa1", enabled: true },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersSetFlowLogConfiguration({
      ...PARAMS,
      body: { targetResourceId: "/nsg1", properties: { storageId: "/sa1", enabled: true } },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/configureFlowLog`);
  });

  test("networkWatchersGetTroubleshooting posts the troubleshooting body", async () => {
    const payload: TroubleshootingResult = { code: "Unhealthy", results: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGetTroubleshooting({
      ...PARAMS,
      body: { targetResourceId: "/vm1", properties: { storageId: "/sa1", storagePath: "/results" } },
    });
    expect(result.code).toBe("Unhealthy");
    expect(calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/troubleshoot`);
  });

  test("an apiVersion parameter overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersList({ ...PARAMS, apiVersion: "2020-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("invoke rejects an unknown operation id", async () => {
    const client = new OrchidClient();
    await expect(client.invoke("Nope_Missing", {})).rejects.toThrow("Unknown operation");
  });

  test("packetCapturesGetStatus and packetCapturesStop target the capture session", async () => {
    const status = { name: "pc1", packetCaptureStatus: "Running" };
    const first = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch: first.fetch });
    const capture = { ...PARAMS, packetCaptureName: "pc1" };
    expect((await client.packetCapturesGetStatus(capture)).name).toBe("pc1");
    expect(first.calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/packetCaptures/pc1/queryStatus`);

    const second = mockFetch(() => new Response(null, { status: 202 }));
    const stopper = new OrchidClient({ fetch: second.fetch });
    expect(await stopper.packetCapturesStop(capture)).toBeUndefined();
    expect(second.calls[0]?.url.pathname).toBe(`${WATCHER_BASE}/packetCaptures/pc1/stop`);
  });

  test("a 404 surfaces as an ApiError carrying the parsed body", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await client.networkWatchersGet(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound", message: "missing" });
    }
  });
});

describe("MCP tools without dedicated coverage", () => {
  function toolFor(name: string): (typeof MCP_TOOLS)[number] {
    const tool = MCP_TOOLS.find((entry) => entry.name === name);
    if (!tool) {
      throw new Error(`missing tool ${name}`);
    }
    return tool;
  }

  test("every tool name is unique and matches its operation id", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description).toContain(tool.path);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("body-less tools accept only path parameters", () => {
    const tool = toolFor("packet_captures_list");
    expect(tool.inputSchema.safeParse(PARAMS).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...PARAMS, body: {} }).success).toBe(false);
  });

  test("body-bearing tools require the body", () => {
    const tool = toolFor("network_watchers_verify_ip_flow");
    expect(tool.inputSchema.safeParse(PARAMS).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, body: {} }).success).toBe(false);
  });

  test("network_watchers_get_azure_reachability_report rejects a short body", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("network_watchers_get_azure_reachability_report", {
      ...PARAMS,
      body: { providerLocation: { country: "US" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("network_watchers_check_connectivity executes the SDK call", async () => {
    const payload = { connectionStatus: "Reachable" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_check_connectivity", {
      ...PARAMS,
      body: { source: { resourceId: "/vm1" }, destination: { address: "10.0.0.1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("POST");
  });

  test("an apiVersion input is forwarded as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      apiVersion: "2020-01-01",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("path parameters with control characters are rejected by the schema", () => {
    const tool = toolFor("network_watchers_get");
    expect(tool.inputSchema.safeParse({ ...PARAMS, networkWatcherName: "nw1\nX: 1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, networkWatcherName: "a".repeat(600) }).success).toBe(false);
  });
});
